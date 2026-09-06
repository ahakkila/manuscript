import { createReadStream } from "node:fs";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, "..");
const workspaceArg = process.argv[2] || process.env.MANUSCRIPT_WORKSPACE;
const workspaceRoot = workspaceArg ? path.resolve(process.cwd(), workspaceArg) : null;
const host = "127.0.0.1";
const port = Number(process.env.PORT || 1420);
const markdownExtensions = new Set([".md", ".markdown", ".txt"]);

const mimeTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".md", "text/markdown; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml; charset=utf-8"],
  [".txt", "text/plain; charset=utf-8"]
]);

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(body));
}

function getContentType(filePath) {
  return mimeTypes.get(path.extname(filePath).toLowerCase()) || "application/octet-stream";
}

function isWithinRoot(candidate, root) {
  const relative = path.relative(root, candidate);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function resolveStaticPath(urlPath) {
  const normalized = urlPath === "/" ? "/index.html" : urlPath;
  const decoded = decodeURIComponent(normalized);
  const candidate = path.resolve(appRoot, `.${decoded}`);
  return isWithinRoot(candidate, appRoot) ? candidate : null;
}

function normalizeWorkspacePath(filePath) {
  const rawPath = String(filePath || "").replace(/\\/g, "/").replace(/^\/+/, "");
  if (!rawPath) {
    throw new Error("Missing file path");
  }

  const candidate = path.resolve(workspaceRoot, rawPath);
  if (!isWithinRoot(candidate, workspaceRoot)) {
    throw new Error("Path escapes the workspace");
  }

  const extension = path.extname(candidate).toLowerCase();
  if (!markdownExtensions.has(extension)) {
    throw new Error("Only .md, .markdown, and .txt files are supported");
  }

  return {
    absolutePath: candidate,
    relativePath: path.relative(workspaceRoot, candidate).split(path.sep).join("/")
  };
}

async function readBody(request) {
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of request) {
    totalBytes += chunk.length;
    if (totalBytes > 10 * 1024 * 1024) {
      throw new Error("Request body is too large");
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function buildTree(dir, prefix = "") {
  const entries = await readdir(dir, { withFileTypes: true });
  const visibleEntries = entries
    .filter((entry) => !entry.name.startsWith("."))
    .sort((a, b) => {
      if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  const nodes = [];
  for (const entry of visibleEntries) {
    const absolutePath = path.join(dir, entry.name);
    const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      const children = await buildTree(absolutePath, relativePath);
      if (children.length > 0) {
        nodes.push({ type: "directory", name: entry.name, path: relativePath, children });
      }
      continue;
    }

    if (entry.isFile() && markdownExtensions.has(path.extname(entry.name).toLowerCase())) {
      nodes.push({ type: "file", name: entry.name, path: relativePath });
    }
  }

  return nodes;
}

async function handleApi(request, response, url) {
  if (!workspaceRoot) {
    sendJson(response, 400, { error: "No workspace root configured" });
    return true;
  }

  if (url.pathname === "/api/workspace") {
    sendJson(response, 200, {
      enabled: true,
      rootName: path.basename(workspaceRoot),
      rootPath: workspaceRoot
    });
    return true;
  }

  if (url.pathname === "/api/workspace/tree") {
    const tree = await buildTree(workspaceRoot);
    sendJson(response, 200, { tree });
    return true;
  }

  if (url.pathname === "/api/files") {
    const requestedPath = url.searchParams.get("path");
    let resolved;
    try {
      resolved = normalizeWorkspacePath(requestedPath);
    } catch (error) {
      sendJson(response, 400, { error: error.message });
      return true;
    }

    if (request.method === "GET") {
      const content = await readFile(resolved.absolutePath, "utf8");
      sendJson(response, 200, {
        filename: path.basename(resolved.relativePath),
        path: resolved.relativePath,
        content
      });
      return true;
    }

    if (request.method === "PUT") {
      const body = await readBody(request);
      await mkdir(path.dirname(resolved.absolutePath), { recursive: true });
      await writeFile(resolved.absolutePath, body, "utf8");
      sendJson(response, 200, {
        filename: path.basename(resolved.relativePath),
        path: resolved.relativePath
      });
      return true;
    }
  }

  sendJson(response, 404, { error: "Not found" });
  return true;
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url || "/", `http://${host}:${port}`);

  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(request, response, url);
      return;
    }

    const requestPath = resolveStaticPath(url.pathname);
    if (!requestPath) {
      response.writeHead(403);
      response.end("Forbidden");
      return;
    }

    const fileStat = await stat(requestPath);
    if (!fileStat.isFile()) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }

    response.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Type": getContentType(requestPath)
    });
    createReadStream(requestPath).pipe(response);
  } catch (error) {
    if (url.pathname.startsWith("/api/")) {
      sendJson(response, 500, { error: error.message || "Server error" });
      return;
    }
    response.writeHead(404);
    response.end("Not found");
  }
});

server.listen(port, host, () => {
  console.log(`Manuscript workspace server running at http://${host}:${port}`);
  if (workspaceRoot) {
    console.log(`Workspace root: ${workspaceRoot}`);
  } else {
    console.log("No workspace root configured; static app mode only.");
  }
});
