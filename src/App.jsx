import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';

import './styles/global.css';
import './styles/theme.css';
import './styles/layout.css';
import 'leaflet/dist/leaflet.css';

// Reuse the existing design tokens/components from both exports.
import '../Landing Page for User input/styles.css';
import '../Main Screen/styles.css';

import LandingPage from './pages/LandingPage.jsx';
import LoadingScreen from './pages/LoadingScreen.jsx';
import DashboardText from './pages/DashboardText.jsx';
import DashboardImage from './pages/DashboardImage.jsx';
import DashboardVideo from './pages/DashboardVideo.jsx';
import DashboardDemo from './pages/DashboardDemo.jsx';
import HomeUnified from './pages/HomeUnified.jsx';
import { IS_SHOWCASE } from './config/showcase.js';

/**
 * Application routes. All dashboard variants share `DashboardBase` + embedded Main Screen HTML.
 */
export default function App() {
  if (IS_SHOWCASE) {
    return (
      <Routes>
        <Route path="/" element={<HomeUnified />} />
        <Route path="/loading" element={<LoadingScreen />} />
        <Route path="/demo" element={<DashboardDemo />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<HomeUnified />} />
      <Route path="/legacy" element={<LandingPage />} />
      <Route path="/loading" element={<LoadingScreen />} />
      <Route path="/dashboard/text" element={<DashboardText />} />
      <Route path="/dashboard/image" element={<DashboardImage />} />
      <Route path="/dashboard/video" element={<DashboardVideo />} />
      <Route path="/demo" element={<DashboardDemo />} />
      <Route path="/dashboard" element={<Navigate to="/" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

