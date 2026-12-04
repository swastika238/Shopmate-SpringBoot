param(
    [switch]$NoFrontend
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$LogsDir = Join-Path $Root ".logs"
New-Item -ItemType Directory -Path $LogsDir -Force | Out-Null

function Test-Port {
    param([int]$Port)
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $iar = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
        $ok = $iar.AsyncWaitHandle.WaitOne(300, $false)
        if ($ok -and $client.Connected) {
            $client.EndConnect($iar)
            return $true
        }
        return $false
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

function Wait-ForPort {
    param([string]$Name, [int]$Port, [int]$TimeoutSec = 60)
    $elapsed = 0
    while ($elapsed -lt $TimeoutSec) {
        if (Test-Port -Port $Port) {
            Write-Host "[OK] $Name listening on port $Port" -ForegroundColor Green
            return $true
        }
        Start-Sleep -Seconds 1
        $elapsed++
    }
    Write-Host "[ERROR] Timed out waiting for $Name on port $Port" -ForegroundColor Red
    return $false
}

if (-not (Test-Port -Port 5432)) {
    Write-Host "[WARN] PostgreSQL does not appear to be listening on port 5432. Spring Boot DB services may fail to start." -ForegroundColor Yellow
}

$pids = @()

function Start-ManagedProcess {
    param(
        [string]$Name,
        [string]$FilePath,
        [string[]]$ArgumentList,
        [string]$WorkingDirectory,
        [int]$Port
    )
    if (Test-Port -Port $Port) {
        Write-Host "[SKIP] $Name already listening on port $Port" -ForegroundColor Cyan
        return
    }
    $outLog = Join-Path $LogsDir "$Name.out.log"
    $errLog = Join-Path $LogsDir "$Name.err.log"
    $proc = Start-Process -FilePath $FilePath -ArgumentList $ArgumentList -WorkingDirectory $WorkingDirectory `
        -RedirectStandardOutput $outLog -RedirectStandardError $errLog -PassThru -WindowStyle Hidden
    $script:pids += @{ name = $Name; pid = $proc.Id; port = $Port }
    Write-Host "[START] $Name (PID $($proc.Id)) -> port $Port" -ForegroundColor Yellow
}

# 1. Config Server (must be ready first)
Start-ManagedProcess -Name "config-server" -FilePath "java" `
    -ArgumentList "-jar", (Join-Path $Root "shopmate\config-server\target\config-server-1.0-SNAPSHOT.jar") `
    -WorkingDirectory (Join-Path $Root "shopmate\config-server") -Port 8888
Wait-ForPort -Name "config-server" -Port 8888 -TimeoutSec 45 | Out-Null

# 2. Core Spring Boot Microservices
$services = @(
    @{ Name = "auth-service";         Port = 8081; Jar = "shopmate\auth-service\target\auth-service-1.0-SNAPSHOT.jar" },
    @{ Name = "product-service";      Port = 8082; Jar = "shopmate\product-service\target\product-service-1.0-SNAPSHOT.jar" },
    @{ Name = "order-service";        Port = 8084; Jar = "shopmate\order-service\target\order-service-1.0-SNAPSHOT.jar" },
    @{ Name = "payment-service";      Port = 8085; Jar = "shopmate\payment-service\target\payment-service-1.0-SNAPSHOT.jar" },
    @{ Name = "notification-service"; Port = 8086; Jar = "shopmate\notification-service\target\notification-service-1.0-SNAPSHOT.jar" },
    @{ Name = "chatbot-service";      Port = 8087; Jar = "shopmate\chatbot-service\target\chatbot-service-1.0-SNAPSHOT.jar" },
    @{ Name = "api-gateway";          Port = 8080; Jar = "shopmate\api-gateway\target\api-gateway-1.0-SNAPSHOT.jar" }
)

foreach ($svc in $services) {
    $jarPath = Join-Path $Root $svc.Jar
    $workDir = Split-Path -Parent (Split-Path -Parent $jarPath)
    Start-ManagedProcess -Name $svc.Name -FilePath "java" -ArgumentList "-jar", $jarPath -WorkingDirectory $workDir -Port $svc.Port
    Start-Sleep -Seconds 2
}

# 3. Python FastAPI RAG Chatbot (:8000)
Start-ManagedProcess -Name "shopmate-chatbot" `
    -FilePath (Join-Path $Root "shopmate-chatbot\venv\Scripts\python.exe") `
    -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000" `
    -WorkingDirectory (Join-Path $Root "shopmate-chatbot") -Port 8000

# 4. Python ML Recommendation Service (:8001)
Start-ManagedProcess -Name "shopmate-ml" `
    -FilePath (Join-Path $Root "shopmate-ml\shopmate-recommendation-service\venv\Scripts\python.exe") `
    -ArgumentList "-m", "uvicorn", "app.api:app", "--host", "127.0.0.1", "--port", "8001" `
    -WorkingDirectory (Join-Path $Root "shopmate-ml\shopmate-recommendation-service") -Port 8001

# 5. React + Vite Frontend (:5173)
if (-not $NoFrontend) {
    Start-ManagedProcess -Name "frontend" -FilePath "npm.cmd" `
        -ArgumentList "run", "dev", "--", "--host", "127.0.0.1", "--port", "5173" `
        -WorkingDirectory (Join-Path $Root "E-Commerce-Cart") -Port 5173
}

$pidsFile = Join-Path $LogsDir "pids.json"
$pids | ConvertTo-Json | Set-Content -Path $pidsFile -Encoding UTF8

# Wait for all ports
foreach ($svc in $services) { Wait-ForPort -Name $svc.Name -Port $svc.Port -TimeoutSec 90 | Out-Null }
Wait-ForPort -Name "shopmate-chatbot" -Port 8000 -TimeoutSec 120 | Out-Null
Wait-ForPort -Name "shopmate-ml" -Port 8001 -TimeoutSec 120 | Out-Null
if (-not $NoFrontend) { Wait-ForPort -Name "frontend" -Port 5173 -TimeoutSec 30 | Out-Null }

Write-Host "`nAll services startup check finished. Logs: $LogsDir" -ForegroundColor Cyan
