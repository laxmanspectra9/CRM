// src/controllers/companyController.js
const asyncHandler = require('express-async-handler');
const {
    createCompany,
    getCompanyById,
    getAllCompanies,
    updateCompany,
    deleteCompany,
    getCompanyContacts,
    getCompanyDeals,
    getIndustries,
    getCompanyStats
} = require('../models/Company');
const { logActivity } = require('../models/Interaction');

/**
 * @desc    Create a new company
 * @route   POST /api/v1/companies
 * @access  Private
 */
const create = asyncHandler(async (req, res) => {
    const companyData = {
        ...req.body,
        owner_id: req.body.owner_id || req.user.id,
        created_by: req.user.id
    };

    const company = await createCompany(companyData);

    await logActivity('note', 'Company created', 'company', company.id, req.user.id);

    res.status(201).json({
        success: true,
        data: company
    });
});

/**
 * @desc    Get all companies
 * @route   GET /api/v1/companies
 * @access  Private
 */
const getAll = asyncHandler(async (req, res) => {
    const { status, industry, size, search, page, limit, sortBy, sortOrder } = req.query;

    const owner_id = req.user.role === 'sales_rep' ? req.user.id : req.query.owner_id;

    const filters = { status, industry, size, owner_id, search };
    const pagination = { page: parseInt(page) || 1, limit: parseInt(limit) || 20, sortBy, sortOrder };

    const result = await getAllCompanies(filters, pagination);

    res.json({
        success: true,
        ...result
    });
});

/**
 * @desc    Get company by ID
 * @route   GET /api/v1/companies/:id
 * @access  Private
 */
const getById = asyncHandler(async (req, res) => {
    const company = await getCompanyById(req.params.id);

    if (!company) {
        res.status(404);
        throw new Error('Company not found');
    }

    const [contacts, deals] = await Promise.all([
        getCompanyContacts(company.id),
        getCompanyDeals(company.id)
    ]);

    res.json({
        success: true,
        data: {
            ...company,
            contacts,
            deals
        }
    });
});

/**
 * @desc    Update company
 * @route   PUT /api/v1/companies/:id
 * @access  Private
 */
const update = asyncHandler(async (req, res) => {
    let company = await getCompanyById(req.params.id);

    if (!company) {
        res.status(404);
        throw new Error('Company not found');
    }

    company = await updateCompany(req.params.id, req.body);

    res.json({
        success: true,
        data: company
    });
});

/**
 * @desc    Delete company
 * @route   DELETE /api/v1/companies/:id
 * @access  Private
 */
const remove = asyncHandler(async (req, res) => {
    const company = await getCompanyById(req.params.id);

    if (!company) {
        res.status(404);
        throw new Error('Company not found');
    }

    await deleteCompany(req.params.id);

    res.json({
        success: true,
        message: 'Company deleted successfully'
    });
});

/**
 * @desc    Get industries list
 * @route   GET /api/v1/companies/industries
 * @access  Private
 */
const industries = asyncHandler(async (req, res) => {
    const list = await getIndustries();

    res.json({
        success: true,
        data: list
    });
});

/**
 * @desc    Get company statistics
 * @route   GET /api/v1/companies/stats
 * @access  Private
 */
const getStats = asyncHandler(async (req, res) => {
    const stats = await getCompanyStats();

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
    industries,
    getStats
};
