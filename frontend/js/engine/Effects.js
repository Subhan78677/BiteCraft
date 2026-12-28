/* Effects – steam, sparks, bubbles, fly-to-cart, confetti, card tilt, scroll reveal. */
const Effects = (() => {
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);

  /** Fill an .fx layer with category-appropriate particles. */
  function fill(el, kind) {
    if (!el || reduced()) return;
    let h = '';
    if (kind === 'steam') {
      for (let i = 0; i < 6; i++) h += `<span class="wisp" style="--x:${rand(34, 62)}%;--b:${rand(52, 66)}%;--d:${(i * .7).toFixed(2)}s;--t:${rand(3.6, 5.4).toFixed(2)}s;--dx:${rand(-26, 26).toFixed(0)}px"></span>`;
    } else if (kind === 'spark') {
      for (let i = 0; i < 6; i++) h += `<span class="wisp small" style="--x:${rand(38, 60)}%;--b:${rand(58, 70)}%;--d:${(i * .8).toFixed(2)}s;--t:${rand(3.4, 4.6).toFixed(2)}s;--dx:${rand(-18, 18).toFixed(0)}px"></span>`;
      for (let i = 0; i < 9; i++) h += `<span class="spark" style="--x:${rand(32, 66)}%;--b:${rand(60, 72)}%;--d:${rand(0, 2.4).toFixed(2)}s;--sx:${rand(-46, 46).toFixed(0)}px;--sy:${rand(34, 74).toFixed(0)}px"></span>`;
    } else if (kind === 'fizz') {
      for (let i = 0; i < 10; i++) h += `<span class="fizzdot" style="--x:${rand(36, 64)}%;--b:${rand(70, 80)}%;--d:${rand(0, 2.6).toFixed(2)}s;--t:${rand(1.6, 2.8).toFixed(2)}s;--dx:${rand(-22, 22).toFixed(0)}px;--s:${rand(3, 7).toFixed(1)}px"></span>`;
    }
    el.innerHTML = h;
  }

  /** Clone the picture and arc it into the cart button. */
  function flyToCart(srcEl, target, onDone) {
    if (!srcEl || !target || reduced()) { onDone && onDone(); return; }
    const a = srcEl.getBoundingClientRect(), b = target.getBoundingClientRect();
    const size = Math.min(a.width, a.height, 170);
    const clone = document.createElement('div');
    clone.className = 'fly';
    clone.innerHTML = srcEl.outerHTML;
    Object.assign(clone.style, { width: size + 'px', height: size + 'px', left: a.left + a.width / 2 - size / 2 + 'px', top: a.top + a.height / 2 - size / 2 + 'px' });
    document.body.appendChild(clone);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const anim = clone.animate([
      { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1, offset: 0 },
      { transform: `translate(${dx * .45}px,${dy * .45 - 90}px) scale(.7) rotate(120deg)`, opacity: 1, offset: .55 },
      { transform: `translate(${dx}px,${dy}px) scale(.12) rotate(300deg)`, opacity: .2, offset: 1 }
    ], { duration: 800, easing: 'cubic-bezier(.5,0,.3,1)' });
    anim.onfinish = () => { clone.remove(); onDone && onDone(); };
  }

  /** Burst of confetti on a full-screen canvas. */
  function confetti(canvas) {
    if (reduced()) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width = canvas.clientWidth * devicePixelRatio, h = canvas.height = canvas.clientHeight * devicePixelRatio;
    const cols = ['#ff5a1f', '#ffc93c', '#ff8a1f', '#fff4e2', '#e11d2e', '#7fd24a'];
    const ps = Array.from({ length: 150 }, () => ({
      x: w / 2, y: h * .35, vx: rand(-9, 9) * devicePixelRatio, vy: rand(-17, -4) * devicePixelRatio,
      s: rand(6, 12) * devicePixelRatio, r: rand(0, 6.28), vr: rand(-.3, .3), c: cols[Math.floor(Math.random() * cols.length)]
    }));
    let f = 0;
    (function tick() {
      ctx.clearRect(0, 0, w, h);
      ps.forEach(p => { p.vy += .35 * devicePixelRatio; p.x += p.vx; p.y += p.vy; p.vx *= .99; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); });
      if (++f < 170) requestAnimationFrame(tick); else ctx.clearRect(0, 0, w, h);
    })();
  }

  /** 3-D tilt that follows the pointer (desktop hover only). */
  function tilt(card) {
    if (reduced() || !window.matchMedia('(hover:hover)').matches) return;
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      card.style.setProperty('--rx', (-y * 7).toFixed(2) + 'deg');
      card.style.setProperty('--ry', (x * 9).toFixed(2) + 'deg');
      card.style.setProperty('--mx', (x + .5) * 100 + '%'); card.style.setProperty('--my', (y + .5) * 100 + '%');
    });
    card.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
  }

  /** Fade cards in as they scroll into view. Content stays visible if observer is unavailable. */
  function reveal(root = document) {
    const els = root.querySelectorAll('[data-reveal]:not(.in)');
    if (reduced() || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: .12 });
    els.forEach((e, i) => { e.style.setProperty('--i', i % 6); io.observe(e); });
  }

  return { fill, flyToCart, confetti, tilt, reveal };
})();
