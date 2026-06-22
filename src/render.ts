// Funciones puras de presentación. SIN imports de 'vscode' para que se testee bajo Node.
import type { ContextInfo } from './transcript';

const BAR_WIDTH = 10;
const FILL = '█';
const EMPTY = '░';

export function formatTokens(n: number): string {
  if (n >= 1_000_000) {
    return (n / 1_000_000).toFixed(2) + 'M';
  }
  if (n >= 1000) {
    return Math.round(n / 1000) + 'K';
  }
  return String(n);
}

export function buildBar(pct: number, width: number = BAR_WIDTH): string {
  const filled = Math.min(width, Math.max(0, Math.round((pct / 100) * width)));
  return FILL.repeat(filled) + EMPTY.repeat(Math.max(0, width - filled));
}

export function prettyModel(id: string): string {
  const map: Record<string, string> = {
    'claude-opus-4-8': 'Opus 4.8',
    'claude-sonnet-4-6': 'Sonnet 4.6',
    'claude-haiku-4-5': 'Haiku 4.5',
    'claude-fable-5': 'Fable 5',
  };
  const base = id.replace(/\[.*\]$/, '');
  return map[base] || id || 'Claude';
}

export interface RenderResult {
  text: string;
  level: 'normal' | 'warning' | 'error' | 'none';
  tooltip: string;
}

export function render(ctx: ContextInfo | null): RenderResult {
  if (!ctx) {
    return {
      text: '$(pulse) contexto: —',
      level: 'none',
      tooltip: 'Claude Context Bar: no se encontró una sesión activa de Claude Code.',
    };
  }
  const pct = Math.min(100, (ctx.tokens / ctx.limit) * 100);
  const bar = buildBar(pct);
  const level: RenderResult['level'] =
    pct >= 85 ? 'error' : pct >= 60 ? 'warning' : 'normal';
  const text =
    `$(pulse) ${prettyModel(ctx.model)}  ${bar} ${pct.toFixed(0)}% · ` +
    `${formatTokens(ctx.tokens)}/${formatTokens(ctx.limit)}`;
  let tooltip =
    'Claude Code — uso de contexto\n' +
    `Modelo: ${prettyModel(ctx.model)} (${ctx.model})\n` +
    `Tokens: ${ctx.tokens.toLocaleString('en-US')} / ${ctx.limit.toLocaleString('en-US')} (${pct.toFixed(1)}%)`;
  if (ctx.path) {
    tooltip += `\nTranscript: ${ctx.path}`;
  }
  return { text, level, tooltip };
}
