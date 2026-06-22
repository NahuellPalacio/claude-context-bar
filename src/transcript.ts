// Localización y parsing de transcripts de Claude Code. SIN imports de 'vscode'.
import * as fs from 'fs';
import * as path from 'path';

export interface ContextInfo {
  tokens: number;
  limit: number;
  model: string;
  path?: string;
}

export type ContextWindowSetting = 'auto' | '200k' | '1m';

export function encodeProjectDir(fsPath: string): string {
  return fsPath.replace(/[^a-zA-Z0-9]/g, '-');
}

export function parseUsageFromContent(
  raw: string
): { tokens: number; model: string } | null {
  const lines = raw.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (!line || line.indexOf('"usage"') === -1) {
      continue;
    }
    let obj: any;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    const usage = obj && obj.message && obj.message.usage;
    if (!usage) {
      continue;
    }
    const tokens =
      (usage.input_tokens || 0) +
      (usage.cache_read_input_tokens || 0) +
      (usage.cache_creation_input_tokens || 0);
    if (tokens > 0) {
      const model = (obj.message && obj.message.model) || 'Claude';
      return { tokens, model };
    }
  }
  return null;
}

export function detectLimit(
  setting: ContextWindowSetting,
  model: string,
  tokens: number
): number {
  if (setting === '1m') {
    return 1_000_000;
  }
  if (setting === '200k') {
    return 200_000;
  }
  if (/\[1m\]/i.test(model)) {
    return 1_000_000;
  }
  if (tokens > 200_000) {
    return 1_000_000;
  }
  return 200_000;
}

export function findActiveTranscript(
  projectsRoot: string,
  workspacePath: string | undefined
): string | null {
  const candidates: string[] = [];

  function collectJsonl(dir: string): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (e.isFile() && e.name.endsWith('.jsonl')) {
        candidates.push(path.join(dir, e.name));
      }
    }
  }

  // 1. Carpeta codificada del workspace (match case-insensitive).
  if (workspacePath) {
    const target = encodeProjectDir(workspacePath).toLowerCase();
    let dirs: fs.Dirent[] = [];
    try {
      dirs = fs.readdirSync(projectsRoot, { withFileTypes: true });
    } catch {
      dirs = [];
    }
    const match = dirs.find(
      (d) => d.isDirectory() && d.name.toLowerCase() === target
    );
    if (match) {
      collectJsonl(path.join(projectsRoot, match.name));
    }
  }

  // 2. Fallback: el .jsonl global más reciente.
  if (candidates.length === 0) {
    let dirs: fs.Dirent[] = [];
    try {
      dirs = fs.readdirSync(projectsRoot, { withFileTypes: true });
    } catch {
      return null;
    }
    for (const d of dirs) {
      if (d.isDirectory()) {
        collectJsonl(path.join(projectsRoot, d.name));
      }
    }
  }

  if (candidates.length === 0) {
    return null;
  }

  let best: string | null = null;
  let bestMtime = -Infinity;
  for (const f of candidates) {
    try {
      const m = fs.statSync(f).mtimeMs;
      if (m > bestMtime) {
        bestMtime = m;
        best = f;
      }
    } catch {
      // ignorar archivos ilegibles
    }
  }
  return best;
}

export function readContext(
  projectsRoot: string,
  workspacePath: string | undefined,
  contextWindow: ContextWindowSetting
): ContextInfo | null {
  const file = findActiveTranscript(projectsRoot, workspacePath);
  if (!file) {
    return null;
  }
  let raw: string;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
  const parsed = parseUsageFromContent(raw);
  if (!parsed) {
    return null;
  }
  const limit = detectLimit(contextWindow, parsed.model, parsed.tokens);
  return { tokens: parsed.tokens, limit, model: parsed.model, path: file };
}
