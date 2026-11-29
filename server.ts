import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { runCrew, type RetrievalPlan } from './ai/crew.js';
import {
  chatCompletion,
  resolveLlmConfigAsync,
  AiNotConfiguredError,
} from './ai/llm.js';
import {
  isSttConfigured,
  isTtsConfigured,
  synthesizeSpeech,
  transcribeAudio,
} from './ai/speech.js';
import { extractPdfText } from './ai/pdfText.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface CompactScheme {
  id: string;
  slNo: string;
  groupName: string;
  subGroup?: string;
  packageNo: string;
  tenderId?: string;
  roadId: string;
  schemeName: string;
  contractor: string;
  lengthKm: number;
  lengthM: number;
  nos: number;
  estimatedCost: number;
  contractAmount: number;
  amountPaid: number;
  remainingPayment: number;
  workStartDate: string;
  workCompletionDate: string;
  actualCompletionDate?: string;
  billType?: string;
  physicalProgress: number;
  financialProgress: number;
  status: string;
  remarks: string;
}

interface CompactProject {
  id: string;
  code: string;
  shortName: string;
  fullName: string;
  district: string;
  reportingMonth: string;
  financialYear: string;
  currencyUnit: 'BDT' | 'Lakh';
  groupingLabel: 'Upazila' | 'Component' | 'Category';
  description?: string;
  schemes: CompactScheme[];
}

interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface TuktukRequestBody {
  message: string;
  history?: ChatHistoryTurn[];
  projects: CompactProject[];
  activeProjectId?: string | null;
}

// `RetrievalPlan` is imported from ./ai/crew.js so that the agent and the
// server always agree on the shape of the retrieval plan.


/**
 * Thrown when no AI provider is configured.
 *
 * The tracker never hard-codes one vendor, so the message lists every option
 * the office can choose from.
 */
function aiNotConfiguredMessage(): string {
  return (
    'No AI model is configured, so Tuk-Tuk cannot answer yet.\n' +
    'Pick whichever is easiest for the office:\n' +
    '  - Ollama (free, runs on your own PC, no key): install from https://ollama.com, ' +
    'run "ollama pull llama3.1", then set OLLAMA_BASE_URL=http://localhost:11434/v1\n' +
    '  - Any OpenAI-compatible service: set OPENAI_API_KEY and OPENAI_BASE_URL\n' +
    '  - OpenAI: set OPENAI_API_KEY\n' +
    '  - Anthropic: set ANTHROPIC_API_KEY\n' +
    'Everything else in the tracker keeps working without any of them.'
  );
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('DEADLINE_EXCEEDED') ||
        msg.includes('429');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 450 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function formatApiError(err: unknown, fallback: string): { status: number; message: string } {
  const anyErr = err as Error & { statusCode?: number; status?: number };
  const rawMsg = anyErr?.message || fallback;
  let status = anyErr?.statusCode || anyErr?.status || 500;

  if (err instanceof AiNotConfiguredError) {
    return { status: 503, message: aiNotConfiguredMessage() };
  }

  if (rawMsg.includes('503') || rawMsg.includes('UNAVAILABLE') || rawMsg.includes('high demand')) {
    return {
      status: 503,
      message: 'Tuktuk AI is experiencing temporary high demand. Please try again in a few seconds.',
    };
  }
  if (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Rate limit reached briefly. Please wait a moment and try again.',
    };
  }
  if (status < 400 || status > 599) status = 500;
  return { status, message: rawMsg };
}

/**
 * Pulls a JSON object out of a model answer, even when it is fenced or has
 * prose around it.
 */
function parseJsonObject(raw: string): Record<string, unknown> {
  const text = (raw || '').trim();
  if (!text) return {};

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text;

  try {
    return JSON.parse(candidate) as Record<string, unknown>;
  } catch {
    /* fall through to the brace scan */
  }

  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
    } catch {
      return {};
    }
  }

  return {};
}

