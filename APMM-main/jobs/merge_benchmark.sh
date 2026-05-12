#!/bin/bash
#SBATCH --job-name=apmm_merge
#SBATCH --partition=cpu
#SBATCH --cpus-per-task=2
#SBATCH --time=00:15:00
#SBATCH --output=%x_%j.out
#SBATCH --error=%x_%j.err

source ~/.bashrc
conda activate apmm
export PYTHONPATH="$HOME/apmm/src:$PYTHONPATH"
cd ~/apmm/src

python benchmark.py \
    --results_dir ~/apmm/results \
    --merge \
    --num_shards 3
