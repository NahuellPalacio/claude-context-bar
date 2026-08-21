# Claude Context Bar

Extensión de VS Code que muestra el uso de contexto/tokens de la sesión activa de
Claude Code en la barra de estado nativa.

```
⚡ Opus 4.8  ████░░░░░░ 38% · 76K/200K
```

Lee (solo lectura) el transcript más reciente del proyecto actual en
`~/.claude/projects/<proyecto>/*.jsonl` y dibuja una barra coloreada:

| Uso | Color |
|-----|-------|
| < 60 % | verde |
| 60–84 % | amarillo |
| ≥ 85 % | rojo |

El tooltip muestra el modelo, los tokens exactos y la ruta del transcript.

## Instalación

### Opción A — instalar el `.vsix` incluido (rápido)

El repo trae el instalador ya compilado:

```bash
git clone https://github.com/NahuellPalacio/claude-context-bar.git
cd claude-context-bar
code --install-extension claude-context-bar-0.1.0.vsix
```

Después recargá VS Code (`Ctrl+Shift+P` → *Developer: Reload Window*).

### Opción B — compilar desde el fuente

```bash
npm install
npm run compile
npm test          # 13 tests
npm run package   # genera claude-context-bar-<version>.vsix
code --install-extension claude-context-bar-0.1.0.vsix
```

> El `.vsix` versionado se regenera con `npm run package` cuando cambia el código.
> Si tocás `src/`, volvé a empaquetar antes de commitear.

## Configuración

| Setting | Default | Descripción |
|---------|---------|-------------|
| `claudeContextBar.refreshIntervalMs` | `2000` | Cada cuántos ms se refresca la barra (mínimo 500). |
| `claudeContextBar.contextWindow` | `auto` | `auto` \| `200k` \| `1m`. `auto` deduce el tamaño por la cantidad de tokens; poné `1m` si usás sesiones de 1M. |

## Desarrollo

- `npm run watch` — compilación incremental.
- `F5` en VS Code — abre una ventana de Extension Development Host.
- La lógica de presentación (`src/render.ts`) y la lectura de transcripts
  (`src/transcript.ts`) son puras y se testean con `node --test`, sin depender
  del runtime de VS Code.

## Licencia

MIT — ver [LICENSE](LICENSE).
