import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import DashboardBase, { hideModeTabs, initLucide, setNewAnalysisButtonVisible, showOnlyPanel } from './DashboardBase.jsx';
import MediaInput from '../components/MediaInput.jsx';
import { isPrototypeDemo } from '../config/truthlensMode.js';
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

  return (
    <DashboardBase>
      {inputVisible && (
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

