# Claude Context Bar — Diseño

**Fecha:** 2026-06-21
**Estado:** Aprobado (diseño) — pendiente revisión de spec
**Autor:** Nahuel + Claude

## 1. Problema

Existe un statusline de Claude Code (`~/.claude/statusline-context.js`, tipo `command`)
que dibuja una barra de uso de contexto/tokens. Funciona y está integrado en
`settings.json`, pero **solo renderiza en la terminal (CLI)** al pie del panel de la
terminal. El usuario trabaja en VS Code usando **los dos modos** —el panel de la
extensión de Claude Code **y** la terminal integrada— y necesita ver la barra de
contexto **siempre**, a nivel de la ventana de VS Code, sin importar el modo ni si la
terminal está enfocada.

## 2. Objetivo

Una mini-extensión de VS Code que muestre un ítem en la **barra de estado nativa de
VS Code** con el uso de contexto de la sesión activa de Claude Code, visible en todo
momento.

Formato objetivo del ítem:

```
$(pulse) Opus 4.8  ████░░░░░░ 4% · 44K/1M
```

Color según ocupación (igual que el statusline actual):
- Verde  `< 60%`
- Amarillo `60–85%`
- Rojo  `> 85%`

## 3. Alcance

### Incluye
- Extensión propia instalada vía `.vsix` local (el usuario confirmó que puede instalar VSIX sin restricciones).
- Ítem en la status bar nativa (`vscode.window.createStatusBarItem`), alineado a la izquierda.
- Localización automática del transcript de la sesión activa.
- Cálculo de tokens y límite reusando la lógica de `statusline-context.js`.
- Refresco periódico (timer, default 2s).
- Tooltip con el detalle (tokens exactos, límite, ruta del transcript).

### NO incluye (YAGNI)
- **Costo `$`**: el costo venía del JSON de sesión (`cost.total_cost_usd`) que recibía el
  statusline por stdin; no está disponible de forma fiable en el transcript. Se omite en
  v1. Se puede agregar después.
- No reemplaza ni modifica el statusline de terminal existente.
- No toca `settings.json` del usuario.
- No envía datos a ningún lado: todo local, solo lectura de archivos.

## 4. Arquitectura

Proyecto en `c:\Work\claude-context-bar\`.

```
claude-context-bar/
  package.json        → manifest de la extensión (activationEvents: onStartupFinished)
  tsconfig.json
  .vscodeignore
  src/
    extension.ts      → activate()/deactivate(): crea StatusBarItem y arranca el timer
    transcript.ts     → localizar el .jsonl activo + parsear tokens y límite
    render.ts         → arma el texto de la barra y resuelve el color
  out/                → salida compilada (gitignored)
