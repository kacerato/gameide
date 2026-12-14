# Gera o runner Solar2D para Android (APK + AAB genéricos, sem jogo real).
# Uso: pwsh -File scripts/runners/solar2d-android.ps1 -Work C:\Android\runners-work
# Requer: Solar2D (CoronaBuilder), JDK 17, Android SDK. O runner sai assinado com a debug.keystore
# do próprio Solar2D; a IDE remove essa assinatura e assina de novo com a chave do usuário.
param([string]$Work = 'C:\Android\runners-work', [string]$Sdk = 'C:\Android\Sdk')
$ErrorActionPreference = 'Stop'
$corona = 'C:\Program Files (x86)\Corona Labs\Corona'
$stage = Join-Path $Work 's2d-stage'; $snap = Join-Path $Work 's2d-snap'; $out = Join-Path $Work 's2d-out'; $tmp = Join-Path $Work 'tmp'
New-Item -ItemType Directory -Force $stage, $out, $tmp | Out-Null
Set-Content (Join-Path $stage 'main.lua') @'
display.setStatusBar(display.HiddenStatusBar)
display.newText("GameIDE runner (Solar2D)\nNenhum jogo embutido.", display.contentCenterX, display.contentCenterY, native.systemFont, 20)
'@
Set-Content (Join-Path $stage 'config.lua') 'application = { content = { width = 320, height = 480, scale = "letterbox", fps = 60 } }'
Set-Content (Join-Path $stage 'build.settings') @'
settings = {
  orientation = { default = "landscapeRight", supported = { "landscapeLeft", "landscapeRight" } },
  android = { usesPermissions = { "android.permission.INTERNET", "android.permission.VIBRATE" } },
}
'@
$ks = "$corona\Resources\debug.keystore" -replace '\\','/'
$params = Join-Path $Work 's2d-params.lua'
Set-Content $params @"
return {
  platform = "android", appName = "GameIDE Runner", appVersion = "1.0.0",
  projectPath = "$($stage -replace '\\','/')", dstPath = "$($out -replace '\\','/')",
  androidAppPackage = "org.gameide.runner.solar2d", androidVersionCode = "1", targetAppStore = "google",
  androidMinSdkVersion = "21", certificatePath = "$ks", keystoreAlias = "androiddebugkey",
  keystorePassword = "android", keystoreAliasPassword = "android", androidBuildFormat = "apk", useBuildSettings = true,
}
"@
$env:ANDROID_HOME = $Sdk; $env:TEMP = $tmp; $env:TMP = $tmp
# O CoronaBuilder compila o Lua e prepara a pasta CLtmp, mas o setup.bat dele falha nesta máquina:
# copiamos a pasta enquanto ela existe e rodamos o gradle nós mesmos.
Remove-Item -Recurse -Force $snap -ErrorAction SilentlyContinue
$inicio = Get-Date
$job = Start-Job -ArgumentList $snap, $inicio, $tmp { param($snap, $inicio, $tmp)
  for ($i=0;$i -lt 900;$i++) {
    $d = Get-ChildItem $tmp -Directory -Filter 'CoronaBuilder_*' -ErrorAction SilentlyContinue | Where-Object { $_.CreationTime -ge $inicio.AddSeconds(-2) } |
      ForEach-Object { Get-ChildItem $_.FullName -Directory } | Where-Object { Test-Path (Join-Path $_.FullName 'template\setup.bat') } | Select-Object -First 1
    if ($d) { for ($k=0; $k -lt 40 -and (Test-Path $d.FullName); $k++) { robocopy $d.FullName $snap /E /NFL /NDL /NJH /NJS /NP /R:0 /W:0 | Out-Null; Start-Sleep -Milliseconds 100 }; break }
    Start-Sleep -Milliseconds 50 } }
& "$corona\Native\Corona\win\bin\CoronaBuilder.exe" build --lua $params 2>&1 | Select-String 'BUILD ERROR|error' | ForEach-Object { $_.Line }
Wait-Job $job -Timeout 60 | Out-Null; Remove-Job $job -Force
if (-not (Test-Path "$snap\template")) { throw 'Não foi possível copiar a pasta de trabalho do CoronaBuilder' }
Set-Content "$snap\template\local.properties" ('sdk.dir=' + ($Sdk -replace '\\','/' -replace ':','\:'))
$env:ORG_GRADLE_PROJECT_coronaKeystorePassword = 'android'; $env:ORG_GRADLE_PROJECT_coronaKeyAliasPassword = 'android'
Push-Location "$snap\template"
$build = Get-Content "$snap\build.properties" -ErrorAction SilentlyContinue | Select-String '^buildNumber=' | ForEach-Object { $_.Line.Split('=')[1] }
if (-not $build) { $build = '2026.3739' }
foreach ($task in 'buildCoronaApp', 'bundleRelease') {
  .\gradlew.bat --no-daemon -q $task "-PconfigureCoronaPlugins=YES" "-PcoronaSrcDir=$($stage -replace '\\','/')" "-PcoronaTmpDir=$($snap -replace '\\','/')" "-PcoronaDstDir=$($out -replace '\\','/')" "-PcoronaAppFileName=GameIDE Runner" "-PcoronaAppPackage=org.gameide.runner.solar2d" "-PcoronaResourcesDir=$corona/Resources" "-PcoronaKeystore=$ks" "-PcoronaKeyAlias=androiddebugkey" "-PcoronaTargetStore=google" "-PcoronaVersionName=1.0.0" "-PcoronaVersionCode=1" "-PcoronaBuild=$build" "-PcoronaBuildData=$($snap -replace '\\','/')/build.properties" 2>&1 | Select-String 'error|FAIL'
}
Get-ChildItem -Recurse "$snap\template\app\build\outputs" -Include *.aab | Copy-Item -Destination (Join-Path $out 'solar2d-android.aab') -ErrorAction SilentlyContinue
Pop-Location
Get-ChildItem $out
