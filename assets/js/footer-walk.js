/* Dust & Furious — footer line: a dust bunny hops along leaving dust, the cleaner follows and mops it up.
   - Nothing is built until the footer is about to come into view (keeps the page light).
   - They stop at the end of the line, fade out, and start again from the beginning.
   - Click the bunny to startle it; drag it onto the cleaner and the cleaner gets rid of it and says thank you. */
(() => {
  'use strict';
  const stage = document.querySelector('[data-line-walk]');
  if (!stage) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const footer = stage.closest('.footer') || stage;

  const once = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    once.disconnect();
    build();
  }, { rootMargin: '200px 0px' });
  once.observe(footer);

  function build() {
    /* ---------- the dust bunny ---------- */
    const fluff = (() => {
      const pts = [], n = 22, cx = 20, cy = 22;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r = (i % 2 ? 15.5 : 18) + (i % 5 === 0 ? 1.5 : 0);
        pts.push(`${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r * 0.92).toFixed(1)}`);
      }
      return `M${pts.join(' L')}Z`;
    })();
    const bunny = document.createElement('button');
    bunny.type = 'button';
    bunny.className = 'lw-bunny';
    bunny.setAttribute('aria-label', 'Dust bunny: drag it to the cleaner, or click to startle it');
    bunny.innerHTML = `
      <span class="lw-bunny__eek" aria-hidden="true">!</span>
      <span class="lw-bunny__body"><svg viewBox="0 0 40 42" aria-hidden="true">
        <ellipse class="lw-bunny__shadow" cx="20" cy="40.5" rx="11" ry="2" fill="rgba(0,0,0,.25)"/>
        <path d="${fluff}" fill="#b8b2a9" stroke="#8f887d" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M9 16c3-6 10-8 15-6" stroke="#d9d4cc" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".8"/>
        <ellipse cx="14.5" cy="22" rx="4.3" ry="5" fill="#fff"/><ellipse cx="25.5" cy="22" rx="4.3" ry="5" fill="#fff"/>
        <circle cx="16" cy="23" r="2.4" fill="#1a1a1a"/><circle cx="27" cy="23" r="2.4" fill="#1a1a1a"/>
        <circle cx="16.8" cy="22" r=".8" fill="#fff"/><circle cx="27.8" cy="22" r=".8" fill="#fff"/>
        <path d="M17 30q3 2.2 6 0" stroke="#5c564d" stroke-width="1.4" stroke-linecap="round" fill="none"/>
        <ellipse cx="13" cy="39" rx="3.4" ry="1.8" fill="#8f887d"/><ellipse cx="27" cy="39" rx="3.4" ry="1.8" fill="#8f887d"/>
      </svg></span>`;
    stage.appendChild(bunny);

    /* ---------- the cleaner (same character as on the house map) ---------- */
    let cleaner = null, say = null;
    const source = document.querySelector('[data-cleaner] .cleaner__svg');
    if (source) {
      cleaner = document.createElement('div');
      cleaner.className = 'cleaner is-walking is-cleaning';
      cleaner.appendChild(source.cloneNode(true));
      say = document.createElement('span');
      say.className = 'lw-say';
      say.textContent = 'Thank you!';
      cleaner.appendChild(say);
      stage.appendChild(cleaner);
    }

    /* ---------- state ---------- */
    let W = stage.clientWidth;
    const gap = () => (W < 600 ? 110 : 160);
    const START = 24;
    let cx = START, bx = START + gap(), by = 0;
    let dust = [], lastDrop = bx, drops = 0;
    let bunnyBoost = 0, cleanerBoost = 0;
    let phase = 'walk'; // walk → (bunny reaches the end) finish → fade → walk again; or 'drag' / 'caught'
    let dragging = false;

    const place = () => {
      bunny.style.transform = `translate3d(${bx - 19}px, ${by}px, 0)`;
      if (cleaner) {
        cleaner.style.transform = `translate3d(${cx - 22}px, 0, 0)`;
        cleaner.classList.toggle('is-off', phase === 'fade');
      }
    };
    const drop = (x) => {
      const d = document.createElement('span');
      d.className = `lw-dust${drops++ % 3 === 0 ? ' is-puff' : ''}`;
      d.style.left = `${x}px`;
      stage.insertBefore(d, stage.firstChild);
      dust.push({ x, el: d });
    };
    const restart = () => {
      dust.forEach((d) => d.el.remove());
      dust = []; drops = 0;
      cx = START; bx = START + gap(); by = 0; lastDrop = bx;
      bunny.classList.remove('is-gone', 'is-caught');
      phase = 'walk';
    };

    if (reduce) {
      bx = W * 0.62; cx = W * 0.42;
      for (let x = cx + 40; x < bx - 20; x += 28) drop(x);
      place();
      return;
    }

    /* ---------- the loop ---------- */
    let last = 0, running = false, visible = true;
    const frame = (t) => {
      if (!visible || document.hidden) { running = false; last = 0; return; }
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      const base = (W + 200) / 17;
      const end = W - 18;

      if (phase === 'walk' && !dragging) {
        bx = Math.min(end, bx + base * (bunnyBoost > 0 ? 3 : 1) * dt);
        if (bx - lastDrop > 26 && bx < end - 10) { drop(bx - 10); lastDrop = bx; }
        if (bx >= end) { phase = 'finish'; bunny.classList.add('is-gone'); } // hops off at the end of the line
      }
      if (phase === 'walk' || phase === 'finish' || phase === 'drag') {
        // while the bunny is held, the cleaner waits where it is so it can be handed over
        const target = phase === 'drag' || dragging ? cx : phase === 'walk' ? bx - gap() : end - 4;
        const speed = base * (cleanerBoost > 0 ? 2.4 : 1);
        cx = Math.min(cx + speed * dt * (cx < target - 40 ? 1.35 : 1), target);
        while (dust.length && dust[0].x <= cx + 12) {
          const d = dust.shift();
          d.el.classList.add('is-clean');
          setTimeout(() => d.el.remove(), 400);
        }
        if (phase === 'finish' && cx >= end - 6) {
          phase = 'fade';
          setTimeout(restart, 900); // fade out at the end, come back from the start
        }
      }
      bunnyBoost = Math.max(0, bunnyBoost - dt);
      cleanerBoost = Math.max(0, cleanerBoost - dt);
      place();
      requestAnimationFrame(frame);
    };
    const start = () => { if (!running && visible) { running = true; requestAnimationFrame(frame); } };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }, { rootMargin: '100px 0px' }).observe(footer);
    document.addEventListener('visibilitychange', start);
    window.addEventListener('resize', () => { W = stage.clientWidth; });

    /* ---------- click to startle, drag to hand it to the cleaner ---------- */
    let downX = 0, downY = 0, moved = false, grabDX = 0;
    const startle = () => {
      bunny.classList.remove('is-startled');
      void bunny.offsetWidth;
      bunny.classList.add('is-startled');
      bunnyBoost = 1.4; cleanerBoost = 1.8;
      setTimeout(() => bunny.classList.remove('is-startled'), 1400);
    };
    const caught = () => {
      phase = 'caught';
      bunny.classList.add('is-caught');           // it poofs into nothing
      dust.forEach((d) => d.el.classList.add('is-clean'));
      if (cleaner) {
        cleaner.classList.add('is-happy');
        say.classList.add('is-on');
        setTimeout(() => { cleaner.classList.remove('is-happy'); say.classList.remove('is-on'); }, 2200);
      }
      setTimeout(() => {                           // after a moment, a new bunny turns up at the start
        phase = 'fade';
        setTimeout(restart, 700);
      }, 2300);
    };

    bunny.addEventListener('pointerdown', (e) => {
      if (phase !== 'walk') return;
      dragging = true; moved = false;
      downX = e.clientX; downY = e.clientY;
      grabDX = bx - (e.clientX - stage.getBoundingClientRect().left);
      try { bunny.setPointerCapture(e.pointerId); } catch (err) { /* pointer already released */ }
      e.preventDefault();
    });
    bunny.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      if (!moved && Math.hypot(e.clientX - downX, e.clientY - downY) > 5) { moved = true; bunny.classList.add('is-held'); phase = 'drag'; }
      if (!moved) return;
      const r = stage.getBoundingClientRect();
      bx = Math.max(10, Math.min(W - 10, e.clientX - r.left + grabDX));
      by = Math.max(-140, Math.min(30, e.clientY - downY));
      place();
    });
    const release = () => {
      if (!dragging) return;
      dragging = false;
      bunny.classList.remove('is-held');
      if (!moved) { startle(); return; }
      if (cleaner && Math.abs(bx - cx) < 46 && by > -90) { by = 0; caught(); place(); return; }
      // dropped somewhere else: it falls back onto the line and carries on
      by = 0; lastDrop = bx; phase = 'walk';
      place();
    };
    bunny.addEventListener('pointerup', release);
    bunny.addEventListener('pointercancel', release);
    bunny.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startle(); } });

    place();
    start();
  }
})();
