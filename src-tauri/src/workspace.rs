//! Native workspace: mirrors the IndexedDB project (VFS) into a real folder
//! so engines and toolchains can read it, plus small file helpers.

use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs;
use std::path::{Component, Path, PathBuf};
use tauri::Manager;

/// Default base folder for synced projects: <app data>/workspaces
#[tauri::command]
pub fn workspace_root(app: tauri::AppHandle) -> Result<String, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?.join("workspaces");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.to_string_lossy().into_owned())
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SyncHeader {
    dir: String,
    /// delete files in `dir` that are not part of the payload
    #[serde(default)]
    mirror: bool,
    /// top-level names never deleted by mirror (bin, obj, .gameide...)
    #[serde(default)]
    keep: Vec<String>,
}

#[derive(Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SyncResult {
    dir: String,
    written: usize,
    unchanged: usize,
    deleted: usize,
}

/// Reject absolute paths and `..` so a payload can only write inside `dir`.
fn safe_join(base: &Path, rel: &str) -> Result<PathBuf, String> {
    let rel_path = Path::new(rel);
    let mut out = base.to_path_buf();
    for c in rel_path.components() {
        match c {
            Component::Normal(s) => out.push(s),
            Component::CurDir => {}
            _ => return Err(format!("caminho inválido: {rel}")),
        }
    }
    Ok(out)
}

fn read_u32(b: &[u8], pos: &mut usize) -> Result<u32, String> {
    if *pos + 4 > b.len() {
        return Err("payload truncado".into());
    }
    let v = u32::from_le_bytes([b[*pos], b[*pos + 1], b[*pos + 2], b[*pos + 3]]);
    *pos += 4;
    Ok(v)
}

fn read_slice<'a>(b: &'a [u8], pos: &mut usize, len: usize) -> Result<&'a [u8], String> {
    if *pos + len > b.len() {
        return Err("payload truncado".into());
    }
    let s = &b[*pos..*pos + len];
    *pos += len;
    Ok(s)
}

/// Payload (raw body, little endian):
///   u32 headerLen, header JSON {dir, mirror, keep}
///   u32 count, then per file: u32 pathLen, path utf8, u32 dataLen, data
fn apply_payload(body: &[u8]) -> Result<SyncResult, String> {
    let mut pos = 0;
    let hlen = read_u32(body, &mut pos)? as usize;
    let header: SyncHeader = serde_json::from_slice(read_slice(body, &mut pos, hlen)?).map_err(|e| e.to_string())?;
    let base = PathBuf::from(&header.dir);
    fs::create_dir_all(&base).map_err(|e| format!("{}: {e}", base.display()))?;
    let count = read_u32(body, &mut pos)?;
    let mut res = SyncResult { dir: header.dir.clone(), ..Default::default() };
    let mut seen = HashSet::new();
    for _ in 0..count {
        let plen = read_u32(body, &mut pos)? as usize;
        let rel = std::str::from_utf8(read_slice(body, &mut pos, plen)?).map_err(|e| e.to_string())?.to_string();
        let dlen = read_u32(body, &mut pos)? as usize;
        let data = read_slice(body, &mut pos, dlen)?;
        let target = safe_join(&base, &rel)?;
        seen.insert(target.clone());
        if fs::read(&target).map(|old| old == data).unwrap_or(false) {
            res.unchanged += 1;
            continue;
        }
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        fs::write(&target, data).map_err(|e| format!("{}: {e}", target.display()))?;
        res.written += 1;
    }
    if header.mirror {
        let keep: HashSet<&str> = header.keep.iter().map(|s| s.as_str()).collect();
        res.deleted = prune(&base, &base, &seen, &keep);
    }
    Ok(res)
}

fn prune(base: &Path, dir: &Path, seen: &HashSet<PathBuf>, keep: &HashSet<&str>) -> usize {
    let mut n = 0;
    let Ok(entries) = fs::read_dir(dir) else { return 0 };
    for e in entries.flatten() {
        let p = e.path();
        if dir == base {
            if let Some(name) = p.file_name().and_then(|s| s.to_str()) {
                if keep.contains(name) || name == ".git" {
                    continue;
                }
            }
        }
        if p.is_dir() {
            n += prune(base, &p, seen, keep);
            if fs::read_dir(&p).map(|mut d| d.next().is_none()).unwrap_or(false) {
                let _ = fs::remove_dir(&p);
            }
        } else if !seen.contains(&p) && fs::remove_file(&p).is_ok() {
            n += 1;
        }
    }
    n
}

fn raw_body(request: &tauri::ipc::Request<'_>) -> Result<Vec<u8>, String> {
    match request.body() {
        tauri::ipc::InvokeBody::Raw(b) => Ok(b.clone()),
        // Android/iOS IPC may deliver a Uint8Array as JSON: [1,2,3] or {"0":1,"1":2,...}
        tauri::ipc::InvokeBody::Json(v) => json_bytes(v).ok_or_else(|| "esperado corpo binário".into()),
    }
}

fn json_bytes(v: &serde_json::Value) -> Option<Vec<u8>> {
    let byte = |x: &serde_json::Value| x.as_u64().filter(|n| *n <= 255).map(|n| n as u8);
    match v {
        serde_json::Value::Array(a) => a.iter().map(byte).collect(),
        serde_json::Value::Object(o) => {
            let mut out = vec![0u8; o.len()];
            for (k, x) in o {
                *out.get_mut(k.parse::<usize>().ok()?)? = byte(x)?;
            }
            Some(out)
        }
        _ => None,
    }
}

