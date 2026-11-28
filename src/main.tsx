import { App } from '@app/App'
import '@base/design/styles.scss'
import React from 'react'
import ReactDOM from 'react-dom/client'

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element not found');
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
      <App />
  </React.StrictMode>,
);
