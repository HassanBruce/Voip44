const express = require('express');
const db = require('../config/db');
const { authenticate, requireSuperAdmin } = require('../middleware/auth');

const router = express.Router();

// GET /api/dashboard/super — super admin overview
router.get('/super', authenticate, requireSuperAdmin, async (req, res) => {
  try {
    const [orgs, users, calls, revenue] = await Promise.all([
      db.query(`SELECT COUNT(*) as total, SUM(CASE WHEN status='active' THEN 1 ELSE 0 END) as active FROM organizations`),
      db.query(`SELECT COUNT(*) as total FROM users WHERE role != 'super_admin'`),
      db.query(`SELECT COUNT(*) as total, SUM(CASE WHEN started_at >= CURRENT_DATE THEN 1 ELSE 0 END) as today FROM call_logs`),
      db.query(`SELECT SUM(amount) as total FROM invoices WHERE status = 'paid'`),
    ]);

    const recentOrgs = await db.query(
      `SELECT o.id, o.name, o.email, o.status, o.created_at, p.name as plan_name
       FROM organizations o LEFT JOIN plans p ON o.plan_id = p.id
       ORDER BY o.created_at DESC LIMIT 5`
    );

    const callsByDay = await db.query(
      `SELECT DATE(started_at) as date, COUNT(*) as count
       FROM call_logs WHERE started_at >= NOW() - INTERVAL '7 days'
       GROUP BY DATE(started_at) ORDER BY date ASC`
    );

    res.json({
      stats: {
        totalOrgs: parseInt(orgs.rows[0].total),
        activeOrgs: parseInt(orgs.rows[0].active),
        totalUsers: parseInt(users.rows[0].total),
        totalCalls: parseInt(calls.rows[0].total),
        todayCalls: parseInt(calls.rows[0].today),
        totalRevenue: parseFloat(revenue.rows[0].total) || 0,
      },
      recentOrgs: recentOrgs.rows,
      callsByDay: callsByDay.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/dashboard/org — org dashboard
router.get('/org', authenticate, async (req, res) => {
  const orgId = req.user.organization_id;
  if (!orgId) return res.status(400).json({ error: 'No organization' });

  try {
    const [org, users, extensions, calls] = await Promise.all([
      db.query(`SELECT o.*, p.name as plan_name, p.max_concurrent_calls FROM organizations o LEFT JOIN plans p ON o.plan_id = p.id WHERE o.id = $1`, [orgId]),
      db.query('SELECT COUNT(*) as total, SUM(CASE WHEN status=\'active\' THEN 1 ELSE 0 END) as active FROM users WHERE organization_id = $1', [orgId]),
      db.query('SELECT COUNT(*) as total FROM extensions WHERE organization_id = $1', [orgId]),
      db.query(`SELECT COUNT(*) as total,
                  SUM(CASE WHEN started_at >= CURRENT_DATE THEN 1 ELSE 0 END) as today,
                  SUM(CASE WHEN status='answered' THEN 1 ELSE 0 END) as answered,
                  SUM(duration) as total_duration
                FROM call_logs WHERE organization_id = $1`, [orgId]),
    ]);

    const recentCalls = await db.query(
      `SELECT * FROM call_logs WHERE organization_id = $1 ORDER BY started_at DESC LIMIT 10`,
      [orgId]
    );

    const callsByDay = await db.query(
      `SELECT DATE(started_at) as date, COUNT(*) as count
       FROM call_logs WHERE organization_id = $1 AND started_at >= NOW() - INTERVAL '7 days'
       GROUP BY DATE(started_at) ORDER BY date ASC`,
      [orgId]
    );

    res.json({
      org: org.rows[0],
      stats: {
        totalUsers: parseInt(users.rows[0].total),
        activeUsers: parseInt(users.rows[0].active),
        totalExtensions: parseInt(extensions.rows[0].total),
        maxExtensions: org.rows[0]?.max_extensions,
        totalCalls: parseInt(calls.rows[0].total),
        todayCalls: parseInt(calls.rows[0].today),
        answeredCalls: parseInt(calls.rows[0].answered),
        totalDuration: parseInt(calls.rows[0].total_duration) || 0,
      },
      recentCalls: recentCalls.rows,
      callsByDay: callsByDay.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
