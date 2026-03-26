Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$projectRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
$deliveryDir = Join-Path $projectRoot 'delivery'
$offlineBuildDir = Join-Path $projectRoot 'html-offline-build'
$offlineDir = Join-Path $projectRoot 'html-offline'
$offlineHtml = Get-ChildItem -LiteralPath $offlineDir -Filter '*.html' | Select-Object -First 1
$templateFile = Get-ChildItem -LiteralPath $offlineDir -Filter '*.xlsx' | Select-Object -First 1

if (-not $offlineHtml) {
  throw 'Offline HTML file was not found in html-offline.'
}

if (-not $templateFile) {
  throw 'Import template file was not found in html-offline.'
}

$zipPath = Join-Path $deliveryDir ($offlineHtml.BaseName + '.zip')

Write-Host '==> Building web bundle...'
Push-Location $projectRoot
try {
  cmd /c npm run build
  if ($LASTEXITCODE -ne 0) {
    throw "Web build failed with exit code $LASTEXITCODE."
  }

  Write-Host '==> Building offline bundle...'
  cmd /c npx vite build --config vite.offline.config.mjs
  if ($LASTEXITCODE -ne 0) {
    throw "Offline build failed with exit code $LASTEXITCODE."
  }
}
finally {
  Pop-Location
}

Write-Host '==> Refreshing offline directory...'
Copy-Item -LiteralPath (Join-Path $offlineBuildDir 'dashboard.js') -Destination (Join-Path $offlineDir 'dashboard.js') -Force
Copy-Item -LiteralPath (Join-Path $offlineBuildDir 'dashboard.css') -Destination (Join-Path $offlineDir 'dashboard.css') -Force

if (-not (Test-Path $deliveryDir)) {
  New-Item -ItemType Directory -Path $deliveryDir | Out-Null
}

if (Test-Path $zipPath) {
  Remove-Item -LiteralPath $zipPath -Force
}

Write-Host '==> Creating offline zip package...'
Compress-Archive -Path @(
  $offlineHtml.FullName,
  (Join-Path $offlineDir 'dashboard.js'),
  (Join-Path $offlineDir 'dashboard.css'),
  $templateFile.FullName,
  (Join-Path $offlineDir 'README_OFFLINE.txt')
) -DestinationPath $zipPath -CompressionLevel Optimal -Force

Copy-Item -LiteralPath (Join-Path $projectRoot 'DEPLOY_AND_SHARE.md') -Destination (Join-Path $deliveryDir 'DEPLOY_AND_SHARE.md') -Force

Write-Host ''
Write-Host 'Delivery package ready:'
Write-Host $zipPath
