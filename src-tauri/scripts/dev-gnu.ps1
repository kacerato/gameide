# Runs `tauri dev` with the GNU (MinGW) Rust toolchain, for Windows machines
# without the MSVC Build Tools. Requires:
#   rustup toolchain install stable-x86_64-pc-windows-gnu --profile minimal
#   a MinGW-w64 gcc on PATH (e.g. winget install BrechtSanders.WinLibs.POSIX.UCRT)
param([switch]$Build)
$ErrorActionPreference = 'Stop'
$env:RUSTUP_TOOLCHAIN = 'stable-x86_64-pc-windows-gnu'
Set-Location (Join-Path $PSScriptRoot '..\..')
if ($Build) { npx tauri build } else { npx tauri dev }
