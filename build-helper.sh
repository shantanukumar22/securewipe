#!/bin/bash

# Build script for SecureWipe Go helper

echo "Building SecureWipe Go helper..."

# Create bin directory
mkdir -p bin

# Build for Windows
echo "Building for Windows..."
GOOS=windows GOARCH=amd64 go build -o bin/helper_windows.exe ./cmd/helper

# Build for Linux
echo "Building for Linux..."
GOOS=linux GOARCH=amd64 go build -o bin/helper_linux ./cmd/helper

# Build for macOS (optional)
echo "Building for macOS..."
GOOS=darwin GOARCH=amd64 go build -o bin/helper_macos ./cmd/helper

echo "Build complete!"
echo "Binaries created:"
ls -la bin/

# Make Linux binary executable
chmod +x bin/helper_linux
chmod +x bin/helper_macos

echo "Helper binaries are ready for packaging with Electron app."
