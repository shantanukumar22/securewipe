# 🔒 SecureWipe - Secure Data Erasure with Certification

A cross-platform desktop application that securely erases user data and generates tamper-proof certificates for verification.

## 🚀 Features

- **Cross-platform**: Works on Windows 10/11 and Linux (Ubuntu 20.04+/22.04+)
- **Safe by default**: Demo mode shows what would be deleted without actually deleting
- **Multiple wipe methods**: File-level, partition overwrite, and hardware secure erase
- **Smart file detection**: Automatically finds important files (documents, keys, media)
- **Tamper-proof certificates**: Cryptographically signed JSON and PDF certificates
- **Auto-installation**: Automatically installs required tools
- **Third-party verification**: Public API for certificate verification

## 📋 Prerequisites

- Node.js 16+ 
- Go 1.21+ (for helper binary)
- Git

## 🛠️ Installation

### 1. Clone the repository
```bash
git clone <repository-url>
cd securewipe
```

### 2. Install dependencies
```bash
# Install main app dependencies
npm install

# Install service dependencies
cd services/auth && npm install
cd ../verify && npm install
cd ../..
```

### 3. Build Go helper
```bash
./build-helper.sh
```

### 4. Start the services (optional, for full functionality)
```bash
# Terminal 1 - Auth service
cd services/auth && npm start

# Terminal 2 - Verify service  
cd services/verify && npm start
```

### 5. Run the application
```bash
# Development mode
npm run dev

# Production mode
npm start
```

## 🏗️ Building for Distribution

### Build all platforms
```bash
npm run build:all
```

### Build specific platform
```bash
# Windows
npm run build:win

# Linux
npm run build:linux
```

## 🎯 Usage

### 1. Welcome Screen
- Choose between **Demo Mode** (safe) or **Full Mode** (destructive)
- Demo mode shows what would be deleted without actually deleting

### 2. Authentication
- Enter activation code (or use Dev Mode for testing)
- Get activation code from the auth service

### 3. Drive Selection
- Select drives to scan (C:, D:, E:, F:, G: on Windows)
- Use "Select All" or "Select None" for convenience

### 4. File Scanning
- App scans for important files:
  - **Critical**: Keys, certificates, databases
  - **Important**: Documents, archives, configs
  - **Media**: Images, videos, audio files
- Review and exclude files as needed

### 5. Confirmation
- Type "PERMANENT_ERASE" to confirm
- This is your last chance to cancel

### 6. Wipe Operation
- Real-time progress updates
- Multiple passes for secure deletion
- Uses platform-specific tools (sdelete, shred, hdparm)

### 7. Certificate Generation
- Cryptographically signed JSON certificate
- Human-readable PDF certificate with QR code
- Upload to verification service

## 🔧 Configuration

### Dev Mode
Enable dev mode to skip authentication:
- Go to Settings → Developer Options
- Check "Enable Dev Mode"

### Tool Installation
The app can automatically install required tools:
- **Windows**: Downloads sdelete.exe
- **Linux**: Uses package manager (apt, dnf, yum)

## 🏛️ Architecture

```
[Electron GUI] ↔ [Main Process] ↔ [Node Workers] ↔ [Go Helper (elevated)]
                                    ↓
[Auth Service] ← [Verify Service] ← [Cloud Storage (optional)]
```

### Components

- **Electron GUI**: User interface and IPC handling
- **Node Workers**: Cross-platform file operations
- **Go Helper**: Elevated operations and security
- **Auth Service**: Activation code management
- **Verify Service**: Certificate verification

## 🔐 Security Features

- **Activation codes**: Prevent unauthorized use
- **Device fingerprinting**: Bind codes to specific devices
- **Cryptographic signatures**: ECDSA P-256 for certificates
- **Elevated operations**: Isolated to signed helper binary
- **Minimal logging**: Privacy-focused data handling

## 📊 Certificate Schema

```json
{
  "certificate_id": "uuid-v4",
  "version": "1.0",
  "dry_run": false,
  "issuer": "SecureWipe v0.1",
  "device": {
    "os": "Windows 10",
    "drive": "C:",
    "serial": "S12345ABC",
    "model": "Samsung SSD 860"
  },
  "wipe": {
    "method": "file_overwrite",
    "tool": "sdelete",
    "passes": 3
  },
  "signature": "<BASE64_SIGN>"
}
```

## 🧪 Testing

### Demo Mode Testing
1. Run the app in demo mode
2. Select drives to scan
3. Review the scan results
4. Generate a dry-run certificate
5. Verify the certificate online

### Full Mode Testing (Use VMs!)
1. Create a VM snapshot
2. Run the app in full mode
3. Perform actual wipe operation
4. Verify data is unrecoverable
5. Restore from snapshot

## 🚨 Important Warnings

- **Data loss is permanent**: Always backup important data
- **Use VMs for testing**: Never test on production systems
- **Verify certificates**: Always verify certificates after generation
- **Keep keys secure**: Store private keys securely in production

## 📝 Development

### Project Structure
```
securewipe/
├── src/
│   ├── main.js              # Electron main process
│   ├── renderer/            # UI components
│   └── workers/             # Node.js workers
├── cmd/helper/              # Go helper source
├── services/                # Microservices
│   ├── auth/               # Authentication service
│   └── verify/             # Verification service
└── bin/                    # Built helper binaries
```

### Adding New Features
1. Update the PRD document
2. Implement in appropriate component
3. Add tests and documentation
4. Update build scripts if needed

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🆘 Support

- Check the documentation
- Open an issue on GitHub
- Contact the development team

## 🔄 Version History

- **v0.1.0**: Initial release with core functionality
  - Cross-platform support
  - Demo and full modes
  - Certificate generation
  - Basic verification

---

**⚠️ DISCLAIMER**: This software is for authorized use only. Users are responsible for compliance with local laws and regulations. The developers are not responsible for any data loss or misuse of this software.
