// src/middleware/validation.js
const { body, param, query, validationResult } = require('express-validator');

/**
 * Middleware to check validation results
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array().map(e => ({ field: e.path, message: e.msg }))
    });
  }
  next();
};

// Auth validations
const registerValidation = [
  body('email').isEmail().withMessage('Please provide a valid email').normalizeEmail(),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('first_name').notEmpty().trim().withMessage('First name is required'),
  body('last_name').notEmpty().trim().withMessage('Last name is required'),
  validate
];

const loginValidation = [
  body('email').isEmail().withMessage('Please provide a valid email').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
  validate
];

// Lead validations
const leadValidation = [
  body('first_name').notEmpty().trim().withMessage('First name is required'),
  body('last_name').notEmpty().trim().withMessage('Last name is required'),
  body('email').optional().isEmail().withMessage('Please provide a valid email'),
  body('source').optional().isIn(['website', 'referral', 'social_media', 'cold_call', 'email_campaign', 'trade_show', 'advertisement', 'other'])
    .withMessage('Invalid lead source'),
  body('status').optional().isIn(['new', 'contacted', 'qualified', 'unqualified', 'converted'])
    .withMessage('Invalid lead status'),
  validate
];

// Deal validations
const dealValidation = [
  body('name').notEmpty().trim().withMessage('Deal name is required'),
  body('amount').optional().isNumeric().withMessage('Amount must be a number'),
  body('stage').optional().isIn(['qualification', 'proposal', 'negotiation', 'closed_won', 'closed_lost'])
    .withMessage('Invalid deal stage'),
  body('probability').optional().isInt({ min: 0, max: 100 }).withMessage('Probability must be between 0 and 100'),
  validate
];

// Contact validations
const contactValidation = [
  body('first_name').notEmpty().trim().withMessage('First name is required'),
  body('last_name').notEmpty().trim().withMessage('Last name is required'),
  body('email').optional().isEmail().withMessage('Please provide a valid email'),
  body('status').optional().isIn(['active', 'inactive']).withMessage('Invalid status'),
  validate
];

// Company validations
const companyValidation = [
  body('name').notEmpty().trim().withMessage('Company name is required'),
  body('email').optional().isEmail().withMessage('Please provide a valid email'),
  body('website').optional().isURL().withMessage('Please provide a valid URL'),
  body('status').optional().isIn(['active', 'inactive', 'prospect', 'customer', 'churned'])
    .withMessage('Invalid status'),
  body('size').optional().isIn(['1-10', '11-50', '51-200', '201-1000', '1000+'])
    .withMessage('Invalid company size'),
  validate
];

// Task validations
const taskValidation = [
  body('title').notEmpty().trim().withMessage('Task title is required'),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Invalid priority'),
  body('status').optional().isIn(['pending', 'in_progress', 'completed', 'cancelled']).withMessage('Invalid status'),
  body('entity_type').optional().isIn(['lead', 'contact', 'company', 'deal']).withMessage('Invalid entity type'),
  validate
];

// Interaction validations
const interactionValidation = [
  body('type').isIn(['call', 'email', 'meeting', 'note', 'task']).withMessage('Invalid interaction type'),
  body('entity_type').isIn(['lead', 'contact', 'company', 'deal']).withMessage('Invalid entity type'),
  body('entity_id').isUUID().withMessage('Invalid entity ID'),
  validate
];

// UUID param validation
const uuidParam = [
  param('id').isUUID().withMessage('Invalid ID format'),
  validate
];

// Pagination validation
const paginationQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  validate
];

module.exports = {
  validate,
  registerValidation,
  loginValidation,
  leadValidation,
  dealValidation,
  contactValidation,
  companyValidation,
  taskValidation,
  interactionValidation,
  uuidParam,
  paginationQuery
};