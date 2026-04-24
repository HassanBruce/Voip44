# VoIP Platform — Quick Start Guide

## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Your Asterisk server running

---

## 1. Setup Backend

```bash
cd backend
npm install

# Copy and fill in your settings
cp .env.example .env
# Edit .env: set DB credentials, JWT secret, AMI settings

# Run database migration (creates all tables + default plans + super admin)
npm run db:migrate

# Start the server
npm run dev
```

Backend runs on: http://localhost:5000

---

## 2. Setup Frontend

```bash
cd frontend
npm install

# Start React app
npm start
```

Frontend runs on: http://localhost:3000

---

## 3. First Login

- URL: http://localhost:3000
- Email: admin@voipplatform.com (or what you set in .env)
- Password: Admin@123456 (or what you set in .env)

---

## 4. Create Your First Organization

1. Login as Super Admin
2. Go to **Organizations** → **New Organization**
3. Select a plan
4. Click **Create**

---

## 5. Create Users for the Organization

1. Go to **All Users** → **Add User**
2. Set email, password, role = "Admin" or "Agent"
3. Set Organization ID

---

## 6. Create Extensions

1. Login as the Org Admin
2. Go to **Extensions** → **New Extension**
3. Enter extension number (e.g. 101)
4. Copy the SIP Username and Password
5. Add this extension to your Asterisk `sip.conf`

---

## 7. Configure Asterisk

See `asterisk-config/SETUP_GUIDE.md` for full instructions.

---

## Default Plans (created automatically)

| Plan       | Price    | Extensions | Concurrent Calls |
|------------|----------|------------|------------------|
| Starter    | $29.99   | 5          | 2                |
| Business   | $79.99   | 25         | 10               |
| Enterprise | $199.99  | Unlimited  | 100              |

---

## Architecture

```
Browser (SIP.js WebRTC) ←→ Asterisk (WSS port 8089)
Browser (React UI)      ←→ Node.js API (port 5000)
Node.js API             ←→ PostgreSQL
Node.js API             ←→ Asterisk AMI (port 5038)
```
