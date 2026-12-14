# PowerShell 7. Usa o runtime Lua 5.1 da instalação do Solar2D para Windows.
param([string]$Shell = "${env:ProgramFiles(x86)}\Corona Labs\Corona\Corona.Shell.exe", [switch]$Capturas)
$ErrorActionPreference = 'Stop'
$src = Split-Path $PSScriptRoot -Parent
if (!(Test-Path -LiteralPath $Shell)) { throw "Corona.Shell.exe ausente em $Shell" }
$dir = Join-Path ([IO.Path]::GetTempPath()) ("sumire-ui-" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $dir | Out-Null
foreach ($nome in 'assets','cenas','dados','ent','lib','maps','tools','config.lua','build.settings') {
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
    local largura=require("lib.tela").largura
    display.save(grupo,{filename=largura.."-"..id..".png",baseDir=system.TemporaryDirectory,captureOffscreenArea=true,isFullResolution=true})
end
timer.performWithDelay(200,function()
    local ok,res=xpcall(function() return require("tools.teste_ui").run($gravar and gravar or nil) end,debug.traceback)
    local f=assert(io.open([[$saida]],"w"))
    f:write(tostring(ok)," ",tostring(res),"\n",system.pathForFile("",system.TemporaryDirectory))
    f:close()
end)
"@
$entrada = Join-Path $dir "main.lua"
Set-Content -LiteralPath $entrada -Value $main -Encoding utf8NoBOM
$proc = Start-Process -WindowStyle Hidden -FilePath $Shell -ArgumentList ('"' + $entrada + '"') -PassThru
try {
    $limite = (Get-Date).AddMinutes(2)
    while (!(Test-Path -LiteralPath $saida) -and !$proc.HasExited -and (Get-Date) -lt $limite) {
        Start-Sleep -Milliseconds 200
    }
    if (!(Test-Path -LiteralPath $saida)) { throw "O Solar2D terminou sem resultado ou excedeu o limite de dois minutos." }
    $resultado = Get-Content -LiteralPath $saida -Raw
    if ($resultado -notmatch '^true ') { throw $resultado }
    Write-Output $resultado
} finally {
    if (!$proc.HasExited) { Stop-Process -InputObject $proc }
    if ((Split-Path $dir -Leaf) -match '^sumire-ui-[0-9a-f]{32}$' -and
        [IO.Path]::GetFullPath($dir).StartsWith([IO.Path]::GetTempPath(),[StringComparison]::OrdinalIgnoreCase)) {
        Remove-Item -LiteralPath $dir -Recurse -Force
    }
}
