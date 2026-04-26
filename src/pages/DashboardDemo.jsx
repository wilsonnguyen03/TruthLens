/**
 * Hardcoded demo dashboard: three curated cases driven by router state `mediaType`
 * (from `detectMediaType` on the landing flow). Replace URLs in DEMO_MEDIA when you
 * have final assets (place files in /public and use `/yourfile.mp4`, etc.).
 */
import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

import DashboardBase, { hideModeTabs, initLucide, initPanelReorder, showOnlyPanel } from './DashboardBase.jsx';
import { isPrototypeDemo } from '../config/truthlensMode.js';
import { DEMO_SUSPICIOUS_AUDIO_SRC } from '../config/videoDemo.js';
import { useAnalysis } from '../context/AnalysisContext.jsx';
import { detectMediaType } from '../utils/detectMediaType.js';
import { installVideoDashboardDemo } from './DashboardDemoVideoSetup.js';

/** Files in `/public` — see `public/README.md`. */
const enc = (name) => `/${encodeURIComponent(name)}`;

export const DEMO_MEDIA = {
  trumpImage: '/trump.jpg',
  zelenskyVideo: enc('Zelensky 2022 Deepfake.mp4'),
  /** Add `public/your-audio.mp3` and point here; until then the MDN demo clip is used. */
  zelenskyAudio: DEMO_SUSPICIOUS_AUDIO_SRC,
};

const DEMO_MEDIA_TYPE_QUERY_ALLOWLIST = new Set([
  'image',
  'video',
  'text',
  'article',
  'url',
  'pdf',
  'document',
  'file',
  'unknown',
  'audio',
]);

const ZELENSKY_TRACTION_NOTES = [
  'Early Telegram circulation begins',
  'Spreads on Reddit r/ukraine and r/sfwdeepfakes',
  'PEAK — Ukraine24 TV hacked, video uploaded to news site, Facebook/YouTube viral spread',
  'Major international news coverage — NPR, Reuters, Euronews, Atlantic Council publish debunks',
  'Secondary Twitter spike, correlating with news coverage of the supposed Putin deepfake circulating in parallel (PubMed Central)',
  'Debunking content now outpaces original video shares',
  'Residual circulation on VK and Telegram only',
];

const ZELENSKY_GOOGLE_TERMS = [
  '"Zelensky news", "Ukraine war update"',
  '"Zelensky deepfake", "Ukraine fake video"',
  '"Zelensky surrender video", "Zelensky deepfake fake", "Ukraine24 hacked"',
  '"Zelensky deepfake debunked", "is Zelensky video real", "Ukraine deepfake explained"',
  '"deepfake detection", "how to spot deepfake", "Zelensky responds fake video"',
  '"deepfake war propaganda", "Russia deepfake Ukraine"',
  '"deepfake technology explained", "AI video manipulation"',
];

const ZELENSKY_PLATFORM_REACH = [
  {
    platform: 'Telegram',
    reach: 920000,
    status: 'No — still up on pro-Kremlin channels',
    lucide: 'send',
    isSocial: true,
  },
  {
    platform: 'VKontakte (VK)',
    reach: 850000,
    status: 'No — never removed',
    lucide: 'users',
    isSocial: true,
  },
  {
    platform: 'Facebook',
    reach: 200000,
    status: 'Yes — same day',
    lucide: 'facebook',
    isSocial: true,
  },
  {
    platform: 'Twitter/X',
    reach: 210000,
    status: 'Yes — same day',
    lucide: 'twitter',
    isSocial: true,
  },
  {
    platform: 'Ukraine24 TV (hacked)',
    reach: 2000000,
    status: 'Corrected within hours',
    lucide: 'tv',
    isSocial: false,
  },
  {
    platform: 'YouTube',
    reach: 80000,
    status: 'Yes — same day',
    lucide: 'youtube',
    isSocial: true,
  },
  {
    platform: 'Reddit',
    reach: 45000,
    status: 'Flagged fake by community',
    lucide: 'message-circle',
    isSocial: true,
  },
];

function formatCompactReach(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return '';
  return x >= 1000000 ? `${(x / 1000000).toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}M+` : `${Math.round(x / 1000)}k+`;
}

function normalizeTo100ByLargestRemainder(items, getValue) {
  const vals = items.map((x) => Math.max(0, Number(getValue(x)) || 0));
  const sum = vals.reduce((a, b) => a + b, 0) || 1;
  const raw = vals.map((v) => (v / sum) * 100);
  const base = raw.map((r) => Math.floor(r));
  let remaining = 100 - base.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac);
  let idx = 0;
  while (remaining > 0 && order.length) {
    base[order[idx % order.length].i] += 1;
    remaining -= 1;
    idx += 1;
  }
  return base;
}

function buildNormalizedPlatformRows(rows, { socialOnly } = {}) {
  const src = socialOnly ? rows.filter((r) => r.isSocial !== false) : rows;
  const pcts = normalizeTo100ByLargestRemainder(src, (r) => r.reach);
  return src.map((r, i) => ({
    lucide: r.lucide,
    platform: r.platform,
    reach: r.reach,
    status: r.status,
    pct: pcts[i] ?? 0,
    fillClass: 'bg-cyan-400/90',
  }));
}

function buildZelenskyDashboardPlatformRows() {
  const main = ['Telegram', 'VKontakte (VK)', 'Twitter/X'];
  const social = ZELENSKY_PLATFORM_REACH.filter((r) => r.isSocial !== false);

  const mainRows = main
    .map((name) => social.find((r) => r.platform === name))
    .filter(Boolean);

  const otherRows = social.filter((r) => !main.includes(r.platform));
  const otherReach = otherRows.reduce((acc, r) => acc + (Number(r.reach) || 0), 0);

  const combined = [
    ...mainRows,
    {
      platform: 'Other',
      reach: otherReach,
      status: `Includes ${otherRows.map((r) => r.platform).join(', ') || 'minor platforms'}`,
      lucide: '',
      isSocial: true,
    },
  ];

  const pcts = normalizeTo100ByLargestRemainder(combined, (r) => r.reach);
  return combined.map((r, i) => ({
    lucide: r.lucide,
    platform: r.platform,
    reach: r.reach,
    status: r.status,
    pct: pcts[i] ?? 0,
    fillClass: r.platform === 'Other' ? 'bg-slate-400/70' : 'bg-cyan-400/90',
  }));
}

function resolveCaseKey(mediaType) {
  if (mediaType === 'image') return 'trump';
  if (mediaType === 'video') return 'zelensky';
  return 'covid5g';
}

function getAuthSection() {
  const sections = Array.from(document.querySelectorAll('main.grid > section'));
  return sections.find((s) => s.textContent?.includes('Authenticity Verdict')) ?? null;
}

function patchAuthenticity(mock) {
  const auth = getAuthSection();
  if (!auth) return;

  const pctEl = auth.querySelector('.font-heading.text-5xl');
  if (pctEl) pctEl.textContent = `${mock.confidencePct}%`;

  const centerCol = auth.querySelector('.absolute.inset-0.flex.flex-col.items-center.justify-center');
  const sub = centerCol?.querySelectorAll('span')?.[1];
  if (sub) sub.textContent = mock.confidenceLabel;

  const circles = auth.querySelectorAll('svg.circle');
  const arc = circles[1];
  if (arc) {
    const c = 2 * Math.PI * 80;
    const offset = Math.max(0, Math.min(c, c * (1 - mock.confidencePct / 100)));
    arc.setAttribute('stroke-dasharray', String(c));
    arc.setAttribute('stroke-dashoffset', String(offset));
  }

  const pill = auth.querySelector('div.inline-block.px-6.py-2.font-heading');
  if (pill) {
    pill.textContent = mock.verdictPill;
    pill.className = mock.verdictPillClass;
  }

  const badgeWrap = auth.querySelector('.flex.flex-wrap.gap-2.justify-center');
  if (badgeWrap) badgeWrap.innerHTML = mock.verdictBadgesHtml;
}

function patchIntentChart(values) {
  const chart = window.Chart?.getChart?.(document.getElementById('intentChart'));
  if (!chart) return;
  chart.data.datasets[0].data = values;
  chart.update();
}

function patchIntentChartWithLabels({ labels, data, colors }) {
  const chart = window.Chart?.getChart?.(document.getElementById('intentChart'));
  if (!chart) return;
  if (Array.isArray(labels) && labels.length) chart.data.labels = labels;
  if (Array.isArray(data) && data.length) chart.data.datasets[0].data = data;
  if (Array.isArray(colors) && colors.length) chart.data.datasets[0].backgroundColor = colors;
  chart.update();
}

function patchSourceIntentRows(specs) {
  const sourcePanel = Array.from(document.querySelectorAll('main.grid > section')).find((s) =>
    s.textContent?.includes('Source Intent'),
  );
  if (!sourcePanel) return;
  const rows = Array.from(sourcePanel.querySelectorAll('[data-tl-source-intent-row]'));
  if (!rows.length) return;

  rows.forEach((row, i) => {
    const spec = specs?.[i];
    if (!spec) return;
    const label = row.querySelector('[data-tl-source-intent-label="1"]');
    const pct = row.querySelector('[data-tl-source-intent-pct="1"]');
    const fill = row.querySelector('[data-tl-source-intent-fill="1"]');
    if (label && spec.label) label.textContent = spec.label;
    if (pct && typeof spec.pct === 'number') pct.textContent = `${spec.pct}%`;
    if (fill && typeof spec.pct === 'number') fill.style.width = `${spec.pct}%`;

    if (fill && spec.fillClass) {
      fill.className = `h-full rounded-full ${spec.fillClass}`;
    }
    if (pct && spec.pctClass) {
      pct.className = `text-right ${spec.pctClass}`;
    }
  });
}

function patchSourceIntentJustificationHtml(kind, html) {
  const el = document.querySelector(`[data-tl-source-intent-justification="${kind}"]`);
  if (!el) return;
  el.innerHTML = `
    <div class="text-[10px] text-gray-400 uppercase tracking-wider mb-1">Justification</div>
    ${html}
  `;
}

