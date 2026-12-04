/* Dust & Furious — interactive blueprint: the cleaner teleports to a room and cleans it. */
(() => {
  'use strict';
  const root = document.querySelector('[data-bp]');
  if (!root) return;

  const $ = (s, c = root) => c.querySelector(s);
  const $$ = (s, c = root) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const stage = $('.bp__stage');
  const house = $('[data-bp-house]');
  const cleaner = $('[data-cleaner]');
  const bubble = $('[data-bubble]');
  const fx = $('[data-bp-fx]');
  const shine = $('[data-bp-shine]');
  const wires = $('[data-bp-wires]');
  const live = $('[data-bp-live]');
  const countEl = $('[data-bp-count]');
  const meterEl = $('[data-bp-meter]');

  /* Room data. stand = where the cleaner's feet go (% of the drawing). */
  const ROOMS = {
    home:    { label: 'Living room', stand: { x: 35, y: 45 }, go: ['Living room, here I am!', 'Sofa time!', 'Dust, beware!'], done: 'Living room: spotless!' },
    deep:    { label: 'Kitchen',     stand: { x: 61, y: 40 }, go: ['Oven, here I come!', 'Grease? Not today.'], done: 'Kitchen: gleaming!' },
    office:  { label: 'Home office', stand: { x: 22, y: 80 }, go: ['Desk duty!', 'Back to work!'], done: 'Office: ready for Monday!' },
    airbnb:  { label: 'Bedroom',     stand: { x: 67, y: 67 }, go: ['Fresh sheets coming!', 'Guests in 2 hours!'], done: 'Guest-ready!' },
    windows: { label: 'Sunroom',     stand: { x: 53, y: 89 }, go: ['Streaks, be gone!', 'Let the light in!'], done: 'Crystal clear!' },
  };
  const ORDER = ['home', 'deep', 'airbnb', 'windows', 'office'];
  const HUB = { x: 41, y: 57 };

  const cards = {};
  $$('.bpc').forEach((c) => { cards[c.dataset.card] = c; });
  const pins = {};
  $$('.pin').forEach((p) => { pins[p.dataset.pin] = p; p.dataset.label = ROOMS[p.dataset.pin].label; });
  const messes = {};
  $$('.mess').forEach((m) => { messes[m.dataset.mess] = m; });

  const clean = new Set();
  let pos = { ...HUB };
  let busy = false;
  let interacted = false;

  /* ---------------- Sound (Web Audio, off by default) ---------------- */
  let audio = null;
  let soundOn = false;
  const soundBtn = $('[data-bp-sound]');
  const ensureAudio = () => {
    if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; } }
    if (audio && audio.state === 'suspended') audio.resume();
    return audio;
  };
  const ok = () => soundOn && ensureAudio();
  const swish = () => {
    if (!ok()) return;
    const t = audio.currentTime, dur = 0.28;
    const buf = audio.createBuffer(1, Math.floor(audio.sampleRate * dur), audio.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = audio.createBufferSource(); src.buffer = buf;
    const f = audio.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(2600, t + dur);
    const g = audio.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(audio.destination); src.start(t); src.stop(t + dur);
  };
  const tone = (freq, at, len, vol, to) => {
    const t = audio.currentTime + at;
    const o = audio.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    const g = audio.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len + 0.05);
  };
  const ding = () => { if (ok()) { tone(1318.5, 0, 0.7, 0.12); tone(1760, 0.09, 0.9, 0.1); tone(2637, 0.18, 0.6, 0.04); } };
  const pop = () => { if (ok()) tone(880 + Math.random() * 400, 0, 0.09, 0.03); };
  const zap = (up = true) => { if (ok()) tone(up ? 500 : 1800, 0, 0.32, 0.06, up ? 2200 : 400); };
  const chimes = () => { if (ok()) [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => tone(f, i * 0.12, 0.8, 0.07)); };
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    soundBtn.setAttribute('aria-label', soundOn ? 'Sound effects on. Turn off' : 'Sound effects off. Turn on');
    if (soundOn) { ensureAudio(); ding(); }
  });

  /* ---------------- Character placement & teleport ---------------- */
  const place = () => {
    const w = house.clientWidth, h = house.clientHeight;
    const cw = cleaner.offsetWidth, ch = cleaner.offsetHeight;
    cleaner.style.transform = `translate(${(pos.x / 100) * w - cw / 2}px, ${(pos.y / 100) * h - ch * 0.96}px)`;
  };
  let bubbleTimer = 0;
  const say = (text, ms = 1800) => {
    bubble.textContent = text;
    bubble.classList.add('is-on');
    clearTimeout(bubbleTimer);
    if (ms) bubbleTimer = setTimeout(() => bubble.classList.remove('is-on'), ms);
  };
  const hush = () => { clearTimeout(bubbleTimer); bubble.classList.remove('is-on'); };

  /* ---------------- Effects ---------------- */
  const SPARK = '<svg viewBox="0 0 24 24"><path d="M12 0c1 7 4 10 12 12-8 2-11 5-12 12-1-7-4-10-12-12 8-2 11-5 12-12Z"/></svg>';
  const spawn = (cls, x, y, vars = {}, html = '', life = 1200) => {
    const el = document.createElement('span');
    el.className = cls;
    el.style.left = `${x}%`; el.style.top = `${y}%`;
    Object.entries(vars).forEach(([k, v]) => el.style.setProperty(k, v));
    el.innerHTML = html;
    fx.appendChild(el);
    if (life) setTimeout(() => el.remove(), life);
    return el;
  };
  const bubbles = (pt) => {
    if (reduce) return;
    spawn('fx-bubble', pt.x + (Math.random() * 8 - 4), pt.y - Math.random() * 3, {
      '--s': `${6 + Math.random() * 10}px`, '--dx': `${Math.random() * 40 - 20}px`, '--dy': `${30 + Math.random() * 40}px`, '--t': `${0.9 + Math.random() * 0.6}s`,
    }, '', 1600);
  };
  const sparkles = (pt, n = 10, r0 = 40) => {
    if (reduce) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const r = r0 + Math.random() * 30;
      spawn('fx-spark', pt.x, pt.y - 4, { '--dx': `${Math.cos(a) * r}px`, '--dy': `${Math.sin(a) * r * 0.7}px`, '--s': `${10 + Math.random() * 10}px` }, SPARK, 1000);
    }
  };
  const glints = (pt, id) => {
    for (let i = 0; i < 3; i++) {
      const g = spawn('fx-glint', pt.x + (Math.random() * 14 - 7), pt.y - 4 - Math.random() * 10, { '--dl': `${i * 0.7}s`, '--s': `${10 + Math.random() * 8}px` }, SPARK, 0);
      g.dataset.room = id;
    }
  };
  const poof = (pt) => {
    if (reduce) return;
    spawn('fx-beam', pt.x, pt.y, {}, '', 900);
    spawn('fx-ring', pt.x, pt.y, {}, '', 1000);
    sparkles({ x: pt.x, y: pt.y - 5 }, 8, 26);
  };

  /* Vanish in a sparkle, reappear at the target. Never walks through walls. */
  const teleport = async (to) => {
    if (Math.hypot(to.x - pos.x, to.y - pos.y) < 1) return;
    hush();
    if (reduce) { pos = { ...to }; place(); return; }
    zap(true);
    poof(pos);
    cleaner.classList.remove('is-appear');
    cleaner.classList.add('is-vanish');
    await sleep(380);
    pos = { ...to };
    cleaner.classList.toggle('is-left', to.x > 55);
    place();
    await sleep(120);
    poof(pos);
    zap(false);
    cleaner.classList.remove('is-vanish');
    cleaner.classList.add('is-appear');
    await sleep(480);
    cleaner.classList.remove('is-appear');
  };

  /* ---------------- State helpers ---------------- */
  const updateMeter = () => {
    countEl.textContent = clean.size;
    meterEl.style.transform = `scaleX(${clean.size / ORDER.length})`;
  };
  const setActive = (id) => {
    Object.entries(cards).forEach(([k, c]) => c.classList.toggle('is-active', k === id));
    drawWires();
  };
  const setOpen = (card, open) => {
    card.classList.toggle('is-open', open);
    $('[data-toggle]', card).setAttribute('aria-expanded', String(open));
  };
  const goTxt = (id, text) => { $('.bpc__go-txt', cards[id]).textContent = text; };
  const makeDirty = (id) => {
    clean.delete(id);
    messes[id].classList.remove('is-clean');
    messes[id].style.setProperty('--p', 0);
    pins[id].classList.remove('is-clean', 'is-busy');
    cards[id].classList.remove('is-clean', 'is-busy');
    cards[id].style.setProperty('--p', 0);
    $('[data-status]', cards[id]).textContent = 'Needs a clean';
    goTxt(id, 'Clean this room');
    $$(`.fx-glint[data-room="${id}"]`, fx).forEach((g) => g.remove());
  };
  const finishRoom = (id, { open = true } = {}) => {
    const room = ROOMS[id], card = cards[id];
    clean.add(id);
    messes[id].classList.add('is-clean');
    pins[id].classList.remove('is-busy');
    pins[id].classList.add('is-clean');
    card.classList.remove('is-busy');
    card.classList.add('is-clean');
    card.style.setProperty('--p', 0);
    $('[data-status]', card).textContent = 'Sparkling';
    goTxt(id, 'Clean again');
    if (open) setOpen(card, true);
    $$(`.fx-glint[data-room="${id}"]`, fx).forEach((g) => g.remove());
    sparkles(room.stand);
    glints(room.stand, id);
    updateMeter();
  };
  const celebrate = (text, ms = 2200) => {
    cleaner.classList.add('is-happy');
    setTimeout(() => cleaner.classList.remove('is-happy'), 1300);
    say(text, ms);
    ding();
  };

  /* ---------------- Clean one room ---------------- */
  const cleanRoom = async (id) => {
    if (busy) return;
    busy = true;
    root.classList.add('is-busy');
    const room = ROOMS[id], card = cards[id], mess = messes[id], pin = pins[id];
    if (clean.has(id)) makeDirty(id);
    setActive(id);
    card.classList.add('is-busy');
    pin.classList.add('is-busy');
    $('[data-status]', card).textContent = 'Cleaning…';
    goTxt(id, 'On the way…');
    await teleport(room.stand);
    say(pick(room.go), 1400);

    cleaner.classList.add('is-cleaning');
    const dur = reduce ? 400 : 2400;
    const t0 = performance.now();
    let lastFx = 0, lastSwish = 0;
    await new Promise((resolve) => {
      const tick = (t) => {
        const p = clamp((t - t0) / dur, 0, 1);
        mess.style.setProperty('--p', p.toFixed(3));
        card.style.setProperty('--p', p.toFixed(3));
        goTxt(id, `Cleaning… ${Math.round(p * 100)}%`);
        if (t - lastFx > 110) { bubbles(room.stand); lastFx = t; if (Math.random() < 0.35) pop(); }
        if (t - lastSwish > 420) { swish(); lastSwish = t; }
        if (p < 1) requestAnimationFrame(tick); else resolve();
      };
      requestAnimationFrame(tick);
    });
    cleaner.classList.remove('is-cleaning');

    finishRoom(id);
    spawn('fx-ring', room.stand.x, room.stand.y, {}, '', 1000);
    celebrate(room.done);
    live.textContent = `${room.label} is clean. ${card.querySelector('.bpc__title').textContent} details are now shown.`;
    drawWires();
    await sleep(reduce ? 100 : 700);
    busy = false;
    root.classList.remove('is-busy');
  };

  /* ---------------- Clean the whole house: one wave of light ---------------- */
  const SWEEP = 1700;
  const cleanAll = async () => {
    if (busy) return;
    busy = true;
    root.classList.add('is-busy');
    interacted = true;
    ORDER.forEach((id) => {
      if (clean.has(id)) makeDirty(id);
      cards[id].classList.add('is-busy');
      $('[data-status]', cards[id]).textContent = 'Cleaning…';
    });
    setActive(null);
    await teleport(HUB);
    say('Whole house, coming up!', 1600);

    // charge
    cleaner.classList.add('is-casting');
    if (!reduce) {
      spawn('fx-charge', HUB.x + 4, HUB.y - 14, {}, '', 1200);
      zap(true);
      await sleep(800);
    }

    // sweep the shine across the drawing, cleaning each room as it passes
    shine.style.setProperty('--sweep', `${reduce ? 1 : SWEEP}ms`);
    shine.classList.remove('is-run');
    void shine.offsetWidth;
    shine.classList.add('is-run');
    if (!reduce) spawn('fx-wave', HUB.x, HUB.y, {}, '', 1500);
    chimes();
    ORDER.forEach((id) => {
      const delay = reduce ? 0 : 120 + (ROOMS[id].stand.x / 100) * (SWEEP * 0.85);
      setTimeout(() => { finishRoom(id, { open: false }); pop(); }, delay);
    });
    await sleep(reduce ? 50 : SWEEP + 150);

    house.classList.add('is-flash');
    setTimeout(() => house.classList.remove('is-flash'), 900);
    cleaner.classList.remove('is-casting');
    celebrate('Bond back, guaranteed!', 3200);
    live.textContent = 'Every room is clean. End-of-lease cleaning complete.';
    drawWires();
    await sleep(reduce ? 100 : 900);
    shine.classList.remove('is-run');
    busy = false;
    root.classList.remove('is-busy');
  };

  const resetAll = async () => {
    if (busy) return;
    ORDER.forEach((id) => { makeDirty(id); setOpen(cards[id], false); });
    setActive(null);
    updateMeter();
    live.textContent = 'All rooms are messy again.';
    await teleport(HUB);
    say('Uh oh, the mess is back!', 1800);
  };

  /* ---------------- Wires from cards to pins ---------------- */
  function drawWires() {
    if (getComputedStyle(wires).display === 'none') { wires.innerHTML = ''; return; }
    const s = stage.getBoundingClientRect();
    let html = '';
    Object.entries(cards).forEach(([id, card]) => {
      const c = card.getBoundingClientRect();
      const p = pins[id].getBoundingClientRect();
      const px = p.left + p.width / 2 - s.left, py = p.top + p.height / 2 - s.top;
      let d, ax, ay;
      if (id === 'windows') {
        ax = c.left + c.width / 2 - s.left; ay = c.top - s.top;
        d = `M${ax} ${ay} L${ax} ${py + 12} L${px} ${py}`;
      } else {
        const leftSide = c.left + c.width / 2 < s.left + s.width / 2;
        ax = (leftSide ? c.right : c.left) - s.left;
        ay = c.top + Math.min(56, c.height / 2) - s.top;
        d = `M${ax} ${ay} H${px} V${py}`;
      }
      const act = card.classList.contains('is-active') || card.matches(':hover') ? ' class="is-active"' : '';
      html += `<path d="${d}"${act}/><circle cx="${ax}" cy="${ay}" r="3.5"/>`;
    });
    wires.innerHTML = html;
  }

  /* ---------------- Wiring up controls ---------------- */
  const houseVisible = () => {
    const r = house.getBoundingClientRect();
    return r.top > 60 && r.bottom < window.innerHeight;
  };
  const showHouse = async () => {
    if (houseVisible()) return;
    house.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    await sleep(reduce ? 0 : 600);
  };
  const trigger = async (id) => {
    interacted = true;
    if (busy) { say('One room at a time!', 1200); return; }
    if (window.innerWidth <= 1000) await showHouse();
    cleanRoom(id);
  };

  $$('[data-clean]').forEach((b) => b.addEventListener('click', () => trigger(b.dataset.clean)));
  Object.entries(pins).forEach(([id, p]) => p.addEventListener('click', () => trigger(id)));
  $$('[data-toggle]').forEach((b) => b.addEventListener('click', () => {
    interacted = true;
    const card = b.closest('.bpc');
    setOpen(card, !card.classList.contains('is-open'));
  }));
  $('[data-clean-all]').addEventListener('click', async () => {
    interacted = true;
    if (busy) return;
    await showHouse();
    cleanAll();
  });
  $('[data-bp-reset]').addEventListener('click', () => { interacted = true; resetAll(); });

  // Quote buttons pre-select the matching service in the form
  $$('[data-quote-link]').forEach((a) => a.addEventListener('click', () => {
    const value = a.closest('[data-quote-value]')?.dataset.quoteValue;
    const radio = value && document.querySelector(`input[name="service"][value="${CSS.escape(value)}"]`);
    if (radio) { radio.checked = true; radio.dispatchEvent(new Event('change', { bubbles: true })); }
  }));

  Object.values(cards).forEach((c) => {
    c.addEventListener('pointerenter', drawWires);
    c.addEventListener('pointerleave', drawWires);
  });

  /* ---------------- Layout observers ---------------- */
  const ro = new ResizeObserver(() => { place(); drawWires(); });
  ro.observe(house);
  ro.observe(stage);
  Object.values(cards).forEach((c) => ro.observe(c));
  window.addEventListener('resize', () => { place(); drawWires(); });
  let wireRaf = 0;
  stage.addEventListener('transitionrun', () => {
    cancelAnimationFrame(wireRaf);
    const t0 = performance.now();
    const loop = (t) => { drawWires(); if (t - t0 < 900) wireRaf = requestAnimationFrame(loop); };
    wireRaf = requestAnimationFrame(loop);
  });
  place();

  /* ---------------- First view: reveal + one auto demo ---------------- */
  let demoDone = false;
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    root.classList.add('is-shown');
    setTimeout(drawWires, 900);
    if (demoDone) return;
    demoDone = true;
    io.disconnect();
    say('Hi! Pick a room for me.', 2200);
    setTimeout(() => {
      if (!interacted && !busy) cleanRoom('home');
    }, reduce ? 600 : 2600);
  }, { threshold: 0.55 });
  io.observe(house);
})();
