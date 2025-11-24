import { ExtensionRisk, RiskLevel } from '../types';

export class PermissionChecker {
    check(packageJson: any): ExtensionRisk[] {
        const risks: ExtensionRisk[] = [];

        // Check activation events
        const activationEvents = packageJson.activationEvents || [];
        if (activationEvents.includes('*')) {
            risks.push({
                riskLevel: 'high',
                category: 'activation',
                description: 'Extension activates on all events (always running)',
                location: 'package.json:activationEvents'
            });
        }

        // Check for workspace trust requirement
        if (packageJson.capabilities?.untrustedWorkspaces?.supported === 'limited' || 
            packageJson.capabilities?.untrustedWorkspaces?.supported === false) {
            risks.push({
                riskLevel: 'medium',
                category: 'workspace_trust',
                description: 'Extension requires workspace trust (accesses sensitive features)',
                location: 'package.json:capabilities'
            });
        }

        // Check for broad command contributions
        const commands = packageJson.contributes?.commands || [];
        if (commands.length > 20) {
            risks.push({
                riskLevel: 'low',
                category: 'command_count',
                description: `Extension registers ${commands.length} commands (unusually high)`,
                location: 'package.json:contributes.commands'
            });
        }

        // Check for debugging capabilities
        if (packageJson.contributes?.debuggers) {
            risks.push({
                riskLevel: 'medium',
                category: 'debugger',
                description: 'Extension provides debugger (can execute arbitrary code)',
                location: 'package.json:contributes.debuggers'
            });
        }

        // Check for task providers
        if (packageJson.contributes?.taskDefinitions) {
            risks.push({
                riskLevel: 'medium',
                category: 'task_provider',
                description: 'Extension can run tasks (potential for command execution)',
                location: 'package.json:contributes.taskDefinitions'
            });
        }

        // Check publisher
        if (!packageJson.publisher || packageJson.publisher.length < 3) {
            risks.push({
                riskLevel: 'low',
                category: 'publisher',
                description: 'Unknown or suspicious publisher name',
                location: 'package.json:publisher'
            });
        }

        // Check version
        if (packageJson.version?.startsWith('0.0.')) {
            risks.push({
                riskLevel: 'low',
                category: 'version',
                description: 'Very early version (0.0.x) - may be unstable or incomplete',
                location: 'package.json:version'
            });
        }

        return risks;
    }
}

