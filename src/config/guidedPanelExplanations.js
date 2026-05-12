/**
 * Hardcoded copy for the video guided panel walkthrough (no SSE / narrate API).
 * Edit strings here to tune the step-by-step experience.
 */

/**
 * Row order: Satire, Clickbait, Propaganda, Organic — matches `tuneTopRowLayoutAndSourceIntentPanel` in DashboardBase.
 * Change to e.g. [1, 3, 78, 17] if you align the bars with the bottom justification blurb instead of the default demo bars.
 * @type {number[]}
 */
export const GUIDED_SOURCE_INTENT_BAR_TARGETS_PCT = [16, 33, 41, 10];

/** @type {Record<string, string>} */
export const GUIDED_PANEL_EXPLANATIONS = {
  sourceIntent: [
    'This panel estimates how the content is framed: satire, clickbait, propaganda, or more organic distribution.',
    'The compass is a demo placement; the bars summarize category mix. Later, OpenClaw-style feeds can replace these with live source-intent scores.',
  ].join('\n\n'),

  traction: [
    'Traction charts show how engagement and search interest evolve over a 24-hour window (demo series in this build).',
    'Spikes or divergent lines can flag unusual velocity compared to a typical post — useful context next to detection, not a verdict by itself.',
  ].join('\n\n'),

  map: [
    'The propagation map sketches geographic spread: nodes, links, and optional heat intensity.',
    'In prototype mode this uses a local demo dataset; with live data it would reflect cross-platform spread patterns.',
  ].join('\n\n'),

  variable: [
    'Signal analysis looks at the audio envelope over time. Bars represent energy; the highlighted band flags a suspicious segment aligned with the demo clip.',
    'Use this alongside frame-level scores: audio anomalies can appear even when individual frames look clean.',
  ].join('\n\n'),

  detection: [
    'Each bar is a sampled frame’s manipulation risk from the video model. Taller, warmer bars mean higher suspicion at that timestamp.',
    'Scrub the strip or click a bar to jump the preview; the overlay tracks the face region when MediaPipe can detect it.',
  ].join('\n\n'),

  authenticity: [
    'The verdict ring summarizes calibrated confidence from the assessors once the pipeline has finished.',
    'Flags below the label list notable issues (metadata, temporal, face model, etc.). The breakdown below matches what fullscreen would show.',
  ].join('\n\n'),
};

/**
 * @param {string} panelId — id from `VIDEO_PANEL_REVEAL_ORDER`
 * @returns {string}
 */
export function getGuidedPanelExplanation(panelId) {
  const text = GUIDED_PANEL_EXPLANATIONS[panelId];
  if (text) return text;
  return 'This panel summarizes part of the analysis. Configure copy in `src/config/guidedPanelExplanations.js`.';
}
