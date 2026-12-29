{
const $ = id => document.getElementById(id);
const F = window.FLOWERS, BY = Object.fromEntries(F.map(f => [f.id, f]));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('wf_' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('wf_' + k, JSON.stringify(v)); } catch {} }
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let toastT;
function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2600); }

// Smaller version of a photo, for the hosts that can resize
function small(url, w) {
  if (/[?&]width=800/.test(url)) return url.replace('width=800', 'width=' + w);
  if (/format=750w/.test(url)) return url.replace('750w', w <= 300 ? '300w' : '500w');
  return url;
}
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'source'; } };
const inches = cm => { const i = cm / 2.54; return i < 3 ? (Math.round(i * 2) / 2) + '"' : Math.round(i) + '"'; };

/* ---------- filters (shared by the guide and the tray) ---------- */
const COLS = [['white','White and cream','#fff'],['yellow','Yellow','#f5d55c'],['peach','Peach and coral','#f6b092'],['orange','Orange','#ee8130'],['pink','Pink','#ea8fab'],['red','Red','#b3202c'],['dark','Burgundy, chocolate and brown','#4d2226'],['purple','Purple and blue','#8671c4'],['green','Green','#8aa765']];
const JOBS = ['Main blooms','Small blooms','Fillers','Tall spikes','Trailing','Greenery','Grasses','Dried'];
let likes = new Set(store.get('likes', []));
function filters(el, key, onchange) {
  const st = Object.assign({ q:'', cols:[], job:'', like:false, short:false }, store.get('f_' + key, {}), { q:'' });
  el.innerHTML = `<input type="search" id="${key}-q" placeholder="Search flowers" aria-label="Search flowers">
    <div class="sw" role="group" aria-label="Colour">${COLS.map(c => `<button type="button" data-c="${c[0]}" title="${c[1]}" aria-label="${c[1]}"><i style="background:${c[2]}"></i></button>`).join('')}</div>
    <select id="${key}-job" aria-label="Kind of flower"><option value="">All kinds</option>${JOBS.map(j => `<option>${j}</option>`).join('')}</select>
    <button type="button" class="chip" data-t="like">Like the sample inspo</button>
    <button type="button" class="chip" data-t="short">Shortlist</button>`;
  const paint = () => {
    el.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', st.cols.includes(b.dataset.c)));
    el.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', !!st[b.dataset.t]));
    el.querySelector('select').value = st.job;
    el.querySelector('[data-t=short]').textContent = likes.size ? `Shortlist (${likes.size})` : 'Shortlist';
  };
  const go = () => { store.set('f_' + key, { ...st, q:'' }); paint(); onchange(); };
  el.addEventListener('input', e => { if (e.target.type === 'search') { st.q = e.target.value; go(); } });
  el.addEventListener('change', e => { if (e.target.tagName === 'SELECT') { st.job = e.target.value; go(); } });
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.c) st.cols = st.cols.includes(b.dataset.c) ? st.cols.filter(c => c !== b.dataset.c) : [...st.cols, b.dataset.c];
    if (b.dataset.t) st[b.dataset.t] = !st[b.dataset.t];
    go();
  });
  paint();
  return { paint, clear() { Object.assign(st, { q:'', cols:[], job:'', like:false, short:false }); el.querySelector('input').value = ''; go(); },
    list() {
      const w = st.q.toLowerCase().split(/\s+/).filter(Boolean);
      return F.filter(f => (!st.cols.length || st.cols.includes(f.col)) && (!st.job || f.job === st.job) && (!st.like || f.like) && (!st.short || likes.has(f.id)) && w.every(x => (f.name + ' ' + f.job + ' ' + f.col).toLowerCase().includes(x)));
    } };
}

/* ---------- flower guide ---------- */
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-9.2-9.3C1.600 7 4 4.200 7 4.200c2.100 0 3.900 1.200 5 3 1.100-1.800 2.900-3 5-3 3 0 5.400 2.800 4.200 6.500C19.500 15.400 12 20 12 20z"/></svg>';
function imgFail(im) {           // main photo gone? try the second source, then say so
  const f = BY[im.dataset.f];
  if (!im.dataset.t) { im.dataset.t = 1; im.src = f.alt[0]; }
  else { im.removeAttribute('src'); im.alt = f.name + ' (photo no longer available from the grower)'; im.style.background = f.avg; im.onerror = null; }
}
document.addEventListener('error', e => { if (e.target.dataset?.f) imgFail(e.target); }, true);
function drawGrid() {
  const L = gf.list();
  $('gcount').textContent = L.length === F.length ? `${F.length} flowers` : `${L.length} of ${F.length} flowers`;
  $('gempty').hidden = L.length > 0;
  $('grid').innerHTML = L.map(f => `<article class="card"><button type="button" class="ph" data-open="${f.id}" aria-label="More about ${esc(f.name)}"><img loading="lazy" decoding="async" data-f="${f.id}" src="${esc(small(f.cat[0], 480))}" alt="${esc(f.name)}"></button>
    <button type="button" class="heart" data-like="${f.id}" aria-label="Shortlist ${esc(f.name)}" aria-pressed="${likes.has(f.id)}">${HEART}</button>
    <div class="row"><div><h3>${esc(f.name)}</h3><p>${f.job}</p></div><button type="button" class="add" data-add="${f.id}" aria-label="Put ${esc(f.name)} in a vase">Use it</button></div></article>`).join('');
}
function toggleLike(id) { likes.has(id) ? likes.delete(id) : likes.add(id); store.set('likes', [...likes]); gf.paint(); tf.paint(); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-open],[data-like],[data-add],[data-x]'); if (!b) return;
  const d = b.dataset;
  if (d.open) info(d.open);
  else if (d.like) { toggleLike(d.like); document.querySelectorAll(`[data-like="${d.like}"]`).forEach(x => x.setAttribute('aria-pressed', likes.has(d.like))); }
  else if (d.add) { b.closest('dialog')?.close(); location.hash = 'builder'; route(); addTap(d.add); }
  else if ('x' in d) b.closest('dialog').close();
});
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
function info(id) {
  const f = BY[id], head = f.form === 'b' && f.cm < 25;
  const notes = [];
  if (f.sim & 2) notes.push('The photo is the closest match found, not confirmed as this exact variety.');
  if (f.sim & 1) notes.push('In the vase builder, this one is shown with a close look-alike.');
  $('info').innerHTML = `<button type="button" class="x" data-x aria-label="Close">&#10005;</button><div class="dl"><img data-f="${id}" src="${esc(f.cat[0])}" alt="${esc(f.name)}"><div>
    <h2>${esc(f.name)}</h2>
    <dl><dt>Use as</dt><dd>${f.job}</dd>${head ? `<dt>Bloom size</dt><dd>about ${inches(f.cm)} across</dd>` : ''}${f.sold ? `<dt>Sold as</dt><dd>${f.sold.split('|').map(s => esc(s.trim())).join('<br>')}</dd>` : ''}</dl>
    ${notes.length ? `<p class="note">${notes.join(' ')}</p>` : ''}
    <div class="acts"><button type="button" class="main" data-add="${id}">Put it in a vase</button><button type="button" class="chip" data-like="${id}" aria-pressed="${likes.has(id)}">Shortlist</button></div>
    <p class="src">Photo: <a href="${esc(f.cat[1])}" target="_blank" rel="noopener noreferrer">${esc(host(f.cat[1]))}</a>${f.alt[1] !== f.cat[1] ? `. Another view: <a href="${esc(f.alt[1])}" target="_blank" rel="noopener noreferrer">${esc(host(f.alt[1]))}</a>` : ''}. <a href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(f.name.replace(',', '') + ' flower')}" target="_blank" rel="noopener noreferrer">More photos</a></p></div></div>`;
  $('info').showModal();
}

