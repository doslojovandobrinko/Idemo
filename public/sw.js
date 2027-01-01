const BUILD_HASH = '__IDEMO_BUILD_HASH__';
const CACHE_VERSION = BUILD_HASH.startsWith('__') ? 'v9-dev' : `v9-${BUILD_HASH}`;
const STATIC_CACHE = `idemo-static-${CACHE_VERSION}`;
const IMAGE_CACHE = 'idemo-images-v9';
const FONT_CACHE = 'idemo-fonts-v9';
const ONBOARDING_MEDIA_CACHE_VERSION = 'v1';
const ONBOARDING_MEDIA_CACHE = `idemo-onboarding-media-${ONBOARDING_MEDIA_CACHE_VERSION}`;

const IS_DEV_OR_PREVIEW =
  self.location.hostname === 'localhost' ||
  self.location.hostname === '127.0.0.1' ||
  self.location.hostname.includes('ais-dev-') ||
  self.location.hostname.includes('ais-pre-');

// Shell & Vite bundle assets injected at build time for single-visit offline cold launch
const INJECTED_PRECACHE_ASSETS = '__IDEMO_PRECACHE_ASSETS__';
const PRECACHE_ASSETS = Array.isArray(INJECTED_PRECACHE_ASSETS)
  ? INJECTED_PRECACHE_ASSETS
  : [
      '/',
      '/index.html',
      '/manifest.json',
      '/idemo_app_store_icon.svg',
      '/idemo_icon_180.png',
      '/idemo_icon_192.png',
      '/idemo_icon_512.png',
      '/idemo_hero_custom.png?v=2'
    ];

// Lightweight WebP onboarding posters (~86 KB combined) for instant offline fallback
const ONBOARDING_POSTER_ASSETS = [
  '/media/onboarding/01-discover-poster.webp?v=1',
  '/media/onboarding/02-plan-poster.webp?v=1',
  '/media/onboarding/03-connect-poster.webp?v=1'
];

const inFlightVideoCaches = new Set();

const OFFLINE_SETUP_HTML = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>IDEMO Offline Setup</title><style>body{background:#FAF9F5;color:#23251E;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:max(24px,env(safe-area-inset-top)) 24px max(24px,env(safe-area-inset-bottom));text-align:center}.box{max-width:340px;padding:32px 24px;border-radius:20px;background:#FFFFFF;box-shadow:0 12px 30px rgba(0,0,0,0.06);border:1px solid rgba(35,37,30,0.08)}.tag{font-size:10px;font-weight:900;letter-spacing:2px;color:#800020;text-transform:uppercase;margin-bottom:10px}.title{font-size:19px;font-weight:800;line-height:1.35;margin:0 0 12px;color:#23251E}.desc{font-size:13.5px;line-height:1.55;color:#55574E;margin:0 0 22px}.btn{display:inline-block;background:#800020;color:#FFF;padding:12px 24px;border-radius:12px;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase}</style></head><body><div class="box"><div class="tag">IDEMO</div><h1 class="title">Connect once to get IDEMO ready for offline use.</h1><p class="desc">Once loaded online, your saved plans and destination recommendations stay available without internet.</p><a href="/" class="btn" onclick="window.location.reload();return false;">Try Again</a></div></body></html>`;

// Helper to determine if a request qualifies for the font cache
const isFontRequest = (url, request) => {
  return (
    request.destination === 'font' ||
    url.host.includes('fonts.googleapis.com') ||
    url.host.includes('fonts.gstatic.com') ||
    url.pathname.match(/\.(woff|woff2|ttf|otf|eot)/i)
  );
};

// Helper to determine if a request qualifies for the image cache
const isImageRequest = (url, request) => {
  if (
    url.searchParams.has('import') ||
    request.destination === 'script' ||
    request.destination === 'video' ||
    url.pathname.startsWith('/src/') ||
    url.pathname.toLowerCase().endsWith('.mp4')
  ) {
    return false;
  }
  return (
    request.destination === 'image' ||
    url.pathname.includes('/assets/images/') ||
    url.pathname.includes('/storage/v1/object/public/idemo-public-assets/') ||
    url.pathname.match(/\.(png|jpg|jpeg|gif|svg|webp|ico)$/i)
  );
};

const isSupabasePublicAssetRequest = (url) => {
  return (
    url.origin !== self.location.origin &&
    (url.pathname.includes('/storage/v1/object/public/idemo-public-assets/') ||
      url.pathname.includes('/storage/v1/object/public/onboarding/'))
  );
};

// NEVER intercept or cache private/signed Supabase Storage URLs (e.g., partner-passports)
const isPrivateOrSignedStorageRequest = (url) => {
  const path = url.pathname.toLowerCase();
  return (
    path.includes('/storage/v1/object/sign/') ||
    path.includes('/storage/v1/render/image/sign/') ||
    path.includes('/storage/v1/object/authenticated/') ||
    path.includes('/partner-passports/') ||
    (path.includes('/storage/v1/') && url.searchParams.has('token'))
  );
};

// Verify that a response actually contains cacheable public image bytes and not an SPA HTML fallback or private media
const isValidImageResponse = (response) => {
  if (!response || response.status !== 200) return false;
  const cacheControl = (response.headers.get('cache-control') || '').toLowerCase();
  if (cacheControl.includes('no-store') || cacheControl.includes('private')) return false;
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  return contentType.startsWith('image/');
};

// Helper to check if asset name contains a build hash (Vite base64url / alphanumeric hashes)
const isImmutableAsset = (url) => {
  return (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/assets/') ||
      Boolean(url.pathname.match(/-[a-zA-Z0-9_-]{8,}\.(js|css|woff2|png|jpg|jpeg|webp)$/i)))
  );
};

