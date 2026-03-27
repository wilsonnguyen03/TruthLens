import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import LoadingOverlay from '../components/LoadingOverlay.jsx';
import { detectMediaType, getTypeProcessingDurationMs } from '../utils/detectMediaType.js';
import { useAnalysis } from '../context/AnalysisContext.jsx';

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
    const duration = getTypeProcessingDurationMs(detected);
    setProgressDurationMs(duration);
    setDetected(detected);

    // eslint-disable-next-line no-console
    console.log('[TruthLens] Detected input type:', detected);

    const t = window.setTimeout(() => {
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

  // Reuse the same visual, but as a full page (not an overlay on top of dashboard).
  return (
    <div className="dashboard-theme dashboard-shell">
      <LoadingOverlay visible messages={messages} progressDurationMs={progressDurationMs} />
    </div>
  );
}

