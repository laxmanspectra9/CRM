// src/controllers/projectController.js
const { query, transaction } = require('../config/database');

/**
 * Get all projects
 */
const getAllProjects = async (req, res) => {
    try {
        const { status, search } = req.query;
        const userId = req.user.id;
        const userRole = req.user.role;

        let queryStr = `
      SELECT p.*,
        c.first_name || ' ' || c.last_name as customer_name,
        co.name as company_name,
        u.first_name || ' ' || u.last_name as owner_name
      FROM projects p
      LEFT JOIN contacts c ON p.customer_id = c.id
      LEFT JOIN companies co ON p.company_id = co.id
      LEFT JOIN users u ON p.owner_id = u.id
      WHERE 1=1
    `;
        const values = [];
        let paramCount = 0;

        if (status) {
            paramCount++;
            queryStr += ` AND p.status = $${paramCount}`;
            values.push(status);
        }

        if (search) {
            paramCount++;
            queryStr += ` AND (p.name ILIKE $${paramCount} OR co.name ILIKE $${paramCount})`;
            values.push(`%${search}%`);
        }

        // Non-admin users see only their projects
        if (userRole === 'sales_rep') {
            paramCount++;
            queryStr += ` AND p.owner_id = $${paramCount}`;
            values.push(userId);
        }

        queryStr += ' ORDER BY p.created_at DESC';

        const result = await query(queryStr, values);
        res.json({ success: true, projects: result.rows });
    } catch (error) {
        console.error('Error fetching projects:', error);
        res.status(500).json({ success: false, message: 'Error fetching projects' });
    }
};

/**
 * Get project by ID
 */
const getProjectById = async (req, res) => {
    try {
        const projectResult = await query(`
      SELECT p.*,
        c.first_name || ' ' || c.last_name as customer_name,
        co.name as company_name
      FROM projects p
      LEFT JOIN contacts c ON p.customer_id = c.id
      LEFT JOIN companies co ON p.company_id = co.id
      WHERE p.id = $1
    `, [req.params.id]);

        if (projectResult.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Project not found' });
        }

        const project = projectResult.rows[0];

        // Get project members
        const membersResult = await query(`
      SELECT pm.*, u.first_name, u.last_name, u.email, u.avatar_url
      FROM project_members pm
      JOIN users u ON pm.user_id = u.id
      WHERE pm.project_id = $1
    `, [req.params.id]);

        // Get project tasks
        const tasksResult = await query(`
      SELECT t.*, u.first_name || ' ' || u.last_name as assigned_to_name
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      WHERE t.project_id = $1
      ORDER BY t.created_at DESC
    `, [req.params.id]);

        project.members = membersResult.rows;
        project.tasks = tasksResult.rows;

        res.json({ success: true, project });
    } catch (error) {
        console.error('Error fetching project:', error);
        res.status(500).json({ success: false, message: 'Error fetching project' });
    }
};

/**
 * Create project
 */
const createProject = async (req, res) => {
    try {
        const {
            name, description, customer_id, company_id, status = 'not_started',
            start_date, deadline, budget, billing_type, estimated_hours, deal_id
        } = req.body;

        const result = await query(`
      INSERT INTO projects (
        name, description, customer_id, company_id, status,
        start_date, deadline, budget, billing_type, estimated_hours,
        deal_id, owner_id, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $12)
      RETURNING *
    `, [
            name, description, customer_id, company_id, status,
            start_date, deadline, budget, billing_type, estimated_hours,
            deal_id, req.user.id
        ]);

        res.status(201).json({ success: true, project: result.rows[0] });
    } catch (error) {
        console.error('Error creating project:', error);
        res.status(500).json({ success: false, message: 'Error creating project' });
    }
};

/**
 * Update project
 */
const updateProject = async (req, res) => {
    try {
        const allowedFields = [
            'name', 'description', 'customer_id', 'company_id', 'status',
            'start_date', 'deadline', 'completed_date', 'progress', 'budget',
            'billing_type', 'estimated_hours', 'logged_hours'
        ];

        const updates = {};
        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ success: false, message: 'No valid fields to update' });
        }

        const fields = Object.keys(updates).map((key, i) => `${key} = $${i + 2}`).join(', ');
        const values = [req.params.id, ...Object.values(updates)];

        const result = await query(
            `UPDATE projects SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
            values
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Project not found' });
        }

        res.json({ success: true, project: result.rows[0] });
    } catch (error) {
        console.error('Error updating project:', error);
        res.status(500).json({ success: false, message: 'Error updating project' });
    }
};

/**
 * Delete project
 */
const deleteProject = async (req, res) => {
    try {
        await query('DELETE FROM projects WHERE id = $1', [req.params.id]);
        res.json({ success: true, message: 'Project deleted' });
    } catch (error) {
        console.error('Error deleting project:', error);
        res.status(500).json({ success: false, message: 'Error deleting project' });
    }
};

/**
 * Add member to project
 */
const addProjectMember = async (req, res) => {
    try {
        const { user_id, role = 'member', hourly_rate } = req.body;

        const result = await query(`
      INSERT INTO project_members (project_id, user_id, role, hourly_rate)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (project_id, user_id) DO UPDATE SET role = $3, hourly_rate = $4
      RETURNING *
    `, [req.params.id, user_id, role, hourly_rate]);

        res.json({ success: true, member: result.rows[0] });
    } catch (error) {
        console.error('Error adding project member:', error);
        res.status(500).json({ success: false, message: 'Error adding member' });
    }
};

/**
 * Remove member from project
 */
const removeProjectMember = async (req, res) => {
    try {
        await query(
            'DELETE FROM project_members WHERE project_id = $1 AND user_id = $2',
            [req.params.id, req.params.userId]
        );
        res.json({ success: true, message: 'Member removed' });
    } catch (error) {
        console.error('Error removing project member:', error);
        res.status(500).json({ success: false, message: 'Error removing member' });
    }
};

module.exports = {
    getAllProjects,
    getProjectById,
    createProject,
    updateProject,
    deleteProject,
    addProjectMember,
    removeProjectMember
};
