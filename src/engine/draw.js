'use strict';
// Rajzoló segédfüggvények: lekerekített dobozok, szöveg, ikonok.
(function (TT) {
  const U = TT.U;
  const D = {};

  D.rr = function (ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  // ---------- Stílus: mély indigó „üveg” panelek, raszterpontos sarok, ferde, képregényes gombok ----------
  const INK = '#120a2c';
  D.INK = INK;
  // a régi paletta új megfelelői (a jelenetek a régi színneveket adják át)
  const THEME = {
    '#2b1e5c': '#1f1758', '#3a2a7a': '#2a1f74', '#1b1140': '#150e40', '#120a2c': '#120a2c', '#6c5ce7': '#5a4bff', '#ff6b35': '#ff5533',
    '#3f6fd8': '#2f7bff', '#3fa7ff': '#1fa2ff', '#2ecc71': '#17c964', '#fdf6e3': '#fffaf0', '#2a9d8f': '#12b5a5', '#ffb000': '#ffa90a',
  };
  const col = (c) => (typeof c === 'string' && THEME[c.toLowerCase()]) || c;
  D.themed = col;

  // raszterpont-minta: a pontok a sarok felé nőnek (fehér, átlátszó háttér)
  let dots = null;
  function halftone() {
    if (dots) return dots;
    dots = TT.makeCanvas(360, 180);
    const g = dots.getContext('2d');
    g.fillStyle = '#fff';
    const st = 11;
    for (let j = 0; j * st < 190; j++) for (let i = 0; i * st < 370; i++) {
      const x = i * st + (j % 2 ? st / 2 : 0), y = j * st * 0.87;
      const k = U.clamp((x / 360) * 0.75 + (y / 180) * 0.6 - 0.42, 0, 1);
      const r = k * 5.2;
      if (r < 0.5) continue;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    return dots;
  }
  D.halftone = halftone;

  // ferde (paralelogramma) lekerekített forma
  D.skew = function (ctx, x, y, w, h, k, r) {
    r = Math.min(r, h / 2, w / 4);
    const P = [[x + k, y], [x + w, y], [x + w - k, y + h], [x, y + h]];
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const p = P[i], q = P[(i + 1) % 4], o = P[(i + 3) % 4];
      const a = Math.atan2(o[1] - p[1], o[0] - p[0]);
      if (i === 0) ctx.moveTo(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r);
      else ctx.lineTo(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r);
      ctx.quadraticCurveTo(p[0], p[1], p[0] + Math.cos(Math.atan2(q[1] - p[1], q[0] - p[0])) * r, p[1] + Math.sin(Math.atan2(q[1] - p[1], q[0] - p[0])) * r);
    }
    ctx.closePath();
  };

  D.isLight = (c) => {
    if (typeof c !== 'string' || c[0] !== '#') return false;
    const [r, g, b] = U.hexToRgb(c);
    return r * 0.3 + g * 0.59 + b * 0.11 > 170;
  };

  D.panel = function (ctx, x, y, w, h, o) {
    o = o || {};
    const r = Math.min(o.r != null ? o.r : 16, h / 2);
    const fill = col(o.fill || '#2b1e5c');
    const hex = fill[0] === '#' && fill.length === 7;
    const light = hex && D.isLight(fill);
    const big = w > 170 && h > 74;
    ctx.save();
    if (o.shadow !== false) {
      ctx.fillStyle = 'rgba(8,3,28,0.38)';
      D.rr(ctx, x, y + (big ? 7 : 4), w, h, r);
      ctx.fill();
    }
    D.rr(ctx, x, y, w, h, r);
    if (o.grad !== false && hex) {
      const g = ctx.createLinearGradient(0, y, w * 0.12, y + h);
      g.addColorStop(0, U.shade(fill, light ? 0.3 : 0.1));
      g.addColorStop(1, U.shade(fill, light ? -0.05 : -0.24));
      ctx.fillStyle = g;
    } else ctx.fillStyle = fill;
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    ctx.fill();
    if (big && o.dots !== false) {
      ctx.save();
      ctx.clip();
      ctx.globalAlpha *= light ? 0.5 : 0.075;
      if (light) ctx.globalCompositeOperation = 'overlay';
      const dw = Math.min(w, 420), dh = dw * 0.5;
      ctx.drawImage(halftone(), x + w - dw, y + h - Math.min(dh, h), dw, dh);
      ctx.restore();
    }
    if (o.stroke !== false) {
      const sc = col(o.stroke || (light ? INK : 'rgba(255,255,255,0.2)'));
      const inked = sc === INK && !light;
      ctx.lineWidth = inked ? 2 : Math.min(3, o.lw || 2.5);
      ctx.strokeStyle = inked ? 'rgba(255,255,255,0.2)' : sc;
      D.rr(ctx, x + 1, y + 1, w - 2, h - 2, Math.max(2, r - 1));
      ctx.stroke();
      if (big && !light) {
        // fényes felső él
        const g = ctx.createLinearGradient(x, 0, x + w, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.3, 'rgba(255,255,255,0.65)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + r, y + 1);
        ctx.lineTo(x + w - r, y + 1);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  // címsáv: ferde, színes szalag nagy felirattal
  D.banner = function (ctx, str, cx, cy, o) {
    o = o || {};
    const size = o.size || 32;
    const c = col(o.color || '#ff4f81');
    const w = (o.w || D.measure(ctx, str, size) + size * 1.9), h = size * 1.42, x = cx - w / 2, y = cy - h / 2;
    ctx.save();
    if (o.tilt) {
      ctx.translate(cx, cy);
      ctx.rotate(o.tilt);
      ctx.translate(-cx, -cy);
    }
    D.skew(ctx, x - 3, y + 6, w + 6, h, h * 0.3, 5);
    ctx.fillStyle = 'rgba(8,3,28,0.5)';
    ctx.fill();
    D.skew(ctx, x - 5, y - 1, w + 10, h + 4, h * 0.3, 6);
    ctx.fillStyle = o.edge || '#ffffff';
    ctx.fill();
    D.skew(ctx, x, y + 1, w, h, h * 0.3, 4);
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, U.shade(c, 0.12));
    g.addColorStop(1, U.shade(c, -0.22));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();
    ctx.globalAlpha *= 0.16;
    ctx.drawImage(halftone(), x + w - h * 4, y, h * 4, h * 2);
    ctx.restore();
    ctx.save();
    if (o.tilt) {
      ctx.translate(cx, cy);
      ctx.rotate(o.tilt);
      ctx.translate(-cx, -cy);
    }
    D.text(ctx, str, cx, cy + 2, { size, align: 'center', color: o.textColor || '#ffffff', lw: size * 0.14, display: true });
    ctx.restore();
    return { x, y, w, h };
  };

  // kis címke (épületnév, tennivaló a városban), key: billentyű
  D.tag = function (ctx, str, cx, cy, o) {
    o = o || {};
    const size = o.size || 16, c = col(o.color || '#ffffff');
    const tw = D.measure(ctx, str, size), kw = o.key ? size * 1.7 : 0;
    const w = tw + size * 1.5 + kw, h = size * 1.75, x = cx - w / 2, y = cy - h / 2;
    ctx.save();
    D.skew(ctx, x, y + 3, w, h, h * 0.24, 6);
    ctx.fillStyle = 'rgba(8,3,28,0.45)';
    ctx.fill();
    D.skew(ctx, x, y, w, h, h * 0.24, 6);
    ctx.fillStyle = 'rgba(22,14,64,0.94)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = c;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 6, y + h + 1);
    ctx.lineTo(cx + 6, y + h + 1);
    ctx.lineTo(cx, y + h + 8);
    ctx.closePath();
    ctx.fillStyle = c;
    ctx.fill();
    ctx.restore();
    if (o.key) D.keycap(ctx, o.key, x + size * 1.25, cy, { size: size * 0.78, color: c });
    D.text(ctx, str, cx + kw / 2, cy + 1, { size, align: 'center', color: '#ffffff', stroke: false });
  };

  // kerek jelvény (pl. „!”)
  D.badge = function (ctx, cx, cy, str, o) {
    o = o || {};
    const r = o.r || 14, c = col(o.color || '#ff3d5a');
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy + 2.5, r + 2.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8,3,28,0.45)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
    g.addColorStop(0, U.shade(c, 0.25));
    g.addColorStop(1, U.shade(c, -0.2));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
    if (str) D.text(ctx, str, cx, cy + 1, { size: o.size || r * 1.45, align: 'center', stroke: false, display: true });
  };

  // szóbuborék
  D.bubble = function (ctx, x, y, w, h, o) {
    o = o || {};
    ctx.save();
    for (const [dy, c] of [[3, 'rgba(8,3,28,0.4)'], [0, o.fill || '#ffffff']]) {
      D.rr(ctx, x, y + dy, w, h, Math.min(h / 2, 14));
      ctx.fillStyle = c;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + w / 2 - 7, y + h - 1 + dy);
      ctx.lineTo(x + w / 2 + 6, y + h - 1 + dy);
      ctx.lineTo(x + w / 2 - 3, y + h + 9 + dy);
      ctx.fill();
    }
    ctx.restore();
  };

  // az egész látható képernyő kitöltése (a biztonságos területen kívül is)
  D.fill = function (ctx, style) {
    ctx.fillStyle = style;
    ctx.fillRect(TT.L - 1, TT.TOP - 1, TT.VW + 2, TT.VH + 2);
  };

  // menüképernyők közös háttere: mély színátmenet, forgó sugarak, úszó raszterpontok
  D.backdrop = function (ctx, c1, c2, o) {
    o = o || {};
    const g = ctx.createLinearGradient(TT.L, TT.TOP, TT.R, TT.BOT);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    D.fill(ctx, g);
    ctx.save();
    ctx.translate(o.cx != null ? o.cx : TT.W * 0.5, o.cy != null ? o.cy : TT.H * 0.42);
    ctx.rotate(TT.time * 0.04);
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    const R = Math.hypot(TT.VW, TT.VH);
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos((i / 12) * 6.2832) * R, Math.sin((i / 12) * 6.2832) * R);
      ctx.lineTo(Math.cos(((i + 0.5) / 12) * 6.2832) * R, Math.sin(((i + 0.5) / 12) * 6.2832) * R);
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.1;
    const w = TT.VW * 0.7;
    ctx.drawImage(halftone(), TT.R - w, TT.BOT - w * 0.5, w, w * 0.5);
    ctx.translate(TT.L + w, TT.TOP + w * 0.5);
    ctx.rotate(Math.PI);
    ctx.drawImage(halftone(), 0, 0, w, w * 0.5);
    ctx.restore();
  };

  // Szöveg: vékonyabb, lefelé vastagodó körvonal
  D.text = function (ctx, str, x, y, o) {
    o = o || {};
    const size = o.size || 20;
    ctx.save();
    ctx.font = TT.font(size, o.display);
    ctx.textAlign = o.align || 'left';
    ctx.textBaseline = o.baseline || 'middle';
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    let s = String(str);
    if (o.maxWidth) {
      while (s.length > 1 && ctx.measureText(s).width > o.maxWidth) s = s.slice(0, -2) + '…';
    }
    if (o.stroke !== false) {
      const lw = Math.min(o.lw || 99, Math.max(2.4, size * 0.17));
      ctx.lineJoin = 'round';
      ctx.lineWidth = lw;
      ctx.strokeStyle = o.strokeColor || INK;
      ctx.strokeText(s, x, y + lw * 0.32);
      if (size > 25) ctx.strokeText(s, x, y);
    }
    if (o.shadow) {
      ctx.fillStyle = o.shadow;
      ctx.fillText(s, x, y + Math.max(2, size * 0.08));
    }
    ctx.fillStyle = o.color || '#ffffff';
    ctx.fillText(s, x, y);
    ctx.restore();
  };

  D.measure = function (ctx, str, size) {
    ctx.save();
    ctx.font = TT.font(size);
    const w = ctx.measureText(str).width;
    ctx.restore();
    return w;
  };

  D.wrap = function (ctx, str, maxW, size) {
    ctx.save();
    ctx.font = TT.font(size);
    const out = [];
    for (const para of String(str).split('\n')) {
      const words = para.split(' ');
      let line = '';
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > maxW && line) {
          out.push(line);
          line = w;
        } else line = test;
      }
      out.push(line);
    }
    ctx.restore();
    return out;
  };

  D.bar = function (ctx, x, y, w, h, frac, o) {
    o = o || {};
    frac = U.clamp(frac, 0, 1);
    const k = Math.min(h * 0.5, 9), r = Math.min(3, h * 0.25);
    ctx.save();
    D.skew(ctx, x, y, w, h, k, r);
    ctx.fillStyle = o.bg && o.bg !== '#140b30' ? o.bg : 'rgba(10,5,34,0.82)';
    ctx.fill();
    ctx.save();
    ctx.clip();
    const part = (f, style) => {
      const fw = (w + k) * f;
      ctx.beginPath();
      ctx.moveTo(x - 1, y);
      ctx.lineTo(x + fw, y);
      ctx.lineTo(x + fw - k, y + h);
      ctx.lineTo(x - 1, y + h);
      ctx.closePath();
      ctx.fillStyle = style;
      ctx.fill();
    };
    if (o.ghost != null && o.ghost > frac) part(U.clamp(o.ghost, 0, 1), o.ghostColor || '#ffffff');
    if (frac > 0) {
      const c = col(o.color || '#4cd964');
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, U.shade(c, 0.45));
      g.addColorStop(0.42, U.shade(c, 0.1));
      g.addColorStop(0.44, c);
      g.addColorStop(1, U.shade(c, -0.22));
      part(frac, g);
    }
    ctx.restore();
    D.skew(ctx, x, y, w, h, k, r);
    ctx.lineWidth = Math.min(2.5, h * 0.16 + 0.8);
    ctx.strokeStyle = o.stroke && o.stroke !== INK ? o.stroke : 'rgba(255,255,255,0.88)';
    ctx.stroke();
    ctx.restore();
  };

  D.star = function (ctx, x, y, r1, r2, n, rot) {
    n = n || 5;
    rot = rot || -Math.PI / 2;
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 === 0 ? r1 : r2;
      const a = rot + (i * Math.PI) / n;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
  };

  D.coin = function (ctx, x, y, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y + r * 0.12, r, 0, Math.PI * 2);
    ctx.fillStyle = '#a45a00';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    g.addColorStop(0, '#fff0a0');
    g.addColorStop(0.45, '#ffc91f');
    g.addColorStop(1, '#f09a00');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.74, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.strokeStyle = 'rgba(170,95,0,0.55)';
    ctx.stroke();
    if (r > 5) {
      D.star(ctx, x, y + r * 0.03, r * 0.52, r * 0.24, 5);
      ctx.fillStyle = '#b86a00';
      ctx.fill();
    }
    ctx.restore();
  };

  // Teeny típus ikonok
  D.typeIcon = function (ctx, type, x, y, r) {
    const T = TT.TYPES[type];
    if (!T) return;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    const tg = ctx.createLinearGradient(0, y - r, 0, y + r);
    tg.addColorStop(0, U.shade(T.color, 0.22));
    tg.addColorStop(1, U.shade(T.color, -0.2));
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.14);
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = r * 0.18;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const s = r * 0.55;
    if (type === 'brawn') {
      // ököl
      D.rr(ctx, x - s * 0.8, y - s * 0.55, s * 1.6, s * 1.15, s * 0.3);
      ctx.fill();
      ctx.strokeStyle = T.color;
      ctx.lineWidth = r * 0.1;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(x - s * 0.8 + (s * 1.6 * i) / 4, y - s * 0.55);
        ctx.lineTo(x - s * 0.8 + (s * 1.6 * i) / 4, y - s * 0.1);
        ctx.stroke();
      }
    } else if (type === 'speed') {
      ctx.beginPath();
      ctx.moveTo(x + s * 0.2, y - s * 1.1);
      ctx.lineTo(x - s * 0.6, y + s * 0.15);
      ctx.lineTo(x - s * 0.05, y + s * 0.15);
      ctx.lineTo(x - s * 0.25, y + s * 1.1);
      ctx.lineTo(x + s * 0.65, y - s * 0.2);
      ctx.lineTo(x + s * 0.08, y - s * 0.2);
      ctx.closePath();
      ctx.fill();
    } else if (type === 'mystic') {
      D.star(ctx, x, y, s * 1.05, s * 0.45, 4);
      ctx.fill();
    } else if (type === 'tech') {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.moveTo(x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.5);
        ctx.lineTo(x + Math.cos(a) * s * 1.0, y + Math.sin(a) * s * 1.0);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, s * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, s * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = T.color;
      ctx.fill();
    }
    ctx.restore();
  };

  // Ritkaság csillagok
  D.rarityStars = function (ctx, rarity, x, y, size, align) {
    const R = TT.RARITY[rarity];
    const n = R.stars;
    const gap = size * 1.05;
    let sx = align === 'center' ? x - ((n - 1) * gap) / 2 : x;
    ctx.save();
    for (let i = 0; i < n; i++) {
      D.star(ctx, sx + i * gap, y, size / 2, size / 4.4, 5);
      ctx.fillStyle = R.color;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#120a2c';
      ctx.stroke();
    }
    ctx.restore();
  };

  // Gomb: ferde, vastag peremű lap raszterpontokkal; kijelölve fehér keret és végigfutó csillanás
  D.button = function (ctx, x, y, w, h, label, o) {
    o = o || {};
    const base = o.disabled ? '#4d4670' : col(o.color || '#ff6b35');
    const k = Math.min(h * 0.22, w * 0.12, 13);
    const r = Math.min(8, h * 0.2);
    const lip = Math.max(3, Math.round(Math.min(h, 70) * 0.09));
    const press = o.pressed ? lip : 0;
    const top = y + press;
    ctx.save();
    D.skew(ctx, x - 1, y + lip + 4, w + 2, h, k, r);
    ctx.fillStyle = 'rgba(8,3,28,0.4)';
    ctx.fill();
    if (o.glow || o.focus) {
      ctx.shadowColor = o.glowColor || (o.focus ? '#ffffff' : base);
      ctx.shadowBlur = 16 + Math.sin(TT.time * 6) * 5;
    }
    D.skew(ctx, x - 1.5, y + lip, w + 3, h + 1, k, r);
    ctx.fillStyle = U.shade(base, -0.55);
    ctx.fill();
    ctx.shadowBlur = 0;
    D.skew(ctx, x, top, w, h, k, r);
    const g = ctx.createLinearGradient(0, top, w * 0.1, top + h);
    g.addColorStop(0, U.shade(base, o.focus ? 0.38 : 0.22));
    g.addColorStop(0.5, U.shade(base, o.focus ? 0.12 : 0));
    g.addColorStop(1, U.shade(base, -0.14));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (!o.disabled) {
      ctx.globalAlpha *= 0.2;
      ctx.drawImage(halftone(), x + w - h * 3, top, h * 3, h * 1.5);
      ctx.globalAlpha /= 0.2;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + w, top);
      ctx.lineTo(x + w - 4, top + h * 0.3);
      ctx.lineTo(x, top + h * 0.44);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fill();
      if (o.focus || o.glow) {
        const t = ((TT.time * 0.6) % 1.7) - 0.3;
        const sx = x + t * (w + 60);
        ctx.beginPath();
        ctx.moveTo(sx, top - 2);
        ctx.lineTo(sx + 24, top - 2);
        ctx.lineTo(sx + 2, top + h + 2);
        ctx.lineTo(sx - 22, top + h + 2);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fill();
      }
    }
    ctx.restore();
    D.skew(ctx, x + 1.2, top + 1.2, w - 2.4, h - 2.4, k * 0.96, r - 1);
    ctx.lineWidth = o.focus ? 3.5 : 2;
    ctx.strokeStyle = o.focus ? '#ffffff' : o.disabled ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.72)';
    ctx.stroke();
    ctx.restore();
    // o.sub: kisebb magyarázó sor a felirat alatt (pl. mit csinál egy kellék)
    if (label) {
      const size = Math.min(o.size || 24, h * 0.5) || Math.min(24, h * 0.45);
      D.text(ctx, label, x + w / 2 + (o.icon ? 10 : 0), top + (o.sub ? h * 0.34 : h / 2) + 1, {
        size, align: 'center', color: o.disabled ? '#a9a2cc' : o.textColor || '#fff', maxWidth: w - (w < 80 ? 6 : k + 12), lw: Math.max(2.5, size * 0.15), display: size >= 17,
      });
    }
    if (o.sub) {
      D.text(ctx, o.sub, x + w / 2, top + h * 0.74, {
        size: 13, align: 'center', color: o.disabled ? '#a9a2cc' : '#fff', maxWidth: w - 20, stroke: false, alpha: 0.92,
      });
    }
  };

  // Kerek gomb (érintéses vezérlők)
  D.roundButton = function (ctx, cx, cy, r, label, o) {
    o = o || {};
    const base = col(o.color || '#ff6b35');
    const lip = Math.max(3, Math.round(r * 0.1));
    const y = cy + (o.pressed ? lip : 0);
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    ctx.beginPath();
    ctx.arc(cx, cy + lip + 3, r + 1, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8,3,28,0.4)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy + lip, r + 1, 0, Math.PI * 2);
    ctx.fillStyle = U.shade(base, -0.55);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, y, r, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(cx - r * 0.3, y - r * 0.5, r * 0.1, cx, y, r * 1.1);
    g.addColorStop(0, U.shade(base, 0.45));
    g.addColorStop(0.5, U.shade(base, 0.05));
    g.addColorStop(1, U.shade(base, -0.22));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.07);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, y, r * 0.8, Math.PI * 1.12, Math.PI * 1.68);
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.stroke();
    if (label) D.text(ctx, label, cx, y + 2, { size: o.size || r * 0.78, align: 'center', display: true });
    ctx.restore();
  };

  // Billentyű jelvény (pl. [Q])
  D.keycap = function (ctx, label, x, y, o) {
    o = o || {};
    const size = o.size || 14;
    const w = Math.max(size * 1.6, D.measure(ctx, label, size) + 10);
    const h = size * 1.6;
    ctx.save();
    D.rr(ctx, x - w / 2, y - h / 2 + 2, w, h, 5);
    ctx.fillStyle = 'rgba(8,3,28,0.7)';
    ctx.fill();
    D.rr(ctx, x - w / 2, y - h / 2, w, h, 5);
    ctx.fillStyle = o.color || '#ffffff';
    ctx.fill();
    ctx.restore();
    D.text(ctx, label, x, y + 1, { size, align: 'center', color: '#1b1140', stroke: false });
    return w;
  };

  // Háttér "napsugár"
  D.sunburst = function (ctx, cx, cy, r, n, c1, c2, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot || 0);
    ctx.fillStyle = c1;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.fillStyle = c2;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = a0 + Math.PI / n;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  TT.D = D;
})(window.TT);
