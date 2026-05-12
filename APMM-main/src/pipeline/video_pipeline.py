"""
Top-level video integrity assessment pipeline.
"""

import os
import sys
import uuid
import tempfile
import numpy as np
from pathlib import Path
from dataclasses import dataclass, field
from typing import Optional

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from detectors.metadata_assessor import assess_metadata_integrity
from detectors.temporal_assessor import assess_temporal_consistency
from detectors.clip_detector import CLIPDeepfakeDetector
from utils.face_detector import FaceDetector
try:
    import casestore as _cs
    _LOG = True
except Exception:
    _LOG = False
try:
    from calibration import calibrate as _calibrate
    _USE_CALIBRATION = True
except Exception:
    _USE_CALIBRATION = False
    _calibrate = lambda x: x
from utils.frame_extractor import extract_frames, cleanup_frames


@dataclass
class VideoAssessmentResult:
    case_id: str
    video_path: str
    metadata_result: dict = field(default_factory=dict)
    temporal_result: dict = field(default_factory=dict)
    face_result: dict = field(default_factory=dict)
    overall_manipulation_confidence: float = 0.0
    verdict: str = "unknown"
    uncertainty_score: float = 0.0
    all_flags: list = field(default_factory=list)
    assessors_run: list = field(default_factory=list)
    has_faces: bool = False
    manipulation_types_detected: list = field(default_factory=list)
    error: str = ""


