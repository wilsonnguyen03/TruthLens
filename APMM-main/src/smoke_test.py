import sys
from pathlib import Path

# Ensure src/ is always on path regardless of how script is invoked
SRC = str(Path(__file__).resolve().parent)
if SRC not in sys.path:
    sys.path.insert(0, SRC)

PASS = "\033[92m PASS\033[0m"
FAIL = "\033[91m FAIL\033[0m"
WARN = "\033[93m WARN\033[0m"
INFO = "\033[94m INFO\033[0m"

def test(name, fn):
    try:
        fn()
        print(f"{PASS}  {name}")
        return True
    except Exception as e:
        print(f"{FAIL}  {name}: {e}")
        return False

def check_imports():
    import torch, cv2, numpy, PIL, transformers, sklearn

def check_torch():
    import torch
    assert torch.__version__.startswith("2")
    status = "available" if torch.cuda.is_available() else "not available (expected on login node)"
    print(f"{INFO}  CUDA: {status}")

def check_facenet():
    from facenet_pytorch import MTCNN

def check_hf_cache():
    import os
    cache = os.path.expanduser("~/.cache/huggingface/hub")
    cached = os.listdir(cache) if os.path.exists(cache) else []
    for model in ["yermandy", "Qwen"]:
        found = any(model.lower() in c.lower() for c in cached)
        status = "cached" if found else "NOT cached — will download on first GPU run"
        print(f"{INFO}  {model}: {status}")

def check_frame_extractor():
    from utils.frame_extractor import get_video_metadata, extract_frames
    assert callable(get_video_metadata) and callable(extract_frames)

def check_face_detector():
    from utils.face_detector import FaceDetector, DetectedFace
    assert callable(FaceDetector)

def check_clip_detector():
    from detectors.clip_detector import CLIPDeepfakeDetector
    assert callable(CLIPDeepfakeDetector)

def check_metadata_assessor():
    from detectors.metadata_assessor import assess_metadata_integrity
    assert callable(assess_metadata_integrity)

def check_temporal_assessor():
    from detectors.temporal_assessor import assess_temporal_consistency
    assert callable(assess_temporal_consistency)

def check_pipeline():
    from pipeline.video_pipeline import VideoAssessmentPipeline
    assert callable(VideoAssessmentPipeline)

def check_temporal_logic():
    import numpy as np
    uniform = np.ones(50) * 2.0 + np.random.normal(0, 0.01, 50)
    assert np.std(uniform) / np.mean(uniform) < 0.08
    natural = np.abs(np.random.normal(2.0, 1.0, 50))
    assert np.std(natural) / np.mean(natural) > 0.08

def check_aggregation():
    from detectors.clip_detector import CLIPDeepfakeDetector
    scores = [0.1, 0.15, 0.2, 0.8, 0.85, 0.9, 0.95, 0.99]
    assert CLIPDeepfakeDetector._aggregate(scores, "topk") > 0.9

def check_ffprobe():
    import subprocess
    try:
        r = subprocess.run(["ffprobe", "-version"], capture_output=True, timeout=5)
        print(f"{INFO}  ffprobe: {'available' if r.returncode == 0 else 'error'}")
    except FileNotFoundError:
        print(f"{WARN}  ffprobe not found — metadata assessor falls back to OpenCV only")

if __name__ == "__main__":
    print("\n" + "="*55)
    print("APMM Video Pipeline Smoke Test")
    print("="*55)

    results = []
    print("\n── Dependencies ───────────────────────────────────")
    results.append(test("core imports",    check_imports))
    results.append(test("pytorch 2.x",    check_torch))
    results.append(test("facenet-pytorch", check_facenet))
    check_hf_cache()

    print("\n── Module Imports ─────────────────────────────────")
    results.append(test("frame_extractor",   check_frame_extractor))
    results.append(test("face_detector",     check_face_detector))
    results.append(test("clip_detector",     check_clip_detector))
    results.append(test("metadata_assessor", check_metadata_assessor))
    results.append(test("temporal_assessor", check_temporal_assessor))
    results.append(test("video_pipeline",    check_pipeline))

    print("\n── Logic Tests ────────────────────────────────────")
    results.append(test("temporal logic", check_temporal_logic))
    results.append(test("aggregation",    check_aggregation))

    print("\n── System ─────────────────────────────────────────")
    check_ffprobe()

    n_pass = sum(results)
    n_fail = len(results) - n_pass
    print(f"\n{'='*55}")
    print(f"Results: {n_pass} passed, {n_fail} failed")
    print("Ready to submit sbatch job." if n_fail == 0 else "Fix failures before submitting.")
    print("="*55 + "\n")
    sys.exit(0 if n_fail == 0 else 1)
