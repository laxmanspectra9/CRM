// src/controllers/reportController.js
const { query } = require('../config/database');

/**
 * Get sales overview report
 */
const getSalesOverview = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const userId = req.user.id;
        const userRole = req.user.role;

        let dateFilter = '';
        const values = [];
        let paramCount = 0;

        if (startDate && endDate) {
            paramCount += 2;
            dateFilter = `AND d.created_at BETWEEN $${paramCount - 1} AND $${paramCount}`;
            values.push(startDate, endDate);
        }

        // Get total deals by stage
        const stageQuery = `
      SELECT 
        stage,
        COUNT(*) as count,
        COALESCE(SUM(amount), 0) as total_amount
      FROM deals d
      WHERE 1=1 ${dateFilter}
      ${userRole === 'sales_rep' ? `AND d.owner_id = $${++paramCount}` : ''}
      GROUP BY stage
    `;
        if (userRole === 'sales_rep') values.push(userId);

        const stageResult = await query(stageQuery, values);

        // Reset for next query
        values.length = 0;
        paramCount = 0;
        if (startDate && endDate) {
            paramCount = 2;
            values.push(startDate, endDate);
        }

        // Get monthly revenue trend
        const revenueQuery = `
      SELECT 
        DATE_TRUNC('month', d.created_at) as month,
        COUNT(*) as deals_count,
        COALESCE(SUM(CASE WHEN stage = 'closed_won' THEN amount ELSE 0 END), 0) as won_amount,
        COUNT(CASE WHEN stage = 'closed_won' THEN 1 END) as won_count
      FROM deals d
      WHERE d.created_at >= NOW() - INTERVAL '12 months'
      ${startDate && endDate ? `AND d.created_at BETWEEN $1 AND $2` : ''}
      ${userRole === 'sales_rep' ? `AND d.owner_id = $${startDate && endDate ? 3 : 1}` : ''}
      GROUP BY DATE_TRUNC('month', d.created_at)
      ORDER BY month
    `;
        if (userRole === 'sales_rep') values.push(userId);

        const revenueResult = await query(revenueQuery, values);

        // Get conversion stats
        const conversionQuery = `
      SELECT 
        COUNT(*) FILTER (WHERE stage = 'closed_won') as won,
        COUNT(*) FILTER (WHERE stage = 'closed_lost') as lost,
        COUNT(*) FILTER (WHERE stage NOT IN ('closed_won', 'closed_lost')) as active,
        COUNT(*) as total
      FROM deals
    `;
        const conversionResult = await query(conversionQuery);

        res.json({
            success: true,
            data: {
                dealsByStage: stageResult.rows,
                revenueTrend: revenueResult.rows,
                conversion: conversionResult.rows[0]
            }
        });
    } catch (error) {
        console.error('Error getting sales overview:', error);
        res.status(500).json({ success: false, message: 'Error fetching sales report' });
    }
};

/**
 * Get lead analytics report
 */
const getLeadAnalytics = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;

        // Leads by source
        const sourceQuery = `
      SELECT 
        COALESCE(source, 'unknown') as source,
        COUNT(*) as count
      FROM leads
      GROUP BY source
      ORDER BY count DESC
    `;
        const sourceResult = await query(sourceQuery);

        // Leads by status
        const statusQuery = `
      SELECT 
        status,
        COUNT(*) as count
      FROM leads
      GROUP BY status
    `;
        const statusResult = await query(statusQuery);

        // Lead conversion rate over time
        const conversionQuery = `
      SELECT 
        DATE_TRUNC('month', created_at) as month,
        COUNT(*) as total_leads,
        COUNT(CASE WHEN status = 'converted' THEN 1 END) as converted
      FROM leads
      WHERE created_at >= NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', created_at)
      ORDER BY month
    `;
        const conversionResult = await query(conversionQuery);

        // Average lead score by source
        const scoreQuery = `
      SELECT 
        COALESCE(source, 'unknown') as source,
        ROUND(AVG(score), 1) as avg_score
      FROM leads
      WHERE score IS NOT NULL
      GROUP BY source
      ORDER BY avg_score DESC
    `;
        const scoreResult = await query(scoreQuery);

        res.json({
            success: true,
            data: {
                leadsBySource: sourceResult.rows,
                leadsByStatus: statusResult.rows,
                conversionTrend: conversionResult.rows,
                scoreBySource: scoreResult.rows
            }
        });
    } catch (error) {
        console.error('Error getting lead analytics:', error);
        res.status(500).json({ success: false, message: 'Error fetching lead report' });
    }
};

