const AsteriskManager = require('asterisk-manager');
require('dotenv').config();

let ami = null;
let connected = false;

function getAMI() {
  if (ami && connected) return ami;

  ami = new AsteriskManager(
    process.env.AMI_PORT || 5038,
    process.env.AMI_HOST || 'localhost',
    process.env.AMI_USERNAME || 'admin',
    process.env.AMI_PASSWORD || 'admin',
    true
  );

  ami.keepConnected();

  ami.on('connect', () => {
    connected = true;
    console.log('✅ Asterisk AMI connected');
  });

  ami.on('error', (err) => {
    connected = false;
    console.error('AMI Error:', err.message);
  });

  ami.on('close', () => {
    connected = false;
    console.warn('AMI connection closed');
  });

  // Listen for CDR events and save them
  ami.on('cdr', async (event) => {
    try {
      const db = require('../config/db');
      await db.query(
        `INSERT INTO call_logs
           (caller_id, destination, duration, billable_duration, status, asterisk_unique_id, started_at, ended_at)
         VALUES ($1,$2,$3,$4,$5,$6,NOW(),NOW())
         ON CONFLICT (asterisk_unique_id) DO NOTHING`,
        [
          event.src,
          event.dst,
          parseInt(event.duration) || 0,
          parseInt(event.billsec) || 0,
          event.disposition === 'ANSWERED' ? 'answered' : event.disposition === 'BUSY' ? 'busy' : event.disposition === 'NO ANSWER' ? 'no_answer' : 'failed',
          event.uniqueid,
        ]
      );
    } catch (err) {
      console.error('CDR save error:', err.message);
    }
  });

  return ami;
}

// Originate a call (click-to-call)
function originateCall({ channel, exten, context, callerId, timeout = 30000 }) {
  return new Promise((resolve, reject) => {
    const instance = getAMI();
    instance.action({
      action: 'Originate',
      channel,
      exten,
      context: context || 'from-internal',
      priority: 1,
      callerid: callerId || 'VoIP Platform',
      timeout,
      async: 'true',
    }, (err, res) => {
      if (err) reject(err);
      else resolve(res);
    });
  });
}

// Get active channels
function getChannels() {
  return new Promise((resolve, reject) => {
    const instance = getAMI();
    instance.action({ action: 'CoreShowChannels' }, (err, res) => {
      if (err) reject(err);
      else resolve(res);
    });
  });
}

// Hangup a channel
function hangupChannel(channel) {
  return new Promise((resolve, reject) => {
    const instance = getAMI();
    instance.action({ action: 'Hangup', channel }, (err, res) => {
      if (err) reject(err);
      else resolve(res);
    });
  });
}

// Get SIP peer status
function getSIPPeerStatus(peer) {
  return new Promise((resolve, reject) => {
    const instance = getAMI();
    instance.action({ action: 'SIPshowpeer', peer }, (err, res) => {
      if (err) reject(err);
      else resolve(res);
    });
  });
}

// Reload Asterisk SIP config (after adding extension)
function reloadSIP() {
  return new Promise((resolve, reject) => {
    const instance = getAMI();
    instance.action({ action: 'SIPnotify', channel: 'all' }, (err, res) => {
      if (err) reject(err);
      else resolve(res);
    });
  });
}

module.exports = { getAMI, originateCall, getChannels, hangupChannel, getSIPPeerStatus, reloadSIP };
