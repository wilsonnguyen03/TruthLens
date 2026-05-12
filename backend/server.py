from __future__ import annotations

import asyncio
import json
import os
import re
import sys
import tempfile
from pathlib import Path
from typing import Any, AsyncIterator, Dict, List, Optional, Tuple

from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, field_validator

_BACKEND_DIR = Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))
from panel_narrative import build_panel_reveal_narrative  # noqa: E402

REPO_ROOT = Path(__file__).resolve().parents[1]
APMM_ROOT = REPO_ROOT / "APMM-main"
APMM_SRC = APMM_ROOT / "src"
APMM_MODELS = APMM_ROOT / "models"


def _agent_dbg(message: str, data: Dict[str, Any], hypothesis_id: str, location: str) -> None:
    try:
        import json
        import time as _time

        line = json.dumps(
            {
                "sessionId": "721632",
                "timestamp": int(_time.time() * 1000),
                "message": message,
                "data": data,
                "hypothesisId": hypothesis_id,
                "location": location,
            },
            default=str,
        )
        with (REPO_ROOT / "debug-721632.log").open("a", encoding="utf-8") as f:
            f.write(line + "\n")
    except Exception:
        pass


def _ensure_apmm_on_path() -> None:
    if str(APMM_SRC) not in sys.path:
        sys.path.insert(0, str(APMM_SRC))


def _select_device() -> str:
    import torch

    return "cuda" if torch.cuda.is_available() else "cpu"


def _override_apmm_paths() -> None:
    """
    APMM uses hard-coded absolute Linux paths for model/calibration assets.
    Override module-level constants at runtime to use repo-local assets.
    """
    _ensure_apmm_on_path()

    # Calibration (optional). If missing, skip calibration entirely.
    try:
        import calibration  # type: ignore

        calibrator_path = (APMM_MODELS / "calibrator.pkl").resolve()
        calibration.CALIBRATOR_PATH = calibrator_path
        if not calibrator_path.exists():
            try:
                from pipeline import video_pipeline as _vp  # type: ignore

                _vp._USE_CALIBRATION = False
                _vp._calibrate = lambda x: x
            except Exception:
                pass
    except Exception:
        pass

    # GenD model directory (required for face_gend).
    try:
        from detectors import clip_detector  # type: ignore

        clip_detector.MODEL_DIR = (APMM_MODELS / "gend").resolve()
    except Exception:
        pass


def _verdict_from_score(cal_score: float) -> str:
    if cal_score >= 0.55:
        return "MANIPULATED"
    if cal_score <= 0.45:
        return "REAL"
    return "UNCERTAIN"


def _map_flags(flags: list[dict]) -> list[str]:
    out: list[str] = []
    for f in flags or []:
        sig = f.get("signal")
        if sig:
            out.append(str(sig))
    return out


def _build_frames_payload(extraction: Any, per_frame_scores: Dict[int, float]) -> list[dict]:
    fps = float(getattr(extraction, "video_fps", 0.0) or 0.0)
    if fps <= 0:
        fps = 25.0

    frames: list[dict] = []
    for idx, frame_idx in enumerate(getattr(extraction, "frame_indices", []) or []):
        ts = float(frame_idx) / fps
        fake_prob = float(per_frame_scores.get(int(frame_idx), 0.0))
        frames.append(
            {
                "index": int(idx),
                "timestamp": round(ts, 3),
                "fake_prob": round(fake_prob, 4),
            }
        )
    return frames


def _container_metadata_from_base(base_result: Any) -> Tuple[Dict[str, Any], List[int]]:
    """FFprobe-style fields from APMM metadata_result (JSON-safe primitives only)."""
    container: Dict[str, Any] = {}
    splice_preview: List[int] = []
    md_result = getattr(base_result, "metadata_result", None) or {}
    if not isinstance(md_result, dict):
        return container, splice_preview
    nested = md_result.get("metadata")
    if isinstance(nested, dict):
        for key, val in nested.items():
            if isinstance(val, (str, int, float, bool)) or val is None:
                container[str(key)] = val
    sc = md_result.get("splice_candidates")
    if isinstance(sc, list):
        for x in sc[:24]:
            if isinstance(x, int):
                splice_preview.append(x)
            elif isinstance(x, float) and x == int(x):
                splice_preview.append(int(x))
    return container, splice_preview


