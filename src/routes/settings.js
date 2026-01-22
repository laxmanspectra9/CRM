// src/routes/settings.js
const express = require('express');
const router = express.Router();
const {
    protect,
    requireAdmin,
} = require('../middleware/auth');
const settingsController = require('../controllers/settingsController');

// All routes require authentication
router.use(protect);

// User settings
router.get('/', settingsController.getSettings);
router.put('/', settingsController.updateSettings);

// Get specific setting
router.get('/:key', settingsController.getSetting);

// System settings (admin only)
router.get('/system/all', requireAdmin, settingsController.getSystemSettings);
router.put('/system/all', requireAdmin, settingsController.updateSystemSettings);

module.exports = router;
