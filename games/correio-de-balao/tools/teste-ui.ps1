# PowerShell 7. Roda tools/teste_ui.lua no Solar2D de desktop (Lua 5.1) numa cópia temporária do jogo.
#   pwsh -File games/correio-de-balao/tools/teste-ui.ps1 [-Capturas]
# Falha (exit 1) com a lista de problemas de layout; com -Capturas grava PNGs de cada tela na pasta temporária do Solar2D.
param([string]$Shell = "${env:ProgramFiles(x86)}\Corona Labs\Corona\Corona.Shell.exe", [switch]$Capturas)
$ErrorActionPreference = 'Stop'
$src = Split-Path $PSScriptRoot -Parent
if (!(Test-Path -LiteralPath $Shell)) { throw "Corona.Shell.exe ausente em $Shell" }
$dir = Join-Path ([IO.Path]::GetTempPath()) ("correio-ui-" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $dir | Out-Null
foreach ($nome in 'assets','cenas','dados','ent','lib','rotas','fx','tools','config.lua','build.settings') {
    Copy-Item -LiteralPath (Join-Path $src $nome) -Destination $dir -Recurse
}
$saida = Join-Path $dir 'resultado.txt'
$gravar = if ($Capturas) { 'true' } else { 'false' }
$main = @"
display.setStatusBar(display.HiddenStatusBar)
display.setDefault("magTextureFilter","nearest")
display.setDefault("minTextureFilter","nearest")
table.unpack=table.unpack or unpack
local function gravar(id,grupo)
    display.save(grupo,{filename=id..".png",baseDir=system.TemporaryDirectory,captureOffscreenArea=true})
end
timer.performWithDelay(200,function()
    local ok,res=xpcall(function() return require("tools.teste_ui").run($gravar and gravar or nil) end,debug.traceback)
    local f=assert(io.open([[$saida]],"w"))
    f:write(tostring(ok)," ",tostring(res),"\n",system.pathForFile("",system.TemporaryDirectory))
    f:close()
end)
"@
Set-Content -LiteralPath (Join-Path $dir "main.lua") -Value $main -Encoding utf8NoBOM
$proc = Start-Process -WindowStyle Hidden -FilePath $Shell -ArgumentList ('"' + (Join-Path $dir "main.lua") + '"') -PassThru
try {
    $limite = (Get-Date).AddMinutes(3)
    while (!(Test-Path -LiteralPath $saida) -and !$proc.HasExited -and (Get-Date) -lt $limite) { Start-Sleep -Milliseconds 200 }
    if (!(Test-Path -LiteralPath $saida)) { throw "O Solar2D terminou sem resultado ou excedeu o limite de três minutos." }
    Start-Sleep -Milliseconds 300
    $resultado = Get-Content -LiteralPath $saida -Raw
    if ($resultado -notmatch '^true ') { Write-Output $resultado; exit 1 }
    Write-Output $resultado
} finally {
    if (!$proc.HasExited) { Stop-Process -InputObject $proc }
    if (!$Capturas -and (Split-Path $dir -Leaf) -match '^correio-ui-[0-9a-f]{32}$') { Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue }
}
