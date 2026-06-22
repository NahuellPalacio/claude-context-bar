// Localización y parsing de transcripts de Claude Code. SIN imports de 'vscode'.
import * as fs from 'fs';
import * as path from 'path';

export interface ContextInfo {
  tokens: number;
  limit: number;
  model: string;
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
