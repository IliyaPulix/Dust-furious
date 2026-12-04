/* Dust & Furious — careers: swinging hiring badge + quick apply popup */
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------------- badge ---------------- */
  const panel = document.querySelector('[data-careers]');
  const stage = panel && panel.querySelector('[data-badge-stage]');
  const badge = stage && stage.querySelector('[data-badge]');
  if (panel && stage && badge) {
    const card = badge.querySelector('.badge-card');
    const perks = [...stage.querySelectorAll('.perk')];

    // spring state: z-rotation (swing), y/x tilt
    const s = { rz: 0, vz: 0, ry: 0, vy: 0, rx: 0, vx: 0 };
    const target = { rz: 0, ry: 0, rx: 0 };
    let visible = false, running = false, hover = false, dragging = false, dragX = 0, lastPX = 0;

    const frame = (t) => {
      // gentle idle sway so it always feels alive
      const idle = reduce ? 0 : Math.sin(t / 1300) * 1.4 + Math.sin(t / 610) * 0.4;
      const k = dragging ? 0.18 : 0.045, damp = dragging ? 0.6 : 0.9;
      s.vz = (s.vz + (target.rz + idle - s.rz) * k) * damp; s.rz += s.vz;
      s.vy = (s.vy + (target.ry - s.ry) * 0.06) * 0.86; s.ry += s.vy;
      s.vx = (s.vx + (target.rx - s.rx) * 0.06) * 0.86; s.rx += s.vx;
      badge.style.setProperty('--rz', `${s.rz.toFixed(2)}deg`);
      badge.style.setProperty('--ry', `${s.ry.toFixed(2)}deg`);
      badge.style.setProperty('--rx', `${s.rx.toFixed(2)}deg`);
      if (visible) requestAnimationFrame(frame); else running = false;
    };
    const run = () => { if (!running && !reduce) { running = true; requestAnimationFrame(frame); } };

    // reveal sequence: drop in → scan barcode → access granted
    let played = false;
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) run();
      if (visible && !played) {
        played = true;
        panel.classList.add('is-in');
        if (!reduce) { s.rz = -10; s.vz = 0; } // starts tilted, swings into place
        setTimeout(() => stage.classList.add('is-scanning'), reduce ? 0 : 1300);
        setTimeout(() => { stage.classList.remove('is-scanning'); stage.classList.add('is-granted'); }, reduce ? 0 : 3600);
        setTimeout(() => perks.forEach((p) => { p.style.transitionDelay = '0s'; p.style.transitionDuration = '.9s'; }), 2600);
      }
    }, { threshold: 0.3 }).observe(panel);

    // pointer: tilt toward cursor, glare follows, perks drift (parallax)
    const onMove = (e) => {
      const r = stage.getBoundingClientRect();
      const px = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      const py = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
      if (dragging) {
        const dx = e.clientX - dragX;
        target.rz = clamp(-dx * 0.12, -28, 28);
        s.vz += (lastPX - e.clientX) * 0.02;
        lastPX = e.clientX;
      } else {
        target.rz = -px * 5;
      }
      target.ry = px * 10;
      target.rx = -py * 6;
      if (!reduce) perks.forEach((p, i) => {
        const d = 8 + (i % 3) * 6;
        p.style.setProperty('--tx', `${(-px * d).toFixed(1)}px`);
        p.style.setProperty('--ty', `${(-py * d).toFixed(1)}px`);
      });
    };
    if (fine) {
      stage.addEventListener('pointerenter', () => { hover = true; stage.classList.add('is-hover'); });
      stage.addEventListener('pointermove', onMove);
      stage.addEventListener('pointerleave', () => {
        hover = false; stage.classList.remove('is-hover');
        if (!dragging) { target.rz = 0; target.ry = 0; target.rx = 0; }
      });
    }
    // grab and fling the badge (mouse or touch)
    badge.addEventListener('pointerdown', (e) => {
      if (reduce) return;
      dragging = true; dragX = e.clientX; lastPX = e.clientX;
      badge.setPointerCapture(e.pointerId);
      if (!fine) badge.addEventListener('pointermove', onMove);
    });
    const release = () => {
      if (!dragging) return;
      dragging = false;
      target.rz = 0; target.ry = 0; target.rx = 0;
      if (!fine) badge.removeEventListener('pointermove', onMove);
    };
    badge.addEventListener('pointerup', release);
    badge.addEventListener('pointercancel', release);
    // a tap without drag gives it a playful swing
    badge.addEventListener('click', () => { if (!reduce) s.vz += (Math.random() < 0.5 ? -1 : 1) * 3.5; });
  }

  /* ---------------- quick apply popup ---------------- */
  const dlg = document.querySelector('[data-apply]');
  const openBtn = document.querySelector('[data-apply-open]');
  if (!dlg || !openBtn) return;
  const form = dlg.querySelector('[data-apply-form]');
  const body = form.querySelector('.apply__body');
  const done = form.querySelector('.apply__done');
  const submit = form.querySelector('[data-apply-submit]');

  const rules = {
    name: (v) => (v.trim().length < 2 ? 'Please tell us your name.' : ''),
    phone: (v) => (v.replace(/[^\d+]/g, '').length < 8 ? 'Please enter a phone number we can call, e.g. 0412 345 678.' : ''),
    suburb: (v) => (v.trim().length < 2 ? 'Please enter your suburb so we can match nearby jobs.' : ''),
  };
  const check = (n) => {
    const f = form.elements[n], msg = rules[n](f.value);
    form.querySelector(`#aerr-${n}`).textContent = msg;
    f.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  };
  Object.keys(rules).forEach((n) => {
    const f = form.elements[n];
    f.addEventListener('blur', () => { if (f.value) check(n); });
    f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') check(n); });
  });

  const reset = () => {
    form.reset();
    done.hidden = true;
    body.hidden = false;
    form.classList.remove('is-done');
    form.querySelectorAll('.field__err').forEach((e) => (e.textContent = ''));
    form.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
  };
  openBtn.addEventListener('click', () => {
    reset();
    dlg.showModal();
    document.documentElement.style.overflow = 'hidden';
    setTimeout(() => form.elements.name.focus(), 50);
  });
  const close = () => { dlg.close(); };
  dlg.addEventListener('close', () => { document.documentElement.style.overflow = ''; openBtn.focus({ preventScroll: true }); });
  form.querySelectorAll('[data-apply-close]').forEach((b) => b.addEventListener('click', close));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let firstBad = null;
    Object.keys(rules).forEach((n) => { if (!check(n) && !firstBad) firstBad = form.elements[n]; });
    if (firstBad) { firstBad.focus(); return; }
    submit.classList.add('is-sending');
    submit.disabled = true;
    submit.querySelector('.btn__label').textContent = 'Sending…';
    // TODO: send to your email/CRM (e.g. Formspree or Netlify Forms)
    setTimeout(() => {
      submit.classList.remove('is-sending');
      submit.disabled = false;
      submit.querySelector('.btn__label').textContent = 'Send my application';
      body.hidden = true;
      done.hidden = false;
      form.classList.add('is-done');
    }, 1100);
  });
})();
