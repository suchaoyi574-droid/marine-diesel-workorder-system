import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// 在非本地 file:// 且非 Vite HMR 开发模式下自动注册 PWA 离线 Service Worker
if (
  typeof window !== 'undefined' &&
  window.location.protocol !== 'file:' &&
  !import.meta.env?.DEV &&
  'serviceWorker' in navigator
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // 忽略受限沙箱环境下的 SW 注册提示，不影响业务功能
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
