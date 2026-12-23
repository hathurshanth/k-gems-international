$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$env:KG_E2E='1'
$env:KG_CATALOGUE_API='http://127.0.0.1:8011/api/v1'
$env:KG_EXHIBITION_API=$env:KG_CATALOGUE_API
$env:NEXT_PUBLIC_SITE_URL='http://127.0.0.1:3011'
Copy-Item tsconfig.json tsconfig.e2e.json
node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3011
