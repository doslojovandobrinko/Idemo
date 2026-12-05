-- Migration: Configure public read-only CDN bucket `onboarding` for IDEMO onboarding MP4 videos
-- Purpose: Host IDEMO's 3 onboarding preview videos (~3.2 MB) in Supabase Storage (`onboarding`)
--          so they can be removed from the app deployment bundle while preserving immutable CDN
--          delivery, HTTP Range streaming, and strict write protection.
-- Governance: Principle 40 (Human-Only Media Change Authority) & Security Model (RLS)

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'onboarding') THEN
    UPDATE storage.buckets
    SET
      public = true,
      file_size_limit = GREATEST(COALESCE(file_size_limit, 0), 15728640),
      allowed_mime_types = ARRAY['video/mp4', 'image/webp']
    WHERE id = 'onboarding';
  ELSE
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'onboarding',
      'onboarding',
      true,
      15728640,
      ARRAY['video/mp4', 'image/webp']
    );
  END IF;
END $$;

DROP POLICY IF EXISTS "Public read access for onboarding" ON storage.objects;
CREATE POLICY "Public read access for onboarding"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'onboarding');
