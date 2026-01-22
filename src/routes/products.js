// src/routes/products.js
const express = require('express');
const router = express.Router();
const { protect, requireAdmin } = require('../middleware/auth');
const { uuidParam } = require('../middleware/validation');
const {
    createProduct,
    getProductById,
    getAllProducts,
    updateProduct,
    deleteProduct,
    getCategories
} = require('../models/Product');
const asyncHandler = require('express-async-handler');

// All routes require authentication
router.use(protect);

// Get categories
router.get('/categories', asyncHandler(async (req, res) => {
    const categories = await getCategories();
    res.json({ success: true, data: categories });
}));

// Get all products
router.get('/', asyncHandler(async (req, res) => {
    const { category, is_active, search, page, limit, sortBy, sortOrder } = req.query;
    const filters = { category, is_active: is_active === 'true' ? true : is_active === 'false' ? false : undefined, search };
    const pagination = { page: parseInt(page) || 1, limit: parseInt(limit) || 50, sortBy, sortOrder };
    const result = await getAllProducts(filters, pagination);
    res.json({ success: true, ...result });
}));

// Get product by ID
router.get('/:id', uuidParam, asyncHandler(async (req, res) => {
    const product = await getProductById(req.params.id);
    if (!product) {
        res.status(404);
        throw new Error('Product not found');
    }
    res.json({ success: true, data: product });
}));

// Create product (admin only)
router.post('/', requireAdmin, asyncHandler(async (req, res) => {
    const product = await createProduct({ ...req.body, created_by: req.user.id });
    res.status(201).json({ success: true, data: product });
}));

// Update product (admin only)
router.put('/:id', requireAdmin, uuidParam, asyncHandler(async (req, res) => {
    const product = await updateProduct(req.params.id, req.body);
    if (!product) {
        res.status(404);
        throw new Error('Product not found');
    }
    res.json({ success: true, data: product });
}));

// Delete product (admin only)
router.delete('/:id', requireAdmin, uuidParam, asyncHandler(async (req, res) => {
    await deleteProduct(req.params.id);
    res.json({ success: true, message: 'Product deleted successfully' });
}));

module.exports = router;