```

Unidades con una sola responsabilidad y bordes claros:

- **`transcript.ts`** — entrada: ruta del workspace (string, opcional). Salida:
  `{ tokens: number, limit: number, model: string } | null`. No sabe nada de VS Code UI.
- **`render.ts`** — entrada: el objeto de arriba (o `null`). Salida:
  `{ text: string, colorThemeKey: string | undefined, tooltip: string }`. Pura, testeable.
- **`extension.ts`** — pega ambas a la API de VS Code y maneja el ciclo de vida.

## 5. Flujo de datos

1. `activate()` crea el `StatusBarItem`, lo muestra y arranca un `setInterval`
   (intervalo configurable, default 2000 ms).
2. En cada tick:
   a. `transcript.ts` resuelve la carpeta de proyecto de Claude Code para el workspace
      actual y encuentra el `.jsonl` más reciente.
   b. Parsea el último `usage` y calcula tokens y límite.
   c. `render.ts` convierte eso en `{text, color, tooltip}`.
   d. `extension.ts` actualiza el `StatusBarItem`.
3. `deactivate()` limpia el intervalo y descarta el ítem.

### 5.1 Localización del transcript (parte nueva)

El statusline actual **recibe** `transcript_path` por stdin. La extensión no, así que lo
busca sola:

1. Toma `vscode.workspace.workspaceFolders[0].uri.fsPath` (ej. `c:\Work`).
2. Lo convierte al nombre de carpeta de Claude Code con:
   `path.replace(/[^a-zA-Z0-9]/g, '-')` → `c--Work`.
   - **Importante:** la codificación **preserva la mayúscula** del drive. Observado en
     disco: `c:\Work` → `c--Work` (c minúscula) y `C:\Users\...` → `C--Users-...`
     (C mayúscula). VS Code puede reportar el drive en distinta caja, por lo que el
     match del nombre de carpeta debe ser **case-insensitive**.
3. Busca en `~/.claude/projects/<encoded>/` los archivos `*.jsonl` directos (no recursivo,
   se ignoran subcarpetas `subagents/`, `tool-results/`, `memory/`) y toma el de
   `mtime` más reciente = sesión activa.
4. **Fallback:** si la carpeta no existe o no tiene `.jsonl`, escanea
   `~/.claude/projects/*/*.jsonl` y toma el `.jsonl` global más reciente (cubre rutas con
   codificación inesperada o multi-root workspaces).
5. La home se resuelve con `os.homedir()`.

### 5.2 Cálculo de tokens y límite (reusado de `statusline-context.js`)

- **Tokens (ocupación de contexto):** leer el archivo, recorrer las líneas de atrás hacia
  adelante, primer JSON parseable con `message.usage`, devolver
  `input_tokens + cache_read_input_tokens + cache_creation_input_tokens` si es `> 0`.
- **Límite:** si el `model.id` del transcript incluye `1m`/`[1m]` → `1_000_000`;
  si los tokens superan `200_000` → `1_000_000`; si no → `200_000`.
- **Modelo:** tomar `display_name` o `id` desde las líneas del transcript (mismas líneas
  que traen `usage`); si no hay, usar `"Claude"`.
- **Formato de números:** `>= 1M` → `X.XXM`; `>= 1K` → `XK` (redondeado); si no, el número.

### 5.3 Render

- Barra unicode de 10 chars: `█` (lleno) + `░` (vacío), igual que el script.
- `text`: `$(pulse) <modelo>  <barra> <pct>% · <tokens>/<limit>`.
- **Color:** la status bar de VS Code no admite ANSI; se usa
  `statusBarItem.color` / `backgroundColor` con `vscode.ThemeColor`. Umbrales:
  - `>= 85%` → `statusBarError.background` (rojo) + texto claro.
  - `>= 60%` → `statusBarWarning.background` (amarillo).
  - `< 60%`  → color por defecto del tema (sin background especial).
  - Nota: VS Code solo soporta de forma oficial los ThemeColor
    `statusBarItem.errorBackground` y `statusBarItem.warningBackground` para fondos de
    ítems. El verde "sin background" es el estado normal. Si se quiere verde explícito se
    usará `statusBarItem.color` con un color de tema verdoso; a validar visualmente en
    implementación.
- **Sin datos** (no se encontró transcript o `usage`): texto tenue
  `$(pulse) contexto: —` sin background.
- `tooltip`: multilínea con modelo, tokens exactos, límite, % y ruta del `.jsonl`.

## 6. Configuración (mínima)

`contributes.configuration`:
- `claudeContextBar.refreshIntervalMs` (number, default `2000`): cada cuánto refresca.
- `claudeContextBar.contextWindow` (`auto` | `200k` | `1m`, default `auto`): tamaño de la
  ventana de contexto. **Descubierto en planificación:** el transcript guarda
  `message.model` como `claude-opus-4-8` (sin `[1m]`), así que por debajo de 200K no se
  puede distinguir 200K de 1M. En `auto` se usa la heurística del statusline
  (`>200K → 1M`, si no `200K`); con `1m`/`200k` se fuerza. El usuario corre sesiones de
  1M, por lo que probablemente use `1m`.

Nada más en v1.

## 7. Manejo de errores

- Cualquier excepción al leer/parsear archivos se traga y se muestra el estado
  "contexto: —" (nunca rompe ni spamea notificaciones).
- Si no hay workspace abierto, usa el fallback global (5.1.4).
- El timer nunca lanza sin try/catch interno.

## 8. Testing

- **`transcript.ts`** y **`render.ts`** son puras (sin API de VS Code) → tests unitarios
  con fixtures de `.jsonl` de ejemplo:
  - transcript con `usage` válido en la última línea.
  - transcript con `usage` en una línea intermedia (verificar recorrido inverso).
  - transcript sin `usage` → `null`.
  - codificación de ruta: `c:\Work` → `c--Work`; match case-insensitive.
  - límite: `[1m]` → 1M; `>200k` → 1M; chico → 200K.
  - render: umbrales de color y formato de números.
- Verificación manual: instalar el `.vsix`, abrir VS Code en `c:\Work`, tener una sesión
  de Claude Code activa y confirmar que la barra muestra el % real y cambia de color.

## 9. Build e instalación

1. `npm install` (deps: `typescript`, `@types/vscode`, `@types/node`, `@vscode/vsce`).
2. Compilar (`tsc`) a `out/`.
3. `vsce package` → genera `claude-context-bar-X.Y.Z.vsix`.
4. `code --install-extension claude-context-bar-X.Y.Z.vsix`.
5. Recargar la ventana de VS Code.
6. Actualizaciones: recompilar, re-empaquetar, reinstalar el `.vsix`.

## 10. Decisiones registradas

- **Opción elegida:** extensión propia con StatusBarItem nativo (vs. solo terminal, vs.
  extensión genérica de terceros). Es la única que cumple "siempre visible en los dos
  modos" y reusa la lógica existente.
- **Sin costo en v1** (YAGNI).
- **Ubicación del proyecto:** `c:\Work\claude-context-bar\`.
