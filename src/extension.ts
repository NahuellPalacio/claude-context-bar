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
    // Tinte del texto por nivel de uso. VS Code no permite fondos arbitrarios
    // en la status bar, pero sí cualquier color de texto (charts.* es theme-aware).
    if (r.level === 'error') {
      item.color = new vscode.ThemeColor('charts.red');
    } else if (r.level === 'warning') {
      item.color = new vscode.ThemeColor('charts.yellow');
    } else if (r.level === 'normal') {
      item.color = new vscode.ThemeColor('charts.green');
    } else {
      item.color = undefined;
    }
    item.backgroundColor = undefined;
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
