/**
 * Prototype demo mode: `npm run dev:prototype` (Vite mode `prototype`, see `.env.prototype`).
 * Default `npm run dev` keeps the original loading → `/dashboard/*` flow.
 */
export const isPrototypeDemo = import.meta.env.VITE_TRUTHLENS_PROTOTYPE === 'true';