function isCasualGreeting(rawMessage: string): boolean {
  const clean = rawMessage
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean || clean.length > 48) return false;
  const greetings = new Set([
    'hi',
    'hello',
    'hey',
    'hi hello',
    'hello hi',
    'hi tuktuk',
    'hello tuktuk',
    'hey tuktuk',
    'good morning',
    'good afternoon',
    'good evening',
    'assalamu alaikum',
    'assalamualaikum',
    'salam',
    'how are you',
    'who are you',
    'tumi ke',
    'kemon acho',
    'kemon achen',
    'thanks',
    'thank you',
    'ok',
    'okay',
    'help',
  ]);
  return greetings.has(clean);
}

function computeProjectStats(schemes: CompactScheme[]) {
  let totalEstimatedCost = 0;
  let totalContractAmount = 0;
  let totalAmountPaid = 0;
  let totalRemainingPayment = 0;
  let totalLengthKm = 0;
  let totalLengthM = 0;
  let totalNos = 0;
  let sumPhysical = 0;
  let completedCount = 0;
  let inProgressCount = 0;
  let delayedCount = 0;
  let cancelledCount = 0;
  let notStartedCount = 0;

  const groupMap = new Map<
    string,
    {
      groupName: string;
      count: number;
      completedCount: number;
      lengthKm: number;
      lengthM: number;
      nos: number;
      contractAmount: number;
      amountPaid: number;
      remainingPayment: number;
      sumPhys: number;
    }
  >();

  for (const s of schemes) {
    const est = Number(s.estimatedCost) || 0;
    const contract = Number(s.contractAmount) || 0;
    const paid = Number(s.amountPaid) || 0;
    const rem = Number(s.remainingPayment) || 0;
    const km = Number(s.lengthKm) || 0;
    const m = Number(s.lengthM) || 0;
    const nos = Number(s.nos) || 0;
    const phys = Number(s.physicalProgress) || 0;

    totalEstimatedCost += est;
    totalContractAmount += contract;
    totalAmountPaid += paid;
    totalRemainingPayment += rem;
    totalLengthKm += km;
    totalLengthM += m;
    totalNos += nos;
    sumPhysical += phys;

    if (s.status === 'Completed') completedCount++;
    else if (s.status === 'Time Expired') delayedCount++;
    else if (s.status === 'Cancelled') cancelledCount++;
    else if (s.status === 'Not Started') notStartedCount++;
    else inProgressCount++;

    const gName = (s.groupName || 'General').trim();
    const existing = groupMap.get(gName) || {
      groupName: gName,
      count: 0,
      completedCount: 0,
      lengthKm: 0,
      lengthM: 0,
      nos: 0,
      contractAmount: 0,
      amountPaid: 0,
      remainingPayment: 0,
      sumPhys: 0,
    };
    existing.count += 1;
    if (s.status === 'Completed') existing.completedCount += 1;
    existing.lengthKm += km;
    existing.lengthM += m;
    existing.nos += nos;
    existing.contractAmount += contract;
    existing.amountPaid += paid;
    existing.remainingPayment += rem;
    existing.sumPhys += phys;
    groupMap.set(gName, existing);
  }

  const totalSchemes = schemes.length;
  const avgPhysicalProgress =
    totalSchemes > 0 ? Math.round((sumPhysical / totalSchemes) * 10) / 10 : 0;
  const weightedFinancialProgress =
    totalContractAmount > 0
      ? Math.round((totalAmountPaid / totalContractAmount) * 1000) / 10
      : 0;

  const groupBreakdown = Array.from(groupMap.values()).map((g) => ({
    groupName: g.groupName,
    schemeCount: g.count,
    completedCount: g.completedCount,
    lengthKm: Math.round(g.lengthKm * 1000) / 1000,
    lengthM: Math.round(g.lengthM * 100) / 100,
    nos: g.nos,
    contractAmount: Math.round(g.contractAmount * 100) / 100,
    amountPaid: Math.round(g.amountPaid * 100) / 100,
    remainingPayment: Math.round(g.remainingPayment * 100) / 100,
    avgPhysicalProgress: g.count > 0 ? Math.round((g.sumPhys / g.count) * 10) / 10 : 0,
    financialProgress:
      g.contractAmount > 0
        ? Math.round((g.amountPaid / g.contractAmount) * 1000) / 10
        : 0,
  }));

  return {
    totalSchemes,
    completedCount,
    inProgressCount,
    delayedCount,
    cancelledCount,
    notStartedCount,
    totalEstimatedCost: Math.round(totalEstimatedCost * 100) / 100,
    totalContractAmount: Math.round(totalContractAmount * 100) / 100,
    totalAmountPaid: Math.round(totalAmountPaid * 100) / 100,
    totalRemainingPayment: Math.round(totalRemainingPayment * 100) / 100,
    totalLengthKm: Math.round(totalLengthKm * 1000) / 1000,
    totalLengthM: Math.round(totalLengthM * 100) / 100,
    totalNos,
    avgPhysicalProgress,
    weightedFinancialProgress,
    groupBreakdown,
  };
}

