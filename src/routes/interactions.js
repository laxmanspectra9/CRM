// src/routes/interactions.js
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { interactionValidation, uuidParam } = require('../middleware/validation');
const {
    create,
    getAll,
    getTimeline,
    getRecent,
    getById,
    update,
    remove,
    getStats
} = require('../controllers/interactionController');

// All routes require authentication
router.use(protect);

// Statistics and special views
router.get('/stats', getStats);
router.get('/recent', getRecent);
router.get('/timeline/:entityType/:entityId', getTimeline);

// CRUD routes
router.route('/')
    .get(getAll)
    .post(interactionValidation, create);

router.route('/:id')
    .get(uuidParam, getById)
    .put(uuidParam, update)
    .delete(uuidParam, remove);

module.exports = router;
