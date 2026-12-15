param(
    [ValidateSet('run', 'test', 'api', 'worker')]
    [string]$Action = 'run',
    [ValidateRange(1024, 65535)]
    [int]$Port = 8080
)

$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot

# Refresh inherited environment after installing Java without restarting the IDE.
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' +
    [Environment]::GetEnvironmentVariable('Path', 'User')
$taskJavaHome = [Environment]::GetEnvironmentVariable('JAVA_HOME', 'User')
if (-not $taskJavaHome) {
    $taskJavaHome = [Environment]::GetEnvironmentVariable('JAVA_HOME', 'Machine')
}
if ($taskJavaHome -and (Test-Path -LiteralPath (Join-Path $taskJavaHome 'bin\java.exe'))) {
    $env:JAVA_HOME = $taskJavaHome
    $env:Path = (Join-Path $taskJavaHome 'bin') + ';' + $env:Path
}
if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
    throw 'Java is unavailable. Install JDK 21 and reopen the terminal.'
}

Push-Location $taskRoot
try {
    & docker info --format '{{.ServerVersion}}'
    if ($LASTEXITCODE -ne 0) {
        throw 'Start Docker Desktop and wait until its engine is ready.'
    }

    if ($Action -ne 'test') {
        $taskEnvFile = Join-Path $taskRoot '.env'
        if (-not (Test-Path -LiteralPath $taskEnvFile)) {
            $taskPassword = [Guid]::NewGuid().ToString('N')
            $taskConfiguration = "DB_USER=cinemaview`nDB_PASSWORD=$taskPassword`nDB_PORT=55432`nDATABASE_URL=jdbc:postgresql://localhost:55432/cinemaview`n"
            [IO.File]::WriteAllText($taskEnvFile, $taskConfiguration, (New-Object Text.UTF8Encoding($false)))
            Write-Host 'Created ignored .env with a random local database password.'
        }
        & docker compose up -d --wait postgres kafka
        if ($LASTEXITCODE -ne 0) {
            throw 'Check docker compose logs postgres kafka.'
        }
    }

    Push-Location (Join-Path $taskRoot 'backend')
    try {
        if ($Action -eq 'test') {
            & .\mvnw.cmd -B test
        } elseif ($Action -eq 'worker') {
            & .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local,worker"
        } elseif ($Action -eq 'api') {
            & .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local,api" "-Dspring-boot.run.arguments=--server.port=$Port"
        } else {
            & .\mvnw.cmd spring-boot:run "-Dspring-boot.run.arguments=--server.port=$Port"
        }
        if ($LASTEXITCODE -ne 0) {
            throw "Backend command failed with exit code $LASTEXITCODE."
        }
    } finally {
        Pop-Location
    }
} finally {
    Pop-Location
}
