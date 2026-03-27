import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AnalysisProvider } from './context/AnalysisContext.jsx';

// Provider order: analysis state → router → App (see README for architecture).

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AnalysisProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </AnalysisProvider>
  </React.StrictMode>,
);

