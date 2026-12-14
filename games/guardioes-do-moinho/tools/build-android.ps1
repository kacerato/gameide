# APK (e opcionalmente AAB) assinado de Guardiões do Moinho com dotnet publish.
#   powershell -File games/guardioes-do-moinho/tools/build-android.ps1 [-Formato apk|aab]
# Usa a chave de EXEMPLO da máquina (C:\Android\keys\gameide-exemplos.jks, alias gameide).
# A senha é lida do arquivo ao lado da chave e passa por variável de ambiente (env:), nunca na linha de comando.
param([ValidateSet('apk', 'aab')] [string]$Formato = 'apk')
$ErrorActionPreference = 'Stop'
$jogo = Split-Path -Parent $PSScriptRoot
$jdk = 'C:\Program Files\Eclipse Adoptium\jdk-17.0.21.10002-hotspot'
$sdk = 'C:\Android\Sdk'
$chave = 'C:\Android\keys\gameide-exemplos.jks'
$senha = (Get-Content 'C:\Android\keys\gameide-exemplos.senha.txt' -Raw).Trim()
$saida = Join-Path $jogo "builds\android-$Formato"
$env:GAMEIDE_KEY_PASS = $senha
$env:GAMEIDE_STORE_PASS = $senha
$env:JAVA_HOME = $jdk
try {
  dotnet publish (Join-Path $jogo 'Android\GuardioesDoMoinho.Android.csproj') -c Release -f net8.0-android `
    "-p:AndroidSdkDirectory=$sdk" "-p:JavaSdkDirectory=$jdk" "-p:AndroidPackageFormat=$Formato" `
    -p:AndroidKeyStore=true "-p:AndroidSigningKeyStore=$chave" -p:AndroidSigningKeyAlias=gameide `
    -p:AndroidSigningKeyPass=env:GAMEIDE_KEY_PASS -p:AndroidSigningStorePass=env:GAMEIDE_STORE_PASS `
    -o $saida -nologo -v q
  if ($LASTEXITCODE -ne 0) { throw "dotnet publish falhou ($LASTEXITCODE)" }
  Get-ChildItem $saida -Filter "*-Signed.$Formato" | ForEach-Object { "{0}  {1:N1} MB" -f $_.FullName, ($_.Length / 1MB) }
}
finally {
  Remove-Item Env:GAMEIDE_KEY_PASS, Env:GAMEIDE_STORE_PASS -ErrorAction SilentlyContinue
}
