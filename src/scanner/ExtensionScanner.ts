import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { FileAnalyzer } from './FileAnalyzer';
import { RiskScorer } from './RiskScorer';
import { Database } from '../database/Database';
import { ScanResult, ExtensionRisk } from '../types';
import { Logger } from '../utils/logger';

export class ExtensionScanner {
    private fileAnalyzer: FileAnalyzer;
    private riskScorer: RiskScorer;

    constructor(private database: Database) {
        this.fileAnalyzer = new FileAnalyzer();
        this.riskScorer = new RiskScorer();
    }

    async scanAllExtensions(): Promise<ScanResult[]> {
        const extensions = vscode.extensions.all.filter(
            ext => !ext.id.startsWith('vscode.') && !ext.id.includes('extension-security-scanner')
        );

        Logger.info(`Scanning ${extensions.length} extensions`);

        const results: ScanResult[] = [];

        for (const extension of extensions) {
            try {
                const result = await this.scanSingleExtension(extension);
                results.push(result);
                this.database.saveScanResult(result);
            } catch (error) {
                Logger.error(`Failed to scan ${extension.id}`, error);
            }
        }

        return results;
    }

    async scanSingleExtension(extension: vscode.Extension<any>): Promise<ScanResult> {
        const extensionPath = extension.extensionPath;
        const packageJson = extension.packageJSON;

        Logger.info(`Scanning ${extension.id}`);

        // Analyze files in extension directory
        const risks: ExtensionRisk[] = [];

        // 1. Check package.json for suspicious permissions
        const permissionRisks = this.fileAnalyzer.analyzePermissions(packageJson);
        risks.push(...permissionRisks);

        // 2. Scan JavaScript/TypeScript files
        const codeFiles = this.findCodeFiles(extensionPath);
        for (const filePath of codeFiles) {
            try {
                const fileRisks = await this.fileAnalyzer.analyzeCodeFile(filePath, extensionPath);
                risks.push(...fileRisks);
            } catch (error) {
                Logger.error(`Failed to analyze ${filePath}`, error);
            }
        }

        // 3. Calculate overall risk score
        const riskScore = this.riskScorer.calculateScore(risks, packageJson);

        const result: ScanResult = {
            extensionId: extension.id,
            extensionName: packageJson.displayName || extension.id,
            version: packageJson.version,
            publisher: packageJson.publisher,
            riskScore,
            risks,
            scannedAt: new Date().toISOString(),
            extensionPath
        };

        return result;
    }

    private findCodeFiles(extensionPath: string): string[] {
        const codeFiles: string[] = [];
        const extensions = ['.js', '.ts', '.mjs', '.cjs'];

        const walk = (dir: string) => {
            try {
                const files = fs.readdirSync(dir);
                for (const file of files) {
                    const filePath = path.join(dir, file);
                    const stat = fs.statSync(filePath);
                    if (stat.isDirectory()) {
                        // Skip node_modules and test directories
                        if (!file.startsWith('.') && file !== 'node_modules' && file !== 'test') {
                            walk(filePath);
                        }
                    } else if (extensions.some(ext => file.endsWith(ext))) {
                        codeFiles.push(filePath);
                    }
                }
            } catch (error) {
                Logger.error(`Error walking directory ${dir}`, error);
            }
        };

        walk(extensionPath);
        return codeFiles.slice(0, 100); // Limit to 100 files to avoid performance issues
    }
}

