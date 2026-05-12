import { useEffect, useState } from 'react';

/**
 * Reveal `fullText` character-by-character while `active` is true.
 * @param {string} fullText
 * @param {boolean} active
 * @param {{ msPerChar?: number; charsPerTick?: number; startDelayMs?: number }} [options]
 */
export function useTypewriterText(fullText, active, options = {}) {
  const msPerChar = Number(options.msPerChar) > 0 ? Number(options.msPerChar) : 16;
  const charsPerTick = Number(options.charsPerTick) > 0 ? Math.floor(Number(options.charsPerTick)) : 0;
  const startDelayMs = Number(options.startDelayMs) >= 0 ? Number(options.startDelayMs) : 120;

  const [visibleText, setVisibleText] = useState('');
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    if (!active) {
      setVisibleText('');
      setIsComplete(false);
      return undefined;
    }

    const full = String(fullText ?? '');
    setVisibleText('');
    setIsComplete(false);

    let cancelled = false;
    let idx = 0;
    let startTid = null;
    let intervalId = null;
    let rafId = 0;

    const finish = () => {
      if (cancelled) return;
      setVisibleText(full);
      setIsComplete(true);
    };

    if (full.length === 0) {
      setIsComplete(true);
      return () => {
        cancelled = true;
      };
    }

    if (charsPerTick > 0) {
      const step = () => {
        if (cancelled) return;
        idx = Math.min(full.length, idx + charsPerTick);
        setVisibleText(full.slice(0, idx));
        if (idx >= full.length) {
          setIsComplete(true);
          return;
        }
        rafId = requestAnimationFrame(step);
      };

      startTid = window.setTimeout(() => {
        if (cancelled) return;
        rafId = requestAnimationFrame(step);
      }, startDelayMs);

      return () => {
        cancelled = true;
        window.clearTimeout(startTid);
        cancelAnimationFrame(rafId);
      };
    }

    startTid = window.setTimeout(() => {
      if (cancelled) return;
      intervalId = window.setInterval(() => {
        if (cancelled) return;
        idx += 1;
        if (idx >= full.length) {
          window.clearInterval(intervalId);
          intervalId = null;
          finish();
          return;
        }
        setVisibleText(full.slice(0, idx));
      }, msPerChar);
    }, startDelayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(startTid);
      if (intervalId != null) window.clearInterval(intervalId);
    };
  }, [fullText, active, msPerChar, charsPerTick, startDelayMs]);

  return { visibleText, isComplete };
}
