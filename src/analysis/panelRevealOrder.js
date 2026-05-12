/**
 * Canonical order for progressive reveal (video dashboard).
 * Reorder here for product/supervisor without touching overlay UI.
 * Future: live/streaming can advance by actual completion instead of this list.
 */

/** @typedef {'variable'|'sourceIntent'|'map'|'traction'|'detection'|'authenticity'} PanelRevealId */

/** @type {PanelRevealId[]} */
export const VIDEO_PANEL_REVEAL_ORDER = [
  'sourceIntent',
  'traction',
  'map',
  'variable',
  'detection',
  'authenticity',
];