function buildCatalogSummary(projects: CompactProject[]) {
  return projects.map((p) => {
    const groups = Array.from(
      new Set(p.schemes.map((s) => (s.groupName || 'General').trim()))
    );
    const subGroups = Array.from(
      new Set(p.schemes.map((s) => (s.subGroup || '').trim()).filter(Boolean))
    );
    const stats = computeProjectStats(p.schemes);
    return {
      id: p.id,
      code: p.code,
      shortName: p.shortName,
      fullName: p.fullName,
      district: p.district,
      reportingMonth: p.reportingMonth,
      currencyUnit: p.currencyUnit,
      groupingLabel: p.groupingLabel,
      groups,
      subGroups,
      stats: {
        totalSchemes: stats.totalSchemes,
        completedCount: stats.completedCount,
        inProgressCount: stats.inProgressCount,
        delayedCount: stats.delayedCount,
        cancelledCount: stats.cancelledCount,
        totalContractAmount: stats.totalContractAmount,
        totalAmountPaid: stats.totalAmountPaid,
        avgPhysicalProgress: stats.avgPhysicalProgress,
        weightedFinancialProgress: stats.weightedFinancialProgress,
      },
    };
  });
}

const APP_TOOL_GUIDE = `LGED Khulna Progress Tracker — Complete Tool Guide:
1. Adding Projects (Add Project): Click "Add Project" in the sidebar or header. Upload any LGED .xlsx, .xls, .csv, or .pdf progress report at the top of the modal to auto-fill Project Code, Short Name, Full Title, District, Reporting Month, Financial Year, Amount Unit (Tk. in Lakh or BDT), Grouping (Upazila/Component/Category), and all scheme rows automatically — then click "Create Project". You can also pick quick presets (e.g., MVMT, TULO-2, CIBRR-2) or enter fields manually.
2. Editing & Managing Schemes: Open any project from the sidebar to access three tabs — "Progress Table", "Group Summary", and "Fund Allocation". You can filter by Upazila/Component, Status (Completed, In Progress, Time Expired, Cancelled, Not Started), or keyword; click "+ Add Scheme" to add a work; or click Edit/Delete on any scheme row.
3. Import & Export: Inside any project, click "Import Sheet" to append or replace schemes from an Excel, CSV, or PDF file. Click "Export Excel" to download a multi-sheet .xlsx workbook (Progress Report + Summary), or use Print view for hardcopy reports.
4. Google Sheets Live Database (the database): Click "Connect Sheet" to create a new shared Google Sheet (it is created with all 9 default LGED Khulna projects already filled in) or paste an existing Sheet URL/ID to use your own. Everything you edit is written straight back into that Sheet. Sign in with Google to edit - your Google account decides what you may change, based on the Sheet's sharing permissions. You can also copy the "?sheetId=..." link to share synced access across desktop and mobile.
5. Live Team Workspace (Real-Time Sync & Read-Only View): XEN Sir and any viewer opening the portal link can immediately inspect all live projects, progress tables, fund summaries, Excel exports, and print views in Read-Only mode without signing in. To edit, click "Sign in to Edit" and log in with Google - everyone works on the same shared Google Sheet, so all edits are visible to the whole team instantly. The database is the Google Sheet itself: there is no separate server-side copy.
6. Tuk-Tuk AI Voice & PDF Assistant: Type or tap the microphone (in English, Bengali, or Banglish) to ask for project metrics, scheme status breakdowns, downloadable formatted PDF reports, or help with any feature of this tool. Toggle automatic voice replies using the speaker button in the Tuk-Tuk AI header.`;

