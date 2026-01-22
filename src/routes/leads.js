// src/routes/leads.js
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { leadValidation, uuidParam } = require('../middleware/validation');
const {
    create,
    getAll,
    getKanban,
    getById,
    update,
    changeStatus,
    convert,
    remove,
    getStats
} = require('../controllers/leadController');

// All routes require authentication
router.use(protect);

// Statistics route
router.get('/stats', getStats);

// Kanban view
router.get('/kanban', getKanban);

// CRUD routes
router.route('/')
    .get(getAll)
    .post(leadValidation, create);

router.route('/:id')
    .get(uuidParam, getById)
    .put(uuidParam, update)
    .delete(uuidParam, remove);

// Status and conversion
router.patch('/:id/status', uuidParam, changeStatus);
router.post('/:id/convert', uuidParam, convert);

module.exports = router;
