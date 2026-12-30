#!/bin/sh
# kernel.c -> src/kernel.js (base64로 담은 WebAssembly). clang 18, lld 필요
set -e
cd "$(dirname "$0")/.."
OUT=$(mktemp)
clang --target=wasm32 -O3 -msimd128 -nostdlib -ffreestanding -Wl,--no-entry -Wl,--import-memory -Wl,--strip-all -o "$OUT" src/kernel.c
printf '// tools/build-kernel.sh 가 kernel.c 에서 만든 파일입니다. 직접 고치지 마세요.\n(typeof globalThis !== "undefined" ? globalThis : self).HS_KERNEL = "%s";\n' "$(base64 -w0 "$OUT")" > src/kernel.js
wc -c "$OUT" src/kernel.js; rm "$OUT"
