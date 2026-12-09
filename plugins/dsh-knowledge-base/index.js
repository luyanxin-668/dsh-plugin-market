/**
 * Host half of @local/dsh-knowledge-base.
 *
 * A local, folder-based knowledge base: everything lives as real files under
 * one root directory (default `<default workspace>/knowledge-base`), so the
 * user can also manage it with any other tool. This half owns:
 *
 *   - the file service (tree / read / write / mkdir / rename / remove /
 *     import / upload / search / info), every path confined to the KB root;
 *   - the browser transport: POST `/plugins/dsh-knowledge-base/rpc`
 *     ({ endpoint, payload } -> { ok, data | error }) plus a GET `/raw` route
 *     for previews and downloads, both behind the connection trust fence;
 *   - four agent tools (kb_list / kb_read / kb_search / kb_write) so the
 *     assistant can consult and extend the same knowledge base.
 *
 * Optional services (webServer, connection, workingDirectory) are resolved
 * live with ctx.get and re-bound on `internal/service`, so the plugin stays
 * loadable in minimal compositions.
 */
import { defineTool } from '@deepseek-ai/dsh-tools';
import z from '@deepseek-ai/schemastery';
import { copyFile, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, isAbsolute, join, resolve, sep } from 'node:path';
import { homedir } from 'node:os';

export const name = 'knowledge-base';
export const inject = ['tools'];

export const Config = z.object({
  /** KB root directory; empty = `<default workspace>/knowledge-base`. */
  rootDir: z.string().default(''),
});

/** Watering bookmarks: which turns / Q&A notes each sapling click already collected. */
const harvestState = { sessions: new Map(), dokki: new Set() };

/** RPC request body cap: uploads travel base64 inside JSON (64 MiB ≈ 48 MiB file). */
const MAX_RPC_BODY_BYTES = 64 * 1024 * 1024;
/** Single-file caps. */
const MAX_READ_TEXT_BYTES = 512 * 1024;
const MAX_READ_RAW_BYTES = 16 * 1024 * 1024;
const MAX_WRITE_BYTES = 8 * 1024 * 1024;
const MAX_IMPORT_BYTES = 64 * 1024 * 1024;
const MAX_SEARCH_FILE_BYTES = 1024 * 1024;
const MAX_SEARCH_RESULTS = 50;
const MAX_TREE_ENTRIES = 5000;
const MAX_TOOL_READ_BYTES = 64 * 1024;

const RPC_ROUTE = '/plugins/dsh-knowledge-base/rpc';
const RAW_ROUTE = '/plugins/dsh-knowledge-base/raw';

const MEDIA_TYPES = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bmp': 'image/bmp', '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8', '.markdown': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8', '.log': 'text/plain; charset=utf-8',
  '.yaml': 'text/yaml; charset=utf-8', '.yml': 'text/yaml; charset=utf-8',
  '.xml': 'text/xml; charset=utf-8', '.html': 'text/html; charset=utf-8',
  '.pdf': 'application/pdf', '.zip': 'application/zip',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.mp4': 'video/mp4',
};

const TEXT_EXTENSIONS = new Set([
  '.md', '.markdown', '.txt', '.json', '.yaml', '.yml', '.csv', '.tsv', '.log', '.xml',
  '.html', '.htm', '.css', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.py', '.rb',
  '.go', '.rs', '.java', '.c', '.h', '.cpp', '.hpp', '.cs', '.sh', '.bash', '.zsh',
  '.sql', '.ini', '.cfg', '.conf', '.toml', '.env', '.gitignore', '.vue', '.svelte',
]);

/* ------------------------------------------------------------------ *
 * KB file service
 * ------------------------------------------------------------------ */

