# TruthLens - Forensic AI Suite (UI MVP)

TruthLens is a React + Vite front-end for media verification workflows:
landing input -> loading -> type-specific dashboard.

This repo keeps the production app in the root and stores UX export artifacts in
`lovable/` as a design reference.

![dashboard](screenshots/dashboard.png)

## Current Status

- Dashboard workflow is functional and runs from the root project.
- Detection models are still stubbed (see `docs/DETECTION_MODELS.md` and `src/analysis/`).

## Project Structure

```text
Starter Pack/
├── docs/
│   └── DETECTION_MODELS.md
├── lovable/
│   ├── landing-page-user-input/   # UX export snapshot
│   └── main-screen/               # UX export snapshot
├── src/
│   ├── analysis/
│   ├── components/
│   ├── context/
│   ├── pages/
│   ├── styles/
│   ├── utils/
│   ├── App.jsx
│   └── main.jsx
├── index.html
├── package.json
└── vite.config.js
```

## Prerequisites

- Node.js 18+ (Node.js 20+ recommended)
- npm

## Local Development

```bash
npm install
npm run dev
```

Default local URL: `http://localhost:5173`

If port 5173 is busy:

```bash
npm run dev -- --port 5174
```

## Build and Preview

```bash
npm run build
npm run preview
```

## Routes

| Path | Screen |
|------|--------|
| `/` | Landing |
| `/loading` | Processing |
| `/dashboard/text` | Text dashboard |
| `/dashboard/image` | Image dashboard |
| `/dashboard/video` | Video dashboard |
| `/dashboard` | Redirects to `/` |
| `*` | Redirects to `/` |

## Notes for Contributors

- Keep runtime app logic inside root-level `src/`.
- Treat `lovable/` as reference assets; do not wire app runtime to duplicated configs there.
- Before opening a PR, run:
  - `npm run build`
- Keep code comments minimal and focused on non-obvious logic.

## Credits

Original landing/dashboard export assets were generated via UXMagic Copilot and
are preserved in `lovable/`. TruthLens React/Vite integration and dashboard
behavior are maintained in the root project.
