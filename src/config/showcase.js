/** Public demo build: one hardcoded image case, no uploads, no backend. */
export const IS_SHOWCASE = String(import.meta.env.VITE_TL_SHOWCASE ?? '').toLowerCase() === 'true';
