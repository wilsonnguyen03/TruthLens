import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { clearPersistedApmmOutput, runDetectionPipeline } from '../analysis/detectionPipeline.js';

/**
 * Holds user input and lightweight detection metadata across routes.
 *
 * MVP: `analysisInput` (incl. File) + `detected` (from detectMediaType).
 * Video: `beginVideoAnalysis` runs the pipeline once per session; survives LoadingScreen unmount.
 */
const AnalysisContext = createContext(null);

/** @typedef {'guided' | 'allAtOnce'} RevealMode */
/** @typedef {'idle' | 'running' | 'ready' | 'error'} VideoJobStatus */

export function AnalysisProvider({ children }) {
  const [analysisInput, setAnalysisInput] = useState(null);
  const [detected, setDetected] = useState(null);
  /** How results are presented after analysis (video path; extensible to image/text). */
  const [revealMode, setRevealMode] = useState(/** @type {RevealMode} */ ('allAtOnce'));

  const [videoJobSessionId, setVideoJobSessionId] = useState(/** @type {string | null} */ (null));
  /** @type {[VideoJobStatus, import('react').Dispatch<import('react').SetStateAction<VideoJobStatus>>]} */
  const [videoJobStatus, setVideoJobStatus] = useState(/** @type {VideoJobStatus} */ ('idle'));
  const [videoJobError, setVideoJobError] = useState(/** @type {string | null} */ (null));
  const [videoJobPayload, setVideoJobPayload] = useState(/** @type {Record<string, unknown> | null} */ (null));

  const videoJobStatusRef = useRef(/** @type {VideoJobStatus} */ ('idle'));
  const videoJobPayloadRef = useRef(/** @type {Record<string, unknown> | null} */ (null));
  useEffect(() => {
    videoJobStatusRef.current = videoJobStatus;
  }, [videoJobStatus]);
  useEffect(() => {
    videoJobPayloadRef.current = videoJobPayload;
  }, [videoJobPayload]);

  const videoJobSessionIdRef = useRef(/** @type {string | null} */ (null));
  const videoAbortRef = useRef(/** @type {AbortController | null} */ (null));
  /** Fingerprint of the file for the current/last job; avoids duplicate in-flight starts (e.g. React StrictMode). */
  const videoJobFileFingerprintRef = useRef(/** @type {string | null} */ (null));
  const videoJobInFlightFingerprintRef = useRef(/** @type {string | null} */ (null));

  function fingerprintVideoFile(file) {
    return `${file.name}|${file.size}|${file.lastModified}`;
  }

  const resetVideoJob = useCallback(() => {
    videoAbortRef.current?.abort();
    videoAbortRef.current = null;
    videoJobSessionIdRef.current = null;
    videoJobFileFingerprintRef.current = null;
    videoJobInFlightFingerprintRef.current = null;
    clearPersistedApmmOutput();
    setVideoJobSessionId(null);
    setVideoJobStatus('idle');
    setVideoJobError(null);
    setVideoJobPayload(null);
  }, []);

  /**
   * Start video analysis if `analysisInput` has a File. Idempotent per file fingerprint.
   * Does not abort when the caller unmounts (e.g. LoadingScreen → Dashboard); abort only on new job or clearAnalysis.
   */
  const beginVideoAnalysis = useCallback((input, options = {}) => {
    const file = input?.file;
    if (!(file instanceof File)) return;

    const fp = fingerprintVideoFile(file);
    const { forceRestart = false } = options;

    if (forceRestart) {
      videoAbortRef.current?.abort();
      videoJobInFlightFingerprintRef.current = null;
    }

    if (!forceRestart && videoJobInFlightFingerprintRef.current === fp) {
      return;
    }
    if (
      !forceRestart &&
      videoJobStatusRef.current === 'ready' &&
      videoJobFileFingerprintRef.current === fp &&
      videoJobPayloadRef.current
    ) {
      return;
    }

    videoAbortRef.current?.abort();
    clearPersistedApmmOutput();

    videoJobInFlightFingerprintRef.current = fp;
    videoJobFileFingerprintRef.current = fp;

    const sessionId = `vj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    videoJobSessionIdRef.current = sessionId;
    setVideoJobSessionId(sessionId);
    setVideoJobStatus('running');
    setVideoJobError(null);
    setVideoJobPayload(null);

    const ac = new AbortController();
    videoAbortRef.current = ac;

    const finish = () => {
      if (videoJobInFlightFingerprintRef.current === fp) {
        videoJobInFlightFingerprintRef.current = null;
      }
    };

    void runDetectionPipeline({ mediaKind: 'video', analysisInput: input }, { signal: ac.signal })
      .then((payload) => {
        finish();
        if (videoJobSessionIdRef.current !== sessionId) return;
        setVideoJobPayload(payload && typeof payload === 'object' ? payload : null);
        setVideoJobStatus('ready');
      })
      .catch((err) => {
        finish();
        if (err?.name === 'AbortError') return;
        if (videoJobSessionIdRef.current !== sessionId) return;
        const msg = err?.message ? String(err.message) : String(err || 'Unknown error');
        setVideoJobError(msg);
        setVideoJobStatus('error');
      });
  }, []);

  const clearAnalysis = useCallback(() => {
    resetVideoJob();
    setAnalysisInput(null);
    setDetected(null);
    setRevealMode('allAtOnce');
  }, [resetVideoJob]);

  const value = useMemo(
    () => ({
      analysisInput,
      setAnalysisInput,
      detected,
      setDetected,
      revealMode,
      setRevealMode,
      videoJobSessionId,
      videoJobStatus,
      videoJobError,
      videoJobPayload,
      beginVideoAnalysis,
      resetVideoJob,
      clearAnalysis,
    }),
    [
      analysisInput,
      detected,
      revealMode,
      videoJobSessionId,
      videoJobStatus,
      videoJobError,
      videoJobPayload,
      beginVideoAnalysis,
      resetVideoJob,
      clearAnalysis,
    ],
  );

  return <AnalysisContext.Provider value={value}>{children}</AnalysisContext.Provider>;
}

export function useAnalysis() {
  const ctx = useContext(AnalysisContext);
  if (!ctx) throw new Error('useAnalysis must be used within an AnalysisProvider');
  return ctx;
}
