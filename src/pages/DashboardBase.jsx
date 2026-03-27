import React, { useEffect, useMemo, useRef } from 'react';

/**
 * Embeds legacy Main Screen HTML, wires Leaflet map, Chart.js, and panel layout tweaks.
 * Charts/map data are demo/hardcoded; replace with `analysisResult` when models are integrated.
 */
import dashboardRaw from '../../Main Screen/index.html?raw';

function stripScriptsFromBody(html) {
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const body = bodyMatch?.[1] ?? '';
  return body.replace(/<script\b[^<]*(?:(?!<\/script>).)*<\/script>/gi, '').replace(/<script\b[^>]*\/?>/gi, '');
}

export function hideModeTabs() {
  ['text', 'image', 'video'].forEach((m) => {
    const tab = document.getElementById(`tab-${m}`);
    if (!tab) return;
    const container = tab.closest('header')?.querySelector('.bg-background-800\\/80');
    if (container) container.style.display = 'none';
  });
}

export function showOnlyPanel(kind) {
  const map = {
    text: 'panel-text',
    image: 'panel-image',
    video: 'panel-video',
  };
  const activeId = map[kind];
  ['panel-text', 'panel-image', 'panel-video'].forEach((id) => {
    const panel = document.getElementById(id);
    if (!panel) return;
    const isActive = id === activeId;
    if (isActive) {
      panel.classList.remove('opacity-0', 'pointer-events-none');
      panel.classList.add('opacity-100');
      panel.style.pointerEvents = '';
    } else {
      panel.classList.add('opacity-0', 'pointer-events-none');
    }
  });
}

export function initLucide() {
  window?.lucide?.createIcons?.();
}

