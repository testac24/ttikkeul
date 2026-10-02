#!/bin/zsh
set -eu
cd -- "$(dirname -- "$0")"

# Codex desktop ships a runtime without adding it to the user's shell PATH.
ttikkeul_runtime="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies"
if [[ -d "$ttikkeul_runtime/node/bin" ]]; then
  export PATH="$ttikkeul_runtime/node/bin:$ttikkeul_runtime/bin/fallback:$PATH"
fi
if ! command -v node >/dev/null || ! command -v pnpm >/dev/null; then
  echo 'Node.js 22.13 이상과 pnpm 11을 설치한 뒤 다시 실행해 주세요.'
  exit 1
fi
if [[ ! -d node_modules ]]; then
  pnpm install --frozen-lockfile
fi
exec pnpm web --port 8081
