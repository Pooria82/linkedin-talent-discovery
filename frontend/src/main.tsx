import React from 'react';
import ReactDOM from 'react-dom/client';
import { ToastProvider } from './components/common/Toast';
import App from './App';
import '@fontsource-variable/dm-sans';
import './index.css';
import './explorer.css';
import './shell.css';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const root = document.getElementById('root');
if (!root) throw new Error('Missing application root');
ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ToastProvider>
        <App />
      </ToastProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
