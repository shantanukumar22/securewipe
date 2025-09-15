const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Mock database for activation codes
const activationCodes = new Map();
const JWT_SECRET = 'securewipe-secret-key-change-in-production';

// Generate a new activation code
app.post('/auth/issue', (req, res) => {
    try {
        const { deviceId, userInfo } = req.body;
        
        // Generate activation code
        const activationCode = generateActivationCode();
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
        
        // Store activation code
        activationCodes.set(activationCode, {
            deviceId,
            userInfo,
            expiresAt,
            used: false,
            createdAt: new Date()
        });
        
        res.json({
            success: true,
            activationCode,
            expiresAt: expiresAt.toISOString(),
            message: 'Activation code generated successfully'
        });
    } catch (error) {
        console.error('Error generating activation code:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to generate activation code'
        });
    }
});

// Verify activation code and issue JWT
app.post('/auth/verify', (req, res) => {
    try {
        const { activationCode, deviceId } = req.body;
        
        if (!activationCode) {
            return res.status(400).json({
                success: false,
                error: 'Activation code is required'
            });
        }
        
        // Check if activation code exists
        const codeData = activationCodes.get(activationCode);
        if (!codeData) {
            return res.status(400).json({
                success: false,
                error: 'Invalid activation code'
            });
        }
        
        // Check if code is expired
        if (new Date() > codeData.expiresAt) {
            activationCodes.delete(activationCode);
            return res.status(400).json({
                success: false,
                error: 'Activation code has expired'
            });
        }
        
        // Check if code is already used
        if (codeData.used) {
            return res.status(400).json({
                success: false,
                error: 'Activation code has already been used'
            });
        }
        
        // Mark code as used
        codeData.used = true;
        codeData.usedAt = new Date();
        
        // Generate JWT token
        const token = jwt.sign(
            {
                deviceId: codeData.deviceId,
                activationCode,
                userInfo: codeData.userInfo
            },
            JWT_SECRET,
            { expiresIn: '1h' }
        );
        
        res.json({
            success: true,
            token,
            expiresIn: '1h',
            message: 'Authentication successful'
        });
    } catch (error) {
        console.error('Error verifying activation code:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to verify activation code'
        });
    }
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        success: true,
        service: 'auth-service',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// Get service info
app.get('/info', (req, res) => {
    res.json({
        service: 'SecureWipe Auth Service',
        version: '1.0.0',
        description: 'Handles activation code generation and verification',
        endpoints: [
            'POST /auth/issue - Generate activation code',
            'POST /auth/verify - Verify activation code',
            'GET /health - Health check'
        ]
    });
});

// Generate a random activation code
function generateActivationCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

// Cleanup expired codes every hour
setInterval(() => {
    const now = new Date();
    for (const [code, data] of activationCodes.entries()) {
        if (now > data.expiresAt) {
            activationCodes.delete(code);
        }
    }
    console.log(`Cleaned up expired codes. Active codes: ${activationCodes.size}`);
}, 60 * 60 * 1000);

// Start server
app.listen(PORT, () => {
    console.log(`Auth service running on port ${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/health`);
    console.log(`Service info: http://localhost:${PORT}/info`);
});

module.exports = app;
