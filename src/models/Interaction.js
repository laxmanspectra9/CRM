// src/models/Interaction.js
const { query } = require('../config/database');

/**
 * Create a new interaction/activity
 */
const createInteraction = async (interactionData) => {
    const {
        type, subject, description, outcome, duration_minutes,
        scheduled_at, completed_at, entity_type, entity_id, created_by
    } = interactionData;

    const result = await query(
        `INSERT INTO interactions (
      type, subject, description, outcome, duration_minutes,
      scheduled_at, completed_at, entity_type, entity_id, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING *`,
        [type, subject, description, outcome, duration_minutes,
            scheduled_at, completed_at, entity_type, entity_id, created_by]
    );
    return result.rows[0];
};

/**
 * Get interaction by ID
 */
const getInteractionById = async (id) => {
    const result = await query(
        `SELECT i.*, u.first_name || ' ' || u.last_name as created_by_name
     FROM interactions i
     LEFT JOIN users u ON i.created_by = u.id
     WHERE i.id = $1`,
        [id]
    );
    return result.rows[0];
};

/**
 * Get all interactions with filters and pagination
 */
const getAllInteractions = async (filters = {}, pagination = {}) => {
    const { type, entity_type, entity_id, created_by, date_from, date_to, search } = filters;
    const { page = 1, limit = 20, sortBy = 'created_at', sortOrder = 'DESC' } = pagination;
    const offset = (page - 1) * limit;

    let queryStr = `
    SELECT i.*, u.first_name || ' ' || u.last_name as created_by_name
    FROM interactions i
    LEFT JOIN users u ON i.created_by = u.id
    WHERE 1=1
  `;
    const values = [];
    let paramCount = 0;

    if (type) {
        paramCount++;
        queryStr += ` AND i.type = $${paramCount}`;
        values.push(type);
    }

    if (entity_type) {
        paramCount++;
        queryStr += ` AND i.entity_type = $${paramCount}`;
        values.push(entity_type);
    }

    if (entity_id) {
        paramCount++;
        queryStr += ` AND i.entity_id = $${paramCount}`;
        values.push(entity_id);
    }

    if (created_by) {
        paramCount++;
        queryStr += ` AND i.created_by = $${paramCount}`;
        values.push(created_by);
    }

    if (date_from) {
        paramCount++;
        queryStr += ` AND i.created_at >= $${paramCount}`;
        values.push(date_from);
    }

    if (date_to) {
        paramCount++;
        queryStr += ` AND i.created_at <= $${paramCount}`;
        values.push(date_to);
    }

    if (search) {
        paramCount++;
        queryStr += ` AND (i.subject ILIKE $${paramCount} OR i.description ILIKE $${paramCount})`;
        values.push(`%${search}%`);
    }

    // Count query
    const countQuery = queryStr.replace(/SELECT.*FROM interactions i/, 'SELECT COUNT(*) FROM interactions i').split('ORDER BY')[0];
    const countResult = await query(countQuery, values);
    const total = parseInt(countResult.rows[0].count);

    // Add sorting and pagination
    const validSortColumns = ['created_at', 'type', 'subject'];
    const sortColumn = validSortColumns.includes(sortBy) ? sortBy : 'created_at';
    const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    queryStr += ` ORDER BY i.${sortColumn} ${order} LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    values.push(limit, offset);

    const result = await query(queryStr, values);

    return {
        interactions: result.rows,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    };
};

/**
 * Get entity timeline (all interactions for an entity)
 */
const getEntityTimeline = async (entityType, entityId, limit = 50) => {
    const result = await query(
        `SELECT i.*, u.first_name || ' ' || u.last_name as created_by_name, u.avatar_url
     FROM interactions i
     LEFT JOIN users u ON i.created_by = u.id
     WHERE i.entity_type = $1 AND i.entity_id = $2
     ORDER BY i.created_at DESC
     LIMIT $3`,
        [entityType, entityId, limit]
    );
    return result.rows;
};

/**
 * Get recent activities for dashboard
 */
const getRecentActivities = async (userId = null, limit = 10) => {
    let queryStr = `
    SELECT i.*, 
           u.first_name || ' ' || u.last_name as created_by_name,
           u.avatar_url,
           CASE 
             WHEN i.entity_type = 'contact' THEN (SELECT first_name || ' ' || last_name FROM contacts WHERE id = i.entity_id)
             WHEN i.entity_type = 'company' THEN (SELECT name FROM companies WHERE id = i.entity_id)
             WHEN i.entity_type = 'lead' THEN (SELECT first_name || ' ' || last_name FROM leads WHERE id = i.entity_id)
             WHEN i.entity_type = 'deal' THEN (SELECT name FROM deals WHERE id = i.entity_id)
           END as entity_name
    FROM interactions i
    LEFT JOIN users u ON i.created_by = u.id
  `;
    const values = [];

    if (userId) {
        queryStr += ` WHERE i.created_by = $1`;
        values.push(userId);
    }

    queryStr += ` ORDER BY i.created_at DESC LIMIT $${values.length + 1}`;
    values.push(limit);

    const result = await query(queryStr, values);
    return result.rows;
};

/**
 * Update interaction
 */
const updateInteraction = async (id, updates) => {
    const allowedFields = [
        'type', 'subject', 'description', 'outcome', 'duration_minutes',
        'scheduled_at', 'completed_at'
    ];

    const filteredUpdates = {};
    for (const key of allowedFields) {
        if (updates[key] !== undefined) {
            filteredUpdates[key] = updates[key];
        }
    }

    if (Object.keys(filteredUpdates).length === 0) {
        return getInteractionById(id);
    }

    const fields = Object.keys(filteredUpdates).map((key, i) => `${key} = $${i + 2}`).join(', ');
    const values = [id, ...Object.values(filteredUpdates)];

    const result = await query(
        `UPDATE interactions SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        values
    );
    return result.rows[0];
};

