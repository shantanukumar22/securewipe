const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');
const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');

class CertificateWorker {
  constructor() {
    this.keysPath = path.join(__dirname, '../../keys');
    this.certificatesPath = path.join(__dirname, '../../certificates');
  }

  async generateCertificate(data) {
    try {
      // Ensure directories exist
      await fs.mkdir(this.keysPath, { recursive: true });
      await fs.mkdir(this.certificatesPath, { recursive: true });

      // Generate or load keys
      const keys = await this.getOrGenerateKeys();

      // Create certificate data
      const certificateData = {
        certificate_id: uuidv4(),
        version: "1.0",
        dry_run: data.dryRun || false,
        issuer: "SecureWipe v0.1 (SIH Prototype)",
        device: {
          os: data.platform || process.platform,
          drive: data.drive || 'Unknown',
          device_node: data.deviceNode || 'Unknown',
          serial: data.serial || 'Unknown',
          model: data.model || 'Unknown',
          size_bytes: data.size || 0
        },
        wipe: {
          method: data.wipeMethod || 'file_overwrite',
          tool: data.tool || 'shred',
          passes: data.passes || 3,
          target_paths: data.targetPaths || []
        },
        start_time: data.startTime || new Date().toISOString(),
        end_time: data.endTime || new Date().toISOString(),
        log_hash: data.logHash || '',
        operator: {
          verified_id: data.operatorId || 'AUTH:USER:1234',
          activation_code: data.activationCode || 'code-xxxx'
        }
      };

      // Sign the certificate
      const signature = await this.signCertificate(certificateData, keys.privateKey);
      certificateData.signature = signature;

      // Save JSON certificate
      const jsonPath = path.join(this.certificatesPath, `certificate-${certificateData.certificate_id}.json`);
      await fs.writeFile(jsonPath, JSON.stringify(certificateData, null, 2));

      // Generate PDF certificate
      const pdfPath = await this.generatePDFCertificate(certificateData);

      return {
        success: true,
        certificateId: certificateData.certificate_id,
        jsonPath: jsonPath,
        pdfPath: pdfPath,
        certificateData: certificateData
      };
    } catch (error) {
      console.error('Certificate generation error:', error);
      throw error;
    }
  }

  async getOrGenerateKeys() {
    const privateKeyPath = path.join(this.keysPath, 'private.pem');
    const publicKeyPath = path.join(this.keysPath, 'public.pem');

    try {
      // Try to load existing keys
      const privateKey = await fs.readFile(privateKeyPath, 'utf8');
      const publicKey = await fs.readFile(publicKeyPath, 'utf8');
      
      return { privateKey, publicKey };
    } catch (error) {
      // Generate new keys
      console.log('Generating new cryptographic keys...');
      
      const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
        namedCurve: 'prime256v1',
        publicKeyEncoding: {
          type: 'spki',
          format: 'pem'
        },
        privateKeyEncoding: {
          type: 'pkcs8',
          format: 'pem'
        }
      });

      // Save keys
      await fs.writeFile(privateKeyPath, privateKey);
      await fs.writeFile(publicKeyPath, publicKey);

