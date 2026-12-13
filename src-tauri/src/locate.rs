//! Finds engines and toolchains on this machine.

use serde::Serialize;
use std::env;
use std::path::{Path, PathBuf};
use tauri::Manager;

fn exe_names(name: &str) -> Vec<String> {
    if cfg!(windows) && Path::new(name).extension().is_none() {
        let exts = env::var("PATHEXT").unwrap_or_else(|_| ".EXE;.BAT;.CMD".into());
        exts.split(';').filter(|e| !e.is_empty()).map(|e| format!("{name}{}", e.to_lowercase())).collect()
    } else {
        vec![name.to_string()]
    }
}

pub fn which(name: &str) -> Option<PathBuf> {
    let path = env::var_os("PATH")?;
    for dir in env::split_paths(&path) {
        for n in exe_names(name) {
            let p = dir.join(&n);
            if p.is_file() {
                return Some(p);
            }
        }
    }
    None
}

fn envp(var: &str) -> Option<PathBuf> {
    env::var_os(var).map(PathBuf::from)
}

/// newest subfolder (by name) of `dir`
fn newest_child(dir: &Path) -> Option<PathBuf> {
    let mut v: Vec<PathBuf> = std::fs::read_dir(dir).ok()?.flatten().map(|e| e.path()).filter(|p| p.is_dir()).collect();
    v.sort();
    v.pop()
}

fn android_sdk() -> Option<PathBuf> {
    let mut c = vec![envp("ANDROID_HOME"), envp("ANDROID_SDK_ROOT")];
    if cfg!(windows) {
        c.push(envp("LOCALAPPDATA").map(|p| p.join("Android").join("Sdk")));
    } else if cfg!(target_os = "macos") {
        c.push(dirs::home_dir().map(|h| h.join("Library/Android/sdk")));
    } else {
        c.push(dirs::home_dir().map(|h| h.join("Android/Sdk")));
    }
    c.into_iter().flatten().find(|p| p.is_dir())
}

fn build_tool(name: &str) -> Option<PathBuf> {
    let bt = newest_child(&android_sdk()?.join("build-tools"))?;
    exe_names(name).into_iter().map(|n| bt.join(n)).find(|p| p.is_file())
}

fn java_tool(name: &str) -> Option<PathBuf> {
    if let Some(home) = envp("JAVA_HOME") {
        for n in exe_names(name) {
            let p = home.join("bin").join(n);
            if p.is_file() {
                return Some(p);
            }
        }
    }
    which(name)
}

