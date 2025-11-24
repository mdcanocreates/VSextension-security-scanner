export type RiskLevel = 'critical' | 'high' | 'medium' | 'low';

export interface ExtensionRisk {
    riskLevel: RiskLevel;
    category: string;
    description: string;
    location?: string;
    snippet?: string;
    matchedPattern?: string;
}

export interface ScanResult {
    extensionId: string;
    extensionName: string;
    version: string;
    publisher: string;
    riskScore: number;
    risks: ExtensionRisk[];
    scannedAt: string;
    extensionPath: string;
}

