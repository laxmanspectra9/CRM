// src/controllers/settingsController.js
const { query } = require('../config/database');

/**
 * Get all settings for the current user or system-wide settings
 */
const getSettings = async (req, res) => {
    try {
        const userId = req.user.id;

        // Get user-specific settings and system settings
        const result = await query(`
      SELECT key, value, description
      FROM settings
      WHERE user_id = $1 OR user_id IS NULL
      ORDER BY key
    `, [userId]);

        // Transform to key-value object
        const settings = {};
        result.rows.forEach(row => {
            settings[row.key] = row.value;
        });

        res.json({
            success: true,
            settings
        });
    } catch (error) {
        console.error('Error fetching settings:', error);
        res.status(500).json({ success: false, message: 'Error fetching settings' });
    }
};

/**
 * Update settings
 */
const updateSettings = async (req, res) => {
    try {
        const userId = req.user.id;
        const settings = req.body;

        // Upsert each setting
        for (const [key, value] of Object.entries(settings)) {
            await query(`
        INSERT INTO settings (key, value, user_id)
        VALUES ($1, $2, $3)
        ON CONFLICT (key, user_id) 
        DO UPDATE SET value = $2, updated_at = CURRENT_TIMESTAMP
      `, [key, JSON.stringify(value), userId]);
        }

        res.json({
            success: true,
            message: 'Settings updated successfully'
        });
    } catch (error) {
        console.error('Error updating settings:', error);
        res.status(500).json({ success: false, message: 'Error updating settings' });
    }
};

/**
 * Get system settings (admin only)
 */
const getSystemSettings = async (req, res) => {
    try {
        const result = await query(`
      SELECT key, value, description
      FROM settings
      WHERE user_id IS NULL
      ORDER BY key
    `);

        const settings = {};
        result.rows.forEach(row => {
            settings[row.key] = row.value;
        });

        res.json({
            success: true,
            settings
        });
    } catch (error) {
        console.error('Error fetching system settings:', error);
        res.status(500).json({ success: false, message: 'Error fetching system settings' });
    }
};

/**
 * Update system settings (admin only)
 */
const updateSystemSettings = async (req, res) => {
    try {
        const settings = req.body;

        for (const [key, value] of Object.entries(settings)) {
            await query(`
        INSERT INTO settings (key, value, user_id)
        VALUES ($1, $2, NULL)
        ON CONFLICT (key, user_id) 
        DO UPDATE SET value = $2, updated_at = CURRENT_TIMESTAMP
      `, [key, JSON.stringify(value)]);
        }

        res.json({
            success: true,
            message: 'System settings updated successfully'
        });
    } catch (error) {
        console.error('Error updating system settings:', error);
        res.status(500).json({ success: false, message: 'Error updating system settings' });
    }
};

/**
 * Get a specific setting by key
 */
const getSetting = async (req, res) => {
    try {
        const { key } = req.params;
        const userId = req.user.id;

        const result = await query(`
      SELECT value FROM settings
      WHERE key = $1 AND (user_id = $2 OR user_id IS NULL)
      ORDER BY user_id NULLS LAST
      LIMIT 1
    `, [key, userId]);

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Setting not found' });
        }

        res.json({
            success: true,
            key,
            value: result.rows[0].value
        });
    } catch (error) {
        console.error('Error fetching setting:', error);
        res.status(500).json({ success: false, message: 'Error fetching setting' });
    }
};

module.exports = {
    getSettings,
    updateSettings,
    getSystemSettings,
    updateSystemSettings,
    getSetting
};
