# Installs Quietpipe on Windows, without administrator rights:
#   irm https://github.com/irham3/quietpipe/releases/latest/download/install.ps1 | iex
#
# Files go to %LOCALAPPDATA%\quietpipe, and that folder is added to your PATH.
# Optional: $env:QUIETPIPE_VERSION = 'v1.2.3' picks a release.
# To remove it, delete the folder.
function Install-Quietpipe {
  $ErrorActionPreference = 'Stop'
  # The progress bar makes downloads many times slower in Windows PowerShell.
  $ProgressPreference = 'SilentlyContinue'
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

  $releases = 'https://github.com/irham3/quietpipe/releases'
  $version = $env:QUIETPIPE_VERSION
  if ($version -and $version -notmatch '^v\d+\.\d+\.\d+$') { throw "'$version' is not a release like v1.2.3" }
  $from = if ($version) { "$releases/download/$version" } else { "$releases/latest/download" }
  $archive = 'quietpipe-windows-x64.zip'
  $target = Join-Path $env:LOCALAPPDATA 'quietpipe'
  $new = "$target.new"
  $old = "$target.old"
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ([IO.Path]::GetRandomFileName())
  New-Item -ItemType Directory $tmp | Out-Null
  try {
    Write-Host "Downloading $archive"
    Invoke-WebRequest "$from/$archive" -OutFile "$tmp\$archive" -UseBasicParsing
    Invoke-WebRequest "$from/SHA256SUMS" -OutFile "$tmp\SHA256SUMS" -UseBasicParsing
    $line = Get-Content "$tmp\SHA256SUMS" | Where-Object { $_.EndsWith("  $archive") }
    if (-not $line) { throw "SHA256SUMS does not list $archive" }
    if ((Get-FileHash "$tmp\$archive" -Algorithm SHA256).Hash -ne $line.Split(' ')[0]) { throw "checksum mismatch for $archive" }
    # Unpacked next to the old one, so a failure at any point leaves the old one working.
    if (Test-Path $new) { Remove-Item $new -Recurse -Force }
    Expand-Archive "$tmp\$archive" $new
    & "$new\quietpipe\quietpipe.cmd" --version | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'the program does not start on this system' }

    if (Test-Path $target) {
      if (Test-Path $old) { Remove-Item $old -Recurse -Force }
      try { Move-Item $target $old } catch { throw 'Quietpipe is still running. Stop it with Ctrl+C, then install again' }
    }
    try { Move-Item "$new\quietpipe" $target } catch {
      if (Test-Path $old) { Move-Item $old $target }
      throw
    }
    if (Test-Path $old) { Remove-Item $old -Recurse -Force }
  } finally {
    Remove-Item $tmp, $new -Recurse -Force -ErrorAction SilentlyContinue
  }

  # Read unexpanded, so entries such as %USERPROFILE%\bin survive being written back.
  $saved = (Get-Item 'HKCU:\Environment').GetValue('Path', '', 'DoNotExpandEnvironmentNames')
  if ($saved.Split(';') -notcontains $target) {
    Set-ItemProperty 'HKCU:\Environment' Path (@($saved.TrimEnd(';'), $target) -ne '' -join ';') -Type ExpandString
    # Setting any variable this way tells open programs that the environment changed.
    [Environment]::SetEnvironmentVariable('QUIETPIPE_INSTALL', $null, 'User')
  }
  if ($env:Path.Split(';') -notcontains $target) { $env:Path = "$env:Path;$target" }

  Write-Host "Installed Quietpipe $(& "$target\quietpipe.cmd" --version)"
  Write-Host 'Start it: quietpipe proxy bsc'
}

Install-Quietpipe