/**
 * Get team performance report
 */
const getTeamPerformance = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;

        // Performance by sales rep
        const performanceQuery = `
      SELECT 
        u.id,
        u.first_name || ' ' || u.last_name as name,
        u.avatar_url,
        COUNT(DISTINCT d.id) as total_deals,
        COUNT(DISTINCT CASE WHEN d.stage = 'closed_won' THEN d.id END) as won_deals,
        COALESCE(SUM(CASE WHEN d.stage = 'closed_won' THEN d.amount ELSE 0 END), 0) as revenue,
        COUNT(DISTINCT l.id) as leads_assigned,
        COUNT(DISTINCT t.id) as tasks_completed
      FROM users u
      LEFT JOIN deals d ON d.owner_id = u.id
      LEFT JOIN leads l ON l.owner_id = u.id
      LEFT JOIN tasks t ON t.assigned_to = u.id AND t.status = 'completed'
      WHERE u.role IN ('sales_rep', 'manager')
      GROUP BY u.id, u.first_name, u.last_name, u.avatar_url
      ORDER BY revenue DESC
    `;
        const performanceResult = await query(performanceQuery);

        // Activity summary by user
        const activityQuery = `
      SELECT 
        u.id,
        u.first_name || ' ' || u.last_name as name,
        COUNT(i.id) as total_activities,
        COUNT(CASE WHEN i.type = 'call' THEN 1 END) as calls,
        COUNT(CASE WHEN i.type = 'email' THEN 1 END) as emails,
        COUNT(CASE WHEN i.type = 'meeting' THEN 1 END) as meetings
      FROM users u
      LEFT JOIN interactions i ON i.created_by = u.id
      WHERE u.role IN ('sales_rep', 'manager')
      GROUP BY u.id, u.first_name, u.last_name
      ORDER BY total_activities DESC
    `;
        const activityResult = await query(activityQuery);

        res.json({
            success: true,
            data: {
                performance: performanceResult.rows,
                activities: activityResult.rows
            }
        });
    } catch (error) {
        console.error('Error getting team performance:', error);
        res.status(500).json({ success: false, message: 'Error fetching team report' });
    }
};

/**
 * Get dashboard summary stats
 */
