// src/controllers/ticketController.js
const { query, transaction } = require('../config/database');

/**
 * Generate ticket number
 */
const generateTicketNumber = async () => {
    const result = await query('SELECT ticket_number FROM tickets ORDER BY created_at DESC LIMIT 1');
    if (result.rows.length === 0) return 'TKT-0001';
    const numPart = parseInt(result.rows[0].ticket_number.split('-')[1]) + 1;
    return `TKT-${numPart.toString().padStart(4, '0')}`;
};

/**
 * Get all tickets
 */
const getAllTickets = async (req, res) => {
    try {
        const { status, priority, search } = req.query;

        let queryStr = `
      SELECT t.*,
        c.first_name || ' ' || c.last_name as customer_name,
        co.name as company_name,
        u.first_name || ' ' || u.last_name as assigned_to_name,
        d.name as department_name
      FROM tickets t
      LEFT JOIN contacts c ON t.customer_id = c.id
      LEFT JOIN companies co ON t.company_id = co.id
      LEFT JOIN users u ON t.assigned_to = u.id
      LEFT JOIN ticket_departments d ON t.department_id = d.id
      WHERE 1=1
    `;
        const values = [];
        let paramCount = 0;

        if (status) {
            paramCount++;
            queryStr += ` AND t.status = $${paramCount}`;
            values.push(status);
        }

        if (priority) {
            paramCount++;
            queryStr += ` AND t.priority = $${paramCount}`;
            values.push(priority);
        }

        if (search) {
            paramCount++;
            queryStr += ` AND (t.ticket_number ILIKE $${paramCount} OR t.subject ILIKE $${paramCount})`;
            values.push(`%${search}%`);
        }

        queryStr += ' ORDER BY t.created_at DESC';

        const result = await query(queryStr, values);
        res.json({ success: true, tickets: result.rows });
    } catch (error) {
        console.error('Error fetching tickets:', error);
        res.status(500).json({ success: false, message: 'Error fetching tickets' });
    }
};

/**
 * Get ticket by ID with replies
 */
const getTicketById = async (req, res) => {
    try {
        const ticketResult = await query(`
      SELECT t.*,
        c.first_name || ' ' || c.last_name as customer_name,
        co.name as company_name,
        u.first_name || ' ' || u.last_name as assigned_to_name
      FROM tickets t
      LEFT JOIN contacts c ON t.customer_id = c.id
      LEFT JOIN companies co ON t.company_id = co.id
      LEFT JOIN users u ON t.assigned_to = u.id
      WHERE t.id = $1
    `, [req.params.id]);

        if (ticketResult.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Ticket not found' });
        }

        const ticket = ticketResult.rows[0];

        // Get replies
        const repliesResult = await query(`
      SELECT tr.*, 
        u.first_name || ' ' || u.last_name as user_name
      FROM ticket_replies tr
      LEFT JOIN users u ON tr.user_id = u.id
      WHERE tr.ticket_id = $1
      ORDER BY tr.created_at ASC
    `, [req.params.id]);

        ticket.replies = repliesResult.rows;
        res.json({ success: true, ticket });
    } catch (error) {
        console.error('Error fetching ticket:', error);
        res.status(500).json({ success: false, message: 'Error fetching ticket' });
    }
};

/**
 * Create ticket
 */
const createTicket = async (req, res) => {
    try {
        const {
            subject, department_id, customer_id, company_id,
            priority = 'medium', source = 'web', project_id, description
        } = req.body;

        const ticket_number = await generateTicketNumber();

        const result = await query(`
      INSERT INTO tickets (
        ticket_number, subject, department_id, customer_id, company_id,
        priority, source, project_id, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `, [ticket_number, subject, department_id, customer_id, company_id, priority, source, project_id, req.user.id]);

        const ticket = result.rows[0];

        // Add initial message as first reply if description provided
        if (description) {
            await query(`
        INSERT INTO ticket_replies (ticket_id, message, user_id)
        VALUES ($1, $2, $3)
      `, [ticket.id, description, req.user.id]);
        }

        res.status(201).json({ success: true, ticket });
    } catch (error) {
        console.error('Error creating ticket:', error);
        res.status(500).json({ success: false, message: 'Error creating ticket' });
    }
};

/**
 * Update ticket
 */
const updateTicket = async (req, res) => {
    try {
        const allowedFields = ['subject', 'department_id', 'assigned_to', 'status', 'priority'];
        const updates = {};

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ success: false, message: 'No valid fields' });
        }

        const fields = Object.keys(updates).map((key, i) => `${key} = $${i + 2}`).join(', ');
        const values = [req.params.id, ...Object.values(updates)];

        const result = await query(
            `UPDATE tickets SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
            values
        );

        res.json({ success: true, ticket: result.rows[0] });
    } catch (error) {
        console.error('Error updating ticket:', error);
        res.status(500).json({ success: false, message: 'Error updating ticket' });
    }
};

/**
 * Add reply to ticket
 */
const addReply = async (req, res) => {
    try {
        const { message, is_internal_note = false } = req.body;

        const result = await query(`
      INSERT INTO ticket_replies (ticket_id, message, is_internal_note, user_id)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `, [req.params.id, message, is_internal_note, req.user.id]);

        // Update ticket last reply
        await query(`
      UPDATE tickets 
      SET last_reply_at = CURRENT_TIMESTAMP, 
          last_reply_by = $2,
          status = CASE WHEN status = 'open' THEN 'in_progress' ELSE status END,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
    `, [req.params.id, req.user.id]);

        res.json({ success: true, reply: result.rows[0] });
    } catch (error) {
        console.error('Error adding reply:', error);
        res.status(500).json({ success: false, message: 'Error adding reply' });
    }
};

/**
 * Delete ticket
 */
const deleteTicket = async (req, res) => {
    try {
        await query('DELETE FROM tickets WHERE id = $1', [req.params.id]);
        res.json({ success: true, message: 'Ticket deleted' });
    } catch (error) {
        console.error('Error deleting ticket:', error);
        res.status(500).json({ success: false, message: 'Error deleting ticket' });
    }
};

module.exports = {
    getAllTickets,
    getTicketById,
    createTicket,
    updateTicket,
    addReply,
    deleteTicket
};
