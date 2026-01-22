// src/models/Deal.js
const { query, transaction } = require('../config/database');
const { DEAL_STAGE_PROBABILITIES } = require('../config/constants');

/**
 * Create a new deal
 */
const createDeal = async (dealData) => {
    const {
        name, description, amount, currency, stage, probability,
        expected_close_date, company_id, contact_id, lead_id,
        owner_id, created_by
    } = dealData;

    // Get default probability based on stage
    const finalProbability = probability || DEAL_STAGE_PROBABILITIES[stage] || 20;

    const result = await query(
        `INSERT INTO deals (
      name, description, amount, currency, stage, probability,
      expected_close_date, company_id, contact_id, lead_id,
      owner_id, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    RETURNING *`,
        [name, description, amount || 0, currency || 'INR', stage || 'qualification', finalProbability,
            expected_close_date, company_id, contact_id, lead_id, owner_id, created_by]
    );
    return result.rows[0];
};

/**
 * Get deal by ID with related data
 */
const getDealById = async (id) => {
    const result = await query(
        `SELECT d.*, 
            c.name as company_name,
            ct.first_name || ' ' || ct.last_name as contact_name,
            ct.email as contact_email,
            u.first_name || ' ' || u.last_name as owner_name,
            (SELECT COALESCE(SUM(total_price), 0) FROM deal_products WHERE deal_id = d.id) as products_total,
            (SELECT COUNT(*) FROM interactions WHERE entity_type = 'deal' AND entity_id = d.id) as interaction_count,
            (SELECT COUNT(*) FROM tasks WHERE entity_type = 'deal' AND entity_id = d.id AND status != 'completed') as pending_tasks
     FROM deals d
     LEFT JOIN companies c ON d.company_id = c.id
     LEFT JOIN contacts ct ON d.contact_id = ct.id
     LEFT JOIN users u ON d.owner_id = u.id
     WHERE d.id = $1`,
        [id]
    );
    return result.rows[0];
};

/**
 * Get all deals with filters and pagination
 */
