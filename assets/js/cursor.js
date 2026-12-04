/* Dust & Furious — star cursor that spins on click (mouse/trackpad only). */
(() => {
  'use strict';
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const star = document.createElement('div');
  star.className = 'star-cursor';
  star.setAttribute('aria-hidden', 'true');
  star.innerHTML = `
    <span class="star-cursor__spin">
      <svg viewBox="0 0 32 32" width="30" height="30">
        <defs>
          <linearGradient id="starGrad" x1="6" y1="3" x2="25" y2="27" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#e8f0ff"/><stop offset=".28" stop-color="#8fb3ff"/><stop offset=".62" stop-color="#2f66f5"/><stop offset="1" stop-color="#1238b8"/>
          </linearGradient>
          <radialGradient id="starHi" cx=".38" cy=".3" r=".42">
            <stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="starSheen" x1="0" y1="0" x2="1" y2=".35">
            <stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset=".65" stop-color="#fff" stop-opacity="0"/>
            <animateTransform attributeName="gradientTransform" type="translate" values="-1 0; 1 0; 1 0" keyTimes="0; .45; 1" dur="2.6s" repeatCount="indefinite"/>
          </linearGradient>
          <clipPath id="starClip"><path d="M16 2.5c1.1 7.6 3.9 10.4 11.5 11.5C19.9 15.1 17.1 17.9 16 25.5 14.9 17.9 12.1 15.1 4.5 14 12.1 12.9 14.9 10.1 16 2.5Z"/></clipPath>
        </defs>
        <path d="M16 2.5c1.1 7.6 3.9 10.4 11.5 11.5C19.9 15.1 17.1 17.9 16 25.5 14.9 17.9 12.1 15.1 4.5 14 12.1 12.9 14.9 10.1 16 2.5Z" fill="#1e4fe0"/>
        <g clip-path="url(#starClip)">
          <rect x="0" y="0" width="32" height="32" fill="url(#starSheen)"/>
        </g>
        <path class="star-cursor__twinkle" d="M25.5 21c.45 2.7 1.5 3.75 4.2 4.2-2.7.45-3.75 1.5-4.2 4.2-.45-2.7-1.5-3.75-4.2-4.2 2.7-.45 3.75-1.5 4.2-4.2Z" fill="#3b74ff"/>
      </svg>
    </span>`;
  document.body.appendChild(star);
  document.documentElement.classList.add('has-star-cursor');
  const spin = star.firstElementChild;

  // position: written once per frame, straight from the pointer (no lag)
  let x = -100, y = -100, queued = false;

  /* turn the star white over the dark parts of the page */
  const DARK = '.careers--dark, .quote__side, .preloader, dialog.lb, .apply';
  const isDarkAt = (t) => {
    if (!(t instanceof Element)) return false;
    if (t.closest('.apply__card')) return false;           // the white apply form inside the dark popup
    if (t.closest(DARK)) return true;
    const nav = t.closest('.nav');
    if (nav && !nav.classList.contains('is-scrolled')) return true; // the clear menu bar over the dark hero
    const hero = t.closest('.hero');
    if (hero) { const r = hero.getBoundingClientRect(); return y - r.top < r.height * 0.56; } // hero is blue up top, light below
    const foot = t.closest('.footer');
    if (foot) { const r = foot.getBoundingClientRect(); return y - r.top > parseFloat(getComputedStyle(foot).paddingTop) * 0.45; } // light fade, then blue
    return false;
  };
  let lastDark = false;
  const updateTone = (t) => {
    const dark = isDarkAt(t);
    if (dark !== lastDark) { lastDark = dark; star.classList.toggle('is-light', dark); }
  };

  const paint = () => {
    queued = false;
    star.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    updateTone(document.elementFromPoint(x, y));
  };
  // the page can scroll under a still cursor, so re-check the colour on scroll too
  window.addEventListener('scroll', () => { if (!queued && x > 0) { queued = true; requestAnimationFrame(paint); } }, { passive: true });
  const INTERACTIVE = 'a, button, [role="button"], label, select, summary, input[type="checkbox"], input[type="radio"], .gtile, .pin, .badge-swing, .ocard';
  let overEl = null;

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    x = e.clientX; y = e.clientY;
    if (!queued) { queued = true; requestAnimationFrame(paint); }
    if (e.target !== overEl) {
      overEl = e.target;
      const t = overEl instanceof Element ? overEl : null;
      star.classList.toggle('is-link', !!(t && t.closest(INTERACTIVE)));
      // the mop takes over inside the scrub photo; text fields keep their own caret
      star.classList.toggle('is-hidden', !!(t && t.closest('.scrub, input[type="text"], input[type="email"], input[type="tel"], input[type="number"], input[type="date"], textarea')));
    }
    star.classList.add('is-on');
  }, { passive: true });
  document.addEventListener('pointerleave', () => star.classList.remove('is-on'));
  window.addEventListener('blur', () => star.classList.remove('is-on'));

  // spin on click
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    star.classList.add('is-down');
    if (reduce) return;
    spin.classList.remove('is-spin');
    void spin.offsetWidth; // restart the animation on every click
    spin.classList.add('is-spin');
  }, { passive: true });
  window.addEventListener('pointerup', () => star.classList.remove('is-down'), { passive: true });
  spin.addEventListener('animationend', () => spin.classList.remove('is-spin'));

  // popups live in the browser's top layer: carry the star into whichever one is open
  const dialogs = [...document.querySelectorAll('dialog')];
  const home = () => {
    const open = dialogs.find((d) => d.open);
    const parent = open || document.body;
    if (star.parentElement !== parent) parent.appendChild(star);
  };
  const mo = new MutationObserver(home);
  dialogs.forEach((d) => { mo.observe(d, { attributes: true, attributeFilter: ['open'] }); d.addEventListener('close', home); });
})();
