#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::{Path, PathBuf};

#[derive(serde::Serialize)]
struct ImportedFile {
    filename: String,
    path: String,
    content: String,
}

#[derive(serde::Serialize)]
struct WorkspaceFile {
    filename: String,
    path: String,
}

fn is_supported_markdown(path: &Path) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| matches!(ext.to_ascii_lowercase().as_str(), "md" | "markdown" | "txt"))
        .unwrap_or(false)
}

fn filename_for(path: &Path) -> Result<String, String> {
    path.file_name()
        .and_then(|name| name.to_str())
        .map(str::to_owned)
        .ok_or_else(|| "Could not determine file name".to_string())
}

fn normalize_relative_path(path: &Path) -> String {
    path.components()
        .map(|component| component.as_os_str().to_string_lossy())
        .collect::<Vec<_>>()
        .join("/")
}

fn resolve_workspace_path(root: &str, relative_path: &str) -> Result<(PathBuf, String), String> {
    let root_path = Path::new(root)
        .canonicalize()
        .map_err(|err| format!("Failed to read workspace root: {err}"))?;
    let candidate = root_path.join(relative_path);
    let parent = candidate
        .parent()
        .ok_or_else(|| "Invalid file path".to_string())?
        .canonicalize()
        .map_err(|err| format!("Failed to resolve file path: {err}"))?;

    if !parent.starts_with(&root_path) {
        return Err("Path escapes the workspace".to_string());
    }

    let resolved = parent.join(
        candidate
            .file_name()
            .ok_or_else(|| "Invalid file path".to_string())?,
    );

    if !is_supported_markdown(&resolved) {
        return Err("Only .md, .markdown, and .txt files are supported".to_string());
    }

    let relative = resolved
        .strip_prefix(&root_path)
        .map_err(|_| "Path escapes the workspace".to_string())?;
    let relative = normalize_relative_path(relative);

    Ok((resolved, relative))
}

#[tauri::command]
fn read_markdown_file(path: String) -> Result<ImportedFile, String> {
    let file_path = Path::new(&path);
    if !is_supported_markdown(file_path) {
        return Err("Only .md, .markdown, and .txt files are supported".to_string());
    }

    let filename = filename_for(file_path)?;

    let content =
        std::fs::read_to_string(file_path).map_err(|err| format!("Failed to read file: {err}"))?;

    Ok(ImportedFile {
        filename,
        path,
        content,
    })
}

#[tauri::command]
fn write_markdown_file(path: String, content: String) -> Result<(), String> {
    std::fs::write(path, content).map_err(|err| format!("Failed to save file: {err}"))
}

#[tauri::command]
fn read_workspace_file(root: String, path: String) -> Result<ImportedFile, String> {
    let (resolved, relative) = resolve_workspace_path(&root, &path)?;
    let content =
        std::fs::read_to_string(&resolved).map_err(|err| format!("Failed to read file: {err}"))?;

    Ok(ImportedFile {
        filename: filename_for(&resolved)?,
        path: relative,
        content,
    })
}

#[tauri::command]
fn write_workspace_file(
    root: String,
    path: String,
    content: String,
) -> Result<WorkspaceFile, String> {
    let (resolved, relative) = resolve_workspace_path(&root, &path)?;
    std::fs::write(&resolved, content).map_err(|err| format!("Failed to save file: {err}"))?;

    Ok(WorkspaceFile {
        filename: filename_for(&resolved)?,
        path: relative,
    })
}

#[tauri::command]
fn list_workspace_files(root: String) -> Result<Vec<WorkspaceFile>, String> {
    let root_path = Path::new(&root)
        .canonicalize()
        .map_err(|err| format!("Failed to read workspace root: {err}"))?;
    let mut files = Vec::new();
    collect_workspace_files(&root_path, &root_path, &mut files)?;
    files.sort_by(|a, b| a.path.cmp(&b.path));
    Ok(files)
}

fn collect_workspace_files(
    root: &Path,
    dir: &Path,
    files: &mut Vec<WorkspaceFile>,
) -> Result<(), String> {
    for entry in std::fs::read_dir(dir).map_err(|err| format!("Failed to read directory: {err}"))? {
        let entry = entry.map_err(|err| format!("Failed to read directory entry: {err}"))?;
        let path = entry.path();
        let name = entry.file_name();
        if name.to_string_lossy().starts_with('.') {
            continue;
        }

        if path.is_dir() {
            collect_workspace_files(root, &path, files)?;
        } else if path.is_file() && is_supported_markdown(&path) {
            let relative = path
                .strip_prefix(root)
                .map_err(|_| "Path escapes the workspace".to_string())?;
            files.push(WorkspaceFile {
                filename: filename_for(&path)?,
                path: normalize_relative_path(relative),
            });
        }
    }

    Ok(())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            read_markdown_file,
            write_markdown_file,
            read_workspace_file,
            write_workspace_file,
            list_workspace_files
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
