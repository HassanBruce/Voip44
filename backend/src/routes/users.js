const express = require('express');
const bcrypt = require('bcryptjs');
const { body, validationResult } = require('express-validator');
const db = require('../config/db');
const { authenticate, requireOrgAdmin, requireSuperAdmin } = require('../middleware/auth');

const router = express.Router();

// GET /api/users — list users (scoped by org)
router.get('/', authenticate, requireOrgAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 20, search = '' } = req.query;
    const offset = (page - 1) * limit;
    let orgFilter = '';
    let params = [];
    let idx = 1;

    if (req.user.role !== 'super_admin') {
      orgFilter = `AND u.organization_id = $${idx}`;
      params.push(req.user.organization_id);
      idx++;
    }

    if (search) {
      params.push(`%${search}%`);
      orgFilter += ` AND (u.first_name ILIKE $${idx} OR u.last_name ILIKE $${idx} OR u.email ILIKE $${idx})`;
      idx++;
    }

    params.push(limit, offset);
    const result = await db.query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.status, u.last_login, u.created_at,
              e.extension_number, o.name as org_name
       FROM users u
       LEFT JOIN extensions e ON u.extension_id = e.id
       LEFT JOIN organizations o ON u.organization_id = o.id
       WHERE u.role != 'super_admin' ${orgFilter}
       ORDER BY u.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      params
    );

    const countResult = await db.query(
      `SELECT COUNT(*) FROM users u WHERE u.role != 'super_admin' ${orgFilter}`,
      params.slice(0, -2)
    );

    res.json({
      data: result.rows,
      total: parseInt(countResult.rows[0].count),
      page: parseInt(page),
      limit: parseInt(limit),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/users
router.post('/', authenticate, requireOrgAdmin, [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }),
  body('firstName').trim().notEmpty(),
  body('lastName').trim().notEmpty(),
  body('role').isIn(['org_admin', 'supervisor', 'agent']),
  body('organizationId').optional().isUUID(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  let { email, password, firstName, lastName, role, organizationId } = req.body;

  if (req.user.role !== 'super_admin') {
    organizationId = req.user.organization_id;
    if (role === 'org_admin') role = 'org_admin';
  }

  try {
    // Check org extension limit
    if (organizationId) {
      const orgResult = await db.query(
        'SELECT max_extensions, current_extensions FROM organizations WHERE id = $1',
        [organizationId]
      );
      if (!orgResult.rows.length) return res.status(404).json({ error: 'Organization not found' });
    }

    const hashed = await bcrypt.hash(password, 12);
    const result = await db.query(
      `INSERT INTO users (email, password, first_name, last_name, role, organization_id)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, email, first_name, last_name, role, status, created_at`,
      [email, hashed, firstName, lastName, role, organizationId || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Email already exists' });
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/users/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.status, u.last_login, u.created_at,
              u.organization_id, e.extension_number, e.sip_username, o.name as org_name
       FROM users u
       LEFT JOIN extensions e ON u.extension_id = e.id
       LEFT JOIN organizations o ON u.organization_id = o.id
       WHERE u.id = $1`,
      [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'User not found' });

    const user = result.rows[0];
    if (req.user.role !== 'super_admin' &&
        req.user.organization_id !== user.organization_id &&
        req.user.id !== user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/users/:id
router.patch('/:id', authenticate, requireOrgAdmin, async (req, res) => {
  const fields = [];
  const values = [];
  let idx = 1;
  const allowed = ['first_name', 'last_name', 'status', 'role'];
  const bodyMap = { firstName: 'first_name', lastName: 'last_name', status: 'status', role: 'role' };

  for (const [bodyKey, dbKey] of Object.entries(bodyMap)) {
    if (req.body[bodyKey] !== undefined) {
      fields.push(`${dbKey} = $${idx}`);
      values.push(req.body[bodyKey]);
      idx++;
    }
  }
  if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

  values.push(req.params.id);
  try {
    const result = await db.query(
      `UPDATE users SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${idx} RETURNING id, email, first_name, last_name, role, status`,
      values
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/users/:id
router.delete('/:id', authenticate, requireOrgAdmin, async (req, res) => {
  try {
    await db.query('DELETE FROM users WHERE id = $1', [req.params.id]);
    res.json({ message: 'User deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/users/:id/reset-password
router.post('/:id/reset-password', authenticate, requireOrgAdmin, [
  body('newPassword').isLength({ min: 8 }),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  try {
    const hashed = await bcrypt.hash(req.body.newPassword, 12);
    await db.query('UPDATE users SET password = $1 WHERE id = $2', [hashed, req.params.id]);
    res.json({ message: 'Password reset successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
