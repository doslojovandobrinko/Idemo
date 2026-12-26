#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
BACKUPS="$ROOT/docs/recovery/2a3_mandatory_media_checkpoint/backups"

cp "$BACKUPS/countryOnboardingSelfService.ts" "$ROOT/src/lib/countryOnboardingSelfService.ts"
cp "$BACKUPS/StudioAddCountryWizard.tsx" "$ROOT/src/components/studio/StudioAddCountryWizard.tsx"
cp "$BACKUPS/StudioPublications.tsx" "$ROOT/src/components/studio/StudioPublications.tsx"
cp "$BACKUPS/studioAdminGuideContent.ts" "$ROOT/src/components/studio/studioAdminGuideContent.ts"

rm -f "$ROOT/supabase/migrations/20261226050000_package_2a3_mandatory_country_media_standard.sql"
rm -f "$ROOT/supabase/migrations/rollbacks/20261226050000_package_2a3_mandatory_country_media_standard_rollback.sql"

echo "Restored Mandatory Country Media Standard workspace checkpoint cleanly."
