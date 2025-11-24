# Extension Security Scanner

Protect your VS Code workspace from malicious extensions. Automatically scan installed extensions for security risks including secret leaks, suspicious code patterns, and dangerous permissions.

## Features

- 🔍 **Automatic Scanning** - Scans all extensions on startup
- 🛡️ **Risk Scoring** - 0-100 risk score for each extension
- 🔐 **Secret Detection** - Detects access to API keys, AWS credentials, tokens
- 📊 **Visual Dashboard** - See all risks in sidebar panel
- 🚨 **Real-time Alerts** - Get notified of high-risk extensions
- 📜 **Scan History** - Track security over time

## Usage

1. Install the extension
2. Open Command Palette (`Cmd/Ctrl+Shift+P`)
3. Run `Security Scanner: Scan All Extensions`
4. View results in the Security sidebar

## Risk Categories

- **Critical (80-100)**: Immediate action recommended
- **High (60-79)**: Review and consider uninstalling
- **Medium (30-59)**: Monitor for suspicious behavior  
- **Low (0-29)**: Minimal risk detected

## What We Detect

- Environment variable access (API keys, secrets)
- Network calls to external domains
- Shell command execution
- File system access to sensitive directories
- Code obfuscation (eval, base64)
- Clipboard access
- Suspicious permissions

## Settings

- `extensionScanner.autoScanOnStartup` - Auto-scan on VS Code start (default: true)
- `extensionScanner.riskThreshold` - Alert threshold 0-100 (default: 70)

## Privacy

All scanning happens locally on your machine. No data is sent to external servers.

## Development

### Prerequisites

- Node.js 18+
- VS Code 1.85+

### Setup

```bash
npm install
npm run compile
```

### Testing

Press `F5` in VS Code to launch Extension Development Host

### Packaging

```bash
npm run package
npx vsce package
```

## License

MIT

