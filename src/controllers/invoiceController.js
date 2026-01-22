// src/controllers/invoiceController.js
const Invoice = require('../models/Invoice');

/**
 * Create a new invoice
 */
const createInvoice = async (req, res) => {
    try {
        const invoiceData = {
            ...req.body,
            created_by: req.user.id
        };

        const invoice = await Invoice.createInvoice(invoiceData);
        res.status(201).json({
            success: true,
            message: 'Invoice created successfully',
            invoice
        });
    } catch (error) {
        console.error('Error creating invoice:', error);
        res.status(500).json({ success: false, message: 'Error creating invoice' });
    }
};

/**
 * Get all invoices
 */
const getAllInvoices = async (req, res) => {
    try {
        const filters = {
            status: req.query.status,
            customer_id: req.query.customer_id,
            company_id: req.query.company_id,
            search: req.query.search,
            startDate: req.query.startDate,
            endDate: req.query.endDate
        };

        const pagination = {
            page: parseInt(req.query.page) || 1,
            limit: parseInt(req.query.limit) || 20
        };

        const result = await Invoice.getAllInvoices(filters, pagination);
        res.json({
            success: true,
            ...result
        });
    } catch (error) {
        console.error('Error fetching invoices:', error);
        res.status(500).json({ success: false, message: 'Error fetching invoices' });
    }
};

/**
 * Get invoice by ID
 */
const getInvoiceById = async (req, res) => {
    try {
        const invoice = await Invoice.getInvoiceById(req.params.id);
        if (!invoice) {
            return res.status(404).json({ success: false, message: 'Invoice not found' });
        }
        res.json({ success: true, invoice });
    } catch (error) {
        console.error('Error fetching invoice:', error);
        res.status(500).json({ success: false, message: 'Error fetching invoice' });
    }
};

/**
 * Update invoice
 */
const updateInvoice = async (req, res) => {
    try {
        const { items, ...updates } = req.body;
        const invoice = await Invoice.updateInvoice(req.params.id, updates, items);
        if (!invoice) {
            return res.status(404).json({ success: false, message: 'Invoice not found' });
        }
        res.json({
            success: true,
            message: 'Invoice updated successfully',
            invoice
        });
    } catch (error) {
        console.error('Error updating invoice:', error);
        res.status(500).json({ success: false, message: 'Error updating invoice' });
    }
};

/**
 * Delete invoice
 */
const deleteInvoice = async (req, res) => {
    try {
        await Invoice.deleteInvoice(req.params.id);
        res.json({ success: true, message: 'Invoice deleted successfully' });
    } catch (error) {
        console.error('Error deleting invoice:', error);
        res.status(500).json({ success: false, message: 'Error deleting invoice' });
    }
};

/**
 * Record payment
 */
const recordPayment = async (req, res) => {
    try {
        const { amount } = req.body;
        if (!amount || amount <= 0) {
            return res.status(400).json({ success: false, message: 'Valid payment amount required' });
        }

        const invoice = await Invoice.recordPayment(req.params.id, amount);
        res.json({
            success: true,
            message: 'Payment recorded successfully',
            invoice
        });
    } catch (error) {
        console.error('Error recording payment:', error);
        res.status(500).json({ success: false, message: 'Error recording payment' });
    }
};

/**
 * Get overdue invoices
 */
const getOverdueInvoices = async (req, res) => {
    try {
        const invoices = await Invoice.getOverdueInvoices();
        res.json({ success: true, invoices });
    } catch (error) {
        console.error('Error fetching overdue invoices:', error);
        res.status(500).json({ success: false, message: 'Error fetching overdue invoices' });
    }
};

/**
 * Get invoice statistics
 */
const getInvoiceStats = async (req, res) => {
    try {
        const stats = await Invoice.getInvoiceStats();
        res.json({ success: true, stats });
    } catch (error) {
        console.error('Error fetching invoice stats:', error);
        res.status(500).json({ success: false, message: 'Error fetching invoice stats' });
    }
};

/**
 * Send invoice to customer
 */
const sendInvoice = async (req, res) => {
    try {
        // Update status to sent
        await Invoice.updateInvoice(req.params.id, { status: 'sent' });

        // TODO: Implement email sending logic

        res.json({ success: true, message: 'Invoice sent successfully' });
    } catch (error) {
        console.error('Error sending invoice:', error);
        res.status(500).json({ success: false, message: 'Error sending invoice' });
    }
};

/**
 * Mark invoice as viewed
 */
const markAsViewed = async (req, res) => {
    try {
        await Invoice.updateInvoice(req.params.id, { status: 'viewed' });
        res.json({ success: true, message: 'Invoice marked as viewed' });
    } catch (error) {
        console.error('Error marking invoice as viewed:', error);
        res.status(500).json({ success: false, message: 'Error updating invoice' });
    }
};

module.exports = {
    createInvoice,
    getAllInvoices,
    getInvoiceById,
    updateInvoice,
    deleteInvoice,
    recordPayment,
    getOverdueInvoices,
    getInvoiceStats,
    sendInvoice,
    markAsViewed
};
