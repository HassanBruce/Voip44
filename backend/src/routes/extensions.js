const express = require('express');
const { body, validationResult } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/db');
const { authenticate, requireOrgAdmin } = require('../middleware/auth');

const router = express.Router();

function generateSIPPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
  return Array.from({ length: 16 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

// GET /api/extensions
router.get('/', authenticate, async (req, res) => {
  try {
    let orgId = req.user.organization_id;
    if (req.user.role === 'super_admin' && req.query.orgId) {
      orgId = req.query.orgId;
    }

    const result = await db.query(
      `SELECT e.*, u.first_name, u.last_name, u.email as user_email
       FROM extensions e
       LEFT JOIN users u ON e.assigned_user_id = u.id
       WHERE e.organization_id = $1
       ORDER BY e.extension_number ASC`,
      [orgId]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/extensions
router.post('/', authenticate, requireOrgAdmin, [
  body('extensionNumber').matches(/^\d{3,6}$/),
  body('displayName').optional().trim(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const orgId = req.user.organization_id || req.body.organizationId;
  const { extensionNumber, displayName, assignedUserId } = req.body;

  try {
    // Check org extension limit
    const org = await db.query(
      'SELECT max_extensions, current_extensions FROM organizations WHERE id = $1',
      [orgId]
    );
    if (!org.rows.length) return res.status(404).json({ error: 'Organization not found' });
    if (org.rows[0].current_extensions >= org.rows[0].max_extensions) {
      return res.status(429).json({ error: `Extension limit reached (max ${org.rows[0].max_extensions})` });
    }

    const sipUsername = `${orgId.split('-')[0]}_${extensionNumber}`;
    const sipPassword = generateSIPPassword();

    const result = await db.query(
      `INSERT INTO extensions (organization_id, extension_number, sip_username, sip_password, display_name, assigned_user_id)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [orgId, extensionNumber, sipUsername, sipPassword, displayName || `Extension ${extensionNumber}`, assignedUserId || null]
    );

    // Update org extension count
    await db.query(
      'UPDATE organizations SET current_extensions = current_extensions + 1 WHERE id = $1',
      [orgId]
    );

    // Link extension to user if assigned
    if (assignedUserId) {
      await db.query('UPDATE users SET extension_id = $1 WHERE id = $2', [result.rows[0].id, assignedUserId]);
    }

    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Extension number already exists in this organization' });
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/extensions/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT e.*, u.first_name, u.last_name, u.email as user_email
       FROM extensions e LEFT JOIN users u ON e.assigned_user_id = u.id
       WHERE e.id = $1`,
      [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Extension not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/extensions/:id
router.patch('/:id', authenticate, requireOrgAdmin, async (req, res) => {
  const { displayName, assignedUserId, status } = req.body;
  try {
    const ext = await db.query('SELECT * FROM extensions WHERE id = $1', [req.params.id]);
    if (!ext.rows.length) return res.status(404).json({ error: 'Extension not found' });

    const updates = [];
    const values = [];
    let idx = 1;

    if (displayName !== undefined) { updates.push(`display_name = $${idx}`); values.push(displayName); idx++; }
    if (status !== undefined) { updates.push(`status = $${idx}`); values.push(status); idx++; }
    if (assignedUserId !== undefined) {
      updates.push(`assigned_user_id = $${idx}`);
      values.push(assignedUserId || null);
      idx++;
    }

    if (updates.length) {
      values.push(req.params.id);
      await db.query(`UPDATE extensions SET ${updates.join(', ')} WHERE id = $${idx}`, values);
    }

    // Update user extension_id link
    if (assignedUserId !== undefined) {
      // Remove old link
      await db.query('UPDATE users SET extension_id = NULL WHERE extension_id = $1', [req.params.id]);
      if (assignedUserId) {
        await db.query('UPDATE users SET extension_id = $1 WHERE id = $2', [req.params.id, assignedUserId]);
      }
    }

    const updated = await db.query('SELECT * FROM extensions WHERE id = $1', [req.params.id]);
    res.json(updated.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/extensions/:id
router.delete('/:id', authenticate, requireOrgAdmin, async (req, res) => {
  try {
    const ext = await db.query('SELECT * FROM extensions WHERE id = $1', [req.params.id]);
    if (!ext.rows.length) return res.status(404).json({ error: 'Not found' });

    await db.query('UPDATE users SET extension_id = NULL WHERE extension_id = $1', [req.params.id]);
    await db.query('DELETE FROM extensions WHERE id = $1', [req.params.id]);
    await db.query(
      'UPDATE organizations SET current_extensions = current_extensions - 1 WHERE id = $1',
      [ext.rows[0].organization_id]
    );
    res.json({ message: 'Extension deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/extensions/:id/regenerate-password
router.post('/:id/regenerate-password', authenticate, requireOrgAdmin, async (req, res) => {
  const newPassword = generateSIPPassword();
  try {
    const result = await db.query(
      'UPDATE extensions SET sip_password = $1 WHERE id = $2 RETURNING *',
      [newPassword, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
