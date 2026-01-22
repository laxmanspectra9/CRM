// src/models/Estimate.js
const { query, transaction } = require('../config/database');

/**
 * Generate estimate number
 */
const generateEstimateNumber = async () => {
    const result = await query('SELECT estimate_number FROM estimates ORDER BY created_at DESC LIMIT 1');
    if (result.rows.length === 0) return 'EST-0001';
    const numPart = parseInt(result.rows[0].estimate_number.split('-')[1]) + 1;
    return `EST-${numPart.toString().padStart(4, '0')}`;
};

/**
 * Create estimate
 */
const createEstimate = async (estimateData) => {
    const {
        customer_id, company_id, status = 'draft', issue_date, expiry_date,
        subtotal, discount_type, discount_value, tax_rate, tax_amount, total,
        currency = 'INR', notes, terms, created_by, items = []
    } = estimateData;

    return transaction(async (client) => {
        const estimate_number = await generateEstimateNumber();

        const result = await client.query(`
      INSERT INTO estimates (
        estimate_number, customer_id, company_id, status, issue_date, expiry_date,
        subtotal, discount_type, discount_value, tax_rate, tax_amount, total,
        currency, notes, terms, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING *
    `, [
            estimate_number, customer_id, company_id, status, issue_date, expiry_date,
            subtotal, discount_type, discount_value, tax_rate, tax_amount, total,
            currency, notes, terms, created_by
        ]);

        const estimate = result.rows[0];

        // Insert items
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            await client.query(`
        INSERT INTO estimate_items (
          estimate_id, product_id, description, quantity, unit_price,
          discount_percent, tax_rate, total, sort_order
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `, [
                estimate.id, item.product_id, item.description, item.quantity,
                item.unit_price, item.discount_percent || 0, item.tax_rate || 0, item.total, i
            ]);
        }

        return estimate;
    });
};

/**
 * Get estimate by ID
 */
const getEstimateById = async (id) => {
    const result = await query(`
    SELECT e.*,
      c.first_name || ' ' || c.last_name as customer_name,
      c.email as customer_email,
      co.name as company_name
    FROM estimates e
    LEFT JOIN contacts c ON e.customer_id = c.id
    LEFT JOIN companies co ON e.company_id = co.id
    WHERE e.id = $1
  `, [id]);

    if (result.rows.length === 0) return null;

    const estimate = result.rows[0];

    // Get items
    const itemsResult = await query(`
    SELECT ei.*, p.name as product_name
    FROM estimate_items ei
    LEFT JOIN products p ON ei.product_id = p.id
    WHERE ei.estimate_id = $1
    ORDER BY ei.sort_order
  `, [id]);

    estimate.items = itemsResult.rows;
    return estimate;
};

/**
 * Get all estimates
 */
const getAllEstimates = async (filters = {}, pagination = {}) => {
    const { status, customer_id, search } = filters;
    const { page = 1, limit = 20 } = pagination;
    const offset = (page - 1) * limit;

    let queryStr = `
    SELECT e.*,
      c.first_name || ' ' || c.last_name as customer_name,
      co.name as company_name
    FROM estimates e
    LEFT JOIN contacts c ON e.customer_id = c.id
    LEFT JOIN companies co ON e.company_id = co.id
    WHERE 1=1
  `;
    const values = [];
    let paramCount = 0;

    if (status) {
        paramCount++;
        queryStr += ` AND e.status = $${paramCount}`;
        values.push(status);
    }

    if (customer_id) {
        paramCount++;
        queryStr += ` AND e.customer_id = $${paramCount}`;
        values.push(customer_id);
    }

    if (search) {
        paramCount++;
        queryStr += ` AND (e.estimate_number ILIKE $${paramCount} OR c.first_name ILIKE $${paramCount})`;
        values.push(`%${search}%`);
    }

    const countResult = await query('SELECT COUNT(*) FROM estimates', []);
    const total = parseInt(countResult.rows[0].count);

    queryStr += ` ORDER BY e.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    values.push(limit, offset);

    const result = await query(queryStr, values);

    return {
        estimates: result.rows,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
};

/**
 * Update estimate
 */
const updateEstimate = async (id, updates, items = null) => {
    return transaction(async (client) => {
        const allowedFields = [
            'customer_id', 'company_id', 'status', 'issue_date', 'expiry_date',
            'subtotal', 'discount_type', 'discount_value', 'tax_rate', 'tax_amount',
            'total', 'notes', 'terms'
        ];

        const filteredUpdates = {};
        for (const key of allowedFields) {
            if (updates[key] !== undefined) filteredUpdates[key] = updates[key];
        }

        if (Object.keys(filteredUpdates).length > 0) {
            const fields = Object.keys(filteredUpdates).map((key, i) => `${key} = $${i + 2}`).join(', ');
            const values = [id, ...Object.values(filteredUpdates)];
            await client.query(`UPDATE estimates SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, values);
        }

        if (items !== null) {
            await client.query('DELETE FROM estimate_items WHERE estimate_id = $1', [id]);
            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                await client.query(`
          INSERT INTO estimate_items (estimate_id, product_id, description, quantity, unit_price, discount_percent, tax_rate, total, sort_order)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        `, [id, item.product_id, item.description, item.quantity, item.unit_price, item.discount_percent || 0, item.tax_rate || 0, item.total, i]);
            }
        }

        return getEstimateById(id);
    });
};

/**
 * Convert estimate to invoice
 */
const convertToInvoice = async (estimateId, InvoiceModel) => {
    const estimate = await getEstimateById(estimateId);
    if (!estimate) throw new Error('Estimate not found');

    const invoice = await InvoiceModel.createInvoice({
        customer_id: estimate.customer_id,
        company_id: estimate.company_id,
        subtotal: estimate.subtotal,
        discount_type: estimate.discount_type,
        discount_value: estimate.discount_value,
        tax_rate: estimate.tax_rate,
        tax_amount: estimate.tax_amount,
        total: estimate.total,
        currency: estimate.currency,
        notes: estimate.notes,
        terms: estimate.terms,
        created_by: estimate.created_by,
        items: estimate.items
    });

    // Update estimate status
    await query(`
    UPDATE estimates SET status = 'converted', converted_invoice_id = $2, updated_at = CURRENT_TIMESTAMP
    WHERE id = $1
  `, [estimateId, invoice.id]);

    return invoice;
};

/**
 * Delete estimate
 */
const deleteEstimate = async (id) => {
    await query('DELETE FROM estimates WHERE id = $1', [id]);
};

module.exports = {
    generateEstimateNumber,
    createEstimate,
    getEstimateById,
    getAllEstimates,
    updateEstimate,
    convertToInvoice,
    deleteEstimate
};
