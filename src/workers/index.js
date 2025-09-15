const { spawn } = require('child_process');
const fs = require('fs').promises;
const path = require('path');
const os = require('os');

// Import platform-specific workers
const windowsWorker = require('./windows');
const linuxWorker = require('./linux');
const certificateWorker = require('./certificate');

class WorkerManager {
  constructor() {
    this.platform = process.platform;
    // Use the appropriate worker based on platform
    if (this.platform === 'win32') {
      this.worker = windowsWorker;
      console.log('Using Windows worker');
    } else {
      this.worker = linuxWorker;
      console.log('Using Linux worker');
    }
  }

  async enumerateDrives() {
    console.log('Enumerating drives...');
    return await this.worker.enumerateDrives();
  }

  async scanDrives(driveLetters, progressCallback) {
    console.log('Scanning drives:', driveLetters);
    return await this.worker.scanDrives(driveLetters, progressCallback);
  }

  async startDryRun(options, progressCallback) {
    console.log('Starting dry run with options:', options);
    return await this.worker.startDryRun(options, progressCallback);
  }

  async startWipe(options) {
    console.log('Starting wipe operation with options:', options);
    return await this.worker.startWipe(options);
  }

  async installTools() {
    console.log('Installing required tools...');
    return await this.worker.installTools();
  }

  async uninstallTools() {
    console.log('Uninstalling tools...');
    return await this.worker.uninstallTools();
  }

  async generateCertificate(data) {
    console.log('Generating certificate...');
    return await certificateWorker.generateCertificate(data);
  }

  async checkToolsInstalled() {
    return await this.worker.checkToolsInstalled();
  }
}

const workerManager = new WorkerManager();

module.exports = {
  enumerateDrives: () => workerManager.enumerateDrives(),
  scanDrives: (driveLetters) => workerManager.scanDrives(driveLetters),
  startDryRun: (options) => workerManager.startDryRun(options),
  startWipe: (options) => workerManager.startWipe(options),
  installTools: () => workerManager.installTools(),
  uninstallTools: () => workerManager.uninstallTools(),
  generateCertificate: (data) => workerManager.generateCertificate(data),
  checkToolsInstalled: () => workerManager.checkToolsInstalled()
};
