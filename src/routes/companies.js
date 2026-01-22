// src/routes/companies.js
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { companyValidation, uuidParam } = require('../middleware/validation');
const {
    create,
    getAll,
    getById,
    update,
    remove,
    industries,
    getStats
} = require('../controllers/companyController');

// All routes require authentication
router.use(protect);

// Statistics and lookups
router.get('/stats', getStats);
router.get('/industries', industries);

// CRUD routes
router.route('/')
    .get(getAll)
    .post(companyValidation, create);

router.route('/:id')
    .get(uuidParam, getById)
    .put(uuidParam, update)
    .delete(uuidParam, remove);

module.exports = router;
