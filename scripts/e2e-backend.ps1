$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/php-runtime.ps1"
Set-Location (Join-Path $PSScriptRoot '../backend')
$dir = New-Item -ItemType Directory -Force ../outputs/e2e
$env:APP_ENV = 'browser-test'
$env:APP_URL = 'http://127.0.0.1:8011'
$env:APP_KEY = 'base64:' + (php -r 'echo base64_encode(random_bytes(32));')
$env:DB_CONNECTION = 'sqlite'
$env:DB_DATABASE = Join-Path $dir.FullName 'portal.sqlite'
$env:SESSION_COOKIE = 'kg_e2e'
$env:MAIL_MAILER = 'array'
$env:MEDIA_DISK = 'local'
$env:KG_E2E = '1'
$env:KG_TEST_PASSWORD = php -r 'echo bin2hex(random_bytes(24));'
if (Test-Path bootstrap/cache/config.php) { throw 'Use an uncached test environment.' }
if (!(Test-Path $env:DB_DATABASE)) { New-Item -ItemType File $env:DB_DATABASE | Out-Null }
php artisan migrate --seed --no-interaction
if ($LASTEXITCODE) { throw 'Test migration failed' }
Push-Location ..
try {
    node --import tsx scripts/export-exhibition.ts --fixture
    if ($LASTEXITCODE) { throw 'Exhibition export failed' }
} finally { Pop-Location }
php artisan kgems:import-exhibition --apply
if ($LASTEXITCODE) { throw 'Test exhibition import failed' }
php tests/Browser/owner.php
if ($LASTEXITCODE) { throw 'Test owner setup failed' }
$env:KG_TEST_PASSWORD | Set-Content -Encoding ASCII (Join-Path $dir.FullName '.env.password')
Remove-Item Env:KG_TEST_PASSWORD
Set-Location public
$options = @()
if ((php -m) -notcontains "Zend OPcache" -and (Test-Path (Join-Path (php -r "echo ini_get('extension_dir');") 'php_opcache.dll'))) {
    $options = @('-d','zend_extension=opcache','-d','opcache.enable_cli=1')
}
php @options -S 127.0.0.1:8011 ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php
