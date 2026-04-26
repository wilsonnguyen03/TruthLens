import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import LoadingOverlay from '../components/LoadingOverlay.jsx';
import { isPrototypeDemo } from '../config/truthlensMode.js';
import { detectMediaType, getTypeProcessingDurationMs } from '../utils/detectMediaType.js';
import { useAnalysis } from '../context/AnalysisContext.jsx';
import DashboardBase, { showOnlyPanel } from './DashboardBase.jsx';

/**
 * Full-screen loading between landing and dashboard.
 * MVP: `detectMediaType` + timeout; navigate when timer ends.
 * Future: await `runDetectionPipeline` from `src/analysis`, store result in context, then navigate.
 */
export default function LoadingScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const { analysisInput, setDetected } = useAnalysis();

  const [progressDurationMs, setProgressDurationMs] = useState(1200);
  const [visible, setVisible] = useState(true);
  const detectedRef = useRef(null);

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
    // Longer, more realistic MVP loading duration.
    const duration = Math.max(5200, Math.round(base * 2.2));
    setProgressDurationMs(duration);
    setDetected(detected);
    detectedRef.current = detected;

    // eslint-disable-next-line no-console
    console.log('[TruthLens] Detected input type:', detected);

    const t = window.setTimeout(() => {
      if (isPrototypeDemo) {
        navigate('/demo', {
          replace: true,
          state: { mediaType: detected.kind },
        });
        return;
      }
      const target =
        detected.kind === 'image'
          ? '/dashboard/image'
          : detected.kind === 'video'
            ? '/dashboard/video'
            : '/dashboard/text';
      navigate(target, {
        replace: true,
        state: {},
      });
    }, duration);

    return () => window.clearTimeout(t);
  }, [analysisInput, location.key, navigate, setDetected]);

  useEffect(() => {
    const d = detectedRef.current;
    if (!d) return;
    showOnlyPanel(d.kind === 'image' ? 'image' : d.kind === 'video' ? 'video' : 'text');

    const grid = document.querySelector('main.grid');
    if (!grid) return;
    const sections = Array.from(grid.querySelectorAll(':scope > section'));
    // Hide all panels initially.
    sections.forEach((s) => (s.style.display = 'none'));

    const order = ['sourceIntent', 'detection', 'map', 'traction', 'variable', 'authenticity'];
    const byId = new Map(sections.map((s) => [s.dataset?.tlPanelId, s]));
    // Fallback by inferred id if dataset is missing.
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

  return (
    <DashboardBase>
      <LoadingOverlay visible={visible} messages={messages} progressDurationMs={progressDurationMs} blurredBackdrop />
    </DashboardBase>
  );
}

