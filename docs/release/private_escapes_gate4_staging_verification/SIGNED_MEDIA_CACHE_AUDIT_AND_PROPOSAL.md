# IDEMO Private Escapes — Privacy & Offline Signed Property Photograph Audit

**Status:** Audit complete & minimal correction proposed — **`/public/sw.js` NOT modified.**  
**Protected Baseline SHA-256 (`/public/sw.js`):** `05d3c1ce052a89897051ab3f22c0c16a7b00a9c61a0dc2edbfdba451f56b3aa7` (verified untouched).

---

## 1. Exact Audit Findings

### A. Service Worker Cache (`public/sw.js`) — **VULNERABILITY CONFIRMED (Latent / Fragile)**
- **Inspected Lines:** `public/sw.js` lines 50–66 (`isImageRequest`), lines 77–81 (`isValidImageResponse`), lines 283–327 (Image cache handler), and lines 387–391 (Cross-origin bypass).
- **Root Cause:**
  1. The image caching handler (`if (isImageRequest(requestUrl, event.request))`, line 284) executes **BEFORE** the cross-origin bypass (`if (requestUrl.origin !== self.location.origin) return;`, line 389).
  2. `isImageRequest` returns `true` for **any** request where `request.destination === 'image'` OR pathname matches `/\.(png|jpg|jpeg|gif|svg|webp|ico)$/i`.
  3. Stage 3/4 Private Escapes signed property photos (`https://<ref>.supabase.co/storage/v1/object/sign/partner-passports/<partner_id>/hospitality/<file>.webp?token=...`) match BOTH conditions and are therefore **intercepted by the Service Worker**.
  4. **Current incidental mitigation (fragile):** In `src/components/PrivateEscapesVisitorModal.tsx` (line 874), `<img src={photoUrl}>` omits `crossOrigin`, so the cross-origin fetch returns an opaque response (`status === 0`). `isValidImageResponse` (`response.status !== 200`) currently declines to call `cache.put(...)` for opaque responses.
  5. **Why this is NOT safe to rely on:**
     - If any `<img>` adds `crossOrigin="anonymous"`, if any JS helper calls `fetch(signedUrl)` (CORS mode), or if a future image loader fetches with CORS, Supabase Storage returns HTTP `200 OK` with `Content-Type: image/*`, causing line 314 (`cache.put(cacheKey, networkResponse.clone())`) to **persist the private signed hotel photo permanently inside `idemo-images-v9` (`CacheStorage`)**, outliving the 300-second signed token indefinitely.
     - Even today (opaque mode), the SW intercepts private signed URLs, inspects `IMAGE_CACHE`, and serves a synthetic offline SVG on failure instead of performing a clean network-only bypass.

### B. Browser-Managed HTTP Disk Cache — **RISK CONFIRMED**
- **Inspected Lines:** `supabase/functions/visitor_resolution/index.ts` lines 437–442 (`supabase.storage.from("partner-passports").createSignedUrl(p, 300)`), and `supabase/functions/partner_resolution/index.ts` line 1444 (`createSignedUploadUrl`).
- **Root Cause:**
  1. Supabase Storage serves signed objects using the object's stored `Cache-Control` metadata (default `max-age=3600` unless overridden at upload time). Even though the signed JWT expires in **300 seconds (5 minutes)**, the browser's own HTTP disk cache can retain and serve the decrypted image bytes for up to **3600 seconds (1 hour)** locally.
  2. `visitor_resolution` JSON responses (containing the `property_photos` signed URLs) currently return `{ ...corsHeaders, "Content-Type": "application/json" }` without `Cache-Control: no-store, private`.
  3. **Confirmed Safe:** `src/components/PrivateEscapesVisitorModal.tsx` and `src/lib/privateEscapesApi.ts` do **NOT** write `property_photos` signed URLs into `localStorage`, `sessionStorage`, or `safeStorage`.

---

## 2. Proposed Minimal Correction (For Gate 5 Approval — Not Applied Yet)

### Patch 1 — `/public/sw.js` (Minimal ~12-line Network-Only Bypass + Cache-Control Guard)
Add an explicit private/signed storage guard **before** `isFontRequest` / `isImageRequest` in the `fetch` listener (right after line 259):

```js
// Helper: NEVER intercept or cache private/signed Supabase Storage URLs (e.g., partner-passports)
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
```

In `self.addEventListener('fetch', ...)` immediately before `// 1. FONTS`:
```js
  // Bypass all private/signed storage media so confidential hospitality photos never enter CacheStorage
  if (isPrivateOrSignedStorageRequest(requestUrl)) {
    return;
  }
```

And harden `isValidImageResponse` (defense-in-depth):
```js
const isValidImageResponse = (response) => {
  if (!response || response.status !== 200) return false;
  const cc = (response.headers.get('cache-control') || '').toLowerCase();
  if (cc.includes('no-store') || cc.includes('private')) return false;
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  return contentType.startsWith('image/');
};
```

### Patch 2 — Edge Function & Upload Metadata Hardening (Browser HTTP Cache Control)
1. **`supabase/functions/visitor_resolution/index.ts`:** Add `"Cache-Control": "no-store, private, max-age=0"` to all Stage 3/4 `private_escape` JSON responses containing signed `property_photos`.
2. **Hospitality Photo Upload (`partner_resolution` / client PUT to signed upload URL):** Send header `Cache-Control: private, no-store, max-age=0` (or `x-upsert` + `cacheControl: '0'`) so Supabase Storage serves `partner-passports` objects with `max-age=0` / non-reusable HTTP cache policy.
3. **`src/components/PrivateEscapesVisitorModal.tsx`:** Add `referrerPolicy="no-referrer"` on Stage 3/4 `<img src={photoUrl}>` elements to prevent referrer leakage.

### Verification Plan (After Gate 5 Approval)
- Unit test verifying `isPrivateOrSignedStorageRequest` returns `true` for `/storage/v1/object/sign/partner-passports/...?token=...` and `false` for `/storage/v1/object/public/idemo-public-assets/...` and `/assets/private-escapes/*.webp`.
- Browser DevTools / Playwright `caches.open('idemo-images-v9').then(c => c.keys())` check confirming **0** `partner-passports` or `object/sign` entries after viewing Stage 3/4 property photos (including CORS mode).
- Confirm all 6 generic `/assets/private-escapes/*.webp` public illustrations remain cleanly offline-cacheable.