class VideoAssessmentPipeline:
    FUSION_WEIGHTS = {"metadata": 0.10, "temporal": 0.10, "face": 0.80}

    def __init__(
        self,
        device: Optional[str] = None,
        clip_model_path: Optional[str] = None,
        frame_mode: str = "uniform",
        frame_fps: float = 1.0,
        max_frames: int = 32,
        run_metadata: bool = True,
        run_temporal: bool = True,
        run_face: bool = True,
        frames_dir: Optional[str] = None,
        keep_frames: bool = False,
    ):
        import torch
        if device is None:
            device = "cuda" if torch.cuda.is_available() else "cpu"

        self.device = device
        self.frame_mode = frame_mode
        self.frame_fps = frame_fps
        self.max_frames = max_frames
        self.run_metadata = run_metadata
        self.run_temporal = run_temporal
        self.run_face = run_face
        self.frames_dir = frames_dir
        self.keep_frames = keep_frames

        print(f"Initialising VideoAssessmentPipeline on {device}")

        if run_face:
            print("Loading face detector (MTCNN)...")
            self.face_detector = FaceDetector(device=device)
            print("Loading CLIP deepfake detector...")
            self.clip_detector = CLIPDeepfakeDetector(
                model_path=clip_model_path, device=device,
            )
        else:
            self.face_detector = None
            self.clip_detector = None

        print("Pipeline ready.")

    def assess(
        self,
        video_path: str,
        case_id: Optional[str] = None,
        source: str = "unknown",
    ) -> VideoAssessmentResult:
        if case_id is None:
            case_id = str(uuid.uuid4())[:12]

        video_path = str(video_path)

        if not os.path.exists(video_path):
            return VideoAssessmentResult(
                case_id=case_id, video_path=video_path,
                error=f"File not found: {video_path}"
            )

        result = VideoAssessmentResult(case_id=case_id, video_path=video_path)
        assessor_scores = {}
        all_flags = []

        if self.run_metadata:
            print(f"[{case_id}] Metadata assessor...")
            meta = assess_metadata_integrity(video_path)
            result.metadata_result = {
                "manipulation_confidence": meta.manipulation_confidence,
                "flags": meta.flags,
                "splice_candidates": meta.splice_candidates,
                "metadata": meta.metadata,
            }
            assessor_scores["metadata"] = meta.manipulation_confidence
            for flag in meta.flags:
                all_flags.append({"source": "metadata", **flag})
            result.assessors_run.append("metadata")

        if self.run_temporal:
            print(f"[{case_id}] Temporal assessor...")
            temp = assess_temporal_consistency(video_path)
            result.temporal_result = {
                "manipulation_confidence": temp.manipulation_confidence,
                "flags": temp.flags,
                "flow_series_length": len(temp.flow_series),
            }
            assessor_scores["temporal"] = temp.manipulation_confidence
            for flag in temp.flags:
                all_flags.append({"source": "temporal", **flag})
            result.assessors_run.append("temporal")

        if self.run_face:
            print(f"[{case_id}] Extracting frames...")
            frames_output = os.path.join(
                self.frames_dir if self.frames_dir else tempfile.gettempdir(),
                f"apmm_frames_{case_id}"
            )

            extraction = extract_frames(
                video_path, frames_output,
                mode=self.frame_mode, fps_target=self.frame_fps,
                max_frames=self.max_frames,
            )

            if not extraction.frame_paths:
                result.face_result = {
                    "manipulation_confidence": 0.0,
                    "flags": [{"signal": "no_frames_extracted", "confidence": 0.0}],
                    "has_faces": False,
                }
                assessor_scores["face"] = 0.0
            else:
                print(f"[{case_id}] Detecting faces in {len(extraction.frame_paths)} frames...")
                all_face_crops = []
                for fpath, fidx in zip(extraction.frame_paths, extraction.frame_indices):
                    faces = self.face_detector.detect(fpath, frame_idx=fidx)
                    all_face_crops.extend(faces)

                result.has_faces = len(all_face_crops) > 0
                print(f"[{case_id}] Found {len(all_face_crops)} face crops")

                if all_face_crops:
                    print(f"[{case_id}] Running CLIP detector...")
                    clip_result = self.clip_detector.detect_faces(all_face_crops)

                    face_coverage = len(all_face_crops) / max(len(extraction.frame_paths), 1)
                    if face_coverage < 0.3 and len(extraction.frame_paths) > 5:
                        clip_result.flags.append({
                            "signal": "low_face_coverage",
                            "detail": f"Faces in only {face_coverage*100:.0f}% of frames",
                            "confidence": 0.2,
                        })

                    result.face_result = {
                        "manipulation_confidence": clip_result.manipulation_confidence,
                        "video_score": clip_result.video_score,
                        "frame_scores": clip_result.frame_scores,
                        "flags": clip_result.flags,
                        "uncertainty": clip_result.uncertainty,
                        "has_faces": True,
                        "n_face_crops": len(all_face_crops),
                    }
                    assessor_scores["face"] = clip_result.manipulation_confidence
                    result.uncertainty_score = clip_result.uncertainty
                    for flag in clip_result.flags:
                        all_flags.append({"source": "face_clip", **flag})
                else:
                    result.face_result = {
                        "manipulation_confidence": 0.0,
                        "flags": [{"signal": "no_faces_in_video", "confidence": 0.0}],
                        "has_faces": False, "n_face_crops": 0,
                    }
                    assessor_scores["face"] = 0.0

                if not self.keep_frames:
                    cleanup_frames(extraction.frame_paths)
                    try:
                        os.rmdir(frames_output)
                    except OSError:
                        pass

            result.assessors_run.append("face")

        if assessor_scores:
            total_w = sum(self.FUSION_WEIGHTS.get(k, 0.1) for k in assessor_scores)
            overall = sum(
                self.FUSION_WEIGHTS.get(k, 0.1) * v
                for k, v in assessor_scores.items()
            ) / total_w
        else:
            overall = 0.0

        # Apply isotonic calibration if available
        if _USE_CALIBRATION:
            calibrated = _calibrate(overall)
        else:
            calibrated = overall

        result.overall_manipulation_confidence = round(calibrated, 4)
        result.raw_score = round(overall, 4)
        result.all_flags = all_flags
        result.verdict = (
            "manipulated" if calibrated >= 0.55 else
            "likely_real" if calibrated <= 0.45 else
            "uncertain"
        )

        types = set()
        for flag in all_flags:
            sig = flag.get("signal", "")
            if "face_manipulation" in sig: types.add("face_manipulation")
            elif "loop" in sig or "periodic" in sig: types.add("temporal_loop")
            elif "splice" in sig or "discontinuity" in sig: types.add("video_splice")
            elif "speed" in sig: types.add("speed_manipulation")
            elif "re_encoded" in sig or "codec" in sig: types.add("re_encoding")

        result.manipulation_types_detected = list(types)
        if _LOG:
            try: _cs.log(result)
            except: pass
        print(f"[{case_id}] Done: {result.verdict} ({result.overall_manipulation_confidence:.3f})")
        return result
