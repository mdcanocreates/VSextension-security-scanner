import * as path from 'path';
import * as fs from 'fs';
import DatabaseLib from 'better-sqlite3';
import { ScanResult } from '../types';

export class Database {
    private db: DatabaseLib.Database | null = null;
    private dbPath: string;

    constructor(storagePath: string) {
        if (!fs.existsSync(storagePath)) {
            fs.mkdirSync(storagePath, { recursive: true });
        }
        this.dbPath = path.join(storagePath, 'security-scans.db');
    }

    initialize() {
        this.db = new DatabaseLib(this.dbPath);
        this.createTables();
    }

    private createTables() {
        if (!this.db) return;

        this.db.exec(`
            CREATE TABLE IF NOT EXISTS scans (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                extension_id TEXT NOT NULL,
                extension_name TEXT NOT NULL,
                version TEXT,
                publisher TEXT,
                risk_score INTEGER NOT NULL,
                scanned_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS risks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                scan_id INTEGER NOT NULL,
                risk_level TEXT NOT NULL,
                category TEXT NOT NULL,
                description TEXT NOT NULL,
                location TEXT,
                snippet TEXT,
                matched_pattern TEXT,
                FOREIGN KEY (scan_id) REFERENCES scans(id)
            );

            CREATE INDEX IF NOT EXISTS idx_scans_extension ON scans(extension_id);
            CREATE INDEX IF NOT EXISTS idx_scans_date ON scans(scanned_at);
            CREATE INDEX IF NOT EXISTS idx_risks_scan ON risks(scan_id);
        `);
    }

    saveScanResult(result: ScanResult) {
        if (!this.db) return;

        const insertScan = this.db.prepare(`
            INSERT INTO scans (extension_id, extension_name, version, publisher, risk_score, scanned_at)
            VALUES (?, ?, ?, ?, ?, ?)
        `);

        const scanInfo = insertScan.run(
            result.extensionId,
            result.extensionName,
            result.version,
            result.publisher,
            result.riskScore,
            result.scannedAt
        );

        const scanId = scanInfo.lastInsertRowid;

        const insertRisk = this.db.prepare(`
            INSERT INTO risks (scan_id, risk_level, category, description, location, snippet, matched_pattern)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `);

        for (const risk of result.risks) {
            insertRisk.run(
                scanId,
                risk.riskLevel,
                risk.category,
                risk.description,
                risk.location || null,
                risk.snippet || null,
                risk.matchedPattern || null
            );
        }
    }

    getLatestScans(limit: number = 100): any[] {
        if (!this.db) return [];

        const query = this.db.prepare(`
            SELECT * FROM scans 
            ORDER BY scanned_at DESC 
            LIMIT ?
        `);

        return query.all(limit);
    }

    getRisksForScan(scanId: number): any[] {
        if (!this.db) return [];

        const query = this.db.prepare(`
            SELECT * FROM risks 
            WHERE scan_id = ?
            ORDER BY 
                CASE risk_level
                    WHEN 'critical' THEN 1
                    WHEN 'high' THEN 2
                    WHEN 'medium' THEN 3
                    WHEN 'low' THEN 4
                END
        `);

        return query.all(scanId);
    }

    getExtensionHistory(extensionId: string, limit: number = 10): any[] {
        if (!this.db) return [];

        const query = this.db.prepare(`
            SELECT * FROM scans 
            WHERE extension_id = ?
            ORDER BY scanned_at DESC 
            LIMIT ?
        `);

        return query.all(extensionId, limit);
    }

    getStatistics(): any {
        if (!this.db) return null;

        const stats = this.db.prepare(`
            SELECT 
                COUNT(*) as total_scans,
                COUNT(DISTINCT extension_id) as unique_extensions,
                AVG(risk_score) as avg_risk_score,
                MAX(risk_score) as max_risk_score,
                SUM(CASE WHEN risk_score >= 70 THEN 1 ELSE 0 END) as high_risk_count
            FROM scans
            WHERE scanned_at >= datetime('now', '-30 days')
        `).get();

        return stats;
    }

    close() {
        if (this.db) {
            this.db.close();
        }
    }
}

