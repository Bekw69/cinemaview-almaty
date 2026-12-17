$ErrorActionPreference = 'Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    if (-not (Test-Path -LiteralPath '.env')) {
        $password = [guid]::NewGuid().ToString('N')
        Set-Content -LiteralPath '.env' -Encoding ASCII -Value "DB_PASSWORD=$password"
        Write-Host 'Created an ignored .env with a random local database password.'
    }
    docker compose up -d --build --wait
    if ($LASTEXITCODE -ne 0) { throw 'Startup failed. Check docker compose ps and docker compose logs.' }
    docker compose ps
} finally {
    Pop-Location
}
