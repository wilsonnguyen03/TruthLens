/**
 * Video-mode dashboard: Frame Anomaly = visual only (video + strip). Signal Anomaly = audio-only track, separate scoring.
 * Future: bind to `analysisResult`.
 */
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  DEMO_FRAME_STRIP,
  DEMO_SUSPICIOUS_AUDIO_SEGMENT,
  DEMO_SUSPICIOUS_AUDIO_SRC,
  DEMO_SUSPICIOUS_SEGMENT,
  DEMO_VIDEO_SRC,
} from '../config/videoDemo.js';
import DashboardBase, {
  hideModeTabs,
  initLucide,
  initPanelReorder,
  showOnlyPanel,
  syncMediaPreviewFiltersForShell,
} from './DashboardBase.jsx';
import { useAnalysis } from '../context/AnalysisContext.jsx';

function buildFrameStripCellsHtml() {
  const { cellCount, flaggedIndices } = DEMO_FRAME_STRIP;
  const parts = [];
  for (let i = 0; i < cellCount; i++) {
    const flagged = flaggedIndices.includes(i);
    parts.push(
      `<div data-tl-strip-cell="${i}" class="flex-1 rounded-sm transition-colors duration-150 ${
        flagged ? 'bg-neon-red/60 ring-1 ring-neon-red' : 'bg-gray-600/60'
      }"></div>`,
    );
  }
  return parts.join('');
}

function replaceDetectionModelsPanelWithFrameAnomaly() {
  const detectionCanvas = document.getElementById('detectionChart');
  const section = detectionCanvas?.closest('section');
  if (!section) return;

  const { startSec, endSec } = DEMO_SUSPICIOUS_SEGMENT;
  const stripCells = buildFrameStripCellsHtml();

  section.innerHTML = `
    <div
      id="tl-frame-anomaly-fs-root"
      data-tl-frame-anomaly-layout="1"
      class="tl-frame-anomaly-fs-root h-full min-h-0 flex flex-col"
    >
      <div class="mb-2 shrink-0 flex items-start justify-between gap-2 pr-[5.5rem]">
        <div class="flex flex-col gap-1 items-start min-w-0">
          <h2 class="font-heading text-sm text-gray-400 uppercase tracking-wider flex items-center gap-2 min-w-0">
            <i data-lucide="scan-eye" class="w-4 h-4 text-neon-cyan shrink-0"></i> Frame Anomaly Detection
          </h2>
          <span class="text-[10px] text-neon-red font-mono">FLAGGED WINDOW: ${startSec}s – ${endSec}s (demo)</span>
        </div>
        <button
          type="button"
          id="tl-frame-anomaly-fs-btn"
          class="shrink-0 flex items-center justify-center w-9 h-9 rounded border border-white/15 bg-background-800/80 text-neon-cyan hover:bg-white/5 hover:border-neon-cyan/40 transition-colors"
          title="Fullscreen — show analysis notes"
          aria-label="Fullscreen frame anomaly panel"
        >
          <i data-lucide="maximize-2" class="w-4 h-4"></i>
        </button>
      </div>

      <div id="tl-frame-anomaly-main-column" class="tl-frame-anomaly-main-column flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
        <div
          class="tl-frame-anomaly-video-shell flex-1 min-h-0 flex flex-col rounded border border-white/10 bg-background-800/50 overflow-hidden min-h-[220px] max-h-[min(58vh,520px)]"
        >
          <video
            id="truthlens-video-preview"
            playsinline
            controls
            class="w-full flex-1 min-h-[180px] object-contain bg-black"
          >
            <source src="${DEMO_VIDEO_SRC}" type="video/mp4" />
          </video>
          <div class="px-2 py-1.5 text-[10px] text-gray-500 border-t border-white/10 font-mono shrink-0">
            Visual demo · loops ${startSec}s–${endSec}s · unrelated to Signal (audio) panel
          </div>
        </div>

        <div class="tl-frame-anomaly-strip-panel shrink-0 rounded border border-white/10 bg-background-800/50 px-2.5 py-2">
          <div class="text-[9px] text-gray-400 uppercase tracking-wider mb-1.5">Frame index · synced to loop</div>
          <div class="relative rounded overflow-hidden">
            <div id="tl-frame-strip-track" class="flex gap-0.5 h-5 relative z-0">
              ${stripCells}
            </div>
            <div
              id="tl-frame-strip-playhead"
              class="absolute top-0 bottom-0 w-[3px] -translate-x-1/2 bg-zinc-950 border border-white/85 rounded-[1px] shadow-[0_0_0_1px_rgba(0,0,0,0.9),0_2px_8px_rgba(0,0,0,0.65)] pointer-events-none z-20 transition-[left] duration-75 ease-linear"
              style="left: 0%;"
            ></div>
          </div>
          <div class="mt-1.5 text-[9px] text-gray-500 leading-snug">
            Visual-only · dark playhead tracks loop · red = flagged frames · Fullscreen for notes
          </div>
        </div>
      </div>

      <aside
        id="tl-frame-anomaly-notes-panel"
        class="tl-frame-anomaly-notes-panel rounded border border-white/10 bg-background-800/50 p-3 mt-3"
      >
        <div class="text-[10px] text-gray-400 uppercase tracking-wider mb-2">Analysis notes</div>
        <div class="text-xs text-gray-300 leading-relaxed">
          Temporal inconsistency and compression artefacts spike in the highlighted window. Full-resolution review and source-chain verification are recommended before takedown or escalation.
        </div>
        <div class="text-xs text-gray-300 leading-relaxed mt-3">
          Frame scores are independent of the Signal Anomaly (audio) panel: a suspicious picture does not mean the soundtrack is compromised, and vice versa.
        </div>
        <div class="text-xs text-gray-300 leading-relaxed mt-3">
          The looped segment aligns with elevated frame-consistency scores in the demo pipeline; production would tie this strip to per-frame model output.
        </div>
        <p class="mt-3 text-[10px] text-gray-500">
          (Placeholder — same window for all video inputs in MVP.)
        </p>
      </aside>
    </div>
  `;
}

