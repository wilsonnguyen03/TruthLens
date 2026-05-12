"""
Frame extraction utility for APMM video pipeline.
Supports uniform sampling, keyframe detection, and dense extraction.
"""

import cv2
import os
import json
import subprocess
import numpy as np
from pathlib import Path
from typing import Optional
from dataclasses import dataclass, asdict


@dataclass
class FrameExtractionResult:
    video_path: str
    frame_paths: list
    frame_indices: list
    total_frames: int
    video_fps: float
    duration_seconds: float
    mode: str
    metadata: dict


def get_video_metadata(video_path: str) -> dict:
    """
    Extract full video metadata using ffprobe.
    Falls back to OpenCV if ffprobe not available.
    """
    try:
        result = subprocess.run(
            [
                "ffprobe", "-v", "quiet",
                "-print_format", "json",
                "-show_format",
                "-show_streams",
                video_path
            ],
            capture_output=True, text=True, timeout=30
        )
        if result.returncode == 0:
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

            fps = 0.0
            fps_str = video_stream.get("r_frame_rate", "0/1")
            try:
                num, den = fps_str.split("/")
                fps = float(num) / float(den) if float(den) != 0 else 0.0
            except Exception:
                pass

            return {
                "source": "ffprobe",
                "duration": float(fmt.get("duration", 0)),
                "size_bytes": int(fmt.get("size", 0)),
                "format_name": fmt.get("format_name", ""),
                "bit_rate": fmt.get("bit_rate", ""),
                "creation_time": tags.get("creation_time", ""),
                "encoder": tags.get("encoder", tags.get("ENCODER", "")),
                "video_codec": video_stream.get("codec_name", ""),
                "width": video_stream.get("width", 0),
                "height": video_stream.get("height", 0),
                "fps": fps,
                "nb_frames": video_stream.get("nb_frames", ""),
                "audio_codec": audio_stream.get("codec_name", ""),
                "audio_sample_rate": audio_stream.get("sample_rate", ""),
                "audio_channels": audio_stream.get("channels", 0),
            }
    except (FileNotFoundError, subprocess.TimeoutExpired, json.JSONDecodeError):
        pass

    cap = cv2.VideoCapture(video_path)
    fps = cap.get(cv2.CAP_PROP_FPS)
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    cap.release()
    duration = total / fps if fps > 0 else 0

    return {
        "source": "opencv",
        "duration": duration,
        "fps": fps,
        "width": w,
        "height": h,
        "nb_frames": total,
        "video_codec": "",
        "audio_codec": "",
        "encoder": "",
        "creation_time": "",
    }


def _get_keyframe_indices(video_path: str, max_frames: int = 32) -> list:
    cap = cv2.VideoCapture(video_path)
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    if total == 0:
        cap.release()
        return []

    keyframes = [0]
    prev_gray = None
    threshold = 30.0

    idx = 0
    while True:
        ret, frame = cap.read()
        if not ret:
            break

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        gray = cv2.resize(gray, (160, 90))

        if prev_gray is not None:
            diff = cv2.absdiff(gray, prev_gray)
            score = diff.mean()
            if score > threshold:
                keyframes.append(idx)

        prev_gray = gray
        idx += 1

    cap.release()

    if total - 1 not in keyframes:
        keyframes.append(total - 1)

    if len(keyframes) > max_frames:
        step = len(keyframes) // max_frames
        keyframes = keyframes[::step][:max_frames]

    if len(keyframes) < 4 and total > 4:
        uniform = list(range(0, total, max(1, total // max_frames)))
        keyframes = sorted(set(keyframes + uniform))[:max_frames]

    return sorted(keyframes)


def extract_frames(
    video_path: str,
    output_dir: str,
    mode: str = "uniform",
    fps_target: float = 1.0,
    max_frames: int = 32,
    quality: int = 95,
) -> FrameExtractionResult:
    video_path = str(video_path)
    output_dir = str(output_dir)
    os.makedirs(output_dir, exist_ok=True)

    metadata = get_video_metadata(video_path)
    video_fps = metadata.get("fps", 25.0)
    if video_fps <= 0:
        video_fps = 25.0

    cap = cv2.VideoCapture(video_path)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    if total_frames == 0:
        cap.release()
        return FrameExtractionResult(
            video_path=video_path, frame_paths=[], frame_indices=[],
            total_frames=0, video_fps=video_fps, duration_seconds=0.0,
            mode=mode, metadata=metadata,
        )

    if mode == "uniform":
        interval = max(1, int(video_fps / fps_target))
        indices = list(range(0, total_frames, interval))[:max_frames]
    elif mode == "keyframe":
        cap.release()
        indices = _get_keyframe_indices(video_path, max_frames)
        cap = cv2.VideoCapture(video_path)
    elif mode == "dense":
        indices = list(range(min(total_frames, max_frames)))
    else:
        raise ValueError(f"Unknown mode: {mode}")

    saved_paths = []
    saved_indices = []
    encode_params = [cv2.IMWRITE_JPEG_QUALITY, quality]

    for target_idx in indices:
        cap.set(cv2.CAP_PROP_POS_FRAMES, target_idx)
        ret, frame = cap.read()
        if not ret:
            continue
        frame_path = os.path.join(output_dir, f"frame_{target_idx:06d}.jpg")
        cv2.imwrite(frame_path, frame, encode_params)
        saved_paths.append(frame_path)
        saved_indices.append(target_idx)

    cap.release()
    duration = total_frames / video_fps if video_fps > 0 else 0.0

    return FrameExtractionResult(
        video_path=video_path, frame_paths=saved_paths,
        frame_indices=saved_indices, total_frames=total_frames,
        video_fps=video_fps, duration_seconds=duration,
        mode=mode, metadata=metadata,
    )


def cleanup_frames(frame_paths: list):
    for path in frame_paths:
        try:
            os.remove(path)
        except FileNotFoundError:
            pass
