/**
 * The Tuk-Tuk CrewAI crew.
 *
 * Three agents work together on every question:
 *
 *   1. **Project Data Researcher** - turns the question into precise
 *      retrieval filters (which projects, which upazila, which status).
 *   2. **Senior Analyst** - looks at the numbers that match those filters
 *      and draws conclusions, findings and risks.
 *   3. **Tuk-Tuk Writer** - turns the analysis into the answer the user
 *      reads, and decides whether a PDF report should be offered.
 *
 * The crew is provider agnostic - see `ai/llm.ts`.
 */
import { Agent, Crew, Process, Task } from '@crewai-ts/core';
import type { LLM } from '@crewai-ts/core';
import { createCrewLlm, resolveLlmConfigAsync } from './llm.js';

export interface RetrievalPlan {
  targetProjectCodes: string[];
  groupFilter: string | null;
  statusFilter: string | null;
  searchKeyword: string | null;
  wantsPdfReport: boolean;
  reportFocus: 'app_help' | 'project_report' | 'filtered_schemes' | 'portfolio_summary';
  researchNotes: string;
}

export interface AnalystOutput {
  executiveSummary: string;
  keyFindings: string[];
  risksAndActions: string[];
}

export interface WriterOutput {
  replyText: string;
  pdfTitle: string;
  pdfSubtitle: string;
  includeDetailedTable: boolean;
}

export interface CrewRunInput {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  /** The catalog of every project, with the numbers already computed. */
  catalog: unknown;
  /**
   * Called with the retrieval plan, between the researcher and the analyst.
   * It returns the rows that match the plan.
   */
  computeMatchedRows: (plan: RetrievalPlan) => unknown;
  activeProjectLabel: string;
  appToolGuide: string;
}

export interface CrewRunResult {
  plan: RetrievalPlan;
  analysis: AnalystOutput;
  writer: WriterOutput;
}

const RESEARCHER_ROLE = 'Project Data Researcher';
const ANALYST_ROLE = 'Senior Infrastructure Analyst';
const WRITER_ROLE = 'Tuk-Tuk Assistant Writer';

const RESEARCHER_GOAL =
  'Turn the user question into precise retrieval filters over the LGED Khulna project catalogue, and decide what the answer should be based on.';

const RESEARCHER_BACKSTORY =
  'You work for the LGED (Local Government Engineering Department) Khulna district office. ' +
  'You know every project of the district - VRRP, KDRIDP, KBS-RIDP, CAFDRIRP, UHBP, CIBRR, UTMIDP, IPCP and CRMIDP - ' +
  'and every upazila of Khulna (Dumuria, Batiaghata, Paikgacha, Terkhada, Shyamnagar, Koyra, Dacope, ' +
  'Sarail, Kashipur, Khulna Sadar, Morrelganj, Biral and Ranpur). ' +
  'You are extremely precise with filters and you never invent a project that is not in the catalogue.';

const ANALYST_GOAL =
  'Analyse the matched scheme rows and produce a precise, honest and useful engineering assessment with an executive summary, concrete findings and risks with actions.';

const ANALYST_BACKSTORY =
  'You are the senior engineer of the LGED Khulna office. You have reviewed thousands of ' +
  'infrastructure progress reports. You are numeric, you never overstate progress, and you ' +
  'always point out delayed, cancelled and not-started works together with the money that is ' +
  'still to be paid.';

const WRITER_GOAL =
  'Write the answer that the user actually reads: clear, friendly, well structured, in the language the user wrote in, and mention the PDF report when one is useful.';

const WRITER_BACKSTORY =
  'You are "Tuk-Tuk", the voice of the LGED Khulna Progress Tracker. You are encouraging but ' +
  'precise, you speak the way a helpful junior engineer talks to a senior engineer, and you ' +
  'use plain English or Bengali depending on the language of the question.';

/** Pulls a JSON object out of a model answer, even if it is fenced or noisy. */
export function parseJsonBlock<T>(raw: string): T | null {
  if (!raw) return null;
  const text = raw.trim();

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text;

  try {
    return JSON.parse(candidate) as T;
  } catch {
    /* fall through to the brace scan */
  }

  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(candidate.slice(start, end + 1)) as T;
    } catch {
      return null;
    }
  }
  return null;
}

function safeArray<T>(value: unknown, fallback: T[] = []): T[] {
  return Array.isArray(value) ? (value as T[]) : fallback;
}

const REPORT_FOCUSES = [
  'app_help',
  'project_report',
  'filtered_schemes',
  'portfolio_summary',
] as const;


/**
 * Runs the three-agent crew and returns the structured results.
 */
