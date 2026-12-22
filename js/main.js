/* STRATA — page interactions */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { Renderer, orbit, clamp, lerp, ease, box, rect, tree } = window.Massing;
  const { city, heroTower, tower, PROJECTS, FINISH } = window.StrataModels;

  const body = document.body;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const isMobile = () => innerWidth < 860;

  const fmtTime = (h) => {
    let hh = Math.floor(h), mm = Math.round((h - hh) * 60);
    if (mm === 60) { hh += 1; mm = 0; }
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  };
  const fillRange = (el) => el.style.setProperty('--p', ((el.value - el.min) / (el.max - el.min)) * 100 + '%');
  $$('.range').forEach((r) => { fillRange(r); r.addEventListener('input', () => fillRange(r)); });

  /* ---------- loader ---------- */
  body.classList.add('is-loading');
  (function loader() {
    const el = $('.loader'), count = $('.loader__count'), t0 = performance.now(), min = reduced ? 150 : 1500;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / min);
      count.textContent = String(Math.round(ease(p) * 100)).padStart(3, '0');
      if (p < 1) requestAnimationFrame(step);
      else Promise.resolve(document.fonts && document.fonts.ready).then(() => {
        el.classList.add('is-done');
        body.classList.remove('is-loading');
        body.classList.add('is-ready');
        setTimeout(() => el.remove(), 1300);
      });
    };
    requestAnimationFrame(step);
  })();

  /* ---------- clocks ---------- */
  const clocks = $$('[data-clock]').map((el) => ({ el, f: new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: el.dataset.clock }) }));
  const tickClocks = () => clocks.forEach((c) => { c.el.textContent = c.f.format(new Date()); });
  tickClocks(); setInterval(tickClocks, 15000);

  /* ---------- CAD cursor ---------- */
  if (fine) {
    body.classList.add('has-cad');
    const cad = $('.cad'), h = $('.cad__h'), v = $('.cad__v'), bx = $('.cad__box'), lb = $('.cad__label'), xy = $('.cad__xy'), hint = $('.cad__hint');
    let x = -100, y = -100, cx = x, cy = y;
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY;
      cad.classList.add('is-on');
    }, { passive: true });
    document.addEventListener('mouseleave', () => cad.classList.remove('is-on'));
    addEventListener('pointerdown', () => cad.classList.add('is-down'));
    addEventListener('pointerup', () => cad.classList.remove('is-down'));
    document.addEventListener('pointerover', (e) => {
      const t = e.target;
      const hot = t.closest && t.closest('a, button, summary, label, input, [data-cursor], .row, .room, .swatch');
      const named = t.closest && t.closest('[data-cursor]');
      let txt = named ? named.dataset.cursor : '';
      if (!txt && t.closest && t.closest('.row')) txt = 'Open project';
      if (!txt && t.closest && t.closest('.room')) txt = 'Read room';
      cad.classList.toggle('is-hover', !!hot);
      cad.classList.toggle('is-hint', !!txt);
      if (txt) hint.textContent = txt;
      cad.classList.toggle('is-dark', !!(t.closest && t.closest('.lab, .contact, .menu, .loader')));
    });
    const loop = () => {
      cx += (x - cx) * 0.3; cy += (y - cy) * 0.3;
      h.style.transform = `translateY(${y}px)`;
      v.style.transform = `translateX(${x}px)`;
      bx.style.translate = `${cx}px ${cy}px`;
      lb.style.translate = `${cx}px ${cy}px`;
      xy.textContent = `X ${String(Math.round(x)).padStart(4, '0')} · Y ${String(Math.round(y + scrollY)).padStart(5, '0')}`;
      requestAnimationFrame(loop);
    };
    loop();
  }

  /* ---------- reveal on scroll ---------- */
  function observeReveals(scope = document) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    $$('.reveal:not(.is-in)', scope).forEach((el) => {
      const sibs = [...el.parentElement.children].filter((c) => c.classList.contains('reveal'));
      el.style.setProperty('--d', Math.min(sibs.indexOf(el), 6) * 0.07 + 's');
      io.observe(el);
    });
  }

  /* ---------- manifesto: words light up as you read ---------- */
  const mani = $('[data-words]');
  const keys = new Set(['ground,', 'last,', 'always']);
  mani.innerHTML = mani.textContent.trim().split(/\s+/).map((w) => `<span class="w${keys.has(w) ? ' is-key' : ''}">${w}</span>`).join(' ');
  const words = $$('.w', mani);
  function maniUpdate() {
    const r = mani.getBoundingClientRect(), vh = innerHeight;
    const p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0, 1);
    const lit = Math.round(p * words.length * 1.05);
    words.forEach((w, i) => w.classList.toggle('is-lit', i < lit));
  }

  /* ---------- hero: city model ---------- */
  const heroCv = $('.hero__canvas'), heroEl = $('.hero');
  const hero = new Renderer(heroCv, {
    cam: { yaw: 0.78, pitch: 0.4, dist: 900, scale: 0.42, ty: 52 },
    grid: 130, gridStep: 13, auto: 0.035, time: 15.5
  });
  orbit(hero, heroCv);
  const cityParts = city();
  let lastTwist = -1;
  function heroScene(twist) {
    if (Math.abs(twist - lastTwist) < 0.4) return;
    lastTwist = twist;
    hero.setScene([cityParts, heroTower(twist)]);
  }
  heroScene(0);
  function heroLayout() {
    const m = isMobile();
    hero.cam.ox = m ? 0 : 0.2;
    hero.cam.oy = m ? -0.25 : 0.04;
    hero.cam.scale = m ? 0.34 : 0.4;
  }
  heroLayout();

  const north = $('.north svg');
  let lastN = 999;
  hero.onFrame = (r) => {
    const a = r.proj([r.cam.tx, 0, r.cam.tz]), b = r.proj([r.cam.tx, 0, r.cam.tz + 10]);
    if (!a || !b) return;
    const ang = (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI;
    if (Math.abs(ang - lastN) > 0.2) { north.style.transform = `rotate(${ang}deg)`; lastN = ang; }
  };

  const heroSun = $('#heroSun');
  const mix = (a, b, t) => a.map((v, i) => Math.round(lerp(v, b[i], t)));
  function setHeroSun() {
    hero.time = +heroSun.value;
    const S = hero.sun();
    $('.sunpanel__time').textContent = fmtTime(hero.time);
    $('.sun-az').textContent = S.bearing + '°';
    $('.sun-alt').textContent = S.altitude + '°';
    const c = mix([240, 236, 228], [244, 206, 178], S.warm);
    heroEl.style.setProperty('--sky', `rgb(${c})`);
  }
  heroSun.addEventListener('input', setHeroSun);
  setHeroSun();

  /* ---------- project index ---------- */
  const listEl = $('.work__list');
  listEl.innerHTML = PROJECTS.map((p, i) => `
    <li class="row reveal" data-i="${i}" data-status="${p.status}" tabindex="0" role="button" aria-label="Open ${p.name}">
      <span class="row__no">${p.no}</span>
      <span class="row__name">${p.name}<em>${p.lede}</em></span>
      <span class="row__meta row__meta--city">${p.city}</span>
      <span class="row__meta row__meta--type">${p.type}</span>
      <span class="row__meta row__meta--year">${p.year}</span>
      <span class="row__status">${p.status}</span>
    </li>`).join('');
  const rows = $$('.row', listEl);

  const builtCache = [];
  const built = (i) => builtCache[i] || (builtCache[i] = PROJECTS[i].build());

  $$('.chip').forEach((chip) => chip.addEventListener('click', () => {
    $$('.chip').forEach((c) => c.classList.toggle('is-on', c === chip));
    const f = chip.dataset.filter;
    rows.forEach((r) => r.classList.toggle('is-hidden', f !== 'all' && r.dataset.status !== f));
  }));

  /* floating model preview */
  const peekEl = $('.peek');
  const peek = new Renderer($('.peek__canvas'), { grid: 50, gridStep: 5, auto: 0.6, gridAlpha: 0.1 });
  peek.paused = true;
  let px = 0, py = 0, tx = 0, ty = 0, peekOn = false, peekIdx = -1;
  function showPeek(i) {
    if (!fine) return;
    if (i !== peekIdx) {
      peekIdx = i;
      const p = PROJECTS[i];
      peek.setScene(built(i), { clip: p.clip });
      peek.fit(1.12);
      peek.cam.oy = -0.05;
      peek.cam.pitch = 0.5;
      $('.peek__no').textContent = p.no;
      $('.peek__name').textContent = p.name;
    }
    peek.paused = false; peek.interact = -1e9;
    peekEl.classList.add('is-on'); peekOn = true;
  }
  function hidePeek() { peekEl.classList.remove('is-on'); peekOn = false; setTimeout(() => { if (!peekOn) peek.paused = true; }, 400); }
  rows.forEach((r) => {
    r.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') showPeek(+r.dataset.i); });
    r.addEventListener('pointerleave', hidePeek);
    r.addEventListener('click', () => { hidePeek(); openSheet(+r.dataset.i); });
    r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSheet(+r.dataset.i); } });
  });
  addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
  (function peekLoop() {
    const w = 340, hgt = 300;
    const goX = tx + 36 + w > innerWidth ? tx - w - 36 : tx + 36;
    const goY = clamp(ty - hgt / 2, 80, innerHeight - hgt - 16);
    px += (goX - px) * 0.16; py += (goY - py) * 0.16;
    peekEl.style.translate = `${px}px ${py}px`;
    requestAnimationFrame(peekLoop);
  })();

  /* ---------- project sheet (modal) ---------- */
  const sheet = $('.sheet'), sheetCv = $('.sheet__canvas');
  const sr = new Renderer(sheetCv, { grid: 70, gridStep: 7, auto: 0.06, minPitch: 0.02 });
  orbit(sr, sheetCv);
  let cur = 0, base = null, lastFocus = null, closeTimer = 0;

  function setView(r, view, b, cam) {
    r.auto = view === 'axo' ? (r === lab ? 0.08 : 0.06) : 0;
    if (view === 'axo') r.tweenTo({ yaw: cam.yaw, pitch: cam.pitch, dist: b.dist, scale: b.scale, oy: b.oy || 0 }, 1100);
    if (view === 'plan') r.tweenTo({ yaw: 0, pitch: 1.5, dist: b.dist * 5, scale: b.scale * 1.08, oy: 0 }, 1100);
    if (view === 'elev') r.tweenTo({ yaw: 0, pitch: 0.03, dist: b.dist * 5, scale: b.scale * 1.05, oy: 0.12 }, 1100);
  }

  function fillSheet(i, first) {
    cur = (i + PROJECTS.length) % PROJECTS.length;
    const p = PROJECTS[cur];
    const apply = () => {
      $('.sheet__no').textContent = 'A-2' + p.no;
      $('.sheet__title').textContent = p.name;
      $('.sheet__lede').textContent = p.lede;
      $('.sheet__text').textContent = p.text;
      $('.sheet__data').innerHTML = [['Location', p.city], ['Year', p.year], ['Type', p.type], ['Area', p.area], ['Levels', p.floors], ['Status', p.status]]
        .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
      sr.resize();
      sr.setScene(built(cur), { clip: p.clip });
      sr.fit(0.86);
      sr.cam.oy = 0;
      base = { dist: sr.cam.dist, scale: sr.cam.scale };
      sr.cam.yaw = p.cam.yaw - 0.9; sr.cam.pitch = p.cam.pitch;
      sr.tween = null;
      sr.tweenTo({ yaw: p.cam.yaw }, 1400);
      sr.auto = 0.06;
      $$('[data-view]').forEach((b) => b.classList.toggle('is-on', b.dataset.view === 'axo'));
    };
    if (first) apply();
    else { sheet.classList.add('is-swapping'); setTimeout(() => { apply(); sheet.classList.remove('is-swapping'); }, 300); }
  }

  function openSheet(i) {
    clearTimeout(closeTimer);
    lastFocus = document.activeElement;
    sheet.hidden = false;
    body.style.overflow = 'hidden';
    hero.paused = lab.paused = true;
    fillSheet(i, true);
    requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add('is-open')));
    $('.sheet__close').focus({ preventScroll: true });
  }
  function closeSheet() {
    sheet.classList.remove('is-open');
    body.style.overflow = '';
    hero.paused = lab.paused = false;
    closeTimer = setTimeout(() => { sheet.hidden = true; }, 900);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  $('.sheet__close').addEventListener('click', closeSheet);
  $$('.sheet__nav [data-step]').forEach((b) => b.addEventListener('click', () => fillSheet(cur + +b.dataset.step)));
  $$('[data-view]').forEach((b) => b.addEventListener('click', () => {
    $$('[data-view]').forEach((x) => x.classList.toggle('is-on', x === b));
    setView(sr, b.dataset.view, base, PROJECTS[cur].cam);
  }));
  const sheetSun = $('#sheetSun');
  sheetSun.addEventListener('input', () => { sr.time = +sheetSun.value; $('.sheet__time').textContent = fmtTime(sr.time); });
  document.addEventListener('keydown', (e) => {
    if (sheet.hidden || !sheet.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeSheet();
    if (e.key === 'ArrowRight' && e.target.type !== 'range') fillSheet(cur + 1);
    if (e.key === 'ArrowLeft' && e.target.type !== 'range') fillSheet(cur - 1);
    if (e.key === 'Tab') {
      const f = $$('button, input, a[href]', sheet).filter((x) => x.offsetParent !== null);
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* ---------- massing lab ---------- */
  const labCv = $('.lab__canvas');
  const lab = new Renderer(labCv, {
    cam: { yaw: 0.7, pitch: 0.42, dist: 520, scale: 0.6, ty: 40 },
    grid: 0, auto: 0.08, edge: 'rgba(10,10,9,.5)'
  });
  orbit(lab, labCv);
  const labClip = rect(0, 0, 76, 76);
  const labContext = [
    box(0, 0, 76, 76, -2.5, 0, 'plinth', { ground: true }),
    box(0, 0, 44, 44, 0, 0.02, 'paving', { ground: true }),
    box(-28, 27, 14, 12, 0, 9, 'white'), box(29, -26, 12, 16, 0, 14, 'white'), box(28, 28, 10, 10, 0, 6, 'white'),
    box(-29, -27, 12, 12, 0, 11, 'white'),
    tree(-12, 30, 7, 2.4), tree(4, 31, 6, 2), tree(31, 6, 7, 2.6), tree(-31, 4, 6, 2.2), tree(-30, -10, 8, 2.8)
  ];
  const DEF = { shape: 'square', floors: 28, size: 12, twist: 45, taper: 0.8, shift: 0, curve: false, mat: 'glass', sun: 15.5 };
  let st = Object.assign({}, DEF), labView = 'axo', labBase = { dist: 520, scale: 0.6 };
  const form = $('.lab__controls');
  const stats = {}; $$('[data-stat]').forEach((el) => { stats[el.dataset.stat] = { el, v: 0 }; });

  function countTo(s, to, dec = 0) {
    const from = s.v, t0 = performance.now(); s.v = to;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / 500), v = lerp(from, to, ease(t));
      s.el.textContent = v.toLocaleString('en-GB', { minimumFractionDigits: dec, maximumFractionDigits: dec });
      if (t < 1 && s.v === to) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  let labQueued = false;
  function labBuild(frame) {
    const t = tower(st);
    lab.setScene([labContext, t], { clip: labClip });
    lab.time = st.sun;
    const H = t.height, span = Math.max(H * 1.25, 96);
    labBase = { dist: span * 4.2, scale: 74 / span, oy: isMobile() ? 0.04 : 0.02 };
    if (frame) {
      setView(lab, labView, labBase, { yaw: lab.cam.yaw, pitch: labView === 'axo' ? lab.cam.pitch : 0.42 });
      lab.tween.from.ty = lab.cam.ty;
      lab.tween.to.ty = labView === 'plan' ? 0 : H * (labView === 'elev' ? 0.5 : 0.36);
      lab.tween.ms = 500;
    }
    countTo(stats.height, H, 1);
    countTo(stats.gfa, Math.round(t.gfa / 10) * 10);
    countTo(stats.plate, Math.round(t.gfa / st.floors));
    countTo(stats.carbon, Math.round((t.gfa * FINISH[st.mat].carbon) / 1000));
    return H;
  }
  function queueLab() {
    if (labQueued) return;
    labQueued = true;
    requestAnimationFrame(() => { labQueued = false; labBuild(true); });
  }
  const outs = {
    floors: (v) => v, size: (v) => v + ' m', twist: (v) => v + '°', taper: (v) => (+v).toFixed(2), shift: (v) => v + ' m', sun: (v) => fmtTime(+v)
  };
  function syncForm() {
    for (const k in outs) {
      const inp = form.elements[k];
      inp.value = st[k]; fillRange(inp);
      $(`[data-out="${k}"]`, form).textContent = outs[k](st[k]);
    }
    form.elements.curve.checked = st.curve;
    $$('[data-control]', form).forEach((g) => $$('button', g).forEach((b) => b.classList.toggle('is-on', b.dataset.v === st[g.dataset.control])));
  }
  form.addEventListener('input', (e) => {
    const t = e.target;
    if (t.name === 'curve') st.curve = t.checked;
    else if (t.name in outs) {
      st[t.name] = +t.value;
      $(`[data-out="${t.name}"]`, form).textContent = outs[t.name](t.value);
      if (t.name === 'sun') { lab.time = st.sun; return; }
    }
    queueLab();
  });
  $$('[data-control]', form).forEach((g) => g.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    st[g.dataset.control] = b.dataset.v;
    $$('button', g).forEach((x) => x.classList.toggle('is-on', x === b));
    queueLab();
  }));
  $('[data-lab="random"]').addEventListener('click', () => {
    const R = Math.random, pick = (a) => a[Math.floor(R() * a.length)];
    st = Object.assign(st, {
      shape: pick(['square', 'triangle', 'hex', 'round']), floors: 10 + Math.floor(R() * 50), size: 8 + Math.round(R() * 20) / 2,
      twist: Math.round(R() * 150), taper: +(0.5 + R() * 0.8).toFixed(2), shift: R() < 0.3 ? +(R() * 4).toFixed(1) : 0,
      curve: R() < 0.35, mat: pick(['glass', 'concrete', 'timber', 'terracotta'])
    });
    syncForm(); queueLab();
  });
  $('[data-lab="reset"]').addEventListener('click', () => { st = Object.assign({}, DEF); syncForm(); queueLab(); });
  $('[data-lab="save"]').addEventListener('click', () => {
    const src = lab.cv, out = document.createElement('canvas');
    out.width = src.width; out.height = src.height;
    const c = out.getContext('2d'), d = lab.dpr;
    const g = c.createRadialGradient(out.width / 2, out.height * 0.4, 0, out.width / 2, out.height * 0.4, out.width * 0.7);
    g.addColorStop(0, '#24221e'); g.addColorStop(1, '#121210');
    c.fillStyle = g; c.fillRect(0, 0, out.width, out.height);
    c.drawImage(src, 0, 0);
    c.fillStyle = '#ebe7df'; c.font = `500 ${12 * d}px Poppins`;
    c.fillText(`STRATA MASSING LAB  ·  ${st.floors} FLOORS  ·  ${stats.height.el.textContent} M  ·  ${st.mat.toUpperCase()}`, 20 * d, 28 * d);
    out.toBlob((blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `strata-tower-${st.floors}f.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
  });
  $$('[data-lab-view]').forEach((b) => b.addEventListener('click', () => {
    $$('[data-lab-view]').forEach((x) => x.classList.toggle('is-on', x === b));
    labView = b.dataset.labView;
    setView(lab, labView, labBase, { yaw: 0.7, pitch: 0.42 });
    const H = tower(st).height;
    lab.tween.from.ty = lab.cam.ty;
    lab.tween.to.ty = labView === 'plan' ? 0 : H * (labView === 'elev' ? 0.5 : 0.36);
  }));
  syncForm();
  lab.cam.ty = labBuild(false) * 0.36;
  lab.cam.scale = labBase.scale; lab.cam.dist = labBase.dist; lab.cam.oy = labBase.oy;

  /* ---------- process: the drawing builds as you scroll ---------- */
  const proc = $('.process'), drawing = $('.drawing');
  const groups = [1, 2, 3, 4].map((k) => $$(`.st${k} [pathLength]`, drawing));
  const steps = $$('.process__steps li'), bar = $('.process__bar');
  function procUpdate() {
    const r = proc.getBoundingClientRect(), total = r.height - innerHeight;
    if (r.top > innerHeight || r.bottom < 0) return;
    const p = clamp(-r.top / total, 0, 1), s = p * 5.2;
    groups.forEach((g, k) => {
      const local = clamp(s - k, 0, 1), m = g.length;
      g.forEach((el, j) => el.style.setProperty('--o', (1 - clamp(local * 1.7 - (j / m) * 0.7, 0, 1)).toFixed(3)));
    });
    drawing.style.setProperty('--f', clamp(s - 4, 0, 1).toFixed(3));
    drawing.style.setProperty('--l', clamp((s - 3.4) * 2, 0, 1).toFixed(3));
    drawing.classList.toggle('is-built', s > 4.3);
    const idx = Math.min(4, Math.floor(s));
    steps.forEach((li, i) => { li.classList.toggle('is-on', i === idx); li.classList.toggle('is-done', i < idx); });
    bar.style.setProperty('--p', p.toFixed(3));
  }

  /* ---------- plan ---------- */
  const ROOMS = {
    living:  { name: 'Living', area: '73.3 m²', light: '7.5 h', pct: 82, floor: 'Lime plaster', note: 'A full-width sliding wall opens the living room to the courtyard. Low north windows give even light for reading.' },
    kitchen: { name: 'Kitchen & dining', area: '48.9 m²', light: '6 h', pct: 66, floor: 'Kota stone', note: 'One long stone counter faces the table. The round table seats eight and sits under a skylight.' },
    master:  { name: 'Bedroom 1', area: '53.8 m²', light: '4.5 h', pct: 50, floor: 'Teak boards', note: 'Morning light from the north-east and a deep window seat. The wardrobe wall doubles as acoustic mass.' },
    court:   { name: 'Courtyard', area: '73.3 m²', light: '10 h', pct: 100, floor: 'Laterite paving', note: 'Open to the sky. The plunge pool cools the air before it crosses into the living room.' },
    study:   { name: 'Study', area: '34.2 m²', light: '5 h', pct: 56, floor: 'Teak boards', note: 'A quiet room with one low south window, sized for a drawing table and a wall of books.' },
    bath:    { name: 'Bath', area: '13.3 m²', light: '3 h', pct: 34, floor: 'Tadelakt', note: 'Seamless lime plaster, a sunken tub and a light well above the shower.' },
    utility: { name: 'Utility', area: '11.1 m²', light: '2 h', pct: 22, floor: 'Kota stone', note: 'Laundry, water filtration and the solar inverter, reachable without passing a bedroom.' },
    guest:   { name: 'Bedroom 2', area: '44.0 m²', light: '5.5 h', pct: 62, floor: 'Teak boards', note: 'Full-height east glazing behind timber screens. Guests wake to filtered, moving light.' }
  };
  const card = $('.roomcard');
  const roomEls = $$('.room');
  function showRoom(id) {
    const r = ROOMS[id]; if (!r) return;
    roomEls.forEach((el) => el.classList.toggle('is-on', el.dataset.room === id));
    $('.roomcard__name', card).textContent = r.name;
    $('[data-r="area"]', card).textContent = r.area;
    $('[data-r="light"]', card).textContent = r.light + ' direct sun';
    $('[data-r="floor"]', card).textContent = r.floor;
    $('[data-r="note"]', card).textContent = r.note;
    card.style.setProperty('--m', r.pct + '%');
    card.classList.remove('is-swap'); void card.offsetWidth; card.classList.add('is-swap');
  }
  roomEls.forEach((el) => {
    el.setAttribute('tabindex', '0');
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', ROOMS[el.dataset.room].name);
    el.addEventListener('pointerenter', () => showRoom(el.dataset.room));
    el.addEventListener('click', () => showRoom(el.dataset.room));
    el.addEventListener('focus', () => showRoom(el.dataset.room));
  });
  $$('[data-layer]').forEach((inp) => {
    const layer = $(`.layer--${inp.dataset.layer}`);
    const sync = () => layer.classList.toggle('is-off', !inp.checked);
    inp.addEventListener('change', sync); sync();
  });

  /* ---------- material samples: tilt + glare ---------- */
  $$('[data-tilt]').forEach((el) => {
    const face = $('.swatch__face', el);
    el.addEventListener('pointermove', (e) => {
      const r = face.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      face.style.setProperty('--ry', ((x - 0.5) * 18).toFixed(2) + 'deg');
      face.style.setProperty('--rx', (-(y - 0.5) * 18).toFixed(2) + 'deg');
      face.style.setProperty('--gx', x * 100 + '%');
      face.style.setProperty('--gy', y * 100 + '%');
    });
    el.addEventListener('pointerleave', () => { face.style.setProperty('--rx', '0deg'); face.style.setProperty('--ry', '0deg'); });
  });

  /* ---------- counters ---------- */
  const cio = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    cio.unobserve(e.target);
    const to = +e.target.dataset.count, t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / 1800);
      e.target.textContent = Math.round(to * (1 - Math.pow(1 - t, 4)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }), { threshold: 0.5 });
  $$('[data-count]').forEach((el) => cio.observe(el));

  /* only one principle open at a time */
  $$('.rule').forEach((d) => d.addEventListener('toggle', () => {
    if (d.open) $$('.rule').forEach((o) => { if (o !== d) o.open = false; });
  }));

  /* contact headline */
  const ct = $('.contact__title');
  new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { ct.classList.add('is-in'); o.disconnect(); } }), { threshold: 0.3 }).observe(ct);

  /* ---------- magnetic buttons ---------- */
  if (fine && !reduced) $$('[data-magnetic]').forEach((el) => {
    el.style.transition = (getComputedStyle(el).transition ? getComputedStyle(el).transition + ', ' : '') + 'translate .5s cubic-bezier(.22,.8,.18,1)';
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      el.style.translate = `${dx * 0.28}px ${dy * 0.36}px`;
    });
    el.addEventListener('pointerleave', () => { el.style.translate = '0 0'; });
  });

  /* ---------- nav + sheet index ---------- */
  const nav = $('.nav'), menuBtn = $('.nav__menu'), menu = $('.menu');
  const darkEls = [$('.lab'), $('.contact')];
  let lastY = scrollY;
  function navUpdate() {
    const y = scrollY;
    nav.classList.toggle('is-solid', y > 40);
    const menuOpen = menu.classList.contains('is-open');
    nav.classList.toggle('is-hidden', !menuOpen && y > innerHeight && y > lastY + 2);
    if (y < lastY - 2 || y < innerHeight) nav.classList.remove('is-hidden');
    lastY = y;
    const dark = menuOpen || darkEls.some((el) => { const r = el.getBoundingClientRect(); return r.top <= 36 && r.bottom > 36; });
    nav.classList.toggle('is-dark', dark);
  }
  menuBtn.addEventListener('click', () => {
    const open = !menu.classList.contains('is-open');
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    menuBtn.setAttribute('aria-expanded', String(open));
    body.style.overflow = open ? 'hidden' : '';
    navUpdate();
  });
  $$('a', menu).forEach((a) => a.addEventListener('click', () => { if (menu.classList.contains('is-open')) menuBtn.click(); }));

  const sheetLinks = $$('.sheets a'), navLinks = $$('.nav__links a');
  const secIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const id = e.target.dataset.section;
    sheetLinks.forEach((a) => a.classList.toggle('is-active', a.dataset.sheet === id));
    navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  $$('[data-section]').forEach((sec) => secIO.observe(sec));

  /* ---------- scroll loop ---------- */
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const hp = clamp(scrollY / innerHeight, 0, 1);
      if (hp < 1 || lastTwist !== 90) heroScene(hp * 90);
      maniUpdate(); procUpdate(); navUpdate();
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { heroLayout(); onScroll(); });

  observeReveals();
  onScroll();
})();
