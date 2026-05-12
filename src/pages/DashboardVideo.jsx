/**
 * Video-mode dashboard: Frame Anomaly = visual only (video + strip). Signal Anomaly = audio-only track, separate scoring.
 * Future: bind to `analysisResult`.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { runVideoStagedDashboardFill } from '../analysis/panelStagedFill.js';
import PanelRevealGuided from '../components/PanelRevealGuided.jsx';
import {
  DEMO_SUSPICIOUS_AUDIO_SEGMENT,
  DEMO_SUSPICIOUS_AUDIO_SRC,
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
import { FaceDetector, FilesetResolver } from '@mediapipe/tasks-vision';

const TL_APMM_OUTPUT_STORAGE_KEY = 'truthlens.apmm.lastOutput.v1';

function readLastApmmOutput() {
  try {
    if (window.__tlApmmLastOutput != null) return window.__tlApmmLastOutput;
  } catch {
    /* ignore */
  }
  try {
    const raw = localStorage.getItem(TL_APMM_OUTPUT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function clamp01(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function fmtSec(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return '—';
  return n.toFixed(1);
}

function frameBucket(fakeProb) {
  const p = clamp01(fakeProb);
  if (p > 0.85) return { label: 'HIGH SUSPICION', color: 'red', height: 1.0 };
  if (p >= 0.65) return { label: 'MODERATE', color: 'orange', height: 0.8 };
  if (p >= 0.35) return { label: 'LOW SUSPICION', color: 'amber', height: 0.6 };
  return { label: 'CLEAN', color: 'green', height: 0.4 };
}

function replaceDetectionModelsPanelWithFrameAnomaly(payload) {
  const detectionCanvas = document.getElementById('detectionChart');
  const section =
    detectionCanvas?.closest('section') ||
    document.querySelector('section[data-tl-panel-id="detection"]');
  if (!section) return;

  const frames = Array.isArray(payload?.frames) ? payload.frames : [];
  const n = frames.length || 32;
  const manipulatedCount = frames.filter((f) => clamp01(f?.fake_prob) > 0.65).length;
  const peak = frames.reduce(
    (acc, f) => {
      const p = clamp01(f?.fake_prob);
      return p > acc.p ? { p, t: Number(f?.timestamp ?? 0), i: Number(f?.index ?? 0) } : acc;
    },
    { p: -1, t: 0, i: 0 },
  );
  const cleanest = frames.reduce(
    (acc, f) => {
      const p = clamp01(f?.fake_prob);
      return p < acc.p ? { p, t: Number(f?.timestamp ?? 0), i: Number(f?.index ?? 0) } : acc;
    },
    { p: 2, t: 0, i: 0 },
  );

  const barsHtml = Array.from({ length: n }).map((_, idx) => {
    const f = frames[idx] || { index: idx, timestamp: idx, fake_prob: 0 };
    const p = clamp01(f?.fake_prob);
    const b = frameBucket(p);
    const hPct = Math.round(b.height * 100);
    const bg =
      b.color === 'red'
        ? 'bg-neon-red/80'
        : b.color === 'orange'
          ? 'bg-neon-amber/80'
          : b.color === 'amber'
            ? 'bg-amber-400/70'
            : 'bg-emerald-400/60';
    return `
      <button
        type="button"
        data-tl-frame-bar="1"
        data-idx="${idx}"
        data-frame-index="${Number(f?.index ?? idx)}"
        data-ts="${Number(f?.timestamp ?? 0)}"
        data-prob="${p}"
        class="relative flex-1 min-w-[6px] max-w-[18px] rounded-sm ${bg} opacity-90 hover:opacity-100 hover:brightness-110 transition-[opacity,filter,transform] duration-150 outline-none"
        style="height:${hPct}%;"
        aria-label="Frame ${Number(f?.index ?? idx)} at ${fmtSec(f?.timestamp)}s"
      ></button>
    `;
  });

  section.innerHTML = `
    <div
      id="tl-frame-anomaly-fs-root"
      data-tl-frame-anomaly-layout="1"
      class="tl-frame-anomaly-fs-root h-full min-h-0 flex flex-col"
    >
      <div class="mb-1 shrink-0 flex flex-col gap-1 items-start min-w-0">
        <h2 class="font-heading text-sm text-gray-400 uppercase tracking-wider flex items-center gap-2 min-w-0">
          <i data-lucide="scan-eye" class="w-4 h-4 text-neon-cyan shrink-0"></i> Frame Analysis
        </h2>

        <div class="flex flex-wrap gap-1.5 max-w-full">
          <span class="px-1.5 py-0.5 rounded border border-neon-red/30 bg-neon-red/10 text-[10px] text-neon-red font-medium">
            ${manipulatedCount} / ${n} frames manipulated
          </span>
          <span class="px-1.5 py-0.5 rounded border border-neon-red/20 bg-background-800/60 text-[10px] text-gray-200">
            Peak suspicion: <span class="font-mono text-neon-red">${fmtSec(peak.t)}s</span>
          </span>
          <span class="px-1.5 py-0.5 rounded border border-emerald-400/20 bg-background-800/60 text-[10px] text-gray-200">
            Cleanest moment: <span class="font-mono text-emerald-300">${fmtSec(cleanest.t)}s</span>
          </span>
        </div>
      </div>

      <div id="tl-frame-anomaly-main-column" class="tl-frame-anomaly-main-column flex-1 min-h-0 flex flex-col gap-1.5 overflow-hidden">
        <div
          class="tl-frame-anomaly-video-shell flex-1 min-h-0 flex flex-col rounded border border-white/10 bg-background-800/50 overflow-hidden min-h-[140px] max-h-[min(40vh,360px)]"
        >
          <div class="relative w-full flex-1 min-h-[100px] bg-black">
            <video
              id="truthlens-video-preview"
              playsinline
              controls
              class="w-full h-full object-contain bg-black"
            >
              <source src="${DEMO_VIDEO_SRC}" type="video/mp4" />
            </video>
            <canvas id="tl-face-overlay" class="absolute inset-0 pointer-events-none"></canvas>
          </div>
        </div>

        <div class="tl-frame-anomaly-strip-panel shrink-0 rounded border border-white/10 bg-background-800/50 px-2.5 py-1.5">
          <div class="text-[9px] text-gray-400 uppercase tracking-wider mb-2">Frame timeline (scrub &amp; inspect)</div>
          <div class="relative overflow-visible">
            <div id="tl-frame-tooltip" class="absolute hidden z-30 -translate-x-1/2 -translate-y-2 pointer-events-none">
              <div class="rounded border border-white/15 bg-background-900/95 backdrop-blur px-2 py-1 shadow-lg shadow-black/30">
                <div class="text-[10px] text-gray-200 font-mono" data-tl-tt-line="1"></div>
                <div class="text-[10px] text-gray-400" data-tl-tt-line="2"></div>
              </div>
            </div>
            <div id="tl-frame-strip-track" class="flex items-end gap-0.5 h-10 relative z-0">
              ${barsHtml.join('')}
            </div>
          </div>
          <div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[9px] text-gray-400">
            <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-sm bg-neon-red/80"></span> High</span>
            <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-sm bg-neon-amber/80"></span> Susp.</span>
            <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-sm bg-amber-400/70"></span> Uncertain</span>
            <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-sm bg-emerald-400/60"></span> Authentic</span>
          </div>
        </div>
      </div>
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

// `attachFrameAnomalyFullscreen` was removed: the in-video Frame Analysis
// fullscreen button (#tl-frame-anomaly-fs-btn) is gone in favour of the
// panel-level chrome FS button.

function findClosestFrame(frames, tSec) {
  if (!Array.isArray(frames) || !frames.length) return null;
  const t = Number(tSec);
  if (!Number.isFinite(t)) return frames[0];
  // frames are expected sorted by timestamp; handle unsorted by sorting a shallow copy when needed.
  let sorted = frames;
  for (let i = 1; i < Math.min(frames.length, 6); i++) {
    if (Number(frames[i - 1]?.timestamp ?? 0) > Number(frames[i]?.timestamp ?? 0)) {
      sorted = [...frames].sort((a, b) => Number(a?.timestamp ?? 0) - Number(b?.timestamp ?? 0));
      break;
    }
  }
  let lo = 0;
  let hi = sorted.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const mt = Number(sorted[mid]?.timestamp ?? 0);
    if (mt < t) lo = mid + 1;
    else hi = mid;
  }
  const a = sorted[lo];
  const b = sorted[Math.max(0, lo - 1)];
  const da = Math.abs(Number(a?.timestamp ?? 0) - t);
  const db = Math.abs(Number(b?.timestamp ?? 0) - t);
  return db <= da ? b : a;
}

function overlayStyleForProb(fakeProb) {
  const p = clamp01(fakeProb);
  if (p > 0.85) return { fill: 'rgba(255, 60, 60, 0.35)', stroke: 'rgba(255, 60, 60, 0.95)', width: 2 };
  if (p >= 0.65) return { fill: 'rgba(255, 140, 0, 0.25)', stroke: 'rgba(255, 140, 0, 0.95)', width: 2 };
  return null;
}

function getContainedVideoRect(videoEl, canvasW, canvasH) {
  const vw = Number(videoEl?.videoWidth || 0);
  const vh = Number(videoEl?.videoHeight || 0);
  if (!vw || !vh || !Number.isFinite(vw) || !Number.isFinite(vh)) {
    return { x: 0, y: 0, w: canvasW, h: canvasH, vw: canvasW, vh: canvasH };
  }
  const scale = Math.min(canvasW / vw, canvasH / vh);
  const w = vw * scale;
  const h = vh * scale;
  const x = (canvasW - w) / 2;
  const y = (canvasH - h) / 2;
  return { x, y, w, h, vw, vh };
}

let _mpFaceDetectorPromise = null;

async function getMediaPipeFaceDetector() {
  if (_mpFaceDetectorPromise) return _mpFaceDetectorPromise;
  _mpFaceDetectorPromise = (async () => {
    const fileset = await FilesetResolver.forVisionTasks(
      // CDN-hosted WASM bundle. Keep this as a URL so Vite doesn't try to bundle wasm.
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm',
    );
    // Short-range detector is fast and good for talking-head videos.
    return FaceDetector.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite',
      },
      runningMode: 'VIDEO',
    });
  })();
  return _mpFaceDetectorPromise;
}

export default function DashboardVideo() {
  const { analysisInput, revealMode, beginVideoAnalysis, videoJobStatus, videoJobError, videoJobPayload } =
    useAnalysis();
  const navigate = useNavigate();
  const file = analysisInput?.file instanceof File ? analysisInput.file : null;
  const [videoObjectUrl, setVideoObjectUrl] = useState(null);
  /** Bumps when frame strip should rebind to latest APMM payload (skip-all / model ready). */
  const [framePayloadNonce, setFramePayloadNonce] = useState(0);
  const bumpedNonceForReadyRef = useRef(false);

  useEffect(() => {
    setFramePayloadNonce(0);
    bumpedNonceForReadyRef.current = false;
  }, [analysisInput]);

  useEffect(() => {
    if (!analysisInput?.file || !(analysisInput.file instanceof File)) return;
    beginVideoAnalysis(analysisInput);
  }, [analysisInput, beginVideoAnalysis]);

  useEffect(() => {
    if (videoJobStatus !== 'ready') {
      bumpedNonceForReadyRef.current = false;
      return;
    }
    if (bumpedNonceForReadyRef.current) return;
    bumpedNonceForReadyRef.current = true;
    setFramePayloadNonce((n) => n + 1);
  }, [videoJobStatus]);

  // Bridge React video-job state into the cache that
  // installAuthenticityVerdictFromApmm() reads, so the verdict ring updates as
  // soon as the job is `ready` even if the user reaches Step 6 before the
  // pipeline's own write/dispatch was observed by the mounted listener.
  useEffect(() => {
    if (videoJobStatus !== 'ready') return undefined;
    if (!videoJobPayload || typeof videoJobPayload !== 'object') return undefined;
    try {
      if (typeof window.__tlSetApmmLastOutput === 'function') {
        window.__tlSetApmmLastOutput(videoJobPayload);
      } else {
        window.__tlApmmLastOutput = videoJobPayload;
        try {
          localStorage.setItem(TL_APMM_OUTPUT_STORAGE_KEY, JSON.stringify(videoJobPayload));
        } catch {
          /* ignore */
        }
      }
      try {
        window.dispatchEvent(new Event('tl-apmm-payload-refresh'));
      } catch {
        /* ignore */
      }
      const raf = requestAnimationFrame(() => {
        try {
          window.dispatchEvent(new Event('tl-apmm-payload-refresh'));
        } catch {
          /* ignore */
        }
      });
      return () => cancelAnimationFrame(raf);
    } catch {
      return undefined;
    }
  }, [videoJobStatus, videoJobPayload]);

  useEffect(() => {
    if (!file) {
      setVideoObjectUrl(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setVideoObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    if (!analysisInput) {
      navigate('/', { replace: true });
      return;
    }

    hideModeTabs();
    showOnlyPanel('video');

    removeLegacyVideoFromSignalPanel();
    const staged = typeof window !== 'undefined' && !!window.__tlStagedVideoDashboard;
    const modelReady = videoJobStatus === 'ready';
    const rawPayload =
      modelReady && videoJobPayload && typeof videoJobPayload === 'object'
        ? videoJobPayload
        : readLastApmmOutput();
    const effectivePayload =
      staged && !modelReady && rawPayload && typeof rawPayload === 'object'
        ? { ...rawPayload, frames: [] }
        : staged && !modelReady
          ? { frames: [] }
          : rawPayload;
    replaceDetectionModelsPanelWithFrameAnomaly(effectivePayload);
    // When the model job transitions to ready, ensure the Authenticity Verdict
    // panel re-renders even if the user is currently sitting on the verdict step
    // in the guided overlay (it only listens for `tl-apmm-payload-refresh`).
    if (modelReady && videoJobPayload && typeof videoJobPayload === 'object') {
      try {
        window.dispatchEvent(new Event('tl-apmm-payload-refresh'));
      } catch {
        /* ignore */
      }
    }
    const audioEl = ensureSignalAnomalyAudio();
    syncSignalAnomalyBadge();
    initPanelReorder();
    initLucide();
    syncMediaPreviewFiltersForShell();

    // Remove the extra Signal Anomaly fullscreen control (keep panel-level fullscreen only).
    try {
      document.getElementById('tl-signal-fs-btn')?.remove();
    } catch {
      /* ignore */
    }

    const video = document.getElementById('truthlens-video-preview');
    if (video && videoObjectUrl) {
      // Replace the demo clip with the user-uploaded video.
      let source = video.querySelector('source');
      if (!source) {
        source = document.createElement('source');
        video.appendChild(source);
      }
      source.src = videoObjectUrl;
      source.type = file?.type || 'video/mp4';
      try {
        video.pause?.();
        video.currentTime = 0;
        video.load();
      } catch {
        /* ignore */
      }
    }
    const strip = document.getElementById('tl-frame-strip-track');
    const tooltip = document.getElementById('tl-frame-tooltip');
    const ttLine1 = tooltip?.querySelector?.('[data-tl-tt-line="1"]');
    const ttLine2 = tooltip?.querySelector?.('[data-tl-tt-line="2"]');
    const bars = strip ? Array.from(strip.querySelectorAll('[data-tl-frame-bar="1"]')) : [];
    const frames = Array.isArray(effectivePayload?.frames) ? effectivePayload.frames : [];
    let activeIdx = -1;

    const setActiveBar = (idx) => {
      const next = Number(idx);
      if (!Number.isFinite(next)) return;
      if (activeIdx === next) return;
      if (bars[activeIdx]) bars[activeIdx].classList.remove('ring-2', 'ring-white/90');
      activeIdx = next;
      if (bars[activeIdx]) bars[activeIdx].classList.add('ring-2', 'ring-white/90');
    };

    const showTooltipForBar = (barEl) => {
      if (!tooltip || !strip || !barEl) return;
      const idx = Number(barEl.dataset?.idx);
      setActiveBar(idx);
      const frameIndex = Number(barEl.dataset?.frameIndex ?? idx);
      const ts = Number(barEl.dataset?.ts ?? 0);
      const prob = clamp01(barEl.dataset?.prob ?? 0);
      const bucket = frameBucket(prob);
      if (ttLine1) ttLine1.textContent = `Frame ${frameIndex} · ${fmtSec(ts)}s · ${(prob * 100).toFixed(1)}%`;
      if (ttLine2) ttLine2.textContent = bucket.label;
      const rStrip = strip.getBoundingClientRect();
      const rBar = barEl.getBoundingClientRect();
      const x = rBar.left - rStrip.left + rBar.width / 2;
      tooltip.style.left = `${x}px`;
      tooltip.style.top = `0px`;
      tooltip.classList.remove('hidden');
    };

    const hideTooltip = () => {
      tooltip?.classList.add('hidden');
    };

    const onStripMove = (ev) => {
      const target = ev.target?.closest?.('[data-tl-frame-bar="1"]');
      if (!target) return;
      showTooltipForBar(target);
    };

    const onStripLeave = () => {
      hideTooltip();
    };

    const onStripClick = (ev) => {
      const target = ev.target?.closest?.('[data-tl-frame-bar="1"]');
      if (!target || !video) return;
      const ts = Number(target.dataset?.ts ?? 0);
      if (Number.isFinite(ts)) {
        try {
          video.currentTime = Math.max(0, ts);
          video.pause?.();
        } catch {
          /* ignore */
        }
      }
      showTooltipForBar(target);
      // update overlay immediately as well
      updateOverlayFromVideoTime();
    };

    strip?.addEventListener('mousemove', onStripMove);
    strip?.addEventListener('focusin', onStripMove);
    strip?.addEventListener('mouseleave', onStripLeave);
    strip?.addEventListener('click', onStripClick);

    const canvas = document.getElementById('tl-face-overlay');
    const ctx = canvas?.getContext?.('2d') || null;
    let ro = null;
    // Stored in intrinsic video pixel coordinates (relative to videoWidth/videoHeight).
    let lastFaceBox = null;
    let lastDetectAtMs = 0;

    const resizeCanvas = () => {
      if (!canvas || !video) return;
      const w = Math.max(1, video.clientWidth || 1);
      const h = Math.max(1, video.clientHeight || 1);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
    };

    const drawOverlay = (fakeProb) => {
      if (!canvas || !ctx) return;
      resizeCanvas();
      const style = overlayStyleForProb(fakeProb);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!style) return;

      const w = canvas.width;
      const h = canvas.height;
      const vr = getContainedVideoRect(video, w, h);
      // Use tracked face box when available; otherwise fall back to a tighter talking-head rectangle.
      let x = Math.round(vr.x + vr.w * 0.34);
      let y = Math.round(vr.y + vr.h * 0.10);
      let rectW = Math.round(vr.w * 0.32);
      let rectH = Math.round(vr.h * 0.38);
      if (lastFaceBox) {
        const sx = vr.w / Math.max(1, vr.vw);
        const sy = vr.h / Math.max(1, vr.vh);
        const fbX = Number(lastFaceBox.x) * sx + vr.x;
        const fbY = Number(lastFaceBox.y) * sy + vr.y;
        const fbW = Number(lastFaceBox.width) * sx;
        const fbH = Number(lastFaceBox.height) * sy;
        const padX = fbW * 0.25;
        const padY = fbH * 0.35;
        x = Math.max(0, Math.round(fbX - padX));
        y = Math.max(0, Math.round(fbY - padY));
        rectW = Math.min(w - x, Math.round(fbW + padX * 2));
        rectH = Math.min(h - y, Math.round(fbH + padY * 2));
      }
      ctx.fillStyle = style.fill;
      ctx.strokeStyle = style.stroke;
      ctx.lineWidth = style.width;
      ctx.fillRect(x, y, rectW, rectH);
      ctx.strokeRect(x, y, rectW, rectH);
    };

    const tryUpdateFaceBox = async () => {
      if (!video || video.readyState < 2) return;
      const now = Date.now();
      if (now - lastDetectAtMs < 500) return; // low overhead budget
      lastDetectAtMs = now;
      try {
        const det = await getMediaPipeFaceDetector();
        const ts = typeof performance !== 'undefined' ? performance.now() : now;
        const res = det.detectForVideo(video, ts);
        const bb = res?.detections?.[0]?.boundingBox;
        if (!bb) {
          lastFaceBox = null;
          return;
        }
        // MediaPipe bbox is in pixels relative to the input image.
        const x = Number(bb.originX ?? bb.x ?? 0);
        const y = Number(bb.originY ?? bb.y ?? 0);
        const width = Number(bb.width ?? 0);
        const height = Number(bb.height ?? 0);
        if ([x, y, width, height].every((n) => Number.isFinite(n)) && width > 1 && height > 1) {
          lastFaceBox = { x, y, width, height };
        } else {
          lastFaceBox = null;
        }
      } catch {
        lastFaceBox = null;
      }
    };

    const updateOverlayFromVideoTime = () => {
      if (!video) return;
      const frame = findClosestFrame(frames, video.currentTime);
      const idx = frame?.index;
      const prob = frame?.fake_prob;
      if (Number.isFinite(Number(idx))) {
        // If the index is not contiguous from 0..N-1, fall back to bar dataset match by frameIndex.
        const hit = bars.findIndex((b) => Number(b.dataset?.frameIndex) === Number(idx));
        setActiveBar(hit >= 0 ? hit : Number(bars[0]?.dataset?.idx ?? 0));
      }
      // Best-effort face tracking: update infrequently, then draw based on last known box.
      void tryUpdateFaceBox();
      drawOverlay(prob);
    };

    if (video && canvas) {
      resizeCanvas();
      ro = new ResizeObserver(() => {
        resizeCanvas();
        updateOverlayFromVideoTime();
      });
      ro.observe(video);
      video.addEventListener('loadedmetadata', updateOverlayFromVideoTime);
      video.addEventListener('timeupdate', updateOverlayFromVideoTime);
      video.addEventListener('seeked', updateOverlayFromVideoTime);
      video.addEventListener('pause', updateOverlayFromVideoTime);
    }

    const detachVideo = (() => {
      if (!video) return () => {};
      // Keep the strip highlight and overlay synced to playback.
      updateOverlayFromVideoTime();
      return () => {};
    })();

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

    // In-video Frame Analysis fullscreen button removed; the panel-level
    // chrome FS button (data-tl-panel-fullscreen) is the single source of truth.
    const detachFrameFs = () => {};
    const detachSignalFs = () => {};

    try {
      window.__tlApplyVideoFramePayload = () => setFramePayloadNonce((n) => n + 1);
    } catch {
      /* ignore */
    }

    return () => {
      try {
        window.__tlApplyVideoFramePayload = () => {};
      } catch {
        /* ignore */
      }
      detachVideo();
      detachAudio();
      detachFrameFs();
      detachSignalFs();
      try {
        ro?.disconnect?.();
      } catch {
        /* ignore */
      }
      try {
        if (video) {
          video.removeEventListener('loadedmetadata', updateOverlayFromVideoTime);
          video.removeEventListener('timeupdate', updateOverlayFromVideoTime);
          video.removeEventListener('seeked', updateOverlayFromVideoTime);
          video.removeEventListener('pause', updateOverlayFromVideoTime);
        }
      } catch {
        /* ignore */
      }
      strip?.removeEventListener('mousemove', onStripMove);
      strip?.removeEventListener('focusin', onStripMove);
      strip?.removeEventListener('mouseleave', onStripLeave);
      strip?.removeEventListener('click', onStripClick);
    };
  }, [analysisInput, file, navigate, videoObjectUrl, framePayloadNonce, videoJobStatus, videoJobPayload]);

  useEffect(() => {
    if (!analysisInput) return undefined;
    if (!window.__tlStagedVideoDashboard) return undefined;
    if (revealMode === 'guided') return undefined;
    return runVideoStagedDashboardFill({ stepMs: 400 });
  }, [analysisInput, revealMode]);

  return (
    <>
      <DashboardBase />
      {videoJobStatus === 'error' && !!videoJobError && (
        <div
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[12500] max-w-lg w-[calc(100%-2rem)] rounded border border-neon-red/40 bg-background-900/95 px-4 py-3 shadow-lg shadow-black/40 pointer-events-auto"
          role="alert"
        >
          <div className="text-[10px] uppercase tracking-wider text-neon-red/90 mb-1">Video analysis failed</div>
          <p className="text-sm text-gray-200 whitespace-pre-wrap break-words">{videoJobError}</p>
        </div>
      )}
      {revealMode === 'guided' && <PanelRevealGuided active />}
    </>
  );
}
