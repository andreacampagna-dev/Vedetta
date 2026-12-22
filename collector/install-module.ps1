#Requires -Version 5.1
<#
  Vedetta: installa il modulo Microsoft.WinGet.Client per l'utente corrente.

  Lo scarica da PowerShell Gallery, il repository ufficiale dei moduli
  PowerShell. Con -Scope CurrentUser non servono diritti di amministratore.

  Stampa una sola riga: VEDETTA_JSON:{...}
#>

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$WarningPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

function Send($Object) {
  Write-Output ('VEDETTA_JSON:' + ($Object | ConvertTo-Json -Depth 3 -Compress))
}

try {
  # Windows PowerShell 5.1 does not enable TLS 1.2 by default, and PowerShell Gallery requires it
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

  $nuget = Get-PackageProvider -ListAvailable -Name NuGet -ErrorAction SilentlyContinue |
    Where-Object { $_.Version -ge [version]'2.8.5.201' }
  if ($null -eq $nuget) {
    Install-PackageProvider -Name NuGet -MinimumVersion 2.8.5.201 -Scope CurrentUser -Force | Out-Null
  }

  Install-Module -Name Microsoft.WinGet.Client -Repository PSGallery -Scope CurrentUser -Force -AllowClobber
  $module = Get-Module -ListAvailable -Name Microsoft.WinGet.Client | Sort-Object Version -Descending | Select-Object -First 1
  Send ([pscustomobject]@{ ok = ($null -ne $module); version = [string]$module.Version; message = $null })
} catch {
  Send ([pscustomobject]@{ ok = $false; version = $null; message = $_.Exception.Message })
}