/* ---------- cutouts: the grower's photo, seen through our own shape ---------- */
function cutStyle(f, w, h, url) {
  const [x, y, bw, bh] = f.box, p = (o, s) => s >= .999 ? 0 : o / (1 - s) * 100, m = `url(m/${f.id}.webp)`;
  return `width:${w}px;height:${h}px;background-color:${f.avg};${url ? `background-image:url('${url.replace(/'/g, '%27')}');` : ''}background-size:${100 / bw}% ${100 / bh}%;background-position:${p(x, bw)}% ${p(y, bh)}%;-webkit-mask-image:${m};mask-image:${m}`;
}
function fit(f, m) { return f.ar > 1 ? [m, m / f.ar] : [m * f.ar, m]; }
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const c = e.target.querySelector('.cut'), f = BY[e.target.dataset.id], [w, h] = fit(f, 72); c.style.cssText = cutStyle(f, w, h, small(f.cut[0], 480)); seen.unobserve(e.target); } }), { rootMargin:'250px' });
function drawTray() {
  const L = tf.list(); seen.disconnect();
  $('titems').innerHTML = L.map(f => `<button type="button" class="ti" data-id="${f.id}" title="${esc(f.name)}"><span class="box"><span class="cut"></span></span>${esc(f.name.startsWith('Dahlia, ') ? f.name.slice(8) : f.name)}</button>`).join('') || '<p class="hint">Nothing matches these filters.</p>';
  $('titems').scrollTo(0, 0);
  document.querySelectorAll('.ti').forEach(t => seen.observe(t));
}

/* ---------- vases. 10 units = 1 cm; [distance below the rim, half width]. The pictures in p/ are ray-traced from the same shapes (render/) ---------- */
const VASES = {
  small:  { n:'Small bottle', H:165, neck:14, lip:20, water:72,  p:[[0,17],[5,20],[10,16],[30,16],[38,19],[47,25],[58,30],[70,32],[148,32],[158,31],[165,27]] },
  tall:   { n:'Tall bottle',  H:245, neck:14, lip:20, water:114, p:[[0,17],[5,20],[10,16],[64,16],[76,18],[89,24],[103,29],[118,31],[228,31],[238,30],[245,26]] },
  round:  { n:'Round bud vase', H:128, neck:10, lip:17, water:69, p:[[0,16],[7,14],[17,11],[30,11],[42,12],[55,22],[72,37],[90,43],[108,41],[122,31],[128,24]] },
  cyl:    { n:'Cylinder',     H:175, neck:38, lip:42, water:52,  p:[[0,42],[172,42],[175,38]] },
  bowl:   { n:'White footed bowl', H:112, neck:62, lip:76, water:0, solid:1, p:[[0,74],[6,76],[32,69],[55,52],[74,24],[86,15],[94,16],[105,32],[112,40]] }
};
const TINTS = { clear:['Clear glass'], green:['Green glass'], amber:['Amber glass'], blush:['Blush glass'] };
for (const v of Object.values(VASES)) {
  v.hw = Math.max(...v.p.map(q => q[1]));
  v.at = y => { for (let i = 1; i < v.p.length; i++) if (y <= v.p[i][0]) { const [a, b] = [v.p[i - 1], v.p[i]]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]); } return v.p.at(-1)[1]; };
}

/* ---------- the two photographed tables. Same camera numbers as render/main.swift, so anything placed here sits in perspective ---------- */
const PW = 1800, PH = 1125;
const cam = (f, hor, H, yaw, ox, oz, ap, focus) => ({ f, hor, H, s:Math.sin(yaw * Math.PI / 180), c:Math.cos(yaw * Math.PI / 180), ox, oz, ap, focus });
const ROOM = cam(3420, 100, 48.9, 21, -24, 190, .7, 230), GARDEN = cam(2550, 250, 62, 13, -38, 190, .75, 250);
const cmUp = () => D?.cloth === 'wood' ? 0 : .8;       // the linen lies a little above the bare boards
function spot(C, u, v) {                               // cm across and along the table -> place in the picture
  const X = C.ox + C.c * u + C.s * v, d = C.oz - C.s * u + C.c * v, H = C.H - cmUp(), k = C.f / d / 10;
  return { x:PW / 2 + C.f * X / d, y:C.hor + C.f * H / d, k, d, tb:H / d, blur:Math.max(0, C.ap * Math.abs(1 / d - 1 / C.focus) * C.f * .5 / k - .9) };
}
function unspot(C, x, y) {                             // and back again
  const d = C.f * (C.H - cmUp()) / Math.max(12, y - C.hor), X = (x - PW / 2) * d / C.f, a = X - C.ox, b = d - C.oz;
  return [C.c * a - C.s * b, C.s * a + C.c * b];
}
const TB = [.26, .17, .105];
const EDGE = [-19, 19, -26, 262];                      // how far a vase can move: across, then along

/* ---------- design state ---------- */
const it = (f, x, y, s = 1, r = 0, m = 0) => ({ f, x, y, s, r, m });
const SPOTS = [[-7,-9],[-6,23],[8,12],[-3,60],[7,86],[4,128],[8,170],[11,215],[10,46],[-12,100],[-10,150],[-8,200],[16,126],[2,255]];
const START = { cloth:'linen', vases:[
  { t:'small', c:'clear', items:[it('feverfew-magic-single', -9, -4, 1, -16), it('lisianthus-corelli-apricot', 12, -62, 1.15)] },
  { t:'tall', c:'clear', items:[it('spirea-foliage', 12, -8, .95, 10), it('lisianthus-corelli-rose', -22, -84, 1.1)] },
  { t:'small', c:'clear', items:[it('coreopsis-pinwheel-gold', 34, -112, 1.2), it('cosmos-apricot-lemonade', -8, -66, 1.1)] },
  { t:'small', c:'clear', items:[it('feverfew-magic-single', 9, -4, .95, 14, 1), it('dahlia-linda-s-baby', -12, -74, .95)] },
  { t:'small', c:'clear', items:[it('anemone-japanese-pink', 34, -92, 1.1), it('cosmos-afternoon-white', -4, -128, 1), it('zinnia-golden-hour', -20, -50, 1.1)] },
  { t:'small', c:'clear', items:[it('feverfew-magic-single', -8, -4, .95, -10), it('zinnia-golden-hour', 14, -70, 1.1)] },
  { t:'tall', c:'clear', items:[it('spirea-foliage', -8, -8, .9, -8), it('lisianthus-corelli-rose', 16, -70, 1.1)] },
  { t:'small', c:'clear', items:[it('coreopsis-pinwheel-gold', -26, -104, 1.2), it('lisianthus-corelli-apricot', 10, -58, 1.1)] }
]};
const clone = o => JSON.parse(JSON.stringify(o));
function fresh() { const d = clone(START); d.vases.forEach((v, i) => [v.u, v.v] = SPOTS[i]); return d; }
function clean(d) { // never trust a pasted or old design
  if (!d || !Array.isArray(d.vases)) return null;
  const n = (v, a, b, z) => Number.isFinite(+v) ? clamp(+v, a, b) : z;
  if (d.vases.some(v => v && v.u == null)) d = { ...d, vases:d.vases.filter(Boolean).slice(0, 14).sort((a, b) => (+a.x || 0) - (+b.x || 0)).map((v, i) => ({ ...v, u:SPOTS[i][0], v:SPOTS[i][1] })) }; // designs from the first version stood in a row: seat them down the table in the same order
  return { cloth:['linen','white','blush','sage','wood'].includes(d.cloth) ? d.cloth : 'linen',
    vases: d.vases.slice(0, 14).map((v, i) => ({ t:VASES[v.t] ? v.t : 'small', c:TINTS[v.c] ? v.c : 'clear', u:n(v.u, EDGE[0], EDGE[1], 0), v:n(v.v, EDGE[2], EDGE[3], 0),
      items:(Array.isArray(v.items) ? v.items : []).filter(q => BY[q?.f]).slice(0, 40).map(q => it(q.f, n(q.x, -400, 400, 0), n(q.y, -460, 160, -60), n(q.s, .35, 2, 1), n(q.r, -180, 180, 0), q.m ? 1 : 0)) })) };
}
let D = clean(store.get('design', null)) || null, sel = { v:0, i:-1 }, past = [], future = [];
const snap = () => { past.push(JSON.stringify(D)); if (past.length > 80) past.shift(); future = []; };
function commit() { store.set('design', D); render(); }
function change(fn) { snap(); fn(); commit(); }
function timeTravel(from, to) { if (!from.length) return; to.push(JSON.stringify(D)); D = JSON.parse(from.pop()); sel = { v:Math.min(sel.v, D.vases.length - 1), i:-1 }; commit(); }