      return { privateKey, publicKey };
    }
  }

  async signCertificate(certificateData, privateKey) {
    // Create a canonical version of the certificate (without signature)
    const { signature: existingSignature, ...dataToSign } = certificateData;
    const canonical = JSON.stringify(dataToSign, Object.keys(dataToSign).sort());
    
    // Create signature
    const sign = crypto.createSign('SHA256');
    sign.update(canonical);
    const newSignature = sign.sign(privateKey, 'base64');
    
    return newSignature;
  }

  async generatePDFCertificate(certificateData) {
    return new Promise(async (resolve, reject) => {
      try {
        const pdfPath = path.join(this.certificatesPath, `certificate-${certificateData.certificate_id}.pdf`);
        const doc = new PDFDocument({ margin: 50 });

        // Pipe the PDF to a file
        const writeStream = require('fs').createWriteStream(pdfPath);
        doc.pipe(writeStream);

        // Header
        doc.fontSize(20).text('SecureWipe Certificate', { align: 'center' });
        doc.fontSize(12).text(`Certificate ID: ${certificateData.certificate_id}`, { align: 'center' });
        doc.moveDown();

        // Certificate details
        doc.fontSize(14).text('Certificate Details', { underline: true });
        doc.moveDown();

        doc.fontSize(10);
        doc.text(`Version: ${certificateData.version}`);
        doc.text(`Issuer: ${certificateData.issuer}`);
        doc.text(`Dry Run: ${certificateData.dry_run ? 'Yes' : 'No'}`);
        doc.text(`Start Time: ${certificateData.start_time}`);
        doc.text(`End Time: ${certificateData.end_time}`);
        doc.moveDown();

        // Device information
        doc.fontSize(14).text('Device Information', { underline: true });
        doc.moveDown();

        doc.fontSize(10);
        doc.text(`Operating System: ${certificateData.device.os}`);
        doc.text(`Drive: ${certificateData.device.drive}`);
        doc.text(`Device Node: ${certificateData.device.device_node}`);
        doc.text(`Serial Number: ${certificateData.device.serial}`);
        doc.text(`Model: ${certificateData.device.model}`);
        doc.text(`Size: ${this.formatBytes(certificateData.device.size_bytes)}`);
        doc.moveDown();

        // Wipe information
        doc.fontSize(14).text('Wipe Information', { underline: true });
        doc.moveDown();

        doc.fontSize(10);
        doc.text(`Method: ${certificateData.wipe.method}`);
        doc.text(`Tool: ${certificateData.wipe.tool}`);
        doc.text(`Passes: ${certificateData.wipe.passes}`);
        doc.text(`Target Paths: ${certificateData.wipe.target_paths.join(', ')}`);
        doc.moveDown();

        // Operator information
        doc.fontSize(14).text('Operator Information', { underline: true });
        doc.moveDown();

        doc.fontSize(10);
        doc.text(`Verified ID: ${certificateData.operator.verified_id}`);
        doc.text(`Activation Code: ${certificateData.operator.activation_code}`);
        doc.moveDown();

        // Signature
        doc.fontSize(14).text('Digital Signature', { underline: true });
        doc.moveDown();

        doc.fontSize(10);
        doc.text(`Signature: ${certificateData.signature.substring(0, 50)}...`);
        doc.text(`Algorithm: ECDSA P-256`);
        doc.moveDown();

        // QR Code
        try {
          const verificationUrl = `https://verify.securewipe.com/cert/${certificateData.certificate_id}`;
          const qrCodeDataURL = await QRCode.toDataURL(verificationUrl);
          
          doc.fontSize(12).text('Verification QR Code', { align: 'center' });
          doc.moveDown();
          
          // Add QR code image (simplified - in real implementation, you'd need to convert data URL to image)
          doc.text('Scan this QR code to verify this certificate online', { align: 'center' });
          doc.text(`URL: ${verificationUrl}`, { align: 'center' });
        } catch (qrError) {
          console.error('QR code generation error:', qrError);
        }

        // Footer
        doc.moveDown(2);
        doc.fontSize(8).text('This certificate was generated by SecureWipe v0.1', { align: 'center' });
        doc.text('For verification, visit: https://verify.securewipe.com', { align: 'center' });

        writeStream.on('finish', () => {
          resolve(pdfPath);
        });

        writeStream.on('error', (error) => {
          reject(error);
        });

        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }

  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  async verifyCertificate(certificateData) {
    try {
      // Load public key
      const publicKeyPath = path.join(this.keysPath, 'public.pem');
      const publicKey = await fs.readFile(publicKeyPath, 'utf8');

      // Extract signature
      const { signature, ...dataToVerify } = certificateData;
      
      // Create canonical version
      const canonical = JSON.stringify(dataToVerify, Object.keys(dataToVerify).sort());
      
      // Verify signature
      const verify = crypto.createVerify('SHA256');
      verify.update(canonical);
      const isValid = verify.verify(publicKey, signature, 'base64');

      return {
        valid: isValid,
        certificateId: certificateData.certificate_id,
        verifiedAt: new Date().toISOString(),
        issuer: certificateData.issuer
      };
    } catch (error) {
      console.error('Certificate verification error:', error);
      return {
        valid: false,
        error: error.message
      };
    }
  }
}

module.exports = new CertificateWorker();