function removeLegacyVideoFromSignalPanel() {
  document.getElementById('truthlens-video-preview-wrap')?.remove();
}

function ensureSignalAnomalyAudio() {
  const anchor = document.getElementById('tl-signal-audio-anchor');
  if (!anchor) return null;

  let wrap = document.getElementById('tl-signal-suspicious-audio-wrap');
  if (wrap && wrap.parentElement !== anchor) {
    wrap.remove();
    wrap = null;
  }

  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = 'tl-signal-suspicious-audio-wrap';
    wrap.className = 'shrink-0 rounded-md border border-white/10 bg-background-900/55 px-2 py-1.5';
    wrap.innerHTML = `
      <audio id="tl-signal-suspicious-audio" playsinline controls muted class="w-full h-8 rounded accent-amber-500">
        <source src="${DEMO_SUSPICIOUS_AUDIO_SRC}" type="audio/mpeg" />
      </audio>
      <p class="mt-1 text-[8px] text-gray-600 leading-tight">Muted · play to listen · dot syncs with chart</p>
    `;
    anchor.appendChild(wrap);
  } else {
    const source = wrap.querySelector('source');
    const audio = wrap.querySelector('audio');
    if (source) source.src = DEMO_SUSPICIOUS_AUDIO_SRC;
    if (audio) {
      audio.muted = true;
      audio.load();
    }
  }
  return document.getElementById('tl-signal-suspicious-audio');
}

