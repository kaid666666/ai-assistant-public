$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $projectRoot

$python = Join-Path $projectRoot '.venv\Scripts\python.exe'
$output = Join-Path $projectRoot 'desktop-dist\AI Assistant'
if (-not (Test-Path -LiteralPath $python)) {
    throw '未找到项目 .venv。请先执行：python -m venv .venv；再安装 requirements-desktop.txt。'
}
if (Test-Path -LiteralPath $output) {
    throw "桌面程序已存在：$output。为防止覆盖，请先手动备份或删除该目录后再重新打包。"
}

$dataArgs = @(
    '--add-data', "$(Join-Path $projectRoot 'templates');templates",
    '--add-data', "$(Join-Path $projectRoot 'static');static",
    '--add-data', "$(Join-Path $projectRoot 'model_servers.txt');.",
    '--add-data', "$(Join-Path $projectRoot 'server_ips.txt');.",
    '--add-data', "$(Join-Path $projectRoot 'available_servers.txt');.",
    '--add-data', "$(Join-Path $projectRoot 'available_models.json');.",
    '--add-data', "$(Join-Path $projectRoot 'system_prompt.txt');.",
    '--add-data', "$(Join-Path $projectRoot 'prompt.txt');."
)
& $python -m PyInstaller --onedir --windowed --name 'AI Assistant' `
    --distpath 'desktop-dist' --workpath 'desktop-build' --specpath 'desktop-build' `
    --collect-all webview --hidden-import engineio.async_drivers.threading `
    --exclude-module config_local @dataArgs desktop_app.py
if ($LASTEXITCODE -ne 0) {
    throw "打包失败（退出码：$LASTEXITCODE）"
}

Write-Host "打包完成：$output\AI Assistant.exe"
