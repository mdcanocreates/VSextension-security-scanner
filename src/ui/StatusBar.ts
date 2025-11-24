import * as vscode from 'vscode';

export class StatusBar {
    private statusBarItem: vscode.StatusBarItem;

    constructor() {
        this.statusBarItem = vscode.window.createStatusBarItem(
            vscode.StatusBarAlignment.Right,
            100
        );
        this.statusBarItem.command = 'extensionScanner.showReport';
    }

    show(text: string) {
        this.statusBarItem.text = `$(shield) ${text}`;
        this.statusBarItem.show();
    }

    showWarning(text: string) {
        this.statusBarItem.text = `$(warning) ${text}`;
        this.statusBarItem.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
        this.statusBarItem.show();
    }

    showSuccess(text: string) {
        this.statusBarItem.text = `$(check) ${text}`;
        this.statusBarItem.backgroundColor = undefined;
        this.statusBarItem.show();
    }

    hide() {
        this.statusBarItem.hide();
    }

    dispose() {
        this.statusBarItem.dispose();
    }
}

