#!/usr/bin/env node

/**
 * SecureWipe Demo Script
 * 
 * This script demonstrates the key features of SecureWipe
 * without requiring the full Electron GUI.
 */

const { spawn } = require('child_process');
const fs = require('fs').promises;
const path = require('path');

class SecureWipeDemo {
    constructor() {
        this.demoDir = path.join(__dirname, 'demo-data');
        this.results = {
            filesCreated: 0,
            filesScanned: 0,
            certificatesGenerated: 0,
            errors: []
        };
    }

    async run() {
        console.log('🔒 SecureWipe Demo Starting...\n');

        try {
            await this.setupDemoData();
            await this.demonstrateScanning();
            await this.demonstrateDryRun();
            await this.demonstrateCertificateGeneration();
            await this.cleanup();
            
            this.printResults();
        } catch (error) {
            console.error('❌ Demo failed:', error.message);
            process.exit(1);
        }
    }

    async setupDemoData() {
        console.log('📁 Setting up demo data...');
        
        // Create demo directory
        await fs.mkdir(this.demoDir, { recursive: true });
        
        // Create various file types for demonstration
        const demoFiles = [
            { name: 'important-document.pdf', content: 'This is a PDF document' },
            { name: 'secret-key.pem', content: '-----BEGIN PRIVATE KEY-----\nMOCK_KEY_DATA\n-----END PRIVATE KEY-----' },
            { name: 'database.sqlite', content: 'SQLite database content' },
            { name: 'photo.jpg', content: 'JPEG image data' },
            { name: 'aadhar-card.pdf', content: 'Aadhar card document' },
            { name: 'salary-slip.xlsx', content: 'Excel salary data' },
            { name: 'config.env', content: 'API_KEY=secret123\nDB_PASSWORD=password' }
        ];

        for (const file of demoFiles) {
            const filePath = path.join(this.demoDir, file.name);
            await fs.writeFile(filePath, file.content);
            this.results.filesCreated++;
        }

        console.log(`✅ Created ${this.results.filesCreated} demo files\n`);
    }

    async demonstrateScanning() {
        console.log('🔍 Demonstrating file scanning...');
        
        try {
            // Simulate the scanning process
            const files = await fs.readdir(this.demoDir);
            const importantFiles = files.filter(file => {
                const ext = path.extname(file).toLowerCase();
                const importantExts = ['.pdf', '.pem', '.key', '.sqlite', '.env'];
                return importantExts.includes(ext) || 
                       file.toLowerCase().includes('aadhar') ||
                       file.toLowerCase().includes('salary');
            });

            this.results.filesScanned = importantFiles.length;
            
            console.log(`📊 Scan Results:`);
            console.log(`   Total files: ${files.length}`);
            console.log(`   Important files found: ${importantFiles.length}`);
            console.log(`   Files: ${importantFiles.join(', ')}\n`);
        } catch (error) {
            this.results.errors.push(`Scanning failed: ${error.message}`);
        }
    }

    async demonstrateDryRun() {
        console.log('🔍 Demonstrating dry run...');
        
        try {
            const dryRunLog = path.join(this.demoDir, 'dryrun-log.txt');
            let logContent = `SecureWipe Dry Run Log\n`;
            logContent += `Timestamp: ${new Date().toISOString()}\n`;
            logContent += `Target: ${this.demoDir}\n`;
            logContent += `Mode: Demo\n\n`;
            
            const files = await fs.readdir(this.demoDir);
            logContent += `Files that would be deleted:\n`;
            
            for (const file of files) {
                if (file !== 'dryrun-log.txt') {
                    const filePath = path.join(this.demoDir, file);
                    const stats = await fs.stat(filePath);
                    logContent += `  ${file} (${stats.size} bytes)\n`;
                }
            }
            
            await fs.writeFile(dryRunLog, logContent);
            console.log(`✅ Dry run log created: ${dryRunLog}\n`);
        } catch (error) {
            this.results.errors.push(`Dry run failed: ${error.message}`);
        }
    }

    async demonstrateCertificateGeneration() {
        console.log('📜 Demonstrating certificate generation...');
        
        try {
            const certificateData = {
                certificate_id: this.generateUUID(),
                version: "1.0",
                dry_run: true,
                issuer: "SecureWipe v0.1 (Demo)",
                device: {
                    os: process.platform,
                    drive: this.demoDir,
                    serial: "DEMO123",
                    model: "Demo Drive"
                },
                wipe: {
                    method: "file_overwrite",
                    tool: "demo",
                    passes: 3,
                    target_paths: [this.demoDir]
                },
                start_time: new Date().toISOString(),
                end_time: new Date().toISOString(),
                operator: {
                    verified_id: "DEMO_USER",
                    activation_code: "DEMO_CODE"
                }
            };

            const certPath = path.join(this.demoDir, 'certificate.json');
            await fs.writeFile(certPath, JSON.stringify(certificateData, null, 2));
            
            this.results.certificatesGenerated = 1;
            console.log(`✅ Certificate generated: ${certPath}\n`);
        } catch (error) {
            this.results.errors.push(`Certificate generation failed: ${error.message}`);
        }
    }

    async cleanup() {
        console.log('🧹 Cleaning up demo data...');
        
        try {
            await fs.rmdir(this.demoDir, { recursive: true });
            console.log('✅ Demo data cleaned up\n');
        } catch (error) {
            console.log(`⚠️  Cleanup warning: ${error.message}\n`);
        }
    }

    printResults() {
        console.log('📊 Demo Results:');
        console.log(`   Files created: ${this.results.filesCreated}`);
        console.log(`   Files scanned: ${this.results.filesScanned}`);
        console.log(`   Certificates generated: ${this.results.certificatesGenerated}`);
        console.log(`   Errors: ${this.results.errors.length}`);
        
        if (this.results.errors.length > 0) {
            console.log('\n❌ Errors encountered:');
            this.results.errors.forEach(error => console.log(`   - ${error}`));
        }
        
        console.log('\n🎉 Demo completed successfully!');
        console.log('\nTo run the full application:');
        console.log('   npm start');
        console.log('\nTo start the services:');
        console.log('   ./start-services.sh');
    }

    generateUUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c == 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }
}

// Run the demo
if (require.main === module) {
    const demo = new SecureWipeDemo();
    demo.run().catch(console.error);
}

module.exports = SecureWipeDemo;
