import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import DashboardBase, { hideModeTabs, initLucide, setNewAnalysisButtonVisible, showOnlyPanel } from './DashboardBase.jsx';
import MediaInput from '../components/MediaInput.jsx';
import { isPrototypeDemo } from '../config/truthlensMode.js';
import { IS_SHOWCASE } from '../config/showcase.js';
import { useAnalysis } from '../context/AnalysisContext.jsx';
import { detectMediaType } from '../utils/detectMediaType.js';

function getMainGridSections() {
  const grid = document.querySelector('main.grid');
  if (!grid) return [];
  return Array.from(grid.querySelectorAll(':scope > section'));
}

function hideAllPanels() {
  getMainGridSections().forEach((s) => {
    s.style.display = 'none';
  });
}

export default function HomeUnified() {
  const navigate = useNavigate();
  const { setAnalysisInput, setDetected, setRevealMode } = useAnalysis();
  const [inputVisible, setInputVisible] = useState(true);
  const cleanupRevealRef = useRef(null);

  useEffect(() => {
    initLucide();
    hideModeTabs();
    setNewAnalysisButtonVisible(false);
  }, []);

  useEffect(() => {
    // Start with an “empty dashboard” visually.
    hideAllPanels();
    return () => cleanupRevealRef.current?.();
  }, []);

  function handleAnalyze(payload) {
    cleanupRevealRef.current?.();
    cleanupRevealRef.current = null;

    const rm = payload?.revealMode === 'allAtOnce' ? 'allAtOnce' : 'guided';
    setRevealMode(rm);
    setAnalysisInput(payload);
    const d = detectMediaType(payload);
    setDetected(d);

    // Make sure the correct mode panel is selected.
    showOnlyPanel(d.kind === 'image' ? 'image' : d.kind === 'video' ? 'video' : 'text');

    setNewAnalysisButtonVisible(true);
    setInputVisible(false);

    navigate(
      '/loading',
      isPrototypeDemo
        ? { state: { mediaType: d.kind, revealMode: rm } }
        : { state: { revealMode: rm } },
    );
  }

  async function handleSampleImage() {
    const res = await fetch('/trump.jpg');
    const blob = await res.blob();
    const file = new File([blob], 'trump.jpg', { type: blob.type || 'image/jpeg' });
    handleAnalyze({ inputType: 'file', file, text: '', url: '', revealMode: 'guided' });
  }

  return (
    <DashboardBase>
      {inputVisible && IS_SHOWCASE && (
        <div
          className="absolute left-0 right-0 flex items-center justify-center"
          style={{ top: 96, bottom: 0, padding: 24, pointerEvents: 'auto' }}
        >
          <div className="w-full max-w-md text-center">
            <h1 className="font-heading text-3xl sm:text-4xl font-bold text-white mb-3" style={{ letterSpacing: '-0.03em' }}>
              Verify an image
            </h1>
            <p className="text-sm mb-6" style={{ color: '#64748b' }}>
              Interactive demo with a sample image. Results are pre-computed for illustration.
            </p>
            <img
              src="/trump.jpg"
              alt="Sample image to analyse"
              className="mx-auto mb-6 rounded-lg"
              style={{ maxHeight: 240, border: '1px solid rgba(148,163,184,0.24)' }}
            />
            <button
              type="button"
              onClick={handleSampleImage}
              className="px-6 py-3 rounded-lg font-semibold"
              style={{ background: 'rgba(59,130,246,0.24)', border: '1px solid rgba(96,165,250,0.55)', color: '#bfdbfe' }}
            >
              Analyse sample image
            </button>
          </div>
        </div>
      )}
      {inputVisible && !IS_SHOWCASE && (
        <div
          className="absolute left-0 right-0 flex items-center justify-center"
          style={{
            top: 96, // header height (patched)
            bottom: 0,
            padding: 24,
            pointerEvents: 'auto',
          }}
        >
          <div className="w-full max-w-2xl">
            <div className="text-center mb-6">
              <h1 className="font-heading text-3xl sm:text-4xl font-bold text-white mb-3" style={{ letterSpacing: '-0.03em' }}>
                What would you like to verify?
              </h1>
              <p className="text-sm" style={{ color: '#64748b' }}>
                Upload a file, paste text, or drop in a URL. TruthLens will detect the input type automatically.
              </p>
            </div>
            <MediaInput onAnalyze={handleAnalyze} />
          </div>
        </div>
      )}
    </DashboardBase>
  );
}

