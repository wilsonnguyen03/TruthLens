/**
 * Single source of truth for "are we running in mock mode?".
 *
 * Mock mode skips all backend calls (video analysis + panel narrative
 * streaming) so the frontend can be demoed without FastAPI running.
 *
 * Activated by either:
 *   - `npm run dev:mock` (Vite sets `import.meta.env.MODE === 'mock'`), OR
 *   - a `.env.mock` file at the project root with `VITE_TL_MOCK=true`
 *     (loaded automatically by Vite when --mode mock is used; also acts as a
 *     fallback if MODE propagation is ever disrupted).
 */

const TL_MOCK = String(import.meta.env.VITE_TL_MOCK ?? '').toLowerCase();

export const IS_MOCK_MODE =
  import.meta.env.MODE === 'mock' || TL_MOCK === 'true' || TL_MOCK === '1';

if (typeof window !== 'undefined' && IS_MOCK_MODE) {
  try {
    console.info('[TruthLens] MOCK mode enabled — backend not contacted');
  } catch {
    /* ignore */
  }
}
