// src/controllers/paymentController.js
const Payment = require('../models/Payment');

const createPayment = async (req, res) => {
    try {
        const payment = await Payment.createPayment({ ...req.body, created_by: req.user.id });
        res.status(201).json({ success: true, payment });
    } catch (error) {
        console.error('Error creating payment:', error);
        res.status(500).json({ success: false, message: 'Error creating payment' });
    }
};

const getAllPayments = async (req, res) => {
    try {
        const filters = {
            invoice_id: req.query.invoice_id,
            customer_id: req.query.customer_id,
            payment_method: req.query.payment_method,
            startDate: req.query.startDate,
            endDate: req.query.endDate,
            search: req.query.search
        };
        const pagination = { page: parseInt(req.query.page) || 1, limit: parseInt(req.query.limit) || 20 };
        const result = await Payment.getAllPayments(filters, pagination);
        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error fetching payments:', error);
        res.status(500).json({ success: false, message: 'Error fetching payments' });
    }
};

const getPaymentById = async (req, res) => {
    try {
        const payment = await Payment.getPaymentById(req.params.id);
        if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });
        res.json({ success: true, payment });
    } catch (error) {
        console.error('Error fetching payment:', error);
        res.status(500).json({ success: false, message: 'Error fetching payment' });
    }
};

const getPaymentStats = async (req, res) => {
    try {
        const stats = await Payment.getPaymentStats({ startDate: req.query.startDate, endDate: req.query.endDate });
        res.json({ success: true, stats });
    } catch (error) {
        console.error('Error fetching payment stats:', error);
        res.status(500).json({ success: false, message: 'Error fetching stats' });
    }
};

const refundPayment = async (req, res) => {
    try {
        const payment = await Payment.refundPayment(req.params.id);
        res.json({ success: true, message: 'Payment refunded', payment });
    } catch (error) {
        console.error('Error refunding payment:', error);
        res.status(500).json({ success: false, message: error.message || 'Error refunding payment' });
    }
};

const deletePayment = async (req, res) => {
    try {
        await Payment.deletePayment(req.params.id);
        res.json({ success: true, message: 'Payment deleted' });
    } catch (error) {
        console.error('Error deleting payment:', error);
        res.status(500).json({ success: false, message: 'Error deleting payment' });
    }
};

module.exports = { createPayment, getAllPayments, getPaymentById, getPaymentStats, refundPayment, deletePayment };
