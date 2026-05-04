#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::Path;

#[derive(serde::Serialize)]
struct ImportedFile {
    filename: String,
    content: String,
}

#[tauri::command]
fn read_markdown_file(path: String) -> Result<ImportedFile, String> {
    let file_path = Path::new(&path);
    let extension = file_path
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.to_ascii_lowercase())
        .ok_or_else(|| "Unsupported file type".to_string())?;

    if !matches!(extension.as_str(), "md" | "markdown" | "txt") {
        return Err("Only .md, .markdown, and .txt files are supported".to_string());
    }

    let filename = file_path
        .file_name()
        .and_then(|name| name.to_str())
        .map(str::to_owned)
        .ok_or_else(|| "Could not determine file name".to_string())?;

    let content =
        std::fs::read_to_string(file_path).map_err(|err| format!("Failed to read file: {err}"))?;

    Ok(ImportedFile { filename, content })
}

#[tauri::command]
fn write_markdown_file(path: String, content: String) -> Result<(), String> {
    std::fs::write(path, content).map_err(|err| format!("Failed to save file: {err}"))
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            read_markdown_file,
            write_markdown_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
