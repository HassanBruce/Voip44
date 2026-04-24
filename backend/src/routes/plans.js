const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/db');
const { authenticate, requireSuperAdmin } = require('../middleware/auth');

const router = express.Router();

// GET /api/plans — public (for signup) and authenticated
router.get('/', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM plans WHERE is_active = true ORDER BY price ASC'
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/plans/all — super admin sees all including inactive
router.get('/all', authenticate, requireSuperAdmin, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT p.*, (SELECT COUNT(*) FROM organizations o WHERE o.plan_id = p.id) as org_count
       FROM plans p ORDER BY p.price ASC`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/plans
router.post('/', authenticate, requireSuperAdmin, [
  body('name').trim().notEmpty(),
  body('price').isFloat({ min: 0 }),
  body('maxExtensions').isInt({ min: 1 }),
  body('maxConcurrentCalls').isInt({ min: 1 }),
  body('billingCycle').isIn(['monthly', 'yearly', 'one_time']),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { name, description, price, billingCycle, maxExtensions, maxConcurrentCalls, minutesIncluded, features } = req.body;
  try {
    const result = await db.query(
      `INSERT INTO plans (name, description, price, billing_cycle, max_extensions, max_concurrent_calls, minutes_included, features)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [name, description, price, billingCycle, maxExtensions, maxConcurrentCalls, minutesIncluded || 0, JSON.stringify(features || [])]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/plans/:id
router.patch('/:id', authenticate, requireSuperAdmin, async (req, res) => {
  const allowed = ['name', 'description', 'price', 'billing_cycle', 'max_extensions', 'max_concurrent_calls', 'minutes_included', 'features', 'is_active'];
  const bodyMap = {
    name: 'name', description: 'description', price: 'price',
    billingCycle: 'billing_cycle', maxExtensions: 'max_extensions',
    maxConcurrentCalls: 'max_concurrent_calls', minutesIncluded: 'minutes_included',
    features: 'features', isActive: 'is_active',
  };

  const fields = [];
  const values = [];
  let idx = 1;

  for (const [bodyKey, dbKey] of Object.entries(bodyMap)) {
    if (req.body[bodyKey] !== undefined) {
      fields.push(`${dbKey} = $${idx}`);
      const val = bodyKey === 'features' ? JSON.stringify(req.body[bodyKey]) : req.body[bodyKey];
      values.push(val);
      idx++;
    }
  }
  if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

  values.push(req.params.id);
  try {
    const result = await db.query(
      `UPDATE plans SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
      values
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/plans/:id
router.delete('/:id', authenticate, requireSuperAdmin, async (req, res) => {
  try {
    const inUse = await db.query('SELECT COUNT(*) FROM organizations WHERE plan_id = $1', [req.params.id]);
    if (parseInt(inUse.rows[0].count) > 0) {
      return res.status(409).json({ error: 'Plan is in use by organizations. Deactivate it instead.' });
    }
    await db.query('DELETE FROM plans WHERE id = $1', [req.params.id]);
    res.json({ message: 'Plan deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/plans/assign — assign plan to org
router.post('/assign', authenticate, requireSuperAdmin, [
  body('organizationId').isUUID(),
  body('planId').isUUID(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { organizationId, planId } = req.body;
  try {
    const plan = await db.query('SELECT * FROM plans WHERE id = $1', [planId]);
    if (!plan.rows.length) return res.status(404).json({ error: 'Plan not found' });

    const expiry = new Date();
    expiry.setMonth(expiry.getMonth() + (plan.rows[0].billing_cycle === 'yearly' ? 12 : 1));

    const result = await db.query(
      `UPDATE organizations SET plan_id = $1, plan_expires_at = $2, max_extensions = $3, updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [planId, expiry, plan.rows[0].max_extensions, organizationId]
    );

    // Create invoice
    await db.query(
      'INSERT INTO invoices (organization_id, plan_id, amount, status, due_date) VALUES ($1,$2,$3,$4,$5)',
      [organizationId, planId, plan.rows[0].price, 'pending', expiry]
    );

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
