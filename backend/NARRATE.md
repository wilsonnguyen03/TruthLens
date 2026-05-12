# Panel narration streaming (`/api/narrate/panel-stream`)

TruthLens streams short plain-language explanations for guided panel steps over **SSE** (`text/event-stream`).

## Default (no extra services)

If **no** remote LLM env vars are set, the server builds text from `panel_narrative.py` (aligned with the frontend templates) and streams it **word-by-word** to the browser.

## OpenAI-compatible remote (Qwen-VL, vLLM, etc.)

Point the FastAPI app at any server that implements **Chat Completions** with `stream: true` and SSE `data:` lines (same shape as OpenAI).

| Variable | Example | Notes |
|----------|---------|--------|
| `NARRATE_OPENAI_BASE_URL` | `http://127.0.0.1:8001/v1` | No trailing slash required; code normalises. |
| `NARRATE_OPENAI_API_KEY` | `EMPTY` or your key | vLLM often accepts a dummy value. |
| `NARRATE_OPENAI_MODEL` | your model id | Must match what the upstream server expects. |
| `NARRATE_OPENAI_PATH` | `/v1/chat/completions` | Optional override. |

Restart **uvicorn** after changing environment variables.

## Request body (`POST` JSON)

| Field | Type | Description |
|-------|------|-------------|
| `panel_id` | string | One of the dashboard panel ids (`variable`, `sourceIntent`, `map`, `traction`, `detection`, `authenticity`). |
| `payload` | object or null | APMM-style JSON; may be `null` while analysis is still running. |
| `reveal_step_index` | int (optional) | 0-based guided step index for extra model context. |
| `context_images` | string[] (optional) | Up to `NARRATE_MAX_CONTEXT_IMAGES` entries: **https** image URLs or **`data:image/...;base64,...`** data URLs for vision models. |

## Limits (env)

| Variable | Default | Purpose |
|----------|---------|---------|
| `NARRATE_MAX_CONTEXT_IMAGES` | `4` | Max images forwarded per request (hard cap 8). |
| `NARRATE_MAX_PAYLOAD_JSON_CHARS` | `48000` | Truncate serialized `payload` for the LLM prompt. |

Each `context_images` entry is ignored if longer than **1.8M characters** (protects the server from huge accidental uploads).

## Multimodal (Qwen3-VL) workflow

1. Run a **vision-capable** model behind vLLM (or similar) with an OpenAI-compatible API.
2. Set the four `NARRATE_OPENAI_*` variables.
3. Optionally extend the **frontend** to pass `context_images` (e.g. 1–4 downscaled JPEG data URLs from sampled frames) when `panel_id` is `detection` or `variable`. The hook already sends `reveal_step_index`; wire `contextImages` when you have safe, small thumbnails.

Keep images **small** (low resolution, JPEG) so first-token latency stays acceptable.

## Troubleshooting

- **401/403 from upstream**: fix `NARRATE_OPENAI_API_KEY` / server auth.
- **Empty stream**: confirm upstream returns `choices[0].delta.content` chunks (OpenAI-compatible).
- **CORS**: browser calls `/api/...` on the Vite dev server; Vite proxies to FastAPI — ensure backend runs on the URL in `VITE_BACKEND_URL`.
