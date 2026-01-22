// src/models/Subscription.js
const { query, transaction } = require('../config/database');

/**
 * Get all subscriptions
 */
const getAllSubscriptions = async (filters = {}, pagination = {}) => {
    const { status, customer_id, billing_cycle } = filters;
    const { page = 1, limit = 20 } = pagination;
    const offset = (page - 1) * limit;

    let queryStr = `
    SELECT s.*,
      c.first_name || ' ' || c.last_name as customer_name,
      c.email as customer_email,
      co.name as company_name,
      p.name as product_name
    FROM subscriptions s
    LEFT JOIN contacts c ON s.customer_id = c.id
    LEFT JOIN companies co ON s.company_id = co.id
    LEFT JOIN products p ON s.product_id = p.id
    WHERE 1=1
  `;
    const values = [];
    let paramCount = 0;

    if (status) {
        paramCount++;
        queryStr += ` AND s.status = $${paramCount}`;
        values.push(status);
    }

    if (customer_id) {
        paramCount++;
        queryStr += ` AND s.customer_id = $${paramCount}`;
        values.push(customer_id);
    }

    if (billing_cycle) {
        paramCount++;
        queryStr += ` AND s.billing_cycle = $${paramCount}`;
        values.push(billing_cycle);
    }

    const countResult = await query('SELECT COUNT(*) FROM subscriptions', []);
    const total = parseInt(countResult.rows[0].count);

    queryStr += ` ORDER BY s.next_billing_date ASC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    values.push(limit, offset);

    const result = await query(queryStr, values);

    return {
        subscriptions: result.rows,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
};

/**
 * Get subscription by ID
 */
const getSubscriptionById = async (id) => {
    const result = await query(`
    SELECT s.*,
      c.first_name || ' ' || c.last_name as customer_name,
      co.name as company_name,
      p.name as product_name
    FROM subscriptions s
    LEFT JOIN contacts c ON s.customer_id = c.id
    LEFT JOIN companies co ON s.company_id = co.id
    LEFT JOIN products p ON s.product_id = p.id
    WHERE s.id = $1
  `, [id]);
    return result.rows[0] || null;
};

/**
 * Create subscription
 */
const createSubscription = async (subscriptionData) => {
    const {
        name, customer_id, company_id, product_id, status = 'active',
        billing_cycle = 'monthly', amount, currency = 'INR',
        start_date, end_date, auto_renew = true, notes, created_by
    } = subscriptionData;

    // Calculate next billing date
    const startDt = new Date(start_date);
    let nextBilling = new Date(startDt);
    switch (billing_cycle) {
        case 'weekly': nextBilling.setDate(nextBilling.getDate() + 7); break;
        case 'monthly': nextBilling.setMonth(nextBilling.getMonth() + 1); break;
        case 'quarterly': nextBilling.setMonth(nextBilling.getMonth() + 3); break;
        case 'yearly': nextBilling.setFullYear(nextBilling.getFullYear() + 1); break;
    }

    const result = await query(`
    INSERT INTO subscriptions (
      name, customer_id, company_id, product_id, status,
      billing_cycle, amount, currency, start_date, end_date,
      next_billing_date, auto_renew, notes, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
    RETURNING *
  `, [
        name, customer_id, company_id, product_id, status,
        billing_cycle, amount, currency, start_date, end_date,
        nextBilling.toISOString().split('T')[0], auto_renew, notes, created_by
    ]);

    return result.rows[0];
};

/**
 * Update subscription
 */
const updateSubscription = async (id, updates) => {
    const allowedFields = [
        'name', 'customer_id', 'company_id', 'product_id', 'status',
        'billing_cycle', 'amount', 'end_date', 'next_billing_date', 'auto_renew', 'notes'
    ];

    const filteredUpdates = {};
    for (const key of allowedFields) {
        if (updates[key] !== undefined) filteredUpdates[key] = updates[key];
    }

    if (Object.keys(filteredUpdates).length === 0) return null;

    const fields = Object.keys(filteredUpdates).map((key, i) => `${key} = $${i + 2}`).join(', ');
    const values = [id, ...Object.values(filteredUpdates)];

    const result = await query(
        `UPDATE subscriptions SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        values
    );

    return result.rows[0];
};

/**
 * Cancel subscription
 */
const cancelSubscription = async (id) => {
    const result = await query(`
    UPDATE subscriptions 
    SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP 
    WHERE id = $1 RETURNING *
  `, [id]);
    return result.rows[0];
};

/**
 * Pause subscription
 */
const pauseSubscription = async (id) => {
    const result = await query(`
    UPDATE subscriptions 
    SET status = 'paused', updated_at = CURRENT_TIMESTAMP 
    WHERE id = $1 RETURNING *
  `, [id]);
    return result.rows[0];
};

/**
 * Resume subscription
 */
const resumeSubscription = async (id) => {
    const result = await query(`
    UPDATE subscriptions 
    SET status = 'active', updated_at = CURRENT_TIMESTAMP 
    WHERE id = $1 RETURNING *
  `, [id]);
    return result.rows[0];
};

/**
 * Get subscription statistics
 */
const getSubscriptionStats = async () => {
    const result = await query(`
    SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE status = 'active') as active,
      COUNT(*) FILTER (WHERE status = 'paused') as paused,
      COUNT(*) FILTER (WHERE status = 'cancelled') as cancelled,
      COALESCE(SUM(amount) FILTER (WHERE status = 'active'), 0) as mrr,
      COALESCE(SUM(amount * 12) FILTER (WHERE status = 'active' AND billing_cycle = 'monthly'), 0) +
      COALESCE(SUM(amount * 4) FILTER (WHERE status = 'active' AND billing_cycle = 'quarterly'), 0) +
      COALESCE(SUM(amount) FILTER (WHERE status = 'active' AND billing_cycle = 'yearly'), 0) as arr
    FROM subscriptions
  `);
    return result.rows[0];
};

/**
 * Get due subscriptions
 */
const getDueSubscriptions = async () => {
    const result = await query(`
    SELECT s.*, c.email as customer_email, c.first_name || ' ' || c.last_name as customer_name
    FROM subscriptions s
    LEFT JOIN contacts c ON s.customer_id = c.id
    WHERE s.status = 'active' AND s.next_billing_date <= CURRENT_DATE
    ORDER BY s.next_billing_date ASC
  `);
    return result.rows;
};

module.exports = {
    getAllSubscriptions,
    getSubscriptionById,
    createSubscription,
    updateSubscription,
    cancelSubscription,
    pauseSubscription,
    resumeSubscription,
    getSubscriptionStats,
    getDueSubscriptions
};
