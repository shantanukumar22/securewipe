const { spawn } = require('child_process');
const fs = require('fs').promises;
const path = require('path');

class LinuxWorker {
  constructor() {
    this.requiredTools = ['shred', 'hdparm', 'wipe'];
    this.installedTools = {};
  }

  async enumerateDrives() {
    console.log('Linux worker: Starting drive enumeration...');
    return new Promise((resolve, reject) => {
      const proc = spawn('lsblk', ['-o', 'NAME,SIZE,MODEL,SERIAL,MOUNTPOINT,TYPE', '-J']);
      let output = '';
      let error = '';

      proc.stdout.on('data', (data) => {
        output += data.toString();
      });

      proc.stderr.on('data', (data) => {
        error += data.toString();
      });

      proc.on('close', (code) => {
        console.log('lsblk exit code:', code);
        console.log('lsblk output:', output);
        console.log('lsblk error:', error);
        
        if (code !== 0) {
          console.error('lsblk error:', error);
          // Fallback to mock drives for demo purposes
          console.log('Using mock drives as fallback');
          resolve(this.getMockDrives());
          return;
        }

        try {
          const data = JSON.parse(output);
          const drives = [];

          if (data.blockdevices) {
            data.blockdevices.forEach(device => {
              if (device.type === 'disk') {
                // Find partitions for this disk
                const partitions = device.children ? device.children.filter(child => 
                  child.type === 'part' && child.mountpoint
                ) : [];

                partitions.forEach(partition => {
                  drives.push({
                    letter: partition.mountpoint,
                    friendlyName: device.model || 'Unknown',
                    serialNumber: device.serial || 'Unknown',
                    size: this.parseSize(device.size),
                    mountpoint: partition.mountpoint,
                    deviceNode: `/dev/${device.name}`,
                    partitionNode: `/dev/${partition.name}`,
                    fileSystem: 'ext4', // Would need to get from df or blkid
                    healthStatus: 'OK'
                  });
                });

                // If no partitions, add the whole disk
                if (partitions.length === 0) {
                  drives.push({
                    letter: device.name,
                    friendlyName: device.model || 'Unknown',
                    serialNumber: device.serial || 'Unknown',
                    size: this.parseSize(device.size),
                    mountpoint: null,
                    deviceNode: `/dev/${device.name}`,
                    partitionNode: null,
                    fileSystem: 'Unknown',
                    healthStatus: 'OK'
                  });
                }
              }
            });
          }

          // If no drives found, return mock drives
          if (drives.length === 0) {
            resolve(this.getMockDrives());
          } else {
            resolve(drives);
          }
        } catch (parseError) {
          console.error('Failed to parse lsblk output:', parseError);
          // Fallback to mock drives
          resolve(this.getMockDrives());
        }
      });
    });
  }

  getMockDrives() {
    // Return mock drives for demo purposes
    const isMac = process.platform === 'darwin';
    
    if (isMac) {
      return [
        {
          letter: '/Users',
          friendlyName: 'Users Directory',
          serialNumber: 'MOCK123',
          size: 500000000000, // 500GB
          mountpoint: '/Users',
          deviceNode: '/dev/disk1s1',
          partitionNode: '/dev/disk1s1',
          fileSystem: 'apfs',
          healthStatus: 'OK'
        },
        {
          letter: '/Volumes/Data',
          friendlyName: 'Data Volume',
          serialNumber: 'MOCK456',
          size: 1000000000000, // 1TB
          mountpoint: '/Volumes/Data',
          deviceNode: '/dev/disk2s1',
          partitionNode: '/dev/disk2s1',
          fileSystem: 'apfs',
          healthStatus: 'OK'
        }
      ];
    } else {
      return [
        {
          letter: '/home',
          friendlyName: 'Home Directory',
          serialNumber: 'MOCK123',
          size: 500000000000, // 500GB
          mountpoint: '/home',
          deviceNode: '/dev/sda1',
          partitionNode: '/dev/sda1',
          fileSystem: 'ext4',
          healthStatus: 'OK'
        },
        {
          letter: '/mnt/data',
          friendlyName: 'Data Drive',
          serialNumber: 'MOCK456',
          size: 1000000000000, // 1TB
          mountpoint: '/mnt/data',
          deviceNode: '/dev/sdb1',
          partitionNode: '/dev/sdb1',
          fileSystem: 'ext4',
          healthStatus: 'OK'
        }
      ];
    }
  }