function createFileService(root) {
  /** Normalize a KB-relative POSIX path; throws on anything escaping the root. */
  function confine(rel, { allowRoot = false } = {}) {
    if (typeof rel !== 'string') throw kbError('invalid', 'path must be a string');
    const cleaned = rel.replace(/\\/g, '/').replace(/\/+/g, '/').replace(/\/$/, '');
    if (cleaned.indexOf('\0') !== -1) throw kbError('invalid', 'path contains NUL');
    if (isAbsolute(cleaned) || /^[a-zA-Z]:\//.test(cleaned)) {
      throw kbError('invalid', `path must be relative to the knowledge base: "${rel}"`);
    }
    const segments = cleaned.split('/').filter((part) => part !== '' && part !== '.');
    if (segments.some((part) => part === '..')) {
      throw kbError('invalid', `path must stay inside the knowledge base: "${rel}"`);
    }
    const relPath = segments.join('/');
    if (relPath === '' && !allowRoot) throw kbError('invalid', 'path must not be empty');
    const abs = resolve(root, ...segments);
    if (abs !== root && !abs.startsWith(root + sep)) {
      throw kbError('invalid', `path must stay inside the knowledge base: "${rel}"`);
    }
    return { rel: relPath, abs };
  }

  async function ensureRoot() {
    await mkdir(root, { recursive: true });
  }

  async function tree() {
    await ensureRoot();
    const entries = [];
    let truncated = false;
    async function walk(dirAbs, dirRel, depth) {
      if (truncated || depth > 12) return;
      let items;
      try {
        items = await readdir(dirAbs, { withFileTypes: true });
      } catch {
        return;
      }
      items.sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name));
      for (const item of items) {
        if (entries.length >= MAX_TREE_ENTRIES) { truncated = true; return; }
        const rel = dirRel === '' ? item.name : `${dirRel}/${item.name}`;
        const abs = join(dirAbs, item.name);
        if (item.isDirectory()) {
          entries.push({ path: rel, kind: 'dir' });
          await walk(abs, rel, depth + 1);
        } else if (item.isFile()) {
          let size = 0; let mtimeMs = 0;
          try { const s = await stat(abs); size = s.size; mtimeMs = s.mtimeMs; } catch { /* unreadable */ }
          entries.push({ path: rel, kind: 'file', size, mtimeMs, ext: extname(item.name).toLowerCase() });
        }
      }
    }
    await walk(root, '', 0);
    return { root, entries, truncated };
  }

  async function readText(rel, maxBytes = MAX_READ_TEXT_BYTES) {
    const { abs } = confine(rel);
    const s = await stat(abs).catch(() => null);
    if (!s || !s.isFile()) throw kbError('not-found', `no such file: "${rel}"`);
    const cap = Math.min(maxBytes, MAX_READ_TEXT_BYTES);
    const handle = await readFile(abs);
    const truncated = handle.length > cap;
    const slice = truncated ? handle.subarray(0, cap) : handle;
    return { content: slice.toString('utf8'), truncated, size: s.size };
  }

  async function readBytes(rel) {
    const { abs } = confine(rel);
    const s = await stat(abs).catch(() => null);
    if (!s || !s.isFile()) throw kbError('not-found', `no such file: "${rel}"`);
    if (s.size > MAX_READ_RAW_BYTES) {
      throw kbError('too-large', `file is ${formatBytes(s.size)}; preview is limited to ${formatBytes(MAX_READ_RAW_BYTES)}`);
    }
    const data = await readFile(abs);
    return {
      base64: data.toString('base64'),
      mediaType: MEDIA_TYPES[extname(abs).toLowerCase()] ?? 'application/octet-stream',
      size: s.size,
    };
  }

  async function writeText(rel, content) {
    const { abs } = confine(rel);
    const text = String(content ?? '');
    if (Buffer.byteLength(text, 'utf8') > MAX_WRITE_BYTES) {
      throw kbError('too-large', `content exceeds ${formatBytes(MAX_WRITE_BYTES)}`);
    }
    await mkdir(dirname(abs), { recursive: true });
    await writeFile(abs, text, 'utf8');
    const s = await stat(abs);
    return { path: rel, size: s.size };
  }

  async function makeDir(rel) {
    const { abs } = confine(rel);
    await mkdir(abs, { recursive: true });
    return { path: rel };
  }

  async function remove(rel) {
    const { abs } = confine(rel);
    await rm(abs, { recursive: true });
    return { path: rel };
  }

  async function renameWithin(from, to) {
    const source = confine(from);
    const target = confine(to);
    if (await exists(target.abs)) throw kbError('exists', `target already exists: "${to}"`);
    await mkdir(dirname(target.abs), { recursive: true });
    await rename(source.abs, target.abs);
    return { from, to: target.rel };
  }

  /** Dedupe target name inside one directory: `a.md` -> `a (1).md`. */
  async function dedupe(dirAbs, fileName) {
    const dot = fileName.lastIndexOf('.');
    const stem = dot > 0 ? fileName.slice(0, dot) : fileName;
    const ext = dot > 0 ? fileName.slice(dot) : '';
    let candidate = fileName;
    for (let i = 1; i < 100; i += 1) {
      if (!(await exists(join(dirAbs, candidate)))) return candidate;
      candidate = `${stem} (${i})${ext}`;
    }
    throw kbError('exists', `cannot find a free name for "${fileName}"`);
  }

  async function importFile(source, targetDir) {
    if (typeof source !== 'string' || !isAbsolute(source)) {
      throw kbError('invalid', 'source must be an absolute path on this machine');
    }
    const s = await stat(source).catch(() => null);
    if (!s || !s.isFile()) throw kbError('not-found', `no such local file: "${source}"`);
    if (s.size > MAX_IMPORT_BYTES) {
      throw kbError('too-large', `file is ${formatBytes(s.size)}; import is limited to ${formatBytes(MAX_IMPORT_BYTES)}`);
    }
    const dir = confine(targetDir || '.', { allowRoot: true });
    await mkdir(dir.abs, { recursive: true });
    const baseName = sanitizeFileName(source.split(/[\\/]/).pop() ?? 'file');
    const finalName = await dedupe(dir.abs, baseName);
    await copyFile(source, join(dir.abs, finalName));
    return { path: dir.rel === '' ? finalName : `${dir.rel}/${finalName}` };
  }

  async function upload(fileName, targetDir, base64) {
    const safeName = sanitizeFileName(String(fileName ?? ''));
    if (safeName === '') throw kbError('invalid', 'file name must not be empty');
    const data = Buffer.from(String(base64 ?? ''), 'base64');
    if (data.length === 0) throw kbError('invalid', 'empty upload');
    const dir = confine(targetDir || '.', { allowRoot: true });
    await mkdir(dir.abs, { recursive: true });
    const finalName = await dedupe(dir.abs, safeName);
    await writeFile(join(dir.abs, finalName), data);
    return { path: dir.rel === '' ? finalName : `${dir.rel}/${finalName}`, size: data.length };
  }

  function looksText(name) {
    const ext = extname(name).toLowerCase();
    return TEXT_EXTENSIONS.has(ext) || ext === '';
  }

  async function search(query, maxResults = MAX_SEARCH_RESULTS) {
    const needle = String(query ?? '').trim().toLowerCase();
    if (needle === '') throw kbError('invalid', 'query must not be empty');
    await ensureRoot();
    const results = [];
    let scanned = 0;
    async function walk(dirAbs, dirRel) {
      if (results.length >= maxResults) return;
      let items;
      try { items = await readdir(dirAbs, { withFileTypes: true }); } catch { return; }
      for (const item of items) {
        if (results.length >= maxResults) return;
        const rel = dirRel === '' ? item.name : `${dirRel}/${item.name}`;
        const abs = join(dirAbs, item.name);
        if (item.isDirectory()) {
          await walk(abs, rel);
        } else if (item.isFile() && looksText(item.name)) {
          let content;
          try {
            const s = await stat(abs);
            if (s.size > MAX_SEARCH_FILE_BYTES) continue;
            content = (await readFile(abs)).toString('utf8');
          } catch { continue; }
          scanned += 1;
          if (rel.toLowerCase().includes(needle)) {
            results.push({ path: rel, line: 0, preview: item.name });
            if (results.length >= maxResults) return;
          }
          const lines = content.split('\n');
          for (let i = 0; i < lines.length; i += 1) {
            if (lines[i].toLowerCase().includes(needle)) {
              const preview = lines[i].trim().slice(0, 160);
              results.push({ path: rel, line: i + 1, preview });
              if (results.length >= maxResults) return;
            }
          }
        }
      }
    }
    await walk(root, '');
    return { query, results, scanned, capped: results.length >= maxResults };
  }

  async function info() {
    const t = await tree();
    let files = 0; let dirs = 0; let bytes = 0;
    for (const entry of t.entries) {
      if (entry.kind === 'dir') dirs += 1;
      else { files += 1; bytes += entry.size ?? 0; }
    }
    return { root, files, dirs, bytes, truncated: t.truncated };
  }

  return { root, confine, ensureRoot, tree, readText, readBytes, writeText, makeDir, remove, renameWithin, importFile, upload, search, info, dedupeName: dedupe };
}

