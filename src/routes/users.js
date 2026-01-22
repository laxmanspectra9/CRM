// src/routes/users.js
const express = require('express');
const router = express.Router();
const { protect, requireAdmin, requireManager } = require('../middleware/auth');
const { uuidParam } = require('../middleware/validation');
const {
    create,
    getAll,
    getById,
    update,
    remove,
    getTeam
} = require('../controllers/userController');

// All routes require authentication
router.use(protect);

// Team route (manager/admin only)
router.get('/team', requireManager, getTeam);

// Admin-only routes
router.post('/', requireAdmin, create);

// Manager or admin can list users
router.get('/', requireManager, getAll);

// Get/Update user
router.get('/:id', uuidParam, getById);
router.put('/:id', uuidParam, update);

// Admin-only delete
router.delete('/:id', requireAdmin, uuidParam, remove);

module.exports = router;