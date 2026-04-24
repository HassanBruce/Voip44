const express = require('express');
const db = require('../config/db');
const { authenticate, requireSuperAdmin, requireOrgAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  try {
    let query, params = [];
    if (req.user.role === 'super_admin') {
      query = `SELECT d.*, o.name as org_name FROM did_numbers d LEFT JOIN organizations o ON d.organization_id = o.id ORDER BY d.created_at DESC`;
    } else {
      query = `SELECT * FROM did_numbers WHERE organization_id = $1 ORDER BY created_at DESC`;
      params = [req.user.organization_id];
    }
    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/', authenticate, requireSuperAdmin, async (req, res) => {
  const { number, countryCode, provider, monthlyCost } = req.body;
  try {
    const result = await db.query(
      'INSERT INTO did_numbers (number, country_code, provider, monthly_cost) VALUES ($1,$2,$3,$4) RETURNING *',
      [number, countryCode, provider, monthlyCost || 0]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Number already exists' });
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/:id/assign', authenticate, requireSuperAdmin, async (req, res) => {
  const { organizationId } = req.body;
  try {
    const result = await db.query(
      `UPDATE did_numbers SET organization_id = $1, status = 'assigned', assigned_at = NOW()
       WHERE id = $2 AND status = 'available' RETURNING *`,
      [organizationId, req.params.id]
    );
    if (!result.rows.length) return res.status(409).json({ error: 'Number not available' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/:id/release', authenticate, requireSuperAdmin, async (req, res) => {
  try {
    const result = await db.query(
      `UPDATE did_numbers SET organization_id = NULL, status = 'available', assigned_at = NULL
       WHERE id = $1 RETURNING *`,
      [req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
