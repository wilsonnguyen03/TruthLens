"""
Qwen3-VL explainer — generates plain-language explanation, provenance,
and a user-friendly verdict card for each assessed video.
Model: Qwen/Qwen3-VL-8B-Instruct (Apache 2.0)
"""
import json
import torch
from pathlib import Path

# Use cached local path
QWEN_MODEL = "/home/Student/s4826850/.cache/huggingface/hub/models--Qwen--Qwen3-VL-8B-Instruct/snapshots/0c351dd01ed87e9c1b53cbc748cba10e6187ff3b"

CONFIDENCE_GATE = (0.45, 0.70)


def should_invoke_qwen(result) -> bool:
    score = result.overall_manipulation_confidence
    return (CONFIDENCE_GATE[0] <= score <= CONFIDENCE_GATE[1]
            )


def build_prompt(result) -> str:
    flags_text = "\n".join(
        f"  - [{f['source']}] {f['signal']}: {f.get('detail', '')}"
        for f in result.all_flags
    ) or "  None raised."

    assessor_scores = {}
    if result.metadata_result:
        assessor_scores["Metadata"] = result.metadata_result.get("manipulation_confidence", 0)
    if result.temporal_result:
        assessor_scores["Temporal"] = result.temporal_result.get("manipulation_confidence", 0)
    if result.face_result:
        assessor_scores["Face/GenD"] = result.face_result.get("manipulation_confidence", 0)

    score_text = "\n".join(f"  {k}: {v:.2f}" for k, v in assessor_scores.items())

    return f"""You are a media forensics expert helping investigators and non-technical users understand if a video has been manipulated.

DETECTION SUMMARY:
  Manipulation confidence: {result.overall_manipulation_confidence:.1%}
  Authenticity confidence: {1-result.overall_manipulation_confidence:.1%}
  (Note: manipulation confidence near 0% means the video is very likely real)
  Preliminary verdict: {result.verdict}
  Has faces: {result.has_faces}
  Uncertainty: {result.uncertainty_score:.3f}
  Manipulation types detected: {result.manipulation_types_detected or 'none'}
  Manipulation type (from dataset): {getattr(result, 'manipulation_type_label', 'unknown')}

ASSESSOR SCORES:
{score_text}

FLAGS RAISED:
{flags_text}

Your tasks — produce ALL six fields:

1. JUDGEMENT: Exactly one of: MANIPULATED / LIKELY_REAL / UNCERTAIN

2. TECHNICAL_EXPLANATION: 2-3 sentences for a forensics investigator.
   Describe what signals were detected and why they indicate manipulation or authenticity.
   Use technical terms where appropriate.

3. USER_EXPLANATION: 2-3 sentences for someone with no technical background.
   Explain what was found in plain English. Avoid jargon.
   Example: "This video appears to have had the person's face digitally replaced.
   The lighting on the face changes in ways that don't match the rest of the scene."

4. PROVENANCE: 1-2 sentences on what likely happened to this video.
   Example: "This appears to be a real video that was re-encoded after having its audio replaced."

5. CONFIDENCE_NOTE: One sentence explaining how confident the system is and why.

6. RECOMMENDED_ACTION: One of:
   - "No action required — video appears authentic"
   - "Flag for manual review — result is inconclusive"
   - "Escalate to investigator — strong manipulation signals detected"
   - "Do not share — high confidence this video has been manipulated"

Respond ONLY in this exact JSON format with no other text:
{{
  "judgement": "MANIPULATED",
  "technical_explanation": "...",
  "user_explanation": "...",
  "provenance": "...",
  "confidence_note": "...",
  "recommended_action": "..."
}}"""


