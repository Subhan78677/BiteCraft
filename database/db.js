/*
 * Order storage with two interchangeable back ends:
 *   - PostgreSQL when DB_HOST is set in backend/.env (see schema.sql)
 *   - a JSON file (backend/data/orders.json) otherwise, so the project runs with zero setup.
 *
 * Orders are kept for RETENTION_DAYS (default 7) calendar days: today plus the previous six.
 * Older orders are deleted automatically so the dashboard always shows exactly one week.
 */
const fs = require('fs');
const path = require('path');

const RETENTION_DAYS = Math.max(1, Number(process.env.RETENTION_DAYS) || 7);
const STATUSES = ['PENDING', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED'];

const usePg = !!process.env.DB_HOST;
let pool = null;
if (usePg) {
  const { Pool } = require('pg');
  pool = new Pool({
    user: process.env.DB_USER, host: process.env.DB_HOST, database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD, port: Number(process.env.DB_PORT) || 5432
  });
  console.log('Orders are stored in PostgreSQL');
} else {
  console.log('DB_HOST not set: orders are stored in backend/data/orders.json');
}

/** Midnight (server local time) at the start of the oldest day we keep. */
function cutoff() {
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (RETENTION_DAYS - 1));
  return d;
}

/* ---------------------------------------------------------------- JSON file back end */
const FILE = process.env.ORDERS_FILE || path.join(__dirname, '..', 'backend', 'data', 'orders.json');
function readFile() {
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (Array.isArray(raw)) return { nextId: 1001 + raw.length, orders: raw };        // older format
    return { nextId: raw.nextId || 1001, orders: raw.orders || [] };
  } catch (e) { return { nextId: 1001, orders: [] }; }
}
function writeFile(data) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, FILE);                                                           // atomic: never a half-written file
}

/* ---------------------------------------------------------------- PostgreSQL helpers */
const pgId = n => 'GC-' + (1000 + n);
const pgNum = id => { const n = parseInt(String(id).replace(/\D/g, ''), 10); return n > 1000 ? n - 1000 : 0; };
function fromRow(r) {
  return {
    id: pgId(r.id), status: r.status, created_at: new Date(r.created_at).toISOString(),
    updated_at: r.updated_at ? new Date(r.updated_at).toISOString() : null,
    completed_at: r.completed_at ? new Date(r.completed_at).toISOString() : null,
    customer: { name: r.customer_name, phone: r.customer_phone, email: r.customer_email || '', address: r.address || '' },
    mode: r.mode, payment: r.payment, note: r.note || '',
    subtotal: Number(r.subtotal), delivery_fee: Number(r.delivery_fee), tax: Number(r.tax), total: Number(r.total_amount),
    items: typeof r.items_json === 'string' ? JSON.parse(r.items_json) : r.items_json
  };
}

/* ---------------------------------------------------------------- public API */
exports.STATUSES = STATUSES;
exports.RETENTION_DAYS = RETENTION_DAYS;

exports.saveOrder = async o => {
  if (usePg) {
    const r = await pool.query(
      `INSERT INTO orders (customer_name, customer_phone, customer_email, address, mode, payment, note,
                           subtotal, delivery_fee, tax, total_amount, items_json, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'PENDING') RETURNING *`,
      [o.customer.name, o.customer.phone, o.customer.email || null, o.customer.address || null, o.mode, o.payment, o.note || null,
        o.subtotal, o.delivery_fee, o.tax, o.total, JSON.stringify(o.items)]);
    return fromRow(r.rows[0]);
  }
  const data = readFile();
  const now = new Date().toISOString();
  const order = { id: 'GC-' + data.nextId, status: 'PENDING', created_at: now, updated_at: now, completed_at: null, ...o };
  data.nextId += 1; data.orders.push(order);
  writeFile(data);
  return order;
};

exports.findOrder = async id => {
  if (usePg) {
    const n = pgNum(id); if (!n) return null;
    const r = await pool.query('SELECT * FROM orders WHERE id = $1', [n]);
    return r.rows[0] ? fromRow(r.rows[0]) : null;
  }
  return readFile().orders.find(o => o.id === id) || null;
};

/** Deletes orders older than the retention window. Returns how many were removed. */
exports.purgeOld = async () => {
  const limit = cutoff();
  if (usePg) { const r = await pool.query('DELETE FROM orders WHERE created_at < $1', [limit]); return r.rowCount; }
  const data = readFile(), before = data.orders.length;
  data.orders = data.orders.filter(o => new Date(o.created_at) >= limit);
  if (data.orders.length !== before) writeFile(data);
  return before - data.orders.length;
};

/** Every order still inside the retention window, newest first. */
exports.listOrders = async () => {
  await exports.purgeOld();
  if (usePg) { const r = await pool.query('SELECT * FROM orders ORDER BY created_at DESC'); return r.rows.map(fromRow); }
  return readFile().orders.sort((a, b) => b.created_at.localeCompare(a.created_at));
};

exports.updateStatus = async (id, status) => {
  if (!STATUSES.includes(status)) throw new Error('Invalid status');
  if (usePg) {
    const n = pgNum(id); if (!n) return null;
    const r = await pool.query(
      `UPDATE orders SET status = $2, updated_at = NOW(),
              completed_at = CASE WHEN $2 = 'COMPLETED' THEN NOW() ELSE completed_at END
       WHERE id = $1 RETURNING *`, [n, status]);
    return r.rows[0] ? fromRow(r.rows[0]) : null;
  }
  const data = readFile(), o = data.orders.find(x => x.id === id);
  if (!o) return null;
  o.status = status; o.updated_at = new Date().toISOString();
  if (status === 'COMPLETED') o.completed_at = o.updated_at;
  writeFile(data);
  return o;
};
