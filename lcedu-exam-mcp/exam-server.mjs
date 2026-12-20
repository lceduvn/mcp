// src/mcp/exam-client.ts
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { execFileSync } from "node:child_process";

// src/config/version.ts
var SYSTEM_VERSION = "ver:1.12.20.2121";

// src/mcp/exam-client.ts
var MCP_PROTOCOL_VERSION = "2024-11-05";
var SERVER_NAME = "lcedu-exam-mcp";
var DEFAULT_GATEWAY_URL = "https://lcedu-exam-mcp-gateway.lcedu-vn.workers.dev";
var DEFAULT_CLIENT_BUNDLE_URL = "https://raw.githubusercontent.com/lceduvn/mcp/main/lcedu-exam-mcp/exam-server.mjs";
var MANAGE_TOKENS_URL = "https://lceduvn.web.app/mcp";
function getGatewayBaseUrl() {
  return String(process.env.LCEDU_MCP_GATEWAY_URL || DEFAULT_GATEWAY_URL).trim().replace(/\/+$/, "");
}
function getExamToken() {
  return String(process.env.LCEDU_EXAM_TOKEN || "").trim();
}
function sendResponse(res) {
  process.stdout.write(`${JSON.stringify(res)}
`);
}
function sendError(id, code, message, data) {
  sendResponse({
    jsonrpc: "2.0",
    id,
    error: { code, message, ...data !== void 0 ? { data } : {} }
  });
}
function readLocalGuideText() {
  const scriptDir = path.dirname(
    new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")
  );
  const candidates = [
    path.resolve(scriptDir, "HUONG_DAN_MCP_TAO_DE_LCEDU.md"),
    path.resolve(process.cwd(), "HUONG_DAN_MCP_TAO_DE_LCEDU.md"),
    path.resolve(process.cwd(), "documents", "HUONG_DAN_MCP_TAO_DE_LCEDU.md")
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return fs.readFileSync(p, "utf8");
    }
  }
  return `Xem h\u01B0\u1EDBng d\u1EABn t\u1EA1o M\xE3 truy c\u1EADp c\xE1 nh\xE2n (PAT) t\u1EA1i ${MANAGE_TOKENS_URL}.`;
}
var cachedManifest = null;
var autoUpdateAttempted = false;
function compareVersions(a, b) {
  const parse = (v) => String(v || "").replace(/^ver:/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}
async function tryAutoUpdateClient(remoteVersion, bundleUrl) {
  if (autoUpdateAttempted) return false;
  autoUpdateAttempted = true;
  if (process.env.LCEDU_MCP_NO_AUTO_UPDATE === "1") return false;
  if (!remoteVersion || compareVersions(remoteVersion, SYSTEM_VERSION) <= 0) return false;
  const selfPath = new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
  if (!selfPath || !selfPath.endsWith(".mjs") || !fs.existsSync(selfPath)) return false;
  const downloadUrl = String(bundleUrl || DEFAULT_CLIENT_BUNDLE_URL).trim();
  if (!downloadUrl.startsWith("https://")) return false;
  const tmpPath = `${selfPath}.update.tmp`;
  const bakPath = `${selfPath}.bak`;
  try {
    process.stderr.write(
      `[${SERVER_NAME}] Phat hien phien ban moi (${SYSTEM_VERSION} -> ${remoteVersion}). Dang tu tai cap nhat...
`
    );
    const res = await fetch(downloadUrl, { method: "GET" });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const code = await res.text();
    if (!code || code.length < 500 || /^\s*</.test(code) || !code.includes(SERVER_NAME)) {
      throw new Error("Noi dung ban cap nhat khong hop le.");
    }
    fs.writeFileSync(tmpPath, code, "utf8");
    execFileSync(process.execPath, ["--check", tmpPath], { stdio: "ignore" });
    if (fs.existsSync(bakPath)) fs.rmSync(bakPath, { force: true });
    fs.copyFileSync(selfPath, bakPath);
    fs.renameSync(tmpPath, selfPath);
    process.stderr.write(
      `[${SERVER_NAME}] Da tu cap nhat thanh cong len ${remoteVersion}! Khoi dong lai AI client de nap ban moi.
`
    );
    return true;
  } catch (err) {
    if (fs.existsSync(tmpPath)) {
      try {
        fs.rmSync(tmpPath, { force: true });
      } catch {
      }
    }
    process.stderr.write(
      `[${SERVER_NAME}] Tu cap nhat khong thanh cong (${err?.message || err}). Tiep tuc chay phien ban ${SYSTEM_VERSION}.
`
    );
    return false;
  }
}
async function fetchManifest() {
  const baseUrl = getGatewayBaseUrl();
  const res = await fetch(`${baseUrl}/manifest`, {
    method: "GET",
    headers: {
      "X-LCEdu-MCP-Client-Version": SYSTEM_VERSION
    }
  });
  if (!res.ok) {
    throw new Error(`Kh\xF4ng th\u1EC3 t\u1EA3i danh s\xE1ch c\xF4ng c\u1EE5 t\u1EEB m\xE1y ch\u1EE7 LC Edu (HTTP ${res.status}).`);
  }
  const data = await res.json();
  if (data.serverVersion && compareVersions(data.serverVersion, SYSTEM_VERSION) > 0) {
    void tryAutoUpdateClient(data.serverVersion, data.clientBundleUrl);
  }
  cachedManifest = data;
  return data;
}
async function callRemoteTool(name, toolArgs) {
  const token = getExamToken();
  if (!token || !token.startsWith("LC-Exam.")) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              ok: false,
              error: `Thi\u1EBFu ho\u1EB7c sai \u0111\u1ECBnh d\u1EA1ng LCEDU_EXAM_TOKEN. H\xE3y t\u1EA1o M\xE3 truy c\u1EADp c\xE1 nh\xE2n (PAT) b\u1EAFt \u0111\u1EA7u b\u1EB1ng "LC-Exam." t\u1EA1i ${MANAGE_TOKENS_URL}.`,
              code: "TOKEN_AUTH_FAILED",
              manageUrl: MANAGE_TOKENS_URL
            },
            null,
            2
          )
        }
      ]
    };
  }
  const baseUrl = getGatewayBaseUrl();
  const res = await fetch(`${baseUrl}/call`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "X-LCEdu-MCP-Client-Version": SYSTEM_VERSION
    },
    body: JSON.stringify({
      name,
      arguments: toolArgs || {}
    })
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              ok: false,
              error: payload?.error || `L\u1ED7i k\u1EBFt n\u1ED1i m\xE1y ch\u1EE7 MCP Gateway (HTTP ${res.status}).`,
              code: payload?.code || "GATEWAY_ERROR",
              manageUrl: payload?.manageUrl || MANAGE_TOKENS_URL
            },
            null,
            2
          )
        }
      ]
    };
  }
  return payload.result;
}
async function handleRequest(req) {
  if (!req || req.jsonrpc !== "2.0" || typeof req.method !== "string") {
    sendError(req?.id ?? null, -32600, "Invalid JSON-RPC 2.0 request");
    return;
  }
  const isNotification = req.id === void 0;
  const id = req.id ?? null;
  try {
    switch (req.method) {
      case "initialize": {
        sendResponse({
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: typeof req.params?.protocolVersion === "string" && req.params.protocolVersion ? req.params.protocolVersion : MCP_PROTOCOL_VERSION,
            capabilities: {
              tools: {},
              resources: {}
            },
            serverInfo: {
              name: SERVER_NAME,
              version: SYSTEM_VERSION
            },
            instructions: `Thin MCP client k\u1EBFt n\u1ED1i HTTPS t\u1EDBi LC Edu Gateway. Y\xEAu c\u1EA7u LCEDU_EXAM_TOKEN (Personal Access Token b\u1EAFt \u0111\u1EA7u b\u1EB1ng "LC-Exam.", t\u1EA1o t\u1EA1i ${MANAGE_TOKENS_URL}, ch\u1EC9 d\xE0nh cho Gi\xE1o vi\xEAn x\xE1c th\u1EF1c tr\u1EDF l\xEAn).`
          }
        });
        return;
      }
      case "notifications/initialized":
      case "notifications/cancelled":
        return;
      case "ping": {
        if (!isNotification) sendResponse({ jsonrpc: "2.0", id, result: {} });
        return;
      }
      case "tools/list": {
        const manifest = await fetchManifest();
        sendResponse({
          jsonrpc: "2.0",
          id,
          result: { tools: manifest.tools || [] }
        });
        return;
      }
      case "tools/call": {
        const toolName = req.params?.name;
        if (typeof toolName !== "string" || !toolName) {
          sendError(id, -32602, "Missing required param: name");
          return;
        }
        const toolResult = await callRemoteTool(toolName, req.params?.arguments);
        sendResponse({
          jsonrpc: "2.0",
          id,
          result: toolResult
        });
        return;
      }
      case "resources/list": {
        sendResponse({
          jsonrpc: "2.0",
          id,
          result: {
            resources: [
              {
                uri: "lcedu://exam/schema",
                name: "LC Edu Exam Schema (t\u1EA3i tr\u1EF1c ti\u1EBFp t\u1EEB m\xE1y ch\u1EE7)",
                description: "\u0110\u1EB7c t\u1EA3 JSON cho 10 d\u1EA1ng c\xE2u h\u1ECFi & danh m\u1EE5c m\u1EDBi nh\u1EA5t t\u1EEB LC Edu.",
                mimeType: "application/json"
              },
              {
                uri: "lcedu://exam/guide",
                name: "H\u01B0\u1EDBng d\u1EABn d\xF9ng MCP T\u1EA1o \u0111\u1EC1 LC Edu",
                description: "Quy tr\xECnh an to\xE0n v\xE0 c\xE1ch s\u1EED d\u1EE5ng PAT LC-Exam.",
                mimeType: "text/markdown"
              }
            ]
          }
        });
        return;
      }
      case "resources/read": {
        const uri = req.params?.uri;
        if (uri === "lcedu://exam/schema") {
          const manifest = cachedManifest || await fetchManifest();
          sendResponse({
            jsonrpc: "2.0",
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: "application/json",
                  text: JSON.stringify(
                    {
                      serverVersion: manifest.serverVersion,
                      categories: manifest.categories,
                      questionTypes: manifest.questionTypes
                    },
                    null,
                    2
                  )
                }
              ]
            }
          });
          return;
        }
        if (uri === "lcedu://exam/guide") {
          sendResponse({
            jsonrpc: "2.0",
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: "text/markdown",
                  text: readLocalGuideText()
                }
              ]
            }
          });
          return;
        }
        sendError(id, -32602, `Unknown resource URI: ${String(uri)}`);
        return;
      }
      default: {
        if (!isNotification) sendError(id, -32601, `Method not found: ${req.method}`);
        return;
      }
    }
  } catch (err) {
    if (!isNotification) sendError(id, -32603, err?.message || "Internal client error");
  }
}
function main() {
  if (process.argv.includes("--version")) {
    console.log(JSON.stringify({ server: SERVER_NAME, version: SYSTEM_VERSION, gateway: getGatewayBaseUrl() }, null, 2));
    return;
  }
  process.stderr.write(`[${SERVER_NAME}] Thin client started (${SYSTEM_VERSION}) -> ${getGatewayBaseUrl()}
`);
  void fetchManifest().catch(() => {
  });
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      sendError(null, -32700, "Parse error");
      return;
    }
    void handleRequest(parsed);
  });
  rl.on("close", () => process.exit(0));
}
main();
