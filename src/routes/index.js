// src/routes/index.js
const express = require('express');
const router = express.Router();

const API_VERSION = process.env.API_VERSION || 'v1';

// Import routes
const authRoutes = require('./auth');
const userRoutes = require('./users');
const dashboardRoutes = require('./dashboard');
const leadRoutes = require('./leads');
const contactRoutes = require('./contacts');
const companyRoutes = require('./companies');
const dealRoutes = require('./deals');
const taskRoutes = require('./tasks');
const interactionRoutes = require('./interactions');
const productRoutes = require('./products');
const reportRoutes = require('./reports');
const settingsRoutes = require('./settings');
const invoiceRoutes = require('./invoices');
const projectRoutes = require('./projects');
const ticketRoutes = require('./tickets');
const estimateRoutes = require('./estimates');
const paymentRoutes = require('./payments');

// API routes
router.use(`/api/${API_VERSION}/auth`, authRoutes);
router.use(`/api/${API_VERSION}/users`, userRoutes);
router.use(`/api/${API_VERSION}/dashboard`, dashboardRoutes);
router.use(`/api/${API_VERSION}/leads`, leadRoutes);
router.use(`/api/${API_VERSION}/contacts`, contactRoutes);
router.use(`/api/${API_VERSION}/companies`, companyRoutes);
router.use(`/api/${API_VERSION}/deals`, dealRoutes);
router.use(`/api/${API_VERSION}/tasks`, taskRoutes);
router.use(`/api/${API_VERSION}/interactions`, interactionRoutes);
router.use(`/api/${API_VERSION}/products`, productRoutes);
router.use(`/api/${API_VERSION}/reports`, reportRoutes);
router.use(`/api/${API_VERSION}/settings`, settingsRoutes);
router.use(`/api/${API_VERSION}/invoices`, invoiceRoutes);
router.use(`/api/${API_VERSION}/projects`, projectRoutes);
router.use(`/api/${API_VERSION}/tickets`, ticketRoutes);
router.use(`/api/${API_VERSION}/estimates`, estimateRoutes);
router.use(`/api/${API_VERSION}/payments`, paymentRoutes);

// const expenseRoutes = require('./expenses');
const subscriptionRoutes = require('./subscriptions');
// router.use(`/api/${API_VERSION}/expenses`, expenseRoutes);
router.use(`/api/${API_VERSION}/subscriptions`, subscriptionRoutes);

// Health check
router.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

module.exports = router;