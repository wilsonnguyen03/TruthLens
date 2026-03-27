/**
 * Detection pipeline — MVP stub
 *
 * The live app does NOT call this yet. Wire it from `LoadingScreen` (or a worker)
 * when your backend or local models are ready.
 *
 * @see ../../docs/DETECTION_MODELS.md
 */

// import type hints only via JSDoc; see analysisTypes.js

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
  void mediaKind;
  void analysisInput;
  void options;

  // TODO: Replace with:
  // - fetch('/api/analyze', { body: FormData, signal })
  // - or invoke a Python sidecar / WebAssembly bundle
  // - return structured DetectionResult for dashboards

  return null;
}

/**
 * Optional: progress callback for long-running jobs (0..1).
 * Loading UI can subscribe to this when you implement streaming or polling.
 *
 * @type {null | ((progress: number) => void)}
 */
export let onDetectionProgress = null;
