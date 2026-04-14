/**
 * Full-screen style loading UI: rotating messages + CSS progress bar.
 * `progressDurationMs` should stay in sync with loading route duration / async work.
 */
import React, { useEffect, useState } from 'react';

export default function LoadingOverlay({ visible, messages, progressDurationMs = 4000, blurredBackdrop = false }) {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    document.body.classList.toggle('tl-loading-open', !!visible);
    return () => document.body.classList.remove('tl-loading-open');
  }, [visible]);

  useEffect(() => {
    if (!visible) return;

    setMessageIndex(0);
    const intervalId = window.setInterval(() => {
      setMessageIndex((i) => (i + 1) % (messages?.length || 1));
    }, 1500);

    return () => window.clearInterval(intervalId);
  }, [visible, messages]);

  if (!visible) return null;

  const message = messages?.[messageIndex] ?? 'Scanning...';

  return (
    <div className={['loading-overlay', blurredBackdrop ? 'loading-overlay--blur' : ''].join(' ')} role="status" aria-live="polite">
      <div className="loading-inner">
        <div className="loading-ring" />
        <div className="loading-message">{message}</div>
        <div className="loading-progress" aria-hidden="true">
          <div
            className="loading-progress-bar"
            style={{ ['--loading-duration-ms']: `${progressDurationMs}ms` }}
          />
        </div>
      </div>
    </div>
  );
}

