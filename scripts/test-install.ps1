# The Windows half of test-install.sh: installs release\ for this user, with the
# download replaced by a copy, then checks that a changed archive is refused.
$ErrorActionPreference = 'Stop'
$dist = Join-Path (Split-Path $PSScriptRoot) 'release'
function Invoke-WebRequest([string]$Uri, [string]$OutFile, [switch]$UseBasicParsing) { Copy-Item (Join-Path $dist $Uri.Split('/')[-1]) $OutFile }
$installer = Get-Content "$dist\install.ps1" -Raw

Invoke-Expression $installer
Invoke-Expression $installer # installing again replaces the first one
$help = quietpipe --help
if ($help[0] -notmatch '^quietpipe \d') { throw "unexpected help text: $($help[0])" }

$entries = (Get-Item 'HKCU:\Environment').GetValue('Path', '', 'DoNotExpandEnvironmentNames').Split(';') | Where-Object { $_ -like '*\quietpipe' }
if (@($entries).Count -ne 1) { throw "expected one PATH entry, found $(@($entries).Count)" }

$copy = Join-Path ([IO.Path]::GetTempPath()) 'quietpipe-bad'
Copy-Item $dist $copy -Recurse
$dist = $copy
Add-Content "$dist\quietpipe-windows-x64.zip" 'changed'
$refused = $false
try { Invoke-Expression $installer } catch { $refused = "$_" -like '*checksum mismatch*' }
if (-not $refused) { throw 'a changed archive was installed' }
Write-Host 'a changed archive is refused'
quietpipe --version | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'the earlier install stopped working' }
if (Get-ChildItem "$env:LOCALAPPDATA\quietpipe.*") { throw 'the installer left files behind' }
