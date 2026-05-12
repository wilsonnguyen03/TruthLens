import json
import sys
from pathlib import Path

import requests


def main() -> int:
    video_path = Path(sys.argv[1] if len(sys.argv) > 1 else "APMM-main/videos/sample.mp4")
    url = sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:8000/api/analyse/video"

    if not video_path.exists():
        raise FileNotFoundError(f"Video not found: {video_path}")

    with video_path.open("rb") as f:
        files = {"file": (video_path.name, f, "video/mp4")}
        r = requests.post(url, files=files, timeout=60 * 30)

    print("status", r.status_code)
    try:
        payload = r.json()
        print(json.dumps(payload, indent=2))
    except Exception:
        print(r.text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

