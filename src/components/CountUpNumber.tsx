import { useEffect, useRef, useState } from 'react';

interface CountUpNumberProps {
  value: number;
  /** When true, only animates the first non-zero reveal during initial load (e.g. header KPIs). */
  onlyOnIntro?: boolean;
}

export function CountUpNumber({ value, onlyOnIntro = false }: CountUpNumberProps) {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [display, setDisplay] = useState<number>(() =>
    prefersReduced || value === 0 ? value : 0,
  );
  const animatedRef = useRef(false);
  const introOpenRef = useRef(true);

  useEffect(() => {
    if (!onlyOnIntro) return;
    const t = window.setTimeout(() => {
      introOpenRef.current = false;
    }, 6000);
    return () => window.clearTimeout(t);
  }, [onlyOnIntro]);

  useEffect(() => {
    if (prefersReduced || value === 0) {
      setDisplay(value);
      return;
    }

    if (animatedRef.current || (onlyOnIntro && !introOpenRef.current)) {
      setDisplay(value);
      return;
    }

    animatedRef.current = true;
    let rafId = 0;
    const t0 = performance.now();
    const dur = Math.min(1400, 600 + value * 25);
    setDisplay(0);

    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(value * eased));
      if (p < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplay(value);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, onlyOnIntro, prefersReduced]);

  return <>{display}</>;
}
