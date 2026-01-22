// src/models/Contact.js
const { query } = require('../config/database');

/**
 * Create a new contact
 */
const createContact = async (contactData) => {
    const {
        first_name, last_name, email, phone, mobile, job_title, department,
        company_id, address_line1, address_line2, city, state, postal_code, country,
        linkedin_url, twitter_handle, status, lead_source, description, owner_id, created_by
    } = contactData;

    const result = await query(
        `INSERT INTO contacts (
      first_name, last_name, email, phone, mobile, job_title, department,
      company_id, address_line1, address_line2, city, state, postal_code, country,
      linkedin_url, twitter_handle, status, lead_source, description, owner_id, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
    RETURNING *`,
        [first_name, last_name, email, phone, mobile, job_title, department,
            company_id, address_line1, address_line2, city, state, postal_code, country || 'India',
            linkedin_url, twitter_handle, status || 'active', lead_source, description, owner_id, created_by]
    );
    return result.rows[0];
};

/**
 * Get contact by ID with related data
 */
const getContactById = async (id) => {
    const result = await query(
        `SELECT c.*, 
            co.name as company_name,
            co.industry as company_industry,
            u.first_name || ' ' || u.last_name as owner_name,
            (SELECT COUNT(*) FROM deals WHERE contact_id = c.id) as deal_count,
            (SELECT COUNT(*) FROM interactions WHERE entity_type = 'contact' AND entity_id = c.id) as interaction_count
     FROM contacts c
     LEFT JOIN companies co ON c.company_id = co.id
     LEFT JOIN users u ON c.owner_id = u.id
     WHERE c.id = $1`,
        [id]
    );
    return result.rows[0];
};

/**
 * Get all contacts with filters and pagination
 */
const getAllContacts = async (filters = {}, pagination = {}) => {
    const { status, company_id, owner_id, search } = filters;
    const { page = 1, limit = 20, sortBy = 'created_at', sortOrder = 'DESC' } = pagination;
    const offset = (page - 1) * limit;

    let queryStr = `
    SELECT c.*, 
           co.name as company_name,
           u.first_name || ' ' || u.last_name as owner_name
    FROM contacts c
    LEFT JOIN companies co ON c.company_id = co.id
    LEFT JOIN users u ON c.owner_id = u.id
    WHERE 1=1
  `;
    const values = [];
    let paramCount = 0;

    if (status) {
        paramCount++;
        queryStr += ` AND c.status = $${paramCount}`;
        values.push(status);
    }

    if (company_id) {
        paramCount++;
        queryStr += ` AND c.company_id = $${paramCount}`;
        values.push(company_id);
    }

    if (owner_id) {
        paramCount++;
        queryStr += ` AND c.owner_id = $${paramCount}`;
        values.push(owner_id);
    }

    if (search) {
        paramCount++;
        queryStr += ` AND (c.first_name ILIKE $${paramCount} OR c.last_name ILIKE $${paramCount} OR c.email ILIKE $${paramCount} OR co.name ILIKE $${paramCount})`;
        values.push(`%${search}%`);
    }

    // Count query
    const countQuery = queryStr.replace(/SELECT.*FROM contacts c/, 'SELECT COUNT(*) FROM contacts c').split('ORDER BY')[0];
    const countResult = await query(countQuery, values);
    const total = parseInt(countResult.rows[0].count);

    // Add sorting and pagination
    const validSortColumns = ['first_name', 'last_name', 'email', 'created_at', 'company_name'];
    const sortColumn = validSortColumns.includes(sortBy) ? sortBy : 'created_at';
    const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    if (sortColumn === 'company_name') {
        queryStr += ` ORDER BY co.name ${order}`;
    } else {
        queryStr += ` ORDER BY c.${sortColumn} ${order}`;
    }
    queryStr += ` LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    values.push(limit, offset);

    const result = await query(queryStr, values);

    return {
        contacts: result.rows,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    };
};

/**
 * Update contact
 */
const updateContact = async (id, updates) => {
    const allowedFields = [
        'first_name', 'last_name', 'email', 'phone', 'mobile', 'job_title', 'department',
        'company_id', 'address_line1', 'address_line2', 'city', 'state', 'postal_code', 'country',
        'linkedin_url', 'twitter_handle', 'status', 'lead_source', 'description', 'owner_id'
    ];

    const filteredUpdates = {};
    for (const key of allowedFields) {
        if (updates[key] !== undefined) {
            filteredUpdates[key] = updates[key];
        }
    }

    if (Object.keys(filteredUpdates).length === 0) {
        return getContactById(id);
    }

    const fields = Object.keys(filteredUpdates).map((key, i) => `${key} = $${i + 2}`).join(', ');
    const values = [id, ...Object.values(filteredUpdates)];

    const result = await query(
        `UPDATE contacts SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        values
    );
    return result.rows[0];
};

/**
 * Delete contact
 */
const deleteContact = async (id) => {
    await query('DELETE FROM contacts WHERE id = $1', [id]);
};

/**
 * Get contact interactions/activities
 */
const getContactInteractions = async (contactId, limit = 20) => {
    const result = await query(
        `SELECT i.*, u.first_name || ' ' || u.last_name as created_by_name
     FROM interactions i
     LEFT JOIN users u ON i.created_by = u.id
     WHERE i.entity_type = 'contact' AND i.entity_id = $1
     ORDER BY i.created_at DESC
     LIMIT $2`,
        [contactId, limit]
    );
    return result.rows;
};

/**
 * Get contact deals
 */
const getContactDeals = async (contactId) => {
    const result = await query(
        `SELECT d.*, u.first_name || ' ' || u.last_name as owner_name
     FROM deals d
     LEFT JOIN users u ON d.owner_id = u.id
     WHERE d.contact_id = $1
     ORDER BY d.created_at DESC`,
        [contactId]
    );
    return result.rows;
};

/**
 * Get contact tasks
 */
const getContactTasks = async (contactId) => {
    const result = await query(
        `SELECT t.*, u.first_name || ' ' || u.last_name as assigned_to_name
     FROM tasks t
     LEFT JOIN users u ON t.assigned_to = u.id
     WHERE t.entity_type = 'contact' AND t.entity_id = $1
     ORDER BY t.due_date ASC`,
        [contactId]
    );
    return result.rows;
};

/**
 * Get contact statistics
 */
const getContactStats = async () => {
    const result = await query(`
    SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE status = 'active') as active,
      COUNT(*) FILTER (WHERE status = 'inactive') as inactive,
      COUNT(*) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '30 days') as new_this_month
    FROM contacts
  `);
    return result.rows[0];
};

module.exports = {
    createContact,
    getContactById,
    getAllContacts,
    updateContact,
    deleteContact,
    getContactInteractions,
    getContactDeals,
    getContactTasks,
    getContactStats
};
