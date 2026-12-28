/*
 * FoodArt – renders each dish as layered SVG (gradients, grain filters, specular highlights).
 * Nothing is a stock photo: every layer is generated from the item's options, so adding
 * "extra cheese" or "bacon" in the customizer visibly changes the picture.
 */
const FoodArt = (() => {
  const NS = 'http://www.w3.org/2000/svg';

  /* seeded random so a dish looks identical on every render */
  const hash = s => { let h = 1779033703; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return h >>> 0; };
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const f = n => Math.round(n * 10) / 10;

  /* ------------------------------------------------------------------ shared defs */
  const stops = a => a.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op != null ? ` stop-opacity="${op}"` : ''}/>`).join('');
  const lin = (id, a, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops(a)}</linearGradient>`;
  const rad = (id, a, cx = .35, cy = .3, r = .75) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(a)}</radialGradient>`;

  const DEFS = `
  <svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
    ${rad('gBunTop', [[0, '#f7c36e'], [.45, '#d98a2c'], [1, '#8a470f']], .35, .22, .85)}
    ${lin('gBunBot', [[0, '#e9a549'], [1, '#a65c17']])}
    ${lin('gPatty', [[0, '#6b3a22'], [.5, '#3e1f12'], [1, '#22100a']])}
    ${lin('gCheese', [[0, '#ffe27a'], [.5, '#ffbf1f'], [1, '#e8930a']])}
    ${lin('gLettuce', [[0, '#b9ec6b'], [.5, '#6fc23a'], [1, '#3d8f22']])}
    ${rad('gTomato', [[0, '#ff6a4d'], [.6, '#e0301f'], [1, '#a31a10']], .4, .3, .8)}
    ${lin('gPickle', [[0, '#a6c95a'], [1, '#4f7a22']])}
    ${lin('gBacon', [[0, '#f08a6b'], [.5, '#c4442a'], [1, '#7c2414']])}
    ${lin('gChicken', [[0, '#f6c35a'], [.5, '#d9892a'], [1, '#9a5413']])}
    ${lin('gBBQ', [[0, '#7a2f12'], [1, '#2a0d05']])}
    ${rad('gCrust', [[0, '#f2c277'], [.7, '#d58f3b'], [1, '#9b5a1d']], .5, .5, .55)}
    ${rad('gSauce', [[0, '#d8452a'], [1, '#a82414']], .5, .5, .6)}
    ${rad('gCheesePz', [[0, '#fff0b8'], [.7, '#f8d777'], [1, '#e5a93a']], .35, .3, .8)}
    ${rad('gMozz', [[0, '#fffdf3'], [.8, '#f6efd6'], [1, '#e2d6ae']], .35, .3, .8)}
    ${rad('gPep', [[0, '#e0503a'], [.6, '#b8261a'], [1, '#7b1409']], .38, .32, .8)}
    ${rad('gMush', [[0, '#f3e6d0'], [1, '#c9ac86']], .4, .3, .8)}
    ${rad('gOlive', [[0, '#4a3a4d'], [1, '#17101a']], .4, .3, .8)}
    ${rad('gJal', [[0, '#9fd35c'], [1, '#4c8a22']], .4, .3, .8)}
    ${lin('gFry', [[0, '#ffe08a'], [.5, '#f4b93e'], [1, '#d58a1a']], 1, 0)}
    ${lin('gFryDark', [[0, '#e0a43c'], [1, '#a9691a']], 1, 0)}
    ${lin('gCarton', [[0, '#ff4a3d'], [.5, '#e11d2e'], [1, '#a50f1d']], 1, 0)}
    ${lin('gCheeseSauce', [[0, '#ffd451'], [1, '#f19a0c']])}
    ${lin('gGlass', [[0, '#ffffff', .55], [.18, '#ffffff', .1], [.8, '#ffffff', .05], [1, '#ffffff', .4]], 1, 0)}
    ${lin('gCola', [[0, '#5a2a14'], [.5, '#2a1208'], [1, '#12070a']], 1, 0)}
    ${lin('gLime', [[0, '#e9f78a'], [1, '#7fc440']], 1, 0)}
    ${lin('gChoc', [[0, '#7a4a30'], [.55, '#4e2a1a'], [1, '#2c150c']], 1, 0)}
    ${lin('gStraw', [[0, '#ffc0cf'], [.5, '#ff7fa0'], [1, '#e04a74']], 1, 0)}
    ${lin('gCream', [[0, '#ffffff'], [1, '#f1e6d6']])}
    ${rad('gCherry', [[0, '#ff6b7d'], [.5, '#d4122e'], [1, '#6f0618']], .35, .3, .8)}
    ${rad('gYolk', [[0, '#ffc23a'], [.6, '#ff9a14'], [1, '#e06a00']], .35, .3, .8)}
    ${lin('gPlate', [[0, '#5a6678'], [.5, '#3a4455'], [1, '#262d3a']])}
    ${rad('gIce', [[0, '#ffffff', .75], [1, '#cfeaff', .35]], .3, .25, .9)}
    <filter id="blur8" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="8"/></filter>
    <filter id="blur3"><feGaussianBlur stdDeviation="3"/></filter>
    <filter id="blur1"><feGaussianBlur stdDeviation="1"/></filter>
    <!-- rough, grainy meat / crust texture -->
    <filter id="rough" x="-8%" y="-25%" width="116%" height="150%">
      <feTurbulence type="fractalNoise" baseFrequency="0.05 0.22" numOctaves="3" seed="4" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="9" result="d"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="9" result="g"/>
      <feColorMatrix in="g" type="saturate" values="0" result="gg"/>
      <feBlend in="d" in2="gg" mode="multiply" result="b"/>
      <feComposite in="b" in2="d" operator="in"/>
    </filter>
    <filter id="crisp" x="-8%" y="-25%" width="116%" height="150%">
      <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="4" seed="2" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="12" result="d"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="3" seed="7" result="g"/>
      <feColorMatrix in="g" type="saturate" values="0" result="gg"/>
      <feBlend in="d" in2="gg" mode="multiply" result="b"/>
      <feComposite in="b" in2="d" operator="in"/>
    </filter>
    <filter id="wobble" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="5" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="8"/>
    </filter>
    <filter id="bunGrain" x="-2%" y="-2%" width="104%" height="104%">
      <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="11" result="g"/>
      <feColorMatrix in="g" type="saturate" values="0" result="gg"/>
      <feComponentTransfer in="gg" result="gl"><feFuncA type="linear" slope="0" intercept="1"/><feFuncR type="linear" slope=".35" intercept=".72"/><feFuncG type="linear" slope=".35" intercept=".72"/><feFuncB type="linear" slope=".35" intercept=".72"/></feComponentTransfer>
      <feBlend in="SourceGraphic" in2="gl" mode="multiply" result="b"/>
      <feComposite in="b" in2="SourceGraphic" operator="in"/>
    </filter>
    <pattern id="strawStripe" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="16" height="16" fill="#fff"/><rect width="8" height="16" fill="#ff6a8e"/></pattern>
  </defs></svg>`;

  let injected = false;
  function inject() {
    if (injected) return; injected = true;
    const d = document.createElement('div'); d.innerHTML = DEFS; document.body.prepend(d.firstElementChild);
  }

  /* ------------------------------------------------------------------ BURGER */
  function burger(o, r) {
    const out = [];
    let y = 322;
    const shift = [];                       // layers drawn bottom-up
    out.push(`<ellipse cx="200" cy="336" rx="150" ry="13" fill="#000" opacity=".4" filter="url(#blur8)"/>`);

    // bottom bun
    out.push(`<path d="M66,${y - 12} Q66,${y} 92,${y} L308,${y} Q334,${y} 334,${y - 12} L334,${y - 24} Q334,${y - 36} 308,${y - 36} L92,${y - 36} Q66,${y - 36} 66,${y - 24}Z" fill="url(#gBunBot)" filter="url(#bunGrain)"/>
      <path d="M80,${y - 33} L320,${y - 33}" stroke="#ffd994" stroke-width="3" opacity=".5" stroke-linecap="round"/>`);
    y -= 36;

    if (o.mayo) { out.push(`<path d="M72,${y} q12,-9 24,0 t24,0 t24,0 t24,0 t24,0 t24,0 t24,0 t24,0 t24,0 t24,0 t24,0 t24,0 t10,0 v6 h-260z" fill="#fff6dc"/>`); y -= 4; }

    const patty = () => {
      const t = y - 32;
      out.push(`<g filter="url(#rough)"><rect x="60" y="${t}" width="280" height="36" rx="16" fill="url(#gPatty)"/></g>
        <path d="M80,${t + 8} Q200,${t + 2} 320,${t + 8}" stroke="#9a5a35" stroke-width="3" fill="none" opacity=".55" stroke-linecap="round"/>
        ${[0, 1, 2, 3, 4].map(i => `<path d="M${100 + i * 52},${t + 6} l16,22" stroke="#120804" stroke-width="3.5" opacity=".5" stroke-linecap="round"/>`).join('')}`);
      y = t + 6;
    };
    const chicken = () => {
      const t = y - 50;
      out.push(`<g filter="url(#crisp)"><path d="M52,${t + 26} Q52,${t + 2} 110,${t + 4} Q200,${t - 6} 290,${t + 4} Q348,${t + 4} 348,${t + 28} Q348,${t + 54} 290,${t + 52} Q200,${t + 58} 110,${t + 52} Q52,${t + 54} 52,${t + 26}Z" fill="url(#gChicken)"/></g>
        <path d="M90,${t + 14} Q200,${t + 4} 310,${t + 14}" stroke="#ffe3a0" stroke-width="4" fill="none" opacity=".55" stroke-linecap="round"/>`);
      y = t + 8;
    };
    const cheese = () => {
      const t = y - 12;
      out.push(`<path d="M58,${t} L342,${t} L342,${t + 10} L326,${t + 10} Q322,${t + 34} 306,${t + 34} Q292,${t + 32} 292,${t + 12} L110,${t + 12} Q104,${t + 28} 90,${t + 28} Q76,${t + 26} 74,${t + 12} L58,${t + 12}Z" fill="url(#gCheese)"/>
        <path d="M66,${t + 3} L334,${t + 3}" stroke="#fff3b0" stroke-width="3" opacity=".7" stroke-linecap="round"/>`);
      y = t + 5;
    };
    const bacon = () => {
      const t = y - 11;
      out.push(`<path d="M44,${t + 5} q18,-12 36,0 t36,0 t36,0 t36,0 t36,0 t36,0 t36,0 t36,0 t18,-4 v11 q-18,10 -36,0 t-36,0 t-36,0 t-36,0 t-36,0 t-36,0 t-36,0 t-36,0 t-18,4z" fill="url(#gBacon)"/>
        <path d="M60,${t + 7} h280" stroke="#ffb59c" stroke-width="2" opacity=".5" stroke-dasharray="26 14"/>`);
      y = t + 4;
    };
    const tomato = (n = 1) => {
      for (let i = 0; i < n; i++) {
        const t = y - 16;
        out.push(`<rect x="${82 + i * 6}" y="${t}" width="${236 - i * 12}" height="19" rx="9" fill="url(#gTomato)"/>
          <rect x="${96 + i * 6}" y="${t + 5}" width="${208 - i * 12}" height="6" rx="3" fill="#ff9b78" opacity=".55"/>
          ${[0, 1, 2, 3, 4, 5].map(k => `<ellipse cx="${112 + k * 34 + i * 4}" cy="${t + 8}" rx="3" ry="1.8" fill="#ffe6a6" opacity=".9"/>`).join('')}`);
        y = t + 5;
      }
    };
    const onion = () => {
      const t = y - 12;
      out.push(`<path d="M80,${t + 6} q16,-14 32,0 t32,0 t32,0 t32,0 t32,0 t32,0 t32,0 t24,-2" stroke="#e8c6ee" stroke-width="7" fill="none" stroke-linecap="round" opacity=".95"/>
        <path d="M84,${t + 8} q16,-14 32,0 t32,0 t32,0 t32,0 t32,0 t32,0 t32,0" stroke="#ffffff" stroke-width="2" fill="none" opacity=".6"/>`);
      y = t + 3;
    };
    const pickles = () => {
      const t = y - 11;
      out.push([0, 1, 2, 3].map(i => `<ellipse cx="${108 + i * 62}" cy="${t + 6}" rx="26" ry="6.5" fill="url(#gPickle)" transform="rotate(${(i % 2 ? 2 : -2)} ${108 + i * 62} ${t + 6})"/><ellipse cx="${108 + i * 62}" cy="${t + 4.6}" rx="21" ry="3" fill="#d4ec92" opacity=".5"/>`).join(''));
      y = t + 3;
    };
    const lettuce = () => {
      const t = y - 24; let top = `M40,${t + 16}`, bot = '';
      for (let x = 40; x < 360; x += 26) top += ` q13,${-(10 + r() * 12)} 26,${r() * 6 - 3}`;
      for (let x = 360; x > 40; x -= 26) bot += ` q-13,${14 + r() * 6} -26,${r() * 4 - 2}`;
      out.push(`<path d="${top} L360,${t + 20}${bot}Z" fill="url(#gLettuce)"/>
        <path d="M60,${t + 14} q40,-8 80,0 t80,0 t80,0" stroke="#d9ff9a" stroke-width="2.5" fill="none" opacity=".6"/>`);
      y = t + 8;
    };
    const bbq = () => {
      out.push(`<path d="M72,${y + 2} Q200,${y - 10} 328,${y + 2} L322,${y + 12} q-8,16 -16,0 q-60,6 -120,0 q-6,20 -16,4 q-30,4 -60,-2z" fill="url(#gBBQ)"/><path d="M96,${y + 2} Q200,${y - 6} 300,${y + 2}" stroke="#c4673a" stroke-width="2.5" fill="none" opacity=".55"/>`);
    };

    // assemble
    if (o.chicken) { chicken(); if (o.cheese) cheese(); }
    else {
      const n = (o.patties || 1) + (o.patty2 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        patty();
        if (o.cheese || (i === 0 && o.cheese2)) cheese();
        if (i === 0 && o.cheese2 && o.cheese) cheese();
      }
    }
    if (o.bacon) bacon();
    if (o.bbq) bbq();
    if (o.onion) onion();
    if (o.tomato || o.tomato2) tomato(o.tomato2 ? 2 : 1);
    if (o.pickle) pickles();
    if (o.lettuce) lettuce();

    // sesame top bun
    const b = y + 8;
    const dome = `M58,${b} L342,${b} C346,${b - 72} 276,${b - 112} 200,${b - 112} C124,${b - 112} 54,${b - 72} 58,${b}Z`;
    out.push(`<path d="${dome}" fill="url(#gBunTop)" filter="url(#bunGrain)"/>
      <path d="M58,${b} L342,${b}" stroke="#7a3d0c" stroke-width="5" opacity=".45"/>
      <path d="M96,${b - 62} C112,${b - 94} 150,${b - 106} 188,${b - 106}" stroke="#fff0c8" stroke-width="9" fill="none" opacity=".45" stroke-linecap="round" filter="url(#blur3)"/>
      <ellipse cx="146" cy="${b - 88}" rx="46" ry="12" fill="#fff" opacity=".22" transform="rotate(-22 146 ${b - 88})" filter="url(#blur3)"/>`);
    let seeds = '';
    for (let i = 0; i < 34; i++) {
      const a = r() * Math.PI, rad = 30 + r() * 118;
      const sx = 200 + Math.cos(a) * rad * 1.0, sy = b - 10 - Math.sin(a) * rad * 0.74;
      if (sy > b - 10) continue;
      const rot = Math.floor(r() * 180);
      seeds += `<ellipse cx="${f(sx)}" cy="${f(sy)}" rx="5.2" ry="2.6" fill="#fff4d8" transform="rotate(${rot} ${f(sx)} ${f(sy)})"/><ellipse cx="${f(sx + .8)}" cy="${f(sy + 1.2)}" rx="4.2" ry="1.6" fill="#b8741f" opacity=".5" transform="rotate(${rot} ${f(sx)} ${f(sy)})"/>`;
    }
    out.push(seeds);
    // fit the stack to the frame: taller burgers shrink, short ones grow, always centred
    const top = b - 112 - 8, bottom = 350, hgt = bottom - top;
    const sc = Math.min(1.3, 330 / hgt), cyy = (top + bottom) / 2;
    return `<g transform="translate(200 200) scale(${f(sc)}) translate(-200 ${f(-cyy)})">${out.join('')}</g>`;
  }

  /* ------------------------------------------------------------------ PIZZA (top-down) */
  function pizza(o, r) {
    const cx = 200, cy = 200, out = [];
    out.push(`<ellipse cx="206" cy="214" rx="186" ry="182" fill="#000" opacity=".4" filter="url(#blur8)"/>`);
    out.push(`<circle cx="${cx}" cy="${cy}" r="184" fill="url(#gCrust)" filter="url(#wobble)"/>`);
    // blistered char spots on crust
    let spots = '';
    for (let i = 0; i < 46; i++) {
      const a = r() * 6.283, rr = 160 + r() * 22;
      spots += `<ellipse cx="${f(cx + Math.cos(a) * rr)}" cy="${f(cy + Math.sin(a) * rr)}" rx="${4 + r() * 8}" ry="${3 + r() * 5}" fill="#5a2a0a" opacity="${.25 + r() * .4}" transform="rotate(${f(a * 57)} ${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr)})"/>`;
    }
    out.push(spots);
    out.push(`<circle cx="${cx}" cy="${cy}" r="184" fill="none" stroke="#fff2c4" stroke-width="5" opacity=".3" stroke-dasharray="90 400" transform="rotate(-150 200 200)"/>`);
    out.push(`<circle cx="${cx}" cy="${cy}" r="152" fill="url(#gSauce)"/>`);

    // melted cheese blobs
    const cheeseFill = o.mozz ? 'gMozz' : 'gCheesePz';
    let blobs = '';
    const nb = o.mozz ? 12 : 30;
    for (let i = 0; i < nb; i++) {
      const a = r() * 6.283, rr = Math.sqrt(r()) * (o.mozz ? 110 : 128);
      const bx = cx + Math.cos(a) * rr, by = cy + Math.sin(a) * rr, s = o.mozz ? 34 + r() * 20 : 26 + r() * 24;
      blobs += `<path d="M${f(bx - s)},${f(by)} q${f(s * .1)},${f(-s * .9)} ${f(s)},${f(-s * .85)} q${f(s * 1.1)},${f(s * .1)} ${f(s)},${f(s * .9)} q${f(-s * .1)},${f(s * .95)} ${f(-s * 1.05)},${f(s * .85)} q${f(-s * .9)},${f(-s * .05)} ${f(-s * .95)},${f(-s * .9)}Z" fill="url(#${cheeseFill})" opacity=".96"/>`;
    }
    out.push(`<g filter="url(#wobble)">${blobs}</g>`);
    // oil sheen
    out.push(`<ellipse cx="150" cy="140" rx="70" ry="34" fill="#fff" opacity=".13" transform="rotate(-30 150 140)" filter="url(#blur3)"/>`);

    // topping placement with simple spacing
    const placed = [];
    const spot = (minR, maxR, size) => {
      for (let k = 0; k < 40; k++) {
        const a = r() * 6.283, rr = minR + Math.sqrt(r()) * (maxR - minR);
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        if (placed.every(p => Math.hypot(p[0] - x, p[1] - y) > (p[2] + size) * .92)) { placed.push([x, y, size]); return [x, y]; }
      }
      const a = r() * 6.283, rr = r() * maxR; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
    };
    const pep = n => { for (let i = 0; i < n; i++) { const [x, y] = spot(20, 128, 26); const rot = r() * 360;
      out.push(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><ellipse cx="2" cy="4" rx="24" ry="23" fill="#000" opacity=".3" filter="url(#blur3)"/><circle r="24" fill="url(#gPep)"/><circle r="21" fill="none" stroke="#6e0f06" stroke-width="2" opacity=".6"/><path d="M-14,-12 Q0,-22 14,-12" stroke="#ff9a82" stroke-width="3.5" fill="none" opacity=".55" stroke-linecap="round"/>${[0, 1, 2, 3, 4, 5].map(() => `<circle cx="${f(r() * 24 - 12)}" cy="${f(r() * 24 - 12)}" r="${f(1.4 + r() * 1.8)}" fill="#f5a48c" opacity=".7"/>`).join('')}<ellipse cx="-8" cy="-9" rx="7" ry="3.5" fill="#fff" opacity=".35" transform="rotate(-30)"/></g>`); } };
    const mush = n => { for (let i = 0; i < n; i++) { const [x, y] = spot(20, 128, 24); const rot = r() * 360;
      out.push(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(1.05)"><path d="M-22,-4 Q-22,-22 0,-22 Q22,-22 22,-4 L9,-4 L9,16 Q0,22 -9,16 L-9,-4Z" fill="url(#gMush)" stroke="#a88a62" stroke-width="1.5"/><path d="M-16,-8 Q0,-14 16,-8" stroke="#fff" stroke-width="2" fill="none" opacity=".6"/></g>`); } };
    const olives = n => { for (let i = 0; i < n; i++) { const [x, y] = spot(16, 132, 15); out.push(`<g transform="translate(${f(x)} ${f(y)})"><circle r="13" fill="url(#gOlive)"/><circle r="5.5" fill="#b3321f"/><ellipse cx="-4" cy="-5" rx="4" ry="2" fill="#fff" opacity=".4"/></g>`); } };
    const jal = n => { for (let i = 0; i < n; i++) { const [x, y] = spot(16, 132, 15); out.push(`<g transform="translate(${f(x)} ${f(y)})"><circle r="13" fill="url(#gJal)"/><circle r="8.5" fill="#d3eba0"/>${[0, 1, 2, 3, 4].map(k => `<circle cx="${f(Math.cos(k * 1.26) * 4.5)}" cy="${f(Math.sin(k * 1.26) * 4.5)}" r="1.6" fill="#f6fbe0"/>`).join('')}</g>`); } };
    const peppers = n => { for (let i = 0; i < n; i++) { const [x, y] = spot(24, 125, 24); const col = ['#e63b2a', '#ffc933', '#3fa535'][i % 3]; const rot = r() * 360;
      out.push(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="M-22,0 Q0,-24 22,0 Q0,-12 -22,0Z" fill="${col}" stroke="rgba(0,0,0,.2)" stroke-width="1.2"/><path d="M-14,-4 Q0,-14 14,-4" stroke="#fff" stroke-width="2" fill="none" opacity=".5"/></g>`); } };
    const basil = n => { for (let i = 0; i < n; i++) { const [x, y] = spot(20, 125, 26); const rot = r() * 360;
      out.push(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="M0,-26 Q22,-10 0,26 Q-22,-10 0,-26Z" fill="#2f8a2a" stroke="#1c5f1a" stroke-width="1.2"/><path d="M0,-22 L0,22" stroke="#9de07a" stroke-width="1.8" opacity=".8"/><path d="M0,-8 L9,-14 M0,4 L10,-3 M0,-8 L-9,-14 M0,4 L-10,-3" stroke="#9de07a" stroke-width="1" opacity=".6"/></g>`); } };
    const chili = () => { for (let i = 0; i < 40; i++) { const a = r() * 6.283, rr = r() * 140; out.push(`<ellipse cx="${f(cx + Math.cos(a) * rr)}" cy="${f(cy + Math.sin(a) * rr)}" rx="3" ry="1.5" fill="#d1260f" transform="rotate(${f(r() * 180)} ${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr)})" opacity=".85"/>`); } };

    if (o.pepperoni) pep(o.pepperoni2 ? 11 : 8);
    if (o.mushroom) mush(6);
    if (o.peppers) peppers(6);
    if (o.olives) olives(8);
    if (o.jalapeno) jal(7);
    if (o.basil) basil(o.mozz ? 5 : 4);
    if (o.chili) chili();
    // slice cuts
    out.push([0, 1, 2, 3].map(i => `<line x1="${cx}" y1="${cy}" x2="${f(cx + Math.cos(i * .7854) * 188)}" y2="${f(cy + Math.sin(i * .7854) * 188)}" stroke="#3a1a08" stroke-width="2" opacity=".5"/><line x1="${cx}" y1="${cy}" x2="${f(cx - Math.cos(i * .7854) * 188)}" y2="${f(cy - Math.sin(i * .7854) * 188)}" stroke="#3a1a08" stroke-width="2" opacity=".5"/>`).join(''));
    out.push(`<path d="M60,120 A150,150 0 0 1 200,40" stroke="#fff" stroke-width="6" fill="none" opacity=".18" stroke-linecap="round" filter="url(#blur3)"/>`);
    return out.join('');
  }

  /* ------------------------------------------------------------------ FRIES */
  function fries(o, r) {
    const out = [];
    out.push(`<ellipse cx="200" cy="344" rx="120" ry="12" fill="#000" opacity=".4" filter="url(#blur8)"/>`);
    // sticks / spirals behind carton
    const stick = (x, y, len, ang, w, back) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})"><rect x="${-w / 2}" y="${-len}" width="${w}" height="${len}" rx="${f(w / 2.6)}" fill="url(#${back ? 'gFryDark' : 'gFry'})"/><rect x="${f(-w / 2 + 1.5)}" y="${f(-len + 3)}" width="${f(w * .22)}" height="${f(len * .7)}" rx="1.5" fill="#fff6c8" opacity="${back ? .25 : .55}"/>${r() > .5 ? `<rect x="${f(w * .05)}" y="${f(-len * (.2 + r() * .5))}" width="${f(w * .4)}" height="${f(6 + r() * 12)}" rx="2" fill="#a05a10" opacity=".35"/>` : ''}</g>`;
    const rows = [[11, 262, 128, 24, true], [13, 268, 104, 18, false]];
    if (o.curly) {
      let s = '';
      for (let i = 0; i < 12; i++) {
        const x = 120 + r() * 160, y = 250 + r() * 20, h = 100 + r() * 70, k = r() > .5 ? 1 : -1;
        const a = 14 * k, e = f(h - 96);
        s += `<path d="M${f(x)},${f(y)} c${a},-18 ${-a},-30 0,-48 c${a},-18 ${-a},-30 0,-48 c${12 * k},-14 ${-10 * k},${-e} ${4 * k},${-e}" stroke="url(#gFry)" stroke-width="14" stroke-linecap="round" fill="none"/><path d="M${f(x - 3)},${f(y - 6)} c${a},-18 ${-a},-30 0,-48" stroke="#fff3b8" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/>`;
      }
      out.push(s);
    } else {
      for (const [n, base, spread, w, back] of rows) {
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1), ang = (t - .5) * 46 + r() * 8 - 4;
          const x = 200 + (t - .5) * spread * 1.25 + r() * 8, len = 130 + r() * 62 - Math.abs(t - .5) * 36;
          out.push(stick(x, base + r() * 8, len, ang, w - 3 + r() * 5, back));
        }
      }
      for (let i = 0; i < 7; i++) { const t = i / 6; out.push(stick(200 + (t - .5) * 110, 280, 112 + r() * 48, (t - .5) * 26 + r() * 6, 22, false)); }
    }
    // salt / spice
    const dots = (n, col, rr = 1.6, op = .85) => { let s = ''; for (let i = 0; i < n; i++) s += `<circle cx="${f(110 + r() * 180)}" cy="${f(110 + r() * 150)}" r="${f(rr * (.6 + r() * .8))}" fill="${col}" opacity="${op}"/>`; out.push(s); };
    if (o.salt) dots(46, '#fff', 1.7, .9);
    if (o.masala) dots(70, '#c1561a', 1.9, .85);
    if (o.chili) dots(26, '#d1260f', 2, .9);
    if (o.cheese) out.push(`<path d="M96,214 Q130,196 160,214 Q190,190 226,212 Q262,192 300,216 L306,236 q-6,26 -16,0 q-4,34 -18,0 q-10,22 -22,-4 q-8,40 -22,0 q-14,26 -26,-2 q-12,36 -26,0 q-14,20 -26,-4 q-10,14 -22,-6Z" fill="url(#gCheeseSauce)"/><path d="M110,216 Q160,204 210,216" stroke="#fff3a8" stroke-width="3.5" fill="none" opacity=".7" stroke-linecap="round"/>`);
    if (o.ketchup) out.push(`<path d="M104,200 q20,-18 40,0 t40,0 t40,0 t40,0" stroke="#d3201a" stroke-width="8" fill="none" stroke-linecap="round" opacity=".95"/><path d="M110,196 q20,-14 36,0" stroke="#ff8a7a" stroke-width="2" fill="none" opacity=".6"/>`);
    if (o.bacon) { let s = ''; for (let i = 0; i < 16; i++) s += `<rect x="${f(120 + r() * 160)}" y="${f(198 + r() * 30)}" width="${f(8 + r() * 8)}" height="${f(4 + r() * 3)}" rx="1.5" fill="#8b2c16" transform="rotate(${f(r() * 90)} 200 210)"/>`; out.push(s); }
    if (o.onion) { let s = ''; for (let i = 0; i < 14; i++) s += `<ellipse cx="${f(120 + r() * 160)}" cy="${f(196 + r() * 34)}" rx="${f(5 + r() * 3)}" ry="2.4" fill="#7fd24a" transform="rotate(${f(r() * 180)} 200 210)"/>`; out.push(s); }

    // carton (front)
    out.push(`<path d="M104,238 L296,238 L274,342 Q272,350 262,350 L138,350 Q128,350 126,342Z" fill="url(#gCarton)"/>
      <path d="M104,238 q12,-12 24,0 t24,0 t24,0 t24,0 t24,0 t24,0 t24,0 t24,0 v10 h-192z" fill="#b30f1e"/>
      <path d="M118,300 Q200,268 282,300 L276,330 Q200,300 124,330Z" fill="#ffd23f"/>
      <text x="200" y="302" text-anchor="middle" font-family="Poppins,Arial Black,sans-serif" font-weight="900" font-size="26" fill="#a50f1d" letter-spacing="1">GC</text>
      <path d="M118,244 L136,344" stroke="#fff" stroke-width="5" opacity=".28" stroke-linecap="round" filter="url(#blur1)"/>`);
    return out.join('');
  }

  /* ------------------------------------------------------------------ DRINKS */
  function drink(o, r) {
    const out = [], liquid = { cola: 'gCola', lime: 'gLime', choc: 'gChoc', straw: 'gStraw' }[o.liquid] || 'gCola';
    const glassPath = 'M112,98 L288,98 L262,336 Q260,350 246,350 L154,350 Q140,350 138,336Z';
    const lvl = o.shake ? 150 : 138;
    out.push(`<ellipse cx="200" cy="352" rx="96" ry="10" fill="#000" opacity=".4" filter="url(#blur8)"/>`);
    out.push(`<clipPath id="gc-${o.uid}"><path d="${glassPath}"/></clipPath>`);
    // straw (back part)
    const strawCol = o.shake ? 'url(#gStraw)' : 'url(#strawStripe)';
    out.push(`<path d="M214,330 L244,70 L286,40" stroke="#00000022" stroke-width="13" fill="none" stroke-linecap="round" transform="translate(3 2)"/><path d="M214,330 L244,70 L286,40" stroke="${strawCol}" stroke-width="11" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
    out.push(`<g clip-path="url(#gc-${o.uid})">`);
    out.push(`<rect x="100" y="${lvl}" width="200" height="220" fill="url(#${liquid})"/>`);
    out.push(`<rect x="100" y="${lvl}" width="200" height="8" fill="#fff" opacity="${o.shake ? .2 : .25}"/>`);
    if (o.fizz) {   // foam + rising bubbles
      out.push(`<rect x="100" y="${lvl}" width="200" height="14" fill="${o.liquid === 'cola' ? '#c9a07a' : '#f4ffd0'}" opacity=".85"/>`);
      let b = '';
      for (let i = 0; i < 26; i++) b += `<circle class="bub" style="--d:${f(r() * 4)}s;--t:${f(2.6 + r() * 2.4)}s;--x:${f(r() * 10 - 5)}px" cx="${f(130 + r() * 140)}" cy="${f(190 + r() * 150)}" r="${f(1.6 + r() * 3)}" fill="#fff" fill-opacity=".35" stroke="#fff" stroke-opacity=".7" stroke-width=".8"/>`;
      out.push(b);
    }
    if (o.shake) {   // creamy swirl lines inside + drizzle
      out.push(`<path d="M120,200 q40,-14 80,0 t80,0" stroke="#fff" stroke-width="3" fill="none" opacity=".16"/><path d="M120,250 q40,-14 80,0 t80,0" stroke="#fff" stroke-width="3" fill="none" opacity=".12"/>`);
      if (o.drizzle) out.push(`<path d="M126,100 q6,60 2,118 M170,100 q4,40 0,86 M224,100 q6,50 -2,100 M268,100 q-4,70 2,128" stroke="${o.liquid === 'straw' ? '#d4274f' : '#2a1208'}" stroke-width="7" fill="none" stroke-linecap="round" opacity=".9"/>`);
    }
    // ice
    const iceN = o.ice ? (o.ice2 ? 8 : 5) : 0;
    for (let i = 0; i < iceN; i++) {
      const x = 140 + r() * 110, y = lvl - 24 + r() * 120, s = 36 + r() * 12, rot = r() * 60 - 30;
      out.push(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><rect width="${f(s)}" height="${f(s)}" rx="7" fill="url(#gIce)" stroke="#fff" stroke-opacity=".7" stroke-width="1.4"/><path d="M6,8 L${f(s * .55)},6" stroke="#fff" stroke-width="3" opacity=".8" stroke-linecap="round"/><rect x="${f(s * .5)}" y="${f(s * .5)}" width="${f(s * .3)}" height="${f(s * .3)}" rx="3" fill="#fff" opacity=".25"/></g>`);
    }
    if (o.crumble) { let s = ''; for (let i = 0; i < 22; i++) s += `<rect x="${f(124 + r() * 150)}" y="${f(lvl - 18 + r() * 12)}" width="${f(5 + r() * 6)}" height="${f(4 + r() * 4)}" rx="1.4" fill="#2b1810" transform="rotate(${f(r() * 90)} 200 ${lvl})"/>`; out.push(s); }
    out.push(`</g>`);
    // glass shine + condensation
    out.push(`<path d="${glassPath}" fill="url(#gGlass)" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>
      <path d="M126,112 L148,330" stroke="#fff" stroke-width="7" opacity=".5" stroke-linecap="round" filter="url(#blur1)"/>
      <path d="M268,120 L254,300" stroke="#fff" stroke-width="3" opacity=".3" stroke-linecap="round"/>
      <ellipse cx="200" cy="98" rx="88" ry="9" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2.4"/>`);
    let drops = '';
    for (let i = 0; i < 22; i++) {
      const y = 130 + r() * 200, t = (y - 98) / 238, xl = 112 + 26 * t, xr = 288 - 26 * t, x = xl + 6 + r() * (xr - xl - 12), rr = 1.6 + r() * 3;
      drops += `<g><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rr)}" ry="${f(rr * 1.35)}" fill="#fff" fill-opacity=".14" stroke="#fff" stroke-opacity=".55" stroke-width=".8"/><circle cx="${f(x - rr * .3)}" cy="${f(y - rr * .45)}" r="${f(rr * .35)}" fill="#fff" opacity=".9"/></g>`;
    }
    out.push(drops);
    // straw top segment in front of rim for clear glass
    if (!o.shake) out.push(`<path d="M244,70 L286,40" stroke="url(#strawStripe)" stroke-width="11" stroke-linecap="round"/>`);
    // cream + cherry
    if (o.cream) {
      out.push(`<g><ellipse cx="200" cy="94" rx="92" ry="14" fill="url(#gCream)"/>
        <path d="M120,92 Q122,66 200,64 Q278,66 280,92 Q240,102 200,100 Q160,102 120,92Z" fill="url(#gCream)"/>
        <path d="M140,70 Q150,40 200,38 Q250,40 260,70 Q230,80 200,78 Q170,80 140,70Z" fill="url(#gCream)"/>
        <path d="M164,44 Q172,16 200,12 Q228,16 236,44 Q216,52 200,50 Q184,52 164,44Z" fill="url(#gCream)"/>
        <path d="M150,84 Q200,96 250,84 M158,60 Q200,72 244,60 M176,34 Q200,44 224,34" stroke="#e5d3bd" stroke-width="2.4" fill="none" opacity=".8"/>
        <path d="M150,66 Q160,50 180,46" stroke="#fff" stroke-width="4" fill="none" opacity=".9" stroke-linecap="round"/></g>`);
      if (o.cherry) out.push(`<path d="M200,12 Q205,-8 224,-16" stroke="#4a7a1c" stroke-width="3" fill="none" stroke-linecap="round"/><g transform="translate(200 8)"><ellipse cx="2" cy="10" rx="15" ry="4" fill="#000" opacity=".2"/><circle r="15" fill="url(#gCherry)"/><ellipse cx="-5" cy="-6" rx="5" ry="3" fill="#fff" opacity=".7" transform="rotate(-30)"/></g>`);
    }
    // lime wheel + mint + lemon
    if (o.lemon) out.push(`<g transform="translate(272 94) rotate(-18)"><circle r="30" fill="${o.liquid === 'cola' ? '#f3d84a' : '#9bd23c'}"/><circle r="26" fill="#fffbe0"/><circle r="21" fill="${o.liquid === 'cola' ? '#ffe36b' : '#c7ea6a'}"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(k => `<path d="M0,0 L${f(Math.cos(k * .785) * 20)},${f(Math.sin(k * .785) * 20)}" stroke="#fffbe0" stroke-width="2.2"/>`).join('')}<path d="M-18,-14 A24,24 0 0 1 4,-24" stroke="#fff" stroke-width="3" fill="none" opacity=".6" stroke-linecap="round"/><path d="M0,0 L0,34" stroke="#00000044" stroke-width="0"/></g>`);
    if (o.mint) out.push([[-8, -12, -30], [10, -16, 10], [22, -10, 40]].map(([x, y, a]) => `<g transform="translate(${150 + x} ${92 + y}) rotate(${a})"><path d="M0,0 Q14,-12 0,-30 Q-14,-12 0,0Z" fill="#35a043" stroke="#1d6f2a" stroke-width="1"/><path d="M0,-2 L0,-26" stroke="#a6e59a" stroke-width="1.4"/></g>`).join(''));
    return out.join('');
  }


  /* ------------------------------------------------------------------ BURGER STACK (builder + cart thumbnails) */
  const STACK_ORDER = ['bacon', 'cheddar', 'egg', 'onion', 'tomato', 'pickles', 'jalapeno', 'lettuce'];

  function stackSvg(o) {
    const counts = o.counts || {}, out = [];
    let y = 326;
    const push = (key, svg, ny, i = 0) => {
      const j = i ? `translate(${i % 2 ? 7 : -7} 0) rotate(${i % 2 ? 1.5 : -1.5} 200 ${y})` : '';
      out.push(`<g class="lyr" data-k="${key}"><g transform="${j}">${svg}</g></g>`); y = ny;
    };
    const rr = k => rng(hash('stk' + k));

    // bottom bun
    push('bun0', `<path d="M66,${y - 12} Q66,${y} 92,${y} L308,${y} Q334,${y} 334,${y - 12} L334,${y - 24} Q334,${y - 36} 308,${y - 36} L92,${y - 36} Q66,${y - 36} 66,${y - 24}Z" fill="url(#gBunBot)" filter="url(#bunGrain)"/><path d="M80,${y - 33} L320,${y - 33}" stroke="#ffd994" stroke-width="3" opacity=".5" stroke-linecap="round"/>`, y - 33);

    // base patty
    if (o.base === 'chicken') {
      const t = y - 50;
      push('base', `<g filter="url(#crisp)"><path d="M52,${t + 26} Q52,${t + 2} 110,${t + 4} Q200,${t - 6} 290,${t + 4} Q348,${t + 4} 348,${t + 28} Q348,${t + 54} 290,${t + 52} Q200,${t + 58} 110,${t + 52} Q52,${t + 54} 52,${t + 26}Z" fill="url(#gChicken)"/></g><path d="M90,${t + 14} Q200,${t + 4} 310,${t + 14}" stroke="#ffe3a0" stroke-width="4" fill="none" opacity=".55" stroke-linecap="round"/>`, t + 8);
    } else {
      const t = y - 32;
      push('base', `<g filter="url(#rough)"><rect x="60" y="${t}" width="280" height="36" rx="16" fill="url(#gPatty)"/></g><path d="M80,${t + 8} Q200,${t + 2} 320,${t + 8}" stroke="#9a5a35" stroke-width="3" fill="none" opacity=".55" stroke-linecap="round"/>${[0, 1, 2, 3, 4].map(i => `<path d="M${100 + i * 52},${t + 6} l16,22" stroke="#120804" stroke-width="3.5" opacity=".5" stroke-linecap="round"/>`).join('')}`, t + 6);
    }

    const D = {
      bacon: (y, i) => { const t = y - 11, r = rr('bacon' + i); return [`<path d="M${44 + i * 6},${t + 5} q18,-12 36,0 t36,0 t36,0 t36,0 t36,0 t36,0 t36,0 t36,0 t18,-4 v11 q-18,10 -36,0 t-36,0 t-36,0 t-36,0 t-36,0 t-36,0 t-36,0 t-36,0 t-18,4z" fill="url(#gBacon)"/><path d="M${60 + r() * 10},${t + 7} h270" stroke="#ffb59c" stroke-width="2" opacity=".5" stroke-dasharray="26 14"/>`, t + 4]; },
      cheddar: (y) => { const t = y - 12; return [`<path d="M58,${t} L342,${t} L342,${t + 10} L326,${t + 10} Q322,${t + 34} 306,${t + 34} Q292,${t + 32} 292,${t + 12} L110,${t + 12} Q104,${t + 28} 90,${t + 28} Q76,${t + 26} 74,${t + 12} L58,${t + 12}Z" fill="url(#gCheese)"/><path d="M66,${t + 3} L334,${t + 3}" stroke="#fff3b0" stroke-width="3" opacity=".7" stroke-linecap="round"/>`, t + 5]; },
      egg: (y) => { const t = y - 14; return [`<path d="M84,${t + 12} Q70,${t + 4} 92,${t} Q150,${t - 6} 214,${t - 2} Q300,${t - 6} 322,${t + 6} Q340,${t + 14} 312,${t + 18} Q250,${t + 24} 190,${t + 22} Q110,${t + 24} 84,${t + 12}Z" fill="#fffdf7"/><path d="M96,${t + 14} Q200,${t + 24} 308,${t + 14}" stroke="#e6dcc4" stroke-width="3" fill="none" opacity=".7"/><ellipse cx="206" cy="${t - 4}" rx="38" ry="21" fill="url(#gYolk)"/><ellipse cx="194" cy="${t - 12}" rx="12" ry="6" fill="#fff" opacity=".6" transform="rotate(-20 194 ${t - 12})"/>`, t + 12]; },
      onion: (y) => { const t = y - 12; return [`<path d="M80,${t + 6} q16,-14 32,0 t32,0 t32,0 t32,0 t32,0 t32,0 t32,0 t24,-2" stroke="#d9a0e0" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M84,${t + 8} q16,-14 32,0 t32,0 t32,0 t32,0 t32,0 t32,0 t32,0" stroke="#fff" stroke-width="2" fill="none" opacity=".6"/>`, t + 3]; },
      tomato: (y) => { const t = y - 16; return [`<rect x="82" y="${t}" width="236" height="19" rx="9" fill="url(#gTomato)"/><rect x="96" y="${t + 5}" width="208" height="6" rx="3" fill="#ff9b78" opacity=".55"/>${[0, 1, 2, 3, 4, 5].map(k => `<ellipse cx="${112 + k * 34}" cy="${t + 8}" rx="3" ry="1.8" fill="#ffe6a6" opacity=".9"/>`).join('')}`, t + 5]; },
      pickles: (y) => { const t = y - 11; return [[0, 1, 2, 3].map(i => `<ellipse cx="${108 + i * 62}" cy="${t + 6}" rx="26" ry="6.5" fill="url(#gPickle)"/><ellipse cx="${108 + i * 62}" cy="${t + 4.6}" rx="21" ry="3" fill="#d4ec92" opacity=".5"/>`).join(''), t + 3]; },
      jalapeno: (y) => { const t = y - 11; return [[0, 1, 2, 3, 4].map(i => `<ellipse cx="${96 + i * 52}" cy="${t + 6}" rx="21" ry="6.5" fill="url(#gJal)"/><ellipse cx="${96 + i * 52}" cy="${t + 4.8}" rx="15" ry="3" fill="#d3eba0" opacity=".7"/>`).join(''), t + 3]; },
      lettuce: (y, i) => { const r = rr('lettuce' + i), t = y - 24; let top = `M40,${t + 16}`, bot = '';
        for (let x = 40; x < 360; x += 26) top += ` q13,${-(10 + r() * 12)} 26,${r() * 6 - 3}`;
        for (let x = 360; x > 40; x -= 26) bot += ` q-13,${14 + r() * 6} -26,${r() * 4 - 2}`;
        return [`<path d="${top} L360,${t + 20}${bot}Z" fill="url(#gLettuce)"/><path d="M60,${t + 14} q40,-8 80,0 t80,0 t80,0" stroke="#d9ff9a" stroke-width="2.5" fill="none" opacity=".6"/>`, t + 8]; }
    };
    STACK_ORDER.forEach(id => {
      for (let i = 0; i < (counts[id] || 0); i++) { const [svg, ny] = D[id](y, i); push(id + i, svg, ny, i); }
    });

    let top = y - 14;
    if (o.bun) {
      const b = y + 8; top = b - 112;
      push('topbun', `<path d="M58,${b} L342,${b} C346,${b - 72} 276,${b - 112} 200,${b - 112} C124,${b - 112} 54,${b - 72} 58,${b}Z" fill="url(#gBunTop)" filter="url(#bunGrain)"/><path d="M58,${b} L342,${b}" stroke="#7a3d0c" stroke-width="5" opacity=".45"/><path d="M96,${b - 62} C112,${b - 94} 150,${b - 106} 188,${b - 106}" stroke="#fff0c8" stroke-width="9" fill="none" opacity=".45" stroke-linecap="round" filter="url(#blur3)"/>` +
        (() => { const r = rr('seeds'); let sd = ''; for (let i = 0; i < 34; i++) { const a = r() * Math.PI, rad2 = 30 + r() * 118, sx = 200 + Math.cos(a) * rad2, sy = b - 10 - Math.sin(a) * rad2 * .74; if (sy > b - 10) continue; const rot = Math.floor(r() * 180); sd += `<ellipse cx="${f(sx)}" cy="${f(sy)}" rx="5.2" ry="2.6" fill="#fff4d8" transform="rotate(${rot} ${f(sx)} ${f(sy)})"/>`; } return sd; })(), y);
    }
    const hgt = 326 - top + 6, sc = Math.min(1, 292 / hgt);
    const label = 'Your burger';
    if (o.plate) {
      return `<svg viewBox="0 0 400 400" class="food-svg food-burger stack-svg" role="img" aria-label="${label}" xmlns="${NS}">
        <ellipse cx="200" cy="352" rx="176" ry="20" fill="#000" opacity=".45" filter="url(#blur8)"/>
        <ellipse cx="200" cy="338" rx="178" ry="30" fill="url(#gPlate)"/><ellipse cx="200" cy="334" rx="150" ry="22" fill="#1d2330"/>
        <path d="M40,334 Q200,396 360,334" stroke="#8aa0bc" stroke-width="2" fill="none" opacity=".35"/>
        <g class="stack" style="transform-origin:200px 326px;transform:scale(${f(sc)})">${out.join('')}</g></svg>`;
    }
    const cy = (top + 330) / 2, fit = Math.min(1.25, 330 / (330 - top));
    return `<svg viewBox="0 0 400 400" class="food-svg food-burger" role="img" aria-label="${label}" xmlns="${NS}"><ellipse cx="200" cy="336" rx="150" ry="13" fill="#000" opacity=".4" filter="url(#blur8)"/><g transform="translate(200 200) scale(${f(fit)}) translate(-200 ${f(-cy)})">${out.join('')}</g></svg>`;
  }


  /* ------------------------------------------------------------------ topping icons (builder chips) */
  const ICONS = {
    cheddar: `<g transform="rotate(-8 24 24)"><path d="M8,11 L40,11 L40,37 L8,37Z" fill="url(#gCheese)"/><path d="M8,11 L40,11" stroke="#fff3b0" stroke-width="3" opacity=".8"/><circle cx="16" cy="26" r="2.6" fill="#c97a00" opacity=".55"/><circle cx="30" cy="20" r="2" fill="#c97a00" opacity=".55"/><circle cx="32" cy="31" r="3" fill="#c97a00" opacity=".5"/></g>`,
    bacon: `<path d="M5,15 q6,-7 12,0 t12,0 t12,0" stroke="url(#gBacon)" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M5,31 q6,-7 12,0 t12,0 t12,0" stroke="url(#gBacon)" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M8,14 q4,-3 8,0 M8,30 q4,-3 8,0" stroke="#ffb59c" stroke-width="1.6" fill="none" opacity=".7"/>`,
    lettuce: `<path d="M6,29 Q3,15 14,13 Q17,5 26,8 Q37,5 41,17 Q46,28 36,35 Q27,43 15,38 Q7,36 6,29Z" fill="url(#gLettuce)"/><path d="M13,30 Q22,18 36,22 M20,36 Q24,26 31,28" stroke="#d9ff9a" stroke-width="1.8" fill="none" opacity=".7" stroke-linecap="round"/>`,
    tomato: `<circle cx="24" cy="24" r="17" fill="url(#gTomato)"/><circle cx="24" cy="24" r="11.5" fill="#ff9b78" opacity=".55"/>${[0, 1, 2, 3, 4, 5].map(k => `<ellipse cx="${24 + Math.cos(k * 1.047) * 8}" cy="${24 + Math.sin(k * 1.047) * 8}" rx="2.4" ry="1.4" fill="#ffe6a6" transform="rotate(${k * 60} ${24 + Math.cos(k * 1.047) * 8} ${24 + Math.sin(k * 1.047) * 8})"/>`).join('')}`,
    pickles: `<circle cx="19" cy="26" r="13" fill="url(#gPickle)"/><circle cx="19" cy="26" r="9" fill="#d4ec92" opacity=".55"/><circle cx="30" cy="20" r="12" fill="url(#gPickle)"/><circle cx="30" cy="20" r="8" fill="#d4ec92" opacity=".55"/>${[[16, 24], [21, 29], [28, 18], [33, 22]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.6" ry="1" fill="#f6fbe0"/>`).join('')}`,
    onion: `<circle cx="24" cy="24" r="17" fill="none" stroke="#d9a0e0" stroke-width="3.4"/><circle cx="24" cy="24" r="11" fill="none" stroke="#e8c6ee" stroke-width="3"/><circle cx="24" cy="24" r="5.4" fill="none" stroke="#fff" stroke-width="2.4" opacity=".9"/><path d="M12,16 A14,14 0 0 1 22,9" stroke="#fff" stroke-width="2" fill="none" opacity=".6" stroke-linecap="round"/>`,
    egg: `<path d="M8,26 Q4,14 17,10 Q28,5 38,12 Q46,20 40,31 Q33,42 21,40 Q10,38 8,26Z" fill="#fffdf7"/><path d="M12,30 Q22,40 36,32" stroke="#e6dcc4" stroke-width="2" fill="none" opacity=".7"/><circle cx="24" cy="23" r="9" fill="url(#gYolk)"/><ellipse cx="21" cy="19.5" rx="3" ry="1.8" fill="#fff" opacity=".65" transform="rotate(-20 21 19.5)"/>`,
    jalapeno: `<circle cx="24" cy="24" r="16" fill="url(#gJal)"/><circle cx="24" cy="24" r="10.5" fill="#d3eba0" opacity=".8"/>${[0, 1, 2, 3, 4, 5].map(k => `<circle cx="${24 + Math.cos(k * 1.047) * 5.4}" cy="${24 + Math.sin(k * 1.047) * 5.4}" r="1.5" fill="#f6fbe0"/>`).join('')}`
  };
  function icon(id) { inject(); return `<svg viewBox="0 0 48 48" class="chip-svg" aria-hidden="true">${ICONS[id] || ''}</svg>`; }

  /* ------------------------------------------------------------------ public API */
  const BUILDERS = { burger, pizza, fries, drink };
  let uidN = 0;

  function render(item, flags = []) {
    inject();
    if (item.build) {
      const counts = {}; flags.forEach(fl => { counts[fl] = (counts[fl] || 0) + 1; });
      return stackSvg({ base: item.art.base, counts, bun: true, plate: false });
    }
    const o = Object.assign({}, item.art);
    flags.forEach(fl => { o[fl] = true; });
    o.uid = 'u' + (uidN++);
    const cat = item.cat;
    const r = rng(hash(item.id));
    const body = BUILDERS[cat](o, r);
    return `<svg viewBox="0 0 400 400" class="food-svg food-${cat}" role="img" aria-label="${item.name}" xmlns="${NS}">${body}</svg>`;
  }

  return { render, inject, stackSvg, icon };
})();
