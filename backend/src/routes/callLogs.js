const express = require('express');
const db = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/call-logs
router.get('/', authenticate, async (req, res) => {
  try {
    const {
      page = 1, limit = 50, direction = '', status = '',
      from = '', to = '', search = '',
    } = req.query;
    const offset = (page - 1) * limit;

    let conditions = [];
    let params = [];
    let idx = 1;

    if (req.user.role !== 'super_admin') {
      conditions.push(`cl.organization_id = $${idx}`);
      params.push(req.user.organization_id);
      idx++;
    }
    if (direction) { conditions.push(`cl.direction = $${idx}`); params.push(direction); idx++; }
    if (status) { conditions.push(`cl.status = $${idx}`); params.push(status); idx++; }
    if (from) { conditions.push(`cl.started_at >= $${idx}`); params.push(from); idx++; }
    if (to) { conditions.push(`cl.started_at <= $${idx}`); params.push(to); idx++; }
    if (search) {
      conditions.push(`(cl.caller_id ILIKE $${idx} OR cl.destination ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

    const countResult = await db.query(`SELECT COUNT(*) FROM call_logs cl ${where}`, params);
    params.push(limit, offset);

    const result = await db.query(
      `SELECT cl.*, o.name as org_name
       FROM call_logs cl
       LEFT JOIN organizations o ON cl.organization_id = o.id
       ${where}
       ORDER BY cl.started_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      params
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

// GET /api/call-logs/stats — summary stats
router.get('/stats', authenticate, async (req, res) => {
  try {
    let orgFilter = '';
    let params = [];

    if (req.user.role !== 'super_admin') {
      orgFilter = 'WHERE organization_id = $1';
      params.push(req.user.organization_id);
    }

    const result = await db.query(
      `SELECT
         COUNT(*) as total_calls,
         SUM(CASE WHEN status = 'answered' THEN 1 ELSE 0 END) as answered,
         SUM(CASE WHEN status = 'no_answer' THEN 1 ELSE 0 END) as no_answer,
         SUM(CASE WHEN status = 'busy' THEN 1 ELSE 0 END) as busy,
         SUM(CASE WHEN direction = 'inbound' THEN 1 ELSE 0 END) as inbound,
         SUM(CASE WHEN direction = 'outbound' THEN 1 ELSE 0 END) as outbound,
         SUM(duration) as total_duration,
         SUM(cost) as total_cost,
         AVG(CASE WHEN status = 'answered' THEN duration END) as avg_duration
       FROM call_logs
       ${orgFilter}`,
      params
    );

    const today = await db.query(
      `SELECT COUNT(*) as today_calls, SUM(duration) as today_duration
       FROM call_logs
       WHERE started_at >= CURRENT_DATE
       ${req.user.role !== 'super_admin' ? 'AND organization_id = $1' : ''}`,
      req.user.role !== 'super_admin' ? [req.user.organization_id] : []
    );

    res.json({ ...result.rows[0], ...today.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/call-logs — manual CDR insert (from Asterisk webhook)
router.post('/', async (req, res) => {
  const { callerId, destination, direction, duration, billableDuration, status, organizationId, asteriskUniqueId } = req.body;
  try {
    const result = await db.query(
      `INSERT INTO call_logs (organization_id, caller_id, destination, direction, duration, billable_duration, status, asterisk_unique_id, ended_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW()) RETURNING *`,
      [organizationId, callerId, destination, direction || 'outbound', duration || 0, billableDuration || 0, status || 'answered', asteriskUniqueId]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(200).json({ message: 'Already logged' });
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
