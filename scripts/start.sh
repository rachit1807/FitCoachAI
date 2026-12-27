#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -x .venv/bin/python ]]; then
  echo "Run python3.11 -m venv .venv && .venv/bin/pip install -r backend/requirements.txt first"
  exit 1
fi
if [[ ! -d node_modules ]]; then npm ci; fi
if [[ ! -f public/wasm/vision_wasm_internal.wasm || ! -f public/models/pose_landmarker_lite.task ]]; then npm run assets || { echo "Pose assets are not ready. You can use History and Routines; run npm run assets before using camera."; }; fi
.venv/bin/python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000 &
backend=$!
trap 'kill "$backend" 2>/dev/null || true' EXIT INT TERM
npm run dev -- --port 5173 --strictPort
