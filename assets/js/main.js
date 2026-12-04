/* Dust & Furious — interactions & animation (vanilla, no dependencies) */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // lighter effects on low-power devices or data-saver connections
  const conn = navigator.connection || {};
  const LITE = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || (navigator.deviceMemory && navigator.deviceMemory <= 4) || conn.saveData === true;
  if (LITE) document.documentElement.classList.add('lite');

  document.body.classList.add('is-loading');
  const yearEl = $('[data-year]');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* Hide broken images so the branded background shows instead */
  $$('img').forEach((img) => img.addEventListener('error', () => { img.style.visibility = 'hidden'; }, { once: true }));

  /* ---------------- Preloader: rising water ---------------- */
  const pre = $('.preloader');
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    pre?.classList.add('is-done');
    document.body.classList.remove('is-loading');
    document.body.classList.add('is-ready');
    $$('.hero .reveal-up').forEach((el) => el.classList.add('is-in'));
    setTimeout(() => pre?.remove(), 900);
  };
  if (!pre || reduceMotion) start();
  else {
    const water = $('[data-pl-water]', pre);
    const logo = $('[data-pl-logo]', pre);
    const pctEl = $('[data-pl-pct]', pre);
    const plFx = $('[data-pl-fx]', pre);
    const SPARK = '<svg viewBox="0 0 24 24"><path d="M12 0c1 7 4 10 12 12-8 2-11 5-12 12-1-7-4-10-12-12 8-2 11-5 12-12Z"/></svg>';
    const MIN_TIME = 900;
    const t0 = performance.now();
    // the hero has no photos, so only wait for the fonts (never longer than 3s)
    let loaded = false;
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { loaded = true; });
    setTimeout(() => { loaded = true; }, 1500);
    let lvl = 0, lastBubble = 0, lastStar = 0, exiting = false, lastT = t0;
    setTimeout(start, 2000); // hard cap: the site is always visible within 2 seconds

    const bubble = (H, surface) => {
      const b = document.createElement('span');
      const s = 6 + Math.random() * 22;
      b.className = 'pl-bubble';
      b.style.left = `${Math.random() * 100}%`;
      b.style.setProperty('--s', `${s}px`);
      b.style.setProperty('--rise', `${Math.max(40, (H - surface) * (0.55 + Math.random() * 0.45))}px`);
      b.style.setProperty('--t', `${1.6 + Math.random() * 1.8}s`);
      b.style.animationDelay = `0s, ${-Math.random()}s`;
      plFx.appendChild(b);
      setTimeout(() => b.remove(), 3600);
    };
    const star = (surface) => {
      const st = document.createElement('span');
      st.className = 'pl-star';
      st.innerHTML = SPARK;
      st.style.left = `${5 + Math.random() * 90}%`;
      st.style.top = `${surface + 10}px`;
      st.style.setProperty('--s', `${10 + Math.random() * 16}px`);
      st.style.setProperty('--dx', `${(Math.random() - 0.5) * 80}px`);
      st.style.setProperty('--rise', `${80 + Math.random() * 220}px`);
      st.style.setProperty('--t', `${1.4 + Math.random() * 1.4}s`);
      plFx.appendChild(st);
      setTimeout(() => st.remove(), 3000);
    };

    const tick = (t) => {
      const el = t - t0;
      const H = window.innerHeight;
      // creep towards 88% while loading, then rise to the top once loaded
      const target = loaded && el > MIN_TIME * 0.4 ? 1 : 0.88 * (1 - Math.exp(-el / 350));
      const dt = Math.min(64, t - lastT); lastT = t;
      const k = 1 - Math.pow(1 - (target === 1 ? 0.12 : 0.14), dt / 16.67); // frame-rate independent
      lvl += (target - lvl) * k;
      if (target === 1 && lvl > 0.97) lvl = 1;
      pre.style.setProperty('--lvl', lvl.toFixed(4));
      pctEl.textContent = Math.round(lvl * 100);

      // fill the logo where the water has reached it
      const surface = H * (1 - lvl);
      const r = logo.getBoundingClientRect();
      logo.style.setProperty('--fill', Math.min(1, Math.max(0, (r.bottom - surface) / r.height)).toFixed(3));

      if (t - lastBubble > 45) { lastBubble = t; bubble(H, surface); bubble(H, surface); }
      if (lvl > 0.03 && lvl < 0.98 && t - lastStar > 90) { lastStar = t; star(surface); if (Math.random() < 0.5) star(surface); }

      if (lvl >= 1 && el > MIN_TIME && !exiting) {
        exiting = true;
        setTimeout(start, 80);
      }
      if (!started) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ---------------- Split headings into words ---------------- */
  $$('.split').forEach((el) => {
    let i = 0;
    const wrap = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span');
            w.className = 'word';
            const inner = document.createElement('span');
            inner.style.setProperty('--i', i++);
            inner.textContent = part;
            w.appendChild(inner);
            frag.appendChild(w);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1) wrap(child);
      });
    };
    wrap(el);
  });

  /* ---------------- Reveal on scroll ---------------- */
  // stagger siblings
  const groups = new Map();
  $$('.reveal-up').forEach((el) => {
    const p = el.parentElement;
    const n = groups.get(p) || 0;
    el.style.setProperty('--d', `${n * 0.08}s`);
    groups.set(p, n + 1);
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal-up:not(.hero .reveal-up), .split, .reveal-clip, [data-giant]').forEach((el) => io.observe(el));

  /* ---------------- Pause CSS animations in sections that are off screen ---------------- */
  const offIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => e.target.classList.toggle('is-off', !e.isIntersecting));
  }, { rootMargin: '150px 0px' });
  $$('main > section, .marquee, .footer').forEach((el) => offIO.observe(el));

  /* ---------------- Count-up stats ---------------- */
  const countIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      countIO.unobserve(el);
      const target = +el.dataset.count;
      const suffix = el.dataset.suffix || '';
      if (reduceMotion) { el.textContent = target.toLocaleString('en-AU') + suffix; return; }
      const dur = 1800;
      const t0 = performance.now();
      const tick = (t) => {
        const p = clamp((t - t0) / dur, 0, 1);
        const eased = 1 - Math.pow(2, -10 * p);
        el.textContent = Math.round(target * (p === 1 ? 1 : eased)).toLocaleString('en-AU') + suffix;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.6 });
  $$('[data-count]').forEach((el) => countIO.observe(el));

  /* ---------------- Nav: scrolled / hide / current ---------------- */
  const nav = $('[data-nav]');
  const burger = $('.nav__burger');
  const menu = $('#mobile-menu');
  const progress = $('.scroll-progress span');
  let lastY = 0;

  const setMenu = (open) => {
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    burger.querySelector('use').setAttribute('href', open ? '#i-x' : '#i-menu');
    menu.hidden = !open;
    if (open) nav.classList.add('is-scrolled');
  };
  burger.addEventListener('click', () => setMenu(menu.hidden));
  $$('a', menu).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); burger.focus(); } });

  const sectionLinks = $$('.nav__links a');
  const secIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      sectionLinks.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === `#${e.target.id}`));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sectionLinks.forEach((a) => { const s = $(a.getAttribute('href')); if (s) secIO.observe(s); });

  /* ---------------- Scroll-driven effects (one rAF loop) ---------------- */
  const scrubText = $('[data-scrub-text]');
  let words = [];
  if (scrubText) {
    const parts = scrubText.textContent.trim().split(/\s+/);
    scrubText.setAttribute('aria-label', scrubText.textContent.trim());
    scrubText.innerHTML = parts.map((w) => `<span class="w" aria-hidden="true">${w.replace(/&/g, '&amp;')}</span>`).join(' ');
    words = $$('.w', scrubText);
  }
  const proc = $('[data-process]');
  const procFill = $('.process__fill');
  const steps = $$('.step');
  const parallaxEls = $$('[data-parallax]');

  // only do scroll maths for elements that are near the screen
  const near = new Set();
  let lastOn = -1, lastLit = -1;
  const nearIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) near.add(e.target); else near.delete(e.target); });
    onScroll();
  }, { rootMargin: '25% 0px' });
  [scrubText, proc].forEach((el) => el && nearIO.observe(el));

  let ticking = false;
  const onScroll = () => {
    const y = window.scrollY;
    const vh = window.innerHeight;
    const docH = document.documentElement.scrollHeight - vh;
    progress.style.transform = `scaleX(${docH > 0 ? y / docH : 0})`;

    if (menu.hidden) {
      nav.classList.toggle('is-scrolled', y > 40);
      nav.classList.toggle('is-hidden', y > vh * 0.9 && y > lastY + 4);
      if (y < lastY - 4) nav.classList.remove('is-hidden');
    }
    lastY = y;

    if (words.length && near.has(scrubText)) {
      const r = scrubText.getBoundingClientRect();
      const p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0, 1);
      const on = Math.floor(p * (words.length + 6));
      if (on !== lastOn) {
        lastOn = on;
        words.forEach((w, i) => {
          w.classList.toggle('is-on', i < on - 6);
          w.classList.toggle('is-front', i >= on - 6 && i < on);
        });
      }
    }

    if (proc && near.has(proc)) {
      const r = proc.getBoundingClientRect();
      const p = clamp((vh * 0.8 - r.top) / (vh * 0.5), 0, 1);
      if (procFill) procFill.style.transform = `scaleX(${p.toFixed(3)})`;
      const lit = Math.floor(p * (steps.length - 1) + 0.02);
      if (lit !== lastLit) { lastLit = lit; steps.forEach((s, i) => s.classList.toggle('is-on', i <= lit || reduceMotion)); }
    }

    if (!reduceMotion) {
      parallaxEls.forEach((el) => {
        const r = el.parentElement.getBoundingClientRect();
        const p = (r.top + r.height / 2 - vh / 2) / vh;
        el.style.transform = `translateY(${-7 + p * -10}%)`;
      });
    }
    ticking = false;
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---------------- Hero dust canvas (cursor sweeps the dust) ---------------- */
  const canvas = $('.hero__dust');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    const hero = canvas.parentElement;
    let W = 0, H = 0, dpr = 1, parts = [], sparks = [];
    const mouse = { x: -9999, y: -9999, vx: 0, vy: 0, active: false };
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = hero.clientWidth; H = hero.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(clamp((W * H) / (LITE ? 16000 : 10000), 40, LITE ? 90 : 170));
      parts = Array.from({ length: count }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        r: Math.random() * 1.8 + 0.4,
        vx: (Math.random() - 0.5) * 0.15, vy: -Math.random() * 0.25 - 0.05,
        a: Math.random() * 0.6 + 0.2, tw: Math.random() * Math.PI * 2,
      }));
    };
    resize();
    window.addEventListener('resize', resize);
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      const nx = e.clientX - r.left, ny = e.clientY - r.top;
      mouse.vx = nx - mouse.x; mouse.vy = ny - mouse.y;
      mouse.x = nx; mouse.y = ny; mouse.active = true;
      if (!reduceMotion && Math.hypot(mouse.vx, mouse.vy) > 6 && sparks.length < 60) {
        sparks.push({ x: nx, y: ny, life: 1, s: Math.random() * 6 + 4, rot: Math.random() * Math.PI });
      }
    });
    hero.addEventListener('pointerleave', () => { mouse.active = false; mouse.x = mouse.y = -9999; });

    const drawSpark = (s) => {
      ctx.save();
      ctx.translate(s.x, s.y); ctx.rotate(s.rot);
      ctx.globalAlpha = s.life * 0.9;
      ctx.fillStyle = '#cfe0ff';
      const k = s.s * s.life;
      ctx.beginPath();
      ctx.moveTo(0, -k); ctx.quadraticCurveTo(0, 0, k, 0); ctx.quadraticCurveTo(0, 0, 0, k);
      ctx.quadraticCurveTo(0, 0, -k, 0); ctx.quadraticCurveTo(0, 0, 0, -k);
      ctx.fill();
      ctx.restore();
    };

    let visible = false, looping = false;
    const startDust = () => { if (!looping && !reduceMotion) { looping = true; requestAnimationFrame(frame); } };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) startDust(); }).observe(hero);

    function frame() {
      if (!visible || document.hidden) { looping = false; return; }
      {
        ctx.clearRect(0, 0, W, H);
        for (const p of parts) {
          if (mouse.active) {
            const dx = p.x - mouse.x, dy = p.y - mouse.y;
            const d = Math.hypot(dx, dy);
            const R = 140;
            if (d < R && d > 0.1) {
              const f = (1 - d / R) * 2.4;
              p.vx += (dx / d) * f + mouse.vx * 0.02;
              p.vy += (dy / d) * f + mouse.vy * 0.02;
            }
          }
          p.vx *= 0.94; p.vy = p.vy * 0.94 + (-0.012);
          p.x += p.vx + Math.sin(p.tw) * 0.1; p.y += p.vy;
          p.tw += 0.02;
          if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
          if (p.x < -10) p.x = W + 10; else if (p.x > W + 10) p.x = -10;
          if (p.y > H + 12) p.y = -10;
          ctx.globalAlpha = p.a * (0.6 + Math.sin(p.tw * 2) * 0.4);
          ctx.fillStyle = '#a6c2ff';
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        }
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.life -= 0.025; s.rot += 0.05; s.y -= 0.3;
          if (s.life <= 0) sparks.splice(i, 1); else drawSpark(s);
        }
        ctx.globalAlpha = 1;
      }
      requestAnimationFrame(frame);
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) startDust(); });
    if (reduceMotion) { visible = true; frame(); visible = false; } // one static frame
  }

  /* ---------------- 3D orbit of hero cards ---------------- */
  const ring = $('[data-orbit]');
  if (ring) {
    const cards = $$('.ocard', ring);
    const N = cards.length;
    const step = 360 / N;
    let offset = 0, speed = reduceMotion ? 0 : 0.06, targetSpeed = speed;
    let dragging = false, lastX = 0, dragV = 0;
    const stage = ring.closest('.orbit');

    let stageW = stage.clientWidth;
    const lastZ = new Array(N).fill(''), lastPE = new Array(N).fill('');
    const layout = () => {
      const w = stageW;
      const small = w < 700;
      const R = small ? 380 : clamp(w * 0.62, 360, 980);
      const spread = small ? 28 : clamp(step * 0.42, 12, 22); // degrees between visible cards
      ring.style.transform = small ? 'scale(.78)' : '';
      cards.forEach((c, i) => {
        let a = ((i * step + offset) % 360 + 540) % 360 - 180; // -180..180
        const ang = a * (spread / step);
        const rad = (ang * Math.PI) / 180;
        const x = Math.sin(rad) * R;
        const z = (Math.cos(rad) - 1) * R;
        const y = (1 - Math.cos(rad)) * 160;
        const vis = clamp(1 - (Math.abs(ang) - spread * 2.6) / (spread * 1.6), 0, 1);
        c.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateY(${ang}deg)`;
        c.style.opacity = vis.toFixed(3);
        const z2 = String(1000 - Math.round(Math.abs(ang) * 10));
        if (z2 !== lastZ[i]) { lastZ[i] = z2; c.style.zIndex = z2; }
        const pe = vis > 0.5 ? 'auto' : 'none';
        if (pe !== lastPE[i]) { lastPE[i] = pe; c.style.pointerEvents = pe; }
      });
    };

    let orbitOn = false, orbitLoop = false;
    const loop = () => {
      if (!orbitOn || document.hidden) { orbitLoop = false; return; }
      if (!dragging) {
        speed += (targetSpeed - speed) * 0.05;
        offset += speed + dragV;
        dragV *= 0.94;
      }
      layout();
      requestAnimationFrame(loop);
    };
    const startOrbit = () => { if (!orbitLoop && orbitOn && !reduceMotion) { orbitLoop = true; requestAnimationFrame(loop); } };
    layout();
    new IntersectionObserver(([e]) => { orbitOn = e.isIntersecting; startOrbit(); }).observe(stage);
    document.addEventListener('visibilitychange', startOrbit);
    window.addEventListener('resize', () => { stageW = stage.clientWidth; layout(); });

    stage.addEventListener('pointerenter', () => { targetSpeed = reduceMotion ? 0 : 0.015; });
    stage.addEventListener('pointerleave', () => { targetSpeed = reduceMotion ? 0 : 0.06; dragging = false; });
    stage.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; dragV = 0; });
    window.addEventListener('pointerup', () => { dragging = false; });
    stage.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX; lastX = e.clientX;
      offset += dx * 0.12; dragV = dx * 0.04;
      if (reduceMotion) layout();
    });
  }

  /* ---------------- Magnetic buttons ---------------- */
  if (finePointer && !reduceMotion) {
    $$('.magnetic').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        btn.style.setProperty('--mx', `${(e.clientX - r.left - r.width / 2) * 0.22}px`);
        btn.style.setProperty('--my', `${(e.clientY - r.top - r.height / 2) * 0.3}px`);
      });
      btn.addEventListener('pointerleave', () => { btn.style.setProperty('--mx', '0px'); btn.style.setProperty('--my', '0px'); });
    });

    /* Tilt cards */
    $$('.tilt').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${py * -6}deg) rotateY(${px * 7}deg) translateZ(0)`;
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

  /* ---------------- Who we serve image swap ---------------- */
  const serveImg = $('[data-serve-img]');
  const serveItems = $$('.serve__list li');
  serveItems.forEach((li, idx) => {
    if (idx === 0) li.classList.add('is-active');
    li.addEventListener('pointerenter', () => {
      serveItems.forEach((x) => x.classList.toggle('is-active', x === li));
      if (!serveImg || serveImg.src === li.dataset.img) return;
      serveImg.classList.add('is-swap');
      setTimeout(() => {
        serveImg.src = li.dataset.img;
        serveImg.onload = () => serveImg.classList.remove('is-swap');
        setTimeout(() => serveImg.classList.remove('is-swap'), 500);
      }, 220);
    });
  });

  /* ---------------- Marquee (duplicate for seamless loop) ---------------- */
  const mq = $('.marquee__track');
  if (mq && !reduceMotion) mq.innerHTML += mq.innerHTML;

  /* ---------------- Reviews carousel ---------------- */
  const rv = $('[data-reviews]');
  if (rv) {
    const track = $('.reviews__track', rv);
    const bar = $('.reviews__bar span', rv);
    const prev = $('[data-prev]', rv);
    const next = $('[data-next]', rv);
    const cardW = () => ($('.review', track)?.offsetWidth || 320) + 18;
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      const ratio = track.clientWidth / track.scrollWidth;
      const p = max > 0 ? track.scrollLeft / max : 0;
      bar.style.width = `${ratio * 100}%`;
      bar.style.transform = `translateX(${p * (1 / ratio - 1) * 100}%)`;
      prev.disabled = track.scrollLeft < 4;
      next.disabled = track.scrollLeft > max - 4;
    };
    prev.addEventListener('click', () => track.scrollBy({ left: -cardW(), behavior: reduceMotion ? 'auto' : 'smooth' }));
    next.addEventListener('click', () => track.scrollBy({ left: cardW(), behavior: reduceMotion ? 'auto' : 'smooth' }));
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); next.click(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); prev.click(); }
    });
    // mouse drag to scroll
    let down = false, sx = 0, sl = 0, moved = false;
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') return;
      down = true; moved = false; sx = e.clientX; sl = track.scrollLeft;
    });
    window.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - sx;
      if (Math.abs(dx) > 5) { moved = true; track.classList.add('is-drag'); }
      track.scrollLeft = sl - dx;
    });
    window.addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      track.classList.remove('is-drag');
      if (moved) {
        const w = cardW();
        track.scrollTo({ left: Math.round(track.scrollLeft / w) * w, behavior: 'smooth' });
      }
    });
    update();
  }

  /* ---------------- FAQ smooth accordion ---------------- */
  $$('[data-faq] details').forEach((d) => {
    if (d.open) d.classList.add('is-open');
    const sum = $('summary', d);
    sum.addEventListener('click', (e) => {
      e.preventDefault();
      if (d.open) {
        d.classList.remove('is-open');
        setTimeout(() => { if (!d.classList.contains('is-open')) d.open = false; }, reduceMotion ? 0 : 450);
      } else {
        d.open = true;
        requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('is-open')));
      }
    });
  });

  /* ---------------- Quote form ---------------- */
  const form = $('[data-quote]');
  if (form) {
    $$('[data-stepper]', form).forEach((st) => {
      const [minus, plus] = $$('button', st);
      const input = $('input', st);
      const bump = (d) => { input.value = clamp((+input.value || 0) + d, +input.min, +input.max); };
      minus.addEventListener('click', () => bump(-1));
      plus.addEventListener('click', () => bump(1));
    });
    const dateEl = $('#f-date', form);
    if (dateEl) dateEl.min = new Date().toISOString().split('T')[0];

    const rules = {
      suburb: (v) => (v.trim().length < 2 ? 'Please enter your suburb so we can check coverage.' : ''),
      name: (v) => (v.trim().length < 2 ? 'Please tell us your name.' : ''),
      email: (v) => (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? 'Please enter a valid email, e.g. you@example.com.' : ''),
    };
    const showErr = (name, msg) => {
      const field = form.elements[name];
      const err = $(`#err-${name}`, form);
      if (err) err.textContent = msg;
      if (field && field.setAttribute) field.setAttribute('aria-invalid', msg ? 'true' : 'false');
      return !msg;
    };
    Object.keys(rules).forEach((n) => {
      const f = form.elements[n];
      f.addEventListener('blur', () => { if (f.value) showErr(n, rules[n](f.value)); });
      f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') showErr(n, rules[n](f.value)); });
    });
    form.addEventListener('change', (e) => { if (e.target.name === 'service') showErr('service', ''); });

    const btn = $('.qform__submit', form);
    const success = $('.qform__success', form);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let ok = true, firstBad = null;
      if (!form.querySelector('input[name="service"]:checked')) {
        $('#err-service', form).textContent = 'Please choose a service.';
        ok = false; firstBad = firstBad || form.querySelector('input[name="service"]');
      }
      Object.keys(rules).forEach((n) => {
        const valid = showErr(n, rules[n](form.elements[n].value));
        if (!valid) { ok = false; firstBad = firstBad || form.elements[n]; }
      });
      if (!ok) { firstBad?.focus(); return; }

      btn.classList.add('is-sending');
      btn.disabled = true;
      $('.btn__label', btn).textContent = 'Sending…';
      // TODO: connect to your email/CRM (e.g. Formspree, Netlify Forms, or your own endpoint).
      setTimeout(() => {
        btn.classList.remove('is-sending');
        btn.disabled = false;
        $('.btn__label', btn).textContent = 'Send my quote request';
        success.hidden = false;
        success.querySelector('h3').focus?.();
      }, 1300);
    });
    $('[data-reset]', form).addEventListener('click', () => {
      form.reset();
      success.hidden = true;
      $$('.field__err', form).forEach((x) => (x.textContent = ''));
    });
  }
})();
