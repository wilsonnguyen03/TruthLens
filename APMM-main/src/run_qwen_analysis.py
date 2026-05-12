"""
Post-benchmark Qwen analysis.
Usage:
    python run_qwen_analysis.py --results ~/apmm/results/ffpp_shard_0.json --dry_run
    python run_qwen_analysis.py --results ~/apmm/results/ffpp_shard_0.json --mode errors
    python run_qwen_analysis.py --results ~/apmm/results/ffpp_shard_0.json --mode sample
"""
import argparse, json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))


def select_cases(per_video, mode, n):
    # treat empty string as no error
    valid = [v for v in per_video if v.get("error", "") == ""]
    print(f"Valid videos: {len(valid)} / {len(per_video)}")

    if mode == "errors":
        cases = [v for v in valid if
                 (v["label"] == 1 and v["score"] < 0.5) or
                 (v["label"] == 0 and v["score"] > 0.5)]
        print(f"Misclassified: {len(cases)}")

    elif mode == "interesting":
        # Given compressed scores, use wider uncertain band
        uncertain = [v for v in valid if 0.40 <= v["score"] <= 0.65]
        # Also grab confident fakes and confident reals for comparison
        conf_fake = sorted([v for v in valid if v["label"]==1 and v["score"] > 0.70],
                           key=lambda x: -x["score"])[:2]
        conf_real = sorted([v for v in valid if v["label"]==0 and v["score"] < 0.40],
                           key=lambda x: x["score"])[:2]
        cases = uncertain[:n-4] + conf_fake + conf_real
        print(f"Uncertain: {len(uncertain)}  |  Confident fake: {len(conf_fake)}  |  Confident real: {len(conf_real)}")

    elif mode == "sample":
        import random
        shuffled = valid[:]
        random.shuffle(shuffled)
        cases = shuffled[:n]

    elif mode == "all":
        cases = valid[:n]

    else:
        cases = valid[:n]

    return cases[:n]


def mock_result(v):
    class R: pass
    r = R()
    r.video_path                      = v["path"]
    r.overall_manipulation_confidence = v["score"]
    r.verdict                         = v["verdict"]
    r.uncertainty_score               = v.get("uncertainty", 0.0)
    r.has_faces                       = v.get("has_faces", True)
    r.manipulation_types_detected     = v.get("manipulation_types_detected", [])
    r.all_flags                       = v.get("flags", [])
    r.metadata_result                 = v.get("metadata_result", {})
    r.temporal_result                 = v.get("temporal_result", {})
    r.face_result                     = v.get("face_result", {})
    r.error                           = v.get("error", "")
    return r


def print_summary(v, qwen_out):
    name    = Path(v["path"]).name
    label   = "FAKE" if v["label"] == 1 else "REAL"
    correct = (v["label"]==1 and v["score"]>=0.5) or (v["label"]==0 and v["score"]<0.5)
    print(f"\n{'='*60}")
    print(f"File:    {name}")
    print(f"Label:   {label}  |  Score: {v['score']:.3f}  |  Verdict: {v['verdict']}  |  {'✓' if correct else '✗ WRONG'}")
    print(f"Qwen:    {qwen_out.get('judgement','N/A')}")
    print(f"\n[Investigator]\n{qwen_out.get('technical_explanation','')}")
    print(f"\n[User]\n{qwen_out.get('user_explanation','')}")
    print(f"\n[Provenance]\n{qwen_out.get('provenance','')}")
    print(f"\n[Action]\n{qwen_out.get('recommended_action','')}")
    print(f"\n[Confidence]\n{qwen_out.get('confidence_note','')}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--results",  required=True)
    parser.add_argument("--mode",     default="interesting",
                        choices=["interesting","errors","sample","all"])
    parser.add_argument("--n",        type=int, default=10)
    parser.add_argument("--device",   default="cuda")
    parser.add_argument("--dry_run",  action="store_true")
    args = parser.parse_args()

    with open(args.results) as f:
        data = json.load(f)
    per_video = data.get("per_video", [])
    print(f"Loaded {len(per_video)} results from {args.results}")

    cases = select_cases(per_video, args.mode, args.n)
    print(f"Selected {len(cases)} cases for Qwen analysis")

    if not cases:
        print("No cases matched. Try --mode sample")
        sys.exit(0)

    if args.dry_run:
        print(f"\n{'─'*60}")
        print(f"DRY RUN — {len(cases)} cases:")
        for c in cases:
            label = "FAKE" if c["label"]==1 else "REAL"
            correct = (c["label"]==1 and c["score"]>=0.5) or (c["label"]==0 and c["score"]<0.5)
            print(f"  {Path(c['path']).name:20s}  {label}  score={c['score']:.3f}  "
                  f"verdict={c['verdict']:10s}  {'✓' if correct else '✗'}")
        return

    from explainer.qwen_explainer import explain

    all_outputs = []
    for i, v in enumerate(cases):
        print(f"\n[{i+1}/{len(cases)}] {Path(v['path']).name}")
        qwen_out = explain(mock_result(v), device=args.device)
        v["qwen"] = qwen_out
        all_outputs.append(v)
        print_summary(v, qwen_out)

    # Save JSON
    out_json = Path(args.results).parent / "qwen_analysis.json"
    with open(out_json, "w") as f:
        json.dump(all_outputs, f, indent=2)
    print(f"\nJSON saved: {out_json}")

    # Save text report
    out_txt = Path(args.results).parent / "qwen_report.txt"
    lines = ["APMM VIDEO ANALYSIS REPORT", "="*60, ""]
    manip  = sum(1 for v in all_outputs if v.get("qwen",{}).get("judgement")=="MANIPULATED")
    real   = sum(1 for v in all_outputs if v.get("qwen",{}).get("judgement")=="LIKELY_REAL")
    lines += [f"Cases: {len(all_outputs)}  |  Manipulated: {manip}  |  Real: {real}  |  Uncertain: {len(all_outputs)-manip-real}", ""]
    for v in all_outputs:
        qo = v.get("qwen", {})
        name = Path(v["path"]).name
        label = "FAKE" if v["label"]==1 else "REAL"
        lines += [
            f"{'='*60}",
            f"VIDEO: {name}",
            f"True label: {label}  |  Score: {v['score']:.3f}  |  Pipeline: {v['verdict']}",
            f"Qwen verdict: {qo.get('judgement','')}",
            "",
            "FOR THE INVESTIGATOR:",
            qo.get("technical_explanation",""),
            "",
            "FOR THE USER:",
            qo.get("user_explanation",""),
            "",
            "PROVENANCE:",
            qo.get("provenance",""),
            "",
            "RECOMMENDED ACTION:",
            qo.get("recommended_action",""),
            "",
            "CONFIDENCE:",
            qo.get("confidence_note",""),
            "",
        ]
    with open(out_txt, "w") as f:
        f.write("\n".join(lines))
    print(f"Text report saved: {out_txt}")


if __name__ == "__main__":
    main()
