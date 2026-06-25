const express = require('express');
const path = require('path');
const ipRangeCheck = require('ip-range-check');

const app = express();

// 1. Apne Configurations Set Karein
const FB_USER_AGENTS = ['facebookexternalhit', 'facebot', 'fb_iab', 'fbav', 'twitterbot'];

const SAFE_IPS_AND_RANGES = [
    // --- FACEBOOK IP RANGES ---
    '31.13.24.0/21', '66.220.144.0/20', '173.252.64.0/18', '69.171.224.0/19', '31.13.64.0/18',
    // --- AAPKI APNI PUBLIC IP ---
    '123.45.67.89', // <-- Apni actual IP yahan daalein
    '171.61.28.127',
    '127.0.0.1'     // Localhost testing ke liye
];

// Main Wildcard Route (Jo saari files aur sub-pages ko handle karega)
app.get('*', (req, res) => {
    const userAgent = (req.headers['user-agent'] || '').toLowerCase();
    
    // Vercel Client IP Check
    let clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    if (clientIp && clientIp.includes(',')) {
        clientIp = clientIp.split(',')[0].trim();
    }

    let isBotOrAdmin = false;

    // STEP A: User-Agent Inspection
    const isFbAgent = FB_USER_AGENTS.some(keyword => userAgent.includes(keyword));
    if (isFbAgent) isBotOrAdmin = true;

    // STEP B: IP Filter
    try {
        if (clientIp && ipRangeCheck(clientIp, SAFE_IPS_AND_RANGES)) {
            isBotOrAdmin = true;
        }
    } catch (err) {
        console.error("IP Check Error:", err.message);
    }

    // STEP C: URL Parameter Testing Override (?view=white or ?view=black)
    if (req.query.view === 'black') isBotOrAdmin = false;
    if (req.query.view === 'white') isBotOrAdmin = true;

    // Request ka targeted path nikalna (e.g., '/' ya '/explore.html' ya '/styles.css')
    let requestedPath = req.path;

    // Target Folder Select Karna
    let targetFolder = isBotOrAdmin ? 'white' : 'black';
    
    // Default Pages Handle Karna (Agar user sirf root URL '/' open kare)
    if (requestedPath === '/') {
        requestedPath = isBotOrAdmin ? '/index.html' : '/home.html';
    }

    // Final File Path Construct Karna
    // const finalFilePath = path.join(__dirname, '../views', targetFolder, requestedPath);
    const finalFilePath = path.join(process.cwd(), 'views', targetFolder, requestedPath);

    // File ko send karna, agar file nahi milti toh 404 handler
    res.sendFile(finalFilePath, (err) => {
        if (err) {
            console.error(`File not found: ${finalFilePath}`);
            res.status(404).send('Page Not Found');
        }
    });
});

// For local testing
if (process.env.NODE_ENV !== 'production') {
    const PORT = 3000;
    app.listen(PORT, () => console.log(`Testing Server on http://localhost:${PORT}`));
}

module.exports = app;