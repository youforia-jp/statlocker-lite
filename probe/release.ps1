[CmdletBinding()]
param(
    [Parameter(Mandatory)][string] $Archive,
    [Parameter(Mandatory)][string] $Modlock,
    [Parameter(Mandatory)]
    [ValidatePattern('^[0-9]+\.[0-9]+\.[0-9]+(-[A-Za-z0-9]+(\.[A-Za-z0-9]+)*)?$')]
    [string] $Version
)

# Developer packaging only. Does not install the mod or launch the game.
$ErrorActionPreference = 'Stop'
$archivePath = (Get-Item -LiteralPath $Archive).FullName
$modlockPath = (Get-Item -LiteralPath $Modlock).FullName
$root = Split-Path -Parent $PSScriptRoot
$output = Join-Path $root 'dist'
$release = Join-Path $output "Statlocker-Lite-Auto-$Version.zip"
if (Test-Path -LiteralPath $release) { throw "Package already exists at $release" }

Push-Location -LiteralPath $root
try {
    node --test probe/test.mjs probe/lookup.test.mjs probe/auto.test.mjs probe/check-match.test.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Tests failed' }
    node probe/build.mjs $archivePath $modlockPath auto
    if ($LASTEXITCODE -ne 0) { throw 'Automatic VPK build failed' }

    $files = @((Join-Path $root 'build/auto/pak98_dir.vpk'), (Join-Path $root 'INSTALL.txt'))
    [void](New-Item -Path $output -ItemType Directory -Force)
    $candidate = Join-Path $output ("check-" + [Guid]::NewGuid().ToString('N') + '.zip')
    try {
        Compress-Archive -LiteralPath $files -DestinationPath $candidate -CompressionLevel Optimal
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        $zip = [System.IO.Compression.ZipFile]::OpenRead($candidate)
        try {
            if ($zip.Entries.Count -ne $files.Count) { throw 'Unexpected package contents' }
            foreach ($file in $files) {
                $name = [System.IO.Path]::GetFileName($file)
                $entry = $zip.GetEntry($name)
                if (!$entry) { throw "Missing $name" }
                $stream = $entry.Open()
                try { $digest = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
                finally { $stream.Dispose() }
                if ($digest -ne (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash) {
                    throw "Mismatch in $name"
                }
            }
        } finally { $zip.Dispose() }
        [System.IO.File]::Move($candidate, $release)
        Get-FileHash -LiteralPath $files[0], $release -Algorithm SHA256
    } finally {
        if (Test-Path -LiteralPath $candidate) { Remove-Item -LiteralPath $candidate }
    }
} finally { Pop-Location }
