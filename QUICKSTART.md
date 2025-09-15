# 🚀 SecureWipe Quick Start Guide

## ⚡ Get Started in 5 Minutes

### 1. Install Dependencies
```bash
# Install main app
npm install

# Install services
cd services/auth && npm install
cd ../verify && npm install
cd ../..
```

### 2. Build Helper Binary
```bash
./build-helper.sh
```

### 3. Run Demo (Safe Testing)
```bash
node demo.js
```

### 4. Start Services
```bash
./start-services.sh
```

### 5. Launch Application
```bash
# Development mode
npm run dev

# Or production mode
npm start
```

## 🎯 Quick Test Flow

1. **Choose Demo Mode** (safe - no data deleted)
2. **Skip Auth** (click "Dev Mode" button)
3. **Select Drives** (check C: drive or /home)
4. **Scan Files** (see what would be deleted)
5. **Generate Certificate** (get tamper-proof proof)

## 🔧 Development Commands

```bash
# Run demo
node demo.js

# Start services
./start-services.sh

# Stop services
./stop-services.sh

# Build for distribution
npm run build:all

# Development mode
npm run dev
```

## 📁 Project Structure

```
securewipe/
├── src/                    # Main application
│   ├── main.js            # Electron main process
│   ├── renderer/          # UI components
│   └── workers/           # Node.js workers
├── cmd/helper/            # Go helper source
├── services/              # Microservices
│   ├── auth/             # Authentication
│   └── verify/           # Certificate verification
├── bin/                  # Built binaries
└── demo.js              # Demo script
```

## 🚨 Important Notes

- **Demo Mode**: Safe testing, no data deleted
- **Full Mode**: Actually deletes data (use VMs!)
- **Dev Mode**: Skip authentication for testing
- **Always backup** important data before using Full Mode

## 🆘 Troubleshooting

### Services won't start
```bash
# Check if ports are free
lsof -i :3001
lsof -i :3002

# Kill processes if needed
kill -9 <PID>
```

### Build fails
```bash
# Clean and rebuild
rm -rf node_modules
npm install
./build-helper.sh
```

### Permission errors
```bash
# Make scripts executable
chmod +x *.sh
chmod +x demo.js
```

## 📞 Support

- Check README.md for detailed documentation
- Run `node demo.js` to test functionality
- Use Demo Mode for safe testing
