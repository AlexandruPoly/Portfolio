import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './styles.css';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

if (import.meta.env.DEV) {
  const logGlobalError = (label: string, error: unknown) => {
    // Surface runtime issues clearly in terminal/console during dev and Playwright runs.
    // eslint-disable-next-line no-console
    console.error(`[Global ${label}]`, error);
  };

  window.addEventListener('error', (event) => {
    logGlobalError('error', event.error ?? event.message);
  });

  window.addEventListener('unhandledrejection', (event) => {
    logGlobalError('unhandledrejection', event.reason);
  });
}
