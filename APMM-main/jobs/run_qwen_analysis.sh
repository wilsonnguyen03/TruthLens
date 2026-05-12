#!/bin/bash
#SBATCH --job-name=apmm_qwen
#SBATCH --partition=a100
#SBATCH --gres=gpu:1
#SBATCH --cpus-per-task=4
#SBATCH --time=01:00:00
#SBATCH --output=%x_%j.out
#SBATCH --error=%x_%j.err

source ~/.bashrc
conda activate apmm
export PYTHONPATH="$HOME/apmm/src:$PYTHONPATH"
export OPENBLAS_NUM_THREADS=1
export OMP_NUM_THREADS=1

RESULTS="${1:-$HOME/apmm/results/ffpp_shard_0.json}"
MODE="${2:-interesting}"
N="${3:-10}"

echo "Results: $RESULTS  |  Mode: $MODE  |  N: $N"
nvidia-smi --query-gpu=name --format=csv,noheader
cd ~/apmm/src

python run_qwen_analysis.py \
    --results "$RESULTS" \
    --mode "$MODE" \
    --n "$N" \
    --device cuda
