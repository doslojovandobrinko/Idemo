/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * One-time helper to upload the 17 original Studio & Country Selector JPGs
 * into the existing public Supabase Storage bucket `idemo-public-assets/studio/`
 * and verify each uploaded object's SHA-256 checksum before any local original
 * is removed.
 *
 * Usage (requires live credentials in environment — never hardcode secrets):
 *   SUPABASE_URL=https://<ref>.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=<service_role_key> \
 *   node scripts/upload_studio_assets_to_supabase.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const BUCKET = 'idemo-public-assets';
const PREFIX = 'studio';
const ASSETS_DIR = path.resolve(process.cwd(), 'src/assets/images');

const ORIGINAL_JPGS = [
  'studio_hero_serbia_1798225294991.jpg',
  'studio_hero_spain_1798225296936.jpg',
  'studio_neutral_hero_panorama_1798226621337.jpg',
  'studio_neutral_card_landscape_1798226622178.jpg',
  'studio_neutral_card_editorial_1798226622272.jpg',
  'studio_guide_workspace_1798225298886.jpg',
  'studio_guide_team_invite_1798225298669.jpg',
  'studio_guide_import_list_1798225297030.jpg',
  'studio_guide_neutral_compass_1798226623753.jpg',
  'selector_serbia_uvac_1797010609626.jpg',
  'selector_montenegro_kotor_1797010610272.jpg',
  'selector_croatia_dubrovnik_clean_1797010636153.jpg',
  'selector_hungary_budapest_1797010613159.jpg',
  'selector_italy_colosseum_1798098540351.jpg',
  'selector_greece_santorini_1798098539519.jpg',
  'selector_spain_seville_1798098538457.jpg',
  'selector_turkey_cappadocia_1798098538748.jpg',
];

const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable.');
  process.exit(1);
}

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

async function uploadAndVerify(filename) {
  const localPath = path.join(ASSETS_DIR, filename);
  if (!fs.existsSync(localPath)) {
    throw new Error(`Missing local file: ${localPath}`);
  }
  const body = fs.readFileSync(localPath);
  const expectedHash = sha256(body);
  const objectPath = `${PREFIX}/${filename}`;

  const uploadRes = await fetch(`${supabaseUrl}/storage/v1/object/${BUCKET}/${objectPath}`, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'image/jpeg',
      'x-upsert': 'true',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
    body,
  });

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`Upload failed for ${filename} (${uploadRes.status}): ${errText}`);
  }

  const publicUrl = `${supabaseUrl}/storage/v1/object/public/${BUCKET}/${objectPath}`;
  const verifyRes = await fetch(publicUrl);
  if (!verifyRes.ok) {
    throw new Error(`Verification GET failed for ${publicUrl} (${verifyRes.status})`);
  }
  const remoteHash = sha256(Buffer.from(await verifyRes.arrayBuffer()));
  if (remoteHash !== expectedHash) {
    throw new Error(`SHA-256 mismatch for ${filename}: local=${expectedHash} remote=${remoteHash}`);
  }

  return { filename, bytes: body.length, sha256: expectedHash, publicUrl };
}

async function main() {
  const manifest = [];
  for (const file of ORIGINAL_JPGS) {
    const entry = await uploadAndVerify(file);
    manifest.push(entry);
    console.log(`OK ${entry.filename} (${entry.bytes} B) sha256=${entry.sha256.slice(0, 12)}...`);
  }
  console.log(`\nVerified ${manifest.length}/${ORIGINAL_JPGS.length} assets in ${BUCKET}/${PREFIX}/.`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