// Helper to determine if a request targets local or Supabase CDN onboarding MP4 video assets
const isOnboardingVideoRequest = (url) => {
  const isLocalOnboardingMp4 =
    url.origin === self.location.origin &&
    url.pathname.startsWith('/media/onboarding/') &&
    url.pathname.endsWith('.mp4');
  const isSupabaseOnboardingMp4 =
    (url.pathname.includes('/storage/v1/object/public/onboarding/') ||
      url.pathname.includes('/storage/v1/object/public/idemo-public-assets/onboarding/')) &&
    url.pathname.endsWith('.mp4');
  return isLocalOnboardingMp4 || isSupabaseOnboardingMp4;
};

// Verify that a response contains valid MP4/video bytes
const isValidVideoResponse = (response) => {
  if (!response || response.status !== 200) return false;
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  return contentType.startsWith('video/');
};

// Build an HTTP 206 Partial Content response from a cached full 200 OK video response (required for Safari/iOS & seeking)
const buildVideoRangeResponse = async (fullResponse, rangeHeader) => {
  const buffer = await fullResponse.arrayBuffer();
  const total = buffer.byteLength;
  const match = /^bytes=(\d*)-(\d*)$/i.exec((rangeHeader || '').trim());

  if (!match) {
    return new Response(buffer, {
      status: 200,
      statusText: 'OK',
      headers: {
        'Content-Type': fullResponse.headers.get('content-type') || 'video/mp4',
        'Content-Length': String(total),
        'Accept-Ranges': 'bytes'
      }
    });
  }

  let start;
  let end;
  if (match[1] === '' && match[2] !== '') {
    const suffixLength = parseInt(match[2], 10);
    start = Math.max(0, total - suffixLength);
    end = total - 1;
  } else {
    start = match[1] ? parseInt(match[1], 10) : 0;
    end = match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
  }

  if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || start >= total || start > end) {
    return new Response(null, {
      status: 416,
      statusText: 'Range Not Satisfiable',
      headers: {
        'Content-Range': `bytes */${total}`,
        'Accept-Ranges': 'bytes'
      }
    });
  }

  const sliced = buffer.slice(start, end + 1);
  return new Response(sliced, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': fullResponse.headers.get('content-type') || 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes'
    }
  });
};

// Resilient per-URL precaching so a single non-critical asset failure never aborts shell precaching
const precacheUrlList = async (cacheName, urls) => {
  const cache = await caches.open(cacheName);
  await Promise.allSettled(
    urls.map(async (url) => {
      try {
        const req = new Request(url, { cache: 'reload' });
        const res = await fetch(req);
        if (res && res.ok) {
          await cache.put(url, res.clone());
        }
      } catch (err) {
        console.debug('[IDEMO Service Worker] Optional precache skipped for:', url, err);
      }
    })
  );
};

// Network fetch with bounded timeout so slow/dead cellular connections fall back immediately to cached shell
const fetchWithTimeout = (request, timeoutMs) => {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('SW_NETWORK_TIMEOUT')), timeoutMs);
    fetch(request)
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
};

// Install Event
self.addEventListener('install', (event) => {
  if (IS_DEV_OR_PREVIEW) {
    self.skipWaiting();
    return;
  }
  event.waitUntil(
    Promise.all([
      precacheUrlList(STATIC_CACHE, PRECACHE_ASSETS),
      precacheUrlList(IMAGE_CACHE, ONBOARDING_POSTER_ASSETS)
    ]).then(() => self.skipWaiting())
  );
});

