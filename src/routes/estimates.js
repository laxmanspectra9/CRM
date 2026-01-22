// src/routes/estimates.js
const express = require('express');
const router = express.Router();
const {
    protect,
    requireAdmin,
    requireManager
} = require('../middleware/auth');;
const estimateController = require('../controllers/estimateController');

router.use(protect);

router.get('/', estimateController.getAllEstimates);
router.post('/', estimateController.createEstimate);
router.get('/:id', estimateController.getEstimateById);
router.put('/:id', estimateController.updateEstimate);
router.delete('/:id', requireAdmin,
    requireManager, estimateController.deleteEstimate);
router.post('/:id/send', estimateController.sendEstimate);
router.post('/:id/convert', estimateController.convertToInvoice);

module.exports = router;
