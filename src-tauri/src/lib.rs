//! GameIDE native shell (Tauri 2). Wraps the Vite UI and exposes native
//! services to `src/tools/native/` (TypeScript):
//!   - workspace: mirror the VFS project into a real folder
//!   - process:   run engines/toolchains with log streaming, cancel, debug socket
//!   - archive:   zip, LÖVE fused executables
//!   - android:   APK signing / keystore
//!   - lua_tools: StyLua formatting + selene linting
//!   - locate:    find installed engines (love, Solar2D, dotnet, SDK tools)

mod android;
mod archive;
mod http;
mod locate;
mod lua_tools;
mod process;
mod workspace;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(process::Processes::default())
        .invoke_handler(tauri::generate_handler![
            workspace::workspace_root,
            workspace::workspace_sync,
            workspace::fs_read,
            workspace::fs_list,
            workspace::fs_remove,
            workspace::reveal_path,
            process::run_spawn,
            process::run_send,
            process::run_kill,
            process::run_kill_all,
            archive::zip_dir,
            archive::love_fuse,
            android::apk_sign,
            android::keystore_create,
            lua_tools::lua_format,
            lua_tools::lua_lint,
            locate::engine_locate,
            locate::host_info,
            http::http_download,
        ])
        .build(tauri::generate_context!())
        .expect("erro ao iniciar o GameIDE")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                // never leave engines/toolchains running after the IDE closes
                app.state::<process::Processes>().kill_all();
            }
        });
}
