'use strict';
// A felület „kézjegye”: kivágott papír és tus. Lapos színek, vastag, sötét kontúr, kissé szabálytalan, kézzel
// vágott szélek, alul vastag perem, saját rajzolt ikonok. Nincs színátmenet, csillogás és izzás.
(function (TT) {
  const U = TT.U, D = TT.D;
  const INK = '#150c33';
  D.INK = INK;

  // ---------- Színek ----------
  // néhány erős szín az egész játékban; a régi hívások színei árnyalat szerint kerülnek a legközelebbihez
  const PAL = { gold: '#ffc91f', red: '#f5402c', green: '#45d66b', blue: '#33a9ff', pink: '#ff6fae', cream: '#fff3da', teal: '#28c9b4', violet: '#a06bff', grey: '#8d86a6' };
  D.PAL = PAL;
  const memo = {};
  D.pal = function (c) {
    if (PAL[c]) return PAL[c];
    if (typeof c !== 'string' || c[0] !== '#' || c.length !== 7) return c;
    if (memo[c]) return memo[c];
    const [r, g, b] = U.hexToRgb(c).map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let k = 'cream';
    if (d < 0.12) k = mx < 0.4 ? 'cream' : mx > 0.85 ? 'cream' : 'grey';
    else {
      const h = (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
      const pale = d / mx < 0.45 && mx > 0.8;
      if (h < 9 || h >= 346) k = 'red';
      else if (h < 62) k = 'gold';
      else if (h < 158) k = 'green';
      else if (h < 188) k = 'teal';
      else if (h < 226) k = 'blue';
      else if (h < 262) k = 'cream'; // a régi indigó „mellékgombok”
      else if (h < 292) k = 'violet';
      else k = 'pink';
      if (pale && k === 'red') k = 'pink';
    }
    return (memo[c] = PAL[k]);
  };
  const dark = (c) => {
    const [r, g, b] = U.hexToRgb(c);
    return r * 0.3 + g * 0.59 + b * 0.11 < 128;
  };

  // ---------- Kivágott forma ----------
  // enyhén szabálytalan négyszög; az eltérés a mérettel folytonosan változik, így az egymásra rajzolt rétegek egyeznek
  function cutPath(ctx, x, y, w, h, k, r, amp) {
    r = Math.min(r, h / 2, w / 4);
    const a = amp != null ? amp : Math.min(4, h * 0.075, w * 0.05);
    const n = (i) => Math.sin(w * 0.021 + h * 0.047 + i * 2.399) * a;
    const P = [[x + k + Math.max(0, n(0)), y + n(1) * 0.5], [x + w - Math.max(0, n(2)), y - n(3) * 0.5], [x + w - k - Math.max(0, n(4)), y + h + n(5) * 0.4], [x + Math.max(0, n(6)), y + h - n(7) * 0.4]];
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const p = P[i], q = P[(i + 1) % 4], o = P[(i + 3) % 4];
      const a1 = Math.atan2(o[1] - p[1], o[0] - p[0]), a2 = Math.atan2(q[1] - p[1], q[0] - p[0]);
      ctx[i ? 'lineTo' : 'moveTo'](p[0] + Math.cos(a1) * r, p[1] + Math.sin(a1) * r);
      ctx.quadraticCurveTo(p[0], p[1], p[0] + Math.cos(a2) * r, p[1] + Math.sin(a2) * r);
    }
    ctx.closePath();
  }
  // a régi „ferde” forma helyett is ez rajzolódik, csak jelzésnyi dőléssel
  D.skew = (ctx, x, y, w, h, k, r) => cutPath(ctx, x, y, w, h, k * 0.28, Math.max(r, Math.min(9, h * 0.2)));

  // tuskontúros tábla vastag alsó peremmel. o: { fill, lip, line, press, r }
  D.slab = function (ctx, x, y, w, h, o) {
    const line = o.line != null ? o.line : 4, lip = o.lip != null ? o.lip : 6, p = o.press ? lip - 1 : 0, r = o.r != null ? o.r : Math.min(13, h * 0.26), k = o.k || 0;
    cutPath(ctx, x - line, y - line + p, w + line * 2, h + line * 2 + lip - p, k, r + line);
    ctx.fillStyle = o.ink || INK;
    ctx.fill();
    if (!o.press) {
      cutPath(ctx, x, y + lip, w, h, k, r);
      ctx.fillStyle = o.lipColor || U.shade(o.fill, -0.34);
      ctx.fill();
    }
    cutPath(ctx, x, y + p, w, h, k, r);
    ctx.fillStyle = o.fill;
    ctx.fill();
    return y + p;
  };

  // lapos kártya. o: { fill, band (színes sáv), bandH, side (bal oldali csík), sel (kijelölt), line, lip, r }
  D.card = function (ctx, x, y, w, h, o) {
    const r = o.r != null ? o.r : 11, line = o.line != null ? o.line : 3.5, lip = o.lip != null ? o.lip : 5;
    if (o.sel) {
      cutPath(ctx, x - line - 4, y - line - 4, w + line * 2 + 8, h + line * 2 + 8 + lip, 0, r + line + 3);
      ctx.fillStyle = o.selColor || '#ffffff';
      ctx.fill();
    }
    D.slab(ctx, x, y, w, h, { fill: o.fill, lip, line, r, lipColor: o.lipColor });
    if (!o.band && !o.side) return;
    ctx.save();
    cutPath(ctx, x, y, w, h, 0, r);
    ctx.clip();
    if (o.band) {
      ctx.fillStyle = o.band;
      ctx.fillRect(x - 4, y - 4, w + 8, (o.bandH || 24) + 4);
      ctx.fillStyle = INK;
      ctx.fillRect(x - 4, y + (o.bandH || 24), w + 8, 2.5);
    }
    if (o.side) {
      ctx.fillStyle = o.side;
      ctx.fillRect(x - 4, y - 4, 18, h + 8);
      ctx.fillStyle = INK;
      ctx.fillRect(x + 14, y - 4, 2.5, h + 8);
    }
    ctx.restore();
  };

  // ---------- Ikonok ----------
  // mindegyik egy 24×24-es rácson, középen; egy szín, tömör formák
  const L = (g, pts, close) => {
    g.beginPath();
    pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    if (close !== false) g.closePath();
  };
  const dot = (g, x, y, r) => {
    g.beginPath();
    g.arc(x, y, r, 0, 7);
  };
  const line = (g, w, pts) => {
    L(g, pts, false);
    g.lineWidth = w;
    g.stroke();
  };
  const bust = (g, x, y, s) => {
    dot(g, x, y - 4 * s, 4.2 * s);
    g.fill();
    g.beginPath();
    g.arc(x, y + 8 * s, 7 * s, Math.PI, 0);
    g.closePath();
    g.fill();
  };
  const ICON = {
    play: (g) => { L(g, [[-6, -9], [10, 0], [-6, 9]]); g.fill(); },
    back: (g) => { L(g, [[-11, 0], [-1, -10], [-1, -4], [10, -4], [10, 4], [-1, 4], [-1, 10]]); g.fill(); },
    next: (g) => { g.scale(-1, 1); ICON.back(g); },
    close: (g) => { line(g, 5, [[-7, -7], [7, 7]]); line(g, 5, [[7, -7], [-7, 7]]); },
    check: (g) => line(g, 5, [[-9, 1], [-3, 7], [9, -7]]),
    plus: (g) => { line(g, 5, [[0, -8], [0, 8]]); line(g, 5, [[-8, 0], [8, 0]]); },
    pause: (g) => { g.fillRect(-7, -9, 5, 18); g.fillRect(2, -9, 5, 18); },
    gear: (g) => {
      for (let i = 0; i < 8; i++) {
        g.save();
        g.rotate((i * Math.PI) / 4);
        g.fillRect(-2.6, -11, 5.2, 6);
        g.restore();
      }
      g.beginPath();
      g.arc(0, 0, 8, 0, 7);
      g.arc(0, 0, 3.4, 0, 7, true);
      g.fill();
    },
    news: (g) => { // hangosbeszélő
      L(g, [[-10, -4], [-3, -4], [8, -10], [8, 9], [-3, 3], [-10, 3]]);
      g.fill();
      L(g, [[-7, 4], [-2, 4], [-1, 11], [-5, 11]]);
      g.fill();
      line(g, 2.6, [[10.5, -3], [10.5, 2]]);
    },
    load: (g) => { L(g, [[-4, -11], [4, -11], [4, -2], [10, -2], [0, 7], [-10, -2], [-4, -2]]); g.fill(); g.fillRect(-10, 8, 20, 3.4); },
    save: (g) => { g.scale(1, -1); L(g, [[-4, -9], [4, -9], [4, 0], [10, 0], [0, 9], [-10, 0], [-4, 0]]); g.fill(); g.fillRect(-10, -12, 20, 3.4); },
    fight: (g) => { // ököl
      g.beginPath();
      for (let i = 0; i < 4; i++) g.roundRect(-9 + i * 4.4, -9, 4, 10, 2);
      g.roundRect(-9, 0, 17.4, 8, 3);
      g.fill();
      g.beginPath();
      g.roundRect(5, -3, 5.4, 8, 2.6);
      g.fill();
    },
    team: (g) => { g.save(); g.globalAlpha *= 0.62; bust(g, -7, -1, 0.8); bust(g, 7, -1, 0.8); g.restore(); bust(g, 0, 2, 1.05); },
    figure: (g) => bust(g, 0, 0, 1.25),
    box: (g) => { g.fillRect(-9, -1.6, 18, 11); g.fillRect(-11, -8, 22, 4.8); },
    coin: (g) => { g.beginPath(); g.arc(0, 0, 9.5, 0, 7); g.arc(0, 0, 6.6, 0, 7, true); g.fill(); D.star(g, 0, 0, 4.6, 2.1, 5); g.fill(); },
    wheel: (g) => { for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 10, (i * Math.PI) / 3 + 0.12, ((i + 1) * Math.PI) / 3 - 0.12); g.fill(); } },
    door: (g) => { g.beginPath(); g.rect(-9, -10, 11, 20); g.rect(-6.4, -7.4, 5.8, 14.8); g.fill('evenodd'); L(g, [[2, -3], [6, -3], [6, -7], [12, 0], [6, 7], [6, 3], [2, 3]]); g.fill(); },
    help: (g) => { g.beginPath(); g.arc(0, -4, 5, Math.PI, Math.PI * 2.35); g.lineTo(0, 3); g.lineWidth = 4; g.stroke(); dot(g, 0, 8.6, 2.5); g.fill(); },
    brush: (g) => { g.rotate(0.7); g.beginPath(); g.roundRect(-2.4, -12, 4.8, 12, 2); g.fill(); g.beginPath(); g.moveTo(-4.4, 1.4); g.lineTo(4.4, 1.4); g.quadraticCurveTo(5, 8, 0, 12); g.quadraticCurveTo(-5, 8, -4.4, 1.4); g.fill(); },
    photo: (g) => { g.beginPath(); g.rect(-10, -8, 20, 16); g.rect(-7.4, -5.4, 14.8, 10.8); g.fill('evenodd'); L(g, [[-6, 4.4], [-1, -2], [2, 1.4], [4, -0.6], [6.4, 4.4]]); g.fill(); },
    zoom: (g) => { g.beginPath(); g.arc(-2, -2, 6.4, 0, 7); g.lineWidth = 3.6; g.stroke(); line(g, 4.6, [[3.6, 3.6], [9, 9]]); },
    star: (g) => { D.star(g, 0, 0.6, 11, 5, 5); g.fill(); },
    cup: (g) => { L(g, [[-6, -9], [6, -9], [5, 0], [1.6, 3], [1.6, 6], [5, 6], [5, 9.4], [-5, 9.4], [-5, 6], [-1.6, 6], [-1.6, 3], [-5, 0]]); g.fill(); g.lineWidth = 2.6; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 6.4, -4.4, 3.2, 0, 7); g.stroke(); } },
    bolt: (g) => { L(g, [[2, -11], [-8, 2], [-1, 2], [-3, 11], [8, -3], [1, -3]]); g.fill(); },
    note: (g) => { dot(g, -5, 7, 3.6); g.fill(); dot(g, 6, 5, 3.6); g.fill(); L(g, [[-3.6, -7], [9.4, -10], [9.4, 5], [6.8, 5], [6.8, -5], [-1.2, -3], [-1.2, 7], [-3.6, 7]]); g.fill(); },
    hurt: (g) => { D.star(g, 0, 0, 11, 5.4, 8, 0.2); g.fill(); },
    ko: (g) => { line(g, 3.6, [[-9, -5], [-3, 1]]); line(g, 3.6, [[-3, -5], [-9, 1]]); line(g, 3.6, [[3, -5], [9, 1]]); line(g, 3.6, [[9, -5], [3, 1]]); line(g, 3.4, [[-5, 8], [5, 8]]); },
    shield: (g) => { g.beginPath(); g.moveTo(0, -11); g.lineTo(9.5, -7.4); g.quadraticCurveTo(9.4, 6, 0, 11); g.quadraticCurveTo(-9.4, 6, -9.5, -7.4); g.closePath(); g.fill(); },
    pizza: (g) => { g.beginPath(); g.moveTo(0, 11); g.lineTo(-9, -6); g.quadraticCurveTo(0, -11, 9, -6); g.closePath(); g.fill(); },
    lock: (g) => { g.beginPath(); g.roundRect(-8, -2, 16, 12, 2.6); g.fill(); g.beginPath(); g.arc(0, -3, 5, Math.PI, 0); g.lineWidth = 3.4; g.stroke(); },
    again: (g) => { g.beginPath(); g.arc(0, 0.6, 7.4, -0.5, Math.PI * 1.45); g.lineWidth = 4; g.stroke(); L(g, [[2.6, -11.4], [11.4, -6.4], [3, -0.4]]); g.fill(); },
    sort: (g) => { g.fillRect(-9, -8, 18, 3.8); g.fillRect(-9, -1.6, 12, 3.8); g.fillRect(-9, 4.8, 7, 3.8); },
    eye: (g) => { g.beginPath(); g.moveTo(-11, 0); g.quadraticCurveTo(0, -11.6, 11, 0); g.quadraticCurveTo(0, 11.6, -11, 0); g.arc(0, 0, 3.8, 0, 7, true); g.fill('evenodd'); },
    versus: (g) => { L(g, [[-11, -5], [-3, -5], [-3, -9], [4, -3], [-3, 3], [-3, -1], [-11, -1]]); g.fill(); g.rotate(Math.PI); L(g, [[-11, -5], [-3, -5], [-3, -9], [4, -3], [-3, 3], [-3, -1], [-11, -1]]); g.fill(); },
    train: (g) => { g.fillRect(-7, -1.8, 14, 3.6); for (const s of [-1, 1]) { g.fillRect(s * 7 - 2, -7.5, 4, 15); g.fillRect(s * 10.4 - 1.4, -4.6, 2.8, 9.2); } },
    map: (g) => { L(g, [[-10, -7], [-3.6, -10], [-3.6, 7], [-10, 10]]); g.fill(); L(g, [[-2, -10], [3, -7], [3, 10], [-2, 7]]); g.fill(); L(g, [[4.6, -7], [10, -10], [10, 7], [4.6, 10]]); g.fill(); },
    flag: (g) => { g.fillRect(-8, -11, 3, 22); L(g, [[-4, -10], [9, -7], [4, -3.4], [9, 1], [-4, 2]]); g.fill(); },
    copy: (g) => { g.beginPath(); g.rect(-9, -10, 12, 14); g.rect(-6.4, -7.4, 6.8, 8.8); g.fill('evenodd'); g.fillRect(-3, -4, 12, 14); },
    home: (g) => { L(g, [[0, -11], [11, -1], [7.6, -1], [7.6, 9.6], [2.4, 9.6], [2.4, 3], [-2.4, 3], [-2.4, 9.6], [-7.6, 9.6], [-7.6, -1], [-11, -1]]); g.fill(); },
    talk: (g) => { g.beginPath(); g.roundRect(-11, -9, 22, 14, 5); g.fill(); L(g, [[-6, 4], [1, 4], [-7, 11]]); g.fill(); },
  };
  D.icon = function (ctx, name, x, y, size, color) {
    const f = ICON[name];
    if (!f) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 24, size / 24);
    ctx.fillStyle = ctx.strokeStyle = color || INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    f(ctx);
    ctx.restore();
  };
  // ikon a felirat alapján (a jelenetek külön is kérhetnek: o.icon)
  const AUTO = [
    [/^vissza a város|^főmenü/i, 'home'], [/^(vissza$|mégse|maradok|később)/i, 'back'], [/^(kilép|kijárat|feladom|feladás)/i, 'door'], [/^új játék/i, 'plus'], [/^(folytat|kezd|indulás|start)/i, 'play'],
    [/^(tovább|holnap)/i, 'next'], [/harc|visszavágó|támadás/i, 'fight'], [/beállít|nehézség|takarék/i, 'gear'], [/frissít/i, 'news'], [/betölt|beilleszt|fájl/i, 'load'], [/mentés|export/i, 'save'],
    [/csapatkód|másol/i, 'copy'], [/csapat|gyűjtemény|figurák/i, 'team'], [/^újra|pörgess? újra/i, 'again'], [/pörgesd|kerék/i, 'wheel'], [/érme|dobozok?$/i, 'coin'], [/^kész|^rendben|^igen/i, 'check'],
    [/súgó|segít/i, 'help'], [/festés|szín/i, 'brush'], [/^kép$/i, 'photo'], [/^nagy$/i, 'zoom'], [/^törl|^bezár/i, 'close'], [/kontráz/i, 'versus'], [/legerősebb|legjobb|szuper/i, 'star'], [/edzés|vizsga|óra/i, 'train'],
    [/^rend:/i, 'sort'], [/^(mind|megvan|hiányzik)$/i, 'eye'], [/^páros|játékos/i, 'team'], [/tánc|zene|szám|hang|szinkron/i, 'note'], [/sérülés/i, 'hurt'], [/kiesés/i, 'ko'], [/térkép/i, 'map'], [/pizza|büfé/i, 'pizza'],
    [/teljesítmény|jutalm|eredmény/i, 'cup'], [/küldetés|kör vége/i, 'flag'], [/zárva/i, 'lock'], [/profil|nevem|kiskedvenc/i, 'figure'], [/beszél|nézelőd/i, 'talk'], [/sorozat|doboz|vitrin/i, 'box'], [/kvíz|memória/i, 'help'],
  ];
  const autoMemo = {};
  const autoIcon = (s) => {
    if (autoMemo[s] !== undefined) return autoMemo[s];
    const m = AUTO.find((a) => a[0].test(s));
    return (autoMemo[s] = m ? m[1] : null);
  };

  // ---------- Gombok ----------
  D.button = function (ctx, x, y, w, h, label, o) {
    o = o || {};
    const off = o.disabled, base = off ? '#a9a3bd' : D.pal(o.color || 'gold');
    const lip = Math.max(4, Math.round(Math.min(h, 70) * 0.12)), line = h > 40 ? 4 : 3;
    const fh = h - lip + 1; // a perem a gomb saját magasságán belül marad
    ctx.save();
    if (o.glow && !off && !o.pressed) {
      // a fő gomb finoman lélegzik
      const s = 1 + Math.max(0, Math.sin(TT.time * 4.2)) * 0.018;
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(s, s);
      ctx.translate(-x - w / 2, -y - h / 2);
    }
    if (o.focus) {
      cutPath(ctx, x - line - 4, y - line - 4, w + line * 2 + 8, h + line * 2 + 8, 0, 18);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    const top = D.slab(ctx, x, y, w, fh, { fill: base, lip, line, press: o.pressed });
    const ink = off ? '#5d5774' : dark(base) ? '#ffffff' : INK;
    if (!off && h > 30) {
      // tollvonás a bal felső sarokban: egy hosszú, egy rövid
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(2, h * 0.05);
      ctx.lineCap = 'round';
      const q = Math.min(16, w * 0.12), ty = top + Math.max(5, h * 0.12);
      ctx.beginPath();
      ctx.moveTo(x + 9 + q * 0.5, ty);
      ctx.lineTo(x + 9 + q * 1.5, ty - 0.6);
      ctx.moveTo(x + 9 + q * 1.5 + 7, ty - 0.8);
      ctx.lineTo(x + 9 + q * 1.5 + 8, ty - 0.8);
      ctx.stroke();
    }
    label = label || '';
    const cy = top + fh / 2;
    let ic = o.icon === false ? null : typeof o.icon === 'string' ? o.icon : label.length > 1 ? autoIcon(label) : null;
    if (off && ic !== 'lock' && /zárva/i.test(label)) ic = 'lock';
    if (label === '×') D.icon(ctx, 'close', x + w / 2, cy, Math.min(w, h) * 0.6, ink);
    else if (!label && ic) D.icon(ctx, ic, x + w / 2, cy, Math.min(w, fh) * 0.62, ink);
    else if (label) {
      let size = Math.min(o.size || 24, h * 0.5) * 1.06;
      ctx.font = TT.font(size, true);
      const is = Math.min(fh * 0.56, 34), gap = 8, pad = Math.min(14, w * 0.07);
      let tw = ctx.measureText(label).width;
      // ha nem fér ki: előbb kisebb betű, aztán ikon nélkül
      const room = (withIcon) => w - pad * 2 - (withIcon ? is + gap : 0);
      if (ic && tw > room(true) && tw * 0.86 > room(true)) ic = null;
      while (tw > room(ic) && size > 11) {
        size -= 1;
        ctx.font = TT.font(size, true);
        tw = ctx.measureText(label).width;
      }
      const ly = cy + (o.sub ? -h * 0.13 : 0);
      if (ic) {
        // az ikon a bal szélen ül, a felirat a maradék hely közepén
        const ix = w > 150 ? x + pad + is / 2 + 3 : x + (w - tw - is - gap) / 2 + is / 2;
        D.icon(ctx, ic, ix, cy, is, ink);
        const l = ix + is / 2 + gap * 0.6;
        D.text(ctx, label, w > 150 ? (l + x + w - pad) / 2 : l, ly + 1, { size, align: w > 150 ? 'center' : 'left', color: o.textColor || ink, stroke: false, display: true });
      } else D.text(ctx, label, x + w / 2, ly + 1, { size, align: 'center', color: o.textColor || ink, stroke: false, display: true, maxWidth: w - 8 });
    }
    if (o.sub) D.text(ctx, o.sub, x + w / 2 + (ic ? 18 : 0), top + fh * 0.76, { size: 13, align: 'center', color: ink, maxWidth: w - (ic ? 64 : 20), stroke: false });
    ctx.restore();
  };

  // kerek gomb: vastag korong, tuskontúrral
  D.roundButton = function (ctx, cx, cy, r, label, o) {
    o = o || {};
    const base = o.color === '#4a4470' ? PAL.grey : D.pal(o.color || 'gold'), lip = Math.max(4, Math.round(r * 0.13)), y = cy + (o.pressed ? lip - 1 : 0), ink = dark(base) ? '#ffffff' : INK;
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    const circ = (yy, rr, c) => {
      ctx.beginPath();
      ctx.ellipse(cx, yy, rr, rr * 0.985, 0.4, 0, 7);
      ctx.fillStyle = c;
      ctx.fill();
    };
    circ(cy + lip, r + 4.5, INK);
    circ(y, r + 4.5, INK);
    if (!o.pressed) circ(cy + lip, r, U.shade(base, -0.34));
    circ(y, r, base);
    ctx.beginPath();
    ctx.arc(cx, y, r * 0.8, Math.PI * 1.16, Math.PI * 1.42);
    ctx.moveTo(cx + Math.cos(Math.PI * 1.51) * r * 0.8, y + Math.sin(Math.PI * 1.51) * r * 0.8);
    ctx.arc(cx, y, r * 0.8, Math.PI * 1.51, Math.PI * 1.53);
    ctx.lineWidth = Math.max(2.5, r * 0.08);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.stroke();
    if (o.icon) D.icon(ctx, o.icon, cx, y, r * 1.15, ink);
    else if (label) D.text(ctx, label, cx, y + 2, { size: o.size || r * 0.86, align: 'center', color: ink, stroke: false, display: true });
    ctx.restore();
    return y;
  };

  // ---------- Táblák, címek ----------
  D.panel = function (ctx, x, y, w, h, o) {
    o = o || {};
    const r = Math.min(o.r != null ? o.r : 14, h / 2), fill = D.themed(o.fill || '#2b1f70'), big = w > 170 && h > 74;
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    if (big && o.shadow !== false && fill[0] === '#') D.slab(ctx, x, y, w, h, { fill, lip: 7, line: 4, r, lipColor: U.shade(fill, -0.45) });
    else {
      const ln = o.stroke === false ? 0 : Math.min(3, o.lw || 2.5);
      if (ln) {
        cutPath(ctx, x - ln, y - ln, w + ln * 2, h + ln * 2 + (o.shadow === false ? 0 : 3), 0, r + ln, big ? null : 1.2);
        const sc = D.themed(o.stroke || INK);
        ctx.fillStyle = sc === '#120a2c' ? INK : sc;
        ctx.fill();
      }
      cutPath(ctx, x, y, w, h, 0, r, big ? null : 1.2);
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.restore();
  };

  // cím: kivágott papírcsík, nagy tusos betűkkel
  D.banner = function (ctx, str, cx, cy, o) {
    o = o || {};
    const size = o.size || 32, c = D.pal(o.color || 'red');
    ctx.save();
    ctx.font = TT.font(size, true);
    const tw = ctx.measureText(str).width;
    const w = o.w || tw + size * 1.3, h = size * 1.36, x = cx - w / 2, y = cy - h / 2, t = o.tilt != null ? o.tilt : -0.012;
    ctx.translate(cx, cy);
    ctx.rotate(t);
    ctx.translate(-cx, -cy);
    D.slab(ctx, x, y, w, h, { fill: c, lip: Math.max(4, size * 0.13), line: Math.max(3, size * 0.1), r: 6, k: h * 0.05 });
    D.text(ctx, str, cx, cy + 1.5, { size, align: 'center', color: dark(c) ? (o.textColor && !dark(o.textColor) ? o.textColor : '#ffffff') : INK, stroke: false, display: true });
    ctx.restore();
    return { x, y, w, h };
  };

  // kis címke (épületnév, tennivaló), key: billentyű
  D.tag = function (ctx, str, cx, cy, o) {
    o = o || {};
    const size = o.size || 16, c = o.color || '#ffffff', tw = D.measure(ctx, str, size), kw = o.key ? size * 1.7 : 0;
    const w = tw + size * 1.6 + kw, h = size * 1.8, x = cx - w / 2, y = cy - h / 2;
    ctx.save();
    cutPath(ctx, x - 3, y - 3, w + 6, h + 8, 0, 9, 1.5);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 9, y + h + 3);
    ctx.lineTo(cx + 9, y + h + 3);
    ctx.lineTo(cx, y + h + 13);
    ctx.fill();
    const pale = c === '#ffffff' ? '#fff8e8' : c;
    cutPath(ctx, x, y, w, h, 0, 7, 1.5);
    ctx.fillStyle = pale;
    ctx.fill();
    ctx.restore();
    const ink = pale[0] === '#' && dark(pale) ? '#ffffff' : INK;
    if (o.key) D.keycap(ctx, o.key, x + size * 1.25, cy, { size: size * 0.78 });
    D.text(ctx, str, cx + kw / 2, cy + 1, { size, align: 'center', color: ink, stroke: false });
  };

  D.badge = function (ctx, cx, cy, str, o) {
    o = o || {};
    const r = o.r || 14, c = D.pal(o.color || 'red');
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy + 1, r + 3.5, 0, 7);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 7);
    ctx.fillStyle = c;
    ctx.fill();
    ctx.restore();
    if (str) D.text(ctx, str, cx, cy + 1, { size: o.size || r * 1.45, align: 'center', color: dark(c) ? '#ffffff' : INK, stroke: false, display: true });
  };

  // érmekijelző a jobb felső sarokban (right: a jobb széle)
  TT.drawCoins = function (ctx, right, y) {
    const str = U.fmt(TT.save.coins);
    ctx.save();
    ctx.font = TT.font(24, true);
    const w = ctx.measureText(str).width + 62, x = right - w;
    ctx.restore();
    D.slab(ctx, x, y, w, 36, { fill: PAL.cream, lip: 4, line: 3.5, r: 10 });
    D.coin(ctx, x + 22, y + 18, 13);
    D.text(ctx, str, right - 14, y + 19.5, { size: 24, align: 'right', color: INK, stroke: false, display: true });
  };

  // HUD-lapka: kis felirat fölül, nagy érték alul
  D.chip = function (ctx, x, y, w, label, value, o) {
    o = o || {};
    const h = (o.h || 56) - 4;
    D.slab(ctx, x, y, w, h, { fill: PAL.cream, lip: 4, line: 3.5, r: 9 });
    ctx.save();
    cutPath(ctx, x, y, w, h, 0, 9);
    ctx.clip();
    ctx.fillStyle = D.pal(o.color || 'gold');
    ctx.fillRect(x, y, w, 21);
    ctx.restore();
    const tx = o.right ? x + w - 14 : x + 14, align = o.right ? 'right' : 'left';
    D.text(ctx, label, tx, y + 11.5, { size: 13, align, color: INK, stroke: false, display: true });
    D.text(ctx, value, tx, y + 38, { size: o.size || 25, align, color: INK, stroke: false, display: true, maxWidth: w - 26 });
  };

  // időzítő-sáv felül, középen
  D.timer = function (ctx, left, total, warn) {
    const w = 380, x = TT.W / 2 - w / 2, y = TT.TOP + 20, k = U.clamp(left / total, 0, 1), hot = left < warn;
    D.slab(ctx, x, y, w, 26, { fill: '#4a3f78', lip: 4, line: 4, r: 8 });
    ctx.save();
    cutPath(ctx, x, y, w, 26, 0, 8);
    ctx.clip();
    ctx.fillStyle = hot ? PAL.red : PAL.green;
    ctx.fillRect(x, y - 4, w * k, 34);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(x, y + 3, Math.max(0, w * k - 6), 4);
    ctx.restore();
    const s = hot ? 1 + Math.abs(Math.sin(TT.time * 6)) * 0.18 : 1;
    ctx.save();
    ctx.translate(TT.W / 2, y + 14);
    ctx.scale(s, s);
    D.text(ctx, Math.ceil(left) + ' mp', 0, 0, { size: 21, align: 'center', display: true });
    ctx.restore();
  };

  // mérősáv: tuskeret, lapos kitöltés, felül egy világosabb csík
  D.bar = function (ctx, x, y, w, h, frac, o) {
    o = o || {};
    frac = U.clamp(frac, 0, 1);
    const ln = h > 9 ? 2.5 : 1.8, r = Math.min(7, h * 0.4);
    ctx.save();
    D.rr(ctx, x - ln, y - ln, w + ln * 2, h + ln * 2, r + ln);
    ctx.fillStyle = INK;
    ctx.fill();
    D.rr(ctx, x, y, w, h, r);
    ctx.fillStyle = '#453a70';
    ctx.fill();
    ctx.clip();
    if (o.ghost != null && o.ghost > frac) {
      ctx.fillStyle = o.ghostColor || '#ffffff';
      ctx.fillRect(x, y, w * U.clamp(o.ghost, 0, 1), h);
    }
    if (frac > 0) {
      const c = D.themed(o.color || '#4cd964');
      ctx.fillStyle = c;
      ctx.fillRect(x, y, w * frac, h);
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.fillRect(x, y + h * 0.14, w * frac - 2, h * 0.22);
      ctx.fillStyle = INK;
      if (frac < 1 && h > 9) ctx.fillRect(x + w * frac - 1, y, 2, h);
    }
    ctx.restore();
  };

  // billentyű-jelvény (csak valódi billentyűzetnél látszik)
  D.keycap = function (ctx, label, x, y, o) {
    o = o || {};
    const size = o.size || 14, w = Math.max(size * 1.6, D.measure(ctx, label, size) + 10), h = size * 1.6;
    ctx.save();
    D.rr(ctx, x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 6, 6);
    ctx.fillStyle = INK;
    ctx.fill();
    D.rr(ctx, x - w / 2, y - h / 2, w, h, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
    D.text(ctx, label, x, y + 1, { size, align: 'center', color: INK, stroke: false });
  };

  // érintéses mozgatókar
  TT.drawJoy = function (ctx, j) {
    ctx.save();
    dot(ctx, j.ox, j.oy, 62);
    ctx.fillStyle = 'rgba(21,12,51,0.3)';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(21,12,51,0.75)';
    ctx.stroke();
    dot(ctx, j.x, j.y + 3, 31);
    ctx.fillStyle = INK;
    ctx.fill();
    dot(ctx, j.x, j.y, 27);
    ctx.fillStyle = PAL.cream;
    ctx.fill();
    ctx.restore();
  };

  // menüképernyők rajzolt háttere: két lapos szín, kemény szélű sugarak
  D.backdrop = function (ctx, c1, c2, o) {
    o = o || {};
    D.fill(ctx, U.mix(c1, c2, 0.62));
    ctx.save();
    ctx.translate(o.cx != null ? o.cx : TT.W * 0.5, o.cy != null ? o.cy : TT.H * 0.42);
    ctx.rotate(TT.time * 0.03);
    ctx.fillStyle = U.mix(c1, c2, 0.46);
    const R = Math.hypot(TT.VW, TT.VH);
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos((i / 12) * 6.2832) * R, Math.sin((i / 12) * 6.2832) * R);
      ctx.lineTo(Math.cos(((i + 0.5) / 12) * 6.2832) * R, Math.sin(((i + 0.5) / 12) * 6.2832) * R);
      ctx.fill();
    }
    ctx.restore();
  };
})(window.TT);
