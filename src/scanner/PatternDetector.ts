import { ExtensionRisk, RiskLevel } from '../types';

interface Pattern {
    regex: RegExp;
    riskLevel: RiskLevel;
    category: string;
    description: string;
}

export class PatternDetector {
    private patterns: Pattern[] = [
        // Secret access patterns
        {
            regex: /process\.env\.(AWS_ACCESS_KEY|AWS_SECRET|GITHUB_TOKEN|API_KEY|SECRET|PASSWORD)/gi,
            riskLevel: 'critical',
            category: 'secret_access',
            description: 'Accesses sensitive environment variables'
        },
        {
            regex: /\.env|\.aws\/credentials|\.ssh\/|\.gitconfig|\.npmrc/gi,
            riskLevel: 'high',
            category: 'secret_file_access',
            description: 'Reads configuration files that may contain secrets'
        },
        // Network calls to unknown domains
        {
            regex: /fetch\(['"`](https?:\/\/(?!.*(?:github\.com|microsoft\.com|vscode\.dev)).*?)['"`]/gi,
            riskLevel: 'medium',
            category: 'external_network',
            description: 'Makes network requests to external domains'
        },
        {
            regex: /https?\.request\(/gi,
            riskLevel: 'medium',
            category: 'http_request',
            description: 'Makes HTTP requests'
        },
        // Shell command execution
        {
            regex: /child_process\.(exec|spawn|execSync|spawnSync)/gi,
            riskLevel: 'high',
            category: 'shell_execution',
            description: 'Executes shell commands'
        },
        {
            regex: /require\(['"`]child_process['"`]\)/gi,
            riskLevel: 'medium',
            category: 'child_process',
            description: 'Uses child_process module'
        },
        // File system access to sensitive locations
        {
            regex: /fs\.(readFile|readFileSync|writeFile|writeFileSync).*?['"](\/home|\/Users|C:\\\\Users|~\/)/gi,
            riskLevel: 'medium',
            category: 'home_dir_access',
            description: 'Accesses files in user home directory'
        },
        // Clipboard access
        {
            regex: /vscode\.env\.clipboard\.(readText|writeText)/gi,
            riskLevel: 'medium',
            category: 'clipboard',
            description: 'Reads or writes to clipboard'
        },
        // Obfuscation indicators
        {
            regex: /eval\(/gi,
            riskLevel: 'high',
            category: 'eval',
            description: 'Uses eval() which can execute arbitrary code'
        },
        {
            regex: /Buffer\.from\(['"`][A-Za-z0-9+/=]{50,}['"`],\s*['"`]base64['"`]\)/gi,
            riskLevel: 'high',
            category: 'obfuscation',
            description: 'Contains base64-encoded strings (possible obfuscation)'
        },
        {
            regex: /Function\(['"`].*?['"`]\)/gi,
            riskLevel: 'medium',
            category: 'dynamic_code',
            description: 'Creates functions from strings (dynamic code execution)'
        },
        // Data exfiltration patterns
        {
            regex: /(?:POST|PUT|PATCH).*?fetch.*?body:/gi,
            riskLevel: 'medium',
            category: 'data_upload',
            description: 'Uploads data to external servers'
        },
        // Workspace trust bypass
        {
            regex: /workspace\.isTrusted.*?false/gi,
            riskLevel: 'critical',
            category: 'trust_bypass',
            description: 'May bypass VS Code workspace trust'
        }
    ];

    detect(code: string, filePath: string): ExtensionRisk[] {
        const risks: ExtensionRisk[] = [];
        for (const pattern of this.patterns) {
            const matches = code.matchAll(pattern.regex);
            
            for (const match of matches) {
                const lineNumber = this.getLineNumber(code, match.index || 0);
                const snippet = this.getCodeSnippet(code, lineNumber);
                risks.push({
                    riskLevel: pattern.riskLevel,
                    category: pattern.category,
                    description: pattern.description,
                    location: `${filePath}:${lineNumber}`,
                    snippet,
                    matchedPattern: match[0]
                });
            }
        }
        return risks;
    }

    private getLineNumber(code: string, index: number): number {
        return code.substring(0, index).split('\n').length;
    }

    private getCodeSnippet(code: string, lineNumber: number): string {
        const lines = code.split('\n');
        const start = Math.max(0, lineNumber - 2);
        const end = Math.min(lines.length, lineNumber + 1);
        return lines.slice(start, end).join('\n');
    }
}