/// Candidate install locations per engine/tool kind.
fn candidates(app: &tauri::AppHandle, kind: &str) -> Vec<PathBuf> {
    let pf = envp("ProgramFiles");
    let pf86 = envp("ProgramFiles(x86)");
    let local = envp("LOCALAPPDATA");
    let home = dirs::home_dir();
    // engines can be shipped inside the app bundle: resources/engines/<kind>/
    let bundled = app.path().resource_dir().ok().map(|r| r.join("engines"));
    let mut v: Vec<Option<PathBuf>> = Vec::new();
    match kind {
        "love" => {
            v.push(bundled.as_ref().map(|b| b.join("love").join(if cfg!(windows) { "love.exe" } else { "love" })));
            v.push(which("love"));
            if cfg!(windows) {
                v.push(pf.as_ref().map(|p| p.join("LOVE").join("love.exe")));
                v.push(pf86.as_ref().map(|p| p.join("LOVE").join("love.exe")));
                v.push(local.as_ref().map(|p| p.join("Programs").join("LOVE").join("love.exe")));
                v.push(home.as_ref().map(|h| h.join("scoop/apps/love/current/love.exe")));
            } else if cfg!(target_os = "macos") {
                v.push(Some(PathBuf::from("/Applications/love.app/Contents/MacOS/love")));
                v.push(home.as_ref().map(|h| h.join("Applications/love.app/Contents/MacOS/love")));
            } else {
                v.push(Some(PathBuf::from("/usr/bin/love")));
                v.push(Some(PathBuf::from("/usr/local/bin/love")));
                v.push(Some(PathBuf::from("/snap/bin/love")));
            }
        }
        "solar2d" | "corona-builder" => {
            let builder = kind == "corona-builder";
            if cfg!(windows) {
                let exe = if builder { "CoronaBuilder.exe" } else { "Corona Simulator.exe" };
                for base in [&pf86, &pf] {
                    v.push(base.as_ref().map(|p| p.join("Corona Labs").join("Corona").join(exe)));
                    v.push(base.as_ref().map(|p| p.join("Solar2D").join(exe)));
                }
            } else if cfg!(target_os = "macos") {
                if let Ok(rd) = std::fs::read_dir("/Applications") {
                    let mut dirs: Vec<PathBuf> = rd
                        .flatten()
                        .map(|e| e.path())
                        .filter(|p| {
                            let n = p.file_name().unwrap().to_string_lossy().to_lowercase();
                            n.starts_with("corona") || n.starts_with("solar2d")
                        })
                        .collect();
                    dirs.sort();
                    for d in dirs.into_iter().rev() {
                        v.push(Some(if builder {
                            d.join("Native/Corona/mac/bin/CoronaBuilder.app/Contents/MacOS/CoronaBuilder")
                        } else {
                            d.join("Corona Simulator.app/Contents/MacOS/Corona Simulator")
                        }));
                    }
                }
            }
        }
        "dotnet" => {
            v.push(which("dotnet"));
            if cfg!(windows) {
                v.push(pf.as_ref().map(|p| p.join("dotnet").join("dotnet.exe")));
            } else {
                v.push(Some(PathBuf::from("/usr/local/share/dotnet/dotnet")));
                v.push(Some(PathBuf::from("/usr/share/dotnet/dotnet")));
            }
            v.push(home.as_ref().map(|h| h.join(".dotnet").join(if cfg!(windows) { "dotnet.exe" } else { "dotnet" })));
        }
        "apksigner" | "zipalign" | "aapt2" => v.push(build_tool(kind)),
        "adb" => {
            v.push(android_sdk().map(|s| s.join("platform-tools").join(if cfg!(windows) { "adb.exe" } else { "adb" })));
            v.push(which("adb"));
        }
        "jarsigner" | "keytool" | "java" => v.push(java_tool(kind)),
        other => v.push(which(other)),
    }
    v.into_iter().flatten().collect()
}

pub fn locate_path(app: &tauri::AppHandle, kind: &str, configured: Option<&str>) -> Option<PathBuf> {
    if let Some(c) = configured.filter(|s| !s.trim().is_empty()) {
        let p = PathBuf::from(c.trim());
        if p.is_file() {
            return Some(p);
        }
        // a folder was given: look for the default executable inside it
        if p.is_dir() {
            let names: &[&str] = match kind {
                "love" => &["love.exe", "love", "Contents/MacOS/love"],
                "solar2d" => &["Corona Simulator.exe", "Contents/MacOS/Corona Simulator"],
                "corona-builder" => &["CoronaBuilder.exe"],
                "dotnet" => &["dotnet.exe", "dotnet"],
                _ => &[],
            };
            for n in names {
                if p.join(n).is_file() {
                    return Some(p.join(n));
                }
            }
        }
        return which(c.trim());
    }
    candidates(app, kind).into_iter().find(|p| p.is_file())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HostInfo {
    os: &'static str,
    arch: &'static str,
    mobile: bool,
}

#[tauri::command]
pub fn host_info() -> HostInfo {
    HostInfo { os: env::consts::OS, arch: env::consts::ARCH, mobile: cfg!(mobile) }
}

/// Path of an engine/toolchain executable, or null when not found.
/// kind: love | solar2d | corona-builder | dotnet | apksigner | zipalign | adb | jarsigner | keytool | <any PATH name>
#[tauri::command]
pub fn engine_locate(app: tauri::AppHandle, kind: String, configured: Option<String>) -> Option<String> {
    locate_path(&app, &kind, configured.as_deref()).map(|p| p.to_string_lossy().into_owned())
}
