/* Dust & Furious — FAQ as a phone chat: the question is typed into the message box, sent,
   then the cleaner types and replies (iOS messages style) */
(() => {
  'use strict';
  const chat = document.querySelector('[data-chat]');
  if (!chat) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const log = chat.querySelector('[data-chat-log]');
  const chips = [...chat.querySelectorAll('.chat-pill')];
  const field = chat.querySelector('.im-field');

  // a copy of the tapped pill swoops into the phone's message box
  const flyToPhone = (pill) => new Promise((resolve) => {
    if (reduce || !pill.animate) { resolve(); return; }
    const from = pill.getBoundingClientRect();
    const to = field.getBoundingClientRect();
    const ghost = pill.cloneNode(true);
    ghost.classList.add('pill-ghost');
    ghost.removeAttribute('style');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.tabIndex = -1;
    Object.assign(ghost.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, right: 'auto' });
    document.body.appendChild(ghost);
    pill.classList.add('is-flying');
    const dx = to.left + 24 - from.left, dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const s = Math.min(1, (to.width * 0.8) / from.width);
    const anim = ghost.animate([
      { transform: 'translate(0, 0) scale(1)', opacity: 1, offset: 0 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 60}px) scale(${(1 + s) / 2})`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s * 0.6})`, opacity: 0, offset: 1 },
    ], { duration: 720, easing: 'cubic-bezier(.45, 0, .2, 1)', fill: 'forwards' });
    const done = () => { ghost.remove(); pill.classList.remove('is-flying'); resolve(); };
    anim.finished.then(done).catch(done);
    setTimeout(done, 900); // never wait longer than the animation
  });
  const draft = chat.querySelector('[data-chat-draft]');
  const send = chat.querySelector('[data-chat-send]');
  const answers = {};
  chat.querySelectorAll('template[data-answer]').forEach((t) => { answers[t.dataset.answer] = t.innerHTML.trim(); });
  const sleep = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));
  let busy = false, interacted = false, run = 0;

  // live clock in the status bar and the conversation stamp
  const fmt = (o) => new Date().toLocaleTimeString('en-AU', o);
  const tick = () => {
    chat.querySelector('[data-chat-clock]').textContent = fmt({ hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?[ap]m/i, '');
    chat.querySelector('[data-chat-stamp]').textContent = fmt({ hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
  };
  tick();
  setInterval(tick, 30000);
  const greeting = log.innerHTML;

  const scrollDown = () => { log.scrollTop = log.scrollHeight; };
  const add = (cls, html) => {
    const m = document.createElement('div');
    m.className = `msg ${cls}`;
    m.innerHTML = html;
    log.appendChild(m);
    requestAnimationFrame(() => { m.classList.add('is-in'); scrollDown(); });
    return m;
  };

  const wrapWords = (el) => {
    const walk = (node) => [...node.childNodes].forEach((c) => {
      if (c.nodeType === 3) {
        const frag = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          const s = document.createElement('span'); s.className = 'w'; s.textContent = part; frag.appendChild(s);
        });
        c.replaceWith(frag);
      } else if (c.nodeType === 1) walk(c);
    });
    walk(el);
    return [...el.querySelectorAll('.w')];
  };

  // type the question into the message box, then "send" it
  const typeAndSend = async (q, my) => {
    draft.textContent = '';
    draft.classList.add('is-typing');
    if (!reduce) {
      for (let i = 1; i <= q.length; i++) {
        if (my !== run) return false;
        draft.textContent = q.slice(0, i);
        if (i === 1) send.classList.add('is-ready');
        await sleep(i < q.length ? 22 : 220);
      }
    } else { draft.textContent = q; send.classList.add('is-ready'); }
    if (my !== run) return false;
    send.classList.add('is-sent');
    setTimeout(() => send.classList.remove('is-sent'), 160);
    draft.textContent = '';
    draft.classList.remove('is-typing');
    send.classList.remove('is-ready');
    log.querySelectorAll('.msg__receipt').forEach((r) => r.remove());
    const m = add('msg--user', `<p>${q}</p>`);
    await sleep(500);
    if (my === run) m.insertAdjacentHTML('beforeend', '<span class="msg__receipt">Delivered</span>');
    return my === run;
  };

  const reply = async (html, my) => {
    await sleep(300);
    if (my !== run) return;
    const typing = add('msg--bot typing', '<p aria-label="Typing"><span></span><span></span><span></span></p>');
    await sleep(Math.min(1500, 700 + html.length * 4));
    if (my !== run) return;
    typing.remove();
    const m = add('msg--bot', `<p>${html}</p>`);
    const words = wrapWords(m.querySelector('p'));
    if (reduce) { words.forEach((w) => w.classList.add('on')); return; }
    const step = Math.max(12, Math.min(34, 1000 / words.length));
    for (const w of words) { if (my !== run) return; w.classList.add('on'); await sleep(step); }
    scrollDown();
  };

  const ask = async (i) => {
    if (busy) return;
    busy = true;
    const my = run;
    const chip = chips[i];
    chips.forEach((c) => { c.disabled = true; });
    chip.classList.add('is-asked');
    await flyToPhone(chip);
    if (my !== run) return;
    if (!(await typeAndSend(chip.querySelector('.chat-pill__text').textContent.trim(), my))) return;
    await reply(answers[i], my);
    if (my !== run) return;
    if (chips.every((c) => c.classList.contains('is-asked'))) {
      await reply('That’s everything in our FAQ. Still wondering about something? <a href="tel:+61400000000">Give us a call</a> or <a href="#quote">send a message</a>.', my);
    }
    if (my !== run) return;
    chips.forEach((c) => { c.disabled = false; });
    busy = false;
  };

  chips.forEach((c, i) => c.addEventListener('click', () => { interacted = true; ask(i); }));
  chat.querySelector('[data-chat-reset]').addEventListener('click', () => {
    run++; busy = false;
    log.innerHTML = greeting;
    tick();
    draft.textContent = ''; draft.classList.remove('is-typing'); send.classList.remove('is-ready');
    chips.forEach((c) => { c.classList.remove('is-asked'); c.disabled = false; });
    log.scrollTop = 0;
  });

  // play the first question on its own the first time the phone comes into view
  new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return;
    o.disconnect();
    setTimeout(() => { if (!interacted && !busy) ask(0); }, reduce ? 0 : 900);
  }, { threshold: 0.5 }).observe(chat);
})();
