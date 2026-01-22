// src/models/Expense.js
const { query } = require('../config/database');

/**
 * Get all expenses
 */
const getAllExpenses = async (filters = {}, pagination = {}) => {
    const { category_id, status, startDate, endDate, search, is_billable } = filters;
    const { page = 1, limit = 20 } = pagination;
    const offset = (page - 1) * limit;

    let queryStr = `
    SELECT e.*,
      ec.name as category_name, ec.color as category_color,
      c.first_name || ' ' || c.last_name as customer_name,
      p.name as project_name,
      u.first_name || ' ' || u.last_name as created_by_name
    FROM expenses e
    LEFT JOIN expense_categories ec ON e.category_id = ec.id
    LEFT JOIN contacts c ON e.customer_id = c.id
    LEFT JOIN projects p ON e.project_id = p.id
    LEFT JOIN users u ON e.created_by = u.id
    WHERE 1=1
  `;
    const values = [];
    let paramCount = 0;

    if (category_id) {
        paramCount++;
        queryStr += ` AND e.category_id = $${paramCount}`;
        values.push(category_id);
    }

    if (status) {
        paramCount++;
        queryStr += ` AND e.status = $${paramCount}`;
        values.push(status);
    }

    if (is_billable !== undefined) {
        paramCount++;
        queryStr += ` AND e.is_billable = $${paramCount}`;
        values.push(is_billable);
    }

    if (startDate && endDate) {
        paramCount += 2;
        queryStr += ` AND e.expense_date BETWEEN $${paramCount - 1} AND $${paramCount}`;
        values.push(startDate, endDate);
    }

    if (search) {
        paramCount++;
        queryStr += ` AND (e.name ILIKE $${paramCount} OR e.description ILIKE $${paramCount})`;
        values.push(`%${search}%`);
    }

    const countResult = await query('SELECT COUNT(*) FROM expenses', []);
    const total = parseInt(countResult.rows[0].count);

    queryStr += ` ORDER BY e.expense_date DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    values.push(limit, offset);

    const result = await query(queryStr, values);

    return {
        expenses: result.rows,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
};

/**
 * Get expense by ID
 */
const getExpenseById = async (id) => {
    const result = await query(`
    SELECT e.*, ec.name as category_name
    FROM expenses e
    LEFT JOIN expense_categories ec ON e.category_id = ec.id
    WHERE e.id = $1
  `, [id]);
    return result.rows[0] || null;
};

/**
 * Create expense
 */
const createExpense = async (expenseData) => {
    const {
        category_id, customer_id, project_id, amount, currency = 'INR',
        expense_date, name, description, receipt_url, payment_method,
        reference, is_billable = false, created_by
    } = expenseData;

    const result = await query(`
    INSERT INTO expenses (
      category_id, customer_id, project_id, amount, currency,
      expense_date, name, description, receipt_url, payment_method,
      reference, is_billable, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
    RETURNING *
  `, [
        category_id, customer_id, project_id, amount, currency,
        expense_date || new Date(), name, description, receipt_url,
        payment_method, reference, is_billable, created_by
    ]);

    return result.rows[0];
};

/**
 * Update expense
 */
const updateExpense = async (id, updates) => {
    const allowedFields = [
        'category_id', 'customer_id', 'project_id', 'amount', 'expense_date',
        'name', 'description', 'receipt_url', 'payment_method', 'reference',
        'is_billable', 'status'
    ];

    const filteredUpdates = {};
    for (const key of allowedFields) {
        if (updates[key] !== undefined) filteredUpdates[key] = updates[key];
    }

    if (Object.keys(filteredUpdates).length === 0) return null;

    const fields = Object.keys(filteredUpdates).map((key, i) => `${key} = $${i + 2}`).join(', ');
    const values = [id, ...Object.values(filteredUpdates)];

    const result = await query(
        `UPDATE expenses SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        values
    );

    return result.rows[0];
};

/**
 * Delete expense
 */
const deleteExpense = async (id) => {
    await query('DELETE FROM expenses WHERE id = $1', [id]);
};

/**
 * Get expense statistics
 */
const getExpenseStats = async (filters = {}) => {
    const { startDate, endDate } = filters;

    let dateFilter = '';
    const values = [];

    if (startDate && endDate) {
        dateFilter = 'WHERE expense_date BETWEEN $1 AND $2';
        values.push(startDate, endDate);
    }

    const result = await query(`
    SELECT 
      COUNT(*) as total_expenses,
      COALESCE(SUM(amount), 0) as total_amount,
      COALESCE(SUM(CASE WHEN is_billable THEN amount END), 0) as billable_amount,
      COALESCE(SUM(CASE WHEN NOT is_billable THEN amount END), 0) as non_billable_amount,
      COALESCE(SUM(CASE WHEN status = 'pending' THEN amount END), 0) as pending_amount,
      COALESCE(SUM(CASE WHEN status = 'approved' THEN amount END), 0) as approved_amount
    FROM expenses
    ${dateFilter}
  `, values);

    return result.rows[0];
};

/**
 * Get expense categories
 */
const getCategories = async () => {
    const result = await query('SELECT * FROM expense_categories WHERE is_active = true ORDER BY name');
    return result.rows;
};

module.exports = {
    getAllExpenses,
    getExpenseById,
    createExpense,
    updateExpense,
    deleteExpense,
    getExpenseStats,
    getCategories
};
