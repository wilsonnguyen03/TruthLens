/**
 * Text-mode dashboard: injects highlighted text + demo model cards into embedded HTML.
 * Future: bind `analysisResult` from context when NLP pipeline is ready.
 */
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import DashboardBase, { hideModeTabs, initLucide, showOnlyPanel } from './DashboardBase.jsx';
import { useAnalysis } from '../context/AnalysisContext.jsx';

function escapeHtml(s) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function buildHighlightedHtml(text) {
  const safe = escapeHtml(text || '');
  const tokens = safe.split(/(\s+)/);

  const out = tokens.map((tok) => {
    if (/^\s+$/.test(tok)) return tok;
    const r = Math.random();
    if (r < 0.08) return `<span class="highlight-red px-1 rounded cursor-help" title="Hardcoded highlight">${tok}</span>`;
    if (r < 0.14) return `<span class="highlight-amber px-1 rounded cursor-help" title="Hardcoded highlight">${tok}</span>`;
    return tok;
  });

  return out.join('');
}

export default function DashboardText() {
  const { analysisInput } = useAnalysis();
  const navigate = useNavigate();

  useEffect(() => {
    if (!analysisInput) {
      navigate('/', { replace: true });
      return;
    }

    hideModeTabs();
    showOnlyPanel('text');

    const container = document.querySelector('#panel-text .flex-1.bg-background-800\\/50');
    if (container) {
      const userText = analysisInput?.text || analysisInput?.url || '';
      const html = buildHighlightedHtml(userText || 'No text provided.');
      container.innerHTML = `<p class="mb-2">Analysis of provided text query:</p><p>${html}</p>`;
    }

    // Enrich text-mode detection model panel details.
    const modelLegend = document.getElementById('model-legend');
    if (modelLegend) {
      modelLegend.className = 'h-full overflow-y-auto pr-1 space-y-2';
      modelLegend.innerHTML = `
        <div class="bg-background-800/50 border border-white/10 rounded p-2">
          <div class="text-[11px] text-neon-cyan font-semibold">BERT Stance Classifier</div>
          <div class="text-[10px] text-gray-400">Detects claim stance and contradiction patterns in text.</div>
        </div>
        <div class="bg-background-800/50 border border-white/10 rounded p-2">
          <div class="text-[11px] text-neon-violet font-semibold">RoBERTa Propaganda Detector</div>
          <div class="text-[10px] text-gray-400">Flags manipulative framing, fear language, and persuasion tactics.</div>
        </div>
        <div class="bg-background-800/50 border border-white/10 rounded p-2">
          <div class="text-[11px] text-neon-amber font-semibold">Sentiment Shift Analyzer</div>
          <div class="text-[10px] text-gray-400">Measures emotional spikes and abrupt tone changes across sentences.</div>
        </div>
        <div class="bg-background-800/50 border border-white/10 rounded p-2">
          <div class="text-[11px] text-neon-green font-semibold">Source Credibility Index</div>
          <div class="text-[10px] text-gray-400">Scores linked sources by historical reliability and citation quality.</div>
        </div>
      `;
    }

    initLucide();
  }, [analysisInput, navigate]);

  return <DashboardBase />;
}

