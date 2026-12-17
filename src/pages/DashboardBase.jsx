import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

/**
 * Embeds legacy Main Screen HTML, wires Leaflet map, Chart.js, and panel layout tweaks.
 * Charts/map data are demo/hardcoded; replace with `analysisResult` when models are integrated.
 */
import dashboardRaw from '../../Main Screen/index.html?raw';
import MediaInput from '../components/MediaInput.jsx';
import { isPrototypeDemo } from '../config/truthlensMode.js';
import { useAnalysis } from '../context/AnalysisContext.jsx';
import { detectMediaType } from '../utils/detectMediaType.js';
import {
  humanizeApmmFlag,
  buildApmmAnalysisSummaryHtml,
  buildApmmDetailsSectionHtml,
  buildFileContainerMetadataHtml,
} from '../utils/apmmNarrative.js';
import { restoreDomTypewriterProse, startDomTypewriter } from '../utils/domTypewriter.js';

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

export function setNewAnalysisButtonVisible(visible) {
  const btn = document.querySelector('[data-tl-new-analysis-btn="1"]');
  if (!btn) return;
  btn.style.display = visible ? '' : 'none';
}

// Always open the New Analysis overlay when clicking the header button (event delegation).
function installNewAnalysisDelegate(open) {
  const handler = (e) => {
    const btn = e.target?.closest?.('[data-tl-new-analysis-btn="1"]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    open();
  };
  document.addEventListener('pointerdown', handler, true);
  return () => {
    document.removeEventListener('pointerdown', handler, true);
  };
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
  // Scanline pseudo-layer reads as a “filter” over the signal panel; remove for video mode.
  if (kind === 'video') {
    document.getElementById('panel-video')?.classList.remove('scanline');
  }
}

export function initLucide() {
  window?.lucide?.createIcons?.();
}

/**
 * @typedef {{
 *   nodes: Array<{ id: string; lat: number; lng: number; title: string; popupHtml?: string; kind?: 'origin' | 'normal' }>;
 *   edges?: Array<{ from: string; to: string }>;
 *   heat?: Array<{ lat: number; lng: number; reach: number; activity: 'Extreme' | 'High' | 'Moderate' }>;
 * }} TLPropagationDataset
 */

function tlActivityMultiplier(activity) {
  if (activity === 'Extreme') return 1.25;
  if (activity === 'High') return 1.1;
  return 1.0;
}

function tlActivityColor(activity) {
  if (activity === 'Extreme') return '#ef4444';
  if (activity === 'High') return '#f59e0b';
  return '#06b6d4';
}

function createMapHost(container) {
  container.innerHTML = `
      <div class="tl-map-host">
        <div class="tl-leaflet-map" data-tl-leaflet-map="1"></div>
        <div class="tl-map-controls">
          <button type="button" class="tl-map-btn" data-tl-zoom-in="1">+</button>
          <button type="button" class="tl-map-btn" data-tl-zoom-out="1">−</button>
        </div>
      </div>
    `;
}

export function buildDefaultPropagationDataset() {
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

  const nodes = basePoints.map((p, i) => {
    const d = nodeData[i];
    return {
      id: d.id,
      lat: p.lat,
      lng: p.lng,
      title: d.label,
      kind: i === 0 ? 'origin' : 'normal',
      popupHtml: `<div style="font-size:12px;">
            <strong>${d.label}</strong><br/>
            Platform: ${d.platform}<br/>
            Handle: ${d.handle}<br/>
            Posted: ${d.posted}<br/>
            Reach: ${d.reach}
          </div>`,
    };
  });

  const idByIndex = nodes.map((n) => n.id);
  return /** @type {TLPropagationDataset} */ ({
    nodes,
    edges: edges.map(([a, b]) => ({ from: idByIndex[a], to: idByIndex[b] })),
  });
}

export function mountLeafletPropagationMap(container, dataset) {
  if (!container) return () => {};
  // Dispose any existing mount.
  try {
    container.__tlPropagationCleanup?.();
  } catch {
    /* ignore */
  }

  let cancelled = false;
  let cleanupEmbedded = () => {};

  (async () => {
    const leafletModule = await import('leaflet');
    if (cancelled) return;
    const L = leafletModule.default;

    function createNodeIcon(kind = 'normal') {
      const cls = kind === 'origin' ? 'tl-node tl-node-origin' : 'tl-node';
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

    function mountLeaflet() {
      createMapHost(container);
      const mapEl = container.querySelector('[data-tl-leaflet-map]');
      const map = L.map(mapEl, {
        worldCopyJump: true,
        zoomControl: false,
        attributionControl: false,
        minZoom: 1,
        maxZoom: 8,
      }).setView([-8, 40], 2);

      mapEl.__tlLeafletMap = map;
      mapEl.__tlLeaflet = L;

      const tile = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        {
          noWrap: false,
          maxZoom: 16,
          attribution: 'Tiles &copy; Esri',
        },
      ).addTo(map);

      const worldBounds = L.latLngBounds(L.latLng(-85, -180), L.latLng(85, 180));
      const fitWorldMinZoom = () => {
        const z = Math.max(1, map.getBoundsZoom(worldBounds, false) - 0.45);
        map.setMinZoom(z);
        map.setView([0, 0], z, { animate: false });
        map.panInsideBounds(worldBounds, { animate: false });
        map.setMaxBounds(worldBounds);
      };

      const lineLayers = [];
      const edgeArrowLayers = [];
      const markerLayers = [];
      const heatLayers = [];

      const nodes = dataset?.nodes || [];
      const byId = new Map(nodes.map((n) => [n.id, n]));

      // Heat layer (plugin-free): translucent circles sized by reach + activity.
      if (Array.isArray(dataset?.heat) && dataset.heat.length) {
        const maxReach = Math.max(1, ...dataset.heat.map((h) => Number(h.reach) || 0));
        dataset.heat.forEach((h) => {
          const reach = Math.max(0, Number(h.reach) || 0);
          const base = Math.log10(reach + 10) / Math.log10(maxReach + 10);
          const eff = Math.min(1, Math.max(0, base * tlActivityMultiplier(h.activity)));
          const radiusM = 220000 + eff * 980000; // ~220km–1200km
          const fillOpacity = 0.10 + eff * 0.30;
          const color = tlActivityColor(h.activity);
          heatLayers.push(
            L.circle([h.lat, h.lng], {
              radius: radiusM,
              color,
              opacity: 0.35,
              weight: 1,
              fillColor: color,
              fillOpacity,
              interactive: false,
              className: 'tl-propagation-heat',
            }).addTo(map),
          );
        });
      }

      // Edges.
      (dataset?.edges || []).forEach((e) => {
        const a = byId.get(e.from);
        const b = byId.get(e.to);
        if (!a || !b) return;
        lineLayers.push(
          L.polyline(
            [
              [a.lat, a.lng],
              [b.lat, b.lng],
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
        edgeArrowLayers.push(
          L.marker([b.lat, b.lng], {
            icon: createArrowIcon(),
            interactive: false,
            keyboard: false,
            zIndexOffset: 100,
          }).addTo(map),
        );
      });

      // Markers.
      nodes.forEach((n) => {
        const m = L.marker([n.lat, n.lng], {
          icon: createNodeIcon(n.kind === 'origin' ? 'origin' : 'normal'),
          keyboard: false,
          riseOnHover: true,
          zIndexOffset: n.kind === 'origin' ? 800 : 350,
        }).addTo(map);
        if (n.popupHtml) m.bindPopup(n.popupHtml);
        markerLayers.push(m);
      });

      const plusBtn = container.querySelector('[data-tl-zoom-in]');
      const minusBtn = container.querySelector('[data-tl-zoom-out]');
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

      setTimeout(() => {
        map.invalidateSize();
        fitWorldMinZoom();
      }, 0);
      map.on('resize', fitWorldMinZoom);

      return () => {
        map.off('resize', fitWorldMinZoom);
        plusBtn?.removeEventListener('click', zoomIn);
        minusBtn?.removeEventListener('click', zoomOut);
        tile.remove();
        heatLayers.forEach((l) => l.remove());
        lineLayers.forEach((l) => l.remove());
        edgeArrowLayers.forEach((a) => a.remove());
        markerLayers.forEach((m) => m.remove());
        delete mapEl.__tlLeafletMap;
        delete mapEl.__tlLeaflet;
        map.remove();
      };
    }

    cleanupEmbedded = mountLeaflet();
  })();

  const cleanup = () => {
    cancelled = true;
    cleanupEmbedded?.();
  };
  container.__tlPropagationCleanup = cleanup;
  return cleanup;
}

function loadGoogleMaps(apiKey) {
  if (!apiKey) return Promise.reject(new Error('Missing Google Maps API key'));
  if (window.google?.maps?.Map && window.google?.maps?.visualization?.HeatmapLayer) {
    return Promise.resolve(window.google);
  }
  if (window.__tlGmapsPromise) return window.__tlGmapsPromise;

  window.__tlGmapsPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-tl-gmaps="1"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google));
      existing.addEventListener('error', () => reject(new Error('Google Maps script failed to load')));
      return;
    }
    const s = document.createElement('script');
    s.async = true;
    s.defer = true;
    s.dataset.tlGmaps = '1';
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&libraries=visualization`;
    s.onload = () => resolve(window.google);
    s.onerror = () => reject(new Error('Google Maps script failed to load'));
    document.head.appendChild(s);
  });

  return window.__tlGmapsPromise;
}

function installLiveGooglePropagationMap(mapViewport) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  mapViewport.querySelector('[data-tl-gmaps-error="1"]')?.remove();
  const errorBanner = document.createElement('div');
  errorBanner.dataset.tlGmapsError = '1';
  errorBanner.className =
    'absolute inset-x-3 bottom-3 z-[70] rounded border border-white/10 bg-background-900/85 backdrop-blur px-3 py-2 text-[10px] text-gray-300';
  errorBanner.style.display = 'none';
  mapViewport.appendChild(errorBanner);

  if (!apiKey) {
    errorBanner.style.display = '';
    errorBanner.innerHTML =
      '<div class="text-gray-400 uppercase tracking-wider mb-0.5">Google Maps</div>' +
      '<div><strong>Missing <code>VITE_GOOGLE_MAPS_API_KEY</code></strong>. Add it to <code>.env.local</code>, then restart <code>npm run dev</code>.</div>';
    return () => errorBanner.remove();
  }

  mapViewport.innerHTML = '<div data-tl-gmaps-host="1" style="position:absolute; inset:0;"></div>';
  const host = mapViewport.querySelector('[data-tl-gmaps-host="1"]');
  if (!host) return () => {};

  // Hardcoded “nice heatmap” placeholder (LIVE only). Replace later with real API-driven propagation.
  const nodes = [
    { id: 'origin', title: 'Origin Upload', lat: -27.4698, lng: 153.0251, kind: 'origin' },
    { id: 'telegram', title: 'Telegram', lat: 55.7558, lng: 37.6173, kind: 'normal' },
    { id: 'x', title: 'X / Twitter', lat: 40.7128, lng: -74.006, kind: 'normal' },
    { id: 'tiktok', title: 'TikTok', lat: 1.3521, lng: 103.8198, kind: 'normal' },
  ];
  const heat = [
    { lat: -27.4698, lng: 153.0251, reach: 120000, activity: 'Moderate' },
    { lat: 55.7558, lng: 37.6173, reach: 920000, activity: 'Extreme' },
    { lat: 40.7128, lng: -74.006, reach: 380000, activity: 'High' },
    { lat: 1.3521, lng: 103.8198, reach: 250000, activity: 'High' },
  ];

  let cancelled = false;
  let map = null;
  let heatmap = null;
  let markers = [];
  let infoWindow = null;

  const cleanup = () => {
    cancelled = true;
    try {
      heatmap?.setMap?.(null);
    } catch {
      /* ignore */
    }
    try {
      markers.forEach((m) => m.setMap?.(null));
    } catch {
      /* ignore */
    }
    markers = [];
    heatmap = null;
    infoWindow = null;
    map = null;
    try {
      delete host.__tlGoogleMap;
      delete host.__tlGoogleBounds;
    } catch {
      /* ignore */
    }
    try {
      errorBanner.remove();
    } catch {
      /* ignore */
    }
  };

  void loadGoogleMaps(apiKey)
    .then((google) => {
      if (cancelled) return;

      map = new google.maps.Map(host, {
        center: { lat: nodes[0].lat, lng: nodes[0].lng },
        zoom: 2,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        restriction: {
          latLngBounds: { north: 85, south: -85, west: -180, east: 180 },
          strictBounds: true,
        },
        styles: [
          { elementType: 'geometry', stylers: [{ color: '#0b1020' }] },
          { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
          { elementType: 'labels.text.stroke', stylers: [{ color: '#0b1020' }] },
          { featureType: 'poi', stylers: [{ visibility: 'off' }] },
          { featureType: 'road', stylers: [{ visibility: 'off' }] },
          { featureType: 'transit', stylers: [{ visibility: 'off' }] },
          { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#061427' }] },
        ],
      });
      host.__tlGoogleMap = map;

      infoWindow = new google.maps.InfoWindow({ maxWidth: 320 });

      const svgPinDataUri = (fill, stroke) => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="48" viewBox="0 0 36 48">
          <path d="M18 47s14-18.2 14-29.1C32 8.1 25.7 2 18 2S4 8.1 4 17.9C4 28.8 18 47 18 47z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
          <circle cx="18" cy="18" r="6" fill="rgba(255,255,255,0.92)"/>
        </svg>`;
        return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
      };
      const originIcon = {
        url: svgPinDataUri('#ef4444', 'rgba(15,23,42,0.25)'),
        scaledSize: new google.maps.Size(34, 46),
        anchor: new google.maps.Point(17, 46),
      };
      const normalIcon = {
        url: svgPinDataUri('#0ea5e9', 'rgba(15,23,42,0.25)'),
        scaledSize: new google.maps.Size(28, 38),
        anchor: new google.maps.Point(14, 38),
      };

      markers = nodes.map((n) => {
        const m = new google.maps.Marker({
          position: { lat: n.lat, lng: n.lng },
          map,
          title: n.title,
          icon: n.kind === 'origin' ? originIcon : normalIcon,
        });
        m.addListener('click', () => {
          if (!infoWindow) return;
          infoWindow.setContent(
            `<div style="font-size:12px; line-height:1.35;">
              <div style="font-weight:800; color:#0f172a;">${n.title}</div>
              <div style="color:#334155; font-size:11px; margin-top:2px;">Hardcoded placeholder (Phase 2)</div>
            </div>`,
          );
          infoWindow.open({ map, anchor: m });
        });
        return m;
      });

      const maxReach = Math.max(1, ...heat.map((h) => Number(h.reach) || 0));
      const points = heat.map((h) => {
        const w = (Number(h.reach) || 0) / maxReach;
        return { location: new google.maps.LatLng(h.lat, h.lng), weight: Math.max(1, w * 100) };
      });

      heatmap = new google.maps.visualization.HeatmapLayer({
        data: points,
        dissipating: true,
        radius: 55,
        opacity: 0.65,
        gradient: [
          'rgba(0, 0, 255, 0.0)',
          'rgba(0,  0, 255, 1.0)',
          'rgba(0, 255, 255, 1.0)',
          'rgba(255, 255, 0, 1.0)',
          'rgba(255, 0, 0, 1.0)',
        ],
      });
      heatmap.setMap(map);

      const bounds = new google.maps.LatLngBounds();
      nodes.forEach((n) => bounds.extend({ lat: n.lat, lng: n.lng }));
      map.fitBounds(bounds, 60);
      // Default to a global view; users can zoom in as desired.
      try {
        map.setCenter({ lat: 15, lng: 0 });
        map.setZoom(1);
      } catch {
        /* ignore */
      }
      host.__tlGoogleBounds = bounds;
    })
    .catch((err) => {
      errorBanner.style.display = '';
      const msg = String(err?.message || err || 'Unknown error');
      errorBanner.innerHTML =
        `<div class="text-gray-400 uppercase tracking-wider mb-0.5">Google Maps</div>` +
        `<div><strong>Failed to load</strong>. ${msg}</div>`;
    });

  return () => cleanup();
}

