//! StyLua (formatter) and selene (linter) embedded as libraries, exposed to
//! the UI as Tauri commands. Offsets returned to the UI are UTF-16 code-unit
//! offsets (what CodeMirror uses), converted from Rust byte offsets.

use serde::{Deserialize, Serialize};
use std::sync::OnceLock;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FormatOptions {
    pub tab_size: Option<usize>,
    pub use_tabs: Option<bool>,
    pub column_width: Option<usize>,
    /// "single" | "double" | "auto"
    pub quote_style: Option<String>,
}

#[tauri::command]
pub fn lua_format(code: String, options: FormatOptions) -> Result<String, String> {
    use stylua_lib::{Config, IndentType, OutputVerification, QuoteStyle};
    let mut config = Config::new();
    config.indent_type = if options.use_tabs.unwrap_or(false) { IndentType::Tabs } else { IndentType::Spaces };
    config.indent_width = options.tab_size.unwrap_or(2).max(1);
    config.column_width = options.column_width.unwrap_or(120);
    config.quote_style = match options.quote_style.as_deref() {
        Some("single") => QuoteStyle::ForceSingle,
        Some("double") => QuoteStyle::ForceDouble,
        _ => QuoteStyle::AutoPreferDouble,
    };
    stylua_lib::format_code(&code, config, None, OutputVerification::None).map_err(|e| e.to_string())
}

