import { useEffect, useRef } from 'react';
import lottie, { AnimationItem } from 'lottie-web';

export type TukTukRoboMode = 'idle' | 'speaking' | 'thinking' | 'alert' | 'jump';

interface TukTukRoboAnimationProps {
  mode?: TukTukRoboMode;
  className?: string;
}

type RawLottieData = Record<string, unknown>;

const ROBO_JSON_URL = '/assets/aistudio/chatbot_881c8d95.json';

const SPEED_BY_MODE: Record<TukTukRoboMode, number> = {
  idle: 1,
  speaking: 1.25,
  thinking: 1.35,
  alert: 1.15,
  jump: 1.2,
};

let cachedRoboJsonPromise: Promise<RawLottieData> | null = null;

function loadRoboData(): Promise<RawLottieData> {
  if (!cachedRoboJsonPromise) {
    cachedRoboJsonPromise = fetch(ROBO_JSON_URL)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load Tuk-Tuk AI animation (${res.status})`);
        }
        return res.json() as Promise<RawLottieData>;
      })
      .catch((err) => {
        cachedRoboJsonPromise = null;
        throw err;
      });
  }
  return cachedRoboJsonPromise;
}

function applyChatbotViewBox(container: HTMLDivElement | null) {
  if (!container) return;
  const svg = container.querySelector('svg');
  if (!svg) return;
  // Crop tightly around the waving robot, antenna, and "HELLO!" speech bubble
  svg.setAttribute('viewBox', '18 40 342 292');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.classList.add('w-full', 'h-full', 'block');
}

export function TukTukRoboAnimation({
  mode = 'idle',
  className = 'h-9 w-9',
}: TukTukRoboAnimationProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<AnimationItem | null>(null);
  const modeRef = useRef<TukTukRoboMode>(mode);
  modeRef.current = mode;

  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;

    void loadRoboData()
      .then((rawData) => {
        if (cancelled || !containerRef.current) return;

        // Clone per animation instance so lottie-web mutations never collide
        const instanceData = JSON.parse(JSON.stringify(rawData)) as RawLottieData;
        const anim = lottie.loadAnimation({
          container: containerRef.current,
          renderer: 'svg',
          loop: true,
          autoplay: true,
          animationData: instanceData,
          rendererSettings: {
            preserveAspectRatio: 'xMidYMid meet',
          },
        });

        animRef.current = anim;

        const handleReady = () => {
          if (cancelled) return;
          applyChatbotViewBox(containerRef.current);
          anim.setSpeed(SPEED_BY_MODE[modeRef.current]);
        };

        anim.addEventListener('DOMLoaded', handleReady);
      })
      .catch((err) => {
        console.error('Tuk-Tuk AI Lottie load error:', err);
      });

    return () => {
      cancelled = true;
      if (animRef.current) {
        animRef.current.destroy();
        animRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const anim = animRef.current;
    if (!anim) return;
    anim.setSpeed(SPEED_BY_MODE[mode]);
  }, [mode]);

  return (
    <div
      ref={containerRef}
      className={`overflow-hidden flex items-center justify-center ${className}`}
      aria-hidden="true"
    />
  );
}
