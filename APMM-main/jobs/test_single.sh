#!/bin/bash
#SBATCH --job-name=apmm_test
#SBATCH --partition=a100
#SBATCH --gres=gpu:1
#SBATCH --cpus-per-task=4
#SBATCH --time=00:30:00
#SBATCH --output=%x_%j.out
#SBATCH --error=%x_%j.err

source ~/.bashrc
conda activate apmm
export PYTHONPATH="$HOME/apmm/src:$PYTHONPATH"
export OPENBLAS_NUM_THREADS=1
export OMP_NUM_THREADS=1

VIDEO_PATH="${1:-}"
[ -z "$VIDEO_PATH" ] && echo "Usage: sbatch test_single.sh /path/to/video.mp4" && exit 1

echo "Testing: $VIDEO_PATH"
nvidia-smi --query-gpu=name --format=csv,noheader
cd ~/apmm/src

python - << PYEOF
import sys, json
sys.path.insert(0, '.')
from pipeline.video_pipeline import VideoAssessmentPipeline
from explainer.qwen_explainer import explain, should_invoke_qwen

pipeline = VideoAssessmentPipeline(device='cuda')
result   = pipeline.assess('${VIDEO_PATH}')

print("\n" + "="*55)
print("DETECTION RESULT")
print("="*55)
print(f"Verdict:     {result.verdict.upper()}")
print(f"Confidence:  {result.overall_manipulation_confidence:.1%}")
print(f"Uncertainty: {result.uncertainty_score:.3f}")
print(f"Has faces:   {result.has_faces}")
print(f"Types:       {result.manipulation_types_detected or 'none'}")
print(f"\nFlags ({len(result.all_flags)}):")
for f in result.all_flags:
    print(f"  [{f['source']:12s}] {f['signal']}")
    if f.get('detail'):
        print(f"               {f['detail']}")

print("\n" + "="*55)
if should_invoke_qwen(result):
    print("QWEN3-VL EXPLANATION")
    print("="*55)
    out = explain(result, device='cuda')
    if 'raw_response' in out:
        print(out['raw_response'])
    else:
        print(f"Judgement:        {out.get('judgement')}")
        print(f"\nExplanation:\n  {out.get('explanation')}")
        print(f"\nProvenance:\n  {out.get('provenance')}")
        print(f"\nConfidence note:\n  {out.get('confidence_note')}")
    # Save to JSON
    with open('${VIDEO_PATH}'.replace('/', '_').strip('_') + '_result.json', 'w') as f:
        json.dump({'detection': {
            'verdict': result.verdict,
            'confidence': result.overall_manipulation_confidence,
            'flags': result.all_flags,
        }, 'explanation': out}, f, indent=2)
else:
    print(f"Qwen not invoked (confidence {result.overall_manipulation_confidence:.1%} — outside uncertain range)")
    print("="*55)
PYEOF
