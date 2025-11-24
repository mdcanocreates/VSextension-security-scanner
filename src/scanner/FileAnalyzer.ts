import * as fs from 'fs';
import * as path from 'path';
import { PatternDetector } from './PatternDetector';
import { PermissionChecker } from './PermissionChecker';
import { CodeParser } from './CodeParser';
import { ExtensionRisk } from '../types';

export class FileAnalyzer {
    private patternDetector: PatternDetector;
    private permissionChecker: PermissionChecker;
    private codeParser: CodeParser;

    constructor() {
        this.patternDetector = new PatternDetector();
        this.permissionChecker = new PermissionChecker();
        this.codeParser = new CodeParser();
    }

    analyzePermissions(packageJson: any): ExtensionRisk[] {
        return this.permissionChecker.check(packageJson);
    }

    async analyzeCodeFile(filePath: string, extensionPath: string): Promise<ExtensionRisk[]> {
        const risks: ExtensionRisk[] = [];
        const content = fs.readFileSync(filePath, 'utf-8');
        const relativePath = path.relative(extensionPath, filePath);

        // 1. Pattern-based detection (regex)
        const patternRisks = this.patternDetector.detect(content, relativePath);
        risks.push(...patternRisks);

        // 2. AST-based detection (deeper analysis)
        try {
            const astRisks = this.codeParser.analyze(content, relativePath);
            risks.push(...astRisks);
        } catch (error) {
            // AST parsing might fail for some files, continue with pattern detection
        }

        return risks;
    }
}

