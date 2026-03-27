# Detection models — integration guide (post-MVP)

This document describes **where** real forensic / NLP / vision models will plug into TruthLens. The current UI is a **demo MVP**: heuristics, simulated durations, and hardcoded dashboard content.

## High-level flow

1. **User submits input** on the landing page (`MediaInput` → `AnalysisContext.analysisInput`).
2. **Loading screen** (`LoadingScreen`) runs type detection and (later) **analysis pipeline** or job polling.
3. **Results** are stored in context (extend `AnalysisContext` or a dedicated store) and consumed by dashboard routes.
4. **Dashboard panels** render scores, charts, and maps from structured results instead of placeholders.

## Code touchpoints

| Area | Purpose |
|------|---------|
| `src/analysis/detectionPipeline.js` | **Stub** — replace `runDetectionPipeline` with real calls (HTTP to your API, WebGPU, or worker). |
| `src/analysis/analysisTypes.js` | **JSDoc shapes** — align API responses with these types for consistent UI binding. |
| `src/utils/detectMediaType.js` | Heuristic routing only; may stay client-side or be duplicated server-side. |
| `src/context/AnalysisContext.jsx` | Add `analysisResult`, `analysisStatus`, `error` when wiring backend. |
| `src/pages/LoadingScreen.jsx` | Await pipeline or poll job; navigate when `status === 'complete'`. |
| `src/pages/DashboardText.jsx` / `Image` / `Video` | Bind panels to `analysisResult` (highlights, heatmaps, model lists). |
| `src/pages/DashboardBase.jsx` | Charts/map: inject real series and node data from results. |

## Suggested backend contract (example)

- `POST /api/analyze` with `{ inputType, fileUrl | text | url }` → `{ jobId }`
- `GET /api/analyze/:jobId` → `{ status, result }`

Or synchronous `POST` returning full `DetectionResult` for small payloads.

## Security notes

- Never commit API keys; use `.env` (see `.gitignore`).
- Validate and size-limit uploads server-side.
- For user-generated content, sanitize anything rendered as HTML.

## Testing the stub

`runDetectionPipeline` in `detectionPipeline.js` resolves to `null` by default. Wire it in `LoadingScreen` when ready and replace `null` handling with navigation + result storage.
