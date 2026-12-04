/* Dust & Furious — layered 3D card stack slider (moves only when the visitor acts) */
(() => {
  'use strict';
  const sec = document.querySelector('[data-stack]');
  if (!sec) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const stage = sec.querySelector('[data-stack-stage]');
  const deck = sec.querySelector('[data-stack-deck]');
  const cards = [...sec.querySelectorAll('.stk-card')];
  const dots = [...sec.querySelectorAll('.stk-dot')];
  const tag = sec.querySelector('[data-stack-tag]');
  const tagText = sec.querySelector('[data-stack-tag-text]');
  const numEl = sec.querySelector('[data-stack-num]');
  const nameEl = sec.querySelector('[data-stack-name]');
  const picksEl = sec.querySelector('[data-stack-picks]');
  const cta = sec.querySelector('[data-stack-cta]');
  const N = cards.length;
  const HALF = Math.floor(N / 2);
  let active = 0;

  /* ---------- lay the cards out around the active one ---------- */
  const layout = () => {
    const small = stage.clientWidth < 700;
    const k = small ? 0.55 : 1;
    cards.forEach((c, i) => {
      const d = ((i - active + N + HALF) % N) - HALF; // -3..3, wraps around
      const a = Math.abs(d);
      const side = Math.sign(d);
      const x = d === 0 ? 0 : side * (a * 64 + 46) * k;
      const y = d === 0 ? 0 : (side < 0 ? -(a * 24 + 12) : a * 32 + 16) * k;
      const z = -a * 130;
      const o = a > 3 ? 0 : 1 - a * 0.2;
      c.style.setProperty('--x', `${x}px`);
      c.style.setProperty('--y', `${y}px`);
      c.style.setProperty('--z', `${z}px`);
      c.style.setProperty('--o', o.toFixed(2));
      c.classList.toggle('is-front', d === 0);
      c.classList.toggle('is-near', a === 1); // the two cards right behind show their service, softly blurred
      c.classList.toggle('is-hidden', o === 0);
      c.setAttribute('aria-hidden', String(d !== 0));
      c.querySelector('.stk-card__add').tabIndex = d === 0 ? 0 : -1;
    });
    const cur = cards[active];
    numEl.textContent = String(active + 1).padStart(2, '0');
    nameEl.textContent = cur.dataset.name;
    tagText.textContent = cur.querySelector('.stk-card__label').textContent.trim();
    dots.forEach((dt, i) => { dt.classList.toggle('is-on', i === active); dt.setAttribute('aria-current', i === active ? 'true' : 'false'); });
    if (!reduce) { tag.classList.remove('is-pop'); void tag.offsetWidth; tag.classList.add('is-pop'); }
  };
  const go = (i) => { active = (i + N) % N; layout(); };

  sec.querySelector('[data-stack-prev]').addEventListener('click', () => go(active - 1));
  sec.querySelector('[data-stack-next]').addEventListener('click', () => go(active + 1));
  dots.forEach((dt) => dt.addEventListener('click', () => go(+dt.dataset.go)));
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(active + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(active - 1); }
  });
  // click a sheet behind to bring it forward
  cards.forEach((c, i) => c.addEventListener('click', (e) => {
    if (i !== active && !e.target.closest('.stk-card__add')) go(i);
  }));

  /* ---------- swipe / drag ---------- */
  let sx = null, sy = 0, dragged = false;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    sx = e.clientX; sy = e.clientY; dragged = false;
  });
  stage.addEventListener('pointermove', (e) => {
    if (sx === null) return;
    if (Math.abs(e.clientX - sx) > 10 && Math.abs(e.clientX - sx) > Math.abs(e.clientY - sy)) dragged = true;
  }, { passive: true });
  const end = (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx;
    sx = null;
    if (dragged && Math.abs(dx) > 40) go(dx < 0 ? active + 1 : active - 1);
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', () => { sx = null; });
  stage.addEventListener('click', (e) => { if (dragged) { e.stopPropagation(); dragged = false; } }, true);

  /* ---------- gentle 3D tilt toward the cursor ---------- */
  if (fine && !reduce) {
    let raf = 0;
    stage.addEventListener('pointermove', (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = stage.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        deck.style.setProperty('--tilt-y', `${(px * 8).toFixed(2)}deg`);
        deck.style.setProperty('--tilt-x', `${(-py * 5).toFixed(2)}deg`);
      });
    });
    stage.addEventListener('pointerleave', () => { deck.style.setProperty('--tilt-y', '0deg'); deck.style.setProperty('--tilt-x', '0deg'); });
  }

  /* ---------- add to quote ---------- */
  const picked = [];
  const render = () => {
    if (!picked.length) {
      picksEl.textContent = 'Tap “Add to my quote” on any space you\'d like us to look at.';
      cta.hidden = true;
      return;
    }
    picksEl.innerHTML = `<b>${picked.length} space${picked.length > 1 ? 's' : ''}</b> added: ${picked.map((c) => c.dataset.name).join(', ')}`;
    cta.hidden = false;
  };
  cards.forEach((c) => {
    const btn = c.querySelector('.stk-card__add');
    const txt = btn.querySelector('span');
    btn.addEventListener('click', () => {
      const on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(on));
      txt.textContent = on ? 'Added to my quote' : 'Add to my quote';
      const i = picked.indexOf(c);
      if (on && i < 0) picked.push(c);
      if (!on && i >= 0) picked.splice(i, 1);
      render();
    });
  });
  cta.addEventListener('click', () => {
    if (!picked.length) return;
    const radio = document.querySelector(`input[name="service"][value="${CSS.escape(picked[0].dataset.quoteValue)}"]`);
    if (radio) { radio.checked = true; radio.dispatchEvent(new Event('change', { bubbles: true })); }
    const notes = document.querySelector('#f-notes');
    if (notes) {
      const line = `Spaces: ${picked.map((c) => c.dataset.name).join(', ')}`;
      notes.value = notes.value.replace(/^Spaces: .*$/m, '').trim();
      notes.value = notes.value ? `${line}\n${notes.value}` : line;
    }
  });

  window.addEventListener('resize', layout);
  layout();
})();
