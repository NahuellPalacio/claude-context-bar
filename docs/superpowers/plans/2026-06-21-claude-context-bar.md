# Claude Context Bar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una extensión de VS Code que muestra el uso de contexto/tokens de la sesión activa de Claude Code en la barra de estado nativa.

**Architecture:** Dos módulos puros sin dependencia de VS Code (`transcript.ts` para localizar/parsear el `.jsonl`, `render.ts` para armar texto/color), pegados por un `extension.ts` delgado que crea un `StatusBarItem` y lo refresca con un timer. Los módulos puros se testean con el test runner nativo de Node.

**Tech Stack:** TypeScript 5 (strict), VS Code Extension API (`^1.85.0`), Node `node:test`, `@vscode/vsce` para empaquetar.

## Global Constraints

- Engine: `"engines": { "vscode": "^1.85.0" }`. Verbatim.
- `transcript.ts` y `render.ts` **NO** importan `vscode` (deben correr bajo Node puro para los tests).
- Sin dependencias de runtime: solo `devDependencies`.
- TypeScript en modo `strict`.
- Todo es local y de **solo lectura**: nunca escribe ni envía datos fuera.
- Codificación de ruta de proyecto: `path.replace(/[^a-zA-Z0-9]/g, '-')`, **preserva mayúsculas**; el match de carpeta es **case-insensitive**.
- El timer nunca lanza excepciones hacia afuera (todo dentro de try/catch).

---

## File Structure

```
c:\Work\claude-context-bar\
  package.json          → manifest + scripts + config contribuida
  tsconfig.json         → compila src/ -> out/ (strict, commonjs)
  .vscodeignore         → qué NO va al .vsix
  README.md             → descripción mínima (vsce la pide)
  .gitignore            → (ya existe)
  src/
    transcript.ts       → encodeProjectDir, parseUsageFromContent, detectLimit, findActiveTranscript, readContext
    render.ts           → formatTokens, buildBar, prettyModel, render
    extension.ts        → activate/deactivate, StatusBarItem, timer (importa vscode)
    transcript.test.ts  → tests de transcript.ts (node:test)
    render.test.ts      → tests de render.ts (node:test)
  out/                  → compilado (gitignored)
```

---

### Task 1: Scaffold del proyecto y pipeline de build

**Files:**
- Create: `c:\Work\claude-context-bar\package.json`
- Create: `c:\Work\claude-context-bar\tsconfig.json`
- Create: `c:\Work\claude-context-bar\.vscodeignore`
- Create: `c:\Work\claude-context-bar\README.md`
- Create: `c:\Work\claude-context-bar\src\extension.ts` (mínimo, ítem estático)

**Interfaces:**
- Produces: scripts npm `compile` (`tsc -p ./`) y `test` (`node --test out/transcript.test.js out/render.test.js`); un `activate()`/`deactivate()` exportados.

- [ ] **Step 1: Crear `package.json`**

```json
{
  "name": "claude-context-bar",
  "displayName": "Claude Context Bar",
  "description": "Muestra el uso de contexto/tokens de Claude Code en la barra de estado de VS Code.",
  "version": "0.1.0",
  "publisher": "nahuel",
  "engines": { "vscode": "^1.85.0" },
  "categories": ["Other"],
  "activationEvents": ["onStartupFinished"],
  "main": "./out/extension.js",
  "repository": { "type": "git", "url": "local" },
  "contributes": {
    "configuration": {
      "title": "Claude Context Bar",
      "properties": {
        "claudeContextBar.refreshIntervalMs": {
          "type": "number",
          "default": 2000,
          "minimum": 500,
          "description": "Cada cuántos ms se refresca la barra de contexto."
        },
        "claudeContextBar.contextWindow": {
          "type": "string",
          "enum": ["auto", "200k", "1m"],
          "default": "auto",
          "description": "Tamaño de la ventana de contexto. 'auto' lo deduce por la cantidad de tokens; poné '1m' si usás sesiones de 1M."
        }
      }
    }
  },
  "scripts": {
    "compile": "tsc -p ./",
    "watch": "tsc -watch -p ./",
    "test": "node --test out/transcript.test.js out/render.test.js"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "@types/vscode": "^1.85.0",
    "typescript": "^5.4.0",
    "@vscode/vsce": "^2.24.0"
  }
}
```

