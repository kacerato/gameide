# tauri-plugin-engine (esqueleto, Android)

Plugin Tauri 2 que inicia um motor nativo (LÖVE / Solar2D) numa Activity em processo separado.
**Não compilado aqui** (máquina sem Android SDK/NDK). Para integrar:

1. `npx tauri android init`
2. Copie `android/` como módulo do plugin (ou publique como crate `tauri-plugin-engine` com `build.rs`
   chamando `tauri_plugin::Builder::new(&["launch","stop"]).android_path("android").build()`).
3. Adicione o módulo `love-android` (ver `native/README.md`) e declare no `AndroidManifest.xml` do app:
   ```xml
   <activity android:name="org.love2d.android.GameActivity" android:process=":game"
             android:configChanges="orientation|screenSize|keyboardHidden" android:exported="false"/>
   ```
4. No Rust (`src-tauri/src/process.rs`), sob `#[cfg(target_os = "android")]`, troque `Command::spawn` por
   `app.engine().launch(...)` e mantenha o socket TCP do depurador.
