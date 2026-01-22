// src/routes/tasks.js
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { taskValidation, uuidParam } = require('../middleware/validation');
const {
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
} = require('../controllers/taskController');

// All routes require authentication
router.use(protect);

// Statistics and special views
router.get('/stats', getStats);
router.get('/kanban', getKanban);
router.get('/today', getToday);
router.get('/overdue', getOverdue);
router.get('/upcoming', getUpcoming);

// CRUD routes
router.route('/')
    .get(getAll)
    .post(taskValidation, create);

router.route('/:id')
    .get(uuidParam, getById)
    .put(uuidParam, update)
    .delete(uuidParam, remove);

// Complete task
router.patch('/:id/complete', uuidParam, complete);

module.exports = router;
