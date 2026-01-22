// src/routes/dashboard.js
const express = require('express');
const router = express.Router();
const { protect, requireManager } = require('../middleware/auth');
const {
    getDashboardOverview,
    getPipelineData,
    getLeadAnalytics,
    getActivityMetrics,
    getTaskMetrics,
    getPerformanceMetrics
} = require('../controllers/dashboardController');

// All routes require authentication
router.use(protect);

router.get('/', getDashboardOverview);
router.get('/pipeline', getPipelineData);
router.get('/leads', getLeadAnalytics);
router.get('/activities', getActivityMetrics);
router.get('/tasks', getTaskMetrics);
router.get('/performance', requireManager, getPerformanceMetrics);

module.exports = router;
