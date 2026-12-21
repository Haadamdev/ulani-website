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
  const canvas = globe.querySelector('.hero__canvas');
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

  // Particle system
  let P = null, ctx = null, W = 0, H = 0, raf = 0, buf = null, data32 = null, cell = 3, dpr = 1;
  const build = () => {
    const r = globe.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.round(r.width * dpr); H = Math.round(r.height * dpr);
    if (!W || !H || !img.naturalWidth) return false;
    canvas.width = W; canvas.height = H;
    ctx = canvas.getContext('2d');
    const off = document.createElement('canvas'); off.width = W; off.height = H;
    const o = off.getContext('2d'); o.drawImage(img, 0, 0, W, H);
    const src = o.getImageData(0, 0, W, H).data;
    cell = Math.max(Math.round(2 * dpr), Math.round(Math.sqrt(W * H / 70000)));
    const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);
    const hx = [], hy = [], col = [], al = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const px = Math.min(W - 1, x * cell + (cell >> 1)), py = Math.min(H - 1, y * cell + (cell >> 1));
      const i = (py * W + px) * 4;
      if (src[i + 3] < 40) continue;
      hx.push(x * cell); hy.push(y * cell);
      col.push(src[i] | (src[i + 1] << 8) | (src[i + 2] << 16)); al.push(src[i + 3]);
    }
    const n = hx.length, cx = W / 2, cy = H / 2, R = Math.hypot(cx, cy);
    P = { n, hx: Int32Array.from(hx), hy: Int32Array.from(hy), col: Uint32Array.from(col), al: Uint8Array.from(al),
      vx: new Float32Array(n), vy: new Float32Array(n), d: new Float32Array(n), rot: new Float32Array(n) };
    for (let i = 0; i < n; i++) {
      // scatter outward from the centre, with spread and a little swirl
      const dx = P.hx[i] - cx, dy = P.hy[i] - cy;
      const ang = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.9;
      const mag = R * (0.35 + Math.random() * 0.9);
      P.vx[i] = Math.cos(ang) * mag; P.vy[i] = Math.sin(ang) * mag - R * 0.08 * Math.random();
      P.rot[i] = (Math.random() - 0.5) * 0.6;
    }
    buf = ctx.createImageData(W, H); data32 = new Uint32Array(buf.data.buffer);
    setDelays();
    return true;
  };
  const setDelays = () => {
    if (!P) return;
    const ex = entry.x * W, ey = entry.y * H, R = Math.hypot(W, H);
    for (let i = 0; i < P.n; i++) P.d[i] = Math.min(1, Math.hypot(P.hx[i] - ex, P.hy[i] - ey) / R) * 0.45 + Math.random() * 0.08;
  };
  const draw = () => {
    data32.fill(0);
    const n = P.n, c = cell;
    for (let i = 0; i < n; i++) {
      let k = (t - P.d[i]) / 0.5; k = k < 0 ? 0 : k > 1 ? 1 : k;
      const e = k * k * (3 - 2 * k);
      const a = (P.al[i] * (1 - e)) | 0;
      if (a < 4) continue;
      const sw = e * P.rot[i];
      const x0 = (P.hx[i] + P.vx[i] * e - P.vy[i] * sw * e) | 0;
      const y0 = (P.hy[i] + P.vy[i] * e + P.vx[i] * sw * e + e * e * H * 0.12) | 0;
      const s = e > 0.02 ? Math.max(1, (c * (1 - e * 0.5)) | 0) : c;
      if (x0 >= W || y0 >= H || x0 + s <= 0 || y0 + s <= 0) continue;
      const v = P.col[i] | (a << 24);
      const xa = x0 < 0 ? 0 : x0, xb = Math.min(W, x0 + s), ya = y0 < 0 ? 0 : y0, yb = Math.min(H, y0 + s);
      for (let y = ya; y < yb; y++) { const row = y * W; for (let x = xa; x < xb; x++) data32[row + x] = v; }
    }
    ctx.putImageData(buf, 0, 0);
  };
  const loop = () => {
    const target = open ? 1 : 0;
    t += (target - t) * (open ? 0.045 : 0.06);
    if (Math.abs(target - t) < 0.002) t = target;
    draw(); setText(t);
    if (t === 0) { globe.classList.remove('is-particles'); ctx.clearRect(0, 0, W, H); raf = 0; return; }
    raf = requestAnimationFrame(loop);
  };
  const setOpen = (v, ev) => {
    if (v === open) return;
    open = v;
    globe.setAttribute('aria-pressed', String(v));
    globe.classList.toggle('is-open', v);
    if (hint) hint.style.opacity = v ? '0' : '';
    if (reduce) { setText(v ? 1 : 0); return; }
    if (!P && !build()) { setText(v ? 1 : 0); img.style.opacity = v ? '0' : ''; return; }
    if (v && t === 0 && ev) {
      const r = globe.getBoundingClientRect();
      entry = { x: (ev.clientX - r.left) / r.width, y: (ev.clientY - r.top) / r.height };
      setDelays();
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
  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { P = null; if (open || t > 0) { build(); } }, 200); });
  if (img.complete) setText(0); else img.addEventListener('load', () => setText(0));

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
    const want = p > 0.15 && p < 1.3;
    if (want !== scrollOpen) { scrollOpen = want; setMuse(); }
  };
  window.addEventListener('scroll', onMuseScroll, { passive: true });
  onMuseScroll();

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
