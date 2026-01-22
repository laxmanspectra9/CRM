// src/routes/subscriptions.js
const express = require('express');
const router = express.Router();
const {
    protect,
} = require('../middleware/auth');
const subscriptionController = require('../controllers/subscriptionController');

router.use(protect);

router.get('/stats', subscriptionController.getSubscriptionStats);
router.get('/due', subscriptionController.getDueSubscriptions);
router.get('/', subscriptionController.getAllSubscriptions);
router.post('/', subscriptionController.createSubscription);
router.get('/:id', subscriptionController.getSubscriptionById);
router.put('/:id', subscriptionController.updateSubscription);
router.post('/:id/cancel', subscriptionController.cancelSubscription);
router.post('/:id/pause', subscriptionController.pauseSubscription);
router.post('/:id/resume', subscriptionController.resumeSubscription);

module.exports = router;
