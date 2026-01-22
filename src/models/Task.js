// src/models/Task.js
const { query } = require('../config/database');

/**
 * Create a new task
 */
const createTask = async (taskData) => {
    const {
        title, description, priority, status, due_date, reminder_at,
        entity_type, entity_id, assigned_to, created_by
    } = taskData;

    const result = await query(
        `INSERT INTO tasks (
      title, description, priority, status, due_date, reminder_at,
      entity_type, entity_id, assigned_to, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING *`,
        [title, description, priority || 'medium', status || 'pending', due_date, reminder_at,
            entity_type, entity_id, assigned_to, created_by]
    );
    return result.rows[0];
};

/**
 * Get task by ID
 */
const getTaskById = async (id) => {
    const result = await query(
        `SELECT t.*, 
            u.first_name || ' ' || u.last_name as assigned_to_name,
            u.email as assigned_to_email,
            c.first_name || ' ' || c.last_name as created_by_name
     FROM tasks t
     LEFT JOIN users u ON t.assigned_to = u.id
     LEFT JOIN users c ON t.created_by = c.id
     WHERE t.id = $1`,
        [id]
    );
    return result.rows[0];
};

/**
 * Get all tasks with filters and pagination
 */
const getAllTasks = async (filters = {}, pagination = {}) => {
    const { status, priority, assigned_to, entity_type, entity_id, search, due_date_from, due_date_to, overdue } = filters;
    const { page = 1, limit = 20, sortBy = 'due_date', sortOrder = 'ASC' } = pagination;
    const offset = (page - 1) * limit;

    let queryStr = `
    SELECT t.*, 
           u.first_name || ' ' || u.last_name as assigned_to_name
    FROM tasks t
    LEFT JOIN users u ON t.assigned_to = u.id
    WHERE 1=1
  `;
    const values = [];
    let paramCount = 0;

    if (status) {
        if (Array.isArray(status)) {
            paramCount++;
            queryStr += ` AND t.status = ANY($${paramCount})`;
            values.push(status);
        } else {
            paramCount++;
            queryStr += ` AND t.status = $${paramCount}`;
            values.push(status);
        }
    }

    if (priority) {
        paramCount++;
        queryStr += ` AND t.priority = $${paramCount}`;
        values.push(priority);
    }

    if (assigned_to) {
        paramCount++;
        queryStr += ` AND t.assigned_to = $${paramCount}`;
        values.push(assigned_to);
    }

    if (entity_type) {
        paramCount++;
        queryStr += ` AND t.entity_type = $${paramCount}`;
        values.push(entity_type);
    }

    if (entity_id) {
        paramCount++;
        queryStr += ` AND t.entity_id = $${paramCount}`;
        values.push(entity_id);
    }

    if (due_date_from) {
        paramCount++;
        queryStr += ` AND t.due_date >= $${paramCount}`;
        values.push(due_date_from);
    }

    if (due_date_to) {
        paramCount++;
        queryStr += ` AND t.due_date <= $${paramCount}`;
        values.push(due_date_to);
    }

    if (overdue) {
        queryStr += ` AND t.due_date < CURRENT_TIMESTAMP AND t.status NOT IN ('completed', 'cancelled')`;
    }

    if (search) {
        paramCount++;
        queryStr += ` AND (t.title ILIKE $${paramCount} OR t.description ILIKE $${paramCount})`;
        values.push(`%${search}%`);
    }

    // Count query
    const countQuery = queryStr.replace(/SELECT.*FROM tasks t/, 'SELECT COUNT(*) FROM tasks t').split('ORDER BY')[0];
    const countResult = await query(countQuery, values);
    const total = parseInt(countResult.rows[0].count);

    // Add sorting and pagination
    const validSortColumns = ['title', 'created_at', 'due_date', 'priority', 'status'];
    const sortColumn = validSortColumns.includes(sortBy) ? sortBy : 'due_date';
    const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    queryStr += ` ORDER BY t.${sortColumn} ${order} NULLS LAST LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    values.push(limit, offset);

    const result = await query(queryStr, values);

    return {
        tasks: result.rows,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    };
};

/**
 * Get tasks grouped by status
 */
const getTasksByStatus = async (assigned_to = null) => {
    let queryStr = `
    SELECT t.*, u.first_name || ' ' || u.last_name as assigned_to_name
    FROM tasks t
    LEFT JOIN users u ON t.assigned_to = u.id
    WHERE t.status != 'cancelled'
  `;
    const values = [];

    if (assigned_to) {
        queryStr += ` AND t.assigned_to = $1`;
        values.push(assigned_to);
    }

    queryStr += ` ORDER BY 
    CASE t.priority 
      WHEN 'urgent' THEN 1 
      WHEN 'high' THEN 2 
      WHEN 'medium' THEN 3 
      WHEN 'low' THEN 4 
    END,
    t.due_date ASC NULLS LAST`;

    const result = await query(queryStr, values);

    // Group by status
    const grouped = {
        pending: [],
        in_progress: [],
        completed: []
    };

    result.rows.forEach(task => {
        if (grouped[task.status]) {
            grouped[task.status].push(task);
        }
    });

    return grouped;
};

/**
 * Get today's tasks
 */
const getTodaysTasks = async (assigned_to) => {
    const result = await query(
        `SELECT t.*, u.first_name || ' ' || u.last_name as assigned_to_name
     FROM tasks t
     LEFT JOIN users u ON t.assigned_to = u.id
     WHERE t.assigned_to = $1
       AND t.status NOT IN ('completed', 'cancelled')
       AND DATE(t.due_date) = CURRENT_DATE
     ORDER BY 
       CASE t.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 WHEN 'low' THEN 4 END,
       t.due_date ASC`,
        [assigned_to]
    );
    return result.rows;
};

/**
 * Get overdue tasks
 */
const getOverdueTasks = async (assigned_to = null) => {
    let queryStr = `
    SELECT t.*, u.first_name || ' ' || u.last_name as assigned_to_name
    FROM tasks t
    LEFT JOIN users u ON t.assigned_to = u.id
    WHERE t.due_date < CURRENT_TIMESTAMP
      AND t.status NOT IN ('completed', 'cancelled')
  `;
    const values = [];

    if (assigned_to) {
        queryStr += ` AND t.assigned_to = $1`;
        values.push(assigned_to);
    }

    queryStr += ` ORDER BY t.due_date ASC`;

    const result = await query(queryStr, values);
    return result.rows;
};

/**
 * Get upcoming tasks
 */
const getUpcomingTasks = async (assigned_to, days = 7) => {
    const result = await query(
        `SELECT t.*, u.first_name || ' ' || u.last_name as assigned_to_name
     FROM tasks t
     LEFT JOIN users u ON t.assigned_to = u.id
     WHERE t.assigned_to = $1
       AND t.status NOT IN ('completed', 'cancelled')
       AND t.due_date > CURRENT_TIMESTAMP
       AND t.due_date <= CURRENT_TIMESTAMP + $2 * INTERVAL '1 day'
     ORDER BY t.due_date ASC`,
        [assigned_to, days]
    );
    return result.rows;
};

/**
 * Update task
 */
const updateTask = async (id, updates) => {
    const allowedFields = [
        'title', 'description', 'priority', 'status', 'due_date', 'reminder_at',
        'entity_type', 'entity_id', 'assigned_to'
    ];

    const filteredUpdates = {};
    for (const key of allowedFields) {
        if (updates[key] !== undefined) {
            filteredUpdates[key] = updates[key];
        }
    }

    // Set completed_at if status changed to completed
    if (filteredUpdates.status === 'completed') {
        filteredUpdates.completed_at = new Date();
    }

    if (Object.keys(filteredUpdates).length === 0) {
        return getTaskById(id);
    }

    const fields = Object.keys(filteredUpdates).map((key, i) => `${key} = $${i + 2}`).join(', ');
    const values = [id, ...Object.values(filteredUpdates)];

    const result = await query(
        `UPDATE tasks SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        values
    );
    return result.rows[0];
};

