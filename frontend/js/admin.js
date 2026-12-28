/* BiteCraft admin dashboard.
 * Two modes, chosen automatically:
 *   server  – the order server is running: sign in, live updates over a stream, data kept in the database/file.
 *   demo    – no server (e.g. VS Code Live Server): reads orders saved in this browser by the customer page.
 */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '$' + (Math.round(n * 100) / 100).toFixed(2);
  const DAYS = 7, FRESH_MS = 8000, POPUP_MS = 15000;

  const isDev = location.protocol === 'file:' || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port !== '5000');
  const API = window.GC_API !== undefined ? window.GC_API : (isDev ? 'http://localhost:5000' : '');

  const STATUS = {
    PENDING: { label: 'New', next: 'PREPARING', act: 'Start preparing' },
    PREPARING: { label: 'Preparing', next: 'READY', act: 'Mark ready' },
    READY: { label: 'Ready', next: 'COMPLETED', act: 'Complete order' },
    COMPLETED: { label: 'Completed' }, CANCELLED: { label: 'Cancelled' }
  };
  const statusLabel = o => o.status === 'READY' ? (o.mode === 'pickup' ? 'Ready for pickup' : 'Out for delivery') : STATUS[o.status].label;

  const state = { mode: 'server', token: null, orders: [], seen: new Set(), loaded: false, tab: 'live', q: '', status: '', day: '', fresh: new Set(), detail: null, unread: 0 };
  const store = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) { return null; } };

  /* ---------------------------------------------------------------- helpers */
  const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const fmtTime = iso => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const fmtFull = iso => iso ? new Date(iso).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '–';
  function ago(iso) {
    const m = Math.floor((Date.now() - new Date(iso)) / 60000);
    if (m < 1) return 'just now'; if (m < 60) return m + ' min ago';
    const h = Math.floor(m / 60); return h < 24 ? `${h} h ${m % 60} min ago` : fmtFull(iso);
  }
  const itemsCount = o => o.items.reduce((n, i) => n + i.qty, 0);
  const grouped = list => { const m = new Map(); (list || []).forEach(n => m.set(n, (m.get(n) || 0) + 1)); return [...m].map(([n, c]) => c > 1 ? `${n} ×${c}` : n).join(', '); };
  const itemLine = i => `${i.qty} × ${i.name}`;
  const itemsText = o => o.items.map(i => itemLine(i) + (i.addons && i.addons.length ? ` (${grouped(i.addons)})` : '')).join('; ');

  /* ---------------------------------------------------------------- data access */
  async function api(path, opts = {}) {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), opts.timeout || 8000);
    try {
      const res = await fetch(API + path, { ...opts, signal: ctl.signal, headers: { 'Content-Type': 'application/json', ...(state.token ? { Authorization: 'Bearer ' + state.token } : {}), ...(opts.headers || {}) } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { status: res.status });
      return data;
    } finally { clearTimeout(to); }
  }
  async function fetchOrders() {
    if (state.mode === 'demo') return LocalOrders.list();
    return (await api('/api/admin/orders')).orders;
  }
  async function moveOrder(id, status) {
    try {
      const o = state.mode === 'demo' ? LocalOrders.setStatus(id, status) : (await api('/api/admin/orders/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify({ status }) })).order;
      if (!o) throw new Error('Order not found');
      replaceOrder(o); render(); toast(`${o.id} is now ${statusLabel(o).toLowerCase()}`);
    } catch (e) { if (e.status === 401) return signOut('Your session expired. Please sign in again.'); toast(e.message || 'Could not update the order'); }
  }

  /* ---------------------------------------------------------------- state updates */
  function replaceOrder(o) { const i = state.orders.findIndex(x => x.id === o.id); if (i >= 0) state.orders[i] = o; else state.orders.unshift(o); }
  function addOrder(o) {
    if (state.seen.has(o.id)) return;
    state.seen.add(o.id); replaceOrder(o); notify(o); render();
  }
  async function refresh() {
    try {
      const list = await fetchOrders();
      const fresh = state.loaded ? list.filter(o => !state.seen.has(o.id)) : [];
      state.orders = list; list.forEach(o => state.seen.add(o.id)); state.loaded = true;
      fresh.sort((a, b) => a.created_at.localeCompare(b.created_at)).forEach(notify);
      render();
    } catch (e) { if (e.status === 401) signOut('Your session expired. Please sign in again.'); }
  }

  /* ---------------------------------------------------------------- notifications */
  function notify(o) {
    state.fresh.add(o.id); setTimeout(() => { state.fresh.delete(o.id); if (state.tab === 'live') render(); }, FRESH_MS);
    const el = document.createElement('div'); el.className = 'pop'; el.setAttribute('role', 'alert');
    el.innerHTML = `<div class="bell"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#1b0d05" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.500 7.500 2.500 7.500h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg></div>
      <div><h4>New order ${esc(o.id)}</h4><p><b>${esc(o.customer.name)}</b> · ${itemsCount(o)} item${itemsCount(o) > 1 ? 's' : ''} · ${money(o.total)}</p><p>${o.mode === 'pickup' ? 'Pickup' : 'Delivery'} · ${o.payment === 'card' ? 'Card' : 'Cash'}${o.note ? ' · Has a special request' : ''}</p>
      <div class="row"><button type="button" data-view>View order</button><button type="button" class="ghost" data-x>Dismiss</button></div></div>
      <button class="cl" type="button" data-x aria-label="Dismiss">×</button><div class="bar-t"><i></i></div>`;
    const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 350); };
    el.addEventListener('click', e => { if (e.target.closest('[data-view]')) { openDetail(o.id); close(); } else if (e.target.closest('[data-x]')) close(); });
    $('popups').prepend(el); setTimeout(close, POPUP_MS);
    audioEngine.chime(); setTimeout(() => audioEngine.chime(), 700);
    if (document.hidden) { state.unread++; document.title = `(${state.unread}) New order · BiteCraft Admin`; }
  }
  const clearUnread = () => { if (state.unread) { state.unread = 0; document.title = 'BiteCraft Admin'; } };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) clearUnread(); });
  window.addEventListener('focus', clearUnread);

  function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; $('toasts').appendChild(t); setTimeout(() => t.remove(), 3100); }

  /* ---------------------------------------------------------------- statistics */
  function computeDays() {
    const base = new Date(); base.setHours(0, 0, 0, 0);
    const days = Array.from({ length: DAYS }, (_, i) => { const d = new Date(base); d.setDate(d.getDate() - i); return { key: dayKey(d), date: d, orders: 0, cancelled: 0, completed: 0, sales: 0, revenue: 0 }; });
    const idx = Object.fromEntries(days.map(d => [d.key, d]));
    state.orders.forEach(o => {
      const d = idx[dayKey(new Date(o.created_at))]; if (!d) return;
      d.orders++;
      if (o.status === 'CANCELLED') { d.cancelled++; return; }
      d.sales += o.total;
      if (o.status === 'COMPLETED') { d.completed++; d.revenue += o.total; }
    });
    return days;                                            // index 0 = today
  }
  const dayLabel = (d, i) => i === 0 ? 'Today' : i === 1 ? 'Yesterday' : d.date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
  const dayShort = (d, i) => i === 0 ? 'Today' : d.date.toLocaleDateString([], { weekday: 'short' });

  function setNum(id, text) { const el = $(id); if (el.textContent !== text) { el.textContent = text; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } }
  function renderStats(days) {
    const today = days[0], wk = days.reduce((a, d) => ({ o: a.o + d.orders, s: a.s + d.sales, r: a.r + d.revenue, c: a.c + d.cancelled }), { o: 0, s: 0, r: 0, c: 0 });
    setNum('s-today', String(today.orders)); $('s-today-sub').textContent = `${today.completed} completed · ${today.cancelled} cancelled`;
    setNum('s-week', String(wk.o)); $('s-week-sub').textContent = wk.o ? `About ${(wk.o / DAYS).toFixed(1)} orders a day` : 'No orders yet';
    setNum('s-sales', money(today.sales));
    setNum('s-rev', money(wk.r)); $('s-rev-sub').textContent = `Sales ${money(wk.s)} · ${money(wk.s - wk.r)} still in progress`;
  }

  /* ---------------------------------------------------------------- live board */
  const COLS = [['PENDING', 'New', '#ff6a3a'], ['PREPARING', 'Preparing', '#ffc93c'], ['READY', 'Ready', '#5ec8e5'], ['COMPLETED', 'Completed, last 24 h', '#7fd24a']];
  function card(o) {
    const lines = o.items.slice(0, 3).map(i => `<li>${esc(itemLine(i))}${i.addons && i.addons.length ? `<br><span class="more">+ ${esc(grouped(i.addons))}</span>` : ''}</li>`).join('');
    const more = o.items.length > 3 ? `<li class="more">+ ${o.items.length - 3} more</li>` : '';
    const s = STATUS[o.status];
    return `<article class="oc${state.fresh.has(o.id) ? ' fresh' : ''}" data-open="${esc(o.id)}" tabindex="0">
      <div class="oc-top"><b>${esc(o.id)}</b><time datetime="${esc(o.created_at)}">${esc(ago(o.created_at))}</time></div>
      <div class="oc-name">${esc(o.customer.name)}</div>
      <ul class="oc-items">${lines}${more}</ul>
      ${o.note ? `<div class="oc-note"><b>Request:</b> ${esc(o.note)}</div>` : ''}
      <div class="oc-foot"><span><span class="tag">${o.mode === 'pickup' ? 'Pickup' : 'Delivery'}</span> <span class="tag">${o.payment === 'card' ? 'Card' : 'Cash'}</span></span><span class="tot">${money(o.total)}</span></div>
      ${s.next ? `<button class="act${s.next === 'COMPLETED' ? ' done' : ''}" type="button" data-move="${s.next}" data-id="${esc(o.id)}">${s.act}</button>` : ''}
    </article>`;
  }
  function renderBoard() {
    const dayAgo = Date.now() - 24 * 3600 * 1000;
    $('board').innerHTML = COLS.map(([st, label, c]) => {
      let list = state.orders.filter(o => o.status === st);
      if (st === 'COMPLETED') list = list.filter(o => new Date(o.completed_at || o.updated_at || o.created_at) >= dayAgo).sort((a, b) => (b.completed_at || '').localeCompare(a.completed_at || ''));
      else list.sort((a, b) => a.created_at.localeCompare(b.created_at));
      const name = st === 'READY' ? 'Ready / on the way' : label;
      return `<section class="col" style="--c:${c}" aria-label="${esc(name)}"><div class="col-h"><span><i class="dot"></i>${esc(name)}</span><span class="n">${list.length}</span></div>${list.length ? list.map(card).join('') : `<div class="col-empty">${st === 'PENDING' ? 'New orders appear here the moment they are placed.' : 'Nothing here right now.'}</div>`}</section>`;
    }).join('');
  }

  /* ---------------------------------------------------------------- daily report */
  function renderDaily(days) {
    const max = Math.max(1, ...days.map(d => d.sales));
    const chron = [...days].reverse();                       // oldest on the left
    $('bars').innerHTML = chron.map(d => { const i = days.indexOf(d);
      return `<button class="bar-day" type="button" data-day="${d.key}" title="${esc(dayLabel(d, i))}: ${d.orders} orders, sales ${money(d.sales)}, revenue ${money(d.revenue)}"><div class="bar-pair"><div class="bar sales" style="height:${(d.sales / max * 100).toFixed(1)}%"><span>${d.sales ? money(d.sales) : ''}</span></div><div class="bar rev" style="height:${(d.revenue / max * 100).toFixed(1)}%"></div></div></button>`; }).join('')
      + '';
    const lbl = document.getElementById('bar-lbl') || Object.assign(document.createElement('div'), { id: 'bar-lbl', className: 'bar-lbl' });
    lbl.innerHTML = chron.map(d => { const i = days.indexOf(d); return `<div><b>${esc(dayShort(d, i))}</b>${d.orders} order${d.orders === 1 ? '' : 's'}</div>`; }).join('');
    if (!lbl.parentNode) $('bars').after(lbl);
    const tot = days.reduce((a, d) => ({ o: a.o + d.orders, c: a.c + d.completed, x: a.x + d.cancelled, s: a.s + d.sales, r: a.r + d.revenue }), { o: 0, c: 0, x: 0, s: 0, r: 0 });
    const valid = tot.o - tot.x;
    $('daily-tbl').innerHTML = `<thead><tr><th>Day</th><th class="r">Orders</th><th class="r">Completed</th><th class="r">Cancelled</th><th class="r">Sales</th><th class="r">Revenue</th><th class="r">Average order</th></tr></thead><tbody>${
      days.map((d, i) => { const v = d.orders - d.cancelled; return `<tr class="${i === 0 ? 'today' : ''}"><td><button class="linkbtn" type="button" data-day="${d.key}">${esc(dayLabel(d, i))}</button>${i > 1 ? '' : `<br><span class="mut">${d.date.toLocaleDateString([], { day: 'numeric', month: 'short' })}</span>`}</td><td class="r">${d.orders}</td><td class="r">${d.completed}</td><td class="r ${d.cancelled ? '' : 'mut'}">${d.cancelled}</td><td class="r money">${money(d.sales)}</td><td class="r rev">${money(d.revenue)}</td><td class="r">${v ? money(d.sales / v) : '–'}</td></tr>`; }).join('')
    }</tbody><tfoot><tr><td>Last ${DAYS} days</td><td class="r">${tot.o}</td><td class="r">${tot.c}</td><td class="r">${tot.x}</td><td class="r">${money(tot.s)}</td><td class="r">${money(tot.r)}</td><td class="r">${valid ? money(tot.s / valid) : '–'}</td></tr></tfoot>`;
  }

  /* ---------------------------------------------------------------- all orders */
  function renderAll(days) {
    const sel = $('f-day'), cur = state.day;
    sel.innerHTML = '<option value="">All 7 days</option>' + days.map((d, i) => `<option value="${d.key}">${esc(dayLabel(d, i))}</option>`).join('');
    sel.value = cur;
    const q = state.q.toLowerCase();
    const list = state.orders.filter(o =>
      (!state.status || o.status === state.status) && (!state.day || dayKey(new Date(o.created_at)) === state.day) &&
      (!q || [o.id, o.customer.name, o.customer.phone, o.customer.email, o.customer.address, o.note, itemsText(o)].join(' ').toLowerCase().includes(q)));
    const sales = list.filter(o => o.status !== 'CANCELLED').reduce((s, o) => s + o.total, 0);
    $('all-tbl').innerHTML = `<thead><tr><th>Order</th><th>Placed</th><th>Customer</th><th>Items and customizations</th><th>Type</th><th class="r">Total</th><th>Status</th></tr></thead><tbody>${
      list.length ? list.map(o => `<tr data-open="${esc(o.id)}" tabindex="0"><td><b>${esc(o.id)}</b></td><td>${esc(fmtFull(o.created_at))}</td><td><b>${esc(o.customer.name)}</b><br><span class="mut">${esc(o.customer.phone)}</span></td><td class="items">${esc(itemsText(o))}${o.note ? `<br><span style="color:var(--mustard)">Request: ${esc(o.note)}</span>` : ''}</td><td>${o.mode === 'pickup' ? 'Pickup' : 'Delivery'}<br><span class="mut">${o.payment === 'card' ? 'Card' : 'Cash'}</span></td><td class="r money">${money(o.total)}</td><td><span class="st s-${o.status}">${esc(statusLabel(o))}</span></td></tr>`).join('')
        : `<tr class="empty-row"><td colspan="7">${state.orders.length ? 'No orders match these filters.' : 'No orders in the last 7 days yet. New orders appear here instantly.'}</td></tr>`
    }</tbody>${list.length ? `<tfoot><tr><td colspan="5">${list.length} order${list.length === 1 ? '' : 's'}</td><td class="r">${money(sales)}</td><td></td></tr></tfoot>` : ''}`;
  }

  /* ---------------------------------------------------------------- order details */
  function detailHtml(o) {
    const lines = o.items.map(i => `<div class="li"><span class="q">${i.qty}×</span><div><b>${esc(i.name)}</b>${i.addons && i.addons.length ? `<small>Customized: ${esc(grouped(i.addons))}</small>` : '<small>As on the menu</small>'}</div><span class="p">${money(i.unit_price * i.qty)}</span></div>`).join('');
    const moves = ['PENDING', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED'].map(s => `<button class="mv${s === 'CANCELLED' ? ' cancel' : ''} s-${s}" type="button" data-move="${s}" data-id="${esc(o.id)}" ${o.status === s ? 'disabled' : ''}>${s === 'READY' ? (o.mode === 'pickup' ? 'Ready for pickup' : 'Out for delivery') : STATUS[s].label}</button>`).join('');
    const cp = t => `<button class="copy" type="button" data-copy="${esc(t)}">Copy</button>`;
    return `<div class="sh-top"><div><h2>${esc(o.id)}</h2><p>Placed ${esc(fmtFull(o.created_at))} · ${esc(ago(o.created_at))}</p></div><div style="display:flex;gap:10px;align-items:center"><span class="st s-${o.status}">${esc(statusLabel(o))}</span><button class="x" type="button" data-closed aria-label="Close details">×</button></div></div>
      <div class="blk"><h3>CUSTOMER</h3><dl class="kv"><dt>Name</dt><dd>${esc(o.customer.name)}</dd><dt>Phone</dt><dd>${esc(o.customer.phone)}${cp(o.customer.phone)}</dd><dt>Email</dt><dd>${o.customer.email ? esc(o.customer.email) + cp(o.customer.email) : '<span style="color:var(--faint)">Not given</span>'}</dd>
        <dt>Order type</dt><dd>${o.mode === 'pickup' ? 'Pickup' : 'Delivery'}</dd><dt>Address</dt><dd>${o.mode === 'pickup' ? '<span style="color:var(--faint)">Pickup, no address</span>' : esc(o.customer.address) + cp(o.customer.address)}</dd><dt>Payment</dt><dd>${o.payment === 'card' ? 'Card at the door' : 'Cash'} · ${money(o.total)} to collect</dd></dl></div>
      <div class="blk req"><h3>SPECIAL REQUEST</h3>${o.note ? `<p>${esc(o.note)}</p>` : '<p class="none">The customer did not leave a note.</p>'}</div>
      <div class="blk"><h3>ITEMS ORDERED · ${itemsCount(o)}</h3>${lines}<div class="sum"><div><span>Subtotal</span><span>${money(o.subtotal)}</span></div><div><span>${o.mode === 'pickup' ? 'Pickup' : 'Delivery'}</span><span>${o.delivery_fee ? money(o.delivery_fee) : 'Free'}</span></div><div><span>Tax</span><span>${money(o.tax)}</span></div><div class="g"><span>Total</span><span>${money(o.total)}</span></div></div></div>
      <div class="blk"><h3>MOVE ORDER TO</h3><div class="moves">${moves}</div></div>
      <div class="blk"><h3>TIMELINE</h3><ul class="tl"><li><span>Placed</span><b>${esc(fmtFull(o.created_at))}</b></li><li><span>Last updated</span><b>${esc(fmtFull(o.updated_at))}</b></li><li><span>Completed</span><b>${esc(fmtFull(o.completed_at))}</b></li></ul></div>`;
  }
  function openDetail(id) { state.detail = id; renderDetail(); $('detail').classList.add('open'); $('detail').setAttribute('aria-hidden', 'false'); }
  function closeDetail() { state.detail = null; $('detail').classList.remove('open'); $('detail').setAttribute('aria-hidden', 'true'); }
  function renderDetail() {
    const o = state.orders.find(x => x.id === state.detail); if (!o) return closeDetail();
    const keep = $('detail-body').scrollTop; $('detail-body').innerHTML = detailHtml(o); $('detail-body').scrollTop = keep;
  }

  /* ---------------------------------------------------------------- render + events */
  function render() {
    const days = computeDays();
    renderStats(days);
    const live = state.orders.filter(o => ['PENDING', 'PREPARING', 'READY'].includes(o.status)).length;
    $('n-live').textContent = live; $('n-all').textContent = state.orders.length;
    if (state.tab === 'live') renderBoard(); else if (state.tab === 'daily') renderDaily(days); else renderAll(days);
    if (state.detail) renderDetail();
  }
  function setTab(t) {
    state.tab = t;
    document.querySelectorAll('.tab').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
    ['live', 'daily', 'all'].forEach(p => { $('p-' + p).hidden = p !== t; });
    render();
  }
  function showDay(key) { state.day = key; state.status = ''; state.q = ''; $('q').value = ''; $('f-status').value = ''; setTab('all'); }

  document.addEventListener('click', e => {
    const mv = e.target.closest('[data-move]'); if (mv) { e.stopPropagation(); moveOrder(mv.dataset.id, mv.dataset.move); return; }
    const tab = e.target.closest('.tab'); if (tab) return setTab(tab.dataset.tab);
    const day = e.target.closest('[data-day]'); if (day) return showDay(day.dataset.day);
    const cp = e.target.closest('[data-copy]'); if (cp) { const t = cp.dataset.copy; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Copied'), () => toast('Select the text and copy it')); return; }
    if (e.target.closest('[data-closed]') || e.target === $('detail')) return closeDetail();
    const open = e.target.closest('[data-open]'); if (open) openDetail(open.dataset.open);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeDetail();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-open]')) { e.preventDefault(); openDetail(e.target.dataset.open); }
  });
  $('q').addEventListener('input', e => { state.q = e.target.value.trim(); render(); });
  $('f-status').addEventListener('change', e => { state.status = e.target.value; render(); });
  $('f-day').addEventListener('change', e => { state.day = e.target.value; render(); });
  setInterval(() => { if (state.tab === 'live' && !document.hidden) renderBoard(); }, 30000);    // keeps "x min ago" fresh

  /* ---------------------------------------------------------------- sound */
  try { audioEngine.muted = localStorage.getItem('gc-admin-muted') === '1'; } catch (e) { /* ignore */ }
  const syncSound = () => { const b = $('snd'); b.classList.toggle('muted', audioEngine.muted); b.setAttribute('aria-pressed', String(audioEngine.muted)); b.setAttribute('aria-label', audioEngine.muted ? 'Unmute order alerts' : 'Mute order alerts'); };
  $('snd').addEventListener('click', () => {
    audioEngine.init(); audioEngine.muted = !audioEngine.muted;
    if (audioEngine.master) audioEngine.master.gain.setTargetAtTime(audioEngine.muted ? 0 : 0.9, audioEngine.ctx.currentTime, 0.03);
    try { localStorage.setItem('gc-admin-muted', audioEngine.muted ? '1' : '0'); } catch (e) { /* ignore */ }
    syncSound(); if (!audioEngine.muted) audioEngine.chime();
  });
  ['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => audioEngine.init(), { once: true, passive: true }));

  /* ---------------------------------------------------------------- connection */
  function setConn(kind, text) { const c = $('conn'); c.className = 'pill ' + kind; $('conn-text').textContent = text; }
  let streamCtl = null, pollTimer = null;

  async function openStream() {
    if (streamCtl) streamCtl.abort();
    const ctl = streamCtl = new AbortController();
    try {
      const res = await fetch(API + '/api/admin/stream', { headers: { Authorization: 'Bearer ' + state.token }, signal: ctl.signal });
      if (res.status === 401) return signOut('Your session expired. Please sign in again.');
      if (!res.ok || !res.body) throw new Error('stream');
      setConn('live', 'Live');
      refresh();                                                // catch anything missed while disconnected
      const reader = res.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let i; while ((i = buf.indexOf('\n\n')) >= 0) { handleSSE(buf.slice(0, i)); buf = buf.slice(i + 2); }
      }
    } catch (e) { if (ctl.signal.aborted) return; }
    if (!ctl.signal.aborted) { setConn('warn', 'Reconnecting…'); setTimeout(() => { if (streamCtl === ctl) openStream(); }, 3000); }
  }
  function handleSSE(chunk) {
    let ev = 'message', data = '';
    chunk.split('\n').forEach(l => { if (l.startsWith('event:')) ev = l.slice(6).trim(); else if (l.startsWith('data:')) data += l.slice(5).trim(); });
    if (!data) return;
    let o; try { o = JSON.parse(data); } catch (e) { return; }
    if (ev === 'order') addOrder(o); else if (ev === 'update') { replaceOrder(o); render(); }
  }

  /* ---------------------------------------------------------------- start / sign in / sign out */
  function showApp() { $('login').hidden = true; $('app').hidden = false; syncSound(); }
  async function begin() {
    showApp();
    $('signout').hidden = state.mode === 'demo';
    if (state.mode === 'demo') {
      setConn('warn', 'Demo mode');
      $('banner').hidden = false;
      $('banner').innerHTML = LocalOrders.available()
        ? 'Demo mode: the order server is not running, so this dashboard shows orders placed in <b>this browser</b>. Run <code>npm start</code> in the backend folder for real storage and sign-in.'
        : 'This browser is blocking storage, so demo orders cannot be shown. Start the order server with <code>npm start</code>.';
      LocalOrders.onEvent(ev => { if (ev.type === 'order') addOrder(ev.order); else if (ev.type === 'update') { replaceOrder(ev.order); render(); } else refresh(); });
      await refresh(); pollTimer = setInterval(refresh, 4000);
    } else {
      $('banner').hidden = true;
      await refresh();
      if (!state.token) return;                                 // refresh may have signed us out
      openStream(); pollTimer = setInterval(refresh, 20000);
    }
    if (!audioEngine.muted && (!audioEngine.ctx || audioEngine.ctx.state !== 'running')) toast('Click anywhere once to turn on order alert sounds');
  }
  function signOut(msg) {
    store('gc-admin-token', null); state.token = null; if (streamCtl) streamCtl.abort(); clearInterval(pollTimer);
    state.loaded = false; state.orders = []; state.seen = new Set();
    $('app').hidden = true; $('login').hidden = false; $('login-err').textContent = msg || ''; $('pw').value = ''; $('pw').focus();
  }
  $('signout').addEventListener('click', () => signOut(''));
  $('login-form').addEventListener('submit', async e => {
    e.preventDefault(); const b = $('login-btn'); b.disabled = true; $('login-err').textContent = '';
    try {
      const r = await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: $('pw').value }) });
      state.token = r.token; store('gc-admin-token', r.token); await begin();
    } catch (err) { $('login-err').textContent = err.name === 'AbortError' ? 'The server did not answer. Is it running?' : (err.message || 'Could not sign in.'); }
    b.disabled = false;
  });

  (async function init() {
    try { await api('/api/admin/ping', { timeout: 2500 }); state.mode = 'server'; }
    catch (e) {
      if (e.status === 401) state.mode = 'server';             // server is up and wants a login
      else state.mode = 'demo';
    }
    if (state.mode === 'demo') return begin();
    state.token = store('gc-admin-token');
    if (state.token) { try { await api('/api/admin/orders'); return begin(); } catch (e) { state.token = null; store('gc-admin-token', null); } }
    $('login').hidden = false; $('pw').focus();
  })();
})();
