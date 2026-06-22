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
