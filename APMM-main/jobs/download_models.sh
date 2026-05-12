#!/bin/bash
#SBATCH --job-name=apmm_download
#SBATCH --partition=cpu
#SBATCH --cpus-per-task=4
#SBATCH --time=02:00:00
#SBATCH --output=%x_%j.out
#SBATCH --error=%x_%j.err

source ~/.bashrc
conda activate apmm
export PYTHONPATH="$HOME/apmm/src:$PYTHONPATH"
export OPENBLAS_NUM_THREADS=1
export OMP_NUM_THREADS=1
cd ~/apmm/src

python - <<'PYEOF'
from huggingface_hub import snapshot_download
import os

models = [
    ("yermandy/GenD_CLIP_L_14",                  "~/apmm/models/gend"),
    ("prithivMLmods/deepfake-detector-model-v1", "~/apmm/models/siglip-deepfake"),
]

for model_id, local_dir in models:
    local_dir = os.path.expanduser(local_dir)
    print(f"\nDownloading {model_id} -> {local_dir}")
    try:
        path = snapshot_download(repo_id=model_id, local_dir=local_dir)
        print(f"Done: {path}")
    except Exception as e:
        print(f"Failed: {e}")

print("\nAll downloads complete.")
PYEOF
