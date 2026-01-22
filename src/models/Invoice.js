// src/models/Invoice.js
const { query, transaction } = require('../config/database');

/**
 * Generate next invoice number
 */
const generateInvoiceNumber = async () => {
    const result = await query(`
    SELECT invoice_number FROM invoices 
    ORDER BY created_at DESC LIMIT 1
  `);

    if (result.rows.length === 0) {
        return 'INV-0001';
    }

    const lastNumber = result.rows[0].invoice_number;
    const numPart = parseInt(lastNumber.split('-')[1]) + 1;
    return `INV-${numPart.toString().padStart(4, '0')}`;
};

/**
 * Create a new invoice
 */
const createInvoice = async (invoiceData) => {
    const {
        customer_id, company_id, deal_id, status = 'draft',
        issue_date, due_date, subtotal, discount_type, discount_value,
        tax_rate, tax_amount, total, currency = 'INR',
        notes, terms, billing_address, shipping_address, created_by, items = []
    } = invoiceData;

    return transaction(async (client) => {
        const invoice_number = await generateInvoiceNumber();

        // Calculate balance
        const balance_due = total;

        const invoiceResult = await client.query(`
      INSERT INTO invoices (
        invoice_number, customer_id, company_id, deal_id, status,
        issue_date, due_date, subtotal, discount_type, discount_value,
        tax_rate, tax_amount, total, amount_paid, balance_due, currency,
        notes, terms, billing_address, shipping_address, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
      RETURNING *
    `, [
            invoice_number, customer_id, company_id, deal_id, status,
            issue_date, due_date, subtotal, discount_type, discount_value,
            tax_rate, tax_amount, total, 0, balance_due, currency,
            notes, terms, billing_address, shipping_address, created_by
        ]);

        const invoice = invoiceResult.rows[0];

        // Insert invoice items
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            await client.query(`
        INSERT INTO invoice_items (
          invoice_id, product_id, description, quantity, unit_price,
          discount_percent, tax_rate, total, sort_order
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `, [
                invoice.id, item.product_id, item.description, item.quantity,
                item.unit_price, item.discount_percent || 0, item.tax_rate || 0,
                item.total, i
            ]);
        }

        return invoice;
    });
};

/**
 * Get invoice by ID with items
 */
const getInvoiceById = async (id) => {
    const invoiceResult = await query(`
    SELECT i.*,
      c.first_name || ' ' || c.last_name as customer_name,
      c.email as customer_email,
      co.name as company_name,
      u.first_name || ' ' || u.last_name as created_by_name
    FROM invoices i
    LEFT JOIN contacts c ON i.customer_id = c.id
    LEFT JOIN companies co ON i.company_id = co.id
    LEFT JOIN users u ON i.created_by = u.id
    WHERE i.id = $1
  `, [id]);

    if (invoiceResult.rows.length === 0) {
        return null;
    }

    const invoice = invoiceResult.rows[0];

    // Get items
    const itemsResult = await query(`
    SELECT ii.*, p.name as product_name, p.code as product_code
    FROM invoice_items ii
    LEFT JOIN products p ON ii.product_id = p.id
    WHERE ii.invoice_id = $1
    ORDER BY ii.sort_order
  `, [id]);

    invoice.items = itemsResult.rows;
    return invoice;
};

/**
 * Get all invoices with filters
 */
