# Manuscript

Manuscript is a self-contained markdown viewer and editor built as a single static `index.html` file. This repository now also includes a minimal Tauri v2 wrapper so the same frontend can be run as a desktop application on Windows, macOS, and Linux without rewriting the app or adding a frontend framework.

## Project Overview

- Frontend type: plain static HTML/CSS/JavaScript app
- Frontend entry point: `index.html`
- Desktop wrapper: Tauri v2 in `src-tauri/`
- Frontend build output for Tauri: `dist/`
- Package manager used in this repo: `npm`

The existing markdown viewer behavior is preserved. File opening still uses the browser-style file input and drag-and-drop flow already present in the app, so no extra Tauri filesystem plugins or broad filesystem permissions were added.

## Features

### Markdown Preview

Drop a `.md`, `.markdown`, or `.txt` file onto the page, or click to browse, to render it with typographic styling. Supports:

- Headings (h1-h6)
- Paragraphs, bold, italic, strikethrough
- Inline code and fenced code blocks
- Blockquotes
- Ordered and unordered lists
- Tables with alignment
- Images and links
- Horizontal rules
- YAML frontmatter stripping

### Editing

- Inline block editing
- Full-document source editing
- Workspace mode for structured markdown folders
- Relative markdown links between workspace files
- Auto-save to `localStorage`
- Unsaved work recovery
- Dirty file indicator
- Dark mode
- Print-friendly layout

## Prerequisites

### Node.js

Install a current Node.js release. The local static development/build scripts and the Tauri CLI use Node.

### Rust

Install Rust with `rustup` so `cargo` is available in your shell.

### Tauri System Dependencies

Install the platform dependencies documented by Tauri for v2:

- Windows: Visual Studio C++ build tools and WebView2
- macOS: Xcode Command Line Tools
- Linux: GTK/WebKit2GTK development packages required by Tauri/WebKit

Official dependency guide:

- <https://tauri.app/start/prerequisites/>

## Install

1. Install Node.js and Rust.
2. Install project dependencies:

```bash
npm install
```

## Development

Run the desktop app in development mode:

```bash
npm run tauri:dev
```

What this does:

- starts the local static dev server at `http://127.0.0.1:1420`
- points Tauri at that dev URL
- opens the desktop shell around the existing frontend

If you only want to run the frontend server without Tauri:

```bash
npm run dev
```

For browser-based workspace editing, run the sandboxed localhost workspace server
with an explicit documentation folder:

```bash
npm run workspace -- ./docs
```

The workspace server binds to `127.0.0.1`, serves the same static app, and exposes
only a narrow markdown file API for the selected folder. Relative links to
`.md`, `.markdown`, or `.txt` files open inside Manuscript, while external links
continue to behave like normal browser links.

## Production Build

Build the static frontend and then the desktop bundles:

```bash
npm run tauri:build
```

If you want to test only the frontend build step:

```bash
npm run build
```

## Build Artifacts

- Frontend build output: `dist/`
- Tauri build output: `src-tauri/target/`
- Desktop bundle artifacts: `src-tauri/target/release/bundle/`

## Platform Build Notes

- Windows installers/bundles should be built on Windows.
- macOS installers/bundles should be built on macOS.
- Linux packages should be built on Linux.

Cross-platform packaging is not the default workflow for Tauri desktop bundles. Build each platform on that platform unless you have a separate cross-compilation/signing setup.

## Troubleshooting

### `cargo` or Rust Is Missing

If `npm run tauri:dev` or `npm run tauri:build` fails with a missing Rust or `cargo` error, install Rust first:

- <https://www.rust-lang.org/tools/install>

Then open a new shell and confirm:

```bash
cargo --version
```

### WebView or System Libraries Are Missing

If Tauri fails during compile or launch, the usual cause is missing platform dependencies:

- Windows: install WebView2 and Visual Studio C++ tooling
- macOS: install Xcode Command Line Tools
- Linux: install the required WebKit2GTK/GTK development packages from Tauri's prerequisites guide

### Frontend Build Output Path Mismatch

Tauri is configured to use:

- `devUrl`: `http://127.0.0.1:1420`
- `frontendDist`: `../dist`

If you move the frontend files or change the output directory, update `src-tauri/tauri.conf.json` to match.

### App Opens a Blank Window

Common causes:

- `npm run build` did not create `dist/index.html`
- `npm run dev` is not running when using `tauri dev`
- the frontend file path changed but `frontendDist` still points to `../dist`
- Tauri CSP/security settings were tightened even though the app uses inline `<style>` and `<script>` blocks

The current Tauri config leaves CSP disabled with `"csp": null` because the existing app is a single self-contained HTML file with inline code.

## Customization

### Change the App Name

Update:

- `productName` in `src-tauri/tauri.conf.json`
- `name` in `package.json` if you want the npm package name to match
- `[package].name` in `src-tauri/Cargo.toml` if you also want to rename the Rust package/binary

### Change the Bundle Identifier

Update `identifier` in `src-tauri/tauri.conf.json`.

### Change the Icons

Placeholder icons live in `src-tauri/icons/`.

- `icon.svg` is the source placeholder icon
- `icon-32.png`, `icon-128.png`, `icon-256.png`, and `icon.ico` are generated placeholders

For production branding, replace these with real app icons. On macOS you should also generate a proper `.icns` asset before distributing signed bundles.

### Change the Window Size

Update the main window settings in `src-tauri/tauri.conf.json`:

- `width`
- `height`
- `minWidth`
- `minHeight`
- `title`

## Browser-Only Usage

The original zero-build workflow still works:

1. Open `index.html` directly in a browser.
2. Drop or browse for a markdown file.
3. Edit and save as before.

For linked documentation folders, use the localhost workspace server instead:

```bash
npm run workspace -- /path/to/docs
```

Then open `http://127.0.0.1:1420`.