function formatTimestamp(sec) {
  const s = Math.max(0, sec);
  const mm = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function syncSignalAnomalyBadge() {
  const label = document.querySelector('#panel-video .tl-panel-video-anomaly-badge span.font-mono.font-semibold');
  if (label) {
    label.textContent = `AUDIO @ ${formatTimestamp(DEMO_SUSPICIOUS_AUDIO_SEGMENT.startSec)}`;
  }
}

/**
 * Loop [startSec, endSec]; clamps end to media duration when needed.
 * @param {{
 *   onTick?: (el: HTMLMediaElement, start: number, end: number) => void;
 *   autoplay?: boolean;
 *   resetCurrentTimeOnMetadata?: boolean;
 *   loopOnlyWhenPlaying?: boolean;
 * }} [opts]
 */
function attachSuspiciousSegmentLoop(mediaEl, segment, opts = {}) {
  const {
    onTick,
    autoplay = true,
    resetCurrentTimeOnMetadata = true,
    loopOnlyWhenPlaying = true,
  } = opts;
  let startSec = segment.startSec;
  let endSec = segment.endSec;

  const applyDurationClamp = () => {
    startSec = segment.startSec;
    endSec = segment.endSec;
    if (mediaEl.duration && Number.isFinite(mediaEl.duration)) {
      const maxEnd = Math.max(startSec + 0.12, mediaEl.duration - 0.06);
      endSec = Math.min(endSec, maxEnd);
    }
  };

  const onLoadedMetadata = () => {
    applyDurationClamp();
    if (resetCurrentTimeOnMetadata) {
      mediaEl.currentTime = startSec;
    }
    if (autoplay) {
      void mediaEl.play().catch(() => {});
    }
    onTick?.(mediaEl, startSec, endSec);
  };

  const onPlay = () => {
    applyDurationClamp();
    if (mediaEl.currentTime < startSec || mediaEl.currentTime >= endSec) {
      mediaEl.currentTime = startSec;
    }
  };

  const onTimeUpdate = () => {
    const allowLoop = !loopOnlyWhenPlaying || !mediaEl.paused;
    if (allowLoop && mediaEl.currentTime >= endSec - 0.04) {
      mediaEl.currentTime = startSec;
    }
    onTick?.(mediaEl, startSec, endSec);
  };

  mediaEl.addEventListener('loadedmetadata', onLoadedMetadata);
  mediaEl.addEventListener('play', onPlay);
  mediaEl.addEventListener('timeupdate', onTimeUpdate);

  return () => {
    mediaEl.removeEventListener('loadedmetadata', onLoadedMetadata);
    mediaEl.removeEventListener('play', onPlay);
    mediaEl.removeEventListener('timeupdate', onTimeUpdate);
  };
}

function attachSignalFullscreen() {
  const root = document.getElementById('tl-signal-fs-root');
  const btn = document.getElementById('tl-signal-fs-btn');
  if (!root || !btn) return () => {};

  const syncIcon = () => {
    const icon = btn.querySelector('i');
    const active = (document.fullscreenElement || document.webkitFullscreenElement) === root;
    if (icon) {
      icon.setAttribute('data-lucide', active ? 'minimize-2' : 'maximize-2');
    }
    btn.title = active ? 'Exit fullscreen' : 'Fullscreen — details & legend';
    btn.setAttribute('aria-label', active ? 'Exit fullscreen' : 'Fullscreen signal anomaly panel');
    window.lucide?.createIcons?.();
  };

  const exitFullscreenAll = () => {
    if (document.exitFullscreen) return document.exitFullscreen();
    if (document.webkitExitFullscreen) return document.webkitExitFullscreen();
    return undefined;
  };

  const onClick = () => {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl === root) {
      void exitFullscreenAll()?.catch?.(() => {});
    } else {
      try {
        if (root.requestFullscreen) {
          void root.requestFullscreen().catch(() => {});
        } else if (root.webkitRequestFullscreen) {
          root.webkitRequestFullscreen();
        }
      } catch {
        /* older WebKit */
      }
    }
  };

  const onFullscreenChange = () => {
    syncIcon();
  };

  btn.addEventListener('click', onClick);
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);
  syncIcon();

  return () => {
    btn.removeEventListener('click', onClick);
    document.removeEventListener('fullscreenchange', onFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl === root) {
      void exitFullscreenAll()?.catch?.(() => {});
    }
  };
}