def explain(result, device="cuda") -> dict:
    """
    Run Qwen on a VideoAssessmentResult. Returns structured dict with
    six fields: judgement, technical_explanation, user_explanation,
    provenance, confidence_note, recommended_action.
    Falls back to rule-based summary if Qwen fails.
    """
    try:
        from transformers import Qwen3VLForConditionalGeneration, AutoProcessor

        print(f"Loading Qwen3-VL-8B from {QWEN_MODEL}...")
        processor = AutoProcessor.from_pretrained(QWEN_MODEL, trust_remote_code=True)
        model = Qwen3VLForConditionalGeneration.from_pretrained(
            QWEN_MODEL,
            torch_dtype=torch.bfloat16,
            device_map="auto",
            trust_remote_code=True,
        )
        model.eval()
        print("Qwen loaded.")

        prompt = build_prompt(result)
        messages = [{"role": "user", "content": [{"type": "text", "text": prompt}]}]
        text = processor.apply_chat_template(
            messages, tokenize=False, add_generation_prompt=True
        )
        inputs = processor(text=[text], return_tensors="pt").to(model.device)

        with torch.no_grad():
            output = model.generate(
                **inputs,
                max_new_tokens=600,
                temperature=0.1,
                do_sample=False,
            )

        response = processor.decode(
            output[0][inputs.input_ids.shape[1]:], skip_special_tokens=True
        )

        start = response.find("{")
        end   = response.rfind("}") + 1
        if start >= 0 and end > start:
            parsed = json.loads(response[start:end])
            # ensure all keys present
            for key in ("judgement", "technical_explanation", "user_explanation",
                        "provenance", "confidence_note", "recommended_action"):
                parsed.setdefault(key, "Not available.")
            return parsed
        return {"raw_response": response}

    except Exception as e:
        print(f"Qwen failed ({e}) — using rule-based fallback")
        return _rule_based_fallback(result)


def _rule_based_fallback(result) -> dict:
    score = result.overall_manipulation_confidence
    flags = result.all_flags
    sources = list(set(f["source"] for f in flags)) if flags else []

    if score >= 0.65:
        judgement   = "MANIPULATED"
        tech        = (f"Pipeline confidence {score:.0%}. Signals from: "
                       f"{', '.join(sources) or 'face detector'}. "
                       f"GenD face score: {result.face_result.get('manipulation_confidence', 'N/A')}.")
        user        = ("This video has likely been digitally altered. "
                       "Our system detected signs that the content does not match "
                       "what an unmodified video would look like.")
        action      = "Escalate to investigator — strong manipulation signals detected"
    elif score <= 0.35:
        judgement   = "LIKELY_REAL"
        tech        = f"No significant manipulation signals detected. Confidence of authenticity: {1-score:.0%}."
        user        = ("This video appears to be authentic. "
                       "Our system did not find signs of digital manipulation.")
        action      = "No action required — video appears authentic"
    else:
        judgement   = "UNCERTAIN"
        tech        = (f"Inconclusive result ({score:.0%} manipulation confidence). "
                       f"Uncertainty score: {result.uncertainty_score:.3f}.")
        user        = ("Our system could not determine with confidence whether this "
                       "video has been altered. A human reviewer should check it.")
        action      = "Flag for manual review — result is inconclusive"

    return {
        "judgement":              judgement,
        "technical_explanation":  tech,
        "user_explanation":       user,
        "provenance":             "Provenance could not be determined automatically.",
        "confidence_note":        f"Uncertainty score: {result.uncertainty_score:.3f}.",
        "recommended_action":     action,
    }


def format_report(video_path, result, qwen_out) -> str:
    """Pretty-print a full report for a single video."""
    sep = "=" * 60
    name = Path(video_path).name

    lines = [
        sep,
        f"VIDEO:  {name}",
        sep,
        f"VERDICT:   {qwen_out.get('judgement', result.verdict.upper())}",
        f"CONFIDENCE: {result.overall_manipulation_confidence:.1%}  "
        f"(uncertainty: {result.uncertainty_score:.3f})",
        "",
        "── FOR THE INVESTIGATOR ──────────────────────────────",
        qwen_out.get("technical_explanation", ""),
        "",
        "── FOR THE END USER ──────────────────────────────────",
        qwen_out.get("user_explanation", ""),
        "",
        "── PROVENANCE ────────────────────────────────────────",
        qwen_out.get("provenance", ""),
        "",
        "── RECOMMENDED ACTION ────────────────────────────────",
        qwen_out.get("recommended_action", ""),
        "",
        "── CONFIDENCE NOTE ───────────────────────────────────",
        qwen_out.get("confidence_note", ""),
        sep,
    ]
    return "\n".join(lines)
