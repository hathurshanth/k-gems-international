# Dedicated development instance only. Does not attach to an existing XAMPP server.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$base = Join-Path $root 'outputs/mariadb-11.4.14-winx64'
$server = Join-Path $base 'bin/mariadbd.exe'
$installer = Join-Path $base 'bin/mariadb-install-db.exe'
$data = Join-Path $root 'outputs/kgems-db'
$port = 33316
if (!(Test-Path $server) -or !(Test-Path $installer)) {
    throw "Extract the verified Windows MariaDB 11.4.14 package under outputs first."
}
$settings = Get-Content (Join-Path $root 'backend/.env')
foreach ($entry in @('APP_ENV=local','DB_HOST=127.0.0.1','DB_PORT=33316','DB_DATABASE=k_gems','DB_USERNAME=k_gems_app')) {
    if ($settings -notcontains $entry) { throw "Dedicated development instance requires $entry" }
}
$credentials = @($settings | Where-Object { $_ -match '^DB_PASSWORD=[a-f0-9]{64}$' })
if ($credentials.Count -ne 1) { throw 'A unique random local database credential is required.' }
$password = $credentials[0].Substring(12)
if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains $port) {
    throw "Port $port is already in use. No process has been stopped."
}
$init = Join-Path $root 'outputs/initialize-local.sql'
$owner = Join-Path $root 'outputs/.env.local-database'
if (!(Test-Path $data)) {
    if ((Test-Path $owner) -or (Test-Path $init)) { throw 'Review existing database initialization files first.' }
    $secret = php -r 'echo bin2hex(random_bytes(32));'
    if ($secret -notmatch '^[a-f0-9]{64}$') { throw 'Failed to generate local credentials.' }
    "MARIADB_ROOT_PASSWORD=$secret" | Set-Content -Encoding ASCII -LiteralPath $owner
    @(
        "ALTER USER 'root'@'localhost' IDENTIFIED BY '$secret';"
        "CREATE DATABASE k_gems CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
        "CREATE USER 'k_gems_app'@'127.0.0.1' IDENTIFIED BY '$password';"
        "GRANT ALL PRIVILEGES ON k_gems.* TO 'k_gems_app'@'127.0.0.1';"
    ) | Set-Content -Encoding ASCII -LiteralPath $init
    $temporary = php -r 'echo bin2hex(random_bytes(32));'
    if ($temporary -notmatch '^[a-f0-9]{64}$') { throw 'Failed to generate bootstrap credential.' }
    try {
        $ErrorActionPreference = 'Continue'
        & $installer "--datadir=$data" "--port=$port" "--password=$temporary"
    } finally { $ErrorActionPreference = 'Stop' }
    if ($LASTEXITCODE -ne 0) { throw 'MariaDB initialization failed.' }
}
if (!(Test-Path $owner)) { throw 'Unrecognised data directory.' }
$options = @('--no-defaults', ('--basedir="{0}"' -f $base), ('--datadir="{0}"' -f $data),
    '--bind-address=127.0.0.1', '--skip-name-resolve', "--port=$port", '--local-infile=0', '--innodb-buffer-pool-size=64M',
    '--log-error=kgems.err')
if ((Test-Path $init) -and (Get-Item $init).Length) { $options += ('--init-file="{0}"' -f $init) }
$process = Start-Process -FilePath $server -ArgumentList $options -WindowStyle Hidden -PassThru
$process.Id | Set-Content (Join-Path $root 'outputs/database.pid')
for ($i = 0; $i -lt 60; $i++) {
    if ($process.HasExited) { throw "MariaDB exited. Inspect $data/kgems.err locally." }
    if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains $port) {
        Push-Location (Join-Path $root 'backend')
        try {
            php artisan db:show --database=mysql --no-ansi | Out-Null
            if ($LASTEXITCODE -ne 0) { throw 'Database connection failed.' }
        } finally { Pop-Location }
        if (Test-Path $init) { Clear-Content -LiteralPath $init }
        Write-Output "K Gems database ready on 127.0.0.1:$port"
        return
    }
    Start-Sleep -Milliseconds 500
}
throw "Database readiness timed out. Check process $($process.Id) before retrying."
