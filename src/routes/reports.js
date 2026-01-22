// src/routes/reports.js
const express = require('express');
const router = express.Router();
const {
    protect,
    requireAdmin,
    requireManager
} = require('../middleware/auth');
const reportController = require('../controllers/reportController');

// All routes require authentication
router.use(protect);

// Dashboard stats
router.get('/dashboard', reportController.getDashboardStats);

// Sales overview - managers and admins see all, sales_rep sees own
router.get('/sales', reportController.getSalesOverview);

// Lead analytics
router.get('/leads', reportController.getLeadAnalytics);

// Team performance - managers and admins only
router.get('/team',
    requireManager, reportController.getTeamPerformance);

// Export reports
router.get('/export/:type', reportController.exportReport);

module.exports = router;
