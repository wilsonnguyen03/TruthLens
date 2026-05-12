/**
 * Plain-language copy + HTML snippets for APMM-style payloads from `backend/server.py`.
 */

function clamp01(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function uniqStrings(arr) {
  const out = [];
  const seen = new Set();
  (arr || []).forEach((x) => {
    const s = String(x || '').trim();
    if (!s || seen.has(s)) return;
    seen.add(s);
    out.push(s);
  });
  return out;
}

export function escapeHtml(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function humanizeApmmFlag(flag) {
  const f = String(flag || '').trim();
  if (!f) return null;
  const map = {
    possible_loop_point: 'Possible loop / edit seam',
    face_manipulation: 'Face manipulation',
    inconsistent_metadata: 'Metadata mismatch',
    suspicious_compression: 'Suspicious compression',
    temporal_inconsistency: 'Temporal inconsistency',
    no_faces_in_video: 'No clear faces detected',
  };
  return map[f] || f.replaceAll('_', ' ');
}

function scoreBand(score) {
  const s = clamp01(score);
  if (s < 0.34) return 'low';
  if (s > 0.64) return 'high';
  return 'mid';
}

function bandLine(band) {
  if (band === 'low') return 'This line of evidence looks relatively clean.';
  if (band === 'high') return 'This line of evidence leans suspicious.';
  return 'This line of evidence is mixed or inconclusive.';
}

function flagsSentence(flags) {
  const human = uniqStrings(flags || [])
    .map(humanizeApmmFlag)
    .filter(Boolean);
  if (!human.length) return 'No specific warning flags were raised.';
  return `Notable signals: ${human.join('; ')}.`;
}

/**
 * 2–3 sentences for non-experts.
 * @param {Record<string, unknown>} payload
 */
export function buildVerdictHeadline(payload) {
  const verdict = String(payload?.verdict || '').toUpperCase();
  const cal = clamp01(payload?.calibrated_score ?? payload?.raw_score ?? 0.5);
  const pct = Math.round(cal * 100);
  const a = payload?.assessors || {};
  const metaFlags = uniqStrings(a?.metadata?.flags || []).length;
  const face = a?.face_gend || {};
  const nCrops = Number(face?.n_face_crops);

  let lead = '';
  if (verdict === 'REAL' || verdict === 'LIKELY_REAL') {
    lead = `Overall, the pipeline suggests this clip is more likely authentic than manipulated (combined risk about ${pct}%).`;
  } else if (verdict === 'MANIPULATED' || verdict === 'FAKE') {
    lead = `Overall, the pipeline suggests this clip shows signs of manipulation (combined risk about ${pct}%).`;
  } else if (verdict === 'UNCERTAIN') {
    lead = `Overall, the evidence is split: the pipeline is uncertain (combined risk about ${pct}%).`;
  } else {
    lead = `The pipeline returned verdict “${verdict || 'unknown'}” with combined risk about ${pct}%.`;
  }

  const bits = [lead];
  if (metaFlags) {
    bits.push('The metadata assessor raised one or more flags—worth double-checking how the file was produced or re-encoded.');
  }
  if (Number.isFinite(nCrops) && nCrops === 0) {
    bits.push('Few or no faces were analysed in the sampled frames, so the face model had less to work with than usual.');
  } else if (Number.isFinite(nCrops) && nCrops > 0) {
    bits.push(`Face-focused checks used ${nCrops} face crop(s) from the sampled frames.`);
  }

  return bits.join(' ');
}

/**
 * Short plain-text summary for one assessor.
 * @param {'metadata'|'temporal'|'face_gend'} key
 */
export function buildAssessorPlainSummary(key, payload) {
  const a = payload?.assessors || {};
  const assessor = key === 'face_gend' ? a?.face_gend : a?.[key];
  if (!assessor && key !== 'face_gend') return '';

  const score = assessor?.score;
  const band = Number.isFinite(Number(score)) ? scoreBand(score) : 'mid';
  const flags = flagsSentence(assessor?.flags);

  if (key === 'metadata') {
    return `Looks at container and file-level signals (timestamps, structure, compression hints). ${bandLine(band)} ${flags}`;
  }
  if (key === 'temporal') {
    return `Looks for frame-to-frame inconsistencies that can appear when footage is spliced or altered. ${bandLine(band)} ${flags}`;
  }
  if (key === 'face_gend') {
    const fg = a?.face_gend || {};
    const err = fg?.error ? ` Note: ${String(fg.error)}` : '';
    const dev = fg?.device_used ? ` Ran on ${String(fg.device_used)}.` : '';
    return `Focuses on faces using the GenD / CLIP detector. ${bandLine(band)} ${flags}${dev}${err}`;
  }
  return '';
}

function assessorCard(title, borderAccent, bodyPlain) {
  const body = escapeHtml(bodyPlain);
  return `
    <div class="rounded-lg border ${borderAccent} bg-background-800/40 p-3 text-left">
      <div class="text-[10px] text-gray-400 uppercase tracking-wider mb-1.5">${escapeHtml(title)}</div>
      <p class="text-xs text-gray-200 leading-relaxed">${body}</p>
    </div>
  `;
}

/**
 * Full HTML for the Authenticity fullscreen “human summary” panel.
 * @param {Record<string, unknown>|null} payload
 */
export function buildApmmAnalysisSummaryHtml(payload) {
  if (!payload || typeof payload !== 'object') {
    return `
      <p class="text-sm text-gray-400 px-1">
        Run video analysis to see a plain-language summary here. Technical JSON is available below for debugging.
      </p>
    `;
  }

  const headline = escapeHtml(buildVerdictHeadline(payload));
  const meta = buildAssessorPlainSummary('metadata', payload);
  const temp = buildAssessorPlainSummary('temporal', payload);
  const face = buildAssessorPlainSummary('face_gend', payload);

  const cards = [
    assessorCard('Metadata', 'border-neon-cyan/35', meta),
    assessorCard('Temporal', 'border-neon-amber/35', temp),
    assessorCard('Face (GenD)', 'border-neon-red/35', face),
  ].join('');

  return `
    <div class="space-y-4 px-1">
      <p class="text-sm text-gray-100 leading-relaxed">${headline}</p>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">${cards}</div>
    </div>
  `;
}

function formatPct01(v) {
  return `${Math.round(clamp01(v) * 100)}%`;
}

/**
 * Compact HTML for the verdict “Details” drawer (fullscreen): human copy + light numbers.
 * @param {Record<string, unknown>} payload
 */
export function buildApmmDetailsSectionHtml(payload) {
  const score = clamp01(payload?.calibrated_score ?? payload?.raw_score ?? 0);
  const raw = payload?.raw_score;
  const unc = payload?.uncertainty;
  const a = payload?.assessors || {};
  const fg = a?.face_gend || {};

  const metaSummary = escapeHtml(buildAssessorPlainSummary('metadata', payload));
  const tempSummary = escapeHtml(buildAssessorPlainSummary('temporal', payload));
  const faceSummary = escapeHtml(buildAssessorPlainSummary('face_gend', payload));

  const fmt = (v) => (Number.isFinite(Number(v)) ? Number(v).toFixed(2) : '—');
  const qwen =
    payload?.qwen_investigator || payload?.qwen_user
      ? `<div class="rounded bg-background-800/40 border border-white/10 px-2 py-1.5 mt-2">
          <div class="text-[10px] text-gray-400 uppercase tracking-wider mb-1">Narrative (model)</div>
          ${payload?.qwen_investigator ? `<div class="text-[11px] text-gray-200 leading-snug">${escapeHtml(String(payload.qwen_investigator))}</div>` : ''}
          ${payload?.qwen_user ? `<div class="text-[11px] text-gray-200 leading-snug mt-1">${escapeHtml(String(payload.qwen_user))}</div>` : ''}
        </div>`
      : '';

  return `
    <div class="space-y-3">
      <div class="grid grid-cols-2 gap-2">
        <div class="rounded bg-background-800/40 border border-white/10 px-2 py-1.5">
          <div class="text-[10px] text-gray-400 uppercase tracking-wider">Verdict</div>
          <div class="text-sm font-heading text-white">${escapeHtml(String(payload?.verdict || '—'))}</div>
        </div>
        <div class="rounded bg-background-800/40 border border-white/10 px-2 py-1.5">
          <div class="text-[10px] text-gray-400 uppercase tracking-wider">Combined manipulation</div>
          <div class="text-sm font-heading text-white">${formatPct01(score)}</div>
        </div>
      </div>

      <div class="rounded bg-background-800/40 border border-white/10 px-2 py-2 space-y-2">
        <div class="text-[10px] text-gray-400 uppercase tracking-wider">What each assessor found</div>
        <div class="text-[11px] text-gray-200 leading-snug"><span class="text-neon-cyan font-medium">Metadata</span> — ${metaSummary}</div>
        <div class="text-[11px] text-gray-200 leading-snug"><span class="text-neon-amber font-medium">Temporal</span> — ${tempSummary}</div>
        <div class="text-[11px] text-gray-200 leading-snug"><span class="text-neon-red font-medium">Face</span> — ${faceSummary}</div>
      </div>

      ${qwen}

      <div class="text-[10px] text-gray-500 pt-1 border-t border-white/10">
        Raw model blend: ${fmt(raw)} · uncertainty: ${fmt(unc)}
        ${Number.isFinite(Number(fg?.n_face_crops)) ? ` · face crops: ${Number(fg.n_face_crops)}` : ''}
      </div>
    </div>
  `;
}

/**
 * FFprobe-style container fields from API (`container_metadata`, `source_filename`).
 * @param {Record<string, unknown>|null} payload
 */
export function buildFileContainerMetadataHtml(payload) {
  if (!payload || typeof payload !== 'object') {
    return `<p class="text-xs text-gray-500">Run a new analysis to see file and container metadata (ffprobe).</p>`;
  }

  const cm = payload.container_metadata;
  const name = String(payload.source_filename || '').trim();
  const splice = payload.splice_candidates_preview;
  const hasCm = cm && typeof cm === 'object' && Object.keys(cm).length > 0;

  if (!name && !hasCm && (!Array.isArray(splice) || !splice.length)) {
    return `<p class="text-xs text-gray-500">No container metadata in this response. Run a new analysis after updating the backend.</p>`;
  }

  const row = (label, value) => {
    const v = value == null || value === '' ? '—' : String(value);
    return `<tr class="border-b border-white/5 last:border-0">
      <td class="py-1.5 pr-3 text-[10px] text-gray-500 uppercase tracking-wider whitespace-nowrap align-top">${escapeHtml(label)}</td>
      <td class="py-1.5 text-xs text-gray-200 break-words">${escapeHtml(v)}</td>
    </tr>`;
  };

  const parts = [];
  parts.push(row('File name', name || '—'));
  if (hasCm) {
    if (cm.duration != null && cm.duration !== '') parts.push(row('Duration (s)', String(cm.duration)));
    if (cm.format != null && cm.format !== '') parts.push(row('Container format', String(cm.format)));
    if (cm.video_codec != null && cm.video_codec !== '') parts.push(row('Video codec', String(cm.video_codec)));
    if (cm.audio_codec != null && cm.audio_codec !== '') parts.push(row('Audio codec', String(cm.audio_codec)));
    if (cm.encoder != null && cm.encoder !== '') parts.push(row('Encoder tag', String(cm.encoder)));
    if (cm.creation_time != null && cm.creation_time !== '') parts.push(row('Creation time', String(cm.creation_time)));
  }
  const body = parts.join('');

  let spliceBlock = '';
  if (Array.isArray(splice) && splice.length) {
    const preview = splice.slice(0, 24).join(', ');
    spliceBlock = `<div class="mt-3 rounded border border-white/10 bg-background-800/30 px-2 py-2">
      <div class="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Splice candidates (frame indices)</div>
      <div class="text-xs text-gray-300 font-mono break-all">${escapeHtml(preview)}</div>
    </div>`;
  }

  return `
    <div class="rounded-lg border border-white/10 bg-background-800/30 overflow-hidden">
      <div class="text-[10px] text-gray-400 uppercase tracking-wider px-3 py-2 border-b border-white/10 bg-background-900/40">
        File &amp; container (ffprobe)
      </div>
      <table class="w-full text-left px-3 py-2"><tbody>${body}</tbody></table>
      ${spliceBlock}
    </div>
  `;
}
