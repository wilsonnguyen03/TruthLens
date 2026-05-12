"""
Video metadata and container integrity assessor.
No model required. Catches re-encoding, splicing, codec mismatches.
"""

import numpy as np
import subprocess
import json
from dataclasses import dataclass, field

SUSPICIOUS_CODEC_COMBOS = {
    ("h264", "opus"), ("hevc", "mp3"), ("vp9", "aac"),
    ("vp8", "aac"), ("av1", "mp3"),
}

EDITING_ENCODERS = [
    "lavf", "ffmpeg", "handbrake", "avisynth",
    "virtualdub", "davinci", "premiere", "resolve",
    "shotcut", "kdenlive", "openshot",
]


@dataclass
class MetadataAssessmentResult:
    manipulation_confidence: float
    flags: list = field(default_factory=list)
    splice_candidates: list = field(default_factory=list)
    metadata: dict = field(default_factory=dict)
    method: str = "metadata_integrity"
    explainable: bool = True
    error: str = ""


def assess_metadata_integrity(
    video_path: str,
    compute_frame_stats: bool = True,
) -> MetadataAssessmentResult:
    flags = []
    confidence = 0.0
    splice_candidates = []
    metadata = {}

    try:
        result = subprocess.run(
            ["ffprobe", "-v", "quiet", "-print_format", "json",
             "-show_format", "-show_streams", video_path],
            capture_output=True, text=True, timeout=30
        )

        if result.returncode != 0:
            return MetadataAssessmentResult(
                manipulation_confidence=0.0,
                error="ffprobe failed or not available"
            )

        data = json.loads(result.stdout)
        fmt = data.get("format", {})
        tags = fmt.get("tags", {})

        video_stream = {}
        audio_stream = {}
        for stream in data.get("streams", []):
            if stream.get("codec_type") == "video" and not video_stream:
                video_stream = stream
            elif stream.get("codec_type") == "audio" and not audio_stream:
                audio_stream = stream

        encoder = tags.get("encoder", tags.get("ENCODER", "")).lower()
        creation_time = tags.get("creation_time", "")
        v_codec = video_stream.get("codec_name", "").lower()
        a_codec = audio_stream.get("codec_name", "").lower()

        metadata = {
            "encoder": encoder, "creation_time": creation_time,
            "format": fmt.get("format_name", ""),
            "duration": float(fmt.get("duration", 0)),
            "video_codec": v_codec, "audio_codec": a_codec,
        }

        for editor in EDITING_ENCODERS:
            if editor in encoder:
                flags.append({
                    "signal": "re_encoded_with_editing_software",
                    "detail": f"encoder tag: '{encoder}'",
                    "confidence": 0.3,
                })
                confidence += 0.3
                break

        if not creation_time:
            flags.append({
                "signal": "no_creation_timestamp",
                "detail": "Missing creation_time metadata field",
                "confidence": 0.1,
            })
            confidence += 0.1

        if (v_codec, a_codec) in SUSPICIOUS_CODEC_COMBOS:
            flags.append({
                "signal": "unusual_av_codec_combination",
                "detail": f"video={v_codec}, audio={a_codec}",
                "confidence": 0.25,
            })
            confidence += 0.25

    except (FileNotFoundError, json.JSONDecodeError) as e:
        return MetadataAssessmentResult(
            manipulation_confidence=0.0,
            error=f"ffprobe error: {str(e)}"
        )
    except subprocess.TimeoutExpired:
        return MetadataAssessmentResult(
            manipulation_confidence=0.0,
            error="ffprobe timed out"
        )

    if compute_frame_stats:
        try:
            import cv2
            cap = cv2.VideoCapture(video_path)
            frame_sizes = []

            while True:
                ret, frame = cap.read()
                if not ret:
                    break
                _, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 85])
                frame_sizes.append(len(buf))

            cap.release()

            if len(frame_sizes) > 10:
                sizes = np.array(frame_sizes)
                diffs = np.abs(np.diff(sizes))
                threshold = np.mean(diffs) + 3 * np.std(diffs)
                candidates = np.where(diffs > threshold)[0].tolist()
                splice_candidates = candidates

                if candidates:
                    flags.append({
                        "signal": "frame_size_discontinuity",
                        "detail": f"Sudden complexity change at frames {candidates[:5]}",
                        "confidence": min(0.4, 0.15 * len(candidates)),
                    })
                    confidence += min(0.4, 0.15 * len(candidates))

                cv_ratio = np.std(diffs) / np.mean(diffs) if np.mean(diffs) > 0 else 0
                if cv_ratio < 0.05 and len(frame_sizes) > 30:
                    flags.append({
                        "signal": "suspiciously_uniform_frame_sizes",
                        "detail": f"CV ratio {cv_ratio:.4f} < 0.05",
                        "confidence": 0.2,
                    })
                    confidence += 0.2

        except Exception as e:
            flags.append({"signal": "frame_analysis_failed", "detail": str(e), "confidence": 0.0})

    return MetadataAssessmentResult(
        manipulation_confidence=min(confidence, 1.0),
        flags=flags, splice_candidates=splice_candidates,
        metadata=metadata, method="metadata_integrity", explainable=True,
    )