/* ---------- drawing ---------- */
let scale = 1;
const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const STEMS = new Image(), LEAVES = [0, 1, 2, 3].map(() => new Image());   // stems side by side: green, woody, dried
let TINTED = [], ready = 0;                            // the same stems in a few natural greens, each with a shaded copy for just under the bloom
const loaded = () => { if (++ready < 5) return; const w = STEMS.naturalWidth, h = STEMS.naturalHeight;
  const tone = (c, a) => { const o = document.createElement('canvas'), g = o.getContext('2d'); o.width = w; o.height = h; g.drawImage(STEMS, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; g.fillStyle = c; g.fillRect(0, 0, w, h); return o; };
  TINTED = [['#8a9a52', .16], ['#55702c', .30], ['#8c7a4a', .30], ['#74926a', .34], ['#a3a94e', .26]].map(([c, a]) => ({ lit:tone(c, a) })); TINTED.dark = tone('#2c2f12', .62); render(); if (!$('long').hidden) drawLong(); };
STEMS.onload = loaded; STEMS.src = 'p/stems.webp'; LEAVES.forEach((l, i) => { l.onload = l.onerror = loaded; l.src = `p/leaf-${i}.webp`; });
const leafKind = f => f.job === 'Dried' || f.form !== 'b' || /Orchid|Calla|Lotus|Colocasia|Allium|Anthurium|Protea|Hydrangea/.test(f.name) ? -1 : /Cosmos|Coreopsis|Anemone|Scabiosa|Cilantro|Nigella/.test(f.name) ? 9 : /Lisianthus/.test(f.name) ? 1 : /Dahlia|Zinnia|Sunflower|Aster|Rudbeckia/.test(f.name) ? 0 : 3;
const stemKind = f => f.job === 'Dried' ? 2 : /Colocasia|Hibiscus|Smokebush|Ninebark/.test(f.name) ? 1 : 0;
function stemPts(V, q, i) { // points from the cut end up to the bloom
  const lim = V.neck - 3, nx = clamp(q.x * .16 + (hash(i, 3) - .5) * lim, -lim, lim), ny = 3;
  let tx = (q.x - nx) * .7, ty = Math.min(q.y, -12); const L = Math.hypot(tx, ty); tx /= L; ty /= L;
  const by = V.H - 11 - hash(i, 5) * 4, bw = (V.at(by) - 6) / 1.2, bx = clamp(nx - tx * V.H * .42 + (hash(i, 9) - .5) * 14, -bw, bw), low = q.y > -6;
  const c1 = low ? [nx - tx * 12, V.H * .5] : [clamp(nx - tx * V.H * .3, -lim, lim), V.H * .42], k = L * .5, P = [];
  for (let t = 0; t <= 1.001; t += .025) { const a = 1 - t; P.push([a * a * bx + 2 * a * t * c1[0] + t * t * nx, a * a * by + 2 * a * t * c1[1] + t * t * ny]); }
  const A = [nx, ny], B = low ? A : [nx + tx * k, ny + ty * k], C = low ? [q.x, q.y] : [q.x + (nx - q.x) * .16, q.y - (q.y - ny) * .34];
  for (let t = .03; t <= 1.001; t += .03) { const a = 1 - t, w = [a * a * a, 3 * a * a * t, 3 * a * t * t, t * t * t]; P.push([0, 1].map(j => w[0] * A[j] + w[1] * B[j] + w[2] * C[j] + w[3] * [q.x, q.y][j])); }
  const a1 = (1.6 + hash(i, 21) * 2.8) * (hash(i, 22) > .5 ? 1 : -1), n = P.length - 1, b0 = 41; // stems are never perfectly smooth curves
  for (let j = b0; j < n; j++) { const t = (j - b0) / (n - b0), e = Math.sin(t * Math.PI); P[j][0] += a1 * e * Math.sin(t * 5.2 + hash(i, 23) * 6); }
  return P;
}
const allStems = (v, vi) => v.items.map((q, i) => { const f = BY[q.f]; return { P:stemPts(VASES[v.t], q, i + vi * 7), w:clamp(2.7 + f.cm * .19, 3.2, 5.6) * (f.form === 'b' ? 1 : .8), k:stemKind(f), n:hash(i, vi + 4), tone:Math.floor(hash(F.indexOf(f), 31) * 5), leaf:leafKind(f), bloom:f.form === 'b' }; });
function leavesOn(g, s, R, x0, y0) { // one to three real-looking leaves on the bare part of a stem; fine threads for cosmos and its like
  if (s.leaf < 0) return; const P = s.P, end = P.length - 1, from = 41, tip = P[end], tall = -tip[1]; if (tall < 46) return;
  const many = s.leaf === 9 ? 3 : tall > 105 ? 2 : 1;
  for (let k = 0; k < many; k++) { const j = Math.round(from + (end - from) * (.16 + .5 * (k + .4 * hash(s.n * 90, k)) / many)), [x, y] = P[j], side = (k + (s.n > .5 ? 1 : 0)) % 2 ? 1 : -1, size = (24 + 13 * hash(s.n * 50, k + 3)) * Math.min(1, tall / 80);
    if (s.leaf === 9) { const art = TINTED[s.tone].lit, TW = art.width / 3; for (let q = 0; q < 4; q++) { const an = side * (.5 + q * .28) , L = size * (.95 - q * .13), n = 7; let px = x, py = y - q * 1.5; for (let i = 0; i < n; i++) { const a = an + side * i * .07, st = L / n; g.setTransform(R * Math.cos(a), R * Math.sin(a), -R * Math.sin(a), R * Math.cos(a), (px - x0) * R, (py - y0) * R); g.globalAlpha = 1; g.drawImage(art, 0, 300 + i * 20, TW, 20, -.55, -st - .3, 1.1, st + .6); px += Math.sin(a) * st; py -= Math.cos(a) * st; } } continue; }
    const im = LEAVES[s.leaf]; if (!im.naturalWidth) continue; const h = size * im.naturalHeight / im.naturalWidth * 1.15, w = size * 1.15, a = -.35 - .5 * hash(s.n * 30, k + 8); // stalk sits at (1.2 - 1, 3.95) of the picture, 40 px per cm
    g.setTransform(R * side * Math.cos(a), R * Math.sin(a), -R * side * Math.sin(a), R * Math.cos(a), (x - x0) * R, (y - y0) * R); g.globalAlpha = 1; g.drawImage(im, -w * 9 / im.naturalWidth, -h * 157 / im.naturalHeight, w, h); }
}
function paintStems(el, S, V, tb, px) { // S: stems. One canvas behind the glass, one for the part that rises out of the neck
  const xs = S.flatMap(s => s.P.map(p => p[0] * (p[1] > V.water ? 1.2 : 1))), ys = S.flatMap(s => s.P.map(p => p[1]));
  const lip = V.solid ? V.lip - 5 : V.neck, x0 = Math.min(0, ...xs) - 44, x1 = Math.max(0, ...xs) + 44, y0 = Math.min(0, ...ys) - 8;
  el.querySelectorAll('canvas').forEach(c => {
    const front = c.className === 'sf', y1 = front ? lip * tb + 4 : V.H; if (!front && V.solid) return;
    const R = Math.min(px, 1800 / Math.max(x1 - x0, y1 - y0)); c.width = Math.ceil((x1 - x0) * R); c.height = Math.ceil((y1 - y0) * R); c.style.cssText = `left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px`;
    if (!TINTED.length) return; const g = c.getContext('2d'), TW = STEMS.naturalWidth / 3, TH = STEMS.naturalHeight;
    for (const s of S) { let len = 0; const top = s.P.length - 1, art = TINTED[s.tone].lit; if (front) leavesOn(g, s, R, x0, y0);
      for (let i = 0; i < top; i++) { const wet = !V.solid && s.P[i + 1][1] > V.water, m = wet ? 1.2 : 1, [ax, ay] = s.P[i], [bx, by] = s.P[i + 1];
        const X0 = ax * m, X1 = bx * m, n = Math.max(1, Math.ceil(Math.hypot(X1 - X0, by - ay) / 5)), an = Math.atan2(by - ay, X1 - X0) + Math.PI / 2, seg = Math.hypot(X1 - X0, by - ay) / n;
        for (let j = 0; j < n; j++) { const x = X0 + (X1 - X0) * (j + .5) / n, y = ay + (by - ay) * (j + .5) / n; len += seg;
          if (front && y > (Math.abs(x) < lip ? Math.sqrt(1 - x * x / lip / lip) * lip * tb : 0) - .4) continue;
          const u = i / top, near = s.bloom && u > .9 ? (u - .9) * 10 : 0, w = s.w * m * (1.12 - .3 * u + near * near * .75), sy = (s.n * TH * .6 + (400 - len) * 2.4 + TH * 4) % (TH - 12);
          g.setTransform(R * Math.cos(an), R * Math.sin(an), -R * Math.sin(an), R * Math.cos(an), (x - x0) * R, (y - y0) * R); if (Math.abs(an) > 1.2) g.scale(-1, 1);
          g.globalAlpha = wet ? .9 : 1; g.drawImage(art, s.k * TW, sy, TW, seg * 2.4 + 1, -w / 2, -seg / 2 - .25, w, seg + .5); if (s.bloom && u > .78) { g.globalAlpha = (u - .78) * 3.2; g.drawImage(TINTED.dark, s.k * TW, sy, TW, seg * 2.4 + 1, -w / 2, -seg / 2 - .25, w, seg + .5); } } } }
  });
}
const lean = q => { const f = BY[q.f]; return f.an[1] < .1 ? 0 : clamp(Math.atan2(q.x, Math.max(60, -q.y + 40)) * 57.3 * (f.form === 'b' ? .4 : .6), -34, 34); };
function flowerBox(q) { const f = BY[q.f], [w, h] = fit(f, f.cm * 10 * q.s), ax = (q.m ? 1 - f.an[0] : f.an[0]) * w, ay = f.an[1] * h; return { f, w, h, css:`left:${q.x - ax}px;top:${q.y - ay}px;width:${w}px;height:${h}px;transform-origin:${ax}px ${ay}px;transform:rotate(${lean(q) + q.r}deg)` }; }
const vasePic = (v, S) => { // the picture whose viewing angle is closest to this place on the table
  const V = VASES[v.t], b = [0, 1, 2].reduce((a, i) => Math.abs(TB[i] - S.tb) < Math.abs(TB[a] - S.tb) ? i : a, 0), rm = V.hw + 5, up = V.H + 12 + rm * TB[b], dn = rm * TB[b] * 1.25 + 5;
  return [`p/v-${v.t}-${V.solid ? 'clear' : v.c}-${b}.webp`, `left:${-rm}px;top:${V.H - up}px;width:${2 * rm}px;height:${up + dn}px`];
};
const pics = new Map();                               // every photo and shape, loaded and decoded once
function pic(url) {
  let p = pics.get(url); if (p) return p;
  p = { im:new Image(), ok:false, wait:[] }; pics.set(url, p); p.im.decoding = 'async';
  const done = ok => { p.ok = ok; p.end = true; p.wait.splice(0).forEach(fn => fn()); };
  p.im.onload = () => p.im.decode ? p.im.decode().then(() => done(true), () => done(true)) : done(true); p.im.onerror = () => done(false); p.im.src = url; return p;
}
const grain = document.createElement('canvas'); { grain.width = grain.height = 96; const g = grain.getContext('2d'), d = g.createImageData(96, 96); for (let i = 0; i < d.data.length; i += 4) { const n = 128 + (Math.random() + Math.random() - 1) * 90; d.data[i] = d.data[i + 1] = d.data[i + 2] = n; d.data[i + 3] = 34; } g.putImageData(d, 0, 0); }
const baked = new Map(), PAD = 9;                     // finished flowers: photo, our cutout, window light and a soft shadow in one bitmap
function bake(f, m, turn, W, H, pad) {
  const shape = pic(`m/${f.id}.webp`), big = pic(f.cut[0]), sm = pic(small(f.cut[0], 480)), src = big.ok ? big : sm.ok ? sm : null;
  if (!shape.ok) return null;
  const key = [f.id, m, turn, W, H, src === big ? 2 : src ? 1 : 0].join(); let c = baked.get(key); if (c) { baked.delete(key); baked.set(key, c); return c; }
  const o = document.createElement('canvas'), g = o.getContext('2d'), [x, y, bw, bh] = f.box; o.width = W; o.height = H;
  g.fillStyle = f.avg; g.fillRect(0, 0, W, H); g.save(); if (m) { g.translate(W, 0); g.scale(-1, 1); }
  g.imageSmoothingQuality = 'high'; if (src) { const nw = src.im.naturalWidth, nh = src.im.naturalHeight; g.drawImage(src.im, x * nw, y * nh, bw * nw, bh * nh, 0, 0, W, H); } g.restore();
  const a = (128 - turn) * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), L = (Math.abs(W * dx) + Math.abs(H * dy)) / 2, l = g.createLinearGradient(W / 2 - dx * L, H / 2 - dy * L, W / 2 + dx * L, H / 2 + dy * L);
  l.addColorStop(0, '#fff0d2b8'); l.addColorStop(.42, '#ffe9c826'); l.addColorStop(1, '#4a2a1899'); g.globalCompositeOperation = 'soft-light'; g.fillStyle = l; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = '#fbeedb'; g.fillRect(0, 0, W, H);
  const u = g.createLinearGradient(0, H * .45, 0, H); u.addColorStop(0, '#fff0'); u.addColorStop(1, '#b58f7059'); g.fillStyle = u; g.fillRect(0, 0, W, H);   // the underside sits in shade
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#d3b08a17'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(grain, 'repeat'); g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-in'; if (m) { g.translate(W, 0); g.scale(-1, 1); } g.drawImage(shape.im, 0, 0, W, H);
  c = document.createElement('canvas'); c.width = W + 2 * pad; c.height = H + 2 * pad; const k = c.getContext('2d'); k.shadowColor = '#3b22122e'; k.shadowBlur = pad * .5; k.shadowOffsetX = pad * .16; k.shadowOffsetY = pad * .26; k.drawImage(o, pad, pad);
  baked.set(key, c); if (baked.size > 160) baked.delete(baked.keys().next().value); return c;
}
function paintFlower(c, q, px) {                       // draws now if everything is here, and again when a photo arrives
  const f = BY[q.f], o = flowerBox(q), R = Math.min(px, 760 / Math.max(o.w, o.h)), W = Math.max(8, Math.round(o.w * R / 8) * 8), H = Math.max(8, Math.round(W * o.h / o.w)), pad = Math.ceil(PAD * W / o.w), turn = Math.round((lean(q) + q.r) / 12) * 12;
  const b = bake(f, q.m, turn, W, H, pad);
  if (b) { const p = pad * o.w / W; c.width = b.width; c.height = b.height; c.style.cssText = `left:${-p}px;top:${-p}px;width:${o.w + 2 * p}px;height:${o.h + 2 * p}px`; c.getContext('2d').drawImage(b, 0, 0); }
  for (const u of [`m/${f.id}.webp`, small(f.cut[0], 480), f.cut[0]]) { const s = pic(u); if (!s.end) s.wait.push(() => { if (c.isConnected) paintFlower(c, q, px); }); }
}
function vaseHTML(v, vi, S) {
  const V = VASES[v.t], [src, box] = vasePic(v, S);
  return `<canvas class="sb"></canvas><img class="gl" src="${src}" style="${box}" alt="" draggable="false"><canvas class="sf"></canvas>
    <div class="grab" data-v="${vi}" style="left:${-V.hw - 4}px;top:-4px;width:${V.hw * 2 + 8}px;height:${V.H + 12}px"></div>${v.items.map((q, i) => `<div class="fl" data-v="${vi}" data-i="${i}" tabindex="0" role="button" aria-label="${esc(BY[q.f].name)}" style="${flowerBox(q).css}"><canvas></canvas></div>`).join('')}`;
}
function bunchShade(v, tb) { // where the sun sets the flowers' shadow down: one soft patch, drawn as plain gradients so it costs nothing to move
  const V = VASES[v.t], L = v.items.slice(0, 9).map(q => { const o = flowerBox(q), cy = V.H - q.y + (o.f.an[1] - .5) * o.h, r = Math.min(o.w, o.h) * .5; return [q.x + cy * 1.08, cy * .97 * tb, r * 1.25, r * .62]; });
  if (!L.length) return 'display:none'; const x0 = Math.min(...L.map(l => l[0] - l[2])), x1 = Math.max(...L.map(l => l[0] + l[2])), y0 = Math.min(...L.map(l => l[1] - l[3])), y1 = Math.max(...L.map(l => l[1] + l[3]));
  return `left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px;background:${L.map(l => `radial-gradient(${l[2]}px ${l[3]}px at ${l[0] - x0}px ${l[1] - y0}px,#5a3d2852,#5a3d2838 45%,#5a3d2800)`).join(',')}`;
}
function shadeHTML(v, S) { return `<img src="p/s-${v.t}-${VASES[v.t].solid ? 'clear' : v.c}.webp" alt="" draggable="false" style="left:-100px;top:${-100 * S.tb}px;width:600px;height:${600 * S.tb}px"><i style="${bunchShade(v, S.tb)}"></i>`; }   // the vase's shadow on the cloth, then the flowers'
const place = v => spot(ROOM, v.u, v.v);
const setAt = (el, S, up) => { el.style.transform = `translate(${S.x}px,${S.y - up * S.k}px) scale(${S.k})`; };
function put(el, sh, v, vi, S, px) { // one vase, its flowers and its shadow
  const V = VASES[v.t], st = allStems(v, vi);
  el.innerHTML = vaseHTML(v, vi, S); setAt(el, S, V.H); el.style.zIndex = Math.round(20000 / S.d); el.style.filter = S.blur > .5 ? `blur(${S.blur}px)` : ''; paintStems(el, st, V, S.tb, px * S.k); el.querySelectorAll('.fl>canvas').forEach((c, i) => paintFlower(c, v.items[i], px * S.k));
  sh.innerHTML = shadeHTML(v, S); setAt(sh, S, 0);
}
const pxr = () => Math.min(1.3, scale * Math.min(2.5, devicePixelRatio || 1));   // never sharper than the photo behind
const keyOf = (v, vi) => JSON.stringify([vi, v, pxr().toFixed(2), TINTED.length, cmUp()]);
function drawVase(vi) { const v = D.vases[vi], el = $('vases').children[vi]; el.className = 'vase'; put(el, $('shades').children[vi], v, vi, place(v), pxr()); el.key = keyOf(v, vi); el.classList.toggle('on', sel.v === vi && sel.i < 0); el.querySelectorAll('.fl')[sel.v === vi ? sel.i : -1]?.classList.add('on'); }
function moveItem(vi, i) { // while a flower is dragged only its own picture and the stems move
  const v = D.vases[vi], S = place(v), el = $('vases').children[vi];
  el.key = ''; el.querySelectorAll('.fl')[i].style.cssText = flowerBox(v.items[i]).css; paintStems(el, allStems(v, vi), VASES[v.t], S.tb, pxr() * S.k); $('shades').children[vi].querySelector('i').style.cssText = bunchShade(v, S.tb);
}
function layout() {
  const st = $('stage'); if (!st.clientHeight || !D) return;
  scale = Math.max(st.clientHeight / PH, st.clientWidth / PW);
  $('world').style.transform = `translateY(${-(PH * scale - st.clientHeight) * .6}px) scale(${scale})`; $('size').style.width = PW * scale + 'px';
  const src = `p/room-${D.cloth}.webp`, im = $('room'); if (im.want !== src) { im.want = src; const n = pic(src), show = () => { if (im.want === src) im.src = src; }; n.end || !im.src ? show() : n.wait.push(show); }
  const soon = window.requestIdleCallback || (fn => setTimeout(fn, 1500)); soon(() => pic(`p/garden-${D.cloth}.webp`));   // so the long table opens at once
}
function render() {
  if ($('builder').hidden) return;
  if (!D) D = fresh();
  layout();
  const A = $('vases'), B = $('shades'), N = D.vases.length; while (A.children.length > N) { A.lastChild.remove(); B.lastChild.remove(); }
  while (A.children.length < N) { A.append(document.createElement('div')); const s = document.createElement('div'); s.className = 'shade'; B.append(s); }
  D.vases.forEach((v, i) => { if (A.children[i].key !== keyOf(v, i)) drawVase(i); else { const c = A.children[i]; c.classList.remove('over'); c.classList.toggle('on', sel.v === i && sel.i < 0); c.querySelectorAll('.fl').forEach((f, j) => f.classList.toggle('on', sel.v === i && sel.i === j)); } });   // only what changed is redrawn
  $('undo').disabled = !past.length; $('redo').disabled = !future.length; $('cloth').value = D.cloth;
  drawSel(); drawOrder();
}
function drawSel() {
  const v = D.vases[sel.v], q = v?.items[sel.i], b = $('selbar');
  if (q) b.innerHTML = `<b>${esc(BY[q.f].name)}</b><label>Size <input type="range" id="r-s" min="50" max="160" value="${q.s * 100}"></label><label>Tilt <input type="range" id="r-r" min="-90" max="90" value="${q.r}"></label><button type="button" data-do="flip">Flip</button><button type="button" data-do="front">To front</button><button type="button" data-do="back">To back</button><button type="button" data-do="dup">Copy</button><button type="button" data-do="del">Remove</button><button type="button" data-open="${q.f}">Real photo</button>`;
  else if (v) b.innerHTML = `<b>Vase ${sel.v + 1}</b><select id="v-t" aria-label="Vase shape">${Object.entries(VASES).map(([k, x]) => `<option value="${k}"${k === v.t ? ' selected' : ''}>${x.n}</option>`).join('')}</select>${VASES[v.t].solid ? '' : `<select id="v-c" aria-label="Glass colour">${Object.entries(TINTS).map(([k, x]) => `<option value="${k}"${k === v.c ? ' selected' : ''}>${x[0]}</option>`).join('')}</select>`}<button type="button" data-do="vdup">Copy vase</button><button type="button" data-do="vclear"${v.items.length ? '' : ' disabled'}>Empty it</button><button type="button" data-do="vdel">Remove vase</button>`;
  else b.innerHTML = '<b>Tap a vase or flower to change it</b>';
}
let tables = clamp(+store.get('tables', 1) || 1, 1, 99);
function drawOrder() {
  const n = {}; D.vases.forEach(v => v.items.forEach(q => n[q.f] = (n[q.f] || 0) + 1));
  const ids = Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b)), tot = ids.reduce((s, k) => s + n[k], 0);
  $('orderbody').innerHTML = `<div class="n"><label for="tables">Tables with this design</label><input type="number" id="tables" min="1" max="99" value="${tables}"><span id="ototal">${D.vases.length * tables} vases, ${tot * tables} pieces in all</span></div>
    ${ids.length ? `<ul>${ids.map(k => { const f = BY[k], [w, h] = fit(f, 42); return `<li><span class="box" style="flex:none"><span class="cut" style="${esc(cutStyle(f, w, h, small(f.cut[0], 480)))}"></span></span><span>${esc(f.name)}${f.sold ? `<small>${esc(f.sold.split('|')[0].trim())}</small>` : ''}</span><strong>${n[k] * tables}</strong></li>`; }).join('')}</ul>` : '<p>The vases are empty.</p>'}
    <p class="src">One piece is one bloom or sprig in the picture. Buy a few spares of each. The list has no prices.</p>`;
}

