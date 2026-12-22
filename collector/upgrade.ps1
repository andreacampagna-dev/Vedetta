#Requires -Version 5.1
<#
  Vedetta: aggiorna un programma con WinGet.

  Riceve l'identificativo WinGet del pacchetto (per esempio 7zip.7zip) e
  installa l'ultima versione dal repository della community, senza finestre
  dell'installazione. Windows potrebbe chiedere l'autorizzazione (UAC).

  Solo caratteri ASCII in questo file: Windows PowerShell 5.1 legge gli
  script senza BOM con la codifica locale.

  Stampa una sola riga: VEDETTA_JSON:{...}
#>

param(
  [Parameter(Mandatory = $true)]
  [string]$Id
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$WarningPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

function Send($Object) {
  Write-Output ('VEDETTA_JSON:' + ($Object | ConvertTo-Json -Depth 4 -Compress))
}

# Same rule as the app: letters, digits and . + _ - only
if ($Id -notmatch '^[A-Za-z0-9][A-Za-z0-9.+_-]{0,127}$') {
  Send ([pscustomobject]@{ ok = $false; status = 'InvalidId'; rebootRequired = $false; message = 'Identificativo non valido.' })
  exit 0
}

try {
  Import-Module Microsoft.WinGet.Client -ErrorAction Stop
  $command = Get-Command Update-WinGetPackage -ErrorAction Stop
  $options = @{ Id = $Id; ErrorAction = 'Stop' }
  # Parameters are added only if this version of the module has them
  if ($command.Parameters.ContainsKey('MatchOption')) { $options.MatchOption = 'Equals' }
  if ($command.Parameters.ContainsKey('Source')) { $options.Source = 'winget' }
  if ($command.Parameters.ContainsKey('Mode')) { $options.Mode = 'Silent' }
  $result = Update-WinGetPackage @options

  $status = [string]$result.Status
  $message = $null
  if ($status -ne 'Ok') {
    $message = "WinGet: $status"
    if ($null -ne $result.InstallerErrorCode -and [string]$result.InstallerErrorCode -ne '0') {
      $message += ", codice dell'installazione $($result.InstallerErrorCode)"
    }
  }
  Send ([pscustomobject]@{
    ok             = ($status -eq 'Ok')
    status         = $status
    rebootRequired = [bool]$result.RebootRequired
    message        = $message
  })
} catch {
  Send ([pscustomobject]@{ ok = $false; status = 'Error'; rebootRequired = $false; message = $_.Exception.Message })
}