def _analyse_with_apmm(video_path: str, source_filename: str | None = None) -> Dict[str, Any]:
    _override_apmm_paths()

    from pipeline.video_pipeline import VideoAssessmentPipeline  # type: ignore
    from utils.frame_extractor import extract_frames, cleanup_frames  # type: ignore
    from utils.face_detector import FaceDetector  # type: ignore
    from detectors.clip_detector import CLIPDeepfakeDetector  # type: ignore

    device = _select_device()

    max_analysis_frames = 16

    # Run metadata + temporal using the APMM pipeline (run_face off here; we run it ourselves below).
    pipeline = VideoAssessmentPipeline(device=device, run_face=False, max_frames=max_analysis_frames)
    base_result = pipeline.assess(video_path)

    # Extract frames for face pipeline + per-frame output.
    frames_output = Path(tempfile.gettempdir()) / f"apmm_frames_{base_result.case_id}"
    extraction = extract_frames(
        video_path,
        str(frames_output),
        mode="uniform",
        fps_target=1.0,
        max_frames=max_analysis_frames,
    )

    face_gend: Dict[str, Any] = {
        "score": None,
        "flags": [],
        "n_face_crops": 0,
        "device_used": device,
    }
    per_frame_scores: Dict[int, float] = {}

    try:
        gend_dir = (APMM_MODELS / "gend").resolve()
        if not gend_dir.exists():
            raise FileNotFoundError(
                f"Missing GenD model assets at {gend_dir}. Expected config.json, modeling_gend.py, and model.safetensors (or pytorch_model.bin)."
            )

        face_detector = FaceDetector(device=device)
        clip_detector = CLIPDeepfakeDetector(device=device)

        all_face_crops = []
        for fpath, fidx in zip(extraction.frame_paths, extraction.frame_indices):
            faces = face_detector.detect(fpath, frame_idx=fidx)
            all_face_crops.extend(faces)

        if all_face_crops:
            clip_result = clip_detector.detect_faces(all_face_crops)
            face_gend["score"] = float(clip_result.manipulation_confidence)
            face_gend["flags"] = _map_flags(clip_result.flags)
            face_gend["n_face_crops"] = int(len(all_face_crops))

            # Map crop scores back to frames by averaging all crops in each frame.
            scores_by_frame: Dict[int, list[float]] = {}
            for crop, s in zip(all_face_crops, clip_result.frame_scores):
                scores_by_frame.setdefault(int(crop.frame_idx), []).append(float(s))
            per_frame_scores = {k: sum(v) / max(1, len(v)) for k, v in scores_by_frame.items()}
        else:
            face_gend["score"] = 0.0
            face_gend["flags"] = ["no_faces_in_video"]
            face_gend["n_face_crops"] = 0
    except Exception as e:
        face_gend["error"] = str(e)
        # Keep score null only if the model cannot run; fusion uses 0.0 in that case.
    finally:
        try:
            cleanup_frames(extraction.frame_paths)
            try:
                os.rmdir(frames_output)
            except OSError:
                pass
        except Exception:
            pass

    meta_score = float(base_result.metadata_result.get("manipulation_confidence", 0.0) or 0.0)
    temporal_score = float(base_result.temporal_result.get("manipulation_confidence", 0.0) or 0.0)
    face_score = float(face_gend["score"] or 0.0)
    # Assessor fusion (TruthLens wrapper): metadata 10%, temporal 10%, face/GenD 80%.
    raw_score = 0.10 * meta_score + 0.10 * temporal_score + 0.80 * face_score

    # Calibration (may be disabled if calibrator missing).
    try:
        import calibration  # type: ignore

        calibrated = float(calibration.calibrate(raw_score))
    except Exception:
        calibrated = float(raw_score)

    container_metadata, splice_preview = _container_metadata_from_base(base_result)

    out: Dict[str, Any] = {
        "verdict": _verdict_from_score(calibrated),
        "calibrated_score": round(calibrated, 4),
        "raw_score": round(raw_score, 4),
        "uncertainty": float(getattr(base_result, "uncertainty_score", 0.0) or 0.0),
        "assessors": {
            "metadata": {"score": round(meta_score, 4), "flags": _map_flags(base_result.metadata_result.get("flags", []))},
            "temporal": {"score": round(temporal_score, 4), "flags": _map_flags(base_result.temporal_result.get("flags", []))},
            "face_gend": face_gend,
        },
        "frames": _build_frames_payload(extraction, per_frame_scores),
        "logged_to_casestore": False,
        "container_metadata": container_metadata,
        "source_filename": (source_filename or "").strip(),
    }
    if splice_preview:
        out["splice_candidates_preview"] = splice_preview
    return out


