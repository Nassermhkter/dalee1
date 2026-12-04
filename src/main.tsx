import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    // Clear any stale dev/old service workers & caches so latest changes appear immediately
    (async () => {
      try {
        const hadController = Boolean(navigator.serviceWorker.controller);
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if (hadController && regs.length > 0 && !sessionStorage.getItem('daleel_dev_sw_reset')) {
          sessionStorage.setItem('daleel_dev_sw_reset', '1');
          window.location.reload();
        }
      } catch {
        // ignore SW cleanup errors
      }
    })();
  } else {
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      const lastReload = Number(sessionStorage.getItem('daleel_sw_reloaded_at') || '0');
      if (Date.now() - lastReload < 10_000) return;
      refreshing = true;
      sessionStorage.setItem('daleel_sw_reloaded_at', String(Date.now()));
      window.location.reload();
    });

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        updateSW(true);
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        registration.update().catch(() => {});
        window.setInterval(() => {
          registration.update().catch(() => {});
        }, 60_000);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            registration.update().catch(() => {});
          }
        });
      },
    });
  }
}

createRoot(document.getElementById('root')!).render(<App />);
