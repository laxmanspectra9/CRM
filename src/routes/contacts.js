// src/routes/contacts.js
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { contactValidation, uuidParam } = require('../middleware/validation');
const {
    create,
    getAll,
    getById,
    update,
    remove,
    getStats
} = require('../controllers/contactController');

// All routes require authentication
router.use(protect);

// Statistics
router.get('/stats', getStats);

// CRUD routes
router.route('/')
    .get(getAll)
    .post(contactValidation, create);

router.route('/:id')
    .get(uuidParam, getById)
    .put(uuidParam, update)
    .delete(uuidParam, remove);

module.exports = router;
