// src/controllers/interactionController.js
const asyncHandler = require('express-async-handler');
const {
    createInteraction,
    getInteractionById,
    getAllInteractions,
    getEntityTimeline,
    getRecentActivities,
    updateInteraction,
    deleteInteraction,
    getInteractionStats
} = require('../models/Interaction');

/**
 * @desc    Create a new interaction
 * @route   POST /api/v1/interactions
 * @access  Private
 */
const create = asyncHandler(async (req, res) => {
    const interactionData = {
        ...req.body,
        created_by: req.user.id
    };

    const interaction = await createInteraction(interactionData);

    res.status(201).json({
        success: true,
        data: interaction
    });
});

/**
 * @desc    Get all interactions
 * @route   GET /api/v1/interactions
 * @access  Private
 */
const getAll = asyncHandler(async (req, res) => {
    const { type, entity_type, entity_id, date_from, date_to, search, page, limit, sortBy, sortOrder } = req.query;

    const created_by = req.user.role === 'sales_rep' ? req.user.id : req.query.created_by;

    const filters = { type, entity_type, entity_id, created_by, date_from, date_to, search };
    const pagination = { page: parseInt(page) || 1, limit: parseInt(limit) || 20, sortBy, sortOrder };

    const result = await getAllInteractions(filters, pagination);

    res.json({
        success: true,
        ...result
    });
});

/**
 * @desc    Get entity timeline
 * @route   GET /api/v1/interactions/timeline/:entityType/:entityId
 * @access  Private
 */
const getTimeline = asyncHandler(async (req, res) => {
    const { entityType, entityId } = req.params;
    const limit = parseInt(req.query.limit) || 50;

    const timeline = await getEntityTimeline(entityType, entityId, limit);

    res.json({
        success: true,
        data: timeline
    });
});

/**
 * @desc    Get recent activities
 * @route   GET /api/v1/interactions/recent
 * @access  Private
 */
const getRecent = asyncHandler(async (req, res) => {
    const userId = req.user.role === 'sales_rep' ? req.user.id : null;
    const limit = parseInt(req.query.limit) || 10;

    const activities = await getRecentActivities(userId, limit);

    res.json({
        success: true,
        data: activities
    });
});

/**
 * @desc    Get interaction by ID
 * @route   GET /api/v1/interactions/:id
 * @access  Private
 */
const getById = asyncHandler(async (req, res) => {
    const interaction = await getInteractionById(req.params.id);

    if (!interaction) {
        res.status(404);
        throw new Error('Interaction not found');
    }

    res.json({
        success: true,
        data: interaction
    });
});

/**
 * @desc    Update interaction
 * @route   PUT /api/v1/interactions/:id
 * @access  Private
 */
const update = asyncHandler(async (req, res) => {
    let interaction = await getInteractionById(req.params.id);

    if (!interaction) {
        res.status(404);
        throw new Error('Interaction not found');
    }

    // Only creator can update
    if (interaction.created_by !== req.user.id && req.user.role === 'sales_rep') {
        res.status(403);
        throw new Error('Not authorized');
    }

    interaction = await updateInteraction(req.params.id, req.body);

    res.json({
        success: true,
        data: interaction
    });
});

/**
 * @desc    Delete interaction
 * @route   DELETE /api/v1/interactions/:id
 * @access  Private
 */
const remove = asyncHandler(async (req, res) => {
    const interaction = await getInteractionById(req.params.id);

    if (!interaction) {
        res.status(404);
        throw new Error('Interaction not found');
    }

    // Only creator or admin can delete
    if (interaction.created_by !== req.user.id && req.user.role !== 'admin') {
        res.status(403);
        throw new Error('Not authorized');
    }

    await deleteInteraction(req.params.id);

    res.json({
        success: true,
        message: 'Interaction deleted successfully'
    });
});

/**
 * @desc    Get interaction statistics
 * @route   GET /api/v1/interactions/stats
 * @access  Private
 */
const getStats = asyncHandler(async (req, res) => {
    const userId = req.user.role === 'sales_rep' ? req.user.id : null;
    const { date_from, date_to } = req.query;

    const stats = await getInteractionStats(userId, date_from, date_to);

    res.json({
        success: true,
        data: stats
    });
});

module.exports = {
    create,
    getAll,
    getTimeline,
    getRecent,
    getById,
    update,
    remove,
    getStats
};
