$ErrorActionPreference = 'Stop'
$startupEnabled = $env:CRUMBS_STARTUP_ENABLED -eq '1'
$startupExecutable = $env:CRUMBS_STARTUP_EXECUTABLE
$startupSid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$startupTaskName = 'Crumbs Startup ' + $startupSid
$startupService = New-Object -ComObject 'Schedule.Service'
$startupService.Connect()
$startupFolder = $startupService.GetFolder('\')

if (-not $startupEnabled) {
    $startupExisting = @($startupFolder.GetTasks(1) | Where-Object { $_.Name -eq $startupTaskName })
    if ($startupExisting.Count -gt 0) { $startupFolder.DeleteTask($startupTaskName, 0) }
    exit 0
}

if (-not (Test-Path -LiteralPath $startupExecutable -PathType Leaf)) { throw 'Crumbs executable was not found.' }
$startupTask = $startupService.NewTask(0)
$startupTask.RegistrationInfo.Description = 'Open the Crumbs calendar widget when this user signs in.'
$startupTask.Principal.UserId = $startupSid
$startupTask.Principal.LogonType = 3 # InteractiveToken; no stored password
$startupTask.Principal.RunLevel = 0 # Current user's normal permissions
$startupTask.Settings.Enabled = $true
$startupTask.Settings.AllowDemandStart = $true
$startupTask.Settings.DisallowStartIfOnBatteries = $false
$startupTask.Settings.StopIfGoingOnBatteries = $false
$startupTask.Settings.StartWhenAvailable = $true
$startupTask.Settings.RunOnlyIfIdle = $false
$startupTask.Settings.RunOnlyIfNetworkAvailable = $false
$startupTask.Settings.ExecutionTimeLimit = 'PT0S'
$startupTask.Settings.MultipleInstances = 2 # IgnoreNew
$startupTask.Settings.Priority = 6 # Normal
$startupTrigger = $startupTask.Triggers.Create(9) # Logon
$startupTrigger.UserId = $startupSid
$startupTrigger.Delay = 'PT0S'
$startupAction = $startupTask.Actions.Create(0)
$startupAction.Path = $startupExecutable
$startupAction.Arguments = '--startup'
$startupAction.WorkingDirectory = [System.IO.Path]::GetDirectoryName($startupExecutable)
$null = $startupFolder.RegisterTaskDefinition($startupTaskName, $startupTask, 6, $startupSid, $null, 3)
