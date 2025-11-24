export class Logger {
    static info(message: string, ...args: any[]) {
        console.log(`[ExtensionScanner] ${message}`, ...args);
    }

    static error(message: string, error?: any) {
        console.error(`[ExtensionScanner] ERROR: ${message}`, error);
    }

    static warn(message: string, ...args: any[]) {
        console.warn(`[ExtensionScanner] WARNING: ${message}`, ...args);
    }
}

