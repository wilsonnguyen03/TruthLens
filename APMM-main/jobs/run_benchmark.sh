#!/bin/bash
#SBATCH --job-name=apmm_bench
#SBATCH --partition=a100
#SBATCH --gres=gpu:1
#SBATCH --cpus-per-task=8
#SBATCH --time=12:00:00
#SBATCH --array=0-2
#SBATCH --output=%x_%A_%a.out
#SBATCH --error=%x_%A_%a.err

source ~/.bashrc
conda activate apmm
export PYTHONPATH="$HOME/apmm/src:$PYTHONPATH"

nvidia-smi --query-gpu=name --format=csv,noheader
echo "Array task: $SLURM_ARRAY_TASK_ID"
cd ~/apmm/src

python benchmark.py \
    --data_dir ~/apmm/data \
    --results_dir ~/apmm/results \
    --device cuda \
    --num_shards 3
