/**
 * Video-mode dashboard: video preview + frame-anomaly placeholder.
 * Future: bind temporal deepfake scores from `analysisResult`.
 */
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import DashboardBase, { hideModeTabs, initLucide, showOnlyPanel } from './DashboardBase.jsx';
import { useAnalysis } from '../context/AnalysisContext.jsx';

function replaceDetectionModelsPanelWithFrameAnomaly() {
  const detectionCanvas = document.getElementById('detectionChart');
  const section = detectionCanvas?.closest('section');
  if (!section) return;

  section.innerHTML = `
    <div class="glass-panel rounded-large p-5 flex flex-col h-full">
      <div class="flex justify-between items-start mb-2">
        <h2 class="font-heading text-sm text-gray-400 uppercase tracking-wider flex items-center gap-2">
          <i data-lucide="scan-eye" class="w-4 h-4 text-neon-cyan"></i> Frame Anomaly Detection
        </h2>
        <span class="text-[10px] text-neon-red font-mono">FLAGGED FRAMES: 2</span>
      </div>
      <div class="flex-1 flex flex-col gap-3">
        <div class="bg-background-800/50 rounded border border-white/10 p-3">
          <div class="text-[10px] text-gray-400 uppercase tracking-wider mb-2">Frame strip (hardcoded)</div>
          <div class="flex gap-1 h-10">
            <div class="flex-1 bg-gray-600/60 rounded-sm"></div>
            <div class="flex-1 bg-gray-600/60 rounded-sm"></div>
            <div class="flex-1 bg-gray-600/60 rounded-sm"></div>
            <div class="flex-1 bg-neon-red/60 rounded-sm ring-1 ring-neon-red"></div>
            <div class="flex-1 bg-neon-red/60 rounded-sm ring-1 ring-neon-red"></div>
            <div class="flex-1 bg-gray-600/60 rounded-sm"></div>
            <div class="flex-1 bg-gray-600/60 rounded-sm"></div>
          </div>
          <div class="mt-2 text-[10px] text-gray-500">Anomaly markers are hardcoded for now.</div>
        </div>
        <div class="bg-background-800/50 rounded border border-white/10 p-3">
          <div class="text-[10px] text-gray-400 uppercase tracking-wider mb-2">Notes</div>
          <div class="text-xs text-gray-300 leading-relaxed">
            Detected discontinuities consistent with frame-level manipulation. (Placeholder copy)
          </div>
        </div>
      </div>
    </div>
  `;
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

    const file = analysisInput?.file;
    const url = file instanceof Blob ? URL.createObjectURL(file) : null;

    // Insert a video preview above the waveform in the signal anomaly panel.
    const waveformWrapper = document.querySelector('#panel-video .h-full.w-full.relative');
    if (waveformWrapper && url) {
      const existing = document.getElementById('truthlens-video-preview');
      if (!existing) {
        const wrap = document.createElement('div');
        wrap.className = 'mb-3 rounded border border-white/10 overflow-hidden bg-black/40';
        wrap.innerHTML = `
          <video id="truthlens-video-preview" controls class="w-full h-40 object-contain bg-black">
            <source src="${url}">
          </video>
        `;
        waveformWrapper.parentElement?.insertBefore(wrap, waveformWrapper);
      } else {
        existing.setAttribute('src', url);
      }
    }

    // Replace the detection models panel with a frame anomaly panel.
    replaceDetectionModelsPanelWithFrameAnomaly();

    initLucide();

    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [analysisInput, navigate]);

  return <DashboardBase />;
}

