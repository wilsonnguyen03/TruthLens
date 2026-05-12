"""
GenD deepfake detector wrapper — manual weight loading to bypass
transformers meta device issue.
Paper: Deepfake Detection that Generalizes Across Benchmarks (WACV 2026)
"""
import sys, importlib.util, json
import numpy as np
from pathlib import Path
from dataclasses import dataclass, field
from typing import List

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

MODEL_DIR = Path("/home/Student/s4826850/apmm/models/gend")


def _load_gend_module():
    spec = importlib.util.spec_from_file_location(
        "modeling_gend", MODEL_DIR / "modeling_gend.py"
    )
    mod = importlib.util.module_from_spec(spec)
    sys.modules["modeling_gend"] = mod
    spec.loader.exec_module(mod)
    return mod


@dataclass
class CLIPDetectionResult:
    manipulation_confidence: float
    video_score: float
    frame_scores: List[float] = field(default_factory=list)
    uncertainty: float = 0.0
    flags: List[dict] = field(default_factory=list)


class CLIPDeepfakeDetector:
    MODEL_ID = str(MODEL_DIR)
    MC_PASSES = 8
    TOPK = 0.3
    FAKE_THRESHOLD = 0.65

    def __init__(self, model_path=None, device=None):
        import torch
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        local_dir = Path(model_path) if model_path else MODEL_DIR
        print(f"Loading CLIP deepfake detector from: {local_dir}")

        mod = _load_gend_module()
        GenDConfig = mod.GenDConfig
        GenD       = mod.GenD

        # Load config manually
        with open(local_dir / "config.json") as f:
            cfg_dict = json.load(f)
        cfg_dict.pop("model_type", None)
        config = GenDConfig(**{k: v for k, v in cfg_dict.items()
                               if k in ("backbone", "head")})

        # Instantiate without from_pretrained — avoids meta device issue
        model = GenD(config)

        # Load weights manually
        weights_file = local_dir / "model.safetensors"
        if weights_file.exists():
            from safetensors.torch import load_file
            state_dict = load_file(str(weights_file), device="cpu")
        else:
            # fallback: pytorch bin
            state_dict = torch.load(local_dir / "pytorch_model.bin", map_location="cpu")

        missing, unexpected = model.load_state_dict(state_dict, strict=False)
        if missing:
            print(f"  Missing keys: {missing[:5]}")
        if unexpected:
            print(f"  Unexpected keys: {unexpected[:5]}")

        self.model = model.to(self.device).eval()
        self._preprocess = self.model.feature_extractor.preprocess
        print("GenD loaded successfully.")

    def _score_crops(self, crops):
        import torch
        if not crops:
            return []
        tensors = torch.stack([self._preprocess(c) for c in crops]).to(self.device)
        with torch.no_grad():
            logits = self.model(tensors)
            probs  = logits.softmax(dim=-1)
            return probs[:, 1].cpu().numpy().tolist()

    def detect_faces(self, face_crops) -> CLIPDetectionResult:
        if not face_crops:
            return CLIPDetectionResult(
                manipulation_confidence=0.0,
                video_score=0.0,
                flags=[{"signal": "no_face_crops", "confidence": 0.0, "detail": ""}]
            )

        pil_crops = [f.crop_pil for f in face_crops]

        # MC Dropout
        all_pass_scores = []
        self.model.train()
        for _ in range(self.MC_PASSES):
            all_pass_scores.append(self._score_crops(pil_crops))
        self.model.eval()

        arr          = np.array(all_pass_scores)
        mean_scores  = arr.mean(axis=0).tolist()
        uncertainty  = float(arr.std(axis=0).mean())
        video_score  = self._aggregate(mean_scores, "topk")

        flags = []
        if video_score >= self.FAKE_THRESHOLD:
            flags.append({"signal": "face_manipulation",
                          "confidence": round(video_score, 3),
                          "detail": f"GenD score {video_score:.3f} over {len(pil_crops)} crops"})
        if uncertainty > 0.15:
            flags.append({"signal": "high_uncertainty",
                          "confidence": round(uncertainty, 3),
                          "detail": f"MC Dropout std {uncertainty:.3f}"})

        return CLIPDetectionResult(
            manipulation_confidence=round(video_score, 4),
            video_score=round(video_score, 4),
            frame_scores=mean_scores,
            uncertainty=round(uncertainty, 4),
            flags=flags,
        )

    @staticmethod
    def _aggregate(scores, method="topk"):
        if not scores:
            return 0.0
        arr = np.array(scores)
        if method == "topk":
            k = max(1, int(len(arr) * CLIPDeepfakeDetector.TOPK))
            return float(np.sort(arr)[-k:].mean())
        return float(arr.mean())
