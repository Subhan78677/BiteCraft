const express = require('express');
const { createOrder, getOrder } = require('../controllers/orderController');
const router = express.Router();

// Tiny in-memory rate limit: 15 orders / minute / IP.
const hits = new Map();
function limit(req, res, next) {
  const now = Date.now(), ip = req.ip, list = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (list.length >= 15) return res.status(429).json({ error: 'Too many orders. Please wait a minute.' });
  list.push(now); hits.set(ip, list); next();
}

router.post('/checkout', limit, createOrder);
router.get('/:id', getOrder);

module.exports = router;
