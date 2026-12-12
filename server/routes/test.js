const express = require('express');
const router = express.Router();

// Test endpoint to verify server is running
router.get('/', (req, res) => {
  res.json({ 
    message: 'Server is running successfully!',
    timestamp: new Date().toISOString()
  });
});

// Protected test endpoint
router.get('/protected', (req, res) => {
  res.json({ 
    message: 'This is a protected route',
    user: req.user // This will be populated by auth middleware
  });
});

module.exports = router;