/* ---------- editing ---------- */
function autoSpot(v, f) { // open spot for a flower added by tap
  const V = VASES[v.t], n = v.items.length, wide = V.neck > 25;
  if (f.an[1] < .1) return [(n % 2 ? 1 : -1) * (V.neck + 6), -14];
  if (f.an[1] > .9 && f.form !== 'b') return [((n * 37) % 5 - 2) * (wide ? 12 : 4), -4];
  const xs = [0, -34, 36, -14, 22, -52, 54], r = f.cm * 5;
  return [xs[n % 7] * (wide ? 1.300 : 1), -(34 + r * .5 + ((n * 29) % 4) * 17)];
}
function addTap(id) {
  if (!D.vases.length) addVase();
  change(() => { const vi = clamp(sel.v, 0, D.vases.length - 1), v = D.vases[vi], [x, y] = autoSpot(v, BY[id]); v.items.push(it(id, x, y)); sel = { v:vi, i:v.items.length - 1 }; });
  toast(`${BY[id].name} added to vase ${sel.v + 1}`); reveal(sel.v);
}
function reveal(vi) { const st = $('stage'), x = place(D.vases[vi]).x * scale; if (x < st.scrollLeft + 60 || x > st.scrollLeft + st.clientWidth - 60) st.scrollTo({ left:x - st.clientWidth / 2, behavior:'smooth' }); }
function doSel(a) {
  const v = D.vases[sel.v]; if (!v) return; const q = v.items[sel.i], I = v.items;
  change(() => {
    if (a === 'flip') q.m = q.m ? 0 : 1;
    if (a === 'front') { I.push(I.splice(sel.i, 1)[0]); sel.i = I.length - 1; }
    if (a === 'back') { I.unshift(I.splice(sel.i, 1)[0]); sel.i = 0; }
    if (a === 'dup') { I.push({ ...q, x:clamp(q.x + 26, -400, 400), y:q.y + (q.y < -30 ? 12 : 0) }); sel.i = I.length - 1; }
    if (a === 'del') { I.splice(sel.i, 1); sel.i = -1; }
    if (a === 'vclear') v.items = [];
    if (a === 'vdel') { D.vases.splice(sel.v, 1); sel = { v:Math.max(0, sel.v - 1), i:-1 }; }
    if (a === 'vdup') addVase(v);
  });
}
function addVase(from) {
  if (D.vases.length >= 14) return toast('14 vases is the most one table section can hold');
  const [u, v] = SPOTS.find(p => D.vases.every(w => Math.hypot(w.u - p[0], w.v - p[1]) > 9)) || [0, 30 + D.vases.length * 12];
  D.vases.push({ ...(from ? clone(from) : { t:'small', c:'clear', items:[] }), u, v }); sel = { v:D.vases.length - 1, i:-1 };
}
$('addvase').onclick = () => { change(() => addVase()); reveal(sel.v); };
$('undo').onclick = () => timeTravel(past, future); $('redo').onclick = () => timeTravel(future, past);
$('cloth').onchange = e => change(() => D.cloth = e.target.value);
$('selbar').addEventListener('click', e => { const a = e.target.closest('[data-do]')?.dataset.do; if (a) doSel(a); });
$('selbar').addEventListener('change', e => { const v = D.vases[sel.v]; if (e.target.id === 'v-t') change(() => v.t = e.target.value); if (e.target.id === 'v-c') change(() => v.c = e.target.value); if (e.target.type === 'range') { sliding = false; store.set('design', D); $('undo').disabled = false; } });
let sliding = false;
$('selbar').addEventListener('input', e => { const q = D.vases[sel.v]?.items[sel.i]; if (e.target.type !== 'range' || !q) return; if (!sliding) { snap(); sliding = true; } if (e.target.id === 'r-s') q.s = e.target.value / 100; else q.r = +e.target.value; drawVase(sel.v); });
$('orderbody').addEventListener('change', e => { if (e.target.id === 'tables') { tables = clamp(Math.round(+e.target.value) || 1, 1, 99); store.set('tables', tables); drawOrder(); } });
document.addEventListener('keydown', e => {
  if ($('builder').hidden || document.querySelector('dialog[open]')) return;
  if (!$('long').hidden) { if (e.key === 'Escape') closeLong(); return; }
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? timeTravel(future, past) : timeTravel(past, future); return; }
  if (e.target.type === 'range') return;
  const t = e.target.closest?.('.fl'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sel = { v:+t.dataset.v, i:+t.dataset.i }; render(); return; }
  const q = D.vases[sel.v]?.items[sel.i]; if (!q) return;
  const mv = { ArrowLeft:[-5, 0], ArrowRight:[5, 0], ArrowUp:[0, -5], ArrowDown:[0, 5] }[e.key];
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); doSel('del'); }
  else if (mv) { e.preventDefault(); change(() => { q.x = clamp(q.x + mv[0], -400, 400); q.y = clamp(q.y + mv[1], -460, 160); }); }
  else if (e.key === 'Escape') { sel.i = -1; render(); }
});

