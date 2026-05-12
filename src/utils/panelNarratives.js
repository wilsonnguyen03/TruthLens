/**
 * Plain-language copy for guided panel reveal (one overlay step per panel).
 */
import { buildVerdictHeadline, buildFileContainerMetadataHtml } from './apmmNarrative.js';

function stripHtml(s) {
  if (s == null) return '';
  const str = String(s).replace(/<[^>]+>/g, ' ');
  return str.replace(/\s+/g, ' ').trim();
}

function clamp01(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

/**
 * @param {string} panelId — tlPanelId / VIDEO_PANEL_REVEAL_ORDER id
 * @param {Record<string, unknown>|null} payload — APMM API output
 * @returns {string} multi-sentence plain text
 */
export function buildPanelRevealNarrative(panelId, payload) {
  const hasPayload = payload && typeof payload === 'object';

  switch (panelId) {
    case 'variable': {
      if (!hasPayload) {
        return 'This area shows context for your upload—filename, type, and technical container details when the pipeline provides them.';
      }
      const name = String(payload.source_filename || '').trim();
      const metaHtml = buildFileContainerMetadataHtml(payload);
      const metaPlain = stripHtml(metaHtml) || 'Container metadata will appear here when present.';
      const lead = name
        ? `You submitted “${name}”. We use file-level signals to anchor the rest of the analysis.`
        : 'Here we anchor the run on your file: name, format, and container-level hints from the analyser.';
      return `${lead} ${metaPlain}`;
    }
    case 'sourceIntent': {
      return hasPayload
        ? 'This panel’s charts illustrate narrative “intent” categories (demo UI). They hint at framing, not at deepfake proof on their own—the assessor numbers live mainly in the authenticity breakdown.'
        : 'Source intent scores are a separate heuristic layer (demo charts in this build). They hint at motivation framing, not deepfake proof on their own.';
    }
    case 'map': {
      return hasPayload
        ? 'The propagation map shows how similar claims might spread geographically. In this build it uses demo or map-provider data; treat it as context, not a verdict on your file alone.'
        : 'The map will highlight geographic spread patterns when propagation data is available.';
    }
    case 'traction': {
      return hasPayload
        ? 'Traction charts estimate engagement momentum over time (demo series here). Use them alongside detection and authenticity, not instead of them.'
        : 'Engagement-style charts load here to mimic how live monitoring dashboards surface anomalies in velocity.';
    }
    case 'detection': {
      if (!hasPayload) {
        return 'Frame-level scores appear here after the detector runs across sampled frames—higher bars mean more suspicion at that moment in the clip.';
      }
      const frames = Array.isArray(payload.frames) ? payload.frames : [];
      const n = frames.length;
      if (!n) {
        return 'No per-frame scores were returned for this run. When present, each bar summarises manipulation risk at a timestamp; you can scrub the timeline below the preview.';
      }
      const high = frames.filter((f) => clamp01(f?.fake_prob) > 0.65).length;
      const peak = frames.reduce(
        (acc, f) => {
          const p = clamp01(f?.fake_prob);
          return p > acc.p ? { p, t: Number(f?.timestamp ?? 0) } : acc;
        },
        { p: -1, t: 0 },
      );
      return `We sampled ${n} frame(s). ${high} reached elevated suspicion. The strongest spike is around ${peak.p >= 0 ? `${peak.t.toFixed(1)}s` : '—'}—scrub the strip to jump the preview.`;
    }
    case 'authenticity': {
      if (!hasPayload) {
        return 'The verdict ring and label summarise calibrated risk across assessors once the pipeline finishes.';
      }
      return buildVerdictHeadline(payload);
    }
    default:
      return 'This panel summarises part of the analysis pipeline.';
  }
}
