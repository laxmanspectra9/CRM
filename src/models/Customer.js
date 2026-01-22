// src/models/Customer.js
const { query } = require('../config/database');

const createCustomer = async (customerData) => {
  const { company_name, first_name, last_name, email, phone, assigned_to, created_by } = customerData;
  const result = await query(
    'INSERT INTO customers (company_name, first_name, last_name, email, phone, assigned_to, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
    [company_name, first_name, last_name, email, phone, assigned_to, created_by]
  );
  return result.rows[0];
};

const getCustomerById = async (id) => {
  const result = await query('SELECT * FROM customers WHERE id = $1', [id]);
  return result.rows[0];
};

const getAllCustomers = async (filters = {}) => {
  let queryStr = 'SELECT * FROM customers';
  const values = [];
  if (Object.keys(filters).length) {
    queryStr += ' WHERE ';
    Object.entries(filters).forEach(([key, value], i) => {
      queryStr += `${key} = $${i+1} AND `;
      values.push(value);
    });
    queryStr = queryStr.slice(0, -5);
  }
  const result = await query(queryStr, values);
  return result.rows;
};

const updateCustomer = async (id, updates) => {
  const fields = Object.keys(updates).map((key, i) => `${key} = $${i+2}`).join(', ');
  const values = [id, ...Object.values(updates)];
  const result = await query(`UPDATE customers SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`, values);
  return result.rows[0];
};

const deleteCustomer = async (id) => {
  await query('DELETE FROM customers WHERE id = $1', [id]);
};

// Similar for other models

module.exports = { createCustomer, getCustomerById, getAllCustomers, updateCustomer, deleteCustomer };