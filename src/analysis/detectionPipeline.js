/**
 * Detection pipeline — MVP stub
 *
 * The live app does NOT call this yet. Wire it from `LoadingScreen` (or a worker)
 * when your backend or local models are ready.
 *
 * @see ../../docs/DETECTION_MODELS.md
 */

import { IS_MOCK_MODE } from '../config/mockMode.js';

// import type hints only via JSDoc; see analysisTypes.js

/**
 * Publish a finished APMM payload into the same caches and event channel
 * that the dashboard listens on, so both the real-backend and mock paths
 * trigger identical UI updates.
 *
 * @param {object} payload
 */
function publishApmmPayload(payload) {
  if (typeof window === 'undefined' || !payload) return;
  try {
    if (typeof window.__tlSetApmmLastOutput === 'function') {
      window.__tlSetApmmLastOutput(payload);
    } else {
      window.__tlApmmLastOutput = payload;
      try {
        localStorage.setItem('truthlens.apmm.lastOutput.v1', JSON.stringify(payload));
      } catch {
        /* ignore */
      }
    }
    // Same-tab listeners (e.g. installAuthenticityVerdictFromApmm) don't get
    // the cross-tab `storage` event, so explicitly nudge them to re-render.
    try {
      window.dispatchEvent(new Event('tl-apmm-payload-refresh'));
    } catch {
      /* ignore */
    }
  } catch {
    /* ignore */
  }
}

/**
 * Run the full analysis for the current user input.
 *
 * @param {object} params
 * @param {import('./analysisTypes.js').DetectionResult['mediaKind']} params.mediaKind
 * @param {object} params.analysisInput - Same shape as `AnalysisContext.analysisInput` (file, text, url, inputType)
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<import('./analysisTypes.js').DetectionResult | null>}
 */
export async function runDetectionPipeline({ mediaKind, analysisInput }, options = {}) {
  // MVP: wire video-only detection via backend endpoint.
  if (mediaKind !== 'video') return null;
  const file = analysisInput?.file;
  if (!(file instanceof File)) return null;

  // Mock mode (`npm run dev:mock`): skip the backend and serve a hardcoded
  // payload that matches the real /api/analyse/video shape. Useful for
  // demoing the UI without waiting on the model pipeline.
  if (IS_MOCK_MODE) {
    const { buildMockVideoPayload } = await import('./mockVideoOutput.js');
    const payload = buildMockVideoPayload(file);
    // Brief artificial delay so the LoadingScreen reveal animation still
    // plays out naturally instead of finishing instantly.
    await new Promise((resolve) => {
      const t = setTimeout(resolve, 1500);
      options?.signal?.addEventListener?.('abort', () => {
        clearTimeout(t);
        resolve();
      }, { once: true });
    });
    publishApmmPayload(payload);
    return payload;
  }

  const endpoint = (import.meta?.env?.VITE_VIDEO_ANALYSE_URL || '/api/analyse/video').trim();
  const fd = new FormData();
  // Backend is expected to accept `multipart/form-data`.
  fd.append('file', file, file.name || 'upload.mp4');

  let res;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      body: fd,
      signal: options?.signal,
    });
  } catch (e) {
    throw e;
  }

  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = await res.text().catch(() => '');
  }

  if (!res.ok) {
    const msg = typeof payload === 'string' ? payload : payload?.detail || payload?.message || 'Request failed';
    throw new Error(`[TruthLens] Video analysis failed (${res.status}) ${msg}`);
  }

  publishApmmPayload(payload);
  return payload;
}

/** Clear client-side APMM cache so a new upload cannot flash stale frames/verdict. */
export function clearPersistedApmmOutput() {
  try {
    delete window.__tlApmmLastOutput;
  } catch {
    /* ignore */
  }
  try {
    if (typeof window.__tlSetApmmLastOutput === 'function') {
      window.__tlSetApmmLastOutput(null);
    }
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem('truthlens.apmm.lastOutput.v1');
  } catch {
    /* ignore */
  }
}

/**
 * Optional: progress callback for long-running jobs (0..1).
 * Loading UI can subscribe to this when you implement streaming or polling.
 *
 * @type {null | ((progress: number) => void)}
 */
export let onDetectionProgress = null;
