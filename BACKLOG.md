# Claude Context Bar — Backlog e ideas

Lista viva de mejoras y ajustes para iterar **sobre la marcha**, a medida que trabajamos
y vemos qué resulta más útil. Nada de esto bloquea el uso actual (v0.1.0 funcional).

## Ajustes de presentación / UX
- [x] **Color de la barra (tinte de texto).** HECHO: el texto/barra se pinta verde (<60%) /
      amarillo (60–85%) / rojo (>85%) vía `statusBarItem.color` con `charts.green/yellow/red`
      (theme-aware). Antes era gris en zona normal. Se quitaron los fondos
      `errorBackground`/`warningBackground` (el spec los pedía, pero el usuario eligió tinte
      de texto, "limpio y no invasivo").
- [ ] **Umbrales afinados para 1M.** Siguen en 60%/85% (heredados del statusline de terminal).
      En 1M, 60% = ~600K tokens, así que conviene que el amarillo/rojo arranquen más arriba.
      Idea: umbrales relativos al límite o configurables (`claudeContextBar.warnPct` / `dangerPct`).
- [ ] **Borde de color en 85% exacto.** `render.ts` usa `pct >= 85` (85% = rojo); el spec §2
      dice ">85%". Trivial: cambiar a `pct > 85` si queremos que 85% sea amarillo.
- [ ] **Formato `1M` vs `1.00M`.** `formatTokens(1_000_000)` devuelve `"1.00M"`. El §2 muestra
      `1M`. Cosmético: recortar decimales cero si se prefiere `1M`.

## Features posibles
- [ ] **Mostrar el costo `$`** de la sesión (se omitió en v1; el costo no viene de forma
      fiable en el transcript, habría que calcularlo o leerlo de otra fuente).
- [ ] **Nombre del chat activo** en el tooltip o el texto.
- [ ] **Modo "carpeta"**: sumar/mostrar todos los chats de la carpeta, además del activo.

## Performance
- [ ] **Lectura del transcript.** Hoy lee el archivo completo cada tick (~2s) y hace `split`.
      Optimizaciones: (a) saltar el re-parse si `mtimeMs` no cambió desde el último tick;
      (b) leer solo la cola del archivo (la última `usage` está cerca del final).

## Robustez / código
- [ ] **Tipado de `parseUsageFromContent`.** Usa `obj: any`; un tipo local angosto cazaría
      drift de nombres de campo en compile-time. Es solo nicety (los guards `|| 0` ya lo
      hacen runtime-safe).
- [ ] **LICENSE** ausente (warning de vsce). Agregar si en algún momento se publica.

## Notas conceptuales (para no reaprenderlas)
- **El contexto es POR CHAT, no por carpeta.** Cada `.jsonl` = un chat con su propia ventana.
  La carpeta (`~/.claude/projects/<encoded>/`) solo agrupa los chats en disco. La barra mide
  el chat **más reciente (mtime)** de la carpeta abierta.
- **`contextWindow = 1m` es display-only.** Cambia el denominador de la barra, NO agranda la
  ventana real. El tamaño real lo define el modelo (la variante `[1m]`). Nahuel siempre usa
  1M, por eso `1m` explícito es correcto y está seteado en los settings de VS Code.
- **La compactación NO ocurre a 50%.** Claude Code auto-compacta cerca del límite (bien
  arriba); el modelo no sugiere compactar a la mitad. Los colores de la barra son guía
  visual nuestra, no el trigger real. Manual: `/compact`.

## Cómo iterar (recordatorio)
1. Editar `src/` → 2. `npm run compile && npm test` → 3. `npx @vscode/vsce package` →
4. `code --install-extension claude-context-bar-0.1.0.vsix --force` → 5. recargar ventana.
