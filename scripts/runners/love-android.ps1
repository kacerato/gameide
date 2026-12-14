# Gera o runner LÖVE para Android (APK + AAB) a partir de um checkout do love-android 11.5.
# Uso: pwsh -File scripts/runners/love-android.ps1 -LoveAndroid C:\Android\work\love-android -Out C:\Android\runners-work\out
# Troca temporariamente app/src/embed/assets e gradle.properties e restaura no fim.
param([string]$LoveAndroid = 'C:\Android\work\love-android', [string]$Out = 'C:\Android\runners-work\out')
$ErrorActionPreference = 'Stop'
$assets = Join-Path $LoveAndroid 'app\src\embed\assets'
$props = Join-Path $LoveAndroid 'gradle.properties'
$bak = Join-Path $env:TEMP ('love-runner-' + [guid]::NewGuid())
New-Item -ItemType Directory -Force $bak, $Out | Out-Null
Copy-Item $props "$bak\gradle.properties"
if (Test-Path $assets) { Move-Item $assets "$bak\assets" }
try {
  New-Item -ItemType Directory -Force $assets | Out-Null
  $tmp = Join-Path $bak 'ph'; New-Item -ItemType Directory $tmp | Out-Null
  Set-Content (Join-Path $tmp 'main.lua') @'
function love.draw()
  love.graphics.clear(0.08, 0.08, 0.1)
  love.graphics.printf("GameIDE runner (LOVE 11.5)\nNenhum jogo embutido.", 0, love.graphics.getHeight() / 2 - 20, love.graphics.getWidth(), "center")
end
'@
  Compress-Archive -Path (Join-Path $tmp 'main.lua') -DestinationPath (Join-Path $bak 'game.zip')
  Copy-Item (Join-Path $bak 'game.zip') (Join-Path $assets 'game.love')
  (Get-Content $props) -replace '^app\.name=.*', 'app.name=GameIDE Runner' -replace '^app\.application_id=.*', 'app.application_id=org.gameide.runner.love' `
    -replace '^app\.version_name=.*', 'app.version_name=1.0.0' -replace '^app\.version_code=.*', 'app.version_code=1' -replace '^app\.orientation=.*', 'app.orientation=landscape' | Set-Content $props
  Push-Location $LoveAndroid
  .\gradlew.bat --no-daemon -q assembleEmbedNoRecordRelease bundleEmbedNoRecordRelease
  Pop-Location
  Copy-Item "$LoveAndroid\app\build\outputs\apk\embedNoRecord\release\app-embed-noRecord-release-unsigned.apk" "$Out\love-11.5-android.apk"
  Copy-Item "$LoveAndroid\app\build\outputs\bundle\embedNoRecordRelease\app-embed-noRecord-release.aab" "$Out\love-11.5-android.aab"
} finally {
  Remove-Item -Recurse -Force $assets -ErrorAction SilentlyContinue
  if (Test-Path "$bak\assets") { Move-Item "$bak\assets" $assets }
  Copy-Item "$bak\gradle.properties" $props -Force
  Remove-Item -Recurse -Force $bak
}
Get-ChildItem $Out
