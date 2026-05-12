/**
 * Hardcoded video analysis payload used when running `npm run dev:mock`.
 *
 * Shape mirrors the live `/api/analyse/video` response produced by
 * `_analyse_with_apmm()` in backend/server.py (lines 243-260) so every
 * dashboard panel can render identically with or without the backend.
 *
 * Replace any field with a real exported response by copying the JSON body
 * from devtools Network tab into MOCK_VIDEO_OUTPUT below.
 */

// 16 evenly spaced frames across ~30 s with two suspicious peaks (around
// 9 s and 18 s) so the Frame Analysis strip + Peak/Cleanest chips look real.
const MOCK_FRAMES = [
  { index: 0, timestamp: 0.0, fake_prob: 0.08 },
  { index: 1, timestamp: 2.0, fake_prob: 0.12 },
  { index: 2, timestamp: 4.0, fake_prob: 0.18 },
  { index: 3, timestamp: 6.0, fake_prob: 0.31 },
  { index: 4, timestamp: 8.0, fake_prob: 0.62 },
  { index: 5, timestamp: 10.0, fake_prob: 0.78 },
  { index: 6, timestamp: 12.0, fake_prob: 0.55 },
  { index: 7, timestamp: 14.0, fake_prob: 0.27 },
  { index: 8, timestamp: 16.0, fake_prob: 0.21 },
  { index: 9, timestamp: 18.0, fake_prob: 0.49 },
  { index: 10, timestamp: 20.0, fake_prob: 0.71 },
  { index: 11, timestamp: 22.0, fake_prob: 0.34 },
  { index: 12, timestamp: 24.0, fake_prob: 0.16 },
  { index: 13, timestamp: 26.0, fake_prob: 0.11 },
  { index: 14, timestamp: 28.0, fake_prob: 0.09 },
  { index: 15, timestamp: 30.0, fake_prob: 0.07 },
];

export const MOCK_VIDEO_OUTPUT = {
  verdict: 'uncertain',
  calibrated_score: 0.48,
  raw_score: 0.4612,
  uncertainty: 0.22,
  assessors: {
    metadata: {
      score: 0.18,
      flags: [],
    },
    temporal: {
      score: 0.27,
      flags: [],
    },
    face_gend: {
      score: 0.51,
      flags: ['gend_uncertain'],
      n_face_crops: 24,
      device_used: 'cpu',
    },
  },
  frames: MOCK_FRAMES,
  container_metadata: {
    container: 'mp4',
    duration_sec: 30.0,
    width: 1920,
    height: 1080,
    fps: 30,
    has_audio: true,
    codec: 'h264',
    bit_rate: 4500000,
  },
  source_filename: '',
  logged_to_casestore: false,
};

/**
 * Build a fresh deep-cloned mock payload, filling in `source_filename` from
 * the chosen file so downstream UI (e.g. APMM debug panel) shows the real
 * file name even though no model ran.
 *
 * @param {File | null | undefined} file
 * @returns {object} payload matching the live /api/analyse/video shape
 */
export function buildMockVideoPayload(file) {
  const payload = JSON.parse(JSON.stringify(MOCK_VIDEO_OUTPUT));
  if (file && typeof file.name === 'string' && file.name) {
    payload.source_filename = file.name;
  }
  return payload;
}