function initPropagationMap({ empty } = {}) {
  const mapPanelSection = Array.from(document.querySelectorAll('section')).find((s) =>
    s.textContent?.includes('Propagation Map'),
  );
  const mapViewport = mapPanelSection?.querySelector('.map-bg');
  if (!mapViewport) return () => {};
  if (isPrototypeDemo) {
    const dataset = empty ? { nodes: [], edges: [], heat: [] } : buildDefaultPropagationDataset();
    return mountLeafletPropagationMap(mapViewport, dataset);
  }
  return installLiveGooglePropagationMap(mapViewport);
}

/**
 * @param {React.MutableRefObject<Record<string, unknown>>} chartsRef
 * @param {{ empty?: boolean }} [options] — empty: start charts blank for staged “all at once” video fill
 */
export function initChartsOnce(chartsRef, options = {}) {
  if (!window?.Chart) return () => {};

  const Chart = window.Chart;
  const empty = !!options.empty;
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

  const last24hLabels = (() => {
    const end = new Date();
    end.setMinutes(0, 0, 0); // align to the top of the current hour
    const start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
    const fmtDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
    const fmtTime = new Intl.DateTimeFormat(undefined, { hour: 'numeric' });
    const labels = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(start.getTime() + i * 4 * 60 * 60 * 1000);
      labels.push(i === 0 ? `${fmtDate.format(d)} ${fmtTime.format(d)}` : fmtTime.format(d));
    }
    return labels;
  })();

  const intentData = empty
    ? { labels: ['Propaganda', 'Clickbait', 'Satire', 'Organic'], datasets: [{ data: [0, 0, 0, 0], backgroundColor: ['#334155', '#334155', '#334155', '#334155'], borderWidth: 0 }] }
    : {
        labels: ['Propaganda', 'Clickbait', 'Satire', 'Organic'],
        datasets: [{ data: [45, 30, 15, 10], backgroundColor: ['#ef4444', '#f59e0b', '#06b6d4', '#4b5563'], borderWidth: 0 }],
      };

  if (!chartsRef.current.intent && intentCanvas) {
    chartsRef.current.intent = new Chart(intentCanvas.getContext('2d'), {
      type: 'pie',
      data: intentData,
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
    });
  }

  // Keep this guarded block as a no-op fallback for compatibility if a canvas is reintroduced.
  if (!chartsRef.current.sourceIntentPie && sourceIntentPieCanvas) {
    chartsRef.current.sourceIntentPie = null;
  }

  const detectionData = empty
    ? {
        labels: ['NLP Classifiers', 'Sentiment Analysis', 'Fact Check API', 'Source Credibility'],
        datasets: [{ data: [0, 0, 0, 0], backgroundColor: ['#334155', '#334155', '#334155', '#334155'], borderWidth: 0, cutout: '75%' }],
      }
    : {
        labels: ['NLP Classifiers', 'Sentiment Analysis', 'Fact Check API', 'Source Credibility'],
        datasets: [{ data: [40, 30, 20, 10], backgroundColor: ['#06b6d4', '#8b5cf6', '#f59e0b', '#10b981'], borderWidth: 0, cutout: '75%' }],
      };

  if (!chartsRef.current.detection && detectionCanvas) {
    chartsRef.current.detection = new Chart(detectionCanvas.getContext('2d'), {
      type: 'doughnut',
      data: detectionData,
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
    });
  }

  const tractionLineData = empty ? [0, 0, 0, 0, 0, 0, 0] : [12, 19, 45, 120, 145, 160, 155];
  if (!chartsRef.current.traction && tractionCanvas) {
    chartsRef.current.traction = new Chart(tractionCanvas.getContext('2d'), {
      type: 'line',
      data: {
        labels: last24hLabels,
        datasets: [
          {
            label: 'Engagement Velocity',
            data: tractionLineData,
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
          x: {
            grid: { display: false },
            ticks: { color: '#94a3b8', autoSkip: true, maxTicksLimit: 7, maxRotation: 0 },
          },
          y: { display: false },
        },
        plugins: { legend: { display: false } },
      },
    });
  }

  const googleLineData = empty ? [0, 0, 0, 0, 0, 0, 0] : [8, 18, 36, 62, 74, 69, 58];
  if (!chartsRef.current.googlePopularity && googlePopularityCanvas) {
    chartsRef.current.googlePopularity = new Chart(googlePopularityCanvas.getContext('2d'), {
      type: 'line',
      data: {
        labels: last24hLabels,
        datasets: [
          {
            label: 'Google Search Popularity',
            data: googleLineData,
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
          x: {
            grid: { color: 'rgba(148,163,184,0.10)' },
            ticks: { color: '#94a3b8', autoSkip: true, maxTicksLimit: 7, maxRotation: 0 },
          },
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
    const barCount = 40;
    const flaggedStart = 14;
    const flaggedEnd = 18;
    const envelope = Array.from({ length: barCount }, (_, i) => {
      if (empty) return 0.04;
      const t = i / (barCount - 1);
      const baseline = 0.22 + Math.sin(t * Math.PI) * 0.18;
      const inFlag = i >= flaggedStart && i <= flaggedEnd;
      const spike = inFlag ? 0.42 + (1 - Math.abs(i - 16) / 2) * 0.28 : 0;
      return Math.min(0.98, baseline + spike);
    });
    chartsRef.current.waveform = new Chart(waveformCanvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: Array.from({ length: barCount }, (_, i) => `${Math.round((i / (barCount - 1)) * 12)}s`),
        datasets: [
          {
            data: envelope,
            backgroundColor: (ctx) => {
              const idx = ctx.dataIndex;
              return idx >= flaggedStart && idx <= flaggedEnd ? 'rgba(239, 68, 68, 0.82)' : 'rgba(6, 182, 212, 0.55)';
            },
            hoverBackgroundColor: (ctx) => {
              const idx = ctx.dataIndex;
              return idx >= flaggedStart && idx <= flaggedEnd ? '#f87171' : '#22d3ee';
            },
            borderRadius: { topLeft: 3, topRight: 3, bottomLeft: 0, bottomRight: 0 },
            borderSkipped: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            display: true,
            grid: { display: false },
            ticks: {
              color: '#64748b',
              maxRotation: 0,
              autoSkip: true,
              maxTicksLimit: 6,
              font: { size: 9 },
            },
          },
          y: {
            display: true,
            min: 0,
            max: 1,
            grid: { color: 'rgba(148,163,184,0.08)' },
            ticks: {
              color: '#64748b',
              maxTicksLimit: 4,
              font: { size: 9 },
              callback: (v) => (v === 0 ? '0' : v === 1 ? '1' : ''),
            },
            title: { display: true, text: 'Rel. energy', color: '#64748b', font: { size: 9 } },
          },
        },
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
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
    <div data-tl-source-intent-scroll="1" class="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
      <div data-tl-source-intent-compass="1" class="relative flex-1 min-h-[200px] bg-background-800/50 rounded border border-white/10 p-2 overflow-hidden">
        <div class="absolute inset-0 flex items-center justify-center opacity-20 pointer-events-none">
          <div class="w-full h-[1px] bg-gray-400"></div>
          <div class="h-full w-[1px] bg-gray-400 absolute"></div>
        </div>
        <span class="absolute top-2 left-1/2 -translate-x-1/2 text-[8px] text-gray-500 uppercase">Authoritarian</span>
        <span class="absolute bottom-2 left-1/2 -translate-x-1/2 text-[8px] text-gray-500 uppercase">Libertarian</span>
        <span class="absolute left-2 top-1/2 -translate-y-1/2 text-[8px] text-gray-500 uppercase -rotate-90">Left</span>
        <span class="absolute right-2 top-1/2 -translate-y-1/2 text-[8px] text-gray-500 uppercase rotate-90">Right</span>
        <div class="absolute top-[10%] right-[8%] w-3 h-3 bg-neon-violet rounded-full shadow-[0_0_10px_rgba(139,92,246,0.8)] z-10 ring-2 ring-white/20">
          <div class="absolute -top-6 left-1/2 -translate-x-1/2 bg-background-900 text-[9px] px-1.5 py-0.5 rounded border border-neon-violet/30 text-neon-violet whitespace-nowrap">
            Authoritarian Right
          </div>
        </div>
      </div>

      <div data-tl-source-intent-justification="political" class="hidden rounded border border-white/10 bg-background-900/55 px-3 py-2 text-[11px] text-gray-300 leading-snug">
        <div class="text-[10px] text-gray-400 uppercase tracking-wider mb-1">Justification</div>
        <div data-tl-typewriter-prose="1">
          The reasoning is well supported by research. The deepfake had a dual objective — to undermine the morale of Ukrainian society and its military, and to persuade the international community of Ukraine's impending defeat. Oxford Academic That is a textbook authoritarian-right operation: nationalist military goals executed through top-down information control. It was described as the first deepfake used in an intentional and broadly deceptive way Euronews — meaning this was not accidental, opportunistic, or grassroots. It was a deliberate, coordinated state-level act.
        </div>
      </div>

      <div data-source-intent-bars="1" class="shrink-0 bg-background-800/50 rounded border border-white/10 p-3 flex items-center">
        <div class="w-full space-y-2 text-[10px]">
          <div data-tl-source-intent-row="0" class="grid grid-cols-[72px_1fr_38px] items-center gap-2">
            <span data-tl-source-intent-label="1" class="text-gray-300 uppercase tracking-wider">Satire</span>
            <div class="h-2 rounded-full bg-slate-700/50 overflow-hidden">
              <div data-tl-source-intent-fill="1" class="h-full rounded-full bg-cyan-400/90" style="width: 16%;"></div>
            </div>
            <span data-tl-source-intent-pct="1" class="text-right text-cyan-300">16%</span>
          </div>
          <div data-tl-source-intent-row="1" class="grid grid-cols-[72px_1fr_38px] items-center gap-2">
            <span data-tl-source-intent-label="1" class="text-gray-300 uppercase tracking-wider">Clickbait</span>
            <div class="h-2 rounded-full bg-slate-700/50 overflow-hidden">
              <div data-tl-source-intent-fill="1" class="h-full rounded-full bg-amber-400/90" style="width: 33%;"></div>
            </div>
            <span data-tl-source-intent-pct="1" class="text-right text-amber-300">33%</span>
          </div>
          <div data-tl-source-intent-row="2" class="grid grid-cols-[72px_1fr_38px] items-center gap-2">
            <span data-tl-source-intent-label="1" class="text-gray-300 uppercase tracking-wider">Propaganda</span>
            <div class="h-2 rounded-full bg-slate-700/50 overflow-hidden">
              <div data-tl-source-intent-fill="1" class="h-full rounded-full bg-red-400/90" style="width: 41%;"></div>
            </div>
            <span data-tl-source-intent-pct="1" class="text-right text-red-300">41%</span>
          </div>
          <div data-tl-source-intent-row="3" class="grid grid-cols-[72px_1fr_38px] items-center gap-2">
            <span data-tl-source-intent-label="1" class="text-gray-300 uppercase tracking-wider">Organic</span>
            <div class="h-2 rounded-full bg-slate-700/50 overflow-hidden">
              <div data-tl-source-intent-fill="1" class="h-full rounded-full bg-slate-400/90" style="width: 10%;"></div>
            </div>
            <span data-tl-source-intent-pct="1" class="text-right text-slate-300">10%</span>
          </div>
        </div>
      </div>
    </div>
  `;

  const politicalJustification = sourcePanel.querySelector('[data-tl-source-intent-justification="political"]');
  const scrollWrap = sourcePanel.querySelector('[data-tl-source-intent-scroll="1"]');
  if (politicalJustification && !sourcePanel.dataset.tlFsJustificationWired) {
    sourcePanel.dataset.tlFsJustificationWired = '1';

    let cancelProseTypewriter = null;

    const sync = () => {
      const expanded =
        sourcePanel.classList.contains('tl-panel-fs-section') ||
        sourcePanel.classList.contains(TL_GUIDED_EXPAND_CLASS);
      politicalJustification?.classList.toggle('hidden', !expanded);
      if (scrollWrap) {
        // In the grid view we keep the panel compact; in fullscreen let the content scroll.
        scrollWrap.style.overflowY = expanded ? 'auto' : '';
      }

      const prose = politicalJustification?.querySelector('[data-tl-typewriter-prose="1"]');
      cancelProseTypewriter?.();
      cancelProseTypewriter = null;
      if (!expanded) {
        if (prose) restoreDomTypewriterProse(prose);
        return;
      }
      if (prose) {
        cancelProseTypewriter = startDomTypewriter(prose, { msPerChar: 14, startDelayMs: 200 });
      }
    };
    sync();

    const obs = new MutationObserver(() => sync());
    obs.observe(sourcePanel, { attributes: true, attributeFilter: ['class'] });
    sourcePanel.__tlFsJustificationCleanup = () => {
      cancelProseTypewriter?.();
      cancelProseTypewriter = null;
      obs.disconnect();
    };
  }
}

const TL_APMM_OUTPUT_STORAGE_KEY = 'truthlens.apmm.lastOutput.v1';

function readLastApmmOutput() {
  // Priority order:
  // 1) explicit runtime injection: `window.__tlApmmLastOutput = {...}`
  // 2) persisted localStorage (so refresh keeps the last payload for debugging)
  // Both are optional; we render a friendly placeholder when missing.
  try {
    if (window.__tlApmmLastOutput != null) return window.__tlApmmLastOutput;
  } catch {
    /* ignore */
  }
  try {
    const raw = localStorage.getItem(TL_APMM_OUTPUT_STORAGE_KEY);
    if (!raw) return null;
    return safeJsonParse(raw) ?? raw;
  } catch {
    return null;
  }
}

function writeLastApmmOutput(payload) {
  try {
    window.__tlApmmLastOutput = payload;
  } catch {
    /* ignore */
  }
  try {
    localStorage.setItem(TL_APMM_OUTPUT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* ignore */
  }
}

function clamp01(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function formatPct01(v) {
  return `${Math.round(clamp01(v) * 100)}%`;
}

function uniqStrings(arr) {
  const out = [];
  const seen = new Set();
  (arr || []).forEach((x) => {
    const s = String(x || '').trim();
    if (!s) return;
    if (seen.has(s)) return;
    seen.add(s);
    out.push(s);
  });
  return out;
}

function computeVerdictConfidence(payload) {
  // `calibrated_score` is a manipulation likelihood in [0,1] (higher = more suspicious).
  // We turn that into a “confidence in the displayed verdict”:
  // - REAL: confidence ~ (1 - score)
  // - FAKE/MANIPULATED: confidence ~ score
  // - UNCERTAIN: ring reflects ambiguity — peaks at 0.5 (max ambiguous), falls to
  //   0 at the band edges (currently 0.45 / 0.55, see backend `_verdict_from_score`).
  const verdict = String(payload?.verdict || '').toUpperCase();
  const score = clamp01(payload?.calibrated_score ?? payload?.raw_score ?? 0.5);
  if (verdict === 'REAL') return 1 - score;
  if (verdict === 'FAKE' || verdict === 'MANIPULATED') {
    // UX choice: for manipulated content, display the face/GenD signal if available,
    // while keeping backend fusion + thresholds to decide the verdict itself.
    const face = payload?.assessors?.face_gend?.score;
    const faceScore = Number.isFinite(Number(face)) ? clamp01(face) : null;
    return faceScore ?? score;
  }
  if (verdict === 'UNCERTAIN') {
    const distance = Math.min(1, Math.abs(score - 0.5) / 0.05);
    return Math.max(0, 1 - distance);
  }
  return 1 - Math.min(1, Math.abs(score - 0.5) * 2);
}

function verdictPresentation(payload) {
  const verdict = String(payload?.verdict || 'UNKNOWN').toUpperCase();
  const score = clamp01(payload?.calibrated_score ?? payload?.raw_score ?? 0.5);
  const conf = computeVerdictConfidence(payload);

  if (verdict === 'REAL') {
    return {
      label: 'LIKELY AUTHENTIC',
      accent: 'cyan',
      icon: 'shield-check',
      ring: '#22d3ee',
      score,
      confidence: conf,
    };
  }
  if (verdict === 'FAKE' || verdict === 'MANIPULATED') {
    return {
      label: 'LIKELY MANIPULATED',
      accent: 'red',
      icon: 'shield-alert',
      ring: '#ef4444',
      score: conf,
      confidence: conf,
    };
  }
  if (verdict === 'UNCERTAIN') {
    return {
      label: 'UNCERTAIN',
      accent: 'amber',
      icon: 'help-circle',
      ring: '#f59e0b',
      score,
      confidence: conf,
    };
  }
  return {
    label: 'UNKNOWN',
    accent: 'slate',
    icon: 'shield',
    ring: '#94a3b8',
    score,
    confidence: conf,
  };
}

function deriveFlagComments(payload) {
  const a = payload?.assessors || {};
  const flags = uniqStrings([
    ...(a?.metadata?.flags || []),
    ...(a?.temporal?.flags || []),
    ...(a?.face_gend?.flags || []),
  ]);
  const human = flags.map(humanizeApmmFlag).filter(Boolean);
  // Also surface high-level manipulation type when present.
  const mt = String(payload?.manipulation_type || '').trim();
  if (mt && mt.toLowerCase() !== 'unknown') human.unshift(mt);
  return uniqStrings(human);
}

function installAuthenticityVerdictFromApmm() {
  const grid = document.querySelector('main.grid');
  if (!grid) return () => {};
  const section = Array.from(grid.querySelectorAll(':scope > section')).find((s) =>
    s.textContent?.includes('Authenticity Verdict'),
  );
  if (!section) return () => {};
  // Idempotent: if the inline verdict UI is already present (e.g. React
  // StrictMode double-effect, HMR, or a remount), skip the innerHTML rebuild
  // but still re-capture refs and re-register listeners + MutationObserver.
  // Without this, the second mount used to return a no-op cleanup, leaving
  // the inline ring stuck on "UPLOAD TO ANALYSE" because no listener was
  // wired to receive `tl-apmm-payload-refresh` events.
  const alreadyInstalled = !!section.querySelector('[data-tl-auth-verdict="1"]');

  const existingIdBadge = section.querySelector('[data-tl-authenticity-id="1"]');

  if (!alreadyInstalled) section.innerHTML = `
    <div data-tl-auth-verdict="1" class="h-full flex flex-col relative overflow-hidden">
      <div class="tl-panel-authenticity-header flex justify-between items-start mb-2 gap-2">
        <h2 class="font-heading text-sm text-gray-400 uppercase tracking-wider flex items-center gap-2">
          <i data-tl-auth-icon="1" data-lucide="shield-alert" class="w-4 h-4 text-neon-red"></i> Authenticity Verdict
        </h2>
        <span data-tl-authenticity-id-host="1" class="shrink-0"></span>
      </div>

      <div class="flex-1 flex flex-col items-center justify-center relative">
        <div class="relative w-48 h-48 flex items-center justify-center mb-2">
          <svg class="w-full h-full transform -rotate-90">
            <circle cx="96" cy="96" r="80" stroke="#1e293b" stroke-width="16" fill="transparent"></circle>
            <circle
              data-tl-auth-ring="1"
              cx="96"
              cy="96"
              r="80"
              stroke="#ef4444"
              stroke-width="16"
              fill="transparent"
              stroke-dasharray="502"
              stroke-dashoffset="502"
              class="drop-shadow-[0_0_10px_rgba(239,68,68,0.35)]"
              stroke-linecap="round"
            ></circle>
          </svg>
          <div class="absolute inset-0 flex flex-col items-center justify-center">
            <span data-tl-auth-confidence="1" class="font-heading text-5xl font-bold text-white drop-shadow-md">—</span>
            <span data-tl-auth-confidence-sublabel="1" class="text-[10px] text-gray-400 font-bold tracking-[0.2em] mt-1 uppercase">Confidence</span>
          </div>
        </div>

        <div class="text-center w-full">
          <div
            data-tl-auth-label="1"
            class="inline-block px-6 py-2 bg-neon-red/10 border border-neon-red/50 rounded-md text-neon-red font-heading font-bold tracking-widest text-xl mb-3"
          >
            —
          </div>

          <div data-tl-auth-comments="1" class="flex flex-wrap gap-2 justify-center px-2"></div>

          <div data-tl-auth-details="1" class="hidden mt-4 w-full max-w-[720px] mx-auto text-left">
            <div class="rounded border border-white/10 bg-background-900/55 p-3">
              <div class="text-[10px] text-gray-400 uppercase tracking-wider mb-2">Details</div>
              <div data-tl-auth-details-body="1" class="space-y-2 text-[11px] text-gray-200"></div>
              <div class="mt-2 text-[10px] text-gray-500">
                Tip: expand this panel for a readable breakdown; raw JSON stays under Technical details below.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const idHost = section.querySelector('[data-tl-authenticity-id-host="1"]');
  if (existingIdBadge && idHost) idHost.appendChild(existingIdBadge);

  const ring = section.querySelector('[data-tl-auth-ring="1"]');
  const confEl = section.querySelector('[data-tl-auth-confidence="1"]');
  const labelEl = section.querySelector('[data-tl-auth-label="1"]');
  const commentsEl = section.querySelector('[data-tl-auth-comments="1"]');
  const detailsWrap = section.querySelector('[data-tl-auth-details="1"]');
  const detailsBody = section.querySelector('[data-tl-auth-details-body="1"]');
  const iconEl = section.querySelector('[data-tl-auth-icon="1"]');
  const confSublabelEl = section.querySelector('[data-tl-auth-confidence-sublabel="1"]');

  const dash = 502; // circumference approx for r=80 with given styling

  const setAccent = (accent) => {
    const cls = labelEl?.classList;
    if (!cls) return;
    cls.remove(
      'bg-neon-red/10',
      'border-neon-red/50',
      'text-neon-red',
      'bg-neon-cyan/10',
      'border-neon-cyan/50',
      'text-neon-cyan',
      'bg-neon-amber/10',
      'border-neon-amber/50',
      'text-neon-amber',
      'bg-slate-500/10',
      'border-slate-500/50',
      'text-slate-200',
    );
    if (accent === 'cyan') cls.add('bg-neon-cyan/10', 'border-neon-cyan/50', 'text-neon-cyan');
    else if (accent === 'amber') cls.add('bg-neon-amber/10', 'border-neon-amber/50', 'text-neon-amber');
    else if (accent === 'slate') cls.add('bg-slate-500/10', 'border-slate-500/50', 'text-slate-200');
    else cls.add('bg-neon-red/10', 'border-neon-red/50', 'text-neon-red');
  };

  const render = () => {
    const payload = readLastApmmOutput();
    if (!payload || typeof payload !== 'object') {
      if (confEl) confEl.textContent = '—';
      if (labelEl) labelEl.textContent = 'UPLOAD TO ANALYSE';
      setAccent('slate');
      if (commentsEl) {
        commentsEl.innerHTML = `
          <span class="px-2 py-1 rounded bg-background-800 border border-white/10 text-xs text-gray-300">
            Run video analysis to see a verdict.
          </span>
        `;
      }
      if (detailsBody) detailsBody.innerHTML = '';
      if (ring) ring.setAttribute('stroke-dashoffset', String(dash));
      if (ring) ring.setAttribute('stroke', '#94a3b8');
      if (iconEl) iconEl.setAttribute('data-lucide', 'shield');
      if (confSublabelEl) confSublabelEl.textContent = 'Confidence';
      initLucide();
      return;
    }

    const pres = verdictPresentation(payload);
    const conf = clamp01(pres.confidence);
    const comments = deriveFlagComments(payload);

    if (confEl) confEl.textContent = formatPct01(conf);
    if (labelEl) labelEl.textContent = pres.label;
    setAccent(pres.accent);
    if (confSublabelEl) {
      confSublabelEl.textContent = pres.accent === 'amber' ? 'Ambiguity' : 'Confidence';
    }

    if (ring) {
      ring.setAttribute('stroke', pres.ring);
      // ring “fills” with confidence (0 -> empty, 1 -> full)
      ring.setAttribute('stroke-dashoffset', String(Math.round(dash * (1 - conf))));
      ring.classList.toggle('animate-pulse-glow', pres.accent === 'red');
      ring.classList.toggle('drop-shadow-[0_0_10px_rgba(239,68,68,0.35)]', pres.accent === 'red');
    }

    if (iconEl) iconEl.setAttribute('data-lucide', pres.icon);
    initLucide();

    if (commentsEl) {
      const top = comments.slice(0, 4);
      if (!top.length) {
        commentsEl.innerHTML = `
          <span class="px-2 py-1 rounded bg-background-800 border border-white/10 text-xs text-gray-300 flex items-center gap-1.5">
            <i data-lucide="message-circle" class="w-3 h-3 text-gray-400"></i> No flags raised
          </span>
        `;
      } else {
        commentsEl.innerHTML = top
          .map(
            (c) => `
              <span class="px-2 py-1 rounded bg-background-800 border border-white/10 text-xs text-gray-300 flex items-center gap-1.5 hover:border-neon-cyan/40 transition-colors">
                <i data-lucide="message-square" class="w-3 h-3 text-neon-cyan"></i> ${c}
              </span>
            `,
          )
          .join('');
      }
      initLucide();
    }

    if (detailsBody) {
      detailsBody.innerHTML = buildApmmDetailsSectionHtml(payload);
    }
  };

  const syncVisibility = () => {
    const expanded =
      section.classList.contains('tl-panel-fs-section') ||
      section.classList.contains(TL_GUIDED_EXPAND_CLASS);
    detailsWrap?.classList.toggle('hidden', !expanded);
    if (expanded) render();
  };

  const obs = new MutationObserver(() => syncVisibility());
  obs.observe(section, { attributes: true, attributeFilter: ['class'] });
  syncVisibility();

  const onStorage = (e) => {
    if (e.key === TL_APMM_OUTPUT_STORAGE_KEY) render();
  };
  const onPayloadRefresh = () => render();
  window.addEventListener('storage', onStorage);
  window.addEventListener('tl-apmm-payload-refresh', onPayloadRefresh);

  // Render once for grid view as well (comments/confidence).
  render();

  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('tl-apmm-payload-refresh', onPayloadRefresh);
    obs.disconnect();
  };
}

function installAuthenticityApmmOutputPanel() {
  const grid = document.querySelector('main.grid');
  if (!grid) return () => {};
  const section = Array.from(grid.querySelectorAll(':scope > section')).find((s) =>
    s.textContent?.includes('Authenticity Verdict'),
  );
  if (!section) return () => {};
  if (section.querySelector('[data-tl-apmm-output="1"]')) return () => {};

  // Convenience hook: lets any fetch/pipeline code call `window.__tlSetApmmLastOutput(payload)`
  // without importing modules from this file.
  try {
    window.__tlSetApmmLastOutput = writeLastApmmOutput;
  } catch {
    /* ignore */
  }

  const wrap = document.createElement('div');
  wrap.dataset.tlApmmOutput = '1';
  wrap.className = 'mt-4 w-full max-w-[980px] mx-auto hidden';
  wrap.innerHTML = `
    <div class="rounded border border-white/10 bg-background-900/55 overflow-hidden shadow-lg shadow-black/20">
      <div class="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10 bg-background-900/80">
        <div class="text-[10px] text-gray-300 uppercase tracking-wider">Analysis breakdown</div>
        <button
          type="button"
          data-tl-apmm-clear="1"
          class="text-[10px] text-gray-300 hover:text-white transition-colors border border-white/10 px-2 py-1 rounded hover:bg-white/5 whitespace-nowrap"
        >
          Clear
        </button>
      </div>
      <div data-tl-apmm-human="1" class="p-4 border-b border-white/10"></div>
      <div data-tl-apmm-filemeta="1" class="px-4 pb-4 border-b border-white/10"></div>
      <details class="border-t border-white/10 group">
        <summary class="px-3 py-2.5 cursor-pointer text-[10px] text-gray-400 uppercase tracking-wider hover:text-gray-200 list-none flex items-center justify-between select-none marker:content-none">
          <span>Technical details (JSON)</span>
          <span class="text-gray-600 group-open:rotate-180 transition-transform text-xs" aria-hidden="true">▼</span>
        </summary>
        <div class="px-3 pb-2 flex justify-end">
          <button
            type="button"
            data-tl-apmm-copy="1"
            class="text-[10px] text-neon-cyan hover:text-white transition-colors border border-neon-cyan/30 px-2 py-1 rounded hover:bg-neon-cyan/10 whitespace-nowrap"
          >
            Copy JSON
          </button>
        </div>
        <pre
          data-tl-apmm-pre="1"
          class="max-h-[40vh] overflow-auto px-3 pb-3 text-[11px] leading-relaxed text-gray-200 font-mono whitespace-pre-wrap break-words"
        ></pre>
      </details>
      <div class="px-3 py-2 border-t border-white/10 text-[10px] text-gray-500">
        Plain-language summary above; open technical details only when you need the raw response.
      </div>
    </div>
  `;

  section.appendChild(wrap);

  const humanHost = wrap.querySelector('[data-tl-apmm-human="1"]');
  const fileMetaHost = wrap.querySelector('[data-tl-apmm-filemeta="1"]');
  const pre = wrap.querySelector('[data-tl-apmm-pre="1"]');
  const copyBtn = wrap.querySelector('[data-tl-apmm-copy="1"]');
  const clearBtn = wrap.querySelector('[data-tl-apmm-clear="1"]');

  const render = () => {
    const payload = readLastApmmOutput();
    if (humanHost) {
      humanHost.innerHTML = buildApmmAnalysisSummaryHtml(payload);
    }
    if (fileMetaHost) {
      fileMetaHost.innerHTML = buildFileContainerMetadataHtml(payload);
    }
    if (!pre) return;
    if (payload == null) {
      pre.textContent =
        'No JSON captured yet.\n\n' +
        'After video analysis completes, the raw payload appears here.\n' +
        'Developers can also set window.__tlApmmLastOutput or localStorage key:\n' +
        `  ${TL_APMM_OUTPUT_STORAGE_KEY}\n`;
      return;
    }
    try {
      pre.textContent = typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2);
    } catch {
      pre.textContent = String(payload);
    }
  };

  const syncVisibility = () => {
    const expanded =
      section.classList.contains('tl-panel-fs-section') ||
      section.classList.contains(TL_GUIDED_EXPAND_CLASS);
    wrap.classList.toggle('hidden', !expanded);
    if (expanded) render();
  };

  const onCopy = async () => {
    const payload = readLastApmmOutput();
    const txt =
      payload == null ? '' : typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2);
    if (!txt) return;
    try {
      await navigator.clipboard.writeText(txt);
      copyBtn.textContent = 'Copied';
      window.setTimeout(() => {
        copyBtn.textContent = 'Copy JSON';
      }, 1100);
    } catch {
      // Fallback: select the <pre> content if clipboard is unavailable.
      try {
        const range = document.createRange();
        range.selectNodeContents(pre);
        const sel = window.getSelection();
        sel?.removeAllRanges?.();
        sel?.addRange?.(range);
      } catch {
        /* ignore */
      }
    }
  };

  const onClear = () => {
    writeLastApmmOutput(null);
    try {
      localStorage.removeItem(TL_APMM_OUTPUT_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    render();
  };

  copyBtn?.addEventListener('click', onCopy);
  clearBtn?.addEventListener('click', onClear);

  // Show only in fullscreen and keep it in sync.
  const obs = new MutationObserver(() => syncVisibility());
  obs.observe(section, { attributes: true, attributeFilter: ['class'] });
  syncVisibility();

  // Also re-render if someone updates the localStorage key externally (e.g. other tab / devtools).
  const onStorage = (e) => {
    if (e.key === TL_APMM_OUTPUT_STORAGE_KEY) render();
  };
  window.addEventListener('storage', onStorage);

  return () => {
    try {
      delete window.__tlSetApmmLastOutput;
    } catch {
      /* ignore */
    }
    window.removeEventListener('storage', onStorage);
    obs.disconnect();
    copyBtn?.removeEventListener('click', onCopy);
    clearBtn?.removeEventListener('click', onClear);
    wrap.remove();
  };
}

function tuneHeaderLayout() {
  const header = document.querySelector('header');
  if (!header) return;
  if (header.querySelector('[data-tl-header-patched="1"]')) return;

  const leftZone = header.querySelector(':scope > div:first-child');
  const rightZone = header.querySelector(':scope > div:last-child');
  if (!leftZone || !rightZone) return;
  leftZone.style.position = 'relative';
  leftZone.style.zIndex = '80';
  leftZone.style.pointerEvents = 'auto';

  leftZone.innerHTML = `
    <button type="button" data-tl-header-patched="1" data-tl-new-analysis-btn="1" class="text-xs font-medium px-3 py-1 rounded border transition-all"
      style="background: rgba(255,255,255,0.02); border-color: rgba(255,255,255,0.10); color: #94a3b8;">
      ← New Analysis
    </button>
  `;

  const centerBrand = document.createElement('div');
  centerBrand.className = 'absolute left-1/2 -translate-x-1/2 top-[22px] -translate-y-1/2 pointer-events-none';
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

  // Add a second-row ribbon of controls (wired in initRibbonOverlays).
  const ribbon = document.createElement('div');
  ribbon.className = 'tl-header-ribbon';
  ribbon.setAttribute('data-tl-header-ribbon', '1');
  ribbon.innerHTML = `
    <div class="tl-header-ribbon-inner">
      <button type="button" class="tl-ribbon-btn" data-tl-ribbon="algorithms">Algorithms</button>
      <button type="button" class="tl-ribbon-btn" data-tl-ribbon="models">Models</button>
      <button type="button" class="tl-ribbon-btn" data-tl-ribbon="how">How it works</button>
      <button type="button" class="tl-ribbon-btn" data-tl-ribbon="customize">Customize</button>
      <span class="tl-ribbon-sep" aria-hidden="true"></span>
      <button type="button" class="tl-ribbon-btn" data-tl-ribbon="export">Export</button>
      <button type="button" class="tl-ribbon-btn" data-tl-ribbon="feedback">Feedback</button>
    </div>
  `;
  header.appendChild(ribbon);

  header.style.height = '96px';
  const main = document.querySelector('main');
  if (main) {
    main.style.height = 'calc(100vh - 96px)';
  }

  const profileImg = rightZone.querySelector('img');
  if (profileImg) {
    profileImg.setAttribute('src', 'https://ui-avatars.com/api/?name=Anonymous&background=1f2937&color=e5e7eb&bold=true');
    profileImg.setAttribute('alt', 'Anonymous User');
  }
}

const TL_RIBBON_STORAGE_KEY = 'truthlens.ribbonSettings.v1';

function safeJsonParse(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function getRibbonSettings() {
  const fallback = {
    theme: 'dark', // dark | light (experimental filter)
    accent: 'cyan', // cyan | violet | amber | green | red
    brightness: 1,
    grid: '3x2', // 2x2 | 3x2
    panels: {
      authenticity: true,
      sourceIntent: true,
      detection: true,
      map: true,
      traction: true,
      variable: true,
    },
  };
  let raw = null;
  try {
    raw = localStorage.getItem(TL_RIBBON_STORAGE_KEY);
  } catch {
    raw = null;
  }
  if (!raw) return fallback;
  const parsed = safeJsonParse(raw);
  if (!parsed || typeof parsed !== 'object') return fallback;
  return {
    ...fallback,
    ...parsed,
    panels: { ...fallback.panels, ...(parsed.panels || {}) },
  };
}

function setRibbonSettings(next) {
  try {
    localStorage.setItem(TL_RIBBON_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

/**
 * Undo `.dashboard-shell` theme/brightness filters on preview media so video/image
 * show in natural colour (native fullscreen already escapes the shell).
 */
function applyShellInverseFiltersToMedia(settings) {
  const b = Number(settings.brightness);
  const brightness = Number.isFinite(b) ? Math.min(1.3, Math.max(0.7, b)) : 1;
  const inv = [];
  if (settings.theme === 'light') inv.push('invert(1)', 'hue-rotate(180deg)');
  if (brightness !== 1) inv.push(`brightness(${(1 / brightness).toFixed(4)})`);
  const filterVal = inv.length ? inv.join(' ') : '';

  const img = document.querySelector('#panel-image img');
  if (img) img.style.filter = filterVal;

  const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
  document.querySelectorAll('#truthlens-video-preview, #panel-video video').forEach((el) => {
    // If the user enters native video fullscreen, always show raw video (no CSS filter).
    el.style.filter = fsEl === el ? '' : filterVal;
  });
}

/** Call after injecting preview `<video>` (frame anomaly) so ribbon filters are compensated. */
export function syncMediaPreviewFiltersForShell() {
  applyShellInverseFiltersToMedia(getRibbonSettings());
}

function applyCustomizeSettings(settings) {
  const shell = document.querySelector('.dashboard-shell');
  if (shell) {
    shell.classList.toggle('tl-theme-light', settings.theme === 'light');
    const b = Number(settings.brightness);
    const parts = [];
    if (settings.theme === 'light') parts.push('invert(1)', 'hue-rotate(180deg)');
    if (Number.isFinite(b)) parts.push(`brightness(${Math.min(1.3, Math.max(0.7, b))})`);
    shell.style.filter = parts.join(' ');
  }

  applyShellInverseFiltersToMedia(settings);

  const grid = document.querySelector('main.grid');
  if (grid) {
    if (settings.grid === '2x2') {
      grid.classList.remove('grid-cols-3', 'grid-rows-2');
      grid.classList.add('grid-cols-2', 'grid-rows-2');
    } else {
      grid.classList.remove('grid-cols-2', 'grid-rows-2');
      grid.classList.add('grid-cols-3', 'grid-rows-2');
    }
  }

  // Panel include/exclude (same rules for 3×2 and 2×2; hidden panels leave empty grid cells).
  if (grid) {
    const sections = Array.from(grid.querySelectorAll(':scope > section'));
    const panels = settings.panels || {};
    sections.forEach((s) => {
      const id = s.dataset?.tlPanelId || inferMainGridPanelId(s);
      if (!id) return;
      const show = panels[id] !== false;
      s.style.display = show ? '' : 'none';
    });
  }
}

function buildModal({ title, subtitle, bodyHtml }) {
  const overlay = document.createElement('div');
  overlay.className = 'tl-modal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', title);

  overlay.innerHTML = `
    <div class="tl-modal-backdrop" data-tl-modal-backdrop="1"></div>
    <div class="tl-modal-sheet" data-tl-modal-sheet="1">
      <div class="tl-modal-header">
        <div class="tl-modal-titleblock">
          <div class="tl-modal-title">${title}</div>
          ${subtitle ? `<div class="tl-modal-subtitle">${subtitle}</div>` : ''}
        </div>
        <button type="button" class="tl-modal-close" data-tl-modal-close="1" aria-label="Close">✕</button>
      </div>
      <div class="tl-modal-body">${bodyHtml}</div>
    </div>
  `;
  return overlay;
}

function initRibbonOverlays() {
  const ribbon = document.querySelector('[data-tl-header-ribbon="1"]');
  if (!ribbon) return () => {};

  let openOverlay = null;
  let activeBtn = null;
  let suppressRibbonOpenUntilMs = 0;

  const close = () => {
    if (!openOverlay) return;
    openOverlay.remove();
    openOverlay = null;
    activeBtn?.classList.remove('tl-ribbon-btn--active');
    activeBtn = null;
  };

  const open = (btn, overlay) => {
    close();
    openOverlay = overlay;
    activeBtn = btn;
    btn.classList.add('tl-ribbon-btn--active');
    // Re-apply persisted settings so theme stays consistent when opening overlays.
    applyCustomizeSettings(getRibbonSettings());
    document.body.appendChild(overlay);
    // Match overlay appearance with current theme filter (dark/light + brightness).
    const shell = document.querySelector('.dashboard-shell');
    const currentFilter = shell?.style?.filter || '';
    if (currentFilter) overlay.style.filter = currentFilter;
    const dismiss = (e) => {
      e?.preventDefault?.();
      e?.stopPropagation?.();
      suppressRibbonOpenUntilMs = Date.now() + 600;
      close();
    };
    const closeBtn = overlay.querySelector('[data-tl-modal-close="1"]');
    const backdrop = overlay.querySelector('[data-tl-modal-backdrop="1"]');
    const sheet = overlay.querySelector('[data-tl-modal-sheet="1"]');
    const dismissIfOutsideSheet = (e) => {
      if (sheet && sheet.contains(e.target)) return;
      dismiss(e);
    };
    // Use capture so the dismissal wins even if nested widgets handle events.
    closeBtn?.addEventListener('pointerdown', dismiss, true);
    closeBtn?.addEventListener('click', dismiss, true);
    backdrop?.addEventListener('pointerdown', dismiss, true);
    backdrop?.addEventListener('click', dismiss, true);
    overlay.addEventListener('pointerdown', dismissIfOutsideSheet, true);
    overlay.addEventListener('click', dismissIfOutsideSheet, true);
  };

  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);

  // Apply customize settings early.
  const settings = getRibbonSettings();
  applyCustomizeSettings(settings);

  const algorithmsHtml = `
    <div class="tl-modal-section">
      <div class="tl-section-title">Algorithms in this MVP</div>
      <ol class="tl-steps">
        <li><strong>Ingest</strong>: accept text, image, or video input and normalize it (format, size, metadata).</li>
        <li><strong>Signal checks</strong>: detect anomalies (compression artifacts, noise discontinuities, temporal glitches).</li>
        <li><strong>Content checks</strong>: classify manipulation likelihood (mode-specific heuristics today; model-backed later).</li>
        <li><strong>Source/intent</strong>: score intent & framing patterns and generate a bias/intent profile (text-first).</li>
        <li><strong>Propagation</strong>: build a propagation graph and estimate reach/credibility paths.</li>
        <li><strong>Fusion</strong>: combine evidence into an overall verdict + confidence and surface the strongest reasons.</li>
      </ol>
      <div class="tl-muted">Note: Many values are demo/hardcoded until models are integrated.</div>
    </div>
  `;

  const modelsHtml = `
    <div class="tl-tabs" data-tl-tabs="models">
      <div class="tl-tabbar">
        <button type="button" class="tl-tab tl-tab--active" data-tl-tab="text">Text</button>
        <button type="button" class="tl-tab" data-tl-tab="image">Image</button>
        <button type="button" class="tl-tab" data-tl-tab="video">Video</button>
      </div>
      <div class="tl-tabpanes">
        <div class="tl-pane tl-pane--active" data-tl-pane="text">
          <ul class="tl-bullets">
            <li><strong>Stance / contradiction classifier</strong> (e.g. BERT-family): detects inconsistency in claims.</li>
            <li><strong>Propaganda / persuasion detector</strong>: flags manipulative framing and fear language.</li>
            <li><strong>Source credibility scorer</strong>: heuristic + future knowledge-graph signals.</li>
          </ul>
        </div>
        <div class="tl-pane" data-tl-pane="image">
          <ul class="tl-bullets">
            <li><strong>ELA-style residual analysis</strong>: highlights suspicious edited regions.</li>
            <li><strong>Noise pattern continuity</strong>: looks for pasted/clone region noise mismatch.</li>
            <li><strong>Metadata integrity</strong>: checks EXIF consistency (when available).</li>
          </ul>
        </div>
        <div class="tl-pane" data-tl-pane="video">
          <ul class="tl-bullets">
            <li><strong>Frame anomaly detector</strong>: finds discontinuities across frames (cuts, warps, re-encodes).</li>
            <li><strong>Audio-visual sync checks</strong>: measures mismatch between mouth motion and audio.</li>
            <li><strong>Temporal deepfake scorer</strong>: aggregates per-frame suspicion into timestamps.</li>
          </ul>
        </div>
      </div>
    </div>
  `;

  const howHtml = `
    <div class="tl-modal-section">
      <div class="tl-section-title">How the dashboard works</div>
      <ol class="tl-steps">
        <li><strong>Pick a mode</strong> (Text / Image / Video) from the top tabs.</li>
        <li><strong>View the verdict</strong> (top-left) and confidence.</li>
        <li><strong>Inspect evidence</strong> in the mode panel (heatmap, tampering map, or signal anomaly).</li>
        <li><strong>Review model signals</strong> (Detection Models / Frame Anomaly) for contributing checks.</li>
        <li><strong>Check propagation</strong> to see where the claim/media may have spread.</li>
        <li><strong>Rearrange panels</strong> by dragging the grip to match your workflow.</li>
        <li><strong>Expand panels</strong> with fullscreen for focused investigation.</li>
        <li><strong>Export</strong> a quick summary when you’re ready to share findings.</li>
      </ol>
    </div>
  `;

  const customizeHtml = () => {
    const s = getRibbonSettings();
    const checked = (v) => (v ? 'checked' : '');
    return `
      <div class="tl-grid2">
        <div class="tl-modal-section">
          <div class="tl-section-title">Theme</div>
          <label class="tl-field">
            <span class="tl-label">Theme</span>
            <select class="tl-input" data-tl-customize="theme">
              <option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>Dark</option>
              <option value="light" ${s.theme === 'light' ? 'selected' : ''}>Light (experimental)</option>
            </select>
          </label>
          <label class="tl-field">
            <span class="tl-label">Accent</span>
            <select class="tl-input" data-tl-customize="accent">
              <option value="cyan" ${s.accent === 'cyan' ? 'selected' : ''}>Cyan</option>
              <option value="violet" ${s.accent === 'violet' ? 'selected' : ''}>Violet</option>
              <option value="amber" ${s.accent === 'amber' ? 'selected' : ''}>Amber</option>
              <option value="green" ${s.accent === 'green' ? 'selected' : ''}>Green</option>
              <option value="red" ${s.accent === 'red' ? 'selected' : ''}>Red</option>
            </select>
          </label>
          <label class="tl-field">
            <span class="tl-label">Brightness</span>
            <input class="tl-input" data-tl-customize="brightness" type="range" min="0.8" max="1.2" step="0.02" value="${Number(s.brightness) || 1}">
          </label>
        </div>
        <div class="tl-modal-section">
          <div class="tl-section-title">Layout</div>
          <label class="tl-field">
            <span class="tl-label">Grid</span>
            <select class="tl-input" data-tl-customize="grid">
              <option value="3x2" ${s.grid === '3x2' ? 'selected' : ''}>3×2 (default)</option>
              <option value="2x2" ${s.grid === '2x2' ? 'selected' : ''}>2×2</option>
            </select>
          </label>
          <div class="tl-muted">Panel visibility</div>
          <div class="tl-muted tl-muted--tight">2×2 and 3×2 use the same toggles. With fewer than four visible panels in 2×2, remaining slots stay empty.</div>
          <div class="tl-checks">
            <label><input type="checkbox" data-tl-panel-toggle="authenticity" ${checked(s.panels.authenticity)}> Authenticity</label>
            <label><input type="checkbox" data-tl-panel-toggle="sourceIntent" ${checked(s.panels.sourceIntent)}> Source/Intent</label>
            <label><input type="checkbox" data-tl-panel-toggle="detection" ${checked(s.panels.detection)}> Detection</label>
            <label><input type="checkbox" data-tl-panel-toggle="map" ${checked(s.panels.map)}> Propagation</label>
            <label><input type="checkbox" data-tl-panel-toggle="traction" ${checked(s.panels.traction)}> Traction</label>
            <label><input type="checkbox" data-tl-panel-toggle="variable" ${checked(s.panels.variable)}> Mode Panel</label>
          </div>
        </div>
      </div>
      <div class="tl-modal-footer">
        <button type="button" class="tl-btn" data-tl-customize-reset="1">Reset</button>
        <div class="tl-muted">Changes persist on refresh.</div>
      </div>
    `;
  };

  const exportHtml = `
    <div class="tl-modal-section">
      <div class="tl-section-title">Export</div>
      <div class="tl-muted">Downloads a PDF snapshot of the dashboard (panels, charts, and map) as currently arranged.</div>
      <div class="tl-row">
        <button type="button" class="tl-btn tl-btn--primary" data-tl-export="pdf">Download PDF</button>
      </div>
    </div>
  `;

  const feedbackHtml = `
    <div class="tl-modal-section">
      <div class="tl-section-title">Feedback</div>
      <div class="tl-muted">This is stored locally only for now.</div>
      <textarea class="tl-textarea" data-tl-feedback="1" placeholder="Type feedback… (Enter to submit, Shift+Enter for a new line)"></textarea>
      <div class="tl-row tl-row--end">
        <button type="button" class="tl-btn tl-btn--primary" data-tl-feedback-submit="1">Submit</button>
      </div>
    </div>
  `;

  const byKey = {
    algorithms: () => buildModal({ title: 'Algorithms', subtitle: 'What TruthLens is running (MVP)', bodyHtml: algorithmsHtml }),
    models: () => buildModal({ title: 'Models', subtitle: 'Mode-specific checks', bodyHtml: modelsHtml }),
    how: () => buildModal({ title: 'How it works', subtitle: 'Step-by-step', bodyHtml: howHtml }),
    customize: () => buildModal({ title: 'Customize', subtitle: 'Theme, layout, and panels', bodyHtml: customizeHtml() }),
    export: () => buildModal({ title: 'Export', subtitle: 'Download a summary', bodyHtml: exportHtml }),
    feedback: () => buildModal({ title: 'Feedback', subtitle: 'Local-only for now', bodyHtml: feedbackHtml }),
  };

  async function exportDashboardPdf() {
    const header = document.querySelector('header');
    const grid = document.querySelector('main.grid');
    if (!grid) return;

    // Snapshot only the dashboard content (header + grid) into one wrapper for consistent sizing.
    const wrapper = document.createElement('div');
    wrapper.style.position = 'fixed';
    wrapper.style.left = '-100000px';
    wrapper.style.top = '0';
    wrapper.style.width = `${Math.max(document.documentElement.clientWidth, 1200)}px`;
    wrapper.style.background = 'transparent';
    wrapper.style.pointerEvents = 'none';

    const cloneHeader = header ? header.cloneNode(true) : null;
    const cloneGrid = grid.cloneNode(true);
    wrapper.appendChild(cloneHeader || document.createElement('div'));
    wrapper.appendChild(cloneGrid);
    document.body.appendChild(wrapper);

    const canvas = await html2canvas(wrapper, {
      backgroundColor: null,
      scale: 2,
      useCORS: true,
      logging: false,
      windowWidth: wrapper.scrollWidth,
      windowHeight: wrapper.scrollHeight,
    });

    wrapper.remove();

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let y = 0;
    let remaining = imgHeight;
    let page = 0;
    while (remaining > 0.1) {
      if (page > 0) pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, y, imgWidth, imgHeight);
      remaining -= pageHeight;
      y -= pageHeight;
      page += 1;
    }

    pdf.save(`truthlens-export-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}.pdf`);
  }

  ribbon.addEventListener('pointerdown', (e) => {
    if (Date.now() < suppressRibbonOpenUntilMs) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const btn = e.target?.closest?.('.tl-ribbon-btn');
    if (!btn || !ribbon.contains(btn)) return;
    const key = btn.getAttribute('data-tl-ribbon');
    const factory = byKey[key];
    if (!factory) return;
    e.preventDefault();
    e.stopPropagation();
    const overlay = factory();
    open(btn, overlay);

    // Wire tab switching for Models.
    if (key === 'models') {
      const tabbar = overlay.querySelector('.tl-tabbar');
      tabbar?.addEventListener('click', (ev) => {
        const t = ev.target?.closest?.('[data-tl-tab]');
        if (!t) return;
        const k = t.getAttribute('data-tl-tab');
        overlay.querySelectorAll('.tl-tab').forEach((x) => x.classList.toggle('tl-tab--active', x === t));
        overlay.querySelectorAll('.tl-pane').forEach((p) => p.classList.toggle('tl-pane--active', p.getAttribute('data-tl-pane') === k));
      });
    }

    // Wire Customize.
    if (key === 'customize') {
      const applyAndPersist = () => {
        const cur = getRibbonSettings();
        const next = { ...cur, panels: { ...cur.panels } };
        const theme = overlay.querySelector('[data-tl-customize="theme"]')?.value;
        const accent = overlay.querySelector('[data-tl-customize=\"accent\"]')?.value;
        const gridSel = overlay.querySelector('[data-tl-customize=\"grid\"]')?.value;
        const bright = overlay.querySelector('[data-tl-customize=\"brightness\"]')?.value;
        if (theme) next.theme = theme;
        if (accent) next.accent = accent;
        if (gridSel) next.grid = gridSel;
        if (bright) next.brightness = Number(bright);
        overlay.querySelectorAll('[data-tl-panel-toggle]').forEach((cb) => {
          const id = cb.getAttribute('data-tl-panel-toggle');
          if (id) next.panels[id] = cb.checked;
        });
        setRibbonSettings(next);
        applyCustomizeSettings(next);
      };
      overlay.addEventListener('change', (ev) => {
        if (ev.target?.matches?.('[data-tl-customize], [data-tl-panel-toggle]')) applyAndPersist();
      });
      overlay.querySelector('[data-tl-customize-reset=\"1\"]')?.addEventListener('click', () => {
        try { localStorage.removeItem(TL_RIBBON_STORAGE_KEY); } catch { /* ignore */ }
        const fresh = getRibbonSettings();
        applyCustomizeSettings(fresh);
        close();
      });
    }

    // Wire Export.
    if (key === 'export') {
      overlay.querySelector('[data-tl-export=\"pdf\"]')?.addEventListener('click', async () => {
        const btn = overlay.querySelector('[data-tl-export=\"pdf\"]');
        if (btn) {
          btn.disabled = true;
          btn.textContent = 'Generating…';
        }
        try {
          await exportDashboardPdf();
        } finally {
          if (btn) {
            btn.disabled = false;
            btn.textContent = 'Download PDF';
          }
        }
      });
    }

    // Wire Feedback.
    if (key === 'feedback') {
      const ta = overlay.querySelector('[data-tl-feedback=\"1\"]');
      const submit = () => {
        const v = ta?.value?.trim();
        if (!v) return close();
        const entry = { at: new Date().toISOString(), text: v };
        try {
          const prev = safeJsonParse(localStorage.getItem('truthlens.feedback.v1') || '[]');
          const arr = Array.isArray(prev) ? prev : [];
          arr.unshift(entry);
          localStorage.setItem('truthlens.feedback.v1', JSON.stringify(arr.slice(0, 50)));
        } catch {
          /* ignore */
        }
        close();
      };
      overlay.querySelector('[data-tl-feedback-submit=\"1\"]')?.addEventListener('click', submit);
      ta?.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' && !ev.shiftKey) {
          ev.preventDefault();
          submit();
        }
      });
    }
  });

  return () => {
    close();
    document.removeEventListener('keydown', onKey);
  };
}

function tuneDetectionPanelLayout() {
  const grid = document.querySelector('main.grid');
  if (!grid) return;
  const detectionPanel = Array.from(grid.querySelectorAll('section')).find((s) => s.textContent?.includes('Detection Models'));
  if (!detectionPanel) return;
  if (detectionPanel.querySelector('[data-tl-detection-layout="1"]')) return;

  detectionPanel.innerHTML = `
    <div data-tl-detection-layout="1" class="h-full flex flex-col">
      <div class="flex items-start mb-2">
        <h2 class="font-heading text-sm text-gray-400 uppercase tracking-wider flex items-center gap-2">
          <i data-lucide="layers" class="w-4 h-4 text-neon-cyan"></i> Detection Models
        </h2>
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
      <h2 class="font-heading text-sm text-gray-400 uppercase tracking-wider mb-1.5 flex items-center gap-2">
        <i data-lucide="trending-up" class="w-4 h-4 text-neon-amber"></i> Traction Analysis
      </h2>
      <div class="flex-1 min-h-0 flex flex-col gap-1 overflow-hidden">
        <div class="bg-background-800/50 border border-white/10 rounded px-2 py-0.5 shrink-0">
          <div class="space-y-0.5 text-[9px]">
            <div data-tl-traction-platform-row="0" class="grid grid-cols-[56px_1fr_30px] items-center gap-1.5">
              <span class="text-gray-300 uppercase tracking-wider">Instagram</span>
              <div class="h-1 rounded-full bg-slate-700/50 overflow-hidden"><div data-tl-traction-platform-fill="1" class="h-full rounded-full bg-pink-400/90" style="width: 34%;"></div></div>
              <span data-tl-traction-platform-pct="1" class="text-right text-pink-300">34%</span>
            </div>
            <div data-tl-traction-platform-row="1" class="grid grid-cols-[56px_1fr_30px] items-center gap-1.5">
              <span class="text-gray-300 uppercase tracking-wider">Twitter</span>
              <div class="h-1 rounded-full bg-slate-700/50 overflow-hidden"><div data-tl-traction-platform-fill="1" class="h-full rounded-full bg-cyan-400/90" style="width: 28%;"></div></div>
              <span data-tl-traction-platform-pct="1" class="text-right text-cyan-300">28%</span>
            </div>
            <div data-tl-traction-platform-row="2" class="grid grid-cols-[56px_1fr_30px] items-center gap-1.5">
              <span class="text-gray-300 uppercase tracking-wider">YouTube</span>
              <div class="h-1 rounded-full bg-slate-700/50 overflow-hidden"><div data-tl-traction-platform-fill="1" class="h-full rounded-full bg-red-400/90" style="width: 24%;"></div></div>
              <span data-tl-traction-platform-pct="1" class="text-right text-red-300">24%</span>
            </div>
            <div data-tl-traction-platform-row="3" class="grid grid-cols-[56px_1fr_30px] items-center gap-1.5">
              <span class="text-gray-300 uppercase tracking-wider">Other</span>
              <div class="h-1 rounded-full bg-slate-700/50 overflow-hidden"><div data-tl-traction-platform-fill="1" class="h-full rounded-full bg-slate-400/90" style="width: 14%;"></div></div>
              <span data-tl-traction-platform-pct="1" class="text-right text-slate-300">14%</span>
            </div>
          </div>
        </div>
        <div class="bg-background-800/50 border border-white/10 rounded px-2 py-1.5 flex-1 min-h-0 flex flex-col">
          <div class="mb-0.5 flex items-baseline justify-between gap-2 min-w-0">
            <span class="text-[10px] uppercase tracking-wider text-gray-400 truncate">Source Traction Over Time</span>
            <span data-tl-traction-range="1" class="text-[9px] text-gray-500 normal-case tracking-normal whitespace-nowrap"></span>
          </div>
          <div data-tl-traction-chart-cell="1" class="flex-1 min-h-0 relative">
            <canvas id="tractionChart"></canvas>
          </div>
        </div>
        <div class="bg-background-800/50 border border-white/10 rounded px-2 py-1.5 flex-1 min-h-0 flex flex-col">
          <div class="mb-0.5 flex items-baseline justify-between gap-2 min-w-0">
            <span class="text-[10px] uppercase tracking-wider text-gray-400 truncate">Google Search Popularity</span>
            <span data-tl-google-range="1" class="text-[9px] text-gray-500 normal-case tracking-normal whitespace-nowrap"></span>
          </div>
          <div data-tl-traction-chart-cell="1" class="flex-1 min-h-0 relative">
            <canvas id="googlePopularityChart"></canvas>
          </div>
        </div>
      </div>
    </div>
  `;

  try {
    const fmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
    const end = new Date();
    end.setMinutes(0, 0, 0); // align to top of current hour to match the chart x-axis
    const start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
    const range = `${fmt.format(start)} – ${fmt.format(end)}`;
    tractionPanel.querySelector('[data-tl-traction-range="1"]')?.replaceChildren(document.createTextNode(range));
    tractionPanel.querySelector('[data-tl-google-range="1"]')?.replaceChildren(document.createTextNode(range));
  } catch {
    /* ignore */
  }
}

const PANEL_ORDER_STORAGE_KEY = 'truthlens.dashboardGridOrder.v1';
const PANEL_ORDER_IDS = ['authenticity', 'sourceIntent', 'detection', 'map', 'traction', 'variable'];

let disposePanelReorder = null;

function inferMainGridPanelId(section) {
  if (section.querySelector('#panel-text, #panel-image, #panel-video')) return 'variable';
  const t = section.textContent || '';
  if (t.includes('Authenticity Verdict')) return 'authenticity';
  if (t.includes('Source Intent')) return 'sourceIntent';
  if (t.includes('Detection Models') || t.includes('Frame Anomaly Detection')) return 'detection';
  if (t.includes('Propagation Map')) return 'map';
  if (t.includes('Traction Analysis')) return 'traction';
  return null;
}

/** Panel is shown in guided overlay: treat like fullscreen for extra details (justifications, APMM block). */
export const TL_GUIDED_EXPAND_CLASS = 'tl-guided-inline-expanded';

/** @param {string} panelId */
export function findMainGridPanelSection(panelId) {
  const grid = document.querySelector('main.grid');
  if (!grid) return null;
  for (const s of getMainGridSections(grid)) {
    if (!s.dataset.tlPanelId) {
      const id = inferMainGridPanelId(s);
      if (id) s.dataset.tlPanelId = id;
    }
  }
  return getMainGridSections(grid).find((s) => s.dataset.tlPanelId === panelId) || null;
}

function applyPropagationMapLayoutOnce(mapBg) {
  if (!mapBg) return;

  const leafletEl = mapBg.querySelector('[data-tl-leaflet-map]');
  const lm = leafletEl?.__tlLeafletMap;
  if (lm && typeof lm.invalidateSize === 'function') {
    try {
      lm.invalidateSize();
    } catch {
      /* ignore */
    }
    return;
  }

  const gHost = mapBg.querySelector('[data-tl-gmaps-host="1"]');
  const gMap = gHost?.__tlGoogleMap;
  if (gMap && window.google?.maps?.event) {
    try {
      window.google.maps.event.trigger(gMap, 'resize');
    } catch {
      /* ignore */
    }
  }
}

/** After moving the propagation panel (e.g. into guided overlay), Leaflet/Google need a layout refresh. */
export function refreshPropagationMapAfterLayout(section) {
  const sec = section ?? findMainGridPanelSection('map');
  if (!sec) return;
  const mapBg = sec.querySelector('.map-bg');
  if (!mapBg) return;

  const run = () => applyPropagationMapLayoutOnce(mapBg);

  run();
  requestAnimationFrame(() => {
    run();
    requestAnimationFrame(run);
  });
  window.setTimeout(run, 0);

  try {
    mapBg.__tlMapResizeObs?.disconnect?.();
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        const { width, height } = e.contentRect;
        if (width > 32 && height > 32) {
          run();
          ro.disconnect();
          try {
            delete mapBg.__tlMapResizeObs;
          } catch {
            mapBg.__tlMapResizeObs = null;
          }
          break;
        }
      }
    });
    mapBg.__tlMapResizeObs = ro;
    ro.observe(mapBg);
  } catch {
    /* ignore */
  }
}

/** Waveform / Signal Anomaly chart after guided slot layout (section must have non-zero height). */
export function refreshSignalAnomalyPanelAfterLayout(section) {
  const sec = section ?? findMainGridPanelSection('variable');
  if (!sec) return;
  const canvas = sec.querySelector('#waveformChart');
  if (!canvas) return;

  const run = () => {
    try {
      window.Chart?.getChart?.(canvas)?.resize?.();
    } catch {
      /* ignore */
    }
  };

  run();
  requestAnimationFrame(() => {
    run();
    requestAnimationFrame(run);
  });
  window.setTimeout(run, 0);
}

/** Zero Source Intent HTML bias bars before staged/guided grow-in animations. */
export function primeSourceIntentHtmlBarsZero() {
  const sec = findMainGridPanelSection('sourceIntent');
  if (!sec) return;
  sec.querySelectorAll('[data-tl-source-intent-fill="1"]').forEach((el) => {
    el.style.width = '0%';
  });
  sec.querySelectorAll('[data-tl-source-intent-pct="1"]').forEach((el) => {
    el.textContent = '0%';
  });
}

function getMainGridSections(grid) {
  return Array.from(grid.querySelectorAll(':scope > section'));
}

function sectionFromEventTarget(grid, target) {
  let el = target;
  while (el && el !== grid) {
    if (el.tagName === 'SECTION' && el.parentElement === grid) return el;
    el = el.parentElement;
  }
  return null;
}

function normalizeGridSectionsForAutoPlacement(sections) {
  sections.forEach((s) => {
    s.classList.remove('col-span-1', 'row-start-2');
  });
}

function applyStoredPanelOrder(grid) {
  const sections = getMainGridSections(grid);
  if (sections.length !== 6) return;

  normalizeGridSectionsForAutoPlacement(sections);

  sections.forEach((s) => {
    const id = inferMainGridPanelId(s);
    if (id) s.dataset.tlPanelId = id;
  });

  let raw = null;
  try {
    raw = localStorage.getItem(PANEL_ORDER_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  if (!raw) return;

  let order;
  try {
    order = JSON.parse(raw);
  } catch {
    return;
  }
  if (!Array.isArray(order) || order.length !== 6) return;
  const allowed = new Set(PANEL_ORDER_IDS);
  if (!order.every((id) => allowed.has(id))) return;
  if (new Set(order).size !== 6) return;

  const byId = new Map(sections.map((s) => [s.dataset.tlPanelId, s]));
  if (order.some((id) => !byId.get(id))) return;

  order.forEach((id) => {
    const el = byId.get(id);
    if (el) grid.appendChild(el);
  });
}

function saveMainGridPanelOrder(grid) {
  const order = getMainGridSections(grid)
    .map((s) => s.dataset.tlPanelId)
    .filter(Boolean);
  if (order.length !== 6) return;
  try {
    localStorage.setItem(PANEL_ORDER_STORAGE_KEY, JSON.stringify(order));
  } catch {
    /* ignore */
  }
}

function afterPanelReorderReflow() {
  requestAnimationFrame(() => {
    if (window.Chart?.getChart) {
      document.querySelectorAll('canvas').forEach((canvas) => {
        window.Chart.getChart(canvas)?.resize?.();
      });
    }
    window.dispatchEvent(new Event('resize'));
  });
}

const PANEL_FS_TRANSITION_MS = 260;

/** @type {{ overlay: HTMLElement; section: HTMLElement; placeholder: HTMLElement; grid: HTMLElement; expandBtn: HTMLElement | null; onKeyDown: (e: KeyboardEvent) => void; closeTimer: ReturnType<typeof setTimeout> | null } | null} */
let panelFullscreenState = null;

function panelFsIsOpen() {
  return panelFullscreenState != null;
}

function panelFsAriaLabel(section) {
  const h2 = section.querySelector('h2');
  const t = h2?.textContent?.trim();
  return t ? `Expanded: ${t}` : 'Expanded panel';
}

function syncFullscreenLaunchState(section, expanded) {
  const btn = section?.querySelector?.('[data-tl-panel-fullscreen="1"]');
  if (!btn) return;
  btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
  btn.setAttribute('aria-label', expanded ? 'Exit fullscreen' : 'Expand panel');
}

function afterPanelFullscreenReflow() {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (window.Chart?.getChart) {
        document.querySelectorAll('canvas').forEach((canvas) => {
          window.Chart.getChart(canvas)?.resize?.();
        });
      }
      window.dispatchEvent(new Event('resize'));
    });
  });
}

