// src/controllers/taskController.js
const asyncHandler = require('express-async-handler');
const {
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
    getTaskStats
} = require('../models/Task');

/**
 * @desc    Create a new task
 * @route   POST /api/v1/tasks
 * @access  Private
 */
const create = asyncHandler(async (req, res) => {
    const taskData = {
        ...req.body,
        assigned_to: req.body.assigned_to || req.user.id,
        created_by: req.user.id
    };

    const task = await createTask(taskData);

    res.status(201).json({
        success: true,
        data: task
    });
});

/**
 * @desc    Get all tasks
 * @route   GET /api/v1/tasks
 * @access  Private
 */
const getAll = asyncHandler(async (req, res) => {
    const { status, priority, entity_type, entity_id, search, due_date_from, due_date_to, overdue, page, limit, sortBy, sortOrder } = req.query;

    // Sales reps only see tasks assigned to them
    const assigned_to = req.user.role === 'sales_rep' ? req.user.id : req.query.assigned_to;

    const filters = { status, priority, assigned_to, entity_type, entity_id, search, due_date_from, due_date_to, overdue: overdue === 'true' };
    const pagination = { page: parseInt(page) || 1, limit: parseInt(limit) || 20, sortBy, sortOrder };

    const result = await getAllTasks(filters, pagination);

    res.json({
        success: true,
        ...result
    });
});

/**
 * @desc    Get tasks by status (kanban view)
 * @route   GET /api/v1/tasks/kanban
 * @access  Private
 */
const getKanban = asyncHandler(async (req, res) => {
    const assigned_to = req.user.role === 'sales_rep' ? req.user.id : req.query.assigned_to;

    const result = await getTasksByStatus(assigned_to);

    res.json({
        success: true,
        data: result
    });
});

/**
 * @desc    Get my tasks for today
 * @route   GET /api/v1/tasks/today
 * @access  Private
 */
const getToday = asyncHandler(async (req, res) => {
    const tasks = await getTodaysTasks(req.user.id);

    res.json({
        success: true,
        data: tasks
    });
});

/**
 * @desc    Get overdue tasks
 * @route   GET /api/v1/tasks/overdue
 * @access  Private
 */
const getOverdue = asyncHandler(async (req, res) => {
    const assigned_to = req.user.role === 'sales_rep' ? req.user.id : null;

    const tasks = await getOverdueTasks(assigned_to);

    res.json({
        success: true,
        data: tasks
    });
});

/**
 * @desc    Get upcoming tasks
 * @route   GET /api/v1/tasks/upcoming
 * @access  Private
 */
const getUpcoming = asyncHandler(async (req, res) => {
    const days = parseInt(req.query.days) || 7;

    const tasks = await getUpcomingTasks(req.user.id, days);

    res.json({
        success: true,
        data: tasks
    });
});

/**
 * @desc    Get task by ID
 * @route   GET /api/v1/tasks/:id
 * @access  Private
 */
const getById = asyncHandler(async (req, res) => {
    const task = await getTaskById(req.params.id);

    if (!task) {
        res.status(404);
        throw new Error('Task not found');
    }

    res.json({
        success: true,
        data: task
    });
});

/**
 * @desc    Update task
 * @route   PUT /api/v1/tasks/:id
 * @access  Private
 */
const update = asyncHandler(async (req, res) => {
    let task = await getTaskById(req.params.id);

    if (!task) {
        res.status(404);
        throw new Error('Task not found');
    }

    task = await updateTask(req.params.id, req.body);

    res.json({
        success: true,
        data: task
    });
});

/**
 * @desc    Complete task
 * @route   PATCH /api/v1/tasks/:id/complete
 * @access  Private
 */
const complete = asyncHandler(async (req, res) => {
    let task = await getTaskById(req.params.id);

    if (!task) {
        res.status(404);
        throw new Error('Task not found');
    }

    task = await completeTask(req.params.id);

    res.json({
        success: true,
        data: task
    });
});

/**
 * @desc    Delete task
 * @route   DELETE /api/v1/tasks/:id
 * @access  Private
 */
const remove = asyncHandler(async (req, res) => {
    const task = await getTaskById(req.params.id);

    if (!task) {
        res.status(404);
        throw new Error('Task not found');
    }

    await deleteTask(req.params.id);

    res.json({
        success: true,
        message: 'Task deleted successfully'
    });
});

/**
 * @desc    Get task statistics
 * @route   GET /api/v1/tasks/stats
 * @access  Private
 */
const getStats = asyncHandler(async (req, res) => {
    const assigned_to = req.user.role === 'sales_rep' ? req.user.id : null;

    const stats = await getTaskStats(assigned_to);

    res.json({
        success: true,
        data: stats
    });
});

module.exports = {
    create,
    getAll,
    getKanban,
    getToday,
    getOverdue,
    getUpcoming,
    getById,
    update,
    complete,
    remove,
    getStats
};
