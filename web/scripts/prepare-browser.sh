#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ "${EUROSAT_LOCAL_EXPORT:-}" = 1 ]; then
  python3 ../tools/export_browser.py
else
  python3.12 -m venv /tmp/eurosat-export-venv
  PY=/tmp/eurosat-export-venv/bin/python
  "$PY" -m pip install --disable-pip-version-check --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch==2.16.0+cpu torchvision==0.29.2+cpu
  "$PY" -m pip install --disable-pip-version-check --no-cache-dir onnx==1.24.0 onnxruntime==1.32.0
  "$PY" ../tools/export_browser.py
fi
mkdir -p public/ort
cp node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm public/ort/
