"""
Benchmark the APMM video pipeline on FF++.
Supports SLURM job arrays via --shard / --num_shards.
Usage: python benchmark.py --data_dir ~/apmm/data --results_dir ~/apmm/results --device cuda
"""
import argparse, json, os, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))

import numpy as np
from pipeline.video_pipeline import VideoAssessmentPipeline


def get_videos(directory, limit=None):
    exts = {'.mp4', '.avi', '.mov', '.mkv'}
    vids = sorted(p for p in Path(directory).rglob('*') if p.suffix.lower() in exts)
    return vids[:limit] if limit else vids


def shard_list(items, shard, num_shards):
    chunk = len(items) // num_shards
    start = shard * chunk
    end   = start + chunk if shard < num_shards - 1 else len(items)
    return items[start:end]


def run_videos(pipeline, videos, label, manipulation_type=None):
    results = []
    total = len(videos)
    for i, vp in enumerate(videos):
        print(f"  [{i+1}/{total}] {vp.name}", flush=True)
        r = pipeline.assess(str(vp))
        results.append({
            'path': str(vp),
            'label': label,
            'manipulation_type': manipulation_type or ('real' if label == 0 else 'unknown'),
            'score': r.overall_manipulation_confidence,
            'verdict': r.verdict,
            'uncertainty': r.uncertainty_score,
            'error': r.error,
        })
    return results


def compute_metrics(results):
    from sklearn.metrics import roc_auc_score, f1_score, precision_score, recall_score
    valid = [r for r in results if not r.get('error')]
    if not valid or len(set(r['label'] for r in valid)) < 2:
        return {'error': 'insufficient data', 'n_total': len(results), 'n_valid': len(valid)}

    labels = np.array([r['label'] for r in valid])
    scores = np.array([r['score'] for r in valid])
    preds  = (scores >= 0.5).astype(int)

    metrics = {
        'n_total':   len(results),
        'n_valid':   len(valid),
        'n_errors':  len(results) - len(valid),
        'auroc':     round(float(roc_auc_score(labels, scores)), 4),
        'f1':        round(float(f1_score(labels, preds, zero_division=0)), 4),
        'precision': round(float(precision_score(labels, preds, zero_division=0)), 4),
        'recall':    round(float(recall_score(labels, preds, zero_division=0)), 4),
        'n_real':    int((labels == 0).sum()),
        'n_fake':    int((labels == 1).sum()),
    }

    per_type = {}
    for r in valid:
        mt = r.get('manipulation_type', 'unknown')
        per_type.setdefault(mt, {'labels': [], 'scores': []})
        per_type[mt]['labels'].append(r['label'])
        per_type[mt]['scores'].append(r['score'])
    for mt, d in per_type.items():
        entry = {'n': len(d['labels'])}
        if len(set(d['labels'])) > 1:
            entry['auroc'] = round(float(roc_auc_score(d['labels'], d['scores'])), 4)
        per_type[mt] = entry
    metrics['per_type'] = per_type
    return metrics


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--data_dir',    default=os.path.expanduser('~/apmm/data'))
    parser.add_argument('--results_dir', default=os.path.expanduser('~/apmm/results'))
    parser.add_argument('--device',      default='cuda')
    parser.add_argument('--limit',       type=int, default=None)
    parser.add_argument('--shard',       type=int, default=None,
                        help='Which shard to process (0-indexed). Uses SLURM_ARRAY_TASK_ID if not set.')
    parser.add_argument('--num_shards',  type=int, default=3)
    parser.add_argument('--merge',       action='store_true',
                        help='Merge shard results and compute final metrics.')
    args = parser.parse_args()

    os.makedirs(args.results_dir, exist_ok=True)
    results_dir = Path(args.results_dir)

    # ── MERGE MODE ────────────────────────────────────────────────
    if args.merge:
        all_results = []
        for i in range(args.num_shards):
            f = results_dir / f'ffpp_shard_{i}.json'
            if f.exists():
                with open(f) as fp:
                    all_results.extend(json.load(fp)['per_video'])
                print(f"Loaded shard {i}: {len(all_results)} total so far")
            else:
                print(f"WARNING: shard {i} not found at {f}")

        metrics = compute_metrics(all_results)
        out = results_dir / 'ffpp_results.json'
        with open(out, 'w') as f:
            json.dump({'metrics': metrics, 'per_video': all_results}, f, indent=2)

        print("\n" + "="*60)
        print("FF++ FINAL RESULTS")
        print("="*60)
        print(f"  AUROC:     {metrics.get('auroc', 'N/A')}")
        print(f"  F1:        {metrics.get('f1', 'N/A')}")
        print(f"  Precision: {metrics.get('precision', 'N/A')}")
        print(f"  Recall:    {metrics.get('recall', 'N/A')}")
        print(f"  Valid:     {metrics.get('n_valid')} / {metrics.get('n_total')}")
        print("\n  Per manipulation type:")
        for mt, m in metrics.get('per_type', {}).items():
            print(f"    {mt:20s}  n={m['n']:4d}  AUROC={m.get('auroc', 'N/A')}")
        print(f"\n  Saved to: {out}")
        return

    # ── SHARD MODE ────────────────────────────────────────────────
    shard = args.shard
    if shard is None:
        shard = int(os.environ.get('SLURM_ARRAY_TASK_ID', 0))
    print(f"\nShard {shard} / {args.num_shards}")

    data = Path(args.data_dir)
    ffpp_real     = data / 'ff++' / 'original'
    ffpp_fake_root = data / 'ff++' / 'manipulated'

    real_videos = get_videos(ffpp_real, args.limit)
    real_shard  = shard_list(real_videos, shard, args.num_shards)

    fake_dirs = {}
    if ffpp_fake_root.exists():
        for d in sorted(ffpp_fake_root.iterdir()):
            if d.is_dir() or d.is_symlink():
                fake_dirs[d.name] = d

    print(f"\nInitialising pipeline on {args.device}...")
    pipeline = VideoAssessmentPipeline(device=args.device,
                                       run_metadata=True,
                                       run_temporal=True,
                                       run_face=True)

    results = []

    print(f"\nReal videos (shard {shard}): {len(real_shard)}")
    results += run_videos(pipeline, real_shard, label=0)

    for fake_name, fake_dir in fake_dirs.items():
        fake_videos = get_videos(fake_dir, args.limit)
        fake_shard  = shard_list(fake_videos, shard, args.num_shards)
        print(f"\n{fake_name} (shard {shard}): {len(fake_shard)}")
        results += run_videos(pipeline, fake_shard, label=1, manipulation_type=fake_name)

    out = results_dir / f'ffpp_shard_{shard}.json'
    with open(out, 'w') as f:
        json.dump({'shard': shard, 'per_video': results}, f, indent=2)
    print(f"\nShard {shard} done. {len(results)} videos. Saved to {out}")


if __name__ == '__main__':
    main()
