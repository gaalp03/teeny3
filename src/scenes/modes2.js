'use strict';
// További harcmódok és a kiosztásuk: melyik ellenfélhez melyik szabály tartozik.
(function (TT) {
  const U = TT.U;
  const D = TT.D;
  const INK = D.INK;
  const P = D.PAL;
  const Mode = TT.ModeBase;
  const { hand, ribbon, disc, timeBar, card, dolls, reg, TAU } = TT.modeKit;

  // ======================= 5. STOP! (erőmérő) =======================
  class Meter extends Mode {
    begin() {
      this.cd = [0, 0, 0];
      this.ph = 'pick';
      this.noCombo = true;
    }
    cards() {
      const w = 178, h = 104, g = 14, x0 = TT.W / 2 - (3 * w + 2 * g) / 2;
      return this.me.moves.map((mv, i) => ({ x: x0 + i * (w + g), y: TT.BOT - h - 18, w, h, i, m: mv.m }));
    }
    gauge(def, lvl) {
      const z = (def ? 0.15 : [0.17, 0.13, 0.1][lvl]) * (1.25 - this.k * 0.35 + this.easy * 0.3);
      this.g = { c: U.rand(0.25, 0.75), z, v: (def ? 0.95 : [0.62, 0.78, 0.95][lvl]) * (1 + this.k * 0.45 - this.easy * 0.2), t: Math.random() < 0.5 ? 0 : 1, res: null };
    }
    needle() {
      const u = this.g.t % 2;
      return U.ease.inOutQuad(u < 1 ? u : 2 - u) * 0.94 + 0.03;
    }
    // 2: telitalálat, 1: jó, 0: mellé
    stopIt() {
      const d = Math.abs(this.needle() - this.g.c);
      this.g.at = this.needle();
      this.g.res = d < this.g.z * 0.5 ? 2 : d < this.g.z * 1.25 ? 1 : 0;
      TT.audio.sfx(this.g.res === 2 ? 'perfect' : this.g.res ? 'select' : 'error');
      return this.g.res;
    }
    step(dt) {
      if (this.ph === 'pick') {
        if (this.me.action || this.q.length) return;
        const key = [0, 1, 2].find((i) => TT.input.hit('b' + (i + 1)));
        for (const b of this.cards()) {
          if (key !== b.i && !this.taps().some((t) => t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h)) continue;
          if (this.cd[b.i] > 0) {
            TT.audio.sfx('error');
            continue;
          }
          TT.audio.sfx('select');
          this.sel = b.i;
          const atk = this.me.moves.map((mv, i) => i).filter((i) => this.me.moves[i].m.kind !== 'self').sort((a, c) => this.me.moves[a].m.power - this.me.moves[c].m.power);
          this.lvl = b.m.kind === 'self' ? 0 : Math.max(0, atk.indexOf(b.i));
          this.gauge(false, this.lvl);
          this.ph = 'aim';
          TT.input.consumeTaps();
          break;
        }
      } else if (this.ph === 'aim') {
        this.g.t += dt * this.g.v;
        if (!this.taps().length && !TT.input.hit('ok')) return;
        const r = this.stopIt(), m = this.me.moves[this.sel].m;
        if (m.kind === 'self') {
          this.me.moves[this.sel].c = 1;
          this.q.push({ self: this.sel });
          if (r === 2) this.power(15);
        } else this.strike([27, 34, 46][this.lvl] * [0.45, 1, 1.5][r], this.lvl, { crit: r === 2 });
        this.cd = this.cd.map((n) => Math.max(0, n - 1));
        this.cd[this.sel] = m.kind === 'self' ? 3 : this.lvl;
        this.say(r === 2 ? 'TELITALÁLAT!' : r ? 'JÓ!' : 'MELLÉ…', r === 2 ? P.gold : r ? '#ffffff' : '#b9b0d0');
        if (r === 2) this.cheer(4);
        else if (!r) this.miss();
        this.ph = 'wait';
        this.w = 0.7;
      } else if (this.ph === 'wait') {
        if (this.me.action || this.q.length || (this.w -= dt) > 0) return;
        this.T = 2.1 - this.k * 0.6 + this.easy * 0.5;
        this.a = this.foeAct(27, this.T);
        if (!this.a) {
          this.ph = this.foe.stun > 0 || this.foe.action ? 'rest' : 'pick';
          this.w = 0.6;
          return;
        }
        this.gauge(true);
        this.ph = 'def';
      } else if (this.ph === 'def') {
        if (this.g.res == null) this.g.t += dt * this.g.v;
        if (!this.coming(this.a)) {
          this.ph = 'rest';
          this.w = 0.45;
          return;
        }
        if (this.g.res == null && (this.taps().length || TT.input.hit('ok') || TT.input.hit('block'))) {
          const r = this.stopIt();
          if (r) this.a.res = r === 2 ? 'perfect' : 'block';
          if (r === 2) this.cheer(4);
        }
      } else if ((this.w -= dt) <= 0 && !this.foe.action) this.ph = 'pick';
    }
    draw(ctx) {
      if (this.ph === 'pick') {
        this.label(ctx, 'VÁLASSZ TÁMADÁST!', TT.BOT - 150);
        for (const b of this.cards()) {
          const T = TT.TYPES[this.me.fig.type], off = this.cd[b.i] > 0, self = b.m.kind === 'self';
          D.card(ctx, b.x, b.y, b.w, b.h, { fill: off ? '#b9b0d0' : P.cream, band: off ? '#8d86a6' : self ? P.green : T.color, bandH: 32, r: 13, lip: 7, line: 4 });
          D.text(ctx, b.m.name, b.x + b.w / 2, b.y + 17, { size: 18, align: 'center', maxWidth: b.w - 16, display: true, lw: 3.5 });
          if (off) {
            D.icon(ctx, 'lock', b.x + b.w / 2 - 26, b.y + 66, 28, INK);
            D.text(ctx, this.cd[b.i] + ' kör', b.x + b.w / 2 - 6, b.y + 67, { size: 21, color: INK, stroke: false, display: true });
          } else {
            const n = self ? 1 : [1, 2, 3][Math.min(2, this.me.moves.filter((mv) => mv.m.kind !== 'self' && mv.m.power < b.m.power).length)];
            for (let i = 0; i < n; i++) D.icon(ctx, self ? (b.m.shield ? 'shield' : 'plus') : 'fight', b.x + b.w / 2 + (i - (n - 1) / 2) * 38, b.y + 67, 34, self ? '#0a8a3a' : P.red);
          }
        }
        if (!this.good) hand(ctx, TT.W / 2 - 186, TT.BOT - 56 + Math.sin(TT.time * 5) * 6, Math.sin(TT.time * 5) > 0);
        return;
      }
      if ((this.ph === 'aim' || this.ph === 'def' || (this.ph === 'wait' && this.w > 0.1)) && this.g) this.dial(ctx, TT.W / 2, TT.BOT - 22, 168, this.ph === 'def');
    }
    dial(ctx, cx, cy, r, def) {
      const g = this.g, A = (u) => Math.PI + u * Math.PI;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 9, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = INK;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 8;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fill();
      const seg = (a, b, col) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, A(U.clamp(a, 0, 1)), A(U.clamp(b, 0, 1)));
        ctx.arc(cx, cy, r - 58, A(U.clamp(b, 0, 1)), A(U.clamp(a, 0, 1)), true);
        ctx.fillStyle = col;
        ctx.fill();
      };
      seg(0, 1, def ? '#7a2f4a' : '#8d86a6');
      seg(g.c - g.z * 1.25, g.c + g.z * 1.25, def ? P.blue : P.gold);
      seg(g.c - g.z * 0.5, g.c + g.z * 0.5, P.green);
      const a = A(g.res != null ? g.at : this.needle());
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(r + 5, -2);
      ctx.lineTo(r + 5, 2);
      ctx.lineTo(0, 9);
      ctx.closePath();
      ctx.lineWidth = 7;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - r - 40, cy - r - 60, r * 2 + 80, r + 60);
      ctx.clip();
      disc(ctx, cx, cy, 68, def ? P.red : P.cream, 5);
      ctx.restore();
      D.icon(ctx, def ? 'shield' : 'fight', cx, cy - 35, 36, def ? '#ffffff' : INK);
      if (g.res == null) this.label(ctx, def ? 'VÉDD KI! KOPPINTS A ZÖLDNÉL!' : 'KOPPINTS A ZÖLDNÉL!', cy - r - 36, def ? '#ffb0a4' : null);
      if (def && g.res == null) timeBar(ctx, cx, cy - 14, 90, this.left(this.a) / this.T);
    }
  }
  reg('meter', 'ERŐMÉRŐ', '#ffd23f', 'train', [
    'Válassz egy támadást! Az erősebb után pihenni kell.',
    'Koppints bárhová, amikor a mutató a ZÖLD részhez ér: telitalálat!',
    'Az ellenfél támadását ugyanígy, a zöldnél védheted ki.',
  ], Meter, (ctx, t, w, h) => {
    const u = (t * 0.6) % 1, fake = { g: { c: 0.62, z: 0.2, res: null }, left: () => 1, T: 1, label() {}, needle: () => (u < 0.62 ? u : 0.62), k: 0 };
    dolls(ctx, w, h * 0.62, { al: u > 0.7 ? 0.3 : 0, bl: u > 0.75 ? 0.35 : 0 });
    Meter.prototype.dial.call(fake, ctx, w / 2, h - 8, 96, false);
    hand(ctx, w / 2 + 84, h - 60 + (u > 0.6 && u < 0.8 ? 0 : 14), u > 0.6 && u < 0.8);
  });

  // ======================= 6. KÓDTÖRŐ (emlékezet) =======================
  const PADS = [{ c: P.red, icon: 'fight', f: 392 }, { c: P.blue, icon: 'bolt', f: 494 }, { c: P.green, icon: 'gear', f: 587 }, { c: P.gold, icon: 'star', f: 784 }];
  class Simon extends Mode {
    begin() {
      this.n = 3;
      this.lit = [0, 0, 0, 0];
      this.round();
    }
    round() {
      this.code = Array.from({ length: this.n }, () => Math.floor(Math.random() * 4));
      this.i = 0;
      this.tt = -0.35;
      this.ph = 'show';
      this.stepT = 0.56 - this.k * 0.16 + this.easy * 0.1;
    }
    pads() {
      const w = Math.min(150, (TT.VW - 330) / 4), g = 14, x0 = TT.W / 2 - 2 * w - 1.5 * g;
      return PADS.map((p, i) => ({ x: x0 + i * (w + g), y: TT.BOT - 132, w, h: 108 }));
    }
    light(i, v) {
      this.lit[i] = 1;
      TT.audio.beep(PADS[i].f, 0.22, { type: 'triangle', vol: v || 0.2 });
    }
    press() {
      const L = this.pads();
      const k = [0, 1, 2].find((i) => TT.input.hit('b' + (i + 1)));
      if (k != null) return k;
      for (const t of this.taps()) {
        const i = L.findIndex((b) => t.x >= b.x - 7 && t.x <= b.x + b.w + 7 && t.y >= b.y - 14);
        if (i >= 0) return i;
      }
      return -1;
    }
    idle(dt) {
      this.lit = this.lit.map((v) => Math.max(0, v - dt * 3.2));
    }
    step(dt) {
      this.idle(dt);
      const p = this.press();
      if (this.ph === 'show') {
        const b = Math.floor(this.tt / this.stepT);
        this.tt += dt;
        const a = Math.floor(this.tt / this.stepT);
        if (a !== b && a >= 0 && a < this.n) this.light(this.code[a]);
        if (this.tt >= this.n * this.stepT) {
          this.ph = 'in';
          this.T = this.lt = this.n * 0.85 + 1.3 + this.easy * 1.5 - this.k * 0.6;
        }
      } else if (this.ph === 'in') {
        this.lt -= dt;
        if (p >= 0) {
          if (p === this.code[this.i]) {
            this.light(p);
            if (++this.i >= this.n) {
              this.strike(8.2 * this.n + (this.lt / this.T) * 6, this.n > 5 ? 2 : this.n > 3 ? 1 : 0);
              this.say('KÓD FELTÖRVE!', P.green);
              this.cheer(3);
              this.n = Math.min(7, this.n + 1);
              this.ph = 'rest';
              this.w = 1.1;
            }
          } else this.fail('HIBÁS KÓD!');
        }
        if (this.ph === 'in' && this.lt <= 0) this.fail('LEJÁRT AZ IDŐ!');
      } else if (this.ph === 'rest') {
        if ((this.w -= dt) > 0 || this.me.action || this.q.length) return;
        this.T = 1.3 - this.k * 0.5 + this.easy * 0.45;
        this.a = this.foeAct(26, this.T);
        if (!this.a) {
          this.round();
          return;
        }
        this.more = this.more > 0 ? this.more - 1 : Math.random() < 0.55 + this.k * 0.4 ? 1 : 0;
        this.al = Math.floor(Math.random() * 4);
        this.st = 0;
        this.ph = 'alarm';
        TT.audio.sfx('error');
      } else if (this.ph === 'alarm') {
        if (p >= 0 && !this.st) {
          if (p === this.al) {
            this.st = 1;
            this.light(p);
            this.a.res = this.left(this.a) > this.T * 0.42 ? 'perfect' : 'block';
          } else {
            this.st = -1;
            TT.audio.sfx('error');
          }
        }
        if (!this.coming(this.a)) {
          if (this.more > 0) {
            this.ph = 'rest';
            this.w = 0.25;
          } else this.round();
        }
      }
    }
    fail(s) {
      this.say(s, '#ff8a80');
      TT.audio.sfx('error');
      this.miss();
      this.n = Math.max(3, this.n - 1);
      this.ph = 'rest';
      this.w = 0.6;
    }
    draw(ctx) {
      const L = this.pads(), al = this.ph === 'alarm' && !this.st;
      L.forEach((b, i) => {
        const p = PADS[i], on = this.lit[i], hot = al && i === this.al;
        const fill = hot ? (Math.sin(TT.time * 22) > 0 ? P.red : '#ffffff') : al ? '#5a5280' : on > 0 ? U.mix(p.c, '#ffffff', 0.65 * on) : this.ph === 'show' ? U.mix(p.c, '#241a4e', 0.5) : p.c;
        const pr = on > 0.4 && this.ph !== 'show' ? 1 : 0;
        const e = on > 0 && this.ph === 'show' ? 7 * on : 0;
        D.slab(ctx, b.x - e, b.y - e, b.w + e * 2, b.h + e * 2, { fill, lip: 9, line: 5, r: 18, press: pr, k: i });
        D.icon(ctx, al ? 'shield' : p.icon, b.x + b.w / 2, b.y + b.h / 2 + pr * 6, 50 + e, INK);
      });
      const y = TT.BOT - 162;
      if (al) {
        this.label(ctx, 'RIADÓ! NYOMD A VILLOGÓT!', y - 14, '#ffb0a4');
        timeBar(ctx, TT.W / 2, y + 10, 260, this.left(this.a) / this.T);
      } else if (this.ph === 'show' || this.ph === 'in') {
        this.label(ctx, this.ph === 'show' ? 'FIGYELD A KÓDOT!' : 'ISMÉTELD MEG!', y - 16, this.ph === 'in' ? '#b8ffc4' : null);
        for (let i = 0; i < this.n; i++) disc(ctx, TT.W / 2 + (i - (this.n - 1) / 2) * 27, y + 13, 8, this.ph === 'in' && i < this.i ? PADS[this.code[i]].c : '#ffffff', 3.5);
        if (this.ph === 'in') timeBar(ctx, TT.W / 2, y - 48, 240, this.lt / this.T);
        if (this.ph === 'in' && !this.good) {
          const b = L[this.code[this.i]];
          hand(ctx, b.x + b.w / 2 + 14, b.y + 70 + Math.sin(TT.time * 7) * 7, Math.sin(TT.time * 7) < 0);
        }
      }
    }
  }
  reg('simon', 'KÓDTÖRŐ', '#7bd65b', 'gear', [
    'Figyeld, milyen sorrendben villannak fel a gombok!',
    'Nyomd meg őket ugyanúgy! Minden sikeres kód után hosszabb jön, és nagyobbat ütsz.',
    'RIADÓ: egy gomb pirosan villog. Csapj rá, és kivéded a támadást!',
  ], Simon, (ctx, t, w, h) => {
    const u = (t * 0.45) % 1, seq = [1, 3, 0], show = u < 0.45, i = Math.floor((show ? u / 0.45 : (u - 0.5) / 0.45) * 3), f = ((show ? u / 0.45 : (u - 0.5) / 0.45) * 3) % 1;
    PADS.forEach((p, k) => {
      const on = seq[i] === k && f < 0.6, x = w / 2 + (k % 2 ? 6 : -96), y = h / 2 + (k > 1 ? 6 : -86);
      D.slab(ctx, x, y, 90, 76, { fill: on ? U.mix(p.c, '#ffffff', 0.6) : U.mix(p.c, '#241a4e', 0.35), lip: 6, line: 4, r: 14, k });
      D.icon(ctx, p.icon, x + 45, y + 38, 36, INK);
    });
    if (!show && seq[i] != null) hand(ctx, w / 2 + (seq[i] % 2 ? 58 : -44), h / 2 + (seq[i] > 1 ? 54 : -38) + (f < 0.5 ? 0 : 14), f < 0.5);
  });

  // ======================= 7. VARÁZSRAJZ =======================
  const N = 40;
  const poly = (...p) => p.map(([x, y]) => ({ x, y }));
  const circ = (n) => Array.from({ length: n + 1 }, (_, i) => ({ x: Math.sin((i / n) * TAU), y: -Math.cos((i / n) * TAU) }));
  const star = Array.from({ length: 6 }, (_, i) => ({ x: Math.sin(i * 2 * TAU / 5), y: -Math.cos(i * 2 * TAU / 5) }));
  const GL = {
    line: { p: poly([-1, 0], [1, 0]), v: 0, name: 'Vágás', c: P.blue },
    vee: { p: poly([-0.8, -0.8], [0, 0.8], [0.8, -0.8]), v: 0, name: 'Karom', c: P.green },
    roof: { p: poly([-0.8, 0.8], [0, -0.8], [0.8, 0.8]), v: 0, name: 'Csúcs', c: P.teal },
    zed: { p: poly([-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]), v: 1, name: 'Villám', c: P.gold },
    tri: { p: poly([0, -0.85], [0.95, 0.75], [-0.95, 0.75], [0, -0.85]), v: 1, name: 'Piramis', c: P.pink, closed: true },
    quad: { p: poly([-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8], [-0.8, -0.8]), v: 1, name: 'Doboz', c: '#ff9a3d', closed: true },
    wave: { p: poly([-1, 0.6], [-0.5, -0.6], [0, 0.6], [0.5, -0.6], [1, 0.6]), v: 2, name: 'Hullám', c: P.blue },
    star: { p: star, v: 2, name: 'Csillag', c: P.gold, closed: true },
    circ: { p: circ(24), v: 3, name: 'Pajzs', c: P.green, closed: true },
  };
  function resample(pts, n) {
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    const st = len / (n - 1), out = [{ x: pts[0].x, y: pts[0].y }];
    let acc = 0, a = pts[0];
    for (let i = 1; i < pts.length; i++) {
      let b = pts[i], d = Math.hypot(b.x - a.x, b.y - a.y);
      while (acc + d >= st && d > 0) {
        const k = (st - acc) / d;
        a = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
        out.push(a);
        d = Math.hypot(b.x - a.x, b.y - a.y);
        acc = 0;
        if (out.length >= n) return out;
      }
      acc += d;
      a = b;
      b = null;
    }
    while (out.length < n) out.push({ x: a.x, y: a.y });
    return out;
  }
  function norm(pts) {
    const p = resample(pts, N);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, cx = 0, cy = 0;
    for (const q of p) {
      x0 = Math.min(x0, q.x);
      x1 = Math.max(x1, q.x);
      y0 = Math.min(y0, q.y);
      y1 = Math.max(y1, q.y);
      cx += q.x / N;
      cy += q.y / N;
    }
    const w = x1 - x0, h = y1 - y0, s = Math.max(w, h) || 1;
    // közel négyzetes alakoknál külön nyújtunk (a gyerekrajz sosem pont olyan széles, mint magas), vonalnál nem
    const sx = w / s > 0.45 && h / s > 0.45 ? w : s, sy = w / s > 0.45 && h / s > 0.45 ? h : s;
    return p.map((q) => ({ x: (q.x - cx) / sx, y: (q.y - cy) / sy }));
  }
  for (const k of Object.keys(GL)) GL[k].n = norm(GL[k].p);
  function likeness(pts, g) {
    const a = norm(pts), b = g.n;
    const err = (sh, rev) => {
      let e = 0;
      for (let i = 0; i < N; i++) {
        const j = (((rev ? -i : i) + sh) % N + N) % N, q = b[j];
        e += Math.hypot(a[i].x - q.x, a[i].y - q.y);
      }
      return e / N;
    };
    let best = Math.min(err(0, false), err(N - 1, true));
    if (g.closed) for (let s = 0; s < N; s += 2) best = Math.min(best, err(s, false), err(s, true));
    return U.clamp(1 - best / 0.42, 0, 1);
  }
  TT.glyphs = { GL, likeness };
  function glyph(ctx, g, x, y, s, color, w) {
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    g.p.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](x + q.x * s, y + q.y * s));
    ctx.lineWidth = (w || 7) + 6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = w || 7;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
  }
  class Draw extends Mode {
    begin() {
      this.hand3 = [];
      for (let v = 0; v < 3; v++) this.hand3.push(this.deal(v));
      this.pts = [];
      this.id = null;
      this.nextFoe = 5;
      this.fly = [];
      this.a = null;
    }
    deal(v) {
      const L = Object.keys(GL).filter((k) => GL[k].v === v && !this.hand3.includes(k));
      return U.pick(L.length ? L : Object.keys(GL).filter((k) => GL[k].v === v));
    }
    cards() {
      const w = 108, g = 14, x0 = TT.W / 2 - (3 * w + 2 * g) / 2;
      return this.hand3.map((k, i) => ({ k, i, x: x0 + i * (w + g) + w / 2, y: TT.BOT - 74, w, h: 112 }));
    }
    idle(dt) {
      this.fly.forEach((f) => { f.t += dt; });
      this.fly = this.fly.filter((f) => f.t < 0.5);
      this.pts = [];
      this.id = null;
    }
    step(dt) {
      this.fly.forEach((f) => { f.t += dt; });
      this.fly = this.fly.filter((f) => f.t < 0.5);
      const def = this.coming(this.a);
      if (!def) {
        this.a = null;
        this.nextFoe -= dt;
        if (this.nextFoe <= 0) {
          this.T = 2.2 - this.k * 0.65 + this.easy * 0.7;
          this.a = this.foeAct(30, this.T);
          this.nextFoe = this.a ? 3.6 - this.k * 1.2 + this.easy : 0.8;
          if (this.a) TT.audio.sfx('cue');
        }
      }
      const p = this.touches()[0];
      if (p && this.id == null) {
        this.id = p.id;
        this.pts = [{ x: p.sx, y: p.sy }];
      }
      const cur = TT.input.pointers.get(this.id);
      if (cur) {
        const l = this.pts[this.pts.length - 1];
        if (Math.hypot(cur.x - l.x, cur.y - l.y) > 5) {
          this.pts.push({ x: cur.x, y: cur.y });
          if (this.pts.length % 3 === 0) TT.fx.spawn(cur.x, cur.y, { color: '#ffffff', shape: 'star', size: 5, life: 0.35, vy: 20 });
        }
      } else if (this.id != null) {
        this.id = null;
        this.judge();
        this.pts = [];
      }
    }
    judge() {
      let len = 0;
      for (let i = 1; i < this.pts.length; i++) len += Math.hypot(this.pts[i].x - this.pts[i - 1].x, this.pts[i].y - this.pts[i - 1].y);
      if (len < 70) return;
      const def = this.coming(this.a), list = def ? ['circ'] : this.hand3;
      const res = list.map((k) => ({ k, s: likeness(this.pts, GL[k]) })).sort((a, b) => b.s - a.s)[0];
      const c = this.pts.reduce((o, q) => ({ x: o.x + q.x / this.pts.length, y: o.y + q.y / this.pts.length }), { x: 0, y: 0 });
      if (res.s < (this.easy ? 0.42 : 0.5)) {
        this.say(def ? 'KÖRT RAJZOLJ!' : 'NEM ISMERTEM FEL…', '#ff8a80', c.x, c.y);
        TT.audio.sfx('error');
        this.miss();
        return;
      }
      const g = GL[res.k];
      this.fly.push({ k: res.k, x: c.x, y: c.y, t: 0, def });
      TT.audio.sfx('magic');
      const fine = res.s > 0.78;
      this.say(fine ? 'GYÖNYÖRŰ!' : 'SZÉP!', fine ? P.gold : '#ffffff', c.x, c.y - 70, 26);
      this.cheer(5);
      if (def) {
        this.a.res = fine ? 'perfect' : 'block';
        return;
      }
      this.strike([10, 19, 30][g.v] * (0.7 + 0.5 * res.s), g.v, { crit: fine && g.v === 2 });
      const i = this.hand3.indexOf(res.k);
      this.hand3[i] = null;
      this.hand3[i] = this.deal(g.v);
    }
    draw(ctx) {
      const def = this.coming(this.a) && !this.a.res;
      if (def) {
        const cx = TT.W / 2, cy = TT.BOT - 150, s = 62 + Math.sin(TT.time * 8) * 4;
        glyph(ctx, GL.circ, cx, cy, s, P.red, 13);
        D.icon(ctx, 'shield', cx, cy, 52, '#ffffff');
        this.label(ctx, 'RAJZOLJ KÖRT! PAJZS!', TT.BOT - 40, '#ffb0a4');
        timeBar(ctx, cx, cy - 92, 230, this.left(this.a) / this.T);
      } else {
        for (const b of this.cards()) {
          const g = GL[b.k];
          card(ctx, b.x, b.y, b.w, b.h, P.cream, { band: g.c, bandH: 24 });
          D.text(ctx, g.name, b.x, b.y - b.h / 2 + 13, { size: 15, align: 'center', color: INK, stroke: false, display: true });
          glyph(ctx, g, b.x, b.y + 5, 25, g.c, 6);
          for (let i = 0; i <= g.v; i++) D.icon(ctx, 'fight', b.x + (i - g.v / 2) * 19, b.y + 43, 16, P.red);
        }
        if (!this.pts.length) this.label(ctx, 'RAJZOLD LE BÁRMELYIKET!', TT.BOT - 158);
      }
      if (this.pts.length > 1) {
        ctx.save();
        ctx.lineCap = ctx.lineJoin = 'round';
        for (const [c, w] of [[INK, 22], [def ? P.green : '#7ff0ff', 13], ['#ffffff', 5]]) {
          ctx.beginPath();
          this.pts.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](q.x, q.y));
          ctx.lineWidth = w;
          ctx.strokeStyle = c;
          ctx.stroke();
        }
        ctx.restore();
      }
      for (const f of this.fly) {
        const e = U.ease.inOutQuad(f.t / 0.5), to = f.def ? this.me : this.foe;
        ctx.save();
        ctx.globalAlpha = 1 - e * 0.4;
        glyph(ctx, GL[f.k], U.lerp(f.x, to.x, e), U.lerp(f.y, to.y - 55 * to.s, e), 70 * (1 - e * 0.45), GL[f.k].c, 12);
        ctx.restore();
      }
      if (!this.good && !this.pts.length && !def) {
        const g = GL[this.hand3[0]], u = U.clamp(((this.t * 0.55) % 1) * 1.3, 0, 1), q = resample(g.p, 30)[Math.min(29, Math.floor(u * 30))];
        ctx.globalAlpha = 0.6;
        glyph(ctx, g, TT.W / 2, TT.BOT - 230, 48, '#ffffff', 5);
        ctx.globalAlpha = 1;
        hand(ctx, TT.W / 2 + q.x * 48, TT.BOT - 230 + q.y * 48, u < 1);
      }
    }
  }
  reg('draw', 'VARÁZSRAJZ', '#33a9ff', 'brush', [
    'Rajzold le az ujjaddal valamelyik jelet a képernyőre!',
    'A bonyolultabb jel nagyobbat üt, a szép rajz még többet.',
    'Ha az ellenfél támad, rajzolj gyorsan egy KÖRT: az a pajzsod!',
  ], Draw, (ctx, t, w, h) => {
    const L = ['zed', 'star', 'circ'], g = GL[L[Math.floor(t * 0.4) % 3]], u = U.clamp(((t * 0.4) % 1) * 1.35, 0, 1), P2 = resample(g.p, 60).map((q) => ({ x: w / 2 + q.x * 70, y: h / 2 - 8 + q.y * 70 }));
    ctx.globalAlpha = 0.25;
    glyph(ctx, g, w / 2, h / 2 - 8, 70, '#ffffff', 6);
    ctx.globalAlpha = 1;
    const n = Math.max(2, Math.floor(u * 60));
    ribbon(ctx, P2.slice(0, n), g.c, 13);
    hand(ctx, P2[Math.min(59, n)].x, P2[Math.min(59, n)].y, u < 1);
  });

  // ======================= 8. TÚLÉLŐ (kitérés) =======================
  class Dodge extends Mode {
    begin() {
      this.x = -2.5;
      this.items = [];
      this.nm = 0.8;
      this.no = 0.5;
      this.nw = 7;
      this.orbs = 0;
      this.wall = null;
      this.vx = 0;
    }
    get X0() { return -4.3; }
    get X1() { return 1.0; }
    // képernyő-x → színpad-x
    toX(sx) {
      const a = this.scr(-3, 0), b = this.scr(0, 0);
      return -3 + ((sx - a.x) / (b.x - a.x)) * 3;
    }
    place() {
      this.off[0].x = this.x + 2.5;
    }
    idle() {
      this.place();
    }
    step(dt) {
      const p = this.touches()[0], I = TT.input;
      let to = p ? U.clamp(this.toX(p.x), this.X0, this.X1) : this.x;
      if (I.act('left')) to = this.X0;
      if (I.act('right')) to = this.X1;
      const sp = 7.6 * this.boost(this.me), old = this.x;
      this.x = U.approach(this.x, to, sp * dt);
      this.vx = (this.x - old) / Math.max(dt, 1e-4);
      const run = Math.abs(this.vx) > 0.5;
      this.off[0].y = run ? Math.abs(Math.sin(this.t * 17)) * 0.16 : 0;
      this.me.headTo = run ? (this.vx > 0 ? 1.45 : -1.45) : null;
      this.place();
      // meteorok
      this.nm -= dt;
      if (this.nm <= 0) {
        this.nm = U.rand(0.55, 1.0) * (1.25 - this.k * 0.5 + this.easy * 0.35);
        const x = Math.random() < 0.6 ? this.x + U.rand(-0.5, 0.5) + this.vx * 0.12 : U.rand(this.X0, this.X1);
        this.items.push({ kind: 'met', x: U.clamp(x, this.X0, this.X1), t: 0, T: 1.35 - this.k * 0.4 + this.easy * 0.35, r: U.rand(0.55, 0.8) });
      }
      // energiagömbök
      this.no -= dt;
      if (this.no <= 0) {
        this.no = U.rand(0.75, 1.15);
        this.items.push({ kind: 'orb', x: U.rand(this.X0, this.X1), t: 0, T: 2.0, r: 0.5 });
      }
      // lángfal: a pálya egyik fele kigyullad
      this.nw -= dt;
      if (this.nw <= 0 && !this.wall) {
        this.nw = 8.5 - this.k * 3;
        this.wall = { s: this.x > (this.X0 + this.X1) / 2 ? 1 : 0, t: 0, T: 1.6 - this.k * 0.4 + this.easy * 0.3 };
        this.foe.pose = { name: 'ability', slot: this.slot(this.foe, 2), t0: 0 };
        TT.audio.sfx('dramatic');
      }
      const w = this.wall, mid = (this.X0 + this.X1) / 2;
      if (w) {
        w.t += dt;
        if (!w.on && w.t >= w.T) {
          w.on = true;
          this.foe.pose = null;
          TT.audio.sfx('burn');
          TT.shake(8, 0.3);
          if ((this.x > mid ? 1 : 0) === w.s) {
            this.hurtNow(24);
            this.miss();
          } else this.say('MEGÚSZTAD!', P.green, this.me.x, this.me.y - 130, 24);
        }
        if (w.on) for (let i = 0; i < 3; i++) this.vfx(U.rand(w.s ? mid : this.X0 - 0.4, w.s ? this.X1 + 0.4 : mid), 0.1, U.rand(-0.4, 0.8), { f: 'flame', colors: ['#ff3a1a', '#ff9a30', '#ffe080'], up: 3.4, life: 0.6, size: 0.8, size1: 0.15, rot: 0 });
        if (w.t > w.T + 0.7) this.wall = null;
      }
      for (const o of this.items) {
        o.t += dt;
        const u = o.t / o.T;
        if (o.kind === 'met') {
          if (Math.random() < 0.7) this.vfx(o.x + 0.1, (1 - u) * 6.5 + 0.5, 0.2, { f: 'flame', colors: ['#ff5a1a', '#ffb030'], up: 1.5, life: 0.35, size: 0.5, size1: 0.1, rot: 0 });
          if (u >= 1) {
            o.dead = true;
            this.vfx(o.x, 0.1, 0.2, { n: 12, f: 'shard', add: false, colors: ['#5a3040', '#ff6a30'], speed: 2.6, up: 3.5, grav: 12, life: 0.6, size: 0.26, spin: 7 });
            this.vfx(o.x, 0.15, 0.2, { n: 7, f: 'smoke', add: false, color: '#c8a0a8', speed: 2, flat: true, up: 0.4, life: 0.5, size: 0.5, size1: 1.1, a: 0.5, drag: 3 });
            TT.shake(3, 0.12);
            if (Math.abs(this.x - o.x) < o.r * 0.72 + 0.16) {
              this.hurtNow(16);
              this.miss();
            } else TT.audio.sfx('land');
          }
        } else if (Math.abs(this.x - o.x) < 0.72 && u > 0.55) {
          o.dead = true;
          this.orbs++;
          this.power(3);
          this.cheer(10);
          TT.audio.beep(660 + this.orbs * 110, 0.12, { type: 'triangle', vol: 0.18 });
          const q = this.scr(o.x, 0.8);
          TT.fx.burst(q.x, q.y, 10, { colors: [P.blue, '#ffffff'], shape: 'star', speed: 230, size: 7, life: 0.4 });
          if (this.orbs >= 4) {
            this.orbs = 0;
            this.strike(33, 2);
            this.say('ELLENTÁMADÁS!', P.gold);
          }
        } else if (u > 1.7) o.dead = true;
      }
      this.items = this.items.filter((o) => !o.dead);
    }
    cam(g) {
      g.x = -0.4;
      g.yaw = 0;
      g.dist = 11.8;
      g.y = 1.9;
      g.pitch = 0.17;
      g.k = 5;
    }
    ring(ctx, x, r, col, k) {
      const a = this.scr(x - r, 0), b = this.scr(x + r, 0), c = this.scr(x, 0), rx = (b.x - a.x) / 2;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, rx, rx * 0.3, 0, 0, TAU);
      ctx.fillStyle = U.rgba(col, 0.28);
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = col;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, rx * k, rx * 0.3 * k, 0, 0, TAU);
      ctx.fillStyle = U.rgba(col, 0.6);
      ctx.fill();
    }
    draw(ctx) {
      const w = this.wall, mid = (this.X0 + this.X1) / 2;
      if (w && !w.on) {
        const a = this.scr(w.s ? mid : this.X0 - 0.5, 0, 1.0), b = this.scr(w.s ? this.X1 + 0.5 : mid, 0, 1.0), c = this.scr(0, 0, -0.8);
        ctx.fillStyle = `rgba(255,50,20,${0.42 + 0.16 * Math.sin(TT.time * 14)})`;
        ctx.fillRect(a.x, c.y, b.x - a.x, a.y - c.y);
        this.label(ctx, w.s ? 'LÁNGFAL! FUSS BALRA!' : 'LÁNGFAL! FUSS JOBBRA!', TT.TOP + 170, '#ffb0a4');
        TT.modeKit.arrow(ctx, (a.x + b.x) / 2, TT.BOT - 60, 74, w.s ? 3 : 1, P.red);
      }
      for (const o of this.items) if (o.kind === 'met') this.ring(ctx, o.x, o.r, P.red, U.clamp(o.t / o.T, 0, 1));
      for (const o of this.items) {
        const u = o.t / o.T;
        if (o.kind === 'met') {
          const q = this.scr(o.x, (1 - u) * 6.5 + 0.4), r = o.r * 34;
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.rotate(o.t * 5);
          ctx.beginPath();
          for (let i = 0; i < 9; i++) ctx.lineTo(Math.cos((i / 9) * TAU) * r * (i % 2 ? 0.82 : 1.05), Math.sin((i / 9) * TAU) * r * (i % 2 ? 0.82 : 1.05));
          ctx.closePath();
          ctx.lineJoin = 'round';
          ctx.lineWidth = 8;
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.fillStyle = '#ff6a2a';
          ctx.fill();
          disc(ctx, -r * 0.25, -r * 0.2, r * 0.3, '#ffc04a', 0);
          disc(ctx, r * 0.35, r * 0.3, r * 0.2, '#8a2a20', 0);
          ctx.restore();
        } else {
          const y = u < 1 ? (1 - U.ease.outQuad(Math.min(1, u))) * 5.5 + 0.75 : 0.75, q = this.scr(o.x, y);
          ctx.globalAlpha = u > 1.35 ? (Math.sin(TT.time * 26) > 0 ? 1 : 0.3) : 1;
          disc(ctx, q.x, q.y, 23, P.blue, 4);
          D.icon(ctx, 'bolt', q.x, q.y, 28, '#ffffff');
          ctx.globalAlpha = 1;
        }
      }
      // begyűjtött gömbök
      const y = TT.BOT - 36, x0 = TT.L + 40;
      for (let i = 0; i < 4; i++) {
        disc(ctx, x0 + i * 46, y, 18, i < this.orbs ? P.blue : '#4a4170', 4);
        D.icon(ctx, 'bolt', x0 + i * 46, y, 22, i < this.orbs ? '#ffffff' : '#2b1f5c');
      }
      const p = this.touches()[0];
      if (p) {
        const q = this.scr(U.clamp(this.toX(p.x), this.X0, this.X1), 0);
        ctx.beginPath();
        ctx.ellipse(q.x, q.y, 26, 9, 0, 0, TAU);
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      } else if (this.good < 1) {
        const u = Math.sin(this.t * 2), q = this.scr(-2 + u * 1.6, 0);
        this.label(ctx, 'HÚZD AZ UJJAD, ÉS FUSS!', TT.BOT - 34);
        hand(ctx, q.x, q.y + 44, true);
      }
    }
  }
  reg('dodge', 'TÚLÉLŐ', '#f5402c', 'hurt', [
    'Tartsd az ujjad a képernyőn: a figurád arra fut, amerre húzod.',
    'Kerüld ki a tüzes köveket és a lángfalat!',
    'Szedj össze 4 kék gömböt, és hatalmas ellentámadás jön!',
  ], Dodge, (ctx, t, w, h) => {
    const u = (t * 0.5) % 1, x = w * (0.32 + 0.28 * Math.sin(t * 2.2)), y = h * 0.74;
    dolls(ctx, w, h, { ax: x / w });
    const mx = w * 0.2, my = U.lerp(-20, y - 14, (u * 1.6) % 1);
    disc(ctx, mx, my, 17, '#ff6a2a', 4);
    disc(ctx, w * 0.52, y - 60 - 40 * (1 - u), 16, P.blue, 4);
    D.icon(ctx, 'bolt', w * 0.52, y - 60 - 40 * (1 - u), 20, '#ffffff');
    hand(ctx, x, h - 42, true);
  });

  // ======================= 9. KURBLIÁGYÚ =======================
  class Crank extends Mode {
    begin() {
      this.pr = 0;
      this.a0 = null;
      this.rot = 0;
      this.zone = 0.62;
      this.hot = 0;
      this.nextFoe = 5;
      this.pull = 0;
      this.pid = null;
      this.a = null;
      this.kick = 0;
    }
    wheel() { return { x: TT.R - 150, y: TT.BOT - 142, r: 112 }; }
    fire() { return { x: TT.L + 116, y: TT.BOT - 98, r: 76 }; }
    chain() { return { x: TT.W / 2, y: TT.TOP + 150 + this.pull, len: 120 }; }
    idle(dt) {
      this.kick = Math.max(0, this.kick - dt * 3);
      this.sup = { x: TT.L + 262, y: TT.BOT - 60 };
      if (!this.a) this.pull = U.approach(this.pull, 0, dt * 420);
    }
    step(dt) {
      this.idle(dt);
      const W = this.wheel(), F = this.fire(), I = TT.input;
      // tekerés: bármelyik ujj a keréken
      const p = this.touches().find((q) => q.id !== this.pid && Math.hypot(q.sx - W.x, q.sy - W.y) < W.r + 42);
      if (this.hot > 0) {
        this.hot -= dt;
        this.pr = U.approach(this.pr, 0, dt * 1.4);
        if (Math.random() < 0.5) TT.fx.spawn(W.x + U.rand(-60, 60), W.y - 40, { color: '#ffffff', shape: 'circle', size: 10, life: 0.6, vy: -160 });
      } else if (p) {
        const a = Math.atan2(p.y - W.y, p.x - W.x);
        if (this.a0 != null && this.aid === p.id) {
          let d = a - this.a0;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          this.rot += d;
          const add = Math.min(Math.abs(d), 1.2) * 0.047 * this.boost(this.me);
          const b = Math.floor(this.pr * 12);
          this.pr += add;
          if (Math.floor(this.pr * 12) !== b) TT.audio.beep(180 + this.pr * 420, 0.05, { type: 'square', vol: 0.05 });
        }
        this.a0 = a;
        this.aid = p.id;
      } else this.a0 = null;
      if (I.act('right')) this.pr += dt * 0.5;
      if (!this.hot || this.hot <= 0) {
        this.hot = 0;
        this.pr = Math.max(0, this.pr - dt * 0.05);
        if (this.pr >= 1) {
          this.hot = 1.5;
          this.miss();
          this.say('TÚLHEVÜLT!', '#ff8a80', W.x - 20, W.y - 150);
          TT.audio.sfx('burn');
          TT.shake(8, 0.4);
        }
        if ((this.tapAt(F.x, F.y, F.r + 16) || I.hit('b1')) && this.pr > 0.12) {
          const z = 0.11 + this.easy * 0.03, ok = Math.abs(this.pr - this.zone) < z;
          this.strike(ok ? 24 + this.pr * 20 : this.pr * 25, ok ? 2 : this.pr > 0.4 ? 1 : 0, { wind: 0.08, crit: ok && this.pr > 0.75 });
          this.kick = 1;
          TT.audio.sfx('hit2');
          TT.shake(6, 0.2);
          if (ok) {
            this.say('TELI NYOMÁS!', P.gold);
            this.cheer(4);
          } else this.miss();
          this.pr = 0;
          this.zone = U.rand(0.5, 0.86);
        }
      }
      // támadás: húzd le a pajzsredőnyt
      if (this.a && !this.coming(this.a)) {
        this.a = null;
        this.pid = null;
      }
      if (!this.a) {
        this.nextFoe -= dt;
        if (this.nextFoe <= 0) {
          this.T = 2.1 - this.k * 0.6 + this.easy * 0.5;
          this.a = this.foeAct(27, this.T);
          this.nextFoe = this.a ? 4.2 - this.k * 1.5 + this.easy : 0.8;
          this.pull = 0;
          this.locked = false;
          if (this.a) TT.audio.sfx('cue');
        }
        return;
      }
      if (this.locked) return;
      const C = this.chain();
      if (this.pid == null) {
        const t = this.taps().find((q) => Math.hypot(q.x - C.x, q.y - C.y) < 74);
        if (t) {
          this.pid = t.id;
          this.py = t.y - this.pull;
        }
      }
      const h = I.pointers.get(this.pid);
      if (h) this.pull = U.clamp(h.y - this.py, 0, C.len);
      else {
        this.pid = null;
        this.pull = U.approach(this.pull, 0, dt * 300);
      }
      if (I.act('down')) this.pull += dt * 400;
      if (this.pull >= C.len) {
        this.locked = true;
        this.a.res = this.left(this.a) < this.T * 0.5 ? 'perfect' : 'block';
        TT.audio.sfx('shield');
        TT.shake(4, 0.15);
      }
    }
    draw(ctx) {
      const W = this.wheel(), F = this.fire();
      // redőny
      if (this.a || this.pull > 2) {
        const C = this.chain(), y0 = TT.TOP + 88, st = this.locked;
        const gx = this.me.x + 74 * this.me.s, gh = (this.me.y + 8 - y0 - 20) * (st ? 1 : (this.pull / C.len) * 0.85);
        if (gh > 4) {
          D.slab(ctx, gx - 17, y0 + 24, 34, gh, { fill: st ? P.green : P.blue, lip: 5, line: 4, r: 6 });
          ctx.fillStyle = 'rgba(21,12,51,0.35)';
          for (let y = y0 + 42; y < y0 + 18 + gh; y += 22) ctx.fillRect(gx - 15, y, 30, 4);
        }
        ctx.strokeStyle = INK;
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(C.x, y0);
        ctx.lineTo(C.x, C.y);
        ctx.stroke();
        ctx.strokeStyle = '#d8d2ea';
        ctx.lineWidth = 5;
        ctx.setLineDash([9, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        const pu = st ? 0 : Math.sin(TT.time * 12) * 3;
        disc(ctx, C.x, C.y, 38 + pu, st ? P.green : P.red, 5);
        D.icon(ctx, 'shield', C.x, C.y, 42, '#ffffff');
        if (this.a && !st) {
          ctx.beginPath();
          ctx.arc(C.x, C.y, 54, -Math.PI / 2, -Math.PI / 2 + TAU * U.clamp(this.left(this.a) / this.T, 0, 1));
          ctx.lineWidth = 14;
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.lineWidth = 7;
          ctx.strokeStyle = P.gold;
          ctx.stroke();
          TT.modeKit.arrow(ctx, C.x, C.y + 92 + Math.sin(TT.time * 9) * 7, 44, 2, P.red);
          this.label(ctx, 'HÚZD LE A PAJZSOT!', TT.TOP + 336, '#ffb0a4');
        }
      }
      // nyomásmérő
      const gx = W.x - 176, gb = TT.BOT - 34, gh = 200;
      D.slab(ctx, gx - 22, gb - gh - 10, 44, gh + 20, { fill: '#241a4e', lip: 5, line: 4, r: 14 });
      const z = 0.11 + this.easy * 0.03;
      ctx.fillStyle = P.red;
      ctx.fillRect(gx - 14, gb - gh, 28, gh * 0.06);
      ctx.fillStyle = P.green;
      ctx.fillRect(gx - 14, gb - gh * Math.min(1, this.zone + z), 28, gh * z * 2);
      const k = U.clamp(this.pr, 0, 1);
      ctx.fillStyle = this.hot > 0 ? P.red : P.gold;
      ctx.fillRect(gx - 7, gb - gh * k, 14, gh * k);
      TT.modeKit.arrow(ctx, gx - 33, gb - gh * k, 28, 1, '#ffffff');
      // kerék
      ctx.save();
      ctx.translate(W.x, W.y);
      disc(ctx, 0, 6, W.r, INK, 5);
      disc(ctx, 0, 0, W.r, this.hot > 0 ? '#8d86a6' : P.blue, 5);
      disc(ctx, 0, 0, W.r - 26, '#241a4e', 4);
      ctx.rotate(this.rot);
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.rotate(TAU / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(W.r - 16, 0);
        ctx.lineWidth = 26;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.lineWidth = 17;
        ctx.strokeStyle = this.hot > 0 ? '#8d86a6' : P.blue;
        ctx.stroke();
      }
      disc(ctx, W.r - 13, 0, 25, P.red, 5);
      disc(ctx, 0, 0, 21, P.cream, 5);
      ctx.restore();
      // tűzgomb
      const rdy = this.pr > 0.12 && this.hot <= 0, inz = Math.abs(this.pr - this.zone) < z;
      if (inz) {
        D.star(ctx, F.x, F.y, F.r + 26 + Math.sin(TT.time * 14) * 4, F.r + 6, 14, TT.time);
        ctx.lineWidth = 8;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = P.gold;
        ctx.fill();
      }
      D.roundButton(ctx, F.x, F.y, F.r - this.kick * 6, '', { color: rdy ? 'red' : 'grey', pressed: this.kick > 0.5 });
      D.icon(ctx, 'hurt', F.x, F.y - 14, 56, '#ffffff');
      D.text(ctx, 'TŰZ!', F.x, F.y + 34, { size: 29, align: 'center', display: true, lw: 5 });
      if (!this.good) {
        const an = this.t * 4;
        if (!inz) hand(ctx, W.x + Math.cos(an) * (W.r - 14), W.y + Math.sin(an) * (W.r - 14), true);
        else hand(ctx, F.x + 16, F.y + 14, Math.sin(TT.time * 12) > 0);
        if (!this.a) this.label(ctx, inz ? 'MOST! TŰZ!' : 'TEKERD A KEREKET KÖRBE!', TT.BOT - 34);
      }
    }
  }
  reg('crank', 'KURBLIÁGYÚ', '#28c9b4', 'gear', [
    'Tekerd az ujjaddal a kereket körbe-körbe, hogy nőjön a nyomás!',
    'A ZÖLD résznél nyomd meg a TŰZ gombot. Vigyázz: tele tartállyal túlhevül!',
    'Ha támadnak, húzd le a láncot: leereszkedik a pajzs.',
  ], Crank, (ctx, t, w, h) => {
    const u = (t * 0.4) % 1, a = t * 6, cx = w * 0.66, cy = h / 2, fire = u > 0.75;
    disc(ctx, cx, cy, 64, P.blue, 5);
    disc(ctx, cx, cy, 44, '#241a4e', 4);
    const an = fire ? 0.6 : a;
    disc(ctx, cx + Math.cos(an) * 54, cy + Math.sin(an) * 54, 16, P.red, 4);
    disc(ctx, 56, h - 62, 38, u > 0.6 ? P.red : '#8d86a6', 5);
    D.icon(ctx, 'hurt', 56, h - 62, 42, '#ffffff');
    D.rr(ctx, 40, 30, 32, 100, 8);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.fillStyle = P.green;
    ctx.fillRect(45, 48, 22, 26);
    ctx.fillStyle = P.gold;
    const k = fire ? 0 : U.clamp(u / 0.65, 0, 1) * 72;
    ctx.fillRect(51, 126 - k, 10, k);
    if (fire) hand(ctx, 66, h - 52, true);
    else hand(ctx, cx + Math.cos(an) * 54, cy + Math.sin(an) * 54, true);
  });

  // ======================= 10. VILLÁMPÁRBAJ =======================
  class Duel extends Mode {
    begin() {
      this.ph = 'wait';
      this.mk();
      this.tg = [];
      this.dark = 0;
      this.off[0].x = -0.6;
      this.off[1].x = 0.6;
    }
    mk() {
      this.w = U.rand(0.9, 2.4);
      this.fakes = Math.random() < 0.35 + this.k * 0.35 ? (Math.random() < this.k ? 2 : 1) : 0;
    }
    spot() {
      let q, n = 0;
      do q = { x: TT.W / 2 + U.rand(-1, 1) * Math.min(330, TT.VW / 2 - 130), y: U.rand(TT.TOP + 210, TT.BOT - 90) };
      while (n++ < 20 && this.tg.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 170));
      return q;
    }
    idle(dt) {
      this.dark = U.approach(this.dark, 0, dt * 3);
    }
    step(dt) {
      this.dark = U.approach(this.dark, this.ph === 'res' ? 0.15 : 1, dt * 3);
      const taps = this.taps();
      if (this.ph === 'wait') {
        if (this.foe.action || this.me.action || this.q.length) return;
        this.w -= dt;
        if (taps.length) {
          this.fail('TÚL KORÁN!');
          return;
        }
        if (this.w > 0) return;
        if (this.fakes > 0) {
          this.fakes--;
          this.tg = [Object.assign(this.spot(), { fake: true, t: 0 })];
          this.ph = 'fake';
          this.w = 0.85 - this.k * 0.2;
          TT.audio.sfx('cue');
        } else {
          const n = this.combo >= 6 ? 3 : this.combo >= 3 ? 2 : 1;
          this.tg = [];
          for (let i = 0; i < n; i++) this.tg.push(Object.assign(this.spot(), { t: 0 }));
          this.ph = 'go';
          this.gt = 0;
          this.T = (1.2 - this.k * 0.42 + this.easy * 0.35) * (1 + (n - 1) * 0.55);
          TT.audio.sfx('go');
        }
      } else if (this.ph === 'fake') {
        this.tg.forEach((o) => { o.t += dt; });
        this.w -= dt;
        if (taps.length) this.fail('AZ JOKER VOLT!');
        else if (this.w <= 0) {
          this.tg = [];
          this.ph = 'wait';
          this.w = U.rand(0.4, 1.4);
          this.good++;
        }
      } else if (this.ph === 'go') {
        this.gt += dt;
        this.tg.forEach((o) => { o.t += dt; });
        for (const t of taps) {
          const o = this.tg.find((q) => !q.hit && Math.hypot(q.x - t.x, q.y - t.y) < 78);
          if (!o) continue;
          o.hit = true;
          TT.fx.burst(o.x, o.y, 16, { colors: [P.gold, '#ffffff'], shape: 'star', speed: 340, size: 9, life: 0.5 });
          TT.audio.sfx('hit');
        }
        if (TT.input.hit('ok')) this.tg.forEach((o) => { o.hit = true; });
        if (this.tg.every((o) => o.hit)) {
          const k = 1 - this.gt / this.T, ms = Math.round(this.gt * 1000), n = this.tg.length;
          this.strike((24 + 20 * k) * (1 + (n - 1) * 0.25), k > 0.5 ? 2 : 1, { wind: 0.05, crit: k > 0.62 });
          this.say(`${ms} ms!`, k > 0.6 ? P.gold : '#ffffff', TT.W / 2, TT.TOP + 220, 44);
          this.cheer(4);
          TT.slowmo(0.25, 0.25);
          this.next(0.9);
        } else if (this.gt > this.T) this.fail('LASSÚ!');
      } else if ((this.w -= dt) <= 0 && !this.foe.action && !this.me.action) {
        this.ph = 'wait';
        this.mk();
      }
    }
    next(w) {
      this.tg = [];
      this.ph = 'res';
      this.w = w;
    }
    fail(s) {
      this.miss();
      this.say(s, '#ff8a80', TT.W / 2, TT.TOP + 220, 40);
      TT.audio.sfx('error');
      this.foeAct(25, 0.45);
      this.next(1);
    }
    cam(g) {
      g.x = 0;
      g.yaw = 0;
      g.dist = 10.4;
      g.y = 1.35;
      g.pitch = 0.05;
    }
    draw(ctx) {
      if (this.dark > 0) {
        D.fill(ctx, `rgba(8,3,28,${0.42 * this.dark})`);
        ctx.fillStyle = INK;
        const h = 34 * this.dark;
        ctx.fillRect(TT.L, TT.BOT - h, TT.VW, h);
      }
      if (this.ph === 'wait') {
        const n = 1 + (Math.floor(TT.time * 2.4) % 3);
        this.label(ctx, 'VÁRJ' + '.'.repeat(n), TT.BOT - 76);
      }
      for (const o of this.tg) {
        if (o.hit) continue;
        const s = U.ease.outBack(U.clamp(o.t / 0.12, 0, 1));
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.scale(s, s);
        if (o.fake) {
          ctx.rotate(Math.sin(o.t * 9) * 0.12);
          card(ctx, 0, 0, 92, 118, P.violet, {});
          D.icon(ctx, 'ko', 0, -8, 56, INK);
          D.text(ctx, 'JOKER', 0, 41, { size: 19, align: 'center', color: INK, stroke: false, display: true });
        } else {
          const k = 1 - this.gt / this.T;
          ctx.beginPath();
          ctx.arc(0, 0, 60 + 46 * k, 0, TAU);
          ctx.lineWidth = 10;
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.lineWidth = 5;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
          D.star(ctx, 0, 0, 74, 46, 12, o.t * 2);
          ctx.lineJoin = 'round';
          ctx.lineWidth = 10;
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.fillStyle = P.red;
          ctx.fill();
          D.text(ctx, 'MOST!', 0, 2, { size: 34, align: 'center', color: '#ffffff', lw: 7, display: true });
        }
        ctx.restore();
      }
      if (!this.good && this.ph === 'go' && this.tg[0]) hand(ctx, this.tg[0].x + 18, this.tg[0].y + 22 + Math.sin(TT.time * 12) * 6, Math.sin(TT.time * 12) < 0);
    }
  }
  reg('duel', 'VILLÁMPÁRBAJ', '#c06bff', 'bolt', [
    'Várj türelmesen! Ha előbb nyomod meg, te kapsz.',
    'Amikor felvillan a MOST!, csapj rá, amilyen gyorsan csak tudsz!',
    'A lila JOKER becsap: ahhoz NE nyúlj!',
  ], Duel, (ctx, t, w, h) => {
    const u = (t * 0.4) % 1;
    dolls(ctx, w, h, { bl: u > 0.88 ? 0.35 : 0 });
    if (u < 0.35) D.text(ctx, 'Várj…', w / 2, 70, { size: 28, align: 'center', display: true });
    else if (u < 0.55) {
      card(ctx, w / 2, 86, 66, 86, P.violet, {});
      D.icon(ctx, 'ko', w / 2, 82, 42, INK);
    } else if (u > 0.7 && u < 0.88) {
      D.star(ctx, w / 2, 88, 50, 32, 12, t * 3);
      ctx.lineWidth = 8;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = P.red;
      ctx.fill();
      D.text(ctx, 'MOST!', w / 2, 89, { size: 22, align: 'center', display: true });
    }
    hand(ctx, w / 2 + 14, u > 0.76 && u < 0.88 ? 100 : 150, u > 0.76 && u < 0.88);
  });

  // ======================= 11. SUGÁRHÚZÁS =======================
  class Tug extends Mode {
    begin() {
      this.pos = 0;
      this.last = -1;
      this.surge = 4.5;
      this.sur = 0;
      this.pr = [0, 0];
      this.ease = 1; // önbeállító nehézség: vesztett húzás után gyengébb, győzelem után erősebb a sugara
      this.noCombo = true;
      this.off[0].x = -0.5;
      this.off[1].x = 0.5;
    }
    pads() { return [{ x: TT.L + 118, y: TT.BOT - 104, r: 84 }, { x: TT.R - 118, y: TT.BOT - 104, r: 84 }]; }
    held(b) {
      return this.touches().some((p) => Math.hypot(p.x - b.x, p.y - b.y) < b.r + 30);
    }
    idle(dt) {
      this.pr = this.pr.map((v) => Math.max(0, v - dt * 6));
      this.sup = { x: TT.W / 2, y: TT.BOT - 62 };
      this.on = false;
    }
    step(dt) {
      this.idle(dt);
      const B = this.pads(), I = TT.input;
      if (this.q.length || this.me.action || this.foe.action) return;
      this.on = true;
      const lane = [I.hit('left') || !!this.tapAt(B[0].x, B[0].y, B[0].r + 30), I.hit('right') || !!this.tapAt(B[1].x, B[1].y, B[1].r + 30)];
      const hold = this.held(B[0]) && this.held(B[1]) || I.act('block');
      this.surge -= dt;
      if (this.sur > 0) {
        // erőlöket: két ujjal kell megtartani
        this.sur -= dt;
        this.pos += dt * (hold ? 0.1 : -(0.62 + this.k * 0.4 - this.easy * 0.2));
        // aki nem tartja, azt meg is égeti a sugár
        this.loose = hold ? 0 : (this.loose || 0) + dt;
        if (this.loose > 0.62 - this.k * 0.12 + this.easy * 0.2) {
          this.loose = -9;
          this.hurtNow(19);
        }
        if (this.sur <= 0) {
          if (hold) this.cheer(2);
          this.surge = U.rand(3.6, 5.4);
        }
      } else {
        lane.forEach((on, i) => {
          if (!on) return;
          this.pr[i] = 1;
          this.pos += (i !== this.last ? 0.064 : 0.022) * this.boost(this.me) * (1 + this.easy * 0.2);
          this.last = i;
          this.good++;
          this.power(0.5);
          TT.audio.beep(200 + (this.pos + 1) * 260, 0.06, { type: 'sawtooth', vol: 0.05 });
        });
        // vesztésre állva kicsit lassabban csúszik, hogy vissza lehessen hozni
        this.pos -= dt * (0.2 + this.k * 0.26 - this.easy * 0.08) * this.ease * (this.pos < 0 ? 1 + this.pos * 0.4 : 1);
        if (this.surge <= 0) {
          this.sur = 1.35;
          this.loose = 0;
          TT.audio.sfx('super');
        }
      }
      this.spark(dt);
      if (this.pos >= 1) {
        this.release();
        this.strike(80, 2, { crit: true, wind: 0.05 });
        this.say('ÁTTÖRTÉL!', P.gold, null, null, 44);
        TT.shake(12, 0.4);
        this.ease = Math.min(1.15, this.ease + 0.07);
        this.pos = -0.1;
      } else if (this.pos <= -1) {
        this.release();
        this.foeAct(38, 0.35);
        this.say('ÁTTÖRT RAJTAD!', '#ff8a80', null, null, 40);
        this.ease = Math.max(0.5, this.ease - 0.17);
        this.pos = 0.12;
      }
      this.pos = U.clamp(this.pos, -1, 1);
    }
    release() {
      this.pause = 0.5;
    }
    ends() {
      const a = this.me, b = this.foe;
      return [{ x: a.x + 24 * a.s, y: a.y - 38 * a.s }, { x: b.x - 24 * b.s, y: b.y - 38 * b.s }];
    }
    spark(dt) {
      if (Math.random() > dt * 40) return;
      const x = U.lerp(-1.9, 1.9, (this.pos + 1) / 2);
      this.vfx(x, 1.15, 0.2, { n: 2, f: 'spark', colors: ['#ffffff', '#7ff0ff', '#ffb0a0'], speed: 4.5, life: 0.35, size: 0.2, stretch: 0.25 });
    }
    cam(g) {
      g.x = 0;
      g.yaw = 0;
      g.dist = 10.2;
      g.y = 1.3;
      g.pitch = 0.07;
    }
    beam(ctx, a, b, c, w) {
      ctx.lineCap = 'round';
      for (const [col, k] of [[INK, w + 11], [c, w], ['#ffffff', w * 0.42]]) {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        for (let i = 1; i <= 10; i++) {
          const u = i / 10;
          ctx.lineTo(U.lerp(a.x, b.x, u), U.lerp(a.y, b.y, u) + Math.sin(TT.time * 40 + i * 1.7) * 4 * Math.sin(u * Math.PI));
        }
        ctx.lineWidth = k * (1 + Math.sin(TT.time * 33) * 0.06);
        ctx.strokeStyle = col;
        ctx.stroke();
      }
    }
    draw(ctx) {
      const B = this.pads(), [a, b] = this.ends(), sur = this.sur > 0;
      if (this.on) {
        const m = { x: U.lerp(a.x + 26, b.x - 26, (this.pos + 1) / 2), y: (a.y + b.y) / 2 + Math.sin(TT.time * 26) * 3 };
        this.beam(ctx, a, m, P.blue, 22 + this.pos * 8);
        this.beam(ctx, b, m, P.red, 22 - this.pos * 8 + (sur ? 12 : 0));
        D.star(ctx, m.x, m.y, 48 + Math.sin(TT.time * 30) * 7, 24, 11, TT.time * 3);
        ctx.lineJoin = 'round';
        ctx.lineWidth = 9;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      // állás-sáv
      const w = 330, x = TT.W / 2, y = TT.TOP + 128;
      D.slab(ctx, x - w / 2, y, w, 22, { fill: P.red, lip: 4, line: 4, r: 9 });
      ctx.save();
      D.rr(ctx, x - w / 2, y, w, 22, 9);
      ctx.clip();
      ctx.fillStyle = P.blue;
      ctx.fillRect(x - w / 2, y, (w * (this.pos + 1)) / 2, 22);
      ctx.fillStyle = INK;
      ctx.fillRect(x - 2, y, 4, 22);
      ctx.restore();
      TT.modeKit.arrow(ctx, x - w / 2 + (w * (this.pos + 1)) / 2, y + 38, 30, 0, '#ffffff');
      B.forEach((q, i) => {
        const on = sur ? this.held(q) : this.pr[i] > 0.3, next = !sur && i !== this.last;
        const r = q.r + (next && !on ? Math.sin(TT.time * 11) * 3 : 0);
        D.roundButton(ctx, q.x, q.y, r, '', { color: sur ? (on ? 'green' : 'red') : i ? 'gold' : 'blue', pressed: on });
        const oy = on ? 6 : 0;
        if (sur) D.icon(ctx, 'shield', q.x, q.y - 10 + oy, 64, '#ffffff');
        else D.icon(ctx, 'bolt', q.x, q.y - 10 + oy, 64, INK);
        D.text(ctx, sur ? 'TARTSD!' : i ? 'JOBB' : 'BAL', q.x, q.y + 46 + oy, { size: 24, align: 'center', color: sur ? '#ffffff' : INK, stroke: sur, lw: 5, display: true });
      });
      if (sur) {
        this.label(ctx, 'ERŐLÖKET! TARTSD LENYOMVA MINDKETTŐT!', TT.BOT - 148, '#ffb0a4');
      } else if (this.good < 10) {
        this.label(ctx, 'NYOMD GYORSAN FELVÁLTVA!', TT.BOT - 148);
        const i = Math.floor(this.t * 4) % 2;
        B.forEach((q, k) => hand(ctx, q.x + (k ? -44 : 44), q.y + (k === i ? -34 : -14), k === i));
      }
    }
  }
  reg('tug', 'SUGÁRHÚZÁS', '#33a9ff', 'bolt', [
    'Két sugár feszül egymásnak. Nyomd FELVÁLTVA a bal és a jobb gombot, minél gyorsabban!',
    'Ha átnyomod az ellenfélig, óriásit sebzel. Ha ő nyomja át, te kapsz.',
    'ERŐLÖKET: tartsd lenyomva MINDKÉT gombot, amíg elmúlik!',
  ], Tug, (ctx, t, w, h) => {
    dolls(ctx, w, h * 0.78, {});
    const m = { x: w / 2 + Math.sin(t * 2) * 34, y: 84 }, i = Math.floor(t * 5) % 2;
    Tug.prototype.beam(ctx, { x: 76, y: 84 }, m, P.blue, 13);
    Tug.prototype.beam(ctx, { x: w - 76, y: 84 }, m, P.red, 13);
    disc(ctx, m.x, m.y, 14, '#ffffff', 4);
    [58, w - 58].forEach((x, k) => {
      disc(ctx, x, h - 38 + (i === k ? 3 : 0), 30, k ? P.gold : P.blue, 5);
      hand(ctx, x + 4, h - 34 + (i === k ? 0 : 14), i === k, 0.8);
    });
  });

  // ======================= 12. HOL A CSUKLYÁS? =======================
  class Shell extends Mode {
    begin() {
      this.round(0.4);
    }
    round(w) {
      const n = this.combo >= 5 ? 5 : this.combo >= 2 ? 4 : 3;
      this.n = n;
      this.cs = Array.from({ length: n }, (_, i) => ({ s: i, x: i, y: 0, face: 1, real: false }));
      this.cs[Math.floor(Math.random() * n)].real = true;
      const pool = this.c.sides[1].fighters.map((f) => f.id).filter((id) => id !== this.foe.id);
      this.cs.forEach((c, i) => { c.id = c.real ? this.foe.id : pool.length ? pool[i % pool.length] : 'gizmo'; });
      this.ph = 'show';
      this.w = w + 1.1;
      this.sw = null;
      this.left_ = 4 + Math.min(6, this.combo) + Math.round(this.k * 3) - this.easy * 2;
      this.spd = Math.max(0.17, 0.46 - this.k * 0.16 - this.combo * 0.02 + this.easy * 0.08);
    }
    sx(s) {
      return TT.W / 2 + (s - (this.n - 1) / 2) * Math.min(136, (TT.VW - 190) / this.n);
    }
    idle() {}
    step(dt) {
      if (this.ph === 'show') {
        if ((this.w -= dt) > 0) return;
        for (const c of this.cs) c.face = U.approach(c.face, -1, dt * 7);
        if (this.cs[0].face <= -1) this.ph = 'mix';
      } else if (this.ph === 'mix') {
        if (!this.sw) {
          if (this.left_-- <= 0) {
            this.ph = 'pick';
            this.T = this.lt = 5;
            TT.audio.sfx('cue');
            return;
          }
          const a = Math.floor(Math.random() * this.n), b = (a + 1 + Math.floor(Math.random() * (this.n - 1))) % this.n;
          const A = this.cs.find((c) => c.s === a), B = this.cs.find((c) => c.s === b);
          // csel: elindul, de visszatér a helyére
          this.sw = { A, B, a, b, t: 0, fake: Math.random() < this.k * 0.3 };
          TT.audio.sfx('whoosh');
        }
        const w = this.sw;
        w.t = Math.min(1, w.t + dt / this.spd);
        const e = U.ease.inOutQuad(w.t), q = w.fake ? Math.sin(w.t * Math.PI) * 0.45 : e;
        w.A.x = U.lerp(w.a, w.b, q);
        w.B.x = U.lerp(w.b, w.a, q);
        w.A.y = -Math.sin(w.t * Math.PI) * 46;
        w.B.y = Math.sin(w.t * Math.PI) * 30;
        if (w.t >= 1) {
          if (!w.fake) {
            w.A.s = w.b;
            w.B.s = w.a;
          }
          w.A.x = w.A.s;
          w.B.x = w.B.s;
          w.A.y = w.B.y = 0;
          this.sw = null;
        }
      } else if (this.ph === 'pick') {
        this.lt -= dt;
        const y = this.cy;
        for (const t of this.taps()) {
          const c = this.cs.find((q) => Math.abs(this.sx(q.x) - t.x) < 62 && Math.abs(y - t.y) < 86);
          if (!c) continue;
          c.pick = true;
          this.ph = 'open';
          this.w = 0.75;
          if (c.real) {
            TT.audio.sfx('found');
            this.strike(30 + this.combo * 3 + this.n * 2, this.n > 4 ? 2 : 1, { crit: this.combo >= 3 });
            this.say('MEGVAN!', P.gold);
            this.cheer(3);
          } else this.bad('NEM Ő AZ!');
          break;
        }
        if (this.lt <= 0) {
          this.ph = 'open';
          this.w = 0.75;
          this.bad('LEJÁRT AZ IDŐ!');
        }
      } else {
        for (const c of this.cs) if (c.pick || this.w < 0.5) c.face = U.approach(c.face, 1, dt * 8);
        if ((this.w -= dt) <= 0 && !this.me.action && !this.foe.action && !this.q.length) this.round(0);
      }
    }
    bad(s) {
      this.say(s, '#ff8a80');
      TT.audio.sfx('error');
      this.miss();
      this.foeAct(27, 0.5);
    }
    get cy() { return TT.BOT - 104; }
    draw(ctx) {
      const y = this.cy;
      for (const c of this.cs.slice().sort((a, b) => a.y - b.y)) {
        const x = this.sx(c.x), f = Math.abs(c.face), front = c.face > 0;
        ctx.save();
        ctx.translate(x, y + c.y - (c.pick ? 14 : 0));
        ctx.scale(Math.max(0.05, f) * (1 + c.y * 0.0016), 1 + c.y * 0.0016);
        if (front) {
          const F = TT.FIG[c.id];
          card(ctx, 0, 0, 112, 152, c.real ? P.gold : '#b9b0d0', { r: 13 });
          ctx.drawImage(TT.art.figureCanvas(c.id, 160, { pedestal: false }), -56, -74, 112, 112);
          D.rr(ctx, -50, 44, 100, 25, 7);
          ctx.fillStyle = INK;
          ctx.fill();
          D.text(ctx, F.short, 0, 57, { size: 16, align: 'center', stroke: false, maxWidth: 92 });
        } else {
          card(ctx, 0, 0, 112, 152, P.violet, { r: 13 });
          ctx.beginPath();
          ctx.moveTo(0, -56);
          ctx.quadraticCurveTo(46, -40, 40, 48);
          ctx.lineTo(-40, 48);
          ctx.quadraticCurveTo(-46, -40, 0, -56);
          ctx.fillStyle = INK;
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(0, -6, 23, 30, 0, 0, TAU);
          ctx.fillStyle = '#3a1a5c';
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          for (const s of [-1, 1]) {
            ctx.beginPath();
            ctx.ellipse(s * 9, -6, 6, 4, s * 0.35, 0, TAU);
            ctx.fill();
          }
        }
        ctx.restore();
      }
      const ly = y - 122;
      if (this.ph === 'show') this.label(ctx, `JEGYEZD MEG, HOL VAN ${this.foe.fig.short.toUpperCase()}!`, ly);
      else if (this.ph === 'mix') this.label(ctx, 'KÖVESD A SZEMEDDEL!', ly);
      else if (this.ph === 'pick') {
        this.label(ctx, `MELYIK ALATT VAN ${this.foe.fig.short.toUpperCase()}?`, ly, '#b8ffc4');
        timeBar(ctx, TT.W / 2, ly + 22, 240, this.lt / this.T);
        if (!this.good) hand(ctx, TT.W / 2 + Math.sin(TT.time * 2.4) * 130, y + 24, false);
      }
    }
  }
  reg('shell', 'HOL A CSUKLYÁS?', '#a86bff', 'eye', [
    'Jegyezd meg, melyik lap mögött van az ellenfeled!',
    'A lapok megfordulnak és összekeverednek. Kövesd a szemeddel!',
    'Koppints a jóra, és nagyot ütsz. Ha tévedsz, te kapsz!',
  ], Shell, (ctx, t, w, h) => {
    const u = (t * 0.4) % 1, e = U.ease.inOutQuad(U.clamp((u - 0.3) / 0.35, 0, 1));
    const X = [U.lerp(0, 2, e), 1, U.lerp(2, 0, e)];
    [1, 2, 0].forEach((i) => {
      const up = u < 0.2 || (u > 0.82 && i === 0), x = w / 2 + (X[i] - 1) * 88, y = h / 2 - (i === 0 ? 34 : i === 2 ? -24 : 0) * Math.sin(e * Math.PI);
      card(ctx, x, y, 72, 100, up ? (i === 0 ? P.gold : '#b9b0d0') : P.violet, { r: 11 });
      D.icon(ctx, up ? (i === 0 ? 'star' : 'close') : 'eye', x, y, 42, INK);
    });
    hand(ctx, w / 2 + (u > 0.72 ? 94 : 0), h / 2 + (u > 0.72 ? 20 : 74), u > 0.76);
  });

  // egyensúly (szimulált harcokból): [saját ütések, ellenfél ütései]
  const BAL = {
    swipe: [1.1, 1.15], hypno: [1.15, 1.15], rhythm: [0.9, 0.58], sling: [0.68, 0.9], match: [1.2, 1.15], meter: [0.8, 1], simon: [1.25, 1.2],
    draw: [0.85, 1.2], dodge: [0.95, 1.1], crank: [0.58, 1.15], duel: [1.05, 1.15], tug: [1, 1.25], shell: [1.1, 1],
  };
  for (const k of Object.keys(BAL)) TT.MODES[k].bal = BAL[k];

  // ======================= KIOSZTÁS =======================
  TT.MODES.cards = { key: 'cards', name: 'KÁRTYACSATA', color: '#fff3da', icon: 'team', how: [] };
  const WHO = {
    // Jump City
    kid_pete: 'sling', kid_ann: 'swipe', kid_zoe: 'draw', kid_geza: 'shell', kid_max: 'rhythm', kid_docks: 'crank',
    kid_hive: 'simon', kid_hive2: 'meter', dc_bizarro: 'tug', hooded_hood: 'shell', dc_joker: 'duel', mad_mod: 'hypno', red_x: 'duel', dc_lex: 'match',
    // Csatakupola
    gizmo: 'cards', mammoth: 'tug', jinx: 'shell', speedy: 'sling', aqualad: 'rhythm', bumblebee: 'swipe', kidflash: 'duel',
    drlight: 'meter', maeye: 'match', blackfire: 'tug', rouge: 'shell', mallah: 'crank', wykkyd: 'simon', boxbot: 'match', shrinkwrap: 'swipe', seemore: 'draw',
  };
  // a nagy főellenfeleknél minden figura új szabályt hoz
  const MIX = {
    controlfreak: ['simon', 'rhythm'], bloodbrother: ['simon', 'draw', 'hypno'], slade: ['swipe', 'duel', 'tug'], brain: ['shell', 'match', 'simon'],
    mrmint: ['match', 'crank', 'sling'], trigon: ['dodge', 'draw', 'dodge'], dc_wonderwoman: ['draw', 'swipe', 'tug'],
  };
  const BG = { street: 'sling', park: 'swipe', beach: 'rhythm', vault: 'crank', hive: 'simon', oa: 'draw', apokolips: 'dodge' };
  const ALL = ['meter', 'swipe', 'match', 'sling', 'simon', 'draw', 'tug', 'dodge', 'shell', 'crank', 'duel', 'rhythm', 'hypno'];

  // az ellenfélhez tartozó szabályok sorban (egynél több: ellenfelenként vált)
  TT.modesFor = function (en, p) {
    if ((p && p.tutorial) || TT.settings.classic) return ['cards'];
    if (en.modes) return en.modes;
    const n = (en.team || []).length || 1;
    // hullámok, tornák, heti kihívás: körönként más, a bajnoknál vegyes
    const m = /(\d+)\. (hullám|kör|meccs)/.exec(en.name || '');
    if (m) return [ALL[(+m[1] - 1 + (m[2] === 'kör' ? 5 : m[2] === 'meccs' ? 8 : 0)) % ALL.length]];
    if (/bajnok/i.test(en.name || '')) {
      const h = U.hash(en.name + (en.team[0] || {}).id) % ALL.length;
      return [ALL[h], ALL[(h + 4) % ALL.length], ALL[(h + 9) % ALL.length]];
    }
    // a H.I.V.E. órái: minden tanár mást kér
    const cls = /^(\d+)\. óra/.exec(en.name || '');
    if (cls) return +cls[1] >= 5 ? MIX.bloodbrother : [['simon', 'shell', 'tug', 'draw'][(+cls[1] - 1) % 4]];
    if (en.who === 'mintguard') return [en.bg === 'vault' ? (/felderítő/i.test(en.name) ? 'match' : 'crank') : BG[en.bg] || 'crank'];
    if (MIX[en.who]) return MIX[en.who].slice(0, n);
    if (WHO[en.who]) return [WHO[en.who]];
    if (BG[en.bg]) return [BG[en.bg]];
    return [ALL[U.hash((en.who || '') + (en.name || '')) % ALL.length]];
  };
  // kiírásokhoz: { name, color, icon }
  TT.battleMode = function (en) {
    const L = TT.modesFor(en), m = TT.MODES[L[0]];
    if (L.length > 1) return { name: 'Vegyes (ellenfelenként más)', color: '#ffd23f', icon: 'again' };
    return { name: m.name.charAt(0) + m.name.slice(1).toLowerCase(), color: m.color, icon: m.icon };
  };
})(window.TT);