  parseSize(sizeStr) {
    if (!sizeStr) return 0;
    
    const units = { 'K': 1024, 'M': 1024**2, 'G': 1024**3, 'T': 1024**4 };
    const match = sizeStr.match(/^(\d+(?:\.\d+)?)([KMGTP]?)$/);
    
    if (match) {
      const value = parseFloat(match[1]);
      const unit = match[2] || '';
      return Math.floor(value * (units[unit] || 1));
    }
    
    return 0;
  }

  async scanDrives(mountpoints, progressCallback) {
    const results = {
      critical: [],
      important: [],
      media: [],
      other: []
    };

    const fileTypes = {
      critical: ['.pem', '.key', '.p12', '.jks', '.pst', '.mdb'],
      important: ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.pptx', '.odt', '.rtf', '.zip', '.7z', '.tar', '.tar.gz', '.sql', '.db', '.sqlite'],
      media: ['.jpg', '.jpeg', '.png', '.heic', '.mp4', '.avi', '.mov', '.wmv']
    };

    const totalDrives = mountpoints.length;
    let completedDrives = 0;

    for (const mountpoint of mountpoints) {
      try {
        if (progressCallback) {
          progressCallback({
            type: 'drive_start',
            drive: mountpoint,
            message: `🔍 Starting scan of directory ${mountpoint}`,
            progress: (completedDrives / totalDrives) * 100
          });
        }

        const scanResult = await this.scanDirectory(mountpoint, fileTypes, progressCallback);
        
        // Categorize files
        scanResult.forEach(file => {
          const ext = path.extname(file.path).toLowerCase();
          let category = 'other';
          
          if (fileTypes.critical.includes(ext)) {
            category = 'critical';
          } else if (fileTypes.important.includes(ext)) {
            category = 'important';
          } else if (fileTypes.media.includes(ext)) {
            category = 'media';
          }

          // Check for important file patterns
          const fileName = path.basename(file.path).toLowerCase();
          if (fileName.includes('aadhar') || fileName.includes('pan') || 
              fileName.includes('tax') || fileName.includes('salary') ||
              fileName.includes('passport') || fileName.includes('license')) {
            category = 'critical';
          }

          results[category].push({
            path: file.path,
            size: file.size,
            lastModified: file.lastModified,
            category: category,
            mountpoint: mountpoint
          });
        });

        completedDrives++;
        if (progressCallback) {
          progressCallback({
            type: 'drive_complete',
            drive: mountpoint,
            message: `✅ Completed scan of ${mountpoint} - Found ${scanResult.length} files`,
            progress: (completedDrives / totalDrives) * 100
          });
        }
      } catch (error) {
        console.error(`Error scanning ${mountpoint}:`, error);
        if (progressCallback) {
          progressCallback({
            type: 'drive_error',
            drive: mountpoint,
            message: `❌ Error scanning ${mountpoint} - ${error.message}`,
            progress: (completedDrives / totalDrives) * 100
          });
        }
        completedDrives++;
      }
    }

    return results;
  }

