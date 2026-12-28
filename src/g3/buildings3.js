'use strict';
// Jump City 3D épületei és utcai tárgyai, kódból építve. Minden építő a közös hálóba (g) rajzol a saját
// helyi terében (közép az alaprajz közepén, a bejárat a +Z oldalon), és felveszi a különálló részeit:
// out.signs (feliratok), out.lights (éjszakai fényfoltok), out.spin / out.smoke / out.beams (mozgó részek).
(function (TT) {
  const T = window.THREE;
  if (!T) return;
  const G = TT.g3, K = G.kit, U = TT.U;

  const GLASS = '#5aa9e0', GLASS_D = '#3b78b8', WARM = 0.95;

  // ---------- Részletek ----------
  // ablak a helyi XY síkon, +Z felé
  function win(g, x, y, w, h, o) {
    o = o || {};
    const lit = o.lit != null ? o.lit : 0;
    const f = o.frame === undefined ? '#f4f1e8' : o.frame;
    const z = o.z || 0;
    if (f) {
      g.mat(0, 0, 0);
      g.box(x, y - 0.05, z + 0.03, w + 0.12, h + 0.1, 0.07, f, { b: 0.012 });
    }
    g.mat(lit, 0, 1);
    g.quad([[x - w / 2, y, z + 0.075], [x + w / 2, y, z + 0.075], [x + w / 2, y + h, z + 0.075], [x - w / 2, y + h, z + 0.075]], [0, 0, 1], o.col || GLASS);
    g.mat(0, 0, 0);
    if (o.bars !== false && f) {
      g.box(x, y, z + 0.085, 0.045, h, 0.02, f, { b: 0 });
      if (h > 0.55) g.box(x, y + h * 0.52, z + 0.085, w, 0.045, 0.02, f, { b: 0 });
    }
    if (o.sill) g.box(x, y - 0.12, z + 0.09, w + 0.22, 0.08, 0.16, o.sill, { b: 0.015 });
  }
  function door(g, x, y, w, h, col, o) {
    o = o || {};
    g.mat(0, 0, 0);
    g.box(x, y, 0.03, w + 0.24, h + 0.14, 0.1, o.frame || '#f4f1e8', { b: 0.03 });
    g.box(x, y, 0.07, w, h, 0.08, col, { b: 0.02 });
    if (o.glass !== false) {
      g.mat(0.8, 0, 1);
      g.quad([[x - w * 0.32, y + h * 0.42, 0.118], [x + w * 0.32, y + h * 0.42, 0.118], [x + w * 0.32, y + h * 0.88, 0.118], [x - w * 0.32, y + h * 0.88, 0.118]], [0, 0, 1], GLASS);
      g.mat(0, 0, 0);
    }
    g.ball(x + w * 0.34, y + h * 0.34, 0.14, 0.05, '#ffd23f', { seg: 6 });
    g.box(x, y - 0.02, 0.3, w + 0.5, 0.09, 0.55, '#cfc8dc', { b: 0.02 });
  }
  // csíkos napellenző a homlokzaton
  function awning(g, x, y, w, d, c1, c2, n) {
    n = n || Math.max(4, Math.round(w / 0.42));
    const sw = w / n, drop = d * 0.55;
    for (let i = 0; i < n; i++) {
      const x0 = x - w / 2 + i * sw, x1 = x0 + sw, c = i % 2 ? c2 : c1;
      const ny = d / Math.hypot(d, drop), nz = drop / Math.hypot(d, drop);
      g.quad([[x0, y, 0.02], [x1, y, 0.02], [x1, y - drop, d], [x0, y - drop, d]], [0, ny, nz], c);
      g.quad([[x0, y - drop, d], [x1, y - drop, d], [x1, y - drop - 0.2, d], [x0, y - drop - 0.2, d]], [0, 0, 1], c);
      g.quad([[x0, y - 0.02, 0.02], [x1, y - 0.02, 0.02], [x1, y - drop - 0.02, d], [x0, y - drop - 0.02, d]], [0, -ny, -nz], '#6a5a6a');
    }
  }
  // a négy oldal bejárása: fn(szélesség, oldalszám 0=dél 1=kelet 2=észak 3=nyugat)
  function sides(g, w, d, fn, list) {
    for (const s of list || [0, 1, 3]) {
      const a = [0, Math.PI / 2, Math.PI, -Math.PI / 2][s];
      const wide = s % 2 ? d : w, off = s % 2 ? w / 2 : d / 2;
      g.push(Math.sin(a) * off, 0, Math.cos(a) * off, a);
      fn(wide, s);
      g.pop();
    }
  }
  function windows(g, wide, y0, floors, fh, o, rnd) {
    const n = Math.max(1, Math.floor((wide - 0.35) / (o.step || 1.05)));
    const st = (wide - 0.3) / n;
    for (let f = o.from || 0; f < floors; f++) for (let i = 0; i < n; i++) {
      const lit = rnd() < (o.litP != null ? o.litP : 0.55) ? 0.45 + rnd() * 0.5 : 0;
      win(g, -wide / 2 + 0.15 + st * (i + 0.5), y0 + f * fh + fh * 0.28, st * (o.ww || 0.56), fh * (o.wh || 0.52), { lit, col: rnd() < 0.3 ? GLASS_D : GLASS, frame: o.frame, sill: o.sill, bars: o.bars });
    }
  }
  function roofStuff(g, w, d, y, rnd, o) {
    o = o || {};
    g.mat(0, 0, 0);
    // perem
    const t = 0.16;
    for (const s of [-1, 1]) {
      g.box(0, y, s * (d / 2 - t / 2), w, 0.26, t, o.rim || '#e8e2d4', { b: 0.03 });
      g.box(s * (w / 2 - t / 2), y, 0, t, 0.26, d, o.rim || '#e8e2d4', { b: 0.03 });
    }
    const n = 1 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const x = (rnd() - 0.5) * (w - 1.4), z = (rnd() - 0.5) * (d - 1.3);
      g.box(x, y, z, 0.7, 0.42, 0.55, '#c3c9d2', { b: 0.05 });
      g.cyl(x, y + 0.42, z, 0.19, 0.19, 0.05, '#7c8694', { seg: 8 });
    }
    if (o.tank) {
      const x = w * 0.24, z = -d * 0.14;
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.cyl(x + a * 0.36, y, z + b * 0.36, 0.05, 0.05, 0.75, '#5b4a44', { seg: 5 });
      g.cyl(x, y + 0.7, z, 0.6, 0.6, 0.95, '#b8794a', { seg: 12 });
      g.cyl(x, y + 1.65, z, 0.68, 0.02, 0.45, '#7a4630', { seg: 12, cap: false });
    }
    if (o.antenna) {
      g.cyl(-w * 0.3, y, -d * 0.2, 0.05, 0.03, 1.7, '#7c8694', { seg: 5 });
      g.mat(1.9, 0, 0);
      g.ball(-w * 0.3, y + 1.74, -d * 0.2, 0.09, '#ff3b3b', { seg: 6 });
      g.mat(0, 0, 0);
    }
  }
  function planter(g, x, z, w, c) {
    g.box(x, 0, z, w, 0.32, 0.42, '#a5663f', { b: 0.04 });
    g.mat(0, 0.5, 0);
    const n = Math.max(2, Math.round(w / 0.32));
    for (let i = 0; i < n; i++) {
      const px = x - w / 2 + (i + 0.5) * (w / n);
      g.ball(px, 0.42, z, 0.17, '#49a852', { seg: 6 });
      g.ball(px + 0.04, 0.58, z + 0.07, 0.075, i % 2 ? c || '#ff5d8f' : '#ffd23f', { seg: 5 });
    }
    g.mat(0, 0, 0);
  }

  const B = {};

  // ---------- Titánok Tornya: óriási üveg T ----------
  B.tower = function (g, b, out) {
    const rnd = U.rng(84);
    const W = b.w, D = b.h;
    g.box(0, 0, 0, W - 0.1, 0.5, D, '#aeb6cc', { b: 0.08 });
    g.box(0, 0.5, 0, W - 0.8, 1.7, D - 0.5, '#e9eef8', { b: 0.12, dark: 0.12 });
    const glassGrid = (w, h, nx, ny, y0) => {
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const cw = w / nx, ch = h / ny;
        const x = -w / 2 + cw * (i + 0.5), y = y0 + ch * j;
        const r = rnd();
        g.mat(r < 0.5 ? 0.35 + rnd() * 0.6 : 0, 0, 1);
        g.quad([[x - cw * 0.46, y + ch * 0.05, 0.03], [x + cw * 0.46, y + ch * 0.05, 0.03], [x + cw * 0.46, y + ch * 0.95, 0.03], [x - cw * 0.46, y + ch * 0.95, 0.03]], [0, 0, 1], ['#4aa3ea', '#61b7f4', '#3d8bd6', '#7cc8fa'][Math.floor(rnd() * 4)]);
      }
      g.mat(0, 0, 0);
    };
    // szár
    g.push(0, 2.2, -0.35, 0);
    g.box(0, 0, 0, 2.3, 5.2, 2.0, '#dfe7f6', { b: 0.1 });
    sides(g, 2.3, 2.0, (w) => glassGrid(w - 0.25, 5.0, w > 2.1 ? 3 : 2, 7, 0.1));
    g.pop();
    // a T teteje
    g.push(0, 7.4, -0.35, 0);
    g.box(0, 0, 0, 7.6, 2.9, 2.5, '#eef3fc', { b: 0.16 });
    sides(g, 7.6, 2.5, (w) => glassGrid(w - 0.4, 2.5, w > 4 ? 9 : 3, 3, 0.2));
    g.box(0, 2.9, 0, 7.2, 0.18, 2.1, '#c6d0e4', { b: 0.05 });
    // leszálló a tetőn
    g.cyl(1.9, 3.08, 0, 0.95, 0.95, 0.06, '#3d4668', { seg: 20, top: '#4a5480' });
    g.mat(1.5, 0, 0);
    g.cyl(1.9, 3.15, 0, 0.62, 0.62, 0.01, '#ffd23f', { seg: 20 });
    g.mat(0, 0, 0);
    g.cyl(1.9, 3.17, 0, 0.5, 0.5, 0.01, '#4a5480', { seg: 20 });
    g.cyl(-2.6, 3.0, 0, 0.06, 0.03, 1.9, '#8894b4', { seg: 6 });
    g.mat(2, 0, 0);
    g.ball(-2.6, 4.95, 0, 0.11, '#ff3b3b', { seg: 6 });
    g.mat(0, 0, 0);
    g.box(-2.6, 3.0, 0.2, 0.7, 0.35, 0.5, '#aab4cc', { b: 0.05 });
    g.pop();
    // bejárat
    g.push(0, 0, D / 2 - 0.25, 0);
    door(g, 0, 0.1, 1.3, 1.75, '#4a5cc8', { frame: '#ffd23f' });
    g.mat(0.9, 0, 1);
    for (const s of [-1, 1]) g.quad([[s * 1.0, 0.7, 0.04], [s * 1.9, 0.7, 0.04], [s * 1.9, 1.9, 0.04], [s * 1.0, 1.9, 0.04]], [0, 0, 1], GLASS);
    g.mat(0, 0, 0);
    g.box(0, 2.1, 0.45, 2.6, 0.16, 0.95, '#ffd23f', { b: 0.05 });
    g.pop();
    for (const s of [-1, 1]) planter(g, s * 1.75, D / 2 + 0.05, 1.0);
    out.lights.push([0, D / 2 + 1, 3.6, [0.75, 0.85, 1.0], 1.1]);
  };

  // ---------- Teeny Játékbolt ----------
  B.shop = function (g, b, out, env) {
    const W = b.w, D = b.h, H = 3.3;
    g.box(0, 0, 0, W - 0.1, 0.35, D - 0.1, '#7a3b8f', { b: 0.05 });
    g.box(0, 0.35, 0, W - 0.3, H, D - 0.3, '#ff6f9c', { b: 0.14, dark: 0.15 });
    // színes építőkocka-oszlopok
    const cols = ['#ffd23f', '#3fa7ff', '#7bd65b', '#ff8c42'];
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      g.box(s * (W / 2 - 0.35), 0.35 + i * 0.84, D / 2 - 0.25, 0.7, 0.8, 0.7, cols[(i + (s > 0 ? 2 : 0)) % 4], { b: 0.1 });
      g.cyl(s * (W / 2 - 0.35), 0.35 + i * 0.84 + 0.8, D / 2 - 0.25, 0.2, 0.2, 0.04, cols[(i + (s > 0 ? 2 : 0)) % 4], { seg: 10 });
    }
    // kirakatok
    g.push(0, 0, D / 2 - 0.15, 0);
    for (const s of [-1, 1]) {
      g.box(s * 2.15, 0.55, 0.05, 2.3, 1.55, 0.12, '#ffffff', { b: 0.04 });
      g.mat(0.95, 0, 1);
      g.quad([[s * 2.15 - 1.02, 0.66, 0.13], [s * 2.15 + 1.02, 0.66, 0.13], [s * 2.15 + 1.02, 2.0, 0.13], [s * 2.15 - 1.02, 2.0, 0.13]], [0, 0, 1], '#ffe9b8');
      g.mat(0, 0, 0);
      // dobozok a kirakatban
      for (let i = 0; i < 3; i++) g.box(s * 2.15 - 0.62 + i * 0.62, 0.68, 0.2, 0.42, 0.42 + (i % 2) * 0.2, 0.12, ['#3fa7ff', '#c06bff', '#ffc93c'][i], { b: 0.03 });
    }
    door(g, 0, 0.1, 1.1, 1.8, '#3f6fd8', { frame: '#ffd23f' });
    awning(g, 0, 2.95, W - 1.3, 0.95, '#ffffff', '#e84560');
    g.pop();
    g.box(0, H + 0.35, 0, W - 0.1, 0.24, D - 0.1, '#ffffff', { b: 0.08 });
    // óriás ajándékdoboz a tetőn
    g.push(-2.1, H + 0.55, -0.1, 0.35);
    g.box(0, 0, 0, 1.55, 1.25, 1.55, '#3fa7ff', { b: 0.1 });
    g.box(0, 1.2, 0, 1.72, 0.3, 1.72, '#2f7fd1', { b: 0.08 });
    g.box(0, 0, 0, 0.3, 1.52, 1.75, '#ffd23f', { b: 0.03 });
    g.box(0, 0, 0, 1.75, 1.52, 0.3, '#ffd23f', { b: 0.03 });
    for (const s of [-1, 1]) g.ball(s * 0.3, 1.72, 0, 0.32, '#ffd23f', { seg: 8, sy: 0.6, sz: 0.5 });
    g.pop();
    out.signs.push({ text: 'TEENY JÁTÉKBOLT', x: 1.15, y: H + 1.25, z: 0.35, h: 0.95, bg: '#5b1f8f', border: '#ffd23f', color: '#ffe95c', outline: '#2a0a4a', post: H + 0.5 });
    for (const x of [-0.9, 3.2]) g.box(x, H + 0.55, 0.3, 0.1, 0.5, 0.1, '#5a4a6a', { b: 0 });
    out.lights.push([-2.1, D / 2 + 1, 2.8, [1, 0.8, 0.5], 1], [2.1, D / 2 + 1, 2.8, [1, 0.8, 0.5], 1], [0, D / 2 + 1.6, 3, [1, 0.5, 0.8], 0.6]);
    for (const s of [-1, 1]) planter(g, s * 2.15, D / 2 + 0.22, 1.5);
  };

  // ---------- Csatakupola ----------
  B.dome = function (g, b, out) {
    const R = b.w / 2 - 0.1, k = (b.h - 0.2) / b.w;
    g.push(0, 0, 0, 0, [1, 1, k]);
    g.cyl(0, 0, 0, R, R, 0.5, '#4a4478', { seg: 36, top: '#5d5694' });
    g.cyl(0, 0.5, 0, R - 0.35, R - 0.45, 1.35, '#efeaf8', { seg: 36, cap: false, dark: 0.1 });
    // kék fénysáv körben
    g.mat(1.7, 0, 0);
    g.cyl(0, 1.0, 0, R - 0.3, R - 0.3, 0.2, '#38d6ff', { seg: 36, cap: false });
    g.mat(0, 0, 0);
    g.cyl(0, 1.85, 0, R - 0.2, R - 0.2, 0.26, '#ffd23f', { seg: 36 });
    // kupola: váltakozó üveg- és fémszeletek
    const seg = 28, rows = 6, RR = R - 0.5, HH = 4.6;
    const pt = (i, j) => {
      const a = (i / seg) * Math.PI * 2, th = (j / rows) * Math.PI / 2;
      return [Math.cos(a) * Math.cos(th) * RR, 2.1 + Math.sin(th) * HH, Math.sin(a) * Math.cos(th) * RR];
    };
    const rnd = U.rng(5);
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
      const p = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)];
      const rib = i % 7 === 0;
      const am = ((i + 0.5) / seg) * Math.PI * 2, tm = ((j + 0.5) / rows) * Math.PI / 2;
      const n = [Math.cos(am) * Math.cos(tm) / RR, Math.sin(tm) / HH, Math.sin(am) * Math.cos(tm) / RR];
      const l = Math.hypot(...n);
      const c = rib ? '#ffd23f' : (i + j) % 2 ? '#2f9fd8' : '#3fb6ea';
      g.mat(rib ? 0 : rnd() < 0.45 ? 0.3 + rnd() * 0.35 : 0, 0, rib ? 0.2 : 1);
      g.quad(p, n.map((v) => v / l), c);
    }
    g.mat(0, 0, 0);
    g.cyl(0, 6.55, 0, 1.0, 0.8, 0.4, '#efeaf8', { seg: 16 });
    g.pop();
    // csillag a tetején
    const star = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.42 : 0.95, a = Math.PI / 2 + (i * Math.PI) / 5;
      star.push([Math.cos(a) * r, 8.05 + Math.sin(a) * r]);
    }
    g.mat(1.25, 0, 0);
    g.prism(star, -0.16, 0.16, '#ffd23f', { side: '#e09b00' });
    g.mat(0, 0, 0);
    // bejárati kapu
    const z = b.h / 2 - 0.35;
    g.push(0, 0, z, 0);
    for (const s of [-1, 1]) {
      g.box(s * 1.75, 0, 0, 0.8, 3.2, 0.9, '#5d4fc4', { b: 0.09, dark: 0.15 });
      g.box(s * 1.75, 3.2, 0, 1.0, 0.24, 1.1, '#ffd23f', { b: 0.05 });
      g.mat(1.6, 0, 0);
      g.ball(s * 1.75, 3.72, 0, 0.3, '#fff2b0', { seg: 10 });
      g.mat(0, 0, 0);
      // zászlók
      g.mat(0, 1.4, 0);
      for (const q of [0, 1]) {
        const x = s * (3.1 + q * 1.35);
        g.box(x, 0.5, 0.1 - q * 0.35, 0.09, 2.9, 0.09, '#8a84b8', { b: 0 });
        g.box(x + s * 0.4, 2.25, 0.1 - q * 0.35, 0.75, 1.05, 0.04, q ? '#3fa7ff' : '#ff4f5e', { b: 0.01 });
      }
      g.mat(0, 0, 0);
    }
    g.box(0, 2.55, 0.05, 2.8, 0.75, 0.7, '#4a3da8', { b: 0.08 });
    g.mat(0.95, 0, 0.4);
    g.quad([[-1.3, 0.1, -0.05], [1.3, 0.1, -0.05], [1.3, 2.55, -0.05], [-1.3, 2.55, -0.05]], [0, 0, 1], '#ffdf8f');
    g.mat(0, 0, 0);
    for (let i = 0; i < 3; i++) g.box(0, 0.24 - i * 0.12, 0.55 + i * 0.32, 3.2 + i * 0.5, 0.12, 0.4, '#d8d2ec', { b: 0.02 });
    g.pop();
    out.signs.push({ text: 'CSATAKUPOLA', x: 0, y: 2.93, z: z + 0.42, h: 0.62, bg: '#2a1f6a', border: '#38d6ff', color: '#ffffff', outline: '#120a2c', night: 1.7 });
    out.lights.push([0, b.h / 2 + 1, 4.2, [1, 0.85, 0.55], 1.2], [-4.5, b.h / 2 + 0.6, 3.6, [0.3, 0.8, 1], 0.8], [4.5, b.h / 2 + 0.6, 3.6, [0.3, 0.8, 1], 0.8]);
    out.beams.push({ x: -5.2, y: 1.6, z: 1.2, c: '#7fe0ff' }, { x: 5.2, y: 1.6, z: 1.2, c: '#ff9be0' }, { x: 0, y: 6.8, z: 0, c: '#ffe9a0' });
  };

  // ---------- Pizzéria ----------
  B.pizza = function (g, b, out) {
    const W = b.w, D = b.h, H = 2.75;
    g.box(0, 0, 0, W - 0.2, 0.3, D - 0.2, '#6b3a24', { b: 0.05 });
    g.box(0, 0.3, 0, W - 0.4, H, D - 0.4, '#f7e3b8', { b: 0.1, dark: 0.12 });
    // téglasor alul
    g.push(0, 0.3, D / 2 - 0.2, 0);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) g.box(-W / 2 + 0.55 + i * 0.52 + (j % 2) * 0.24, j * 0.2, 0.02, 0.48, 0.17, 0.08, ['#c8553d', '#b84a34', '#d4634a'][(i * 7 + j * 3) % 3], { b: 0.012 });
    g.pop();
    g.push(0, 0, D / 2 - 0.2, 0);
    for (const s of [-1, 1]) win(g, s * 1.95, 1.05, 1.55, 1.15, { lit: WARM, frame: '#2e8b4a', sill: '#2e8b4a' });
    door(g, 0, 0.1, 1.1, 1.85, '#2e8b4a', { frame: '#ffffff' });
    awning(g, 0, 2.92, W - 0.7, 1.05, '#e23b3b', '#ffffff');
    g.pop();
    g.box(0, H + 0.3, 0, W - 0.15, 0.22, D - 0.15, '#2e8b4a', { b: 0.06 });
    roofStuff(g, W - 0.4, D - 0.4, H + 0.5, U.rng(3), { rim: '#e23b3b' });
    // kemence kéménye
    g.cyl(2.3, H + 0.4, -0.9, 0.34, 0.3, 1.1, '#b84a34', { seg: 10 });
    g.cyl(2.3, H + 1.5, -0.9, 0.42, 0.42, 0.14, '#8a3020', { seg: 10 });
    out.smoke.push([2.3, H + 1.7, -0.9, '#e8e4f0']);
    out.spin.push({ kind: 'pizza', x: -1.35, y: H + 1.75, z: 0.2 });
    g.cyl(-1.35, H + 0.4, 0.2, 0.1, 0.1, 0.6, '#8894a4', { seg: 8 });
    out.signs.push({ text: 'PIZZÉRIA', x: 0.95, y: H + 1.0, z: D / 2 - 0.5, h: 0.72, bg: '#c62828', border: '#ffffff', color: '#ffffff', outline: '#5a0c0c', night: 1.6 });
    out.lights.push([-1.9, D / 2 + 1, 2.6, [1, 0.75, 0.4], 1], [1.9, D / 2 + 1, 2.6, [1, 0.75, 0.4], 1]);
    // kerti asztal
    for (const s of [-1, 1]) {
      g.cyl(s * 2.9, 0, D / 2 + 0.55, 0.05, 0.05, 1.35, '#ffffff', { seg: 6 });
      g.cyl(s * 2.9, 0.55, D / 2 + 0.55, 0.36, 0.36, 0.05, '#ffffff', { seg: 12 });
      g.cyl(s * 2.9, 1.3, D / 2 + 0.55, 0.62, 0.02, 0.26, s > 0 ? '#e23b3b' : '#2e8b4a', { seg: 8, cap: false });
    }
  };

  // ---------- Képregénybolt ----------
  B.comics = function (g, b, out) {
    const W = b.w, D = b.h, H = 3.1;
    g.box(0, 0, 0, W - 0.1, 0.3, D - 0.1, '#1d2b6b', { b: 0.05 });
    g.box(0, 0.3, 0, W - 0.3, H, D - 0.3, '#ffcf3f', { b: 0.1, dark: 0.14 });
    // raszterpontos sáv
    g.push(0, 0, D / 2 - 0.15, 0);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 13; i++) {
      const r = 0.05 + 0.045 * j;
      g.push(-W / 2 + 0.55 + i * 0.41 + (j % 2) * 0.2, 2.55 + j * 0.26, 0.01, 0, 1, Math.PI / 2);
      g.cyl(0, 0, 0, r, r, 0.03, '#ff8a1f', { seg: 8 });
      g.pop();
    }
    for (const s of [-1, 1]) {
      win(g, s * 1.75, 0.65, 1.5, 1.45, { lit: WARM, frame: '#1d2b6b', bars: false, col: '#cfeaff' });
      for (let i = 0; i < 3; i++) g.box(s * 1.75 - 0.46 + i * 0.46, 0.72, 0.13, 0.34, 0.48, 0.05, ['#e84560', '#3fa7ff', '#7bd65b'][i], { b: 0.01 });
    }
    door(g, 0, 0.1, 1.0, 1.8, '#e84560', { frame: '#1d2b6b' });
    awning(g, 0, 2.45, W - 0.9, 0.7, '#1d2b6b', '#3fa7ff');
    g.pop();
    g.box(0, H + 0.3, 0, W, 0.2, D, '#1d2b6b', { b: 0.06 });
    // „BUMM!” robbanás-tábla a tetőn
    const st = [];
    for (let i = 0; i < 22; i++) {
      const r = i % 2 ? 1.0 : 1.42 + (i % 4 ? 0.14 : 0), a = (i / 22) * Math.PI * 2;
      st.push([Math.cos(a) * r * 1.35, H + 1.65 + Math.sin(a) * r * 0.8]);
    }
    g.prism(st, -0.12, 0.1, '#ff3d5a', { side: '#a01530' });
    const st2 = st.map(([x, y]) => [x * 0.84, (y - H - 1.65) * 0.84 + H + 1.65]);
    g.mat(1.12, 0, 0);
    g.prism(st2, 0.08, 0.16, '#ffe95c', {});
    g.mat(0, 0, 0);
    out.signs.push({ text: 'BUMM!', x: 0, y: H + 1.66, z: 0.2, h: 0.98, bg: null, color: '#e8203f', outline: '#ffffff', tilt: 0.09 });
    out.signs.push({ text: 'KÉPREGÉNY', x: 0, y: H - 0.1, z: D / 2 + 0.02, h: 0.44, bg: '#1d2b6b', border: '#ffffff', color: '#ffffff' });
    out.lights.push([-1.7, D / 2 + 1, 2.5, [0.7, 0.85, 1], 0.9], [1.7, D / 2 + 1, 2.5, [0.7, 0.85, 1], 0.9]);
  };

  // ---------- H.I.V.E. Akadémia ----------
  B.hive = function (g, b, out) {
    const W = b.w, D = b.h;
    const hex = (r, y0, h, c, o) => g.cyl(0, y0, -0.1, r, r * (o && o.t || 0.96), h, c, Object.assign({ seg: 6, rot: Math.PI / 6 }, o || {}));
    g.box(0, 0, 0, W - 0.1, 0.4, D - 0.1, '#2a2636', { b: 0.06 });
    g.push(0, 0, 0, 0, [1.45, 1, 0.95]);
    hex(1.95, 0.4, 2.7, '#3b3650', { dark: 0.3 });
    g.mat(1.8, 0, 0);
    hex(1.94, 3.05, 0.14, '#ffc21f', { t: 1 });
    g.mat(0, 0, 0);
    hex(1.6, 3.19, 1.9, '#4a4364', { dark: 0.2 });
    g.mat(1.8, 0, 0);
    hex(1.6, 5.05, 0.12, '#ffc21f', { t: 1 });
    g.mat(0, 0, 0);
    hex(1.2, 5.17, 1.1, '#3b3650');
    hex(0.9, 6.27, 0.8, '#ffc21f', { t: 0.05, cap: false });
    g.pop();
    // hatszögablakok
    g.push(0, 0, D / 2 - 0.42, 0);
    for (const [x, y, r] of [[-1.55, 1.75, 0.36], [1.55, 1.75, 0.36], [-0.8, 4.1, 0.3], [0.8, 4.1, 0.3]]) {
      g.push(x, y, y > 3 ? -0.3 : 0.1, 0, 1, Math.PI / 2);
      g.cyl(0, 0, 0, r * 1.2, r * 1.2, 0.08, '#ffc21f', { seg: 6 });
      g.mat(0.95, 0, 1);
      g.cyl(0, 0.02, 0, r, r, 0.08, '#ffe9a0', { seg: 6 });
      g.mat(0, 0, 0);
      g.pop();
    }
    g.box(0, 0.2, 0.15, 2.1, 2.3, 0.6, '#2a2636', { b: 0.08 });
    g.pop();
    g.push(0, 0, D / 2 + 0.03, 0);
    door(g, 0, 0.15, 1.15, 1.8, '#8a1f2a', { frame: '#ffc21f' });
    g.pop();
    // nagy H jel
    const hx = [];
    for (let i = 0; i < 6; i++) hx.push([Math.cos((i * Math.PI) / 3 + Math.PI / 6) * 0.72, 3.35 + Math.sin((i * Math.PI) / 3 + Math.PI / 6) * 0.72]);
    g.mat(1.5, 0, 0);
    g.prism(hx, D / 2 - 0.35, D / 2 - 0.1, '#ffc21f', { side: '#a87800' });
    g.mat(0, 0, 0);
    for (const s of [-1, 1]) g.box(s * 0.25, 2.98, D / 2 - 0.06, 0.17, 0.74, 0.08, '#1d1a28', { b: 0.01 });
    g.box(0, 3.27, D / 2 - 0.06, 0.4, 0.17, 0.08, '#1d1a28', { b: 0.01 });
    for (const s of [-1, 1]) {
      g.box(s * 2.55, 0.4, D / 2 - 0.4, 0.3, 1.5, 0.3, '#2a2636', { b: 0.04 });
      g.mat(1.8, 0, 0);
      g.ball(s * 2.55, 2.05, D / 2 - 0.4, 0.2, '#ffc21f', { seg: 8 });
      g.mat(0, 0, 0);
    }
    out.lights.push([0, D / 2 + 1, 3.4, [1, 0.72, 0.2], 1.1], [-2.5, D / 2, 2.4, [1, 0.72, 0.2], 0.8], [2.5, D / 2, 2.4, [1, 0.72, 0.2], 0.8]);
  };

  // ---------- Mint Trezor ----------
  B.vault = function (g, b, out) {
    const W = b.w, D = b.h, H = 4.2;
    g.box(0, 0, 0, W, 0.5, D, '#5a8f80', { b: 0.08 });
    g.box(0, 0.5, -0.2, W - 0.6, H, D - 0.8, '#aef0d4', { b: 0.16, dark: 0.15 });
    for (const s of [-1, 1]) {
      g.box(s * (W / 2 - 0.9), 0.5, 0.2, 1.7, H + 0.8, D - 0.8, '#8fe0c0', { b: 0.14, dark: 0.12 });
      g.box(s * (W / 2 - 0.9), H + 1.3, 0.2, 1.95, 0.3, D - 0.5, '#ffd23f', { b: 0.06 });
      g.mat(1.6, 0, 0);
      g.ball(s * (W / 2 - 0.9), H + 1.95, 0.2, 0.42, '#c8fff0', { seg: 10 });
      g.mat(0, 0, 0);
      for (let i = 0; i < 3; i++) win(g, s * (W / 2 - 0.9), 1.2 + i * 1.15, 0.7, 0.7, { z: D / 2 - 0.2, lit: 0.7, frame: '#ffffff' });
      // oszlopok
      for (const q of [1.35, 2.35]) {
        g.cyl(s * q, 0.5, D / 2 - 0.35, 0.2, 0.18, 2.75, '#ffffff', { seg: 10 });
        g.box(s * q, 3.2, D / 2 - 0.35, 0.55, 0.16, 0.55, '#ffffff', { b: 0.03 });
        g.box(s * q, 0.5, D / 2 - 0.35, 0.52, 0.14, 0.52, '#ffffff', { b: 0.03 });
      }
    }
    // timpanon
    g.prism([[-2.9, 3.36], [2.9, 3.36], [0, 4.7]], D / 2 - 0.9, D / 2 - 0.1, '#ffffff', { side: '#d8f5ea' });
    g.mat(1.2, 0, 0);
    g.push(0, 3.8, D / 2 - 0.12, 0, 1, Math.PI / 2);
    g.cyl(0, 0, 0, 0.34, 0.34, 0.08, '#ffd23f', { seg: 16 });
    g.pop();
    g.mat(0, 0, 0);
    // kerek trezorajtó
    g.push(0, 1.7, D / 2 - 0.72, 0, 1, Math.PI / 2);
    g.cyl(0, 0, 0, 1.18, 1.18, 0.3, '#5f7a86', { seg: 28 });
    g.cyl(0, 0.28, 0, 0.98, 0.92, 0.16, '#c9d6de', { seg: 28 });
    g.cyl(0, 0.44, 0, 0.3, 0.26, 0.14, '#ffd23f', { seg: 14 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      g.cyl(Math.cos(a) * 1.05, 0.28, Math.sin(a) * 1.05, 0.07, 0.06, 0.08, '#ffd23f', { seg: 6 });
    }
    for (let i = 0; i < 3; i++) {
      g.push(0, 0.52, 0, (i * Math.PI) / 3);
      g.box(0, 0, 0, 1.25, 0.09, 0.11, '#8a98a4', { b: 0.02 });
      g.pop();
    }
    g.pop();
    for (let i = 0; i < 3; i++) g.box(0, 0.36 - i * 0.12, D / 2 + 0.1 + i * 0.26, 4.6 + i * 0.4, 0.14, 0.34, '#e4fff5', { b: 0.02 });
    out.signs.push({ text: 'MINT TREZOR', x: 0, y: H + 1.1, z: 0.7, h: 0.8, bg: '#1f7a64', border: '#ffd23f', color: '#ffffff', outline: '#0c3a30' });
    out.lights.push([0, D / 2 + 1.2, 4.2, [0.5, 1, 0.82], 1.2], [-3.6, D / 2 + 0.6, 2.8, [0.5, 1, 0.82], 0.7], [3.6, D / 2 + 0.6, 2.8, [0.5, 1, 0.82], 0.7]);
  };

  // ---------- Menta Gyár ----------
  B.factory = function (g, b, out) {
    const W = b.w, D = b.h, H = 2.6;
    g.box(0, 0, 0, W - 0.1, 0.3, D - 0.1, '#3f5b58', { b: 0.05 });
    g.box(0, 0.3, 0, W - 0.3, H, D - 0.3, '#7fd6b4', { b: 0.08, dark: 0.18 });
    // fűrészfogas tető
    for (let i = 0; i < 4; i++) {
      const x0 = -W / 2 + 0.25 + i * ((W - 0.5) / 4), w = (W - 0.5) / 4;
      g.prism([[x0, H + 0.3], [x0 + w, H + 0.3], [x0 + w, H + 1.15]], -D / 2 + 0.2, D / 2 - 0.2, '#4e8f80', { side: '#5fa595' });
      g.mat(0.7, 0, 1);
      g.quad([[x0 + w + 0.005, H + 0.42, D / 2 - 0.35], [x0 + w + 0.005, H + 0.42, -D / 2 + 0.35], [x0 + w + 0.005, H + 1.02, -D / 2 + 0.35], [x0 + w + 0.005, H + 1.02, D / 2 - 0.35]], [1, 0, 0], GLASS);
      g.mat(0, 0, 0);
    }
    for (const [x, h] of [[-2.7, 2.9], [-1.7, 2.3]]) {
      g.cyl(x, H + 0.2, -0.6, 0.38, 0.3, h, '#e8efe9', { seg: 12 });
      g.cyl(x, H + 0.2 + h * 0.62, -0.6, 0.35, 0.34, 0.24, '#2ab88a', { seg: 12, cap: false });
      g.cyl(x, H + 0.2 + h, -0.6, 0.38, 0.38, 0.14, '#2ab88a', { seg: 12 });
      out.smoke.push([x, H + 0.5 + h, -0.6, '#c8f5e4']);
    }
    g.push(0, 0, D / 2 - 0.15, 0);
    for (const x of [-2.5, -1.4, 1.4, 2.5]) win(g, x, 1.35, 0.75, 0.75, { lit: 0.8, frame: '#2f6d5f' });
    door(g, 0, 0.1, 1.2, 1.75, '#2f6d5f', { frame: '#ffd23f', glass: false });
    for (let i = 0; i < 8; i++) g.box(-1.4 + i * 0.4, 0.32, 0.06, 0.2, 0.22, 0.05, i % 2 ? '#1d1d2b' : '#ffd23f', { b: 0 });
    g.pop();
    out.signs.push({ text: 'MENTA GYÁR', x: 0.9, y: H + 0.05, z: D / 2 + 0.02, h: 0.5, bg: '#16493d', border: '#7fffd0', color: '#c8ffe8', night: 1.6 });
    out.lights.push([0, D / 2 + 1, 3, [0.6, 1, 0.8], 0.9]);
    // ládák
    for (const [x, z, s] of [[-3.0, D / 2 + 0.3, 0.6], [-2.4, D / 2 + 0.35, 0.45], [3.0, D / 2 + 0.3, 0.55]]) g.box(x, 0, z, s, s, s, '#c8a165', { b: 0.03 });
  };

  // ---------- Rébusz Torony: csavart zöld toronyház kérdőjellel ----------
  B.riddle = function (g, b, out) {
    const D = b.h;
    g.box(0, 0, 0, b.w - 0.1, 0.4, D - 0.1, '#1b3a2a', { b: 0.06 });
    const n = 9, fh = 0.86;
    for (let i = 0; i < n; i++) {
      const s = 3.5 - i * 0.16;
      g.push(0, 0.4 + i * fh, -0.1, i * 0.13);
      g.box(0, 0, 0, s, fh - 0.08, s * 0.92, i % 2 ? '#2f8f4e' : '#37a85a', { b: 0.09 });
      const rnd = U.rng(i + 40);
      sides(g, s, s * 0.92, (w) => {
        for (let q = 0; q < 4; q++) {
          const x = -w / 2 + (w / 4) * (q + 0.5);
          g.mat(rnd() < 0.65 ? 0.5 + rnd() * 0.45 : 0, 0, 1);
          g.quad([[x - w * 0.09, 0.2, 0.02], [x + w * 0.09, 0.2, 0.02], [x + w * 0.09, 0.62, 0.02], [x - w * 0.09, 0.62, 0.02]], [0, 0, 1], '#b8ffcf');
        }
        g.mat(0, 0, 0);
      });
      g.mat(1.7, 0, 0);
      g.box(0, fh - 0.09, 0, s + 0.06, 0.06, s * 0.92 + 0.06, '#5dff8f', { b: 0 });
      g.mat(0, 0, 0);
      g.pop();
    }
    g.push(0, 0, D / 2 - 0.45, 0);
    g.box(0, 0.2, 0.1, 2.0, 2.3, 0.7, '#4b2a7a', { b: 0.09 });
    g.pop();
    g.push(0, 0, D / 2 + 0.02, 0);
    door(g, 0, 0.1, 1.1, 1.8, '#5b2f96', { frame: '#7bff9b' });
    g.pop();
    for (const [x, z, c] of [[-2.4, 1.1, '#8a5cc8'], [2.4, 1.1, '#37a85a']]) {
      g.box(x, 0.4, z, 0.8, 0.8, 0.8, c, { b: 0.08 });
      out.signs.push({ text: '?', x, y: 0.82, z: z + 0.42, h: 0.62, bg: null, color: '#ffffff' });
    }
    out.spin.push({ kind: 'qmark', x: 0, y: 0.4 + n * fh + 1.25, z: -0.1 });
    out.lights.push([0, D / 2 + 1, 3.6, [0.35, 1, 0.5], 1.2], [-2.4, 1.6, 2.4, [0.6, 0.35, 1], 0.8]);
  };

  // ---------- Arénakapu: diadalkapu két toronnyal, örvénylő bejárattal ----------
  B.arenas = function (g, b, out) {
    const D = b.h;
    g.box(0, 0, 0, b.w - 0.05, 0.3, D - 0.1, '#4a3a86', { b: 0.06 });
    for (const s of [-1, 1]) {
      const c = s < 0 ? '#ff4f5e' : '#3fa7ff', x = s * 1.75;
      for (let i = 0; i < 5; i++) g.cyl(x, 0.3 + i * 0.72, 0, 0.72, 0.7, 0.72, i % 2 ? '#fff6e6' : c, { seg: 18, cap: false });
      g.cyl(x, 3.9, 0, 0.92, 0.92, 0.26, '#ffd23f', { seg: 18 });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.box(x + Math.cos(a) * 0.76, 4.16, Math.sin(a) * 0.76, 0.3, 0.34, 0.3, '#fff6e6', { b: 0.04 }); }
      g.cyl(x, 4.1, 0, 0.72, 0.04, 1.5, c, { seg: 18, cap: false });
      g.cyl(x, 5.5, 0, 0.04, 0.04, 0.95, '#fff6e6', { seg: 6 });
      g.box(x + 0.36, 6.0, 0, 0.68, 0.4, 0.05, '#ffd23f', { b: 0.01 });
      win(g, x, 2.2, 0.5, 0.75, { z: 0.72, lit: 0.9, frame: '#ffd23f' });
    }
    // ív izzósorral
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * (i / 10);
      g.push(Math.cos(a) * 1.28, 1.85 + Math.sin(a) * 1.28, 0.1, 0, 1, 0, a);
      g.box(0, -0.24, 0, 0.5, 0.48, 1.0, i % 2 ? '#7a3ff0' : '#8f5bff', { b: 0.06 });
      g.mat(1.7, 0, 0);
      g.ball(0, 0, 0.54, 0.09, i % 2 ? '#ffe95c' : '#ffffff', { seg: 7 });
      g.mat(0, 0, 0);
      g.pop();
    }
    for (const s of [-1, 1]) g.box(s * 1.28, 0.3, 0.1, 0.5, 1.5, 1.0, '#7a3ff0', { b: 0.06 });
    // örvénylő bejárat
    g.box(0, 0.3, -0.25, 2.2, 2.7, 0.3, '#2a1766', { b: 0.02 });
    for (let k = 0; k < 4; k++) {
      g.mat(1.2 + k * 0.22, 0, 0);
      g.push(0, 1.62, -0.1 + k * 0.03, 0, 1, Math.PI / 2);
      g.cyl(0, 0, 0, 1.02 - k * 0.24, 1.02 - k * 0.24, 0.03, ['#5a2ad8', '#8a4aff', '#c08aff', '#ffffff'][k], { seg: 24 });
      g.pop();
    }
    g.mat(0, 0, 0);
    for (let i = 0; i < 2; i++) g.box(0, 0.02, D / 2 - 0.1 + i * 0.26, 2.4 - i * 0.1, 0.24 - i * 0.12, 0.32, '#ffd23f', { b: 0.03 });
    out.signs.push({ text: 'ARÉNÁK', x: 0, y: 3.72, z: 0.62, h: 0.66, bg: '#2a1766', border: '#ffd23f', color: '#ffffff', outline: '#120a2c', night: 1.7 });
    out.spin.push({ kind: 'star', x: 0, y: 5.05, z: 0 });
    out.lights.push([0, D / 2 + 1, 3.6, [0.65, 0.4, 1], 1.3]);
  };

  // ---------- Házak és toronyházak ----------
  const PAL = [
    ['#f2a65a', '#ffffff', '#b5502f'], ['#7fc4e8', '#ffffff', '#3b5d9c'], ['#f28fae', '#fff5f8', '#8f3b66'], ['#a6d98a', '#ffffff', '#4a7d3a'],
    ['#f6d56b', '#fffbe8', '#b8772a'], ['#c3a3ef', '#ffffff', '#5b3f96'], ['#ef7f6a', '#fff4ee', '#7d2f3f'],
  ];
  function cottage(g, b, out, seed) {
    const [wall, trim, roof] = PAL[seed % PAL.length];
    const W = b.w - 0.6, D = b.h - 0.5, H = 2.0;
    const rnd = U.rng(seed * 31 + 9);
    g.box(0, 0, 0, W + 0.16, 0.2, D + 0.16, '#a59aa8', { b: 0.03 });
    g.box(0, 0.2, 0, W, H, D, wall, { b: 0.07, dark: 0.16 });
    g.gable(0, 0.2 + H, 0, W, 1.15, D, roof, { over: 0.24, wall, edge: trim });
    g.push(0, 0, D / 2, 0);
    const s = seed % 2 ? 1 : -1;
    door(g, s * 0.0, 0.1, 0.8, 1.5, roof, { frame: trim });
    for (const x of [-1.45, 1.45]) {
      win(g, x, 0.9, 0.85, 0.8, { lit: rnd() < 0.75 ? 0.6 + rnd() * 0.35 : 0, frame: trim, sill: trim });
      g.box(x - 0.6, 0.88, 0.05, 0.22, 0.86, 0.05, roof, { b: 0.01 });
      g.box(x + 0.6, 0.88, 0.05, 0.22, 0.86, 0.05, roof, { b: 0.01 });
    }
    // előtető
    g.box(0, 1.82, 0.35, 1.5, 0.1, 0.75, roof, { b: 0.03 });
    for (const q of [-1, 1]) g.cyl(q * 0.62, 0, 0.62, 0.05, 0.05, 1.82, trim, { seg: 6 });
    g.pop();
    g.box(-W * 0.3, H + 0.5, -D * 0.2, 0.42, 1.15, 0.42, '#b5644a', { b: 0.03 });
    g.box(-W * 0.3, H + 1.6, -D * 0.2, 0.54, 0.12, 0.54, '#8a4a36', { b: 0.02 });
    if (rnd() < 0.5) out.smoke.push([-W * 0.3, H + 1.8, -D * 0.2, '#e8e4f0', 0.6]);
    planter(g, -1.45, D / 2 + 0.2, 1.0);
    planter(g, 1.45, D / 2 + 0.2, 1.0);
    out.lights.push([0, D / 2 + 0.9, 2.2, [1, 0.8, 0.5], 0.8]);
    // postaláda
    g.box(W / 2 + 0.05, 0, D / 2 + 0.35, 0.07, 0.55, 0.07, '#7a5a3a', { b: 0 });
    g.box(W / 2 + 0.05, 0.55, D / 2 + 0.35, 0.22, 0.2, 0.34, '#3f6fd8', { b: 0.05 });
  }
  function apartment(g, b, out, seed) {
    const pal = [['#c8694f', '#f3dcc0', '#8a3f30'], ['#d9b38c', '#fff6e4', '#8c5b3c'], ['#7d8fb8', '#eef3ff', '#475580'], ['#b46a86', '#ffeef4', '#6d3550']][seed % 4];
    const floors = 4 + (seed * 7) % 3, fh = 1.18;
    const W = b.w - 0.5, D = b.h - 0.4, H = floors * fh + 0.5;
    const rnd = U.rng(seed * 57 + 2);
    g.box(0, 0, 0, W + 0.2, 0.25, D + 0.2, '#8d8698', { b: 0.03 });
    g.box(0, 0.25, 0, W, H, D, pal[0], { b: 0.08, dark: 0.2 });
    sides(g, W, D, (w, s) => {
      windows(g, w, 0.35, floors, fh, { from: s === 0 ? 1 : 0, frame: pal[1], sill: pal[1], step: 1.1 }, rnd);
      for (let f = 1; f < floors; f++) g.box(0, 0.32 + f * fh, 0.02, w + 0.04, 0.09, 0.06, pal[2], { b: 0 });
    });
    g.push(0, 0, D / 2, 0);
    door(g, 0, 0.1, 0.95, 1.45, pal[2], { frame: pal[1] });
    awning(g, 0, 1.78, 1.7, 0.6, pal[2], pal[1], 5);
    for (const s of [-1, 1]) {
      g.box(s * 1.45, 0.4, 0.05, 1.25, 0.95, 0.08, pal[1], { b: 0.02 });
      g.mat(0.85, 0, 1);
      g.quad([[s * 1.45 - 0.55, 0.48, 0.1], [s * 1.45 + 0.55, 0.48, 0.1], [s * 1.45 + 0.55, 1.28, 0.1], [s * 1.45 - 0.55, 1.28, 0.1]], [0, 0, 1], '#ffe2a8');
      g.mat(0, 0, 0);
    }
    // tűzlétra
    if (seed % 2) for (let f = 1; f < floors - 1; f++) {
      g.box(1.3, 0.25 + f * fh, 0.32, 1.3, 0.05, 0.55, '#3a3850', { b: 0 });
      for (const q of [-0.62, -0.2, 0.2, 0.62]) g.box(1.3 + q, 0.25 + f * fh, 0.57, 0.04, 0.4, 0.04, '#3a3850', { b: 0 });
      g.box(1.3, 0.62 + f * fh, 0.57, 1.3, 0.04, 0.04, '#3a3850', { b: 0 });
    }
    g.pop();
    g.box(0, H + 0.2, 0, W + 0.3, 0.2, D + 0.3, pal[1], { b: 0.05 });
    roofStuff(g, W, D, H + 0.4, rnd, { rim: pal[2], tank: seed % 3 !== 1, antenna: seed % 3 === 1 });
    out.lights.push([0, D / 2 + 0.9, 2.6, [1, 0.8, 0.5], 0.9]);
  }
  function office(g, b, out, seed) {
    const pal = [['#3f7fc0', '#dfeaf8'], ['#2f9f9a', '#e0f6f2'], ['#6a5fc8', '#ebe8ff'], ['#c86a8f', '#ffe9f2']][seed % 4];
    const floors = 7 + (seed * 5) % 4, fh = 0.92;
    const rnd = U.rng(seed * 91 + 4);
    let W = b.w - 0.5, D = b.h - 0.4, y = 0.3;
    g.box(0, 0, 0, W + 0.2, 0.3, D + 0.2, '#8d92a8', { b: 0.03 });
    const tier = (n, w, d) => {
      const h = n * fh;
      g.box(0, y, 0, w, h, d, pal[1], { b: 0.07, dark: 0.12 });
      sides(g, w, d, (ww) => {
        const k = Math.round(ww / 0.62);
        for (let f = 0; f < n; f++) for (let i = 0; i < k; i++) {
          const cw = (ww - 0.2) / k, x = -ww / 2 + 0.1 + cw * (i + 0.5), yy = y + f * fh;
          g.mat(rnd() < 0.45 ? 0.3 + rnd() * 0.65 : 0, 0, 1);
          g.quad([[x - cw * 0.44, yy + 0.16, 0.02], [x + cw * 0.44, yy + 0.16, 0.02], [x + cw * 0.44, yy + fh - 0.1, 0.02], [x - cw * 0.44, yy + fh - 0.1, 0.02]], [0, 0, 1], rnd() < 0.25 ? U.shade(pal[0], 0.2) : pal[0]);
        }
        g.mat(0, 0, 0);
      });
      y += h;
      g.box(0, y, 0, w + 0.16, 0.16, d + 0.16, pal[1], { b: 0.04 });
      y += 0.16;
    };
    const low = Math.ceil(floors * 0.55);
    tier(low, W, D);
    const y1 = y;
    W *= 0.72;
    D *= 0.78;
    tier(floors - low, W, D);
    roofStuff(g, W, D, y, rnd, { rim: pal[0], antenna: true });
    g.push(0, 0, (b.h - 0.4) / 2, 0);
    door(g, 0, 0.12, 1.3, 1.5, pal[0], { frame: '#ffffff' });
    g.box(0, 1.78, 0.4, 2.0, 0.12, 0.85, pal[0], { b: 0.03 });
    g.pop();
    if (seed % 3 === 0) out.signs.push({ text: ['TITAN BANK', 'JUMP FM', 'TT NEWS'][Math.floor(seed / 3) % 3], x: 0, y: y1 + 0.42, z: (b.h - 0.4) / 2 - 0.3, h: 0.62, bg: null, color: '#ffffff', outline: pal[0], night: 1.8 });
    out.lights.push([0, (b.h - 0.4) / 2 + 1, 2.8, [0.8, 0.9, 1], 0.9]);
  }
  B.house = function (g, b, out) {
    // délen és az Aréna-sziget előtt alacsony házak (ne takarják a kilátást), északnyugaton felhőkarcolók
    if (b.y > 40 || b.x > 55) cottage(g, b, out, b.seed);
    else if (b.seed % 2) office(g, b, out, b.seed);
    else apartment(g, b, out, b.seed);
  };

  // ---------- Növények ----------
  const LEAF = ['#3fa34d', '#55b84f', '#2f8f4a', '#6cc24a'];
  const P = {};
  P.tree = function (g, x, z, rnd, y0) {
    const s = 0.85 + rnd() * 0.45, y = y0 || 0;
    const kind = rnd();
    g.push(x, y, z, rnd() * 6.28, s);
    if (kind < 0.62) {
      const c = LEAF[Math.floor(rnd() * 4)];
      g.mat(0, 0.15, 0);
      g.cyl(0, 0, 0, 0.17, 0.11, 0.95, '#8a5a35', { seg: 6, dark: 0.35, cap: false });
      g.mat(0, 1, 0);
      const o = { seg: 8, rows: 5, grad: 0.42, jitter: 0.16 };
      g.ball(0, 1.5, 0, 0.72, c, o);
      g.ball(0.42, 1.25, 0.2, 0.46, U.shade(c, 0.08), o);
      g.ball(-0.4, 1.3, -0.12, 0.5, U.shade(c, -0.06), o);
      g.ball(0.05, 2.02, -0.05, 0.48, U.shade(c, 0.12), o);
    } else if (kind < 0.86) {
      const c = ['#2f8a58', '#27784e'][Math.floor(rnd() * 2)];
      g.cyl(0, 0, 0, 0.13, 0.1, 0.5, '#7a4e30', { seg: 6, cap: false });
      g.mat(0, 0.7, 0);
      for (let i = 0; i < 4; i++) g.cyl(0, 0.4 + i * 0.5, 0, 0.78 - i * 0.17, 0.08, 0.75, U.shade(c, i * 0.06), { seg: 9, cap: false, dark: 0.4 });
    } else {
      // virágzó fa
      const c = ['#ff9ec4', '#ffb3d1', '#ffd0e4'][Math.floor(rnd() * 3)];
      g.cyl(0, 0, 0, 0.15, 0.1, 0.95, '#6e4a3a', { seg: 6, dark: 0.3, cap: false });
      g.mat(0, 1, 0);
      const o = { seg: 8, rows: 5, grad: 0.3, jitter: 0.18 };
      g.ball(0, 1.55, 0, 0.75, c, o);
      g.ball(0.45, 1.3, 0.1, 0.45, U.shade(c, 0.15), o);
      g.ball(-0.42, 1.38, 0.08, 0.48, U.shade(c, -0.08), o);
    }
    g.mat(0, 0, 0);
    g.pop();
  };
  P.palm = function (g, x, z, rnd, y0) {
    g.push(x, y0 || 0, z, rnd() * 6.28, 0.9 + rnd() * 0.35);
    let px = 0, py = 0;
    for (let i = 0; i < 6; i++) {
      g.mat(0, i * 0.06, 0);
      g.cyl(px, py, 0, 0.17 - i * 0.012, 0.13 - i * 0.012, 0.44, i % 2 ? '#a5794e' : '#b88a5a', { seg: 7, cap: false });
      px += 0.05 + i * 0.012;
      py += 0.41;
    }
    g.mat(0, 1.2, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const dx = Math.cos(a), dz = Math.sin(a), nx = -dz * 0.17, nz = dx * 0.17;
      const c = i % 2 ? '#3fae58' : '#58c065';
      const pts = [[0, 0.12, 0.6], [0.5, 0.3, 1], [1.0, 0.12, 0.85], [1.42, -0.35, 0.1]];
      for (let j = 0; j < 3; j++) {
        const [r0, h0, w0] = pts[j], [r1, h1, w1] = pts[j + 1];
        const q = [[px + dx * r0 + nx * w0, py + h0, dz * r0 + nz * w0], [px + dx * r0 - nx * w0, py + h0, dz * r0 - nz * w0], [px + dx * r1 - nx * w1, py + h1, dz * r1 - nz * w1], [px + dx * r1 + nx * w1, py + h1, dz * r1 + nz * w1]];
        g.quad(q, [dx * 0.15, 0.95, dz * 0.15], c);
        g.quad(q.map((v) => [v[0], v[1] - 0.01, v[2]]), [0, -1, 0], U.shade(c, -0.35));
      }
    }
    for (let i = 0; i < 3; i++) g.ball(px + Math.cos(i * 2.1) * 0.15, py - 0.03, Math.sin(i * 2.1) * 0.15, 0.1, '#7a4e2a', { seg: 6 });
    g.mat(0, 0, 0);
    g.pop();
  };
  P.rock = function (g, x, z, rnd, y0, c) {
    g.push(x, y0 || 0, z, rnd() * 6.28, 0.8 + rnd() * 0.4);
    g.ball(0, 0.14, 0, 0.42, c || '#9aa0ac', { seg: 7, rows: 4, sy: 0.75, jitter: 0.3, grad: 0.4 });
    g.ball(0.32, 0.05, 0.2, 0.22, U.shade(c || '#9aa0ac', 0.1), { seg: 6, rows: 4, sy: 0.7, jitter: 0.3, grad: 0.4 });
    g.pop();
  };
  P.flower = function (g, x, z, rnd, y0) {
    const cols = ['#ff5d8f', '#ffd23f', '#ffffff', '#c06bff', '#ff8c42'];
    const c = cols[Math.floor(rnd() * cols.length)];
    for (let i = 0; i < 4; i++) {
      const px = x + (rnd() - 0.5) * 0.75, pz = z + (rnd() - 0.5) * 0.75, h = 0.22 + rnd() * 0.16;
      g.push(px, y0 || 0, pz, rnd() * 6);
      g.mat(0, 0.6, 0);
      g.box(0, 0, 0, 0.03, h, 0.03, '#3f9d4a', { b: 0 });
      g.ball(0, h, 0, 0.1, c, { seg: 6, rows: 3, sy: 0.55 });
      g.ball(0, h + 0.045, 0, 0.045, '#ffb300', { seg: 5, rows: 3 });
      g.mat(0, 0, 0);
      g.pop();
    }
  };
  P.tuft = function (g, x, z, rnd, y0) {
    g.mat(0, 0.8, 0);
    const c = ['#58b84c', '#4aa845', '#6cc858'][Math.floor(rnd() * 3)];
    for (let i = 0; i < 4; i++) {
      const a = rnd() * 6.28, h = 0.16 + rnd() * 0.16, px = x + (rnd() - 0.5) * 0.3, pz = z + (rnd() - 0.5) * 0.3;
      const dx = Math.cos(a) * 0.045, dz = Math.sin(a) * 0.045;
      const A = g.vert(px - dx, y0 || 0, pz - dz, 0, 1, 0.2, U.shade(c, -0.25)), B2 = g.vert(px + dx, y0 || 0, pz + dz, 0, 1, 0.2, U.shade(c, -0.25)), C = g.vert(px + dz, (y0 || 0) + h, pz - dx, 0, 1, 0.2, U.shade(c, 0.18));
      g.i.push(A, B2, C, A, C, B2);
    }
    g.mat(0, 0, 0);
  };
  P.hedge = function (g, x, z, rnd, y0) {
    g.mat(0, 0.12, 0);
    g.box(x, y0 || 0, z, 1.0, 0.78 + rnd() * 0.08, 1.0, ['#2f7d43', '#358a4a'][Math.floor(rnd() * 2)], { b: 0.16, dark: 0.35 });
    g.mat(0, 0, 0);
  };

  // ---------- Utcai tárgyak ----------
  P.lamp = function (g, x, z, y0) {
    const y = y0 || 0;
    g.cyl(x, y, z, 0.17, 0.12, 0.22, '#34325a', { seg: 8 });
    g.cyl(x, y + 0.2, z, 0.06, 0.05, 2.5, '#403e6a', { seg: 7 });
    g.box(x, y + 2.62, z, 0.5, 0.08, 0.5, '#34325a', { b: 0.02 });
    g.mat(1.0, 0, 0);
    g.box(x, y + 2.7, z, 0.34, 0.4, 0.34, '#fff0c0', { b: 0.05 });
    g.mat(0, 0, 0);
    g.cyl(x, y + 3.08, z, 0.32, 0.05, 0.2, '#34325a', { seg: 4, rot: Math.PI / 4 });
  };
  P.bench = function (g, x, z, y0) {
    const y = y0 || 0;
    for (const s of [-1, 1]) g.box(x + s * 0.7, y, z, 0.1, 0.42, 0.5, '#3a3a5a', { b: 0.02 });
    for (let i = 0; i < 3; i++) g.box(x, y + 0.42, z - 0.16 + i * 0.17, 1.7, 0.07, 0.14, '#c07f45', { b: 0.02 });
    for (let i = 0; i < 2; i++) g.box(x, y + 0.62 + i * 0.2, z - 0.28, 1.7, 0.15, 0.06, '#c07f45', { b: 0.02 });
    for (const s of [-1, 1]) g.box(x + s * 0.7, y + 0.42, z - 0.28, 0.08, 0.5, 0.06, '#3a3a5a', { b: 0 });
  };
  P.hydrant = function (g, x, z, y0) {
    const y = y0 || 0;
    g.cyl(x, y, z, 0.2, 0.18, 0.1, '#c62828', { seg: 10 });
    g.cyl(x, y + 0.1, z, 0.14, 0.14, 0.42, '#e53935', { seg: 10 });
    g.ball(x, y + 0.52, z, 0.16, '#e53935', { seg: 10, rows: 4, half: true });
    g.cyl(x, y + 0.66, z, 0.05, 0.04, 0.08, '#ffd23f', { seg: 6 });
    for (const s of [-1, 1]) {
      g.push(x + s * 0.13, y + 0.38, z, 0, 1, 0, -s * Math.PI / 2);
      g.cyl(0, 0, 0, 0.07, 0.07, 0.1, '#ffd23f', { seg: 8 });
      g.pop();
    }
  };
  P.crate = function (g, x, z, y0) {
    const y = y0 || 0;
    g.box(x, y, z, 0.85, 0.8, 0.85, '#c8a165', { b: 0.03 });
    for (const s of [-1, 1]) {
      g.box(x, y + (s > 0 ? 0.68 : 0), z, 0.92, 0.13, 0.92, '#a07a40', { b: 0.02 });
      g.box(x + s * 0.39, y, z, 0.13, 0.81, 0.92, '#a07a40', { b: 0.02 });
    }
  };
  P.umbrella = function (g, x, z, y0, i) {
    const y = y0 || 0, c = ['#ff5d8f', '#3fa7ff', '#ffb000', '#2ecc71'][i % 4];
    g.cyl(x, y, z, 0.04, 0.04, 1.9, '#ffffff', { seg: 6 });
    for (let k = 0; k < 8; k++) {
      const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2, am = (a0 + a1) / 2;
      const p = [[x, y + 2.15, z], [x + Math.cos(a0) * 1.1, y + 1.68, z + Math.sin(a0) * 1.1], [x + Math.cos(a1) * 1.1, y + 1.68, z + Math.sin(a1) * 1.1]];
      const a = p.map((q) => g.vert(q[0], q[1], q[2], Math.cos(am) * 0.4, 0.9, Math.sin(am) * 0.4, k % 2 ? '#ffffff' : c));
      g.face3(a[0], a[1], a[2], Math.cos(am) * 0.4, 0.9, Math.sin(am) * 0.4);
      const d = p.map((q) => g.vert(q[0], q[1] - 0.02, q[2], 0, -1, 0, U.shade(c, -0.4)));
      g.face3(d[0], d[1], d[2], 0, -1, 0);
    }
    // napozóágy és törölköző
    g.box(x + 1.0, y + 0.18, z + 0.2, 0.62, 0.08, 1.5, '#ffffff', { b: 0.02 });
    g.box(x + 1.0, y + 0.25, z + 0.2, 0.54, 0.03, 1.45, c, { b: 0.01 });
    for (const [a, b2] of [[-0.25, -0.6], [0.25, -0.6], [-0.25, 0.9], [0.25, 0.9]]) g.box(x + 1.0 + a, y, z + b2, 0.05, 0.2, 0.05, '#d8d2ec', { b: 0 });
  };
  P.fountain = function (g, x, z, y0) {
    const y = y0 || 0;
    g.cyl(x, y, z, 1.62, 1.55, 0.42, '#d6d0ea', { seg: 28, dark: 0.15 });
    g.mat(0, 0, 1);
    g.cyl(x, y + 0.34, z, 1.36, 1.36, 0.1, '#3fc0ee', { seg: 28 });
    g.mat(0, 0, 0);
    g.cyl(x, y + 0.3, z, 0.24, 0.16, 0.85, '#d6d0ea', { seg: 12 });
    g.cyl(x, y + 1.05, z, 0.28, 0.72, 0.2, '#e6e1f5', { seg: 18 });
    g.mat(0, 0, 1);
    g.cyl(x, y + 1.24, z, 0.62, 0.62, 0.04, '#5fd0f5', { seg: 18 });
    g.mat(0, 0, 0);
    g.cyl(x, y + 1.2, z, 0.1, 0.07, 0.4, '#e6e1f5', { seg: 8 });
  };
  P.statue = function (g, x, z, y0) {
    const y = y0 || 0, c = '#e0a72a', d = '#b88418';
    g.box(x, y, z, 1.5, 0.35, 1.1, '#8d86b0', { b: 0.05 });
    g.box(x, y + 0.35, z, 1.15, 0.6, 0.85, '#a59ec8', { b: 0.05 });
    // aranyszobor: hős csípőre tett kézzel, köpennyel
    g.mat(0, 0, 0.7);
    for (const s of [-1, 1]) {
      g.cyl(x + s * 0.14, y + 0.95, z, 0.1, 0.09, 0.45, d, { seg: 8 });
      g.push(x + s * 0.3, y + 1.62, z, 0, 1, 0, s * 0.6);
      g.cyl(0, -0.4, 0, 0.07, 0.08, 0.42, c, { seg: 7 });
      g.pop();
    }
    g.cyl(x, y + 1.35, z, 0.2, 0.28, 0.42, c, { seg: 10 });
    g.ball(x, y + 2.08, z, 0.36, c, { seg: 12, sy: 0.95 });
    for (let i = 0; i < 5; i++) g.cyl(x - 0.24 + i * 0.12, y + 2.28, z, 0.09, 0.01, 0.3, d, { seg: 5, cap: false });
    g.prism([[x - 0.3, y + 1.78], [x + 0.3, y + 1.78], [x + 0.46, y + 0.98], [x - 0.46, y + 0.98]], z - 0.28, z - 0.22, d);
    g.mat(0, 0, 0);
  };
  P.sign = function (g, x, z, y0) {
    const y = y0 || 0;
    g.box(x + 0.5, y, z + 0.5, 0.12, 1.0, 0.12, '#7a4e2a', { b: 0.02 });
  };
  P.bin = function (g, x, z, y0) {
    g.cyl(x, y0 || 0, z, 0.19, 0.23, 0.55, '#3f7d5a', { seg: 9 });
    g.cyl(x, (y0 || 0) + 0.55, z, 0.26, 0.2, 0.1, '#2f5f45', { seg: 9 });
  };
  P.traffic = function (g, x, z, y0, face) {
    const y = y0 || 0;
    g.cyl(x, y, z, 0.07, 0.06, 2.6, '#3a3a5a', { seg: 7 });
    g.push(x, y + 2.3, z, face || 0);
    g.box(0, 0, 0.12, 0.32, 0.85, 0.24, '#2a2a40', { b: 0.04 });
    ['#ff4545', '#ffc93c', '#4ce06a'].forEach((c, i) => {
      g.mat(i === 2 ? 1.8 : 1.05, 0, 0);
      g.ball(0, 0.68 - i * 0.26, 0.25, 0.09, i === 2 ? c : U.shade(c, -0.55), { seg: 8, rows: 4 });
    });
    g.mat(0, 0, 0);
    g.pop();
  };

  // ---------- Autók ----------
  // hossztengely a +X felé
  P.car = function (color, van) {
    const g = new K.Geo();
    const L = van ? 1.85 : 1.62, W = 0.86;
    g.box(0, 0.2, 0, L, van ? 0.42 : 0.36, W, color, { b: 0.1, dark: 0.18 });
    g.mat(0, 0, 0.35);
    const rx = van ? -0.12 : -0.08, rl = van ? L * 0.72 : L * 0.52, rh = van ? 0.62 : 0.4, y = van ? 0.58 : 0.52;
    g.box(rx, y, 0, rl, rh, W - 0.12, U.shade(color, 0.12), { b: 0.1 });
    g.mat(0.35, 0, 1);
    const gl = '#9fdcff';
    for (const s of [-1, 1]) for (const q of van ? [-0.3, 0.3] : [-0.18, 0.2]) g.quad([[rx + q - rl * 0.18, y + rh * 0.3, s * ((W - 0.12) / 2 + 0.006)], [rx + q + rl * 0.18, y + rh * 0.3, s * ((W - 0.12) / 2 + 0.006)], [rx + q + rl * 0.16, y + rh * 0.82, s * ((W - 0.12) / 2 + 0.006)], [rx + q - rl * 0.16, y + rh * 0.82, s * ((W - 0.12) / 2 + 0.006)]], [0, 0, s], gl);
    for (const s of [-1, 1]) g.quad([[rx + s * (rl / 2 + 0.006), y + rh * 0.25, -W * 0.34], [rx + s * (rl / 2 + 0.006), y + rh * 0.25, W * 0.34], [rx + s * (rl / 2 + 0.006), y + rh * 0.82, W * 0.32], [rx + s * (rl / 2 + 0.006), y + rh * 0.82, -W * 0.32]], [s, 0, 0], gl);
    g.mat(1.25, 0, 0);
    for (const s of [-1, 1]) {
      g.box(L / 2 - 0.02, 0.34, s * 0.29, 0.08, 0.13, 0.18, '#fff3c8', { b: 0.02 });
      g.box(-L / 2 + 0.02, 0.36, s * 0.3, 0.06, 0.1, 0.16, '#ff3a3a', { b: 0.02 });
    }
    g.mat(0, 0, 0);
    g.box(L / 2 + 0.01, 0.2, 0, 0.09, 0.1, W * 0.94, '#d6dae6', { b: 0.02 });
    g.box(-L / 2 - 0.01, 0.2, 0, 0.09, 0.1, W * 0.94, '#d6dae6', { b: 0.02 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      g.push(sx * L * 0.31, 0.19, sz * (W / 2 - 0.05), 0, 1, sz * Math.PI / 2);
      g.cyl(0, -0.07, 0, 0.19, 0.19, 0.14, '#232338', { seg: 12 });
      g.cyl(0, 0.07, 0, 0.1, 0.09, 0.015, '#cfd6e4', { seg: 8 });
      g.pop();
    }
    if (van) g.box(-0.2, y + rh, 0, 0.9, 0.06, W * 0.6, '#ffffff', { b: 0.02 });
    return g.build();
  };

  G.build3 = { B, P, win, door, awning, sides, windows, roofStuff, planter };
})(window.TT);
