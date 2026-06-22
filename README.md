# Claude Context Bar

Extensión de VS Code que muestra el uso de contexto/tokens de la sesión activa de
Claude Code en la barra de estado nativa. Lee el transcript más reciente en
`~/.claude/projects/<proyecto>/*.jsonl` (solo lectura) y dibuja una barra coloreada.

## Configuración
- `claudeContextBar.refreshIntervalMs` (default 2000)
- `claudeContextBar.contextWindow`: `auto` | `200k` | `1m` (default `auto`)
