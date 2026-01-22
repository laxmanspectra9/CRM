// src/routes/payments.js
const express = require('express');
const router = express.Router();
const {
    protect,
    requireAdmin,
    requireManager
} = require('../middleware/auth');
const paymentController = require('../controllers/paymentController');

router.use(protect);

router.get('/stats', paymentController.getPaymentStats);
router.get('/', paymentController.getAllPayments);
router.post('/', paymentController.createPayment);
router.get('/:id', paymentController.getPaymentById);
router.post('/:id/refund', requireManager, paymentController.refundPayment);
router.delete('/:id', requireAdmin, paymentController.deletePayment);

module.exports = router;
