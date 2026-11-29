/**
 * LLM provider resolution for the CrewAI agents.
 *
 * The tracker deliberately does **not** depend on any single vendor. Whatever
 * the office already has - a local Ollama install, an OpenAI key, any
 * OpenAI-compatible endpoint (OpenRouter, Groq, DeepSeek, DashScope, a local
 * vLLM) or an Anthropic key - the same CrewAI crew runs on top of it.
 *
 * | Env                          | Provider                                    |
 * |------------------------------|--------------------------------------------|
 * | `OLLAMA_BASE_URL`            | Ollama (local, **no API key needed**)      |
 * | `OPENAI_BASE_URL` + key      | Any OpenAI-compatible endpoint             |
 * | `OPENAI_API_KEY`             | OpenAI                                     |
 * | `ANTHROPIC_API_KEY`          | Anthropic                                  |
 *
 * `LLM_PROVIDER` forces one of: `ollama`, `openai`, `openai_compatible`,
 * `anthropic`.
 *
 * When nothing is configured, a local Ollama on the default port is probed
 * automatically, so a fresh install "just works" if Ollama is running.
 */
import {
  OpenAICompatibleCompletion,
  OpenAICompletion,
  registerOpenAIProvider,
} from '@crewai-ts/openai';
import {
  AnthropicCompletion,
  registerAnthropicProvider,
} from '@crewai-ts/anthropic';
import type { LLM } from '@crewai-ts/core';

export type LlmProviderId =
  | 'openai'
  | 'openai_compatible'
  | 'ollama'
  | 'anthropic';

export interface LlmConfig {
  provider: LlmProviderId;
  model: string;
  apiKey: string;
  baseUrl?: string;
  /** A human readable name for the UI. */
  label: string;
}

/** Thrown when no LLM is configured at all. */
export class AiNotConfiguredError extends Error {
  readonly statusCode = 503;

  constructor(message: string) {
    super(message);
    this.name = 'AiNotConfiguredError';
  }
}

const DEFAULT_OLLAMA_URL = 'http://localhost:11434/v1';

function env(name: string): string {
  return (process.env[name] || '').trim();
}

function detectProvider(): LlmProviderId | null {
  const forced = env('LLM_PROVIDER').toLowerCase();
  if (
    forced === 'openai' ||
    forced === 'openai_compatible' ||
    forced === 'ollama' ||
    forced === 'anthropic'
  ) {
    return forced;
  }

  if (env('OLLAMA_BASE_URL')) return 'ollama';
  if (env('OPENAI_BASE_URL')) return 'openai_compatible';
  if (env('OPENAI_API_KEY')) return 'openai';
  if (env('ANTHROPIC_API_KEY')) return 'anthropic';
  return null;
}

const NO_MODEL_MESSAGE =
  'No AI model is configured, so Tuk-Tuk cannot answer yet.\n' +
  'Pick whichever is easiest for the office:\n' +
  '  - Ollama (free, runs on your own PC, no key): install from https://ollama.com, ' +
  'run "ollama pull llama3.1", then set OLLAMA_BASE_URL=http://localhost:11434/v1\n' +
  '  - Any OpenAI-compatible service: set OPENAI_API_KEY and OPENAI_BASE_URL\n' +
  '  - OpenAI: set OPENAI_API_KEY\n' +
  '  - Anthropic: set ANTHROPIC_API_KEY\n' +
  'Everything else in the tracker keeps working without any of them.';

/**
 * Works out which LLM to use, or throws a helpful error when none is set up.
 */
export function resolveLlmConfig(): LlmConfig {
  const provider = detectProvider();

  if (provider === 'ollama') {
    const baseUrl = env('OLLAMA_BASE_URL') || DEFAULT_OLLAMA_URL;
    const model = env('OLLAMA_MODEL') || 'llama3.1';
    return {
      provider,
      model,
      // Ollama ignores the key but the client insists on a non-empty value.
      apiKey: env('OLLAMA_API_KEY') || 'ollama',
      baseUrl,
      label: `Ollama (${model})`,
    };
  }

  if (provider === 'anthropic') {
    const apiKey = env('ANTHROPIC_API_KEY');
    if (!apiKey) {
      throw new AiNotConfiguredError(
        'Anthropic is selected but ANTHROPIC_API_KEY is missing. Add it to .env (or Settings > Secrets) and restart the server.'
      );
    }
    const model = env('ANTHROPIC_MODEL') || 'claude-sonnet-4-5';
    return { provider, model, apiKey, label: `Anthropic (${model})` };
  }

  const apiKey = env('OPENAI_API_KEY');
  const baseUrl = env('OPENAI_BASE_URL');
  const model = env('OPENAI_MODEL') || 'gpt-4o-mini';

  if (!apiKey) {
    throw new AiNotConfiguredError(NO_MODEL_MESSAGE);
  }

  if (baseUrl) {
    return {
      provider: 'openai_compatible',
      model,
      apiKey,
      baseUrl,
      label: `OpenAI-compatible (${model})`,
    };
  }

  return { provider: 'openai', model, apiKey, label: `OpenAI (${model})` };
}