function formatReach(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return '';
  if (x >= 1000000) return `~${(x / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (x >= 1000) return `~${Math.round(x / 1000)}k`;
  return `~${Math.round(x)}`;
}

function buildZelenskyPropagationDataset() {
  const regions = [
    {
      id: 'ukraine',
      title: 'Ukraine (origin)',
      lat: 50.4501,
      lng: 30.5234,
      kind: 'origin',
      activity: 'Extreme',
      reach: 2000000,
      rows: [{ platform: 'Ukraine24 TV + website (hacked)', reach: 2000000, activity: 'Extreme' }],
    },
    {
      id: 'russia',
      title: 'Russia',
      lat: 55.7558,
      lng: 37.6173,
      kind: 'normal',
      activity: 'Extreme',
      reach: 850000 + 620000,
      rows: [
        { platform: 'VKontakte (VK)', reach: 850000, activity: 'Extreme' },
        { platform: 'Telegram (pro-Kremlin “Operational” channel)', reach: 620000, activity: 'High' },
      ],
    },
    {
      id: 'usa',
      title: 'USA',
      lat: 38.9072,
      lng: -77.0369,
      kind: 'normal',
      activity: 'High',
      reach: 120000 + 200000 + 80000,
      rows: [
        { platform: 'Twitter/X', reach: 120000, activity: 'High', note: '120,000+ views on one version alone (Euronews) before removal' },
        { platform: 'Facebook', reach: 200000, activity: 'High', note: 'Removed after going viral' },
        { platform: 'YouTube', reach: 80000, activity: 'Moderate', note: 'Removed same day' },
      ],
    },
    {
      id: 'europe',
      title: 'Europe',
      lat: 52.52,
      lng: 13.41,
      kind: 'normal',
      activity: 'Moderate',
      reach: 35000,
      rows: [{ platform: 'Twitter/X (German + French language)', reach: 35000, activity: 'Moderate', note: 'est. engagements' }],
    },
    {
      id: 'global',
      title: 'Global',
      lat: 51.5074,
      lng: -0.1278,
      kind: 'normal',
      activity: 'High',
      reach: 45000 + 300000,
      rows: [
        {
          platform: 'Reddit (r/ukraine, r/sfwdeepfakes)',
          reach: 45000,
          activity: 'Moderate',
          note: 'First published in early March with subtitles added by the uploader (PubMed Central)',
        },
        { platform: 'Telegram (secondary spread)', reach: 300000, activity: 'High', note: 'est. additional views' },
      ],
    },
  ];

  const popupForRegion = (r) => {
    const rows = (r.rows || [])
      .map((x) => {
        const reachTxt = formatReach(x.reach);
        const note = x.note ? `<div style="color:#475569; font-size:11px; line-height:1.25; margin-top:2px;">${x.note}</div>` : '';
        return `<div style="margin: 8px 0; padding-bottom: 8px; border-bottom: 1px solid rgba(15, 23, 42, 0.08);">
          <div style="display:flex; justify-content:space-between; gap:12px; align-items:baseline;">
            <div style="font-weight:700; color:#0f172a;">${x.platform}</div>
            <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color:#0ea5e9;">${reachTxt}</div>
          </div>
          <div style="color:#334155; font-size:11px;">Activity: ${x.activity}</div>
          ${note}
        </div>`;
      })
      .join('');
    return `<div style="font-size:12px; max-width: 340px; line-height:1.35;">
      <div style="background:#ffffff; border:1px solid rgba(15,23,42,0.12); border-radius:12px; overflow:hidden;">
        <div style="padding:10px 12px; background: linear-gradient(90deg, rgba(14,165,233,0.12), rgba(239,68,68,0.10)); border-bottom:1px solid rgba(15,23,42,0.08);">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
            <div>
              <div style="font-weight:800; color:#0f172a;">${r.title}</div>
              <div style="color:#334155; font-size:11px; margin-top:2px;">Estimated total: ${formatReach(r.reach)}</div>
              <div style="color:#64748b; font-size:11px; margin-top:2px;">Peak discourse: Mar 16–18 (PubMed Central)</div>
            </div>
            <div style="font-size:11px; font-weight:700; color:#0f172a; background: rgba(15,23,42,0.06); border:1px solid rgba(15,23,42,0.08); padding:4px 8px; border-radius:999px; white-space:nowrap;">
              ${String((r.activity || '')).toUpperCase()}
            </div>
          </div>
        </div>
        <div style="padding:10px 12px;">
          ${rows || '<div style=\"color:#475569;\">No platform rows.</div>'}
          <button type="button" data-tl-gmaps-close="1" style="margin-top:8px; font-size:11px; color:#0ea5e9; background:transparent; border:0; padding:0; cursor:pointer; text-decoration:underline;">
            Close
          </button>
        </div>
      </div>
    </div>`;
  };

  return {
    nodes: regions.map((r) => ({
      id: r.id,
      lat: r.lat,
      lng: r.lng,
      title: r.title,
      kind: r.kind,
      popupHtml: popupForRegion(r),
    })),
    edges: [
      { from: 'ukraine', to: 'russia' },
      { from: 'ukraine', to: 'usa' },
      { from: 'ukraine', to: 'europe' },
      { from: 'ukraine', to: 'global' },
    ],
    heat: regions.map((r) => ({ lat: r.lat, lng: r.lng, reach: r.reach, activity: r.activity })),
  };
}

function buildTrumpPropagationDataset() {
  const regions = [
    {
      id: 'truth_social',
      title: 'Truth Social (origin)',
      regionLabel: 'USA',
      lat: 26.64,
      lng: -80.12,
      kind: 'origin',
      activity: 'Extreme',
      reach: 2800000,
      statusLine: 'Deleted by Trump after ~18 hours (prototype).',
      rows: [
        {
          platform: 'Truth Social',
          reach: 2800000,
          activity: 'Extreme',
          note: '~2.8M followers exposed · primary post surface.',
        },
      ],
    },
    {
      id: 'twitter',
      title: 'X / Twitter',
      regionLabel: 'USA / Global',
      lat: 40.71,
      lng: -74.01,
      kind: 'normal',
      activity: 'Extreme',
      reach: 15000000,
      statusLine: 'Remained up as screenshots.',
      rows: [
        {
          platform: 'X / Twitter',
          reach: 15000000,
          activity: 'Extreme',
          note: '~15M+ impressions (news accounts + screenshots).',
        },
      ],
    },
    {
      id: 'facebook',
      title: 'Facebook',
      regionLabel: 'USA',
      lat: 37.45,
      lng: -122.18,
      kind: 'normal',
      activity: 'High',
      reach: 3500000,
      statusLine: 'Not removed.',
      rows: [
        {
          platform: 'Facebook',
          reach: 3500000,
          activity: 'High',
          note: '~3.5M estimated reach via shares.',
        },
      ],
    },
    {
      id: 'instagram',
      title: 'Instagram',
      regionLabel: 'USA',
      lat: 34.05,
      lng: -118.24,
      kind: 'normal',
      activity: 'High',
      reach: 1200000,
      statusLine: 'Not removed.',
      rows: [{ platform: 'Instagram', reach: 1200000, activity: 'High', note: '~1.2M estimated reach.' }],
    },
    {
      id: 'youtube',
      title: 'YouTube (news clips)',
      regionLabel: 'Global',
      lat: 51.51,
      lng: -0.13,
      kind: 'normal',
      activity: 'High',
      reach: 4800000,
      statusLine: 'Not removed.',
      rows: [
        {
          platform: 'YouTube (news clips)',
          reach: 4800000,
          activity: 'High',
          note: '~4.8M views across news reaction videos.',
        },
      ],
    },
    {
      id: 'reddit',
      title: 'Reddit',
      regionLabel: 'Global',
      lat: 37.77,
      lng: -122.42,
      kind: 'normal',
      activity: 'Moderate',
      reach: 890000,
      statusLine: 'Not removed.',
      rows: [
        {
          platform: 'Reddit (r/politics, r/news)',
          reach: 890000,
          activity: 'Moderate',
          note: '~890k views.',
        },
      ],
    },
    {
      id: 'tiktok',
      title: 'TikTok (reaction videos)',
      regionLabel: 'Global / USA',
      lat: 32.78,
      lng: -96.8,
      kind: 'normal',
      activity: 'Extreme',
      reach: 6200000,
      statusLine: 'Not removed.',
      rows: [
        {
          platform: 'TikTok (reaction videos)',
          reach: 6200000,
          activity: 'Extreme',
          note: '~6.2M views across reaction content.',
        },
      ],
    },
  ];

  const popupForRegion = (r) => {
    const rows = (r.rows || [])
      .map((x) => {
        const reachTxt = formatReach(x.reach);
        const note = x.note ? `<div style="color:#475569; font-size:11px; line-height:1.25; margin-top:2px;">${x.note}</div>` : '';
        return `<div style="margin: 8px 0; padding-bottom: 8px; border-bottom: 1px solid rgba(15, 23, 42, 0.08);">
          <div style="display:flex; justify-content:space-between; gap:12px; align-items:baseline;">
            <div style="font-weight:700; color:#0f172a;">${x.platform}</div>
            <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color:#0ea5e9;">${reachTxt}</div>
          </div>
          <div style="color:#334155; font-size:11px;">Activity: ${x.activity}</div>
          ${note}
        </div>`;
      })
      .join('');
    return `<div style="font-size:12px; max-width: 340px; line-height:1.35;">
      <div style="background:#ffffff; border:1px solid rgba(15,23,42,0.12); border-radius:12px; overflow:hidden;">
        <div style="padding:10px 12px; background: linear-gradient(90deg, rgba(14,165,233,0.12), rgba(239,68,68,0.10)); border-bottom:1px solid rgba(15,23,42,0.08);">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
            <div>
              <div style="font-weight:800; color:#0f172a;">${r.title}</div>
              <div style="color:#334155; font-size:11px; margin-top:2px;">Region: ${r.regionLabel} · Est. total ${formatReach(r.reach)}</div>
              <div style="color:#64748b; font-size:11px; margin-top:2px;">${r.statusLine}</div>
            </div>
            <div style="font-size:11px; font-weight:700; color:#0f172a; background: rgba(15,23,42,0.06); border:1px solid rgba(15,23,42,0.08); padding:4px 8px; border-radius:999px; white-space:nowrap;">
              ${String((r.activity || '')).toUpperCase()}
            </div>
          </div>
        </div>
        <div style="padding:10px 12px;">
          ${rows || '<div style="color:#475569;">No rows.</div>'}
          <button type="button" data-tl-gmaps-close="1" style="margin-top:8px; font-size:11px; color:#0ea5e9; background:transparent; border:0; padding:0; cursor:pointer; text-decoration:underline;">
            Close
          </button>
        </div>
      </div>
    </div>`;
  };

  const originId = 'truth_social';
  return {
    nodes: regions.map((r) => ({
      id: r.id,
      lat: r.lat,
      lng: r.lng,
      title: r.title,
      kind: r.kind,
      popupHtml: popupForRegion(r),
    })),
    edges: regions.filter((r) => r.id !== originId).map((r) => ({ from: originId, to: r.id })),
    heat: regions.map((r) => ({ lat: r.lat, lng: r.lng, reach: r.reach, activity: r.activity })),
  };
}

function buildCovid5gPropagationDataset() {
  const regions = [
    {
      id: 'uk',
      title: 'United Kingdom',
      regionLabel: 'United Kingdom',
      lat: 51.5074,
      lng: -0.1278,
      kind: 'origin',
      activity: 'Extreme',
      reach: 2100000,
      statusLine: 'Extreme · documented mast vandalism (TechCrunch)',
      rows: [
        {
          platform: 'Real-world impact',
          reach: 2100000,
          activity: 'Extreme',
          note: 'At least 20 UK 5G phone masts vandalised, including damage at a hospital (TechCrunch).',
        },
      ],
    },
    {
      id: 'nl',
      title: 'Netherlands',
      regionLabel: 'Netherlands',
      lat: 52.3676,
      lng: 4.9041,
      kind: 'normal',
      activity: 'High',
      reach: 780000,
      statusLine: 'High · tower arson reported',
      rows: [
        {
          platform: 'Real-world impact',
          reach: 780000,
          activity: 'High',
          note: 'Tower arson attacks reported.',
        },
      ],
    },
    {
      id: 'be',
      title: 'Belgium',
      regionLabel: 'Belgium',
      lat: 50.8503,
      lng: 4.3517,
      kind: 'normal',
      activity: 'High',
      reach: 720000,
      statusLine: 'High · multiple tower attacks',
      rows: [
        {
          platform: 'Real-world impact',
          reach: 720000,
          activity: 'High',
          note: 'Multiple tower attacks reported.',
        },
      ],
    },
    {
      id: 'ie',
      title: 'Ireland',
      regionLabel: 'Ireland',
      lat: 53.3498,
      lng: -6.2603,
      kind: 'normal',
      activity: 'High',
      reach: 650000,
      statusLine: 'High · infrastructure damage',
      rows: [
        {
          platform: 'Real-world impact',
          reach: 650000,
          activity: 'High',
          note: 'Infrastructure damage reported.',
        },
      ],
    },
    {
      id: 'au',
      title: 'Australia',
      regionLabel: 'Australia',
      lat: -28.5525,
      lng: 153.5289,
      kind: 'normal',
      activity: 'High',
      reach: 950000,
      statusLine: 'High · major protest hotspot (Euronews)',
      rows: [
        {
          platform: 'Real-world impact',
          reach: 950000,
          activity: 'High',
          note: 'Mullumbimby in Northern NSW was a major anti-5G protest hotspot (Euronews).',
        },
      ],
    },
    {
      id: 'us',
      title: 'USA',
      regionLabel: 'USA',
      lat: 39.8283,
      lng: -98.5795,
      kind: 'normal',
      activity: 'High',
      reach: 1400000,
      statusLine: 'High · social spread + tower vandalism',
      rows: [
        {
          platform: 'Real-world impact',
          reach: 1400000,
          activity: 'High',
          note: 'Widespread social media spread; tower vandalism in several states.',
        },
      ],
    },
    {
      id: 'ca',
      title: 'Canada',
      regionLabel: 'Canada',
      lat: 56.1304,
      lng: -106.3468,
      kind: 'normal',
      activity: 'Moderate',
      reach: 380000,
      statusLine: 'Moderate · social spread',
      rows: [
        {
          platform: 'Real-world impact',
          reach: 380000,
          activity: 'Moderate',
          note: 'Social spread; no major physical attacks reported in this demo framing.',
        },
      ],
    },
    {
      id: 'de',
      title: 'Germany',
      regionLabel: 'Germany',
      lat: 52.52,
      lng: 13.405,
      kind: 'normal',
      activity: 'Moderate',
      reach: 320000,
      statusLine: 'Moderate · social spread primarily',
      rows: [
        {
          platform: 'Real-world impact',
          reach: 320000,
          activity: 'Moderate',
          note: 'Social spread primarily.',
        },
      ],
    },
    {
      id: 'cy',
      title: 'Cyprus',
      regionLabel: 'Cyprus',
      lat: 35.1856,
      lng: 33.3823,
      kind: 'normal',
      activity: 'Moderate',
      reach: 240000,
      statusLine: 'Moderate · mast damage (PubMed Central)',
      rows: [
        {
          platform: 'Real-world impact',
          reach: 240000,
          activity: 'Moderate',
          note: '5G masts reportedly damaged (PubMed Central).',
        },
      ],
    },
    {
      id: 'pe',
      title: 'Peru',
      regionLabel: 'Peru',
      lat: -12.0464,
      lng: -77.0428,
      kind: 'normal',
      activity: 'High',
      reach: 900000,
      statusLine: 'High · escalation against technicians',
      rows: [
        {
          platform: 'Real-world impact',
          reach: 900000,
          activity: 'High',
          note: 'Culminated in the kidnapping of telecommunications technicians.',
        },
      ],
    },
  ];

  const popupForRegion = (r) => {
    const rows = (r.rows || [])
      .map((x) => {
        const reachTxt = formatReach(x.reach);
        const note = x.note ? `<div style="color:#475569; font-size:11px; line-height:1.25; margin-top:2px;">${x.note}</div>` : '';
        return `<div style="margin: 8px 0; padding-bottom: 8px; border-bottom: 1px solid rgba(15, 23, 42, 0.08);">
          <div style="display:flex; justify-content:space-between; gap:12px; align-items:baseline;">
            <div style="font-weight:700; color:#0f172a;">${x.platform}</div>
            <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color:#0ea5e9;">${reachTxt}</div>
          </div>
          <div style="color:#334155; font-size:11px;">Activity: ${x.activity}</div>
          ${note}
        </div>`;
      })
      .join('');
    return `<div style="font-size:12px; max-width: 340px; line-height:1.35;">
      <div style="background:#ffffff; border:1px solid rgba(15,23,42,0.12); border-radius:12px; overflow:hidden;">
        <div style="padding:10px 12px; background: linear-gradient(90deg, rgba(14,165,233,0.12), rgba(239,68,68,0.10)); border-bottom:1px solid rgba(15,23,42,0.08);">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
            <div>
              <div style="font-weight:800; color:#0f172a;">${r.title}</div>
              <div style="color:#334155; font-size:11px; margin-top:2px;">${r.regionLabel} · Demo influence index ${formatReach(r.reach)}</div>
              <div style="color:#64748b; font-size:11px; margin-top:2px;">${r.statusLine}</div>
            </div>
            <div style="font-size:11px; font-weight:700; color:#0f172a; background: rgba(15,23,42,0.06); border:1px solid rgba(15,23,42,0.08); padding:4px 8px; border-radius:999px; white-space:nowrap;">
              ${String((r.activity || '')).toUpperCase()}
            </div>
          </div>
        </div>
        <div style="padding:10px 12px;">
          ${rows || '<div style="color:#475569;">No rows.</div>'}
          <button type="button" data-tl-gmaps-close="1" style="margin-top:8px; font-size:11px; color:#0ea5e9; background:transparent; border:0; padding:0; cursor:pointer; text-decoration:underline;">
            Close
          </button>
        </div>
      </div>
    </div>`;
  };

  const originId = 'uk';
  return {
    nodes: regions.map((r) => ({
      id: r.id,
      lat: r.lat,
      lng: r.lng,
      title: r.title,
      kind: r.kind,
      popupHtml: popupForRegion(r),
    })),
    edges: regions.filter((r) => r.id !== originId).map((r) => ({ from: originId, to: r.id })),
    heat: regions.map((r) => ({ lat: r.lat, lng: r.lng, reach: r.reach, activity: r.activity })),
  };
}

function activityMultiplier(activity) {
  if (activity === 'Extreme') return 1.25;
  if (activity === 'High') return 1.1;
  return 1.0;
}

function loadGoogleMaps(apiKey) {
  if (!apiKey) return Promise.reject(new Error('Missing Google Maps API key'));
  if (window.google?.maps?.Map && window.google?.maps?.visualization?.HeatmapLayer) {
    return Promise.resolve(window.google);
  }

  if (window.__tlGmapsPromise) return window.__tlGmapsPromise;

  window.__tlGmapsPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-tl-gmaps="1"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google));
      existing.addEventListener('error', () => reject(new Error('Google Maps script failed to load')));
      return;
    }
    const s = document.createElement('script');
    s.async = true;
    s.defer = true;
    s.dataset.tlGmaps = '1';
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&libraries=visualization`;
    s.onload = () => resolve(window.google);
    s.onerror = () => reject(new Error('Google Maps script failed to load'));
    document.head.appendChild(s);
  });

  return window.__tlGmapsPromise;
}

