// src/routes/deals.js
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { dealValidation, uuidParam } = require('../middleware/validation');
const {
    create,
    getAll,
    getPipeline,
    getClosingSoon,
    getById,
    update,
    changeStage,
    addProduct,
    removeProduct,
    remove,
    getStats
} = require('../controllers/dealController');

// All routes require authentication
router.use(protect);

// Statistics and special views
router.get('/stats', getStats);
router.get('/pipeline', getPipeline);
router.get('/closing-soon', getClosingSoon);

// CRUD routes
router.route('/')
    .get(getAll)
    .post(dealValidation, create);

router.route('/:id')
    .get(uuidParam, getById)
    .put(uuidParam, update)
    .delete(uuidParam, remove);

// Stage update
router.patch('/:id/stage', uuidParam, changeStage);

// Products
router.post('/:id/products', uuidParam, addProduct);
router.delete('/:id/products/:productId', removeProduct);

module.exports = router;
