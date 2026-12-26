#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
cp -R "$ROOT/docs/recovery/2a3_visual_alignment_checkpoint/files/src/." "$ROOT/src/"
echo "Restored pre-visual-alignment Studio files cleanly."