/// Write project files into a real folder (see payload format above).
#[tauri::command]
pub async fn workspace_sync(request: tauri::ipc::Request<'_>) -> Result<SyncResult, String> {
    let body = raw_body(&request)?;
    tauri::async_runtime::spawn_blocking(move || apply_payload(&body))
        .await
        .map_err(|e| e.to_string())?
}

/// Read a file from disk as raw bytes (build artifacts).
#[tauri::command]
pub async fn fs_read(path: String) -> Result<tauri::ipc::Response, String> {
    let data = tauri::async_runtime::spawn_blocking(move || fs::read(&path).map_err(|e| format!("{path}: {e}")))
        .await
        .map_err(|e| e.to_string())??;
    Ok(tauri::ipc::Response::new(data))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DirEntry {
    path: String,
    size: u64,
}

/// List files (recursively) below a folder; paths relative to it, `/` separated.
#[tauri::command]
pub fn fs_list(dir: String) -> Result<Vec<DirEntry>, String> {
    fn rec(base: &Path, d: &Path, out: &mut Vec<DirEntry>) {
        let Ok(entries) = fs::read_dir(d) else { return };
        for e in entries.flatten() {
            let p = e.path();
            if p.is_dir() {
                rec(base, &p, out);
            } else if let Ok(rel) = p.strip_prefix(base) {
                out.push(DirEntry {
                    path: rel.to_string_lossy().replace('\\', "/"),
                    size: e.metadata().map(|m| m.len()).unwrap_or(0),
                });
            }
        }
    }
    let base = PathBuf::from(&dir);
    if !base.is_dir() {
        return Err(format!("pasta não existe: {dir}"));
    }
    let mut out = Vec::new();
    rec(&base, &base, &mut out);
    Ok(out)
}

#[tauri::command]
pub fn fs_remove(path: String) -> Result<(), String> {
    let p = PathBuf::from(&path);
    if p.is_dir() { fs::remove_dir_all(&p) } else if p.exists() { fs::remove_file(&p) } else { Ok(()) }
        .map_err(|e| format!("{path}: {e}"))
}

/// Opens a folder in the OS file manager (desktop only).
#[tauri::command]
pub fn reveal_path(path: String) -> Result<(), String> {
    #[cfg(windows)]
    let r = std::process::Command::new("explorer").arg(&path).spawn();
    #[cfg(target_os = "macos")]
    let r = std::process::Command::new("open").arg(&path).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let r = std::process::Command::new("xdg-open").arg(&path).spawn();
    r.map(|_| ()).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn payload(dir: &Path, mirror: bool, files: &[(&str, &[u8])]) -> Vec<u8> {
        let header = serde_json::json!({ "dir": dir.to_string_lossy(), "mirror": mirror, "keep": ["bin"] }).to_string();
        let mut b = Vec::new();
        b.extend((header.len() as u32).to_le_bytes());
        b.extend(header.as_bytes());
        b.extend((files.len() as u32).to_le_bytes());
        for (p, d) in files {
            b.extend((p.len() as u32).to_le_bytes());
            b.extend(p.as_bytes());
            b.extend((d.len() as u32).to_le_bytes());
            b.extend(*d);
        }
        b
    }

    #[test]
    fn sync_writes_skips_unchanged_and_mirrors() {
        let dir = std::env::temp_dir().join(format!("gameide-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        let r = apply_payload(&payload(&dir, true, &[("main.lua", b"print(1)"), ("src/ação.lua", b"x")])).unwrap();
        assert_eq!((r.written, r.unchanged), (2, 0));
        fs::create_dir_all(dir.join("bin")).unwrap();
        fs::write(dir.join("bin/keep.dll"), b"k").unwrap();
        fs::write(dir.join("stale.lua"), b"old").unwrap();
        let r = apply_payload(&payload(&dir, true, &[("main.lua", b"print(1)")])).unwrap();
        assert_eq!((r.written, r.unchanged), (0, 1));
        assert_eq!(r.deleted, 2); // stale.lua and src/ação.lua
        assert!(dir.join("bin/keep.dll").exists(), "keep list must survive mirror");
        assert!(!dir.join("src").exists(), "empty folders are pruned");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn rejects_escaping_paths() {
        let base = Path::new("/tmp/x");
        assert!(safe_join(base, "../evil.lua").is_err());
        assert!(safe_join(base, "a/../../evil.lua").is_err());
        assert!(safe_join(base, "ok/main.lua").is_ok());
        #[cfg(windows)]
        assert!(safe_join(base, "C:\\Windows\\evil.dll").is_err());
    }

    #[test]
    fn json_bodies_from_mobile_ipc() {
        assert_eq!(json_bytes(&serde_json::json!([1, 2, 255])), Some(vec![1, 2, 255]));
        assert_eq!(json_bytes(&serde_json::json!({"1": 7, "0": 3})), Some(vec![3, 7]));
        assert_eq!(json_bytes(&serde_json::json!([256])), None);
        assert_eq!(json_bytes(&serde_json::json!({"5": 1})), None);
    }

    #[test]
    fn truncated_payload_is_an_error() {
        assert!(apply_payload(&[1, 0]).is_err());
    }
}
