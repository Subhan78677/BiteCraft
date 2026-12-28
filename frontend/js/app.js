/* BiteCraft app: menu, customizer, cart, checkout. Depends on MENU, audioEngine, FoodArt, Effects. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '$' + (Math.round(n * 100) / 100).toFixed(2);
  const ICON = { all: 'i-all', burger: 'i-burger', pizza: 'i-pizza', fries: 'i-fries', drink: 'i-drink' };
  const ITEM = Object.fromEntries(MENU.items.map(i => [i.id, i]));
  // Where the order server lives. Opened from a file or a dev server on another port (Live Server uses 5500), talk to :5000.
  const isDev = location.protocol === 'file:' || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port !== '5000');
  const API = window.GC_API !== undefined ? window.GC_API : (isDev ? 'http://localhost:5000' : '');

  const state = { cat: 'all', q: '', sort: 'featured', cart: [], mode: 'delivery', custom: null };
  try { state.cart = (JSON.parse(localStorage.getItem('gc-cart') || '[]')).filter(l => ITEM[l.id]); } catch (e) { state.cart = []; }
  const save = () => { try { localStorage.setItem('gc-cart', JSON.stringify(state.cart)); } catch (e) { /* storage blocked */ } };

  /* ---------------- pricing ---------------- */
  const addonsOf = (item, ids) => ids.map(id => item.addons.find(a => a.id === id)).filter(Boolean);   // same id twice = two helpings
  const namesOf = (item, ids) => { const m = new Map(); addonsOf(item, ids).forEach(a => m.set(a.name, (m.get(a.name) || 0) + 1)); return [...m].map(([n, c]) => c > 1 ? `${n} ×${c}` : n).join(', '); };
  const unit = l => { const it = ITEM[l.id]; return it.price + addonsOf(it, l.addons).reduce((s, a) => s + a.price, 0); };
  const flagsOf = (item, ids) => addonsOf(item, ids).map(a => a.flag);
  function totals(mode = state.mode) {
    const sub = state.cart.reduce((s, l) => s + unit(l) * l.qty, 0);
    const delivery = mode === 'delivery' && sub > 0 && sub < MENU.freeDeliveryOver ? MENU.deliveryFee : 0;
    const tax = sub * MENU.taxRate;
    return { sub, delivery, tax, total: sub + delivery + tax, count: state.cart.reduce((s, l) => s + l.qty, 0) };
  }

  /* ---------------- audio unlock + helpers ---------------- */
  const unlock = () => { audioEngine.init(); };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, unlock, { once: true, passive: true }));

  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast';
    t.innerHTML = `<svg><use href="#i-check"/></svg><span>${esc(msg)}</span>`;
    $('toasts').appendChild(t); setTimeout(() => t.remove(), 3200);
  }

  /* ---------------- modal / drawer plumbing ---------------- */
  let lastFocus = null, openCount = 0;
  const lock = on => { openCount += on ? 1 : -1; document.body.style.overflow = openCount > 0 ? 'hidden' : ''; };
  function openLayer(el, scrim = true) {
    lastFocus = document.activeElement; el.classList.add('open'); el.setAttribute('aria-hidden', 'false'); lock(true);
    if (scrim) $('scrim').classList.add('open');
    setTimeout(() => { const f = el.querySelector('input:not([type=hidden]),button:not(.close),textarea'); if (f && el.classList.contains('modal')) f.focus({ preventScroll: true }); }, 60);
  }
  function closeLayer(el) {
    if (!el.classList.contains('open')) return;
    el.classList.remove('open'); el.setAttribute('aria-hidden', 'true'); lock(false);
    if (!document.querySelector('.drawer.open')) $('scrim').classList.remove('open');
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  const closeAll = () => document.querySelectorAll('.modal.open,.drawer.open').forEach(closeLayer);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });
  $('scrim').addEventListener('click', closeAll);
  document.querySelectorAll('.modal').forEach(m => m.addEventListener('pointerdown', e => { if (e.target === m) closeLayer(m); }));
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { audioEngine.click(); closeLayer(b.closest('.modal')); }));

  /* ---------------- menu ---------------- */
  function renderTabs() {
    const tabs = [{ id: 'all', label: 'All' }, ...MENU.categories];
    $('tabs').innerHTML = tabs.map(c => {
      const shown = MENU.items.filter(i => !i.hidden), n = c.id === 'all' ? shown.length : shown.filter(i => i.cat === c.id).length;
      return `<button class="tab" role="tab" type="button" data-cat="${c.id}" aria-selected="${state.cat === c.id}"><svg><use href="#${ICON[c.id]}"/></svg>${c.label}<span class="n">${n}</span></button>`;
    }).join('');
  }
  function visibleItems() {
    let list = MENU.items.filter(i => !i.hidden && (state.cat === 'all' || i.cat === state.cat) && (!state.q || (i.name + ' ' + i.desc + ' ' + i.cat).toLowerCase().includes(state.q)));
    if (state.sort === 'low') list = [...list].sort((a, b) => a.price - b.price);
    if (state.sort === 'high') list = [...list].sort((a, b) => b.price - a.price);
    if (state.sort === 'kcal') list = [...list].sort((a, b) => a.kcal - b.kcal);
    return list;
  }
  const fxKind = cat => ({ burger: 'steam', pizza: 'steam', fries: 'spark', drink: 'fizz' }[cat]);

  function renderGrid() {
    const grid = $('menu-grid'), list = visibleItems();
    if (!list.length) { grid.innerHTML = `<div class="empty"><h3>Nothing matches "${esc(state.q)}"</h3><p>Try a different word, or clear the search.</p></div>`; return; }
    grid.innerHTML = list.map(i => `
      <article class="card glass" data-id="${i.id}" data-cat="${i.cat}" data-reveal>
        <div class="art" data-open>${i.tag ? `<span class="tag">${esc(i.tag)}</span>` : ''}<span class="kcal">${i.kcal} kcal</span><div class="fx" data-fx="${fxKind(i.cat)}"></div>${FoodArt.render(i)}</div>
        <div class="card-body"><h3>${esc(i.name)}</h3><p>${esc(i.desc)}</p></div>
        <div class="card-foot"><span class="price">${money(i.price)}</span>
          <div class="card-actions"><button class="mini" type="button" data-open>Customize</button><button class="mini hot" type="button" data-add aria-label="Add ${esc(i.name)} to cart"><svg><use href="#i-plus"/></svg></button></div></div>
      </article>`).join('');
    grid.querySelectorAll('.card').forEach(c => {
      Effects.fill(c.querySelector('.fx'), c.querySelector('.fx').dataset.fx);
      Effects.tilt(c);
      c.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') audioEngine.forCategory(c.dataset.cat, false); });
    });
    Effects.reveal(grid);
  }
  function refreshGrid() {
    const grid = $('menu-grid'); grid.style.opacity = 0; grid.style.transform = 'translateY(8px)';
    setTimeout(() => { renderGrid(); grid.style.opacity = 1; grid.style.transform = 'none'; }, 180);
  }
  $('tabs').addEventListener('click', e => {
    const b = e.target.closest('.tab'); if (!b) return;
    state.cat = b.dataset.cat; audioEngine.click(); if (state.cat !== 'all') audioEngine.forCategory(state.cat, true);
    renderTabs(); refreshGrid();
  });
  $('search').addEventListener('input', e => { state.q = e.target.value.trim().toLowerCase(); renderGrid(); });
  $('sort').addEventListener('change', e => { state.sort = e.target.value; audioEngine.click(); refreshGrid(); });
  $('menu-grid').addEventListener('click', e => {
    const card = e.target.closest('.card'); if (!card) return;
    const item = ITEM[card.dataset.id];
    if (e.target.closest('[data-add]')) { addToCart(item, [], 1, card.querySelector('.food-svg')); }
    else if (e.target.closest('[data-open]')) openCustom(item);
  });

  /* ---------------- customizer ---------------- */
  function drawCustomArt(pulse) {
    const c = state.custom, host = $('cm-art');
    const old = host.querySelector('.food-svg'); if (old) old.remove();
    host.insertAdjacentHTML('afterbegin', FoodArt.render(c.item, flagsOf(c.item, c.addons)));
    if (pulse) host.querySelector('.food-svg').classList.add('pulse');
  }
  function updateCustom() {
    const c = state.custom, ads = addonsOf(c.item, c.addons);
    const price = c.item.price + ads.reduce((s, a) => s + a.price, 0);
    $('cm-total').textContent = money(price * c.qty);
    $('cm-kcal').textContent = (c.item.kcal + ads.reduce((s, a) => s + a.kcal, 0)) * c.qty;
    $('cm-protein').textContent = (c.item.protein + ads.reduce((s, a) => s + a.protein, 0)) * c.qty;
    $('cm-qty').textContent = c.qty;
  }
  function openCustom(item, preset = []) {
    state.custom = { item, addons: [...preset], qty: 1 };
    $('cm-title').textContent = item.name; $('cm-desc').textContent = item.desc;
    $('cm-addons').innerHTML = item.addons.map(a => `
      <label class="addon"><input type="checkbox" value="${a.id}"${preset.includes(a.id) ? ' checked' : ''}><span class="box"><svg><use href="#i-check"/></svg></span><b>${esc(a.name)}</b><em>${a.price ? '+' + money(a.price) : 'Free'}</em></label>`).join('');
    drawCustomArt(false); updateCustom();
    Effects.fill($('cm-fx'), fxKind(item.cat));
    audioEngine.forCategory(item.cat, true);
    openLayer($('custom-modal'));
  }
  $('cm-addons').addEventListener('change', e => {
    const c = state.custom, id = e.target.value;
    c.addons = e.target.checked ? [...c.addons, id] : c.addons.filter(x => x !== id);
    drawCustomArt(true); updateCustom();
    e.target.checked ? (audioEngine.pop(), audioEngine.forCategory(c.item.cat, false)) : audioEngine.remove();
  });
  $('cm-minus').addEventListener('click', () => { const c = state.custom; if (c.qty > 1) { c.qty--; audioEngine.click(); updateCustom(); } });
  $('cm-plus').addEventListener('click', () => { const c = state.custom; if (c.qty < 20) { c.qty++; audioEngine.click(); updateCustom(); } });
  $('cm-add').addEventListener('click', () => {
    const c = state.custom, art = $('cm-art').querySelector('.food-svg');
    addToCart(c.item, c.addons, c.qty, art);
    setTimeout(() => closeLayer($('custom-modal')), 60);
  });

  /* ---------------- cart ---------------- */
  function addToCart(item, addons, qty, srcEl) {
    const ids = [...addons].sort(), key = item.id + '|' + ids.join(',');
    const ex = state.cart.find(l => l.key === key);
    if (ex) ex.qty = Math.min(50, ex.qty + qty); else state.cart.push({ key, id: item.id, addons: ids, qty });
    save(); audioEngine.forAdd(item.cat);
    Effects.flyToCart(srcEl, $('cart-btn'), () => { bump(); renderCart(); });
    if (!srcEl) { bump(); renderCart(); }
    renderCart();
    if (!$('builder-modal').classList.contains('open')) toast(`${qty > 1 ? qty + ' × ' : ''}${item.name} added`);   // the builder confirms in its own button
  }
  function bump() { const b = $('cart-btn'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }

  function totalsHtml(t, mode) {
    return `<div><span>Subtotal</span><span>${money(t.sub)}</span></div>
      <div><span>${mode === 'pickup' ? 'Pickup' : 'Delivery'}</span><span>${t.delivery ? money(t.delivery) : 'Free'}</span></div>
      <div><span>Tax (${Math.round(MENU.taxRate * 100)}%)</span><span>${money(t.tax)}</span></div>
      <div class="grand"><span>Total</span><span>${money(t.total)}</span></div>`;
  }
  function renderCart() {
    const t = totals(), box = $('cart-lines');
    $('cart-count').textContent = t.count; $('bd-bag-n').textContent = t.count; $('bd-bag-n').hidden = !t.count;
    if (!state.cart.length) {
      box.innerHTML = `<div class="cart-empty">${FoodArt.render(ITEM['f-classic'])}<h3>Your cart is empty</h3><p>Add a burger or a pizza and it lands here.</p></div>`;
      $('free-ship').innerHTML = ''; $('cart-totals').innerHTML = ''; $('checkout-btn').disabled = true; return;
    }
    $('checkout-btn').disabled = false;
    box.innerHTML = state.cart.map(l => {
      const it = ITEM[l.id], names = namesOf(it, l.addons);
      return `<div class="line" data-key="${esc(l.key)}"><div class="line-art">${FoodArt.render(it, flagsOf(it, l.addons))}</div>
        <div class="line-mid"><h4>${esc(it.name)}</h4>${names ? `<small>${esc(names)}</small>` : ''}
          <div class="qty"><button type="button" data-d="-1" aria-label="Fewer">−</button><output>${l.qty}</output><button type="button" data-d="1" aria-label="More">+</button></div>
          <button class="rm" type="button" data-rm>Remove</button></div>
        <div class="lp">${money(unit(l) * l.qty)}</div></div>`;
    }).join('');
    const left = MENU.freeDeliveryOver - t.sub;
    $('free-ship').innerHTML = `<div style="font-size:.84rem;color:var(--muted)">${left > 0 ? `Add <b style="color:var(--mustard)">${money(left)}</b> for free delivery` : 'You have free delivery'}</div><div class="free-bar"><i style="width:${Math.min(100, t.sub / MENU.freeDeliveryOver * 100)}%"></i></div>`;
    $('cart-totals').innerHTML = totalsHtml(t, 'delivery');
  }
  $('cart-lines').addEventListener('click', e => {
    const row = e.target.closest('.line'); if (!row) return;
    const l = state.cart.find(x => x.key === row.dataset.key); if (!l) return;
    const d = e.target.closest('[data-d]');
    if (d) { l.qty += +d.dataset.d; audioEngine.click(); if (l.qty < 1) l.qty = 1; if (l.qty > 50) l.qty = 50; save(); renderCart(); }
    else if (e.target.closest('[data-rm]')) {
      audioEngine.remove(); row.classList.add('out');
      setTimeout(() => { state.cart = state.cart.filter(x => x !== l); save(); renderCart(); }, 280);
    }
  });
  $('cart-btn').addEventListener('click', () => { audioEngine.whoosh(true); renderCart(); openLayer($('drawer')); });
  $('drawer-close').addEventListener('click', () => { audioEngine.whoosh(false); closeLayer($('drawer')); });

  /* ---------------- checkout ---------------- */
  function refreshCheckout() {
    const t = totals(state.mode);
    $('sum-list').innerHTML = state.cart.map(l => { const it = ITEM[l.id], n = namesOf(it, l.addons);
      return `<div class="sum-row"><span>${l.qty} × ${esc(it.name)}${n ? `<small>${esc(n)}</small>` : ''}</span><span>${money(unit(l) * l.qty)}</span></div>`; }).join('');
    $('sum-totals').innerHTML = totalsHtml(t, state.mode);
    $('co-total').textContent = money(t.total); $('sum-mini').textContent = money(t.total);
    $('addr-wrap').hidden = state.mode === 'pickup';
  }
  $('checkout-btn').addEventListener('click', () => {
    if (!state.cart.length) return;
    audioEngine.click(); closeLayer($('drawer'));
    $('co-form').hidden = false; $('co-summary').hidden = false; $('co-success').hidden = true; $('co-panel').style.display = '';
    $('e-form').textContent = ''; setSummary(false); refreshCheckout();
    setTimeout(() => openLayer($('checkout-modal')), 200);
  });
  function setSummary(open) { $('co-summary').classList.toggle('open', open); $('sum-toggle').setAttribute('aria-expanded', String(open)); }
  $('sum-toggle').addEventListener('click', () => { const open = !$('co-summary').classList.contains('open'); setSummary(open); open ? audioEngine.whoosh(true) : audioEngine.whoosh(false); });
  $('co-form').addEventListener('change', e => { if (e.target.name === 'mode') { state.mode = e.target.value; audioEngine.click(); refreshCheckout(); } else if (e.target.name === 'pay') audioEngine.click(); });

  function validate(f) {
    const v = n => f.elements[n].value.trim(), errs = {};
    if (v('name').length < 2) errs.name = 'Enter your full name.';
    const digits = v('phone').replace(/[\s\-()+]/g, '');
    if (!/^\d{10,15}$/.test(digits)) errs.phone = 'Enter a phone number with 10 to 15 digits.';
    if (v('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email'))) errs.email = 'That email address looks incomplete.';
    if (state.mode === 'delivery' && v('address').length < 8) errs.addr = 'Enter your full delivery address.';
    return errs;
  }
  $('co-form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, errs = validate(f);
    ['name', 'phone', 'email', 'addr'].forEach(k => { $('e-' + k).textContent = errs[k] || ''; });
    ['f-name', 'f-phone', 'f-email', 'f-addr'].forEach(id => $(id).classList.remove('bad'));
    Object.keys(errs).forEach(k => $('f-' + k).classList.add('bad'));
    if (Object.keys(errs).length) { audioEngine.remove(); $('f-' + Object.keys(errs)[0]).focus(); return; }

    const btn = $('co-submit'); btn.disabled = true; btn.firstChild.textContent = 'Placing order… ';
    const t = totals(state.mode);
    const payload = {
      mode: state.mode, payment: f.elements.pay.value, note: f.elements.note.value.trim(),
      customer: { name: f.elements.name.value.trim(), phone: f.elements.phone.value.trim(), email: f.elements.email.value.trim(), address: f.elements.address.value.trim() },
      items: state.cart.map(l => ({ id: l.id, qty: l.qty, addons: l.addons })), clientTotal: +t.total.toFixed(2)
    };
    // Snapshot of what was ordered, with names, for the admin's order card (also used if the server is offline).
    const record = {
      customer: payload.customer, mode: payload.mode, payment: payload.payment, note: payload.note,
      subtotal: +t.sub.toFixed(2), delivery_fee: +t.delivery.toFixed(2), tax: +t.tax.toFixed(2), total: +t.total.toFixed(2),
      items: state.cart.map(l => { const it = ITEM[l.id]; return { id: l.id, name: it.name, qty: l.qty, addons: addonsOf(it, l.addons).map(a => a.name), unit_price: +unit(l).toFixed(2) }; })
    };
    let orderId, synced = false;
    try {
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 4000);
      const res = await fetch(API + '/api/orders/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ctl.signal });
      clearTimeout(to);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.orderId) { orderId = data.orderId; synced = true; }
      else if ([400, 422, 429].includes(res.status) && data.error) throw Object.assign(new Error(data.error || 'The order was rejected.'), { rejected: true });
    } catch (err) {
      if (err.rejected) { $('e-form').textContent = err.message; btn.disabled = false; btn.firstChild.textContent = 'Place order · '; return; }
      /* server unreachable: keep the demo working offline */
    }
    if (!orderId) {                                   // server unreachable: save in this browser so the admin tab can still see it
      orderId = LocalOrders.available() ? LocalOrders.save(record).id : 'GC-' + Math.floor(1000 + Math.random() * 9000);
    }
    showSuccess(String(orderId), t, payload, synced);
    btn.disabled = false; btn.firstChild.textContent = 'Place order · ';
  });

  function showSuccess(orderId, t, p, synced) {
    const eta = p.mode === 'pickup' ? '15–20 min' : '25–35 min';
    $('co-form').hidden = true; $('co-summary').hidden = true;
    const s = $('co-success'); s.hidden = false; $('co-panel').style.display = 'flex';
    s.innerHTML = `<svg class="check" viewBox="0 0 100 100" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="50" cy="50" r="46" stroke="#7fd24a" stroke-width="5"/><path d="M30 52l14 14 27-30" stroke="#7fd24a" stroke-width="7"/></svg>
      <h3 id="co-title">Order placed</h3>
      <p>Thanks, ${esc(p.customer.name.split(' ')[0])}. The kitchen is firing your ${p.items.reduce((n, i) => n + i.qty, 0)} item${p.items.reduce((n, i) => n + i.qty, 0) > 1 ? 's' : ''} now.</p>
      <div class="order-no">Order #${esc(orderId)}</div>
      <div class="eta"><svg width="18" height="18"><use href="#i-clock"/></svg>${p.mode === 'pickup' ? 'Ready for pickup' : 'Arriving'} in about ${eta} · ${money(t.total)} to pay by ${p.payment}</div>
      <div class="progress"><i style="--k:0"></i><i style="--k:1"></i><i style="--k:2"></i></div>
      <div class="steps-lbl"><span>Received</span><span>Cooking</span><span>${p.mode === 'pickup' ? 'Ready' : 'On the way'}</span></div>
      ${synced ? '' : '<p style="font-size:.78rem;color:var(--faint)">Demo mode: the order server is not running, so this order is saved in this browser only. Open the admin dashboard in this same browser to see it.</p>'}
      <button class="btn btn-hot" type="button" id="co-done" style="margin-top:14px">Back to the menu</button>`;
    $('co-done').addEventListener('click', () => { closeLayer($('checkout-modal')); document.getElementById('menu').scrollIntoView({ behavior: 'smooth' }); });
    state.cart = []; save(); renderCart();
    audioEngine.chime(); setTimeout(() => audioEngine.sizzle(true), 500);
    Effects.confetti($('confetti'));
  }

  /* ---------------- hero ---------------- */
  function renderHero() {
    const mk = (id, flags = []) => FoodArt.render(ITEM[id], flags);
    const set = (el, id, flags, cat) => {
      const node = $(el); node.innerHTML = mk(id, flags);
      const go = () => openCustom(ITEM[id]);
      node.addEventListener('click', go);
      node.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      node.addEventListener('pointerenter', () => audioEngine.forCategory(cat, false));
    };
    set('hero-main', 'b-double', [], 'burger'); set('orbit-1', 'p-pepperoni', [], 'pizza'); set('orbit-2', 'f-classic', [], 'fries'); set('orbit-3', 'd-cola', [], 'drink');
    Effects.fill($('hero-fx'), 'steam');
    $('sticker-price').textContent = money(ITEM['b-double'].price);
    const words = ['Smashed beef', 'Wood-fired pizza', 'Hand-cut fries', 'Ice-cold drinks', 'Made to order', 'Crispy chicken', 'Thick shakes', 'Hot in 30 minutes'];
    const row = words.map(w => `<span>${w}</span>`).join('');
    $('marquee').innerHTML = row + row;
  }
  $('hero-surprise').addEventListener('click', () => { const pool = MENU.items.filter(i => !i.hidden), it = pool[Math.floor(Math.random() * pool.length)]; audioEngine.pop(); openCustom(it); });
  $('hero-order').addEventListener('click', () => audioEngine.click());


  /* ---------------- burger builder ---------------- */
  const BD_TOPPINGS = ['cheddar', 'bacon', 'lettuce', 'tomato', 'pickles', 'onion', 'egg', 'jalapeno'];
  const BD_MAX_EACH = 3, BD_MAX_ALL = 12;
  const bd = { base: 'beef', counts: {}, done: false, prevKeys: new Set(), timers: [] };
  const bdItem = () => ITEM['b-build-' + bd.base];
  const bdIds = () => BD_TOPPINGS.flatMap(id => Array(bd.counts[id] || 0).fill(id));
  const bdAll = () => Object.values(bd.counts).reduce((a, b) => a + b, 0);
  const bdPrice = () => { const it = bdItem(), extra = addonsOf(it, bdIds()).reduce((s, a) => s + a.price, 0); return { extra, total: it.price + extra }; };
  const bdClear = () => { bd.timers.forEach(clearTimeout); bd.timers = []; };
  const bdLater = (fn, ms) => bd.timers.push(setTimeout(fn, ms));

  function bdRenderChips() {
    $('bd-chips').innerHTML = BD_TOPPINGS.map(id => {
      const a = bdItem().addons.find(x => x.id === id), n = bd.counts[id] || 0;
      return `<div class="chip${n ? ' on' : ''}" data-id="${id}">
        <button type="button" class="chip-main" data-act="add" aria-pressed="${n > 0}" aria-label="Add ${esc(a.name)}${n ? ` (${n} added)` : ''}" ${bd.done ? 'disabled' : ''}>
          <span class="chip-ico">${FoodArt.icon(id)}${n ? `<span class="badge ok">${n > 1 ? n : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>'}</span>` : ''}</span>
          <span class="chip-name">${esc(a.name)}</span><span class="chip-price">+${money(a.price)}</span>
        </button>
        ${n && !bd.done ? `<button type="button" class="badge minus" data-act="minus" aria-label="Remove one ${esc(a.name)}">−</button>` : ''}
      </div>`;
    }).join('');
  }
  function bdRenderArt(animate = true) {
    const host = $('bd-art');
    host.innerHTML = FoodArt.stackSvg({ base: bd.base, counts: bd.counts, bun: bd.done, plate: true });
    const keys = new Set([...host.querySelectorAll('.lyr')].map(g => g.dataset.k));
    if (animate) host.querySelectorAll('.lyr').forEach(g => { if (!bd.prevKeys.has(g.dataset.k)) g.classList.add('drop'); });
    bd.prevKeys = keys;
  }
  function bdRenderPrice(prevExtra) {
    const { extra, total } = bdPrice();
    $('bd-total').textContent = money(total);
    const d = $('bd-delta'); d.hidden = !extra; d.textContent = '+' + money(extra);
    const tot = $('bd-total'); tot.classList.remove('tick'); void tot.offsetWidth; if (prevExtra !== undefined && prevExtra !== extra) tot.classList.add('tick');
  }
  function bdSetButton(mode) {   // 'add' | 'added' | 'view'
    const b = $('bd-add'), n = state.cart.reduce((s, l) => s + l.qty, 0);
    b.classList.toggle('done', mode === 'added'); b.classList.toggle('view', mode === 'view'); b.dataset.mode = mode;
    $('bd-label').innerHTML = mode === 'added' ? '<svg width="20" height="20"><use href="#i-check"/></svg>Added to your order' : mode === 'view' ? `<span class="vb">${n}</span>View order` : 'Add to order';
    b.querySelector('.bd-price').style.visibility = mode === 'add' ? 'visible' : 'hidden';
  }
  function bdStatus(html) { $('bd-status').innerHTML = html || ''; }
  function bdReset(keepBase = true) {
    bdClear(); bd.done = false; bd.counts = {}; bd.prevKeys = new Set(); if (!keepBase) bd.base = 'beef';
    document.querySelectorAll('.bd-seg button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.base === bd.base)));
    $('bd-fx').innerHTML = ''; bdStatus('Tap an ingredient to stack it on.');
    bdRenderChips(); bdRenderArt(true); bdRenderPrice(); bdSetButton('add');
  }
  function openBuilder() { bdReset(true); audioEngine.whoosh(true); openLayer($('builder-modal')); }

  function bdSoundFor(id) {
    if (id === 'bacon') audioEngine.sizzle(false);
    else if (id === 'egg') audioEngine.fry(false);
    else if (id === 'cheddar') audioEngine.pop();
    else audioEngine.crunch(false);
    setTimeout(() => audioEngine.drop(false), 260);   // lands as the layer reaches the plate
  }
  $('bd-chips').addEventListener('click', e => {
    if (bd.done) return;
    const chip = e.target.closest('.chip'), btn = e.target.closest('[data-act]'); if (!chip || !btn) return;
    const id = chip.dataset.id, prev = bdPrice().extra, n = bd.counts[id] || 0;
    if (btn.dataset.act === 'add') {
      if (n >= BD_MAX_EACH || bdAll() >= BD_MAX_ALL) { audioEngine.remove(); toast(n >= BD_MAX_EACH ? 'Three helpings is the limit' : 'That burger is stacked to the limit'); return; }
      bd.counts[id] = n + 1; bdSoundFor(id);
    } else { bd.counts[id] = n - 1; if (!bd.counts[id]) delete bd.counts[id]; audioEngine.remove(); }
    bdRenderChips(); bdRenderArt(true); bdRenderPrice(prev); bdStatus(bdAll() ? '' : 'Tap an ingredient to stack it on.');
  });
  document.querySelector('.bd-seg').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || bd.done || b.dataset.base === bd.base) return;
    const prev = bdPrice().extra; bd.base = b.dataset.base;
    document.querySelectorAll('.bd-seg button').forEach(x => x.setAttribute('aria-checked', String(x === b)));
    bd.prevKeys.delete('base'); bdRenderArt(true); bdRenderPrice(prev);
    audioEngine.sizzle(true); setTimeout(() => audioEngine.drop(true), 260);
  });
  $('bd-add').addEventListener('click', () => {
    const b = $('bd-add');
    if (b.dataset.mode === 'view') { closeLayer($('builder-modal')); setTimeout(() => { renderCart(); openLayer($('drawer')); }, 250); return; }
    if (bd.done) return;
    addToCart(bdItem(), bdIds(), 1, null);
    bd.done = true; bdSetButton('added'); bdRenderChips(); bdStatus('Plating it up…');
    bdLater(() => { bdRenderArt(true); audioEngine.drop(true); }, 450);                       // bun lands on top
    bdLater(() => { Effects.fill($('bd-fx'), 'steam'); bdStatus('Hot and ready · <button type="button" class="bd-again" id="bd-again">Make another</button>'); audioEngine.sizzle(false); }, 1050);
    bdLater(() => bdSetButton('view'), 1900);
  });
  $('bd-stage').addEventListener('click', e => { if (e.target.id === 'bd-again') { audioEngine.click(); bdReset(true); } });
  $('bd-bag').addEventListener('click', () => { closeLayer($('builder-modal')); setTimeout(() => { audioEngine.whoosh(true); renderCart(); openLayer($('drawer')); }, 250); });
  document.querySelector('#builder-modal [data-close]').addEventListener('click', bdClear);
  $('hero-build').addEventListener('click', openBuilder);
  $('bp-open').addEventListener('click', openBuilder);

  /* ---------------- sound toggle ---------------- */
  function syncSound() { const b = $('sound-btn'); b.classList.toggle('muted', audioEngine.muted); b.setAttribute('aria-pressed', String(audioEngine.muted)); b.setAttribute('aria-label', audioEngine.muted ? 'Unmute sounds' : 'Mute sounds'); }
  $('sound-btn').addEventListener('click', () => { const on = audioEngine.toggle(); syncSound(); if (on) { audioEngine.click(); audioEngine.sizzle(false); } });

  /* ripple on buttons */
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('.btn'); if (!b) return;
    const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) / 2, el = document.createElement('span');
    el.className = 'ripple'; Object.assign(el.style, { width: s + 'px', height: s + 'px', left: e.clientX - r.left - s / 2 + 'px', top: e.clientY - r.top - s / 2 + 'px' });
    b.appendChild(el); setTimeout(() => el.remove(), 650);
  });
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', () => audioEngine.click()));

  /* ---------------- boot ---------------- */
  FoodArt.inject(); $('bp-art').innerHTML = FoodArt.render(ITEM['b-build-beef'], ['bacon', 'cheddar', 'egg', 'tomato', 'lettuce']); renderHero(); renderTabs(); renderGrid(); renderCart(); syncSound(); Effects.reveal(document);
  $('menu-grid').style.transition = 'opacity .2s ease, transform .2s ease';
})();