/**
 * Delete interaction
 */
const deleteInteraction = async (id) => {
    await query('DELETE FROM interactions WHERE id = $1', [id]);
};

/**
 * Get interaction statistics
 */
const getInteractionStats = async (userId = null, dateFrom = null, dateTo = null) => {
    let whereClause = 'WHERE 1=1';
    const values = [];
    let paramCount = 0;

    if (userId) {
        paramCount++;
        whereClause += ` AND created_by = $${paramCount}`;
        values.push(userId);
    }

    if (dateFrom) {
        paramCount++;
        whereClause += ` AND created_at >= $${paramCount}`;
        values.push(dateFrom);
    }

    if (dateTo) {
        paramCount++;
        whereClause += ` AND created_at <= $${paramCount}`;
        values.push(dateTo);
    }

    const result = await query(`
    SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE type = 'call') as calls,
      COUNT(*) FILTER (WHERE type = 'email') as emails,
      COUNT(*) FILTER (WHERE type = 'meeting') as meetings,
      COUNT(*) FILTER (WHERE type = 'note') as notes,
      COALESCE(SUM(duration_minutes) FILTER (WHERE type = 'call'), 0) as total_call_duration,
      COALESCE(SUM(duration_minutes) FILTER (WHERE type = 'meeting'), 0) as total_meeting_duration,
      COUNT(*) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '7 days') as this_week,
      COUNT(*) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '30 days') as this_month
    FROM interactions
    ${whereClause}
  `, values);

    return result.rows[0];
};

/**
 * Get activity by type breakdown
 */
const getActivityBreakdown = async (days = 30) => {
    const result = await query(`
    SELECT 
      DATE(created_at) as date,
      type,
      COUNT(*) as count
    FROM interactions
    WHERE created_at > CURRENT_DATE - $1 * INTERVAL '1 day'
    GROUP BY DATE(created_at), type
    ORDER BY date DESC
  `, [days]);

    return result.rows;
};

/**
 * Log activity (helper for automatic logging)
 */
const logActivity = async (type, subject, entityType, entityId, userId, description = null) => {
    return createInteraction({
        type,
        subject,
        description,
        entity_type: entityType,
        entity_id: entityId,
        created_by: userId,
        completed_at: new Date()
    });
};

module.exports = {
    createInteraction,
    getInteractionById,
    getAllInteractions,
    getEntityTimeline,
    getRecentActivities,
    updateInteraction,
    deleteInteraction,
    getInteractionStats,
    getActivityBreakdown,
    logActivity
};
