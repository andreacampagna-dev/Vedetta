#Requires -Version 5.1
<#
  Vedetta: cronologia degli aggiornamenti di Windows.

  Legge la cronologia che Windows Update tiene sul PC con la sua interfaccia
  COM (Microsoft.Update.Session, QueryHistory). Se Windows Update non
  risponde usa Get-HotFix, che conosce solo gli aggiornamenti dei componenti
  di Windows. Solo lettura: non cerca, non scarica e non installa niente.

  Stampa una sola riga: VEDETTA_JSON:{...}
#>

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$WarningPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

function Send($Object) {
  Write-Output ('VEDETTA_JSON:' + ($Object | ConvertTo-Json -Depth 6 -Compress))
}

# Anni di definizioni dell'antivirus possono fare migliaia di righe:
# le piu' recenti bastano
$MaxEntries = 3000

function Read-WindowsUpdate {
  $session = New-Object -ComObject Microsoft.Update.Session
  $searcher = $session.CreateUpdateSearcher()
  $total = [int]$searcher.GetTotalHistoryCount()
  $entries = New-Object System.Collections.Generic.List[object]
  if ($total -gt 0) {
    $history = $searcher.QueryHistory(0, [Math]::Min($total, $MaxEntries))
    foreach ($entry in $history) {
      $title = [string]$entry.Title
      if ($title.Trim() -eq '') { continue }
      # La data arriva in UTC (specifica MS-UAMG, IUpdateHistoryEntry::Date)
      $date = $null
      if ($entry.Date -is [DateTime]) { $date = [DateTime]::SpecifyKind($entry.Date, 'Utc').ToString('o') }
      # Categories (IUpdateHistoryEntry2) contiene anche la classificazione
      # (Type = UpdateClassification): sicurezza, definizioni, driver...
      # riconosciute dal loro GUID, il nome e' nella lingua di Windows
      $categories = New-Object System.Collections.Generic.List[object]
      try {
        foreach ($category in $entry.Categories) {
          $categories.Add([pscustomobject]@{ id = [string]$category.CategoryID; name = [string]$category.Name; type = [string]$category.Type })
        }
      } catch { }
      $entries.Add([pscustomobject]@{
        title      = $title
        date       = $date
        operation  = [int]$entry.Operation
        result     = [int]$entry.ResultCode
        hresult    = [int]$entry.HResult
        categories = $categories.ToArray()
      })
    }
  }
  return [pscustomobject]@{ status = 'ok'; source = 'wua'; total = $total; entries = $entries.ToArray(); message = $null }
}

function Read-HotFix {
  $entries = New-Object System.Collections.Generic.List[object]
  foreach ($fix in @(Get-HotFix)) {
    $date = $null
    try {
      if ($fix.InstalledOn -is [DateTime]) { $date = $fix.InstalledOn.ToString('yyyy-MM-dd') }
    } catch { }
    $entries.Add([pscustomobject]@{
      title       = [string]$fix.HotFixID
      date        = $date
      description = [string]$fix.Description
    })
  }
  return [pscustomobject]@{ status = 'ok'; source = 'hotfix'; total = $entries.Count; entries = $entries.ToArray(); message = $null }
}

try {
  Send (Read-WindowsUpdate)
} catch {
  $reason = $_.Exception.Message
  try {
    $result = Read-HotFix
    $result.message = $reason
    Send $result
  } catch {
    Send ([pscustomobject]@{ status = 'error'; source = $null; total = 0; entries = @(); message = $reason })
  }
}