function installDemoGooglePropagationMap({ panelTitle, dataset }) {
  if (!dataset?.nodes?.length) return () => {};
  const section =
    document.querySelector('section[data-tl-panel-id="map"]') ||
    document.querySelector('section.tl-propagation-map-section') ||
    Array.from(document.querySelectorAll('main.grid > section')).find((s) =>
      String(s.textContent || '').toLowerCase().includes('propagation map'),
    );
  const viewport = section?.querySelector?.('.map-bg');
  if (!viewport) return () => {};

  // Title.
  const titleSpan =
    section.querySelector('.tl-propagation-map-title-text') ||
    section.querySelector('h2') ||
    section.querySelector('[class*="Propagation"]');
  if (titleSpan && panelTitle) {
    titleSpan.textContent = panelTitle;
  }

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  // Replace Leaflet host with a simple map container.
  viewport.innerHTML = '<div data-tl-gmaps-host="1" style="position:absolute; inset:0;"></div>';
  const host = viewport.querySelector('[data-tl-gmaps-host="1"]');

  let cancelled = false;
  let map = null;
  let heatmap = null;
  let infoWindow = null;
  /** @type {Array<any>} */
  let markers = [];
  let mapClickListener = null;
  let onKeyDown = null;

  // Debug helpers for local diagnosis.
  try {
    window.__tlGmapsKeyPresent = Boolean(apiKey);
  } catch {
    /* ignore */
  }

  viewport.querySelector('[data-tl-gmaps-error="1"]')?.remove();
  const errorBanner = document.createElement('div');
  errorBanner.dataset.tlGmapsError = '1';
  errorBanner.className =
    'absolute inset-x-3 bottom-3 z-[70] rounded border border-white/10 bg-background-900/85 backdrop-blur px-3 py-2 text-[10px] text-gray-300';
  errorBanner.style.display = 'none';
  viewport.appendChild(errorBanner);

  const cleanupMap = () => {
    cancelled = true;
    try {
      if (mapClickListener) {
        window.google?.maps?.event?.removeListener?.(mapClickListener);
      }
    } catch {
      /* ignore */
    }
    try {
      if (onKeyDown) document.removeEventListener('keydown', onKeyDown, true);
    } catch {
      /* ignore */
    }
    try {
      heatmap?.setMap(null);
    } catch {
      /* ignore */
    }
    try {
      markers.forEach((m) => m.setMap?.(null));
    } catch {
      /* ignore */
    }
    markers = [];
    heatmap = null;
    infoWindow = null;
    map = null;
    errorBanner.remove();
  };

  if (!apiKey) {
    errorBanner.style.display = '';
    errorBanner.innerHTML =
      '<div class="text-gray-400 uppercase tracking-wider mb-0.5">Google Maps</div><div><strong>Missing <code>VITE_GOOGLE_MAPS_API_KEY</code></strong>. Add it to a gitignored file (e.g. <code>.env.prototype.local</code> or <code>.env.local</code>), then restart <code>npm run dev:prototype</code>.</div>';
    return () => {
      cleanupMap();
    };
  }

  void loadGoogleMaps(apiKey)
    .then((google) => {
      if (cancelled || !host) return;
      const origin = dataset.nodes.find((n) => n.kind === 'origin') || dataset.nodes[0];
      map = new google.maps.Map(host, {
        center: { lat: origin?.lat ?? 0, lng: origin?.lng ?? 0 },
        zoom: 2,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        // Prevent panning into the grey “outside the map” area.
        restriction: {
          latLngBounds: {
            north: 85,
            south: -85,
            west: -180,
            east: 180,
          },
          strictBounds: true,
        },
        styles: [
          { elementType: 'geometry', stylers: [{ color: '#0b1020' }] },
          { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
          { elementType: 'labels.text.stroke', stylers: [{ color: '#0b1020' }] },
          { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#1f2937' }] },
          { featureType: 'poi', stylers: [{ visibility: 'off' }] },
          { featureType: 'road', stylers: [{ visibility: 'off' }] },
          { featureType: 'transit', stylers: [{ visibility: 'off' }] },
          { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#061427' }] },
        ],
      });

      infoWindow = new google.maps.InfoWindow({ maxWidth: 340 });

      const svgPinDataUri = (fill, stroke) => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="48" viewBox="0 0 36 48">
          <path d="M18 47s14-18.2 14-29.1C32 8.1 25.7 2 18 2S4 8.1 4 17.9C4 28.8 18 47 18 47z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
          <circle cx="18" cy="18" r="6" fill="rgba(255,255,255,0.92)"/>
        </svg>`;
        return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
      };

      const uniformIcon = {
        url: svgPinDataUri('#0ea5e9', 'rgba(15,23,42,0.25)'),
        scaledSize: new google.maps.Size(28, 38),
        anchor: new google.maps.Point(14, 38),
      };
      const originIcon = {
        url: svgPinDataUri('#ef4444', 'rgba(15,23,42,0.25)'),
        scaledSize: new google.maps.Size(34, 46),
        anchor: new google.maps.Point(17, 46),
      };

      markers = dataset.nodes.map((n) => {
        const m = new google.maps.Marker({
          position: { lat: n.lat, lng: n.lng },
          map,
          title: n.title,
          icon: n.kind === 'origin' ? originIcon : uniformIcon,
        });
        m.addListener('click', () => {
          if (!infoWindow) return;
          infoWindow.setContent(n.popupHtml || `<div style="font-size:12px;"><strong>${n.title}</strong></div>`);
          infoWindow.open({ map, anchor: m });
          // Wire "Close" button inside the InfoWindow (if present).
          window.setTimeout(() => {
            const btn = document.querySelector('.gm-style-iw [data-tl-gmaps-close="1"]');
            btn?.addEventListener?.('click', (e) => {
              e.preventDefault?.();
              e.stopPropagation?.();
              infoWindow?.close?.();
            });
          }, 0);
        });
        return m;
      });

      // Heatmap shading.
      const heatPoints = (dataset.heat || []).map((h) => {
        const w = (Number(h.reach) || 0) * activityMultiplier(h.activity);
        return { location: new google.maps.LatLng(h.lat, h.lng), weight: Math.max(1, w) };
      });
      heatmap = new google.maps.visualization.HeatmapLayer({
        data: heatPoints,
        dissipating: true,
        radius: 55,
        opacity: 0.65,
        // Classic heatmap palette without green.
        gradient: [
          'rgba(0, 0, 255, 0.0)',
          'rgba(0, 0, 255, 1.0)',
          'rgba(0, 255, 255, 1.0)',
          'rgba(255, 255, 0, 1.0)',
          'rgba(255, 0, 0, 1.0)',
        ],
      });
      heatmap.setMap(map);

      // Dismiss InfoWindow when clicking off (map background) or pressing Escape.
      mapClickListener = map.addListener('click', () => infoWindow?.close?.());
      onKeyDown = (e) => {
        if (e.key === 'Escape') infoWindow?.close?.();
      };
      document.addEventListener('keydown', onKeyDown, true);

      // Fit bounds to all markers.
      const bounds = new google.maps.LatLngBounds();
      dataset.nodes.forEach((n) => bounds.extend({ lat: n.lat, lng: n.lng }));
      map.fitBounds(bounds, 60);
    })
    .catch((err) => {
      errorBanner.style.display = '';
      const msg = String(err?.message || err || 'Unknown error');
      errorBanner.innerHTML =
        `<div class="text-gray-400 uppercase tracking-wider mb-0.5">Google Maps</div>` +
        `<div><strong>Failed to load</strong>. Check DevTools Network for <code>maps.googleapis.com</code>. ${msg}</div>`;
    });

  return () => {
    cleanupMap?.();
  };
}

function installZelenskyPropagationMap() {
  return installDemoGooglePropagationMap({
    panelTitle: 'PROPAGATION MAP',
    dataset: buildZelenskyPropagationDataset(),
  });
}

function patchDetectionChart(labels, data, colors) {
  const chart = window.Chart?.getChart?.(document.getElementById('detectionChart'));
  if (!chart) return;
  chart.data.labels = labels;
  chart.data.datasets[0].data = data;
  if (colors?.length) chart.data.datasets[0].backgroundColor = colors;
  chart.update();
}

function patchTractionChart(labels, series) {
  const chart = window.Chart?.getChart?.(document.getElementById('tractionChart'));
  if (!chart) return;
  chart.data.labels = labels;
  chart.data.datasets[0].data = series;
  chart.update();
}

function patchGooglePopularityChart(labels, series) {
  const chart = window.Chart?.getChart?.(document.getElementById('googlePopularityChart'));
  if (!chart) return;
  chart.data.labels = labels;
  chart.data.datasets[0].data = series;
  chart.update();
}

function applyZelenskyTractionCharts() {
  try {
    const Chart = window.Chart;
    if (!Chart?.getChart) return;

    const labels = MOCK.zelensky.tractionLabels;
    const social = MOCK.zelensky.tractionSeries;
    const google = MOCK.zelensky.googleSeries;

    const tractionCanvas = document.getElementById('tractionChart');
    if (tractionCanvas) {
      const ctx = tractionCanvas.getContext?.('2d');
      if (ctx) {
        Chart.getChart(tractionCanvas)?.destroy?.();
        // eslint-disable-next-line no-new
        new Chart(ctx, {
          type: 'bar',
          data: {
            labels,
            datasets: [
              {
                label: 'Social traction index',
                data: social,
                backgroundColor: social.map((v) =>
                  v >= 100 ? 'rgba(239,68,68,0.78)' : v >= 60 ? 'rgba(245,158,11,0.58)' : 'rgba(6,182,212,0.46)',
                ),
                borderColor: 'rgba(148,163,184,0.18)',
                borderWidth: 1,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  afterLabel: (c) => ZELENSKY_TRACTION_NOTES[c.dataIndex] || '',
                },
              },
            },
            scales: {
              x: {
                ticks: { color: '#94a3b8', maxRotation: 45, minRotation: 0, font: { size: 9 } },
                grid: { display: false },
              },
              y: {
                beginAtZero: true,
                max: 110,
                ticks: { color: '#94a3b8', font: { size: 9 } },
                grid: { color: 'rgba(148,163,184,0.08)' },
              },
            },
          },
        });
      }
    }

    const googleCanvas = document.getElementById('googlePopularityChart');
    if (googleCanvas) {
      const ctx = googleCanvas.getContext?.('2d');
      if (ctx) {
        Chart.getChart(googleCanvas)?.destroy?.();
        // eslint-disable-next-line no-new
        new Chart(ctx, {
          type: 'line',
          data: {
            labels,
            datasets: [
              {
                label: 'Google search volume index',
                data: google,
                borderColor: '#22d3ee',
                backgroundColor: 'rgba(34, 211, 238, 0.14)',
                fill: true,
                tension: 0.35,
                pointRadius: 3,
                pointBackgroundColor: google.map((v) => (v >= 90 ? '#f87171' : '#67e8f9')),
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  afterLabel: (c) => {
                    const i = c.dataIndex;
                    const peak = i === 2 ? 'Top search term at peak “Zelensky surrender video” ~+4,200% vs baseline (Mar 16)' : '';
                    const sec = i === 3 || i === 4 ? 'Secondary surge “how to spot a deepfake” ~+890% (Mar 17–18)' : '';
                    return [ZELENSKY_GOOGLE_TERMS[i] || '', peak, sec].filter(Boolean).join('\n');
                  },
                },
              },
            },
            scales: {
              x: { ticks: { color: '#94a3b8', font: { size: 9 } }, grid: { display: false } },
              y: {
                beginAtZero: true,
                max: 110,
                ticks: { color: '#94a3b8', font: { size: 9 } },
                grid: { color: 'rgba(148,163,184,0.08)' },
              },
            },
          },
        });
      }
    }
  } catch {
    // Never let chart recreation break the demo route.
  }
}

function patchPlatformBars(rows) {
  const traction = Array.from(document.querySelectorAll('main.grid > section')).find((s) =>
    s.textContent?.includes('Traction Analysis'),
  );
  if (!traction) return;
  const barRows = Array.from(traction.querySelectorAll('.w-full.flex.items-center.gap-2')).filter(
    (row) => row.querySelector('[data-tl-platform-name="1"]') && row.querySelector('[class*="h-1.5"]'),
  );
  barRows.forEach((row, i) => {
    const spec = rows[i];
    if (!spec) return;
    const name = row.querySelector('[data-tl-platform-name="1"]');
    if (name && spec.platform) name.textContent = spec.platform;
    const fill = row.querySelector('[class*="h-1.5"] > div');
    if (fill) {
      fill.className = `h-full ${spec.fillClass || 'bg-blue-400'}`;
      fill.style.width = `${spec.pct}%`;
    }
    const pct = row.querySelector('[data-tl-platform-pct="1"]');
    if (pct) pct.textContent = `${spec.pct}%`;
  });
}

function ensureTractionPlatformRows(count) {
  const section = Array.from(document.querySelectorAll('main.grid > section')).find((s) => s.textContent?.includes('Traction Analysis'));
  const root = section?.querySelector('[data-tl-traction-layout="1"]');
  if (!root) return null;

  const col = root.querySelector('.flex-1.min-h-0.flex.flex-col.gap-2.overflow-hidden');
  if (!col) return null;

  const boxes = Array.from(col.children).filter((c) => typeof c.className === 'string' && c.className.includes('bg-background-800'));
  const firstBox = boxes[0];
  if (!firstBox) return null;

  firstBox.querySelector('[data-tl-zelensky-platform-bars="1"]')?.remove();

  const wrap = document.createElement('div');
  wrap.dataset.tlZelenskyPlatformBars = '1';
  wrap.className = 'space-y-1 max-h-[140px] overflow-y-auto pr-1';
  wrap.innerHTML = Array.from({ length: count }, () => {
    return `
      <div class="w-full flex items-center gap-2">
        <span data-tl-platform-name="1" class="text-[10px] text-gray-300 uppercase tracking-wider w-[132px] shrink-0 truncate">Platform</span>
        <div class="flex-1 h-1.5 rounded-full bg-slate-700/50 overflow-hidden">
          <div class="h-full bg-cyan-400/90" style="width: 0%;"></div>
        </div>
        <span data-tl-platform-pct="1" class="text-[10px] text-gray-300 w-[40px] text-right shrink-0">0%</span>
      </div>
    `;
  }).join('');

  firstBox.innerHTML = `
    <div class="text-[10px] uppercase tracking-wider text-gray-400 mb-1">Cross-platform propagation (est. share)</div>
  `;
  firstBox.appendChild(wrap);
  return section;
}

function installTractionFullscreenDetails(section, rows) {
  if (!section) return () => {};
  section.querySelector('[data-tl-zelensky-platform-details="1"]')?.remove();

  const details = document.createElement('div');
  details.dataset.tlZelenskyPlatformDetails = '1';
  details.className = 'mt-2 rounded border border-white/10 bg-background-900/55 p-2';
  details.innerHTML = `
    <div class="text-[9px] text-gray-400 uppercase tracking-wider mb-1.5">Platform reach + removal notes (demo)</div>
    <div class="space-y-1">
      ${rows
        .map((r) => {
          const reachTxt = formatCompactReach(r.reach);
          return `<div class="grid grid-cols-[minmax(0,1fr)_90px] gap-2 items-start border-b border-white/5 pb-1">
            <div class="min-w-0">
              <div class="text-[10px] text-gray-200 font-medium truncate">${r.platform}</div>
              <div class="text-[9px] text-gray-500 leading-snug">${r.status}</div>
            </div>
            <div class="text-right text-[10px] font-mono text-neon-cyan/90">${reachTxt}</div>
          </div>`;
        })
        .join('')}
    </div>
  `;
  section.appendChild(details);

  const sync = () => {
    details.style.display = section.classList.contains('tl-panel-fs-section') ? '' : 'none';
  };
  sync();

  const obs = new MutationObserver(() => sync());
  obs.observe(section, { attributes: true, attributeFilter: ['class'] });

  return () => {
    obs.disconnect();
    details.remove();
  };
}

function patchChat(openingHtml, quickQuestions) {
  const scroll = document.querySelector('#chat-panel .flex-1.min-h-0');
  if (scroll) {
    const firstBubble = scroll.querySelector('.flex.gap-2 [class*="bg-white/5"]');
    if (firstBubble) firstBubble.innerHTML = openingHtml;
  }

  const footer = document.querySelector('#chat-panel .p-3.border-t');
  if (!footer) return;
  footer.querySelector('#tl-demo-quick-qs')?.remove();
  if (!quickQuestions?.length) return;
  const wrap = document.createElement('div');
  wrap.id = 'tl-demo-quick-qs';
  wrap.className = 'flex flex-wrap gap-1.5 mb-2';
  wrap.innerHTML = quickQuestions
    .map(
      (q) =>
        `<button type="button" class="text-[10px] px-2 py-1 rounded-md border border-white/10 bg-background-900/80 text-gray-300 hover:border-neon-cyan/40 hover:text-white transition-colors">${q}</button>`,
    )
    .join('');
  footer.insertBefore(wrap, footer.firstChild);
}

function injectMetadataBlock(anchorEl, rows, title = 'Metadata') {
  if (!anchorEl) return;
  anchorEl.querySelector('[data-tl-demo-metadata]')?.remove();
  const wrap = document.createElement('div');
  wrap.dataset.tlDemoMetadata = '1';
  wrap.className = 'mt-3 rounded border border-white/10 bg-background-900/50 p-3 text-[10px]';
  wrap.innerHTML = `<div class="text-gray-400 uppercase tracking-wider mb-2 font-semibold">${title}</div>
    <dl class="grid grid-cols-1 gap-y-1.5 font-mono text-gray-300">
      ${rows.map((r) => `<div class="flex justify-between gap-2 border-b border-white/5 pb-1"><dt class="text-gray-500 shrink-0">${r.k}</dt><dd class="text-right text-neon-cyan/90">${r.v}</dd></div>`).join('')}
    </dl>`;
  anchorEl.appendChild(wrap);
}

function escapeHtml(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Trump demo: show a richer “Metadata Inspector” table only in Authenticity fullscreen.
 * @param {Array<{ field: string; value: string; flag?: string }>} rows
 * @returns {() => void} cleanup
 */
function installAuthMetadataInspectorFullscreenOnly(rows) {
  const auth = getAuthSection();
  if (!auth) return () => {};

  auth.querySelector('[data-tl-auth-metadata-inspector="1"]')?.remove();

  const root = document.createElement('div');
  root.dataset.tlAuthMetadataInspector = '1';
  root.className =
    'mt-3 rounded border border-white/10 bg-background-900/55 p-3 text-[10px] max-h-[min(320px,38vh)] min-h-0 flex flex-col';

  const header = document.createElement('div');
  header.className = 'text-gray-400 uppercase tracking-wider mb-2 font-semibold shrink-0';
  header.textContent = 'Metadata Inspector';

  const tableWrap = document.createElement('div');
  tableWrap.className = 'min-h-0 flex-1 overflow-y-auto pr-1';

  const headerRow = document.createElement('div');
  headerRow.className =
    'grid grid-cols-[minmax(0,0.95fr)_minmax(0,1.35fr)_minmax(0,0.85fr)] gap-2 px-2 py-1.5 text-[9px] text-gray-500 uppercase tracking-wider border-b border-white/10';
  headerRow.innerHTML = `<div>Field</div><div>Value</div><div class="text-right">Flag</div>`;

  const body = document.createElement('div');
  body.className = 'space-y-1 pt-1';

  const isFlagged = (flag) => {
    const f = String(flag || '');
    return f.toUpperCase().includes('FLAGGED') || f.includes('⚠');
  };

  (rows || []).forEach((row) => {
    const flagged = isFlagged(row?.flag);
    const rowEl = document.createElement('div');
    rowEl.className = [
      'grid grid-cols-[minmax(0,0.95fr)_minmax(0,1.35fr)_minmax(0,0.85fr)] gap-2 px-2 py-2 rounded border',
      flagged
        ? 'border-amber-400/25 bg-amber-500/5'
        : 'border-white/5 bg-background-900/35',
    ].join(' ');

    const field = document.createElement('div');
    field.className = 'text-gray-300 font-semibold leading-snug';
    field.textContent = row?.field || '';

    const value = document.createElement('div');
    value.className = 'text-gray-200 leading-snug';
    value.innerHTML = escapeHtml(row?.value || '').replaceAll('\n', '<br/>');

    const flag = document.createElement('div');
    flag.className = 'text-right leading-snug';
    if (flagged) {
      flag.innerHTML = `<span class="inline-flex items-center justify-end gap-1 rounded-full border border-amber-400/35 bg-amber-500/10 px-2 py-0.5 text-[9px] font-bold tracking-wide text-amber-200">${escapeHtml(
        row?.flag || '',
      )}</span>`;
    } else {
      flag.className += ' text-gray-500';
      flag.textContent = row?.flag && row.flag.trim() ? row.flag : '—';
    }

    rowEl.appendChild(field);
    rowEl.appendChild(value);
    rowEl.appendChild(flag);
    body.appendChild(rowEl);
  });

  tableWrap.appendChild(headerRow);
  tableWrap.appendChild(body);
  root.appendChild(header);
  root.appendChild(tableWrap);
  auth.appendChild(root);

  const sync = () => {
    const expanded = auth.classList.contains('tl-panel-fs-section');
    root.style.display = expanded ? '' : 'none';
  };
  sync();

  const obs = new MutationObserver(() => sync());
  obs.observe(auth, { attributes: true, attributeFilter: ['class'] });

  return () => {
    obs.disconnect();
    root.remove();
  };
}

/**
 * Trump image demo: replace localized “CLONED” / hotspot cues with a subtle full-frame
 * synthetic-field overlay. Legacy nodes are only hidden so cleanup can restore them
 * when leaving the demo case.
 * @returns {() => void} cleanup
 */
function installTrumpSpatialTamperingSyntheticOverlay() {
  const host = document.querySelector('#panel-image > div.absolute.inset-0');
  if (!host) return () => {};

  const img = host.querySelector(':scope > img');
  const blurLayer = host.querySelector(':scope > .mix-blend-overlay');
  const cloneBox = Array.from(host.querySelectorAll(':scope > div.absolute')).find((el) =>
    String(el.textContent || '').includes('CLONED'),
  );

  const prevBlurDisplay = blurLayer?.style?.display ?? '';
  const prevCloneDisplay = cloneBox?.style?.display ?? '';
  if (blurLayer) {
    blurLayer.dataset.tlTrumpSpatialHidden = '1';
    blurLayer.style.display = 'none';
  }
  if (cloneBox) {
    cloneBox.dataset.tlTrumpSpatialHidden = '1';
    cloneBox.style.display = 'none';
  }

  host.querySelector('[data-tl-trump-synthetic-overlay="1"]')?.remove();

  const wrap = document.createElement('div');
  wrap.dataset.tlTrumpSyntheticOverlay = '1';
  wrap.className = 'absolute inset-0 pointer-events-none z-[8] overflow-hidden';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = `
    <div class="absolute inset-0 bg-gradient-to-br from-violet-600/14 via-transparent to-cyan-500/12"></div>
    <div class="absolute inset-0 opacity-[0.22]" style="background-image: repeating-linear-gradient(
      118deg,
      rgba(255,255,255,0.04) 0px,
      rgba(255,255,255,0.04) 1px,
      transparent 1px,
      transparent 10px
    );"></div>
    <div class="absolute inset-0 opacity-[0.18] mix-blend-overlay" style="background:
      radial-gradient(ellipse 85% 70% at 50% 45%, rgba(34,211,238,0.12), transparent 55%),
      radial-gradient(ellipse 60% 55% at 70% 30%, rgba(139,92,246,0.10), transparent 50%);"></div>
    <div class="absolute inset-0 opacity-[0.35]" style="background-image: url('data:image/svg+xml,%3Csvg viewBox=%220 0 256 256%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22n%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.9%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23n)%22 opacity=%220.35%22/%3E%3C/svg%3E'); mix-blend-mode: overlay;"></div>
    <div class="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25"></div>
  `;

  const anchor = img?.nextSibling;
  if (img && anchor) host.insertBefore(wrap, anchor);
  else host.appendChild(wrap);

  return () => {
    wrap.remove();
    if (blurLayer?.dataset?.tlTrumpSpatialHidden === '1') {
      blurLayer.style.display = prevBlurDisplay || '';
      delete blurLayer.dataset.tlTrumpSpatialHidden;
    }
    if (cloneBox?.dataset?.tlTrumpSpatialHidden === '1') {
      cloneBox.style.display = prevCloneDisplay || '';
      delete cloneBox.dataset.tlTrumpSpatialHidden;
    }
  };
}

/**
 * For the prototype video demo: keep the Signal panel uncluttered.
 * Show metadata only when the Authenticity Verdict panel is expanded (fullscreen overlay).
 * @returns {() => void} cleanup
 */
function installAuthMetadataFullscreenOnly(rows) {
  const auth = getAuthSection();
  if (!auth) return () => {};

  injectMetadataBlock(auth, rows, 'Metadata');
  const meta = auth.querySelector('[data-tl-demo-metadata]');
  if (!meta) return () => {};

  const sync = () => {
    const expanded = auth.classList.contains('tl-panel-fs-section');
    meta.style.display = expanded ? '' : 'none';
  };
  sync();

  const obs = new MutationObserver(() => sync());
  obs.observe(auth, { attributes: true, attributeFilter: ['class'] });

  return () => {
    obs.disconnect();
    meta.remove();
  };
}

function patchModelLegendHtml(html) {
  const el = document.getElementById('model-legend');
  if (!el) return;
  el.className = 'h-full overflow-y-auto pr-1 space-y-2';
  el.innerHTML = html;
}

const MOCK = {
  trump: {
    confidencePct: 98,
    confidenceLabel: 'CONFIDENCE',
    verdictPill: 'LIKELY SYNTHETIC',
    verdictPillClass:
      'inline-block px-6 py-2 bg-neon-red/10 border border-neon-red/50 rounded-md text-neon-red font-heading font-bold tracking-widest text-xl mb-4 shadow-neon-red',
    verdictBadgesHtml: `
      <span class="px-2 py-1 rounded bg-background-800 border border-white/10 text-xs text-gray-300 flex items-center gap-1.5"><i data-lucide="sparkles" class="w-3 h-3 text-neon-cyan"></i> Diffusion artefacts</span>
      <span class="px-2 py-1 rounded bg-background-800 border border-white/10 text-xs text-gray-300 flex items-center gap-1.5"><i data-lucide="wand-2" class="w-3 h-3 text-neon-amber"></i> Prompted style / hyperreal lighting</span>
      <span class="px-2 py-1 rounded bg-background-800 border border-white/10 text-xs text-gray-300 flex items-center gap-1.5"><i data-lucide="file-warning" class="w-3 h-3 text-neon-violet"></i> Metadata inconsistent (EXIF/toolchain)</span>`,
    intent: [52, 22, 14, 12],
    detection: {
      labels: ['GAN / diffusion trace', 'ELA residual', 'Face geometry', 'Noise print', 'EXIF chain'],
      data: [34, 28, 18, 12, 8],
      colors: ['#06b6d4', '#8b5cf6', '#f59e0b', '#10b981', '#64748b'],
    },
    modelLegendHtml: `
      <div class="bg-background-800/50 border border-white/10 rounded p-2"><div class="text-[11px] text-neon-cyan font-semibold">GAN / diffusion trace · 34%</div><div class="text-[10px] text-gray-400">Cross-checks against latent-space fingerprints typical of modern generators.</div></div>
      <div class="bg-background-800/50 border border-white/10 rounded p-2"><div class="text-[11px] text-neon-violet font-semibold">ELA residual · 28%</div><div class="text-[10px] text-gray-400">Localized re-compression bands inconsistent with a single camera exposure.</div></div>
      <div class="bg-background-800/50 border border-white/10 rounded p-2"><div class="text-[11px] text-neon-amber font-semibold">Face geometry · 18%</div><div class="text-[10px] text-gray-400">Subtle asymmetry and specular mismatch on teeth/eyes vs studio reference.</div></div>
      <div class="bg-background-800/50 border border-white/10 rounded p-2"><div class="text-[11px] text-neon-green font-semibold">Noise print · 12%</div><div class="text-[10px] text-gray-400">Sensor grain discontinuity at halo boundaries.</div></div>
      <div class="bg-background-800/50 border border-white/10 rounded p-2"><div class="text-[11px] text-gray-300 font-semibold">EXIF chain · 8%</div><div class="text-[10px] text-gray-400">Software stack tags inconsistent with claimed capture device.</div></div>`,
    tractionLabels: ['0h', '4h', '8h', '12h', '16h', '20h', '24h'],
    tractionSeries: [8, 22, 48, 112, 186, 240, 198],
    googleSeries: [5, 12, 28, 55, 72, 68, 52],
    platforms: [
      { lucide: 'twitter', pct: 72, fillClass: 'bg-blue-400' },
      { lucide: 'facebook', pct: 18, fillClass: 'bg-blue-600' },
      { lucide: 'message-circle', pct: 10, fillClass: 'bg-orange-500' },
    ],
    metadata: [
      { k: 'Claimed origin', v: 'Campaign rally photo' },
      { k: 'First seen', v: '2024-03-12 14:08 UTC' },
      { k: 'Hash (SHA-256)', v: 'a9f3…c21 (demo)' },
      { k: 'Generator class', v: 'Latent diffusion (prob.)' },
      { k: 'Provenance', v: 'No verifiable press wire' },
    ],
    authMetadataInspector: [
      { field: 'File type', value: 'JPEG (screenshot of Truth Social post)', flag: '—' },
      { field: 'Original format', value: 'AI-generated illustration', flag: '⚠ FLAGGED' },
      { field: 'Camera make/model', value: 'None detected', flag: '⚠ FLAGGED' },
      { field: 'EXIF data', value: 'Absent — no real camera origin', flag: '⚠ FLAGGED' },
      { field: 'Creation date', value: '~February 2026 (original Nick Adams version)', flag: '—' },
      { field: 'Repost date', value: 'April 12, 2026 — Trump Truth Social', flag: '—' },
      { field: 'Software signature', value: 'Diffusion model artifacts detected', flag: '⚠ FLAGGED' },
      { field: 'GPS data', value: 'None', flag: '—' },
      { field: 'Colour profiles', value: 'RGB — consistent with AI render', flag: '⚠' },
      { field: 'Image dimensions', value: '1024×1024px — standard AI output resolution', flag: '⚠ FLAGGED' },
      { field: 'Deleted by poster', value: 'April 13, 2026 — within 18 hours', flag: '⚠ FLAGGED' },
    ],
    chatOpening:
      'The image depicted Trump in a white robe and red sash in a Christ-like healing pose, surrounded by Christian and American nationalist symbols including the Statue of Liberty, eagles, fighter jets, and an American flag. YouTube It appeared to be a version of an earlier image that first circulated in February 2026, originally posted by conservative commentator Nick Adams.',
    quickQs: [
      'Which cues are strongest?',
      'Compare to known fakes',
      'What would verify it?',
    ],
    authenticityId: 'ID: #TRMP-AI-01',
  },
  zelensky: {
    confidencePct: 95,
    confidenceLabel: 'CONFIDENCE',
    verdictPill: 'LIKELY DEEPFAKE',
    verdictPillClass:
      'inline-block px-6 py-2 bg-neon-red/10 border border-neon-red/50 rounded-md text-neon-red font-heading font-bold tracking-widest text-xl mb-4 shadow-neon-red',
    verdictBadgesHtml: `
      <span class="px-2 py-1 rounded bg-background-800 border border-white/10 text-xs text-gray-300 flex items-center gap-1.5"><i data-lucide="video" class="w-3 h-3 text-neon-cyan"></i> Lip-sync mismatch</span>
      <span class="px-2 py-1 rounded bg-background-800 border border-white/10 text-xs text-gray-300 flex items-center gap-1.5"><i data-lucide="mic" class="w-3 h-3 text-neon-amber"></i> Audio splice risk</span>`,
    intent: [48, 26, 16, 10],
    tractionLabels: ['Mar 14 2022', 'Mar 15 2022', 'Mar 16 2022', 'Mar 17 2022', 'Mar 18 2022', 'Mar 19 2022', 'Mar 20 2022'],
    tractionSeries: [12, 28, 100, 84, 61, 34, 19],
    googleSeries: [8, 14, 100, 91, 67, 38, 21],
    platforms: [
      { lucide: 'twitter', pct: 58, fillClass: 'bg-blue-400' },
      { lucide: 'facebook', pct: 27, fillClass: 'bg-blue-600' },
      { lucide: 'message-circle', pct: 15, fillClass: 'bg-orange-500' },
    ],
    metadata: [
      { k: 'Clip label', v: '“Surrender” deepfake (2022-style demo)' },
      { k: 'Temporal seams', v: '0.18s–0.41s elevated' },
      { k: 'Phoneme viseme Δ', v: '+22% vs baseline' },
      { k: 'Audio HF lift', v: 'Band 6–9 kHz' },
      { k: 'Spread peak', v: 'Telegram + X reposts' },
    ],
    chatOpening:
      'Demo case styled after circulated 2022 “surrender” deepfake narratives: frame timing and cheap audio stitching often spike together. The clip below is a placeholder file—replace `DEMO_MEDIA.zelenskyVideo` with your forensic sample when ready.',
    quickQs: ['Explain the flagged window', 'Audio vs video independence?', 'What confirms synthetic?'],
    authenticityId: 'ID: #ZEL-DF-22',
    frameNotesHtml: `
        <div class="text-[10px] text-gray-400 uppercase tracking-wider mb-2">Analysis notes · demo</div>
        <div class="text-xs text-gray-300 leading-relaxed mb-3">
          Frame-locked metrics show a suspicious window aligned with the strip above. Lip closure does not track plosive consonants; cheeks stay unnaturally rigid—typical of face-swap on a mismatched target FR.
        </div>
        <div class="rounded border border-white/10 bg-background-900/60 p-2 mb-3">
          <div class="text-[10px] text-gray-500 uppercase mb-1">Detection signals</div>
          <ul class="text-[10px] text-gray-300 space-y-1 font-mono">
            <li>Phoneme–viseme coherence <span class="text-neon-red">62%</span></li>
            <li>Temporal GAN detector <span class="text-neon-red">71%</span></li>
            <li>Compression residue <span class="text-neon-amber">44%</span></li>
            <li>Identity embedding drift <span class="text-neon-amber">39%</span></li>
            <li>Lighting PCA residual <span class="text-neon-cyan">28%</span></li>
          </ul>
        </div>
        <p class="text-[10px] text-gray-500">Signal (audio) panel is scored separately from frame anomaly, matching the production dashboard.</p>
    `,
  },
  covid5g: {
    confidencePct: 89,
    confidenceLabel: 'CONFIDENCE',
    verdictPill: 'FALSE / MISLEADING',
    verdictPillClass:
      'inline-block px-6 py-2 bg-neon-amber/10 border border-neon-amber/50 rounded-md text-neon-amber font-heading font-bold tracking-widest text-xl mb-4 shadow-neon-amber',
    verdictBadgesHtml: `
      <span class="px-2 py-1 rounded bg-background-800 border border-white/10 text-xs text-gray-300 flex items-center gap-1.5"><i data-lucide="radio" class="w-3 h-3 text-neon-cyan"></i> Conspiracy motif</span>
      <span class="px-2 py-1 rounded bg-background-800 border border-white/10 text-xs text-gray-300 flex items-center gap-1.5"><i data-lucide="activity" class="w-3 h-3 text-neon-red"></i> Health misinfo</span>`,
    intent: [55, 28, 9, 8],
    detection: {
      labels: ['Claim graph', 'Source overlap', 'Fear lexicon', 'Citation gap', 'Temporal burst'],
      data: [32, 24, 20, 14, 10],
      colors: ['#ef4444', '#8b5cf6', '#f59e0b', '#06b6d4', '#64748b'],
    },
    modelLegendHtml: `
      <div class="bg-background-800/50 border border-white/10 rounded p-2"><div class="text-[11px] text-neon-cyan font-semibold">Claim graph · 32%</div><div class="text-[10px] text-gray-400">5G ↔ COVID causal edges not supported by any reviewed RCT or surveillance study.</div></div>
      <div class="bg-background-800/50 border border-white/10 rounded p-2"><div class="text-[11px] text-neon-violet font-semibold">Source overlap · 24%</div><div class="text-[10px] text-gray-400">Text recycles sentences from known misinfo hubs (stylometric hash match demo).</div></div>
      <div class="bg-background-800/50 border border-white/10 rounded p-2"><div class="text-[11px] text-neon-amber font-semibold">Fear lexicon · 20%</div><div class="text-[10px] text-gray-400">Urgency + secrecy framing spikes vs neutral science reporting baselines.</div></div>
      <div class="bg-background-800/50 border border-white/10 rounded p-2"><div class="text-[11px] text-neon-green font-semibold">Citation gap · 14%</div><div class="text-[10px] text-gray-400">No primary WHO/CDC/FCC documents linked; only tertiary blogs.</div></div>
      <div class="bg-background-800/50 border border-white/10 rounded p-2"><div class="text-[11px] text-gray-300 font-semibold">Temporal burst · 10%</div><div class="text-[10px] text-gray-400">Engagement velocity pattern consistent with coordinated seeding (demo curve).</div></div>`,
    tractionLabels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    tractionSeries: [14, 22, 31, 48, 76, 102, 88],
    googleSeries: [12, 20, 35, 52, 68, 61, 44],
    platforms: [
      { lucide: 'facebook', pct: 41, fillClass: 'bg-blue-600' },
      { lucide: 'twitter', pct: 35, fillClass: 'bg-blue-400' },
      { lucide: 'message-circle', pct: 24, fillClass: 'bg-orange-500' },
    ],
    metadata: [
      { k: 'Headline (demo)', v: '“5G towers weaken immunity”' },
      { k: 'Publisher tier', v: 'Unverified blog network' },
      { k: 'First indexed', v: '2019-07-21' },
      { k: 'Fact-check status', v: 'False · multiple agencies' },
      { k: 'Related URL pattern', v: '/health-alerts/* (demo)' },
    ],
    textBodyHtml: `<p class="mb-2 text-gray-400 text-[10px] uppercase tracking-wider">Prototype · 5G / COVID misinformation bundle (not factual)</p>
      <p class="mb-2 leading-relaxed">“A suppressed dossier proves <span class="highlight-red px-1 rounded cursor-help" title="False causal chain">5G tower emissions stripped immune cells before COVID tests turned positive</span>, which is why <span class="highlight-amber px-1 rounded cursor-help" title="Vague authority">European whistleblowers</span> ordered local councils to black out tower locations.”</p>
      <p class="mb-2 leading-relaxed">The article urges readers to <span class="highlight-red px-1 rounded cursor-help" title="Medical disinformation">stop vaccinating near new small cells</span> because “<span class="highlight-amber px-1 rounded cursor-help" title="Conspiracy motif">radiation and spike proteins resonate in the same band</span>”—a claim with no basis in physics or epidemiology.</p>
      <p class="mb-2 leading-relaxed">It cites <span class="highlight-amber px-1 rounded cursor-help" title="Appeal to anonymous authority">unnamed hospital staff</span> who allegedly saw <span class="highlight-red px-1 rounded cursor-help" title="Unverifiable claim">blank death certificates</span> whenever a tower went live, and warns that <span class="highlight-red px-1 rounded cursor-help" title="Fear-mongering">mainstream regulators are covering up the frequency link</span> to protect telecom contracts.</p>
      <p class="mt-2 text-gray-500 text-[10px] leading-relaxed">Coursework UI only. WHO, CDC, and regulators reject causal 5G–virus links.</p>`,
    chatOpening:
      'Demo case for a viral 5G/COVID conspiracy article: language models and stance detectors would flag causal overreach, missing citations, and coordinated amplification. Replace pasted text with your corpus sample anytime.',
    quickQs: ['List logical fallacies', 'What sources are missing?', 'Counter-summary'],
    authenticityId: 'ID: #5G-CV-19',
  },
};

function applySharedChrome(mock, caseKey) {
  const idSpan = document.querySelector('[data-tl-authenticity-id="1"]');
  if (idSpan && mock.authenticityId) idSpan.textContent = mock.authenticityId;

  patchAuthenticity(mock);
  patchIntentChart(mock.intent);
  patchTractionChart(mock.tractionLabels, mock.tractionSeries);
  patchGooglePopularityChart(mock.tractionLabels, mock.googleSeries);
  patchPlatformBars(mock.platforms);
  patchChat(mock.chatOpening, mock.quickQs);

  if (mock.detection && caseKey !== 'zelensky') {
    patchDetectionChart(mock.detection.labels, mock.detection.data, mock.detection.colors);
    patchModelLegendHtml(mock.modelLegendHtml);
  }
}

export default function DashboardDemo() {
  const location = useLocation();
  const { analysisInput } = useAnalysis();
  const videoCleanupRef = useRef(() => {});
  const imageObjectUrlRef = useRef(null);

  const mediaType = useMemo(() => {
    const fromState = location.state?.mediaType;
    if (fromState) return fromState;
    if (analysisInput) return detectMediaType(analysisInput).kind;
    if (isPrototypeDemo) {
      const q = new URLSearchParams(location.search).get('mediaType');
      if (q && DEMO_MEDIA_TYPE_QUERY_ALLOWLIST.has(q)) return q;
    }
    return null;
  }, [location.state?.mediaType, location.search, analysisInput]);

  const caseKey = useMemo(() => (mediaType ? resolveCaseKey(mediaType) : null), [mediaType]);

  useEffect(
    () => () => {
      videoCleanupRef.current?.();
      if (imageObjectUrlRef.current) {
        URL.revokeObjectURL(imageObjectUrlRef.current);
        imageObjectUrlRef.current = null;
      }
    },
    [],
  );

  const onReady = useCallback(() => {
    if (!mediaType || !caseKey) return;

    videoCleanupRef.current?.();
    videoCleanupRef.current = () => {};

    const mock = MOCK[caseKey];
    hideModeTabs();

    if (caseKey === 'trump') {
      showOnlyPanel('image');
      initLucide();

      const img = document.querySelector('#panel-image img');
      const file = analysisInput?.file;
      if (img) {
        if (isPrototypeDemo) {
          if (imageObjectUrlRef.current) {
            URL.revokeObjectURL(imageObjectUrlRef.current);
            imageObjectUrlRef.current = null;
          }
          img.setAttribute('src', DEMO_MEDIA.trumpImage);
          img.removeAttribute('srcset');
        } else if (file && file.type?.startsWith('image/')) {
          if (imageObjectUrlRef.current) URL.revokeObjectURL(imageObjectUrlRef.current);
          const url = URL.createObjectURL(file);
          imageObjectUrlRef.current = url;
          img.setAttribute('src', url);
          img.removeAttribute('srcset');
        } else {
          img.setAttribute('src', DEMO_MEDIA.trumpImage);
          img.removeAttribute('srcset');
        }
      }

      const panelImage = document.getElementById('panel-image');
      injectMetadataBlock(panelImage, mock.metadata);

      applySharedChrome(mock, caseKey);
      const detachAuthInspector = installAuthMetadataInspectorFullscreenOnly(mock.authMetadataInspector || []);
      const detachTrumpSpatial = installTrumpSpatialTamperingSyntheticOverlay();
      const detachTrumpPropagation = installDemoGooglePropagationMap({
        panelTitle: 'PROPAGATION MAP',
        dataset: buildTrumpPropagationDataset(),
      });
      videoCleanupRef.current = () => {
        detachTrumpPropagation();
        detachTrumpSpatial();
        detachAuthInspector();
      };
    } else if (caseKey === 'zelensky') {
      showOnlyPanel('video');
      initPanelReorder();
      initLucide();

      const zelenskyPlatforms = buildZelenskyDashboardPlatformRows();
      const tractionSection = ensureTractionPlatformRows(zelenskyPlatforms.length);
      patchPlatformBars(zelenskyPlatforms);
      const detachTractionFs = installTractionFullscreenDetails(tractionSection, ZELENSKY_PLATFORM_REACH);

      const detach = installVideoDashboardDemo({
        frameNotesHtml: mock.frameNotesHtml,
        videoSrc: DEMO_MEDIA.zelenskyVideo,
        audioSrc: DEMO_MEDIA.zelenskyAudio,
      });
      const detachAuthMeta = installAuthMetadataFullscreenOnly(mock.metadata);
      const detachPropagation = installZelenskyPropagationMap();
      videoCleanupRef.current = () => {
        detachAuthMeta();
        detachTractionFs();
        detachPropagation();
        detach();
      };

      patchAuthenticity(mock);
      patchIntentChart(mock.intent);
      patchPlatformBars(mock.platforms);
      patchChat(mock.chatOpening, mock.quickQs);
      patchIntentChartWithLabels({
        labels: ['Propaganda', 'Disinformation', 'Clickbait', 'Satire'],
        data: [78, 17, 3, 1],
        colors: ['#ef4444', '#8b5cf6', '#f59e0b', '#06b6d4'],
      });
      patchSourceIntentRows([
        { label: 'Propaganda', pct: 78, fillClass: 'bg-red-400/90', pctClass: 'text-red-300' },
        { label: 'Disinformation', pct: 17, fillClass: 'bg-violet-400/90', pctClass: 'text-violet-300' },
        { label: 'Clickbait', pct: 3, fillClass: 'bg-amber-400/90', pctClass: 'text-amber-300' },
        { label: 'Satire', pct: 1, fillClass: 'bg-cyan-400/90', pctClass: 'text-cyan-300' },
      ]);
      patchSourceIntentJustificationHtml(
        'political',
        `<div>The reasoning is well supported by research. The deepfake had a dual objective — to undermine the morale of Ukrainian society and its military, and to persuade the international community of Ukraine's impending defeat. Oxford Academic That is a textbook authoritarian-right operation: nationalist military goals executed through top-down information control. It was described as the first deepfake used in an intentional and broadly deceptive way Euronews — meaning this was not accidental, opportunistic, or grassroots. It was a deliberate, coordinated state-level act.</div>`,
      );
      patchSourceIntentJustificationHtml(
        'percentages',
        `<div class="space-y-2">
          <div><strong class="text-gray-100">Propaganda 78%</strong> The dominant intent by far. The video was produced using AI with the explicit objective of undermining Ukrainian military morale and persuading the international community of Ukraine's defeat. Oxford Academic Combined with the coordinated TV hack and VK amplification, this is a structured state-sponsored information warfare operation.</div>
          <div><strong class="text-gray-100">Disinformation 17%</strong> Distinct from propaganda — this refers to the deliberate fabrication of false facts. The video falsely attributed a surrender statement to a real world leader during an active war. The net result was that false information was distributed from a trusted source The Conversation, which is the definition of disinformation.</div>
          <div><strong class="text-gray-100">Clickbait 3%</strong> Minimal. There was no monetisation motive, no headline optimisation, no engagement-farming logic. The only clickbait element is that the subject — a wartime president — is inherently sensational.</div>
          <div><strong class="text-gray-100">Satire 1%</strong> Near zero. Academic research explicitly distinguished this deepfake from the satirical and entertainment deepfakes that also circulated during the war PubMed Central, such as Putin's face on Gollum. This video was presented as real with no satirical framing whatsoever</div>
        </div>`,
      );
      requestAnimationFrame(() => {
        window.setTimeout(() => {
          applyZelenskyTractionCharts();
        }, 0);
      });

      // For the video demo, keep the base dashboard's default charts/map (no extra hardcoded stats overlays).
    } else {
      showOnlyPanel('text');
      initLucide();

      const container = document.querySelector('#panel-text .flex-1.bg-background-800\\/50');
      if (container) {
        container.innerHTML = mock.textBodyHtml;
      }
      const foot = document.querySelector('#panel-text .mt-3.pt-3.border-t');
      if (foot) {
        foot.innerHTML = `<span class="text-xs font-bold text-neon-red tracking-wide">Misinformation risk: 91%</span>
          <span class="text-[10px] text-gray-500 block mt-1">Demo article case · not live NLP</span>`;
      }

      applySharedChrome(mock, caseKey);

      const detachCovidAuthMeta = installAuthMetadataFullscreenOnly(mock.metadata);
      const detachCovidPropagation = installDemoGooglePropagationMap({
        panelTitle: 'PROPAGATION MAP',
        dataset: buildCovid5gPropagationDataset(),
      });
      videoCleanupRef.current = () => {
        detachCovidPropagation();
        detachCovidAuthMeta();
      };
    }

    initLucide();
  }, [mediaType, caseKey, analysisInput, isPrototypeDemo]);

  if (!mediaType) {
    return <Navigate to="/" replace />;
  }

  return <DashboardBase onReady={onReady} />;
}
