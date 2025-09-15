const { ipcRenderer } = require('electron');

class SecureWipeApp {
    constructor() {
        this.currentScreen = 'welcome';
        this.selectedDrives = [];
        this.scanResults = null;
        this.isDevMode = false;
        this.currentMode = null; // 'demo' or 'full'
        
        this.initializeApp();
    }

    initializeApp() {
        this.setupEventListeners();
        this.showScreen('welcome');
        this.loadSettings();
    }

    setupEventListeners() {
        // Welcome screen
        document.getElementById('demo-mode-btn').addEventListener('click', () => {
            this.currentMode = 'demo';
            this.showScreen('auth');
        });

        document.getElementById('full-mode-btn').addEventListener('click', () => {
            this.currentMode = 'full';
            this.showScreen('auth');
        });

        // Auth screen
        document.getElementById('unlock-btn').addEventListener('click', () => {
            this.handleAuth();
        });

        document.getElementById('get-code-btn').addEventListener('click', () => {
            this.openAuthService();
        });

        document.getElementById('dev-mode-btn').addEventListener('click', () => {
            this.enableDevMode();
        });

        // Drive selection
        document.getElementById('scan-drives-btn').addEventListener('click', () => {
            this.scanDrives();
        });

        document.getElementById('select-all-btn').addEventListener('click', () => {
            this.selectAllDrives();
        });

        document.getElementById('select-none-btn').addEventListener('click', () => {
            this.selectNoneDrives();
        });

        document.getElementById('demo-scan-btn').addEventListener('click', () => {
            this.startDryRun();
        });

        document.getElementById('proceed-wipe-btn').addEventListener('click', () => {
            this.showScreen('scan-results');
        });

        // Scan results
        document.getElementById('back-to-drives-btn').addEventListener('click', () => {
            this.showScreen('drive-selection');
        });

        document.getElementById('proceed-to-confirm-btn').addEventListener('click', () => {
            this.showScreen('confirmation');
        });

        // Confirmation
        document.getElementById('back-to-results-btn').addEventListener('click', () => {
            this.showScreen('scan-results');
        });

        document.getElementById('confirm-input').addEventListener('input', (e) => {
            const confirmBtn = document.getElementById('start-wipe-btn');
            confirmBtn.disabled = e.target.value !== 'PERMANENT_ERASE';
        });

        document.getElementById('start-wipe-btn').addEventListener('click', () => {
            this.startWipe();
        });

        // Certificate
        document.getElementById('view-json-btn').addEventListener('click', () => {
            this.viewCertificate('json');
        });

        document.getElementById('view-pdf-btn').addEventListener('click', () => {
            this.viewCertificate('pdf');
        });

        document.getElementById('verify-online-btn').addEventListener('click', () => {
            this.verifyOnline();
        });

        document.getElementById('new-wipe-btn').addEventListener('click', () => {
            this.resetApp();
        });

        // Settings
        document.getElementById('install-tools-btn').addEventListener('click', () => {
            this.installTools();
        });

        document.getElementById('uninstall-tools-btn').addEventListener('click', () => {
            this.uninstallTools();
        });

        document.getElementById('dev-mode-checkbox').addEventListener('change', (e) => {
            this.isDevMode = e.target.checked;
            this.saveSettings();
        });

        document.getElementById('back-to-main-btn').addEventListener('click', () => {
            this.showScreen('welcome');
        });

        // Footer
        document.getElementById('settings-btn').addEventListener('click', () => {
            this.showScreen('settings');
        });

        // IPC listeners
        ipcRenderer.on('wipe-progress', (event, data) => {
            this.updateProgress(data);
        });
    }

