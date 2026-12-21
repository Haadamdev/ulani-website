/* ULANI — interactions */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = typeof window.gsap !== 'undefined';
  if (hasGsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  /* ---------- Nav: solid as soon as the page scrolls ---------- */
  const nav = document.getElementById('nav');
  const setNav = () => nav.classList.toggle('is-solid', window.scrollY > 4);
  setNav();
  window.addEventListener('scroll', setNav, { passive: true });

  /* Mobile menu */
  const burger = nav.querySelector('.nav__burger');
  const menu = document.getElementById('menu');
  const closeMenu = () => { menu.hidden = true; burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-label', 'Open menu'); document.body.style.overflow = ''; };
  burger.addEventListener('click', () => {
    const open = menu.hidden;
    menu.hidden = !open;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.style.overflow = open ? 'hidden' : '';
  });
  menu.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { closeMenu(); burger.focus(); } });

  /* Active link */
  const links = [...document.querySelectorAll('.nav__links a')];
  const secs = ['when', 'story', 'muse', 'lineup', 'worlds'].map(id => document.getElementById(id));
  const setActive = () => {
    const mid = window.innerHeight * 0.45;
    const on = secs.find(el => { const r = el.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; });
    links.forEach(a => a.classList.toggle('is-active', !!on && a.getAttribute('href') === '#' + on.id));
  };
  window.addEventListener('scroll', setActive, { passive: true });
  setActive();

  /* ---------- Smooth scrolling (Lenis) ---------- */
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1.15, smoothWheel: true });
    if (hasGsap) {
      lenis.on('scroll', () => window.ScrollTrigger && ScrollTrigger.update());
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    const el = id === '#top' ? document.body : document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    const navH = nav.offsetHeight;
    if (lenis) lenis.scrollTo(id === '#top' ? 0 : el, { offset: -navH, duration: 1.4 });
    else window.scrollTo({ top: id === '#top' ? 0 : el.getBoundingClientRect().top + scrollY - navH, behavior: reduce ? 'auto' : 'smooth' });
    history.replaceState(null, '', id);
  });

  /* ---------- Hero: beaded globe separates into particles, revealing the title ---------- */
  const hero = document.querySelector('.hero');
  const globe = document.getElementById('globe');
  const img = globe.querySelector('.hero__img');
  const canvas = hero.querySelector('.hero__canvas');
  const parts = [...globe.querySelectorAll('.r')];
  const hint = hero.querySelector('.hero__hint');
  const touch = window.matchMedia('(hover: none)').matches;
  if (hint && touch) hint.textContent = 'Tap the globe';

  let open = false, t = 0, entry = { x: 0.5, y: 0.5 };
  const setText = p => parts.forEach((el, i) => {
    const k = Math.max(0, Math.min(1, (p - 0.25 - i * 0.08) / 0.4));
    const e = 1 - Math.pow(1 - k, 3);
    el.style.opacity = e.toFixed(3);
    el.style.transform = `translateY(${((1 - e) * 14).toFixed(1)}px)`;
  });

  // Particle system: the canvas covers the whole hero, so particles can drift right off its edges
  const stage = hero.querySelector('.hero__stage');
  const OPEN_MS = 3400, CLOSE_MS = 2600;
  let P = null, ctx = null, W = 0, H = 0, raf = 0, buf = null, data32 = null, cell = 3, key = '', last = 0, clock = 0;
  const build = () => {
    const sr = stage.getBoundingClientRect(), gr = globe.getBoundingClientRect();
    W = Math.round(sr.width); H = Math.round(sr.height);
    const gw = Math.round(gr.width), gh = Math.round(gr.height);
    const ox = Math.round(gr.left - sr.left), oy = Math.round(gr.top - sr.top);
    if (!W || !H || !gw || !img.naturalWidth) return false;
    key = [W, H, gw, gh, ox, oy].join();
    canvas.width = W; canvas.height = H;
    ctx = canvas.getContext('2d');
    const off = document.createElement('canvas'); off.width = gw; off.height = gh;
    const o = off.getContext('2d'); o.drawImage(img, 0, 0, gw, gh);
    const src = o.getImageData(0, 0, gw, gh).data;
    cell = Math.max(2, Math.round(Math.sqrt(gw * gh / 60000)));
    const hx = [], hy = [], col = [], al = [];
    for (let y = 0; y < gh; y += cell) for (let x = 0; x < gw; x += cell) {
      const i = (Math.min(gh - 1, y + (cell >> 1)) * gw + Math.min(gw - 1, x + (cell >> 1))) * 4;
      if (src[i + 3] < 40) continue;
      hx.push(ox + x); hy.push(oy + y);
      col.push(src[i] | (src[i + 1] << 8) | (src[i + 2] << 16)); al.push(src[i + 3]);
    }
    const n = hx.length, cx = ox + gw / 2, cy = oy + gh / 2, far = Math.hypot(W, H);
    P = { n, hx: Float32Array.from(hx), hy: Float32Array.from(hy), col: Uint32Array.from(col), al: Uint8Array.from(al),
      vx: new Float32Array(n), vy: new Float32Array(n), curl: new Float32Array(n), ph: new Float32Array(n), amp: new Float32Array(n), d: new Float32Array(n) };
    for (let i = 0; i < n; i++) {
      const ang = Math.atan2(P.hy[i] - cy, P.hx[i] - cx) + (Math.random() - 0.5) * 1.1;
      const mag = far * (0.55 + Math.random() * 0.6);           // far enough to leave the hero
      P.vx[i] = Math.cos(ang) * mag; P.vy[i] = Math.sin(ang) * mag;
      P.curl[i] = (Math.random() - 0.5) * 0.5;                  // sideways bow in the path
      P.ph[i] = Math.random() * Math.PI * 2;
      P.amp[i] = 10 + Math.random() * 22;                       // watery wobble
    }
    setDelays();
    buf = ctx.createImageData(W, H); data32 = new Uint32Array(buf.data.buffer);
    return true;
  };
  const setDelays = () => {
    if (!P) return;
    const gr = globe.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const ex = gr.left - sr.left + entry.x * gr.width, ey = gr.top - sr.top + entry.y * gr.height, R = Math.hypot(gr.width, gr.height);
    for (let i = 0; i < P.n; i++) P.d[i] = Math.min(1, Math.hypot(P.hx[i] - ex, P.hy[i] - ey) / R) * 0.38 + Math.random() * 0.07;
  };
  const draw = () => {
    data32.fill(0);
    const n = P.n, c = cell, tm = clock / 1000;
    for (let i = 0; i < n; i++) {
      let k = (t - P.d[i]) / 0.55; k = k < 0 ? 0 : k > 1 ? 1 : k;
      const e = 0.5 - 0.5 * Math.cos(Math.PI * k);              // ease in-out
      let a = P.al[i];
      if (e > 0.72) a = (a * (1 - (e - 0.72) / 0.28)) | 0;
      if (a < 4) continue;
      let x = P.hx[i], y = P.hy[i];
      if (e > 0) {
        const bow = Math.sin(Math.PI * e) * P.curl[i];
        const w = P.amp[i] * Math.sin(Math.PI * Math.min(1, e * 1.4));
        x += P.vx[i] * e - P.vy[i] * bow + Math.sin(tm * 1.7 + P.ph[i] + P.hy[i] * 0.018) * w;
        y += P.vy[i] * e + P.vx[i] * bow + Math.cos(tm * 1.3 + P.ph[i] + P.hx[i] * 0.018) * w;
      }
      const s = e > 0.01 ? Math.max(1, Math.round(c * (1 - e * 0.45))) : c;
      const x0 = x | 0, y0 = y | 0;
      if (x0 >= W || y0 >= H || x0 + s <= 0 || y0 + s <= 0) continue;
      const v = P.col[i] | (a << 24);
      const xa = x0 < 0 ? 0 : x0, xb = Math.min(W, x0 + s), ya = y0 < 0 ? 0 : y0, yb = Math.min(H, y0 + s);
      for (let yy = ya; yy < yb; yy++) { const row = yy * W; for (let xx = xa; xx < xb; xx++) data32[row + xx] = v; }
    }
    ctx.putImageData(buf, 0, 0);
  };
  const loop = now => {
    const dt = Math.min(50, now - (last || now)); last = now; clock += dt;
    t = open ? Math.min(1, t + dt / OPEN_MS) : Math.max(0, t - dt / CLOSE_MS);
    draw(); setText(t);
    if (t === 0 && !open) { globe.classList.remove('is-particles'); ctx.clearRect(0, 0, W, H); raf = 0; last = 0; return; }
    if (t === 1 && open) { ctx.clearRect(0, 0, W, H); raf = 0; last = 0; return; }
    raf = requestAnimationFrame(loop);
  };
  const setOpen = (v, ev) => {
    if (v === open) return;
    open = v;
    globe.setAttribute('aria-pressed', String(v));
    globe.classList.toggle('is-open', v);
    if (hint) hint.style.opacity = v ? '0' : '';
    if (reduce) { setText(v ? 1 : 0); return; }
    if (t === 0) {
      const sr = stage.getBoundingClientRect(), gr = globe.getBoundingClientRect();
      const k = [Math.round(sr.width), Math.round(sr.height), Math.round(gr.width), Math.round(gr.height), Math.round(gr.left - sr.left), Math.round(gr.top - sr.top)].join();
      if ((!P || k !== key) && !build()) { setText(v ? 1 : 0); img.style.opacity = v ? '0' : ''; return; }
      if (ev) { entry = { x: (ev.clientX - gr.left) / gr.width, y: (ev.clientY - gr.top) / gr.height }; setDelays(); }
    }
    if (!raf) { draw(); globe.classList.add('is-particles'); raf = requestAnimationFrame(loop); }
  };
  // Hover on the illustration itself (not its transparent corners) opens; leaving closes.
  const overArt = ev => {
    const r = globe.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
    return (x * x) / 0.25 + (y * y) / 0.25 <= 1.0;
  };
  globe.addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse') setOpen(open ? true : overArt(ev), ev); });
  globe.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') setOpen(false); });
  globe.addEventListener('click', ev => { if (ev.pointerType !== 'mouse') setOpen(!open, ev); });
  globe.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setOpen(!open, null); } });
  globe.addEventListener('blur', () => setOpen(false));
  if (img.complete) setText(0); else img.addEventListener('load', () => setText(0));

  /* ---------- Star field on the beige and green sections ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const seedRand = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sprinkle = (sec, seed) => {
    const layer = document.createElement('div'); layer.className = 'stars'; layer.setAttribute('aria-hidden', 'true');
    const rnd = seedRand(seed);
    const w = sec.offsetWidth, h = sec.offsetHeight;
    const step = Math.max(110, Math.sqrt(w * h / 60));          // jittered grid keeps it organic and even
    for (let y = step * 0.3; y < h; y += step) for (let x = step * 0.3; x < w; x += step) {
      if (rnd() < 0.35) continue;
      const px = x + (rnd() - 0.5) * step * 0.9, py = y + (rnd() - 0.5) * step * 0.9;
      const big = rnd() < 0.45;
      const el = big ? document.createElementNS(NS, 'svg') : document.createElement('i');
      if (big) { const sz = 5 + rnd() * 6; el.setAttribute('viewBox', '0 0 40 40'); el.style.width = el.style.height = sz + 'px'; const u = document.createElementNS(NS, 'use'); u.setAttribute('href', '#spark'); el.appendChild(u); }
      el.style.left = (px / w * 100).toFixed(2) + '%'; el.style.top = (py / h * 100).toFixed(2) + '%';
      el.style.setProperty('--o', (0.35 + rnd() * 0.45).toFixed(2));
      el.style.setProperty('--d', (3 + rnd() * 4).toFixed(2) + 's');
      el.style.setProperty('--dl', (-rnd() * 6).toFixed(2) + 's');
      layer.appendChild(el);
    }
    const host = sec.classList.contains('hero') ? sec.querySelector('.hero__stage') : sec;
    host.insertBefore(layer, host.firstChild);
  };
  const starSecs = ['.hero', '.story', '.reasons', '.lineup', '.worlds'];
  const paint = () => { document.querySelectorAll('.stars').forEach(l => l.remove()); starSecs.forEach((q, i) => { const el = document.querySelector(q); if (el) sprinkle(el, 1234 + i * 977); }); };
  paint();
  let sw = window.innerWidth, srz;
  window.addEventListener('resize', () => { clearTimeout(srz); srz = setTimeout(() => { if (Math.abs(window.innerWidth - sw) > 40) { sw = window.innerWidth; paint(); } }, 300); });

  /* ---------- Back to top ---------- */
  const totop = document.getElementById('totop');
  totop.hidden = false;
  const setTop = () => totop.classList.toggle('is-on', window.scrollY > window.innerHeight * 0.8);
  window.addEventListener('scroll', setTop, { passive: true }); setTop();
  totop.addEventListener('click', () => {
    if (lenis) lenis.scrollTo(0, { duration: 1.6 }); else window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    document.querySelector('.nav__logo').focus({ preventScroll: true });
  });

  /* ---------- Muse panel ---------- */
  const muse = document.querySelector('.muse');
  const toggle = muse.querySelector('.muse__toggle');
  let scrollOpen = false, clickOpen = false, hoverOpen = false;
  const setMuse = () => {
    const open = scrollOpen || clickOpen || hoverOpen;
    muse.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', () => { clickOpen = !clickOpen; if (!clickOpen) scrollOpen = false; setMuse(); });
  toggle.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hoverOpen = true; setMuse(); } });
  muse.querySelector('.muse__fig').addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hoverOpen = false; setMuse(); } });
  const onMuseScroll = () => {
    const r = muse.getBoundingClientRect();
    const range = muse.offsetHeight - window.innerHeight;
    if (range <= 0) return;
    const p = -r.top / range;
    const want = p > 0.12 && p < 0.92;
    if (want !== scrollOpen) { scrollOpen = want; setMuse(); }
  };
  window.addEventListener('scroll', onMuseScroll, { passive: true });
  onMuseScroll();

  /* ---------- Muse: the whole section gathers from particles as you scroll in, and scatters as you leave ---------- */
  (() => {
    const stageM = muse.querySelector('.muse__stage');
    const cv = muse.querySelector('.muse__canvas');
    document.body.appendChild(cv);             // fixed, full-viewport layer so particles can cross section edges
    const srcs = [muse.querySelector('.muse__fig img'), ...muse.querySelectorAll('.col')];
    const texts = [muse.querySelector('.eyebrow'), muse.querySelector('.muse__name'), muse.querySelector('.muse__panel')];
    const ease = k => k <= 0 ? 0 : k >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * k);
    const amount = () => {                       // 0 = scattered, 1 = solid
      const r = muse.getBoundingClientRect(), vh = window.innerHeight, span = vh * 0.62;
      const inA = (vh - r.top) / span, outA = r.bottom / span;
      return Math.max(0, Math.min(1, inA, outA));
    };
    const setTexts = a => texts.forEach(el => { if (el) el.style.opacity = ease((a - 0.72) / 0.28).toFixed(3); });
    if (reduce) {
      const f = () => { const a = amount(); muse.style.setProperty('--m', a); setTexts(a); srcs.forEach(i => i.style.opacity = a.toFixed(2)); };
      window.addEventListener('scroll', f, { passive: true }); f(); return;
    }
    let M = null, mctx = null, MW = 0, MH = 0, mbuf = null, m32 = null, mkey = '', shown = 1, mraf = 0, mclock = 0, mlast = 0, near = false;
    const keyOf = () => { const sr = stageM.getBoundingClientRect(); return [window.innerWidth, window.innerHeight, Math.round(sr.width), Math.round(sr.height), ...srcs.map(i => { const r = i.getBoundingClientRect(); return [Math.round(r.left - sr.left), Math.round(r.top - sr.top), Math.round(r.width), Math.round(r.height)].join(':'); })].join(); };
    const buildM = () => {
      const sr = stageM.getBoundingClientRect();
      MW = window.innerWidth; MH = window.innerHeight;
      if (!MW || !MH) return false;
      cv.width = MW; cv.height = MH; mctx = cv.getContext('2d');
      let area = 0; const boxes = [];
      for (const im of srcs) {
        if (!im.complete || !im.naturalWidth) continue;
        const r = im.getBoundingClientRect();
        if (r.width < 4 || r.height < 4 || getComputedStyle(im).display === 'none') continue;
        boxes.push({ im, x: Math.round(r.left - sr.left), y: Math.round(r.top - sr.top), w: Math.round(r.width), h: Math.round(r.height) });
        area += r.width * r.height;
      }
      if (!boxes.length) return false;
      const c = Math.max(2, Math.round(Math.sqrt(area / 65000)));
      const hx = [], hy = [], col = [], al = [];
      for (const b of boxes) {
        const off = document.createElement('canvas'); off.width = b.w; off.height = b.h;
        const o = off.getContext('2d'); o.drawImage(b.im, 0, 0, b.w, b.h);
        const d = o.getImageData(0, 0, b.w, b.h).data;
        for (let y = 0; y < b.h; y += c) for (let x = 0; x < b.w; x += c) {
          const i = (Math.min(b.h - 1, y + (c >> 1)) * b.w + Math.min(b.w - 1, x + (c >> 1))) * 4;
          if (d[i + 3] < 40) continue;
          if (d[i] > 247 && d[i + 1] > 247 && d[i + 2] > 247) continue;   // skip the white mist, it blends into the silver ground
          hx.push(b.x + x); hy.push(b.y + y); col.push(d[i] | (d[i + 1] << 8) | (d[i + 2] << 16)); al.push(d[i + 3]);
        }
      }
      const n = hx.length, far = Math.hypot(MW, MH);
      M = { n, c, hx: Float32Array.from(hx), hy: Float32Array.from(hy), col: Uint32Array.from(col), al: Uint8Array.from(al),
        sx: new Float32Array(n), sy: new Float32Array(n), curl: new Float32Array(n), ph: new Float32Array(n), amp: new Float32Array(n), d: new Float32Array(n) };
      for (let i = 0; i < n; i++) {
        // each particle starts somewhere across (and beyond) the screen
        const ang = Math.random() * Math.PI * 2, rad = far * (0.35 + Math.random() * 0.75);
        M.sx[i] = MW / 2 + Math.cos(ang) * rad - M.hx[i];
        M.sy[i] = MH / 2 + Math.sin(ang) * rad - M.hy[i];   // relative to the stage's resting place
        M.curl[i] = (Math.random() - 0.5) * 0.45;
        M.ph[i] = Math.random() * Math.PI * 2;
        M.amp[i] = 10 + Math.random() * 22;
        M.d[i] = Math.random() * 0.35;
      }
      mbuf = mctx.createImageData(MW, MH); m32 = new Uint32Array(mbuf.data.buffer);
      mkey = keyOf();
      return true;
    };
    const drawM = a => {
      m32.fill(0);
      const so = stageM.getBoundingClientRect(), ox = so.left, oy = so.top;
      const tm = mclock / 1000, n = M.n, c = M.c, sp = 1 - a;    // sp: how scattered the section is
      for (let i = 0; i < n; i++) {
        const e = ease((sp - M.d[i]) / 0.65 + 0.0001);
        let al = M.al[i];
        if (e > 0.7) al = (al * (1 - (e - 0.7) / 0.3)) | 0;
        if (al < 4) continue;
        let x = M.hx[i] + ox, y = M.hy[i] + oy;
        if (e > 0) {
          const bow = Math.sin(Math.PI * e) * M.curl[i];
          const w = M.amp[i] * Math.sin(Math.PI * Math.min(1, e * 1.4));
          x += M.sx[i] * e - M.sy[i] * bow + Math.sin(tm * 1.7 + M.ph[i] + M.hy[i] * 0.018) * w;
          y += M.sy[i] * e + M.sx[i] * bow + Math.cos(tm * 1.3 + M.ph[i] + M.hx[i] * 0.018) * w;
        }
        const s = e > 0.01 ? Math.max(1, Math.round(c * (1 - e * 0.45))) : c;
        const x0 = x | 0, y0 = y | 0;
        if (x0 >= MW || y0 >= MH || x0 + s <= 0 || y0 + s <= 0) continue;
        const v = M.col[i] | (al << 24);
        const xa = x0 < 0 ? 0 : x0, xb = Math.min(MW, x0 + s), ya = y0 < 0 ? 0 : y0, yb = Math.min(MH, y0 + s);
        for (let yy = ya; yy < yb; yy++) { const row = yy * MW; for (let xx = xa; xx < xb; xx++) m32[row + xx] = v; }
      }
      mctx.putImageData(mbuf, 0, 0);
    };
    const frameM = now => {
      mraf = 0;
      const dt = Math.min(50, now - (mlast || now)); mlast = now; mclock += dt;
      const target = amount();
      shown += (target - shown) * 0.18;                         // a little lag so it feels fluid under the wheel
      if (Math.abs(target - shown) < 0.002) shown = target;
      setTexts(shown);
      if (shown >= 0.999) {                                     // solid: show the real, crisp images
        muse.classList.remove('is-particles'); if (mctx) mctx.clearRect(0, 0, MW, MH); cv.style.visibility = 'hidden';
      } else {
        if (!M || keyOf() !== mkey) { muse.classList.remove('is-particles'); if (!buildM()) { if (near) mraf = requestAnimationFrame(frameM); return; } }
        drawM(shown); muse.classList.add('is-particles'); cv.style.visibility = '';
      }
      if (near) mraf = requestAnimationFrame(frameM); else { mlast = 0; if (mctx) mctx.clearRect(0, 0, MW, MH); }
    };
    new IntersectionObserver(es => {
      near = es[0].isIntersecting;
      if (near && !mraf) mraf = requestAnimationFrame(frameM);
    }, { rootMargin: '25% 0px 25% 0px' }).observe(muse);
    shown = amount();
    setTexts(shown);
    window.addEventListener('resize', () => { M = null; });
  })();

  /* ---------- Line-up carousel ---------- */
  const car = document.querySelector('.car');
  const items = [...car.querySelectorAll('.car__item')];
  const nowEl = car.querySelector('.car__now');
  const n = items.length;
  let active = 1;
  const layout = () => {
    const w = items[0].offsetWidth;
    const small = window.innerWidth < 760;
    items.forEach((el, i) => {
      let d = i - active;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      const ad = Math.abs(d);
      const scale = ad === 0 ? 1 : 0.74;
      const x = ad === 0 ? 0 : Math.sign(d) * (small ? w * 0.78 : w * (0.92 + (ad - 1) * 0.6));
      el.style.transform = `translateX(${x}px) translateY(${ad === 0 ? 0 : w * 0.16}px) scale(${scale})`;
      el.style.opacity = ad === 0 ? 1 : ad === 1 ? 0.42 : 0;
      el.style.zIndex = String(10 - ad);
      el.style.pointerEvents = ad > 1 ? 'none' : '';
      el.style.filter = ad === 0 ? 'none' : 'saturate(.7)';
      el.classList.toggle('is-active', ad === 0);
      el.setAttribute('aria-hidden', ad === 0 ? 'false' : 'true');
    });
    nowEl.textContent = String(active + 1).padStart(2, '0');
  };
  const go = k => { active = (k + n) % n; layout(); };
  car.querySelector('.car__prev').addEventListener('click', () => go(active - 1));
  car.querySelector('.car__next').addEventListener('click', () => go(active + 1));
  items.forEach((el, i) => el.addEventListener('click', () => { if (i !== active) go(i); }));
  car.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(active - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(active + 1); }
  });
  let sx = null;
  const track = car.querySelector('.car__track');
  track.addEventListener('pointerdown', e => { sx = e.clientX; });
  track.addEventListener('pointerup', e => {
    if (sx === null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 40) go(active + (dx < 0 ? 1 : -1));
  });
  window.addEventListener('resize', layout);
  layout();

  /* ---------- Gentle entrances ---------- */
  if (!reduce && hasGsap && window.ScrollTrigger) {
    const up = sel => gsap.utils.toArray(sel).forEach(el => {
      gsap.from(el, { y: 28, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });
    up('.story__text > *');
    up('.reasons__h, .worlds__h, .when__grid, .join__card');
    gsap.from('.story__art img', { y: 60, opacity: 0, duration: 1.4, ease: 'power3.out', scrollTrigger: { trigger: '.story__art', start: 'top 85%', once: true } });
    ScrollTrigger.batch('.cards li, .worlds__list li, .tags li', {
      start: 'top 90%', once: true,
      onEnter: b => gsap.from(b, { y: 24, opacity: 0, duration: .8, ease: 'power3.out', stagger: .08 })
    });
    gsap.from('.join__horn--l', { xPercent: -30, opacity: 0, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: '.join', start: 'top 70%', once: true } });
    gsap.from('.join__horn--r', { xPercent: 30, opacity: 0, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: '.join', start: 'top 70%', once: true } });
  }
})();
