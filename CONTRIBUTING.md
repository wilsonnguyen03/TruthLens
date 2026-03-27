# Contributing

Thank you for helping improve TruthLens. This project is a **frontend MVP** with planned backend/detection integration.

## Before you start

- Read the root **`README.md`** (setup, structure, routing).
- Read **`docs/DETECTION_MODELS.md`** if you touch loading, context, or dashboard data binding.

## Workflow

1. Branch from the default branch (`git checkout -b feature/your-topic`).
2. Keep commits focused; prefer small PRs.
3. Run **`npm run build`** before pushing to ensure the app compiles.
4. Avoid committing secrets (use `.env` locally; it is gitignored).

## Code style

- Match existing patterns in `src/` (functional components, hooks).
- Prefer comments at **file top** or **integration boundaries** over inline noise.
- New detection-related logic should live under **`src/analysis/`** or be documented in `docs/`.

## Questions

Open a discussion or issue on your course/GitHub org tracker with the part of the app you are changing (e.g. “LoadingScreen + API”).
