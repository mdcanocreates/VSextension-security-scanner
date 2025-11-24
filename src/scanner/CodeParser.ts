import { parse } from '@babel/parser';
import { ExtensionRisk } from '../types';

export class CodeParser {
    analyze(code: string, filePath: string): ExtensionRisk[] {
        const risks: ExtensionRisk[] = [];
        try {
            const ast = parse(code, {
                sourceType: 'module',
                plugins: ['typescript', 'jsx']
            });

            // Traverse AST looking for suspicious patterns
            this.traverse(ast, (node: any) => {
                // Check for suspicious function calls
                if (node.type === 'CallExpression') {
                    const callee = this.getCalleeName(node.callee);
                    
                    if (callee === 'eval') {
                        risks.push({
                            riskLevel: 'high',
                            category: 'eval',
                            description: 'Uses eval() - can execute arbitrary code',
                            location: `${filePath}:${node.loc?.start.line || 0}`
                        });
                    }
                    if (callee === 'Function') {
                        risks.push({
                            riskLevel: 'medium',
                            category: 'dynamic_code',
                            description: 'Creates functions dynamically',
                            location: `${filePath}:${node.loc?.start.line || 0}`
                        });
                    }
                }

                // Check for suspicious imports
                if (node.type === 'ImportDeclaration' || node.type === 'CallExpression') {
                    if (node.source?.value === 'child_process' || 
                        (node.callee?.name === 'require' && node.arguments?.[0]?.value === 'child_process')) {
                        risks.push({
                            riskLevel: 'medium',
                            category: 'child_process',
                            description: 'Imports child_process module',
                            location: `${filePath}:${node.loc?.start.line || 0}`
                        });
                    }
                }
            });
        } catch (error) {
            // Parsing failed - not a valid JS/TS file or syntax error
            // This is okay, pattern detection will still work
        }

        return risks;
    }

    private traverse(node: any, callback: (node: any) => void) {
        callback(node);
        for (const key in node) {
            if (node[key] && typeof node[key] === 'object') {
                if (Array.isArray(node[key])) {
                    node[key].forEach((child: any) => {
                        if (child && typeof child === 'object') {
                            this.traverse(child, callback);
                        }
                    });
                } else {
                    this.traverse(node[key], callback);
                }
            }
        }
    }

    private getCalleeName(callee: any): string {
        if (callee.type === 'Identifier') {
            return callee.name;
        }
        if (callee.type === 'MemberExpression') {
            return this.getCalleeName(callee.property);
        }
        return '';
    }
}

