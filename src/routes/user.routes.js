// backend/src/routes/user.routes.js
const express = require('express');
const router = express.Router();
const pool = require('../db');

router.get('/users', async (req, res) => {
  const users = await pool.query('SELECT * FROM users');
  res.json(users.rows);
});

router.post('/users', async (req, res) => {
  const { name, email } = req.body;
  await pool.query(
    'INSERT INTO users(name, email) VALUES($1, $2)',
    [name, email]
  );
  res.json({ message: 'User added' });
});

module.exports = router;
