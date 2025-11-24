import { ExtensionRisk, RiskLevel } from '../types';

export class RiskScorer {
    private readonly weights = {
        critical: 30,
        high: 20,
        medium: 10,
        low: 5
    };

    calculateScore(risks: ExtensionRisk[], packageJson: any): number {
        let score = 0;

        // Base score from detected risks
        for (const risk of risks) {
            score += this.weights[risk.riskLevel];
        }

        // Additional scoring factors
        
        // Publisher reputation (lower score for verified publishers)
        const publisher = packageJson.publisher || '';
        if (['microsoft', 'github', 'redhat', 'ms-vscode', 'ms-python'].includes(publisher.toLowerCase())) {
            score = Math.max(0, score - 20); // Verified publisher bonus
        }

        // Download count (if available from marketplace API in future)
        // High download count = more trusted
        
        // Age of extension
        // Older extensions with stable versions = more trusted
        // Normalize to 0-100
        score = Math.min(100, score);
        
        // Apply category multipliers
        const categories = new Set(risks.map(r => r.category));
        
        if (categories.has('secret_access') && categories.has('external_network')) {
            score = Math.min(100, score * 1.3); // Extra penalty for secret + network
        }
        
        if (categories.has('eval') || categories.has('obfuscation')) {
            score = Math.min(100, score * 1.2); // Extra penalty for obfuscation
        }

        return Math.round(score);
    }
}