/* ---------- dragging ---------- */
const toWorld = e => { const r = $('world').getBoundingClientRect(); return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale]; };
const local = (v, x, y) => { const S = place(v); return [(x - S.x) / S.k, (y - S.y) / S.k + VASES[v.t].H]; };   // picture place -> place measured from the vase's rim
function nearest(x, y) { let b = -1, bd = 170; D.vases.forEach((v, i) => { const [a, h] = local(v, x, y); if (h > VASES[v.t].H + 40) return; const d = Math.abs(a) + Math.max(0, -h - 170) * .7 + Math.max(0, h - 60) * .15; if (d < bd) { bd = d; b = i; } }); return b; }
const mark = vi => [...$('vases').children].forEach((c, i) => c.classList.toggle('over', i === vi));
let drag = null;
function anchorOffset(f, s, m) { const [w, h] = fit(f, f.cm * 10 * s); return [((m ? 1 - f.an[0] : f.an[0]) - .5) * w, (f.an[1] - .5) * h]; }

$('titems').addEventListener('pointerdown', e => {
  const t = e.target.closest('.ti'); if (!t || e.button) return;
  { const f = BY[t.dataset.id]; pic(`m/${f.id}.webp`); pic(f.cut[0]); }   // start loading the large photo at once
  drag = { kind:'new', id:t.dataset.id, x0:e.clientX, y0:e.clientY, touch:e.pointerType !== 'mouse', pid:e.pointerId };
});
$('titems').addEventListener('click', e => { const t = e.target.closest('.ti'); if (t && !justDragged) addTap(t.dataset.id); });
$('titems').addEventListener('contextmenu', e => e.preventDefault());
$('titems').addEventListener('dragstart', e => e.preventDefault());
let justDragged = false;

