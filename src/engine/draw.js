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

  D.isLight = (c) => {
    if (typeof c !== 'string' || c[0] !== '#') return false;
    const [r, g, b] = U.hexToRgb(c);
    return r * 0.3 + g * 0.59 + b * 0.11 > 170;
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

  // minijáték-indító: cím, szabályok, visszaszámlálás. t: eltelt idő, step: egy szám hossza
  D.introCard = function (ctx, title, lines, t, step, go) {
    D.fill(ctx, 'rgba(8,3,28,0.5)');
    const k = U.ease.outBack(U.clamp(t / 0.35, 0, 1));
    ctx.save();
    ctx.translate(TT.W / 2, 150);
    ctx.scale(k, k);
    D.banner(ctx, title, 0, 0, { size: 60, color: '#ff5a2a', tilt: -0.03 });
    ctx.restore();
    lines.forEach((l, i) => D.text(ctx, l, TT.W / 2, 238 + i * 34, { size: i ? 18 : 22, align: 'center', color: i ? '#dcd2ff' : '#ffffff', maxWidth: TT.VW - 40, alpha: U.clamp((t - 0.2 - i * 0.1) / 0.2, 0, 1) }));
    if (!step) return;
    const n = 3 - Math.floor(t / step), f = (t % step) / step;
    ctx.save();
    ctx.translate(TT.W / 2, 378);
    const z = n > 0 ? 1.5 - U.ease.outCubic(Math.min(1, f * 2.4)) * 0.5 : 1.15;
    ctx.scale(z, z);
    D.text(ctx, n > 0 ? String(n) : go, 0, 0, { size: n > 0 ? 92 : 74, align: 'center', color: n > 0 ? '#ffffff' : '#ffd23f', lw: 14, display: true });
    ctx.restore();
  };

  // eredménykártya: { title, main, mainColor, coins, notes: [[szöveg, szín]] }
  D.resultCard = function (ctx, o, t) {
    const k = U.ease.outBack(U.clamp(t / 0.4, 0, 1)), w = 560, h = o.h || 330, x = TT.W / 2 - w / 2, y = o.y || 96;
    D.fill(ctx, `rgba(8,3,28,${0.6 * Math.min(1, t * 4)})`);
    ctx.save();
    ctx.translate(TT.W / 2, y + h / 2);
    ctx.scale(k, k);
    ctx.translate(-TT.W / 2, -y - h / 2);
    D.panel(ctx, x, y, w, h, { fill: '#2b1f70', lw: 4 });
    D.banner(ctx, o.title, TT.W / 2, y + 12, { size: 44, color: o.color || '#ff5a2a', tilt: -0.02 });
    let yy = y + 84;
    if (o.grade) {
      const g = 1 + (1 - U.ease.outCubic(U.clamp((t - 0.3) / 0.3, 0, 1))) * 1.4;
      ctx.save();
      ctx.translate(TT.W / 2, yy + 24);
      ctx.scale(g, g);
      D.text(ctx, o.grade[0], 0, 0, { size: 96, align: 'center', color: o.grade[1], lw: 14, display: true });
      ctx.restore();
      yy += 96;
    }
    D.text(ctx, o.main, TT.W / 2, yy, { size: 31, align: 'center', color: o.mainColor || '#ffffff', display: true, maxWidth: w - 40 });
    if (o.coins != null) {
      const n = Math.round(o.coins * U.ease.outCubic(U.clamp((t - 0.35) / 0.7, 0, 1))), str = '+' + n + ' érme', tw = D.measure(ctx, str, 30);
      D.coin(ctx, TT.W / 2 - tw / 2 - 12, yy + 48, 17);
      D.text(ctx, str, TT.W / 2 + 14, yy + 49, { size: 30, align: 'center', color: '#ffd23f', display: true });
      yy += 48;
    }
    (o.notes || []).filter((n) => n && n[0]).forEach((n, i) => D.text(ctx, n[0], TT.W / 2, yy + 42 + i * 25, { size: 16, align: 'center', color: n[1] || '#d8ccff', stroke: false, maxWidth: w - 40 }));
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