const getAllInvoices = async (filters = {}, pagination = {}) => {
    const { status, customer_id, company_id, search, startDate, endDate } = filters;
    const { page = 1, limit = 20 } = pagination;
    const offset = (page - 1) * limit;

    let queryStr = `
    SELECT i.*,
      c.first_name || ' ' || c.last_name as customer_name,
      co.name as company_name
    FROM invoices i
    LEFT JOIN contacts c ON i.customer_id = c.id
    LEFT JOIN companies co ON i.company_id = co.id
    WHERE 1=1
  `;
    const values = [];
    let paramCount = 0;

    if (status) {
        paramCount++;
        queryStr += ` AND i.status = $${paramCount}`;
        values.push(status);
    }

    if (customer_id) {
        paramCount++;
        queryStr += ` AND i.customer_id = $${paramCount}`;
        values.push(customer_id);
    }

    if (company_id) {
        paramCount++;
        queryStr += ` AND i.company_id = $${paramCount}`;
        values.push(company_id);
    }

    if (search) {
        paramCount++;
        queryStr += ` AND (i.invoice_number ILIKE $${paramCount} OR c.first_name ILIKE $${paramCount} OR c.last_name ILIKE $${paramCount} OR co.name ILIKE $${paramCount})`;
        values.push(`%${search}%`);
    }

    if (startDate && endDate) {
        paramCount += 2;
        queryStr += ` AND i.issue_date BETWEEN $${paramCount - 1} AND $${paramCount}`;
        values.push(startDate, endDate);
    }

    // Count
    const countValues = [...values];
    const countQuery = queryStr.replace('SELECT i.*,', 'SELECT COUNT(*) FROM invoices i').split('LEFT JOIN contacts')[0] + ' WHERE 1=1' + (values.length > 0 ? queryStr.split('WHERE 1=1')[1] : '');

    // Simple count
    const countResult = await query(`SELECT COUNT(*) FROM invoices`, []);
    const total = parseInt(countResult.rows[0].count);

    // Pagination
    queryStr += ` ORDER BY i.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    values.push(limit, offset);

    const result = await query(queryStr, values);

    return {
        invoices: result.rows,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    };
};

/**
 * Update invoice
 */
const updateInvoice = async (id, updates, items = null) => {
    return transaction(async (client) => {
        const allowedFields = [
            'customer_id', 'company_id', 'status', 'issue_date', 'due_date',
            'subtotal', 'discount_type', 'discount_value', 'tax_rate', 'tax_amount',
            'total', 'notes', 'terms', 'billing_address', 'shipping_address'
        ];

        const filteredUpdates = {};
        for (const key of allowedFields) {
            if (updates[key] !== undefined) {
                filteredUpdates[key] = updates[key];
            }
        }

        // Update balance_due if total changed
        if (filteredUpdates.total !== undefined) {
            const currentInvoice = await client.query(
                'SELECT amount_paid FROM invoices WHERE id = $1', [id]
            );
            if (currentInvoice.rows.length > 0) {
                filteredUpdates.balance_due = filteredUpdates.total - currentInvoice.rows[0].amount_paid;
            }
        }

        if (Object.keys(filteredUpdates).length > 0) {
            const fields = Object.keys(filteredUpdates).map((key, i) => `${key} = $${i + 2}`).join(', ');
            const values = [id, ...Object.values(filteredUpdates)];

            await client.query(
                `UPDATE invoices SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
                values
            );
        }

        // Update items if provided
        if (items !== null) {
            await client.query('DELETE FROM invoice_items WHERE invoice_id = $1', [id]);

            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                await client.query(`
          INSERT INTO invoice_items (
            invoice_id, product_id, description, quantity, unit_price,
            discount_percent, tax_rate, total, sort_order
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        `, [
                    id, item.product_id, item.description, item.quantity,
                    item.unit_price, item.discount_percent || 0, item.tax_rate || 0,
                    item.total, i
                ]);
            }
        }

        return getInvoiceById(id);
    });
};

/**
 * Delete invoice
 */
const deleteInvoice = async (id) => {
    await query('DELETE FROM invoices WHERE id = $1', [id]);
};

/**
 * Record payment against invoice
 */
const recordPayment = async (invoiceId, paymentAmount) => {
    const result = await query(`
    UPDATE invoices 
    SET amount_paid = amount_paid + $2,
        balance_due = balance_due - $2,
        status = CASE 
          WHEN balance_due - $2 <= 0 THEN 'paid'
          WHEN balance_due - $2 < total THEN 'partially_paid'
          ELSE status
        END,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = $1
    RETURNING *
  `, [invoiceId, paymentAmount]);
    return result.rows[0];
};

/**
 * Get overdue invoices
 */
const getOverdueInvoices = async () => {
    const result = await query(`
    SELECT i.*, 
      c.first_name || ' ' || c.last_name as customer_name,
      co.name as company_name
    FROM invoices i
    LEFT JOIN contacts c ON i.customer_id = c.id
    LEFT JOIN companies co ON i.company_id = co.id
    WHERE i.due_date < CURRENT_DATE 
    AND i.status NOT IN ('paid', 'cancelled')
    ORDER BY i.due_date ASC
  `);
    return result.rows;
};

/**
 * Get invoice statistics
 */
const getInvoiceStats = async () => {
    const result = await query(`
    SELECT 
      COUNT(*) FILTER (WHERE status = 'draft') as draft,
      COUNT(*) FILTER (WHERE status = 'sent') as sent,
      COUNT(*) FILTER (WHERE status IN ('paid', 'partially_paid')) as paid,
      COUNT(*) FILTER (WHERE status = 'overdue' OR (due_date < CURRENT_DATE AND status NOT IN ('paid', 'cancelled'))) as overdue,
      COALESCE(SUM(total), 0) as total_invoiced,
      COALESCE(SUM(amount_paid), 0) as total_received,
      COALESCE(SUM(balance_due), 0) as total_outstanding
    FROM invoices
    WHERE status != 'cancelled'
  `);
    return result.rows[0];
};

module.exports = {
    generateInvoiceNumber,
    createInvoice,
    getInvoiceById,
    getAllInvoices,
    updateInvoice,
    deleteInvoice,
    recordPayment,
    getOverdueInvoices,
    getInvoiceStats
};
