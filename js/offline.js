export const CACHE_NAME = 'discipulus12-v1';
export const CACHE_SHELL = [
  '/',
  '/src/body.html',
  '/style.css',
  '/js/data.js',
  '/js/sm2.js',
  '/js/storage.js',
  '/js/offline.js',
  '/js/ui.js',
  '/js/app.js'
];

export const CACHE_VIDEO = 'discipulus12-videos-v1';

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    console.warn('Service Worker non supporté');
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    console.log('SW enregistré:', registration.scope);
    
    registration.addEventListener('updatefound', () => {
      const newWorker = registration.installing;
      newWorker.addEventListener('statechange', () => {
        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
          showUpdateAvailable();
        }
      });
    });
    
    return registration;
  } catch (e) {
    // SW registration failed (e.g., 404 on sw.js) — continue without offline support
    console.warn('Service Worker indisponible, mode dégradé activé:', e.message);
    return null;
  }
}

function showUpdateAvailable() {
  const event = new CustomEvent('sw-update-available');
  window.dispatchEvent(event);
}

export function getNetworkStatus() {
  return navigator.onLine ? 'online' : 'offline';
}

export function setupNetworkListeners(onChange) {
  const updateStatus = () => onChange(getNetworkStatus());
  window.addEventListener('online', updateStatus);
  window.addEventListener('offline', updateStatus);
  return () => {
    window.removeEventListener('online', updateStatus);
    window.removeEventListener('offline', updateStatus);
  };
}

export async function cacheVideo(videoUrl) {
  if (!('caches' in window)) return false;
  
  try {
    const cache = await caches.open(CACHE_VIDEO);
    const response = await fetch(videoUrl, { mode: 'cors', credentials: 'omit' });
    
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    
    await cache.put(videoUrl, response.clone());
    return true;
  } catch (e) {
    console.error('Échec mise en cache vidéo:', e);
    return false;
  }
}

export async function isVideoCached(videoUrl) {
  if (!('caches' in window)) return false;
  
  try {
    const cache = await caches.open(CACHE_VIDEO);
    const response = await cache.match(videoUrl);
    return !!response;
  } catch {
    return false;
  }
}

export async function getCachedVideo(videoUrl) {
  if (!('caches' in window)) return null;
  
  try {
    const cache = await caches.open(CACHE_VIDEO);
    return await cache.match(videoUrl);
  } catch {
    return null;
  }
}

export async function deleteCachedVideo(videoUrl) {
  if (!('caches' in window)) return false;
  
  try {
    const cache = await caches.open(CACHE_VIDEO);
    return await cache.delete(videoUrl);
  } catch {
    return false;
  }
}

export async function getCacheStatus(videoUrl) {
  const cached = await isVideoCached(videoUrl);
  const online = navigator.onLine;
  
  if (online && cached) return 'fresh';
  if (!online && cached) return 'stale';
  if (online && !cached) return 'online-only';
  return 'unavailable';
}

export function createOfflineIndicator() {
  const indicator = document.createElement('div');
  indicator.id = 'offline-status-indicator';
  indicator.setAttribute('role', 'status');
  indicator.setAttribute('aria-live', 'polite');
  indicator.className = 'offline-indicator';
  indicator.innerHTML = `
    <span class="indicator-dot" aria-hidden="true"></span>
    <span class="indicator-text">En ligne</span>
  `;
  return indicator;
}

export function updateOfflineIndicator(element, status) {
  if (!element) return;
  
  const dot = element.querySelector('.indicator-dot');
  const text = element.querySelector('.indicator-text');
  
  element.className = 'offline-indicator';
  
  switch (status) {
    case 'fresh':
    case 'online':
      element.classList.add('status-online');
      if (dot) dot.className = 'indicator-dot';
      if (text) text.textContent = 'En ligne';
      element.setAttribute('data-status', 'online');
      break;
    case 'stale':
    case 'offline':
      element.classList.add('status-offline');
      if (dot) dot.className = 'indicator-dot';
      if (text) text.textContent = 'Hors ligne (données locales)';
      element.setAttribute('data-status', 'offline');
      break;
    case 'unavailable':
      element.classList.add('status-unavailable');
      if (dot) dot.className = 'indicator-dot';
      if (text) text.textContent = 'Hors ligne (données périmées)';
      element.setAttribute('data-status', 'unavailable');
      break;
    default:
      element.classList.add('status-online');
      if (dot) dot.className = 'indicator-dot';
      if (text) text.textContent = 'En ligne';
      element.setAttribute('data-status', 'online');
  }
}

export async function precacheShell() {
  if (!('caches' in window)) return;
  
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CACHE_SHELL.map(url => new Request(url, { cache: 'reload' })));
    console.log('Shell précaché');
  } catch (e) {
    console.warn('Précache partiel:', e);
  }
}

export function setupPeriodicSync() {
  if ('serviceWorker' in navigator && 'periodicSync' in registration) {
    navigator.serviceWorker.ready.then(reg => {
      reg.periodicSync.register('check-updates', { minInterval: 24 * 60 * 60 * 1000 })
        .catch(() => {});
    });
  }
}

export function requestPersistentStorage() {
  if ('storage' in navigator && 'persist' in navigator.storage) {
    navigator.storage.persist().then(granted => {
      console.log('Stockage persistant:', granted ? 'accordé' : 'refusé');
    });
  }
}

export function estimateStorage() {
  if ('storage' in navigator && 'estimate' in navigator.storage) {
    return navigator.storage.estimate();
  }
  return Promise.resolve({ quota: 0, usage: 0 });
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} Go`;
}