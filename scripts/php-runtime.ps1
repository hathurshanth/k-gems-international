# Scope optional PHP extensions to this PowerShell process and its children.
$ErrorActionPreference = "Stop"
if (-not (Get-Command php -ErrorAction SilentlyContinue)) { throw "PHP CLI is missing." }
$modules = php -m
$extensions = @("intl","zip","gd") | Where-Object { $_ -notin $modules }
if ($extensions) {
    $path = Join-Path $PSScriptRoot "../outputs/php-extensions"
    New-Item -Path $path -ItemType Directory -Force | Out-Null
    $extensions | ForEach-Object { "extension=$_" } | Set-Content -Encoding ASCII -LiteralPath (Join-Path $path "runtime.ini")
    $env:PHP_INI_SCAN_DIR = "$env:PHP_INI_SCAN_DIR;$((Resolve-Path $path).Path)"
}
$modules = php -m
foreach ($module in 'intl','zip','gd','pdo_mysql','pdo_sqlite','mbstring','openssl') {
    if ($module -notin $modules) { throw "Missing PHP extension $module" }
}
