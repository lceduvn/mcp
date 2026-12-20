<#
  LC Edu Exam MCP — One-Line Windows Installer (PowerShell)
  Usage:
    irm https://raw.githubusercontent.com/lceduvn/mcp/main/lcedu-exam-mcp/install.ps1 | iex
#>

$ErrorActionPreference = 'Stop'

$ZipUrl = 'https://raw.githubusercontent.com/lceduvn/mcp/main/lcedu-exam-mcp/lcedu-exam-mcp-share.zip'
$BaseDir = Join-Path $HOME '.lcedu\mcp'
$TargetDir = Join-Path $BaseDir 'lcedu-exam-mcp'
$TmpZip = Join-Path $env:TEMP 'lcedu-exam-mcp-share.zip'

Write-Host '=== Cai dat LC Edu Exam MCP (Thin Client) ===' -ForegroundColor Cyan

# 1. Check Node.js >= 18
try {
    $nodeVerRaw = (& node -v).Trim()
    $major = [int]($nodeVerRaw.TrimStart('v').Split('.')[0])
    if ($major -lt 18) {
        Write-Host "[LOI] Can Node.js >= 18 (hien tai: $nodeVerRaw). Tai tai https://nodejs.org" -ForegroundColor Red
        exit 1
    }
    Write-Host "[OK] Node.js $nodeVerRaw" -ForegroundColor Green
} catch {
    Write-Host '[LOI] Chua cai Node.js (>= 18). Tai ban LTS tai https://nodejs.org' -ForegroundColor Red
    exit 1
}

# 2. Download zip from GitHub
Write-Host "[...] Dang tai goi tu GitHub..." -ForegroundColor Yellow
Invoke-WebRequest -Uri $ZipUrl -OutFile $TmpZip -UseBasicParsing

# 3. Extract cleanly
New-Item -ItemType Directory -Force -Path $BaseDir | Out-Null
if (Test-Path $TargetDir) {
    Remove-Item -Recurse -Force $TargetDir
}
Expand-Archive -Path $TmpZip -DestinationPath $BaseDir -Force
Remove-Item -Force $TmpZip -ErrorAction SilentlyContinue

$ServerPath = (Join-Path $TargetDir 'exam-server.mjs') -replace '\\', '/'

# 4. Self-check
Write-Host '[...] Kiem tra phien ban client...' -ForegroundColor Yellow
& node $ServerPath --version

Write-Host ''
Write-Host '[HOAN TAT] Da cai dat LC Edu Exam MCP!' -ForegroundColor Green
Write-Host "Duong dan: $ServerPath"
Write-Host ''
Write-Host 'Dan cau hinh sau vao MCP client va thay LC-Exam.<MA_CUA_BAN> bang PAT tu https://lceduvn.web.app/teacher/exam/tokens:' -ForegroundColor Cyan
Write-Host @"
{
  "mcpServers": {
    "lcedu-exam-mcp": {
      "command": "node",
      "args": ["$ServerPath"],
      "env": {
        "LCEDU_EXAM_TOKEN": "LC-Exam.<MA_CUA_BAN>"
      }
    }
  }
}
"@