/**
 * Hard reset: even if state was partially corrupted (overlay removed but state
 * still set, or vice versa), null the state and purge any orphan FS DOM nodes
 * so the dragstart and FS-click handlers stop bailing on stale state.
 * Use this on dashboard mount to guarantee a clean slate after HMR / StrictMode
 * remounts, where the close path may otherwise be a no-op.
 */
function forceResetPanelFullscreen() {
  try {
    closePanelFullscreen(true);
  } catch {
    /* ignore */
  }
  panelFullscreenState = null;
  try {
    document.querySelectorAll('[data-tl-panel-fs-overlay="1"]').forEach((el) => el.remove());
  } catch {
    /* ignore */
  }
  try {
    document.querySelectorAll('[data-tl-grid-placeholder="1"]').forEach((el) => el.remove());
  } catch {
    /* ignore */
  }
  try {
    document.querySelectorAll('section.tl-panel-fs-section').forEach((s) =>
      s.classList.remove('tl-panel-fs-section'),
    );
  } catch {
    /* ignore */
  }
}

/**
 * @param {boolean} [immediate] skip exit animation (e.g. dashboard unmount)
 */
function closePanelFullscreen(immediate) {
  const state = panelFullscreenState;
  if (!state) return;

  if (state.closeTimer != null) {
    window.clearTimeout(state.closeTimer);
    state.closeTimer = null;
  }

  const { overlay, section, placeholder, expandBtn, grid } = state;
  document.removeEventListener('keydown', state.onKeyDown, true);

  const restore = () => {
    if (panelFullscreenState !== state) return;
    panelFullscreenState = null;
    state.closeTimer = null;
    section.classList.remove('tl-panel-fs-section');
    if (placeholder.isConnected) {
      placeholder.replaceWith(section);
    } else {
      grid.appendChild(section);
    }
    overlay.remove();
    syncFullscreenLaunchState(section, false);
    afterPanelFullscreenReflow();
    expandBtn?.focus?.();
  };

  const fast = immediate || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (fast) {
    overlay.classList.remove('tl-panel-fs-open');
    restore();
    return;
  }

  overlay.classList.remove('tl-panel-fs-open');
  state.closeTimer = window.setTimeout(restore, PANEL_FS_TRANSITION_MS);
}

