param(
  [string]$Scenario = 'all',
  [switch]$SkipSeed,
  [string]$EdgePath = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
)

$ErrorActionPreference = 'Continue'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'
$logs = Join-Path $env:TEMP 'kanban-e2e'
New-Item -ItemType Directory -Force -Path $logs | Out-Null

$apiOut = Join-Path $logs 'api.out.log'
$apiErr = Join-Path $logs 'api.err.log'
$viteOut = Join-Path $logs 'vite.out.log'
$viteErr = Join-Path $logs 'vite.err.log'
$edgeOut = Join-Path $logs 'edge.out.log'
$edgeErr = Join-Path $logs 'edge.err.log'
Remove-Item $apiOut,$apiErr,$viteOut,$viteErr,$edgeOut,$edgeErr -ErrorAction SilentlyContinue

$cenarios = @('auth', 'quadro', 'modal', 'gamificacao', 'relatorios-config', 'demo')
if ($Scenario -eq 'all') {
  $paraRodar = $cenarios
} elseif ($cenarios -contains $Scenario) {
  $paraRodar = @($Scenario)
} else {
  "Cenario invalido: $Scenario. Use: all, $($cenarios -join ', ')"
  exit 1
}

foreach ($porta in 3000, 5173, 9223) {
  if (Get-NetTCPConnection -LocalPort $porta -State Listen -ErrorAction SilentlyContinue) {
    "PORTA $porta JA ESTA EM USO. Pare o processo antes de rodar os E2E."
    exit 1
  }
}

if (-not (Test-Path $EdgePath)) {
  "Edge nao encontrado em $EdgePath. Use -EdgePath para informar o caminho."
  exit 1
}

function Limpar-Usuario($email) {
  $uid = docker exec kanban-postgres psql -U kanban -d kanban -t -A -c "SELECT id FROM usuarios WHERE lower(email) = '$email'"
  if ($null -ne $uid) { $uid = "$uid".Trim() }
  if ($uid) {
    docker exec kanban-mongo mongosh kanban --quiet --eval "db.historico_atividades.deleteMany({usuarioId:$uid}); db.eventos_gamificacao.deleteMany({usuarioId:$uid}); db.perfis_gamificacao.deleteMany({usuarioId:$uid}); db.anotacoes.deleteMany({usuarioId:$uid}); db.config_quadros.deleteMany({usuarioId:$uid});" | Out-Null
    docker exec kanban-postgres psql -U kanban -d kanban -c "DELETE FROM usuarios WHERE id = $uid;" | Out-Null
  }
}

function Limpar-Testes {
  foreach ($email in @(
    'e2e-teste@exemplo.com',
    'e2e-drag@exemplo.com',
    'e2e-fase9@exemplo.com',
    'e2e-fase10@exemplo.com',
    'e2e-fase11@exemplo.com',
    'e2e-fase11-vazio@exemplo.com'
  )) {
    Limpar-Usuario $email
  }
}

Limpar-Testes
docker compose -f (Join-Path $root 'docker-compose.yml') up -d | Out-Null

for ($i = 0; $i -lt 30; $i++) {
  $pg = docker exec kanban-postgres pg_isready -U kanban -d kanban 2>$null
  $mongo = docker exec kanban-mongo mongosh --quiet --eval 'db.runCommand({ ping: 1 })' 2>$null
  if ($pg -match 'accepting connections' -and $mongo -match 'ok') { break }
  Start-Sleep -Seconds 1
}

if (-not $SkipSeed) {
  Push-Location $backend
  npm run seed
  $seedCode = $LASTEXITCODE
  Pop-Location
  if ($seedCode -ne 0) {
    "Falha ao rodar o seed. Abortando."
    exit 1
  }
}

$api = Start-Process node -ArgumentList 'src/server.js' -WorkingDirectory $backend -RedirectStandardOutput $apiOut -RedirectStandardError $apiErr -PassThru -NoNewWindow
$vite = Start-Process node -ArgumentList 'node_modules/vite/bin/vite.js --host localhost' -WorkingDirectory $frontend -RedirectStandardOutput $viteOut -RedirectStandardError $viteErr -PassThru -NoNewWindow
$edgeProfile = Join-Path $env:TEMP 'kanban-e2e-edge-profile'
Remove-Item $edgeProfile -Recurse -Force -ErrorAction SilentlyContinue
$edge = $null
$codigoFinal = 0
$resultados = @()

try {
  $apiOk = $false
  for ($i = 0; $i -lt 30; $i++) {
    $saude = curl.exe -s http://localhost:3000/api/saude 2>$null
    if ($saude -match 'postgres') { $apiOk = $true; break }
    Start-Sleep -Seconds 1
  }
  if (-not $apiOk) { throw 'API nao respondeu em /api/saude' }

  $viteOk = $false
  for ($i = 0; $i -lt 30; $i++) {
    $http = curl.exe -s -o NUL -w '%{http_code}' http://localhost:5173/ 2>$null
    if ($http -eq '200') { $viteOk = $true; break }
    Start-Sleep -Seconds 1
  }
  if (-not $viteOk) { throw 'Vite nao respondeu na porta 5173' }

  $edge = Start-Process -FilePath $EdgePath -ArgumentList @(
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--window-size=1400,1000',
    '--remote-debugging-port=9223',
    '--remote-allow-origins=*',
    "--user-data-dir=$edgeProfile",
    'http://localhost:5173/login'
  ) -RedirectStandardOutput $edgeOut -RedirectStandardError $edgeErr -PassThru
  Start-Sleep -Seconds 3

  foreach ($nome in $paraRodar) {
    "=== CENARIO: $nome ==="
    node (Join-Path $PSScriptRoot "$nome.mjs")
    $codigo = $LASTEXITCODE
    $resultados += [pscustomobject]@{ Cenario = $nome; Codigo = $codigo }
    if ($codigo -ne 0) { $codigoFinal = 1 }
  }
}
catch {
  "ERRO NO RUNNER: $($_.Exception.Message)"
  $codigoFinal = 1
}
finally {
  if ($edge) { taskkill /PID $edge.Id /T /F 2>$null | Out-Null }
  if ($vite) { taskkill /PID $vite.Id /T /F 2>$null | Out-Null }
  if ($api) { taskkill /PID $api.Id /T /F 2>$null | Out-Null }
  Remove-Item $edgeProfile -Recurse -Force -ErrorAction SilentlyContinue
  Limpar-Testes
}

"=== RESULTADO ==="
$resultados | Format-Table -AutoSize | Out-String
if ($codigoFinal -ne 0) {
  "=== API LOG (ultimas linhas) ==="
  Get-Content $apiOut -ErrorAction SilentlyContinue | Select-Object -Last 20
  "=== API ERR ==="
  Get-Content $apiErr -ErrorAction SilentlyContinue | Select-Object -Last 10
  "=== VITE ERR ==="
  Get-Content $viteErr -ErrorAction SilentlyContinue | Select-Object -Last 10
}
exit $codigoFinal