    showScreen(screenName) {
        // Hide all screens
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });

        // Show selected screen
        document.getElementById(`${screenName}-screen`).classList.add('active');
        this.currentScreen = screenName;

        // Load data for specific screens
        if (screenName === 'drive-selection') {
            this.loadDrives();
        } else if (screenName === 'settings') {
            this.loadSettings();
        }
    }

    async loadDrives() {
        try {
            this.showLoading('Enumerating drives...');
            console.log('Loading drives...');
            const drives = await ipcRenderer.invoke('enumerate-drives');
            console.log('Drives received:', drives);
            this.populateDrivesList(drives);
            this.hideLoading();
        } catch (error) {
            console.error('Error loading drives:', error);
            this.hideLoading();
            this.showError('Failed to load drives: ' + error.message);
        }
    }

    populateDrivesList(drives) {
        console.log('Populating drives list with:', drives);
        const drivesList = document.getElementById('drives-list');
        drivesList.innerHTML = '';

        if (!drives || drives.length === 0) {
            drivesList.innerHTML = '<div class="drive-item">No drives found. Using mock drives for demo.</div>';
            return;
        }

        drives.forEach(drive => {
            const driveItem = document.createElement('div');
            driveItem.className = 'drive-item';
            driveItem.innerHTML = `
                <input type="checkbox" class="drive-checkbox" data-drive="${drive.letter || drive.mountpoint}">
                <div class="drive-info">
                    <div class="drive-letter">${drive.letter || drive.mountpoint}</div>
                    <div class="drive-details">
                        ${drive.friendlyName} | ${this.formatBytes(drive.size)} | ${drive.fileSystem || 'Unknown FS'}
                    </div>
                </div>
            `;

            // Add event listener for checkbox
            const checkbox = driveItem.querySelector('.drive-checkbox');
            checkbox.addEventListener('change', (e) => {
                if (e.target.checked) {
                    driveItem.classList.add('selected');
                    this.selectedDrives.push(drive.letter || drive.mountpoint);
                } else {
                    driveItem.classList.remove('selected');
                    this.selectedDrives = this.selectedDrives.filter(d => d !== (drive.letter || drive.mountpoint));
                }
            });

            drivesList.appendChild(driveItem);
        });
    }

    selectAllDrives() {
        document.querySelectorAll('.drive-checkbox').forEach(checkbox => {
            checkbox.checked = true;
            checkbox.closest('.drive-item').classList.add('selected');
        });
        this.selectedDrives = Array.from(document.querySelectorAll('.drive-checkbox')).map(cb => cb.dataset.drive);
    }

    selectNoneDrives() {
        document.querySelectorAll('.drive-checkbox').forEach(checkbox => {
            checkbox.checked = false;
            checkbox.closest('.drive-item').classList.remove('selected');
        });
        this.selectedDrives = [];
    }

    async scanDrives() {
        if (this.selectedDrives.length === 0) {
            this.showError('Please select at least one drive to scan');
            return;
        }

        try {
            this.showLoading('Scanning drives for important files...');
            this.initializeProgressLog();
            
            // Set up progress listener
            ipcRenderer.on('scan-progress', (event, progress) => {
                this.updateProgressLog(progress);
            });
            
            const results = await ipcRenderer.invoke('scan-drives', this.selectedDrives);
            this.scanResults = results;
            this.populateScanResults(results);
            this.showScreen('scan-results');
            this.hideLoading();
            
            // Remove progress listener
            ipcRenderer.removeAllListeners('scan-progress');
        } catch (error) {
            this.hideLoading();
            this.showError('Failed to scan drives: ' + error.message);
            ipcRenderer.removeAllListeners('scan-progress');
        }
    }

    populateScanResults(results) {
        // Update summary counts
        document.getElementById('critical-count').textContent = results.critical.length;
        document.getElementById('important-count').textContent = results.important.length;
        document.getElementById('media-count').textContent = results.media.length;
        document.getElementById('other-count').textContent = results.other.length;

        // Populate file lists
        this.populateFileList('critical-files', results.critical);
        this.populateFileList('important-files', results.important);
        this.populateFileList('media-files', results.media);
        this.populateFileList('other-files', results.other);

        // Show/hide proceed button based on mode
        const proceedBtn = document.getElementById('proceed-wipe-btn');
        if (this.currentMode === 'full') {
            proceedBtn.style.display = 'inline-block';
        } else {
            proceedBtn.style.display = 'none';
        }
    }

    populateFileList(containerId, files) {
        const container = document.getElementById(containerId);
        container.innerHTML = '';

        if (files.length === 0) {
            container.innerHTML = '<div class="file-item">No files found</div>';
            return;
        }

        files.forEach(file => {
            const fileItem = document.createElement('div');
            fileItem.className = 'file-item';
            fileItem.innerHTML = `
                <input type="checkbox" class="file-checkbox" checked>
                <div class="file-path">${file.path}</div>
                <div class="file-size">${this.formatBytes(file.size)}</div>
            `;
            container.appendChild(fileItem);
        });
    }

    async startDryRun() {
        if (this.selectedDrives.length === 0) {
            this.showError('Please select at least one drive to scan');
            return;
        }

        try {
            this.showLoading('Starting dry run...');
            this.initializeProgressLog();
            
            // Set up progress listener
            ipcRenderer.on('scan-progress', (event, progress) => {
                this.updateProgressLog(progress);
            });
            
            const options = {
                driveLetters: this.selectedDrives,
                wipeMethod: 'file_overwrite',
                dryRun: true
            };
            
            const result = await ipcRenderer.invoke('start-dry-run', options);
            
            if (result.success) {
                this.scanResults = result.scanResults;
                this.populateScanResults(result.scanResults);
                this.showScreen('scan-results');
                this.showSuccess(`Dry run completed. Found ${result.totalFiles} files that would be deleted.`);
            } else {
                this.showError('Dry run failed');
            }
            
            this.hideLoading();
            ipcRenderer.removeAllListeners('scan-progress');
        } catch (error) {
            this.hideLoading();
            this.showError('Dry run failed: ' + error.message);
            ipcRenderer.removeAllListeners('scan-progress');
        }
    }

    async startWipe() {
        if (this.currentMode !== 'full') {
            this.showError('Wipe operation is only available in Full Mode');
            return;
        }

        const confirmInput = document.getElementById('confirm-input');
        if (confirmInput.value !== 'PERMANENT_ERASE') {
            this.showError('Please type "PERMANENT_ERASE" to confirm');
            return;
        }

        try {
            this.showScreen('progress');
            this.updateProgress({ output: 'Starting wipe operation...' });

            const options = {
                driveLetters: this.selectedDrives,
                wipeMethod: 'file_overwrite',
                passes: 3,
                confirmString: 'PERMANENT_ERASE'
            };

            const result = await ipcRenderer.invoke('start-wipe', options);
            
            if (result.success) {
                this.showSuccess('Wipe operation completed successfully');
                await this.generateCertificate();
            } else {
                this.showError('Wipe operation failed');
            }
        } catch (error) {
            this.showError('Wipe operation failed: ' + error.message);
        }
    }

    async generateCertificate() {
        try {
            const certificateData = {
                platform: process.platform,
                drive: this.selectedDrives.join(', '),
                wipeMethod: 'file_overwrite',
                tool: process.platform === 'win32' ? 'sdelete' : 'shred',
                passes: 3,
                targetPaths: this.selectedDrives,
                startTime: new Date().toISOString(),
                endTime: new Date().toISOString(),
                dryRun: this.currentMode === 'demo'
            };

            const result = await ipcRenderer.invoke('generate-certificate', certificateData);
            
            if (result.success) {
                this.populateCertificateInfo(result.certificateData);
                this.showScreen('certificate');
            } else {
                this.showError('Failed to generate certificate');
            }
        } catch (error) {
            this.showError('Certificate generation failed: ' + error.message);
        }
    }

    populateCertificateInfo(certData) {
        document.getElementById('cert-id').textContent = certData.certificate_id;
        document.getElementById('cert-status').textContent = certData.dry_run ? 'Dry Run' : 'Completed';
        document.getElementById('cert-files').textContent = this.scanResults ? 
            Object.values(this.scanResults).reduce((sum, files) => sum + files.length, 0) : 0;
    }

    updateProgress(data) {
        const progressLog = document.getElementById('progress-log');
        if (progressLog) {
            const logEntry = document.createElement('div');
            logEntry.textContent = data.output;
            progressLog.appendChild(logEntry);
            progressLog.scrollTop = progressLog.scrollHeight;
        }
    }

    async installTools() {
        try {
            this.showLoading('Installing required tools...');
            const result = await ipcRenderer.invoke('install-tools');
            this.hideLoading();
            
            if (result.success) {
                this.showSuccess('Tools installed successfully');
            } else {
                this.showError(result.message || 'Tool installation failed');
            }
        } catch (error) {
            this.hideLoading();
            this.showError('Tool installation failed: ' + error.message);
        }
    }

    async uninstallTools() {
        try {
            this.showLoading('Uninstalling tools...');
            const result = await ipcRenderer.invoke('uninstall-tools');
            this.hideLoading();
            
            if (result.success) {
                this.showSuccess('Tools uninstalled successfully');
            } else {
                this.showError(result.message || 'Tool uninstallation failed');
            }
        } catch (error) {
            this.hideLoading();
            this.showError('Tool uninstallation failed: ' + error.message);
        }
    }

    async loadSettings() {
        // Load dev mode setting
        const devModeCheckbox = document.getElementById('dev-mode-checkbox');
        if (devModeCheckbox) {
            devModeCheckbox.checked = this.isDevMode;
        }

        // Load tools status
        try {
            const toolsStatus = await ipcRenderer.invoke('check-tools-installed');
            this.updateToolsStatus(toolsStatus);
        } catch (error) {
            console.error('Failed to load tools status:', error);
        }
    }

    updateToolsStatus(status) {
        const statusContainer = document.getElementById('tools-status');
        if (statusContainer) {
            statusContainer.innerHTML = '';
            
            Object.entries(status).forEach(([tool, installed]) => {
                const statusItem = document.createElement('div');
                statusItem.innerHTML = `
                    <span>${tool}:</span>
                    <span style="color: ${installed ? '#38a169' : '#e53e3e'}">
                        ${installed ? '✓ Installed' : '✗ Not Installed'}
                    </span>
                `;
                statusContainer.appendChild(statusItem);
            });
        }
    }

    saveSettings() {
        // In a real app, you'd save to localStorage or a config file
        console.log('Settings saved:', { isDevMode: this.isDevMode });
    }

    handleAuth() {
        const activationCode = document.getElementById('activation-code').value.trim();
        
        if (!activationCode) {
            this.showError('Please enter an activation code');
            return;
        }

        // For demo purposes, accept any non-empty code
        if (activationCode.length > 0) {
            this.showSuccess('Authentication successful');
            this.showScreen('drive-selection');
        } else {
            this.showError('Invalid activation code');
        }
    }

    enableDevMode() {
        this.isDevMode = true;
        this.showSuccess('Dev mode enabled - skipping authentication');
        this.showScreen('drive-selection');
    }

    openAuthService() {
        // Open external auth service URL
        ipcRenderer.invoke('open-external', 'https://auth.securewipe.com');
    }

    viewCertificate(type) {
        // Implementation for viewing certificate files
        this.showInfo(`Opening ${type.toUpperCase()} certificate...`);
    }

    verifyOnline() {
        // Implementation for online verification
        this.showInfo('Verifying certificate online...');
    }

    resetApp() {
        this.currentScreen = 'welcome';
        this.selectedDrives = [];
        this.scanResults = null;
        this.currentMode = null;
        this.showScreen('welcome');
    }

    // Utility methods
    showScreen(screenName) {
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });
        document.getElementById(`${screenName}-screen`).classList.add('active');
        this.currentScreen = screenName;
    }

    showLoading(message) {
        // Create or update loading indicator
        let loadingEl = document.getElementById('loading-indicator');
        if (!loadingEl) {
            loadingEl = document.createElement('div');
            loadingEl.id = 'loading-indicator';
            loadingEl.className = 'loading-overlay';
            loadingEl.innerHTML = `
                <div class="loading-content">
                    <div class="loading"></div>
                    <div class="loading-message">${message}</div>
                </div>
            `;
            document.body.appendChild(loadingEl);
        } else {
            loadingEl.querySelector('.loading-message').textContent = message;
        }
    }

    hideLoading() {
        const loadingEl = document.getElementById('loading-indicator');
        if (loadingEl) {
            loadingEl.remove();
        }
    }

    showError(message) {
        this.showNotification(message, 'error');
    }

    showSuccess(message) {
        this.showNotification(message, 'success');
    }

    showInfo(message) {
        this.showNotification(message, 'info');
    }

    showNotification(message, type) {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;
        
        // Style the notification
        Object.assign(notification.style, {
            position: 'fixed',
            top: '20px',
            right: '20px',
            padding: '1rem 1.5rem',
            borderRadius: '8px',
            color: 'white',
            fontWeight: '600',
            zIndex: '10000',
            maxWidth: '400px',
            wordWrap: 'break-word'
        });

        if (type === 'error') {
            notification.style.background = 'linear-gradient(135deg, #e53e3e, #c53030)';
        } else if (type === 'success') {
            notification.style.background = 'linear-gradient(135deg, #38a169, #2f855a)';
        } else {
            notification.style.background = 'linear-gradient(135deg, #4299e1, #3182ce)';
        }

        document.body.appendChild(notification);

        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 5000);
    }

    initializeProgressLog() {
        const progressLog = document.getElementById('progress-log');
        const progressFill = document.getElementById('progress-fill');
        const progressText = document.getElementById('progress-text');
        
        if (progressLog) {
            progressLog.innerHTML = '<div class="log-entry">Ready to start scanning...</div>';
        }
        
        if (progressFill) {
            progressFill.style.width = '0%';
        }
        
        if (progressText) {
            progressText.textContent = '0%';
        }
    }

    updateProgressLog(progress) {
        const progressLog = document.getElementById('progress-log');
        const progressFill = document.getElementById('progress-fill');
        const progressText = document.getElementById('progress-text');
        
        if (progressLog) {
            const logEntry = document.createElement('div');
            logEntry.className = `log-entry ${progress.type}`;
            logEntry.textContent = progress.message;
            progressLog.appendChild(logEntry);
            
            // Auto-scroll to bottom
            progressLog.scrollTop = progressLog.scrollHeight;
        }
        
        if (progressFill && progressText) {
            const progressPercent = Math.round(progress.progress || 0);
            progressFill.style.width = `${progressPercent}%`;
            progressText.textContent = `${progressPercent}%`;
        }
    }

    formatBytes(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new SecureWipeApp();
});