#[derive(Serialize)]
pub struct LintDiagnostic {
    pub from: usize,
    pub to: usize,
    pub line: usize,
    pub severity: &'static str,
    pub message: String,
    pub code: String,
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct LintOptions {
    /// "lua51" (Solar2D), "luajit" (LÖVE), "lua52", "lua53", "lua54"
    pub std: Option<String>,
    /// extra globals accepted with any field (love, display, Runtime...)
    pub globals: Option<Vec<String>>,
    /// lint name -> "allow" | "warn" | "deny"
    pub lints: Option<std::collections::HashMap<String, String>>,
}

/// byte offset -> utf16 offset table
fn utf16_map(code: &str) -> Vec<usize> {
    let mut map = vec![0usize; code.len() + 1];
    let mut u16pos = 0;
    for (i, ch) in code.char_indices() {
        for b in 0..ch.len_utf8() {
            map[i + b] = u16pos;
        }
        u16pos += ch.len_utf16();
    }
    map[code.len()] = u16pos;
    map
}

fn base_std(name: &str) -> selene_lib::standard_library::StandardLibrary {
    static CACHE: OnceLock<std::sync::Mutex<std::collections::HashMap<String, selene_lib::standard_library::StandardLibrary>>> = OnceLock::new();
    let cache = CACHE.get_or_init(Default::default);
    let mut cache = cache.lock().unwrap();
    cache
        .entry(name.to_string())
        .or_insert_with(|| {
            let base = match name {
                "lua52" | "lua53" | "lua54" => {
                    // selene builds 5.2+ on top of 5.1; lua54 ships as lua53 + extras
                    let n = if name == "lua54" { "lua53" } else { name };
                    selene_lib::standard_library::StandardLibrary::from_name(n)
                }
                _ => selene_lib::standard_library::StandardLibrary::from_name("lua51"),
            };
            let mut std = base.unwrap_or_default();
            // resolve the "base" chain (lua52 -> lua51 ...)
            let mut next = std.base.clone();
            while let Some(b) = next {
                match selene_lib::standard_library::StandardLibrary::from_name(&b) {
                    Some(parent) => {
                        next = parent.base.clone();
                        std.extend(parent);
                    }
                    None => break,
                }
            }
            if name == "luajit" {
                add_any(&mut std, &["jit", "bit", "ffi"]);
            }
            std
        })
        .clone()
}

fn add_any(std: &mut selene_lib::standard_library::StandardLibrary, names: &[&str]) {
    use selene_lib::standard_library::{Field, FieldKind};
    for n in names {
        std.globals.insert((*n).to_string(), Field::from_field_kind(FieldKind::Any));
    }
}

#[tauri::command]
pub fn lua_lint(code: String, options: Option<LintOptions>) -> Result<Vec<LintDiagnostic>, String> {
    let options = options.unwrap_or_default();
    let std_name = options.std.clone().unwrap_or_else(|| "lua51".into());
    let version = match std_name.as_str() {
        "luajit" => full_moon::LuaVersion::luajit(),
        "lua52" => full_moon::LuaVersion::lua52(),
        "lua53" => full_moon::LuaVersion::lua53(),
        "lua54" => full_moon::LuaVersion::lua54(),
        _ => full_moon::LuaVersion::lua51(),
    };
    let map = utf16_map(&code);
    let line_of = |byte: usize| code[..byte.min(code.len())].matches('\n').count() + 1;
    let conv = |b: usize| map[b.min(code.len())];

    let parsed = full_moon::parse_fallible(&code, version);
    let mut out = Vec::new();
    if !parsed.errors().is_empty() {
        for e in parsed.errors() {
            let (s, en) = e.range();
            let (s, en) = (s.bytes(), en.bytes().max(s.bytes() + 1));
            out.push(LintDiagnostic {
                from: conv(s),
                to: conv(en),
                line: line_of(s),
                severity: "error",
                message: e.error_message().to_string(),
                code: "syntax".into(),
            });
        }
        return Ok(out);
    }

    let mut std = base_std(&std_name);
    if let Some(globals) = &options.globals {
        let names: Vec<&str> = globals.iter().map(|s| s.as_str()).collect();
        add_any(&mut std, &names);
    }

    let mut config: selene_lib::CheckerConfig<serde_json::Value> = selene_lib::CheckerConfig::default();
    if let Some(lints) = options.lints {
        for (k, v) in lints {
            let var = match v.as_str() {
                "allow" => selene_lib::LintVariation::Allow,
                "deny" => selene_lib::LintVariation::Deny,
                _ => selene_lib::LintVariation::Warn,
            };
            config.lints.insert(k, var);
        }
    }
    let checker = selene_lib::Checker::new(config, std).map_err(|e| e.to_string())?;
    for d in checker.test_on(parsed.ast()) {
        let severity = match d.severity {
            selene_lib::lints::Severity::Allow => continue,
            selene_lib::lints::Severity::Error => "error",
            selene_lib::lints::Severity::Warning => "warning",
        };
        let (s, e) = d.diagnostic.primary_label.range;
        let (s, e) = (s as usize, (e as usize).max(s as usize + 1));
        let mut message = d.diagnostic.message.clone();
        if let Some(m) = &d.diagnostic.primary_label.message {
            message = format!("{message}: {m}");
        }
        out.push(LintDiagnostic {
            from: conv(s),
            to: conv(e),
            line: line_of(s),
            severity,
            message,
            code: d.diagnostic.code.to_string(),
        });
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn utf16_offsets() {
        // "é" = 2 bytes / 1 utf16 unit, "😀" = 4 bytes / 2 units
        let m = utf16_map("aé😀b");
        assert_eq!(m[1], 1);
        assert_eq!(m[3], 2);
        assert_eq!(m[7], 4);
        assert_eq!(m[8], 5);
    }

    #[test]
    fn formats_lua() {
        let out = lua_format("local   x={1,2}".into(), FormatOptions { tab_size: Some(2), use_tabs: Some(false), column_width: None, quote_style: None }).unwrap();
        assert_eq!(out, "local x = { 1, 2 }\n");
        assert!(lua_format("local = ".into(), FormatOptions { tab_size: None, use_tabs: None, column_width: None, quote_style: None }).is_err());
    }

    #[test]
    fn lints_with_framework_globals() {
        let code = "local unused = 1\nlove.graphics.print(foo)\nlocal s = 'ç'; print(bar)\n".to_string();
        let d = lua_lint(code.clone(), Some(LintOptions { std: Some("luajit".into()), globals: Some(vec!["love".into()]), lints: None })).unwrap();
        let codes: Vec<&str> = d.iter().map(|x| x.code.as_str()).collect();
        assert!(codes.contains(&"unused_variable"));
        assert!(!d.iter().any(|x| x.message.contains("`love`")), "framework global must be accepted");
        let bar = d.iter().find(|x| x.message.contains("`bar`")).unwrap();
        let utf16: Vec<u16> = code.encode_utf16().collect();
        assert_eq!(String::from_utf16(&utf16[bar.from..bar.to]).unwrap(), "bar");
        let syntax = lua_lint("if then".into(), None).unwrap();
        assert_eq!(syntax[0].code, "syntax");
    }
}
