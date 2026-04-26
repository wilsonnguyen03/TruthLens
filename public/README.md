# Static assets (`public/`)

Files here are served from the site root (e.g. `/trump.jpg`).

## Prototype demo bundle (this repo)

| File | Role |
|------|------|
| `trump.jpg` | Image case preview on `/demo` (prototype mode) |
| `Zelensky 2022 Deepfake.mp4` | Video preview in Frame Anomaly (prototype mode) |
| `5G and COVID-19 conspiracy theories, News, La Trobe University.pdf` | Embedded PDF in the text/article demo panel |

**Separate audio file:** Optional. If you add e.g. `zelensky-audio.mp3`, set `DEMO_MEDIA.zelenskyAudio` in `src/pages/DashboardDemo.jsx`. Until then, the Signal panel uses the built-in MDN demo MP3 from `videoDemo.js`.

## Two versions of the app (same code, two commands)

- **Original:** `npm run dev` → after Analyse, loading sends you to `/dashboard/text`, `/dashboard/image`, or `/dashboard/video`.
- **Prototype (hardcoded cases + files above):** `npm run dev:prototype` → after Analyse, loading sends you to `/demo`.

For a fully untouched **folder** duplicate, copy the whole project directory and only run `dev:prototype` in the copy; run `dev` in the original.
