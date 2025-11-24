import * as vscode from 'vscode';

export class Config {
    static get autoScanOnStartup(): boolean {
        return vscode.workspace.getConfiguration('extensionScanner')
            .get<boolean>('autoScanOnStartup', true);
    }

    static get riskThreshold(): number {
        return vscode.workspace.getConfiguration('extensionScanner')
            .get<number>('riskThreshold', 70);
    }
}

