$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$serverDir = Join-Path $root 'server'
$webDir = Join-Path $root 'web'
$nodeExe = 'E:\Node\node.exe'

$env:TEMP = 'E:\Temp'
$env:TMP = 'E:\Temp'
$env:npm_config_cache = 'E:\DevTools\npm-cache'

Write-Host 'Starting hiking backend (new window)...'
$serverCmd = "Set-Location '$serverDir'; `$env:TEMP='E:\Temp'; `$env:TMP='E:\Temp'; `$env:npm_config_cache='E:\DevTools\npm-cache'; & '$nodeExe' app.js"
$serverProc = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoExit', '-Command', $serverCmd) -PassThru

Write-Host 'Starting hiking web dev (new window)...'
$webCmd = "Set-Location '$webDir'; `$env:TEMP='E:\Temp'; `$env:TMP='E:\Temp'; `$env:npm_config_cache='E:\DevTools\npm-cache'; & '$nodeExe' 'node_modules\vite\bin\vite.js' --host 127.0.0.1 --port 5173"
$webProc = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoExit', '-Command', $webCmd) -PassThru

Write-Host ''
Write-Host "Backend window PID: $($serverProc.Id)"
Write-Host "Frontend window PID: $($webProc.Id)"
Write-Host 'Web:    http://127.0.0.1:5173'
Write-Host 'Server: http://127.0.0.1:3000/api/health'
Write-Host ''
Write-Host 'Keep both new windows open while using the system.'
