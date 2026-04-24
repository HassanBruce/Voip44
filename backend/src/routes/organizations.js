const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/db');
const { authenticate, requireSuperAdmin, requireOrgAdmin } = require('../middleware/auth');

const router = express.Router();

// GET /api/organizations — super admin: all orgs
router.get('/', authenticate, requireSuperAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 20, search = '', status = '' } = req.query;
    const offset = (page - 1) * limit;
    let conditions = [];
    let params = [];
    let idx = 1;

    if (search) {
      conditions.push(`(o.name ILIKE $${idx} OR o.email ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }
    if (status) {
      conditions.push(`o.status = $${idx}`);
      params.push(status);
      idx++;
    }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const countResult = await db.query(`SELECT COUNT(*) FROM organizations o ${where}`, params);
    const total = parseInt(countResult.rows[0].count);

    params.push(limit, offset);
    const result = await db.query(
      `SELECT o.*, p.name as plan_name,
              (SELECT COUNT(*) FROM users u WHERE u.organization_id = o.id) as user_count
       FROM organizations o
       LEFT JOIN plans p ON o.plan_id = p.id
       ${where}
       ORDER BY o.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      params
    );

    res.json({ data: result.rows, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/organizations — super admin creates org
router.post('/', authenticate, requireSuperAdmin, [
  body('name').trim().notEmpty(),
  body('email').isEmail().normalizeEmail(),
  body('slug').trim().matches(/^[a-z0-9-]+$/),
  body('planId').isUUID(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { name, email, slug, phone, address, planId } = req.body;
  try {
    const plan = await db.query('SELECT * FROM plans WHERE id = $1 AND is_active = true', [planId]);
    if (!plan.rows.length) return res.status(400).json({ error: 'Invalid plan' });

    const p = plan.rows[0];
    const planExpiry = new Date();
    planExpiry.setMonth(planExpiry.getMonth() + 1);

    const result = await db.query(
      `INSERT INTO organizations (name, slug, email, phone, address, plan_id, plan_expires_at, max_extensions)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [name, slug, email, phone, address, planId, planExpiry, p.max_extensions]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Email or slug already exists' });
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/organizations/:id
router.get('/:id', authenticate, async (req, res) => {
  const { id } = req.params;
  // Org admin can only see their own org
  if (req.user.role !== 'super_admin' && req.user.organization_id !== id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  try {
    const result = await db.query(
      `SELECT o.*, p.name as plan_name, p.max_extensions as plan_max_extensions,
              p.max_concurrent_calls, p.price as plan_price,
              (SELECT COUNT(*) FROM users u WHERE u.organization_id = o.id) as user_count,
              (SELECT COUNT(*) FROM extensions e WHERE e.organization_id = o.id) as extension_count,
              (SELECT COUNT(*) FROM call_logs cl WHERE cl.organization_id = o.id AND cl.started_at > NOW() - INTERVAL '30 days') as calls_this_month
       FROM organizations o
       LEFT JOIN plans p ON o.plan_id = p.id
       WHERE o.id = $1`,
      [id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Organization not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/organizations/:id
router.patch('/:id', authenticate, requireOrgAdmin, [
  body('name').optional().trim().notEmpty(),
  body('phone').optional(),
  body('address').optional(),
], async (req, res) => {
  const { id } = req.params;
  if (req.user.role !== 'super_admin' && req.user.organization_id !== id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const fields = [];
  const values = [];
  let idx = 1;

  const allowed = ['name', 'phone', 'address'];
  if (req.user.role === 'super_admin') allowed.push('status', 'plan_id');

  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      fields.push(`${key} = $${idx}`);
      values.push(req.body[key]);
      idx++;
    }
  }
  if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

  values.push(id);
  try {
    const result = await db.query(
      `UPDATE organizations SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${idx} RETURNING *`,
      values
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/organizations/:id — super admin only
router.delete('/:id', authenticate, requireSuperAdmin, async (req, res) => {
  try {
    await db.query('DELETE FROM organizations WHERE id = $1', [req.params.id]);
    res.json({ message: 'Organization deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/organizations/:id/status — suspend/activate
router.patch('/:id/status', authenticate, requireSuperAdmin, async (req, res) => {
  const { status } = req.body;
  if (!['active', 'suspended', 'cancelled'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  try {
    const result = await db.query(
      'UPDATE organizations SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [status, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
