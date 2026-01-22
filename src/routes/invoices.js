// src/routes/invoices.js
const express = require('express');
const router = express.Router();
const {
    protect,
    requireAdmin,
    requireManager
} = require('../middleware/auth');
const invoiceController = require('../controllers/invoiceController');

// All routes require authentication
router.use(protect);

// Get invoice statistics
router.get('/stats', invoiceController.getInvoiceStats);

// Get overdue invoices
router.get('/overdue', invoiceController.getOverdueInvoices);

// CRUD operations
router.get('/', invoiceController.getAllInvoices);
router.post('/', invoiceController.createInvoice);
router.get('/:id', invoiceController.getInvoiceById);
router.put('/:id', invoiceController.updateInvoice);
router.delete('/:id', requireManager, invoiceController.deleteInvoice);

// Invoice actions
router.post('/:id/payment', invoiceController.recordPayment);
router.post('/:id/send', invoiceController.sendInvoice);
router.post('/:id/viewed', invoiceController.markAsViewed);

module.exports = router;