$('stage').addEventListener('pointerdown', e => {
  if (e.button) return;
  const fl = e.target.closest('.fl'), gr = e.target.closest('.grab'); const [wx, wy] = toWorld(e);
  if (fl) { const vi = +fl.dataset.v, i = +fl.dataset.i, v = D.vases[vi], q = v.items[i]; const [lx, ly] = local(v, wx, wy); sel = { v:vi, i }; drag = { kind:'item', before:JSON.stringify(D), dx:lx - q.x, dy:ly - q.y, x0:e.clientX, y0:e.clientY, pid:e.pointerId }; e.preventDefault(); drawAllSel(); }
  else if (gr) { const vi = +gr.dataset.v, v = D.vases[vi]; const S = place(v); sel = { v:vi, i:-1 }; drag = { kind:'vase', before:JSON.stringify(D), dx:wx - S.x, dy:wy - S.y, x0:e.clientX, y0:e.clientY, pid:e.pointerId }; e.preventDefault(); drawAllSel(); }
  else if (sel.i >= 0) { sel.i = -1; drawAllSel(); }
});
function drawAllSel() { [...$('vases').children].forEach((c, i) => { c.classList.toggle('on', i === sel.v && sel.i < 0); c.querySelectorAll('.fl').forEach((f, j) => f.classList.toggle('on', i === sel.v && j === sel.i)); }); drawSel(); }
let lastMove = null, moveFrame = 0;
addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.pid) return; lastMove = e; if (!moveFrame) moveFrame = requestAnimationFrame(flushMove); });
function flushMove() { cancelAnimationFrame(moveFrame); moveFrame = 0; const e = lastMove; lastMove = null; if (e && drag) moveTo(e); }   // at most one update per screen refresh
function moveTo(e) {
  const mx = e.clientX - drag.x0, my = e.clientY - drag.y0;
  if (!drag.on) {
    if (Math.hypot(mx, my) < 5) return;
    drag.on = true; document.body.classList.add('drag'); if (drag.kind !== 'new') { $('vases').children[sel.v].classList.add('lift'); $('shades').children[sel.v].classList.add('lift'); }
    if (drag.kind === 'new') { const f = BY[drag.id], [w, h] = fit(f, f.cm * 10 * scale * place(D.vases[sel.v] || { u:0, v:20 }).k), g = document.createElement('div'); g.className = 'ghost'; const k = w / fit(f, f.cm * 10)[0]; g.innerHTML = `<div style="transform:scale(${k});transform-origin:0 0"><canvas></canvas></div>`; document.body.append(g); paintFlower(g.querySelector('canvas'), it(drag.id, 0, 0), k * Math.min(2.5, devicePixelRatio || 1)); drag.g = g; drag.w = w; drag.h = h; }
  }
  const [x, y] = toWorld(e);
  if (drag.kind === 'new') { drag.g.style.transform = `translate(${e.clientX - drag.w / 2}px,${e.clientY - drag.h / 2}px)`; const r = $('stage').getBoundingClientRect(); drag.over = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom ? nearest(x, y) : -1; mark(drag.over); }
  else if (drag.kind === 'item') { const v = D.vases[sel.v], q = v.items[sel.i]; [lx, ly] = local(v, x, y); q.x = clamp(lx - drag.dx, -400, 400); q.y = clamp(ly - drag.dy, -460, 160); drag.over = nearest(x, y); moveItem(sel.v, sel.i); $('vases').children[sel.v].style.zIndex = 400; if (drag.over !== sel.v) mark(drag.over); else mark(-1); }
  else { const v = D.vases[sel.v], [a, b] = unspot(ROOM, x - drag.dx, y - drag.dy); v.u = clamp(a, EDGE[0], EDGE[1]); v.v = clamp(b, EDGE[2], EDGE[3]); const S = place(v), el = $('vases').children[sel.v]; setAt(el, S, VASES[v.t].H); el.style.zIndex = Math.round(20000 / S.d); setAt($('shades').children[sel.v], S, 0); }
}
function endDrag(e) {
  if (!drag || e.pointerId !== drag.pid) return; flushMove();
  const d = drag; drag = null; $('vases').querySelectorAll('.lift').forEach(x => x.classList.remove('lift')); $('shades').querySelectorAll('.lift').forEach(x => x.classList.remove('lift')); document.body.classList.remove('drag'); d.g?.remove();
  if (!d.on) return;
  justDragged = true; setTimeout(() => justDragged = false, 60);
  const cancel = e.type === 'pointercancel';
  if (d.kind === 'new') {
    mark(-1); if (cancel) return;
    if (d.over < 0) { if (d.over === -1) toast('Drop it over a vase'); return; }
    const [x, y] = toWorld(e), f = BY[d.id], [ox, oy] = anchorOffset(f, 1, 0);
    change(() => { const v = D.vases[d.over], [lx, ly] = local(v, x, y); v.items.push(it(d.id, clamp(lx + ox, -400, 400), clamp(ly + oy, -460, 160))); sel = { v:d.over, i:v.items.length - 1 }; });
    return;
  }
  past.push(d.before); if (past.length > 80) past.shift(); future = [];
  if (d.kind === 'item' && d.over >= 0 && d.over !== sel.v) { // moved across to another vase
    const a = D.vases[sel.v], b = D.vases[d.over], q = a.items.splice(sel.i, 1)[0], A = place(a), B = place(b); q.x = clamp((A.x + q.x * A.k - B.x) / B.k, -400, 400); q.y = clamp((A.y + (q.y - VASES[a.t].H) * A.k - B.y) / B.k + VASES[b.t].H, -460, 160); b.items.push(q); sel = { v:d.over, i:b.items.length - 1 };
  }
  commit();
}
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);

