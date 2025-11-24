import * as vscode from 'vscode';
import { ExtensionScanner } from './scanner/ExtensionScanner';
import { Database } from './database/Database';
import { SidebarProvider } from './ui/SidebarProvider';
import { StatusBar } from './ui/StatusBar';
import { Logger } from './utils/logger';

let scanner: ExtensionScanner;
let database: Database;
let statusBar: StatusBar;

export function activate(context: vscode.ExtensionContext) {
    Logger.info('Extension Security Scanner activated');

    // Initialize database
    database = new Database(context.globalStoragePath);
    database.initialize();

    // Initialize scanner
    scanner = new ExtensionScanner(database);

    // Initialize status bar
    statusBar = new StatusBar();
    context.subscriptions.push(statusBar);

    // Register sidebar
    const sidebarProvider = new SidebarProvider(context.extensionUri, scanner, database);
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider('extensionScanner.sidebar', sidebarProvider)
    );

    // Register commands
    context.subscriptions.push(
        vscode.commands.registerCommand('extensionScanner.scanAll', async () => {
            await runFullScan();
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('extensionScanner.showReport', () => {
            sidebarProvider.show();
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('extensionScanner.scanSingle', async () => {
            await scanSingleExtension();
        })
    );

    // Auto-scan on startup if enabled
    const config = vscode.workspace.getConfiguration('extensionScanner');
    if (config.get<boolean>('autoScanOnStartup')) {
        setTimeout(() => runFullScan(), 5000); // Delay 5s to not slow startup
    }
}

async function runFullScan() {
    try {
        statusBar.show('Scanning extensions...');
        const results = await scanner.scanAllExtensions();
        
        const highRiskCount = results.filter(r => r.riskScore >= 70).length;
        
        if (highRiskCount > 0) {
            statusBar.showWarning(`${highRiskCount} high-risk extensions found`);
            vscode.window.showWarningMessage(
                `Security Scanner found ${highRiskCount} high-risk extension(s). Click to review.`,
                'Show Report'
            ).then(selection => {
                if (selection === 'Show Report') {
                    vscode.commands.executeCommand('extensionScanner.showReport');
                }
            });
        } else {
            statusBar.showSuccess('All extensions safe');
            vscode.window.showInformationMessage('✓ No high-risk extensions detected');
        }
    } catch (error) {
        Logger.error('Scan failed', error);
        vscode.window.showErrorMessage(`Scan failed: ${error}`);
        statusBar.hide();
    }
}

async function scanSingleExtension() {
    const extensions = vscode.extensions.all.filter(ext => !ext.id.startsWith('vscode.'));
    const items = extensions.map(ext => ({
        label: ext.packageJSON.displayName || ext.id,
        description: ext.id,
        extension: ext
    }));

    const selected = await vscode.window.showQuickPick(items, {
        placeHolder: 'Select extension to scan'
    });

    if (selected) {
        statusBar.show(`Scanning ${selected.label}...`);
        const result = await scanner.scanSingleExtension(selected.extension);
        
        vscode.window.showInformationMessage(
            `${selected.label}: Risk Score ${result.riskScore}/100`,
            'Show Details'
        ).then(sel => {
            if (sel === 'Show Details') {
                vscode.commands.executeCommand('extensionScanner.showReport');
            }
        });
        statusBar.hide();
    }
}

export function deactivate() {
    if (database) {
        database.close();
    }
}

