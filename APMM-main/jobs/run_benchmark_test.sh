#!/bin/bash
#SBATCH --job-name=apmm_bench_test
#SBATCH --partition=a100
#SBATCH --gres=gpu:1
#SBATCH --cpus-per-task=8
#SBATCH --time=02:00:00
#SBATCH --output=%x_%j.out
#SBATCH --error=%x_%j.err

source ~/.bashrc
conda activate apmm
export PYTHONPATH="$HOME/apmm/src:$PYTHONPATH"

nvidia-smi --query-gpu=name --format=csv,noheader
cd ~/apmm/src

python benchmark.py \
    --data_dir ~/apmm/data \
    --results_dir ~/apmm/results \
    --device cuda \
    --limit 100 \
    --num_shards 1 \
    --shard 0
