/**
 * Hardcoded panel-narrative copy used when running in mock mode
 * (`npm run dev:mock`). The streaming text shown in
 * `GuidedLoadingOverlay` and the guided panel walkthrough comes from
 * here instead of `/api/narrate/panel-stream`.
 *
 * Panel ids match `VIDEO_PANEL_REVEAL_ORDER` in
 * `src/analysis/panelRevealOrder.js`.
 *
 * @type {Record<string, string>}
 */
export const MOCK_NARRATIVES = {
  sourceIntent:
    'Looking at where this video came from and how it was framed: signals suggest a politically charged framing with mixed clickbait and propaganda cues.',
  traction:
    'Cross-checking how the video has spread: engagement is rising on Twitter and Instagram, with a steadier search-interest curve.',
  map:
    'Mapping out where the video has been shared: activity is concentrated in a few regions with secondary cross-platform reposts.',
  variable:
    'Listening to the audio envelope for unusual energy patterns: a brief suspicious segment is flagged near the start of the clip.',
  detection:
    'Looking at each frame for tampering signals: most frames are clean, with two short bursts of higher manipulation risk.',
  authenticity:
    'Combining all assessors into a single verdict: calibrated confidence places this video in the uncertain band.',
};

/**
 * @param {string} panelId
 * @returns {string}
 */
export function getMockNarrative(panelId) {
  return MOCK_NARRATIVES[panelId] ?? '';
}
