param([switch]$Remove)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$id = 'cpocohnlnikdlpjbfpafideekkmkpdmb'
$name = 'com.crumbs.capture'
$key = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$name"
$manifest = Join-Path $root 'output\native\chrome-host.json'
$current = if (Test-Path -LiteralPath $key) { (Get-Item -LiteralPath $key).GetValue('') }
if ((Test-Path -LiteralPath $key) -and ($current -ne $manifest)) {
    throw "A different Crumbs capture registration already exists for this Windows user."
}
if ($Remove) {
    if ($current -eq $manifest) { Remove-Item -LiteralPath $key }
    if (Test-Path -LiteralPath $manifest) { Remove-Item -LiteralPath $manifest }
    Write-Output 'Crumbs native host registration removed.'
    return
}

& node (Join-Path $root 'scripts\build-chrome-capture.js')
if ($LASTEXITCODE -ne 0) { throw 'Building the Crumbs native host failed.' }
$configuration = @{
    name = $name
    description = 'Crumbs local Chrome capture'
    path = Join-Path $root 'output\native\Crumbs.ChromeCapture.exe'
    type = 'stdio'
    allowed_origins = @("chrome-extension://$id/")
}
[IO.File]::WriteAllText($manifest, ($configuration | ConvertTo-Json), [Text.UTF8Encoding]::new($false))
New-Item -Path $key -Force | Out-Null
Set-Item -LiteralPath $key -Value $manifest
Write-Output "Registered Crumbs for Chrome extension $id."
