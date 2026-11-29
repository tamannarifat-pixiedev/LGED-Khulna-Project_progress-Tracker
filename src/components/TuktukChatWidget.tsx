import { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  Send,
  FileDown,
  Loader2,
  Trash2,
  ArrowUpRight,
  CheckCircle2,
  Mic,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Project } from '../types';
import {
  downloadTuktukPdfReport,
  TuktukPdfReport,
} from '../utils/pdfReportGenerator';
import {
  TukTukRoboAnimation,
  TukTukRoboMode,
} from './TukTukRoboAnimation';
import {
  cancelListening,
  isBrowserSpeechRecognitionSupported,
  listenOnce,
  speakWithBrowser,
  stopBrowserSpeech,
} from '../utils/browserSpeech';

interface CrewStep {
  agent: string;
  role: string;
  summary: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  viaVoice?: boolean;
  crewTrace?: CrewStep[];
  pdfReport?: TuktukPdfReport | null;
  error?: boolean;
}

interface TuktukChatWidgetProps {
  projects: Project[];
  activeProjectId: string | null;
  onSelectProject: (projectId: string) => void;
}

const CREW_LOADING_STEPS = [
  '1/3 Researcher Agent: Scanning LGED Khulna projects...',
  '2/3 Analyst Agent: Auditing financials & progress...',
  '3/3 Tuk-Tuk AI Writer: Formatting PDF report...',
];

const WELCOME_GREETING_TEXT =
  'Hello! I am Tuk-Tuk AI, your Project Assistant. Ask me how to use any feature of this tool, or tap the mic for project insights and formatted PDF reports. Thank You!';

let welcomeAudioFetchPromise: Promise<string | null> | null = null;
let welcomeGreetingHandledForLoad = false;

/**
 * Fetches the welcome voice from the server.
 *
 * Returns `null` when the office has no server-side speech model - the
 * browser then speaks the greeting with its own (free) voice engine.
 */
async function fetchWelcomeTtsDataUrl(
  parseFn: typeof parseJsonResponse
): Promise<string | null> {
  if (!welcomeAudioFetchPromise) {
    welcomeAudioFetchPromise = (async () => {
      try {
        const res = await fetch('/api/tuktuk/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: WELCOME_GREETING_TEXT }),
        });
        const data = await parseFn<{
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        }>(res, 'Could not generate welcome voice.');
        if (!res.ok || !data.audioBase64) {
          return null;
        }
        return `data:${data.mimeType || 'audio/mpeg'};base64,${data.audioBase64}`;
      } catch {
        return null;
      }
    })().catch(() => null);
  }
  return welcomeAudioFetchPromise;
}

function getSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/aac',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Failed to encode audio recording.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Could not read audio recording.'));
    reader.readAsDataURL(blob);
  });
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

async function parseJsonResponse<T = Record<string, unknown>>(
  res: Response,
  fallbackError: string
): Promise<T> {
  const raw = await res.text();
  if (!raw || !raw.trim()) {
    throw new Error(fallbackError);
  }
  const trimmed = raw.trim();
  if (trimmed.startsWith('<')) {
    throw new Error(
      `Server returned an unexpected HTML response (HTTP ${res.status}). Please try again in a moment.`
    );
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    throw new Error(fallbackError);
  }
}