/* ---------- the long table ---------- */
function openLong() {
  if (!D.vases.some(v => v.items.length)) return toast('Put some flowers in first');
  $('long').hidden = false; drawLong(); $('closelong').focus();
}
function drawLong() {
  const W = innerWidth, H = innerHeight, sc = Math.max(W / PW, H / PH), L = $('longscene'), keep = sel; sel = { v:-1, i:-1 };
  const full = D.vases.filter(v => v.items.length).sort((a, b) => a.v - b.v), N = 24, px = Math.min(1.3, sc * Math.min(2, devicePixelRatio || 1));
  L.innerHTML = `<div style="width:${PW * sc}px;height:100%"></div><div class="world" style="transform:translateY(${-(PH * sc - H) * .55}px) scale(${sc})"><img class="bg" src="p/garden-${D.cloth}.webp" alt="Your vases repeated down a long table set for dinner in a garden"><div></div><div></div></div>`;
  const [, sh, vs] = L.lastChild.children;
  for (let k = 0; k < N; k++) { const a = document.createElement('div'), b = document.createElement('div'); a.className = 'vase'; b.className = 'shade'; vs.append(a); sh.append(b); put(a, b, full[k % full.length], k, spot(GARDEN, k % 2 ? 3.5 : -3.5, 8 + k * 29 + k * k * .35), px); a.querySelectorAll('[tabindex]').forEach(e => { e.removeAttribute('tabindex'); e.removeAttribute('role'); }); }
  L.scrollLeft = (PW * sc - W) * .3; sel = keep;
}
function closeLong() { $('long').hidden = true; $('longscene').innerHTML = ''; $('tableview').focus(); }
$('tableview').onclick = openLong; $('closelong').onclick = closeLong;

