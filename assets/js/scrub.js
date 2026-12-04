/* Dust & Furious — "Grab the mop": scrub a dirty photo clean with a mop cursor. */
(() => {
  'use strict';
  const el = document.querySelector('[data-scrub]');
  if (!el) return;

  const $ = (s) => el.parentElement.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const img = el.querySelector('.scrub__img');
  const canvas = el.querySelector('.scrub__dirt');
  const ctx = canvas.getContext('2d');
  const fx = el.querySelector('.scrub__fx');
  const mop = el.querySelector('[data-mop]');
  const hint = el.querySelector('[data-scrub-hint]');
  const tag = el.querySelector('[data-scrub-tag]');
  const pctEl = el.querySelector('[data-scrub-pct]');
  const fillEl = el.querySelector('[data-scrub-fill]');
  const live = $('[data-scrub-live]');
  const autoBtn = $('[data-scrub-auto]');
  const resetBtn = $('[data-scrub-reset]');

  const THRESHOLD = 0.5;              // clean this much and the rest shines away
  const GX = 32, GY = 24;             // coverage grid
  let grid = new Uint8Array(GX * GY);
  let covered = 0;
  let strokes = [];                   // normalized brush stamps, replayed on resize
  let W = 0, H = 0, dpr = 1;
  let done = false;
  let ready = false;

  /* ---------- deterministic randomness so the grime looks the same each time ---------- */
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  /* ---------- paint the dirty version of the photo ---------- */
  const drawDirt = () => {
    const r = el.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);

    // photo, object-fit: cover
    if (img.naturalWidth) {
      const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const iw = img.naturalWidth * s, ih = img.naturalHeight * s;
      ctx.drawImage(img, (W - iw) / 2, (H - ih) / 2, iw, ih);
    } else {
      ctx.fillStyle = '#9aa3b5'; ctx.fillRect(0, 0, W, H);
    }
    // desaturate, then a dingy brown cast
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = 'rgba(128,128,128,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = 'rgb(196,170,128)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(120,105,80,0.35)'; ctx.fillRect(0, 0, W, H);

    ctx.globalCompositeOperation = 'source-over';
    seed = 7;
    // grime blotches
    for (let i = 0; i < 26; i++) {
      const x = rnd() * W, y = rnd() * H, rad = (0.04 + rnd() * 0.1) * W;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(92,70,38,${0.22 + rnd() * 0.25})`);
      g.addColorStop(1, 'rgba(92,70,38,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(x, y, rad, rad * (0.5 + rnd() * 0.6), rnd() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
    // limescale water spots
    for (let i = 0; i < 55; i++) {
      const x = rnd() * W, y = rnd() * H, rad = 1.5 + rnd() * 3.5;
      ctx.fillStyle = `rgba(225,215,190,${0.06 + rnd() * 0.1})`;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(225,215,190,${0.1 + rnd() * 0.15})`;
      ctx.lineWidth = 0.8 + rnd() * 0.8;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.stroke();
    }
    // drip streaks
    for (let i = 0; i < 14; i++) {
      const x = rnd() * W, y = rnd() * H * 0.7, len = (0.08 + rnd() * 0.2) * H;
      const g = ctx.createLinearGradient(x, y, x, y + len);
      g.addColorStop(0, 'rgba(110,84,46,0.35)'); g.addColorStop(1, 'rgba(110,84,46,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 2 + rnd() * 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 6, y + len); ctx.stroke();
    }
    // dust specks
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(${60 + rnd() * 40},${50 + rnd() * 30},${30 + rnd() * 20},${0.15 + rnd() * 0.35})`;
      ctx.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.6, 1 + rnd() * 1.6);
    }
    // replay what's already been scrubbed
    strokes.forEach((s) => erase(s.x * W, s.y * H, s.r * W, false));
  };

  /* ---------- brush ---------- */
  const brushR = () => clamp(W * 0.075, 28, 64);
  function erase(x, y, r, record = true) {
    ctx.globalCompositeOperation = 'destination-out';
    const g = ctx.createRadialGradient(x, y, r * 0.35, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    if (!record) return;
    strokes.push({ x: x / W, y: y / H, r: r / W });
    // mark coverage cells within ~70% of the brush radius
    const rr = r * 0.7;
    const cx0 = Math.floor(((x - rr) / W) * GX), cx1 = Math.floor(((x + rr) / W) * GX);
    const cy0 = Math.floor(((y - rr) / H) * GY), cy1 = Math.floor(((y + rr) / H) * GY);
    for (let gy = Math.max(0, cy0); gy <= Math.min(GY - 1, cy1); gy++) {
      for (let gx = Math.max(0, cx0); gx <= Math.min(GX - 1, cx1); gx++) {
        const px = ((gx + 0.5) / GX) * W, py = ((gy + 0.5) / GY) * H;
        if (Math.hypot(px - x, py - y) <= rr + W / GX / 2) {
          const i = gy * GX + gx;
          if (!grid[i]) { grid[i] = 1; covered++; }
        }
      }
    }
  }
  const strokeTo = (x0, y0, x1, y1) => {
    const r = brushR();
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(dist / (r * 0.3)));
    for (let i = 1; i <= steps; i++) erase(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, r);
    updateProgress();
  };

  /* ---------- progress & finish ---------- */
  let lastPct = -1;
  const updateProgress = () => {
    const p = covered / (GX * GY);
    const shown = done ? 100 : Math.min(99, Math.round((p / THRESHOLD) * 100));
    if (shown !== lastPct) {
      lastPct = shown;
      pctEl.textContent = `${shown}%`;
      fillEl.style.transform = `scaleX(${shown / 100})`;
    }
    if (!done && p >= THRESHOLD) finish();
  };

  const SPARK = '<svg viewBox="0 0 24 24"><path d="M12 0c1 7 4 10 12 12-8 2-11 5-12 12-1-7-4-10-12-12 8-2 11-5 12-12Z"/></svg>';
  const spawn = (cls, x, y, vars = {}, html = '', life = 1200) => {
    const s = document.createElement('span');
    s.className = cls;
    s.style.left = `${x}%`; s.style.top = `${y}%`;
    Object.entries(vars).forEach(([k, v]) => s.style.setProperty(k, v));
    s.innerHTML = html;
    fx.appendChild(s);
    if (life) setTimeout(() => s.remove(), life);
    return s;
  };

  function finish() {
    done = true;
    el.classList.add('is-done');
    tag.textContent = 'After';
    pctEl.textContent = '100%';
    fillEl.style.transform = 'scaleX(1)';
    live.textContent = 'The bathroom is sparkling clean.';
    stopAuto();
    if (!reduce) {
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 140;
        spawn('fx-spark', 20 + Math.random() * 60, 20 + Math.random() * 60,
          { '--dx': `${Math.cos(a) * r}px`, '--dy': `${Math.sin(a) * r}px`, '--s': `${12 + Math.random() * 16}px` }, SPARK, 1100);
      }
    }
    // lasting glints on shiny surfaces
    [[18, 22], [44, 30], [70, 18], [82, 55], [30, 62], [58, 70], [12, 80]].forEach(([x, y], i) => {
      spawn('fx-glint', x, y, { '--dl': `${i * 0.35}s`, '--s': `${14 + (i % 3) * 6}px` }, SPARK, 0).classList.add('is-keep');
    });
  }

  const reset = () => {
    stopAuto();
    done = false;
    strokes = [];
    grid = new Uint8Array(GX * GY);
    covered = 0;
    lastPct = -1;
    el.classList.remove('is-done', 'is-started');
    fx.innerHTML = '';
    tag.textContent = 'Before';
    drawDirt();
    updateProgress();
    live.textContent = 'The bathroom is dirty again. Drag the mop to clean it.';
  };

  /* ---------- mop cursor ---------- */
  let mx = 0, my = 0, tilt = 0, tiltTarget = 0, scrubbing = false, lastX = 0, lastY = 0, lastFoam = 0;
  const localXY = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const renderMop = () => {
    tilt += (tiltTarget - tilt) * 0.25;
    tiltTarget *= 0.85;
    mop.style.transform = `translate(${mx}px, ${my}px) rotate(${tilt}deg)`;
    if (Math.abs(tilt) > 0.2 || Math.abs(tiltTarget) > 0.2) requestAnimationFrame(renderMop);
  };
  const moveMop = (x, y) => {
    tiltTarget = clamp((x - mx) * 1.6, -28, 28);
    mx = x; my = y;
    requestAnimationFrame(renderMop);
  };
  const foam = (x, y, t) => {
    if (reduce || t - lastFoam < 45) return;
    lastFoam = t;
    spawn('fx-bubble', (x / W) * 100 + (Math.random() * 4 - 2), (y / H) * 100, {
      '--s': `${6 + Math.random() * 12}px`, '--dx': `${Math.random() * 40 - 20}px`, '--dy': `${20 + Math.random() * 40}px`, '--t': `${0.8 + Math.random() * 0.6}s`,
    }, '', 1500);
  };

  el.addEventListener('pointerenter', (e) => { el.classList.add('is-hover'); const [x, y] = localXY(e); mx = x; my = y; moveMop(x, y); });
  el.addEventListener('pointerleave', () => { if (!scrubbing) el.classList.remove('is-hover'); });
  el.addEventListener('pointerdown', (e) => {
    if (!ready) return;
    stopAuto();
    scrubbing = true;
    el.setPointerCapture(e.pointerId);
    el.classList.add('is-hover', 'is-scrubbing', 'is-started');
    const [x, y] = localXY(e);
    lastX = x; lastY = y;
    moveMop(x, y);
    if (!done) strokeTo(x, y, x, y);
    e.preventDefault();
  });
  el.addEventListener('pointermove', (e) => {
    const [x, y] = localXY(e);
    moveMop(x, y);
    if (!scrubbing) return;
    if (!done) { strokeTo(lastX, lastY, x, y); foam(x, y, e.timeStamp); }
    lastX = x; lastY = y;
  });
  const end = (e) => {
    if (!scrubbing) return;
    scrubbing = false;
    el.classList.remove('is-scrubbing');
    const r = el.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (e.pointerType !== 'mouse' || !inside) el.classList.remove('is-hover');
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);

  /* ---------- "Clean it for me" (keyboard / no-drag alternative) ---------- */
  let autoRaf = 0;
  const stopAuto = () => { cancelAnimationFrame(autoRaf); autoRaf = 0; el.classList.remove('is-auto'); };
  autoBtn.addEventListener('click', () => {
    if (!ready) return;
    if (done) reset();
    stopAuto();
    el.classList.add('is-hover', 'is-auto', 'is-started', 'is-scrubbing');
    const rows = 5, dur = reduce ? 10 : 3200;
    const t0 = performance.now();
    let px = W * 0.08, py = H * 0.12;
    const step = (t) => {
      const p = clamp((t - t0) / dur, 0, 1);
      const row = p * rows;
      const k = row % 1;
      const dir = Math.floor(row) % 2 === 0 ? 1 : -1;
      const x = W * (0.08 + 0.84 * (dir > 0 ? k : 1 - k));
      const y = H * (0.12 + (0.76 * row) / rows);
      if (!done) { strokeTo(px, py, x, y); foam(x, y, t); }
      moveMop(x, y);
      px = x; py = y;
      if (p < 1 && !done) autoRaf = requestAnimationFrame(step);
      else { el.classList.remove('is-auto', 'is-scrubbing'); if (!done) finish(); setTimeout(() => el.classList.remove('is-hover'), 600); }
    };
    autoRaf = requestAnimationFrame(step);
  });
  resetBtn.addEventListener('click', reset);

  /* ---------- setup ---------- */
  const init = () => { ready = true; drawDirt(); updateProgress(); el.classList.add('is-ready'); };
  if (img.complete && img.naturalWidth) init();
  else { img.addEventListener('load', init, { once: true }); img.addEventListener('error', init, { once: true }); }
  let rt = 0;
  new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (ready) drawDirt(); }, 80); }).observe(el);
})();
