'use client';

import { useEffect } from 'react';

/**
 * Solo registra en producción: en dev interferiría con el HMR del servidor
 * de Next (ver docs/decisiones.md, fase 6).
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.error('No se pudo registrar el service worker', error);
    });
  }, []);

  return null;
}
