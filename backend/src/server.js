const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const orgRoutes = require('./routes/organizations');
const userRoutes = require('./routes/users');
const extensionRoutes = require('./routes/extensions');
const planRoutes = require('./routes/plans');
const callLogRoutes = require('./routes/callLogs');
const didRoutes = require('./routes/dids');
const dashboardRoutes = require('./routes/dashboard');
const amiRoutes = require('./routes/ami');

const app = express();

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/organizations', orgRoutes);
app.use('/api/users', userRoutes);
app.use('/api/extensions', extensionRoutes);
app.use('/api/plans', planRoutes);
app.use('/api/call-logs', callLogRoutes);
app.use('/api/dids', didRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/ami', amiRoutes);

app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 VoIP Platform API running on port ${PORT}`);
});
