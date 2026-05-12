"""
Face detection and cropping using facenet-pytorch MTCNN.
PyTorch-native, no TensorFlow dependency.
"""

import cv2
import numpy as np
import torch
from PIL import Image
from dataclasses import dataclass
from typing import Optional


@dataclass
class DetectedFace:
    crop_pil: object
    crop_array: np.ndarray
    bbox: tuple
    confidence: float
    frame_path: str
    frame_idx: int


class FaceDetector:
    def __init__(
        self,
        device: Optional[str] = None,
        margin_pct: float = 0.3,
        min_face_size: int = 40,
        confidence_threshold: float = 0.90,
    ):
        from facenet_pytorch import MTCNN

        if device is None:
            device = "cuda" if torch.cuda.is_available() else "cpu"

        self.device = device
        self.margin_pct = margin_pct
        self.min_face_size = min_face_size
        self.confidence_threshold = confidence_threshold

        self.mtcnn = MTCNN(
            keep_all=True,
            device=device,
            min_face_size=min_face_size,
            thresholds=[0.6, 0.7, 0.7],
            post_process=False,
        )

    def detect(self, image_path: str, frame_idx: int = 0) -> list:
        img_pil = Image.open(image_path).convert("RGB")
        img_array = np.array(img_pil)
        h, w = img_array.shape[:2]

        boxes, probs = self.mtcnn.detect(img_pil)

        if boxes is None:
            return []

        faces = []
        for box, prob in zip(boxes, probs):
            if prob is None or prob < self.confidence_threshold:
                continue

            x1, y1, x2, y2 = box
            face_w = x2 - x1
            face_h = y2 - y1

            if face_w < self.min_face_size or face_h < self.min_face_size:
                continue

            mx = int(self.margin_pct * face_w)
            my = int(self.margin_pct * face_h)
            x1m = max(0, int(x1) - mx)
            y1m = max(0, int(y1) - my)
            x2m = min(w, int(x2) + mx)
            y2m = min(h, int(y2) + my)

            crop_array = img_array[y1m:y2m, x1m:x2m]
            if crop_array.size == 0:
                continue

            crop_pil = Image.fromarray(crop_array)
            crop_bgr = cv2.cvtColor(crop_array, cv2.COLOR_RGB2BGR)

            faces.append(DetectedFace(
                crop_pil=crop_pil, crop_array=crop_bgr,
                bbox=(x1m, y1m, x2m, y2m), confidence=float(prob),
                frame_path=image_path, frame_idx=frame_idx,
            ))

        return faces
