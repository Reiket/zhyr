import { App } from '@app/App'
import '@base/design/styles.scss'
import { initTelegramApp } from '@base/core/telegram'
import React from 'react'
import ReactDOM from 'react-dom/client'

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element not found');
}

initTelegramApp();

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
      <App />
  </React.StrictMode>,
);