export function TuktukChatWidget({
  projects,
  activeProjectId,
  onSelectProject,
}: TuktukChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [loadingStepIdx, setLoadingStepIdx] = useState(0);

  const [autoVoice, setAutoVoice] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [playingMsgId, setPlayingMsgId] = useState<string | null>(null);
  const [loadingAudioMsgId, setLoadingAudioMsgId] = useState<string | null>(null);
  const [welcomeBannerState, setWelcomeBannerState] = useState<
    'hidden' | 'tap-to-hear' | 'speaking'
  >('hidden');

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: WELCOME_GREETING_TEXT,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const discardRecordingRef = useRef(false);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const activePlayRequestRef = useRef(0);
  const preloadedWelcomeUrlRef = useRef<string | null>(null);

  const stopAudio = useCallback(() => {
    activePlayRequestRef.current += 1;
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
    }
    // Also stop the browser voice, when it is the one talking.
    stopBrowserSpeech();
    setPlayingMsgId(null);
    setLoadingAudioMsgId(null);
    setWelcomeBannerState('hidden');
  }, []);

  const playPreloadedWelcomeSync = useCallback(() => {
    const dataUrl = preloadedWelcomeUrlRef.current;
    if (!dataUrl) {
      // No preloaded audio: speak it with the browser voice instead.
      if (welcomeGreetingHandledForLoad) return;
      welcomeGreetingHandledForLoad = true;
      setPlayingMsgId('welcome');
      setWelcomeBannerState('speaking');
      void speakWithBrowser(WELCOME_GREETING_TEXT)
        .catch(() => undefined)
        .finally(() => {
          setPlayingMsgId(null);
          setWelcomeBannerState('hidden');
        });
      return;
    }
    if (welcomeGreetingHandledForLoad) return;
    welcomeGreetingHandledForLoad = true;

    if (!audioElRef.current) {
      audioElRef.current = new Audio();
    }
    const audio = audioElRef.current;
    const reqId = ++activePlayRequestRef.current;
    if (audio.src !== dataUrl) {
      audio.src = dataUrl;
    }
    audio.onended = () => {
      if (activePlayRequestRef.current === reqId) {
        setPlayingMsgId(null);
        setWelcomeBannerState('hidden');
      }
    };
    audio.onerror = () => {
      if (activePlayRequestRef.current === reqId) {
        setPlayingMsgId(null);
        setWelcomeBannerState('hidden');
      }
    };

    setPlayingMsgId('welcome');
    setWelcomeBannerState('speaking');
    const playPromise = audio.play();
    if (playPromise) {
      playPromise.catch(() => {
        if (activePlayRequestRef.current === reqId) {
          setPlayingMsgId(null);
          setWelcomeBannerState('hidden');
        }
      });
    }
  }, []);

  const releaseMediaStream = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (welcomeGreetingHandledForLoad) return;
    let cancelled = false;
    let removeGestureListeners: (() => void) | null = null;

    void fetchWelcomeTtsDataUrl(parseJsonResponse)
      .then((dataUrl) => {
        if (cancelled || welcomeGreetingHandledForLoad) return;

        // No server-side voice model: the browser speaks the greeting with
        // its own free voice engine.
        if (!dataUrl) {
          setPlayingMsgId('welcome');
          setWelcomeBannerState('speaking');
          void speakWithBrowser(WELCOME_GREETING_TEXT)
            .catch(() => undefined)
            .finally(() => {
              if (cancelled) return;
              welcomeGreetingHandledForLoad = true;
              setPlayingMsgId(null);
              setWelcomeBannerState('hidden');
            });
          return;
        }

        audioCacheRef.current.set('welcome', dataUrl);
        preloadedWelcomeUrlRef.current = dataUrl;

        if (!audioElRef.current) {
          audioElRef.current = new Audio();
        }
        const audio = audioElRef.current;
        const reqId = ++activePlayRequestRef.current;
        audio.src = dataUrl;
        audio.onended = () => {
          if (activePlayRequestRef.current === reqId) {
            setPlayingMsgId(null);
            setWelcomeBannerState('hidden');
          }
        };
        audio.onerror = () => {
          if (activePlayRequestRef.current === reqId) {
            setPlayingMsgId(null);
            setWelcomeBannerState('hidden');
          }
        };

        const tryPlay = audio.play();
        if (tryPlay) {
          tryPlay
            .then(() => {
              if (cancelled) return;
              welcomeGreetingHandledForLoad = true;
              setPlayingMsgId('welcome');
              setWelcomeBannerState('speaking');
            })
            .catch((err) => {
              if (cancelled || welcomeGreetingHandledForLoad) return;
              const isAutoplayBlocked =
                err instanceof Error && err.name === 'NotAllowedError';
              if (!isAutoplayBlocked) return;

              setWelcomeBannerState('tap-to-hear');
              const handleFirstGesture = (ev: Event) => {
                const target = ev.target as HTMLElement | null;
                if (removeGestureListeners) removeGestureListeners();
                if (
                  target?.closest('[data-tuktuk-welcome-dismiss="true"]') ||
                  target?.closest('[data-tuktuk-mic="true"]')
                ) {
                  welcomeGreetingHandledForLoad = true;
                  setWelcomeBannerState('hidden');
                  return;
                }
                if (target?.closest('[data-tuktuk-welcome-banner="true"]')) {
                  return;
                }
                if (!cancelled) {
                  playPreloadedWelcomeSync();
                }
              };
              window.addEventListener('pointerdown', handleFirstGesture, {
                capture: true,
                once: true,
              });
              window.addEventListener('keydown', handleFirstGesture, {
                capture: true,
                once: true,
              });
              removeGestureListeners = () => {
                window.removeEventListener('pointerdown', handleFirstGesture, {
                  capture: true,
                });
                window.removeEventListener('keydown', handleFirstGesture, {
                  capture: true,
                });
              };
            });
        }
      })
      .catch(() => {
        // Non-fatal if TTS service is temporarily unavailable
      });

    return () => {
      cancelled = true;
      if (removeGestureListeners) removeGestureListeners();
    };
  }, [playPreloadedWelcomeSync]);

  useEffect(() => {
    return () => {
      stopAudio();
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        discardRecordingRef.current = true;
        mediaRecorderRef.current.stop();
      }
      releaseMediaStream();
    };
  }, [stopAudio, releaseMediaStream]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isSending, isTranscribing, isOpen]);

  useEffect(() => {
    if (!isSending) {
      setLoadingStepIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setLoadingStepIdx((prev) => (prev + 1) % CREW_LOADING_STEPS.length);
    }, 1600);
    return () => window.clearInterval(timer);
  }, [isSending]);

  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  const activeProject = activeProjectId
    ? projects.find((p) => p.id === activeProjectId) || null
    : null;

  const quickPrompts = activeProject
    ? [
        `${activeProject.code}. ${activeProject.shortName} progress report PDF`,
        `${activeProject.shortName} incomplete & delayed schemes`,
        `How to import Excel or PDF into this project?`,
        `All projects summary PDF`,
      ]
    : [
        'How to add a project from Excel or PDF?',
        'How to sync with Google Sheets?',
        '03. VRRP progress report PDF',
        'All projects portfolio summary PDF',
      ];

  const speakText = useCallback(
    async (msgId: string, text: string) => {
      if (playingMsgId === msgId) {
        stopAudio();
        return;
      }

      stopAudio();
      const requestId = activePlayRequestRef.current;
      setVoiceError(null);

      try {
        let dataUrl = audioCacheRef.current.get(msgId);
        if (!dataUrl) {
          setLoadingAudioMsgId(msgId);

          // Prefer the server-side voice model when the office has one.
          let serverAudio: string | null = null;
          try {
            const res = await fetch('/api/tuktuk/tts', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text }),
            });
            const data = await parseJsonResponse<{
              audioBase64?: string;
              mimeType?: string;
              error?: string;
            }>(res, 'Could not generate voice reply.');
            if (res.ok && data.audioBase64) {
              serverAudio = `data:${data.mimeType || 'audio/mpeg'};base64,${data.audioBase64}`;
            }
          } catch {
            // No server-side speech model - the browser speaks instead.
            serverAudio = null;
          }

          if (!serverAudio) {
            // The browser has its own voice engine (Web Speech API). It is
            // free, needs no key, and speaks Bengali as well as English.
            setLoadingAudioMsgId(null);
            if (activePlayRequestRef.current !== requestId) return;
            setPlayingMsgId(msgId);
            await speakWithBrowser(text);
            if (activePlayRequestRef.current === requestId) {
              setPlayingMsgId(null);
            }
            return;
          }

          dataUrl = serverAudio;
          audioCacheRef.current.set(msgId, dataUrl);
        }

        if (activePlayRequestRef.current !== requestId) {
          return;
        }

        setLoadingAudioMsgId(null);

        if (!audioElRef.current) {
          audioElRef.current = new Audio();
        }
        const audio = audioElRef.current;
        audio.src = dataUrl;
        audio.onended = () => {
          if (activePlayRequestRef.current === requestId) {
            setPlayingMsgId(null);
          }
        };
        audio.onerror = () => {
          if (activePlayRequestRef.current === requestId) {
            setPlayingMsgId(null);
          }
        };

        setPlayingMsgId(msgId);
        await audio.play();
      } catch (err) {
        if (activePlayRequestRef.current === requestId) {
          setLoadingAudioMsgId(null);
          setPlayingMsgId(null);
          const isAutoplayBlocked =
            err instanceof Error && err.name === 'NotAllowedError';
          if (!isAutoplayBlocked) {
            setVoiceError(
              err instanceof Error ? err.message : 'Voice playback failed.'
            );
          }
        }
      }
    },
    [playingMsgId, stopAudio]
  );

  const handleSendMessage = async (
    textOverride?: string,
    options?: { viaVoice?: boolean }
  ) => {
    const query = (textOverride ?? input).trim();
    if (!query || isSending) return;

    const viaVoice = Boolean(options?.viaVoice);
    setVoiceError(null);
    stopAudio();

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query,
      viaVoice,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!textOverride) setInput('');
    setIsSending(true);

    try {
      const compactProjects = projects.map((p) => ({
        id: p.id,
        code: p.code,
        shortName: p.shortName,
        fullName: p.fullName,
        district: p.district,
        reportingMonth: p.reportingMonth,
        financialYear: p.financialYear,
        currencyUnit: p.currencyUnit,
        groupingLabel: p.groupingLabel,
        description: p.description,
        schemes: p.schemes.map((s) => ({
          id: s.id,
          slNo: s.slNo,
          groupName: s.groupName,
          subGroup: s.subGroup,
          packageNo: s.packageNo,
          tenderId: s.tenderId,
          roadId: s.roadId,
          schemeName: s.schemeName,
          contractor: s.contractor,
          lengthKm: s.lengthKm,
          lengthM: s.lengthM,
          nos: s.nos,
          estimatedCost: s.estimatedCost,
          contractAmount: s.contractAmount,
          amountPaid: s.amountPaid,
          remainingPayment: s.remainingPayment,
          workStartDate: s.workStartDate,
          workCompletionDate: s.workCompletionDate,
          actualCompletionDate: s.actualCompletionDate,
          billType: s.billType,
          physicalProgress: s.physicalProgress,
          financialProgress: s.financialProgress,
          status: s.status,
          remarks: s.remarks,
        })),
      }));

      const res = await fetch('/api/tuktuk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          history: nextMessages
            .filter((m) => m.id !== 'welcome' && !m.error)
            .slice(-6)
            .map((m) => ({ role: m.role, text: m.text })),
          projects: compactProjects,
          activeProjectId,
        }),
      });

      const data = await parseJsonResponse<{
        replyText?: string;
        crewTrace?: CrewStep[];
        pdfReport?: TuktukPdfReport | null;
        error?: string;
      }>(res, `Request failed (${res.status})`);
      if (!res.ok) {
        throw new Error(data?.error || `Request failed (${res.status})`);
      }

      const replyText = data.replyText || 'Report ready!';
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: replyText,
        crewTrace: data.crewTrace,
        pdfReport: data.pdfReport || null,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setIsSending(false);

      if (viaVoice || autoVoice) {
        void speakText(assistantMsg.id, replyText);
      }
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : 'Could not reach Tuk-Tuk AI backend.';
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: errMsg,
          error: true,
        },
      ]);
      setIsSending(false);
    }
  };

  const handleStartRecording = async () => {
    if (isSending || isTranscribing || isRecording) return;
    welcomeGreetingHandledForLoad = true;
    setVoiceError(null);
    stopAudio();

    // -------------------------------------------------------------------------
    // Preferred path: the browser listens with the Web Speech API.
    // It is free, needs no API key, and understands Bengali, Banglish and
    // English. The user simply speaks and the transcript appears.
    // -------------------------------------------------------------------------
    if (isBrowserSpeechRecognitionSupported()) {
      setIsRecording(true);
      try {
        const transcript = await listenOnce({ lang: 'en-US' });
        setIsRecording(false);
        const text = (transcript || '').trim();
        if (!text) {
          setVoiceError('No speech detected. Please tap the mic and speak clearly.');
          return;
        }
        await handleSendMessage(text, { viaVoice: true });
      } catch (err) {
        setIsRecording(false);
        setVoiceError(
          err instanceof Error ? err.message : 'Voice recognition failed.'
        );
      }
      return;
    }

    // -------------------------------------------------------------------------
    // Fallback: record the audio and let the server transcribe it. This needs
    // a server-side speech model (Whisper and friends).
    // -------------------------------------------------------------------------
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setVoiceError('Voice recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mimeType = getSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      discardRecordingRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const shouldDiscard = discardRecordingRef.current;
        const chunks = audioChunksRef.current;
        const recordedMime =
          recorder.mimeType || mimeType || chunks[0]?.type || 'audio/webm';

        audioChunksRef.current = [];
        mediaRecorderRef.current = null;
        releaseMediaStream();
        setIsRecording(false);

        if (shouldDiscard || chunks.length === 0) {
          return;
        }

        const audioBlob = new Blob(chunks, { type: recordedMime });
        if (audioBlob.size < 400) {
          setVoiceError('Recording too short. Please tap the mic and speak clearly.');
          return;
        }

        setIsTranscribing(true);
        try {
          const audioBase64 = await blobToBase64(audioBlob);
          const res = await fetch('/api/tuktuk/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64,
              mimeType: recordedMime,
            }),
          });
          const data = await parseJsonResponse<{
            text?: string;
            error?: string;
            useBrowserSpeech?: boolean;
          }>(res, 'Could not transcribe voice.');
          if (!res.ok) {
            throw new Error(data?.error || 'Could not transcribe voice.');
          }
          const transcript = (data.text || '').trim();
          if (!transcript) {
            throw new Error('No speech detected. Please try again.');
          }
          setIsTranscribing(false);
          await handleSendMessage(transcript, { viaVoice: true });
        } catch (err) {
          setIsTranscribing(false);
          setVoiceError(
            err instanceof Error ? err.message : 'Voice transcription failed.'
          );
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch (err) {
      releaseMediaStream();
      setIsRecording(false);
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission denied. Please allow mic access in your browser.'
          : err instanceof Error
            ? err.message
            : 'Could not start microphone.';
      setVoiceError(msg);
    }
  };

  const handleStopRecording = (discard = false) => {
    // The browser recognition is stopped by aborting it.
    if (isBrowserSpeechRecognitionSupported()) {
      cancelListening();
      setIsRecording(false);
      return;
    }

    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      releaseMediaStream();
      setIsRecording(false);
      return;
    }
    discardRecordingRef.current = discard;
    recorder.stop();
  };

  const handleClearChat = () => {
    stopAudio();
    audioCacheRef.current.clear();
    setVoiceError(null);
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: 'Chat cleared! I am Tuk-Tuk AI — ask me anything about using this tool, or request any LGED Khulna project report or PDF.',
      },
    ]);
  };

  const handleToggleAutoVoice = () => {
    setAutoVoice((prev) => {
      const next = !prev;
      if (!next) {
        stopAudio();
      }
      return next;
    });
  };

  const roboMode: TukTukRoboMode = voiceError
    ? 'alert'
    : isSending || isTranscribing
      ? 'thinking'
      : playingMsgId || isRecording
        ? 'speaking'
        : 'idle';

  return (
    <div className="fixed bottom-8 right-5 sm:bottom-10 sm:right-6 z-40 no-print flex flex-col items-end">
      {/* Expanded Chat Window */}
      {isOpen && (
        <div className="mb-3 w-[calc(100vw-2.25rem)] sm:w-[420px] h-[540px] max-h-[76vh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 bg-teal-700 text-white flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <TukTukRoboAnimation
                mode={roboMode}
                className="h-11 w-11 shrink-0 drop-shadow-[0_2px_6px_rgba(9,39,56,0.35)]"
              />
              <div className="min-w-0">
                <div className="text-sm font-semibold leading-tight">
                  Tuk-Tuk AI
                </div>
                <div className="text-[11px] text-teal-100 truncate">
                  {activeProject
                    ? `Context: ${activeProject.code}. ${activeProject.shortName}`
                    : `${projects.length} LGED Projects Ready`}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleToggleAutoVoice}
                className={`rounded-lg p-1.5 transition-colors ${
                  autoVoice
                    ? 'bg-white/15 text-white hover:bg-white/25'
                    : 'text-teal-200 hover:bg-white/15 hover:text-white'
                }`}
                title={
                  autoVoice
                    ? 'Auto voice reply is ON (tap to mute)'
                    : 'Auto voice reply is OFF (tap to unmute)'
                }
                aria-label={
                  autoVoice ? 'Mute auto voice reply' : 'Enable auto voice reply'
                }
              >
                {autoVoice ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={handleClearChat}
                className="rounded-lg p-1.5 text-teal-100 hover:bg-white/15 hover:text-white transition-colors"
                title="Clear conversation"
                aria-label="Clear conversation"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-teal-100 hover:bg-white/15 hover:text-white transition-colors"
                title="Minimize Tuk-Tuk AI"
                aria-label="Close Tuk-Tuk AI chat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages Feed */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5 bg-[#f8fafc] soft-scroll"
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isPlaying = playingMsgId === msg.id;
              const isLoadingAudio = loadingAudioMsgId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isUser
                        ? 'bg-teal-700 text-white rounded-br-sm'
                        : msg.error
                          ? 'bg-rose-50 border border-rose-200 text-rose-800 rounded-bl-sm'
                          : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-2xs'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">
                      {isUser && msg.viaVoice && (
                        <Mic className="inline-block h-3 w-3 mr-1 -mt-0.5 text-teal-200" />
                      )}
                      {msg.text}
                    </div>

                    {/* Voice Playback Control on Assistant Messages */}
                    {!isUser && !msg.error && (
                      <div className="mt-2 flex items-center">
                        <button
                          type="button"
                          onClick={() => void speakText(msg.id, msg.text)}
                          disabled={isLoadingAudio}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                            isPlaying
                              ? 'bg-teal-700 text-white hover:bg-teal-800'
                              : 'bg-slate-100 text-slate-600 hover:bg-teal-50 hover:text-teal-800'
                          } disabled:opacity-60`}
                          aria-label={isPlaying ? 'Stop voice playback' : 'Listen to voice reply'}
                        >
                          {isLoadingAudio ? (
                            <>
                              <Loader2 className="h-3 w-3 animate-spin" />
                              <span>Preparing voice...</span>
                            </>
                          ) : isPlaying ? (
                            <>
                              <Square className="h-2.5 w-2.5 fill-current" />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3 w-3" />
                              <span>Listen</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {/* Agent Pipeline Trace */}
                    {msg.crewTrace && msg.crewTrace.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-1">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Agent Pipeline
                        </div>
                        {msg.crewTrace.map((step, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-1.5 text-[11px] text-slate-500"
                          >
                            <CheckCircle2 className="h-3 w-3 text-teal-600 shrink-0 mt-0.5" />
                            <span>
                              <strong className="text-slate-700 font-medium">
                                {step.agent}:
                              </strong>{' '}
                              {step.summary}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Formatted PDF Download Card */}
                    {msg.pdfReport && (
                      <div className="mt-3 rounded-xl border border-teal-200 bg-teal-50/60 p-3 space-y-2.5">
                        <div>
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-700">
                            Formatted PDF Report Ready
                          </div>
                          <div className="text-xs font-semibold text-slate-900 mt-0.5 leading-snug">
                            {msg.pdfReport.title}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {msg.pdfReport.sections.length} project(s) ·{' '}
                            {msg.pdfReport.sections.reduce(
                              (acc, s) => acc + s.stats.totalSchemes,
                              0
                            )}{' '}
                            scheme(s)
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => downloadTuktukPdfReport(msg.pdfReport!)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 transition-colors shadow-2xs"
                          >
                            <FileDown className="h-3.5 w-3.5" />
                            <span>Download PDF</span>
                          </button>

                          {msg.pdfReport.sections.length === 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                onSelectProject(msg.pdfReport!.sections[0].projectId)
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                            >
                              <span>Open Project</span>
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Transcribing Voice State */}
            {isTranscribing && (
              <div className="flex items-end justify-end">
                <div className="rounded-2xl rounded-br-sm bg-teal-50 border border-teal-200 px-3.5 py-2 text-xs text-teal-800 flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700 shrink-0" />
                  <span>Understanding your voice...</span>
                </div>
              </div>
            )}

            {/* Agent Working State */}
            {isSending && (
              <div className="flex items-start">
                <div className="rounded-2xl rounded-bl-sm bg-white border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600 shadow-2xs flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700 shrink-0" />
                  <span>{CREW_LOADING_STEPS[loadingStepIdx]}</span>
                </div>
              </div>
            )}

            {/* Quick Suggestion Chips on initial load */}
            {messages.length <= 1 && !isSending && !isTranscribing && (
              <div className="pt-1 space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Quick Report Requests
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSendMessage(prompt)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:border-teal-600 hover:bg-teal-50/50 hover:text-teal-800 transition-colors text-left"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Voice Error Notice */}
          {voiceError && (
            <div className="px-3 py-2 bg-rose-50 border-t border-rose-200 flex items-center justify-between gap-2 text-[11px] text-rose-700 shrink-0">
              <span className="truncate">{voiceError}</span>
              <button
                type="button"
                onClick={() => setVoiceError(null)}
                className="text-rose-500 hover:text-rose-800 shrink-0"
                aria-label="Dismiss voice error"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
          >
            {isRecording ? (
              <>
                <div className="flex-1 flex items-center justify-between rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-600 animate-pulse shrink-0" />
                    <span className="font-medium truncate">
                      Listening... {formatDuration(recordingSeconds)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStopRecording(true)}
                    className="text-[11px] font-medium text-rose-600 hover:text-rose-800 ml-2 shrink-0"
                  >
                    Cancel
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleStopRecording(false)}
                  className="inline-flex h-9 px-3 items-center justify-center gap-1.5 rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors shrink-0 text-xs font-medium"
                  aria-label="Stop recording and send voice"
                  title="Stop & Send"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Send</span>
                </button>
              </>
            ) : (
              <>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask or tap mic to speak..."
                  disabled={isSending || isTranscribing}
                  className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  data-tuktuk-mic="true"
                  onClick={() => void handleStartRecording()}
                  disabled={isSending || isTranscribing}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-600 hover:bg-teal-50 hover:text-teal-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors shrink-0"
                  aria-label="Speak to Tuk-Tuk AI"
                  title="Speak in Bengali, Banglish, or English"
                >
                  <Mic className="h-4 w-4" />
                </button>
                <button
                  type="submit"
                  disabled={!input.trim() || isSending || isTranscribing}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors shrink-0"
                  aria-label="Send message to Tuk-Tuk AI"
                >
                  <Send className="h-4 w-4" />
                </button>
              </>
            )}
          </form>
        </div>
      )}

      {/* Floating Site-Open Voice Greeting Indicator */}
      {!isOpen && welcomeBannerState !== 'hidden' && (
        <div className="mb-1.5 flex items-center gap-2 rounded-2xl bg-white/95 backdrop-blur-xs border border-teal-200 shadow-lg pl-2 pr-2 py-1.5 max-w-[265px]">
          <button
            type="button"
            data-tuktuk-welcome-banner="true"
            onClick={() => {
              if (welcomeBannerState === 'tap-to-hear') {
                playPreloadedWelcomeSync();
              } else {
                setIsOpen(true);
              }
            }}
            className="flex items-center gap-1.5 min-w-0 text-left"
          >
            <TukTukRoboAnimation
              mode="speaking"
              className="h-10 w-10 shrink-0 drop-shadow-[0_2px_6px_rgba(15,118,110,0.28)]"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-900 leading-tight truncate">
                Hello! I&apos;m Tuk-Tuk AI
              </div>
              <div className="text-[10px] font-medium text-teal-700 flex items-center gap-1 mt-0.5">
                <Volume2 className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  {welcomeBannerState === 'speaking'
                    ? 'Speaking welcome...'
                    : 'Tap to hear voice greeting'}
                </span>
              </div>
            </div>
          </button>
          <button
            type="button"
            data-tuktuk-welcome-dismiss="true"
            onClick={(e) => {
              e.stopPropagation();
              welcomeGreetingHandledForLoad = true;
              stopAudio();
            }}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors shrink-0"
            aria-label="Dismiss voice greeting"
            title="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Floating Bottom-Right Background-Free Tuk-Tuk AI Launcher Button */}
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className={
          isOpen
            ? 'group h-14 w-14 rounded-2xl flex flex-col items-center justify-center gap-1 bg-teal-700 hover:bg-teal-800 text-white shadow-lg hover:shadow-xl border border-teal-600/40 transition-all'
            : 'group h-24 w-24 flex flex-col items-center justify-center bg-transparent border-0 shadow-none p-0 cursor-pointer transition-transform hover:scale-105 active:scale-95 focus:outline-none'
        }
        aria-label="Open Tuk-Tuk AI Report Assistant"
        title="Tuk-Tuk AI — Voice & PDF Report Assistant"
      >
        {isOpen ? (
          <>
            <X className="h-5 w-5 text-white" />
            <span className="text-[10px] font-medium leading-none text-teal-100">
              Close
            </span>
          </>
        ) : (
          <>
            <TukTukRoboAnimation
              mode={roboMode}
              className="h-[78px] w-24 drop-shadow-[0_4px_12px_rgba(15,118,110,0.32)]"
            />
            <span className="-mt-1 text-[11px] font-bold tracking-tight leading-none text-teal-800 drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)]">
              Tuk-Tuk AI
            </span>
          </>
        )}
      </button>
    </div>
  );
}
