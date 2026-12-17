param([switch]$Setup, [switch]$Test)

$site = "http://localhost:3000"

if ($Setup) {
  $action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$PSCommandPath`""
  $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).Date.AddHours(8) -RepetitionInterval (New-TimeSpan -Hours 2)
  $options = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
  Register-ScheduledTask -TaskName "IELTSroutine eslatma" -Action $action -Trigger $trigger -Settings $options -Force | Out-Null
  Write-Host "Eslatma yoqildi: har 2 soatda."
  exit
}

function Show-Toast($title, $text) {
  [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
  [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null
  $xml = New-Object Windows.Data.Xml.Dom.XmlDocument
  $xml.LoadXml("<toast activationType='protocol' launch='$site'><visual><binding template='ToastGeneric'><text>$title</text><text>$text</text></binding></visual></toast>")
  $app = "{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe"
  [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($app).Show([Windows.UI.Notifications.ToastNotification]::new($xml))
}

if ($Test) { Show-Toast "IELTSroutine" "Sinov: eslatma ishlayapti."; exit }

# faqat 08:00 - 22:59 oralig'ida
$hour = (Get-Date).Hour
if ($hour -lt 8 -or $hour -gt 22) { exit }

# Supabase manzili va kaliti .env.local dan olinadi
$config = @{}
Get-Content (Join-Path $PSScriptRoot "..\.env.local") | ForEach-Object {
  if ($_ -match '^\s*([A-Z_]+)\s*=\s*(.+?)\s*$') { $config[$Matches[1]] = $Matches[2].Trim('"', "'") }
}
$base = $config["NEXT_PUBLIC_SUPABASE_URL"] + "/rest/v1"
$key = $config["NEXT_PUBLIC_SUPABASE_ANON_KEY"]
$headers = @{ apikey = $key; Authorization = "Bearer $key" }
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Get-Rows($query) {
  $rows = Invoke-RestMethod -Uri "$base/$query" -Headers $headers
  $rows | ForEach-Object { $_ }
}

$journey = Get-Rows "journey?id=eq.1&select=start_date,done" | Select-Object -First 1
if (-not $journey) { exit }

# faqat safarning 30 kuni ichida
$start = [datetime]::ParseExact($journey.start_date.Substring(0, 10), "yyyy-MM-dd", $null)
$passed = ((Get-Date).Date - $start).Days
if ($passed -lt 0 -or $passed -gt 29) { exit }

# bugun bitta kun tugatilgan bo'lsa, bezovta qilmaymiz
$today = (Get-Date).ToString("yyyy-MM-dd")
if (@($journey.done.PSObject.Properties | ForEach-Object { $_.Value }) -contains $today) { exit }

$day = 1
while ($day -le 30 -and $journey.done."$day") { $day++ }
if ($day -gt 30) { exit }

$units = @(Get-Rows "grammar_units?day_number=eq.$day&select=is_completed" | Where-Object { -not $_.is_completed }).Count
$words = @(Get-Rows "vocabulary_words?day_number=eq.$day&select=learned" | Where-Object { -not $_.learned }).Count
$film = Get-Rows "challenge_days?day_number=eq.$day&select=episode_watched" | Select-Object -First 1

$left = @()
if ($units) { $left += "$units ta unit" }
if ($words) { $left += "$words ta so'z" }
if (-not $film.episode_watched) { $left += "serial" }
if ($left.Count -eq 0) { exit }

Show-Toast "$day-kun hali bajarilmadi" ("Qoldi: " + ($left -join ", "))