/**
 * Staggered dashboard population for video “all at once” mode (and guided “skip all”).
 */
import { VIDEO_PANEL_REVEAL_ORDER } from './panelRevealOrder.js';
import { GUIDED_SOURCE_INTENT_BAR_TARGETS_PCT } from '../config/guidedPanelExplanations.js';
import { isPrototypeDemo } from '../config/truthlensMode.js';
import {
  mountLeafletPropagationMap,
  buildDefaultPropagationDataset,
  findMainGridPanelSection,
  refreshPropagationMapAfterLayout,
} from '../pages/DashboardBase.jsx';

function getChartsRef() {
  try {
    return window.__tlChartsRef;
  } catch {
    return null;
  }
}

function resizeAllCharts() {
  try {
    if (window.Chart?.getChart) {
      document.querySelectorAll('canvas').forEach((canvas) => {
        window.Chart.getChart(canvas)?.resize?.();
      });
    }
    window.dispatchEvent(new Event('resize'));
  } catch {
    /* ignore */
  }
}

function applyIntentFull(ref) {
  try {
    const ch = ref?.current?.intent;
    if (!ch?.data) return;
    ch.data.datasets[0].data = [45, 30, 15, 10];
    ch.data.datasets[0].backgroundColor = ['#ef4444', '#f59e0b', '#06b6d4', '#4b5563'];
    ch.update('active');
  } catch {
    /* chart canvas may be gone in video mode */
  }
}

function applyDetectionDoughnutFull(ref) {
  try {
    const ch = ref?.current?.detection;
    if (!ch?.data) return;
    ch.data.datasets[0].data = [40, 30, 20, 10];
    ch.data.datasets[0].backgroundColor = ['#06b6d4', '#8b5cf6', '#f59e0b', '#10b981'];
    ch.update('active');
  } catch {
    /* detection canvas replaced by frame anomaly UI in video mode */
  }
}

function applyTractionFull(ref) {
  try {
    const t = ref?.current?.traction;
    if (t?.data?.datasets?.[0]) {
      t.data.datasets[0].data = [12, 19, 45, 120, 145, 160, 155];
      t.update('active');
    }
    const g = ref?.current?.googlePopularity;
    if (g?.data?.datasets?.[0]) {
      g.data.datasets[0].data = [8, 18, 36, 62, 74, 69, 58];
      g.update('active');
    }
  } catch {
    /* ignore */
  }
}

function applyWaveformFull(ref) {
  try {
    const ch = ref?.current?.waveform;
    if (!ch?.data?.datasets?.[0]) return;
    const barCount = 40;
    const flaggedStart = 14;
    const flaggedEnd = 18;
    const envelope = Array.from({ length: barCount }, (_, i) => {
      const t = i / (barCount - 1);
      const baseline = 0.22 + Math.sin(t * Math.PI) * 0.18;
      const inFlag = i >= flaggedStart && i <= flaggedEnd;
      const spike = inFlag ? 0.42 + (1 - Math.abs(i - 16) / 2) * 0.28 : 0;
      return Math.min(0.98, baseline + spike);
    });
    ch.data.datasets[0].data = envelope;
    ch.update('active');
  } catch {
    /* ignore */
  }
}

function remountMapFullDataset() {
  if (!isPrototypeDemo) return;
  const mapPanelSection = Array.from(document.querySelectorAll('section')).find((s) =>
    s.textContent?.includes('Propagation Map'),
  );
  const mapViewport = mapPanelSection?.querySelector('.map-bg');
  if (!mapViewport) return;
  try {
    mapViewport.__tlPropagationCleanup?.();
  } catch {
    /* ignore */
  }
  mountLeafletPropagationMap(mapViewport, buildDefaultPropagationDataset());
}

function undimAuthenticity() {
  const sec = findMainGridPanelSection('authenticity');
  if (!sec) return;
  sec.classList.remove('opacity-40');
  try {
    window.dispatchEvent(new Event('tl-apmm-payload-refresh'));
  } catch {
    /* ignore */
  }
}

function dimAuthenticityStart() {
  const sec = findMainGridPanelSection('authenticity');
  if (!sec) return;
  sec.classList.add('opacity-40', 'transition-opacity', 'duration-500');
}

