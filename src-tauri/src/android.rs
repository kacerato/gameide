//! APK signing through the Android SDK (zipalign + apksigner) or, when only
//! a JDK is present, jarsigner (v1 signature). Passwords travel through
//! environment variables, never the command line.

use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::process::Command;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SignOptions {
    pub apk: String,
    pub out: String,
    pub keystore: String,
    pub alias: String,
    pub store_password: String,
    pub key_password: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolOutput {
    pub tool: String,
    pub output: String,
}

fn run(cmd: &mut Command) -> Result<String, String> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    let out = cmd.output().map_err(|e| e.to_string())?;
    let text = format!("{}{}", String::from_utf8_lossy(&out.stdout), String::from_utf8_lossy(&out.stderr));
    if out.status.success() { Ok(text) } else { Err(text) }
}

#[tauri::command]
pub async fn apk_sign(app: tauri::AppHandle, options: SignOptions) -> Result<ToolOutput, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let key_pass = options.key_password.clone().unwrap_or_else(|| options.store_password.clone());
        let apksigner = crate::locate::locate_path(&app, "apksigner", None);
        let zipalign = crate::locate::locate_path(&app, "zipalign", None);
        if let Some(apksigner) = apksigner {
            let mut log = String::new();
            let mut input = PathBuf::from(&options.apk);
            if let Some(za) = zipalign {
                let aligned = PathBuf::from(format!("{}.aligned.apk", options.out));
                log += &run(Command::new(za).args(["-p", "-f", "4"]).arg(&input).arg(&aligned))?;
                input = aligned;
            }
            log += &run(
                Command::new(apksigner)
                    .args(["sign", "--ks"])
                    .arg(&options.keystore)
                    .args(["--ks-key-alias", &options.alias, "--ks-pass", "env:GAMEIDE_KS_PASS", "--key-pass", "env:GAMEIDE_KEY_PASS", "--out"])
                    .arg(&options.out)
                    .arg(&input)
                    .env("GAMEIDE_KS_PASS", &options.store_password)
                    .env("GAMEIDE_KEY_PASS", &key_pass),
            )?;
            if input.as_path() != std::path::Path::new(&options.apk) {
                let _ = std::fs::remove_file(&input);
            }
            return Ok(ToolOutput { tool: "apksigner".into(), output: log });
        }
        let jarsigner = crate::locate::locate_path(&app, "jarsigner", None)
            .ok_or("Nenhum assinador encontrado: instale o Android SDK (build-tools: apksigner) ou um JDK (jarsigner).")?;
        let log = run(
            Command::new(jarsigner)
                .args(["-sigalg", "SHA256withRSA", "-digestalg", "SHA-256", "-keystore"])
                .arg(&options.keystore)
                .args(["-storepass:env", "GAMEIDE_KS_PASS", "-keypass:env", "GAMEIDE_KEY_PASS", "-signedjar"])
                .arg(&options.out)
                .arg(&options.apk)
                .arg(&options.alias)
                .env("GAMEIDE_KS_PASS", &options.store_password)
                .env("GAMEIDE_KEY_PASS", &key_pass),
        )?;
        Ok(ToolOutput {
            tool: "jarsigner".into(),
            output: log + "\nAviso: jarsigner gera só assinatura v1; Android 11+ (targetSdk 30+) exige v2 — instale build-tools para usar apksigner.",
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KeystoreOptions {
    pub keystore: String,
    pub alias: String,
    pub store_password: String,
    pub key_password: Option<String>,
    /// e.g. "CN=Meu Jogo, O=Eu, C=BR"
    pub dname: String,
    pub validity_days: Option<u32>,
}

/// Create a new signing key with keytool (from a JDK).
#[tauri::command]
pub async fn keystore_create(app: tauri::AppHandle, options: KeystoreOptions) -> Result<ToolOutput, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let keytool = crate::locate::locate_path(&app, "keytool", None).ok_or("keytool não encontrado: instale um JDK (17+).")?;
        let key_pass = options.key_password.clone().unwrap_or_else(|| options.store_password.clone());
        if let Some(parent) = PathBuf::from(&options.keystore).parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let out = run(
            Command::new(keytool)
                .args(["-genkeypair", "-keystore"])
                .arg(&options.keystore)
                .args(["-alias", &options.alias, "-keyalg", "RSA", "-keysize", "2048", "-validity"])
                .arg(options.validity_days.unwrap_or(10000).to_string())
                .args(["-storepass:env", "GAMEIDE_KS_PASS", "-keypass:env", "GAMEIDE_KEY_PASS", "-dname", &options.dname])
                .env("GAMEIDE_KS_PASS", &options.store_password)
                .env("GAMEIDE_KEY_PASS", &key_pass),
        )?;
        Ok(ToolOutput { tool: "keytool".into(), output: out })
    })
    .await
    .map_err(|e| e.to_string())?
}
