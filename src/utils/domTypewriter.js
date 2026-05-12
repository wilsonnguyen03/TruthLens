/**
 * Character-at-a-time reveal for plain-text DOM nodes (no React).
 * Full text is stored on `dataset.tlTypewriterSrc` on first run.
 * @param {HTMLElement} el
 * @param {{ msPerChar?: number; startDelayMs?: number }} [options]
 * @returns {() => void} cancel
 */
export function startDomTypewriter(el, options = {}) {
  if (!el || !(el instanceof HTMLElement)) return () => {};

  const msPerChar = Number(options.msPerChar) > 0 ? Number(options.msPerChar) : 16;
  const startDelayMs = Number(options.startDelayMs) >= 0 ? Number(options.startDelayMs) : 120;

  try {
    el.__tlTypewriterCancel?.();
  } catch {
    /* ignore */
  }

  const src =
    (el.dataset.tlTypewriterSrc && String(el.dataset.tlTypewriterSrc)) ||
    String(el.textContent || '').trim();
  el.dataset.tlTypewriterSrc = src;
  el.textContent = '';

  let cancelled = false;
  let startTid = null;
  let intervalId = null;

  const finish = () => {
    el.textContent = src;
    try {
      delete el.__tlTypewriterCancel;
    } catch {
      /* ignore */
    }
  };

  const cancel = () => {
    cancelled = true;
    window.clearTimeout(startTid);
    if (intervalId != null) window.clearInterval(intervalId);
    try {
      delete el.__tlTypewriterCancel;
    } catch {
      /* ignore */
    }
  };

  if (!src.length) {
    return cancel;
  }

  el.__tlTypewriterCancel = cancel;

  let idx = 0;
  startTid = window.setTimeout(() => {
    if (cancelled) return;
    intervalId = window.setInterval(() => {
      if (cancelled) return;
      idx += 1;
      if (idx >= src.length) {
        window.clearInterval(intervalId);
        intervalId = null;
        finish();
        return;
      }
      el.textContent = src.slice(0, idx);
    }, msPerChar);
  }, startDelayMs);

  return cancel;
}

/** Stop animation and show full stored text (e.g. when collapsing a panel). */
export function restoreDomTypewriterProse(el) {
  if (!el || !(el instanceof HTMLElement)) return;
  try {
    el.__tlTypewriterCancel?.();
  } catch {
    /* ignore */
  }
  const src = el.dataset.tlTypewriterSrc;
  if (src != null) el.textContent = String(src);
}
