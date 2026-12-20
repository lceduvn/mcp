#!/usr/bin/env bash
# LC Edu Exam MCP — One-Line Installer (macOS / Linux)
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/lceduvn/mcp/main/lcedu-exam-mcp/install.sh | bash

set -euo pipefail

ZIP_URL="https://raw.githubusercontent.com/lceduvn/mcp/main/lcedu-exam-mcp/lcedu-exam-mcp-share.zip"
BASE_DIR="${HOME}/.lcedu/mcp"
TARGET_DIR="${BASE_DIR}/lcedu-exam-mcp"
TMP_ZIP="$(mktemp /tmp/lcedu-exam-mcp-XXXXXX.zip)"

echo "=== Cai dat LC Edu Exam MCP (Thin Client) ==="

if ! command -v node >/dev/null 2>&1; then
  echo "[LOI] Chua cai Node.js (>= 18). Tai ban LTS tai https://nodejs.org" >&2
  exit 1
fi

NODE_VER="$(node -v)"
MAJOR="$(echo "${NODE_VER#v}" | cut -d. -f1)"
if [ "${MAJOR}" -lt 18 ]; then
  echo "[LOI] Can Node.js >= 18 (hien tai: ${NODE_VER}). Tai tai https://nodejs.org" >&2
  exit 1
fi
echo "[OK] Node.js ${NODE_VER}"

if ! command -v unzip >/dev/null 2>&1; then
  echo "[LOI] Thieu lenh 'unzip'. Hay cai unzip truoc." >&2
  exit 1
fi

echo "[...] Dang tai goi tu GitHub..."
curl -fsSL "${ZIP_URL}" -o "${TMP_ZIP}"

mkdir -p "${BASE_DIR}"
rm -rf "${TARGET_DIR}"
unzip -q -o "${TMP_ZIP}" -d "${BASE_DIR}"
rm -f "${TMP_ZIP}"

SERVER_PATH="${TARGET_DIR}/exam-server.mjs"
echo "[...] Kiem tra phien ban client..."
node "${SERVER_PATH}" --version

cat <<EOF

[HOAN TAT] Da cai dat LC Edu Exam MCP!
Duong dan: ${SERVER_PATH}

Dan cau hinh sau vao MCP client va thay LC-Exam.<MA_CUA_BAN> bang PAT tu https://lceduvn.web.app/teacher/exam/tokens:
{
  "mcpServers": {
    "lcedu-exam-mcp": {
      "command": "node",
      "args": ["${SERVER_PATH}"],
      "env": {
        "LCEDU_EXAM_TOKEN": "LC-Exam.<MA_CUA_BAN>"
      }
    }
  }
}
EOF
