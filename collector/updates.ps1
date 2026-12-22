#Requires -Version 5.1
<#
  Vedetta: aggiornamenti disponibili secondo WinGet.

  Usa il modulo PowerShell Microsoft.WinGet.Client, che restituisce dati
  strutturati (il comando winget stampa tabelle tradotte nella lingua di
  Windows, difficili da leggere in modo affidabile). Solo lettura: non
  installa niente.

  Stampa una sola riga: VEDETTA_JSON:{...}
#>

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$WarningPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

function Send($Object) {
  Write-Output ('VEDETTA_JSON:' + ($Object | ConvertTo-Json -Depth 5 -Compress))
}

$module = Get-Module -ListAvailable -Name Microsoft.WinGet.Client | Sort-Object Version -Descending | Select-Object -First 1
if ($null -eq $module) {
  Send ([pscustomobject]@{ status = 'module-missing'; message = $null })
  exit 0
}

try {
  Import-Module $module -ErrorAction Stop
  $command = Get-Command Get-WinGetPackage -ErrorAction Stop
  $options = @{ ErrorAction = 'Stop' }
  # Only the community repository: its packages are the ones Vedetta can update
  if ($command.Parameters.ContainsKey('Source')) { $options.Source = 'winget' }
  $found = @(Get-WinGetPackage @options)
} catch {
  Send ([pscustomobject]@{ status = 'winget-error'; message = $_.Exception.Message })
  exit 0
}

$packages = New-Object System.Collections.Generic.List[object]
foreach ($package in $found) {
  $versions = @()
  if ($null -ne $package.AvailableVersions) {
    $versions = @($package.AvailableVersions | Select-Object -First 100 | ForEach-Object { [string]$_ })
  }
  $packages.Add([pscustomobject]@{
    name              = [string]$package.Name
    id                = [string]$package.Id
    installedVersion  = [string]$package.InstalledVersion
    availableVersions = $versions
    isUpdateAvailable = [bool]$package.IsUpdateAvailable
    source            = [string]$package.Source
  })
}

Send ([pscustomobject]@{ status = 'ok'; packages = $packages.ToArray() })