async function runTuktukCrewPipeline(body: TuktukRequestBody) {
  const { message, history = [], projects = [], activeProjectId } = body;

  const activeProject = activeProjectId
    ? projects.find((p) => p.id === activeProjectId) || null
    : null;

  if (isCasualGreeting(message)) {
    const contextHint = activeProject
      ? `You currently have ${activeProject.code}. ${activeProject.shortName} open (${activeProject.schemes.length} schemes).`
      : `You have ${projects.length} LGED Khulna projects loaded.`;
    return {
      replyText: `Hello! I am Tuk-Tuk AI, your Project Assistant. ${contextHint} Ask me how to use any feature of this tool, check project progress, or request a formatted PDF report anytime. Thank You!`,
      crewTrace: [],
      pdfReport: null,
    };
  }

  const catalog = buildCatalogSummary(projects);

  // ---------------------------------------------------------------------------
  // Deterministic retrieval. The researcher agent decides *what* to pull, this
  // function pulls it - the numbers are never generated by the model.
  // ---------------------------------------------------------------------------
  const computeMatchedRows = (plan: RetrievalPlan) => {
    const finalExtracted = computeMatchedRowsToReport(
      plan,
      projects,
      activeProject
    );

    return finalExtracted.map((e) => ({
      code: e.project.code,
      shortName: e.project.shortName,
      fullName: e.project.fullName,
      district: e.project.district,
      reportingMonth: e.project.reportingMonth,
      currencyUnit: e.project.currencyUnit,
      groupingLabel: e.project.groupingLabel,
      stats: e.stats,
      matchedSchemeCount: e.schemes.length,
      totalSchemeCount: e.project.schemes.length,
      notableSchemes: e.schemes
        .filter(
          (s) =>
            s.status === 'Time Expired' ||
            s.status === 'Cancelled' ||
            s.remainingPayment > 0 ||
            s.physicalProgress < 100
        )
        .slice(0, 15)
        .map((s) => ({
          slNo: s.slNo,
          groupName: s.groupName,
          packageNo: s.packageNo,
          schemeName: s.schemeName.slice(0, 110),
          contractor: s.contractor,
          contractAmount: s.contractAmount,
          amountPaid: s.amountPaid,
          remainingPayment: s.remainingPayment,
          physicalProgress: s.physicalProgress,
          financialProgress: s.financialProgress,
          status: s.status,
          remarks: s.remarks,
        })),
      firstSchemes: e.schemes.slice(0, 8).map((s) => ({
        slNo: s.slNo,
        groupName: s.groupName,
        packageNo: s.packageNo,
        schemeName: s.schemeName.slice(0, 110),
        contractAmount: s.contractAmount,
        amountPaid: s.amountPaid,
        physicalProgress: s.physicalProgress,
        status: s.status,
      })),
    }));
  };


  // ---------------------------------------------------------------------------
  // The CrewAI crew: Researcher -> Analyst -> Writer.
  // ---------------------------------------------------------------------------
  const crewResult = await runCrew({
    message,
    history: history.map((h) => ({ role: h.role, text: h.text })),
    catalog,
    computeMatchedRows,
    activeProjectLabel: activeProject
      ? `${activeProject.code}. ${activeProject.shortName} (${activeProject.schemes.length} schemes)`
      : `All Projects Overview (${projects.length} projects loaded)`,
    appToolGuide: APP_TOOL_GUIDE,
  });

  const plan = crewResult.plan;
  const analysis = crewResult.analysis;
  const writer = crewResult.writer;

  // The same matched rows, in the shape the PDF report needs.
  const finalExtracted = computeMatchedRowsToReport(plan, projects, activeProject);

  const totalExtractedSchemes = finalExtracted.reduce(
    (sum, e) => sum + e.schemes.length,
    0
  );

  const replyText =
    writer.replyText?.trim() ||
    analysis.executiveSummary?.trim() ||
    'I could not build an answer from the current data. Please try asking about a specific project, upazila or status.';

  return {
    replyText,
    crewTrace: [
      {
        agent: 'Researcher Agent',
        role: 'Scope & Record Lookup',
        summary: plan.researchNotes || 'Selected the matching LGED Khulna records.',
      },
      {
        agent: 'Analyst Agent',
        role: 'Financial & Physical Audit',
        summary: `Audited ${finalExtracted.length} project(s), ${totalExtractedSchemes} scheme(s).`,
      },
      {
        agent: 'Tuk-Tuk AI Writer',
        role: 'Report & PDF Formatting',
        summary: plan.wantsPdfReport
          ? `Prepared formatted PDF: "${writer.pdfTitle}"`
          : 'Prepared conversational response',
      },
    ],
    pdfReport: plan.wantsPdfReport
      ? {
          title: writer.pdfTitle || 'LGED Khulna Progress Report',
          subtitle: writer.pdfSubtitle || 'Prepared by Tuk-Tuk AI',
          generatedAt: new Date().toISOString(),
          includeDetailedTable:
            writer.includeDetailedTable && totalExtractedSchemes <= 250,
          executiveSummary: analysis.executiveSummary,
          keyFindings: analysis.keyFindings,
          risksAndActions: analysis.risksAndActions,
          sections: finalExtracted.map((e) => ({
            projectId: e.project.id,
            code: e.project.code,
            shortName: e.project.shortName,
            fullName: e.project.fullName,
            district: e.project.district,
            reportingMonth: e.project.reportingMonth,
            financialYear: e.project.financialYear,
            currencyUnit: e.project.currencyUnit,
            groupingLabel: e.project.groupingLabel,
            stats: e.stats,
            schemes:
              writer.includeDetailedTable && totalExtractedSchemes <= 250
                ? e.schemes
                : e.schemes.slice(0, 60),
          })),
        }
      : null,
  };
}