/**
 * @param {HTMLElement} section
 * @param {HTMLElement} grid
 * @param {HTMLElement | null} expandBtn
 */
function openPanelFullscreen(section, grid, expandBtn) {
  if (panelFsIsOpen()) {
    closePanelFullscreen(true);
  }

  const rect = section.getBoundingClientRect();
  const placeholder = document.createElement('div');
  placeholder.className = 'tl-panel-grid-placeholder';
  placeholder.setAttribute('aria-hidden', 'true');
  placeholder.dataset.tlGridPlaceholder = '1';
  placeholder.style.minHeight = `${Math.max(Math.round(rect.height), 120)}px`;

  grid.insertBefore(placeholder, section);

  const overlay = document.createElement('div');
  overlay.className = 'tl-panel-fs-overlay';
  overlay.setAttribute('data-tl-panel-fs-overlay', '1');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', panelFsAriaLabel(section));

  const backdrop = document.createElement('div');
  backdrop.className = 'tl-panel-fs-backdrop';
  backdrop.setAttribute('data-tl-panel-fs-backdrop', '1');

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'tl-panel-fs-close';
  closeBtn.setAttribute('data-tl-panel-fs-close', '1');
  closeBtn.setAttribute('aria-label', 'Close expanded panel');
  closeBtn.innerHTML = '✕';

  const sheet = document.createElement('div');
  sheet.className = 'tl-panel-fs-sheet';
  sheet.appendChild(section);
  section.classList.add('tl-panel-fs-section');

  overlay.appendChild(backdrop);
  overlay.appendChild(closeBtn);
  overlay.appendChild(sheet);
  document.body.appendChild(overlay);

  // Match overlay appearance with current theme filter (dark/light + brightness).
  // This mirrors ribbon overlays: the dashboard uses a CSS filter to simulate light mode.
  const shell = document.querySelector('.dashboard-shell');
  const currentFilter = shell?.style?.filter || '';
  if (currentFilter) overlay.style.filter = currentFilter;

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closePanelFullscreen();
    }
  };

  panelFullscreenState = {
    overlay,
    section,
    placeholder,
    grid,
    expandBtn: expandBtn ?? null,
    onKeyDown,
    closeTimer: null,
  };

  document.addEventListener('keydown', onKeyDown, true);

  const onBackdropClick = (e) => {
    if (e.target === backdrop) closePanelFullscreen();
  };
  backdrop.addEventListener('click', onBackdropClick);
  closeBtn.addEventListener('click', () => closePanelFullscreen());

  const openNow = () => {
    overlay.classList.add('tl-panel-fs-open');
    syncFullscreenLaunchState(section, true);
    afterPanelFullscreenReflow();
  };

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    openNow();
  } else {
    requestAnimationFrame(() => {
      requestAnimationFrame(openNow);
    });
  }
}

