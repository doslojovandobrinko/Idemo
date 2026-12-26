#!/bin/sh
set -eu
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
cp -r "$ROOT/docs/recovery/2a3_country_media_checkpoint/files/src/." "$ROOT/src/"
rm -f "$ROOT/src/lib/studioCountryMedia.ts"
echo "Restored pre-country-media-correction Studio files."
