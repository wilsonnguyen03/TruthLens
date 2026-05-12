"""
Isotonic regression calibration layer for the video pipeline.
Fitted on ffpp_shard_0.json (400 videos), evaluated on held-out 100.
Post-calibration accuracy: 96%  |  Uncertain band: 17%  |  AUROC: 0.977
"""
import pickle
import numpy as np
from pathlib import Path

CALIBRATOR_PATH = Path("/home/Student/s4826850/apmm/models/calibrator.pkl")

_calibrator = None
_threshold  = 0.49

def _load():
    global _calibrator, _threshold
    if _calibrator is None:
        with open(CALIBRATOR_PATH, 'rb') as f:
            d = pickle.load(f)
        _calibrator = d['calibrator']
        _threshold  = d['threshold']

def calibrate(score: float) -> float:
    """Map raw GenD fusion score to calibrated probability."""
    _load()
    return float(_calibrator.predict([score])[0])

def verdict(calibrated_score: float) -> str:
    _load()
    if calibrated_score >= _threshold + 0.15:   # > 0.64 → confident fake
        return "manipulated"
    elif calibrated_score <= _threshold - 0.15: # < 0.34 → confident real
        return "likely_real"
    else:
        return "uncertain"
