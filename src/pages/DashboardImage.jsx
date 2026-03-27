/**
 * Image-mode dashboard: object URL preview + demo overlays.
 * Future: bind heatmap / ELA outputs from `analysisResult`.
 */
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import DashboardBase, { hideModeTabs, initLucide, showOnlyPanel } from './DashboardBase.jsx';
import { useAnalysis } from '../context/AnalysisContext.jsx';

export default function DashboardImage() {
  const { analysisInput } = useAnalysis();
  const navigate = useNavigate();

  useEffect(() => {
    if (!analysisInput) {
      navigate('/', { replace: true });
      return;
    }

    hideModeTabs();
    showOnlyPanel('image');

    const img = document.querySelector('#panel-image img');
    const file = analysisInput?.file;

    // Keep detection-model panel layout consistent with text mode.
    const modelLegend = document.getElementById('model-legend');
    if (modelLegend) {
      modelLegend.className = 'h-full overflow-y-auto pr-1 space-y-2';
      modelLegend.innerHTML = `
        <div class="bg-background-800/50 border border-white/10 rounded p-2">
          <div class="text-[11px] text-neon-cyan font-semibold">ELA Consistency Detector</div>
          <div class="text-[10px] text-gray-400">Highlights localized edits by comparing compression-level residuals.</div>
        </div>
        <div class="bg-background-800/50 border border-white/10 rounded p-2">
          <div class="text-[11px] text-neon-violet font-semibold">Noise Pattern Forensics</div>
          <div class="text-[10px] text-gray-400">Checks sensor-noise continuity to detect pasted or cloned image regions.</div>
        </div>
        <div class="bg-background-800/50 border border-white/10 rounded p-2">
          <div class="text-[11px] text-neon-amber font-semibold">EXIF Metadata Integrity</div>
          <div class="text-[10px] text-gray-400">Verifies timestamp/device metadata consistency and suspicious edits.</div>
        </div>
        <div class="bg-background-800/50 border border-white/10 rounded p-2">
          <div class="text-[11px] text-neon-green font-semibold">Reverse Image Similarity</div>
          <div class="text-[10px] text-gray-400">Compares visual matches against known repost/manipulated references.</div>
        </div>
        <div class="bg-background-800/50 border border-white/10 rounded p-2">
          <div class="text-[11px] text-neon-cyan font-semibold">Compression Artifact Analyzer</div>
          <div class="text-[10px] text-gray-400">Detects blockiness and quantization anomalies from repeated re-encoding.</div>
        </div>
      `;
    }

    if (img && file instanceof Blob) {
      // Create the object URL inside the effect so StrictMode double-invocation
      // doesn't revoke the same URL that the second run tries to use.
      const url = URL.createObjectURL(file);
      img.setAttribute('src', url);
      img.removeAttribute('srcset');
      img.addEventListener(
        'error',
        () => {
          // eslint-disable-next-line no-console
          console.warn('[TruthLens] Failed to load image preview.');
        },
        { once: true },
      );

      initLucide();

      return () => {
        URL.revokeObjectURL(url);
      };
    }

    initLucide();
  }, [analysisInput, navigate]);

  return <DashboardBase />;
}

