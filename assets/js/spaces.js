/* Dust & Furious — "find your perfect clean": search, filter chips, save to quote, drag-scroll row */
(() => {
  'use strict';
  const sec = document.querySelector('[data-spaces]');
  if (!sec) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const row = sec.querySelector('[data-spaces-row]');
  const cards = [...sec.querySelectorAll('.space')];
  const chips = [...sec.querySelectorAll('.space-chip')];
  const search = sec.querySelector('[data-spaces-search]');
  const empty = sec.querySelector('[data-spaces-empty]');
  const countEl = sec.querySelector('[data-spaces-count]');
  const cta = sec.querySelector('[data-spaces-cta]');
  const prev = sec.querySelector('[data-spaces-prev]');
  const next = sec.querySelector('[data-spaces-next]');

  // entrance
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { sec.classList.add('is-in'); o.disconnect(); } }, { threshold: 0.2 }).observe(sec);

  /* ---------- filter + search ---------- */
  let cat = 'all';
  const apply = () => {
    const q = search.value.trim().toLowerCase();
    let shown = 0;
    cards.forEach((c) => {
      const ok = (cat === 'all' || c.dataset.cat === cat) && (!q || q.split(/\s+/).every((w) => c.dataset.kw.includes(w)));
      const was = !c.classList.contains('is-out');
      c.classList.toggle('is-out', !ok);
      if (ok) {
        shown++;
        if (!was && !reduce) { c.classList.remove('is-pop'); void c.offsetWidth; c.classList.add('is-pop'); }
      }
    });
    empty.hidden = shown > 0;
    row.scrollTo({ left: 0, behavior: reduce ? 'auto' : 'smooth' });
    updateArrows();
  };
  chips.forEach((ch) => ch.addEventListener('click', () => {
    cat = ch.dataset.filter;
    chips.forEach((x) => { const on = x === ch; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
    apply();
  }));
  let st = 0;
  search.addEventListener('input', () => { clearTimeout(st); st = setTimeout(apply, 120); });
  cards.forEach((c) => c.addEventListener('animationend', () => c.classList.remove('is-pop')));

  /* ---------- save to quote ---------- */
  const picked = [];
  const render = () => {
    if (!picked.length) {
      countEl.textContent = 'Tap + on a card to add it to your quote';
      cta.hidden = true;
      return;
    }
    countEl.innerHTML = `<b>${picked.length} space${picked.length > 1 ? 's' : ''}</b> added: ${picked.map((c) => c.dataset.name).join(', ')}`;
    cta.hidden = false;
  };
  cards.forEach((c) => {
    const btn = c.querySelector('.space__save');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', `${on ? 'Remove' : 'Add'} ${c.dataset.name} ${on ? 'from' : 'to'} my quote`);
      const i = picked.indexOf(c);
      if (on && i < 0) picked.push(c);
      if (!on && i >= 0) picked.splice(i, 1);
      render();
    });
  });
  // carry the picks into the quote form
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

  /* ---------- arrows + drag to scroll ---------- */
  const step = () => (cards.find((c) => !c.classList.contains('is-out'))?.offsetWidth || 280) + 22;
  function updateArrows() {
    const max = row.scrollWidth - row.clientWidth;
    prev.disabled = row.scrollLeft < 4;
    next.disabled = row.scrollLeft > max - 4;
  }
  prev.addEventListener('click', () => row.scrollBy({ left: -step(), behavior: reduce ? 'auto' : 'smooth' }));
  next.addEventListener('click', () => row.scrollBy({ left: step(), behavior: reduce ? 'auto' : 'smooth' }));
  row.addEventListener('scroll', updateArrows, { passive: true });
  window.addEventListener('resize', updateArrows);
  row.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); next.click(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); prev.click(); }
  });
  let down = false, sx = 0, sl = 0, moved = false;
  row.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.target.closest('button')) return;
    down = true; moved = false; sx = e.clientX; sl = row.scrollLeft;
  });
  window.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - sx;
    if (Math.abs(dx) > 5) { moved = true; row.classList.add('is-drag'); }
    if (moved) row.scrollLeft = sl - dx;
  }, { passive: true });
  window.addEventListener('pointerup', () => {
    if (!down) return;
    down = false;
    row.classList.remove('is-drag');
    if (moved) { const w = step(); row.scrollTo({ left: Math.round(row.scrollLeft / w) * w, behavior: 'smooth' }); }
  });
  updateArrows();
})();