function smoothstep01(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Target waveform envelope (same geometry as `applyWaveformFull`). */
function buildWaveformTargetEnvelope() {
  const barCount = 40;
  const flaggedStart = 14;
  const flaggedEnd = 18;
  return Array.from({ length: barCount }, (_, i) => {
    const t = i / (barCount - 1);
    const baseline = 0.22 + Math.sin(t * Math.PI) * 0.18;
    const inFlag = i >= flaggedStart && i <= flaggedEnd;
    const spike = inFlag ? 0.42 + (1 - Math.abs(i - 16) / 2) * 0.28 : 0;
    return Math.min(0.98, baseline + spike);
  });
}

/**
 * Animate traction platform distribution bars (HTML) from 0% to targets.
 * @param {{ section?: HTMLElement | null; durationMs?: number; rowDelayMs?: number }} [opts]
 * @returns {() => void}
 */
export function animateTractionPlatformBarsInPlace(opts = {}) {
  const durationMs = Number(opts.durationMs) > 0 ? Number(opts.durationMs) : 1800;
  const rowDelayMs = Number(opts.rowDelayMs) >= 0 ? Number(opts.rowDelayMs) : 110;
  const sec = opts.section instanceof HTMLElement ? opts.section : findMainGridPanelSection('traction');
  if (!sec) return () => {};

  const rows = Array.from(sec.querySelectorAll('[data-tl-traction-platform-row]'));
  const items = rows
    .map((row) => {
      const fill = row.querySelector('[data-tl-traction-platform-fill="1"]');
      const pctEl = row.querySelector('[data-tl-traction-platform-pct="1"]');
      if (!fill || !pctEl) return null;
      const m = String(pctEl.textContent || '').match(/(\d+(?:\.\d+)?)/);
      const fromLabel = m ? parseFloat(m[1]) : 0;
      const styleW = String(fill.getAttribute('style') || '').match(/width:\s*([\d.]+)%/);
      const fromStyle = styleW ? parseFloat(styleW[1]) : fromLabel;
      const target = Math.min(100, Math.max(0, fromStyle || fromLabel || 0));
      return { fill, pctEl, target };
    })
    .filter(Boolean);

  const stop = { cancelled: false };
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();

  items.forEach(({ fill, pctEl }) => {
    fill.style.width = '0%';
    pctEl.textContent = '0%';
  });

  const tick = (now) => {
    if (stop.cancelled) return;
    let allDone = true;
    items.forEach(({ fill, pctEl, target }, i) => {
      const tRow = now - start - i * rowDelayMs;
      const u = tRow <= 0 ? 0 : smoothstep01(tRow / durationMs);
      const v = lerp(0, target, u);
      fill.style.width = `${v}%`;
      pctEl.textContent = `${Math.round(v)}%`;
      if (u < 1) allDone = false;
    });
    if (!allDone) requestAnimationFrame(tick);
    else {
      items.forEach(({ fill, pctEl, target }) => {
        fill.style.width = `${target}%`;
        pctEl.textContent = `${Math.round(target)}%`;
      });
    }
  };
  requestAnimationFrame(tick);
  return () => {
    stop.cancelled = true;
  };
}

const AUTH_RING_CIRC = 502;

/**
 * Animate Source Intent HTML bars from 0% to their targets (labels count up).
 * Row i starts at i * rowDelayMs; each row eases over durationMs (staggered start, same duration).
 * @param {{ durationMs?: number; rowDelayMs?: number; section?: HTMLElement | null }} [opts]
 * @returns {() => void}
 */
export function animateSourceIntentBiasBarsInPlace(opts = {}) {
  const durationMs = Number(opts.durationMs) > 0 ? Number(opts.durationMs) : 2000;
  const rowDelayMs = Number(opts.rowDelayMs) >= 0 ? Number(opts.rowDelayMs) : 130;
  const sec = opts.section instanceof HTMLElement ? opts.section : findMainGridPanelSection('sourceIntent');
  if (!sec) return () => {};
  const rows = Array.from(sec.querySelectorAll('[data-tl-source-intent-row]'));
  const items = rows
    .map((row, i) => {
      const fill = row.querySelector('[data-tl-source-intent-fill="1"]');
      const pctEl = row.querySelector('[data-tl-source-intent-pct="1"]');
      if (!fill || !pctEl) return null;
      const hardcoded = GUIDED_SOURCE_INTENT_BAR_TARGETS_PCT[i];
      let target =
        typeof hardcoded === 'number' && Number.isFinite(hardcoded)
          ? Math.min(100, Math.max(0, hardcoded))
          : NaN;
      if (!Number.isFinite(target)) {
        const m = String(pctEl.textContent || '').match(/(\d+(?:\.\d+)?)/);
        const fromLabel = m ? parseFloat(m[1]) : 0;
        const styleW = String(fill.getAttribute('style') || '').match(/width:\s*([\d.]+)%/);
        const fromStyle = styleW ? parseFloat(styleW[1]) : fromLabel;
        target = Math.min(100, Math.max(0, fromStyle || fromLabel || 0));
      }
      return { fill, pctEl, target };
    })
    .filter(Boolean);

  const stop = { cancelled: false };
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();

  items.forEach(({ fill, pctEl }) => {
    fill.style.width = '0%';
    pctEl.textContent = '0%';
  });

  const tick = (now) => {
    if (stop.cancelled) return;
    let allDone = true;
    items.forEach(({ fill, pctEl, target }, i) => {
      const tRow = now - start - i * rowDelayMs;
      const u = tRow <= 0 ? 0 : smoothstep01(tRow / durationMs);
      const v = lerp(0, target, u);
      fill.style.width = `${v}%`;
      pctEl.textContent = `${Math.round(v)}%`;
      if (u < 1) allDone = false;
    });
    if (!allDone) requestAnimationFrame(tick);
    else {
      items.forEach(({ fill, pctEl, target }) => {
        fill.style.width = `${target}%`;
        pctEl.textContent = `${Math.round(target)}%`;
      });
    }
  };
  requestAnimationFrame(tick);
  return () => {
    stop.cancelled = true;
  };
}

/**
 * Animate authenticity confidence label and ring from 0 to the rendered target.
 * @param {{ durationMs?: number }} [opts]
 * @returns {() => void}
 */
export function animateAuthenticityVerdictMetrics(opts = {}) {
  const durationMs = Number(opts.durationMs) > 0 ? Number(opts.durationMs) : 1200;
  const sec = findMainGridPanelSection('authenticity');
  if (!sec) return () => {};
  const ring = sec.querySelector('[data-tl-auth-ring="1"]');
  const confEl = sec.querySelector('[data-tl-auth-confidence="1"]');
  if (!ring || !confEl) return () => {};

  const raw = String(confEl.textContent || '').trim();
  const m = raw.match(/(\d+(?:\.\d+)?)/);
  const targetPct = m ? Math.min(100, Math.max(0, parseFloat(m[1]))) : 0;
  if (!Number.isFinite(targetPct) || targetPct <= 0) {
    return () => {};
  }
  const targetOffset = Math.round(AUTH_RING_CIRC * (1 - targetPct / 100));

  const stop = { cancelled: false };
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();

  confEl.textContent = '0%';
  ring.setAttribute('stroke-dashoffset', String(AUTH_RING_CIRC));

  const tick = (now) => {
    if (stop.cancelled) return;
    const u = smoothstep01((now - start) / durationMs);
    const pct = lerp(0, targetPct, u);
    confEl.textContent = `${Math.round(pct)}%`;
    const off = lerp(AUTH_RING_CIRC, targetOffset, u);
    ring.setAttribute('stroke-dashoffset', String(Math.round(off)));
    if (u < 1) requestAnimationFrame(tick);
    else {
      confEl.textContent = `${Math.round(targetPct)}%`;
      ring.setAttribute('stroke-dashoffset', String(targetOffset));
    }
  };
  requestAnimationFrame(tick);
  return () => {
    stop.cancelled = true;
  };
}

/**
 * Tween charts for one guided step (simulated “live” fill).
 * @param {string} panelId — phase id from `VIDEO_PANEL_REVEAL_ORDER`
 * @param {{ durationMs?: number }} [opts]
 * @returns {() => void} cancel
 */
export function animatePanelReveal(panelId, opts = {}) {
  const durationMs = Number(opts.durationMs) > 0 ? Number(opts.durationMs) : 1250;
  const ref = getChartsRef();
  const stop = { cancelled: false };

  if (!ref?.current) {
    return () => {};
  }

  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const tick = (now) => {
    if (stop.cancelled) return;
    const u = smoothstep01((now - start) / durationMs);
    const r = getChartsRef();
    try {
      switch (panelId) {
        case 'sourceIntent': {
          const ch = r?.current?.intent;
          if (ch?.data?.datasets?.[0]) {
            const to = [45, 30, 15, 10];
            const from0 = ch.data.datasets[0].data;
            const from = to.map((_, i) => Number(from0[i]) || 0);
            ch.data.datasets[0].data = to.map((v, i) => lerp(from[i], v, u));
            if (u >= 1) {
              ch.data.datasets[0].backgroundColor = ['#ef4444', '#f59e0b', '#06b6d4', '#4b5563'];
            }
            ch.update('none');
          }
          const d = r?.current?.detection;
          if (d?.data?.datasets?.[0]) {
            const to = [40, 30, 20, 10];
            const from0 = d.data.datasets[0].data;
            const from = to.map((_, i) => Number(from0[i]) || 0);
            d.data.datasets[0].data = to.map((v, i) => lerp(from[i], v, u));
            if (u >= 1) {
              d.data.datasets[0].backgroundColor = ['#06b6d4', '#8b5cf6', '#f59e0b', '#10b981'];
            }
            d.update('none');
          }
          break;
        }
        case 'traction': {
          const t = r?.current?.traction;
          const tgtT = [12, 19, 45, 120, 145, 160, 155];
          if (t?.data?.datasets?.[0]) {
            const from0 = t.data.datasets[0].data;
            const from = tgtT.map((_, i) => Number(from0[i]) || 0);
            t.data.datasets[0].data = tgtT.map((v, i) => lerp(from[i], v, u));
            t.update('none');
          }
          const g = r?.current?.googlePopularity;
          const tgtG = [8, 18, 36, 62, 74, 69, 58];
          if (g?.data?.datasets?.[0]) {
            const from0 = g.data.datasets[0].data;
            const from = tgtG.map((_, i) => Number(from0[i]) || 0);
            g.data.datasets[0].data = tgtG.map((v, i) => lerp(from[i], v, u));
            g.update('none');
          }
          break;
        }
        case 'variable': {
          const ch = r?.current?.waveform;
          if (ch?.data?.datasets?.[0]) {
            const target = buildWaveformTargetEnvelope();
            const from0 = ch.data.datasets[0].data;
            const from = target.map((_, i) => Number(from0[i]) || 0.04);
            ch.data.datasets[0].data = target.map((v, i) => lerp(from[i], v, u));
            ch.update('none');
          }
          break;
        }
        case 'map': {
          if (u >= 1 && isPrototypeDemo) {
            remountMapFullDataset();
          } else if (u >= 1) {
            refreshPropagationMapAfterLayout(null);
          }
          break;
        }
        default:
          break;
      }
    } catch {
      /* ignore */
    }

    resizeAllCharts();
    if (u < 1) {
      requestAnimationFrame(tick);
    } else {
      const rFinal = getChartsRef();
      try {
        switch (panelId) {
          case 'sourceIntent':
            applyIntentFull(rFinal);
            applyDetectionDoughnutFull(rFinal);
            break;
          case 'traction':
            applyTractionFull(rFinal);
            break;
          case 'variable':
            applyWaveformFull(rFinal);
            break;
          case 'map':
            if (isPrototypeDemo) remountMapFullDataset();
            else refreshPropagationMapAfterLayout(null);
            break;
          default:
            break;
        }
      } catch {
        /* ignore */
      }
      resizeAllCharts();
    }
  };

  requestAnimationFrame(tick);

  return () => {
    stop.cancelled = true;
  };
}

/**
 * @param {{ stepMs?: number; onDone?: () => void }} [opts]
 */
export function runVideoStagedDashboardFill(opts = {}) {
  const stepMs = Number(opts.stepMs) > 0 ? Number(opts.stepMs) : 420;
  const ref = getChartsRef();
  if (!ref?.current) {
    opts.onDone?.();
    return () => {};
  }

  dimAuthenticityStart();

  const timeouts = [];
  let acc = 0;
  VIDEO_PANEL_REVEAL_ORDER.forEach((phaseId) => {
    const tid = window.setTimeout(() => {
      const r = getChartsRef();
      switch (phaseId) {
        case 'variable':
          applyWaveformFull(r);
          break;
        case 'sourceIntent':
          applyIntentFull(r);
          applyDetectionDoughnutFull(r);
          animateSourceIntentBiasBarsInPlace({ durationMs: 2000, rowDelayMs: 130 });
          break;
        case 'map':
          remountMapFullDataset();
          break;
        case 'traction':
          applyTractionFull(r);
          animateTractionPlatformBarsInPlace({ durationMs: 1800, rowDelayMs: 110 });
          break;
        case 'detection':
          try {
            if (typeof window.__tlApplyVideoFramePayload === 'function') {
              window.__tlApplyVideoFramePayload();
            }
          } catch {
            /* ignore */
          }
          break;
        case 'authenticity':
          undimAuthenticity();
          break;
        default:
          break;
      }
      resizeAllCharts();
      if (phaseId === 'authenticity') {
        opts.onDone?.();
      }
    }, acc);
    timeouts.push(tid);
    acc += stepMs;
  });

  return () => {
    timeouts.forEach((id) => window.clearTimeout(id));
  };
}
