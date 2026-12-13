# Build Android local (Windows)

Receitas validadas em 13/12/2026 nesta máquina para gerar os APK/AAB dos 3 jogos. São a base para os alvos "Android APK/AAB" do painel Build no modo `local-toolchain` (app Tauri).

## Toolchain instalada
| Item | Onde | Observação |
|---|---|---|
| JDK 17 (Temurin) | `C:\Program Files\Eclipse Adoptium\jdk-17.0.21.10002-hotspot` | `JAVA_HOME` da máquina. Gradle 8.1 do love-android não roda com 21+ |
| Android SDK | `C:\Android\Sdk` (`ANDROID_HOME` do usuário) | platform-tools, android-34/35, build-tools 34/35, NDK 25.2.9519653 e 27.3.13750724, CMake 3.22.1 |
| love-android 11.5 | `C:\Android\work\love-android` | clone com submódulos. Exige NDK 25.2. `compileSdk`/`targetSdk` alterados para 35 |
| Solar2D 2026.3739 | `C:\Program Files (x86)\Corona Labs\Corona` | inclui `CoronaBuilder.exe` e o template Gradle |
| .NET 8 + workload `android` | já existia | MonoGame Android |
| Chave de exemplo | `C:\Android\keys\gameide-exemplos.jks` (alias `gameide`, senha em `gameide-exemplos.senha.txt`) | **só para os jogos de exemplo**. Fora do repositório. Para publicar de verdade, cada jogo deve ter a própria chave de upload |

## LÖVE (sabor `embed` do love-android)
1. Gerar o `.love` (painel Build → "Arquivo .love"; já aplica as exclusões).
2. Copiá-lo para `app/src/embed/assets/game.love`.
3. Em `gradle.properties`: `app.name` (ou `app.name_byte_array` para nomes com acento), `app.application_id`, `app.orientation`, `app.version_code`, `app.version_name`. Em `local.properties`: `sdk.dir=C\:/Android/Sdk`.
4. `gradlew assembleEmbedNoRecordRelease` (APK) / `gradlew bundleEmbedNoRecordRelease` (AAB), com `JAVA_HOME` = JDK 17. A primeira compilação de C++ leva cerca de 6 min; as seguintes são incrementais.
5. Assinar o APK com `zipalign -p 4` + `apksigner sign` (senha por `env:`) e o AAB com `jarsigner`.
- Ícones: `app/src/main/res/mipmap-*` (ainda são os do LÖVE; precisa trocar pelo ícone do jogo).

## MonoGame (.NET 8 Android)
```
dotnet publish -c Release -f net8.0-android -p:AndroidSdkDirectory=C:\Android\Sdk -p:JavaSdkDirectory=<JDK17> -p:AndroidPackageFormat=apk|aab -p:AndroidKeyStore=true -p:AndroidSigningKeyStore=<jks> -p:AndroidSigningKeyAlias=<alias> -p:AndroidSigningKeyPass=<…> -p:AndroidSigningStorePass=<…> -o <saida>
```
- Use uma chamada por formato: `AndroidPackageFormats=apk;aab` no PowerShell gerou só o AAB.
- O `targetSdkVersion` 35 fica no `AndroidManifest.xml` (`<uses-sdk>`).

## Solar2D
`CoronaBuilder build --lua params.lua` falha nesta máquina na etapa `cd template && setup.bat` ("setup.bat não é reconhecido"), mesmo com o arquivo presente. Contorno validado, que reproduz o que o CoronaBuilder faria:
1. Rodar o CoronaBuilder uma vez. Ele compila os `.lua` (detectando erros de sintaxe Lua 5.1), gera `build.properties` e extrai o template na pasta `CLtmpXXXX` do TEMP. Copie essa pasta antes que seja apagada (ou extraia `Native/Corona/android/resource/android-template.zip` e gere os artefatos).
2. No `template/`: gravar `local.properties` com `sdk.dir`, ajustar `app/src/main/res/values/strings.xml` (`app_name`, que o CoronaBuilder deixaria certo) e rodar:
```
gradlew --no-daemon buildCoronaApp -PcoronaSrcDir=<projeto> -PcoronaTmpDir=<CLtmp> -PcoronaDstDir=<saida> -PcoronaAppFileName=<nome> -PcoronaAppPackage=<pacote> -PcoronaResourcesDir="<Solar2D>/Resources" -PcoronaKeystore=<jks> -PcoronaKeyAlias=<alias> -PcoronaTargetStore=google -PcoronaVersionName=<v> -PcoronaVersionCode=<n> -PcoronaBuild=2026.3739 -PcoronaBuildData=<CLtmp>/build.properties
```
As senhas vão por `ORG_GRADLE_PROJECT_coronaKeystorePassword` e `ORG_GRADLE_PROJECT_coronaKeyAliasPassword`. A saída é APK + AAB assinados.

**Atenção:** Solar2D real = Lua 5.1 e LÖVE real = LuaJIT. O preview roda Lua 5.4. Sintaxe 5.3+ (`//`, `&`, `|`, `<<`...) passa no preview e quebra o build real (aconteceu no Ecos de Sumirê).

## Antes de publicar na Play Store
- Os apps novos precisam de `targetSdk` 35 ou mais.
- Use uma chave de upload própria por jogo e ative o Play App Signing.
- Troque os ícones do launcher pelos do jogo.
- Teste em aparelho ou emulador: os APKs ainda não foram instalados num Android real.
