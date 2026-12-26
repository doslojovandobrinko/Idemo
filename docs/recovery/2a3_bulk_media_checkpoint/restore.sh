#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
BACKUP_DIR="${ROOT_DIR}/docs/recovery/2a3_bulk_media_checkpoint/backups"

cp "${BACKUP_DIR}/StudioRecommendations.tsx.orig" "${ROOT_DIR}/src/components/studio/StudioRecommendations.tsx"
cp "${BACKUP_DIR}/studioAdminGuideContent.ts.orig" "${ROOT_DIR}/src/components/studio/studioAdminGuideContent.ts"

rm -f \
  "${ROOT_DIR}/src/lib/bulkCountryMediaImport.ts" \
  "${ROOT_DIR}/src/components/studio/StudioBulkMediaImportDrawer.tsx" \
  "${ROOT_DIR}/supabase/migrations/20261226060000_package_2a3_bulk_media_import_approval.sql" \
  "${ROOT_DIR}/supabase/migrations/rollbacks/20261226060000_package_2a3_bulk_media_import_approval_rollback.sql"

echo "Restored workspace to pre-Bulk-Premium-Media-Import baseline."
