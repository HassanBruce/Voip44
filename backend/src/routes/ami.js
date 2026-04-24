const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const { originateCall, getChannels, hangupChannel, getSIPPeerStatus } = require('../services/asteriskAMI');

const router = express.Router();

// POST /api/ami/call — click-to-call
router.post('/call', authenticate, [
  body('destination').matches(/^[\d+*#]+$/),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { destination } = req.body;
  const user = req.user;

  try {
    // Get user's SIP extension
    const db = require('../config/db');
    const extResult = await db.query(
      'SELECT e.sip_username FROM extensions e JOIN users u ON u.extension_id = e.id WHERE u.id = $1',
      [user.id]
    );
    if (!extResult.rows.length) {
      return res.status(400).json({ error: 'No extension assigned to your account' });
    }

    const channel = `SIP/${extResult.rows[0].sip_username}`;
    const result = await originateCall({
      channel,
      exten: destination,
      context: 'from-internal',
      callerId: extResult.rows[0].sip_username,
    });
    res.json({ message: 'Call initiated', result });
  } catch (err) {
    console.error('Originate error:', err);
    res.status(500).json({ error: 'Failed to initiate call: ' + (err.message || 'AMI error') });
  }
});

// GET /api/ami/channels — active calls
router.get('/channels', authenticate, async (req, res) => {
  try {
    const channels = await getChannels();
    res.json(channels);
  } catch (err) {
    res.status(500).json({ error: 'Failed to get channels' });
  }
});

// DELETE /api/ami/channels/:channel — hangup
router.delete('/channels/:channel', authenticate, async (req, res) => {
  try {
    const result = await hangupChannel(decodeURIComponent(req.params.channel));
    res.json({ message: 'Channel hung up', result });
  } catch (err) {
    res.status(500).json({ error: 'Failed to hangup' });
  }
});

// GET /api/ami/peer/:peer — SIP peer status
router.get('/peer/:peer', authenticate, async (req, res) => {
  try {
    const result = await getSIPPeerStatus(req.params.peer);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to get peer status' });
  }
});

module.exports = router;
