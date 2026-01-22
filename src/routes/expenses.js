// src/routes/expenses.js
const express = require('express');
const router = express.Router();
const {
    protect,
    requireAdmin,
    requireManager
} = require('../middleware/auth');
const expenseController = require('../controllers/expenseController');

router.use(protect);

router.get('/stats', expenseController.getExpenseStats);
router.get('/categories', expenseController.getCategories);
router.get('/', expenseController.getAllExpenses);
router.post('/', expenseController.createExpense);
router.get('/:id', expenseController.getExpenseById);
router.put('/:id', expenseController.updateExpense);
router.delete('/:id',
    requireManager, expenseController.deleteExpense);

module.exports = router;
