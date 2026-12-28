const crypto = require('crypto');
const store = require('../../database/db');
const events = require('../events');

const PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
if (!process.env.ADMIN_PASSWORD) console.warn('WARNING: ADMIN_PASSWORD is not set. Using the default "admin123". Set your own in backend/.env');

const SESSION_MS = 12 * 60 * 60 * 1000;
const sessions = new Map();                       // token -> expiry timestamp
const sha = s => crypto.createHash('sha256').update(String(s)).digest();

// 8 login attempts / minute / IP
const attempts = new Map();
function tooMany(ip) {
  const now = Date.now(), list = (attempts.get(ip) || []).filter(t => now - t < 60000);
  list.push(now); attempts.set(ip, list); return list.length > 8;
}

exports.login = (req, res) => {
  if (tooMany(req.ip)) return res.status(429).json({ error: 'Too many attempts. Wait a minute and try again.' });
  const ok = crypto.timingSafeEqual(sha((req.body || {}).password || ''), sha(PASSWORD));
  if (!ok) return res.status(401).json({ error: 'Incorrect password.' });
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, Date.now() + SESSION_MS);
  res.json({ token, expiresIn: SESSION_MS });
};

exports.requireAdmin = (req, res, next) => {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  const exp = m && sessions.get(m[1]);
  if (!exp || exp < Date.now()) { if (m) sessions.delete(m[1]); return res.status(401).json({ error: 'Please sign in again.' }); }
  next();
};

exports.ping = (req, res) => res.json({ ok: true, auth: true, retentionDays: store.RETENTION_DAYS });

exports.listOrders = async (req, res) => {
  try { res.json({ orders: await store.listOrders(), retentionDays: store.RETENTION_DAYS, serverTime: new Date().toISOString() }); }
  catch (e) { console.error(e); res.status(500).json({ error: 'Could not load orders.' }); }
};

exports.setStatus = async (req, res) => {
  try {
    const status = String((req.body || {}).status || '').toUpperCase();
    if (!store.STATUSES.includes(status)) return res.status(400).json({ error: 'Unknown status.' });
    const order = await store.updateStatus(req.params.id, status);
    if (!order) return res.status(404).json({ error: 'Order not found. It may be older than the retention window.' });
    events.broadcast('update', order);
    res.json({ order });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Could not update the order.' }); }
};

exports.stream = (req, res) => events.addClient(res);

// Clear old orders once an hour even if nobody opens the dashboard.
setInterval(() => store.purgeOld().catch(e => console.error('purge failed', e)), 60 * 60 * 1000).unref();
store.purgeOld().catch(() => {});
