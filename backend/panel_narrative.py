"""Plain-language panel copy (mirrors src/utils/panelNarratives.js for SSE fallback)."""
from __future__ import annotations

from typing import Any, Dict, List, Optional


def _clamp01(v: Any) -> float:
    try:
        x = float(v)
    except (TypeError, ValueError):
        return 0.0
    return max(0.0, min(1.0, x))


def _uniq_strings(arr: Any) -> List[str]:
    out: List[str] = []
    seen = set()
    for x in arr or []:
        s = str(x or "").strip()
        if not s or s in seen:
            continue
        seen.add(s)
        out.append(s)
    return out


def build_verdict_headline(payload: Dict[str, Any]) -> str:
    verdict = str(payload.get("verdict") or "").upper()
    raw = payload.get("calibrated_score")
    if raw is None:
        raw = payload.get("raw_score")
    cal = _clamp01(raw if raw is not None else 0.5)
    pct = round(cal * 100)
    a = payload.get("assessors") or {}
    meta_flags = len(_uniq_strings((a.get("metadata") or {}).get("flags") or []))
    face = a.get("face_gend") or {}
    try:
        n_crops = int(face.get("n_face_crops"))
    except (TypeError, ValueError):
        n_crops = -1

    if verdict in ("REAL", "LIKELY_REAL"):
        lead = (
            f"Overall, the pipeline suggests this clip is more likely authentic than manipulated "
            f"(combined risk about {pct}%)."
        )
    elif verdict in ("MANIPULATED", "FAKE"):
        lead = (
            f"Overall, the pipeline suggests this clip shows signs of manipulation "
            f"(combined risk about {pct}%)."
        )
    elif verdict == "UNCERTAIN":
        lead = f"Overall, the evidence is split: the pipeline is uncertain (combined risk about {pct}%)."
    else:
        lead = f'The pipeline returned verdict "{verdict or "unknown"}" with combined risk about {pct}%.'

    bits = [lead]
    if meta_flags:
        bits.append(
            "The metadata assessor raised one or more flags—worth double-checking how the file was produced or re-encoded."
        )
    if n_crops == 0:
        bits.append(
            "Few or no faces were analysed in the sampled frames, so the face model had less to work with than usual."
        )
    elif n_crops > 0:
        bits.append(f"Face-focused checks used {n_crops} face crop(s) from the sampled frames.")
    return " ".join(bits)


def build_file_container_blurb(payload: Dict[str, Any]) -> str:
    name = str(payload.get("source_filename") or "").strip()
    cm = payload.get("container_metadata")
    has_cm = isinstance(cm, dict) and len(cm) > 0
    if not name and not has_cm:
        return "No container metadata in this response."
    parts: List[str] = []
    if name:
        parts.append(f"File: {name}.")
    if has_cm:
        keys = list(cm.keys())[:8]
        parts.append("Container fields include: " + ", ".join(keys) + ".")
    return " ".join(parts)


def build_panel_reveal_narrative(panel_id: str, payload: Optional[Dict[str, Any]]) -> str:
    has = isinstance(payload, dict)

    if panel_id == "variable":
        if not has:
            return (
                "This area shows context for your upload—filename, type, and technical container details "
                "when the pipeline provides them."
            )
        name = str(payload.get("source_filename") or "").strip()
        meta_plain = build_file_container_blurb(payload)
        if name:
            return (
                f'You submitted "{name}". We use file-level signals to anchor the rest of the analysis. '
                f"{meta_plain}"
            )
        return (
            "Here we anchor the run on your file: name, format, and container-level hints from the analyser. "
            f"{meta_plain}"
        )

    if panel_id == "sourceIntent":
        if has:
            return (
                "This panel’s charts illustrate narrative “intent” categories (demo UI). They hint at framing, "
                "not at deepfake proof on their own—the assessor numbers live mainly in the authenticity breakdown."
            )
        return (
            "Source intent scores are a separate heuristic layer (demo charts in this build). They hint at "
            "motivation framing, not deepfake proof on their own."
        )

    if panel_id == "map":
        if has:
            return (
                "The propagation map shows how similar claims might spread geographically. In this build it uses "
                "demo or map-provider data; treat it as context, not a verdict on your file alone."
            )
        return "The map will highlight geographic spread patterns when propagation data is available."

    if panel_id == "traction":
        if has:
            return (
                "Traction charts estimate engagement momentum over time (demo series here). Use them alongside "
                "detection and authenticity, not instead of them."
            )
        return (
            "Engagement-style charts load here to mimic how live monitoring dashboards surface anomalies in velocity."
        )

    if panel_id == "detection":
        if not has:
            return (
                "Frame-level scores appear here after the detector runs across sampled frames—higher bars mean "
                "more suspicion at that moment in the clip."
            )
        frames = payload.get("frames") or []
        if not isinstance(frames, list) or not frames:
            return (
                "No per-frame scores were returned for this run. When present, each bar summarises manipulation "
                "risk at a timestamp; you can scrub the timeline below the preview."
            )
        n = len(frames)
        high = sum(1 for f in frames if _clamp01((f or {}).get("fake_prob")) > 0.65)
        peak_t = 0.0
        peak_p = -1.0
        for f in frames:
            p = _clamp01((f or {}).get("fake_prob"))
            if p > peak_p:
                peak_p = p
                try:
                    peak_t = float((f or {}).get("timestamp") or 0)
                except (TypeError, ValueError):
                    peak_t = 0.0
        peak_s = f"{peak_t:.1f}s" if peak_p >= 0 else "—"
        return (
            f"We sampled {n} frame(s). {high} reached elevated suspicion. The strongest spike is around {peak_s}—"
            "scrub the strip to jump the preview."
        )

    if panel_id == "authenticity":
        if not has:
            return (
                "The verdict ring and label summarise calibrated risk across assessors once the pipeline finishes."
            )
        return build_verdict_headline(payload)

    return "This panel summarises part of the analysis pipeline."