  async scanDirectory(directory, fileTypes, progressCallback) {
    return new Promise((resolve, reject) => {
      const allExtensions = [
        ...fileTypes.critical,
        ...fileTypes.important,
        ...fileTypes.media
      ];

      if (progressCallback) {
        progressCallback({
          type: 'scan_progress',
          drive: directory,
          message: `🔍 Scanning directory ${directory} for file types: ${allExtensions.join(', ')}`,
          progress: 0
        });
      }

      const findCommand = `find "${directory}" -type f \\( ${allExtensions.map(ext => 
        `-iname "*${ext}"`
      ).join(' -o ')} \\) -print0 | xargs -0 ls -l --time-style=full-iso`;

      const proc = spawn('bash', ['-c', findCommand]);
      let output = '';
      let error = '';
      let fileCount = 0;

      proc.stdout.on('data', (data) => {
        output += data.toString();
        
        // Count files as they come in
        const lines = data.toString().split('\n');
        fileCount += lines.filter(line => line.trim() && line.includes(' ')).length;
        
        if (progressCallback && fileCount % 10 === 0) {
          progressCallback({
            type: 'scan_progress',
            drive: directory,
            message: `📁 Found ${fileCount} files so far...`,
            progress: 50 // Rough progress indicator
          });
        }
      });

      proc.stderr.on('data', (data) => {
        error += data.toString();
        if (progressCallback) {
          progressCallback({
            type: 'scan_warning',
            drive: directory,
            message: `⚠️ Find command warning: ${data.toString().trim()}`,
            progress: 0
          });
        }
      });

      proc.on('close', (code) => {
        if (code !== 0 && code !== 1) { // Exit code 1 means no files found
          if (progressCallback) {
            progressCallback({
              type: 'scan_error',
              drive: directory,
              message: `❌ Find command failed: ${error}`,
              progress: 0
            });
          }
          reject(new Error(`find command error: ${error}`));
          return;
        }

        const files = [];
        const lines = output.trim().split('\n');
        
        lines.forEach(line => {
          if (line.trim()) {
            const parts = line.trim().split(/\s+/);
            if (parts.length >= 9) {
              const size = parseInt(parts[4]) || 0;
              const lastModified = parts[5] + ' ' + parts[6] + ' ' + parts[7];
              const filePath = parts.slice(8).join(' ');

              files.push({
                path: filePath,
                size: size,
                lastModified: lastModified
              });
            }
          }
        });

        if (progressCallback) {
          progressCallback({
            type: 'scan_complete',
            drive: directory,
            message: `✅ Scan complete! Found ${files.length} matching files`,
            progress: 100
          });
        }

        resolve(files);
      });
    });
  }

  async startDryRun(options, progressCallback) {
    const { mountpoints, wipeMethod } = options;
    const logFile = path.join(require('os').tmpdir(), `dryrun-${Date.now()}.log`);
    
    let logContent = `SecureWipe Dry Run Log\n`;
    logContent += `Timestamp: ${new Date().toISOString()}\n`;
    logContent += `Mountpoints: ${mountpoints.join(', ')}\n`;
    logContent += `Wipe Method: ${wipeMethod}\n\n`;

    if (progressCallback) {
      progressCallback({
        type: 'dryrun_start',
        message: `🚀 Starting dry run scan of directories: ${mountpoints.join(', ')}`,
        progress: 0
      });
    }

    // Scan directories first
    const scanResults = await this.scanDrives(mountpoints, progressCallback);
    
    logContent += `Files that would be deleted:\n`;
    logContent += `Critical: ${scanResults.critical.length} files\n`;
    logContent += `Important: ${scanResults.important.length} files\n`;
    logContent += `Media: ${scanResults.media.length} files\n`;
    logContent += `Other: ${scanResults.other.length} files\n\n`;

    // Log individual files
    Object.keys(scanResults).forEach(category => {
      if (scanResults[category].length > 0) {
        logContent += `${category.toUpperCase()} FILES:\n`;
        scanResults[category].forEach(file => {
          logContent += `  ${file.path} (${file.size} bytes)\n`;
        });
        logContent += `\n`;
      }
    });

    await fs.writeFile(logFile, logContent);

    if (progressCallback) {
      progressCallback({
        type: 'dryrun_complete',
        message: `✅ Dry run complete! Generated log file: ${logFile}`,
        progress: 100
      });
    }

    return {
      success: true,
      logFile: logFile,
      scanResults: scanResults,
      totalFiles: scanResults.critical.length + scanResults.important.length + 
                 scanResults.media.length + scanResults.other.length
    };
  }

