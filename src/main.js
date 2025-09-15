const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');

// Keep a global reference of the window object
let mainWindow;
let isDev = process.argv.includes('--dev');

function createWindow() {
  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true
    },
    icon: path.join(__dirname, '../assets/icon.png'),
    title: 'SecureWipe - Secure Data Erasure'
  });

  // Load the app
  mainWindow.loadFile(path.join(__dirname, 'renderer/index.html'));

  // Open DevTools in development
  if (isDev) {
    mainWindow.webContents.openDevTools();
  }

  // Emitted when the window is closed
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// This method will be called when Electron has finished initialization
app.whenReady().then(createWindow);

// Quit when all windows are closed
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// IPC Handlers
const workers = require('./workers');

// Drive enumeration
ipcMain.handle('enumerate-drives', async () => {
  try {
    return await workers.enumerateDrives();
  } catch (error) {
    console.error('Drive enumeration error:', error);
    throw error;
  }
});

// File scanning
ipcMain.handle('scan-drives', async (event, driveLetters) => {
  try {
    return await workers.scanDrives(driveLetters, (progress) => {
      event.sender.send('scan-progress', progress);
    });
  } catch (error) {
    console.error('Drive scanning error:', error);
    throw error;
  }
});

// Dry run
ipcMain.handle('start-dry-run', async (event, options) => {
  try {
    return await workers.startDryRun(options, (progress) => {
      event.sender.send('scan-progress', progress);
    });
  } catch (error) {
    console.error('Dry run error:', error);
    throw error;
  }
});

// Wipe operation
ipcMain.handle('start-wipe', async (event, options) => {
  try {
    return await workers.startWipe(options);
  } catch (error) {
    console.error('Wipe operation error:', error);
    throw error;
  }
});

// Tool installation
ipcMain.handle('install-tools', async () => {
  try {
    return await workers.installTools();
  } catch (error) {
    console.error('Tool installation error:', error);
    throw error;
  }
});

// Tool uninstallation
ipcMain.handle('uninstall-tools', async () => {
  try {
    return await workers.uninstallTools();
  } catch (error) {
    console.error('Tool uninstallation error:', error);
    throw error;
  }
});

// Certificate generation
ipcMain.handle('generate-certificate', async (event, data) => {
  try {
    return await workers.generateCertificate(data);
  } catch (error) {
    console.error('Certificate generation error:', error);
    throw error;
  }
});

// Show save dialog
ipcMain.handle('show-save-dialog', async (event, options) => {
  const result = await dialog.showSaveDialog(mainWindow, options);
  return result;
});

// Open external URL
ipcMain.handle('open-external', async (event, url) => {
  await shell.openExternal(url);
});

// Get app version
ipcMain.handle('get-app-version', () => {
  return app.getVersion();
});

// Get platform info
ipcMain.handle('get-platform-info', () => {
  return {
    platform: process.platform,
    arch: process.arch,
    version: os.release()
  };
});

// Check tools installed
ipcMain.handle('check-tools-installed', async () => {
  try {
    return await workers.checkToolsInstalled();
  } catch (error) {
    console.error('Check tools installed error:', error);
    throw error;
  }
});