/* ---------- saved designs and share links ---------- */
const pack = d => btoa(JSON.stringify([d.cloth, d.vases.map(v => [v.t, v.c, Math.round(v.u * 10), Math.round(v.v * 10), v.items.map(q => [F.indexOf(BY[q.f]), Math.round(q.x), Math.round(q.y), Math.round(q.s * 100), Math.round(q.r), q.m])]), 2])).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function unpack(s) { try { const [cloth, vs, ver] = JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/'))); return clean({ cloth, vases:vs.map(([t, c, x, y, items]) => ({ t, c, ...(ver === 2 ? { u:x / 10, v:y / 10 } : { x, y }), items:items.map(([f, x, y, s, r, m]) => ({ f:F[f]?.id, x, y, s:s / 100, r, m })) })) }); } catch { return null; } }
function drawSaved() {
  const L = store.get('saved', []);
  $('saved').innerHTML = `<button type="button" class="x" data-x aria-label="Close">&#10005;</button><div class="in"><h2>My designs</h2><form id="sf"><input type="text" id="sname" maxlength="60" placeholder="Name this design" aria-label="Design name"><button class="main">Save</button></form>
    ${L.length ? `<ul>${L.map((d, i) => `<li><span>${esc(d.name)}</span><button type="button" data-s="open" data-n="${i}">Open</button><button type="button" data-s="link" data-n="${i}">Copy link</button><button type="button" data-s="del" data-n="${i}">Delete</button></li>`).join('')}</ul>` : '<p>Nothing saved yet. The design you are working on is always kept on this device.</p>'}
    <div class="acts"><button type="button" data-s="linknow">Copy a link to the current design</button><button type="button" data-s="start">Start from the sample inspo</button><button type="button" data-s="blank">Start with empty vases</button></div>
    <p class="src">Saved designs stay in this browser. To show one on another phone or computer, send its link.</p></div>`;
}
$('designs').onclick = () => { drawSaved(); $('saved').showModal(); };
async function copyLink(d) { const u = location.href.split('#')[0] + '#d=' + pack(d); try { await navigator.clipboard.writeText(u); toast('Link copied'); } catch { prompt('Copy this link', u); } }
$('saved').addEventListener('submit', e => { e.preventDefault(); const L = store.get('saved', []); L.unshift({ name:$('sname').value.trim() || `Design ${L.length + 1}`, d:D }); store.set('saved', L); drawSaved(); toast('Saved'); });
$('saved').addEventListener('click', e => {
  const b = e.target.closest('[data-s]'); if (!b) return; const L = store.get('saved', []), s = L[b.dataset.n];
  const load = d => { change(() => D = d); sel = { v:0, i:-1 }; render(); $('saved').close(); $('stage').scrollLeft = 0; };
  if (b.dataset.s === 'open') load(clean(s.d) || fresh());
  if (b.dataset.s === 'link') copyLink(clean(s.d));
  if (b.dataset.s === 'linknow') copyLink(D);
  if (b.dataset.s === 'start') load(fresh());
  if (b.dataset.s === 'blank') load({ ...clone(D), vases:fresh().vases.map(v => ({ ...v, items:[] })) });
  if (b.dataset.s === 'del') { L.splice(b.dataset.n, 1); store.set('saved', L); drawSaved(); }
});

/* ---------- pages ---------- */
const gf = filters($('gf'), 'g', () => drawGrid()), tf = filters($('tf'), 't', () => drawTray());
$('gclear').onclick = () => gf.clear();
let trayDrawn = false;
function route() {
  const h = location.hash.slice(1);
  if (h.startsWith('d=')) { const d = unpack(h.slice(2)); if (d) { if (D) snap(); D = d; store.set('design', D); sel = { v:0, i:-1 }; } history.replaceState(null, '', '#builder'); toast(d ? 'Design opened' : 'That link did not work'); return route(); }
  const b = h === 'builder';
  $('builder').hidden = !b; $('flowers').hidden = b;
  b ? $('tab-builder').setAttribute('aria-current', 'page') : $('tab-builder').removeAttribute('aria-current');
  b ? $('tab-flowers').removeAttribute('aria-current') : $('tab-flowers').setAttribute('aria-current', 'page');
  if (b) { if (!trayDrawn) { trayDrawn = true; drawTray(); } render(); }
}
addEventListener('hashchange', () => { route(); scrollTo(0, 0); });
new ResizeObserver(() => { if (!$('builder').hidden) layout(); if (!$('long').hidden) drawLong(); }).observe($('stage'));
addEventListener('resize', () => { if (!$('long').hidden) drawLong(); });
drawGrid(); route(); addEventListener('load', () => scrollTo(0, 0));
}
