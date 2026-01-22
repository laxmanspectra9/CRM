// src/models/Payment.js
const { query, transaction } = require('../config/database');

/**
 * Generate payment number
 */
const generatePaymentNumber = async () => {
    const result = await query('SELECT payment_number FROM payments ORDER BY created_at DESC LIMIT 1');
    if (result.rows.length === 0) return 'PAY-0001';
    const numPart = parseInt(result.rows[0].payment_number.split('-')[1]) + 1;
    return `PAY-${numPart.toString().padStart(4, '0')}`;
};

/**
 * Create payment
 */
const createPayment = async (paymentData) => {
    const {
        invoice_id, customer_id, company_id, amount, payment_method,
        payment_date, reference_number, notes, created_by
    } = paymentData;

    return transaction(async (client) => {
        const payment_number = await generatePaymentNumber();

        const result = await client.query(`
      INSERT INTO payments (
        payment_number, invoice_id, customer_id, company_id, amount,
        payment_method, payment_date, reference_number, notes, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `, [
            payment_number, invoice_id, customer_id, company_id, amount,
            payment_method, payment_date || new Date(), reference_number, notes, created_by
        ]);

        const payment = result.rows[0];

        // Update invoice if linked
        if (invoice_id) {
            await client.query(`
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
      `, [invoice_id, amount]);
        }

        return payment;
    });
};

/**
 * Get payment by ID
 */
const getPaymentById = async (id) => {
    const result = await query(`
    SELECT p.*,
      i.invoice_number,
      c.first_name || ' ' || c.last_name as customer_name,
      co.name as company_name
    FROM payments p
    LEFT JOIN invoices i ON p.invoice_id = i.id
    LEFT JOIN contacts c ON p.customer_id = c.id
    LEFT JOIN companies co ON p.company_id = co.id
    WHERE p.id = $1
  `, [id]);
    return result.rows[0] || null;
};

/**
 * Get all payments
 */
const getAllPayments = async (filters = {}, pagination = {}) => {
    const { invoice_id, customer_id, payment_method, startDate, endDate, search } = filters;
    const { page = 1, limit = 20 } = pagination;
    const offset = (page - 1) * limit;

    let queryStr = `
    SELECT p.*,
      i.invoice_number,
      c.first_name || ' ' || c.last_name as customer_name,
      co.name as company_name
    FROM payments p
    LEFT JOIN invoices i ON p.invoice_id = i.id
    LEFT JOIN contacts c ON p.customer_id = c.id
    LEFT JOIN companies co ON p.company_id = co.id
    WHERE 1=1
  `;
    const values = [];
    let paramCount = 0;

    if (invoice_id) {
        paramCount++;
        queryStr += ` AND p.invoice_id = $${paramCount}`;
        values.push(invoice_id);
    }

    if (customer_id) {
        paramCount++;
        queryStr += ` AND p.customer_id = $${paramCount}`;
        values.push(customer_id);
    }

    if (payment_method) {
        paramCount++;
        queryStr += ` AND p.payment_method = $${paramCount}`;
        values.push(payment_method);
    }

    if (startDate && endDate) {
        paramCount += 2;
        queryStr += ` AND p.payment_date BETWEEN $${paramCount - 1} AND $${paramCount}`;
        values.push(startDate, endDate);
    }

    if (search) {
        paramCount++;
        queryStr += ` AND (p.payment_number ILIKE $${paramCount} OR p.reference_number ILIKE $${paramCount})`;
        values.push(`%${search}%`);
    }

    const countResult = await query('SELECT COUNT(*) FROM payments', []);
    const total = parseInt(countResult.rows[0].count);

    queryStr += ` ORDER BY p.payment_date DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    values.push(limit, offset);

    const result = await query(queryStr, values);

    return {
        payments: result.rows,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
};

/**
 * Get payment statistics
 */
const getPaymentStats = async (filters = {}) => {
    const { startDate, endDate } = filters;

    let dateFilter = '';
    const values = [];

    if (startDate && endDate) {
        dateFilter = 'WHERE payment_date BETWEEN $1 AND $2';
        values.push(startDate, endDate);
    }

    const result = await query(`
    SELECT 
      COUNT(*) as total_payments,
      COALESCE(SUM(amount), 0) as total_amount,
      COUNT(CASE WHEN payment_method = 'cash' THEN 1 END) as cash_count,
      COALESCE(SUM(CASE WHEN payment_method = 'cash' THEN amount END), 0) as cash_amount,
      COUNT(CASE WHEN payment_method = 'bank_transfer' THEN 1 END) as bank_count,
      COALESCE(SUM(CASE WHEN payment_method = 'bank_transfer' THEN amount END), 0) as bank_amount,
      COUNT(CASE WHEN payment_method = 'upi' THEN 1 END) as upi_count,
      COALESCE(SUM(CASE WHEN payment_method = 'upi' THEN amount END), 0) as upi_amount
    FROM payments
    ${dateFilter}
  `, values);

    return result.rows[0];
};

/**
 * Refund payment
 */
const refundPayment = async (id) => {
    return transaction(async (client) => {
        const payment = await getPaymentById(id);
        if (!payment) throw new Error('Payment not found');

        // Update payment status
        await client.query(`
      UPDATE payments SET status = 'refunded', updated_at = CURRENT_TIMESTAMP WHERE id = $1
    `, [id]);

        // Reverse invoice changes if linked
        if (payment.invoice_id) {
            await client.query(`
        UPDATE invoices 
        SET amount_paid = amount_paid - $2,
            balance_due = balance_due + $2,
            status = CASE WHEN balance_due + $2 = total THEN 'sent' ELSE 'partially_paid' END,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [payment.invoice_id, payment.amount]);
        }

        return { ...payment, status: 'refunded' };
    });
};

/**
 * Delete payment
 */
const deletePayment = async (id) => {
    const payment = await getPaymentById(id);
    if (payment && payment.invoice_id) {
        await query(`
      UPDATE invoices 
      SET amount_paid = amount_paid - $2, balance_due = balance_due + $2, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
    `, [payment.invoice_id, payment.amount]);
    }
    await query('DELETE FROM payments WHERE id = $1', [id]);
};

module.exports = {
    generatePaymentNumber,
    createPayment,
    getPaymentById,
    getAllPayments,
    getPaymentStats,
    refundPayment,
    deletePayment
};
