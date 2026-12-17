# IDEMO Serbia Visual Upgrade — Supabase & Published iOS Deployment Runbook

**Approving Human:** `Creator (office@idemo.group)`  
**Supabase Project:** `https://xapjtuvhrncxdlgqhckc.supabase.co`  
**Storage Bucket:** `idemo-public-assets` (prefix: `media/serbia-curated/`)

---

## Why This Reflects Immediately on the Already-Published iOS App

1. **Full HTTPS Supabase CDN URLs in Live DB:** The consolidated SQL migration writes full `https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/<file>.webp` URLs into both `public.recommendations.image_url` and `metadata.mediaApproval.approvedImageUrl` (plus `public.editorial_collections`), which the already-published iOS app passes straight through with **zero App Store rebuild required**.
2. **Signed Priority 2b SSOT Approval:** Every updated recommendation includes a Creator-signed `metadata.mediaApproval` block (`status = 'approved'`, matching `approvedImageUrl = image_url`, `approvingHuman = 'Creator (office@idemo.group)'`, verified SHA-256) so it takes authoritative precedence over the older static map bundled inside existing iOS installs.
3. **Preserved Creator Exceptions:** `156` Perkov Salaš (`perkov_salas_neradin.jpg`), `125` Oplenac, `F1-10`, and `SEASONAL-JUNE` are strictly preserved untouched.

---

## Step 1 — Upload All 75 Approved WebP Files to Supabase Storage (24.56 MB)

Run this single command from the repository root with your Supabase Service Role Key:

```bash
SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY" node scripts/upload_serbia_curated_assets_to_supabase.mjs
```

- Uploads all **75** files from `public/media/serbia-curated/` to `idemo-public-assets/media/serbia-curated/` with immutable 1-year CDN caching.
- Automatically verifies **75 / 75 HTTP 200** + exact byte length against the live public CDN.
- You can re-run public verification anytime (no key needed) with:
  ```bash
  node scripts/upload_serbia_curated_assets_to_supabase.mjs --verify-only
  ```

---

## Step 2 — Run the Single Consolidated Master SQL Migration in Supabase SQL Editor

Open **Supabase Dashboard → SQL Editor**, paste, and execute:

```
supabase/migrations/20261217010000_serbia_visual_upgrade_master_ios_supabase_sync.sql
```

This single atomic transaction (`BEGIN; ... COMMIT;`) applies **everything approved so far**:
- **54** curated Serbia `public.recommendations` upgrades (Phase 1C Track A + Phase 2B Batches 1 & 2 + Phase 2C Class B + Phase 2C Class C Photo v2)
- **9** legacy Wikimedia hotlink remediations (`122`, `133`, `149`, `150`, `152`, `154`, `156`, `158`, `159`) → verified `idemo-public-assets` CDN URLs (0 Wikimedia hotlinks remaining)
- **8** Serbia `public.editorial_collections` (`EC-001`, `EC-002`, `EC-005`, `EC-006`, `EC-007`, `EC-008`, `EC-009`, `EC-010` — all **12** hero & gallery slots)
- Safe conditional `public.destination_manifests` version bump (`2026.12.17-rs-visual-v2`) to trigger iOS offline package refresh
- Built-in verification `SELECT` output at the end of the script

*(Instant rollback if ever needed: `supabase/migrations/rollbacks/20261217010000_serbia_visual_upgrade_master_ios_supabase_sync_rollback.sql`)*

---

## What Updates Immediately on Published iOS vs. Next iOS Binary Release

| Surface | Asset Count | Reflects on Already-Published iOS Immediately After Steps 1–2? |
|---|---|---|
| Serbia Recommendations (`public.recommendations`) | **63** rows (54 new WebPs + 9 legacy remediations) | **YES — Immediately** (live Supabase sync) |
| Serbia Editorial Collections (`public.editorial_collections`) | **12** slots across 8 collections (`EC-001`..`EC-010`) | **YES — Immediately** (live Supabase sync) |
| Welcome Carousel (Wed/Fri), 6 Seasonal Cards, Home Insider Kafana (`src/App.tsx`) | **9** UI bundle cards | Uploaded to Supabase CDN in Step 1 (`assetHelper.ts` now maps `/media/serbia-curated/*` to CDN); reflects on iOS with the next Capacitor/App Store build |
