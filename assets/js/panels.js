/* Dust & Furious — expanding photo panels (hover on desktop, tap on touch, keyboard focus) */
(() => {
  'use strict';
  const wrap = document.querySelector('[data-wpanels]');
  if (!wrap) return;
  const panels = [...wrap.querySelectorAll('.wpanel')];
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const activate = (el) => panels.forEach((p) => {
    const on = p === el;
    p.classList.toggle('is-active', on);
    p.setAttribute('aria-expanded', String(on));
  });
  panels.forEach((p) => {
    p.addEventListener('click', () => activate(p));
    p.addEventListener('focus', () => activate(p));
    if (fine) p.addEventListener('pointerenter', () => activate(p));
  });
})();