const getAllDeals = async (filters = {}, pagination = {}) => {
    const { stage, owner_id, company_id, search, min_amount, max_amount, close_date_from, close_date_to } = filters;
    const { page = 1, limit = 20, sortBy = 'created_at', sortOrder = 'DESC' } = pagination;
    const offset = (page - 1) * limit;

    let queryStr = `
    SELECT d.*, 
           c.name as company_name,
           ct.first_name || ' ' || ct.last_name as contact_name,
           u.first_name || ' ' || u.last_name as owner_name
    FROM deals d
    LEFT JOIN companies c ON d.company_id = c.id
    LEFT JOIN contacts ct ON d.contact_id = ct.id
    LEFT JOIN users u ON d.owner_id = u.id
    WHERE 1=1
  `;
    const values = [];
    let paramCount = 0;

    if (stage) {
        if (Array.isArray(stage)) {
            paramCount++;
            queryStr += ` AND d.stage = ANY($${paramCount})`;
            values.push(stage);
        } else {
            paramCount++;
            queryStr += ` AND d.stage = $${paramCount}`;
            values.push(stage);
        }
    }

    if (owner_id) {
        paramCount++;
        queryStr += ` AND d.owner_id = $${paramCount}`;
        values.push(owner_id);
    }

    if (company_id) {
        paramCount++;
        queryStr += ` AND d.company_id = $${paramCount}`;
        values.push(company_id);
    }

    if (min_amount !== undefined) {
        paramCount++;
        queryStr += ` AND d.amount >= $${paramCount}`;
        values.push(min_amount);
    }

    if (max_amount !== undefined) {
        paramCount++;
        queryStr += ` AND d.amount <= $${paramCount}`;
        values.push(max_amount);
    }

    if (close_date_from) {
        paramCount++;
        queryStr += ` AND d.expected_close_date >= $${paramCount}`;
        values.push(close_date_from);
    }

    if (close_date_to) {
        paramCount++;
        queryStr += ` AND d.expected_close_date <= $${paramCount}`;
        values.push(close_date_to);
    }

    if (search) {
        paramCount++;
        queryStr += ` AND (d.name ILIKE $${paramCount} OR c.name ILIKE $${paramCount})`;
        values.push(`%${search}%`);
    }

    // Count query
    const countQuery = queryStr.replace(/SELECT.*FROM deals d/, 'SELECT COUNT(*) FROM deals d').split('ORDER BY')[0];
    const countResult = await query(countQuery, values);
    const total = parseInt(countResult.rows[0].count);

    // Add sorting and pagination
    const validSortColumns = ['name', 'amount', 'created_at', 'expected_close_date', 'stage', 'probability'];
    const sortColumn = validSortColumns.includes(sortBy) ? sortBy : 'created_at';
    const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    queryStr += ` ORDER BY d.${sortColumn} ${order} LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    values.push(limit, offset);

    const result = await query(queryStr, values);

    return {
        deals: result.rows,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    };
};

/**
 * Get deals by stage (for pipeline/kanban view)
 */
const getDealsByStage = async (owner_id = null) => {
    let queryStr = `
    SELECT d.*, 
           c.name as company_name,
           ct.first_name || ' ' || ct.last_name as contact_name,
           u.first_name || ' ' || u.last_name as owner_name
    FROM deals d
    LEFT JOIN companies c ON d.company_id = c.id
    LEFT JOIN contacts ct ON d.contact_id = ct.id
    LEFT JOIN users u ON d.owner_id = u.id
    WHERE d.stage NOT IN ('closed_won', 'closed_lost')
  `;
    const values = [];

    if (owner_id) {
        queryStr += ` AND d.owner_id = $1`;
        values.push(owner_id);
    }

    queryStr += ` ORDER BY d.amount DESC, d.created_at DESC`;

    const result = await query(queryStr, values);

    // Group by stage
    const grouped = {
        qualification: [],
        proposal: [],
        negotiation: []
    };

    result.rows.forEach(deal => {
        if (grouped[deal.stage]) {
            grouped[deal.stage].push(deal);
        }
    });

    // Calculate totals
    const totals = {
        qualification: grouped.qualification.reduce((sum, d) => sum + parseFloat(d.amount), 0),
        proposal: grouped.proposal.reduce((sum, d) => sum + parseFloat(d.amount), 0),
        negotiation: grouped.negotiation.reduce((sum, d) => sum + parseFloat(d.amount), 0)
    };

    return { stages: grouped, totals };
};

/**
 * Update deal
 */
const updateDeal = async (id, updates) => {
    const allowedFields = [
        'name', 'description', 'amount', 'currency', 'stage', 'probability',
        'expected_close_date', 'actual_close_date', 'close_reason',
        'company_id', 'contact_id', 'owner_id'
    ];

    const filteredUpdates = {};
    for (const key of allowedFields) {
        if (updates[key] !== undefined) {
            filteredUpdates[key] = updates[key];
        }
    }

    // Update probability if stage changed
    if (filteredUpdates.stage && !filteredUpdates.probability) {
        filteredUpdates.probability = DEAL_STAGE_PROBABILITIES[filteredUpdates.stage] || 20;
    }

    if (Object.keys(filteredUpdates).length === 0) {
        return getDealById(id);
    }

    const fields = Object.keys(filteredUpdates).map((key, i) => `${key} = $${i + 2}`).join(', ');
    const values = [id, ...Object.values(filteredUpdates)];

    const result = await query(
        `UPDATE deals SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        values
    );
    return result.rows[0];
};

/**
 * Update deal stage (for drag-and-drop)
 */
const updateDealStage = async (id, stage, closeReason = null) => {
    const probability = DEAL_STAGE_PROBABILITIES[stage] || 20;
    const isClosed = stage === 'closed_won' || stage === 'closed_lost';

    const result = await query(
        `UPDATE deals SET 
      stage = $1, 
      probability = $2,
      actual_close_date = ${isClosed ? 'CURRENT_DATE' : 'NULL'},
      close_reason = $3,
      updated_at = CURRENT_TIMESTAMP 
     WHERE id = $4 RETURNING *`,
        [stage, probability, closeReason, id]
    );
    return result.rows[0];
};

/**
 * Delete deal
 */
const deleteDeal = async (id) => {
    await query('DELETE FROM deals WHERE id = $1', [id]);
};

/**
 * Add product to deal
 */
