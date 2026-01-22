// src/models/Lead.js
const { query, transaction } = require('../config/database');

/**
 * Calculate lead score based on various factors
 */
const calculateLeadScore = (leadData) => {
    let score = 0;

    // Email provided: +10
    if (leadData.email) score += 10;

    // Phone provided: +10
    if (leadData.phone || leadData.mobile) score += 10;

    // Company name provided: +15
    if (leadData.company_name) score += 15;

    // Job title provided: +10
    if (leadData.job_title) score += 10;

    // Source scoring
    const sourceScores = {
        referral: 25,
        website: 20,
        social_media: 15,
        email_campaign: 15,
        trade_show: 20,
        cold_call: 5,
        advertisement: 10,
        other: 5
    };
    score += sourceScores[leadData.source] || 5;

    // Annual revenue (higher = more valuable)
    if (leadData.annual_revenue) {
        if (leadData.annual_revenue >= 10000000) score += 20;
        else if (leadData.annual_revenue >= 1000000) score += 15;
        else if (leadData.annual_revenue >= 100000) score += 10;
    }

    // Number of employees
    if (leadData.number_of_employees) {
        if (leadData.number_of_employees >= 100) score += 10;
        else if (leadData.number_of_employees >= 50) score += 5;
    }

    return Math.min(score, 100); // Cap at 100
};

/**
 * Create a new lead
 */
const createLead = async (leadData) => {
    const {
        first_name, last_name, email, phone, mobile, company_name, job_title, website,
        address_line1, address_line2, city, state, postal_code, country,
        source, status, annual_revenue, number_of_employees, industry, description,
        owner_id, created_by
    } = leadData;

    // Calculate score
    const score = calculateLeadScore(leadData);

    const result = await query(
        `INSERT INTO leads (
      first_name, last_name, email, phone, mobile, company_name, job_title, website,
      address_line1, address_line2, city, state, postal_code, country,
      source, status, score, annual_revenue, number_of_employees, industry, description,
      owner_id, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
    RETURNING *`,
        [first_name, last_name, email, phone, mobile, company_name, job_title, website,
            address_line1, address_line2, city, state, postal_code, country || 'India',
            source || 'other', status || 'new', score, annual_revenue, number_of_employees, industry, description,
            owner_id, created_by]
    );
    return result.rows[0];
};

/**
 * Get lead by ID
 */
const getLeadById = async (id) => {
    const result = await query(
        `SELECT l.*, 
            u.first_name || ' ' || u.last_name as owner_name,
            (SELECT COUNT(*) FROM interactions WHERE entity_type = 'lead' AND entity_id = l.id) as interaction_count,
            (SELECT COUNT(*) FROM tasks WHERE entity_type = 'lead' AND entity_id = l.id AND status != 'completed') as pending_tasks
     FROM leads l
     LEFT JOIN users u ON l.owner_id = u.id
     WHERE l.id = $1`,
        [id]
    );
    return result.rows[0];
};

/**
 * Get all leads with filters and pagination
 */