function attachFrameAnomalyFullscreen() {
  const root = document.getElementById('tl-frame-anomaly-fs-root');
  const btn = document.getElementById('tl-frame-anomaly-fs-btn');
  if (!root || !btn) return () => {};

  const syncIcon = () => {
    const icon = btn.querySelector('i');
    const active = (document.fullscreenElement || document.webkitFullscreenElement) === root;
    if (icon) {
      icon.setAttribute('data-lucide', active ? 'minimize-2' : 'maximize-2');
    }
    btn.title = active ? 'Exit fullscreen' : 'Fullscreen — show analysis notes';
    btn.setAttribute('aria-label', active ? 'Exit fullscreen' : 'Fullscreen frame anomaly panel');
    window.lucide?.createIcons?.();
  };

  const exitFullscreenAll = () => {
    if (document.exitFullscreen) return document.exitFullscreen();
    if (document.webkitExitFullscreen) return document.webkitExitFullscreen();
    return undefined;
  };

  const onClick = () => {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl === root) {
      void exitFullscreenAll()?.catch?.(() => {});
    } else {
      try {
        if (root.requestFullscreen) {
          void root.requestFullscreen().catch(() => {});
        } else if (root.webkitRequestFullscreen) {
          root.webkitRequestFullscreen();
        }
      } catch {
        /* older WebKit */
      }
    }
  };

  const onFullscreenChange = () => {
    syncIcon();
  };

  btn.addEventListener('click', onClick);
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);
  syncIcon();

  return () => {
    btn.removeEventListener('click', onClick);
    document.removeEventListener('fullscreenchange', onFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl === root) {
      void exitFullscreenAll()?.catch?.(() => {});
    }
  };
}

export default function DashboardVideo() {
  const { analysisInput } = useAnalysis();
  const navigate = useNavigate();

  useEffect(() => {
    if (!analysisInput) {
      navigate('/', { replace: true });
      return;
    }

    hideModeTabs();
    showOnlyPanel('video');

    removeLegacyVideoFromSignalPanel();
    replaceDetectionModelsPanelWithFrameAnomaly();
    const audioEl = ensureSignalAnomalyAudio();
    syncSignalAnomalyBadge();
    initPanelReorder();
    initLucide();
    syncMediaPreviewFiltersForShell();

    const video = document.getElementById('truthlens-video-preview');
    const playhead = document.getElementById('tl-frame-strip-playhead');

    const detachVideo = video
      ? attachSuspiciousSegmentLoop(video, DEMO_SUSPICIOUS_SEGMENT, {
          autoplay: true,
          resetCurrentTimeOnMetadata: true,
          loopOnlyWhenPlaying: true,
          onTick: (v, start, end) => {
            if (!playhead) return;
            const t = v.currentTime;
            let pct = 0;
            if (t >= start && t <= end) {
              pct = ((t - start) / Math.max(end - start, 0.05)) * 100;
            } else if (t > end) {
              pct = 100;
            }
            playhead.style.left = `${pct}%`;
          },
        })
      : () => {};

    const timelinePlayhead = document.getElementById('tl-signal-timeline-playhead');
    const timelineDurationEl = document.getElementById('tl-signal-timeline-duration');
    const compactDot = document.getElementById('tl-signal-compact-dot');
    const compactDurationEl = document.getElementById('tl-signal-compact-duration');

    const syncAudioPlayheads = (a) => {
      if (!a.duration || !Number.isFinite(a.duration) || a.duration <= 0) return;
      const pct = Math.min(100, Math.max(0, (a.currentTime / a.duration) * 100));
      const durTxt = formatTimestamp(a.duration);
      if (compactDot) compactDot.style.left = `${pct}%`;
      if (timelinePlayhead) timelinePlayhead.style.left = `${pct}%`;
      if (compactDurationEl) compactDurationEl.textContent = durTxt;
      if (timelineDurationEl) timelineDurationEl.textContent = durTxt;
    };

    const detachAudio = audioEl
      ? attachSuspiciousSegmentLoop(audioEl, DEMO_SUSPICIOUS_AUDIO_SEGMENT, {
          autoplay: false,
          resetCurrentTimeOnMetadata: false,
          loopOnlyWhenPlaying: true,
          onTick: (a) => {
            syncAudioPlayheads(a);
          },
        })
      : () => {};

    const detachFrameFs = attachFrameAnomalyFullscreen();
    const detachSignalFs = attachSignalFullscreen();

    return () => {
      detachVideo();
      detachAudio();
      detachFrameFs();
      detachSignalFs();
    };
  }, [analysisInput, navigate]);

  return <DashboardBase />;
}
