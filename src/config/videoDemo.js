/**
 * Hardcoded demo playback for the video dashboard (design / MVP).
 * Replace with `analysisResult` segments when the pipeline exists.
 */
export const DEMO_VIDEO_SRC =
  'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';

/** Demo audio for Signal Anomaly panel (CC0 sample). */
export const DEMO_SUSPICIOUS_AUDIO_SRC =
  'https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3';

/** Time window that loops for “suspicious behaviour” on video (seconds). */
export const DEMO_SUSPICIOUS_SEGMENT = {
  startSec: 2.0,
  endSec: 4.35,
};

/** Loop window for suspicious audio demo (clip is short; keep inside file duration). */
export const DEMO_SUSPICIOUS_AUDIO_SEGMENT = {
  startSec: 0.05,
  endSec: 1.85,
};

export const DEMO_FRAME_STRIP = {
  cellCount: 7,
  /** 0-based indices shown as flagged (aligns with segment focus). */
  flaggedIndices: [3, 4],
};