// Activate Event: Clean up obsolete caches from older versions
self.addEventListener('activate', (event) => {
  if (IS_DEV_OR_PREVIEW) {
    event.waitUntil(
      caches.keys()
        .then((cacheNames) => Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName))))
        .then(() => self.registration.unregister())
    );
    return;
  }
  const allowedCaches = [STATIC_CACHE, IMAGE_CACHE, FONT_CACHE, ONBOARDING_MEDIA_CACHE];
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (!allowedCaches.includes(cacheName)) {
            console.log('[IDEMO Service Worker] Removing obsolete cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch Event
self.addEventListener('fetch', (event) => {
  if (IS_DEV_OR_PREVIEW) return;

  // Only handle GET requests
  if (event.request.method !== 'GET') return;

  const requestUrl = new URL(event.request.url);

  // Bypass chrome-extension or other non-http schemes
  if (!requestUrl.protocol.startsWith('http')) return;

  // Bypass Vite dev paths and dynamic same-origin backend API endpoints
  if (
    requestUrl.pathname.startsWith('/src/') ||
    requestUrl.pathname.startsWith('/@') ||
    requestUrl.pathname.startsWith('/node_modules/') ||
    requestUrl.pathname.startsWith('/__') ||
    (requestUrl.origin === self.location.origin && requestUrl.pathname.startsWith('/api/'))
  ) {
    return;
  }

  // Bypass private/signed storage media so confidential hospitality photos never enter CacheStorage
  if (isPrivateOrSignedStorageRequest(requestUrl)) {
    return;
  }

  // 1. FONTS: Cache-First Strategy (Fonts never change)
  if (isFontRequest(requestUrl, event.request)) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;

        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const cacheCopy = networkResponse.clone();
            caches.open(FONT_CACHE).then((cache) => {
              cache.put(event.request, cacheCopy);
            });
          }
          return networkResponse;
        }).catch(() => {
          return new Response('', { status: 404, statusText: 'Font unavailable' });
        });
      })
    );
    return;
  }

  // 2. IMAGES: Cache-First with Content-Type guard and Stale-while-revalidate
  if (isImageRequest(requestUrl, event.request)) {
    const useCorsFetch = isSupabasePublicAssetRequest(requestUrl);
    const cacheKey = useCorsFetch ? requestUrl.href : event.request;
    const buildFetchRequest = () =>
      useCorsFetch
        ? new Request(requestUrl.href, { mode: 'cors', credentials: 'omit' })
        : event.request;

    event.respondWith(
      (async () => {
        // Reuse matching precached STATIC_CACHE assets (exact origin, path & query string)
        // so precached same-origin images (e.g. hero) are served without duplicate fetches
        // and always take priority over stale runtime copies in IMAGE_CACHE.
        if (requestUrl.origin === self.location.origin) {
          const staticCache = await caches.open(STATIC_CACHE);
          const exactStaticKey = requestUrl.origin + requestUrl.pathname + requestUrl.search;
          const staticMatch = await staticCache.match(exactStaticKey);
          if (staticMatch && isValidImageResponse(staticMatch)) {
            return staticMatch;
          }
        }

        const cache = await caches.open(IMAGE_CACHE);
        const cachedResponse = await cache.match(cacheKey);
        if (cachedResponse && isValidImageResponse(cachedResponse)) {
          if (!useCorsFetch) {
            fetch(buildFetchRequest())
              .then((networkResponse) => {
                if (isValidImageResponse(networkResponse)) {
                  cache.put(cacheKey, networkResponse);
                }
              })
              .catch(() => { /* Silent fallback when offline */ });
          }
          return cachedResponse;
        }

        if (cachedResponse) {
          cache.delete(cacheKey).catch(() => {});
        }

        try {
          const networkResponse = await fetch(buildFetchRequest());
          if (isValidImageResponse(networkResponse)) {
            cache.put(cacheKey, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          return new Response(
            '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect width="100%" height="100%" fill="#F6F5F2"/><text x="50%" y="50%" font-family="system-ui" font-size="8" fill="#8C8A7D" dominant-baseline="middle" text-anchor="middle">Media Offline</text></svg>',
            { headers: { 'Content-Type': 'image/svg+xml' } }
          );
        }
      })()
    );
    return;
  }

  // 2B. ONBOARDING MP4 VIDEOS (local or Supabase public CDN): Conservative Cache-First with HTTP 206 Range Support
  if (isOnboardingVideoRequest(requestUrl)) {
    const useCorsFetch = isSupabasePublicAssetRequest(requestUrl);
    const cacheKey = requestUrl.origin + requestUrl.pathname + requestUrl.search;
    const rangeHeader = event.request.headers.get('range');
    const buildVideoFetch = (targetUrl, req) =>
      useCorsFetch
        ? new Request(targetUrl, {
            mode: 'cors',
            credentials: 'omit',
            headers: rangeHeader ? { Range: rangeHeader } : undefined
          })
        : req;

    event.respondWith(
      caches.open(ONBOARDING_MEDIA_CACHE).then(async (cache) => {
        const cachedFull = await cache.match(cacheKey);
        if (cachedFull && isValidVideoResponse(cachedFull)) {
          if (rangeHeader) {
            return buildVideoRangeResponse(cachedFull, rangeHeader);
          }
          return cachedFull;
        }

        try {
          const networkResponse = await fetch(buildVideoFetch(cacheKey, event.request));
          if (isValidVideoResponse(networkResponse)) {
            cache.put(cacheKey, networkResponse.clone()).catch(() => {});
          } else if (
            networkResponse &&
            networkResponse.status === 206 &&
            !inFlightVideoCaches.has(cacheKey)
          ) {
            const conn = self.navigator && self.navigator.connection;
            const saveData = conn && (conn.saveData || conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g');
            if (!saveData) {
              inFlightVideoCaches.add(cacheKey);
              fetch(useCorsFetch ? new Request(cacheKey, { mode: 'cors', credentials: 'omit' }) : cacheKey)
                .then((fullRes) => {
                  if (isValidVideoResponse(fullRes)) {
                    return cache.put(cacheKey, fullRes);
                  }
                })
                .catch(() => { /* Non-fatal background cache skip */ })
                .finally(() => {
                  inFlightVideoCaches.delete(cacheKey);
                });
            }
          }
          return networkResponse;
        } catch (err) {
          return new Response('', { status: 504, statusText: 'Onboarding video offline' });
        }
      })
    );
    return;
  }

  // Bypass all remaining cross-origin requests (e.g. Supabase REST, Auth, Edge Functions)
  // so API requests fail fast cleanly to application offline handlers instead of being cached or trapped.
  if (requestUrl.origin !== self.location.origin) {
    return;
  }

  // 3. IMMUTABLE BUNDLED ASSETS (Vite JS/CSS bundles in /assets/ or hashed files): Cache-First
  if (isImmutableAsset(requestUrl)) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;

        return fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const cacheCopy = networkResponse.clone();
              caches.open(STATIC_CACHE).then((cache) => {
                cache.put(event.request, cacheCopy);
              });
            }
            return networkResponse;
          })
          .catch(() => {
            return new Response('', { status: 503, statusText: 'Asset unavailable offline' });
          });
      })
    );
    return;
  }

  // 4. MAIN NAVIGATION / SHELL (index.html, /, SPA routes): Network-First with fast cached shell fallback
  if (event.request.mode === 'navigate' || requestUrl.pathname === '/' || requestUrl.pathname.endsWith('.html')) {
    event.respondWith(
      (async () => {
        const staticCache = await caches.open(STATIC_CACHE);
        const cachedShell =
          (await staticCache.match('/index.html')) ||
          (await staticCache.match('/')) ||
          (await caches.match(event.request, { ignoreSearch: true })) ||
          (await caches.match('/index.html')) ||
          (await caches.match('/'));

        try {
          const networkResponse = cachedShell
            ? await fetchWithTimeout(event.request, 4000)
            : await fetch(event.request);

          if (networkResponse && networkResponse.status === 200) {
            const contentType = (networkResponse.headers.get('content-type') || '').toLowerCase();
            if (contentType.includes('text/html')) {
              staticCache.put('/index.html', networkResponse.clone()).catch(() => {});
              staticCache.put('/', networkResponse.clone()).catch(() => {});
            }
          }
          return networkResponse;
        } catch {
          if (cachedShell) return cachedShell;

          return new Response(OFFLINE_SETUP_HTML, {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8' }
          });
        }
      })()
    );
    return;
  }

  // 5. OTHER SAME-ORIGIN STATIC FILES (manifest.json, etc.): Network-First, falling back to Cache
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(STATIC_CACHE).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(async () => {
        const cachedResponse = await caches.match(event.request);
        if (cachedResponse) return cachedResponse;

        return new Response('Offline resource unavailable.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain' }
        });
      })
  );
});

// 6. WEB APP BADGING API & NOTIFICATIONS SUPPORT
self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SET_BADGE') {
    const count = Number(event.data.count) || 0;
    if ('setAppBadge' in self.navigator) {
      if (count > 0) {
        self.navigator.setAppBadge(count).catch(() => {});
      } else {
        self.navigator.clearAppBadge().catch(() => {});
      }
    }
  } else if (event.data.type === 'CLEAR_BADGE') {
    if ('clearAppBadge' in self.navigator) {
      self.navigator.clearAppBadge().catch(() => {});
    }
  }
});

// Background Push Notification Payload Badge Handling
self.addEventListener('push', (event) => {
  try {
    const payload = event.data ? event.data.json() : {};
    const count = Number(payload.badge || payload.unseenCount || 1);
    if ('setAppBadge' in self.navigator) {
      if (count > 0) {
        self.navigator.setAppBadge(count).catch(() => {});
      } else {
        self.navigator.clearAppBadge().catch(() => {});
      }
    }
  } catch {
    if ('setAppBadge' in self.navigator) {
      self.navigator.setAppBadge(1).catch(() => {});
    }
  }
});
