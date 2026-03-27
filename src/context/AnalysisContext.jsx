import React, { createContext, useContext, useMemo, useState } from 'react';

/**
 * Holds user input and lightweight detection metadata across routes.
 *
 * MVP: `analysisInput` (incl. File) + `detected` (from detectMediaType).
 * Future: add `analysisResult`, `analysisJobId`, `error` when wiring
 * `src/analysis/detectionPipeline.js` — see docs/DETECTION_MODELS.md.
 */
const AnalysisContext = createContext(null);

export function AnalysisProvider({ children }) {
  const [analysisInput, setAnalysisInput] = useState(null);
  const [detected, setDetected] = useState(null);

  const value = useMemo(
    () => ({
      analysisInput,
      setAnalysisInput,
      detected,
      setDetected,
      clearAnalysis: () => {
        setAnalysisInput(null);
        setDetected(null);
      },
    }),
    [analysisInput, detected],
  );

  return <AnalysisContext.Provider value={value}>{children}</AnalysisContext.Provider>;
}

export function useAnalysis() {
  const ctx = useContext(AnalysisContext);
  if (!ctx) throw new Error('useAnalysis must be used within an AnalysisProvider');
  return ctx;
}

