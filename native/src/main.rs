//! Native core for `dsh-session-manager`.
//!
//! The destructive filesystem work (copy for backup, remove files/dirs) runs here; the host half
//! enumerates the tree and streams a small tab-separated manifest, because Node's WASI
//! implementation does not implement `fd_readdir` (file read/write/remove all work).
//!
//! Commands:
//!   apply --manifest <path>     execute a manifest, print one JSON per session id
//!   delete --home <dir> [--backup-dir <dir>] <id>...   native-only convenience (needs read_dir)
//!   version
//!
//! Manifest grammar (one operation per line):
//!   id <session-id>
//!   mkdir <path>
//!   copy <src> <dst>
//!   rmfile <path>
//!   rmdir <path>
use std::env;
use std::fs;
use std::io::{self, BufRead, Write};
use std::path::{Path, PathBuf};
use std::process;

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    let Some(command) = args.first().map(String::as_str) else {
        eprintln!("usage: dsh-session-manager-core <apply|delete|version> ...");
        process::exit(2);
    };
    match command {
        "version" => {
            println!("{}", env!("CARGO_PKG_VERSION"));
            process::exit(0);
        }
        "apply" => {
            let manifest = match args.iter().position(|arg| arg == "--manifest") {
                Some(index) => args.get(index + 1).cloned(),
                None => None,
            };
            let Some(manifest) = manifest else {
                eprintln!("missing --manifest");
                process::exit(2);
            };
            process::exit(run_apply(Path::new(&manifest)));
        }
        "delete" => match run_delete(&args[1..]) {
            Ok(any_failure) => process::exit(if any_failure { 1 } else { 0 }),
            Err(message) => {
                eprintln!("{message}");
                process::exit(2);
            }
        },
        other => {
            eprintln!("unknown command: {other}");
            process::exit(2);
        }
    }
}

/// Execute the manifest. Returns 0 when every session succeeded, 1 when at least one failed.
fn run_apply(manifest: &Path) -> i32 {
    let file = match fs::File::open(manifest) {
        Ok(file) => file,
        Err(error) => {
            eprintln!("cannot open manifest: {error}");
            return 2;
        }
    };
    let stdout = io::stdout();
    let mut out = stdout.lock();
    let mut current_id: Option<String> = None;
    let mut failed: Option<String> = None;
    let mut ops: u64 = 0;
    let mut any_failure = false;

    let finish = |out: &mut io::StdoutLock, id: &str, failed: &Option<String>, ops: u64| {
        match failed {
            Some(reason) => {
                let _ = writeln!(out, "{{\"id\":{},\"ok\":false,\"error\":{}}}", quote(id), quote(reason));
            }
            None => {
                let _ = writeln!(out, "{{\"id\":{},\"ok\":true,\"ops\":{ops}}}", quote(id));
            }
        }
    };

    for line in io::BufReader::new(file).lines() {
        let Ok(line) = line else { continue };
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        let mut parts = trimmed.split('\t');
        let Some(op) = parts.next() else { continue };
        if op == "id" {
            if let Some(previous) = current_id.take() {
                finish(&mut out, &previous, &failed, ops);
                if failed.is_some() {
                    any_failure = true;
                }
                failed = None;
                ops = 0;
            }
            current_id = parts.next().map(str::to_string);
            continue;
        }
        let Some(id) = current_id.clone() else { continue };
        if failed.is_some() {
            continue;
        }
        let result = match op {
            "mkdir" => parts.next().map(|path| fs::create_dir_all(path).map(|_| ())).unwrap_or(Ok(())),
            "copy" => match (parts.next(), parts.next()) {
                (Some(from), Some(to)) => fs::copy(from, to).map(|_| ()),
                _ => Ok(()),
            },
            "rmfile" => parts
                .next()
                .map(|path| match fs::remove_file(path) {
                    Ok(()) => Ok(()),
                    Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
                    Err(error) => Err(error),
                })
                .unwrap_or(Ok(())),
            "rmdir" => parts
                .next()
                .map(|path| match fs::remove_dir(path) {
                    Ok(()) => Ok(()),
                    Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
                    // A non-empty project bucket is fine to keep.
                    Err(_) => Ok(()),
                })
                .unwrap_or(Ok(())),
            _ => Ok(()),
        };
        match result {
            Ok(()) => ops += 1,
            Err(error) => failed = Some(format!("{op} 失败：{error}")),
        }
        let _ = id;
    }
    if let Some(previous) = current_id.take() {
        finish(&mut out, &previous, &failed, ops);
        if failed.is_some() {
            any_failure = true;
        }
    }
    if any_failure {
        1
    } else {
        0
    }
}

struct DeleteOptions {
    home: PathBuf,
    backup_dir: Option<PathBuf>,
    ids: Vec<String>,
}

