//! Zip packaging and LÖVE "fused" executables.

use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use zip::write::SimpleFileOptions;

fn walk(dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(entries) = fs::read_dir(dir) else { return };
    let mut entries: Vec<_> = entries.flatten().map(|e| e.path()).collect();
    entries.sort();
    for p in entries {
        if p.is_dir() {
            walk(&p, out);
        } else {
            out.push(p);
        }
    }
}

pub fn zip_folder(src: &Path, dest: &Path, exclude: &[String], prefix: &str) -> Result<usize, String> {
    let mut files = Vec::new();
    walk(src, &mut files);
    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let f = fs::File::create(dest).map_err(|e| format!("{}: {e}", dest.display()))?;
    let mut zw = zip::ZipWriter::new(f);
    let opts = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
    let mut n = 0;
    let mut buf = Vec::new();
    for p in files {
        if p == dest {
            continue;
        }
        let rel = p.strip_prefix(src).unwrap().to_string_lossy().replace('\\', "/");
        let top = rel.split('/').next().unwrap_or("");
        if exclude.iter().any(|x| x == top || x == &rel || (x.starts_with("*.") && rel.ends_with(&x[1..]))) {
            continue;
        }
        let name = if prefix.is_empty() { rel } else { format!("{}/{}", prefix.trim_end_matches('/'), rel) };
        zw.start_file(name, opts).map_err(|e| e.to_string())?;
        buf.clear();
        fs::File::open(&p).and_then(|mut f| f.read_to_end(&mut buf)).map_err(|e| e.to_string())?;
        zw.write_all(&buf).map_err(|e| e.to_string())?;
        n += 1;
    }
    zw.finish().map_err(|e| e.to_string())?;
    Ok(n)
}

/// Zip a folder. `exclude` matches top-level names, relative paths or "*.ext".
#[tauri::command]
pub async fn zip_dir(src: String, dest: String, exclude: Option<Vec<String>>, prefix: Option<String>) -> Result<usize, String> {
    tauri::async_runtime::spawn_blocking(move || {
        zip_folder(Path::new(&src), Path::new(&dest), &exclude.unwrap_or_default(), &prefix.unwrap_or_default())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Build a fused LÖVE game: out_dir/<name>.exe = love.exe + game.love, plus
/// the engine DLLs and license next to it. Returns the exe path.
#[tauri::command]
pub async fn love_fuse(love_exe: String, love_file: String, out_dir: String, name: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let love_exe = PathBuf::from(love_exe);
        let engine_dir = love_exe.parent().ok_or("caminho do love inválido")?.to_path_buf();
        let out = PathBuf::from(&out_dir);
        fs::create_dir_all(&out).map_err(|e| e.to_string())?;
        let ext = love_exe.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
        let exe_path = out.join(format!("{name}{ext}"));
        let mut data = fs::read(&love_exe).map_err(|e| format!("{}: {e}", love_exe.display()))?;
        data.extend(fs::read(&love_file).map_err(|e| format!("{love_file}: {e}"))?);
        fs::write(&exe_path, data).map_err(|e| e.to_string())?;
        if let Ok(entries) = fs::read_dir(&engine_dir) {
            for e in entries.flatten() {
                let p = e.path();
                let fname = p.file_name().unwrap().to_string_lossy().to_lowercase();
                let copy = fname.ends_with(".dll") || fname.ends_with(".so") || fname.starts_with("license");
                if copy && p.is_file() {
                    let _ = fs::copy(&p, out.join(p.file_name().unwrap()));
                }
            }
        }
        Ok(exe_path.to_string_lossy().into_owned())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn zips_with_excludes() {
        let base = std::env::temp_dir().join(format!("gameide-zip-{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        let src = base.join("src");
        fs::create_dir_all(src.join("img")).unwrap();
        fs::create_dir_all(src.join(".git")).unwrap();
        fs::write(src.join("main.lua"), b"print(1)").unwrap();
        fs::write(src.join("img/a.png"), b"png").unwrap();
        fs::write(src.join(".git/HEAD"), b"x").unwrap();
        fs::write(src.join("old.love"), b"x").unwrap();
        let dest = base.join("out.love");
        let n = zip_folder(&src, &dest, &[".git".into(), "*.love".into()], "").unwrap();
        assert_eq!(n, 2);
        let mut z = zip::ZipArchive::new(fs::File::open(&dest).unwrap()).unwrap();
        let mut names: Vec<String> = (0..z.len()).map(|i| z.by_index(i).unwrap().name().unwrap().to_string()).collect();
        names.sort();
        assert_eq!(names, vec!["img/a.png", "main.lua"]);
        let _ = fs::remove_dir_all(&base);
    }
}
