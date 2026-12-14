# PowerShell 7. Joga o Correio de Balão no Solar2D de desktop (Lua 5.1 real) com o piloto automático e falha se houver erro de Lua.
#   pwsh -File games/correio-de-balao/tools/teste-motor.ps1
param([string]$Shell = "${env:ProgramFiles(x86)}\Corona Labs\Corona\Corona.Shell.exe")
$ErrorActionPreference = 'Stop'
$src = Split-Path $PSScriptRoot -Parent
$dir = Join-Path ([IO.Path]::GetTempPath()) ("correio-motor-" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $dir | Out-Null
foreach ($nome in 'assets','cenas','dados','ent','lib','rotas','fx','tools','config.lua','build.settings') { Copy-Item -LiteralPath (Join-Path $src $nome) -Destination $dir -Recurse }
$saida = Join-Path $dir 'resultado.txt'
# main original + o roteiro de teste por cima
$orig = Get-Content -LiteralPath (Join-Path $src 'main.lua') -Raw
$extra = @"

timer.performWithDelay(500, function()
    require("tools.teste_motor").run(function(ok, info)
        local f = assert(io.open([[$saida]], "w")); f:write(tostring(ok), " ", info); f:close()
    end)
end)
"@
Set-Content -LiteralPath (Join-Path $dir 'main.lua') -Value ($orig + $extra) -Encoding utf8NoBOM
$proc = Start-Process -WindowStyle Hidden -FilePath $Shell -ArgumentList ('"' + (Join-Path $dir 'main.lua') + '"') -PassThru
try {
    $limite = (Get-Date).AddMinutes(4)
    while (!(Test-Path -LiteralPath $saida) -and !$proc.HasExited -and (Get-Date) -lt $limite) { Start-Sleep -Milliseconds 300 }
    Start-Sleep -Milliseconds 300
    if (!(Test-Path -LiteralPath $saida)) { throw "Sem resultado (o Solar2D fechou ou passou de 4 minutos)." }
    $r = Get-Content -LiteralPath $saida -Raw
    Write-Output $r
    if ($r -notmatch '^true ') { exit 1 }
} finally {
    if (!$proc.HasExited) { Stop-Process -InputObject $proc }
    Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue
}