const getDashboardStats = async (req, res) => {
    try {
        const userId = req.user.id;
        const userRole = req.user.role;

        const ownerFilter = userRole === 'sales_rep' ? 'AND owner_id = $1' : '';
        const values = userRole === 'sales_rep' ? [userId] : [];

        // Quick stats
        const statsQuery = `
      SELECT 
        (SELECT COUNT(*) FROM leads WHERE 1=1 ${ownerFilter}) as total_leads,
        (SELECT COUNT(*) FROM leads WHERE status = 'new' ${ownerFilter}) as new_leads,
        (SELECT COUNT(*) FROM deals WHERE 1=1 ${ownerFilter}) as total_deals,
        (SELECT COALESCE(SUM(amount), 0) FROM deals WHERE stage = 'closed_won' ${ownerFilter}) as total_revenue,
        (SELECT COUNT(*) FROM tasks WHERE status = 'pending' ${userRole === 'sales_rep' ? 'AND assigned_to = $1' : ''}) as pending_tasks,
        (SELECT COUNT(*) FROM contacts WHERE 1=1 ${ownerFilter}) as total_contacts
    `;
        const statsResult = await query(statsQuery, values);

        // Recent activities
        const activitiesQuery = `
      SELECT 
        i.id, i.type, i.subject, i.entity_type, i.entity_id, i.created_at,
        u.first_name || ' ' || u.last_name as created_by_name
      FROM interactions i
      LEFT JOIN users u ON i.created_by = u.id
      ORDER BY i.created_at DESC
      LIMIT 10
    `;
        const activitiesResult = await query(activitiesQuery);

        // Upcoming tasks
        const tasksQuery = `
      SELECT 
        t.id, t.title, t.priority, t.status, t.due_date, t.entity_type, t.entity_id,
        u.first_name || ' ' || u.last_name as assigned_to_name
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      WHERE t.status IN ('pending', 'in_progress')
      ${userRole === 'sales_rep' ? 'AND t.assigned_to = $1' : ''}
      ORDER BY t.due_date ASC NULLS LAST
      LIMIT 10
    `;
        const tasksResult = await query(tasksQuery, values);

        res.json({
            success: true,
            data: {
                stats: statsResult.rows[0],
                recentActivities: activitiesResult.rows,
                upcomingTasks: tasksResult.rows
            }
        });
    } catch (error) {
        console.error('Error getting dashboard stats:', error);
        res.status(500).json({ success: false, message: 'Error fetching dashboard stats' });
    }
};

/**
 * Export report to CSV
 */
const exportReport = async (req, res) => {
    try {
        const { type } = req.params;
        const { startDate, endDate, format = 'csv' } = req.query;

        let data = [];
        let filename = '';

        switch (type) {
            case 'deals':
                const dealsResult = await query(`
          SELECT 
            d.name, d.amount, d.stage, d.probability, 
            d.expected_close_date, d.created_at,
            c.name as company_name,
            u.first_name || ' ' || u.last_name as owner_name
          FROM deals d
          LEFT JOIN companies c ON d.company_id = c.id
          LEFT JOIN users u ON d.owner_id = u.id
          ORDER BY d.created_at DESC
        `);
                data = dealsResult.rows;
                filename = 'deals_report';
                break;

            case 'leads':
                const leadsResult = await query(`
          SELECT 
            l.first_name, l.last_name, l.email, l.phone,
            l.company_name, l.status, l.source, l.score,
            l.created_at,
            u.first_name || ' ' || u.last_name as owner_name
          FROM leads l
          LEFT JOIN users u ON l.owner_id = u.id
          ORDER BY l.created_at DESC
        `);
                data = leadsResult.rows;
                filename = 'leads_report';
                break;

            case 'contacts':
                const contactsResult = await query(`
          SELECT 
            c.first_name, c.last_name, c.email, c.phone,
            c.job_title, c.department, c.status,
            co.name as company_name,
            u.first_name || ' ' || u.last_name as owner_name
          FROM contacts c
          LEFT JOIN companies co ON c.company_id = co.id
          LEFT JOIN users u ON c.owner_id = u.id
          ORDER BY c.created_at DESC
        `);
                data = contactsResult.rows;
                filename = 'contacts_report';
                break;

            default:
                return res.status(400).json({ success: false, message: 'Invalid report type' });
        }

        if (format === 'csv') {
            if (data.length === 0) {
                return res.status(404).json({ success: false, message: 'No data to export' });
            }

            const headers = Object.keys(data[0]).join(',');
            const rows = data.map(row =>
                Object.values(row).map(val =>
                    typeof val === 'string' ? `"${val.replace(/"/g, '""')}"` : val
                ).join(',')
            ).join('\n');

            const csv = `${headers}\n${rows}`;

            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename=${filename}_${new Date().toISOString().split('T')[0]}.csv`);
            res.send(csv);
        } else {
            res.json({ success: true, data });
        }
    } catch (error) {
        console.error('Error exporting report:', error);
        res.status(500).json({ success: false, message: 'Error exporting report' });
    }
};

module.exports = {
    getSalesOverview,
    getLeadAnalytics,
    getTeamPerformance,
    getDashboardStats,
    exportReport
};