/** True when an LLM is configured (used by the health endpoint). */
export function isLlmConfigured(): boolean {
  try {
    resolveLlmConfig();
    return true;
  } catch {
    return false;
  }
}


/**
 * Resolves the LLM, falling back to a local Ollama when nothing is configured
 * and one happens to be running.
 *
 * This is what lets the office install Ollama and get a working Tuk-Tuk with
 * no key and no further configuration.
 */
export async function resolveLlmConfigAsync(): Promise<LlmConfig> {
  try {
    return resolveLlmConfig();
  } catch (err) {
    if (!(err instanceof AiNotConfiguredError)) throw err;
  }

  // Nothing configured - look for a local Ollama.
  const baseUrl = env('OLLAMA_BASE_URL') || DEFAULT_OLLAMA_URL;
  const root = baseUrl.replace(/\/v1\/?$/, '');

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${root}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error('not reachable');

    const model = env('OLLAMA_MODEL') || 'llama3.1';
    return {
      provider: 'ollama',
      model,
      apiKey: env('OLLAMA_API_KEY') || 'ollama',
      baseUrl,
      label: `Ollama (${model}) - local, free`,
    };
  } catch {
    // No local Ollama either - surface the friendly error.
    throw new AiNotConfiguredError(NO_MODEL_MESSAGE);
  }
}

/**
 * Builds the LLM object that the CrewAI agents use.
 *
 * Every provider is reached through the OpenAI-compatible shape, except
 * Anthropic which has a native provider in CrewAI.
 */
export function createCrewLlm(config: LlmConfig): LLM {
  registerOpenAIProvider();

  if (config.provider === 'anthropic') {
    registerAnthropicProvider();
    return new AnthropicCompletion({
      model: config.model,
      apiKey: config.apiKey,
    }) as unknown as LLM;
  }

  if (config.provider === 'ollama') {
    return new OpenAICompatibleCompletion({
      provider: 'ollama',
      model: config.model,
      apiKey: config.apiKey,
      baseUrl: config.baseUrl,
    }) as unknown as LLM;
  }

  if (config.provider === 'openai_compatible') {
    return new OpenAICompletion({
      model: config.model,
      apiKey: config.apiKey,
      baseUrl: config.baseUrl,
    }) as unknown as LLM;
  }

  return new OpenAICompletion({
    model: config.model,
    apiKey: config.apiKey,
  }) as unknown as LLM;
}

/**
 * A plain chat completion, without the CrewAI machinery.
 * Used for one-off jobs (PDF import) that do not need an agent.
 */
export async function chatCompletion(
  messages: Array<{ role: string; content: string }>,
  options: { json?: boolean; maxTokens?: number; temperature?: number } = {},
  config?: LlmConfig
): Promise<string> {
  const resolved = config ?? (await resolveLlmConfigAsync());
  const llm = createCrewLlm(resolved);

  const result = await llm.call(messages as never, {
    ...(options.maxTokens ? { maxTokens: options.maxTokens } : {}),
    ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
    ...(options.json ? { responseFormat: { type: 'json_object' } } : {}),
  } as never);

  return normaliseLlmText(result);
}

/**
 * The CrewAI LLM answers either with a plain string or with a tool-calling
 * envelope. This pulls the human readable text out of both.
 */
export function normaliseLlmText(result: unknown): string {
  if (typeof result === 'string') return result.trim();

  const obj = result as {
    content?: unknown;
    text?: unknown;
    raw?: unknown;
    message?: { content?: unknown };
  } | null;

  if (!obj) return '';

  const candidates = [obj.content, obj.text, obj.raw, obj.message?.content];

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
    if (Array.isArray(candidate)) {
      const joined = candidate
        .map((part) =>
          typeof part === 'string'
            ? part
            : typeof (part as { text?: unknown })?.text === 'string'
              ? (part as { text: string }).text
              : ''
        )
        .join('')
        .trim();
      if (joined) return joined;
    }
  }

  return '';
}
