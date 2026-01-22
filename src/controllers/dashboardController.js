// src/controllers/dashboardController.js
const asyncHandler = require('express-async-handler');
const { getLeadStats, getLeadSourceStats } = require('../models/Lead');
const { getDealStats, getPipelineForecast, getDealsClosingSoon } = require('../models/Deal');
const { getTaskStats, getOverdueTasks, getTodaysTasks } = require('../models/Task');
const { getRecentActivities, getInteractionStats } = require('../models/Interaction');
const { getContactStats } = require('../models/Contact');
const { getCompanyStats } = require('../models/Company');
const { query } = require('../config/database');

/**
 * @desc    Get dashboard overview data
 * @route   GET /api/v1/dashboard
 * @access  Private
 */
const getDashboardOverview = asyncHandler(async (req, res) => {
    const userId = req.user.role === 'sales_rep' ? req.user.id : null;

    // Get all stats in parallel
    const [
        leadStats,
        dealStats,
        taskStats,
        contactStats,
        companyStats,
        recentActivities,
        dealsClosingSoon,
        overdueTasks
    ] = await Promise.all([
        getLeadStats(userId),
        getDealStats(userId),
        getTaskStats(userId),
        getContactStats(),
        getCompanyStats(),
        getRecentActivities(userId, 10),
        getDealsClosingSoon(7, userId),
        getOverdueTasks(userId)
    ]);

    res.json({
        success: true,
        data: {
            summary: {
                totalLeads: parseInt(leadStats.total) || 0,
                newLeadsThisMonth: parseInt(leadStats.new_this_month) || 0,
                qualifiedLeads: parseInt(leadStats.qualified) || 0,
                totalDeals: parseInt(dealStats.total) || 0,
                pipelineValue: parseFloat(dealStats.total_pipeline_value) || 0,
                wonThisMonth: parseFloat(dealStats.won_this_month) || 0,
                totalContacts: parseInt(contactStats.total) || 0,
                totalCompanies: parseInt(companyStats.total) || 0,
                pendingTasks: parseInt(taskStats.pending) || 0,
                overdueTasks: parseInt(taskStats.overdue) || 0
            },
            leadStats,
            dealStats,
            taskStats,
            recentActivities,
            dealsClosingSoon,
            overdueTasks
        }
    });
});

/**
 * @desc    Get sales pipeline data
 * @route   GET /api/v1/dashboard/pipeline
 * @access  Private
 */
const getPipelineData = asyncHandler(async (req, res) => {
    const userId = req.user.role === 'sales_rep' ? req.user.id : null;

    const [forecast, dealStats] = await Promise.all([
        getPipelineForecast(userId),
        getDealStats(userId)
    ]);

    res.json({
        success: true,
        data: {
            stages: forecast,
            totals: {
                pipelineValue: parseFloat(dealStats.total_pipeline_value) || 0,
                weightedValue: parseFloat(dealStats.weighted_pipeline) || 0,
                wonValue: parseFloat(dealStats.total_won_value) || 0,
                avgDealSize: parseFloat(dealStats.avg_deal_size) || 0
            }
        }
    });
});

/**
 * @desc    Get lead analytics
 * @route   GET /api/v1/dashboard/leads
 * @access  Private
 */
const getLeadAnalytics = asyncHandler(async (req, res) => {
    const userId = req.user.role === 'sales_rep' ? req.user.id : null;

    const [stats, sourceStats] = await Promise.all([
        getLeadStats(userId),
        getLeadSourceStats()
    ]);

    // Calculate conversion rate
    const conversionRate = stats.total > 0
        ? ((parseInt(stats.converted) / parseInt(stats.total)) * 100).toFixed(2)
        : 0;

    res.json({
        success: true,
        data: {
            stats: {
                ...stats,
                conversionRate: parseFloat(conversionRate)
            },
            sourceBreakdown: sourceStats
        }
    });
});

/**
 * @desc    Get activity metrics
 * @route   GET /api/v1/dashboard/activities
 * @access  Private
 */
const getActivityMetrics = asyncHandler(async (req, res) => {
    const userId = req.user.role === 'sales_rep' ? req.user.id : null;

    const [stats, activities] = await Promise.all([
        getInteractionStats(userId),
        getRecentActivities(userId, 20)
    ]);

    res.json({
        success: true,
        data: {
            stats,
            recentActivities: activities
        }
    });
});

/**
 * @desc    Get task metrics
 * @route   GET /api/v1/dashboard/tasks
 * @access  Private
 */
const getTaskMetrics = asyncHandler(async (req, res) => {
    const userId = req.user.id;

    const [stats, todaysTasks, overdue] = await Promise.all([
        getTaskStats(userId),
        getTodaysTasks(userId),
        getOverdueTasks(userId)
    ]);

    res.json({
        success: true,
        data: {
            stats,
            todaysTasks,
            overdueTasks: overdue
        }
    });
});

/**
 * @desc    Get performance metrics (for managers/admins)
 * @route   GET /api/v1/dashboard/performance
 * @access  Private (Manager/Admin)
 */
const getPerformanceMetrics = asyncHandler(async (req, res) => {
    // Team performance query
    const teamPerformance = await query(`
    SELECT 
      u.id,
      u.first_name || ' ' || u.last_name as name,
      (SELECT COUNT(*) FROM leads WHERE owner_id = u.id AND created_at > CURRENT_DATE - INTERVAL '30 days') as new_leads,
      (SELECT COUNT(*) FROM leads WHERE owner_id = u.id AND status = 'converted' AND converted_at > CURRENT_DATE - INTERVAL '30 days') as converted_leads,
      (SELECT COUNT(*) FROM deals WHERE owner_id = u.id AND stage = 'closed_won' AND actual_close_date > CURRENT_DATE - INTERVAL '30 days') as won_deals,
      (SELECT COALESCE(SUM(amount), 0) FROM deals WHERE owner_id = u.id AND stage = 'closed_won' AND actual_close_date > CURRENT_DATE - INTERVAL '30 days') as won_revenue,
      (SELECT COUNT(*) FROM interactions WHERE created_by = u.id AND created_at > CURRENT_DATE - INTERVAL '30 days') as activities
    FROM users u
    WHERE u.role = 'sales_rep' AND u.is_active = true
    ORDER BY won_revenue DESC
  `);

    // Monthly trends
    const monthlyTrends = await query(`
    SELECT 
      TO_CHAR(DATE_TRUNC('month', created_at), 'Mon YYYY') as month,
      COUNT(*) FILTER (WHERE stage = 'closed_won') as won,
      COUNT(*) FILTER (WHERE stage = 'closed_lost') as lost,
      COALESCE(SUM(amount) FILTER (WHERE stage = 'closed_won'), 0) as revenue
    FROM deals
    WHERE created_at > CURRENT_DATE - INTERVAL '6 months'
    GROUP BY DATE_TRUNC('month', created_at)
    ORDER BY DATE_TRUNC('month', created_at)
  `);

    res.json({
        success: true,
        data: {
            teamPerformance: teamPerformance.rows,
            monthlyTrends: monthlyTrends.rows
        }
    });
});

module.exports = {
    getDashboardOverview,
    getPipelineData,
    getLeadAnalytics,
    getActivityMetrics,
    getTaskMetrics,
    getPerformanceMetrics
};
