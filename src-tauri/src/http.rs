//! Download de runners (pacotes pré-compilados dos motores) sem passar pelo CORS da WebView.
//! Só aceita HTTPS em hosts do GitHub: é usado para os assets da Release `runners-*`.

const ALLOWED: &[&str] = &["github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com"];
const MAX_BYTES: u64 = 256 * 1024 * 1024;

fn host_of(url: &str) -> Option<&str> {
    let rest = url.strip_prefix("https://")?;
    Some(rest.split(['/', '?', '#']).next()?.split(':').next()?)
}

/// Baixa `url` (seguindo redirecionamentos) e devolve os bytes crus.
#[tauri::command]
pub async fn http_download(url: String) -> Result<tauri::ipc::Response, String> {
    match host_of(&url) {
        Some(h) if ALLOWED.contains(&h) => {}
        _ => return Err(format!("endereço não permitido: {url}")),
    }
    let data = tauri::async_runtime::spawn_blocking(move || -> Result<Vec<u8>, String> {
        let agent = ureq::AgentBuilder::new().redirects(5).build();
        let resp = agent.get(&url).call().map_err(|e| e.to_string())?;
        let mut buf = Vec::new();
        use std::io::Read;
        resp.into_reader().take(MAX_BYTES).read_to_end(&mut buf).map_err(|e| e.to_string())?;
        Ok(buf)
    })
    .await
    .map_err(|e| e.to_string())??;
    Ok(tauri::ipc::Response::new(data))
}
