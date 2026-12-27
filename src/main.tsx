import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import CrashScreen from './components/CrashScreen';
import ErrorBoundary from './components/ErrorBoundary';
import { watchForErrors } from './utils/errorLog';
import './styles.css';

watchForErrors();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary fallback={<CrashScreen />}>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
