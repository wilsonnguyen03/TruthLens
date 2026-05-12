"""
Temporal consistency assessor using optical flow.
Catches speed manipulation, looping, splicing. No model required.
"""

import cv2
import numpy as np
from dataclasses import dataclass, field


@dataclass
class TemporalAssessmentResult:
    manipulation_confidence: float
    flags: list = field(default_factory=list)
    flow_series: list = field(default_factory=list)
    method: str = "temporal_consistency"
    explainable: bool = True
    error: str = ""


def assess_temporal_consistency(
    video_path: str,
    max_frames: int = 300,
    downsample_size: tuple = (320, 180),
) -> TemporalAssessmentResult:
    cap = cv2.VideoCapture(video_path)
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    if total == 0:
        cap.release()
        return TemporalAssessmentResult(
            manipulation_confidence=0.0,
            error="Could not read video or empty video"
        )

    flags = []
    confidence = 0.0
    flow_magnitudes = []
    prev_gray = None
    sample_every = max(1, total // max_frames)
    frame_idx = 0

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        if frame_idx % sample_every != 0:
            frame_idx += 1
            continue

        small = cv2.resize(frame, downsample_size)
        gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)

        if prev_gray is not None:
            flow = cv2.calcOpticalFlowFarneback(
                prev_gray, gray, None,
                pyr_scale=0.5, levels=3, winsize=15,
                iterations=2, poly_n=5, poly_sigma=1.2, flags=0,
            )
            magnitude = np.sqrt(flow[..., 0]**2 + flow[..., 1]**2).mean()
            flow_magnitudes.append(float(magnitude))

        prev_gray = gray
        frame_idx += 1

    cap.release()

    if len(flow_magnitudes) < 5:
        return TemporalAssessmentResult(
            manipulation_confidence=0.0,
            error=f"Video too short ({len(flow_magnitudes)} flow frames)"
        )

    flow_arr = np.array(flow_magnitudes)
    motion_std = float(np.std(flow_arr))
    motion_mean = float(np.mean(flow_arr))
    cv_ratio = motion_std / motion_mean if motion_mean > 1e-6 else 0.0

    if cv_ratio < 0.08 and motion_mean > 0.1:
        flags.append({
            "signal": "suspiciously_uniform_motion",
            "detail": f"Motion CV {cv_ratio:.4f} (expected >0.08 for natural video)",
            "confidence": 0.4,
        })
        confidence += 0.4

    if len(flow_arr) > 10:
        diffs = np.diff(flow_arr)
        for i in range(len(diffs) - 1):
            if diffs[i] > 2.0 * motion_std and flow_arr[i + 2] < 0.3 * motion_mean:
                flags.append({
                    "signal": "possible_loop_point",
                    "detail": f"Motion reversal at flow frame {i}",
                    "confidence": 0.3,
                })
                confidence += 0.3
                break

    if len(flow_arr) > 30:
        try:
            from numpy.fft import rfft
            spectrum = np.abs(rfft(flow_arr - flow_arr.mean()))
            n = len(spectrum)
            if n > 2:
                fundamental_idx = int(np.argmax(spectrum[1:n // 2])) + 1
                if spectrum[fundamental_idx] > 4.0 * np.mean(spectrum[1:]):
                    period = len(flow_arr) / fundamental_idx
                    flags.append({
                        "signal": "periodic_motion_pattern",
                        "detail": f"Period={period:.1f} frames — possible loop",
                        "confidence": 0.45,
                    })
                    confidence += 0.45
        except Exception:
            pass

    if len(flow_arr) > 20:
        q = len(flow_arr) // 4
        segs = [flow_arr[i*q:(i+1)*q].mean() for i in range(4)]
        if min(segs) > 0 and max(segs) / min(segs) > 5.0:
            flags.append({
                "signal": "inconsistent_motion_speed",
                "detail": f"Speed ratio {max(segs)/min(segs):.1f}x across segments",
                "confidence": 0.35,
            })
            confidence += 0.35

    return TemporalAssessmentResult(
        manipulation_confidence=min(confidence, 1.0),
        flags=flags, flow_series=flow_magnitudes,
        method="temporal_consistency", explainable=True,
    )