app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/api/analyse/video")
async def analyse_video(file: UploadFile = File(...)) -> Dict[str, Any]:
    _agent_dbg(
        "analyse_video_enter",
        {"filename": (file.filename or "")[:200]},
        "H2",
        "server.py:analyse_video",
    )
    suffix = Path(file.filename or "upload.mp4").suffix or ".mp4"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp_path = tmp.name
        total = 0
        while True:
            chunk = await file.read(1024 * 1024)
            if not chunk:
                break
            tmp.write(chunk)
            total += len(chunk)

    _agent_dbg("analyse_video_upload_stored", {"bytes": total, "tmp_suffix": suffix}, "H2", "server.py:analyse_video")
    try:
        out = _analyse_with_apmm(tmp_path, source_filename=file.filename or None)
        _agent_dbg(
            "analyse_video_done",
            {"verdict": out.get("verdict"), "raw_score": out.get("raw_score")},
            "H4",
            "server.py:analyse_video",
        )
        return out
    except Exception as e:
        _agent_dbg(
            "analyse_video_error",
            {"exc_type": type(e).__name__, "exc_msg": str(e)[:400]},
            "H4",
            "server.py:analyse_video",
        )
        raise
    finally:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass


class NarratePanelBody(BaseModel):
    panel_id: str = Field(..., min_length=1, max_length=64)
    payload: Optional[Dict[str, Any]] = None
    reveal_step_index: Optional[int] = Field(default=None, ge=0, le=64)
    """0-based step in the guided tour (optional, for model context)."""
    context_images: Optional[List[str]] = None
    """Optional data URLs or https URLs (OpenAI vision). Capped by env NARRATE_MAX_CONTEXT_IMAGES (default 4)."""

    @field_validator("context_images")
    @classmethod
    def _cap_images(cls, v: Optional[List[str]]) -> Optional[List[str]]:
        if not v:
            return None
        try:
            cap = int(os.environ.get("NARRATE_MAX_CONTEXT_IMAGES", "4"))
        except ValueError:
            cap = 4
        cap = max(0, min(8, cap))
        out: List[str] = []
        for u in v[:cap]:
            s = str(u or "").strip()
            if not s:
                continue
            if len(s) > 1_800_000:
                continue
            out.append(s)
        return out or None


def _payload_json_for_llm(payload: Optional[Dict[str, Any]]) -> str:
    if not payload:
        return "null"
    try:
        s = json.dumps(payload, ensure_ascii=False)
    except (TypeError, ValueError):
        return "{}"
    max_chars = int(os.environ.get("NARRATE_MAX_PAYLOAD_JSON_CHARS", "48000"))
    if len(s) > max_chars:
        return s[:max_chars] + "\n…(truncated for model context)"
    return s


def _openai_user_content(body: NarratePanelBody) -> Any:
    """Text-only or multimodal (vision) user message content."""
    text = (
        f"panel_id={body.panel_id!r}\n"
        f"reveal_step_index={body.reveal_step_index}\n"
        f"payload_json={_payload_json_for_llm(body.payload)}"
    )
    imgs = body.context_images or []
    if not imgs:
        return text
    parts: List[Dict[str, Any]] = [{"type": "text", "text": text}]
    for url in imgs:
        parts.append({"type": "image_url", "image_url": {"url": url}})
    return parts


