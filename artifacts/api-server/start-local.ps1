# Loads .env + .env.local (local overrides) and starts the api-server
Param()
Set-StrictMode -Version Latest

function Import-EnvFile {
  param([string]$Path)
  if (-Not (Test-Path $Path)) { return }

  Get-Content $Path | ForEach-Object {
    if ($_ -and -not ($_ -match '^\s*#')) {
      $parts = $_ -split '=', 2
      if ($parts.Length -eq 2) {
        $name = $parts[0].Trim()
        $value = $parts[1].Trim().Trim('"').Trim("'")
        # Skip template placeholders like <username>, your_key, etc.
        if ($value -match '[<>]|^your[_-]') { return }
        Set-Item -Path "Env:$name" -Value $value
      }
    }
  }
}

$root = $PSScriptRoot
Import-EnvFile (Join-Path $root '.env')
Import-EnvFile (Join-Path $root '.env.local')

if (-Not $env:MONGODB_URI) {
  Write-Error "MONGODB_URI is not set. Add it to artifacts/api-server/.env"
  exit 1
}

Write-Output "Environment loaded from .env (+ .env.local overrides, placeholders skipped)"

# Local mobile app expects the API on 4000
$env:PORT = "4000"

Push-Location $root
try {
  pnpm run build
  if ($LASTEXITCODE -ne 0) { throw "Build failed" }
  pnpm run start:runtime
} finally {
  Pop-Location
}
