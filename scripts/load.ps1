param(
    [ValidateSet('race', 'cycle')]
    [string]$Mode = 'race',
    [ValidateRange(1, 1000)]
    [int]$Users = 50,
    [ValidatePattern('^[a-z0-9][a-z0-9_-]*$')]
    [string]$Project = 'cinemaview'
)

$ErrorActionPreference = 'Stop'
$base = "http://api:8080/api"
docker run --rm --network "${Project}_default" -v "${PSScriptRoot}:/scripts:ro" -e API=$base -e MODE=$Mode -e VUS=$Users grafana/k6:1.4.2 run --quiet /scripts/booking-load.js
if ($LASTEXITCODE -ne 0) { throw 'k6 failed. Read the output and check all thresholds.' }