fn parse_delete_args(args: &[String]) -> Result<DeleteOptions, String> {
    let mut home: Option<PathBuf> = None;
    let mut backup_dir: Option<PathBuf> = None;
    let mut ids = Vec::new();
    let mut index = 0;
    while index < args.len() {
        match args[index].as_str() {
            "--home" => {
                index += 1;
                home = args.get(index).map(PathBuf::from);
            }
            "--backup-dir" => {
                index += 1;
                backup_dir = args.get(index).map(PathBuf::from);
            }
            id if !id.starts_with("--") => ids.push(id.to_string()),
            unknown => return Err(format!("unknown argument: {unknown}")),
        }
        index += 1;
    }
    let home = home.ok_or_else(|| "missing --home".to_string())?;
    if ids.is_empty() {
        return Err("missing session ids".to_string());
    }
    Ok(DeleteOptions { home, backup_dir, ids })
}

/// Native-only path (has read_dir): locate + backup + delete in one call.
fn run_delete(args: &[String]) -> Result<bool, String> {
    let options = parse_delete_args(args)?;
    let mut any_failure = false;
    let stdout = io::stdout();
    let mut out = stdout.lock();
    for id in &options.ids {
        let line = match safe_id(id) {
            Err(reason) => failure_line(id, &reason),
            Ok(()) => match locate_session_dir(&options.home, id) {
                None => failure_line(id, "找不到会话目录（可能已被删除）"),
                Some(dir) => match delete_one(&dir, id, &options.home, options.backup_dir.as_deref()) {
                    Ok(backed_up) => {
                        let _ = writeln!(
                            out,
                            "{{\"id\":{},\"ok\":true,\"backup\":{},\"scrubbed\":[\"session-dir\",\"projection-cache\"]}}",
                            quote(id),
                            if backed_up { "true" } else { "false" }
                        );
                        continue;
                    }
                    Err(reason) => failure_line(id, &reason),
                },
            },
        };
        any_failure = true;
        let _ = writeln!(out, "{line}");
    }
    Ok(any_failure)
}

fn delete_one(dir: &Path, id: &str, home: &Path, backup_dir: Option<&Path>) -> Result<bool, String> {
    let mut backed_up = false;
    if let Some(backup_dir) = backup_dir {
        backup_session(dir, home, id, backup_dir).map_err(|error| format!("备份失败：{error}"))?;
        backed_up = true;
    }
    fs::remove_dir_all(dir).map_err(|error| format!("删除会话目录失败：{error}"))?;
    if let Some(parent) = dir.parent() {
        let _ = fs::remove_dir(parent);
    }
    let record = home.join("storages").join("session_projcache").join("sessions").join(format!("{id}.json"));
    let _ = fs::remove_file(record);
    Ok(backed_up)
}

fn backup_session(dir: &Path, home: &Path, id: &str, backup_dir: &Path) -> io::Result<()> {
    let sessions = backup_dir.join("sessions");
    fs::create_dir_all(&sessions)?;
    copy_tree(dir, &sessions.join(id))?;

    let storages = backup_dir.join("storages");
    fs::create_dir_all(&storages)?;

    let mirror = home.join("storages").join("session_projcache").join("sessions");
    if let Ok(entries) = fs::read_dir(&mirror) {
        let mut names: Vec<String> = entries
            .flatten()
            .filter_map(|entry| entry.file_name().into_string().ok())
            .filter(|name| name == id || name.starts_with(&format!("{id}.json")))
            .collect();
        names.sort();
        for name in names {
            let target_dir = storages.join("session_projcache");
            fs::create_dir_all(&target_dir)?;
            fs::copy(mirror.join(&name), target_dir.join(&name))?;
        }
    }

    for name in ["workspace.json", "session_projcache.json"] {
        let source = home.join("storages").join(name);
        if source.is_file() {
            fs::copy(&source, storages.join(format!("{name}.bak")))?;
        }
    }
    Ok(())
}

fn copy_tree(from: &Path, to: &Path) -> io::Result<()> {
    fs::create_dir_all(to)?;
    for entry in fs::read_dir(from)? {
        let entry = entry?;
        let source = entry.path();
        let target = to.join(entry.file_name());
        let metadata = entry.metadata()?;
        if metadata.is_dir() {
            copy_tree(&source, &target)?;
        } else if metadata.is_file() {
            fs::copy(&source, &target)?;
        }
    }
    Ok(())
}

fn locate_session_dir(home: &Path, id: &str) -> Option<PathBuf> {
    let root = home.join("sessions");
    let entries = fs::read_dir(root).ok()?;
    for project in entries.flatten() {
        let candidate = project.path().join(id);
        if candidate.is_dir() {
            return Some(candidate);
        }
    }
    None
}

fn safe_id(id: &str) -> Result<(), String> {
    if id.is_empty() || id.len() > 128 {
        return Err("会话 id 长度不合法".to_string());
    }
    if id == "." || id == ".." {
        return Err("会话 id 不合法".to_string());
    }
    if !id.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.')) {
        return Err("会话 id 含非法字符".to_string());
    }
    Ok(())
}

fn failure_line(id: &str, reason: &str) -> String {
    format!("{{\"id\":{},\"ok\":false,\"error\":{}}}", quote(id), quote(reason))
}

fn quote(value: &str) -> String {
    let mut out = String::with_capacity(value.len() + 2);
    out.push('"');
    for c in value.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
    out
}
