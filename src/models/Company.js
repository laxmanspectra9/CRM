// src/models/Company.js
const { query } = require('../config/database');

/**
 * Create a new company
 */
const createCompany = async (companyData) => {
    const {
        name, industry, website, phone, email,
        address_line1, address_line2, city, state, postal_code, country,
        size, annual_revenue, status, description, owner_id, created_by
    } = companyData;

    const result = await query(
        `INSERT INTO companies (
      name, industry, website, phone, email,
      address_line1, address_line2, city, state, postal_code, country,
      size, annual_revenue, status, description, owner_id, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
    RETURNING *`,
        [name, industry, website, phone, email,
            address_line1, address_line2, city, state, postal_code, country || 'India',
            size, annual_revenue, status || 'prospect', description, owner_id, created_by]
    );
    return result.rows[0];
};

/**
 * Get company by ID
 */
const getCompanyById = async (id) => {
    const result = await query(
        `SELECT c.*, 
            u.first_name || ' ' || u.last_name as owner_name,
            (SELECT COUNT(*) FROM contacts WHERE company_id = c.id) as contact_count,
            (SELECT COUNT(*) FROM deals WHERE company_id = c.id) as deal_count,
            (SELECT COALESCE(SUM(amount), 0) FROM deals WHERE company_id = c.id AND stage = 'closed_won') as total_revenue
     FROM companies c
     LEFT JOIN users u ON c.owner_id = u.id
     WHERE c.id = $1`,
        [id]
    );
    return result.rows[0];
};

/**
 * Get all companies with filters and pagination
 */
const getAllCompanies = async (filters = {}, pagination = {}) => {
    const { status, industry, owner_id, search, size } = filters;
    const { page = 1, limit = 20, sortBy = 'created_at', sortOrder = 'DESC' } = pagination;
    const offset = (page - 1) * limit;

    let queryStr = `
    SELECT c.*, 
           u.first_name || ' ' || u.last_name as owner_name,
           (SELECT COUNT(*) FROM contacts WHERE company_id = c.id) as contact_count
    FROM companies c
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

    if (industry) {
        paramCount++;
        queryStr += ` AND c.industry = $${paramCount}`;
        values.push(industry);
    }

    if (size) {
        paramCount++;
        queryStr += ` AND c.size = $${paramCount}`;
        values.push(size);
    }

    if (owner_id) {
        paramCount++;
        queryStr += ` AND c.owner_id = $${paramCount}`;
        values.push(owner_id);
    }

    if (search) {
        paramCount++;
        queryStr += ` AND (c.name ILIKE $${paramCount} OR c.email ILIKE $${paramCount} OR c.city ILIKE $${paramCount})`;
        values.push(`%${search}%`);
    }

    // Count query
    const countQuery = queryStr.replace(/SELECT.*FROM/, 'SELECT COUNT(*) FROM').split('ORDER BY')[0];
    const countResult = await query(countQuery, values);
    const total = parseInt(countResult.rows[0].count);

    // Add sorting and pagination
    const validSortColumns = ['name', 'created_at', 'annual_revenue', 'status'];
    const sortColumn = validSortColumns.includes(sortBy) ? sortBy : 'created_at';
    const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    queryStr += ` ORDER BY c.${sortColumn} ${order} LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    values.push(limit, offset);

    const result = await query(queryStr, values);

    return {
        companies: result.rows,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    };
};

/**
 * Update company
 */
const updateCompany = async (id, updates) => {
    const allowedFields = [
        'name', 'industry', 'website', 'phone', 'email',
        'address_line1', 'address_line2', 'city', 'state', 'postal_code', 'country',
        'size', 'annual_revenue', 'status', 'description', 'owner_id'
    ];

    const filteredUpdates = {};
    for (const key of allowedFields) {
        if (updates[key] !== undefined) {
            filteredUpdates[key] = updates[key];
        }
    }

    if (Object.keys(filteredUpdates).length === 0) {
        return getCompanyById(id);
    }

    const fields = Object.keys(filteredUpdates).map((key, i) => `${key} = $${i + 2}`).join(', ');
    const values = [id, ...Object.values(filteredUpdates)];

    const result = await query(
        `UPDATE companies SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        values
    );
    return result.rows[0];
};

/**
 * Delete company
 */
const deleteCompany = async (id) => {
    await query('DELETE FROM companies WHERE id = $1', [id]);
};

/**
 * Get company contacts
 */
const getCompanyContacts = async (companyId) => {
    const result = await query(
        `SELECT c.*, u.first_name || ' ' || u.last_name as owner_name
     FROM contacts c
     LEFT JOIN users u ON c.owner_id = u.id
     WHERE c.company_id = $1
     ORDER BY c.first_name`,
        [companyId]
    );
    return result.rows;
};

/**
 * Get company deals
 */
const getCompanyDeals = async (companyId) => {
    const result = await query(
        `SELECT d.*, u.first_name || ' ' || u.last_name as owner_name
     FROM deals d
     LEFT JOIN users u ON d.owner_id = u.id
     WHERE d.company_id = $1
     ORDER BY d.created_at DESC`,
        [companyId]
    );
    return result.rows;
};

/**
 * Get unique industries
 */
const getIndustries = async () => {
    const result = await query(
        'SELECT DISTINCT industry FROM companies WHERE industry IS NOT NULL ORDER BY industry'
    );
    return result.rows.map(r => r.industry);
};

/**
 * Get company statistics
 */
const getCompanyStats = async () => {
    const result = await query(`
    SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE status = 'customer') as customers,
      COUNT(*) FILTER (WHERE status = 'prospect') as prospects,
      COUNT(*) FILTER (WHERE status = 'active') as active,
      COALESCE(SUM(annual_revenue), 0) as total_revenue
    FROM companies
  `);
    return result.rows[0];
};

module.exports = {
    createCompany,
    getCompanyById,
    getAllCompanies,
    updateCompany,
    deleteCompany,
    getCompanyContacts,
    getCompanyDeals,
    getIndustries,
    getCompanyStats
};