function initPropagationMap() {
  const mapPanelSection = Array.from(document.querySelectorAll('section')).find((s) =>
    s.textContent?.includes('Propagation Map'),
  );
  const mapViewport = mapPanelSection?.querySelector('.map-bg');
  if (!mapViewport) return () => {};

  const nodeData = [
    { id: 'origin', label: 'Origin Upload', platform: 'Local', handle: '@you', posted: 'Now', reach: '—' },
    { id: 'botnet', label: 'Bot Amplifier', platform: 'X', handle: '@BotNet_Alpha', posted: '2m ago', reach: '1.2M' },
    { id: 'news', label: 'Aggregator', platform: 'Web', handle: 'news-example.com', posted: '9m ago', reach: '420k' },
    { id: 'forum', label: 'Forum Thread', platform: 'Forum', handle: 'r/Example', posted: '14m ago', reach: '88k' },
    { id: 'creator', label: 'Creator Repost', platform: 'Video', handle: '@clipcentral', posted: '22m ago', reach: '210k' },
    { id: 'telegram', label: 'Forward Chain', platform: 'Telegram', handle: '@rumour_chain', posted: '1h 08m ago', reach: '140k' },
    { id: 'shorts', label: 'Shorts Clip', platform: 'Short Video', handle: '@clipburst', posted: '1h 20m ago', reach: '310k' },
    { id: 'wire', label: 'Regional Wire', platform: 'News', handle: 'wire.local', posted: '59m ago', reach: '95k' },
  ];

  const edges = [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 4],
    [4, 6],
    [3, 5],
    [2, 7],
  ];

  const basePoints = [
    { lat: -37.81, lng: 144.96 },
    { lat: -33.86, lng: 151.2 },
    { lat: 1.35, lng: 103.82 },
    { lat: 35.68, lng: 139.69 },
    { lat: 51.5, lng: -0.12 },
    { lat: 40.71, lng: -74.0 },
    { lat: 34.05, lng: -118.24 },
    { lat: 48.85, lng: 2.35 },
  ];

  let fullscreenOverlay = null;
  let escListener = null;
  let cleanupFullscreen = null;

  function createMapHost(container, withFullscreenBtn) {
    container.innerHTML = `
      <div class="tl-map-host">
        <div class="tl-leaflet-map" data-tl-leaflet-map="1"></div>
        <div class="tl-map-controls">
          <button class="tl-map-btn" data-tl-zoom-in="1">+</button>
          <button class="tl-map-btn" data-tl-zoom-out="1">−</button>
          ${withFullscreenBtn ? '<button class="tl-map-btn" data-tl-fullscreen="1">⛶</button>' : ''}
        </div>
      </div>
    `;
  }

  function closeFullscreen() {
    if (!fullscreenOverlay) return;
    cleanupFullscreen?.();
    cleanupFullscreen = null;
    if (escListener) {
      window.removeEventListener('keydown', escListener);
      escListener = null;
    }
    fullscreenOverlay.remove();
    fullscreenOverlay = null;
  }

  let cancelled = false;
  let cleanupEmbedded = () => {};

  (async () => {
    const leafletModule = await import('leaflet');
    if (cancelled) return;
    const L = leafletModule.default;

    function mountLeaflet(container, allowFullscreen) {
      createMapHost(container, allowFullscreen);
      const mapEl = container.querySelector('[data-tl-leaflet-map]');
      const map = L.map(mapEl, {
        worldCopyJump: true,
        zoomControl: false,
        attributionControl: false,
        // Min zoom is computed dynamically to fit world for each container size.
        minZoom: 1,
        maxZoom: 8,
      }).setView([-8, 40], 2);

      const tile = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        noWrap: false,
        subdomains: 'abcd',
        maxZoom: 20,
      }).addTo(map);

      // Fit full world as the maximum zoom-out level (no white space).
      const worldBounds = L.latLngBounds(
        L.latLng(-85, -180),
        L.latLng(85, 180),
      );

      const fitWorldMinZoom = () => {
        // Compute the fully zoomed-out world-fit zoom for this container.
        const z = Math.max(1, map.getBoundsZoom(worldBounds, false) - 0.45);
        map.setMinZoom(z);
        // Always default to full-world zoom-out on initial load/resizes.
        map.setView([0, 0], z, { animate: false });
        map.panInsideBounds(worldBounds, { animate: false });
        map.setMaxBounds(worldBounds);
      };

      // Tile color styling is handled in CSS (.tl-leaflet-map .leaflet-tile-pane)
      // to keep a single consistent deep-blue palette.

      const lineLayers = [];
      const edgeArrowLayers = [];
      const markerLayers = [];
      const extraMarkerLayers = [];

      function createNodeIcon(kind = 'normal') {
        const cls = kind === 'origin' ? 'tl-node tl-node-origin' : kind === 'extra' ? 'tl-node tl-node-extra' : 'tl-node';
        return L.divIcon({
          className: '',
          html: `<span class="${cls}"><span class="tl-node-core"></span></span>`,
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        });
      }

      function createArrowIcon() {
        return L.divIcon({
          className: '',
          html: '<span class="tl-edge-arrow">▶</span>',
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        });
      }

      edges.forEach(([a, b]) => {
        const la = basePoints[a];
        const lb = basePoints[b];
        lineLayers.push(
          L.polyline(
            [
              [la.lat, la.lng],
              [lb.lat, lb.lng],
            ],
            {
              color: '#f87171',
              weight: 1.6,
              opacity: 0.75,
              dashArray: '6 8',
              className: 'tl-edge-flow',
            },
          ).addTo(map),
        );

        // Arrow marker near destination to show propagation direction.
        edgeArrowLayers.push(
          L.marker([lb.lat, lb.lng], {
            icon: createArrowIcon(),
            interactive: false,
            keyboard: false,
            zIndexOffset: 100,
          }).addTo(map),
        );
      });

      basePoints.forEach((p, i) => {
        const d = nodeData[i];
        const m = L.marker([p.lat, p.lng], {
          icon: createNodeIcon(i === 0 ? 'origin' : 'normal'),
          keyboard: false,
          riseOnHover: true,
          zIndexOffset: i === 0 ? 600 : 300,
        }).addTo(map);

        m.bindPopup(
          `<div style="font-size:12px;">
            <strong>${d.label}</strong><br/>
            Platform: ${d.platform}<br/>
            Handle: ${d.handle}<br/>
            Posted: ${d.posted}<br/>
            Reach: ${d.reach}
          </div>`,
        );
        markerLayers.push(m);
      });

      // Extra nodes revealed at higher zoom.
      const extraPoints = [
        { lat: -23.55, lng: -46.63 },
        { lat: 19.43, lng: -99.13 },
        { lat: 35.68, lng: 51.38 },
        { lat: 55.75, lng: 37.61 },
      ];
      extraPoints.forEach((p, idx) => {
        const d = nodeData[(idx + 2) % nodeData.length];
        const m = L.marker([p.lat, p.lng], {
          icon: createNodeIcon('extra'),
          keyboard: false,
          riseOnHover: true,
          zIndexOffset: 250,
        });
        m.bindPopup(
          `<div style="font-size:12px;">
            <strong>${d.label}</strong><br/>
            Platform: ${d.platform}<br/>
            Handle: ${d.handle}<br/>
            Posted: ${d.posted}<br/>
            Reach: ${d.reach}
          </div>`,
        );
        extraMarkerLayers.push(m);
      });

      function syncZoomExtras() {
        const z = map.getZoom();
        if (z >= 4) {
          extraMarkerLayers.forEach((m) => {
            if (!map.hasLayer(m)) m.addTo(map);
          });
        } else {
          extraMarkerLayers.forEach((m) => {
            if (map.hasLayer(m)) map.removeLayer(m);
          });
        }
      }
      map.on('zoomend', syncZoomExtras);
      syncZoomExtras();

      const plusBtn = container.querySelector('[data-tl-zoom-in]');
      const minusBtn = container.querySelector('[data-tl-zoom-out]');
      const fullBtn = container.querySelector('[data-tl-fullscreen]');

      const zoomIn = (e) => {
        e?.stopPropagation?.();
        map.zoomIn();
      };
      const zoomOut = (e) => {
        e?.stopPropagation?.();
        map.zoomOut();
      };
      plusBtn?.addEventListener('click', zoomIn);
      minusBtn?.addEventListener('click', zoomOut);

      let toggleFullscreen = () => {};
      if (allowFullscreen && fullBtn) {
        toggleFullscreen = (e) => {
          e?.stopPropagation?.();
          if (fullscreenOverlay) {
            closeFullscreen();
            return;
          }
          fullscreenOverlay = document.createElement('div');
          fullscreenOverlay.className = 'tl-map-fullscreen';
          fullscreenOverlay.innerHTML =
            '<button type="button" class="propagation-fullscreen-close" data-tl-fullscreen-close="1" title="Exit fullscreen">✕</button><div class="tl-map-fullscreen-inner" data-tl-fullscreen-inner="1"></div>';
          document.body.appendChild(fullscreenOverlay);

          const inner = fullscreenOverlay.querySelector('[data-tl-fullscreen-inner]');
          cleanupFullscreen = mountLeaflet(inner, false);
          fullscreenOverlay.querySelector('[data-tl-fullscreen-close]')?.addEventListener('click', closeFullscreen);
          escListener = (ev) => {
            if (ev.key === 'Escape') closeFullscreen();
          };
          window.addEventListener('keydown', escListener);
        };
        fullBtn.addEventListener('click', toggleFullscreen);
      }

      // Force full size calc after panel render.
      setTimeout(() => {
        map.invalidateSize();
        fitWorldMinZoom();
      }, 0);
      map.on('resize', fitWorldMinZoom);

      return () => {
        map.off('resize', fitWorldMinZoom);
        plusBtn?.removeEventListener('click', zoomIn);
        minusBtn?.removeEventListener('click', zoomOut);
        fullBtn?.removeEventListener('click', toggleFullscreen);
        map.off('zoomend', syncZoomExtras);
        tile.remove();
        lineLayers.forEach((l) => l.remove());
        edgeArrowLayers.forEach((a) => a.remove());
        markerLayers.forEach((m) => m.remove());
        extraMarkerLayers.forEach((m) => m.remove());
        map.remove();
      };
    }

    cleanupEmbedded = mountLeaflet(mapViewport, true);
  })();

  return () => {
    cancelled = true;
    cleanupEmbedded?.();
    closeFullscreen();
  };
}

