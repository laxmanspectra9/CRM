// src/controllers/dealController.js
const asyncHandler = require('express-async-handler');
const {
    createDeal,
    getDealById,
    getAllDeals,
    getDealsByStage,
    updateDeal,
    updateDealStage,
    deleteDeal,
    addDealProduct,
    removeDealProduct,
    getDealProducts,
    getDealInteractions,
    getDealTasks,
    getDealStats,
    getDealsClosingSoon
} = require('../models/Deal');
const { logActivity } = require('../models/Interaction');

/**
 * @desc    Create a new deal
 * @route   POST /api/v1/deals
 * @access  Private
 */
const create = asyncHandler(async (req, res) => {
    const dealData = {
        ...req.body,
        owner_id: req.body.owner_id || req.user.id,
        created_by: req.user.id
    };

    const deal = await createDeal(dealData);

    // Log activity
    await logActivity('note', 'Deal created', 'deal', deal.id, req.user.id);

    res.status(201).json({
        success: true,
        data: deal
    });
});

/**
 * @desc    Get all deals
 * @route   GET /api/v1/deals
 * @access  Private
 */
const getAll = asyncHandler(async (req, res) => {
    const { stage, company_id, search, min_amount, max_amount, close_date_from, close_date_to, page, limit, sortBy, sortOrder } = req.query;

    const owner_id = req.user.role === 'sales_rep' ? req.user.id : req.query.owner_id;

    const filters = { stage, owner_id, company_id, search, min_amount, max_amount, close_date_from, close_date_to };
    const pagination = { page: parseInt(page) || 1, limit: parseInt(limit) || 20, sortBy, sortOrder };

    const result = await getAllDeals(filters, pagination);

    res.json({
        success: true,
        ...result
    });
});

/**
 * @desc    Get deals by stage (pipeline view)
 * @route   GET /api/v1/deals/pipeline
 * @access  Private
 */
const getPipeline = asyncHandler(async (req, res) => {
    const owner_id = req.user.role === 'sales_rep' ? req.user.id : req.query.owner_id;

    const result = await getDealsByStage(owner_id);

    res.json({
        success: true,
        data: result
    });
});

/**
 * @desc    Get deals closing soon
 * @route   GET /api/v1/deals/closing-soon
 * @access  Private
 */
const getClosingSoon = asyncHandler(async (req, res) => {
    const days = parseInt(req.query.days) || 7;
    const owner_id = req.user.role === 'sales_rep' ? req.user.id : null;

    const deals = await getDealsClosingSoon(days, owner_id);

    res.json({
        success: true,
        data: deals
    });
});

/**
 * @desc    Get deal by ID
 * @route   GET /api/v1/deals/:id
 * @access  Private
 */
const getById = asyncHandler(async (req, res) => {
    const deal = await getDealById(req.params.id);

    if (!deal) {
        res.status(404);
        throw new Error('Deal not found');
    }

    if (req.user.role === 'sales_rep' && deal.owner_id !== req.user.id) {
        res.status(403);
        throw new Error('Not authorized');
    }

    // Get related data
    const [products, interactions, tasks] = await Promise.all([
        getDealProducts(deal.id),
        getDealInteractions(deal.id),
        getDealTasks(deal.id)
    ]);

    res.json({
        success: true,
        data: {
            ...deal,
            products,
            interactions,
            tasks
        }
    });
});

/**
 * @desc    Update deal
 * @route   PUT /api/v1/deals/:id
 * @access  Private
 */
const update = asyncHandler(async (req, res) => {
    let deal = await getDealById(req.params.id);

    if (!deal) {
        res.status(404);
        throw new Error('Deal not found');
    }

    if (req.user.role === 'sales_rep' && deal.owner_id !== req.user.id) {
        res.status(403);
        throw new Error('Not authorized');
    }

    deal = await updateDeal(req.params.id, req.body);

    res.json({
        success: true,
        data: deal
    });
});

/**
 * @desc    Update deal stage (for drag-and-drop)
 * @route   PATCH /api/v1/deals/:id/stage
 * @access  Private
 */
const changeStage = asyncHandler(async (req, res) => {
    const { stage, closeReason } = req.body;

    let deal = await getDealById(req.params.id);

    if (!deal) {
        res.status(404);
        throw new Error('Deal not found');
    }

    if (req.user.role === 'sales_rep' && deal.owner_id !== req.user.id) {
        res.status(403);
        throw new Error('Not authorized');
    }

    const previousStage = deal.stage;
    deal = await updateDealStage(req.params.id, stage, closeReason);

    // Log activity
    await logActivity('note', `Deal moved from ${previousStage} to ${stage}`, 'deal', deal.id, req.user.id);

    res.json({
        success: true,
        data: deal
    });
});

/**
 * @desc    Add product to deal
 * @route   POST /api/v1/deals/:id/products
 * @access  Private
 */
const addProduct = asyncHandler(async (req, res) => {
    const deal = await getDealById(req.params.id);

    if (!deal) {
        res.status(404);
        throw new Error('Deal not found');
    }

    if (req.user.role === 'sales_rep' && deal.owner_id !== req.user.id) {
        res.status(403);
        throw new Error('Not authorized');
    }

    const product = await addDealProduct(req.params.id, req.body);

    res.status(201).json({
        success: true,
        data: product
    });
});

/**
 * @desc    Remove product from deal
 * @route   DELETE /api/v1/deals/:id/products/:productId
 * @access  Private
 */
const removeProduct = asyncHandler(async (req, res) => {
    const deal = await getDealById(req.params.id);

    if (!deal) {
        res.status(404);
        throw new Error('Deal not found');
    }

    if (req.user.role === 'sales_rep' && deal.owner_id !== req.user.id) {
        res.status(403);
        throw new Error('Not authorized');
    }

    await removeDealProduct(req.params.productId);

    res.json({
        success: true,
        message: 'Product removed from deal'
    });
});

/**
 * @desc    Delete deal
 * @route   DELETE /api/v1/deals/:id
 * @access  Private
 */
const remove = asyncHandler(async (req, res) => {
    const deal = await getDealById(req.params.id);

    if (!deal) {
        res.status(404);
        throw new Error('Deal not found');
    }

    if (req.user.role === 'sales_rep' && deal.owner_id !== req.user.id) {
        res.status(403);
        throw new Error('Not authorized');
    }

    await deleteDeal(req.params.id);

    res.json({
        success: true,
        message: 'Deal deleted successfully'
    });
});

/**
 * @desc    Get deal statistics
 * @route   GET /api/v1/deals/stats
 * @access  Private
 */
const getStats = asyncHandler(async (req, res) => {
    const owner_id = req.user.role === 'sales_rep' ? req.user.id : null;

    const stats = await getDealStats(owner_id);

    res.json({
        success: true,
        data: stats
    });
});

module.exports = {
    create,
    getAll,
    getPipeline,
    getClosingSoon,
    getById,
    update,
    changeStage,
    addProduct,
    removeProduct,
    remove,
    getStats
};