const addDealProduct = async (dealId, productData) => {
    const { product_id, quantity, unit_price, discount_percent } = productData;
    const total_price = unit_price * quantity * (1 - (discount_percent || 0) / 100);

    const result = await query(
        `INSERT INTO deal_products (deal_id, product_id, quantity, unit_price, discount_percent, total_price)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
        [dealId, product_id, quantity || 1, unit_price, discount_percent || 0, total_price]
    );

    // Update deal amount
    await updateDealAmount(dealId);

    return result.rows[0];
};

/**
 * Remove product from deal
 */
const removeDealProduct = async (dealProductId) => {
    const result = await query(
        'DELETE FROM deal_products WHERE id = $1 RETURNING deal_id',
        [dealProductId]
    );

    if (result.rows[0]) {
        await updateDealAmount(result.rows[0].deal_id);
    }
};

/**
 * Get deal products
 */
const getDealProducts = async (dealId) => {
    const result = await query(
        `SELECT dp.*, p.name as product_name, p.code as product_code
     FROM deal_products dp
     JOIN products p ON dp.product_id = p.id
     WHERE dp.deal_id = $1`,
        [dealId]
    );
    return result.rows;
};

/**
 * Update deal amount from products
 */
const updateDealAmount = async (dealId) => {
    await query(
        `UPDATE deals SET 
      amount = (SELECT COALESCE(SUM(total_price), 0) FROM deal_products WHERE deal_id = $1),
      updated_at = CURRENT_TIMESTAMP
     WHERE id = $1`,
        [dealId]
    );
};

/**
 * Get deal interactions
 */
const getDealInteractions = async (dealId, limit = 20) => {
    const result = await query(
        `SELECT i.*, u.first_name || ' ' || u.last_name as created_by_name
     FROM interactions i
     LEFT JOIN users u ON i.created_by = u.id
     WHERE i.entity_type = 'deal' AND i.entity_id = $1
     ORDER BY i.created_at DESC
     LIMIT $2`,
        [dealId, limit]
    );
    return result.rows;
};

/**
 * Get deal tasks
 */
const getDealTasks = async (dealId) => {
    const result = await query(
        `SELECT t.*, u.first_name || ' ' || u.last_name as assigned_to_name
     FROM tasks t
     LEFT JOIN users u ON t.assigned_to = u.id
     WHERE t.entity_type = 'deal' AND t.entity_id = $1
     ORDER BY t.due_date ASC`,
        [dealId]
    );
    return result.rows;
};

/**
 * Get deal statistics
 */
const getDealStats = async (owner_id = null) => {
    let whereClause = '';
    const values = [];

    if (owner_id) {
        whereClause = 'WHERE owner_id = $1';
        values.push(owner_id);
    }

    const result = await query(`
    SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE stage = 'qualification') as qualification,
      COUNT(*) FILTER (WHERE stage = 'proposal') as proposal,
      COUNT(*) FILTER (WHERE stage = 'negotiation') as negotiation,
      COUNT(*) FILTER (WHERE stage = 'closed_won') as closed_won,
      COUNT(*) FILTER (WHERE stage = 'closed_lost') as closed_lost,
      COALESCE(SUM(amount), 0) as total_pipeline_value,
      COALESCE(SUM(amount) FILTER (WHERE stage = 'closed_won'), 0) as total_won_value,
      COALESCE(SUM(amount * probability / 100), 0) as weighted_pipeline,
      AVG(amount) as avg_deal_size,
      COUNT(*) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '30 days') as new_this_month,
      COALESCE(SUM(amount) FILTER (WHERE stage = 'closed_won' AND actual_close_date > CURRENT_DATE - INTERVAL '30 days'), 0) as won_this_month
    FROM deals
    ${whereClause}
  `, values);

    return result.rows[0];
};

/**
 * Get pipeline forecast
 */
const getPipelineForecast = async (owner_id = null) => {
    let whereClause = 'WHERE stage NOT IN (\'closed_won\', \'closed_lost\')';
    const values = [];

    if (owner_id) {
        whereClause += ' AND owner_id = $1';
        values.push(owner_id);
    }

    const result = await query(`
    SELECT 
      stage,
      COUNT(*) as count,
      COALESCE(SUM(amount), 0) as total_value,
      COALESCE(SUM(amount * probability / 100), 0) as weighted_value
    FROM deals
    ${whereClause}
    GROUP BY stage
    ORDER BY 
      CASE stage 
        WHEN 'qualification' THEN 1 
        WHEN 'proposal' THEN 2 
        WHEN 'negotiation' THEN 3 
      END
  `, values);

    return result.rows;
};

/**
 * Get deals closing soon
 */
const getDealsClosingSoon = async (days = 7, owner_id = null) => {
    let queryStr = `
    SELECT d.*, c.name as company_name, u.first_name || ' ' || u.last_name as owner_name
    FROM deals d
    LEFT JOIN companies c ON d.company_id = c.id
    LEFT JOIN users u ON d.owner_id = u.id
    WHERE d.stage NOT IN ('closed_won', 'closed_lost')
      AND d.expected_close_date <= CURRENT_DATE + $1
      AND d.expected_close_date >= CURRENT_DATE
  `;
    const values = [days];

    if (owner_id) {
        queryStr += ` AND d.owner_id = $2`;
        values.push(owner_id);
    }

    queryStr += ` ORDER BY d.expected_close_date ASC`;

    const result = await query(queryStr, values);
    return result.rows;
};

module.exports = {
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
    getPipelineForecast,
    getDealsClosingSoon
};
