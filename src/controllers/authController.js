// src/controllers/authController.js
const asyncHandler = require('express-async-handler');
const crypto = require('crypto');
const {
  createUser,
  getUserByEmail,
  getUserById,
  comparePassword,
  updateLastLogin,
  storeRefreshToken,
  clearRefreshToken,
  generateTokens,
  verifyRefreshToken,
  setPasswordResetToken,
  getUserByResetToken,
  updatePassword,
  clearPasswordResetToken
} = require('../models/User');
const { sendEmail } = require('../utils/email');

/**
 * @desc    Register a new user
 * @route   POST /api/v1/auth/register
 * @access  Public
 */
const register = asyncHandler(async (req, res) => {
  const { email, password, first_name, last_name, phone, role } = req.body;

  // Check if user exists
  const existingUser = await getUserByEmail(email);
  if (existingUser) {
    res.status(400);
    throw new Error('User with this email already exists');
  }

  // Validate password
  if (!password || password.length < 6) {
    res.status(400);
    throw new Error('Password must be at least 6 characters');
  }

  // Create user (only allow sales_rep role for self-registration)
  const user = await createUser({
    email: email.toLowerCase(),
    password,
    first_name,
    last_name,
    phone,
    role: 'sales_rep' // Force sales_rep for self-registration
  });

  // Generate tokens
  const { accessToken, refreshToken } = generateTokens(user.id);
  await storeRefreshToken(user.id, refreshToken);

  res.status(201).json({
    success: true,
    data: {
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        role: user.role
      },
      accessToken,
      refreshToken
    }
  });
});

/**
 * @desc    Login user
 * @route   POST /api/v1/auth/login
 * @access  Public
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400);
    throw new Error('Please provide email and password');
  }

  // Find user
  const user = await getUserByEmail(email.toLowerCase());
  if (!user) {
    res.status(401);
    throw new Error('Invalid credentials');
  }

  // Check if user is active
  if (!user.is_active) {
    res.status(401);
    throw new Error('Account is deactivated. Please contact administrator.');
  }

  // Verify password
  const isMatch = await comparePassword(password, user.password_hash);
  if (!isMatch) {
    res.status(401);
    throw new Error('Invalid credentials');
  }

  // Update last login
  await updateLastLogin(user.id);

  // Generate tokens
  const { accessToken, refreshToken } = generateTokens(user.id);
  await storeRefreshToken(user.id, refreshToken);

  res.json({
    success: true,
    data: {
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        phone: user.phone,
        avatar_url: user.avatar_url,
        role: user.role
      },
      accessToken,
      refreshToken
    }
  });
});

/**
 * @desc    Refresh access token
 * @route   POST /api/v1/auth/refresh
 * @access  Public
 */
const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken: token } = req.body;

  if (!token) {
    res.status(400);
    throw new Error('Refresh token is required');
  }

  // Verify refresh token
  const decoded = verifyRefreshToken(token);
  if (!decoded) {
    res.status(401);
    throw new Error('Invalid or expired refresh token');
  }

  // Get user
  const user = await getUserById(decoded.id);
  if (!user || user.refresh_token !== token) {
    res.status(401);
    throw new Error('Invalid refresh token');
  }

  if (!user.is_active) {
    res.status(401);
    throw new Error('Account is deactivated');
  }

  // Generate new tokens
  const { accessToken, refreshToken: newRefreshToken } = generateTokens(user.id);
  await storeRefreshToken(user.id, newRefreshToken);

  res.json({
    success: true,
    data: {
      accessToken,
      refreshToken: newRefreshToken
    }
  });
});

/**
 * @desc    Logout user
 * @route   POST /api/v1/auth/logout
 * @access  Private
 */
const logout = asyncHandler(async (req, res) => {
  await clearRefreshToken(req.user.id);

  res.json({
    success: true,
    message: 'Logged out successfully'
  });
});

/**
 * @desc    Get current user profile
 * @route   GET /api/v1/auth/me
 * @access  Private
 */
const getMe = asyncHandler(async (req, res) => {
  const user = await getUserById(req.user.id);

  res.json({
    success: true,
    data: user
  });
});

/**
 * @desc    Forgot password - send reset email
 * @route   POST /api/v1/auth/forgot-password
 * @access  Public
 */
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const user = await getUserByEmail(email.toLowerCase());
  if (!user) {
    // Don't reveal if email exists
    res.json({
      success: true,
      message: 'If an account exists with this email, a reset link has been sent'
    });
    return;
  }

  // Generate reset token
  const resetToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');
  const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await setPasswordResetToken(email.toLowerCase(), hashedToken, expires);

  // Send email
  const resetUrl = `${process.env.CORS_ORIGIN}/reset-password/${resetToken}`;

  try {
    await sendEmail({
      to: email,
      subject: 'Password Reset Request',
      html: `
        <h2>Password Reset</h2>
        <p>You requested a password reset. Click the link below to reset your password:</p>
        <p><a href="${resetUrl}">${resetUrl}</a></p>
        <p>This link will expire in 1 hour.</p>
        <p>If you didn't request this, please ignore this email.</p>
      `
    });
  } catch (error) {
    console.error('Failed to send password reset email:', error);
  }

  res.json({
    success: true,
    message: 'If an account exists with this email, a reset link has been sent'
  });
});

/**
 * @desc    Reset password
 * @route   POST /api/v1/auth/reset-password/:token
 * @access  Public
 */
const resetPassword = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;

  if (!password || password.length < 6) {
    res.status(400);
    throw new Error('Password must be at least 6 characters');
  }

  // Hash the token from URL
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  // Find user with valid token
  const user = await getUserByResetToken(hashedToken);
  if (!user) {
    res.status(400);
    throw new Error('Invalid or expired reset token');
  }

  // Update password
  await updatePassword(user.id, password);
  await clearPasswordResetToken(user.id);

  res.json({
    success: true,
    message: 'Password reset successful. You can now login with your new password.'
  });
});

/**
 * @desc    Update password (when logged in)
 * @route   PUT /api/v1/auth/update-password
 * @access  Private
 */
const updateMyPassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  // Get user with password
  const user = await getUserByEmail(req.user.email);

  // Verify current password
  const isMatch = await comparePassword(currentPassword, user.password_hash);
  if (!isMatch) {
    res.status(400);
    throw new Error('Current password is incorrect');
  }

  if (!newPassword || newPassword.length < 6) {
    res.status(400);
    throw new Error('New password must be at least 6 characters');
  }

  // Update password
  await updatePassword(user.id, newPassword);

  // Generate new tokens
  const { accessToken, refreshToken } = generateTokens(user.id);
  await storeRefreshToken(user.id, refreshToken);

  res.json({
    success: true,
    message: 'Password updated successfully',
    data: { accessToken, refreshToken }
  });
});

module.exports = {
  register,
  login,
  refreshToken,
  logout,
  getMe,
  forgotPassword,
  resetPassword,
  updateMyPassword
};