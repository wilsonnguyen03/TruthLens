/**
 * Shared type shapes for future detection / forensic API responses.
 * These are documentation-only (JSDoc); no runtime validation yet.
 *
 * When you add TypeScript or Zod, mirror these definitions there.
 */

/**
 * @typedef {'text'|'image'|'video'|'unknown'} MediaKind
 */

/**
 * @typedef {Object} DetectionModelScore
 * @property {string} id
 * @property {string} label
 * @property {number} score - Typically 0..1 confidence or contribution weight.
 * @property {string} [detail] - Human-readable explanation for the dashboard model list.
 */

/**
 * @typedef {Object} DetectionResult
 * @property {MediaKind} mediaKind
 * @property {string} [verdictLabel] - e.g. "Likely manipulated"
 * @property {number} [verdictConfidence] - 0..100 for gauge display
 * @property {DetectionModelScore[]} [models]
 * @property {Record<string, unknown>} [extras] - Per-mode payloads (heatmaps, frame indices, etc.)
 */

/**
 * Placeholder export so this module is a valid ES module when imported.
 * Remove or replace when you add real types (e.g. export const DetectionResult = {}).
 */
export const ANALYSIS_TYPES_VERSION = 1;
