# Manuscript

A self-contained markdown previewer and editor in a single HTML file. No build tools, no dependencies, no server — just open `index.html` in a browser.

## Features

### Markdown Preview

Drop a `.md`, `.markdown`, or `.txt` file onto the page (or click to browse) to render it with typographic styling. Supports:

- Headings (h1–h6)
- Paragraphs, bold, italic, strikethrough
- Inline code and fenced code blocks (with language annotation)
- Blockquotes
- Ordered and unordered lists (with nesting)
- Tables (with column alignment)
- Images and links
- Horizontal rules
- YAML frontmatter (stripped automatically)

### Block Editing

Click any rendered block (paragraph, heading, list, etc.) to edit just that block's raw markdown in an inline textarea.

- **Ctrl+Enter** or **click away** (blur) — commits the edit
- **Escape** — cancels and reverts to the previous content
- Editing a block to empty deletes it
- A single block can be split into multiple blocks by adding blank lines

Each block shows hover controls in the top-right corner:

- **+** (above) — insert a new block above and open it for editing
- **x** — delete the block
- **+** (below) — insert a new block below and open it for editing

### Full-File Editing

The **Edit** button (or **Ctrl+E**) switches to a full-document textarea editor for bulk changes. Click **Preview** (or Ctrl+E again) to return to the rendered view.

### Save

**Save** button (or **Ctrl+S**) downloads the current markdown content as a file, preserving the original filename.

### Auto-Save and Recovery

Edits are automatically saved to `localStorage` so unsaved work survives page reloads and browser crashes.

**How it works:**

1. When a file is imported, a hash (djb2) of its content is computed as an identity key.
2. No `localStorage` entry is created until the first actual edit is made.
3. On each edit, the modified content is saved under the original content's hash.
4. When the file is saved (downloaded), the `localStorage` entry is deleted — clean slate.
5. If editing continues after a save, a new entry is created using the hash of the last saved content.

**Re-import detection:**

- Re-importing a file whose hash matches an existing `localStorage` entry (i.e., there are unsaved edits) shows a conflict dialog: **Load Saved** or **Replace with New**.
- Re-importing a file with no matching entry is treated as a fresh import.
- Multiple files with the same filename but different content are tracked independently by content hash.

**Unsaved work list:**

The drop zone shows an "Unsaved work" section listing any documents with pending edits. Click to resume editing, or click **x** to discard.

**Dirty indicator:**

The filename in the toolbar shows an asterisk (`*`) and italic styling when there are unsaved edits.

### Dark Mode

Follows the system color scheme by default. Click the moon/sun button in the toolbar to toggle manually.

### Print

`Ctrl+P` produces a clean printable layout with no toolbar or editing UI.

## Usage

Open `index.html` in any modern browser. No installation required.

## Storage

All data is stored in the browser's `localStorage` under the `manuscript:` prefix. Keys:

- `manuscript:index` — JSON array of `{hash, filename, lastSaved}` entries
- `manuscript:doc:<hash>` — the markdown content for each unsaved document

The storage limit is ~5 MB per origin, which is sufficient for markdown files. Saving (downloading) a file removes its entry from storage.