export function initChartsOnce(chartsRef) {
  if (!window?.Chart) return () => {};

  const Chart = window.Chart;
  Chart.defaults.color = '#94a3b8';
  Chart.defaults.font = Chart.defaults.font || {};
  Chart.defaults.font.family = "'Inter', sans-serif";
  Chart.defaults.borderColor = 'rgba(255,255,255,0.05)';

  const intentCanvas = document.getElementById('intentChart');
  const detectionCanvas = document.getElementById('detectionChart');
  const tractionCanvas = document.getElementById('tractionChart');
  const googlePopularityCanvas = document.getElementById('googlePopularityChart');
  const waveformCanvas = document.getElementById('waveformChart');
  const sourceIntentPieCanvas = document.getElementById('sourceIntentPieChart');

  if (!chartsRef.current.intent && intentCanvas) {
    chartsRef.current.intent = new Chart(intentCanvas.getContext('2d'), {
      type: 'pie',
      data: {
        labels: ['Propaganda', 'Clickbait', 'Satire', 'Organic'],
        datasets: [{ data: [45, 30, 15, 10], backgroundColor: ['#ef4444', '#f59e0b', '#06b6d4', '#4b5563'], borderWidth: 0 }],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
    });
  }

  // Keep this guarded block as a no-op fallback for compatibility if a canvas is reintroduced.
  if (!chartsRef.current.sourceIntentPie && sourceIntentPieCanvas) {
    chartsRef.current.sourceIntentPie = null;
  }

  if (!chartsRef.current.detection && detectionCanvas) {
    chartsRef.current.detection = new Chart(detectionCanvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: ['NLP Classifiers', 'Sentiment Analysis', 'Fact Check API', 'Source Credibility'],
        datasets: [{ data: [40, 30, 20, 10], backgroundColor: ['#06b6d4', '#8b5cf6', '#f59e0b', '#10b981'], borderWidth: 0, cutout: '75%' }],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
    });
  }

  if (!chartsRef.current.traction && tractionCanvas) {
    chartsRef.current.traction = new Chart(tractionCanvas.getContext('2d'), {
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
        scales: { x: { grid: { display: false } }, y: { display: false } },
        plugins: { legend: { display: false } },
      },
    });
  }

  if (!chartsRef.current.googlePopularity && googlePopularityCanvas) {
    chartsRef.current.googlePopularity = new Chart(googlePopularityCanvas.getContext('2d'), {
      type: 'line',
      data: {
        labels: ['0h', '4h', '8h', '12h', '16h', '20h', '24h'],
        datasets: [
          {
            label: 'Google Search Popularity',
            data: [8, 18, 36, 62, 74, 69, 58],
            borderColor: '#22d3ee',
            backgroundColor: 'rgba(34, 211, 238, 0.16)',
            fill: true,
            tension: 0.35,
            pointRadius: 2,
            pointBackgroundColor: '#67e8f9',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { grid: { color: 'rgba(148,163,184,0.10)' }, ticks: { color: '#94a3b8', maxTicksLimit: 5 } },
          y: {
            grid: { color: 'rgba(148,163,184,0.10)' },
            ticks: { color: '#94a3b8', callback: (v) => `${v}%`, maxTicksLimit: 4 },
            min: 0,
            max: 100,
          },
        },
        plugins: { legend: { display: false } },
      },
    });
  }

  if (!chartsRef.current.waveform && waveformCanvas) {
    chartsRef.current.waveform = new Chart(waveformCanvas.getContext('2d'), {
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
  }

  return () => {
    chartsRef.current.intent?.destroy?.();
    chartsRef.current.sourceIntentPie?.destroy?.();
    chartsRef.current.detection?.destroy?.();
    chartsRef.current.traction?.destroy?.();
    chartsRef.current.googlePopularity?.destroy?.();
    chartsRef.current.waveform?.destroy?.();
    chartsRef.current.intent = null;
    chartsRef.current.sourceIntentPie = null;
    chartsRef.current.detection = null;
    chartsRef.current.traction = null;
    chartsRef.current.googlePopularity = null;
    chartsRef.current.waveform = null;
  };
}

function tuneTopRowLayoutAndSourceIntentPanel() {
  const grid = document.querySelector('main.grid');
  if (!grid) return;

  const sections = Array.from(grid.querySelectorAll(':scope > section'));
  const authenticity = sections.find((s) => s.textContent?.includes('Authenticity Verdict'));
  const sourceIntent = sections.find((s) => s.textContent?.includes('Source Intent'));
  if (authenticity && sourceIntent && authenticity !== sourceIntent) {
    // Swap order so Source Intent appears left and Authenticity is center.
    grid.insertBefore(sourceIntent, authenticity);
  }

  // Keep political graph and add pie chart beneath it.
  const sourcePanel = Array.from(grid.querySelectorAll('section')).find((s) => s.textContent?.includes('Source Intent'));
  if (!sourcePanel) return;
  if (sourcePanel.querySelector('[data-source-intent-bars="1"]')) return;

  sourcePanel.innerHTML = `
    <h2 class="font-heading text-sm text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
      <i data-lucide="compass" class="w-4 h-4 text-neon-violet"></i> Source Intent & Bias
    </h2>
    <div class="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
      <div class="relative flex-1 min-h-0 bg-background-800/50 rounded border border-white/10 p-2 overflow-hidden">
        <div class="absolute inset-0 flex items-center justify-center opacity-20 pointer-events-none">
          <div class="w-full h-[1px] bg-gray-400"></div>
          <div class="h-full w-[1px] bg-gray-400 absolute"></div>
        </div>
        <span class="absolute top-2 left-1/2 -translate-x-1/2 text-[8px] text-gray-500 uppercase">Authoritarian</span>
        <span class="absolute bottom-2 left-1/2 -translate-x-1/2 text-[8px] text-gray-500 uppercase">Libertarian</span>
        <span class="absolute left-2 top-1/2 -translate-y-1/2 text-[8px] text-gray-500 uppercase -rotate-90">Left</span>
        <span class="absolute right-2 top-1/2 -translate-y-1/2 text-[8px] text-gray-500 uppercase rotate-90">Right</span>
        <div class="absolute top-[35%] right-[30%] w-3 h-3 bg-neon-violet rounded-full shadow-[0_0_10px_rgba(139,92,246,0.8)] z-10 ring-2 ring-white/20">
          <div class="absolute -top-6 left-1/2 -translate-x-1/2 bg-background-900 text-[9px] px-1.5 py-0.5 rounded border border-neon-violet/30 text-neon-violet whitespace-nowrap">
            Right-Auth Lean
          </div>
        </div>
      </div>

      <div data-source-intent-bars="1" class="flex-1 min-h-0 bg-background-800/50 rounded border border-white/10 p-3 flex items-center">
        <div class="w-full space-y-2 text-[10px]">
          <div class="grid grid-cols-[72px_1fr_38px] items-center gap-2">
            <span class="text-gray-300 uppercase tracking-wider">Satire</span>
            <div class="h-2 rounded-full bg-slate-700/50 overflow-hidden">
              <div class="h-full rounded-full bg-cyan-400/90" style="width: 16%;"></div>
            </div>
            <span class="text-right text-cyan-300">16%</span>
          </div>
          <div class="grid grid-cols-[72px_1fr_38px] items-center gap-2">
            <span class="text-gray-300 uppercase tracking-wider">Clickbait</span>
            <div class="h-2 rounded-full bg-slate-700/50 overflow-hidden">
              <div class="h-full rounded-full bg-amber-400/90" style="width: 33%;"></div>
            </div>
            <span class="text-right text-amber-300">33%</span>
          </div>
          <div class="grid grid-cols-[72px_1fr_38px] items-center gap-2">
            <span class="text-gray-300 uppercase tracking-wider">Propaganda</span>
            <div class="h-2 rounded-full bg-slate-700/50 overflow-hidden">
              <div class="h-full rounded-full bg-red-400/90" style="width: 41%;"></div>
            </div>
            <span class="text-right text-red-300">41%</span>
          </div>
          <div class="grid grid-cols-[72px_1fr_38px] items-center gap-2">
            <span class="text-gray-300 uppercase tracking-wider">Organic</span>
            <div class="h-2 rounded-full bg-slate-700/50 overflow-hidden">
              <div class="h-full rounded-full bg-slate-400/90" style="width: 10%;"></div>
            </div>
            <span class="text-right text-slate-300">10%</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function tuneHeaderLayout() {
  const header = document.querySelector('header');
  if (!header) return;
  if (header.querySelector('[data-tl-header-patched="1"]')) return;

  const leftZone = header.querySelector(':scope > div:first-child');
  const rightZone = header.querySelector(':scope > div:last-child');
  if (!leftZone || !rightZone) return;

  leftZone.innerHTML = `
    <button type="button" data-tl-header-patched="1" class="text-xs font-medium px-3 py-1 rounded border transition-all"
      style="background: rgba(255,255,255,0.02); border-color: rgba(255,255,255,0.10); color: #94a3b8;">
      ← New Analysis
    </button>
  `;

  const centerBrand = document.createElement('div');
  centerBrand.className = 'absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 pointer-events-none';
  centerBrand.innerHTML = `
    <div class="flex items-center gap-2">
      <div class="w-8 h-8 rounded bg-gradient-to-br from-neon-cyan to-neon-violet flex items-center justify-center shadow-neon-cyan/40">
        <i data-lucide="eye" class="text-white w-4 h-4"></i>
      </div>
      <div class="leading-none text-center">
        <span class="font-heading text-lg font-bold tracking-wider text-white block">TRUTHLENS</span>
      </div>
    </div>
  `;
  header.appendChild(centerBrand);

  const profileImg = rightZone.querySelector('img');
  if (profileImg) {
    profileImg.setAttribute('src', 'https://ui-avatars.com/api/?name=Anonymous&background=1f2937&color=e5e7eb&bold=true');
    profileImg.setAttribute('alt', 'Anonymous User');
  }

  const backBtn = leftZone.querySelector('[data-tl-header-patched="1"]');
  backBtn?.addEventListener('click', () => {
    window.location.href = '/';
  });
}

function tuneDetectionPanelLayout() {
  const grid = document.querySelector('main.grid');
  if (!grid) return;
  const detectionPanel = Array.from(grid.querySelectorAll('section')).find((s) => s.textContent?.includes('Detection Models'));
  if (!detectionPanel) return;
  if (detectionPanel.querySelector('[data-tl-detection-layout="1"]')) return;

  detectionPanel.innerHTML = `
    <div data-tl-detection-layout="1" class="h-full flex flex-col">
      <div class="flex justify-between items-start mb-2">
        <h2 class="font-heading text-sm text-gray-400 uppercase tracking-wider flex items-center gap-2">
          <i data-lucide="layers" class="w-4 h-4 text-neon-cyan"></i> Detection Models
        </h2>
        <button class="text-[10px] text-neon-cyan hover:text-white transition-colors border border-neon-cyan/30 px-2 py-0.5 rounded hover:bg-neon-cyan/10">View Logs</button>
      </div>
      <div class="flex-1 min-h-0 grid grid-cols-[45%_55%] gap-3">
        <div class="relative min-h-[180px]">
          <canvas id="detectionChart"></canvas>
          <div class="absolute inset-0 pointer-events-none flex items-center justify-center flex-col">
            <span class="text-2xl font-bold text-white font-heading">5</span>
            <span class="text-[10px] text-gray-400 uppercase tracking-wider">Active Models</span>
          </div>
        </div>
        <div id="model-legend" class="h-full overflow-y-auto pr-1 space-y-2">
          <div class="text-[10px] text-gray-500">Model details appear here.</div>
        </div>
      </div>
    </div>
  `;
}

function tuneTractionPanelLayout() {
  const grid = document.querySelector('main.grid');
  if (!grid) return;
  const tractionPanel = Array.from(grid.querySelectorAll('section')).find((s) => s.textContent?.includes('Traction Analysis'));
  if (!tractionPanel) return;
  if (tractionPanel.querySelector('[data-tl-traction-layout="1"]')) return;

  tractionPanel.innerHTML = `
    <div data-tl-traction-layout="1" class="h-full flex flex-col">
      <h2 class="font-heading text-sm text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
        <i data-lucide="trending-up" class="w-4 h-4 text-neon-amber"></i> Traction Analysis
      </h2>
      <div class="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
        <div class="bg-background-800/50 border border-white/10 rounded p-2 shrink-0">
          <div class="space-y-1.5 text-[10px]">
            <div class="grid grid-cols-[62px_1fr_34px] items-center gap-2">
              <span class="text-gray-300 uppercase tracking-wider">Instagram</span>
              <div class="h-1.5 rounded-full bg-slate-700/50 overflow-hidden"><div class="h-full rounded-full bg-pink-400/90" style="width: 34%;"></div></div>
              <span class="text-right text-pink-300">34%</span>
            </div>
            <div class="grid grid-cols-[62px_1fr_34px] items-center gap-2">
              <span class="text-gray-300 uppercase tracking-wider">Twitter</span>
              <div class="h-1.5 rounded-full bg-slate-700/50 overflow-hidden"><div class="h-full rounded-full bg-cyan-400/90" style="width: 28%;"></div></div>
              <span class="text-right text-cyan-300">28%</span>
            </div>
            <div class="grid grid-cols-[62px_1fr_34px] items-center gap-2">
              <span class="text-gray-300 uppercase tracking-wider">YouTube</span>
              <div class="h-1.5 rounded-full bg-slate-700/50 overflow-hidden"><div class="h-full rounded-full bg-red-400/90" style="width: 24%;"></div></div>
              <span class="text-right text-red-300">24%</span>
            </div>
            <div class="grid grid-cols-[62px_1fr_34px] items-center gap-2">
              <span class="text-gray-300 uppercase tracking-wider">Other</span>
              <div class="h-1.5 rounded-full bg-slate-700/50 overflow-hidden"><div class="h-full rounded-full bg-slate-400/90" style="width: 14%;"></div></div>
              <span class="text-right text-slate-300">14%</span>
            </div>
          </div>
        </div>
        <div class="bg-background-800/50 border border-white/10 rounded p-2 flex-1 min-h-0">
          <div class="text-[10px] uppercase tracking-wider text-gray-400 mb-1">Source Traction Over Time</div>
          <div class="h-[72px]">
            <canvas id="tractionChart"></canvas>
          </div>
        </div>
        <div class="bg-background-800/50 border border-white/10 rounded p-2 flex-1 min-h-0">
          <div class="text-[10px] uppercase tracking-wider text-gray-400 mb-1">Google Search Popularity</div>
          <div class="h-[72px]">
            <canvas id="googlePopularityChart"></canvas>
          </div>
        </div>
      </div>
    </div>
  `;
}

export default function DashboardBase({ children, onReady }) {
  const chartsRef = useRef({ intent: null, sourceIntentPie: null, detection: null, traction: null, googlePopularity: null, waveform: null });
  const sanitizedHtml = useMemo(() => stripScriptsFromBody(dashboardRaw), []);

  useEffect(() => {
    initLucide();
    tuneHeaderLayout();
    tuneTopRowLayoutAndSourceIntentPanel();
    tuneDetectionPanelLayout();
    tuneTractionPanelLayout();
    const cleanupCharts = initChartsOnce(chartsRef);
    const cleanupMap = initPropagationMap();
    onReady?.();
    return () => {
      cleanupMap?.();
      cleanupCharts?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="dashboard-theme dashboard-shell relative">
      <div dangerouslySetInnerHTML={{ __html: sanitizedHtml }} />
      {children}
    </div>
  );
}

