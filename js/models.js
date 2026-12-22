/* STRATA — massing models for the hero, the project index and the lab. */
(function (global) {
  'use strict';
  const M = global.Massing;
  const { prism, box, rect, ngon, transformPoly, tree, pine, gable } = M;

  /* deterministic randomness so the city looks the same on every visit */
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const FINISH = {
    glass:      { glaze: 'glass', slab: 'slab', carbon: 520 },
    concrete:   { glaze: 'glassWarm', slab: 'concrete', carbon: 450 },
    timber:     { glaze: 'glass', slab: 'timber', carbon: 240 },
    terracotta: { glaze: 'glassWarm', slab: 'terracotta', carbon: 380 }
  };

  function footprint(shape, r) {
    switch (shape) {
      case 'triangle': return ngon(3, r * 1.3, -Math.PI / 2);
      case 'hex': return ngon(6, r * 1.06);
      case 'round': return ngon(22, r);
      default: return ngon(4, r * 1.3, Math.PI / 4);
    }
  }

  function polyArea(p) {
    let a = 0;
    for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }
    return Math.abs(a) / 2;
  }

  /* stacked floor plates: inset glazing band + projecting slab */
  function tower(o) {
    const parts = [], n = Math.max(1, Math.round(o.floors)), fh = o.fh || 3.6, F = FINISH[o.mat] || FINISH.glass;
    const base = footprint(o.shape || 'square', o.size || 12);
    const y0 = o.y0 || 0, slabT = 0.6;
    let gfa = 0;
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0;
      const taper = o.taper ?? 1;
      const s = o.curve ? 1 + (taper - 1) * Math.sin(t * Math.PI) : 1 + (taper - 1) * t;
      const a = (o.rot || 0) + ((o.twist || 0) * Math.PI / 180) * t;
      const dx = (o.x || 0) + (o.shift || 0) * Math.sin(i * 1.7);
      const dz = (o.z || 0) + (o.shift || 0) * Math.cos(i * 1.1);
      const y = y0 + i * fh;
      const plate = transformPoly(base, a, s, dx, dz);
      parts.push(prism(transformPoly(base, a, s * 0.92, dx, dz), y, y + fh - slabT, F.glaze, { shadow: false }));
      parts.push(prism(plate, y + fh - slabT, y + fh, F.slab));
      gfa += polyArea(plate) * 0.92 * 0.92;
    }
    const top = y0 + n * fh;
    if (o.crown) parts.push(prism(transformPoly(base, (o.rot || 0) + ((o.twist || 0) * Math.PI / 180), (1 + ((o.taper ?? 1) - 1) * (o.curve ? 0 : 1)) * 0.5, o.x || 0, o.z || 0), top, top + fh * 1.4, o.crown));
    parts.gfa = gfa; parts.height = top;
    parts.plate = polyArea(base);
    return parts;
  }

  /* a rectangular block made of floors */
  function block(cx, cz, w, d, floors, mat = 'concrete', o = {}) {
    const out = [], fh = o.fh || 3.2, F = FINISH[mat];
    for (let i = 0; i < floors; i++) {
      const y = i * fh;
      out.push(prism(rect(cx, cz, w * 0.94, d * 0.94, o.rot || 0), y, y + fh - 0.55, F.glaze, { shadow: false }));
      out.push(prism(rect(cx, cz, w, d, o.rot || 0), y + fh - 0.55, y + fh, F.slab));
    }
    return out;
  }

  /* the white card city around the hero tower */
  let cityCache = null;
  function city() {
    if (cityCache) return cityCache;
    const r = rng(17), parts = [], step = 26;
    for (let gx = -4; gx <= 4; gx++) for (let gz = -4; gz <= 4; gz++) {
      const x = gx * step, z = gz * step, dist = Math.hypot(x, z);
      if (dist > 112 || (Math.abs(gx) <= 1 && Math.abs(gz) <= 1)) continue;
      const roll = r();
      if (roll < 0.14) {           // a small park
        for (let k = 0; k < 3; k++) parts.push(tree(x + (r() - 0.5) * 14, z + (r() - 0.5) * 14, 6 + r() * 4, 2 + r()));
        continue;
      }
      const w = 11 + r() * 9, d = 11 + r() * 9;
      const h = 5 + r() * (dist < 60 ? 34 : 18) * (roll > 0.92 ? 1.8 : 1);
      parts.push(box(x + (r() - 0.5) * 4, z + (r() - 0.5) * 4, w, d, 0, h, 'white'));
      if (r() > 0.55) parts.push(box(x + (r() - 0.5) * 6, z + (r() - 0.5) * 6, w * 0.5, d * 0.5, h, h + 3 + r() * 6, 'white'));
    }
    // street trees around the plaza
    for (let k = -2; k <= 2; k++) {
      parts.push(tree(k * 9, 30, 7, 2.2));
      parts.push(tree(30, k * 9 + 3, 7, 2.2));
    }
    parts.push(box(0, 0, 58, 58, 0, 0.01, 'paving', { ground: true }));
    cityCache = parts;
    return parts;
  }

  function heroTower(twist) {
    return tower({ floors: 36, shape: 'square', size: 10.5, twist: 22 + twist, taper: 0.74, mat: 'glass', crown: 'accent' });
  }

  /* ---------- the six projects ---------- */
  const plinth = (w, d) => [box(0, 0, w, d, -2.2, 0, 'plinth', { ground: true })];
  const plinthClip = (w, d) => rect(0, 0, w, d);

  const PROJECTS = [
    {
      id: 'meridian', no: '01', name: 'Meridian Tower', city: 'Mumbai, IN', type: 'Mixed-use', year: '2026', area: '48,200 m²', status: 'Ongoing',
      floors: '38 + 2 basement',
      lede: 'A tower that turns its shoulder to the monsoon.',
      text: 'Each floor plate rotates 2.2° from the one below, so the facade sheds rain and every apartment gets a corner view of the bay. The podium opens to the street as a covered market, shaded by the tower above it.',
      cam: { yaw: 0.8, pitch: 0.38 },
      build() {
        const t = tower({ floors: 32, shape: 'square', size: 9, twist: 70, taper: 0.82, mat: 'glass', y0: 7.5, crown: 'accent' });
        return [plinth(78, 62), box(0, 0, 42, 30, 0, 7.5, 'concrete'), t,
          tree(-30, 22, 7), tree(-22, 24, 6), tree(28, 22, 7), tree(32, -20, 6.5)];
      },
      clip: plinthClip(78, 62)
    },
    {
      id: 'tidewater', no: '02', name: 'Tidewater Library', city: 'Lisbon, PT', type: 'Cultural', year: '2025', area: '9,400 m²', status: 'Completed',
      floors: '5 terraced levels',
      lede: 'Reading rooms that step down to the river.',
      text: 'Five concrete trays slide back from the water, each roof becoming the next floor\u2019s reading terrace. Deep slabs keep the stacks in shade; the river light comes in low and reflected.',
      cam: { yaw: 0.45, pitch: 0.42 },
      build() {
        const out = [plinth(80, 76), box(0, 25, 80, 24, 0, 0.02, 'water', { ground: true })];
        for (let i = 0; i < 5; i++) {
          const y = i * 5, d = 40 - i * 7, z = -8 - i * 3.5;
          out.push(prism(rect(0, z, 54 - i * 2, d * 0.93), y, y + 4.2, 'glassWarm', { shadow: false }));
          out.push(prism(rect(0, z, 56 - i * 2, d), y + 4.2, y + 5, 'concrete'));
          if (i > 0) out.push(tree(-20 + i * 6, z + d / 2 + 2.4, 4, 1.4, 'leaf', y));
        }
        return out;
      },
      clip: plinthClip(80, 76)
    },
    {
      id: 'kiln', no: '03', name: 'Kiln House', city: 'Goa, IN', type: 'Residential', year: '2024', area: '420 m²', status: 'Completed',
      floors: 'Single storey',
      lede: 'Two long roofs and a courtyard of laterite.',
      text: 'Built from laterite cut two kilometres away, the house is two gabled bars around a courtyard pool. Charred-timber roofs overhang far enough to leave the walls dry through the monsoon.',
      cam: { yaw: 0.9, pitch: 0.5 },
      build() {
        return [plinth(52, 44),
          box(-2, 9, 34, 18, 0, 0.02, 'paving', { ground: true }),
          box(-4, 10, 14, 6, 0, 0.04, 'water', { ground: true }),
          gable(-6, -9, 26, 8.5, 3.4, 7.4, 0, 'terracotta', 'charred'),
          gable(13, 5, 18, 7.5, 3.4, 6.8, Math.PI / 2, 'terracotta', 'charred'),
          box(-12, 19.5, 22, 0.6, 0, 1.6, 'concrete'),
          tree(-18, 6, 8, 3), tree(4, 16, 6, 2.2), tree(-20, -18, 9, 3.2)];
      },
      clip: plinthClip(52, 44)
    },
    {
      id: 'quarry', no: '04', name: 'Quarry Baths', city: 'Bergen, NO', type: 'Wellness', year: '2025', area: '3,100 m²', status: 'Completed',
      floors: '1 level + chimney',
      lede: 'Hot water in the bottom of an old stone pit.',
      text: 'Low concrete rooms sit where the quarry floor was cut, each with one pool and one view. A single blackened chimney marks the sauna and shows people the way down through the pines.',
      cam: { yaw: 0.6, pitch: 0.55 },
      build() {
        return [plinth(70, 60),
          box(-2, 0, 10, 30, 0, 0.03, 'water', { ground: true }),
          box(20, 16, 14, 9, 0, 0.03, 'water', { ground: true }),
          box(-18, -11, 18, 13, 0, 4.5, 'concrete'), box(10, -12, 15, 11, 0, 6, 'concrete'),
          box(-17, 12, 13, 14, 0, 3.6, 'concrete'), box(18, 2, 12, 9, 0, 4.2, 'concrete'),
          box(20, -21, 3.2, 3.2, 0, 22, 'charred'),
          pine(-30, -24, 13), pine(-26, 24, 11), pine(30, 24, 12), pine(-31, 2, 10), pine(29, -6, 14)];
      },
      clip: plinthClip(70, 60)
    },
    {
      id: 'lantern', no: '05', name: 'Lantern Pavilion', city: 'Kyoto, JP', type: 'Pavilion', year: '2023', area: '260 m²', status: 'Temporary',
      floors: '6 stacked frames',
      lede: 'Six timber frames, each turned 27\u00b0.',
      text: 'A summer pavilion of cedar boxes stacked like cut lumber drying in a yard. Each turn opens a new overhang to sit under. It was taken apart in autumn and rebuilt as a school shelter.',
      cam: { yaw: 0.7, pitch: 0.3 },
      build() {
        const out = [plinth(46, 46), box(0, 0, 30, 30, 0, 0.03, 'paving', { ground: true })];
        for (let i = 0; i < 6; i++) out.push(box(0, 0, 17, 5.5, i * 3.1, i * 3.1 + 3.1, 'timber', { rot: i * 0.47 }));
        out.push(tree(-15, 14, 6, 2.4), tree(16, -14, 7, 2.6), tree(15, 15, 5, 2));
        return out;
      },
      clip: plinthClip(46, 46)
    },
    {
      id: 'courtyard', no: '06', name: 'Courtyard Housing', city: 'Pune, IN', type: 'Housing', year: '2027', area: '18,600 m²', status: 'Ongoing',
      floors: '5 \u2013 9 storeys',
      lede: '212 homes around one shared shade tree.',
      text: 'Three walk-up blocks rise from five to nine floors, lowest to the south so winter sun reaches the courtyard. Every flat is dual-aspect and cross-ventilated; no corridor is ever more than three doors long.',
      cam: { yaw: 0.6, pitch: 0.5 },
      build() {
        return [plinth(68, 64),
          box(0, 4, 24, 34, 0, 0.02, 'lawn', { ground: true }),
          block(-18, 0, 10, 46, 7, 'terracotta'), block(0, -18, 25.9, 10, 9, 'terracotta'), block(18, 2, 10, 42, 5, 'terracotta'),
          tree(0, 6, 12, 5), tree(-6, 16, 6, 2), tree(6, 18, 6, 2.2)];
      },
      clip: plinthClip(68, 64)
    }
  ];

  global.StrataModels = { city, heroTower, tower, block, PROJECTS, FINISH, footprint, rng };
})(window);
