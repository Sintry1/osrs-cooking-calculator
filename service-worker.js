// Service Worker for OSRS Cooking Profit Calculator
// Enables offline functionality and caching

// Bump this version string on every deploy that changes app.js/style.css/index.html
// so phones pick up the new files instead of serving the old cache.
const CACHE_NAME = 'osrs-cooking-calc-v2';
const urlsToCache = [
    './',
    './index.html',
    './style.css',
    './app.js',
    './manifest.json'
];

// Install event - cache files. skipWaiting() lets the new worker take over
// without waiting for every tab/app instance to close first.
self.addEventListener('install', (event) => {
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(urlsToCache))
            .catch((error) => console.log('Cache installation failed:', error))
    );
});

// Activate event - clean up old caches and take control of open pages immediately.
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => Promise.all(
            cacheNames.map((cacheName) => {
                if (cacheName !== CACHE_NAME) return caches.delete(cacheName);
            })
        )).then(() => self.clients.claim())
    );
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
    // For API requests, always try network first
    if (event.request.url.includes('prices.runescape.wiki')) {
        event.respondWith(
            fetch(event.request)
                .then((response) => {
                    const responseClone = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
                    return response;
                })
                .catch(() => caches.match(event.request))
        );
        return;
    }

    // For other requests, cache first, then network
    event.respondWith(
        caches.match(event.request).then((response) => {
            if (response) return response;
            return fetch(event.request).then((response) => {
                if (!response || response.status !== 200 || response.type === 'error') return response;
                const responseClone = response.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
                return response;
            });
        })
    );
});