function releaseChromeAdornmentsBeforeRemove(chrome, section) {
  const idBadge = chrome.querySelector('[data-tl-authenticity-id="1"]');
  if (idBadge) {
    const row = section.querySelector('.tl-panel-authenticity-header');
    if (row) row.appendChild(idBadge);
  }
  const logs = chrome.querySelector('[data-tl-view-logs="1"]');
  const detLayout = section.querySelector('[data-tl-detection-layout="1"]');
  if (logs && detLayout) {
    const header = detLayout.querySelector(':scope > div.flex.items-start.mb-2');
    if (header) header.appendChild(logs);
  }
  const videoAnomaly = chrome.querySelector('[data-tl-video-anomaly-badge="1"]');
  if (videoAnomaly) {
    const vh = section.querySelector('#panel-video .tl-panel-video-header');
    if (vh) vh.appendChild(videoAnomaly);
  }
}

function attachChromeAdornments(section, chrome, expandBtn) {
  const pid = section.dataset.tlPanelId;
  if (pid === 'map') {
    chrome.classList.add('tl-panel-chrome--map-context');
  } else {
    chrome.classList.remove('tl-panel-chrome--map-context');
  }

  if (pid === 'authenticity') {
    const idBadge = section.querySelector('[data-tl-authenticity-id="1"]');
    if (idBadge) chrome.insertBefore(idBadge, expandBtn);
  }

  if (pid === 'detection' && section.querySelector('[data-tl-detection-layout="1"]')) {
    let logs = section.querySelector('[data-tl-view-logs="1"]');
    if (!logs) {
      logs = document.createElement('button');
      logs.type = 'button';
      logs.setAttribute('data-tl-view-logs', '1');
      logs.setAttribute('aria-label', 'View detection logs');
      logs.className =
        'tl-panel-chrome-viewlogs text-[10px] text-neon-cyan hover:text-white transition-colors border border-neon-cyan/30 px-2 py-1 rounded hover:bg-neon-cyan/10 whitespace-nowrap';
      logs.textContent = 'View Logs';
    }
    chrome.insertBefore(logs, expandBtn);
  }

  if (pid === 'variable') {
    const videoPanel = section.querySelector('#panel-video');
    const videoActive = videoPanel?.classList.contains('opacity-100');
    if (videoActive) {
      const badge = section.querySelector('[data-tl-video-anomaly-badge="1"]');
      if (badge) chrome.insertBefore(badge, expandBtn);
    }
  }
}