/* ------------------------------------------------------------------ *
 * Small helpers
 * ------------------------------------------------------------------ */

function kbError(code, message) {
  const error = new Error(message);
  error.kbCode = code;
  return error;
}

async function exists(abs) {
  try { await stat(abs); return true; } catch { return false; }
}

function sanitizeFileName(name) {
  return name.replace(/[\\/]/g, '').replace(/^\.+$/, '').trim().slice(0, 200);
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Pick the fence out of a possibly-absent connection service (never load-gating). */
function connectionFenceOf(service) {
  if (service === null || service === void 0) return undefined;
  if (typeof service.requestRejection !== 'function') return undefined;
  return service;
}

/**
 * Decide whether one inbound request may proceed: the HTTP status to reject
 * with, or undefined to proceed. No Connection service means no fence; a
 * throwing fence is treated as rejection (security boundary, never fail open).
 */
function rejectWebRequest(fence, headers) {
  if (fence === void 0) return undefined;
  try {
    return fence.requestRejection({ headers });
  } catch {
    return 403;
  }
}

/* ------------------------------------------------------------------ *
 * RPC endpoints (shared by the HTTP route and registered as one table)
 * ------------------------------------------------------------------ */

function createEndpoints(files) {
  return {
    info: () => files.info(),
    tree: () => files.tree(),
    read: (p) => files.readText(required(p, 'path')),
    readBytes: (p) => files.readBytes(required(p, 'path')),
    write: (p) => files.writeText(required(p, 'path'), p?.content),
    mkdir: (p) => files.makeDir(required(p, 'path')),
    remove: (p) => files.remove(required(p, 'path')),
    rename: (p) => files.renameWithin(required(p, 'from'), required(p, 'to')),
    import: (p) => files.importFile(required(p, 'source'), typeof p?.targetDir === 'string' ? p.targetDir : ''),
    upload: (p) => files.upload(required(p, 'name'), typeof p?.targetDir === 'string' ? p.targetDir : '', required(p, 'base64')),
    search: (p) => files.search(required(p, 'query')),
  };
}

function required(payload, key) {
  const value = payload?.[key];
  if (typeof value !== 'string' || value === '') throw kbError('invalid', `missing "${key}"`);
  return value;
}

/**
 * Harvest the files one live session produced or modified this conversation
 * into the knowledge base, under `对话收获/<timestamp>-<session>/`.
 * The source of truth is the workspace/changes recorder: every turn's
 * changed-file summaries are unioned, then each surviving file is copied in
 * (flattened to its base name, deduped). Files already inside the KB root
 * are skipped so watering never copies the knowledge base into itself.
 */
async function harvestSessionFiles(ctx, files, payload) {
  const sessionId = required(payload, 'sessionId');
  const agents = ctx.get('agents');
  const workspaceChanges = ctx.get('workspaceChanges');
  if (agents === undefined || workspaceChanges === undefined) {
    throw kbError('unavailable', 'harvest requires the agents and workspaceChanges services');
  }
  const session = agents.get(sessionId)?.session;
  if (session === undefined) throw kbError('not-found', 'this conversation is no longer live');

  const lastSeq = harvestState.sessions.get(sessionId);
  const allSeqs = [];
  // Session events are read through snapshotEvents() (a frozen copy of the
  // log), not a `.events` property; each workspace/changes event names its
  // turn, and the summary service is keyed by that event's sequence.
  for (const event of session.snapshotEvents()) {
    if (event?.type === 'workspace/changes' && typeof event.seq === 'number') allSeqs.push(event.seq);
  }
  // First watering in a session collects only the LATEST turn (the current
  // round), never the whole session history; later waterings collect the
  // turns recorded since the previous watering.
  const seqs = lastSeq === undefined
    ? allSeqs.slice(-1)
    : allSeqs.filter((seq) => seq > lastSeq);
  if (seqs.length === 0) return { targetDir: null, harvested: [], skipped: 0, total: 0 };
  const byPath = new Map();
  let cwd = '';
  for (const seq of seqs) {
    const summary = workspaceChanges.summary(sessionId, seq);
    if (summary === undefined) continue;
    if (typeof summary.cwd === 'string' && summary.cwd !== '') cwd = summary.cwd;
    for (const file of summary.files ?? []) {
      if (typeof file?.path === 'string' && file.path !== '') byPath.set(file.path, file);
    }
  }

  /* 顺便收获「问一下 dokki」面板在 workspace 生成的问答文档(dokki问答/):
   * 它们不属于任何会话的 workspace/changes,小树苗浇水时主动扫荡一次;
   * 已收进知识库 dokki问答/ 且大小未变的跳过,避免重复收获。 */
  const wdService = ctx.get('workingDirectory');
  const sweepBase = cwd !== '' ? cwd
    : (typeof wdService?.defaultDirectory === 'string' ? wdService.defaultDirectory : '');
  if (sweepBase !== '') {
    const dokkiDir = resolve(sweepBase, 'dokki问答');
    if (dokkiDir !== files.root && !dokkiDir.startsWith(files.root + sep)) {
      try {
        for (const docName of await readdir(dokkiDir)) {
          if (!docName.endsWith('.md')) continue;
          const abs = join(dokkiDir, docName);
          const docStat = await stat(abs).catch(() => null);
          if (docStat === null || !docStat.isFile() || docStat.size > MAX_IMPORT_BYTES) continue;
          const existing = await stat(join(files.root, 'dokki问答', docName)).catch(() => null);
          if (existing !== null && existing.size === docStat.size) continue;
          byPath.set(abs, { path: abs, dokkiDoc: true });
        }
      } catch { /* 没有 dokki问答 目录 */ }
    }
  }

  if (byPath.size === 0) return { targetDir: null, harvested: [], skipped: 0, total: 0 };

  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  const targetDir = `对话收获/${stamp}`;
  const dir = files.confine(targetDir, { allowRoot: false });
  await mkdir(dir.abs, { recursive: true });

  const harvested = [];
  let skipped = 0;
  for (const [relPath, fileMeta] of byPath) {
    const source = isAbsolute(relPath) ? relPath : resolve(cwd, relPath);
    if (source === files.root || source.startsWith(files.root + sep)) { skipped += 1; continue; }
    const s = await stat(source).catch(() => null);
    if (!s || !s.isFile() || s.size > MAX_IMPORT_BYTES) { skipped += 1; continue; }
    const baseName = sanitizeFileName(source.split(/[\\/]/).pop() ?? 'file');
    /* 「问一下 dokki」的问答文档保持原目录名收进知识库 dokki问答/,方便对照查找 */
    if (fileMeta?.dokkiDoc === true) {
      const dokkiTarget = files.confine('dokki问答', { allowRoot: false });
      await mkdir(dokkiTarget.abs, { recursive: true });
      await copyFile(source, join(dokkiTarget.abs, baseName));
      harvested.push(`dokki问答/${baseName}`);
      continue;
    }
    const finalName = await files.dedupeName(dir.abs, baseName);
    await copyFile(source, join(dir.abs, finalName));
    harvested.push(`${targetDir}/${finalName}`);
  }
  harvestState.sessions.set(sessionId, Math.max(...seqs));
  return { targetDir, harvested, skipped, total: byPath.size };
}

/**
 * Harvest the Markdown Q&A records written by the "问一下聪明脑袋" (dokki-ask)
 * panel into the knowledge base under `对话收获/<timestamp>/dokki/`.
 * dokki-ask writes those files to `<default workspace>/dokki问答/`; this reads
 * the newest ones and copies them in, deduped.
 */
async function harvestDokkiDocs(ctx, files) {
  // dokki-ask writes its Q&A notes to `<its default workspace>/dokki问答/`.
  // The default workspace and the KB root can differ, so probe the likely
  // bases and keep every readable doc found, newest names last.
  const wd = ctx.get('workingDirectory');
  // dokki-ask writes into its own working directory; the knowledge base's
  // own `dokki问答` folder (if any) only holds earlier harvests and must
  // never be read back as a source.
  const bases = [];
  if (typeof wd?.defaultDirectory === 'string' && wd.defaultDirectory !== '') bases.push(wd.defaultDirectory);
  bases.push(join(homedir(), 'dokki问答'));
  const seen = new Set();
  const collected = [];
  for (const base of bases) {
    const dir = base.endsWith('dokki问答') ? base : join(base, 'dokki问答');
    let names = [];
    try {
      names = (await readdir(dir)).filter((n) => n.endsWith('.md'));
    } catch {
      continue;
    }
    for (const name of names) {
      if (seen.has(name) || harvestState.dokki.has(name)) continue;
      seen.add(name);
      collected.push({ name, dir });
    }
  }
  const names = collected.map((c) => c.name).sort().slice(-50);
  if (names.length === 0) return { targetDir: null, harvested: [], skipped: 0, total: 0 };
  const dirOf = new Map(collected.map((c) => [c.name, c.dir]));
  const sourceDir = names.length > 0 ? dirOf.get(names[0]) : null;
  if (names.length === 0) return { targetDir: null, harvested: [], skipped: 0, total: 0 };

  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  const targetDir = `对话收获/${stamp}/dokki`;
  const dir = files.confine(targetDir, { allowRoot: false });
  await mkdir(dir.abs, { recursive: true });

  const harvested = [];
  let skipped = 0;
  for (const name of names) {
    const source = join(dirOf.get(name) ?? sourceDir, name);
    const s = await stat(source).catch(() => null);
    if (!s || !s.isFile()) { skipped += 1; continue; }
    const finalName = await files.dedupeName(dir.abs, sanitizeFileName(name));
    await copyFile(source, join(dir.abs, finalName));
    harvested.push(`${targetDir}/${finalName}`);
    harvestState.dokki.add(name);
  }
  return { targetDir, harvested, skipped, total: names.length };
}

/* ------------------------------------------------------------------ *
 * Agent tools
 * ------------------------------------------------------------------ */

function registerKbTools(ctx, files) {
  ctx.tools.register(defineTool({
    name: 'kb_list',
    description: 'List the user\'s knowledge base: a bounded folder-and-file tree (folders are the categories), rooted at the knowledge base directory. Paths it returns are valid inputs for kb_read, kb_search and kb_write.',
    parameters: {},
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute() {
      const t = await files.tree();
      const lines = [`Knowledge base root: ${t.root}`];
      const shown = t.entries.slice(0, 200);
      for (const entry of shown) {
        const depth = entry.path.split('/').length - 1;
        const indent = '  '.repeat(depth);
        lines.push(entry.kind === 'dir' ? `${indent}${entry.path.split('/').pop()}/` : `${indent}${entry.path.split('/').pop()} (${formatBytes(entry.size ?? 0)})`);
      }
      if (t.entries.length > shown.length) lines.push(`… ${t.entries.length - shown.length} more entries omitted`);
      if (t.entries.length === 0) lines.push('(empty)');
      return lines.join('\n');
    },
  }));

  ctx.tools.register(defineTool({
    name: 'kb_read',
    description: 'Read a text file from the user\'s knowledge base by its knowledge-base-relative path (as listed by kb_list). Long files are truncated; say so when they are.',
    parameters: {
      path: { type: 'string', required: true, description: 'Knowledge-base-relative path, e.g. "reading/notes.md".' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args) {
      const result = await files.readText(args.path, MAX_TOOL_READ_BYTES);
      return result.truncated ? `${result.content}\n\n[truncated at ${formatBytes(MAX_TOOL_READ_BYTES)} of ${formatBytes(result.size)}]` : result.content;
    },
  }));

  ctx.tools.register(defineTool({
    name: 'kb_search',
    description: 'Search file names and text content inside the user\'s knowledge base. Returns matching paths with line previews, newest categories first; binary files are skipped.',
    parameters: {
      query: { type: 'string', required: true, description: 'Case-insensitive substring to find.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args) {
      const result = await files.search(args.query);
      if (result.results.length === 0) return `No matches for "${result.query}" (scanned ${result.scanned} text files).`;
      const lines = result.results.map((hit) => hit.line === 0 ? `${hit.path} (file name match)` : `${hit.path}:${hit.line}: ${hit.preview}`);
      return `${lines.join('\n')}${result.capped ? `\n… capped at ${MAX_SEARCH_RESULTS} results` : ''}`;
    },
  }));

  ctx.tools.register(defineTool({
    name: 'kb_write',
    description: 'Create or overwrite a text file in the user\'s knowledge base (Markdown notes recommended; folders are created as needed). The change appears immediately in the user\'s knowledge base UI.',
    parameters: {
      path: { type: 'string', required: true, description: 'Knowledge-base-relative target path including extension, e.g. "ideas/new-idea.md". Folders in the path act as categories.' },
      content: { type: 'string', required: true, description: 'Full UTF-8 text content to write.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args) {
      const result = await files.writeText(args.path, args.content);
      return `Wrote ${result.path} (${formatBytes(result.size)}).`;
    },
  }));
}

/* ------------------------------------------------------------------ *
 * Plugin entry
 * ------------------------------------------------------------------ */

export function apply(ctx, config) {
  const rootOverride = typeof config?.rootDir === 'string' ? config.rootDir.trim() : '';
  const resolveRoot = () => {
    if (rootOverride !== '') return resolve(rootOverride);
    const workingDirectory = ctx.get('workingDirectory');
    const base = typeof workingDirectory?.defaultDirectory === 'string' && workingDirectory.defaultDirectory !== ''
      ? workingDirectory.defaultDirectory
      : join(homedir(), 'Documents');
    return join(base, 'knowledge-base');
  };
  const files = createFileService(resolveRoot());
  const endpoints = createEndpoints(files);
  endpoints.harvest = (payload) => (payload?.source === 'dokki'
    ? harvestDokkiDocs(ctx, files)
    : harvestSessionFiles(ctx, files, payload));

  files.ensureRoot().catch((error) => ctx.logger.warn('knowledge-base: cannot create root directory', error));

  registerKbTools(ctx, files);

  const systemPrompt = ctx.get('systemPrompt');
  if (systemPrompt !== undefined && typeof systemPrompt.section === 'function') {
    systemPrompt.section({
      name: 'knowledge-base:usage',
      order: 117,
      text: [
        `The user keeps a local knowledge base at ${files.root} (folders are its categories; it is also managed from the Knowledge base panel in the GUI).`,
        'Use kb_list / kb_search / kb_read to consult it and kb_write to save durable notes into it when the user asks you to remember or organize information.',
      ].join(' '),
    });
  }

  /* ---- web transport (optional services, re-bound on service changes) ---- */

  const registerWebSurface = () => {
    const webServer = ctx.get('webServer') ?? ctx.get('httpServer');
    if (webServer === void 0 || typeof webServer.register !== 'function') return () => {};
    const fence = connectionFenceOf(ctx.get('connection'));

    const sendJson = (res, status, body) => {
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify(body));
    };

    const disposeRpc = webServer.register({
      kind: 'exact',
      path: RPC_ROUTE,
      handler: async (req, res) => {
        const rejection = rejectWebRequest(fence, req.headers);
        if (rejection !== void 0) {
          sendJson(res, rejection, { ok: false, error: { code: 'forbidden', message: 'connection trust check failed' } });
          return;
        }
        if ((req.method ?? 'GET').toUpperCase() !== 'POST') {
          sendJson(res, 405, { ok: false, error: { code: 'invalid', message: 'POST only' } });
          return;
        }
        let body;
        try {
          const chunks = [];
          let size = 0;
          for await (const chunk of req) {
            size += chunk.length;
            if (size > MAX_RPC_BODY_BYTES) {
              sendJson(res, 413, { ok: false, error: { code: 'too-large', message: 'request body too large' } });
              return;
            }
            chunks.push(chunk);
          }
          body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch {
          sendJson(res, 400, { ok: false, error: { code: 'invalid', message: 'body must be JSON' } });
          return;
        }
        const endpoint = typeof body?.endpoint === 'string' ? endpoints[body.endpoint] : undefined;
        if (endpoint === undefined) {
          sendJson(res, 404, { ok: false, error: { code: 'invalid', message: `unknown endpoint "${String(body?.endpoint)}"` } });
          return;
        }
        try {
          sendJson(res, 200, { ok: true, data: await endpoint(body.payload) });
        } catch (error) {
          const code = typeof error?.kbCode === 'string' ? error.kbCode : 'internal';
          sendJson(res, 200, { ok: false, error: { code, message: error instanceof Error ? error.message : String(error) } });
        }
      },
    });

    const disposeRaw = webServer.register({
      kind: 'prefix',
      path: RAW_ROUTE,
      handler: async (req, res) => {
        const rejection = rejectWebRequest(fence, req.headers);
        if (rejection !== void 0) { res.writeHead(rejection).end(); return; }
        try {
          const url = new URL(req.url ?? '/', 'http://kb.local');
          const rel = url.searchParams.get('path') ?? '';
          const { abs } = files.confine(rel);
          const s = await stat(abs);
          if (!s.isFile() || s.size > MAX_READ_RAW_BYTES) {
            res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
            res.end('not found');
            return;
          }
          const data = await readFile(abs);
          const download = url.searchParams.get('download') === '1';
          const headers = {
            'content-type': MEDIA_TYPES[extname(abs).toLowerCase()] ?? 'application/octet-stream',
            'content-length': data.length,
            'cache-control': 'no-store',
          };
          if (download) headers['content-disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(rel.split('/').pop() ?? 'file')}`;
          res.writeHead(200, headers);
          res.end(data);
        } catch {
          res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
          res.end('not found');
        }
      },
    });

    return () => {
      if (typeof disposeRpc === 'function') disposeRpc();
      if (typeof disposeRaw === 'function') disposeRaw();
    };
  };

  let disposeWeb = registerWebSurface();
  ctx.effect(() => () => { disposeWeb?.(); disposeWeb = undefined; }, 'knowledge-base: web surface cleanup');

  ctx.on('internal/service', (serviceName) => {
    if (serviceName === 'webServer' || serviceName === 'httpServer' || serviceName === 'connection') {
      disposeWeb?.();
      disposeWeb = registerWebSurface();
    }
  });
}
