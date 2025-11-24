import * as vscode from 'vscode';
import { ExtensionScanner } from '../scanner/ExtensionScanner';
import { Database } from '../database/Database';

export class SidebarProvider implements vscode.WebviewViewProvider {
    private _view?: vscode.WebviewView;

    constructor(
        private readonly _extensionUri: vscode.Uri,
        private readonly scanner: ExtensionScanner,
        private readonly database: Database
    ) {}

    public resolveWebviewView(
        webviewView: vscode.WebviewView,
        context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken
    ) {
        this._view = webviewView;

        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [this._extensionUri]
        };

        webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

        // Handle messages from webview
        webviewView.webview.onDidReceiveMessage(async (data) => {
            switch (data.type) {
                case 'refresh':
                    await this.refreshData();
                    break;
                case 'scanAll':
                    await vscode.commands.executeCommand('extensionScanner.scanAll');
                    await this.refreshData();
                    break;
                case 'uninstall':
                    await this.uninstallExtension(data.extensionId);
                    break;
                case 'showDetails':
                    await this.showRiskDetails(data.scanId);
                    break;
            }
        });

        // Load initial data
        this.refreshData();
    }

    public show() {
        if (this._view) {
            this._view.show(true);
        }
    }

    private async refreshData() {
        if (!this._view) return;

        const scans = this.database.getLatestScans(50);
        const stats = this.database.getStatistics();

        // Enrich with risk details
        const scansWithRisks = scans.map(scan => ({
            ...scan,
            risks: this.database.getRisksForScan(scan.id)
        }));

        this._view.webview.postMessage({
            type: 'update',
            data: {
                scans: scansWithRisks,
                stats
            }
        });
    }

    private async uninstallExtension(extensionId: string) {
        const answer = await vscode.window.showWarningMessage(
            `Uninstall extension "${extensionId}"?`,
            { modal: true },
            'Uninstall'
        );

        if (answer === 'Uninstall') {
            await vscode.commands.executeCommand('workbench.extensions.uninstallExtension', extensionId);
            vscode.window.showInformationMessage(`Extension ${extensionId} uninstalled`);
            await this.refreshData();
        }
    }

    private async showRiskDetails(scanId: number) {
        const risks = this.database.getRisksForScan(scanId);
        
        const panel = vscode.window.createWebviewPanel(
            'riskDetails',
            'Security Risk Details',
            vscode.ViewColumn.One,
            { enableScripts: true }
        );

        panel.webview.html = this._getRiskDetailsHtml(risks);
    }

    private _getHtmlForWebview(webview: vscode.Webview): string {
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Extension Security Scanner</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        body {
            font-family: var(--vscode-font-family);
            font-size: var(--vscode-font-size);
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            padding: 16px;
        }
        h2 {
            margin-bottom: 16px;
            font-size: 18px;
        }
        .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 20px;
        }
        button {
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            padding: 8px 16px;
            cursor: pointer;
            border-radius: 2px;
            font-size: 13px;
        }
        button:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
        .stats {
            background-color: var(--vscode-editor-inactiveSelectionBackground);
            padding: 12px;
            border-radius: 4px;
            margin-bottom: 20px;
        }
        .stat-row {
            display: flex;
            justify-content: space-between;
            margin-bottom: 8px;
        }
        .stat-label {
            opacity: 0.8;
        }
        .stat-value {
            font-weight: bold;
        }
        .extension-list {
            display: flex;
            flex-direction: column;
            gap: 12px;
        }
        .extension-card {
            background-color: var(--vscode-editor-inactiveSelectionBackground);
            padding: 12px;
            border-radius: 4px;
            border-left: 4px solid transparent;
        }
        .extension-card.critical {
            border-left-color: #f14c4c;
        }
        .extension-card.high {
            border-left-color: #ff8800;
        }
        .extension-card.medium {
            border-left-color: #ffcc00;
        }
        .extension-card.low {
            border-left-color: #89d185;
        }
        .extension-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 8px;
        }
        .extension-name {
            font-weight: bold;
            font-size: 14px;
        }
        .risk-score {
            padding: 4px 8px;
            border-radius: 3px;
            font-size: 12px;
            font-weight: bold;
        }
        .risk-score.critical {
            background-color: #f14c4c;
            color: white;
        }
        .risk-score.high {
            background-color: #ff8800;
            color: white;
        }
        .risk-score.medium {
            background-color: #ffcc00;
            color: black;
        }
        .risk-score.low {
            background-color: #89d185;
            color: black;
        }
        .extension-meta {
            font-size: 12px;
            opacity: 0.8;
            margin-bottom: 8px;
        }
        .risk-summary {
            font-size: 12px;
            margin-bottom: 8px;
        }
        .risk-badge {
            display: inline-block;
            padding: 2px 6px;
            border-radius: 3px;
            margin-right: 4px;
            font-size: 11px;
        }
        .risk-badge.critical { background-color: #f14c4c; color: white; }
        .risk-badge.high { background-color: #ff8800; color: white; }
        .risk-badge.medium { background-color: #ffcc00; color: black; }
        .risk-badge.low { background-color: #89d185; color: black; }
        .extension-actions {
            display: flex;
            gap: 8px;
            margin-top: 8px;
        }
        .action-btn {
            padding: 4px 12px;
            font-size: 12px;
        }
        .danger-btn {
            background-color: #f14c4c;
        }
        .danger-btn:hover {
            background-color: #d43d3d;
        }
        .empty-state {
            text-align: center;
            padding: 40px 20px;
            opacity: 0.6;
        }
        .loading {
            text-align: center;
            padding: 20px;
        }
    </style>
</head>
<body>
    <div class="header">
        <h2>🛡️ Extension Security</h2>
        <button onclick="scanAll()">Scan All</button>
    </div>
    <div id="stats" class="stats" style="display: none;">
        <div class="stat-row">
            <span class="stat-label">Total Scans:</span>
            <span class="stat-value" id="totalScans">-</span>
        </div>
        <div class="stat-row">
            <span class="stat-label">High Risk:</span>
            <span class="stat-value" id="highRiskCount">-</span>
        </div>
        <div class="stat-row">
            <span class="stat-label">Average Risk:</span>
            <span class="stat-value" id="avgRisk">-</span>
        </div>
    </div>
    <div id="content">
        <div class="loading">Loading...</div>
    </div>
    <script>
        const vscode = acquireVsCodeApi();

        function scanAll() {
            vscode.postMessage({ type: 'scanAll' });
        }

        function uninstall(extensionId) {
            vscode.postMessage({ type: 'uninstall', extensionId });
        }

        function showDetails(scanId) {
            vscode.postMessage({ type: 'showDetails', scanId });
        }

        window.addEventListener('message', event => {
            const message = event.data;
            
            if (message.type === 'update') {
                renderData(message.data);
            }
        });

        function renderData(data) {
            const { scans, stats } = data;

            // Update stats
            if (stats) {
                document.getElementById('stats').style.display = 'block';
                document.getElementById('totalScans').textContent = stats.total_scans || 0;
                document.getElementById('highRiskCount').textContent = stats.high_risk_count || 0;
                document.getElementById('avgRisk').textContent = 
                    stats.avg_risk_score ? Math.round(stats.avg_risk_score) : 0;
            }

            // Render extensions
            const content = document.getElementById('content');
            
            if (!scans || scans.length === 0) {
                content.innerHTML = '<div class="empty-state">No scans yet. Click "Scan All" to begin.</div>';
                return;
            }

            const html = scans.map(scan => {
                const riskLevel = getRiskLevel(scan.risk_score);
                const riskCounts = countRisks(scan.risks);
                
                return \`
                    <div class="extension-card \${riskLevel}">
                        <div class="extension-header">
                            <div class="extension-name">\${escapeHtml(scan.extension_name)}</div>
                            <div class="risk-score \${riskLevel}">\${scan.risk_score}/100</div>
                        </div>
                        <div class="extension-meta">
                            \${escapeHtml(scan.extension_id)} v\${escapeHtml(scan.version || 'unknown')}
                        </div>
                        <div class="risk-summary">
                            \${riskCounts.critical > 0 ? \`<span class="risk-badge critical">\${riskCounts.critical} Critical</span>\` : ''}
                            \${riskCounts.high > 0 ? \`<span class="risk-badge high">\${riskCounts.high} High</span>\` : ''}
                            \${riskCounts.medium > 0 ? \`<span class="risk-badge medium">\${riskCounts.medium} Medium</span>\` : ''}
                            \${riskCounts.low > 0 ? \`<span class="risk-badge low">\${riskCounts.low} Low</span>\` : ''}
                            \${scan.risks.length === 0 ? '<span style="opacity: 0.6;">No issues detected</span>' : ''}
                        </div>
                        <div class="extension-actions">
                            \${scan.risks.length > 0 ? \`<button class="action-btn" onclick="showDetails(\${scan.id})">View Details</button>\` : ''}
                            \${scan.risk_score >= 70 ? \`<button class="action-btn danger-btn" onclick="uninstall('\${escapeHtml(scan.extension_id)}')">Uninstall</button>\` : ''}
                        </div>
                    </div>
                \`;
            }).join('');

            content.innerHTML = \`<div class="extension-list">\${html}</div>\`;
        }

        function getRiskLevel(score) {
            if (score >= 80) return 'critical';
            if (score >= 60) return 'high';
            if (score >= 30) return 'medium';
            return 'low';
        }

        function countRisks(risks) {
            return {
                critical: risks.filter(r => r.risk_level === 'critical').length,
                high: risks.filter(r => r.risk_level === 'high').length,
                medium: risks.filter(r => r.risk_level === 'medium').length,
                low: risks.filter(r => r.risk_level === 'low').length
            };
        }

        function escapeHtml(text) {
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        }

        // Request initial data
        vscode.postMessage({ type: 'refresh' });
    </script>
</body>
</html>`;
    }

    private _getRiskDetailsHtml(risks: any[]): string {
        const risksByCategory = risks.reduce((acc, risk) => {
            if (!acc[risk.category]) acc[risk.category] = [];
            acc[risk.category].push(risk);
            return acc;
        }, {} as Record<string, any[]>);

        const categoriesHtml = Object.entries(risksByCategory).map(([category, categoryRisks]) => {
            const risksHtml = categoryRisks.map(risk => `
                <div class="risk-item">
                    <div class="risk-header">
                        <span class="risk-level ${risk.risk_level}">${risk.risk_level.toUpperCase()}</span>
                        <span class="risk-location">${risk.location || 'Unknown location'}</span>
                    </div>
                    <div class="risk-description">${risk.description}</div>
                    ${risk.snippet ? `<pre class="code-snippet">${this.escapeHtml(risk.snippet)}</pre>` : ''}
                    ${risk.matched_pattern ? `<div class="matched-pattern">Matched: <code>${this.escapeHtml(risk.matched_pattern)}</code></div>` : ''}
                </div>
            `).join('');

            return `
                <div class="category-section">
                    <h3 class="category-title">${this.formatCategoryName(category)} (${categoryRisks.length})</h3>
                    ${risksHtml}
                </div>
            `;
        }).join('');

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Risk Details</title>
    <style>
        body {
            font-family: var(--vscode-font-family);
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            padding: 20px;
        }
        h2 {
            margin-bottom: 20px;
        }
        .category-section {
            margin-bottom: 30px;
        }
        .category-title {
            font-size: 16px;
            margin-bottom: 12px;
            padding-bottom: 8px;
            border-bottom: 1px solid var(--vscode-panel-border);
        }
        .risk-item {
            background-color: var(--vscode-editor-inactiveSelectionBackground);
            padding: 12px;
            border-radius: 4px;
            margin-bottom: 12px;
        }
        .risk-header {
            display: flex;
            justify-content: space-between;
            margin-bottom: 8px;
        }
        .risk-level {
            padding: 2px 8px;
            border-radius: 3px;
            font-size: 11px;
            font-weight: bold;
        }
        .risk-level.critical { background-color: #f14c4c; color: white; }
        .risk-level.high { background-color: #ff8800; color: white; }
        .risk-level.medium { background-color: #ffcc00; color: black; }
        .risk-level.low { background-color: #89d185; color: black; }
        .risk-location {
            font-size: 12px;
            opacity: 0.7;
            font-family: monospace;
        }
        .risk-description {
            margin-bottom: 8px;
        }
        .code-snippet {
            background-color: var(--vscode-textCodeBlock-background);
            padding: 8px;
            border-radius: 3px;
            overflow-x: auto;
            font-size: 12px;
            margin: 8px 0;
        }
        .matched-pattern {
            font-size: 12px;
            opacity: 0.8;
            margin-top: 8px;
        }
        code {
            background-color: var(--vscode-textCodeBlock-background);
            padding: 2px 4px;
            border-radius: 3px;
            font-family: monospace;
        }
    </style>
</head>
<body>
    <h2>Security Risk Details</h2>
    ${categoriesHtml}
</body>
</html>`;
    }

    private escapeHtml(text: string): string {
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    private formatCategoryName(category: string): string {
        return category
            .split('_')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
    }
}