/**
 * iOS-style reorder: drag the grip on a panel onto another slot to insert and shift others.
 * Call again after replacing a full panel (e.g. video frame-anomaly) so handles stay wired.
 */
export function initPanelReorder() {
  disposePanelReorder?.();
  disposePanelReorder = null;

  const grid = document.querySelector('main.grid');
  if (!grid) return;

  applyStoredPanelOrder(grid);

  const sections = getMainGridSections(grid);
  if (sections.length !== 6) return;

  normalizeGridSectionsForAutoPlacement(sections);

  sections.forEach((s) => {
    const id = inferMainGridPanelId(s);
    if (id) s.dataset.tlPanelId = id;
  });

  if (sections.some((s) => !s.dataset.tlPanelId)) return;

  grid.querySelectorAll('.tl-panel-chrome').forEach((c) => {
    const sec = c.closest('section');
    if (sec) releaseChromeAdornmentsBeforeRemove(c, sec);
    c.remove();
  });

  sections.forEach((section) => {
    const chrome = document.createElement('div');
    chrome.className = 'tl-panel-chrome';
    chrome.setAttribute('data-tl-panel-chrome', '1');

    const expandBtn = document.createElement('button');
    expandBtn.type = 'button';
    expandBtn.setAttribute('data-tl-panel-fullscreen', '1');
    expandBtn.setAttribute('aria-label', 'Expand panel');
    expandBtn.setAttribute('aria-expanded', 'false');
    expandBtn.className = 'tl-panel-fs-launch tl-panel-chrome-btn';
    expandBtn.draggable = false;
    expandBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>`;

    // Use a non-button element here: Chromium swallows native HTML5 drag from
    // <button draggable="true"> children of a click target, so dragstart never
    // fires. A div with role/tabindex keeps a11y while letting the gesture run.
    const handle = document.createElement('div');
    handle.setAttribute('role', 'button');
    handle.setAttribute('tabindex', '0');
    handle.setAttribute('data-tl-panel-drag-handle', '1');
    handle.setAttribute('aria-label', 'Drag to reorder panel');
    handle.className = 'tl-panel-drag-handle tl-panel-chrome-btn';
    handle.draggable = true;
    handle.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="9" cy="5" r="1" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="9" cy="19" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="5" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="19" r="1" fill="currentColor" stroke="none"/></svg>`;

    chrome.appendChild(expandBtn);
    chrome.appendChild(handle);
    attachChromeAdornments(section, chrome, expandBtn);
    section.appendChild(chrome);
  });

  const ac = new AbortController();
  const { signal } = ac;

  // Track the most recently highlighted drop target so dragover can avoid the
  // O(N) full-grid sweep that was making drag feel sluggish.
  let lastDropTarget = null;
  const clearDropHighlight = () => {
    getMainGridSections(grid).forEach((s) => s.classList.remove('tl-panel-drop-target'));
    lastDropTarget = null;
  };

  const onFullscreenLaunchClick = (e) => {
    const btn = e.target?.closest?.('[data-tl-panel-fullscreen="1"]');
    if (!btn) return;
    const section = btn.closest('section');
    if (!section?.dataset?.tlPanelId) {
      console.warn('[TL] Panel FS: clicked section is missing tlPanelId, click ignored');
      return;
    }

    // Self-heal: if state is set but the overlay or section is no longer
    // attached, the close branch below would do nothing useful. Reset and
    // proceed to open as if no panel were currently fullscreened.
    if (
      panelFullscreenState &&
      (!panelFullscreenState.overlay?.isConnected || !panelFullscreenState.section?.isConnected)
    ) {
      console.warn('[TL] Panel FS: detected orphaned panelFullscreenState; resetting');
      panelFullscreenState = null;
    }

    if (panelFullscreenState?.section === section) {
      e.preventDefault();
      e.stopPropagation();
      closePanelFullscreen();
      return;
    }

    const gridEl = section.closest('main.grid');
    if (!gridEl) return;
    if (section.parentElement !== gridEl) {
      // Section was wrapped or moved out of the grid; warn for diagnostics
      // but don't block the user.
      console.warn(
        '[TL] Panel FS: section is not a direct child of main.grid; opening anyway',
        section.dataset.tlPanelId,
      );
    }

    e.preventDefault();
    e.stopPropagation();
    openPanelFullscreen(section, gridEl, btn);
  };
  document.addEventListener('click', onFullscreenLaunchClick, { capture: true, signal });

  grid.addEventListener(
    'dragstart',
    (e) => {
      // Self-heal: orphaned panelFullscreenState would otherwise preventDefault
      // every drag attempt forever.
      if (
        panelFullscreenState &&
        (!panelFullscreenState.overlay?.isConnected || !panelFullscreenState.section?.isConnected)
      ) {
        panelFullscreenState = null;
      }
      if (panelFsIsOpen()) {
        e.preventDefault();
        return;
      }
      const handle = e.target?.closest?.('[data-tl-panel-drag-handle="1"]');
      if (!handle || !grid.contains(handle)) return;
      const section = handle.closest('section');
      if (!section || section.parentElement !== grid) return;
      const id = section.dataset.tlPanelId;
      if (!id) return;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', id);
      section.classList.add('tl-panel-dragging');
      lastDropTarget = null;
      // Suppress the chunky 30x30 grip-button drag ghost; a 1x1 transparent
      // canvas keeps the pointer responsive without compositor overhead.
      try {
        const img = document.createElement('canvas');
        img.width = 1;
        img.height = 1;
        e.dataTransfer.setDragImage(img, 0, 0);
      } catch {
        /* ignore */
      }
    },
    { signal },
  );

  grid.addEventListener(
    'dragend',
    () => {
      getMainGridSections(grid).forEach((s) => s.classList.remove('tl-panel-dragging'));
      clearDropHighlight();
    },
    { signal },
  );

  grid.addEventListener(
    'dragover',
    (e) => {
      if (panelFsIsOpen()) return;
      const section = sectionFromEventTarget(grid, e.target);
      if (!section) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      // Hot path: same hovered section as last frame -> no DOM writes.
      if (lastDropTarget === section) return;
      if (lastDropTarget && lastDropTarget !== section) {
        lastDropTarget.classList.remove('tl-panel-drop-target');
      }
      section.classList.add('tl-panel-drop-target');
      lastDropTarget = section;
    },
    { signal },
  );

  grid.addEventListener(
    'dragleave',
    (e) => {
      const section = sectionFromEventTarget(grid, e.target);
      if (!section) return;
      const related = e.relatedTarget;
      if (related && section.contains(related)) return;
      section.classList.remove('tl-panel-drop-target');
      if (lastDropTarget === section) lastDropTarget = null;
    },
    { signal },
  );

  grid.addEventListener(
    'drop',
    (e) => {
      if (panelFsIsOpen()) return;
      e.preventDefault();
      const dropSection = sectionFromEventTarget(grid, e.target);
      clearDropHighlight();
      if (!dropSection) return;

      const fromId = e.dataTransfer.getData('text/plain');
      const toId = dropSection.dataset.tlPanelId;
      if (!fromId || !toId || fromId === toId) return;

      const order = getMainGridSections(grid).map((s) => s.dataset.tlPanelId);
      if (order.length !== 6) return;
      const fromIdx = order.indexOf(fromId);
      const toIdx = order.indexOf(toId);
      if (fromIdx < 0 || toIdx < 0) return;

      const next = order.slice();
      next.splice(fromIdx, 1);
      next.splice(toIdx, 0, fromId);

      const byId = new Map(getMainGridSections(grid).map((s) => [s.dataset.tlPanelId, s]));
      next.forEach((id) => {
        const el = byId.get(id);
        if (el) grid.appendChild(el);
      });

      saveMainGridPanelOrder(grid);
      afterPanelReorderReflow();
    },
    { signal },
  );

  disposePanelReorder = () => {
    closePanelFullscreen(true);
    ac.abort();
    disposePanelReorder = null;
  };
}

