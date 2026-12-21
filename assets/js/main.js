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

  /* ---------- Hero reveal: mouse movement or scroll ---------- */
  const hero = document.querySelector('.hero');
  const globe = hero.querySelector('.hero__globe');
  const parts = [...hero.querySelectorAll('.r')];
  const hint = hero.querySelector('.hero__hint');
  if (!reduce) {
    let mouseP = 0, scrollP = 0, cur = 0, lastX = null, lastY = null;
    const clamp = v => Math.max(0, Math.min(1, v));
    const render = p => {
      const g = 1 - p * 0.8;
      globe.style.opacity = g.toFixed(3);
      globe.style.filter = `blur(${(p * 1.2).toFixed(2)}px) saturate(${(1 - p * .35).toFixed(2)})`;
      globe.style.transform = `translateX(-50%) scale(${(1 - p * 0.04).toFixed(4)})`;
      parts.forEach((el, i) => {
        const start = 0.12 + i * 0.13, t = clamp((p - start) / 0.32);
        const e = 1 - Math.pow(1 - t, 3);
        el.style.opacity = e.toFixed(3);
        el.style.transform = `translateY(${((1 - e) * 18).toFixed(1)}px)`;
        el.style.filter = `blur(${((1 - e) * 6).toFixed(1)}px)`;
      });
      if (hint) hint.style.opacity = p > 0.04 ? '0' : '1';
    };
    hero.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      if (lastX !== null) mouseP = clamp(mouseP + Math.hypot(e.clientX - lastX, e.clientY - lastY) / 1400);
      lastX = e.clientX; lastY = e.clientY;
    });
    const onScroll = () => {
      const r = hero.getBoundingClientRect();
      const range = hero.offsetHeight - window.innerHeight;
      scrollP = clamp(-r.top / (range * 0.75));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    const tick = () => {
      const target = Math.max(mouseP, scrollP);
      cur += (target - cur) * 0.08;
      if (Math.abs(target - cur) < 0.0005) cur = target;
      render(cur);
      requestAnimationFrame(tick);
    };
    render(0);
    requestAnimationFrame(tick);
    if (window.matchMedia('(hover: none)').matches && hint) hint.textContent = 'Scroll to reveal';
  }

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
    const want = p > 0.3 && p < 1.3;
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