export async function runCrew(input: CrewRunInput): Promise<CrewRunResult> {
  const config = await resolveLlmConfigAsync();
  const llm: LLM = createCrewLlm(config);

  const historyText = input.history
    .slice(-6)
    .map((turn) => `${turn.role === 'user' ? 'User' : 'Assistant'}: ${turn.text}`)
    .join('\n');

  const researcher = new Agent({
    role: RESEARCHER_ROLE,
    goal: RESEARCHER_GOAL,
    backstory: RESEARCHER_BACKSTORY,
    llm,
  });

  const analyst = new Agent({
    role: ANALYST_ROLE,
    goal: ANALYST_GOAL,
    backstory: ANALYST_BACKSTORY,
    llm,
  });

  const writer = new Agent({
    role: WRITER_ROLE,
    goal: WRITER_GOAL,
    backstory: WRITER_BACKSTORY,
    llm,
  });

  const researchTask = new Task({
    description:
      `Read the question and the catalogue, then decide exactly which data must be pulled.\n\n` +
      `CURRENT VIEW: ${input.activeProjectLabel}\n\n` +
      `CONVERSATION SO FAR:\n${historyText || '(none)'}\n\n` +
      `USER QUESTION: ${input.message}\n\n` +
      `PROJECT CATALOGUE (already summarised with the numbers):\n${JSON.stringify(input.catalog)}\n\n` +
      `TOOL GUIDE (use it when the user asks how the tracker works):\n${input.appToolGuide}\n\n` +
      `Return ONLY a JSON object, no prose and no markdown fence, with exactly these keys:\n` +
      `{\n` +
      `  "targetProjectCodes": ["<project code, e.g. 3>"],\n` +
      `  "groupFilter": "<upazila/component/category or null>",\n` +
      `  "statusFilter": "<Completed | In Progress | Time Expired | Cancelled | Not Started or null>",\n` +
      `  "searchKeyword": "<keyword to match in scheme/contractor names or null>",\n` +
      `  "wantsPdfReport": true | false,\n` +
      `  "reportFocus": "<app_help | project_report | filtered_schemes | portfolio_summary>",\n` +
      `  "researchNotes": "<one or two sentences explaining the decision>"\n` +
      `}\n` +
      `Rules: use an empty array for targetProjectCodes when the question is not about a specific project; ` +
      `use null for filters that do not apply; set wantsPdfReport to true only when the user explicitly asks for a report, ` +
      `a PDF, a download, or a printable summary of data.`,
    expectedOutput:
      'A single JSON object with the keys targetProjectCodes, groupFilter, statusFilter, searchKeyword, wantsPdfReport, reportFocus and researchNotes.',
    agent: researcher,
  });


  // --- Stage 1: the researcher decides what to pull -------------------------
  const researchCrew = new Crew({
    agents: [researcher],
    tasks: [researchTask],
    process: Process.sequential,
    verbose: false,
  });

  const researchOutput = await researchCrew.kickoff();
  const researchRaw = researchOutput.tasksOutput?.[0]?.raw ?? researchOutput.raw ?? '';
  const plan = parseJsonBlock<RetrievalPlan>(researchRaw) ?? {
    targetProjectCodes: [],
    groupFilter: null,
    statusFilter: null,
    searchKeyword: null,
    wantsPdfReport: false,
    reportFocus: 'app_help',
    researchNotes: '',
  };

  // Normalise the plan so a slightly off model cannot break the filtering.
  const normalisedPlan: RetrievalPlan = {
    targetProjectCodes: safeArray<string>(plan.targetProjectCodes).map((c) => String(c).trim()),
    groupFilter: plan.groupFilter ? String(plan.groupFilter).trim() : null,
    statusFilter: plan.statusFilter ? String(plan.statusFilter).trim() : null,
    searchKeyword: plan.searchKeyword ? String(plan.searchKeyword).trim() : null,
    wantsPdfReport: Boolean(plan.wantsPdfReport),
    reportFocus: REPORT_FOCUSES.includes(plan.reportFocus as never)
      ? plan.reportFocus
      : 'app_help',
    researchNotes: String(plan.researchNotes || ''),
  };

  // --- Stage 2: the analyst and the writer work on the matched rows ---------
  const matchedRows = await input.computeMatchedRows(normalisedPlan);

  const analysisTask = new Task({
    description:
      `Analyse the matched rows below and produce the engineering assessment.\n\n` +
      `USER QUESTION: ${input.message}\n\n` +
      `RESEARCH NOTES: ${normalisedPlan.researchNotes || '(none)'}\n\n` +
      `MATCHED DATA:\n${JSON.stringify(matchedRows)}\n\n` +
      `Return ONLY a JSON object, no prose and no markdown fence, with exactly these keys:\n` +
      `{\n` +
      `  "executiveSummary": "<2-4 sentences answering the question with the real numbers>",\n` +
      `  "keyFindings": ["<finding>", "<finding>", "<finding>"],\n` +
      `  "risksAndActions": ["<risk or action>", "<risk or action>"]\n` +
      `}\n` +
      `Rules: quote the real numbers from the data; never invent figures; if the matched data is empty, ` +
      `say so plainly in the executive summary and give the next useful step. ` +
      `Use 3 to 6 key findings and 2 to 5 risks/actions.`,
    expectedOutput:
      'A single JSON object with the keys executiveSummary, keyFindings and risksAndActions.',
    agent: analyst,
  });

  const writerTask = new Task({
    description:
      `Write the final answer for the user.\n\n` +
      `USER QUESTION: ${input.message}\n\n` +
      `The analysis of the matched data is given below as the context of this task.\n\n` +
      `TOOL GUIDE:\n${input.appToolGuide}\n\n` +
      `Return ONLY a JSON object, no prose and no markdown fence, with exactly these keys:\n` +
      `{\n` +
      `  "replyText": "<the answer for the user>",\n` +
      `  "pdfTitle": "<short title for the optional PDF report>",\n` +
      `  "pdfSubtitle": "<one line subtitle>",\n` +
      `  "includeDetailedTable": true | false\n` +
      `}\n` +
      `Rules for replyText: answer the question directly and first; keep it under 250 words; ` +
      `use short bullet lines and bold headings; write in the language of the question ` +
      `(English, Bengali or Banglish); never mention "agent", "crew", "model" or "AI".`,
    expectedOutput:
      'A single JSON object with the keys replyText, pdfTitle, pdfSubtitle and includeDetailedTable.',
    agent: writer,
    // The analysis of the previous task is handed to the writer automatically.
    context: [analysisTask],
  });

  // When the user only asks how the tool works, there is no data to analyse -
  // the writer answers from the tool guide on its own.
  const appHelpTask = new Task({
    description:
      `The user is asking how the LGED Khulna Progress Tracker works, so answer from the ` +
      `tool guide below.\n\n` +
      `USER QUESTION: ${input.message}\n\n` +
      `TOOL GUIDE:\n${input.appToolGuide}\n\n` +
      `Return ONLY a JSON object, no prose and no markdown fence, with exactly these keys:\n` +
      `{\n` +
      `  "replyText": "<the answer for the user>",\n` +
      `  "pdfTitle": "<empty string>",\n` +
      `  "pdfSubtitle": "<empty string>",\n` +
      `  "includeDetailedTable": false\n` +
      `}\n` +
      `Rules for replyText: give a clear, friendly, practical step-by-step answer using only the ` +
      `tool guide; keep it under 200 words so it reads well in voice; use short bullet lines; ` +
      `write in the language of the question (English, Bengali or Banglish).`,
    expectedOutput:
      'A single JSON object with the keys replyText, pdfTitle, pdfSubtitle and includeDetailedTable.',
    agent: writer,
  });

  const isAppHelp = normalisedPlan.reportFocus === 'app_help';

  const analysisCrew = new Crew({
    agents: isAppHelp ? [writer] : [analyst, writer],
    tasks: isAppHelp ? [appHelpTask] : [analysisTask, writerTask],
    process: Process.sequential,
    verbose: false,
  });

  const analysisOutput = await analysisCrew.kickoff();
  const taskOutputs = analysisOutput.tasksOutput ?? [];

  const analysisRaw = taskOutputs[0]?.raw ?? '';
  const analysis = isAppHelp
    ? { executiveSummary: '', keyFindings: [], risksAndActions: [] }
    : parseJsonBlock<AnalystOutput>(analysisRaw) ?? {
        executiveSummary: '',
        keyFindings: [],
        risksAndActions: [],
      };

  const writerRaw = (isAppHelp ? taskOutputs[0]?.raw : taskOutputs[1]?.raw) ?? analysisOutput.raw ?? '';
  const writerOut = parseJsonBlock<WriterOutput>(writerRaw) ?? {
    replyText: '',
    pdfTitle: '',
    pdfSubtitle: '',
    includeDetailedTable: false,
  };

  return {
    plan: normalisedPlan,
    analysis: {
      executiveSummary: String(analysis.executiveSummary || ''),
      keyFindings: safeArray<string>(analysis.keyFindings).map(String),
      risksAndActions: safeArray<string>(analysis.risksAndActions).map(String),
    },
    writer: {
      replyText: String(writerOut.replyText || ''),
      pdfTitle: String(writerOut.pdfTitle || ''),
      pdfSubtitle: String(writerOut.pdfSubtitle || ''),
      includeDetailedTable: Boolean(writerOut.includeDetailedTable),
    },
  };
}
