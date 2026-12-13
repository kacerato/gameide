//! Child processes (engines, toolchains) with line streaming, cancellation
//! and an optional TCP debug socket.
//!
//! Debug protocol: one JSON object per line. The engine (LÖVE debug module,
//! MonoGame host...) connects to 127.0.0.1:$GAMEIDE_DEBUG_PORT, sends
//! `PreviewMessage` lines and receives `PreviewCommand` lines. As a one-way
//! fallback, stdout lines prefixed with "\u{1e}GAMEIDE " are treated as
//! messages too.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tauri::ipc::Channel;

pub const MESSAGE_PREFIX: &str = "\u{1e}GAMEIDE ";

#[derive(Clone, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum RunEvent {
    Stdout { line: String },
    Stderr { line: String },
    /// a protocol line (JSON) from the debug socket or prefixed stdout
    Message { line: String },
    Connected,
    Disconnected,
    Exit { code: Option<i32> },
    Error { message: String },
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpawnOptions {
    pub program: String,
    #[serde(default)]
    pub args: Vec<String>,
    pub cwd: Option<String>,
    #[serde(default)]
    pub env: HashMap<String, String>,
    /// open a TCP debug socket and pass its port in GAMEIDE_DEBUG_PORT
    #[serde(default)]
    pub debug_socket: bool,
    /// hide the console window of console programs on Windows
    #[serde(default = "yes")]
    pub hide_console: bool,
}
fn yes() -> bool { true }

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpawnResult {
    pub id: u32,
    pub pid: u32,
    pub port: Option<u16>,
}

struct Session {
    child: Arc<Mutex<Child>>,
    pid: u32,
    socket: Arc<Mutex<Option<TcpStream>>>,
    /// lines sent before the engine connected
    queue: Arc<Mutex<Vec<String>>>,
}

#[derive(Default)]
pub struct Processes {
    next: Mutex<u32>,
    sessions: Arc<Mutex<HashMap<u32, Session>>>,
}

fn pump_lines<R: Read + Send + 'static>(r: R, ch: Channel<RunEvent>, is_err: bool) {
    thread::spawn(move || {
        let mut reader = BufReader::new(r);
        let mut buf = Vec::new();
        loop {
            buf.clear();
            match reader.read_until(b'\n', &mut buf) {
                Ok(0) | Err(_) => break,
                Ok(_) => {
                    let line = String::from_utf8_lossy(&buf).trim_end_matches(['\r', '\n']).to_string();
                    let ev = if let Some(msg) = line.strip_prefix(MESSAGE_PREFIX) {
                        RunEvent::Message { line: msg.to_string() }
                    } else if is_err {
                        RunEvent::Stderr { line }
                    } else {
                        RunEvent::Stdout { line }
                    };
                    let _ = ch.send(ev);
                }
            }
        }
    });
}

