require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');

const menuRoutes = require('./routes/menuRoutes');
const orderRoutes = require('./routes/orderRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
app.disable('x-powered-by');
app.use(cors({ exposedHeaders: ['Content-Type'] }));
app.use(express.json({ limit: '50kb' }));

// API
app.use('/api/menu', menuRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.get('/api/health', (req, res) => res.json({ ok: true }));

// Serve the website from the same origin, so `npm start` is all you need.
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Unknown API route
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Last-resort error handler (bad JSON etc.)
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong.' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`BiteCraft running at http://localhost:${PORT}`));
