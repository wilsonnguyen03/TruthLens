# TruthLens — Forensic AI Suite (UI MVP)

React + Vite front-end for a media-verification workflow: **landing input → loading → type-specific dashboard**. This repository is structured for **team collaboration** and future **detection-model integration** (see `docs/DETECTION_MODELS.md` and `src/analysis/`).

**Status:** MVP UI complete with simulated processing and demo data. **No production detection models** are wired in yet.

---

## Features (current)

- **Landing page** (`/`): unified media input (file, text, URL), drag-and-drop, “Analyse” flow.
- **Loading screen** (`/loading`): full-screen progress with rotating messages; duration scales with detected media type (simulated).
- **Dashboards** by route:
  - `/dashboard/text` — language heatmap + text-oriented panels.
  - `/dashboard/image` — spatial tampering + image preview.
  - `/dashboard/video` — signal anomaly + video preview + frame-anomaly placeholder.
- **Propagation map** (Leaflet): interactive map, nodes, fullscreen.
- **Global state** via React Context for non-serializable input (e.g. `File` objects).

---

## Tech stack

| Layer | Choice |
|--------|--------|
| UI | React 19, React Router v6 |
| Build | Vite 5 |
| Styling | Tailwind (CDN in `index.html`), scoped CSS in `src/styles/`, legacy CSS from original exports |
| Charts | Chart.js (CDN, global `Chart`) |
| Map | Leaflet (`leaflet` npm package) |

---

## Repository layout

```
├── docs/
│   └── DETECTION_MODELS.md    # Where to plug in real models / API
├── index.html                 # Vite entry + CDN scripts (Tailwind, Lucide, Chart.js)
├── vite.config.js
├── package.json
├── src/
│   ├── analysis/              # Stubs + types for future detection pipeline
│   │   ├── analysisTypes.js
│   │   ├── detectionPipeline.js
│   │   └── index.js
│   ├── assets/                # Optional static files (.gitkeep)
│   ├── components/            # Reusable UI (MediaInput, LoadingOverlay)
│   ├── context/               # AnalysisContext (input + detected type)
│   ├── pages/                 # Route screens + DashboardBase (embedded HTML)
│   ├── styles/                # global.css, theme.css, layout.css
│   ├── utils/                 # detectMediaType.js (heuristics + simulated duration)
│   ├── App.jsx                # Routes
│   └── main.jsx               # Entry + providers
├── Main Screen/               # Original static export (HTML/CSS; used as raw HTML)
└── Landing Page for User input/  # Original CSS tokens imported in App
```

---

## Prerequisites

- **Node.js** 18+ (or 20+). Vite 5 is pinned for broad compatibility.
- **npm** (comes with Node).

---

## Quick start

```bash
# Install dependencies
npm install

# Development server (default: http://localhost:5173)
npm run dev

# Production build
npm run build

# Preview production build locally
npm run preview
```

---

## Environment variables (future)

When you add a backend or API keys, create a `.env` file (never commit it; see `.gitignore`):

```env
# Example — not used by MVP
# VITE_API_BASE_URL=https://api.example.com
```

Vite exposes only variables prefixed with `VITE_` to client code.

---

## Routing

| Path | Screen |
|------|--------|
| `/` | Landing |
| `/loading` | Processing (requires context from landing) |
| `/dashboard/text` | Text dashboard |
| `/dashboard/image` | Image dashboard |
| `/dashboard/video` | Video dashboard |
| `/dashboard` | Redirects to `/` |
| `*` | Redirects to `/` |

Refreshing a dashboard without prior context redirects home (in-memory context is cleared).

---

## Extending for detection models

1. Read **`docs/DETECTION_MODELS.md`** for the full integration map.
2. Implement **`src/analysis/detectionPipeline.js`** (`runDetectionPipeline`).
3. Extend **`src/context/AnalysisContext.jsx`** with `analysisResult` / job status as needed.
4. Update **`src/pages/LoadingScreen.jsx`** to await the pipeline and pass results into context.
5. Bind **`DashboardText` / `DashboardImage` / `DashboardVideo`** and **`DashboardBase`** to real data instead of DOM-injected placeholders.

---

## Development notes

- **StrictMode** double-mounts in dev; effects that touch DOM or create object URLs must clean up (already handled in image/video dashboards).
- **Chart.js** canvas instances are guarded and destroyed in `DashboardBase` to avoid “canvas already in use” errors.
- **Original HTML** for the main dashboard lives in `Main Screen/index.html` and is injected via `dangerouslySetInnerHTML` in `DashboardBase.jsx` for layout consistency with the legacy export.

---

## Contributing

See **`CONTRIBUTING.md`** for branch workflow and conventions. In short:

1. Create a branch from `main` (or your default branch).
2. Keep changes focused; match existing patterns in `src/`.
3. Run `npm run build` before opening a PR to catch compile errors.
4. Document new environment variables or API contracts in `README.md` or `docs/`.

---

## License

See `package.json` (default project metadata). Add a proper `LICENSE` file when you publish.

---

## Credits

Original landing and dashboard HTML/CSS exports (UXMagic Copilot). React + Vite integration and features added for the DATA7901 capstone workflow.
