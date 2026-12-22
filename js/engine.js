/* STRATA — a tiny 3D massing renderer.
   Canvas 2D, painter's algorithm, sun-driven shading and ground shadows.
   No dependencies. Exposes window.Massing. */
(function (global) {
  'use strict';

  /* ---------- vector helpers ---------- */
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* ---------- materials (base RGB) ---------- */
  const MATS = {
    concrete:   [200, 195, 186],
    slab:       [230, 226, 218],
    white:      [236, 233, 226],
    plinth:     [222, 217, 207],
    glass:      [92, 108, 118],
    glassWarm:  [128, 120, 106],
    timber:     [176, 128, 86],
    charred:    [66, 60, 54],
    terracotta: [190, 98, 64],
    dark:       [78, 72, 66],
    water:      [150, 176, 182],
    lawn:       [176, 182, 150],
    paving:     [212, 206, 194],
    leaf:       [138, 150, 110],
    leafDark:   [100, 118, 90],
    accent:     [192, 83, 43],
    brass:      [180, 150, 96]
  };

  /* ---------- geometry ---------- */
  function part(v, f, o = {}) {
    const n = v.length;
    const c = [0, 0, 0];
    for (const p of v) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; }
    c[0] /= n; c[1] /= n; c[2] /= n;
    for (const face of f) {
      const idx = face.i;
      let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0;
      for (let k = 0; k < idx.length; k++) {
        const a = v[idx[k]], b = v[idx[(k + 1) % idx.length]];
        nx += (a[1] - b[1]) * (a[2] + b[2]);
        ny += (a[2] - b[2]) * (a[0] + b[0]);
        nz += (a[0] - b[0]) * (a[1] + b[1]);
        cx += a[0]; cy += a[1]; cz += a[2];
      }
      let nn = norm([nx, ny, nz]);
      const fc = [cx / idx.length, cy / idx.length, cz / idx.length];
      if (dot(nn, sub(fc, c)) < 0) nn = [-nn[0], -nn[1], -nn[2]];
      face.n = nn; face.c = fc;
    }
    return { v, f, c, shadow: o.shadow !== false && !o.ground, ground: !!o.ground };
  }

  function prism(poly, y0, y1, m, o = {}) {
    const n = poly.length, v = [], f = [];
    for (const p of poly) v.push([p[0], y0, p[1]]);
    for (const p of poly) v.push([p[0], y1, p[1]]);
    for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; f.push({ i: [k, k2, n + k2, n + k], m }); }
    f.push({ i: poly.map((_, k) => n + k), m: o.top || m });
    if (y0 > 0.01) f.push({ i: poly.map((_, k) => k), m: o.bottom || m });
    return part(v, f, o);
  }

  function ngon(n, r, rot = 0, cx = 0, cz = 0) {
    const out = [];
    for (let k = 0; k < n; k++) { const a = rot + (k / n) * Math.PI * 2; out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
    return out;
  }

  function rect(cx, cz, w, d, rot = 0) {
    const c = Math.cos(rot), s = Math.sin(rot);
    return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, z]) => [cx + x * c - z * s, cz + x * s + z * c]);
  }

  function box(cx, cz, w, d, y0, y1, m, o = {}) { return prism(rect(cx, cz, w, d, o.rot || 0), y0, y1, m, o); }

  function transformPoly(poly, a, s = 1, dx = 0, dz = 0) {
    const c = Math.cos(a), si = Math.sin(a);
    return poly.map(([x, z]) => [dx + (x * c - z * si) * s, dz + (x * si + z * c) * s]);
  }

  /* bipyramid crown on a stick: reads as a model-shop tree */
  function tree(cx, cz, h = 8, r = 2.6, m = 'leaf', y0 = 0) {
    const seg = 7, mid = y0 + h * 0.58, v = ngon(seg, r, cx * 0.3, cx, cz).map((p) => [p[0], mid, p[1]]);
    v.push([cx, y0 + h, cz]); v.push([cx, y0 + h * 0.22, cz]);
    const f = [];
    for (let k = 0; k < seg; k++) { f.push({ i: [k, (k + 1) % seg, seg], m }); f.push({ i: [(k + 1) % seg, k, seg + 1], m }); }
    return [box(cx, cz, 0.45, 0.45, y0, y0 + h * 0.3, 'dark', { shadow: false }), part(v, f)];
  }

  function pine(cx, cz, h = 12, r = 2.2, y0 = 0) {
    const seg = 6, v = ngon(seg, r, 0.4, cx, cz).map((p) => [p[0], y0 + h * 0.18, p[1]]);
    v.push([cx, y0 + h, cz]);
    const f = [];
    for (let k = 0; k < seg; k++) f.push({ i: [k, (k + 1) % seg, seg], m: 'leafDark' });
    f.push({ i: [...Array(seg).keys()], m: 'leafDark' });
    return [box(cx, cz, 0.4, 0.4, y0, y0 + h * 0.2, 'dark', { shadow: false }), part(v, f)];
  }

  /* gabled longhouse, ridge along local x */
  function gable(cx, cz, w, d, h, ridge, rot, wall, roof) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const T = (x, y, z) => [cx + x * c - z * s, y, cz + x * s + z * c];
    const hw = w / 2, hd = d / 2;
    const v = [T(-hw, 0, -hd), T(hw, 0, -hd), T(hw, 0, hd), T(-hw, 0, hd),
      T(-hw, h, -hd), T(hw, h, -hd), T(hw, h, hd), T(-hw, h, hd), T(-hw, ridge, 0), T(hw, ridge, 0)];
    const f = [
      { i: [0, 1, 5, 4], m: wall }, { i: [3, 2, 6, 7], m: wall },
      { i: [0, 3, 7, 8, 4], m: wall }, { i: [1, 2, 6, 9, 5], m: wall },
      { i: [4, 5, 9, 8], m: roof }, { i: [7, 6, 9, 8], m: roof }
    ];
    return part(v, f);
  }

  /* monotone chain convex hull (2D) */
  function hull(pts) {
    pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    up.pop(); lo.pop();
    return lo.concat(up);
  }

  /* ---------- sun ---------- */
  function sunAt(time) {
    const t = clamp((time - 6) / 13, 0, 1);
    const a = t * Math.PI;                                    // 0 = east, PI/2 = south (behind), PI = west
    const el = Math.max(0.1, 1.2 * Math.sin(Math.PI * t));    // radians
    const ce = Math.cos(el);
    const L = norm([Math.cos(a) * ce, Math.sin(el), -Math.sin(a) * ce]);
    const warm = 1 - smooth(0.12, 0.75, el);
    const col = [1, lerp(0.95, 0.7, warm), lerp(0.9, 0.5, warm)];
    return {
      L, col, el, warm,
      bearing: Math.round(90 + t * 180),
      altitude: Math.round((el * 180) / Math.PI),
      shadowA: 0.1 + 0.11 * smooth(0.1, 0.7, el)
    };
  }

  /* ---------- renderer ---------- */
  const all = new Set();

  class Renderer {
    constructor(canvas, o = {}) {
      this.cv = canvas;
      this.ctx = canvas.getContext('2d');
      this.cam = Object.assign({ yaw: 0.7, pitch: 0.45, dist: 300, scale: 0.6, tx: 0, ty: 20, tz: 0, ox: 0, oy: 0 }, o.cam || {});
      this.time = o.time ?? 15.5;
      this.parts = [];
      this.grid = o.grid ?? 120;
      this.gridStep = o.gridStep ?? 10;
      this.gridRGB = o.gridRGB || '22,21,19';
      this.gridAlpha = o.gridAlpha ?? 0.16;
      this.edge = o.edge || 'rgba(22,21,19,.42)';
      this.lineW = o.lineW ?? 0.6;
      this.clip = null;
      this.auto = o.auto ?? 0.05;          // radians per second when idle
      this.minPitch = o.minPitch ?? 0.06;
      this.maxPitch = o.maxPitch ?? 1.52;
      this.interact = -1e9;
      this.vx = 0; this.vy = 0;
      this.tween = null;
      this.visible = false;
      this.alwaysOn = !!o.alwaysOn;
      this.onFrame = o.onFrame || null;
      this.reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.resize();
      if ('ResizeObserver' in global) new ResizeObserver(() => this.resize()).observe(canvas);
      if ('IntersectionObserver' in global) {
        new IntersectionObserver((es) => { for (const e of es) this.visible = e.isIntersecting; }, { rootMargin: '80px' }).observe(canvas);
      } else this.visible = true;
      all.add(this);
      start();
    }

    resize() {
      const r = this.cv.getBoundingClientRect();
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.w = Math.max(1, r.width); this.h = Math.max(1, r.height); this.dpr = dpr;
      this.cv.width = Math.round(this.w * dpr); this.cv.height = Math.round(this.h * dpr);
    }

    setScene(parts, o = {}) {
      this.parts = parts.flat(3);
      if (o.clip !== undefined) this.clip = o.clip;
    }

    /* frame the scene's bounding box */
    fit(fill = 0.78) {
      let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity, maxy = 0;
      for (const p of this.parts) for (const v of p.v) {
        if (v[0] < minx) minx = v[0]; if (v[0] > maxx) maxx = v[0];
        if (v[2] < minz) minz = v[2]; if (v[2] > maxz) maxz = v[2];
        if (v[1] > maxy) maxy = v[1];
      }
      const span = Math.max(Math.hypot(maxx - minx, maxz - minz) * 0.9, maxy * 1.4);
      this.cam.tx = (minx + maxx) / 2; this.cam.tz = (minz + maxz) / 2; this.cam.ty = maxy * (maxy > 40 ? 0.42 : 0.32);
      this.cam.scale = (fill * 100) / span;
      this.cam.dist = span * 3.2;
      return this;
    }

    tweenTo(to, ms = 900) {
      const from = {}, TAU = Math.PI * 2;
      to = Object.assign({}, to);
      if ('yaw' in to) {
        this.cam.yaw = ((this.cam.yaw % TAU) + TAU * 1.5) % TAU - Math.PI;
        const d = ((((to.yaw - this.cam.yaw) % TAU) + TAU * 1.5) % TAU) - Math.PI;
        to.yaw = this.cam.yaw + d;
      }
      for (const k in to) from[k] = this.cam[k];
      this.tween = { from, to, t0: performance.now(), ms };
      this.interact = performance.now();
    }

    sun() { return sunAt(this.time); }

    _setup() {
      const c = this.cam, cp = Math.cos(c.pitch);
      const tgt = [c.tx, c.ty, c.tz];
      const pos = [tgt[0] + c.dist * cp * Math.sin(c.yaw), tgt[1] + c.dist * Math.sin(c.pitch), tgt[2] + c.dist * cp * Math.cos(c.yaw)];
      const f = norm(sub(tgt, pos));
      const r = norm(cross(f, [0, 1, 0]));
      const u = cross(r, f);
      this._p = pos; this._f = f; this._r = r; this._u = u;
      this._foc = (c.scale * Math.min(this.w, this.h)) / 100 * c.dist;
      this._cx = this.w / 2 + c.ox * this.w;
      this._cy = this.h / 2 + c.oy * this.h;
    }

    proj(p) {
      const dx = p[0] - this._p[0], dy = p[1] - this._p[1], dz = p[2] - this._p[2];
      const f = this._f, r = this._r, u = this._u;
      const z = dx * f[0] + dy * f[1] + dz * f[2];
      if (z < 1) return null;
      const k = this._foc / z;
      return [this._cx + (dx * r[0] + dy * r[1] + dz * r[2]) * k, this._cy - (dx * u[0] + dy * u[1] + dz * u[2]) * k, z];
    }

    _line(a, b) {
      let pa = this.proj(a), pb = this.proj(b);
      if (!pa && !pb) return;
      if (!pa || !pb) {
        // clip against near plane by bisection (cheap and good enough for grid lines)
        let lo = pa ? a : b, hi = pa ? b : a;
        for (let i = 0; i < 12; i++) {
          const m = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
          if (this.proj(m)) lo = m; else hi = m;
        }
        if (pa) pb = this.proj(lo); else pa = this.proj(lo);
      }
      this.ctx.moveTo(pa[0], pa[1]); this.ctx.lineTo(pb[0], pb[1]);
    }

    _shade(m, n, S) {
      const c = MATS[m] || MATS.concrete;
      const lam = Math.max(0, dot(n, S.L));
      const sky = 0.5 + 0.5 * n[1];
      const amb = 0.5 + 0.17 * sky;
      const out = [0, 0, 0];
      for (let i = 0; i < 3; i++) out[i] = Math.min(255, c[i] * amb + c[i] * S.col[i] * lam * 0.52);
      return `rgb(${out[0] | 0},${out[1] | 0},${out[2] | 0})`;
    }

    _drawFaces(list) {
      const ctx = this.ctx;
      // whole objects back-to-front; faces of one convex object never overlap each other
      list.sort((a, b) => b.pd - a.pd || b.d - a.d);
      for (const it of list) {
        const p = it.p;
        ctx.beginPath();
        ctx.moveTo(p[0][0], p[0][1]);
        for (let k = 1; k < p.length; k++) ctx.lineTo(p[k][0], p[k][1]);
        ctx.closePath();
        ctx.fillStyle = it.c;
        ctx.fill();
        ctx.stroke();
      }
    }

    _collect(parts, S) {
      const P = this._p, list = [];
      for (const pt of parts) {
        const sv = pt.v.map((v) => this.proj(v));
        const px = P[0] - pt.c[0], py = P[1] - pt.c[1], pz = P[2] - pt.c[2], pd = px * px + py * py + pz * pz;
        for (const f of pt.f) {
          const vx = P[0] - f.c[0], vy = P[1] - f.c[1], vz = P[2] - f.c[2];
          if (f.n[0] * vx + f.n[1] * vy + f.n[2] * vz <= 0) continue;
          const pts = [];
          let ok = true;
          for (const j of f.i) { const q = sv[j]; if (!q) { ok = false; break; } pts.push(q); }
          if (!ok) continue;
          list.push({ pd, d: vx * vx + vy * vy + vz * vz, p: pts, c: this._shade(f.m, f.n, S) });
        }
      }
      return list;
    }

    render() {
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.w, this.h);
      this._setup();
      const S = this.sun();

      /* site grid, fading out from the model */
      if (this.grid) {
        const o = this.proj([this.cam.tx, 0, this.cam.tz]) || [this._cx, this._cy];
        const g = ctx.createRadialGradient(o[0], o[1], 0, o[0], o[1], Math.max(this.w, this.h) * 0.62);
        g.addColorStop(0, `rgba(${this.gridRGB},${this.gridAlpha})`);
        g.addColorStop(1, `rgba(${this.gridRGB},0)`);
        ctx.strokeStyle = g; ctx.lineWidth = 0.6; ctx.beginPath();
        const G = this.grid, st = this.gridStep, cx = Math.round(this.cam.tx / st) * st, cz = Math.round(this.cam.tz / st) * st;
        for (let x = -G; x <= G + 0.01; x += st) {
          this._line([cx + x, 0, cz - G], [cx + x, 0, cz + G]);
          this._line([cx - G, 0, cz + x], [cx + G, 0, cz + x]);
        }
        ctx.stroke();
      }

      ctx.lineJoin = 'round';
      ctx.lineWidth = this.lineW;
      ctx.strokeStyle = this.edge;

      const ground = [], solid = [];
      for (const p of this.parts) (p.ground ? ground : solid).push(p);
      if (ground.length) this._drawFaces(this._collect(ground, S));

      /* shadows: one nonzero path = union of every part's projected hull */
      if (S.L[1] > 0.05) {
        ctx.save();
        if (this.clip) {
          ctx.beginPath();
          this.clip.forEach((q, i) => { const s = this.proj([q[0], 0, q[1]]); if (s) ctx[i ? 'lineTo' : 'moveTo'](s[0], s[1]); });
          ctx.closePath(); ctx.clip();
        }
        ctx.beginPath();
        const kx = S.L[0] / S.L[1], kz = S.L[2] / S.L[1];
        for (const p of solid) {
          if (!p.shadow) continue;
          const h = hull(p.v.map((v) => [v[0] - kx * v[1], v[2] - kz * v[1]]));
          const sp = [];
          for (const q of h) { const s = this.proj([q[0], 0, q[1]]); if (!s) { sp.length = 0; break; } sp.push(s); }
          if (sp.length < 3) continue;
          ctx.moveTo(sp[0][0], sp[0][1]);
          for (let k = 1; k < sp.length; k++) ctx.lineTo(sp[k][0], sp[k][1]);
          ctx.closePath();
        }
        ctx.fillStyle = `rgba(${Math.round(lerp(38, 70, S.warm))},${Math.round(lerp(34, 40, S.warm))},${Math.round(lerp(40, 52, S.warm))},${S.shadowA})`;
        ctx.fill('nonzero');
        ctx.restore();
      }

      this._drawFaces(this._collect(solid, S));
      if (this.onFrame) this.onFrame(this, S);
    }

    tick(dt, now) {
      const c = this.cam;
      if (this.tween) {
        const tw = this.tween, t = clamp((now - tw.t0) / tw.ms, 0, 1), e = ease(t);
        for (const k in tw.to) c[k] = lerp(tw.from[k], tw.to[k], e);
        if (t >= 1) this.tween = null;
        this.interact = now;
      } else if (!this.dragging) {
        if (Math.abs(this.vx) > 0.01 || Math.abs(this.vy) > 0.01) {
          c.yaw -= this.vx * 0.006; c.pitch = clamp(c.pitch + this.vy * 0.004, this.minPitch, this.maxPitch);
          this.vx *= 0.92; this.vy *= 0.92;
        } else if (this.auto && !this.reduced && now - this.interact > 2600) {
          c.yaw += this.auto * dt;
        }
      }
      if ((this.visible || this.alwaysOn) && !this.paused) this.render();
    }
  }

  /* pointer orbit (drag horizontally to spin, vertically to tilt) */
  function orbit(r, el) {
    let lx = 0, ly = 0;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      r.dragging = true; lx = e.clientX; ly = e.clientY; r.vx = r.vy = 0; r.tween = null;
      el.setPointerCapture(e.pointerId); el.classList.add('is-dragging');
      r.interact = performance.now();
    });
    el.addEventListener('pointermove', (e) => {
      if (!r.dragging) return;
      const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
      r.vx = dx; r.vy = dy;
      r.cam.yaw -= dx * 0.006;
      r.cam.pitch = clamp(r.cam.pitch + dy * 0.004, r.minPitch, r.maxPitch);
      r.interact = performance.now();
    });
    const up = () => { r.dragging = false; el.classList.remove('is-dragging'); r.interact = performance.now(); };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  /* one shared animation loop */
  let running = false, last = 0;
  function start() {
    if (running) return;
    running = true;
    const loop = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      for (const r of all) r.tick(dt, now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  global.Massing = { Renderer, orbit, sunAt, MATS, prism, box, rect, ngon, transformPoly, tree, pine, gable, part, clamp, lerp, smooth, ease };
})(window);
