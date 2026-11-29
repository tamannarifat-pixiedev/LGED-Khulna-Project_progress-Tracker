/**
 * Optional server-side speech services.
 *
 * The voice features of the tracker do **not** need this module: the browser
 * speaks and listens on its own (Web Speech API), which is free and needs no
 * key. This file is only used when the office prefers a server-side model -
 * for example a Whisper model behind an OpenAI-compatible endpoint.
 *
 * Nothing here is required for the app to work.
 */
import { resolveLlmConfig } from './llm.js';

function env(name: string): string {
  return (process.env[name] || '').trim();
}

/**
 * True when a server-side speech-to-text service is configured.
 *
 * The browser can always listen on its own (Web Speech API), so this only
 * decides whether the *server* also offers transcription.
 */
export function isSttConfigured(): boolean {
  return Boolean(env('STT_API_KEY') || env('OPENAI_API_KEY'));
}

/** True when a server-side text-to-speech service is configured. */
export function isTtsConfigured(): boolean {
  return Boolean(env('TTS_API_KEY') || env('OPENAI_API_KEY'));
}

/**
 * The endpoint that serves `/audio/speech` and `/audio/transcriptions`.
 *
 * It follows whatever the office has configured: an explicit
 * `SPEECH_BASE_URL` wins, otherwise the LLM's own OpenAI-compatible endpoint
 * is used (most of them serve the audio routes too), otherwise OpenAI.
 */
function speechEndpoint(): string {
  const explicit = env('SPEECH_BASE_URL');
  if (explicit) return explicit.replace(/\/+$/, '');

  try {
    const llm = resolveLlmConfig();
    if (llm.baseUrl && (llm.provider === 'openai' || llm.provider === 'openai_compatible')) {
      return llm.baseUrl.replace(/\/+$/, '');
    }
  } catch {
    /* no LLM configured - fall through to the default */
  }

  return 'https://api.openai.com/v1';
}

function speechKey(): string {
  return env('STT_API_KEY') || env('TTS_API_KEY') || env('OPENAI_API_KEY') || '';
}

/**
 * Transcribes an audio recording.
 *
 * @param audioBase64 the recording, base64 encoded
 * @param mimeType    the recording mime type, e.g. audio/webm
 */
export async function transcribeAudio(
  audioBase64: string,
  mimeType: string
): Promise<string> {
  const model = env('STT_MODEL') || 'whisper-1';
  const endpoint = `${speechEndpoint()}/audio/transcriptions`;

  const binary = Buffer.from(audioBase64, 'base64');
  const form = new FormData();
  form.append('file', new Blob([binary], { type: mimeType }), 'recording.webm');
  form.append('model', model);
  form.append('language', env('STT_LANGUAGE') || 'bn');

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${speechKey()}` },
    body: form,
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Transcription failed (HTTP ${res.status}): ${detail.slice(0, 300)}`);
  }

  const data = (await res.json()) as { text?: string };
  return (data.text || '').trim();
}

/**
 * Turns text into speech.
 *
 * @returns the audio as base64 plus its mime type
 */
export async function synthesizeSpeech(
  text: string,
  voice?: string
): Promise<{ audioBase64: string; mimeType: string }> {
  const model = env('TTS_MODEL') || 'gpt-4o-mini-tts';
  const endpoint = `${speechEndpoint()}/audio/speech`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${speechKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      voice: voice || env('TTS_VOICE') || 'alloy',
      input: text,
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Speech synthesis failed (HTTP ${res.status}): ${detail.slice(0, 300)}`);
  }

  const buffer = Buffer.from(await res.arrayBuffer());
  return {
    audioBase64: buffer.toString('base64'),
    mimeType: res.headers.get('content-type') || 'audio/mpeg',
  };
}

/** A short description of the configured provider, for the health endpoint. */
export function speechStatus(): { stt: boolean; tts: boolean; llm: string } {
  let llm = 'not configured';
  try {
    llm = resolveLlmConfig().label;
  } catch {
    /* keep the default */
  }
  return { stt: isSttConfigured(), tts: isTtsConfigured(), llm };
}
