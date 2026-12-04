/* Dust & Furious — floating before/after gallery with a lightbox. Light: one CSS variable on scroll. */
(() => {
  'use strict';
  const gal = document.querySelector('[data-gallery]');
  const lb = document.querySelector('[data-lb]');
  if (!gal || !lb) return;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const tiles = [...gal.querySelectorAll('.gtile')];

  /* ---------- entrance + scroll depth (only while on screen) ---------- */
  let active = false, ticking = false;
  const update = () => {
    ticking = false;
    const r = gal.getBoundingClientRect();
    const vh = window.innerHeight;
    // -1 when the section enters from below, 0 when centred, +1 as it leaves at the top
    const p = clamp((vh / 2 - (r.top + r.height / 2)) / (vh / 2 + r.height / 2), -1, 1);
    gal.style.setProperty('--sp', (p < 0 ? p * 1.1 : p * 0.6).toFixed(3));
  };
  const onScroll = () => { if (active && !ticking) { ticking = true; requestAnimationFrame(update); } };
  new IntersectionObserver(([e]) => {
    active = e.isIntersecting;
    if (active) { gal.classList.add('is-in'); update(); }
  }, { threshold: 0.12 }).observe(gal);
  if (!reduce) {
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
  }

  // warm up the big photo when someone is about to click
  const warm = (t) => { if (!t._warm) { t._warm = new Image(); t._warm.src = t.dataset.big; } };
  tiles.forEach((t) => {
    t.addEventListener('pointerenter', () => warm(t), { passive: true });
    t.addEventListener('focus', () => warm(t));
  });

  /* ---------- lightbox ---------- */
  const media = lb.querySelector('[data-lb-media]');
  const img = lb.querySelector('[data-lb-img]');
  const titleEl = lb.querySelector('[data-lb-title]');
  const metaEl = lb.querySelector('[data-lb-meta]');
  const countEl = lb.querySelector('[data-lb-count]');
  const tagEl = lb.querySelector('[data-lb-tag]');
  const visibleTiles = () => tiles.filter((t) => t.offsetParent !== null);
  let list = [], idx = 0, current = null, cleanTimer = 0;

  const fill = (t) => {
    titleEl.textContent = t.dataset.title;
    metaEl.textContent = t.dataset.meta;
    countEl.textContent = `${String(list.indexOf(t) + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`;
    img.alt = `${t.dataset.title} after cleaning`;
  };
  const setSrc = (t) => {
    // show the small photo instantly, swap to the big one as soon as it is ready
    const small = t.querySelector('img');
    img.src = small.currentSrc || small.src;
    const big = t._warm || new Image();
    if (!t._warm) { big.src = t.dataset.big; t._warm = big; }
    const swap = () => { if (current === t) img.src = t.dataset.big; };
    if (big.complete && big.naturalWidth) swap(); else big.addEventListener('load', swap, { once: true });
  };
  const reveal = () => {
    clearTimeout(cleanTimer);
    media.classList.add('is-dirty');
    media.classList.remove('is-shine');
    tagEl.textContent = 'Before';
    cleanTimer = setTimeout(() => {
      media.classList.remove('is-dirty');
      void media.offsetWidth;
      media.classList.add('is-shine');
      tagEl.textContent = 'After';
    }, reduce ? 0 : 420);
  };

  // FLIP: start where the tile is, cropped to its shape, then grow to full size
  const flipFrom = (t) => {
    if (reduce) return null;
    const a = t.querySelector('.gtile__card').getBoundingClientRect();
    const b = media.getBoundingClientRect();
    if (!a.width || !b.width) return null;
    const s = Math.max(a.width / b.width, a.height / b.height);
    const dx = a.left + a.width / 2 - (b.left + b.width / 2);
    const dy = a.top + a.height / 2 - (b.top + b.height / 2);
    const ix = Math.max(0, (b.width - a.width / s) / 2), iy = Math.max(0, (b.height - a.height / s) / 2);
    return [
      { transform: `translate(${dx}px, ${dy}px) scale(${s})`, clipPath: `inset(${iy}px ${ix}px round ${20 / s}px)` },
      { transform: 'none', clipPath: 'inset(0px 0px round 22px)' },
    ];
  };

  const open = (t) => {
    list = visibleTiles();
    current = t;
    idx = list.indexOf(t);
    fill(t);
    setSrc(t);
    lb.showModal();
    document.documentElement.style.overflow = 'hidden';
    t.classList.add('is-open');
    requestAnimationFrame(() => lb.classList.add('is-on'));
    const frames = flipFrom(t);
    if (frames) media.animate(frames, { duration: 560, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    reveal();
  };

  let closing = false;
  const close = async () => {
    if (!lb.open || closing) return;
    closing = true;
    clearTimeout(cleanTimer);
    lb.classList.remove('is-on');
    const t = current;
    const r = t && t.getBoundingClientRect();
    const onScreen = r && r.bottom > 0 && r.top < window.innerHeight && t.offsetParent;
    const frames = onScreen ? flipFrom(t) : null;
    // never wait longer than the animation itself (some browsers pause animations in background tabs)
    const settle = (anim, ms) => Promise.race([anim.finished.catch(() => {}), new Promise((r) => setTimeout(r, ms + 60))]);
    if (frames) await settle(media.animate(frames.slice().reverse(), { duration: 420, easing: 'cubic-bezier(.5, 0, .75, 0)', fill: 'forwards' }), 420);
    else if (!reduce) await settle(media.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94)' }], { duration: 220, fill: 'forwards' }), 220);
    tiles.forEach((x) => x.classList.remove('is-open'));
    lb.close();
    media.getAnimations().forEach((a) => a.cancel());
    document.documentElement.style.overflow = '';
    closing = false;
    t?.focus({ preventScroll: true });
  };

  const go = (step) => {
    if (!list.length) return;
    idx = (idx + step + list.length) % list.length;
    const t = list[idx];
    tiles.forEach((x) => x.classList.toggle('is-open', x === t));
    current = t;
    img.classList.add('is-swap');
    setTimeout(() => {
      fill(t);
      setSrc(t);
      img.classList.remove('is-swap');
      reveal();
    }, reduce ? 0 : 200);
  };

  tiles.forEach((t) => t.addEventListener('click', () => open(t)));
  lb.querySelector('[data-lb-close]').addEventListener('click', close);
  lb.querySelector('[data-lb-prev]').addEventListener('click', () => go(-1));
  lb.querySelector('[data-lb-next]').addEventListener('click', () => go(1));
  lb.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); // Esc
  lb.addEventListener('click', (e) => { if (e.target === lb || e.target.classList.contains('lb__frame')) close(); });
  lb.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });
  // swipe on phones
  let sx = null;
  media.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  media.addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  });
})();
