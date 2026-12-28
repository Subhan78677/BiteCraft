/*
 * LocalOrders – browser-side order store used when the order server is not running
 * (for example when the site is opened with VS Code Live Server). The customer page writes
 * orders here and the admin dashboard, open in another tab of the same browser, reads them.
 * It keeps the same 7-calendar-day window as the server. With the server running, this is not used.
 */
const LocalOrders = (() => {
  const KEY = 'gc-orders-v1', DAYS = 7;
  let chan = null;
  try { chan = new BroadcastChannel('gc-orders'); } catch (e) { /* not supported: storage events still work */ }

  const cutoff = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (DAYS - 1)); return d; };
  const empty = () => ({ nextId: 1001, orders: [] });
  function read() {
    try { const r = JSON.parse(localStorage.getItem(KEY) || 'null'); return r && Array.isArray(r.orders) ? r : empty(); } catch (e) { return empty(); }
  }
  function write(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; } }
  function purge(d) { const c = cutoff(), n = d.orders.length; d.orders = d.orders.filter(o => new Date(o.created_at) >= c); return n !== d.orders.length; }

  return {
    available() { try { localStorage.setItem('gc-t', '1'); localStorage.removeItem('gc-t'); return true; } catch (e) { return false; } },
    save(o) {
      const d = read(); purge(d);
      const now = new Date().toISOString();
      const order = { id: 'GC-' + d.nextId, status: 'PENDING', created_at: now, updated_at: now, completed_at: null, ...o };
      d.nextId += 1; d.orders.push(order); write(d);
      if (chan) chan.postMessage({ type: 'order', order });
      return order;
    },
    list() {
      const d = read(); if (purge(d)) write(d);
      return d.orders.sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    setStatus(id, status) {
      const d = read(), o = d.orders.find(x => x.id === id); if (!o) return null;
      o.status = status; o.updated_at = new Date().toISOString(); if (status === 'COMPLETED') o.completed_at = o.updated_at;
      write(d); if (chan) chan.postMessage({ type: 'update', order: o });
      return o;
    },
    /** cb({type:'order'|'update', order}) or cb({type:'sync'}) when another tab changed storage. */
    onEvent(cb) {
      if (chan) chan.onmessage = e => cb(e.data);
      window.addEventListener('storage', e => { if (e.key === KEY) cb({ type: 'sync' }); });
    }
  };
})();