function initTruthBotChat() {
  const overlay = document.getElementById('tl-chat-overlay');
  const panel = document.getElementById('chat-panel');
  const fab = document.querySelector('[data-tl-chat-fab="1"]');
  const backdrop = document.querySelector('[data-tl-chat-backdrop="1"]');
  if (!overlay || !panel || !fab) return () => {};

  function setOpen(open) {
    overlay.classList.toggle('tl-chat-overlay--open', open);
    overlay.setAttribute('aria-hidden', open ? 'false' : 'true');
    fab.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function toggle() {
    setOpen(!overlay.classList.contains('tl-chat-overlay--open'));
  }

  const onFabClick = (e) => {
    e.stopPropagation();
    toggle();
  };
  const onBackdropClick = () => setOpen(false);
  const onCloseClick = () => setOpen(false);

  fab.addEventListener('click', onFabClick);
  backdrop?.addEventListener('click', onBackdropClick);
  panel.querySelectorAll('[data-tl-chat-close="1"]').forEach((el) => {
    el.addEventListener('click', onCloseClick);
  });

  const onDocKey = (e) => {
    if (e.key !== 'Escape') return;
    if (!overlay.classList.contains('tl-chat-overlay--open')) return;
    setOpen(false);
  };
  document.addEventListener('keydown', onDocKey);

  window.toggleChat = toggle;

  return () => {
    document.removeEventListener('keydown', onDocKey);
    fab.removeEventListener('click', onFabClick);
    backdrop?.removeEventListener('click', onBackdropClick);
    panel.querySelectorAll('[data-tl-chat-close="1"]').forEach((el) => {
      el.removeEventListener('click', onCloseClick);
    });
    delete window.toggleChat;
    setOpen(false);
  };
}

export default function DashboardBase({ children, onReady }) {
  const navigate = useNavigate();
  const { setAnalysisInput, setDetected, setRevealMode, revealMode, detected } = useAnalysis();
  const chartsRef = useRef({ intent: null, sourceIntentPie: null, detection: null, traction: null, googlePopularity: null, waveform: null });
  const revealModeRef = useRef(revealMode);
  revealModeRef.current = revealMode;
  const detectedSnapshotRef = useRef(detected);
  detectedSnapshotRef.current = detected;
  const sanitizedHtml = useMemo(() => stripScriptsFromBody(dashboardRaw), []);
  const legacyHostRef = useRef(null);
  const [newAnalysisOpen, setNewAnalysisOpen] = useState(false);
  const suppressNewAnalysisClicksUntilRef = useRef(0);

  const closeNewAnalysis = () => {
    suppressNewAnalysisClicksUntilRef.current = Date.now() + 700;
    setNewAnalysisOpen(false);
  };

  useEffect(() => {
    // Mount legacy HTML ONCE. Subsequent React re-renders must not overwrite it.
    if (legacyHostRef.current && !legacyHostRef.current.dataset.tlMounted) {
      legacyHostRef.current.innerHTML = sanitizedHtml;
      legacyHostRef.current.dataset.tlMounted = '1';
    }

    // Defensive: clear any stale panel-fullscreen state. Without this, a
    // StrictMode remount or HMR-orphaned overlay can leave panelFullscreenState
    // pointing at a phantom section, after which every chrome FS click becomes
    // a phantom "close" (no visible effect) and every dragstart is preventDefault'd.
    // forceResetPanelFullscreen also purges orphan overlay / placeholder DOM
    // nodes so the close path doesn't no-op on partial corruption.
    forceResetPanelFullscreen();

    initLucide();
    tuneHeaderLayout();
    tuneTopRowLayoutAndSourceIntentPanel();
    tuneDetectionPanelLayout();
    tuneTractionPanelLayout();
    const cleanupAuthVerdict = installAuthenticityVerdictFromApmm();
    const cleanupApmmOutputPanel = installAuthenticityApmmOutputPanel();
    // Progressive fill + strip frames until model ready: all-at-once, or guided live video.
    const progressiveVideoDashboard =
      revealModeRef.current === 'allAtOnce' ||
      (revealModeRef.current === 'guided' && detectedSnapshotRef.current?.kind === 'video');
    try {
      window.__tlChartsRef = chartsRef;
      window.__tlStagedVideoDashboard = progressiveVideoDashboard;
    } catch {
      /* ignore */
    }
    if (progressiveVideoDashboard) {
      primeSourceIntentHtmlBarsZero();
    }
    const cleanupCharts = initChartsOnce(chartsRef, { empty: progressiveVideoDashboard });
    const cleanupMap = initPropagationMap({ empty: progressiveVideoDashboard && isPrototypeDemo });
    initPanelReorder();
    const cleanupRibbon = initRibbonOverlays();
    const cleanupChat = initTruthBotChat();
    onReady?.();

    const cleanupNewAnalysis = installNewAnalysisDelegate(() => {
      if (Date.now() < suppressNewAnalysisClicksUntilRef.current) return;
      setNewAnalysisOpen(true);
    });

    return () => {
      try {
        delete window.__tlChartsRef;
        delete window.__tlStagedVideoDashboard;
      } catch {
        /* ignore */
      }
      disposePanelReorder?.();
      cleanupRibbon?.();
      cleanupChat?.();
      cleanupMap?.();
      cleanupCharts?.();
      cleanupApmmOutputPanel?.();
      cleanupAuthVerdict?.();
      cleanupNewAnalysis?.();
      // StrictMode remount: child `onReady` may replace nodes (e.g. removes `#detectionChart`).
      // Clear host + `tlMounted` so the next mount reinjects fresh HTML and video setup can find canvases again.
      if (legacyHostRef.current) {
        try {
          legacyHostRef.current
            .querySelectorAll('main.grid > section')
            .forEach((section) => section?.__tlFsJustificationCleanup?.());
        } catch {
          /* ignore */
        }
        legacyHostRef.current.innerHTML = '';
        legacyHostRef.current.removeAttribute('data-tl-mounted');
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!newAnalysisOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') closeNewAnalysis();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [newAnalysisOpen]);

  function handleNewAnalyze(payload) {
    setDetected(null);
    const rm = payload?.revealMode === 'allAtOnce' ? 'allAtOnce' : 'guided';
    setRevealMode(rm);
    setAnalysisInput(payload);
    closeNewAnalysis();
    navigate(
      '/loading',
      isPrototypeDemo
        ? { state: { mediaType: detectMediaType(payload).kind, revealMode: rm } }
        : { state: { revealMode: rm } },
    );
  }

  return (
    <div className="dashboard-theme dashboard-shell relative">
      <div style={{ pointerEvents: newAnalysisOpen ? 'none' : 'auto' }}>
        <div ref={legacyHostRef} />
        {children}
      </div>
      {newAnalysisOpen && (
        <div
          className="tl-new-analysis-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="New analysis"
          onPointerDown={(e) => {
            // Never close on pointerdown; just stop propagation so underlying UI can't see it.
            if (e.target === e.currentTarget) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          onClick={(e) => {
            // Close on click so there is no click-through to the underlying header/ribbon.
            if (e.target !== e.currentTarget) return;
            e.preventDefault();
            e.stopPropagation();
            closeNewAnalysis();
          }}
        >
          <div className="tl-new-analysis-sheet" onPointerDown={(e) => e.stopPropagation()}>
            <div className="tl-new-analysis-header">
              <div>
                <div className="tl-new-analysis-title">New analysis</div>
                <div className="tl-new-analysis-subtitle">Upload a file, paste text, or provide a URL.</div>
              </div>
              <button
                type="button"
                className="tl-new-analysis-close"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  closeNewAnalysis();
                }}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div style={{ width: '100%' }}>
              <MediaInput onAnalyze={handleNewAnalyze} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

