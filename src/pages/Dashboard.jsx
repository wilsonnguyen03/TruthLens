import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import dashboardRaw from '../../Main Screen/index.html?raw';

function stripScriptsFromBody(html) {
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const body = bodyMatch?.[1] ?? '';
  // Remove both inline and external script tags.
  return body.replace(/<script\b[^<]*(?:(?!<\/script>).)*<\/script>/gi, '').replace(/<script\b[^>]*\/?>/gi, '');
}

export default function Dashboard() {
  const navigate = useNavigate();
  const chartsRef = useRef({
    intent: null,
    detection: null,
    traction: null,
    waveform: null,
  });

  const sanitizedHtml = useMemo(() => stripScriptsFromBody(dashboardRaw), []);

  useEffect(() => {
    // Convert all `data-lucide` placeholders into actual SVG icons.
    window?.lucide?.createIcons?.();
  }, []);

  useEffect(() => {
    if (!window?.Chart) return;

    const Chart = window.Chart;
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.font = Chart.defaults.font || {};
    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.borderColor = 'rgba(255,255,255,0.05)';

    const intentCanvas = document.getElementById('intentChart');
    const detectionCanvas = document.getElementById('detectionChart');
    const tractionCanvas = document.getElementById('tractionChart');
    const waveformCanvas = document.getElementById('waveformChart');

    if (!intentCanvas || !detectionCanvas || !tractionCanvas || !waveformCanvas) return;

    // React dev StrictMode can mount/unmount/mount; avoid double-initializing on the same canvases.
    if (
      chartsRef.current.intent ||
      chartsRef.current.detection ||
      chartsRef.current.traction ||
      chartsRef.current.waveform
    ) {
      return;
    }

    // 1) Intent Chart (Pie)
    const ctxIntent = intentCanvas.getContext('2d');
    chartsRef.current.intent = new Chart(ctxIntent, {
      type: 'pie',
      data: {
        labels: ['Propaganda', 'Clickbait', 'Satire', 'Organic'],
        datasets: [
          {
            data: [45, 30, 15, 10],
            backgroundColor: ['#ef4444', '#f59e0b', '#06b6d4', '#4b5563'],
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
      },
    });

    // 2) Detection Models (Doughnut)
    const ctxDetection = detectionCanvas.getContext('2d');
    chartsRef.current.detection = new Chart(ctxDetection, {
      type: 'doughnut',
      data: {
        labels: ['NLP Classifiers', 'Sentiment Analysis', 'Fact Check API', 'Source Credibility'],
        datasets: [
          {
            data: [40, 30, 20, 10],
            backgroundColor: ['#06b6d4', '#8b5cf6', '#f59e0b', '#10b981'],
            borderWidth: 0,
            cutout: '75%',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
      },
    });

    // 3) Traction (Line)
    const ctxTraction = tractionCanvas.getContext('2d');
    chartsRef.current.traction = new Chart(ctxTraction, {
      type: 'line',
      data: {
        labels: ['0h', '4h', '8h', '12h', '16h', '20h', '24h'],
        datasets: [
          {
            label: 'Engagement Velocity',
            data: [12, 19, 45, 120, 145, 160, 155],
            borderColor: '#f59e0b',
            backgroundColor: 'rgba(245, 158, 11, 0.1)',
            fill: true,
            tension: 0.4,
            pointRadius: 3,
            pointBackgroundColor: '#f59e0b',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { grid: { display: false } },
          y: { display: false },
        },
        plugins: { legend: { display: false } },
      },
    });

    // 4) Waveform (Video Panel)
    const ctxWaveform = waveformCanvas.getContext('2d');
    chartsRef.current.waveform = new Chart(ctxWaveform, {
      type: 'bar',
      data: {
        labels: Array.from({ length: 40 }, (_, i) => i),
        datasets: [
          {
            data: Array.from({ length: 40 }, () => Math.random() * 0.5 + 0.2),
            backgroundColor: (ctx) => {
              const idx = ctx.dataIndex;
              return idx >= 14 && idx <= 18 ? '#ef4444' : '#06b6d4';
            },
            borderRadius: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { x: { display: false }, y: { display: false } },
        plugins: { legend: { display: false } },
      },
    });

    const updateChartsForMode = (mode) => {
      const detectionChart = chartsRef.current.detection;
      const legendContainer = document.getElementById('model-legend');
      if (!detectionChart || !legendContainer) return;

      legendContainer.innerHTML = '';

      if (mode === 'text') {
        detectionChart.data.labels = ['NLP Classifiers', 'Sentiment', 'Fact Check', 'Source Credibility'];
        detectionChart.data.datasets[0].data = [40, 30, 20, 10];

        ['NLP Classifiers (40%)', 'Sentiment (30%)', 'Fact Check (20%)', 'Source (10%)'].forEach((text, i) => {
          const colors = ['bg-neon-cyan', 'bg-neon-violet', 'bg-neon-amber', 'bg-neon-green'];
          legendContainer.innerHTML += `<div class="flex items-center gap-2 text-[10px] text-gray-400"><span class="w-2 h-2 rounded-full ${colors[i]}"></span> ${text}</div>`;
        });
      } else if (mode === 'image') {
        detectionChart.data.labels = ['ELA Analysis', 'Reverse Search', 'Metadata', 'Noise Profile'];
        detectionChart.data.datasets[0].data = [50, 20, 15, 15];

        ['ELA Analysis (50%)', 'Reverse Search (20%)', 'Metadata (15%)', 'Noise Profile (15%)'].forEach((text, i) => {
          const colors = ['bg-neon-cyan', 'bg-neon-violet', 'bg-neon-amber', 'bg-neon-green'];
          legendContainer.innerHTML += `<div class="flex items-center gap-2 text-[10px] text-gray-400"><span class="w-2 h-2 rounded-full ${colors[i]}"></span> ${text}</div>`;
        });
      } else if (mode === 'video') {
        detectionChart.data.labels = ['Frame Consistency', 'Audio Sync', 'Face Landmarks', 'Deepfake Model'];
        detectionChart.data.datasets[0].data = [35, 25, 20, 20];

        ['Frame Consistency (35%)', 'Audio Sync (25%)', 'Face Landmarks (20%)', 'Deepfake Model (20%)'].forEach((text, i) => {
          const colors = ['bg-neon-cyan', 'bg-neon-violet', 'bg-neon-amber', 'bg-neon-green'];
          legendContainer.innerHTML += `<div class="flex items-center gap-2 text-[10px] text-gray-400"><span class="w-2 h-2 rounded-full ${colors[i]}"></span> ${text}</div>`;
        });
      }

      detectionChart.update();
    };

    const switchMode = (mode) => {
      document.querySelectorAll('[id^="tab-"]').forEach((el) => {
        el.classList.remove('tab-active', 'text-neon-cyan');
        el.classList.add('text-gray-400');
      });

      const activeTab = document.getElementById(`tab-${mode}`);
      if (activeTab) {
        activeTab.classList.add('tab-active');
        activeTab.classList.remove('text-gray-400');
      }

      ['text', 'image', 'video'].forEach((m) => {
        const panel = document.getElementById(`panel-${m}`);
        if (!panel) return;
        if (m === mode) panel.classList.remove('opacity-0', 'pointer-events-none');
        else panel.classList.add('opacity-0', 'pointer-events-none');
      });

      updateChartsForMode(mode);
    };

    const toggleChat = () => {
      const panel = document.getElementById('chat-panel');
      if (!panel) return;
      panel.classList.toggle('hidden');
    };

    // Expose for the existing inline `onclick="..."` handlers.
    window.switchMode = switchMode;
    window.toggleChat = toggleChat;

    // Initialize with Text Mode.
    updateChartsForMode('text');

    return () => {
      chartsRef.current.intent?.destroy?.();
      chartsRef.current.detection?.destroy?.();
      chartsRef.current.traction?.destroy?.();
      chartsRef.current.waveform?.destroy?.();

      chartsRef.current.intent = null;
      chartsRef.current.detection = null;
      chartsRef.current.traction = null;
      chartsRef.current.waveform = null;
    };
  }, []);

  return (
    <div className="dashboard-theme dashboard-shell relative">
      <button
        type="button"
        className="absolute left-6 top-4 z-10 text-xs font-medium px-3 py-1 rounded-small border transition-all"
        style={{
          background: 'rgba(255,255,255,0.02)',
          borderColor: 'rgba(255,255,255,0.10)',
          color: '#94a3b8',
        }}
        onClick={() => navigate('/')}
      >
        ← New Analysis
      </button>

      <div dangerouslySetInnerHTML={{ __html: sanitizedHtml }} />
    </div>
  );
}

