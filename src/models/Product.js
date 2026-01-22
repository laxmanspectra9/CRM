// src/models/Product.js
const { query } = require('../config/database');

/**
 * Create a new product
 */
const createProduct = async (productData) => {
    const {
        name, code, description, category, unit_price, cost_price, tax_rate, is_active, created_by
    } = productData;

    const result = await query(
        `INSERT INTO products (name, code, description, category, unit_price, cost_price, tax_rate, is_active, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
        [name, code, description, category, unit_price || 0, cost_price || 0, tax_rate || 0, is_active !== false, created_by]
    );
    return result.rows[0];
};

/**
 * Get product by ID
 */
const getProductById = async (id) => {
    const result = await query('SELECT * FROM products WHERE id = $1', [id]);
    return result.rows[0];
};

/**
 * Get all products with filters
 */
const getAllProducts = async (filters = {}, pagination = {}) => {
    const { category, is_active, search } = filters;
    const { page = 1, limit = 50, sortBy = 'name', sortOrder = 'ASC' } = pagination;
    const offset = (page - 1) * limit;

    let queryStr = 'SELECT * FROM products WHERE 1=1';
    const values = [];
    let paramCount = 0;

    if (category) {
        paramCount++;
        queryStr += ` AND category = $${paramCount}`;
        values.push(category);
    }

    if (is_active !== undefined) {
        paramCount++;
        queryStr += ` AND is_active = $${paramCount}`;
        values.push(is_active);
    }

    if (search) {
        paramCount++;
        queryStr += ` AND (name ILIKE $${paramCount} OR code ILIKE $${paramCount} OR description ILIKE $${paramCount})`;
        values.push(`%${search}%`);
    }

    // Count
    const countResult = await query(
        queryStr.replace('SELECT *', 'SELECT COUNT(*)'),
        values
    );
    const total = parseInt(countResult.rows[0].count);

    // Add pagination
    queryStr += ` ORDER BY ${sortBy} ${sortOrder} LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    values.push(limit, offset);

    const result = await query(queryStr, values);

    return {
        products: result.rows,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
};

/**
 * Update product
 */
const updateProduct = async (id, updates) => {
    const allowedFields = ['name', 'code', 'description', 'category', 'unit_price', 'cost_price', 'tax_rate', 'is_active'];
    const filteredUpdates = {};

    for (const key of allowedFields) {
        if (updates[key] !== undefined) {
            filteredUpdates[key] = updates[key];
        }
    }

    if (Object.keys(filteredUpdates).length === 0) {
        return getProductById(id);
    }

    const fields = Object.keys(filteredUpdates).map((key, i) => `${key} = $${i + 2}`).join(', ');
    const values = [id, ...Object.values(filteredUpdates)];

    const result = await query(
        `UPDATE products SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        values
    );
    return result.rows[0];
};

/**
 * Delete product
 */
const deleteProduct = async (id) => {
    await query('DELETE FROM products WHERE id = $1', [id]);
};

/**
 * Get unique categories
 */
const getCategories = async () => {
    const result = await query(
        'SELECT DISTINCT category FROM products WHERE category IS NOT NULL ORDER BY category'
    );
    return result.rows.map(r => r.category);
};

module.exports = {
    createProduct,
    getProductById,
    getAllProducts,
    updateProduct,
    deleteProduct,
    getCategories
};
