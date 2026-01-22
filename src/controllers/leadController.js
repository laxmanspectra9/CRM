// src/controllers/leadController.js
const asyncHandler = require('express-async-handler');
const {
    createLead,
    getLeadById,
    getAllLeads,
    getLeadsByStatus,
    updateLead,
    updateLeadStatus,
    convertLead,
    deleteLead,
    getLeadInteractions,
    getLeadStats
} = require('../models/Lead');
const { logActivity } = require('../models/Interaction');

/**
 * @desc    Create a new lead
 * @route   POST /api/v1/leads
 * @access  Private
 */
const create = asyncHandler(async (req, res) => {
    const leadData = {
        ...req.body,
        owner_id: req.body.owner_id || req.user.id,
        created_by: req.user.id
    };

    const lead = await createLead(leadData);

    // Log activity
    await logActivity('note', 'Lead created', 'lead', lead.id, req.user.id);

    res.status(201).json({
        success: true,
        data: lead
    });
});

/**
 * @desc    Get all leads
 * @route   GET /api/v1/leads
 * @access  Private
 */
const getAll = asyncHandler(async (req, res) => {
    const { status, source, search, min_score, max_score, page, limit, sortBy, sortOrder } = req.query;

    // Sales reps only see their own leads
    const owner_id = req.user.role === 'sales_rep' ? req.user.id : req.query.owner_id;

    const filters = { status, source, owner_id, search, min_score, max_score };
    const pagination = { page: parseInt(page) || 1, limit: parseInt(limit) || 20, sortBy, sortOrder };

    const result = await getAllLeads(filters, pagination);

    res.json({
        success: true,
        ...result
    });
});

/**
 * @desc    Get leads by status (for kanban view)
 * @route   GET /api/v1/leads/kanban
 * @access  Private
 */
const getKanban = asyncHandler(async (req, res) => {
    const owner_id = req.user.role === 'sales_rep' ? req.user.id : req.query.owner_id;

    const result = await getLeadsByStatus(owner_id);

    res.json({
        success: true,
        data: result
    });
});

/**
 * @desc    Get lead by ID
 * @route   GET /api/v1/leads/:id
 * @access  Private
 */
const getById = asyncHandler(async (req, res) => {
    const lead = await getLeadById(req.params.id);

    if (!lead) {
        res.status(404);
        throw new Error('Lead not found');
    }

    // Check access
    if (req.user.role === 'sales_rep' && lead.owner_id !== req.user.id) {
        res.status(403);
        throw new Error('Not authorized to view this lead');
    }

    // Get interactions
    const interactions = await getLeadInteractions(lead.id);

    res.json({
        success: true,
        data: {
            ...lead,
            interactions
        }
    });
});

/**
 * @desc    Update lead
 * @route   PUT /api/v1/leads/:id
 * @access  Private
 */
const update = asyncHandler(async (req, res) => {
    let lead = await getLeadById(req.params.id);

    if (!lead) {
        res.status(404);
        throw new Error('Lead not found');
    }

    // Check access
    if (req.user.role === 'sales_rep' && lead.owner_id !== req.user.id) {
        res.status(403);
        throw new Error('Not authorized to update this lead');
    }

    lead = await updateLead(req.params.id, req.body);

    res.json({
        success: true,
        data: lead
    });
});

/**
 * @desc    Update lead status
 * @route   PATCH /api/v1/leads/:id/status
 * @access  Private
 */
const changeStatus = asyncHandler(async (req, res) => {
    const { status } = req.body;

    let lead = await getLeadById(req.params.id);

    if (!lead) {
        res.status(404);
        throw new Error('Lead not found');
    }

    if (req.user.role === 'sales_rep' && lead.owner_id !== req.user.id) {
        res.status(403);
        throw new Error('Not authorized');
    }

    lead = await updateLeadStatus(req.params.id, status);

    // Log activity
    await logActivity('note', `Lead status changed to ${status}`, 'lead', lead.id, req.user.id);

    res.json({
        success: true,
        data: lead
    });
});

/**
 * @desc    Convert lead to contact/deal
 * @route   POST /api/v1/leads/:id/convert
 * @access  Private
 */
const convert = asyncHandler(async (req, res) => {
    const { createDeal, dealData } = req.body;

    const lead = await getLeadById(req.params.id);

    if (!lead) {
        res.status(404);
        throw new Error('Lead not found');
    }

    if (lead.status === 'converted') {
        res.status(400);
        throw new Error('Lead is already converted');
    }

    if (req.user.role === 'sales_rep' && lead.owner_id !== req.user.id) {
        res.status(403);
        throw new Error('Not authorized');
    }

    const result = await convertLead(req.params.id, { createDeal, dealData });

    // Log activity
    await logActivity('note', 'Lead converted to contact', 'contact', result.contact.id, req.user.id);

    res.json({
        success: true,
        data: result,
        message: 'Lead converted successfully'
    });
});

/**
 * @desc    Delete lead
 * @route   DELETE /api/v1/leads/:id
 * @access  Private
 */
const remove = asyncHandler(async (req, res) => {
    const lead = await getLeadById(req.params.id);

    if (!lead) {
        res.status(404);
        throw new Error('Lead not found');
    }

    if (req.user.role === 'sales_rep' && lead.owner_id !== req.user.id) {
        res.status(403);
        throw new Error('Not authorized');
    }

    await deleteLead(req.params.id);

    res.json({
        success: true,
        message: 'Lead deleted successfully'
    });
});

/**
 * @desc    Get lead statistics
 * @route   GET /api/v1/leads/stats
 * @access  Private
 */
const getStats = asyncHandler(async (req, res) => {
    const owner_id = req.user.role === 'sales_rep' ? req.user.id : null;

    const stats = await getLeadStats(owner_id);

    res.json({
        success: true,
        data: stats
    });
});

module.exports = {
    create,
    getAll,
    getKanban,
    getById,
    update,
    changeStatus,
    convert,
    remove,
    getStats
};
