-- Migration: Create public read-only CDN bucket `idemo-public-assets`
-- Purpose: Host IDEMO's 154 canonical baseline recommendation & editorial images
--          on Supabase Storage (Cloudflare CDN) without compression or quality loss,
--          eliminating ~76 MB from the Cloud Run deployment bundle while preserving
--          immutable 1-year browser/iOS caching and strict write protection.
-- Governance: Principle 40 (Human-Only Media Change Authority) & Security Model (RLS)

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'idemo-public-assets') THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'idemo-public-assets',
      'idemo-public-assets',
      true,
      15728640, -- 15 MB per file (accommodates untouched canonical assets)
      ARRAY['image/webp', 'image/jpeg', 'image/png', 'image/svg+xml']
    );
  ELSE
    UPDATE storage.buckets
    SET
      public = true,
      file_size_limit = GREATEST(COALESCE(file_size_limit, 0), 15728640),
      allowed_mime_types = ARRAY['image/webp', 'image/jpeg', 'image/png', 'image/svg+xml']
    WHERE id = 'idemo-public-assets';
  END IF;
END $$;

-- Read-only public SELECT policy on storage.objects for idemo-public-assets.
-- Writes (INSERT / UPDATE / DELETE) remain strictly blocked for anon & authenticated
-- roles and require service_role authorization only.
DROP POLICY IF EXISTS "Public read access for idemo-public-assets" ON storage.objects;
CREATE POLICY "Public read access for idemo-public-assets"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'idemo-public-assets');
