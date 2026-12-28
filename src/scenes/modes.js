'use strict';
// Harcmódok: minden helyszínen és ellenfélnél más, ujjal játszható szabály dönti el, ki üt.
// A sebzést, az életet, a típuselőnyt és a jutalmat továbbra is a Combat motor számolja (battle.js);
// a mód csak azt mondja meg, mikor és mekkorát ütsz, és hogy kivédted-e az ellenfél támadását.
(function (TT) {
  const U = TT.U;
  const D = TT.D;
  const INK = D.INK;
  const P = D.PAL;
  const TAU = Math.PI * 2;
  const MODES = TT.MODES = {};
  // a módok ereje a kártyás harchoz mérve
  const ATK = 1.55, DEF = 3.1;

  const reg = (key, name, color, icon, how, cls, demo) => {
    MODES[key] = { key, name, color, icon, how, cls, demo };
  };

  // ======================= KÖZÖS RAJZOK =======================
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  // vastag, tuskontúros nyíl (irány: 0 fel, 1 jobbra, 2 le, 3 balra)
  function arrow(ctx, x, y, s, dir, color, ink) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((dir * Math.PI) / 2);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(0, -0.5);
    ctx.lineTo(0.46, 0.02);
    ctx.lineTo(0.18, 0.02);
    ctx.lineTo(0.18, 0.48);
    ctx.lineTo(-0.18, 0.48);
    ctx.lineTo(-0.18, 0.02);
    ctx.lineTo(-0.46, 0.02);
    ctx.closePath();
    ctx.lineJoin = 'round';
    if (ink !== false) {
      ctx.lineWidth = 0.16;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }
  // mutató kéz (bemutatókhoz és az első mozdulat megmutatásához)
  function hand(ctx, x, y, down, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale((s || 1) * (down ? 0.94 : 1.06), (s || 1) * (down ? 0.94 : 1.06));
    ctx.rotate(-0.25);
    if (down) {
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, TAU);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-6, 2);
    ctx.arc(0, 0, 6.5, Math.PI, 0);
    ctx.lineTo(6.5, 19);
    ctx.quadraticCurveTo(13, 15, 14, 21);
    ctx.quadraticCurveTo(21, 18, 21, 25);
    ctx.quadraticCurveTo(28, 23, 27, 31);
    ctx.quadraticCurveTo(28, 45, 19, 53);
    ctx.lineTo(-2, 53);
    ctx.quadraticCurveTo(-12, 42, -17, 33);
    ctx.quadraticCurveTo(-15, 25, -6.5, 31);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  }
  // ujjnyom: fehér, elvékonyodó szalag
  function ribbon(ctx, pts, color, w) {
    if (pts.length < 2) return;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [c, d] of [[INK, 8], [color, 0]]) {
      ctx.strokeStyle = c;
      for (let i = 1; i < pts.length; i++) {
        ctx.lineWidth = (w || 12) * (i / pts.length) + d;
        ctx.beginPath();
        ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
        ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  function disc(ctx, x, y, r, color, line) {
    ctx.beginPath();
    ctx.arc(x, y, r + (line != null ? line : 4), 0, TAU);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  }
  // fogyó időcsík
  function timeBar(ctx, x, y, w, k, color) {
    D.rr(ctx, x - w / 2 - 3, y - 3, w + 6, 15, 7);
    ctx.fillStyle = INK;
    ctx.fill();
    if (k <= 0) return;
    D.rr(ctx, x - w / 2, y, w * U.clamp(k, 0, 1), 9, 4);
    ctx.fillStyle = k < 0.3 ? P.red : color || P.gold;
    ctx.fill();
  }
  const card = (ctx, x, y, w, h, fill, o) => D.card(ctx, x - w / 2, y - h / 2, w, h, Object.assign({ fill, r: 14, lip: 6, line: 4 }, o));
  TT.modeKit = { arrow, hand, ribbon, disc, timeBar, card, DX, DY, reg, TAU };

  // ======================= ALAP =======================
  class Mode {
    constructor(S, def) {
      this.S = S;
      this.c = S.c;
      this.def = def;
      this.easy = TT.settings.difficulty === 'easy' ? 1 : 0;
      this.k = U.clamp(S.en.ai || 0.3, 0, 0.95); // nehézség
      const [ba, bd] = def.bal || [1, 1];
      this.A = ATK * ba;
      this.B = DEF * bd * (0.85 + 0.6 * this.k);
      this.t = 0;
      this.good = 0; // sikeres mozdulatok (az első mutató kézig)
      this.combo = 0;
      this.off = [{ x: 0, z: 0, y: 0 }, { x: 0, z: 0, y: 0 }];
      this.sup = null; // a SZUPER gomb helye
      this.supK = 0;
      this.q = [];
      this.fingers = new Map();
    }
    start() {
      this.c.aiPaused = true;
      this.q.length = 0;
      this.pause = 0.7;
      if (this.c.act(0).blocking) this.c.setBlock(0, false);
      this.begin();
    }
    stop() {
      this.c.aiPaused = false;
      for (const s of this.c.sides) for (const f of s.fighters) {
        f.pose = null;
        f.headTo = null;
      }
      this.end();
    }
    begin() {}
    end() {}
    step() {}
    draw() {}

    get me() { return this.c.act(0); }
    get foe() { return this.c.act(1); }
    // szuper, csere és kiütés alatt áll a játék
    get frozen() {
      const c = this.c, a = this.me.action;
      return !!this.S.superCine || !this.me.alive || !this.foe.alive || c.sides[0].swapAnim > 0 || c.sides[1].swapAnim > 0 || c.winner != null || (a && a.isSuper) || this.me.stun > 0.05;
    }
    // képernyőpont a színpad egy helyi pontjához (x: jobbra, y: fel, z: a néző felé)
    scr(x, y, z) {
      const f3 = this.S.f3;
      if (f3) {
        const p = f3.at(x, y || 0, z != null ? z : 0.2);
        return TT.g3.project(p.x, p.y, p.z, f3.A.camera);
      }
      return { x: 480 + x * 72, y: 400 - (y || 0) * 72 + ((z != null ? z : 0.2) - 0.2) * 26, s: 72 };
    }
    vfx(x, y, z, o) {
      const f3 = this.S.f3;
      if (f3) f3.A.vfx.emit(Object.assign(f3.at(x, y, z), o));
    }

    // ---------- Támadás és védés ----------
    // a legkisebb (0), közepes (1) vagy legerősebb (2) támadás helye a kártyák közt
    slot(f, lvl) {
      const L = f.moves.map((mv, i) => ({ i, p: mv.m.power, self: mv.m.kind === 'self' })).filter((o) => !o.self).sort((a, b) => a.p - b.p);
      return L[Math.round((Math.min(2, lvl || 0) / 2) * (L.length - 1))].i;
    }
    boost(f) {
      return (f.status.haste ? 1.2 : 1) * (f.status.slow ? 0.8 : 1);
    }
    strike(p, lvl, o) {
      this.q.push(Object.assign({ p, lvl: lvl || 0 }, o));
      if (this.q.length > 3) {
        // ha torlódik, a két első összeolvad
        const a = this.q.shift();
        this.q[0].p += a.p;
      }
    }
    hitNow(p, o) {
      const f = this.me;
      return this.c.poke(0, this.slot(f, 0), p * this.A * this.boost(f), o);
    }
    hurtNow(p, o) {
      return this.c.poke(1, this.slot(this.foe, 0), p * this.B, o);
    }
    // az ellenfél támad: at másodperc múlva csapódik be. Vissza: a mozdulat (a.res-be kerül a védés eredménye) vagy null
    foeAct(p, at) {
      const c = this.c, f = this.foe;
      if (!c.canAct(f)) return null;
      const self = f.moves.findIndex((mv) => mv.m.kind === 'self' && mv.c >= 1);
      if (self >= 0 && Math.random() < 0.3 && (!f.moves[self].m.heal || f.hp < f.maxHp * 0.7)) {
        c.useMove(1, self);
        return null;
      }
      const sup = f.superM >= 100 && Math.random() < 0.35 + this.k * 0.4;
      const slot = sup ? 'super' : this.slot(f, Math.floor(Math.random() * 3));
      const m = sup ? f.sup : f.moves[slot].m;
      return c.force(1, slot, { at, mul: ((sup ? 1.6 : 1) * p * this.B * this.boost(f)) / m.power, mode: true });
    }
    left(a) {
      return a.hits[0] - a.t;
    }
    // él-e még ez a támadás (nem kábult el, nem csapódott be)
    coming(a) {
      return a && this.foe.action === a && a.hi === 0;
    }
    cheer(n) {
      this.good++;
      this.combo++;
      if (this.combo % (n || 6) === 0) {
        // jutalom a sorozatért: a figura saját gyógyítása/erősítése, vagy szupertöltés
        const f = this.me, i = f.moves.findIndex((mv) => mv.m.kind === 'self' && mv.c >= 1);
        if (i >= 0 && (!f.moves[i].m.heal || f.hp < f.maxHp * 0.9)) this.q.push({ self: i });
        else this.power(14);
        this.say(`${this.combo}× SOROZAT!`, P.gold);
      }
    }
    miss() {
      this.combo = 0;
    }
    power(n) {
      const f = this.me, b = f.superM;
      f.superM = Math.min(100, b + n);
      if (b < 100 && f.superM >= 100) this.c.emit('superReady', { f });
    }
    say(text, color, x, y, size) {
      TT.fx.text(x != null ? x : TT.W / 2, y != null ? y : TT.TOP + 190, text, { color: color || '#ffffff', tsize: size || 30, vy: -46 });
    }

    // ---------- Bemenet ----------
    inHud(x, y) {
      if (y < TT.TOP + 88) return true;
      if (x < TT.L + 262 && y < this.S.benchY(0) + 44) return true;
      const s = this.supC;
      return !!s && this.supK > 0.5 && Math.hypot(x - s.x, y - s.y) < 58;
    }
    taps() {
      return TT.input.swallowed ? [] : TT.input.taps.filter((t) => !this.inHud(t.x, t.y));
    }
    tapAt(x, y, r) {
      return this.taps().find((t) => Math.hypot(t.x - x, t.y - y) <= r);
    }
    touches() {
      return TT.input.swallowed ? [] : [...TT.input.pointers.values()].filter((p) => !this.inHud(p.sx, p.sy));
    }
    ups() {
      return TT.input.swallowed ? [] : TT.input.releases.filter((p) => !this.inHud(p.sx, p.sy));
    }
    // suhintás iránya (0 fel, 1 jobbra, 2 le, 3 balra) vagy null; felemelés nélkül, egymás után is megy
    swipe(min) {
      const I = TT.input;
      for (const [n, d] of [['up', 0], ['right', 1], ['down', 2], ['left', 3]]) if (I.hit(n)) return d;
      let out = null;
      const seen = new Set();
      const look = (p) => {
        let f = this.fingers.get(p.id);
        if (!f || f.sx !== p.sx || f.sy !== p.sy) this.fingers.set(p.id, f = { x: p.sx, y: p.sy, sx: p.sx, sy: p.sy });
        const dx = p.x - f.x, dy = p.y - f.y;
        if (Math.hypot(dx, dy) < (min || 46)) return;
        f.x = p.x;
        f.y = p.y;
        if (out == null) out = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
      };
      for (const p of this.touches()) {
        seen.add(p.id);
        look(p);
      }
      for (const p of this.ups()) look(p);
      for (const id of [...this.fingers.keys()]) if (!seen.has(id)) this.fingers.delete(id);
      return out;
    }

    // ---------- Képkocka ----------
    frame(dt) {
      this.t += dt;
      const c = this.c, me = this.me;
      // SZUPER gomb: csak akkor jelenik meg, ha tele van
      const full = me.superM >= 100 && me.alive;
      this.supK = U.approach(this.supK, full ? 1 : 0, dt * 5);
      this.supC = this.sup || { x: TT.R - 62, y: TT.BOT - 66 };
      if (full && !TT.input.swallowed) {
        const s = this.supC;
        const tap = TT.input.taps.find((t) => Math.hypot(t.x - s.x, t.y - s.y) < 60);
        if ((tap || TT.input.hit('super')) && !c.useMove(0, 'super')) this.wantSup = 1.2;
      }
      if (this.wantSup > 0) {
        this.wantSup -= dt;
        if (c.useMove(0, 'super')) this.wantSup = 0;
      }
      // sorban álló ütések
      if (this.q.length && c.canAct(me) && !(this.wantSup > 0)) {
        const h = this.q.shift();
        if (h.self != null) c.useMove(0, h.self);
        else {
          const s = this.slot(me, h.lvl), m = me.moves[s].m;
          c.force(0, s, { windup: h.wind != null ? h.wind : 0.1 + h.lvl * 0.06, mul: (h.p * this.A * this.boost(me)) / m.power, crit: h.crit });
        }
      }
      if (this.frozen) {
        this.pause = Math.max(this.pause, 0.35);
        this.idle(dt);
        return;
      }
      if (this.pause > 0) {
        this.pause -= dt;
        this.idle(dt);
        return;
      }
      this.step(dt);
    }
    // ami szünet közben is megy
    idle() {}

    paint(ctx) {
      ctx.save();
      this.draw(ctx);
      ctx.restore();
      if (this.supK > 0) {
        const s = this.supC, k = U.ease.outBack(U.clamp(this.supK, 0, 1)), r = 44;
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.scale(k, k);
        D.star(ctx, 0, 0, r + 19 + Math.sin(TT.time * 7) * 3, r + 4, 14, TT.time * 0.9);
        ctx.lineJoin = 'round';
        ctx.lineWidth = 8;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        D.roundButton(ctx, 0, 0, r, '', { color: 'gold' });
        D.icon(ctx, 'star', 0, -9, 34, INK);
        D.text(ctx, 'SZUPER', 0, 19, { size: 18, align: 'center', color: INK, stroke: false, display: true });
        ctx.restore();
      }
      if (this.combo > 1 && !this.noCombo) {
        const y = TT.TOP + 104;
        D.text(ctx, `${this.combo}×`, TT.W / 2, y, { size: 30, align: 'center', color: P.gold, display: true, lw: 7 });
      }
    }
    // egységes felirat az alsó rész fölött
    label(ctx, text, y, color) {
      const w = D.measure(ctx, text, 20, true) + 40;
      D.slab(ctx, TT.W / 2 - w / 2, y - 17, w, 32, { fill: color || P.cream, lip: 4, line: 3.5, r: 9 });
      D.text(ctx, text, TT.W / 2, y - 0.5, { size: 20, align: 'center', color: INK, stroke: false, display: true });
    }
  }
  TT.ModeBase = Mode;

  // ======================= „HOGYAN KELL?” KÁRTYA =======================
  TT.showMode = function (m, cb) {
    TT.audio.sfx('dlgopen');
    const w = 700, h = 390, x = TT.W / 2 - w / 2, y = TT.H / 2 - h / 2 + 8;
    const btn = { x: TT.W / 2 - 150, y: y + h - 78, w: 300, h: 60 };
    TT.ui.push({
      t: 0,
      update(dt) {
        this.t += dt || 1 / 60;
        if (this.t < 0.35) return;
        if (TT.input.hit('ok') || TT.input.tapIn(btn.x, btn.y, btn.w, btn.h)) {
          const f = TT.save.flags;
          f.modes = f.modes || {};
          f.modes[m.key] = 1;
          TT.audio.sfx('select');
          TT.input.consumeTaps();
          this.close();
          if (cb) cb();
        }
      },
      draw(ctx) {
        const k = U.ease.outBack(U.clamp(this.t / 0.3, 0, 1));
        D.fill(ctx, `rgba(8,3,28,${0.7 * U.clamp(this.t / 0.2, 0, 1)})`);
        ctx.save();
        ctx.translate(TT.W / 2, TT.H / 2);
        ctx.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k);
        ctx.translate(-TT.W / 2, -TT.H / 2);
        D.slab(ctx, x, y, w, h, { fill: '#fff8e8', lip: 9, line: 5, r: 18 });
        D.banner(ctx, m.name, TT.W / 2, y + 6, { size: 34, color: m.color });
        // mozgó bemutató
        const bx = x + 24, by = y + 52, bw = 290, bh = 240;
        ctx.save();
        D.rr(ctx, bx - 4, by - 4, bw + 8, bh + 8, 16);
        ctx.fillStyle = INK;
        ctx.fill();
        D.rr(ctx, bx, by, bw, bh, 12);
        ctx.fillStyle = '#2b1f5c';
        ctx.fill();
        ctx.clip();
        ctx.fillStyle = '#3a2b78';
        ctx.fillRect(bx, by + bh * 0.74, bw, bh);
        ctx.translate(bx, by);
        if (m.demo) m.demo(ctx, this.t, bw, bh);
        ctx.restore();
        // lépések
        let ty = by + 8;
        m.how.forEach((l, i) => {
          const lines = D.wrap(ctx, l, w - bw - 112, 19);
          disc(ctx, x + bw + 58, ty + 14, 14, [P.gold, P.blue, P.red][i % 3], 3);
          D.text(ctx, String(i + 1), x + bw + 58, ty + 14.5, { size: 18, align: 'center', color: INK, stroke: false, display: true });
          lines.forEach((s, j) => D.text(ctx, s, x + bw + 84, ty + 14 + j * 23, { size: 19, color: INK, stroke: false }));
          ty += Math.max(1, lines.length) * 23 + 20;
        });
        D.button(ctx, btn.x, btn.y, btn.w, btn.h, 'Értem, kezdjük!', { color: 'green', size: 25, icon: 'play', glow: true });
        ctx.restore();
      },
    });
  };
  // két papírfigura a bemutatókhoz
  function dolls(ctx, w, h, o) {
    o = o || {};
    const y = h * 0.74;
    const one = (x, c, face, lean) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(lean || 0);
      D.rr(ctx, -15, -40, 30, 38, 10);
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = c;
      ctx.fill();
      disc(ctx, 0, -56, 23, U.mix(c, '#ffffff', 0.35), 3.5);
      ctx.fillStyle = INK;
      ctx.fillRect(face * 7 - 7, -61, 4, 9);
      ctx.fillRect(face * 7 + 3, -61, 4, 9);
      ctx.restore();
    };
    one(w * (o.ax || 0.18), P.blue, 1, o.al);
    if (o.b !== false) one(w * (o.bx || 0.82), P.red, -1, o.bl);
  }
  TT.modeKit.dolls = dolls;

  // ======================= 1. SUHINTÓS PÁRBAJ =======================
  class Swipe extends Mode {
    begin() {
      this.ph = 'rest';
      this.w = 0.3;
      this.done = 0;
      this.trail = [];
      this.flash = 0;
      this.rev = this.def.key === 'hypno';
    }
    idle(dt) {
      this.flash = Math.max(0, this.flash - dt);
      this.follow();
    }
    follow() {
      const p = this.touches()[0];
      if (p) this.trail.push({ x: p.x, y: p.y, t: this.t });
      this.trail = this.trail.filter((q) => this.t - q.t < 0.16);
    }
    seq() {
      const n = U.clamp(2 + Math.floor(this.combo / 2), 2, 5);
      this.list = [];
      for (let i = 0; i < n; i++) {
        let d;
        do d = Math.floor(Math.random() * 4); while (i > 1 && d === this.list[i - 1].d && d === this.list[i - 2].d);
        this.list.push({ d, rev: this.rev && Math.random() < 0.45, pop: 0 });
      }
      this.i = 0;
      this.T = this.lt = (0.7 + n * 0.62) * (1.3 - this.k * 0.45 + this.easy * 0.3);
      this.ph = 'seq';
      TT.audio.sfx('cue');
    }
    guard() {
      const T = 1.35 - this.k * 0.5 + this.easy * 0.4;
      const a = this.foeAct(29, T);
      if (!a) {
        this.ph = 'rest';
        this.w = 0.5;
        return;
      }
      this.a = a;
      this.T = T;
      this.g = { d: Math.floor(Math.random() * 4), rev: this.rev && Math.random() < 0.45, st: 0 };
      this.ph = 'def';
      this.done = 0;
    }
    step(dt) {
      this.idle(dt);
      const d = this.swipe();
      if (this.ph === 'rest') {
        this.w -= dt;
        if (this.w <= 0 && !this.q.length && !this.me.action) {
          if (this.done >= (this.k > 0.6 || Math.random() < 0.65 ? 1 : 2)) this.guard();
          else this.seq();
        }
      } else if (this.ph === 'seq') {
        this.lt -= dt;
        for (const q of this.list) q.pop = Math.max(0, q.pop - dt * 4);
        if (d != null) {
          const q = this.list[this.i], want = q.rev ? (q.d + 2) % 4 : q.d;
          if (d === want) {
            q.pop = 1;
            TT.audio.beep(440 * Math.pow(2, (this.i * 3 + this.list.length) / 12), 0.12, { type: 'triangle', vol: 0.16 });
            if (++this.i >= this.list.length) {
              const n = this.list.length, fast = this.lt / this.T;
              this.strike(6 * n + fast * 5, n >= 4 ? 2 : n >= 3 ? 1 : 0, { crit: fast > 0.62 });
              if (fast > 0.62) this.say('VILLÁMGYORS!', P.gold);
              this.cheer(4);
              this.done++;
              this.ph = 'rest';
              this.w = 0.4;
              TT.audio.sfx('whoosh');
            }
          } else this.fail('ROSSZ IRÁNY!');
        }
        if (this.ph === 'seq' && this.lt <= 0) this.fail('LASSÚ VOLTÁL!');
      } else if (this.ph === 'def') {
        const g = this.g;
        if (!this.coming(this.a)) {
          this.ph = 'rest';
          this.w = 0.45;
          return;
        }
        if (d != null && !g.st) {
          const want = g.rev ? (g.d + 2) % 4 : g.d;
          if (d === want) {
            g.st = 1;
            const early = this.left(this.a) > this.T * 0.45;
            this.a.res = early ? 'perfect' : 'dodge';
            this.off[0].tx = d === 1 ? 0.7 : d === 3 ? -0.8 : 0;
            this.off[0].ty = d === 0 ? 1.1 : 0;
            this.hop = 0.45;
            TT.audio.sfx('whoosh');
            this.cheer(4);
            if (early) this.strike(12, 1);
          } else {
            g.st = -1;
            this.miss();
            TT.audio.sfx('error');
          }
        }
      }
      // kitérés mozdulata
      this.hop = Math.max(0, (this.hop || 0) - dt);
      const e = Math.sin(U.clamp(this.hop / 0.45, 0, 1) * Math.PI);
      this.off[0].x = (this.off[0].tx || 0) * e;
      this.off[0].y = (this.off[0].ty || 0) * e;
    }
    fail(text) {
      this.miss();
      this.done++;
      this.flash = 0.4;
      this.ph = 'rest';
      this.w = 0.8;
      this.say(text, '#ff8a80');
      TT.audio.sfx('error');
    }
    arrowCard(ctx, x, y, s, q, st) {
      const col = st === 1 ? P.green : st === -1 ? '#8d86a6' : q.rev ? P.violet : st === 2 ? P.red : P.gold;
      card(ctx, x, y, s, s, col, { r: s * 0.18 });
      arrow(ctx, x, y, s * 0.62, q.d, st === 1 ? INK : '#ffffff', st !== 1);
    }
    draw(ctx) {
      const y = TT.BOT - 92;
      if (this.ph === 'seq' || this.flash > 0) {
        const L = this.list || [], n = L.length, gap = 100, x0 = TT.W / 2 - ((n - 1) * gap) / 2;
        const sh = this.flash > 0 ? Math.sin(this.flash * 60) * 7 : 0;
        L.forEach((q, i) => {
          const cur = this.ph === 'seq' && i === this.i;
          this.arrowCard(ctx, x0 + i * gap + sh, y - (cur ? 6 + Math.sin(TT.time * 9) * 3 : 0), (cur ? 92 : 74) * (1 + q.pop * 0.15), q, this.flash > 0 ? -1 : i < this.i ? 1 : 0);
        });
        if (this.ph === 'seq') timeBar(ctx, TT.W / 2, y - 76, n * gap, this.lt / this.T);
        if (this.rev && this.ph === 'seq') D.text(ctx, 'LILA = FORDÍTVA!', TT.W / 2, y - 96, { size: 18, align: 'center', color: '#d8a8ff', display: true });
      } else if (this.ph === 'def') {
        const g = this.g, r = 74, cx = TT.W / 2, cy = y - 30;
        const k = U.clamp(this.left(this.a) / this.T, 0, 1);
        if (!g.st) {
          ctx.beginPath();
          ctx.arc(cx, cy, r + 12, -Math.PI / 2, -Math.PI / 2 + TAU * k);
          ctx.lineCap = 'round';
          ctx.lineWidth = 17;
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.lineWidth = 9;
          ctx.strokeStyle = k > 0.45 ? P.green : P.red;
          ctx.stroke();
          this.label(ctx, 'UGORJ EL!', cy - r - 34, '#ffb0a4');
        }
        this.arrowCard(ctx, cx, cy, 112 + (g.st ? 0 : Math.sin(TT.time * 14) * 4), g, g.st || 2);
      }
      ribbon(ctx, this.trail, '#ffffff', 13);
      if (!this.good && this.ph === 'seq' && this.list) {
        const q = this.list[this.i], d = q.rev ? (q.d + 2) % 4 : q.d, u = (this.t * 0.9) % 1, e = U.ease.inOutQuad(U.clamp(u * 1.5, 0, 1));
        hand(ctx, TT.W / 2 + DX[d] * (e - 0.5) * 150, y - 170 + DY[d] * (e - 0.5) * 90, u < 0.7);
      }
    }
  }
  const swipeDemo = (rev) => (ctx, t, w, h) => {
    const u = (t * 0.7) % 4, i = Math.floor(u), f = u - i, d = [1, 0, 3, 2][i], hit = f > 0.55;
    dolls(ctx, w, h, { al: hit ? 0.25 : 0, bl: hit ? 0.2 : 0 });
    const purple = rev && i % 2;
    card(ctx, w / 2, 62, 76, 76, hit ? P.green : purple ? P.violet : P.gold);
    arrow(ctx, w / 2, 62, 46, d, '#ffffff');
    const m = purple ? (d + 2) % 4 : d, e = U.ease.inOutQuad(U.clamp(f / 0.55, 0, 1));
    hand(ctx, w / 2 + DX[m] * (e - 0.5) * 110, h * 0.68 + DY[m] * (e - 0.5) * 70, f < 0.6);
  };
  reg('swipe', 'SUHINTÓS PÁRBAJ', '#ff4f4f', 'fight', [
    'Húzd az ujjad a nyilak irányába, sorban! Minél több nyíl, annál nagyobb ütés.',
    'PIROS nyíl: támadás jön! Suhints arra, hogy elugorj előle.',
    'Ha gyors vagy, vissza is ütsz.',
  ], Swipe, swipeDemo(false));
  reg('hypno', 'HIPNÓZIS', '#c06bff', 'eye', [
    'Húzd az ujjad a nyilak irányába, sorban!',
    'De a LILA nyíl becsap: arra FORDÍTVA kell húzni!',
    'A támadást is így kerülöd ki. Ne hagyd, hogy összezavarjon!',
  ], Swipe, swipeDemo(true));

  // ======================= 2. STRANDPARTI (ritmus) =======================
  const LANE = [P.blue, P.gold, P.pink];
  class Rhythm extends Mode {
    begin() {
      this.beat = 0.56 - this.k * 0.14 + this.easy * 0.06;
      this.bt = 0;
      this.notes = [];
      this.next = 2;
      this.n = 0;
      this.en = 0;
      this.hits = [0, 0, 0];
      this.TR = 1.65; // ennyi ideig jön egy jel
      this.words = null;
    }
    lx(i) {
      return TT.W / 2 + (i - 1) * 158;
    }
    pos(l, u) {
      // u: 0 a messzeségben, 1 a gombnál
      const q = Math.pow(Math.max(0, u), 1.9), y0 = TT.BOT - 268, y1 = TT.BOT - 66;
      return { x: U.lerp(TT.W / 2 + (l - 1) * 40, this.lx(l), q), y: U.lerp(y0, y1, q), s: U.lerp(0.26, 1, q) };
    }
    step(dt) {
      this.bt += dt;
      for (let i = 0; i < 3; i++) this.hits[i] = Math.max(0, this.hits[i] - dt * 5);
      // új jelek
      while (this.next * this.beat < this.bt + this.TR + 0.2) {
        const b = this.next, t = b * this.beat, last = this.lastL || 0;
        this.n++;
        let l = Math.floor(Math.random() * 3);
        if (l === last && Math.random() < 0.6) l = (l + 1 + Math.floor(Math.random() * 2)) % 3;
        this.lastL = l;
        const def = this.n % 9 === 0;
        this.notes.push({ l, t, def });
        if (!def && this.n > 6 && Math.random() < 0.12 + this.k * 0.2) this.notes.push({ l: (l + 1 + Math.floor(Math.random() * 2)) % 3, t });
        this.next += def ? 2 : this.n > 8 && Math.random() < 0.1 + this.k * 0.3 ? 0.5 : 1;
      }
      // a védő jel az ellenfél igazi támadása
      for (const o of this.notes) if (o.def && !o.a && !o.tried && o.t - this.bt < 1.05) {
        o.tried = true;
        o.a = this.foeAct(26, o.t - this.bt);
        if (!o.a) o.def = false;
      }
      const win = 0.1 + this.easy * 0.03, ok = 0.2 + this.easy * 0.05;
      const press = [0, 1, 2].map((i) => TT.input.hit('b' + (i + 1)));
      for (const p of this.taps()) if (p.y > TT.BOT - 270) press[U.clamp(Math.round((p.x - TT.W / 2) / 158) + 1, 0, 2)] = true;
      press.forEach((on, i) => {
        if (!on) return;
        this.hits[i] = 1;
        const o = this.notes.filter((n) => n.l === i && !n.hit && Math.abs(n.t - this.bt) < ok).sort((a, b) => a.t - b.t)[0];
        TT.audio.beep([523, 659, 784][i], 0.14, { type: 'triangle', vol: o ? 0.18 : 0.06 });
        if (!o) return;
        const great = Math.abs(o.t - this.bt) < win;
        o.hit = 0.001;
        this.word(great ? 'SZUPER!' : 'JÓ!', great ? P.gold : '#ffffff', i);
        if (o.def) {
          if (this.coming(o.a)) o.a.res = great ? 'perfect' : 'block';
        } else {
          this.en += great ? 1.5 : 1;
          this.power(great ? 1.2 : 0.6);
        }
        this.cheer(12);
        if (this.en >= 6) {
          this.en = 0;
          this.strike(23 + Math.min(12, this.combo * 0.5), this.combo > 16 ? 2 : this.combo > 7 ? 1 : 0);
        }
      });
      for (const o of this.notes) {
        if (o.hit) o.hit += dt;
        else if (this.bt - o.t > ok && !o.lost) {
          o.lost = true;
          this.miss();
          this.word('ELMENT', '#b9b0d0', o.l);
        }
      }
      this.notes = this.notes.filter((o) => (o.hit ? o.hit < 0.25 : this.bt - o.t < 0.5));
    }
    word(text, color, l) {
      TT.fx.text(this.lx(l), TT.BOT - 128, text, { color, tsize: 22, vy: -60 });
    }
    draw(ctx) {
      const y0 = TT.BOT - 268, y1 = TT.BOT + 6;
      // szörfdeszka-pálya
      ctx.save();
      const edge = (i, y) => TT.W / 2 + (i - 1.5) * U.lerp(40, 166, Math.pow((y - y0) / (y1 - y0), 0.92));
      ctx.beginPath();
      ctx.moveTo(edge(0, y0) - 6, y0 - 6);
      ctx.lineTo(edge(3, y0) + 6, y0 - 6);
      ctx.lineTo(edge(3, y1) + 12, y1);
      ctx.lineTo(edge(0, y1) - 12, y1);
      ctx.fillStyle = INK;
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(edge(i, y0) + 1.5, y0);
        ctx.lineTo(edge(i + 1, y0) - 1.5, y0);
        ctx.lineTo(edge(i + 1, y1) - 4, y1);
        ctx.lineTo(edge(i, y1) + 4, y1);
        ctx.fillStyle = U.mix('#2b1f5c', LANE[i], 0.24 + this.hits[i] * 0.5);
        ctx.fill();
      }
      // ütemvonalak
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      for (let b = Math.ceil(this.bt / this.beat); b * this.beat < this.bt + this.TR; b++) {
        const u = 1 - (b * this.beat - this.bt) / this.TR, a = this.pos(0, u), c = this.pos(2, u);
        ctx.lineWidth = 3 * a.s;
        ctx.beginPath();
        ctx.moveTo(a.x - 70 * a.s, a.y);
        ctx.lineTo(c.x + 70 * a.s, c.y);
        ctx.stroke();
      }
      ctx.restore();
      for (let i = 0; i < 3; i++) {
        const x = this.lx(i), y = TT.BOT - 62, r = 44 - this.hits[i] * 4;
        ctx.beginPath();
        ctx.ellipse(x, y, r + 14, (r + 14) * 0.62, 0, 0, TAU);
        ctx.lineWidth = 12;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.lineWidth = 6;
        ctx.strokeStyle = this.hits[i] > 0 ? '#ffffff' : LANE[i];
        ctx.stroke();
      }
      for (const o of this.notes.slice().sort((a, b) => b.t - a.t)) {
        const u = 1 - (o.t - this.bt) / this.TR;
        if (u < 0) continue;
        const p = this.pos(o.l, Math.min(u, 1.12)), e = o.hit ? 1 + o.hit * 3 : 1;
        ctx.save();
        ctx.globalAlpha = o.hit ? Math.max(0, 1 - o.hit * 4) : o.lost ? 0.35 : 1;
        ctx.translate(p.x, p.y);
        ctx.scale(p.s * e, p.s * e * 0.86);
        disc(ctx, 0, 5, 40, INK, 3);
        disc(ctx, 0, 0, 38, o.def ? P.red : LANE[o.l], 5);
        D.icon(ctx, o.def ? 'shield' : 'note', 0, 0, 42, o.def ? '#ffffff' : INK);
        ctx.restore();
      }
      // ütés-mérő
      const bx = this.lx(2) + 108, bh = 150, by = TT.BOT - 26;
      D.rr(ctx, bx - 4, by - bh - 4, 30, bh + 8, 10);
      ctx.fillStyle = INK;
      ctx.fill();
      const k = U.clamp(this.en / 6, 0, 1);
      D.rr(ctx, bx, by - bh * k, 22, Math.max(4, bh * k), 7);
      ctx.fillStyle = P.gold;
      ctx.fill();
      D.icon(ctx, 'fight', bx + 11, by - bh - 22, 26, '#ffffff');
      this.sup = { x: Math.min(TT.R - 58, bx + 96), y: TT.BOT - 66 };
      if (!this.good) {
        const o = this.notes.find((q) => !q.hit && q.t > this.bt);
        if (o) hand(ctx, this.lx(o.l) + 6, TT.BOT - 62 + 26 * Math.min(1, (o.t - this.bt) * 3), o.t - this.bt < 0.12);
      }
    }
  }
  reg('rhythm', 'STRANDPARTI', '#ff9ecd', 'note', [
    'Hangjegyek jönnek három sávban. Koppints a karikára, amikor odaérnek!',
    'Ha megtelik a mérő, ütsz egyet. Hosszú sorozat: nagyobb ütés.',
    'PIROS pajzs: az ellenfél támad. Ha eltalálod, kivéded.',
  ], Rhythm, (ctx, t, w, h) => {
    const u = (t * 0.9) % 1, l = Math.floor(t * 0.9) % 3;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = U.mix('#2b1f5c', LANE[i], 0.35);
      ctx.fillRect(w / 2 - 111 + i * 75, 0, 72, h);
      ctx.beginPath();
      ctx.ellipse(w / 2 - 75 + i * 75, h - 60, 32, 20, 0, 0, TAU);
      ctx.lineWidth = 5;
      ctx.strokeStyle = LANE[i];
      ctx.stroke();
    }
    const y = u * (h - 60) * 1.15, on = u > 0.82;
    if (!on) disc(ctx, w / 2 - 75 + l * 75, y, 24, l === 2 ? P.red : LANE[l], 4);
    if (!on) D.icon(ctx, l === 2 ? 'shield' : 'note', w / 2 - 75 + l * 75, y, 26, INK);
    if (on) D.star(ctx, w / 2 - 75 + l * 75, h - 60, 40, 20, 8, t), ctx.fillStyle = P.gold, ctx.fill();
    hand(ctx, w / 2 - 70 + l * 75, h - 56 + (on ? 0 : 14), on);
  });

  // ======================= 3. PIZZACSÚZLI =======================
  class Sling extends Mode {
    begin() {
      this.reload = 0;
      this.shots = [];
      this.foes = [];
      this.nextFoe = 3.2;
      this.mv = { t: 0, x: 0, z: 0, y: 0 };
      this.wait = 1;
      this.stars = [];
      this.nextStar = 4;
      this.crate = null;
      this.aim = null;
      this.G = 1050;
    }
    from() {
      const f = this.me;
      return { x: f.x + 30 * f.s, y: f.y - 58 * f.s };
    }
    vel(a) {
      const len = Math.min(160, Math.hypot(a.dx, a.dy)), an = Math.atan2(a.dy, a.dx), v = 330 + (len / 160) * 800;
      return { x: Math.cos(an) * v, y: Math.sin(an) * v, len };
    }
    slice(ctx, x, y, r, s) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(r);
      ctx.scale(s, s);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 20);
      ctx.lineTo(-17, -12);
      ctx.quadraticCurveTo(0, -24, 17, -12);
      ctx.closePath();
      ctx.lineWidth = 8;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = '#ffd45a';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-16, -11);
      ctx.quadraticCurveTo(0, -23, 16, -11);
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#d98a3a';
      ctx.stroke();
      ctx.fillStyle = '#e0301c';
      for (const [px, py, pr] of [[-5, -5, 4], [6, -4, 3.6], [0, 7, 3.4]]) {
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    step(dt) {
      this.move(dt);
      this.reload = Math.max(0, this.reload - dt);
      const I = TT.input;
      // bejövő ragasztószalag: koppintásra szétpattan
      for (const t of this.taps()) {
        const o = this.foes.find((q) => !q.dead && Math.hypot(q.sx - t.x, q.sy - t.y) < 66);
        if (!o) continue;
        o.dead = 0.001;
        this.noAim = t.id;
        this.cheer(5);
        this.power(4);
        TT.audio.sfx('block');
        TT.fx.burst(o.sx, o.sy, 12, { colors: ['#ffffff', P.red], shape: 'square', speed: 260, size: 7, life: 0.5 });
        this.say('KIVÉDVE!', P.green, o.sx, o.sy - 30, 24);
      }
      const p = this.touches().find((q) => q.id !== this.noAim);
      if (!I.pointers.has(this.noAim)) this.noAim = null;
      if (p) this.aim = { dx: p.sx - p.x, dy: p.sy - p.y, id: p.id, px: p.x, py: p.y, sx: p.sx, sy: p.sy };
      else if (this.aim) {
        const v = this.vel(this.aim);
        if (v.len > 26 && this.reload <= 0) {
          const f = this.from();
          this.shots.push({ x: f.x, y: f.y, vx: v.x, vy: v.y, r: 0, t: 0 });
          this.reload = 0.4;
          this.me.pose = { name: 'ability', slot: this.slot(this.me, 0), t0: 0 };
          this.poseT = 0.4;
          TT.audio.sfx('whoosh');
        }
        this.aim = null;
      }
      if (this.poseT > 0 && (this.poseT -= dt) <= 0) this.me.pose = null;
      this.fly(dt);
      // dobálózik az ellenfél is
      this.nextFoe -= dt;
      if (this.nextFoe <= 0) {
        const n = Math.random() < this.k - 0.2 ? 2 : 1;
        for (let i = 0; i < n; i++) this.foes.push({ t: -i * 0.35, T: 1.75 - this.k * 0.55 + this.easy * 0.4, h: U.rand(90, 190), sx: -999, sy: 0 });
        this.nextFoe = 2.9 - this.k * 1.1 + this.easy;
        this.foe.pose = { name: 'ability', slot: this.slot(this.foe, 0), t0: 0 };
        setTimeout(() => { this.foe.pose = null; }, 450);
        TT.audio.sfx('windup');
      }
      for (const o of this.foes) {
        if (o.dead) {
          o.dead += dt;
          continue;
        }
        o.t += dt;
        const u = U.clamp(o.t / o.T, 0, 1), a = { x: this.foe.x - 26 * this.foe.s, y: this.foe.y - 60 * this.foe.s }, b = { x: this.me.x, y: this.me.y - 56 * this.me.s };
        o.sx = U.lerp(a.x, b.x, u);
        o.sy = Math.max(TT.TOP + 146, U.lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * o.h);
        if (u >= 1) {
          o.dead = 9;
          this.hurtNow(17);
          this.miss();
        }
      }
      this.foes = this.foes.filter((o) => !(o.dead > 0.2));
    }
    move(dt) {
      // az ellenfél ide-oda ugrál, hogy célozni kelljen
      const m = this.mv, o = this.off[1];
      this.wait -= dt;
      if (this.wait <= 0) {
        this.wait = U.rand(0.9, 2.2) - this.k * 0.5;
        m.fx = o.x;
        m.fz = o.z;
        m.x = U.rand(-1.5, 1.2);
        m.z = U.rand(-1.3, 0.5);
        m.t = 1;
      }
      if (m.t > 0) {
        m.t = Math.max(0, m.t - dt / 0.5);
        const e = 1 - m.t;
        o.x = U.lerp(m.fx, m.x, U.ease.inOutQuad(e));
        o.z = U.lerp(m.fz, m.z, U.ease.inOutQuad(e));
        o.y = Math.sin(e * Math.PI) * 0.75;
      } else o.y = 0;
      this.nextStar -= dt;
      if (this.nextStar <= 0) {
        this.nextStar = U.rand(5, 8);
        this.stars.push({ x: TT.W / 2 + U.rand(-90, 90), y: TT.TOP + U.rand(170, 250), t: 0 });
      }
      for (const s of this.stars) s.t += dt;
      this.stars = this.stars.filter((s) => s.t < 5);
      if (!this.crate && this.k > 0.28 && Math.random() < dt * 0.25) this.crate = { x: TT.W / 2 + U.rand(-40, 110), t: 0, hp: 2 };
      if (this.crate && (this.crate.t += dt) > 7) this.crate = null;
    }
    crateY() {
      return this.me.y - 130 - Math.sin(this.crate.t * 1.7) * 70;
    }
    fly(dt) {
      const f = this.foe, w = 27 * f.s, top = f.y - 104 * f.s, neck = f.y - 52 * f.s;
      for (const s of this.shots) {
        for (let n = 0; n < 3 && !s.dead; n++) {
          const d = dt / 3;
          s.vy += this.G * d;
          s.x += s.vx * d;
          s.y += s.vy * d;
          s.t += d;
          s.r += d * 11;
          const st = this.stars.find((q) => Math.hypot(q.x - s.x, q.y - s.y) < 42);
          if (st) {
            st.t = 99;
            this.power(16);
            this.say('+ SZUPER', P.gold, st.x, st.y, 24);
            TT.audio.sfx('coin');
            TT.fx.burst(st.x, st.y, 14, { colors: [P.gold, '#ffffff'], shape: 'star', speed: 260, size: 8, life: 0.6 });
          }
          const c = this.crate;
          if (c && Math.abs(s.x - c.x) < 38 && Math.abs(s.y - this.crateY()) < 38) {
            s.dead = true;
            TT.audio.sfx('box');
            TT.fx.burst(s.x, s.y, 10, { color: '#c8a165', shape: 'square', speed: 220, size: 8, life: 0.5 });
            if (--c.hp <= 0) this.crate = null;
          } else if (f.alive && Math.abs(s.x - f.x) < w && s.y > top && s.y < f.y + 6) {
            s.dead = true;
            const head = s.y < neck, sp = 1 + Math.min(0.35, s.t * 0.2);
            this.hitNow((head ? 17 : 12) * sp, { crit: false });
            if (head) this.say('FEJES!', P.gold, f.x, top - 34, 28);
            this.cheer(5);
          } else if (s.y > f.y + 60 || s.x > TT.R + 60 || s.x < TT.L - 80) {
            s.dead = true;
            this.miss();
          }
        }
      }
      this.shots = this.shots.filter((s) => !s.dead);
    }
    idle(dt) {
      this.fly(dt);
      this.aim = null;
    }
    cam(g) {
      g.x = 0;
      g.yaw = 0;
      g.dist = 11.6;
      g.y = 1.75;
      g.pitch = 0.09;
    }
    draw(ctx) {
      const c = this.crate;
      if (c) {
        const y = this.crateY(), s = U.ease.outBack(U.clamp(c.t / 0.3, 0, 1));
        ctx.save();
        ctx.translate(c.x, y);
        ctx.scale(s, s);
        card(ctx, 0, 0, 68, 68, c.hp > 1 ? '#d9a45a' : '#b98240', { r: 7 });
        ctx.fillStyle = INK;
        ctx.fillRect(-34, -3, 68, 5);
        ctx.fillRect(-3, -34, 5, 68);
        ctx.restore();
      }
      for (const s of this.stars) {
        D.star(ctx, s.x, s.y + Math.sin(s.t * 3) * 6, 25 * Math.min(1, s.t * 4), 11 * Math.min(1, s.t * 4), 5, Math.sin(s.t * 2) * 0.2);
        ctx.lineWidth = 8;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = P.gold;
        ctx.fill();
      }
      const f = this.from();
      if (this.aim) {
        const v = this.vel(this.aim), ok = v.len > 26 && this.reload <= 0;
        // gumi az ujjtól az induló pontig
        ctx.lineCap = 'round';
        for (const [col, lw] of [[INK, 13], [ok ? P.red : '#8d86a6', 6]]) {
          ctx.strokeStyle = col;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.moveTo(this.aim.sx, this.aim.sy);
          ctx.lineTo(this.aim.px, this.aim.py);
          ctx.stroke();
        }
        disc(ctx, this.aim.sx, this.aim.sy, 13, '#ffffff', 4);
        disc(ctx, this.aim.px, this.aim.py, 24, ok ? P.red : '#8d86a6', 4);
        if (ok) {
          const n = this.easy ? 14 : 9;
          for (let i = 1; i <= n; i++) {
            const t = i * 0.062, x = f.x + v.x * t, y = f.y + v.y * t + 0.5 * this.G * t * t;
            disc(ctx, x, y, 7 * (1 - i / (n + 4)), '#ffffff', 2.5);
          }
        }
        this.slice(ctx, f.x, f.y, Math.atan2(v.y, v.x) - Math.PI / 2 + Math.PI, 1);
      } else if (this.reload <= 0 && !this.frozen) this.slice(ctx, f.x, f.y + Math.sin(TT.time * 4) * 3, 0.3, 0.9);
      for (const s of this.shots) this.slice(ctx, s.x, s.y, s.r, 1.15);
      for (const o of this.foes) {
        if (o.dead || o.t < 0) continue;
        const u = o.t / o.T;
        ctx.save();
        ctx.translate(o.sx, o.sy);
        ctx.beginPath();
        ctx.arc(0, 0, 32 + (1 - u) * 44, 0, TAU);
        ctx.lineWidth = 9;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.lineWidth = 5;
        ctx.strokeStyle = P.red;
        ctx.stroke();
        ctx.rotate(-o.t * 8);
        ctx.beginPath();
        ctx.arc(0, 0, 25, 0, TAU);
        ctx.arc(0, 0, 11, 0, TAU, true);
        ctx.lineWidth = 7;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = '#38e0c0';
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(12, -4, 12, 8);
        ctx.restore();
      }
      if (!this.good && !this.aim) {
        const u = (this.t * 0.6) % 1, e = U.ease.outCubic(U.clamp(u * 1.5, 0, 1)), x = TT.W / 2 - 40, y = TT.BOT - 130;
        this.label(ctx, 'HÚZD HÁTRA, ÉS ENGEDD EL!', TT.BOT - 34);
        ctx.setLineDash([8, 8]);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 120 * e, y + 44 * e);
        ctx.stroke();
        ctx.setLineDash([]);
        hand(ctx, x - 120 * e, y + 44 * e, u < 0.8);
      }
    }
  }
  reg('sling', 'PIZZACSÚZLI', '#ffb000', 'pizza', [
    'Húzd hátra az ujjad bárhol, célozz, és engedd el! A fejtalálat többet ér.',
    'Ragasztószalagot dobnak feléd: koppints rá, mielőtt eltalál!',
    'Csillag eltalálása: tölti a szuperedet.',
  ], Sling, (ctx, t, w, h) => {
    const u = (t * 0.55) % 1, e = U.ease.outCubic(U.clamp(u / 0.45, 0, 1)), go = U.clamp((u - 0.5) / 0.3, 0, 1), hit = u > 0.8;
    dolls(ctx, w, h, { bl: hit ? 0.3 : 0 });
    const x = 100 - 60 * e, y = 178 + 24 * e;
    if (!go) {
      ctx.strokeStyle = P.red;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(100, 178);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    if (!hit) Sling.prototype.slice(ctx, U.lerp(70, 236, go), 122 - Math.sin(go * Math.PI) * 74, go * 7, 1);
    else D.star(ctx, 236, 112, 34, 16, 9, t), ctx.fillStyle = P.gold, ctx.fill();
    hand(ctx, go ? x - 6 : x, go ? y + 8 : y, !go);
  });

  // ======================= 4. KIRAKÓ =======================
  const GEMS = [
    { c: P.red, icon: 'fight' }, { c: P.blue, icon: 'bolt' }, { c: P.gold, icon: 'star' }, { c: P.green, icon: 'plus' }, { c: P.violet, icon: 'shield' },
  ];
  const gemCv = {};
  function gem(ctx, t, x, y, s, a) {
    let cv = gemCv[t];
    if (!cv) {
      cv = gemCv[t] = document.createElement('canvas');
      cv.width = cv.height = 144;
      const g = cv.getContext('2d');
      g.scale(144 / 60, 144 / 60);
      D.slab(g, 4.5, 3.5, 51, 48, { fill: GEMS[t].c, lip: 4, line: 3, r: 11, k: t });
      D.icon(g, GEMS[t].icon, 30, 28, 31, INK);
    }
    if (a != null) ctx.globalAlpha = a;
    ctx.drawImage(cv, x - s / 2, y - s / 2, s, s);
    ctx.globalAlpha = 1;
  }
  const COLS = 6, ROWS = 5;
  class Match extends Mode {
    begin() {
      this.off[0].x = -1.45;
      this.off[1].x = 1.45;
      this.gr = [];
      do {
        for (let i = 0; i < COLS * ROWS; i++) this.gr[i] = this.mk(i);
      } while (this.find().length || !this.moveOf());
      this.ph = 'play';
      this.cnt = 3;
      this.sh = 0;
      this.sum = null;
      this.idleT = 0;
      this.noCombo = true;
    }
    mk(i, y) {
      return { t: Math.floor(Math.random() * 5), x: i % COLS, y: y != null ? y : Math.floor(i / COLS), k: 1 };
    }
    get S0() {
      return Math.min(60, (TT.VH - 214) / ROWS);
    }
    org() {
      const s = this.S0;
      return { x: TT.W / 2 - (COLS * s) / 2, y: TT.BOT - 16 - ROWS * s, s };
    }
    find() {
      const out = new Set(), g = this.gr;
      const scan = (a, d, n) => {
        let run = [a];
        for (let k = 1; k <= n; k++) {
          const p = a + (k - 1) * d, q = a + k * d;
          if (k < n && g[q].t === g[p].t) run.push(q);
          else {
            if (run.length >= 3) run.forEach((i) => out.add(i));
            run = [q];
          }
        }
      };
      for (let r = 0; r < ROWS; r++) scan(r * COLS, 1, COLS);
      for (let c = 0; c < COLS; c++) scan(c, COLS, ROWS);
      return [...out];
    }
    swapT(a, b) {
      const g = this.gr, o = g[a];
      g[a] = g[b];
      g[b] = o;
    }
    moveOf() {
      for (let i = 0; i < COLS * ROWS; i++) {
        for (const j of [i % COLS < COLS - 1 ? i + 1 : -1, i + COLS < COLS * ROWS ? i + COLS : -1]) {
          if (j < 0) continue;
          this.swapT(i, j);
          const ok = this.find().length > 0;
          this.swapT(i, j);
          if (ok) return [i, j];
        }
      }
      return null;
    }
    cell(x, y) {
      const o = this.org(), c = Math.floor((x - o.x) / o.s), r = Math.floor((y - o.y) / o.s);
      return c >= 0 && c < COLS && r >= 0 && r < ROWS ? r * COLS + c : -1;
    }
    slide(dt) {
      let moving = false;
      this.gr.forEach((g, i) => {
        const tx = i % COLS, ty = Math.floor(i / COLS);
        g.x = U.approach(g.x, tx, dt * 9);
        g.y = U.approach(g.y, ty, dt * (9 + (ty - g.y) * 2));
        if (g.x !== tx || g.y !== ty) moving = true;
      });
      return moving;
    }
    idle(dt) {
      this.slide(dt);
      this.pick = null;
    }
    step(dt) {
      const moving = this.slide(dt);
      if (this.ph === 'play') {
        this.idleT += dt;
        if (this.stale) this.refill();
        if (moving || this.q.length || this.me.action || this.foe.action) return;
        for (const t of this.taps()) {
          const i = this.cell(t.x, t.y);
          if (i >= 0) this.pick = { i, id: t.id, x: t.x, y: t.y };
        }
        const pk = this.pick;
        if (!pk) return;
        const p = TT.input.pointers.get(pk.id) || TT.input.releases.find((r) => r.id === pk.id);
        if (!p) {
          this.pick = null;
          return;
        }
        const dx = p.x - pk.x, dy = p.y - pk.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < this.S0 * 0.38) return;
        const c = pk.i % COLS, r = Math.floor(pk.i / COLS), hz = Math.abs(dx) > Math.abs(dy);
        const nc = c + (hz ? Math.sign(dx) : 0), nr = r + (hz ? 0 : Math.sign(dy));
        this.pick = null;
        if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) return;
        const j = nr * COLS + nc;
        this.swapT(pk.i, j);
        TT.audio.sfx('move');
        if (this.find().length) {
          this.ph = 'fall';
          this.casc = 0;
          this.sum = { p: 0, n: 0 };
          this.wt = 0.13;
        } else {
          this.back = [pk.i, j];
          this.ph = 'back';
          this.wt = 0.14;
        }
      } else if (this.ph === 'back') {
        if ((this.wt -= dt) > 0) return;
        this.swapT(this.back[0], this.back[1]);
        TT.audio.sfx('error');
        this.ph = 'play';
      } else if (this.ph === 'fall') {
        if (moving || (this.wt -= dt) > 0) return;
        const m = this.find();
        if (!m.length) {
          this.turn();
          return;
        }
        this.casc++;
        this.pop(m);
      } else if (this.ph === 'pop') {
        for (const i of this.dead) this.gr[i].k = Math.max(0, this.gr[i].k - dt * 6);
        if ((this.wt -= dt) > 0) return;
        for (let c = 0; c < COLS; c++) {
          const keep = [];
          for (let r = ROWS - 1; r >= 0; r--) if (!this.dead.includes(r * COLS + c)) keep.push(this.gr[r * COLS + c]);
          for (let r = ROWS - 1, k = 0; r >= 0; r--, k++) this.gr[r * COLS + c] = keep[k] || Object.assign(this.mk(c, -1 - (k - keep.length)));
        }
        this.ph = 'fall';
        this.wt = 0.05;
      } else if (this.ph === 'foe') {
        if (this.ft > 0) {
          if ((this.ft -= dt) > 0 || this.me.action || this.q.length) {
            this.ft = Math.max(this.ft, 0.01);
            return;
          }
          this.ft = 0;
          this.a = this.foeAct(37, 0.8);
          if (this.a && this.sh > 0) {
            this.sh--;
            this.a.res = 'block';
          }
        }
        if (this.coming(this.a)) return;
        this.a = null;
        this.ph = 'play';
        this.idleT = 0;
      }
    }
    // ha nincs több lehetséges lépés, új kövek hullanak (minden kör elején ellenőrizve)
    refill() {
      this.stale = false;
      if (this.moveOf()) return;
      do {
        for (let i = 0; i < COLS * ROWS; i++) this.gr[i] = this.mk(i, Math.floor(i / COLS) - ROWS);
      } while (this.find().length || !this.moveOf());
      this.say('ÚJ KÖVEK!', P.gold);
    }
    pop(m) {
      this.dead = m;
      this.stale = true;
      this.ph = 'pop';
      this.wt = 0.2;
      const by = [0, 0, 0, 0, 0], mul = 1 + (this.casc - 1) * 0.3, o = this.org(), f = this.me;
      for (const i of m) {
        by[this.gr[i].t]++;
        const x = o.x + (i % COLS + 0.5) * o.s, y = o.y + (Math.floor(i / COLS) + 0.5) * o.s;
        TT.fx.burst(x, y, 4, { color: GEMS[this.gr[i].t].c, shape: 'square', speed: 170, size: 7, life: 0.4 });
      }
      this.sum.p += (by[0] * 5.4 + by[1] * 4) * mul;
      this.sum.n += by[0] + by[1];
      if (by[1] >= 3) this.cnt++;
      if (by[2]) this.power(by[2] * 7 * mul);
      if (by[3]) {
        const heal = Math.round(f.maxHp * 0.02 * by[3] * mul);
        f.hp = Math.min(f.maxHp, f.hp + heal);
        this.c.emit('heal', { f, amount: heal });
      }
      if (by[4]) this.sh = Math.min(3, this.sh + Math.floor(by[4] / 3));
      this.good++;
      for (let i = 0; i < 3; i++) TT.audio.beep(392 * Math.pow(2, (this.casc * 2 + i * 4) / 12), 0.1, { type: 'triangle', vol: 0.13, delay: i * 0.05 });
      if (this.casc > 1) this.say(`${this.casc}× LÁNC!`, P.gold, TT.W / 2, o.y - 6, 30);
    }
    turn() {
      if (this.sum.p > 0) this.strike(this.sum.p, this.sum.p > 34 ? 2 : this.sum.p > 20 ? 1 : 0);
      this.cnt--;
      this.ph = 'play';
      this.idleT = 0;
      if (this.cnt > 0) return;
      this.cnt = this.k > 0.55 ? 2 : 3;
      this.ph = 'foe';
      this.ft = 0.25;
    }
    cam(g) {
      g.x = 0;
      g.yaw = 0;
      g.dist = 11.4;
      g.y = 1.25;
      g.pitch = 0.1;
    }
    draw(ctx) {
      const o = this.org(), s = o.s, w = COLS * s, h = ROWS * s;
      D.slab(ctx, o.x - 9, o.y - 9, w + 18, h + 18, { fill: '#241a4e', lip: 5, line: 4, r: 15 });
      ctx.save();
      D.rr(ctx, o.x - 6, o.y - 6, w + 12, h + 12, 11);
      ctx.clip();
      ctx.fillStyle = '#33285e';
      for (let i = 0; i < COLS * ROWS; i++) if ((i + Math.floor(i / COLS)) % 2) ctx.fillRect(o.x + (i % COLS) * s, o.y + Math.floor(i / COLS) * s, s, s);
      const hint = this.ph === 'play' && (this.idleT > 6 || (!this.good && this.idleT > 1)) ? this.hint || (this.hint = this.moveOf()) : (this.hint = null);
      this.gr.forEach((g, i) => {
        if (g.k <= 0) return;
        const wob = hint && hint.includes(i) ? 1 + Math.sin(TT.time * 9) * 0.08 : 1, sel = this.pick && this.pick.i === i ? 1.12 : 1;
        gem(ctx, g.t, o.x + (g.x + 0.5) * s, o.y + (g.y + 0.5) * s, s * wob * sel * (0.3 + 0.7 * g.k), g.k < 1 ? g.k : null);
      });
      ctx.restore();
      // támadásig hátralévő lépések az ellenfél fölött
      const f = this.foe, fy = f.y - 104 * f.s - 26;
      const hot = this.cnt === 1;
      ctx.save();
      ctx.translate(U.clamp(f.x, o.x + w + 50, TT.R - 40), Math.max(TT.TOP + 176, fy));
      if (hot) ctx.scale(1 + Math.sin(TT.time * 9) * 0.07, 1 + Math.sin(TT.time * 9) * 0.07);
      disc(ctx, 0, 0, 23, hot ? P.red : P.cream, 4);
      D.text(ctx, String(this.cnt), 0, 1, { size: 29, align: 'center', color: hot ? '#ffffff' : INK, stroke: false, display: true });
      ctx.restore();
      for (let i = 0; i < 3; i++) D.icon(ctx, 'shield', o.x - 34, TT.BOT - 40 - i * 34, 30, i < this.sh ? P.violet : 'rgba(255,255,255,0.25)');
      this.sup = { x: Math.min(TT.R - 58, o.x + w + 86), y: TT.BOT - 66 };
      if (!this.good && hint) {
        const u = (this.t * 0.8) % 1, e = U.ease.inOutQuad(U.clamp(u * 1.5, 0, 1)), a = hint[0], b = hint[1];
        const px = (i) => o.x + (i % COLS + 0.5) * s, py = (i) => o.y + (Math.floor(i / COLS) + 0.5) * s;
        hand(ctx, U.lerp(px(a), px(b), e), U.lerp(py(a), py(b), e), u < 0.7);
      }
    }
  }
  reg('match', 'KINCSES KIRAKÓ', '#2ec4b6', 'box', [
    'Húzz egy követ a szomszédja helyére, hogy 3 egyforma legyen egy sorban!',
    'Ököl és villám: ütés. Csillag: szuper. Plusz: gyógyít. Pajzs: kivéd egy támadást.',
    'Az ellenfél fölötti szám mutatja, hány lépés múlva üt.',
  ], Match, (ctx, t, w, h) => {
    const u = (t * 0.5) % 1, e = U.ease.inOutQuad(U.clamp(u / 0.4, 0, 1)), pop = u > 0.5 ? Math.max(0, 1 - (u - 0.5) * 6) : 1;
    const G = [[1, 0, 3], [0, 4, 0], [2, 1, 4]], s = 66, ox = w / 2 - s * 1.5, oy = h / 2 - s * 1.5;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      let y = r;
      if (c === 1 && r === 0) y = e;
      if (c === 1 && r === 1) y = 1 - e;
      const red = G[r][c] === 0;
      gem(ctx, G[r][c], ox + (c + 0.5) * s, oy + (y + 0.5) * s, s * (red ? 0.2 + 0.8 * pop : 1), red ? pop : null);
    }
    hand(ctx, w / 2, oy + (e + 0.5) * s, u < 0.45);
  });
})(window.TT);
