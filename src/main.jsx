// src/main.jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './contexts/AuthContext.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import './index.css'; // ← global styles

// Global error logging
window.addEventListener('error', (e) => {
  console.error('[GLOBAL ERROR]', e.message, {
    file: e.filename, line: e.lineno, col: e.colno, error: e.error
  });
});
window.addEventListener('unhandledrejection', (e) => {
  console.error('[UNHANDLED REJECTION]', e.reason);
});

// Assert and mount
const rootEl = document.getElementById('root');
if (!rootEl) {
  console.error('[BOOT] Missing #root in index.html');
} else {
  // Minimal pre-mount placeholder (uses index.css spinner)
  rootEl.innerHTML = `
    <div style="padding:24px;display:flex;align-items:center;gap:10px;font:14px/1.4 Inter, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial">
      <span class="spinner"></span> Booting…
    </div>
  `;

  try {
    ReactDOM.createRoot(rootEl).render(
      <React.StrictMode>
        <ErrorBoundary>
          <AuthProvider>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </AuthProvider>
        </ErrorBoundary>
      </React.StrictMode>
    );
    console.log('[BOOT] React mounted.');
  } catch (err) {
    console.error('[BOOT] React failed to mount:', err);
  }
}
