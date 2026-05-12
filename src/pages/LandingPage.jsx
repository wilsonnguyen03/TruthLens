/**
 * Landing: collects input and navigates to `/loading` with data in `AnalysisContext`.
 */
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import MediaInput from '../components/MediaInput.jsx';
import { isPrototypeDemo } from '../config/truthlensMode.js';
import { useAnalysis } from '../context/AnalysisContext.jsx';
import { detectMediaType } from '../utils/detectMediaType.js';

export default function LandingPage() {
  const navigate = useNavigate();
  const { setAnalysisInput, setDetected, setRevealMode } = useAnalysis();

  useEffect(() => {
    window?.lucide?.createIcons?.();
  }, []);

  function handleAnalyze(payload) {
    setDetected(null);
    const rm = payload?.revealMode === 'allAtOnce' ? 'allAtOnce' : 'guided';
    setRevealMode(rm);
    setAnalysisInput(payload);

    // Navigate to a dedicated loading screen first.
    navigate(
      '/loading',
      isPrototypeDemo
        ? { state: { mediaType: detectMediaType(payload).kind, revealMode: rm } }
        : { state: { revealMode: rm } },
    );
  }

  return (
    <div className="landing-theme landing-shell flex flex-col">
      {/* Top Bar */}
      <header
        className="flex items-center justify-between px-6 py-4 border-b flex-none"
        style={{
          borderColor: 'rgba(255,255,255,0.06)',
          background: 'rgba(10,12,16,0.95)',
        }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-7 h-7 rounded-small flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)' }}
          >
            <i data-lucide="shield-check" className="w-4 h-4 text-white" />
          </div>
          <span className="font-heading font-bold text-white text-lg tracking-tight">TruthLens</span>
          <span
            className="text-xs px-2 py-0.5 rounded-full font-medium"
            style={{
              background: 'rgba(59,130,246,0.12)',
              color: '#60a5fa',
              border: '1px solid rgba(59,130,246,0.2)',
            }}
          >
            Beta
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="flex items-center gap-2 text-sm font-medium px-3 py-1.5 rounded-small transition-all"
            style={{ color: '#94a3b8', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <i data-lucide="history" className="w-4 h-4" />
            <span className="hidden sm:inline">History</span>
          </button>
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
            style={{
              background: 'linear-gradient(135deg, #334155, #1e293b)',
              color: '#94a3b8',
              border: '1px solid rgba(255,255,255,0.08)',
            }}
          >
            JD
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-2xl relative">
          <div
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center text-center select-none pointer-events-none z-0"
          >
            <div className="relative">
              <span
                className="font-heading font-bold uppercase block absolute inset-0 blur-md"
                style={{
                  fontSize: 'clamp(64px, 13vw, 190px)',
                  letterSpacing: '0.12em',
                  lineHeight: 0.9,
                  background: 'linear-gradient(90deg, rgba(34,211,238,0.04), rgba(139,92,246,0.04), rgba(59,130,246,0.04))',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  color: 'transparent',
                  transform: 'scale(1.03)',
                  filter: 'blur(12px)',
                }}
              >
                TRUTHLENS
              </span>
              <span
                className="font-heading font-bold uppercase block"
                style={{
                  fontSize: 'clamp(64px, 13vw, 190px)',
                  letterSpacing: '0.12em',
                  lineHeight: 0.9,
                  background: 'linear-gradient(90deg, rgba(34,211,238,0.02), rgba(139,92,246,0.02), rgba(59,130,246,0.02))',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  color: 'transparent',
                }}
              >
                TRUTHLENS
              </span>
            </div>
          </div>

          <div className="relative z-10">
          <div className="text-center mb-6 sm:mb-8">
            <h1
              className="font-heading text-3xl sm:text-4xl font-bold text-white mb-3"
              style={{ letterSpacing: '-0.03em' }}
            >
              What would you like to verify?
            </h1>
            <p className="text-sm" style={{ color: '#64748b' }}>
              Upload a file, paste text, or drop in a URL. TruthLens will detect the input type automatically.
            </p>
          </div>

          {/* 3-step guide */}
          <div
            className="mb-6 rounded-large p-4"
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.08)',
            }}
          >
            <div className="text-center mb-3">
              <p className="text-[11px] font-medium uppercase tracking-widest" style={{ color: '#334155' }}>
                Upload → Analyse → Review Results
              </p>
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 text-center">
                <div
                  className="w-10 h-10 mx-auto rounded-full flex items-center justify-center mb-2"
                  style={{ background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.2)' }}
                >
                  <span className="font-heading font-bold text-white text-sm">1</span>
                </div>
                <div className="text-xs font-medium" style={{ color: '#60a5fa' }}>
                  Upload
                </div>
              </div>
              <div className="flex-1 text-center">
                <div
                  className="w-10 h-10 mx-auto rounded-full flex items-center justify-center mb-2"
                  style={{ background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.2)' }}
                >
                  <span className="font-heading font-bold text-white text-sm">2</span>
                </div>
                <div className="text-xs font-medium" style={{ color: '#60a5fa' }}>
                  Analyse
                </div>
              </div>
              <div className="flex-1 text-center">
                <div
                  className="w-10 h-10 mx-auto rounded-full flex items-center justify-center mb-2"
                  style={{ background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.2)' }}
                >
                  <span className="font-heading font-bold text-white text-sm">3</span>
                </div>
                <div className="text-xs font-medium" style={{ color: '#60a5fa' }}>
                  Review Results
                </div>
              </div>
            </div>
          </div>

          <MediaInput onAnalyze={handleAnalyze} />
          </div>
        </div>
      </main>
    </div>
  );
}

