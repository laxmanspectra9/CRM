// src/models/User.js
const { query, transaction } = require('../config/database');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

/**
 * Create a new user
 */
const createUser = async (userData) => {
  const { email, password, first_name, last_name, phone, role = 'sales_rep', manager_id } = userData;
  const password_hash = await bcrypt.hash(password, 12);

  const result = await query(
    `INSERT INTO users (email, password_hash, first_name, last_name, phone, role, manager_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, email, first_name, last_name, phone, role, is_active, created_at`,
    [email, password_hash, first_name, last_name, phone, role, manager_id]
  );
  return result.rows[0];
};

/**
 * Find user by email
 */
const getUserByEmail = async (email) => {
  const result = await query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
  return result.rows[0];
};

/**
 * Find user by ID
 */
const getUserById = async (id) => {
  const result = await query(
    `SELECT id, email, first_name, last_name, phone, avatar_url, role, manager_id, 
            is_active, email_verified, last_login, created_at, updated_at
     FROM users WHERE id = $1`,
    [id]
  );
  return result.rows[0];
};

/**
 * Get all users with optional filters
 */
const getAllUsers = async (filters = {}, pagination = {}) => {
  const { role, is_active, search, manager_id } = filters;
  const { page = 1, limit = 20 } = pagination;
  const offset = (page - 1) * limit;

  let queryStr = `
    SELECT u.id, u.email, u.first_name, u.last_name, u.phone, u.avatar_url, 
           u.role, u.is_active, u.last_login, u.created_at,
           m.first_name || ' ' || m.last_name as manager_name
    FROM users u
    LEFT JOIN users m ON u.manager_id = m.id
    WHERE 1=1
  `;
  const values = [];
  let paramCount = 0;

  if (role) {
    paramCount++;
    queryStr += ` AND u.role = $${paramCount}`;
    values.push(role);
  }

  if (is_active !== undefined) {
    paramCount++;
    queryStr += ` AND u.is_active = $${paramCount}`;
    values.push(is_active);
  }

  if (manager_id) {
    paramCount++;
    queryStr += ` AND u.manager_id = $${paramCount}`;
    values.push(manager_id);
  }

  if (search) {
    paramCount++;
    queryStr += ` AND (u.first_name ILIKE $${paramCount} OR u.last_name ILIKE $${paramCount} OR u.email ILIKE $${paramCount})`;
    values.push(`%${search}%`);
  }

  // Get total count
  const countResult = await query(
    `SELECT COUNT(*) FROM users u WHERE 1=1 ${values.length > 0 ? queryStr.split('WHERE 1=1')[1].split('ORDER BY')[0] : ''}`,
    values
  );
  const total = parseInt(countResult.rows[0].count);

  // Add pagination
  queryStr += ` ORDER BY u.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
  values.push(limit, offset);

  const result = await query(queryStr, values);

  return {
    users: result.rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  };
};

/**
 * Update user
 */
const updateUser = async (id, updates) => {
  const allowedFields = ['first_name', 'last_name', 'phone', 'avatar_url', 'role', 'manager_id', 'is_active', 'email_verified'];
  const filteredUpdates = {};

  for (const key of allowedFields) {
    if (updates[key] !== undefined) {
      filteredUpdates[key] = updates[key];
    }
  }

  if (Object.keys(filteredUpdates).length === 0) {
    return getUserById(id);
  }

  const fields = Object.keys(filteredUpdates).map((key, i) => `${key} = $${i + 2}`).join(', ');
  const values = [id, ...Object.values(filteredUpdates)];

  const result = await query(
    `UPDATE users SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1
     RETURNING id, email, first_name, last_name, phone, avatar_url, role, manager_id, is_active, email_verified, created_at, updated_at`,
    values
  );
  return result.rows[0];
};

/**
 * Update password
 */
const updatePassword = async (id, newPassword) => {
  const password_hash = await bcrypt.hash(newPassword, 12);
  await query(
    'UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
    [password_hash, id]
  );
};

/**
 * Compare password
 */
const comparePassword = async (plainPassword, hashedPassword) => {
  return bcrypt.compare(plainPassword, hashedPassword);
};

/**
 * Update last login
 */
const updateLastLogin = async (id) => {
  await query(
    'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1',
    [id]
  );
};

/**
 * Store refresh token
 */
const storeRefreshToken = async (id, refreshToken) => {
  await query(
    'UPDATE users SET refresh_token = $1 WHERE id = $2',
    [refreshToken, id]
  );
};

/**
 * Clear refresh token
 */
const clearRefreshToken = async (id) => {
  await query(
    'UPDATE users SET refresh_token = NULL WHERE id = $1',
    [id]
  );
};

/**
 * Set password reset token
 */
const setPasswordResetToken = async (email, token, expires) => {
  const result = await query(
    `UPDATE users SET password_reset_token = $1, password_reset_expires = $2 
     WHERE email = $3 RETURNING id`,
    [token, expires, email]
  );
  return result.rows[0];
};

/**
 * Get user by password reset token
 */
const getUserByResetToken = async (token) => {
  const result = await query(
    `SELECT * FROM users 
     WHERE password_reset_token = $1 AND password_reset_expires > CURRENT_TIMESTAMP`,
    [token]
  );
  return result.rows[0];
};

/**
 * Clear password reset token
 */
const clearPasswordResetToken = async (id) => {
  await query(
    'UPDATE users SET password_reset_token = NULL, password_reset_expires = NULL WHERE id = $1',
    [id]
  );
};

/**
 * Delete user
 */
const deleteUser = async (id) => {
  await query('DELETE FROM users WHERE id = $1', [id]);
};

/**
 * Get team members (users under a manager)
 */
const getTeamMembers = async (managerId) => {
  const result = await query(
    `SELECT id, email, first_name, last_name, phone, role, is_active, last_login, created_at
     FROM users WHERE manager_id = $1 ORDER BY first_name`,
    [managerId]
  );
  return result.rows;
};

/**
 * Generate JWT tokens
 */
const generateTokens = (userId) => {
  const accessToken = jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '1d' }
  );

  const refreshToken = jwt.sign(
    { id: userId },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRE || '30d' }
  );

  return { accessToken, refreshToken };
};

/**
 * Verify refresh token
 */
const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
  } catch (error) {
    return null;
  }
};

module.exports = {
  createUser,
  getUserByEmail,
  getUserById,
  getAllUsers,
  updateUser,
  updatePassword,
  comparePassword,
  updateLastLogin,
  storeRefreshToken,
  clearRefreshToken,
  setPasswordResetToken,
  getUserByResetToken,
  clearPasswordResetToken,
  deleteUser,
  getTeamMembers,
  generateTokens,
  verifyRefreshToken
};