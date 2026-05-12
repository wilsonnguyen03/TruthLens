import React from 'react';

import { usePanelNarrativeStream } from '../hooks/usePanelNarrativeStream.js';

/**
 * Full-screen guided shell while video analysis runs (before dashboard handoff).
 */
export default function GuidedLoadingOverlay({ fileName }) {
  const { text, status, error } = usePanelNarrativeStream('variable', null, true, { revealStepIndex: 0, contextImages: null });

  return (
    <div
      className="fixed inset-0 z-[13000] flex flex-col pointer-events-auto"
      style={{
        background: 'rgba(2,6,23,0.82)',
        backdropFilter: 'blur(32px) saturate(0.55) brightness(0.92)',
        WebkitBackdropFilter: 'blur(32px) saturate(0.55) brightness(0.92)',
        boxShadow: 'inset 0 0 100px rgba(0,0,0,0.35)',
      }}
      role="dialog"
      aria-modal="true"
      aria-busy="true"
      aria-label="Analysis in progress"
    >
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4 p-4 lg:p-8 max-w-[1400px] mx-auto w-full">
        <div className="flex-[1.1] min-h-0 flex flex-col min-w-0">
          <div className="text-[10px] uppercase tracking-wider text-gray-500 mb-2">Analysing your media</div>
          <div className="flex-1 min-h-[220px] rounded-lg border border-white/10 bg-background-900/55 overflow-hidden flex flex-col p-6 shadow-2xl shadow-black/40">
            <div className="animate-pulse h-3 w-48 rounded bg-white/10 mb-4" />
            <div className="animate-pulse h-3 w-full max-w-md rounded bg-white/10 mb-2" />
            <div className="animate-pulse h-3 w-full max-w-sm rounded bg-white/10 mb-6" />
            <div className="flex-1 min-h-[120px] min-w-0 rounded border border-white/5 bg-black/30 flex items-center justify-center">
              <div className="text-center px-4 max-w-full min-w-0 w-full">
                <div className="inline-block w-10 h-10 border-2 border-neon-cyan/40 border-t-neon-cyan rounded-full animate-spin mb-3" />
                <p className="text-sm text-gray-300">Running detectors on your upload…</p>
                {!!fileName && <p className="text-xs text-gray-500 mt-2 font-mono truncate w-full block">{fileName}</p>}
              </div>
            </div>
          </div>
        </div>
        <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-3 border-t lg:border-t-0 lg:border-l border-white/10 lg:pl-8 pt-4 lg:pt-0 overflow-hidden">
          <h2 className="font-heading text-sm text-gray-300 uppercase tracking-wider shrink-0">What you will see first</h2>
          <div className="flex-1 min-h-[120px] overflow-y-auto overflow-x-hidden rounded-lg border border-white/10 bg-background-900/40 px-4 py-3">
            {status === 'streaming' && !text && !error && (
              <p className="text-xs text-gray-500 animate-pulse">Generating explanation…</p>
            )}
            {!!error && <p className="text-sm text-neon-red/90 break-words">{error}</p>}
            <p className="text-sm sm:text-base text-gray-100 leading-relaxed whitespace-pre-wrap break-words">
              {text}
              {status === 'streaming' && !!text && <span className="inline-block w-0.5 h-4 ml-0.5 bg-neon-cyan align-middle animate-pulse" />}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
