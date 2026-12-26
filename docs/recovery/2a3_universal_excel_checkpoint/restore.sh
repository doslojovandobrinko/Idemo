#!/usr/bin/env bash
set -euo pipefail
cp docs/recovery/2a3_universal_excel_checkpoint/countryOnboardingSelfService.ts.bak src/lib/countryOnboardingSelfService.ts
cp docs/recovery/2a3_universal_excel_checkpoint/StudioAddCountryWizard.tsx.bak src/components/studio/StudioAddCountryWizard.tsx
cp docs/recovery/2a3_universal_excel_checkpoint/studioAdminGuideContent.ts.bak src/components/studio/studioAdminGuideContent.ts
rm -f src/lib/countryExcelTemplate.ts
echo "Restored pre-Excel-template checkpoint cleanly."
