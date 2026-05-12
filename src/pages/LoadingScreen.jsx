import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import GuidedLoadingOverlay from '../components/GuidedLoadingOverlay.jsx';
import LoadingOverlay from '../components/LoadingOverlay.jsx';
import { isPrototypeDemo } from '../config/truthlensMode.js';
import { detectMediaType, getTypeProcessingDurationMs } from '../utils/detectMediaType.js';
import { useAnalysis } from '../context/AnalysisContext.jsx';
import DashboardBase, { showOnlyPanel } from './DashboardBase.jsx';

/** Guided video: show shell briefly, then hand off to dashboard while analysis continues. */
const VIDEO_GUIDED_HANDOFF_MS = 1600;

/**
 * Full-screen loading between landing and dashboard.
 * MVP: `detectMediaType` + timeout; navigate when timer ends.
 * Live video: shared `beginVideoAnalysis` in context; guided uses short handoff, allAtOnce waits for results.
 */
export default function LoadingScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    analysisInput,
    setDetected,
    setRevealMode,
    beginVideoAnalysis,
    videoJobStatus,
    videoJobError,
  } = useAnalysis();

  const [progressDurationMs, setProgressDurationMs] = useState(1200);
  const [visible, setVisible] = useState(true);
  const [videoError, setVideoError] = useState(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const detectedRef = useRef(null);

  useEffect(() => {
    const rm = location.state?.revealMode;
    if (rm === 'allAtOnce' || rm === 'guided') setRevealMode(rm);
  }, [location.state, setRevealMode]);

  const messages = useMemo(
    () => [
      'Scanning metadata...',
      'Running deepfake detection...',
      'Checking spread across platforms...',
      'Analysing pixel integrity...',
      'Cross-referencing sources...',
    ],
    [],
  );

  useEffect(() => {
    if (!analysisInput) {
      navigate('/', { replace: true });
      return;
    }

    const detected = detectMediaType(analysisInput);
    const base = getTypeProcessingDurationMs(detected);
    const duration = Math.max(5200, Math.round(base * 2.2));
    setProgressDurationMs(duration);
    setDetected(detected);
    detectedRef.current = detected;

    // eslint-disable-next-line no-console
    console.log('[TruthLens] Detected input type:', detected);

    let cancelled = false;

    if (isPrototypeDemo) {
      const t = window.setTimeout(() => {
        navigate('/demo', {
          replace: true,
          state: { mediaType: detected.kind },
        });
      }, duration);

      return () => {
        cancelled = true;
        void cancelled;
        window.clearTimeout(t);
      };
    }

    if (detected.kind === 'video') {
      setVideoError(null);

      const rm = analysisInput?.revealMode === 'allAtOnce' ? 'allAtOnce' : 'guided';
      beginVideoAnalysis(analysisInput, { forceRestart: retryNonce > 0 });

      if (rm === 'guided') {
        const t = window.setTimeout(() => {
          if (cancelled) return;
          navigate('/dashboard/video', { replace: true, state: { revealMode: 'guided' } });
        }, VIDEO_GUIDED_HANDOFF_MS);
        return () => {
          cancelled = true;
          void cancelled;
          window.clearTimeout(t);
        };
      }

      return () => {
        cancelled = true;
        void cancelled;
      };
    }

    const rm = analysisInput?.revealMode === 'allAtOnce' ? 'allAtOnce' : 'guided';
    const t = window.setTimeout(() => {
      const target = detected.kind === 'image' ? '/dashboard/image' : '/dashboard/text';
      navigate(target, {
        replace: true,
        state: { revealMode: rm },
      });
    }, duration);

    return () => {
      cancelled = true;
      void cancelled;
      window.clearTimeout(t);
    };
  }, [analysisInput, location.key, navigate, retryNonce, setDetected, beginVideoAnalysis]);

  useEffect(() => {
    if (isPrototypeDemo) return;
    if (!analysisInput) return;
    if (detectMediaType(analysisInput).kind !== 'video') return;
    if (analysisInput.revealMode !== 'allAtOnce') return;

    if (videoJobStatus === 'ready') {
      navigate('/dashboard/video', { replace: true, state: { revealMode: 'allAtOnce' } });
      return;
    }
    if (videoJobStatus === 'error' && videoJobError) {
      setVideoError(videoJobError);
    }
  }, [analysisInput, navigate, videoJobError, videoJobStatus]);

  useEffect(() => {
    const d = detectedRef.current;
    if (!d) return;
    if (d.kind === 'video' && !isPrototypeDemo) return;

    showOnlyPanel(d.kind === 'image' ? 'image' : d.kind === 'video' ? 'video' : 'text');

    const grid = document.querySelector('main.grid');
    if (!grid) return;
    const sections = Array.from(grid.querySelectorAll(':scope > section'));
    sections.forEach((s) => (s.style.display = 'none'));

    const order = ['sourceIntent', 'detection', 'map', 'traction', 'variable', 'authenticity'];
    const byId = new Map(sections.map((s) => [s.dataset?.tlPanelId, s]));
    sections.forEach((s) => {
      if (!s.dataset.tlPanelId) {
        const t = s.textContent || '';
        if (t.includes('Authenticity Verdict')) s.dataset.tlPanelId = 'authenticity';
        else if (t.includes('Source Intent')) s.dataset.tlPanelId = 'sourceIntent';
        else if (t.includes('Detection Models') || t.includes('Frame Anomaly Detection')) s.dataset.tlPanelId = 'detection';
        else if (t.includes('Propagation Map')) s.dataset.tlPanelId = 'map';
        else if (t.includes('Traction Analysis')) s.dataset.tlPanelId = 'traction';
        else if (s.querySelector('#panel-text, #panel-image, #panel-video')) s.dataset.tlPanelId = 'variable';
      }
      byId.set(s.dataset.tlPanelId, s);
    });

    let idx = 0;
    const stepEvery = Math.max(280, Math.round(progressDurationMs / (order.length + 2)));
    const iv = window.setInterval(() => {
      const id = order[idx];
      const s = byId.get(id);
      if (s) {
        s.style.display = '';
        s.animate?.([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }], {
          duration: 260,
          easing: 'ease-out',
          fill: 'both',
        });
      }
      idx += 1;
      if (idx >= order.length) window.clearInterval(iv);
    }, stepEvery);

    return () => window.clearInterval(iv);
  }, [progressDurationMs]);

  const showGuidedVideoShell =
    !isPrototypeDemo &&
    !!analysisInput &&
    detectMediaType(analysisInput).kind === 'video' &&
    analysisInput.revealMode === 'guided' &&
    !videoError;

  const guidedFileName = analysisInput?.file instanceof File ? analysisInput.file.name : '';

  return (
    <DashboardBase>
      <LoadingOverlay
        visible={visible && !showGuidedVideoShell}
        messages={messages}
        progressDurationMs={progressDurationMs}
        blurredBackdrop
      />
      {showGuidedVideoShell && <GuidedLoadingOverlay fileName={guidedFileName} />}
      {!!videoError && (
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            top: 96,
            padding: 24,
            pointerEvents: 'auto',
          }}
        >
          <div className="w-full max-w-lg rounded border border-white/10 bg-background-900/85 backdrop-blur p-4">
            <div className="text-xs text-gray-400 uppercase tracking-wider mb-2">Video analysis failed</div>
            <div className="text-sm text-gray-200 whitespace-pre-wrap break-words">{videoError}</div>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                className="text-xs font-medium px-3 py-2 rounded border border-neon-cyan/30 text-neon-cyan hover:text-white hover:bg-neon-cyan/10 transition-colors"
                onClick={() => setRetryNonce((n) => n + 1)}
              >
                Retry
              </button>
              <button
                type="button"
                className="text-xs font-medium px-3 py-2 rounded border border-white/10 text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                onClick={() => navigate('/', { replace: true })}
              >
                Back
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardBase>
  );
}