/**
 * The filtering the crew used, returning the full scheme rows that the PDF
 * report needs.
 */
function computeMatchedRowsToReport(
  plan: RetrievalPlan,
  projects: CompactProject[],
  activeProject: CompactProject | null
) {
  const targetCodes = new Set(
    (plan.targetProjectCodes || []).map((c) => c.trim().toLowerCase())
  );

  let matchedProjects =
    targetCodes.size > 0
      ? projects.filter(
          (p) =>
            targetCodes.has(p.code.toLowerCase()) ||
            targetCodes.has(p.shortName.toLowerCase())
        )
      : projects;

  if (matchedProjects.length === 0) {
    matchedProjects = activeProject ? [activeProject] : projects;
  }

  const groupFilterLower = plan.groupFilter?.trim().toLowerCase() || '';
  const statusFilterLower = plan.statusFilter?.trim().toLowerCase() || '';
  const keywordLower = plan.searchKeyword?.trim().toLowerCase() || '';

  const extracted = matchedProjects
    .map((p) => {
      const schemes = p.schemes.filter((s) => {
        if (groupFilterLower) {
          const gMatch = (s.groupName || '').toLowerCase().includes(groupFilterLower);
          const sgMatch = (s.subGroup || '').toLowerCase().includes(groupFilterLower);
          if (!gMatch && !sgMatch) return false;
        }
        if (statusFilterLower) {
          if ((s.status || '').toLowerCase() !== statusFilterLower) return false;
        }
        if (keywordLower) {
          const hay = `${s.schemeName} ${s.packageNo} ${s.roadId} ${s.contractor} ${s.groupName} ${s.subGroup || ''} ${s.remarks}`.toLowerCase();
          if (!hay.includes(keywordLower)) return false;
        }
        return true;
      });
      return { project: p, schemes, stats: computeProjectStats(schemes) };
    })
    .filter((entry) => entry.schemes.length > 0 || matchedProjects.length === 1);

  return extracted.length > 0
    ? extracted
    : matchedProjects.map((p) => ({
        project: p,
        schemes: p.schemes,
        stats: computeProjectStats(p.schemes),
      }));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', async (_req: Request, res: Response) => {
    let llm = 'not configured';
    let llmReady = false;
    try {
      const config = await resolveLlmConfigAsync();
      llm = config.label;
      llmReady = true;
    } catch {
      llm = 'not configured';
    }

    res.json({
      ok: true,
      crew: 'CrewAI (Researcher -> Analyst -> Writer)',
      llm,
      llmReady,
      // The browser can always listen and speak on its own, so voice keeps
      // working even without a server-side speech model.
      browserSpeech: true,
      stt: isSttConfigured(),
      tts: isTtsConfigured(),
    });
  });

  app.post('/api/tuktuk', async (req: Request, res: Response) => {
    try {
      const body = req.body as TuktukRequestBody;
      if (!body || typeof body.message !== 'string' || !body.message.trim()) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }
      if (!Array.isArray(body.projects)) {
        res.status(400).json({ error: 'Projects array is required.' });
        return;
      }

      const result = await runTuktukCrewPipeline(body);
      res.json(result);
    } catch (err) {
      console.error('Tuktuk Crew error:', err);
      const formatted = formatApiError(
        err,
        'Tuktuk encountered an error processing your request.'
      );
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/tuktuk/transcribe', async (req: Request, res: Response) => {
    try {
      const body = req.body as { audioBase64?: string; mimeType?: string };
      if (!body || typeof body.audioBase64 !== 'string' || !body.audioBase64.trim()) {
        res.status(400).json({ error: 'Audio recording data is required.' });
        return;
      }

      const cleanMimeType =
        (typeof body.mimeType === 'string' && body.mimeType.split(';')[0].trim()) ||
        'audio/webm';

      // A server-side speech model (Whisper and friends). When none is
      // configured the browser does the listening with the Web Speech API, so
      // the app tells the client to use that instead of failing.
      if (!isSttConfigured()) {
        res.status(503).json({
          error:
            'Server-side transcription is not configured. Use the browser microphone instead.',
          useBrowserSpeech: true,
        });
        return;
      }

      const text = await withRetry(() =>
        transcribeAudio(body.audioBase64!, cleanMimeType)
      );

      if (!text) {
        res.status(422).json({ error: 'Could not detect speech in the recording. Please try speaking again.' });
        return;
      }

      res.json({ text });
    } catch (err) {
      console.error('Tuktuk transcribe error:', err);
      const formatted = formatApiError(err, 'Failed to transcribe voice message.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/tuktuk/tts', async (req: Request, res: Response) => {
    try {
      const body = req.body as { text?: string };
      if (!body || typeof body.text !== 'string' || !body.text.trim()) {
        res.status(400).json({ error: 'Text is required for speech synthesis.' });
        return;
      }

      const cleanText = body.text
        .replace(/[*_`#]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 1500);

      // A server-side speech model. When none is configured the browser speaks
      // with the Web Speech API, so the client is told to use that instead of
      // failing.
      if (!isTtsConfigured()) {
        res.status(503).json({
          error:
            'Server-side speech synthesis is not configured. Use the browser voice instead.',
          useBrowserSpeech: true,
        });
        return;
      }

      const { audioBase64, mimeType } = await withRetry(() =>
        synthesizeSpeech(cleanText)
      );

      if (!audioBase64) {
        res.status(502).json({ error: 'Voice synthesis returned empty audio.' });
        return;
      }

      res.json({ audioBase64, mimeType });
    } catch (err) {
      console.error('Tuktuk TTS error:', err);
      const formatted = formatApiError(err, 'Failed to generate voice response.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/parse-project-pdf', async (req: Request, res: Response) => {
    try {
      const { pdfBase64, fileName, defaultGroupName } = req.body as {
        pdfBase64?: string;
        fileName?: string;
        defaultGroupName?: string;
      };

      if (!pdfBase64 || typeof pdfBase64 !== 'string') {
        res.status(400).json({ error: 'PDF content is required.' });
        return;
      }

      // The PDF is opened here and its text is extracted locally, so no vendor
      // specific "upload a PDF" endpoint is needed.
      const extracted = await extractPdfText(pdfBase64);

      if (extracted.likelyScanned || !extracted.text) {
        res.status(422).json({
          error:
            'This PDF looks like a scan (it has no selectable text). Please use the Excel or CSV import instead, or an OCR-ed copy of the report.',
        });
        return;
      }

      const prompt = `Extract the project metadata and ALL individual scheme rows from this LGED progress report (${fileName || 'report.pdf'}).

Here is the plain text of the report:
${extracted.text}

Carefully read EVERY column in each numbered SL row (1, 2, 3, 4...):
- Exclude header rows, column numbering rows (1 2 3 ... 20), Sub-Total rows, Grand Total rows, and signature blocks at the bottom.
- Populate EVERY field from its corresponding column in the PDF row:
  * slNo: SL column
  * groupName: UPAZILA / Component column
  * schemeName: Road ID & Scheme Name column (full text)
  * roadId: numeric Road Id(s) extracted from schemeName
  * packageNo: Package code from Package No. & T. ID. column
  * tenderId: T.ID numeric code
  * lengthKm: Length km column (0 if blank)
  * lengthM: Length m column (0 if blank)
  * nos: Length Nos column (0 if blank)
  * estimatedCost: Estimated Amount (Tk. in Lakh / Taka) column
  * contractor: Name & Address of Contractor column
  * workStartDate: Date of Contract column
  * contractAmount: Contract Amount column
  * physicalProgress: Physical Progress (%) number (0-100)
  * workCompletionDate: Date of Completion as per work order column
  * actualCompletionDate: Actual Date of Completion column ("" if blank)
  * billType: Payment Status -> Type of Bill column
  * amountPaid: Payment Status -> PaymentMade column
  * remainingPayment: Payment Status -> Remaining Payment column
  * financialProgress: Financial Progress (%) number (0-100)
  * remarks: Remarks column
- Default groupName to "${defaultGroupName || 'General'}" only if no upazila/component is listed.

Return ONLY a JSON object, no prose and no markdown fence, with the keys "detectedMeta" and "schemes".
"detectedMeta" holds: shortName, fullName, district, reportingMonth, financialYear, currencyUnit ("BDT" or "Lakh"), groupingLabel ("Upazila", "Component" or "Category").
"schemes" is an array where every item holds: slNo, groupName, subGroup, packageNo, tenderId, roadId, schemeName, contractor, lengthKm, lengthM, nos, estimatedCost, contractAmount, amountPaid, remainingPayment, workStartDate, workCompletionDate, actualCompletionDate, billType, physicalProgress, financialProgress, remarks.`;

      const raw = await withRetry(() =>
        chatCompletion(
          [
            {
              role: 'system',
              content:
                'You are a precise data extraction engine for LGED Bangladesh engineering progress reports. Read every column of every table row carefully and extract all values verbatim. Never invent a value.',
            },
            { role: 'user', content: prompt },
          ],
          { json: true, temperature: 0 }
        )
      );

      const parsed = parseJsonObject(raw) as {
        detectedMeta?: {
          shortName?: string | null;
          fullName?: string | null;
          district?: string | null;
          reportingMonth?: string | null;
          financialYear?: string | null;
          currencyUnit?: string | null;
          groupingLabel?: string | null;
        };
        schemes?: Array<Record<string, unknown>>;
      };

      const rawSchemes = Array.isArray(parsed.schemes) ? parsed.schemes : [];
      const schemes = rawSchemes.map((s, idx) => {
        const phy = Math.round(Number(s.physicalProgress) || 0);
        const contract = Number(s.contractAmount) || 0;
        const paid = Number(s.amountPaid) || 0;
        const rem =
          s.remainingPayment !== undefined && s.remainingPayment !== null
            ? Number(s.remainingPayment) || 0
            : Math.max(0, Math.round((contract - paid) * 100) / 100);
        const fin =
          s.financialProgress !== undefined && s.financialProgress !== null
            ? Math.round(Number(s.financialProgress) || 0)
            : contract > 0
              ? Math.round((paid / contract) * 100)
              : 0;
        const remarks = String(s.remarks || '').trim();
        const combinedStatusText = remarks.toLowerCase();
        const status = combinedStatusText.includes('cancel')
          ? 'Cancelled'
          : combinedStatusText.includes('expired') || combinedStatusText.includes('delay')
            ? 'Time Expired'
            : phy >= 100
              ? 'Completed'
              : phy <= 0
                ? 'Not Started'
                : 'In Progress';

        return {
          id: `pdf-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          slNo: String(s.slNo || idx + 1),
          groupName: String(s.groupName || defaultGroupName || 'General').trim(),
          subGroup: String(s.subGroup || '').trim(),
          packageNo: String(s.packageNo || '').trim(),
          tenderId: String(s.tenderId || '').trim(),
          roadId: String(s.roadId || '').trim(),
          schemeName: String(s.schemeName || `Scheme ${idx + 1}`).trim(),
          contractor: String(s.contractor || '').trim(),
          lengthKm: Number(s.lengthKm) || 0,
          lengthM: Number(s.lengthM) || 0,
          nos: Number(s.nos) || 0,
          estimatedCost: Number(s.estimatedCost) || 0,
          contractAmount: contract,
          amountPaid: paid,
          remainingPayment: rem,
          workStartDate: String(s.workStartDate || '').trim(),
          workCompletionDate: String(s.workCompletionDate || '').trim(),
          actualCompletionDate: String(s.actualCompletionDate || '').trim(),
          billType: String(s.billType || '').trim(),
          physicalProgress: phy,
          financialProgress: fin,
          status,
          remarks,
        };
      });

      const meta = parsed.detectedMeta;
      const unitRaw = (meta?.currencyUnit || '').toLowerCase();
      const grpRaw = (meta?.groupingLabel || '').toLowerCase();

      res.json({
        schemes,
        detectedMeta: meta
          ? {
              shortName: meta.shortName || undefined,
              fullName: meta.fullName || undefined,
              district: meta.district || undefined,
              reportingMonth: meta.reportingMonth || undefined,
              financialYear: meta.financialYear || undefined,
              currencyUnit:
                unitRaw.includes('bdt') || unitRaw.includes('taka') ? 'BDT' : 'Lakh',
              groupingLabel: grpRaw.includes('component')
                ? 'Component'
                : grpRaw.includes('category')
                  ? 'Category'
                  : 'Upazila',
            }
          : undefined,
      });
    } catch (err) {
      console.error('PDF parse error:', err);
      const formatted = formatApiError(err, 'Failed to parse project PDF.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(
    (
      err: unknown,
      req: Request,
      res: Response,
      next: (err?: unknown) => void
    ) => {
      if (req.path.startsWith('/api')) {
        const formatted = formatApiError(err, 'Invalid API request.');
        res.status(formatted.status).json({ error: formatted.message });
        return;
      }
      next(err);
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`LGED Khulna Progress Tracker running on http://0.0.0.0:${port}`);
  });
}

startServer();
