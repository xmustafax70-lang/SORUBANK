// Service Worker for SORUBANK PWA
const CACHE_NAME = 'sorubank-v5';
const urlsToCache = [
  './',
  './index.html',
  './manifest.json'
];

console.log('🚀 SORUBANK Service Worker v5 starting...');

// Install event
self.addEventListener('install', function(event) {
  console.log('SW: Install event');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function(cache) {
        console.log('SW: Caching basic files');
        return cache.addAll(urlsToCache);
      })
      .then(() => {
        console.log('SW: Cache basic files success');
        // Dinamik olarak CSS ve JS dosyalarını bul ve cache'le
        return fetch('./asset-manifest.json')
          .then(response => response.json())
          .then(manifest => {
            const filesToCache = [];
            Object.values(manifest.files).forEach(file => {
              if (file.endsWith('.js') || file.endsWith('.css')) {
                filesToCache.push(file);
              }
            });
            return caches.open(CACHE_NAME).then(cache => {
              return cache.addAll(filesToCache);
            });
          })
          .catch(err => {
            console.log('SW: Asset manifest not found, caching common files');
            // Eğer asset-manifest.json yoksa, genel dosyaları cache'le
            return caches.open(CACHE_NAME).then(cache => {
              return cache.addAll([
                './static/css/main.css',
                './static/js/main.js'
              ]).catch(() => {
                console.log('SW: Could not cache static files');
              });
            });
          });
      })
      .catch(function(error) {
        console.log('SW: Cache failed:', error);
      })
  );
  // Yeni SW'yi hemen aktif et
  self.skipWaiting();
});

// Fetch event - Güçlü offline stratejisi
self.addEventListener('fetch', function(event) {
  // Navigation istekleri (HTML)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html')
        .then(function(response) {
          if (response) {
            return response;
          }
          return fetch('./index.html').then(function(fetchResponse) {
            return caches.open(CACHE_NAME).then(function(cache) {
              cache.put('./index.html', fetchResponse.clone());
              return fetchResponse;
            });
          });
        })
        .catch(() => {
          return caches.match('./index.html');
        })
    );
    return;
  }
  
  // Diğer kaynaklar için cache-first stratejisi
  event.respondWith(
    caches.match(event.request)
      .then(function(response) {
        // Cache'de varsa döndür
        if (response) {
          return response;
        }
        
        // Network'ten çekmeyi dene
        return fetch(event.request.clone()).then(function(fetchResponse) {
          // Sadece başarılı response'ları cache'le
          if (!fetchResponse || fetchResponse.status !== 200 || fetchResponse.type !== 'basic') {
            return fetchResponse;
          }
          
          // Önemli dosyaları cache'le
          if (event.request.url.includes('.js') || 
              event.request.url.includes('.css') || 
              event.request.url.includes('.html') ||
              event.request.url.includes('manifest.json')) {
            
            const responseToCache = fetchResponse.clone();
            caches.open(CACHE_NAME)
              .then(function(cache) {
                cache.put(event.request, responseToCache);
              });
          }
          
          return fetchResponse;
        }).catch(function() {
          // Network başarısız, cache'den serve et
          if (event.request.destination === 'document') {
            return caches.match('./index.html');
          }
          
          // Diğer kaynaklar için de cache'den dönmeye çalış
          return caches.match(event.request);
        });
      })
  );
});

// Activate event
self.addEventListener('activate', function(event) {
  console.log('SW: Activate event');
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.map(function(cacheName) {
          if (cacheName !== CACHE_NAME) {
            console.log('SW: Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  // Tüm client'ları kontrol et
  return self.clients.claim();
});