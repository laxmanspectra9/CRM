// src/controllers/contactController.js
const asyncHandler = require('express-async-handler');
const {
    createContact,
    getContactById,
    getAllContacts,
    updateContact,
    deleteContact,
    getContactInteractions,
    getContactDeals,
    getContactTasks,
    getContactStats
} = require('../models/Contact');
const { logActivity } = require('../models/Interaction');

/**
 * @desc    Create a new contact
 * @route   POST /api/v1/contacts
 * @access  Private
 */
const create = asyncHandler(async (req, res) => {
    const contactData = {
        ...req.body,
        owner_id: req.body.owner_id || req.user.id,
        created_by: req.user.id
    };

    const contact = await createContact(contactData);

    await logActivity('note', 'Contact created', 'contact', contact.id, req.user.id);

    res.status(201).json({
        success: true,
        data: contact
    });
});

/**
 * @desc    Get all contacts
 * @route   GET /api/v1/contacts
 * @access  Private
 */
const getAll = asyncHandler(async (req, res) => {
    const { status, company_id, search, page, limit, sortBy, sortOrder } = req.query;

    const owner_id = req.user.role === 'sales_rep' ? req.user.id : req.query.owner_id;

    const filters = { status, company_id, owner_id, search };
    const pagination = { page: parseInt(page) || 1, limit: parseInt(limit) || 20, sortBy, sortOrder };

    const result = await getAllContacts(filters, pagination);

    res.json({
        success: true,
        ...result
    });
});

/**
 * @desc    Get contact by ID
 * @route   GET /api/v1/contacts/:id
 * @access  Private
 */
const getById = asyncHandler(async (req, res) => {
    const contact = await getContactById(req.params.id);

    if (!contact) {
        res.status(404);
        throw new Error('Contact not found');
    }

    const [interactions, deals, tasks] = await Promise.all([
        getContactInteractions(contact.id),
        getContactDeals(contact.id),
        getContactTasks(contact.id)
    ]);

    res.json({
        success: true,
        data: {
            ...contact,
            interactions,
            deals,
            tasks
        }
    });
});

/**
 * @desc    Update contact
 * @route   PUT /api/v1/contacts/:id
 * @access  Private
 */
const update = asyncHandler(async (req, res) => {
    let contact = await getContactById(req.params.id);

    if (!contact) {
        res.status(404);
        throw new Error('Contact not found');
    }

    contact = await updateContact(req.params.id, req.body);

    res.json({
        success: true,
        data: contact
    });
});

/**
 * @desc    Delete contact
 * @route   DELETE /api/v1/contacts/:id
 * @access  Private
 */
const remove = asyncHandler(async (req, res) => {
    const contact = await getContactById(req.params.id);

    if (!contact) {
        res.status(404);
        throw new Error('Contact not found');
    }

    await deleteContact(req.params.id);

    res.json({
        success: true,
        message: 'Contact deleted successfully'
    });
});

/**
 * @desc    Get contact statistics
 * @route   GET /api/v1/contacts/stats
 * @access  Private
 */
const getStats = asyncHandler(async (req, res) => {
    const stats = await getContactStats();

    res.json({
        success: true,
        data: stats
    });
});

module.exports = {
    create,
    getAll,
    getById,
    update,
    remove,
    getStats
};
