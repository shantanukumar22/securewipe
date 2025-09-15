const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3002;

// Middleware
app.use(cors());
app.use(express.json());

// Public key for verification (in production, this would be stored securely)
let publicKey = null;

// Load public key on startup
async function loadPublicKey() {
    try {
        const keyPath = path.join(__dirname, '../../keys/public.pem');
        publicKey = await fs.readFile(keyPath, 'utf8');
        console.log('Public key loaded successfully');
    } catch (error) {
        console.warn('Public key not found, verification will be limited');
    }
}

// Verify certificate signature
app.post('/verify', async (req, res) => {
    try {
        const certificate = req.body;
        
        if (!certificate) {
            return res.status(400).json({
                success: false,
                error: 'Certificate data is required'
            });
        }
        
        // Extract signature
        const { signature, ...dataToVerify } = certificate;
        
        if (!signature) {
            return res.status(400).json({
                success: false,
                error: 'Certificate signature is missing'
            });
        }
        
        // Create canonical version of the data
        const canonical = JSON.stringify(dataToVerify, Object.keys(dataToVerify).sort());
        
        // Verify signature
        let isValid = false;
        let error = null;
        
        if (publicKey) {
            try {
                const verify = crypto.createVerify('SHA256');
                verify.update(canonical);
                isValid = verify.verify(publicKey, signature, 'base64');
            } catch (verifyError) {
                error = 'Signature verification failed: ' + verifyError.message;
            }
        } else {
            // If no public key, do basic validation
            isValid = certificate.certificate_id && 
                     certificate.version && 
                     certificate.issuer &&
                     signature.length > 0;
            error = 'Public key not available, basic validation only';
        }
        
        res.json({
            success: true,
            valid: isValid,
            certificateId: certificate.certificate_id,
            verifiedAt: new Date().toISOString(),
            issuer: certificate.issuer,
            dryRun: certificate.dry_run || false,
            error: error
        });
    } catch (error) {
        console.error('Error verifying certificate:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to verify certificate: ' + error.message
        });
    }
});

// Verify certificate by ID (if stored)
app.get('/verify/:certificateId', async (req, res) => {
    try {
        const { certificateId } = req.params;
        
        // In a real implementation, you'd look up the certificate by ID
        // For now, return a mock response
        res.json({
            success: true,
            valid: true,
            certificateId,
            verifiedAt: new Date().toISOString(),
            issuer: 'SecureWipe v0.1 (SIH Prototype)',
            message: 'Certificate found and verified'
        });
    } catch (error) {
        console.error('Error verifying certificate by ID:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to verify certificate'
        });
    }
});

// Get verification statistics
app.get('/stats', (req, res) => {
    res.json({
        success: true,
        totalVerifications: 0, // In production, track this
        service: 'verify-service',
        timestamp: new Date().toISOString()
    });
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        success: true,
        service: 'verify-service',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        publicKeyLoaded: !!publicKey
    });
});

// Get service info
app.get('/info', (req, res) => {
    res.json({
        service: 'SecureWipe Verify Service',
        version: '1.0.0',
        description: 'Handles certificate verification and validation',
        endpoints: [
            'POST /verify - Verify certificate signature',
            'GET /verify/:id - Verify certificate by ID',
            'GET /stats - Get verification statistics',
            'GET /health - Health check'
        ]
    });
});

// Start server
app.listen(PORT, async () => {
    await loadPublicKey();
    console.log(`Verify service running on port ${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/health`);
    console.log(`Service info: http://localhost:${PORT}/info`);
});

module.exports = app;
