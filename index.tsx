import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

// Fix: Prevent multiple createRoot calls
const root = (window as any)._reactRoot || ReactDOM.createRoot(rootElement);
(window as any)._reactRoot = root;
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);