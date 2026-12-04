$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$pidsFile = Join-Path $Root ".logs\pids.json"

if (-not (Test-Path $pidsFile)) {
    Write-Host "No running pids.json found at $pidsFile"
    exit 0
}

$entries = Get-Content $pidsFile -Raw | ConvertFrom-Json
if ($entries -isnot [System.Array]) { $entries = @($entries) }

foreach ($entry in $entries) {
    if ($entry.pid) {
        try {
            Stop-Process -Id $entry.pid -Force -ErrorAction SilentlyContinue
            Write-Host "[STOP] $($entry.name) (PID $($entry.pid))"
        } catch {}
    }
}

Remove-Item $pidsFile -Force -ErrorAction SilentlyContinue
Write-Host "All managed services stopped."