def _sse_line(obj: Dict[str, Any]) -> bytes:
    return f"data: {json.dumps(obj, ensure_ascii=False)}\n\n".encode("utf-8")


async def _iter_local_word_stream(full_text: str) -> AsyncIterator[bytes]:
    """Chunk narrative for visible streaming when no external LLM is configured."""
    parts = re.findall(r"\S+\s*", full_text)
    if not parts:
        parts = [full_text]
    for p in parts:
        yield _sse_line({"token": p})
        await asyncio.sleep(0.022)
    yield _sse_line({"done": True})


async def _iter_openai_chat_stream(body: NarratePanelBody) -> AsyncIterator[bytes]:
    """Optional: forward tokens from an OpenAI-compatible server (Qwen-VL, vLLM, etc.)."""
    try:
        import httpx
    except ImportError:
        async for chunk in _iter_local_word_stream(build_panel_reveal_narrative(body.panel_id, body.payload)):
            yield chunk
        return

    base = (os.environ.get("NARRATE_OPENAI_BASE_URL") or "").strip().rstrip("/")
    key = (os.environ.get("NARRATE_OPENAI_API_KEY") or "").strip()
    model = (os.environ.get("NARRATE_OPENAI_MODEL") or "gpt-4o-mini").strip()
    path = (os.environ.get("NARRATE_OPENAI_PATH") or "/v1/chat/completions").strip()
    if not base or not key:
        async for chunk in _iter_local_word_stream(build_panel_reveal_narrative(body.panel_id, body.payload)):
            yield chunk
        return

    system = (
        "You explain ONE dashboard panel of a deepfake/media forensics app to a non-expert. "
        "Use ONLY facts present in payload_json and optional images; do not invent scores, verdicts, or timestamps. "
        "If payload is null or incomplete, say the analysis is still running and what the panel will show. "
        "2–4 short sentences, plain language, no markdown, no bullet lists."
    )
    user_content = _openai_user_content(body)
    url = f"{base}{path if path.startswith('/') else '/' + path}"
    payload_openai = {
        "model": model,
        "stream": True,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user_content},
        ],
    }
    headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}

    async with httpx.AsyncClient(timeout=120.0) as client:
        async with client.stream("POST", url, json=payload_openai, headers=headers) as resp:
            if resp.status_code >= 400:
                err = (await resp.aread())[:400]
                yield _sse_line({"error": f"upstream {resp.status_code}: {err.decode('utf-8', errors='replace')}"})
                yield _sse_line({"done": True})
                return
            async for line in resp.aiter_lines():
                if not line or not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if data == "[DONE]":
                    yield _sse_line({"done": True})
                    return
                try:
                    chunk = json.loads(data)
                except json.JSONDecodeError:
                    continue
                delta = (chunk.get("choices") or [{}])[0].get("delta") or {}
                piece = delta.get("content")
                if piece:
                    yield _sse_line({"token": piece})
    yield _sse_line({"done": True})


@app.post("/api/narrate/panel-stream")
async def narrate_panel_stream(body: NarratePanelBody) -> StreamingResponse:
    """
    SSE stream of panel explanation tokens.
    Set NARRATE_OPENAI_BASE_URL + NARRATE_OPENAI_API_KEY + NARRATE_OPENAI_MODEL for Qwen-VL / OpenAI-compatible streaming.
    Otherwise streams a local narrative (same meaning as the frontend template).
    """

    async def gen() -> AsyncIterator[bytes]:
        try:
            use_remote = bool((os.environ.get("NARRATE_OPENAI_BASE_URL") or "").strip()) and bool(
                (os.environ.get("NARRATE_OPENAI_API_KEY") or "").strip()
            )
            if use_remote:
                async for b in _iter_openai_chat_stream(body):
                    yield b
            else:
                text = build_panel_reveal_narrative(body.panel_id, body.payload)
                async for b in _iter_local_word_stream(text):
                    yield b
        except Exception as e:
            yield _sse_line({"error": str(e)[:500]})
            yield _sse_line({"done": True})

    return StreamingResponse(gen(), media_type="text/event-stream")

