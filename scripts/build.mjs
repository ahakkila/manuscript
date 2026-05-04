import { cp, mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");

const excluded = new Set([
  ".codex",
  ".git",
  ".gitignore",
  "README.md",
  "dist",
  "node_modules",
  "package.json",
  "src-tauri",
  "scripts"
]);

await rm(distDir, { recursive: true, force: true });
await mkdir(distDir, { recursive: true });

const rootEntries = await readdir(rootDir, { withFileTypes: true });

for (const entry of rootEntries) {
  if (excluded.has(entry.name)) {
    continue;
  }

  await cp(path.join(rootDir, entry.name), path.join(distDir, entry.name), {
    recursive: entry.isDirectory(),
    dereference: true
  });
}

console.log(`Built static frontend into ${distDir}`);
