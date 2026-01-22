// src/controllers/estimateController.js
const Estimate = require('../models/Estimate');
const Invoice = require('../models/Invoice');

const createEstimate = async (req, res) => {
    try {
        const estimate = await Estimate.createEstimate({ ...req.body, created_by: req.user.id });
        res.status(201).json({ success: true, estimate });
    } catch (error) {
        console.error('Error creating estimate:', error);
        res.status(500).json({ success: false, message: 'Error creating estimate' });
    }
};

const getAllEstimates = async (req, res) => {
    try {
        const filters = { status: req.query.status, customer_id: req.query.customer_id, search: req.query.search };
        const pagination = { page: parseInt(req.query.page) || 1, limit: parseInt(req.query.limit) || 20 };
        const result = await Estimate.getAllEstimates(filters, pagination);
        res.json({ success: true, ...result });
    } catch (error) {
        console.error('Error fetching estimates:', error);
        res.status(500).json({ success: false, message: 'Error fetching estimates' });
    }
};

const getEstimateById = async (req, res) => {
    try {
        const estimate = await Estimate.getEstimateById(req.params.id);
        if (!estimate) return res.status(404).json({ success: false, message: 'Estimate not found' });
        res.json({ success: true, estimate });
    } catch (error) {
        console.error('Error fetching estimate:', error);
        res.status(500).json({ success: false, message: 'Error fetching estimate' });
    }
};

const updateEstimate = async (req, res) => {
    try {
        const { items, ...updates } = req.body;
        const estimate = await Estimate.updateEstimate(req.params.id, updates, items);
        res.json({ success: true, estimate });
    } catch (error) {
        console.error('Error updating estimate:', error);
        res.status(500).json({ success: false, message: 'Error updating estimate' });
    }
};

const deleteEstimate = async (req, res) => {
    try {
        await Estimate.deleteEstimate(req.params.id);
        res.json({ success: true, message: 'Estimate deleted' });
    } catch (error) {
        console.error('Error deleting estimate:', error);
        res.status(500).json({ success: false, message: 'Error deleting estimate' });
    }
};

const convertToInvoice = async (req, res) => {
    try {
        const invoice = await Estimate.convertToInvoice(req.params.id, Invoice);
        res.json({ success: true, message: 'Converted to invoice', invoice });
    } catch (error) {
        console.error('Error converting estimate:', error);
        res.status(500).json({ success: false, message: error.message || 'Error converting estimate' });
    }
};

const sendEstimate = async (req, res) => {
    try {
        await Estimate.updateEstimate(req.params.id, { status: 'sent' });
        res.json({ success: true, message: 'Estimate sent' });
    } catch (error) {
        console.error('Error sending estimate:', error);
        res.status(500).json({ success: false, message: 'Error sending estimate' });
    }
};

module.exports = { createEstimate, getAllEstimates, getEstimateById, updateEstimate, deleteEstimate, convertToInvoice, sendEstimate };
