// src/controllers/subscriptionController.js
const Subscription = require('../models/Subscription');

const createSubscription = async (req, res) => {
    try {
        const subscription = await Subscription.createSubscription({ ...req.body, created_by: req.user.id });
        res.status(201).json({ success: true, subscription });
    } catch (error) {
        console.error('Error creating subscription:', error);
        res.status(500).json({ success: false, message: 'Error creating subscription' });
    }
};

const getAllSubscriptions = async (req, res) => {
    try {
        const filters = { status: req.query.status, customer_id: req.query.customer_id, billing_cycle: req.query.billing_cycle };
        const pagination = { page: parseInt(req.query.page) || 1, limit: parseInt(req.query.limit) || 20 };
        const result = await Subscription.getAllSubscriptions(filters, pagination);
        res.json({ success: true, ...result });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error fetching subscriptions' });
    }
};

const getSubscriptionById = async (req, res) => {
    try {
        const subscription = await Subscription.getSubscriptionById(req.params.id);
        if (!subscription) return res.status(404).json({ success: false, message: 'Subscription not found' });
        res.json({ success: true, subscription });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error fetching subscription' });
    }
};

const updateSubscription = async (req, res) => {
    try {
        const subscription = await Subscription.updateSubscription(req.params.id, req.body);
        res.json({ success: true, subscription });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error updating subscription' });
    }
};

const cancelSubscription = async (req, res) => {
    try {
        const subscription = await Subscription.cancelSubscription(req.params.id);
        res.json({ success: true, message: 'Subscription cancelled', subscription });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error cancelling subscription' });
    }
};

const pauseSubscription = async (req, res) => {
    try {
        const subscription = await Subscription.pauseSubscription(req.params.id);
        res.json({ success: true, message: 'Subscription paused', subscription });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error pausing subscription' });
    }
};

const resumeSubscription = async (req, res) => {
    try {
        const subscription = await Subscription.resumeSubscription(req.params.id);
        res.json({ success: true, message: 'Subscription resumed', subscription });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error resuming subscription' });
    }
};

const getSubscriptionStats = async (req, res) => {
    try {
        const stats = await Subscription.getSubscriptionStats();
        res.json({ success: true, stats });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error fetching stats' });
    }
};

const getDueSubscriptions = async (req, res) => {
    try {
        const subscriptions = await Subscription.getDueSubscriptions();
        res.json({ success: true, subscriptions });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error fetching due subscriptions' });
    }
};

module.exports = {
    createSubscription, getAllSubscriptions, getSubscriptionById, updateSubscription,
    cancelSubscription, pauseSubscription, resumeSubscription, getSubscriptionStats, getDueSubscriptions
};
