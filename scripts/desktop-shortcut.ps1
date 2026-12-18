$ErrorActionPreference = 'Stop'
$projectPath = Split-Path -Parent $PSScriptRoot
$applicationPath = Join-Path $projectPath 'dist/Crumbs-win32-x64/Crumbs.exe'
if (-not (Test-Path -LiteralPath $applicationPath)) { throw 'Build the app with npm run package first.' }
$desktopPath = [Environment]::GetFolderPath('DesktopDirectory')
$shortcutPath = Join-Path $desktopPath 'Crumbs.lnk'
$shortcutShell = New-Object -ComObject WScript.Shell
if (Test-Path -LiteralPath $shortcutPath) {
    $existingShortcut = $shortcutShell.CreateShortcut($shortcutPath)
    if ($existingShortcut.TargetPath -ne $applicationPath) { throw 'A different Crumbs shortcut already exists. It has been left intact.' }
}
$shortcut = $shortcutShell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $applicationPath
$shortcut.WorkingDirectory = Split-Path -Parent $applicationPath
$shortcut.IconLocation = "$applicationPath,0"
$shortcut.Description = 'Crumbs — tasks and notes'
$shortcut.Save()
Write-Output "Created desktop shortcut: $shortcutPath"