#[tauri::command]
pub fn run_spawn(
    state: tauri::State<'_, Processes>,
    options: SpawnOptions,
    on_event: Channel<RunEvent>,
) -> Result<SpawnResult, String> {
    let mut cmd = Command::new(&options.program);
    cmd.args(&options.args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    if let Some(cwd) = &options.cwd {
        cmd.current_dir(cwd);
    }
    for (k, v) in &options.env {
        cmd.env(k, v);
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        if options.hide_console {
            cmd.creation_flags(CREATE_NO_WINDOW);
        }
    }
    #[cfg(unix)]
    {
        use std::os::unix::process::CommandExt;
        cmd.process_group(0);
    }

    let socket: Arc<Mutex<Option<TcpStream>>> = Arc::new(Mutex::new(None));
    let queue: Arc<Mutex<Vec<String>>> = Arc::new(Mutex::new(Vec::new()));
    let mut port = None;
    let listener = if options.debug_socket {
        let l = TcpListener::bind("127.0.0.1:0").map_err(|e| format!("socket de depuração: {e}"))?;
        let p = l.local_addr().map_err(|e| e.to_string())?.port();
        cmd.env("GAMEIDE_DEBUG_PORT", p.to_string());
        port = Some(p);
        Some(l)
    } else {
        None
    };

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("não foi possível executar \"{}\": {e}", options.program))?;
    let pid = child.id();
    if let Some(out) = child.stdout.take() {
        pump_lines(out, on_event.clone(), false);
    }
    if let Some(err) = child.stderr.take() {
        pump_lines(err, on_event.clone(), true);
    }

    let id = {
        let mut n = state.next.lock().unwrap();
        *n += 1;
        *n
    };
    let child = Arc::new(Mutex::new(child));

    if let Some(listener) = listener {
        let socket = socket.clone();
        let queue = queue.clone();
        let ch = on_event.clone();
        let child_w = child.clone();
        thread::spawn(move || {
            // accept connections while the process lives (a game restart via
            // love.event.quit("restart") reconnects)
            listener.set_nonblocking(true).ok();
            loop {
                match listener.accept() {
                    Ok((stream, _)) => {
                        stream.set_nonblocking(false).ok();
                        stream.set_nodelay(true).ok();
                        let Ok(mut writer) = stream.try_clone() else { continue };
                        for line in queue.lock().unwrap().drain(..) {
                            let _ = writer.write_all(line.as_bytes());
                            let _ = writer.write_all(b"\n");
                        }
                        *socket.lock().unwrap() = Some(writer);
                        let _ = ch.send(RunEvent::Connected);
                        let mut reader = BufReader::new(stream);
                        let mut buf = Vec::new();
                        loop {
                            buf.clear();
                            match reader.read_until(b'\n', &mut buf) {
                                Ok(0) | Err(_) => break,
                                Ok(_) => {
                                    let line = String::from_utf8_lossy(&buf).trim_end().to_string();
                                    if !line.is_empty() {
                                        let _ = ch.send(RunEvent::Message { line });
                                    }
                                }
                            }
                        }
                        *socket.lock().unwrap() = None;
                        let _ = ch.send(RunEvent::Disconnected);
                    }
                    Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                        if !matches!(child_w.lock().unwrap().try_wait(), Ok(None)) {
                            break;
                        }
                        thread::sleep(Duration::from_millis(50));
                    }
                    Err(_) => break,
                }
            }
        });
    }

    {
        let child = child.clone();
        let sessions = state.sessions.clone();
        let ch = on_event.clone();
        thread::spawn(move || loop {
            let status = child.lock().unwrap().try_wait();
            match status {
                Ok(Some(st)) => {
                    // let the line pumps flush
                    thread::sleep(Duration::from_millis(80));
                    let _ = ch.send(RunEvent::Exit { code: st.code() });
                    sessions.lock().unwrap().remove(&id);
                    break;
                }
                Ok(None) => thread::sleep(Duration::from_millis(100)),
                Err(e) => {
                    let _ = ch.send(RunEvent::Error { message: e.to_string() });
                    sessions.lock().unwrap().remove(&id);
                    break;
                }
            }
        });
    }

    state.sessions.lock().unwrap().insert(id, Session { child, pid, socket, queue });
    Ok(SpawnResult { id, pid, port })
}

/// Send one protocol line to the engine's debug socket (queued until it connects).
#[tauri::command]
pub fn run_send(state: tauri::State<'_, Processes>, id: u32, line: String) -> Result<(), String> {
    let sessions = state.sessions.lock().unwrap();
    let s = sessions.get(&id).ok_or("processo não está rodando")?;
    let mut sock = s.socket.lock().unwrap();
    match sock.as_mut() {
        Some(w) => {
            let ok = w.write_all(line.as_bytes()).and_then(|_| w.write_all(b"\n")).and_then(|_| w.flush());
            if ok.is_err() {
                *sock = None;
                s.queue.lock().unwrap().push(line);
            }
        }
        None => s.queue.lock().unwrap().push(line),
    }
    Ok(())
}

fn kill_tree(pid: u32, child: &Arc<Mutex<Child>>) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let _ = Command::new("taskkill")
            .args(["/T", "/F", "/PID", &pid.to_string()])
            .creation_flags(0x0800_0000)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }
    #[cfg(unix)]
    {
        let _ = Command::new("kill").args(["-TERM", &format!("-{pid}")]).status();
    }
    let _ = child.lock().unwrap().kill();
}

/// Cancel a process and its children.
#[tauri::command]
pub fn run_kill(state: tauri::State<'_, Processes>, id: u32) -> Result<(), String> {
    let s = state.sessions.lock().unwrap().remove(&id);
    if let Some(s) = s {
        if let Some(sock) = s.socket.lock().unwrap().take() {
            let _ = sock.shutdown(std::net::Shutdown::Both);
        }
        kill_tree(s.pid, &s.child);
    }
    Ok(())
}

/// Kill every process started by the UI. Called when the UI (re)loads: a
/// fresh page holds no handles, so anything still running is an orphan.
#[tauri::command]
pub fn run_kill_all(state: tauri::State<'_, Processes>) -> usize {
    let n = state.sessions.lock().unwrap().len();
    state.kill_all();
    n
}

impl Processes {
    pub fn kill_all(&self) {
        let all: Vec<Session> = self.sessions.lock().unwrap().drain().map(|(_, s)| s).collect();
        for s in all {
            kill_tree(s.pid, &s.child);
        }
    }
}
