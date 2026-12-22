#Requires -Version 5.1
<#
  Vedetta: elenco dei programmi installati e versione di Windows.

  Legge le chiavi "Uninstall" del registro (64 bit, 32 bit e utente corrente),
  le stesse che usa "App installate" nelle Impostazioni. Non scrive niente,
  non chiede diritti di amministratore e non usa la rete.

  Stampa una sola riga: VEDETTA_JSON:{...}
#>

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$WarningPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

function Read-Value([Microsoft.Win32.RegistryKey]$Key, [string]$Name) {
  $value = $Key.GetValue($Name, $null)
  if ($null -eq $value) { return $null }
  $text = [string]$value
  if ($text.Trim() -eq '') { return $null }
  return $text.Trim()
}

$roots = @(
  @{ Hive = [Microsoft.Win32.RegistryHive]::LocalMachine; View = [Microsoft.Win32.RegistryView]::Registry64; Name = 'native' },
  @{ Hive = [Microsoft.Win32.RegistryHive]::LocalMachine; View = [Microsoft.Win32.RegistryView]::Registry32; Name = 'wow64' },
  @{ Hive = [Microsoft.Win32.RegistryHive]::CurrentUser; View = [Microsoft.Win32.RegistryView]::Default; Name = 'user' }
)

# On 32-bit Windows there is no separate 32-bit view: the same programs would appear twice
if (-not [Environment]::Is64BitOperatingSystem) {
  $roots = @($roots[0], $roots[2])
  $roots[0].View = [Microsoft.Win32.RegistryView]::Default
}

$uninstall = 'SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall'
$seen = @{}
$programs = New-Object System.Collections.Generic.List[object]

foreach ($root in $roots) {
  $base = $null
  $list = $null
  try {
    $base = [Microsoft.Win32.RegistryKey]::OpenBaseKey($root.Hive, $root.View)
    $list = $base.OpenSubKey($uninstall)
    if ($null -eq $list) { continue }

    foreach ($subName in $list.GetSubKeyNames()) {
      $key = $null
      try {
        $key = $list.OpenSubKey($subName)
        if ($null -eq $key) { continue }

        $name = Read-Value $key 'DisplayName'
        if ($null -eq $name) { continue }
        # Hidden parts of a bigger product, updates and patches
        if ((Read-Value $key 'SystemComponent') -eq '1') { continue }
        if ($null -ne (Read-Value $key 'ParentKeyName')) { continue }
        $release = Read-Value $key 'ReleaseType'
        if ($release -in @('Security Update', 'Update Rollup', 'Hotfix', 'Update')) { continue }

        $version = Read-Value $key 'DisplayVersion'
        $id = "$name|$version"
        if ($seen.ContainsKey($id)) { continue }
        $seen[$id] = $true

        $programs.Add([pscustomobject]@{
          name        = $name
          version     = $version
          publisher   = Read-Value $key 'Publisher'
          installDate = Read-Value $key 'InstallDate'
          view        = $root.Name
          key         = $subName
        })
      } catch {
        # A key that cannot be read is skipped, the others are still listed
      } finally {
        if ($null -ne $key) { $key.Close() }
      }
    }
  } finally {
    if ($null -ne $list) { $list.Close() }
    if ($null -ne $base) { $base.Close() }
  }
}

$cv = Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion'
$sysEnv = Get-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment'

function Prop($Object, [string]$Name) {
  $p = $Object.PSObject.Properties[$Name]
  if ($null -eq $p -or $null -eq $p.Value) { return $null }
  return [string]$p.Value
}

$ubr = $null
$ubrText = Prop $cv 'UBR'
if ($null -ne $ubrText) { $ubr = [int]$ubrText }

$os = [pscustomobject]@{
  productName      = Prop $cv 'ProductName'
  displayVersion   = Prop $cv 'DisplayVersion'
  releaseId        = Prop $cv 'ReleaseId'
  currentBuild     = Prop $cv 'CurrentBuild'
  ubr              = $ubr
  editionId        = Prop $cv 'EditionID'
  installationType = Prop $cv 'InstallationType'
  architecture     = Prop $sysEnv 'PROCESSOR_ARCHITECTURE'
}

$result = [pscustomobject]@{
  schema      = 1
  collectedAt = (Get-Date).ToUniversalTime().ToString('o')
  os          = $os
  programs    = $programs.ToArray()
}

Write-Output ('VEDETTA_JSON:' + ($result | ConvertTo-Json -Depth 5 -Compress))