/**
 * Complete task
 */
const completeTask = async (id) => {
    const result = await query(
        `UPDATE tasks SET 
      status = 'completed', 
      completed_at = CURRENT_TIMESTAMP,
      updated_at = CURRENT_TIMESTAMP 
     WHERE id = $1 RETURNING *`,
        [id]
    );
    return result.rows[0];
};

/**
 * Delete task
 */
const deleteTask = async (id) => {
    await query('DELETE FROM tasks WHERE id = $1', [id]);
};

/**
 * Get task statistics
 */
const getTaskStats = async (assigned_to = null) => {
    let whereClause = '';
    const values = [];

    if (assigned_to) {
        whereClause = 'WHERE assigned_to = $1';
        values.push(assigned_to);
    }

    const result = await query(`
    SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE status = 'pending') as pending,
      COUNT(*) FILTER (WHERE status = 'in_progress') as in_progress,
      COUNT(*) FILTER (WHERE status = 'completed') as completed,
      COUNT(*) FILTER (WHERE status = 'cancelled') as cancelled,
      COUNT(*) FILTER (WHERE due_date < CURRENT_TIMESTAMP AND status NOT IN ('completed', 'cancelled')) as overdue,
      COUNT(*) FILTER (WHERE DATE(due_date) = CURRENT_DATE AND status NOT IN ('completed', 'cancelled')) as due_today,
      COUNT(*) FILTER (WHERE due_date <= CURRENT_TIMESTAMP + INTERVAL '7 days' AND due_date > CURRENT_TIMESTAMP AND status NOT IN ('completed', 'cancelled')) as due_this_week,
      COUNT(*) FILTER (WHERE completed_at > CURRENT_DATE - INTERVAL '7 days') as completed_this_week
    FROM tasks
    ${whereClause}
  `, values);

    return result.rows[0];
};

/**
 * Get tasks due for reminder
 */
const getTasksForReminder = async () => {
    const result = await query(`
    SELECT t.*, u.email as assigned_to_email, u.first_name as assigned_to_first_name
    FROM tasks t
    JOIN users u ON t.assigned_to = u.id
    WHERE t.reminder_at <= CURRENT_TIMESTAMP
      AND t.reminder_at > CURRENT_TIMESTAMP - INTERVAL '5 minutes'
      AND t.status NOT IN ('completed', 'cancelled')
  `);
    return result.rows;
};

module.exports = {
    createTask,
    getTaskById,
    getAllTasks,
    getTasksByStatus,
    getTodaysTasks,
    getOverdueTasks,
    getUpcomingTasks,
    updateTask,
    completeTask,
    deleteTask,
    getTaskStats,
    getTasksForReminder
};
