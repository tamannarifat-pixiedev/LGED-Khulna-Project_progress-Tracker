/**
 * Browser-native speech, so the voice features work with **no API key at all**.
 *
 * The Web Speech API is built into Chrome/Edge:
 *
 *  - `SpeechRecognition` listens with the microphone.
 *  - `speechSynthesis` speaks the answer.
 *
 * Both are free and work offline. The server-side endpoints
 * (`/api/tuktuk/transcribe` and `/api/tuktuk/tts`) are only used when the
 * office has configured a server-side speech model.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}
interface SpeechRecognitionErrorEventLike {
  error?: string;
  message?: string;
}

type SpeechRecognitionCtor = new () => any;

/** The recognition that is currently running, so it can be cancelled. */
let activeRecognition: any = null;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/** True when the browser can listen with the microphone. */
export function isBrowserSpeechRecognitionSupported(): boolean {
  return getRecognitionCtor() !== null;
}

/** True when the browser can speak the answer. */
export function isBrowserSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.speechSynthesis !== 'undefined'
  );
}

export interface BrowserRecognitionOptions {
  lang?: string;
  onPartial?: (text: string) => void;
}


/**
 * Listens once and resolves with the transcript.
 *
 * The user presses the mic, speaks, and the recognition ends on its own after
 * a short pause - the office does not have to hold a button.
 */
export function listenOnce(
  options: BrowserRecognitionOptions = {}
): Promise<string> {
  const Ctor = getRecognitionCtor();
  if (!Ctor) {
    return Promise.reject(
      new Error('This browser cannot listen with the microphone.')
    );
  }

  const lang = options.lang || 'en-US';

  return new Promise<string>((resolve, reject) => {
    let recognition: any;
    try {
      recognition = new Ctor();
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Could not start the microphone.'));
      return;
    }

    recognition.lang = lang;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let settled = false;
    let finalText = '';

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      activeRecognition = null;
      try {
        recognition.stop();
      } catch {
        /* ignore */
      }
      fn();
    };

    activeRecognition = recognition;

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0]?.transcript || '';
        if (result.isFinal) {
          finalText += text;
        } else {
          interim += text;
        }
      }
      if (interim && options.onPartial) options.onPartial(interim);
      if (finalText.trim()) finish(() => resolve(finalText.trim()));
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      const code = event?.error || 'unknown';
      const message =
        code === 'not-allowed' || code === 'service-not-allowed'
          ? 'Microphone permission denied. Please allow mic access in your browser.'
          : code === 'no-speech'
            ? 'No speech detected. Please tap the mic and speak clearly.'
            : code === 'audio-capture'
              ? 'No microphone was found.'
              : `Voice recognition failed (${code}).`;
      finish(() => reject(new Error(message)));
    };

    recognition.onend = () => {
      finish(() => resolve(finalText.trim()));
    };

    try {
      recognition.start();
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Could not start the microphone.'));
    }
  });
}

/**
 * Speaks the text with the browser voice.
 *
 * Resolves when the speech has finished.
 */
export function speakWithBrowser(
  text: string,
  options: { lang?: string } = {}
): Promise<void> {
  if (!isBrowserSpeechSynthesisSupported()) {
    return Promise.reject(new Error('This browser cannot speak.'));
  }

  const synth = window.speechSynthesis;
  try {
    synth.cancel();
  } catch {
    /* ignore */
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = options.lang || 'en-US';

  const voices = synth.getVoices();
  const exact = voices.find((v) => v.lang === utterance.lang);
  const loose = voices.find((v) =>
    v.lang?.toLowerCase().startsWith(utterance.lang.slice(0, 2))
  );
  // Prefer a professional male English voice when available.
  const male =
    voices.find(
      (v) =>
        v.lang?.toLowerCase().startsWith('en') &&
        /male|david|daniel|alex|thomas|mark|paul|james|william|andrew/i.test(
          v.name || ''
        )
    ) ||
    voices.find(
      (v) =>
        v.lang?.toLowerCase().startsWith('en') &&
        !/female|zira|susan|karen|samantha|emily|olivia|ava|sophia/i.test(
          v.name || ''
        )
    );
  if (male) utterance.voice = male;
  else if (exact) utterance.voice = exact;
  else if (loose) utterance.voice = loose;

  return new Promise<void>((resolve, reject) => {
    utterance.onend = () => resolve();
    utterance.onerror = () =>
      reject(new Error('The browser could not speak the answer.'));
    try {
      synth.speak(utterance);
    } catch (err) {
      reject(
        err instanceof Error
          ? err
          : new Error('The browser could not speak the answer.')
      );
    }
  });
}

/** Stops any speech that is currently playing. */
export function stopBrowserSpeech(): void {
  if (!isBrowserSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}

/** Cancels a running microphone recognition. */
export function cancelListening(): void {
  if (!activeRecognition) return;
  try {
    activeRecognition.abort();
  } catch {
    /* ignore */
  }
  activeRecognition = null;
}