const getAllLeads = async (filters = {}, pagination = {}) => {
    const { status, source, owner_id, search, min_score, max_score } = filters;
    const { page = 1, limit = 20, sortBy = 'created_at', sortOrder = 'DESC' } = pagination;
    const offset = (page - 1) * limit;

    let queryStr = `
    SELECT l.*, 
           u.first_name || ' ' || u.last_name as owner_name
    FROM leads l
    LEFT JOIN users u ON l.owner_id = u.id
    WHERE 1=1
  `;
    const values = [];
    let paramCount = 0;

    if (status) {
        if (Array.isArray(status)) {
            paramCount++;
            queryStr += ` AND l.status = ANY($${paramCount})`;
            values.push(status);
        } else {
            paramCount++;
            queryStr += ` AND l.status = $${paramCount}`;
            values.push(status);
        }
    }

    if (source) {
        paramCount++;
        queryStr += ` AND l.source = $${paramCount}`;
        values.push(source);
    }

    if (owner_id) {
        paramCount++;
        queryStr += ` AND l.owner_id = $${paramCount}`;
        values.push(owner_id);
    }

    if (min_score !== undefined) {
        paramCount++;
        queryStr += ` AND l.score >= $${paramCount}`;
        values.push(min_score);
    }

    if (max_score !== undefined) {
        paramCount++;
        queryStr += ` AND l.score <= $${paramCount}`;
        values.push(max_score);
    }

    if (search) {
        paramCount++;
        queryStr += ` AND (l.first_name ILIKE $${paramCount} OR l.last_name ILIKE $${paramCount} OR l.email ILIKE $${paramCount} OR l.company_name ILIKE $${paramCount})`;
        values.push(`%${search}%`);
    }

    // Count query
    const countQuery = queryStr.replace(/SELECT.*FROM leads l/, 'SELECT COUNT(*) FROM leads l').split('ORDER BY')[0];
    const countResult = await query(countQuery, values);
    const total = parseInt(countResult.rows[0].count);

    // Add sorting and pagination
    const validSortColumns = ['first_name', 'last_name', 'email', 'created_at', 'score', 'status', 'company_name'];
    const sortColumn = validSortColumns.includes(sortBy) ? sortBy : 'created_at';
    const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    queryStr += ` ORDER BY l.${sortColumn} ${order} LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    values.push(limit, offset);

    const result = await query(queryStr, values);

    return {
        leads: result.rows,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    };
};

/**
 * Get leads by status (for kanban view)
 */
const getLeadsByStatus = async (owner_id = null) => {
    let queryStr = `
    SELECT l.*, u.first_name || ' ' || u.last_name as owner_name
    FROM leads l
    LEFT JOIN users u ON l.owner_id = u.id
    WHERE l.status != 'converted'
  `;
    const values = [];

    if (owner_id) {
        queryStr += ` AND l.owner_id = $1`;
        values.push(owner_id);
    }

    queryStr += ` ORDER BY l.score DESC, l.created_at DESC`;

    const result = await query(queryStr, values);

    // Group by status
    const grouped = {
        new: [],
        contacted: [],
        qualified: [],
        unqualified: []
    };

    result.rows.forEach(lead => {
        if (grouped[lead.status]) {
            grouped[lead.status].push(lead);
        }
    });

    return grouped;
};

/**
 * Update lead
 */
const updateLead = async (id, updates) => {
    const allowedFields = [
        'first_name', 'last_name', 'email', 'phone', 'mobile', 'company_name', 'job_title', 'website',
        'address_line1', 'address_line2', 'city', 'state', 'postal_code', 'country',
        'source', 'status', 'score', 'annual_revenue', 'number_of_employees', 'industry', 'description', 'owner_id'
    ];

    const filteredUpdates = {};
    for (const key of allowedFields) {
        if (updates[key] !== undefined) {
            filteredUpdates[key] = updates[key];
        }
    }

    // Recalculate score if relevant fields changed
    if (!filteredUpdates.score) {
        const currentLead = await getLeadById(id);
        const mergedData = { ...currentLead, ...filteredUpdates };
        filteredUpdates.score = calculateLeadScore(mergedData);
    }

    if (Object.keys(filteredUpdates).length === 0) {
        return getLeadById(id);
    }

    const fields = Object.keys(filteredUpdates).map((key, i) => `${key} = $${i + 2}`).join(', ');
    const values = [id, ...Object.values(filteredUpdates)];

    const result = await query(
        `UPDATE leads SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        values
    );
    return result.rows[0];
};

/**
 * Update lead status
 */
const updateLeadStatus = async (id, status) => {
    const result = await query(
        `UPDATE leads SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *`,
        [status, id]
    );
    return result.rows[0];
};

/**
 * Convert lead to contact and optionally create deal
 */
