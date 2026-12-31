#requires -Version 5.1
<#
  OpenAccio Windows 安装脚本（Windows 10/11 x64，PowerShell 5.1+）
  用法：
    powershell -ExecutionPolicy Bypass -File .\install.ps1
    powershell -ExecutionPolicy Bypass -File .\install.ps1 -InstallDir D:\OpenAccio -Workspace D:\OpenAccio\demo-workspace
  可选开关：-SkipDshInstall  -SkipTest
#>
[CmdletBinding()]
param(
  [string]$InstallDir = (Join-Path $env:LOCALAPPDATA "OpenAccio"),
  [string]$Workspace = "",
  [switch]$SkipDshInstall,
  [switch]$SkipTest
)

$ErrorActionPreference = "Stop"

function Write-Step([string]$Message) {
  Write-Host ""
  Write-Host "==> $Message" -ForegroundColor Cyan
}
function Fail([string]$Message) {
  Write-Host "ERROR: $Message" -ForegroundColor Red
  exit 1
}

# 1) Node.js
Write-Step "检查 Node.js"
$node = Get-Command node -ErrorAction SilentlyContinue
if ($null -eq $node) {
  Fail "未找到 node。请先安装 Node.js >= 20.11：https://nodejs.org/zh-cn/download"
}
$nodeVersion = (& node -v).Trim()
$nodeMajor = [int]($nodeVersion.TrimStart("v").Split(".")[0])
if ($nodeMajor -lt 20) {
  Fail "Node.js 版本过低（$nodeVersion），需要 >= 20.11"
}
Write-Host "Node.js $nodeVersion"

# 2) DeepSeek Harness (dsh)
Write-Step "检查 DeepSeek Harness (dsh)"
$dsh = Get-Command dsh -ErrorAction SilentlyContinue
if ($null -eq $dsh) {
  if ($SkipDshInstall) { Fail "未找到 dsh（已指定 -SkipDshInstall）" }
  Write-Host "未找到 dsh，开始安装 @deepseek-ai/dsh@0.4.0-rc.1 ..."
  & npm.cmd install -g "@deepseek-ai/dsh@0.4.0-rc.1"
  if ($LASTEXITCODE -ne 0) {
    Fail "安装 dsh 失败。请手动执行：npm.cmd install -g @deepseek-ai/dsh@0.4.0-rc.1"
  }
  $npmBin = Join-Path $env:APPDATA "npm"
  $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
  if (($userPath -notlike "*$npmBin*") -and (Test-Path (Join-Path $npmBin "dsh.cmd"))) {
    [Environment]::SetEnvironmentVariable("Path", "$npmBin;$userPath", "User")
    $env:Path = "$npmBin;$env:Path"
  }
  $dsh = Get-Command dsh -ErrorAction SilentlyContinue
  if ($null -eq $dsh) {
    $dshCmd = Join-Path $npmBin "dsh.cmd"
    if (Test-Path $dshCmd) {
      $env:Path = "$npmBin;$env:Path"
    } else {
      Fail "dsh 安装后仍不可用，请检查 npm 全局目录是否在 PATH 中"
    }
  }
}
$dshVersion = (& dsh --version 2>$null | Select-Object -First 1)
if ($LASTEXITCODE -ne 0) { Fail "dsh --version 执行失败" }
Write-Host "dsh $dshVersion"

# 3) 复制到安装目录
Write-Step "复制文件到 $InstallDir"
$sourceFull = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd("\")
$installFull = [IO.Path]::GetFullPath($InstallDir).TrimEnd("\")
if ($sourceFull -ne $installFull) {
  New-Item -ItemType Directory -Force -Path $installFull | Out-Null
  Copy-Item -Path (Join-Path $sourceFull "*") -Destination $installFull -Recurse -Force
}

# 4) 离线自检 + 初始化工作区
Push-Location $installFull
try {
  if (-not $SkipTest) {
    Write-Step "运行离线自检 (npm.cmd test)"
    & npm.cmd test
    if ($LASTEXITCODE -ne 0) { Fail "npm test 失败" }
  }
  Write-Step "初始化工作区"
  if ([string]::IsNullOrWhiteSpace($Workspace)) {
    $Workspace = Join-Path $installFull "demo-workspace"
  }
  New-Item -ItemType Directory -Force -Path $Workspace | Out-Null
  & node (Join-Path $installFull "bin\openaccio.mjs") init --dir $Workspace
  if ($LASTEXITCODE -ne 0) { Fail "openaccio init 失败" }
} finally {
  Pop-Location
}

# 5) 把安装目录加入用户 PATH（openaccio.cmd 可直接调用）
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if ($userPath -notlike "*$installFull*") {
  [Environment]::SetEnvironmentVariable("Path", "$installFull;$userPath", "User")
  Write-Host "已把 $installFull 加入用户 PATH（新开终端生效）"
}

Write-Step "安装完成"
Write-Host "安装目录：$installFull"
Write-Host "工作区：  $Workspace"
Write-Host ""
Write-Host "下一步（PowerShell）："
Write-Host "  `$env:DEEPSEEK_API_KEY = ""sk-..."""
Write-Host "  openaccio run --dir ""$Workspace"" ""先读取我的业务档案，登记一个 Shopify 店铺，并创建一条负责人为 ops 的任务"""
Write-Host ""
Write-Host "当前窗口若没刷新 PATH，可用： & ""$installFull\openaccio.cmd"" run --dir ""$Workspace"" ""..."""
