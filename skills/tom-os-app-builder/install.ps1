$ErrorActionPreference = "Stop"
$SkillSource = Split-Path -Parent $MyInvocation.MyCommand.Path
$Targets = @(
  "$HOME\.gemini\config\skills\tom-os-app-builder",
  "$HOME\.claude\skills\tom-os-app-builder",
  "$HOME\.codex\skills\tom-os-app-builder"
)

foreach ($Target in $Targets) {
  $Parent = Split-Path -Parent $Target
  if (-not (Test-Path $Parent)) {
    New-Item -ItemType Directory -Force -Path $Parent | Out-Null
  }
  Copy-Item -Path $SkillSource -Destination $Target -Recurse -Force
  Write-Host "Installed tom-os-app-builder skill -> $Target"
}
