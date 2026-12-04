/* Dust & Furious — review cards: one is "selected" (gradient); arrows, click, hover and keys move it */
(() => {
  'use strict';
  const wrap = document.querySelector('[data-reviews]');
  if (!wrap) return;
  const track = wrap.querySelector('.reviews__track');
  const cards = [...track.querySelectorAll('.review')];
  const prev = wrap.querySelector('[data-prev]');
  const next = wrap.querySelector('[data-next]');
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let active = 0;

  const syncArrows = () => { prev.disabled = active === 0; next.disabled = active === cards.length - 1; };
  const select = (i, scroll = true) => {
    active = Math.max(0, Math.min(cards.length - 1, i));
    cards.forEach((c, k) => {
      c.classList.toggle('is-active', k === active);
      c.setAttribute('aria-current', k === active ? 'true' : 'false');
    });
    if (scroll) {
      const c = cards[active];
      const pad = parseFloat(getComputedStyle(track).paddingLeft) || 0;
      const left = c.offsetLeft - pad;
      const right = c.offsetLeft + c.offsetWidth - track.clientWidth + pad;
      if (track.scrollLeft > left) track.scrollTo({ left, behavior: reduce ? 'auto' : 'smooth' });
      else if (track.scrollLeft < right) track.scrollTo({ left: right, behavior: reduce ? 'auto' : 'smooth' });
    }
    syncArrows();
  };

  // the arrows now step the selection (this replaces their plain scrolling)
  const step = (d) => (e) => { e.stopImmediatePropagation(); select(active + d); };
  prev.addEventListener('click', step(-1), { capture: true });
  next.addEventListener('click', step(1), { capture: true });

  cards.forEach((c, i) => {
    c.tabIndex = 0;
    c.addEventListener('click', () => select(i));
    c.addEventListener('focus', () => select(i, false));
    if (fine) c.addEventListener('pointerenter', () => { if (!track.classList.contains('is-drag')) select(i, false); });
  });
  // keep the arrow states tied to the selection, not the scroll position
  track.addEventListener('scroll', syncArrows, { passive: true });
  window.addEventListener('resize', syncArrows);
  select(0, false);
})();