- [ ] **Step 2: Crear `tsconfig.json`**

```json
{
  "compilerOptions": {
    "module": "commonjs",
    "target": "ES2021",
    "outDir": "out",
    "rootDir": "src",
    "lib": ["ES2021"],
    "sourceMap": true,
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src/**/*.ts"],
  "exclude": ["node_modules", "out"]
}
```

- [ ] **Step 3: Crear `.vscodeignore`**

```
.vscode/**
src/**
out/**/*.test.js
out/**/*.map
**/tsconfig.json
**/.gitignore
docs/**
node_modules/**
.git/**
```

- [ ] **Step 4: Crear `README.md`**

```markdown
# Claude Context Bar

Extensión de VS Code que muestra el uso de contexto/tokens de la sesión activa de
Claude Code en la barra de estado nativa. Lee el transcript más reciente en
`~/.claude/projects/<proyecto>/*.jsonl` (solo lectura) y dibuja una barra coloreada.

## Configuración
- `claudeContextBar.refreshIntervalMs` (default 2000)
- `claudeContextBar.contextWindow`: `auto` | `200k` | `1m` (default `auto`)
```

- [ ] **Step 5: Crear `src/extension.ts` mínimo (ítem estático)**

```typescript
import * as vscode from 'vscode';

let item: vscode.StatusBarItem;

export function activate(context: vscode.ExtensionContext): void {
  item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  item.text = '$(pulse) Claude Context Bar';
  item.show();
  context.subscriptions.push(item);
}

export function deactivate(): void {
  // nada por ahora
}
```

- [ ] **Step 6: Instalar dependencias**

Run: `cd /c/Work/claude-context-bar && npm install`
Expected: crea `node_modules/` sin errores.

- [ ] **Step 7: Compilar para verificar el pipeline**

Run: `cd /c/Work/claude-context-bar && npm run compile`
Expected: crea `out/extension.js` sin errores de TypeScript.

- [ ] **Step 8: Commit**

```bash
cd /c/Work/claude-context-bar
git add package.json tsconfig.json .vscodeignore README.md src/extension.ts
git commit -m "chore: scaffold VS Code extension + build pipeline"
```

---

### Task 2: `render.ts` — funciones puras de presentación (TDD)

**Files:**
- Create: `c:\Work\claude-context-bar\src\render.ts`
- Test: `c:\Work\claude-context-bar\src\render.test.ts`

**Interfaces:**
- Consumes: `ContextInfo` desde `./transcript` (definido en Task 3; usar `import type`). Forma: `{ tokens: number; limit: number; model: string }`.
- Produces:
  - `formatTokens(n: number): string`
  - `buildBar(pct: number, width?: number): string`
  - `prettyModel(id: string): string`
  - `render(ctx: ContextInfo | null): RenderResult` con `RenderResult = { text: string; level: 'normal' | 'warning' | 'error' | 'none'; tooltip: string }`

- [ ] **Step 1: Escribir el test que falla (`src/render.test.ts`)**

```typescript
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatTokens, buildBar, prettyModel, render } from './render';

const FILL = '█';
const EMPTY = '░';

test('formatTokens', () => {
  assert.equal(formatTokens(44000), '44K');
  assert.equal(formatTokens(1_000_000), '1.00M');
  assert.equal(formatTokens(1_234_567), '1.23M');
  assert.equal(formatTokens(500), '500');
});

test('buildBar fills proportionally', () => {
  assert.equal(buildBar(0), EMPTY.repeat(10));
  assert.equal(buildBar(100), FILL.repeat(10));
  assert.equal(buildBar(50).length, 10);
  assert.equal(buildBar(50).split(FILL).length - 1, 5);
});

test('prettyModel maps known ids and strips suffix', () => {
  assert.equal(prettyModel('claude-opus-4-8'), 'Opus 4.8');
  assert.equal(prettyModel('claude-opus-4-8[1m]'), 'Opus 4.8');
  assert.equal(prettyModel('algo-desconocido'), 'algo-desconocido');
});

test('render null -> placeholder', () => {
  const r = render(null);
  assert.equal(r.level, 'none');
  assert.match(r.text, /contexto/);
});

test('render computes pct and level', () => {
  const ok = render({ tokens: 100000, limit: 200000, model: 'claude-opus-4-8' });
  assert.match(ok.text, /50%/);
  assert.equal(ok.level, 'normal');
  assert.equal(render({ tokens: 190000, limit: 200000, model: 'claude-opus-4-8' }).level, 'error');
  assert.equal(render({ tokens: 140000, limit: 200000, model: 'claude-opus-4-8' }).level, 'warning');
});
```

- [ ] **Step 2: Correr el test y verificar que falla**

Run: `cd /c/Work/claude-context-bar && npm run compile && npm test`
Expected: FALLA en compilación / "Cannot find module './render'".

- [ ] **Step 3: Implementar `src/render.ts`**

```typescript
// Funciones puras de presentación. SIN imports de 'vscode' para que se testee bajo Node.
import type { ContextInfo } from './transcript';

const BAR_WIDTH = 10;
const FILL = '█'; // █
const EMPTY = '░'; // ░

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
  const tooltip =
    'Claude Code — uso de contexto\n' +
    `Modelo: ${prettyModel(ctx.model)} (${ctx.model})\n` +
    `Tokens: ${ctx.tokens.toLocaleString('en-US')} / ${ctx.limit.toLocaleString('en-US')} (${pct.toFixed(1)}%)`;
  return { text, level, tooltip };
}
```

Nota: este archivo importa `ContextInfo` de `./transcript`, que se crea en Task 3. Para
compilar/correr los tests de render de forma aislada, Task 3 debe estar hecho **o** se
compila todo junto. El orden recomendado es Task 3 antes que correr el test de Task 2;
si se ejecuta en orden, agregá temporalmente la interfaz o hacé Task 3 primero. (El plan
asume ejecución secuencial completa antes del commit de Task 2.)

- [ ] **Step 4: Correr los tests y verificar que pasan**

Run: `cd /c/Work/claude-context-bar && npm run compile && npm test`
Expected: PASS de los tests de render (requiere `transcript.ts` de Task 3 presente).

- [ ] **Step 5: Commit**

```bash
cd /c/Work/claude-context-bar
git add src/render.ts src/render.test.ts
git commit -m "feat: pure render module (bar, format, level)"
```

---

### Task 3: `transcript.ts` — parsing puro (TDD)

**Files:**
- Create: `c:\Work\claude-context-bar\src\transcript.ts`
- Test: `c:\Work\claude-context-bar\src\transcript.test.ts`

**Interfaces:**
- Produces:
  - `interface ContextInfo { tokens: number; limit: number; model: string }`
  - `type ContextWindowSetting = 'auto' | '200k' | '1m'`
  - `encodeProjectDir(fsPath: string): string`
  - `parseUsageFromContent(raw: string): { tokens: number; model: string } | null`
  - `detectLimit(setting: ContextWindowSetting, model: string, tokens: number): number`
  - (Task 4 agrega `findActiveTranscript` y `readContext` al mismo archivo)

- [ ] **Step 1: Escribir el test que falla (`src/transcript.test.ts`) — parte parsing**

```typescript
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeProjectDir, parseUsageFromContent, detectLimit } from './transcript';

test('encodeProjectDir replaces non-alphanumerics, preserves case', () => {
  assert.equal(encodeProjectDir('c:\\Work'), 'c--Work');
  assert.equal(
    encodeProjectDir('C:\\Users\\x\\Documents\\Sumarios-code'),
    'C--Users-x-Documents-Sumarios-code'
  );
});

test('parseUsageFromContent picks last usage line and sums tokens', () => {
  const lines = [
    JSON.stringify({ message: { model: 'claude-opus-4-8', usage: { input_tokens: 1, cache_read_input_tokens: 10, cache_creation_input_tokens: 100 } } }),
    'no es json',
    JSON.stringify({ message: { model: 'claude-opus-4-8', usage: { input_tokens: 2, cache_read_input_tokens: 20000, cache_creation_input_tokens: 2000 } } }),
  ].join('\n');
  assert.deepEqual(parseUsageFromContent(lines), { tokens: 22002, model: 'claude-opus-4-8' });
});

test('parseUsageFromContent returns null when no usage', () => {
  assert.equal(parseUsageFromContent('{"foo":1}\n{"bar":2}'), null);
});

test('detectLimit honors setting and auto heuristics', () => {
  assert.equal(detectLimit('1m', 'claude-opus-4-8', 5), 1_000_000);
  assert.equal(detectLimit('200k', 'claude-opus-4-8[1m]', 999999), 200_000);
  assert.equal(detectLimit('auto', 'claude-opus-4-8[1m]', 5), 1_000_000);
  assert.equal(detectLimit('auto', 'claude-opus-4-8', 250000), 1_000_000);
  assert.equal(detectLimit('auto', 'claude-opus-4-8', 50000), 200_000);
});
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `cd /c/Work/claude-context-bar && npm run compile && npm test`
Expected: FALLA "Cannot find module './transcript'".

- [ ] **Step 3: Implementar `src/transcript.ts` (parsing)**

```typescript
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
```

- [ ] **Step 4: Correr y verificar que pasa**

Run: `cd /c/Work/claude-context-bar && npm run compile && npm test`
Expected: PASS (parsing + render de Task 2).

- [ ] **Step 5: Commit**

```bash
cd /c/Work/claude-context-bar
git add src/transcript.ts src/transcript.test.ts
git commit -m "feat: transcript parsing (encode dir, usage, limit)"
```

---

### Task 4: `transcript.ts` — descubrimiento de archivos (TDD)

**Files:**
- Modify: `c:\Work\claude-context-bar\src\transcript.ts` (agregar funciones)
- Modify: `c:\Work\claude-context-bar\src\transcript.test.ts` (agregar tests)

**Interfaces:**
- Consumes: `encodeProjectDir`, `parseUsageFromContent`, `detectLimit` (Task 3).
- Produces:
  - `findActiveTranscript(projectsRoot: string, workspacePath: string | undefined): string | null`
  - `readContext(projectsRoot: string, workspacePath: string | undefined, contextWindow: ContextWindowSetting): ContextInfo | null`

- [ ] **Step 1: Agregar el test que falla (al final de `src/transcript.test.ts`)**

```typescript
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { findActiveTranscript, readContext } from './transcript';

test('findActiveTranscript matches workspace dir (case-insensitive) and picks newest', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ccb-'));
  const projDir = path.join(root, 'c--Work');
  fs.mkdirSync(projDir);
  const older = path.join(projDir, 'old.jsonl');
  const newer = path.join(projDir, 'new.jsonl');
  fs.writeFileSync(older, JSON.stringify({ message: { model: 'claude-opus-4-8', usage: { input_tokens: 1, cache_read_input_tokens: 1, cache_creation_input_tokens: 1 } } }));
  fs.writeFileSync(newer, JSON.stringify({ message: { model: 'claude-opus-4-8', usage: { input_tokens: 10, cache_read_input_tokens: 30000, cache_creation_input_tokens: 4000 } } }));
  const future = new Date(Date.now() + 10000);
  fs.utimesSync(newer, future, future);

  const found = findActiveTranscript(root, 'c:\\Work');
  assert.equal(found && path.basename(found), 'new.jsonl');

  const ctx = readContext(root, 'c:\\Work', 'auto');
  assert.deepEqual(ctx, { tokens: 34010, model: 'claude-opus-4-8', limit: 200000 });
});

test('findActiveTranscript falls back to global newest when no workspace match', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ccb-'));
  const other = path.join(root, 'C--Users-x-Documents-Foo');
  fs.mkdirSync(other);
  const f = path.join(other, 's.jsonl');
  fs.writeFileSync(f, JSON.stringify({ message: { model: 'claude-opus-4-8', usage: { input_tokens: 5, cache_read_input_tokens: 5, cache_creation_input_tokens: 5 } } }));
  const found = findActiveTranscript(root, 'c:\\NoExiste');
  assert.equal(found && path.basename(found), 's.jsonl');
});

test('readContext returns null when projectsRoot missing', () => {
  assert.equal(readContext(path.join(os.tmpdir(), 'no-existe-ccb-xyz'), 'c:\\Work', 'auto'), null);
});
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `cd /c/Work/claude-context-bar && npm run compile && npm test`
Expected: FALLA "findActiveTranscript is not a function" / error de compilación.

- [ ] **Step 3: Agregar implementación a `src/transcript.ts`**

```typescript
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
  return { tokens: parsed.tokens, limit, model: parsed.model };
}
```

- [ ] **Step 4: Correr y verificar que pasa**

Run: `cd /c/Work/claude-context-bar && npm run compile && npm test`
Expected: PASS de todos los tests.

- [ ] **Step 5: Commit**

```bash
cd /c/Work/claude-context-bar
git add src/transcript.ts src/transcript.test.ts
git commit -m "feat: transcript discovery + readContext"
```

---

### Task 5: Conectar todo en `extension.ts`

**Files:**
- Modify: `c:\Work\claude-context-bar\src\extension.ts` (reemplazo completo)

**Interfaces:**
- Consumes: `readContext`, `ContextWindowSetting` de `./transcript`; `render` de `./render`.
- Produces: `activate(context)` / `deactivate()` que actualizan el `StatusBarItem` con timer.

- [ ] **Step 1: Reemplazar `src/extension.ts` por la versión completa**

```typescript
import * as vscode from 'vscode';
import * as os from 'os';
import * as path from 'path';
import { readContext, ContextWindowSetting } from './transcript';
import { render } from './render';

let item: vscode.StatusBarItem;
let timer: NodeJS.Timeout | undefined;

function projectsRoot(): string {
  return path.join(os.homedir(), '.claude', 'projects');
}

function currentWorkspacePath(): string | undefined {
  const folders = vscode.workspace.workspaceFolders;
  return folders && folders.length > 0 ? folders[0].uri.fsPath : undefined;
}

function refresh(): void {
  try {
    const cfg = vscode.workspace.getConfiguration('claudeContextBar');
    const cw = cfg.get<ContextWindowSetting>('contextWindow', 'auto');
    const ctx = readContext(projectsRoot(), currentWorkspacePath(), cw);
    const r = render(ctx);
    item.text = r.text;
    item.tooltip = r.tooltip;
    if (r.level === 'error') {
      item.backgroundColor = new vscode.ThemeColor('statusBarItem.errorBackground');
    } else if (r.level === 'warning') {
      item.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
    } else {
      item.backgroundColor = undefined;
    }
  } catch {
    // El timer nunca debe lanzar.
  }
}

function startTimer(): void {
  if (timer) {
    clearInterval(timer);
  }
  const cfg = vscode.workspace.getConfiguration('claudeContextBar');
  const interval = Math.max(500, cfg.get<number>('refreshIntervalMs', 2000));
  timer = setInterval(refresh, interval);
}

export function activate(context: vscode.ExtensionContext): void {
  item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  item.show();
  context.subscriptions.push(item);

  refresh();
  startTimer();

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('claudeContextBar')) {
        startTimer();
        refresh();
      }
    })
  );
}

export function deactivate(): void {
  if (timer) {
    clearInterval(timer);
    timer = undefined;
  }
}
```

- [ ] **Step 2: Compilar y correr tests (regresión)**

Run: `cd /c/Work/claude-context-bar && npm run compile && npm test`
Expected: compila sin errores; todos los tests PASS.

- [ ] **Step 3: Commit**

```bash
cd /c/Work/claude-context-bar
git add src/extension.ts
git commit -m "feat: wire status bar item to context reader with refresh timer"
```

---

### Task 6: Empaquetar, instalar y verificación manual end-to-end

**Files:**
- (ninguno nuevo; produce el `.vsix`)

**Interfaces:**
- Consumes: todo lo anterior.
- Produces: `claude-context-bar-0.1.0.vsix` instalado en VS Code.

- [ ] **Step 1: Empaquetar el `.vsix`**

Run: `cd /c/Work/claude-context-bar && npx @vscode/vsce package`
Expected: genera `claude-context-bar-0.1.0.vsix`. Puede emitir warnings (LICENSE/repository) — son aceptables. Si pidiera confirmación interactiva por `repository`, re-correr con `npx @vscode/vsce package --allow-missing-repository` (según versión de vsce).

- [ ] **Step 2: Instalar la extensión**

Run: `code --install-extension /c/Work/claude-context-bar/claude-context-bar-0.1.0.vsix`
Expected: "Extension 'claude-context-bar-0.1.0.vsix' was successfully installed."
Alternativa si `code` no está en PATH: en VS Code, paleta de comandos → "Extensions: Install from VSIX..." → elegir el archivo.

- [ ] **Step 3: Recargar VS Code y verificar visualmente**

Acción manual:
1. Paleta de comandos → "Developer: Reload Window".
2. Con una sesión de Claude Code **activa** en `c:\Work` (panel o terminal), mirar la barra de estado (abajo a la izquierda).
3. Confirmar que muestra algo como `Opus 4.8  ████░░░░░░ NN% · NNK/...`.
4. Si usás 1M: setear `claudeContextBar.contextWindow` = `1m` en Settings y confirmar que el límite pasa a `1.00M` y el % se recalcula.
5. Dejar correr la sesión y confirmar que el % se actualiza solo (cada ~2s).

Expected: la barra aparece y refleja el uso real; cambia de color al subir el %.

- [ ] **Step 4: Verificación de no-regresión de unidad**

Run: `cd /c/Work/claude-context-bar && npm test`
Expected: todos los tests PASS.

- [ ] **Step 5: Commit final (lockfile / ajustes menores si los hubo)**

```bash
cd /c/Work/claude-context-bar
git add -A
git commit -m "chore: package v0.1.0 and finalize"
```

(Si no quedó nada por commitear, omitir este paso.)

---

## Self-Review (completado por el autor del plan)

**1. Spec coverage:**
- Status bar nativo siempre visible → Task 5 (StatusBarItem + timer) ✔
- Localización del transcript (encode + case-insensitive + fallback) → Tasks 3/4 ✔
- Cálculo de tokens/límite reusado → Task 3 ✔
- Barra unicode + color por umbral → Task 2 (render) + Task 5 (ThemeColor) ✔
- Tooltip → Task 2 ✔
- Config `refreshIntervalMs` → Task 1 + Task 5 ✔
- Config `contextWindow` (descubierto en planning: el transcript no expone `[1m]` de forma fiable) → Task 1 + Tasks 3/5 ✔ (refinamiento sobre el spec; ver nota)
- Sin costo en v1 (YAGNI) ✔
- Build/instalación vía vsix → Task 6 ✔
- Tests unitarios de módulos puros → Tasks 2/3/4 ✔

**2. Placeholder scan:** Sin TBD/TODO. Todo paso con código tiene el código real.

**3. Type consistency:** `ContextInfo` definido en `transcript.ts` (Task 3) y consumido por `render.ts` (Task 2, vía `import type`) y `extension.ts` (Task 5). `ContextWindowSetting` consistente entre `transcript.ts` y `extension.ts`. Firmas de `readContext`/`findActiveTranscript`/`render` coinciden entre tasks.

**Nota de refinamiento sobre el spec:** durante la planificación se descubrió que el
transcript guarda `message.model` como `claude-opus-4-8` (sin `[1m]`), por lo que no se
puede distinguir 200K vs 1M por debajo de 200K. Se agregó la config `contextWindow`
(`auto`/`200k`/`1m`). El spec se actualizó en consecuencia (sección 6).