const convertLead = async (leadId, options = {}) => {
    const { createDeal = false, dealData = {} } = options;

    return await transaction(async (client) => {
        // Get lead data
        const leadResult = await client.query('SELECT * FROM leads WHERE id = $1', [leadId]);
        const lead = leadResult.rows[0];

        if (!lead) throw new Error('Lead not found');
        if (lead.status === 'converted') throw new Error('Lead already converted');

        // Create or find company
        let companyId = null;
        if (lead.company_name) {
            const companyResult = await client.query(
                `INSERT INTO companies (name, industry, website, phone, city, state, country, owner_id, created_by, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8, 'customer')
         RETURNING id`,
                [lead.company_name, lead.industry, lead.website, lead.phone, lead.city, lead.state, lead.country || 'India', lead.owner_id]
            );
            companyId = companyResult.rows[0].id;
        }

        // Create contact
        const contactResult = await client.query(
            `INSERT INTO contacts (
        first_name, last_name, email, phone, mobile, job_title,
        company_id, address_line1, address_line2, city, state, postal_code, country,
        lead_source, description, owner_id, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $16)
      RETURNING *`,
            [lead.first_name, lead.last_name, lead.email, lead.phone, lead.mobile, lead.job_title,
                companyId, lead.address_line1, lead.address_line2, lead.city, lead.state, lead.postal_code, lead.country,
            lead.source, lead.description, lead.owner_id]
        );
        const contact = contactResult.rows[0];

        // Create deal if requested
        let deal = null;
        if (createDeal) {
            const dealResult = await client.query(
                `INSERT INTO deals (name, description, amount, company_id, contact_id, lead_id, owner_id, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $7)
         RETURNING *`,
                [
                    dealData.name || `${lead.company_name || lead.first_name + ' ' + lead.last_name} Deal`,
                    dealData.description || `Converted from lead`,
                    dealData.amount || 0,
                    companyId,
                    contact.id,
                    leadId,
                    lead.owner_id
                ]
            );
            deal = dealResult.rows[0];
        }

        // Update lead as converted
        await client.query(
            `UPDATE leads SET 
        status = 'converted', 
        converted_at = CURRENT_TIMESTAMP,
        converted_contact_id = $1,
        converted_company_id = $2,
        converted_deal_id = $3,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $4`,
            [contact.id, companyId, deal?.id, leadId]
        );

        return { contact, companyId, deal };
    });
};

/**
 * Delete lead
 */
const deleteLead = async (id) => {
    await query('DELETE FROM leads WHERE id = $1', [id]);
};

/**
 * Get lead interactions
 */
const getLeadInteractions = async (leadId, limit = 20) => {
    const result = await query(
        `SELECT i.*, u.first_name || ' ' || u.last_name as created_by_name
     FROM interactions i
     LEFT JOIN users u ON i.created_by = u.id
     WHERE i.entity_type = 'lead' AND i.entity_id = $1
     ORDER BY i.created_at DESC
     LIMIT $2`,
        [leadId, limit]
    );
    return result.rows;
};

/**
 * Get lead statistics
 */
const getLeadStats = async (owner_id = null) => {
    let whereClause = '';
    const values = [];

    if (owner_id) {
        whereClause = 'WHERE owner_id = $1';
        values.push(owner_id);
    }

    const result = await query(`
    SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE status = 'new') as new,
      COUNT(*) FILTER (WHERE status = 'contacted') as contacted,
      COUNT(*) FILTER (WHERE status = 'qualified') as qualified,
      COUNT(*) FILTER (WHERE status = 'unqualified') as unqualified,
      COUNT(*) FILTER (WHERE status = 'converted') as converted,
      AVG(score) as avg_score,
      COUNT(*) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '30 days') as new_this_month,
      COUNT(*) FILTER (WHERE status = 'converted' AND converted_at > CURRENT_DATE - INTERVAL '30 days') as converted_this_month
    FROM leads
    ${whereClause}
  `, values);

    return result.rows[0];
};

/**
 * Get lead sources breakdown
 */
const getLeadSourceStats = async () => {
    const result = await query(`
    SELECT 
      source,
      COUNT(*) as count,
      COUNT(*) FILTER (WHERE status = 'converted') as converted,
      ROUND(COUNT(*) FILTER (WHERE status = 'converted')::numeric / NULLIF(COUNT(*), 0) * 100, 2) as conversion_rate
    FROM leads
    GROUP BY source
    ORDER BY count DESC
  `);
    return result.rows;
};

module.exports = {
    createLead,
    getLeadById,
    getAllLeads,
    getLeadsByStatus,
    updateLead,
    updateLeadStatus,
    convertLead,
    deleteLead,
    getLeadInteractions,
    getLeadStats,
    getLeadSourceStats,
    calculateLeadScore
};