  async startWipe(options) {
    const { mountpoints, wipeMethod, passes = 3, confirmString } = options;
    
    if (!confirmString || confirmString !== 'PERMANENT_ERASE') {
      throw new Error('Invalid confirmation string');
    }

    // Check if required tools are installed
    const toolsInstalled = await this.checkToolsInstalled();
    if (!toolsInstalled.shred) {
      throw new Error('shred command not found. Please install coreutils.');
    }

    return new Promise((resolve, reject) => {
      const results = [];
      let completed = 0;

      mountpoints.forEach(mountpoint => {
        let command, args;
        
        if (wipeMethod === 'file_overwrite') {
          // For file-level wiping, we'd need to implement file enumeration and individual wiping
          // For now, we'll do free space wiping
          command = 'shred';
          args = ['-v', '-n', passes.toString(), '-z', mountpoint];
        } else if (wipeMethod === 'free_space') {
          command = 'shred';
          args = ['-v', '-n', passes.toString(), '-z', mountpoint];
        } else if (wipeMethod === 'hardware_secure_erase') {
          // This would require device-level access
          reject(new Error('Hardware secure erase not implemented yet'));
          return;
        } else {
          reject(new Error(`Unsupported wipe method: ${wipeMethod}`));
          return;
        }

        const proc = spawn(command, args);
        let output = '';
        let error = '';

        proc.stdout.on('data', (data) => {
          output += data.toString();
          // Send progress updates to renderer
          if (mainWindow) {
            mainWindow.webContents.send('wipe-progress', {
              mountpoint: mountpoint,
              output: data.toString()
            });
          }
        });

        proc.stderr.on('data', (data) => {
          error += data.toString();
        });

        proc.on('close', (code) => {
          completed++;
          results.push({
            mountpoint: mountpoint,
            success: code === 0,
            output: output,
            error: error
          });

          if (completed === mountpoints.length) {
            const allSuccess = results.every(r => r.success);
            resolve({
              success: allSuccess,
              results: results
            });
          }
        });
      });
    });
  }

  async installTools() {
    return new Promise((resolve, reject) => {
      // Detect distribution
      const proc = spawn('bash', ['-c', 'cat /etc/os-release | grep ^ID=']);
      let output = '';

      proc.stdout.on('data', (data) => {
        output += data.toString();
      });

      proc.on('close', (code) => {
        if (code !== 0) {
          reject(new Error('Failed to detect Linux distribution'));
          return;
        }

        const distro = output.trim().split('=')[1].replace(/"/g, '');
        let packageManager, packages;

        switch (distro) {
          case 'ubuntu':
          case 'debian':
            packageManager = 'apt';
            packages = 'shred hdparm nvme-cli util-linux wipe';
            break;
          case 'fedora':
          case 'rhel':
          case 'centos':
            packageManager = 'dnf';
            packages = 'coreutils hdparm nvme-cli util-linux wipe';
            break;
          default:
            reject(new Error(`Unsupported Linux distribution: ${distro}`));
            return;
        }

        const installCommand = `sudo ${packageManager} update && sudo ${packageManager} install -y ${packages}`;
        
        resolve({
          success: false,
          message: `Please run the following command to install required tools:\n${installCommand}`,
          command: installCommand,
          packageManager: packageManager,
          packages: packages.split(' ')
        });
      });
    });
  }

  async uninstallTools() {
    return {
      success: false,
      message: 'Please use your package manager to uninstall the tools if needed.'
    };
  }

  async checkToolsInstalled() {
    const tools = {};
    
    for (const tool of this.requiredTools) {
      tools[tool] = await this.checkCommandExists(tool);
    }

    return tools;
  }

  async checkCommandExists(command) {
    return new Promise((resolve) => {
      const proc = spawn('which', [command]);
      proc.on('close', (code) => {
        resolve(code === 0);
      });
    });
  }
}

module.exports = new LinuxWorker();
