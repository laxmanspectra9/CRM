// src/controllers/userController.js
const asyncHandler = require('express-async-handler');
const {
  createUser,
  getUserById,
  getAllUsers,
  updateUser,
  deleteUser,
  getTeamMembers
} = require('../models/User');

/**
 * @desc    Create a new user (admin only)
 * @route   POST /api/v1/users
 * @access  Private/Admin
 */
const create = asyncHandler(async (req, res) => {
  const { email, password, first_name, last_name, phone, role, manager_id } = req.body;

  const user = await createUser({
    email: email.toLowerCase(),
    password,
    first_name,
    last_name,
    phone,
    role,
    manager_id
  });

  res.status(201).json({
    success: true,
    data: user
  });
});

/**
 * @desc    Get all users
 * @route   GET /api/v1/users
 * @access  Private/Admin/Manager
 */
const getAll = asyncHandler(async (req, res) => {
  const { role, is_active, search, page, limit } = req.query;

  // Managers can only see their team
  const manager_id = req.user.role === 'manager' ? req.user.id : req.query.manager_id;

  const filters = { role, is_active: is_active === 'true' ? true : is_active === 'false' ? false : undefined, search, manager_id };
  const pagination = { page: parseInt(page) || 1, limit: parseInt(limit) || 20 };

  const result = await getAllUsers(filters, pagination);

  res.json({
    success: true,
    ...result
  });
});

/**
 * @desc    Get user by ID
 * @route   GET /api/v1/users/:id
 * @access  Private
 */
const getById = asyncHandler(async (req, res) => {
  const user = await getUserById(req.params.id);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Get team if manager
  let team = [];
  if (user.role === 'manager') {
    team = await getTeamMembers(user.id);
  }

  res.json({
    success: true,
    data: {
      ...user,
      team
    }
  });
});

/**
 * @desc    Update user
 * @route   PUT /api/v1/users/:id
 * @access  Private/Admin
 */
const update = asyncHandler(async (req, res) => {
  let user = await getUserById(req.params.id);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Regular users can only update their own profile
  if (req.user.role !== 'admin' && req.user.id !== req.params.id) {
    res.status(403);
    throw new Error('Not authorized');
  }

  // Non-admins can't change role
  if (req.user.role !== 'admin' && req.body.role) {
    delete req.body.role;
  }

  user = await updateUser(req.params.id, req.body);

  res.json({
    success: true,
    data: user
  });
});

/**
 * @desc    Delete user (soft delete - deactivate)
 * @route   DELETE /api/v1/users/:id
 * @access  Private/Admin
 */
const remove = asyncHandler(async (req, res) => {
  const user = await getUserById(req.params.id);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Can't delete yourself
  if (user.id === req.user.id) {
    res.status(400);
    throw new Error('Cannot delete your own account');
  }

  // Soft delete - set is_active to false
  await updateUser(req.params.id, { is_active: false });

  res.json({
    success: true,
    message: 'User deactivated successfully'
  });
});

/**
 * @desc    Get my team members
 * @route   GET /api/v1/users/team
 * @access  Private/Manager
 */
const getTeam = asyncHandler(async (req, res) => {
  if (req.user.role !== 'manager' && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized');
  }

  const team = await getTeamMembers(req.user.id);

  res.json({
    success: true,
    data: team
  });
});

module.exports = {
  create,
  getAll,
  getById,
  update,
  remove,
  getTeam
};