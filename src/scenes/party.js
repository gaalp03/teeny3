'use strict';
// Páros Parti: két játékos egy telefonon. A bal fél az 1., a jobb fél a 2. játékosé, tíz rövid minijáték,
// aki előbb gyűjt össze 3 vagy 5 csillagot, az nyer. A 2. játékos helyett a gép is játszhat.
(function (TT) {
  const U = TT.U;
  const D = TT.D;
  const INK = D.INK;
  const P = D.PAL;
  const TAU = Math.PI * 2;
  const kit = TT.modeKit;
  const SIDE = [{ name: '1. JÁTÉKOS', art: 'AZ ', c: P.blue, dark: '#1f3f86', ray: '#27509f' }, { name: '2. JÁTÉKOS', art: 'A ', c: P.red, dark: '#7a2340', ray: '#92304c' }];
  const BGS = ['ship', 'candy', 'dino', 'moon', 'neon', 'dome'];
  const face = (id) => TT.art.figureCanvas(id, 128, { pedestal: false });
  const sfx = (n) => TT.audio.sfx(n);

  // a képernyő egyik fele (a fejléc alatt)
  function half(s) {
    const w = TT.VW / 2 - 20, y = TT.TOP + 92;
    return { x: s ? TT.W / 2 + 6 : TT.L + 14, y, w, h: TT.BOT - 16 - y, cx: s ? TT.W / 2 + 6 + w / 2 : TT.L + 14 + w / 2 };
  }
  const label = (ctx, str, x, y, size, color) => D.text(ctx, str, x, y, { size, align: 'center', color: color || '#ffffff', display: true, lw: 6 });
  function bomb(ctx, x, y, r, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r * 0.45, -r * 0.75);
    ctx.quadraticCurveTo(r * 0.75, -r * 1.5, r * 1.2, -r * 1.25);
    ctx.lineWidth = r * 0.26;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = r * 0.12;
    ctx.strokeStyle = '#ffe6b0';
    ctx.stroke();
    kit.disc(ctx, 0, 0, r, '#3a3358', Math.max(3, r * 0.14));
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.38, -r * 0.42, r * 0.22, r * 0.13, -0.7, 0, TAU);
    ctx.fill();
    D.star(ctx, r * 1.2, -r * 1.25, r * (0.42 + 0.14 * Math.sin((t || TT.time) * 26)), r * 0.18, 7, TT.time * 7);
    ctx.fillStyle = P.gold;
    ctx.fill();
    ctx.restore();
  }

  // ======================= MINIJÁTÉKOK =======================
  // közös: sc pontok, lock büntetés (mp), res: 0/1 a győztes, -1 döntetlen. A gép az ai() lépéseivel játszik.
  class Game {
    constructor(S) {
      this.S = S;
      this.t = 0;
      this.sc = [0, 0];
      this.lock = [0, 0];
      this.res = null;
      this.w = 0.6; // a gép következő lépéséig
      this.begin();
    }
    begin() {}
    tap() {}
    step() {}
    ai() {}
    draw() {}
    finish(w) {
      if (this.res == null) this.res = w;
    }
    // időre játszott játék vége: a több pont nyer
    timeUp() {
      this.finish(this.sc[0] === this.sc[1] ? -1 : this.sc[0] > this.sc[1] ? 0 : 1);
    }
    add(s, n, x, y) {
      this.sc[s] = Math.max(0, this.sc[s] + n);
      if (x != null) TT.fx.text(x, y, (n > 0 ? '+' : '') + n, { color: n > 0 ? '#7bff6b' : '#ff8a80', tsize: 30, vy: -90 });
    }
    bad(s, sec) {
      this.lock[s] = sec;
      sfx('error');
    }
    // a gép ennyi idő múlva lép újra
    wait(dt, a, b) {
      if ((this.w -= dt) > 0) return true;
      this.w = U.rand(a, b);
      return false;
    }
    panel(ctx, s, o) {
      const r = half(s);
      D.card(ctx, r.x, r.y, r.w, r.h, { fill: SIDE[s].dark, r: 16, lip: 6, line: 4 });
      // lassan forgó, lapos sugarak
      ctx.save();
      D.rr(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 14);
      ctx.clip();
      ctx.beginPath();
      const R = Math.hypot(r.w, r.h), a0 = TT.time * (s ? -0.05 : 0.05);
      for (let i = 0; i < 9; i++) {
        const a = a0 + (i / 9) * TAU, b = a + TAU / 18;
        ctx.moveTo(r.cx, r.y + r.h * 0.54);
        ctx.lineTo(r.cx + Math.cos(a) * R, r.y + r.h * 0.54 + Math.sin(a) * R);
        ctx.lineTo(r.cx + Math.cos(b) * R, r.y + r.h * 0.54 + Math.sin(b) * R);
        ctx.closePath();
      }
      ctx.fillStyle = SIDE[s].ray;
      ctx.fill();
      ctx.restore();
      if (!(o && o.noScore)) label(ctx, String(this.sc[s]), r.cx, r.y + 32, 46);
      return r;
    }
    cover(ctx, s) {
      if (this.lock[s] <= 0) return;
      const r = half(s);
      ctx.save();
      D.rr(ctx, r.x, r.y, r.w, r.h, 16);
      ctx.fillStyle = 'rgba(150,20,40,0.5)';
      ctx.fill();
      D.icon(ctx, 'close', r.cx, r.y + r.h / 2, 110, '#ffffff');
      ctx.restore();
    }
  }

  // 1. KOPPINTÓVERSENY
  class Mash extends Game {
    begin() {
      this.pos = 0;
      this.dur = 8;
      this.pr = [0, 0];
      this.n = [0, 0];
    }
    tap(s) {
      this.n[s]++;
      this.pr[s] = 1;
      this.pos += (s ? -1 : 1) * 0.052;
      TT.audio.beep(220 + this.n[s] * 9 + s * 40, 0.05, { type: 'sawtooth', vol: 0.045 });
    }
    step(dt) {
      this.pr = this.pr.map((v) => Math.max(0, v - dt * 7));
      if (Math.abs(this.pos) >= 1) return this.finish(this.pos > 0 ? 0 : 1);
      if (this.t > this.dur && Math.abs(this.pos) > 0.02) this.finish(this.pos > 0 ? 0 : 1);
      else if (this.t > this.dur + 4) this.finish(-1);
    }
    ai(dt) {
      if (!this.wait(dt, 0.14, 0.22)) this.tap(1);
    }
    draw(ctx) {
      const q = [this.S.pos(0), this.S.pos(1)], a = { x: q[0].x + 20 * q[0].s / 72, y: q[0].y - q[0].s * 1.05 }, b = { x: q[1].x - 20 * q[1].s / 72, y: q[1].y - q[1].s * 1.05 };
      const m = { x: U.lerp(a.x + 26, b.x - 26, (U.clamp(this.pos, -1, 1) + 1) / 2), y: (a.y + b.y) / 2 + Math.sin(TT.time * 26) * 3 };
      const beam = TT.MODES.tug.cls.prototype.beam;
      beam(ctx, a, m, P.blue, 24 + this.pos * 8);
      beam(ctx, b, m, P.red, 24 - this.pos * 8);
      D.star(ctx, m.x, m.y, 50 + Math.sin(TT.time * 30) * 7, 25, 11, TT.time * 3);
      ctx.lineJoin = 'round';
      ctx.lineWidth = 9;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      for (const s of [0, 1]) {
        const r = half(s), on = this.pr[s] > 0.35;
        const bx = r.cx + (s ? 1 : -1) * r.w * 0.2;
        D.roundButton(ctx, bx, TT.BOT - 96, 78, '', { color: s ? 'red' : 'blue', pressed: on });
        D.icon(ctx, 'bolt', bx, TT.BOT - 98 + (on ? 7 : 0), 84, '#ffffff');
        label(ctx, 'KOPPINTS!', r.cx - (s ? 1 : -1) * r.w * 0.17, TT.BOT - 60, 28);
      }
    }
  }

  // 2. VILLÁMPÁRBAJ
  class Quick extends Game {
    begin() {
      this.next();
    }
    next() {
      this.ph = 'wait';
      this.pt = 0;
      this.at = U.rand(1.6, 4.4);
      this.fk = [];
      for (let t = U.rand(0.7, 1.2); t < this.at - 0.5; t += U.rand(0.8, 1.3)) this.fk.push({ t, w: U.pick(['MAJD!', 'MUST!', 'MÉG NE!', 'MOHA!', 'MÓKUS!']) });
      this.msg = null;
      this.w = U.rand(0.33, 0.62);
      this.early = Math.random() < 0.1;
    }
    give(s, msg) {
      this.sc[s]++;
      this.ph = 'end';
      this.pt = 0;
      this.msg = { s, msg };
      sfx('hit');
      TT.shake(8, 0.25);
      this.S.poke(s);
    }
    tap(s) {
      if (this.ph === 'wait') {
        sfx('error');
        this.give(1 - s, 'TÚL KORÁN!');
      } else if (this.ph === 'go') this.give(s, Math.round(this.pt * 1000) + ' ms');
    }
    step(dt) {
      this.pt += dt;
      if (this.ph === 'wait') {
        for (const f of this.fk) if (!f.on && this.pt >= f.t) {
          f.on = true;
          sfx('move');
        }
        if (this.pt >= this.at) {
          this.ph = 'go';
          this.pt = 0;
          sfx('go');
        }
      } else if (this.ph === 'go' && this.pt > 3) this.next();
      else if (this.ph === 'end' && this.pt > 1.7) {
        if (this.sc[0] >= 2 || this.sc[1] >= 2) this.finish(this.sc[0] >= 2 ? 0 : 1);
        else this.next();
      }
    }
    ai() {
      if (this.ph === 'go' && this.pt >= this.w) this.tap(1);
      else if (this.ph === 'wait' && this.early && this.fk.some((f) => f.on)) this.tap(1);
    }
    draw(ctx) {
      const y = TT.TOP + 190, f = this.ph === 'wait' ? this.fk.filter((q) => q.on && this.pt - q.t < 0.55).pop() : null;
      if (this.ph === 'go') {
        const k = 1 + Math.max(0, 0.25 - this.pt) * 2;
        ctx.save();
        ctx.translate(TT.W / 2, y);
        ctx.scale(k, k);
        D.star(ctx, 0, 0, 150, 104, 16, TT.time * 2);
        ctx.lineJoin = 'round';
        ctx.lineWidth = 12;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = P.gold;
        ctx.fill();
        D.text(ctx, 'MOST!', 0, 4, { size: 74, align: 'center', color: INK, stroke: false, display: true });
        ctx.restore();
      } else if (f) D.banner(ctx, f.w, TT.W / 2, y, { size: 46, color: '#b9b0d0' });
      else if (this.ph === 'wait') label(ctx, 'VÁRJ…', TT.W / 2, y, 44, '#d9d0ff');
      else if (this.msg) {
        label(ctx, this.msg.msg, half(this.msg.msg === 'TÚL KORÁN!' ? 1 - this.msg.s : this.msg.s).cx, y + 20, 40, this.msg.msg === 'TÚL KORÁN!' ? '#ff8a80' : '#7bff6b');
        label(ctx, `${this.sc[0]} : ${this.sc[1]}`, TT.W / 2, y - 6, 58);
      }
    }
  }

  // 3. PIZZAESŐ
  class Rain extends Game {
    begin() {
      this.dur = 15;
      this.px = [0.5, 0.5];
      this.ls = [];
      for (let t = 0.3, i = 0; t < this.dur - 1.2; i++) {
        const r = Math.random();
        this.ls.push({ t, u: U.rand(0.1, 0.9), k: r < 0.2 ? 'bomb' : r < 0.3 ? 'gold' : 'pizza', T: 1.75 - (t / this.dur) * 0.6, got: [0, 0] });
        t += U.rand(0.36, 0.62) * (1.1 - (t / this.dur) * 0.4);
      }
    }
    step(dt) {
      for (const p of TT.input.pointers.values()) {
        const s = p.sx < TT.W / 2 ? 0 : 1, r = half(s);
        if (s && this.S.bot) continue;
        this.px[s] = U.approach(this.px[s], U.clamp((p.x - r.x) / r.w, 0.08, 0.92), dt * 5);
      }
      for (const o of this.ls) {
        if (this.t < o.t + o.T || o.done) continue;
        o.done = true;
        for (const s of [0, 1]) {
          const r = half(s), x = r.x + o.u * r.w, y = r.y + r.h - 56;
          if (Math.abs(this.px[s] - o.u) * r.w > 58) continue;
          o.got[s] = 1;
          const n = o.k === 'bomb' ? -3 : o.k === 'gold' ? 3 : 1;
          this.add(s, n, x, y - 30);
          TT.fx.burst(x, y, n < 0 ? 16 : 8, { colors: n < 0 ? ['#ff5a1a', '#ffd23f'] : [P.gold, '#ffffff'], shape: n < 0 ? 'circle' : 'star', speed: 240, size: 8, life: 0.45 });
          sfx(n < 0 ? 'hit' : n > 1 ? 'perfect' : 'coin');
          if (n < 0) TT.shake(6, 0.2);
        }
      }
      if (this.t > this.dur) this.timeUp();
    }
    ai(dt) {
      const L = this.ls.filter((o) => !o.done && this.t > o.t + 0.35), good = L.filter((o) => o.k !== 'bomb')[0], bad = L.filter((o) => o.k === 'bomb')[0];
      let to = good ? good.u : 0.5;
      if (bad && Math.abs(bad.u - to) < 0.16 && bad.t + bad.T - this.t < 0.6) to += to > 0.5 ? -0.25 : 0.25;
      this.px[1] = U.approach(this.px[1], to, dt * 0.62);
    }
    draw(ctx) {
      const slice = TT.MODES.sling.cls.prototype.slice;
      for (const s of [0, 1]) {
        const r = this.panel(ctx, s), py = r.y + r.h - 44, x = r.x + this.px[s] * r.w;
        ctx.save();
        D.rr(ctx, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 14);
        ctx.clip();
        for (const o of this.ls) {
          const u = (this.t - o.t) / o.T;
          if (u < 0 || u > 1.14 || o.got[s]) continue;
          const ox = r.x + o.u * r.w, oy = U.lerp(r.y - 30, py - 12, u * u * 0.45 + u * 0.55);
          if (o.k === 'bomb') bomb(ctx, ox, oy, 25, this.t);
          else {
            if (o.k === 'gold') {
              D.star(ctx, ox, oy, 46, 30, 10, TT.time * 2);
              ctx.fillStyle = 'rgba(255,210,63,0.75)';
              ctx.fill();
            }
            slice.call(TT.MODES.sling.cls.prototype, ctx, ox, oy, o.t * 9 + this.t * 2.4, 1.05);
          }
        }
        ctx.restore();
        // tányér
        ctx.beginPath();
        ctx.ellipse(x, py + 6, 60, 17, 0, 0, TAU);
        ctx.fillStyle = INK;
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x, py, 56, 14, 0, 0, TAU);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x, py - 1, 36, 8, 0, 0, TAU);
        ctx.fillStyle = SIDE[s].c;
        ctx.fill();
        if (this.t < 2.6) kit.hand(ctx, r.cx + Math.sin(this.t * 4) * 70, r.y + r.h * 0.62, true);
      }
    }
  }

  // 4. MELYIK MÁS?
  const PAIRS = [['robin', 'robin_80s'], ['raven', 'raven_white'], ['raven_80s', 'raven'], ['cyborg', 'cyborg_80s'], ['starfire', 'star_warrior'], ['beastboy', 'bb_cowboy'], ['robin_ninja', 'robin'], ['silkie', 'silkie_gold'], ['starfire', 'star_80s'], ['beastboy', 'bb_80s'], ['gizmo', 'seemore'], ['raven', 'raven_rage']];
  class Odd extends Game {
    begin() {
      const L = U.shuffle(PAIRS.slice()).slice(0, 9);
      this.ls = L.map(([a, b]) => ({ a, b, i: Math.floor(Math.random() * 9), fl: Math.random() < 0.5 }));
      this.need = this.ls.flatMap((q) => [q.a, q.b]);
      this.at = [0, 0];
      this.pop = [0, 0];
      this.w = 1.8;
    }
    cell(s, i) {
      const r = half(s), g = Math.min((r.w - 30) / 3, (r.h - 74) / 3);
      return { x: r.cx + ((i % 3) - 1) * g, y: r.y + 62 + (Math.floor(i / 3) + 0.5) * g, g };
    }
    hit(s, i) {
      const q = this.ls[this.at[s] % this.ls.length], c = this.cell(s, i);
      if (i !== q.i) return this.bad(s, 1);
      this.sc[s]++;
      this.at[s]++;
      this.pop[s] = 0;
      sfx('perfect');
      TT.fx.burst(c.x, c.y, 12, { colors: [P.gold, '#ffffff'], shape: 'star', speed: 260, size: 8, life: 0.45 });
      if (this.sc[s] >= 4) this.finish(s);
      return null;
    }
    tap(s, x, y) {
      for (let i = 0; i < 9; i++) {
        const c = this.cell(s, i);
        if (Math.abs(x - c.x) < c.g / 2 && Math.abs(y - c.y) < c.g / 2) return this.hit(s, i);
      }
      return null;
    }
    step(dt) {
      this.pop = this.pop.map((v) => Math.min(1, v + dt * 5));
      if (this.t > 40) this.timeUp();
    }
    ai(dt) {
      if (this.wait(dt, 1.5, 3.1)) return;
      const q = this.ls[this.at[1] % this.ls.length];
      this.hit(1, Math.random() < 0.88 ? q.i : (q.i + 4) % 9);
    }
    draw(ctx) {
      for (const s of [0, 1]) {
        this.panel(ctx, s);
        const q = this.ls[this.at[s] % this.ls.length], k = U.ease.outBack(this.pop[s]);
        for (let i = 0; i < 9; i++) {
          const c = this.cell(s, i), e = c.g * 0.92;
          D.slab(ctx, c.x - e / 2, c.y - e / 2, e, e - 5, { fill: P.cream, lip: 4, line: 3, r: 10, k: i });
          const z = e * 0.94 * k;
          ctx.drawImage(face(i === q.i ? q.b : q.a), c.x - z / 2, c.y - z / 2 - 3, z, z);
        }
        this.cover(ctx, s);
      }
    }
  }

  // 5. LUFIPUKKASZTÓ
  class Pop extends Game {
    begin() {
      this.dur = 14;
      this.ls = [];
      for (let t = 0.1; t < this.dur - 1.6; t += U.rand(0.24, 0.42)) {
        const r = Math.random();
        this.ls.push({ t, u: U.rand(0.12, 0.88), k: r < 0.17 ? 'bomb' : r < 0.28 ? 'gold' : 'lufi', T: U.rand(2.2, 3.3) - (t / this.dur) * 0.6, c: U.pick([P.green, P.pink, P.teal, P.violet, '#ff9a3c']), got: [0, 0] });
      }
      this.w = 0.8;
    }
    at(o, s) {
      const r = half(s), u = (this.t - o.t) / o.T;
      return { x: r.x + o.u * r.w + Math.sin(this.t * 2.4 + o.t * 7) * 13, y: r.y + r.h + 40 - u * (r.h + 80), u };
    }
    hit(s, o) {
      const q = this.at(o, s), n = o.k === 'bomb' ? -3 : o.k === 'gold' ? 3 : 1;
      o.got[s] = 1;
      this.add(s, n, q.x, q.y);
      TT.fx.burst(q.x, q.y, 12, { colors: n < 0 ? ['#ff5a1a', '#ffd23f'] : [o.k === 'gold' ? P.gold : o.c, '#ffffff'], speed: 280, size: 8, life: 0.4 });
      sfx(n < 0 ? 'hit' : 'box');
      if (n > 0) TT.audio.beep(500 + this.sc[s] * 22, 0.08, { type: 'triangle', vol: 0.14 });
    }
    tap(s, x, y) {
      let best = null, bd = 62;
      for (const o of this.ls) {
        if (o.got[s] || this.t < o.t) continue;
        const q = this.at(o, s), d = Math.hypot(q.x - x, q.y - y);
        if (q.u < 1 && d < bd) {
          bd = d;
          best = o;
        }
      }
      if (best) this.hit(s, best);
    }
    step() {
      if (this.t > this.dur) this.timeUp();
    }
    ai(dt) {
      if (this.wait(dt, 0.4, 0.75)) return;
      const L = this.ls.filter((o) => !o.got[1] && (this.t - o.t) / o.T > 0.25 && (this.t - o.t) / o.T < 0.9), o = U.pick(L.filter((q) => q.k !== 'bomb' || Math.random() < 0.12));
      if (o) this.hit(1, o);
    }
    draw(ctx) {
      for (const s of [0, 1]) {
        const r = this.panel(ctx, s);
        ctx.save();
        D.rr(ctx, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 14);
        ctx.clip();
        for (const o of this.ls) {
          if (o.got[s] || this.t < o.t) continue;
          const q = this.at(o, s);
          if (q.u > 1) continue;
          if (o.k === 'bomb') {
            bomb(ctx, q.x, q.y, 27, this.t);
            continue;
          }
          const c = o.k === 'gold' ? P.gold : o.c;
          ctx.beginPath();
          ctx.moveTo(q.x, q.y + 34);
          ctx.quadraticCurveTo(q.x + 9, q.y + 52, q.x - 3, q.y + 68);
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(q.x, q.y, 30, 36, 0, 0, TAU);
          ctx.moveTo(q.x, q.y + 33);
          ctx.lineTo(q.x + 9, q.y + 45);
          ctx.lineTo(q.x - 9, q.y + 45);
          ctx.closePath();
          ctx.lineJoin = 'round';
          ctx.lineWidth = 7;
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.fillStyle = c;
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(q.x - 11, q.y - 15, 5, 10, 0.5, 0, TAU);
          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          ctx.fill();
          if (o.k === 'gold') D.icon(ctx, 'star', q.x + 1, q.y + 2, 32, INK);
        }
        ctx.restore();
      }
    }
  }

  // 6. PONT 5 MÁSODPERC
  class Clock extends Game {
    begin() {
      this.st = [null, null];
      this.w = 5 + (Math.random() + Math.random() - 1) * 1.1;
      this.end = 0;
    }
    tap(s) {
      if (this.st[s] != null || this.t < 0.6) return;
      this.st[s] = this.t;
      sfx('wheelstop');
    }
    step(dt) {
      if (this.t > 10) for (const s of [0, 1]) if (this.st[s] == null) this.st[s] = this.t;
      if (this.st[0] == null || this.st[1] == null) {
        if (this.t < 2.4 && Math.floor(this.t) !== Math.floor(this.t - dt)) sfx('cue');
        return;
      }
      this.end += dt;
      const d = this.st.map((v) => Math.abs(v - 5));
      if (this.end > 2.6) this.finish(Math.abs(d[0] - d[1]) < 0.005 ? -1 : d[0] < d[1] ? 0 : 1);
    }
    ai() {
      if (this.t >= this.w) this.tap(1);
    }
    draw(ctx) {
      const done = this.end > 0, d = this.st.map((v) => (v == null ? 9 : Math.abs(v - 5)));
      for (const s of [0, 1]) {
        const r = this.panel(ctx, s, { noScore: true }), y = r.y + r.h * 0.44, R = Math.min(120, r.h * 0.3), set = this.st[s] != null, win = done && d[s] <= d[1 - s];
        kit.disc(ctx, r.cx, y, R + 14, win ? P.gold : SIDE[s].c, 6);
        kit.disc(ctx, r.cx, y, R, P.cream, 5);
        const show = done || (!set && this.t < 2.4), v = done ? this.st[s] : this.t;
        if (show) {
          ctx.save();
          ctx.translate(r.cx, y);
          for (let i = 0; i < 10; i++) {
            ctx.rotate(TAU / 10);
            ctx.fillStyle = INK;
            ctx.fillRect(-3, -R + 8, 6, i === 4 ? 24 : 13);
          }
          ctx.restore();
          ctx.save();
          ctx.translate(r.cx, y);
          ctx.rotate((v / 10) * TAU);
          ctx.beginPath();
          ctx.moveTo(-6, 14);
          ctx.lineTo(0, -R + 22);
          ctx.lineTo(6, 14);
          ctx.closePath();
          ctx.fillStyle = P.red;
          ctx.fill();
          ctx.restore();
        } else D.text(ctx, set ? '' : '?', r.cx, y + 4, { size: 110, align: 'center', color: INK, stroke: false, display: true });
        if (set && !done) D.icon(ctx, 'check', r.cx, y, 110, '#18a84a');
        label(ctx, done ? this.st[s].toFixed(2).replace('.', ',') + ' mp' : set ? 'MEGÁLLÍTVA!' : show ? this.t.toFixed(1).replace('.', ',') : 'SZÁMOLJ TOVÁBB!', r.cx, r.y + r.h - 62, done ? 48 : 32, win ? '#ffe066' : '#ffffff');
      }
    }
  }

  // 7. JEGYEZD MEG!
  const PADS = [{ c: P.red, i: 'fight', f: 262 }, { c: P.gold, i: 'star', f: 330 }, { c: P.green, i: 'plus', f: 392 }, { c: P.violet, i: 'bolt', f: 523 }];
  class Memo extends Game {
    begin() {
      this.len = 4;
      this.next();
    }
    next() {
      this.code = [];
      for (let i = 0; i < this.len; i++) this.code.push((((this.code[i - 1] == null ? Math.floor(Math.random() * 4) : this.code[i - 1] + 1 + Math.floor(Math.random() * 3))) % 4));
      this.ph = 'show';
      this.pt = 0;
      this.i = -1;
      this.at = [0, 0];
      this.lit = [[0, 0, 0, 0], [0, 0, 0, 0]];
      this.w = U.rand(0.7, 1.1);
    }
    pad(s, i) {
      const r = half(s), g = Math.min((r.w - 24) / 2, (r.h - 78) / 2, 168);
      return { x: r.cx + (i % 2 ? 1 : -1) * g * 0.5, y: r.y + 66 + (i > 1 ? 1.5 : 0.5) * g, g };
    }
    push(s, i) {
      if (this.ph !== 'in') return;
      this.lit[s][i] = 1;
      if (this.code[this.at[s]] !== i) {
        this.at[s] = 0;
        this.bad(s, 0.8);
        return;
      }
      TT.audio.beep(PADS[i].f, 0.16, { type: 'triangle', vol: 0.16 });
      if (++this.at[s] >= this.code.length) {
        this.sc[s]++;
        this.ph = 'end';
        this.pt = 0;
        this.won = s;
        sfx('found');
      }
    }
    tap(s, x, y) {
      for (let i = 0; i < 4; i++) {
        const q = this.pad(s, i);
        if (Math.abs(x - q.x) < q.g / 2 && Math.abs(y - q.y) < q.g / 2) this.push(s, i);
      }
    }
    step(dt) {
      this.pt += dt;
      this.lit = this.lit.map((l) => l.map((v) => Math.max(0, v - dt * 3.4)));
      if (this.ph === 'show') {
        const i = Math.floor((this.pt - 0.7) / 0.58);
        if (i > this.i && i < this.code.length && i >= 0) {
          this.i = i;
          const c = this.code[i];
          this.lit[0][c] = this.lit[1][c] = 1.25;
          TT.audio.beep(PADS[c].f, 0.3, { type: 'triangle', vol: 0.17 });
        }
        if (i >= this.code.length) {
          this.ph = 'in';
          sfx('go');
        }
      } else if (this.ph === 'end' && this.pt > 1.4) {
        if (this.sc[this.won] >= 2) this.finish(this.won);
        else {
          this.len++;
          this.next();
        }
      } else if (this.ph === 'in' && this.pt > 40) this.finish(-1);
    }
    ai(dt) {
      if (this.ph !== 'in' || this.wait(dt, 0.45, 0.85)) return;
      this.push(1, Math.random() < 0.93 ? this.code[this.at[1]] : Math.floor(Math.random() * 4));
    }
    draw(ctx) {
      for (const s of [0, 1]) {
        const r = this.panel(ctx, s, { noScore: true });
        label(ctx, this.ph === 'show' ? 'FIGYELJ!' : this.ph === 'in' ? 'ISMÉTELD!' : this.won === s ? 'ELSŐ!' : 'LASSABB…', r.cx, r.y + 26, 28, this.ph === 'end' && this.won === s ? '#ffe066' : '#ffffff');
        for (let i = 0; i < this.code.length; i++) kit.disc(ctx, r.cx + (i - (this.code.length - 1) / 2) * 24, r.y + 54, 8, i < this.at[s] ? '#7bff6b' : '#ffffff', 3);
        PADS.forEach((p, i) => {
          const q = this.pad(s, i), l = this.lit[s][i], e = q.g * 0.93, dn = l > 0.4 ? 4 : 0;
          D.slab(ctx, q.x - e / 2, q.y - e / 2 + dn, e, e - 8, { fill: l > 0.25 ? '#ffffff' : p.c, lip: 8 - dn, line: 4, r: 16, k: i });
          D.icon(ctx, p.i, q.x, q.y - 4 + dn, e * 0.56, l > 0.25 ? p.c : INK);
          if (this.ph === 'show' && l <= 0.25) {
            D.rr(ctx, q.x - e / 2, q.y - e / 2, e, e, 16);
            ctx.fillStyle = 'rgba(20,10,50,0.4)';
            ctx.fill();
          }
        });
        this.cover(ctx, s);
      }
    }
  }

  // 8. FORRÓ BOMBA
  class Hot extends Game {
    begin() {
      this.h = Math.random() < 0.5 ? 0 : 1;
      this.fuse = U.rand(9, 16);
      this.fly = 0;
      this.tick = 0;
      this.fresh();
    }
    fresh() {
      this.left = 3;
      this.spot();
      this.w = U.rand(0.5, 0.9);
    }
    spot() {
      const r = half(this.h), o = this.p;
      do this.p = { x: r.x + U.rand(0.2, 0.8) * r.w, y: r.y + U.rand(0.42, 0.84) * r.h };
      while (o && Math.hypot(o.x - this.p.x, o.y - this.p.y) < 90);
    }
    tap(s, x, y) {
      if (s !== this.h || this.fly > 0 || this.boom || Math.hypot(x - this.p.x, y - this.p.y) > 66) return;
      TT.fx.ring(this.p.x, this.p.y, { color: '#ffffff', size2: 80 });
      TT.audio.beep(420 + (3 - this.left) * 140, 0.09, { type: 'square', vol: 0.1 });
      if (--this.left > 0) return this.spot();
      this.fly = 0.4;
      sfx('whoosh');
      return null;
    }
    step(dt) {
      if (this.boom) {
        if ((this.boom += dt) > 1.5) this.finish(1 - this.h);
        return;
      }
      if (this.fly > 0 && (this.fly -= dt) <= 0) {
        this.h = 1 - this.h;
        this.p = null;
        this.fresh();
      }
      const k = this.t / this.fuse;
      if ((this.tick -= dt) <= 0) {
        this.tick = U.lerp(0.62, 0.13, k);
        sfx('cue');
      }
      if (this.t > this.fuse && this.fly <= 0) {
        this.boom = 0.01;
        const b = this.bp();
        TT.fx.burst(b.x, b.y, 46, { colors: ['#ff5a1a', '#ffd23f', '#ffffff', '#5a3040'], speed: 620, size: 16, life: 0.8 });
        sfx('ko');
        sfx('guardbreak');
        TT.shake(20, 0.6);
        this.S.poke(1 - this.h);
      }
    }
    ai(dt) {
      if (this.h === 1 && this.fly <= 0 && !this.boom && !this.wait(dt, 0.5, 0.95)) this.tap(1, this.p.x, this.p.y);
    }
    bp() {
      const a = half(this.h), b = half(1 - this.h), u = this.fly > 0 ? 1 - this.fly / 0.4 : 0;
      return { x: U.lerp(a.cx, b.cx, u), y: TT.TOP + 176 - Math.sin(u * Math.PI) * 60 };
    }
    draw(ctx) {
      const b = this.bp(), k = U.clamp(this.t / this.fuse, 0, 1);
      if (!this.boom && this.fly <= 0) {
        const r = half(this.h);
        ctx.save();
        D.rr(ctx, r.x, r.y, r.w, r.h, 18);
        ctx.fillStyle = `rgba(255,60,30,${0.2 + 0.16 * Math.sin(TT.time * U.lerp(7, 26, k))})`;
        ctx.fill();
        ctx.lineWidth = 7;
        ctx.strokeStyle = P.red;
        ctx.stroke();
        ctx.restore();
        const p = this.p, z = 52 + Math.sin(TT.time * 12) * 4;
        kit.disc(ctx, p.x, p.y, z, P.gold, 6);
        D.text(ctx, String(this.left), p.x, p.y + 3, { size: 58, align: 'center', color: INK, stroke: false, display: true });
        label(ctx, 'DOBD ÁT! KOPPINTS A KÖRÖKRE!', r.cx, r.y + r.h - 22, Math.min(24, r.w / 17));
      }
      if (!this.boom) bomb(ctx, b.x, b.y, 44 + Math.sin(TT.time * U.lerp(8, 34, k)) * (3 + k * 5), this.t);
      else label(ctx, 'BUMM!', half(this.h).cx, TT.TOP + 190, 84, '#ffb030');
    }
  }

  // 9. HÁNY VAN?
  const CROWD = [['silkie', 'gizmo'], ['robin', 'raven'], ['beastboy', 'cyborg'], ['starfire', 'jinx'], ['larry', 'robin'], ['silkie_gold', 'silkie']];
  class Count extends Game {
    begin() {
      this.sets = U.shuffle(CROWD.slice());
      this.need = this.sets.slice(0, 5).flat();
      this.r = 0;
      this.next();
    }
    next() {
      const [a, b] = this.sets[this.r % this.sets.length];
      this.r++;
      this.a = a;
      this.n = 5 + Math.floor(Math.random() * 5) + Math.min(2, this.r - 1);
      const m = 3 + Math.floor(Math.random() * 5);
      this.f = [];
      const cols = 6, all = U.shuffle(Array.from({ length: cols * 3 }, (_, i) => i)).slice(0, this.n + m);
      all.forEach((c, i) => this.f.push({ id: i < this.n ? a : b, u: ((c % cols) + 0.5 + U.rand(-0.2, 0.2)) / cols, v: (Math.floor(c / cols) + 0.5 + U.rand(-0.16, 0.16)) / 3, p: Math.random() * 6 }));
      const o = U.pick([[0, 1, 2], [-1, 0, 1], [-2, -1, 0]]);
      this.opts = o.map((d) => this.n + d);
      this.ph = 'show';
      this.pt = 0;
      this.pick = [null, null];
      this.w = U.rand(0.8, 2.0);
    }
    btn(s, i) {
      const r = half(s), w = (r.w - 40) / 3;
      return { x: r.x + 10 + i * (w + 10), y: r.y + r.h * 0.4, w, h: Math.min(140, r.h * 0.42) };
    }
    choose(s, i) {
      if (this.ph !== 'ask' || this.pick[s] != null) return;
      this.pick[s] = i;
      if (this.opts[i] === this.n) {
        this.sc[s]++;
        this.won = s;
        this.ph = 'end';
        this.pt = 0;
        sfx('found');
      } else {
        sfx('error');
        if (this.pick[1 - s] != null) {
          this.won = -1;
          this.ph = 'end';
          this.pt = 0;
        }
      }
    }
    tap(s, x, y) {
      for (let i = 0; i < 3; i++) {
        const b = this.btn(s, i);
        if (x > b.x - 5 && x < b.x + b.w + 5 && y > b.y - 10 && y < b.y + b.h + 14) this.choose(s, i);
      }
    }
    step(dt) {
      this.pt += dt;
      if (this.ph === 'show' && this.pt > 3.4) {
        this.ph = 'ask';
        this.pt = 0;
        sfx('go');
      } else if (this.ph === 'ask' && this.pt > 9) {
        this.won = -1;
        this.ph = 'end';
        this.pt = 0;
      } else if (this.ph === 'end' && this.pt > 1.9) {
        const w = this.sc[0] >= 2 ? 0 : this.sc[1] >= 2 ? 1 : null;
        if (w != null) this.finish(w);
        else if (this.r >= 5) this.timeUp();
        else this.next();
      }
    }
    ai(dt) {
      if (this.ph !== 'ask' || this.pick[1] != null || this.wait(dt, 1.2, 2.4)) return;
      const ok = this.opts.indexOf(this.n);
      this.choose(1, Math.random() < 0.68 ? ok : (ok + 1) % 3);
    }
    draw(ctx) {
      if (this.ph === 'show') {
        const x = TT.L + 14, y = TT.TOP + 92, w = TT.VW - 28, h = TT.BOT - 16 - y;
        D.card(ctx, x, y, w, h, { fill: '#33256e', r: 16, lip: 6, line: 4 });
        const z = Math.min(h / 3.3, w / 7);
        for (const o of this.f) ctx.drawImage(face(o.id), x + 10 + o.u * (w - 20) - z / 2, y + 6 + o.v * (h - 12) - z / 2 + Math.sin(this.t * 5 + o.p) * 5, z, z);
        return;
      }
      for (const s of [0, 1]) {
        const r = this.panel(ctx, s, { noScore: true });
        const z = Math.min(100, r.h * 0.3);
        ctx.drawImage(face(this.a), r.cx - z / 2 - 96, r.y + 14, z, z);
        label(ctx, 'HÁNY VOLT?', r.cx + 44, r.y + 14 + z / 2, 32);
        this.opts.forEach((n, i) => {
          const b = this.btn(s, i), me = this.pick[s] === i, ok = this.ph === 'end' && n === this.n;
          D.slab(ctx, b.x, b.y, b.w, b.h, { fill: ok ? P.green : me ? '#e8455c' : P.cream, lip: 8, line: 4, r: 14, k: i });
          D.text(ctx, String(n), b.x + b.w / 2, b.y + b.h / 2, { size: 66, align: 'center', color: INK, stroke: false, display: true });
        });
        if (this.ph === 'end') label(ctx, this.won === s ? 'ELSŐ HELYES!' : this.pick[s] != null ? 'EZ NEM TALÁLT!' : 'LASSABB…', r.cx, r.y + r.h - 32, 28, this.won === s ? '#ffe066' : '#ffffff');
      }
    }
  }

  // 10. MERRE?
  class Arrow extends Game {
    begin() {
      this.an = new Map();
      this.gap = 0;
      this.next();
    }
    next() {
      const o = this.d;
      do this.d = Math.floor(Math.random() * 4);
      while (this.d === o);
      this.rev = this.sc[0] + this.sc[1] > 1 && Math.random() < 0.42;
      this.pt = 0;
      this.w = U.rand(0.55, 1.15) + (this.rev ? 0.25 : 0);
    }
    dir(s, d) {
      if (this.gap > 0 || this.lock[s] > 0) return;
      if (d !== (this.rev ? (this.d + 2) % 4 : this.d)) return this.bad(s, 0.9);
      this.sc[s]++;
      this.won = s;
      this.gap = 0.75;
      sfx('perfect');
      const r = half(s);
      TT.fx.burst(r.cx, r.y + r.h / 2, 16, { colors: [P.gold, '#ffffff'], shape: 'star', speed: 330, size: 10, life: 0.5 });
      if (this.sc[s] >= 5) this.finish(s);
      return null;
    }
    step(dt) {
      this.pt += dt;
      if (this.gap > 0 && (this.gap -= dt) <= 0) this.next();
      const I = TT.input, seen = new Set();
      const look = (p) => {
        const s = p.sx < TT.W / 2 ? 0 : 1;
        if (s && this.S.bot) return;
        let a = this.an.get(p.id);
        if (!a || a.sx !== p.sx || a.sy !== p.sy) this.an.set(p.id, a = { sx: p.sx, sy: p.sy });
        const dx = p.x - p.sx, dy = p.y - p.sy;
        if (a.used || Math.hypot(dx, dy) < 44) return;
        a.used = true;
        this.dir(s, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
      };
      for (const p of I.pointers.values()) {
        seen.add(p.id);
        look(p);
      }
      for (const p of I.releases) look(p);
      for (const id of [...this.an.keys()]) if (!seen.has(id)) this.an.delete(id);
      if (this.t > 45) this.timeUp();
    }
    ai(dt) {
      if (this.gap > 0 || this.lock[1] > 0) return;
      if ((this.w -= dt) > 0) return;
      this.w = U.rand(0.5, 0.9);
      const ok = this.rev ? (this.d + 2) % 4 : this.d;
      this.dir(1, Math.random() < 0.86 ? ok : this.d);
    }
    draw(ctx) {
      for (const s of [0, 1]) {
        const r = this.panel(ctx, s), y = r.y + r.h * 0.54, z = Math.min(210, r.h * 0.52), k = this.gap > 0 ? (this.won === s ? 1.2 : 0.7) : U.ease.outBack(U.clamp(this.pt * 6, 0, 1));
        kit.arrow(ctx, r.cx, y, z * k, this.d, this.gap > 0 ? (this.won === s ? '#7bff6b' : '#8a80a8') : this.rev ? P.red : P.gold);
        label(ctx, this.rev ? 'FORDÍTVA!' : 'HÚZD ERRE!', r.cx, r.y + r.h - 28, 28, this.rev ? '#ff9a90' : '#ffffff');
        this.cover(ctx, s);
      }
    }
  }

  const GAMES = [
    { k: 'mash', n: 'KOPPINTÓVERSENY', c: 'blue', i: 'bolt', how: 'Koppints a saját feleden, amilyen gyorsan csak bírod!', cls: Mash },
    { k: 'quick', n: 'VILLÁMPÁRBAJ', c: 'gold', i: 'eye', how: 'Várj… és amikor azt írja, MOST!, koppints elsőként! Ha korán nyomod, a másiké a pont.', cls: Quick },
    { k: 'rain', n: 'PIZZAESŐ', c: 'red', i: 'pizza', how: 'Húzd a tányért az ujjaddal! Kapd el a pizzát, kerüld a bombát!', cls: Rain },
    { k: 'odd', n: 'MELYIK MÁS?', c: 'green', i: 'zoom', how: 'Egy figura kilóg a sorból. Bökj rá! Négy találat kell.', cls: Odd },
    { k: 'pop', n: 'LUFIPUKKASZTÓ', c: 'pink', i: 'hurt', how: 'Pukkaszd ki a lufikat! Az arany hármat ér, a bomba hármat elvesz.', cls: Pop },
    { k: 'clock', n: 'PONT 5 MÁSODPERC', c: 'teal', i: 'play', how: 'Az óra eltűnik, te számolj tovább fejben! Koppints pont 5 másodpercnél!', cls: Clock },
    { k: 'memo', n: 'JEGYEZD MEG!', c: 'violet', i: 'help', how: 'Figyeld a felvillanó gombokat, és nyomd le őket ugyanabban a sorrendben!', cls: Memo },
    { k: 'hot', n: 'FORRÓ BOMBA', c: 'red', i: 'ko', how: 'Ha nálad a bomba, bökj a három körre, és átdobod. Akinél felrobban, veszít!', cls: Hot },
    { k: 'count', n: 'HÁNY VAN?', c: 'gold', i: 'figure', how: 'Nézd meg jól a tömeget! Utána megkérdezem, hány volt az egyikből. Az első jó válaszé a pont.', cls: Count },
    { k: 'arrow', n: 'MERRE?', c: 'blue', i: 'next', how: 'Húzd az ujjad a nyíl irányába! A PIROS nyílnál pont az ellenkezőjébe!', cls: Arrow },
  ];

  // ======================= A JELENET =======================
  const scene = {
    enter(p) {
      this.p = p || {};
      this.t = 0;
      this.menu = new TT.ui.Menu();
      this.ids = TT.FIG_LIST.map((f) => f.id);
      const own = TT.save && TT.save.team ? TT.save.team.filter((id) => TT.FIG[id]) : [];
      this.fig = [own[0] || 'robin', own[1] || 'raven'];
      this.bot = !!(TT.settings.partyBot);
      this.goal = TT.settings.partyGoal || 3;
      this.bg = U.pick(BGS);
      this.off = [0, 0];
      this.hurt = [0, 0];
      TT.fx.clear();
      TT.audio.music('dome');
      this.toPick();
    },
    half,
    // a figura lába a képernyőn
    pos(s) {
      if (this.s3) return this.s3.project((s ? 2.5 : -2.5) + this.off[s], 0, 0);
      return { x: (s ? 660 : 300) + this.off[s] * 72, y: 352, s: 72 };
    },
    // s játékos megüti a másikat (látvány)
    poke(s) {
      this.hitS = s;
      this.hitT = 0;
    },

    toPick() {
      this.ph = 'pick';
      this.t = 0;
      this.ready = [false, this.bot];
      this.stars = [0, 0];
      this.g = null;
      this.build();
    },
    turn(s, d) {
      const i = this.ids.indexOf(this.fig[s]);
      this.fig[s] = this.ids[(i + d + this.ids.length) % this.ids.length];
      this.popF = this.popF || [1, 1];
      this.popF[s] = 0;
      sfx('move');
    },
    build() {
      const it = [], m = TT.W / 2;
      if (this.ph === 'pick') {
        for (const s of [0, 1]) {
          const r = half(s), y = TT.BOT - 150, bot = s && this.bot;
          if (!this.ready[s] || bot) {
            it.push({ id: 'l' + s, x: r.x + 4, y: r.y + r.h * 0.3, w: 66, h: 86, label: '', icon: 'back', color: s ? 'red' : 'blue', onClick: () => this.turn(s, -1) });
            it.push({ id: 'r' + s, x: r.x + r.w - 70, y: r.y + r.h * 0.3, w: 66, h: 86, label: '', icon: 'next', color: s ? 'red' : 'blue', onClick: () => this.turn(s, 1) });
            it.push({ id: 'd' + s, x: r.x + 4, y: y + 74, w: r.w * 0.42, h: 56, label: 'Véletlen', icon: 'again', size: 18, color: 'cream', onClick: () => this.turn(s, 1 + Math.floor(Math.random() * (this.ids.length - 1))) });
          }
          if (!bot) it.push({ id: 'k' + s, x: this.ready[s] ? r.cx - 110 : r.x + r.w * 0.42 + 14, y: y + 70, w: this.ready[s] ? 220 : r.w * 0.58 - 18, h: 62, label: this.ready[s] ? 'KÉSZ ✓' : 'KÉSZ!', icon: 'check', size: 26, color: this.ready[s] ? 'grey' : 'green', glow: !this.ready[s], onClick: () => this.setReady(s) });
        }
        it.push({ id: 'goal', x: m - 184, y: TT.TOP + 12, w: 150, h: 50, label: this.goal + ' csillagig', icon: 'star', size: 17, color: 'gold', onClick: () => {
          this.goal = this.goal === 3 ? 5 : 3;
          TT.settings.partyGoal = this.goal;
          TT.store.writeSettings();
          this.build();
        } });
        it.push({ id: 'bot', x: m - 26, y: TT.TOP + 12, w: 150, h: 50, label: this.bot ? 'Gép ellen' : 'Ketten', icon: this.bot ? 'phone' : 'team', size: 17, color: this.bot ? 'violet' : 'teal', onClick: () => {
          this.bot = !this.bot;
          TT.settings.partyBot = this.bot;
          TT.store.writeSettings();
          this.ready = [false, this.bot];
          this.build();
        } });
        it.push({ id: 'exit', x: m + 132, y: TT.TOP + 12, w: 54, h: 50, label: '', icon: 'close', color: 'red', sfx: 'back', onClick: () => this.leave() });
      } else if (this.ph === 'final') {
        const w = Math.min(230, (TT.VW - 60) / 3), y = TT.BOT - 84;
        it.push({ id: 'again', x: m - w / 2, y, w, h: 66, label: 'Visszavágó!', icon: 'again', size: 23, color: 'green', glow: true, onClick: () => this.start() });
        it.push({ id: 'pick', x: m - w * 1.5 - 14, y: y + 6, w, h: 56, label: 'Új figurák', icon: 'figure', size: 20, color: 'blue', onClick: () => this.toPick() });
        it.push({ id: 'out', x: m + w / 2 + 14, y: y + 6, w, h: 56, label: 'Kilépés', icon: 'door', size: 20, color: 'cream', sfx: 'back', onClick: () => this.leave() });
      }
      this.menu.set(it);
      this.vw = TT.VW;
    },
    setReady(s) {
      this.ready[s] = !this.ready[s];
      if (this.ready[s]) {
        sfx('ready');
        face(this.fig[s]);
      }
      this.build();
      if (this.ready[0] && this.ready[1]) this.start();
    },
    start() {
      this.stars = [0, 0];
      this.bag = [];
      this.n = 0;
      this.bg0 = this.bg;
      this.nextGame();
    },
    nextGame() {
      if (!this.bag.length) {
        const last = this.def;
        this.bag = U.shuffle(GAMES.slice());
        if (last && this.bag[0] === last) this.bag.push(this.bag.shift());
      }
      this.def = this.bag.shift();
      this.n++;
      this.g = null;
      // a kör már a kártya alatt elkészül, a figuraképei egyesével, hogy az indulásnál ne akadjon meg
      this.pre = new this.def.cls(this);
      this.warm = [...new Set([...this.fig, ...(this.pre.need || [])])];
      this.ph = 'card';
      this.t = 0;
      this.build();
      sfx('reveal');
    },
    leave() {
      if (TT.save) {
        TT.checkAch();
        TT.store.write();
      }
      if (this.p.back) TT.go('world', { pos: this.p.back, dir: 'down' });
      else TT.go('title');
    },
    askLeave() {
      TT.ui.choose({ text: 'Szünet! Folytatjátok?', options: [{ label: 'Játsszunk tovább!', value: false, color: 'green' }, { label: 'Kilépés', value: true, color: 'cream' }] }, (v) => v && this.leave());
    },
    // jutalom: napi 3 végigjátszott parti ér érmét
    reward() {
      const s = TT.save;
      if (!s) return 0;
      const d = new Date(), key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      if (!s.party || s.party.date !== key) s.party = { date: key, n: 0, all: (s.party && s.party.all) || 0 };
      s.party.n++;
      s.party.all++;
      const c = s.party.n <= 3 ? 60 : 0;
      s.coins += c;
      TT.store.write();
      return c;
    },

    update(dt) {
      if (this.vw !== TT.VW) this.build();
      // a szünet ablaka alatt a minijáték is áll
      if (TT.ui.overlayActive()) return;
      this.t += dt;
      this.popF = (this.popF || [1, 1]).map((v) => Math.min(1, v + dt * 4));
      if (this.hitT != null && (this.hitT += dt) > 1.1) this.hitT = null;
      const I = TT.input;
      if (I.hit('back')) {
        if (this.ph === 'pick' || this.ph === 'final') this.leave();
        else this.askLeave();
        return;
      }
      if (this.ph === 'pick') this.menu.update({ keys: false });
      else if (this.ph === 'final') {
        if (this.t > 3 && !this.achd) {
          this.achd = true;
          if (TT.save) TT.checkAch();
        }
        if (this.t > 1) this.menu.update({ keys: false });
        if (this.t < 5 && Math.random() < dt * 9) TT.fx.burst(U.rand(TT.L, TT.R), TT.TOP - 8, 4, { colors: [P.gold, P.pink, P.teal, P.green, '#ffffff'], shape: 'square', speed: 200, size: 10, life: 2.2, angle: Math.PI / 2, spread: 0.9 });
      } else if (this.ph === 'card') {
        if (this.t > 0.35 && this.warm.length) face(this.warm.pop());
        const c = 3 - Math.floor(this.t - 0.6);
        if (c !== this.cnt && c > 0 && c <= 3 && this.t > 0.6) sfx('countdown');
        this.cnt = c;
        if (this.t > 3.6) {
          this.ph = 'play';
          this.t = 0;
          this.g = this.pre;
          I.consumeTaps();
          sfx('go');
        }
      } else if (this.ph === 'play') {
        const g = this.g;
        // kilépés a középső gombbal
        if (I.tapIn(TT.W / 2 - 24, TT.TOP + 8, 48, 48)) return this.askLeave();
        g.t += dt;
        for (const s of [0, 1]) g.lock[s] = Math.max(0, g.lock[s] - dt);
        for (const p of I.taps) {
          const s = p.x < TT.W / 2 ? 0 : 1;
          if (p.y < TT.TOP + 84 || (s && this.bot) || g.lock[s] > 0 || g.res != null) continue;
          g.tap(s, p.x, p.y);
        }
        if (g.res == null) g.step(dt);
        if (this.bot && g.res == null && g.lock[1] <= 0) g.ai(dt);
        if (g.res != null) this.scored(g.res);
      } else if (this.ph === 'win' && this.t > 2.5) {
        if (this.stars[0] >= this.goal || this.stars[1] >= this.goal) this.end();
        else this.nextGame();
      }
      return null;
    },
    scored(w) {
      this.ph = 'win';
      this.t = 0;
      this.w = w;
      if (w >= 0) {
        this.stars[w]++;
        this.poke(w);
        sfx('levelup');
      } else sfx('back');
      this.build();
    },
    end() {
      this.ph = 'final';
      this.t = 0;
      this.g = null;
      this.w = this.stars[0] > this.stars[1] ? 0 : 1;
      this.coins = this.reward();
      this.achd = false;
      sfx('legend');
      sfx('crowd');
      this.build();
    },

    // ---------- Rajz ----------
    plate(ctx, s) {
      const w = Math.min(330, TT.VW / 2 - 44), x = s ? TT.R - 12 - w : TT.L + 12, y = TT.TOP + 10, win = this.ph === 'win' && this.w === s;
      D.card(ctx, x, y, w, 60, { fill: SIDE[s].c, r: 13, lip: 5, sel: win, selColor: P.gold });
      ctx.drawImage(face(this.fig[s]), s ? x + w - 66 : x + 4, y - 4, 64, 64);
      const tx = s ? x + w - 74 : x + 74;
      D.text(ctx, s && this.bot ? 'GÉP' : SIDE[s].name, tx, y + 17, { size: 19, align: s ? 'right' : 'left', display: true, lw: 4 });
      for (let i = 0; i < this.goal; i++) {
        const sx = tx + (s ? -1 : 1) * (13 + i * 28), on = i < this.stars[s], pop = win && i === this.stars[s] - 1 ? 1 + Math.max(0, 0.6 - this.t) * 2 : 1;
        D.star(ctx, sx, y + 42, 13 * pop, 6 * pop, 5);
        ctx.lineJoin = 'round';
        ctx.lineWidth = 5;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = on ? P.gold : 'rgba(255,255,255,0.32)';
        ctx.fill();
      }
    },
    draw(ctx) {
      if (!this.s3) {
        // rajzolt változat (3D nélkül): a háttér kitölti a széles kijelzőt is
        const z = Math.max(TT.VW / TT.W, TT.VH / TT.H);
        ctx.save();
        ctx.translate(TT.W / 2, TT.TOP + TT.VH / 2);
        ctx.scale(z, z);
        ctx.translate(-TT.W / 2, -TT.H / 2);
        TT.backdrop.draw(ctx, this.bg, TT.time);
        ctx.restore();
        for (const s of [0, 1]) {
          const q = this.pos(s);
          TT.art.drawFigure(ctx, TT.FIG[this.fig[s]], q.x, q.y, 1.35, { pedestal: false, facing: s ? -1 : 1, t: TT.time + s, pose: this.ph === 'final' && this.w === s ? 'cheer' : 'idle' });
        }
      }
      if (this.ph === 'pick') this.drawPick(ctx);
      else {
        if (this.ph === 'play' && this.g) this.g.draw(ctx);
        this.plate(ctx, 0);
        this.plate(ctx, 1);
        if (this.ph === 'play') {
          D.roundButton(ctx, TT.W / 2, TT.TOP + 34, 24, '', { color: 'cream', icon: 'pause' });
          const du = this.g.dur;
          if (du) {
            const left = Math.max(0, du - this.g.t);
            D.slab(ctx, TT.W / 2 - 27, TT.TOP + 66, 54, 30, { fill: left < 4 ? P.red : P.cream, lip: 3, line: 3, r: 8 });
            D.text(ctx, String(Math.ceil(left)), TT.W / 2, TT.TOP + 82, { size: 24, align: 'center', color: left < 4 ? '#ffffff' : INK, stroke: false, display: true });
          }
        } else if (this.ph === 'card') this.drawCard(ctx);
        else if (this.ph === 'win') {
          const k = U.ease.outBack(U.clamp(this.t * 3.4, 0, 1));
          ctx.save();
          ctx.translate(TT.W / 2, TT.TOP + 150);
          ctx.scale(k, k);
          if (this.w < 0) D.banner(ctx, 'DÖNTETLEN!', 0, 0, { size: 48, color: '#b9b0d0' });
          else D.banner(ctx, '+1 CSILLAG ' + (this.w && this.bot ? 'A GÉPNEK!' : SIDE[this.w].art + SIDE[this.w].name + 'NAK!'), 0, 0, { size: Math.min(42, TT.VW / 24), color: SIDE[this.w].c, tilt: this.w ? 0.02 : -0.02 });
          ctx.restore();
        } else if (this.ph === 'final') {
          const k = U.ease.outBack(U.clamp(this.t * 2.6, 0, 1));
          ctx.save();
          ctx.translate(TT.W / 2, TT.TOP + 142);
          ctx.scale(k, k);
          D.star(ctx, 0, 0, 205, 130, 16, TT.time * 0.3);
          ctx.fillStyle = 'rgba(255,210,63,0.55)';
          ctx.fill();
          D.banner(ctx, (this.w && this.bot ? 'A GÉP' : SIDE[this.w].art + SIDE[this.w].name) + ' NYERT!', 0, 0, { size: Math.min(58, TT.VW / 16), color: SIDE[this.w].c, tilt: -0.02 });
          ctx.restore();
          D.tag(ctx, `${this.stars[0]} : ${this.stars[1]}` + (this.coins ? `   +${this.coins} érme` : ''), TT.W / 2, TT.TOP + 212, { size: 22, color: P.gold });
          if (this.t > 1) this.menu.draw(ctx);
        }
      }
      TT.fx.draw(ctx, 0);
      TT.fx.draw(ctx, 1);
    },
    drawPick(ctx) {
      for (const s of [0, 1]) {
        const r = half(s), f = TT.FIG[this.fig[s]], w = Math.min(300, r.w - 20), y = TT.BOT - 150;
        D.banner(ctx, s && this.bot ? 'GÉP' : SIDE[s].name, s ? Math.min(TT.R - 84, r.cx + 90) : Math.max(TT.L + 84, r.cx - 90), TT.TOP + 36, { size: Math.min(25, TT.VW / 42), color: SIDE[s].c });
        D.card(ctx, r.cx - w / 2, y, w, 54, { fill: P.cream, side: TT.TYPES[f.type].color, r: 11, lip: 5 });
        D.text(ctx, f.name, r.cx + 8, y + 19, { size: 21, align: 'center', color: INK, stroke: false, display: true, maxWidth: w - 44 });
        D.text(ctx, TT.RARITY[f.rarity].name, r.cx + 8, y + 40, { size: 14, align: 'center', color: '#6a5a8a', stroke: false });
      }
      this.menu.draw(ctx);
    },
    drawCard(ctx) {
      const d = this.def, w = Math.min(620, TT.VW - 60), h = 264, k = U.ease.outBack(U.clamp(this.t * 3.2, 0, 1)), n = U.clamp(3 - Math.floor(this.t - 0.6), 1, 3);
      ctx.save();
      ctx.translate(TT.W / 2, TT.TOP + 92 + (TT.VH - 100) / 2);
      ctx.scale(k, k);
      D.card(ctx, -w / 2, -h / 2 + 10, w, h, { fill: P.cream, band: D.pal(d.c), bandH: 78, r: 18, lip: 8, line: 5 });
      D.text(ctx, d.n, 34, -h / 2 + 50, { size: Math.min(42, w / 14), align: 'center', color: '#ffffff', display: true, lw: 7, maxWidth: w - 120 });
      kit.disc(ctx, -w / 2 + 54, -h / 2 + 50, 34, '#ffffff', 5);
      D.icon(ctx, d.i, -w / 2 + 54, -h / 2 + 50, 44, INK);
      D.wrap(ctx, d.how, w - 70, 23).forEach((l, i, L) => D.text(ctx, l, 0, 4 + (i - (L.length - 1) / 2) * 31, { size: 23, align: 'center', color: INK, stroke: false }));
      const u = (this.t - 0.6) % 1;
      if (this.t > 0.6) {
        ctx.save();
        ctx.translate(0, h / 2 - 34);
        ctx.scale(1.25 - u * 0.25, 1.25 - u * 0.25);
        kit.disc(ctx, 0, 0, 34, P.gold, 5);
        D.text(ctx, String(n), 0, 3, { size: 42, align: 'center', color: INK, stroke: false, display: true });
        ctx.restore();
      }
      ctx.restore();
    },
  };

  TT.use3d(scene, function (G) {
    const V = new G.ArenaView({ key: this.bg, orbit: 0.05, blur: 0.35, cheer: 0.6, cam: { y: 0.95, pitch: 0.12, dist: 11.2 }, fit: true });
    return V;
  }, function (V) {
    const ht = this.hitT, cam = V.cfg.cam;
    // a győzelmi képnél lejjebb kerülnek a figurák, hogy a felirat elférjen
    cam.y += ((this.ph === 'final' ? 1.75 : 0.95) - cam.y) * 0.08;
    for (const s of [0, 1]) {
      const id = this.fig[s], a = V.actor('p' + s, id, { h: 2.05 }), dir = s ? -1 : 1;
      let anim = { name: 'idle' }, off = 0, y = 0;
      if (ht != null) {
        if (this.hitS === s) {
          off = Math.sin(U.clamp(ht / 0.75, 0, 1) * Math.PI) * 2.6 * dir;
          anim = { name: 'ability', slot: 1 };
        } else if (ht > 0.3) {
          anim = { name: 'hurt' };
          off = -Math.sin(U.clamp((ht - 0.3) / 0.8, 0, 1) * Math.PI) * 0.8 * dir;
          if (!this.hitDone) {
            this.hitDone = true;
            const p = V.at((s ? 2.5 : -2.5) + off, 1.1, 0.4);
            V.A.vfx.emit(Object.assign({ n: 22, f: 'star4', colors: ['#ffd23f', '#ffffff', '#ff8a3a'], speed: 6, life: 0.55, size: 0.45, drag: 2 }, p));
            TT.shake(10, 0.3);
            sfx('crit');
          }
        }
      } else {
        this.hitDone = false;
        if (this.ph === 'final') {
          anim = { name: this.w === s ? 'cheer' : 'ko' };
          if (this.w === s) y = Math.abs(Math.sin(TT.time * 5)) * 0.25;
        } else if (this.ph === 'win' && this.w === s) anim = { name: 'cheer' };
      }
      const e = this.popF ? U.ease.outBack(this.popF[s]) : 1;
      this.off[s] = off;
      V.put(a, (s ? 2.5 : -2.5) + off, 0, this.ph === 'pick' || this.ph === 'final' ? dir * 0.25 : dir * 1.05, y + (1 - e) * 1.2);
      a.setAnim(anim);
    }
  });

  TT.PARTY = GAMES;
  TT.register('party', scene);
})(window.TT);
