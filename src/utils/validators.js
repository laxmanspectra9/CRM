// src/utils/validators.js
const Joi = require('joi');

// Define schemas for validation, if not using express-validator
const userSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
});

module.exports = { userSchema };