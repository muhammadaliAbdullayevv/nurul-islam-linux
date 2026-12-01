import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { preloadLanguageDictionary } from './contexts/LanguageContext';
import { AppLanguage } from './types';
import { installGlobalErrorMonitor } from './utils/remoteAppConfig';
import './index.css';

installGlobalErrorMonitor();

if (Capacitor.isNativePlatform()) {
  // Native APK bundles assets locally; unregister any prior PWA service worker so APK updates apply immediately.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => reg.unregister());
    });
  }
  if ('caches' in window) {
    caches.keys().then((keys) => {
      keys.forEach((key) => caches.delete(key));
    });
  }
} else {
  const hadController = Boolean(navigator.serviceWorker?.controller);
  let reloadedForSw = false;
  if ('serviceWorker' in navigator && hadController) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloadedForSw) return;
      reloadedForSw = true;
      window.location.reload();
    });
  }
  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, reg) {
      if (!reg) return;
      // Check for fresh web deploys smoothly whenever the user returns to the tab
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          void reg.update();
        }
      });
    },
  });
}

async function bootstrapApp() {
  try {
    const saved = localStorage.getItem('nq_language');
    if (saved === 'uz_cyr' || saved === 'en' || saved === 'ru') {
      await Promise.race([
        preloadLanguageDictionary(saved as AppLanguage),
        new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
      ]);
    }
  } catch {
    // Fallback to synchronous uz_lat bundle cleanly
  }

  createRoot(document.getElementById('root')!).render(
    <AppErrorBoundary scope="root">
      <App />
    </AppErrorBoundary>
  );
}

void bootstrapApp();
