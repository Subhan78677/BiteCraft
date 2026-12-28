const MENU = require('../../frontend/js/config/menu.js');
const store = require('../../database/db');
const events = require('../events');

const ITEMS = Object.fromEntries(MENU.items.map(i => [i.id, i]));
const round2 = n => Math.round(n * 100) / 100;
const clean = (v, max) => String(v == null ? '' : v).trim().slice(0, max);

/** Re-prices the order from the server-side menu. The client's total is never trusted. */
function priceOrder(rawItems, mode) {
  if (!Array.isArray(rawItems) || !rawItems.length || rawItems.length > 40) throw new Error('Your cart is empty.');
  let subtotal = 0; const lines = [];
  for (const r of rawItems) {
    const item = ITEMS[r && r.id];
    const qty = Number(r && r.qty);
    if (!item) throw new Error('One of the items is no longer on the menu.');
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) throw new Error('Invalid quantity.');
    const ids = Array.isArray(r.addons) ? r.addons : [];
    if (ids.length > 30) throw new Error('Too many toppings on one item.');
    const addons = ids.map(id => item.addons.find(a => a.id === id));
    if (addons.some(a => !a)) throw new Error('Invalid topping selected.');
    const unit = item.price + addons.reduce((s, a) => s + a.price, 0);
    subtotal += unit * qty;
    lines.push({ id: item.id, name: item.name, qty, addons: addons.map(a => a.name), unit_price: round2(unit) });
  }
  const delivery = mode === 'delivery' && subtotal < MENU.freeDeliveryOver ? MENU.deliveryFee : 0;
  const tax = subtotal * MENU.taxRate;
  return { lines, subtotal: round2(subtotal), delivery_fee: round2(delivery), tax: round2(tax), total: round2(subtotal + delivery + tax) };
}

exports.createOrder = async (req, res) => {
  try {
    const b = req.body || {}, c = b.customer || {};
    const mode = b.mode === 'pickup' ? 'pickup' : 'delivery';
    const payment = b.payment === 'card' ? 'card' : 'cash';
    const customer = { name: clean(c.name, 80), phone: clean(c.phone, 30), email: clean(c.email, 120), address: clean(c.address, 250) };

    if (customer.name.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
    if (!/^\d{10,15}$/.test(customer.phone.replace(/[\s\-()+]/g, ''))) return res.status(400).json({ error: 'Please enter a valid phone number.' });
    if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (mode === 'delivery' && customer.address.length < 8) return res.status(400).json({ error: 'Please enter your delivery address.' });

    let priced;
    try { priced = priceOrder(b.items, mode); } catch (e) { return res.status(400).json({ error: e.message }); }

    const order = await store.saveOrder({
      customer, mode, payment, note: clean(b.note, 140),
      subtotal: priced.subtotal, delivery_fee: priced.delivery_fee, tax: priced.tax, total: priced.total, items: priced.lines
    });
    events.broadcast('order', order);                       // instant pop-up on every open admin dashboard
    res.status(201).json({ success: true, orderId: order.id, total: priced.total });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Order processing failed. Please try again.' });
  }
};

exports.getOrder = async (req, res) => {
  try {
    const o = await store.findOrder(req.params.id);
    if (!o) return res.status(404).json({ error: 'Order not found.' });
    res.json({ id: o.id, status: o.status, total: o.total, mode: o.mode, created_at: o.created_at });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Lookup failed.' }); }
};
