'use strict';
// Tükörvilág: új harcmód. Itt nem gombokkal harcolsz, hanem a képernyőn felbukkanó jelekre koppintasz,
// amikor a szűkülő kör pont rájuk ér. Három tükörkép (Dühös Raven, Slade, Trigon), egyre gyorsabban.
//  - kék kard: támadás (pontosan = nagyobb sebzés)
//  - sárga pajzs: védekezés (ha elmulasztod, sebződsz)
//  - piros koponya: NE koppints rá!
//  - lila nagy kör: nyomd és tartsd, amíg a csík megtelik (óriási ütés)
//  - számozott láncok: sorrendben (1 → 2 → 3)
//  - a kombóval nő a sebzés; teli szupermérőnél a SZUPER gombot kell minél gyorsabban püfölni
(function (TT) {
  const U = TT.U;
  const D = TT.D;
  const INK = '#1d1433';
  const AREA = { x0: 150, x1: 810, y0: 150, y1: 410 };
  const PERFECT = 0.075, GOOD = 0.17;
  const HOLD_T = 0.7;
  const SUPER_T = 2.6;

  // a három tükörkép; minden szint gyorsabb, több a csapda, és saját trükkje van
  const STAGES = [
    { who: 'raven_rage', name: 'Dühös Raven tükörképe', hp: 100, every: 0.86, approach: 1.15, bomb: 0.14, hold: 0.1, def: 0.3, chain: 0, hit: 9,
      say: 'Ugyanaz vagyok, mint te. Csak dühösebb.' },
    { who: 'slade', name: 'Slade tükörképe', hp: 130, every: 0.66, approach: 0.95, bomb: 0.2, hold: 0.14, def: 0.32, chain: 0.12, hit: 11, mirror: true,
      say: 'A tükörben minden fordítva van. A jeleid is.' },
    { who: 'trigon', name: 'Trigon tükörképe', hp: 170, every: 0.5, approach: 0.82, bomb: 0.26, hold: 0.16, def: 0.34, chain: 0.18, hit: 13, dark: true,
      say: 'A SÖTÉTSÉGBEN NEM LÁTOD, MI JÖN. ÉN IGEN.' },
  ];
  const KIND_COL = { atk: '#3fa7ff', def: '#ffd23f', bomb: '#e84545', hold: '#a35cff' };

  function msave() {
    const s = TT.save;
    s.mirror = s.mirror || { best: 0, clears: 0, bestCombo: 0, hiscore: 0 };
    return s.mirror;
  }

  const scene = {
    enter(p) {
      this.p = p;
      this.t = 0;
      const s = TT.save;
      // a csapat sorban harcol: ha egy figura kiesik, jön a következő
      this.team = s.team.filter((id) => TT.FIG[id]).map((id) => ({ id, fig: TT.FIG[id], lvl: s.owned[id] ? s.owned[id].lvl : 1, hp: 100 }));
      this.cur = 0;
      this.stage = 0;
      this.notes = [];
      this.fx = [];
      this.combo = 0;
      this.maxCombo = 0;
      this.score = 0;
      this.superM = 0;
      this.superRun = null;
      this.state = 'intro';
      this.shake = 0;
      this.flash = 0;
      const lv = this.team.map((m) => m.lvl);
      this.bossLvl = Math.min(TT.MAX_LVL, Math.round(lv.reduce((a, b) => a + b, 0) / Math.max(1, lv.length)) + 2);
      msave();
      TT.audio.music('boss');
      this.showIntro();
    },

    // ---------- menet ----------
    showIntro() {
      TT.ui.choose({
        title: 'Tükörvilág',
        text: 'Koppints a jelekre, amikor a szűkülő kör rájuk ér! KÉK kard: támadás. SÁRGA pajzs: védekezés (ha kihagyod, sebződsz). PIROS koponya: NE nyúlj hozzá! LILA: nyomd és tartsd. SZÁMOK: sorrendben. A kombó növeli a sebzést.',
        width: 620,
        options: [
          { label: 'Kezdés!', value: 'go', color: '#2ecc71' },
          { label: 'Vissza', value: null, color: '#6c5ce7' },
        ],
      }, (v) => {
        if (v === 'go') this.startStage(0);
        else this.leave();
      });
    },

    startStage(i) {
      this.stage = i;
      const st = STAGES[i];
      this.boss = { who: st.who, fig: TT.FIG[st.who], hp: st.hp, max: st.hp };
      this.notes = [];
      this.spawnT = 1.2;
      this.chainLeft = 0;
      this.state = 'banner';
      this.bannerT = 0;
      TT.audio.sfx('dramatic');
      TT.ui.say([{ who: st.who, text: st.say }], () => {
        this.state = 'play';
        TT.audio.sfx('go');
      });
    },

    leave() {
      TT.audio.sfx('door');
      TT.go('world', { pos: this.p.back, dir: 'down' });
    },

    me() {
      return this.team[this.cur];
    },

    // a sebzés a figura szintjétől és a típus/ritkaság-előnytől függ (itt is számít, ki kit kontráz)
    myDmg(base) {
      const m = this.me();
      const lvlK = U.clamp(1 + (m.lvl - this.bossLvl) * 0.03, 0.7, 1.3);
      const comboK = 1 + Math.min(this.combo, 30) * 0.05;
      return base * lvlK * comboK * TT.matchMult(m.fig, this.boss.fig);
    },
    hurtMe(base) {
      if (this.s3) this.s3.strike(false);
      this.foe3 = { t: 0 };
      const st = STAGES[this.stage];
      const m = this.me();
      const d = base * (st.hit / 9) * TT.matchMult(this.boss.fig, m.fig);
      m.hp = Math.max(0, m.hp - d);
      this.combo = 0;
      this.shake = 0.25;
      this.flash = 0.3;
      TT.audio.sfx('hit2');
      if (m.hp <= 0) {
        TT.audio.sfx('ko');
        const next = this.team.findIndex((o, i) => i > this.cur && o.hp > 0);
        if (next < 0) this.lose();
        else {
          this.cur = next;
          this.pop(TT.W / 2, 120, `${this.me().fig.short} lép be!`, '#ffd23f', 22);
          TT.audio.sfx('swap');
        }
      }
    },
    hitBoss(d, x, y, perfect) {
      const b = this.boss;
      this.act3 = { t: 0, big: d > 7 };
      if (this.s3) this.s3.strike(true, x, y, d > 7);
      b.hp = Math.max(0, b.hp - d);
      this.score += Math.round(d * 10);
      this.pop(x, y - 34, perfect ? 'TÖKÉLETES!' : 'JÓ', perfect ? '#7bff6b' : '#ffffff', perfect ? 20 : 16);
      TT.audio.sfx(perfect ? 'perfect' : 'hit');
      if (b.hp <= 0) this.bossDown();
    },
    good(perfect) {
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.superM = Math.min(100, this.superM + (perfect ? 7 : 3));
      if (this.superM >= 100 && !this.superReady) {
        this.superReady = true;
        TT.audio.sfx('superfull');
      }
    },
    pop(x, y, text, color, size) {
      this.fx.push({ x, y, text, color, size: size || 16, t: 0 });
    },

    bossDown() {
      this.notes = [];
      this.superRun = null;
      TT.audio.sfx('ko');
      if (this.s3) this.s3.ko();
      else TT.fx.burst(700, 260, 30, { colors: ['#8e5cff', '#ffffff', '#3fd8ff'], shape: 'star', speed: 340, size: 8, life: 0.9, layer: 1 });
      const ms = msave();
      ms.best = Math.max(ms.best, this.stage + 1);
      if (this.stage + 1 < STAGES.length) {
        this.state = 'between';
        // kis pihenő: minden élő figura 25 HP-t gyógyul
        for (const m of this.team) if (m.hp > 0) m.hp = Math.min(100, m.hp + 25);
        TT.store.write();
        TT.ui.choose({
          title: 'Tükörkép legyőzve!',
          text: `Következik: ${STAGES[this.stage + 1].name}. Gyorsabb és több a csapda. Az élő figuráid +25 HP-t gyógyultak.`,
          options: [{ label: 'Tovább!', value: 'go', color: '#2ecc71' }, { label: 'Feladom', value: null, color: '#6c5ce7' }],
        }, (v) => (v === 'go' ? this.startStage(this.stage + 1) : this.finish(false)));
        return;
      }
      this.finish(true);
    },
    lose() {
      this.state = 'over';
      this.notes = [];
      this.finish(false);
    },
    finish(won) {
      const ms = msave();
      const s = TT.save;
      ms.bestCombo = Math.max(ms.bestCombo || 0, this.maxCombo);
      ms.hiscore = Math.max(ms.hiscore || 0, this.score);
      this.state = 'over';
      const after = () => {
        TT.checkAch();
        TT.ui.choose({
          title: won ? 'Tükörvilág teljesítve!' : 'A tükör összetört…',
          text: `Pontszám: ${this.score} (rekord: ${ms.hiscore}) · Legnagyobb kombó: ${this.maxCombo} · Legjobb: ${ms.best}/3 tükörkép`,
          options: [{ label: 'Újra', value: 'again', color: '#ff6b35' }, { label: 'Vissza a városba', value: null, color: '#6c5ce7' }],
        }, (v) => (v === 'again' ? TT.go('mirror', this.p) : this.leave()));
      };
      if (!won) {
        TT.store.write();
        after();
        return;
      }
      ms.clears = (ms.clears || 0) + 1;
      TT.audio.sfx('legend');
      if (!s.owned.raven_mirror) {
        const info = TT.grantFigure('raven_mirror');
        s.coins += 3000;
        TT.store.write();
        TT.ui.say([
          { who: 'raven', text: 'Átjutottál mindhárom tükörképen. Ezt még senki nem csinálta meg. A tükör egy darabja most a tiéd.' },
          { text: '+3000 érme, és megkaptad: Tükör Raven (legendás)!' },
        ], () => TT.ui.reveal('raven_mirror', info, after));
        return;
      }
      s.coins += 2000;
      const id = TT.rollBox(TT.BOXES[2]);
      const info = TT.grantFigure(id);
      TT.store.write();
      TT.ui.say([{ text: '+2000 érme és egy legendás doboz!' }], () => TT.ui.reveal(id, info, after));
    },

    // ---------- jelek ----------
    spawn() {
      const st = STAGES[this.stage];
      const r = Math.random();
      let kind = 'atk';
      if (r < st.bomb) kind = 'bomb';
      else if (r < st.bomb + st.hold) kind = 'hold';
      else if (r < st.bomb + st.hold + st.def) kind = 'def';
      const place = () => {
        for (let k = 0; k < 12; k++) {
          const x = U.rand(AREA.x0, AREA.x1), y = U.rand(AREA.y0, AREA.y1);
          if (this.notes.every((n) => Math.hypot(n.x - x, n.y - y) > 90)) return [x, y];
        }
        return [U.rand(AREA.x0, AREA.x1), U.rand(AREA.y0, AREA.y1)];
      };
      // lánc: 3 számozott támadás egymás után, rövid távolságra
      if (kind === 'atk' && st.chain && Math.random() < st.chain) {
        const [x0, y0] = place();
        const ang = U.rand(0, Math.PI * 2);
        for (let i = 0; i < 3; i++) {
          const x = U.clamp(x0 + Math.cos(ang) * i * 80, AREA.x0, AREA.x1), y = U.clamp(y0 + Math.sin(ang) * i * 70, AREA.y0, AREA.y1);
          this.notes.push({ kind: 'atk', x, y, t: 0, due: st.approach + i * 0.32, num: i + 1, chain: true });
        }
        return;
      }
      const [x, y] = place();
      const n = { kind, x, y, t: 0, due: st.approach };
      // Slade trükkje: a jel félúton átugrik a tükrözött helyére
      if (st.mirror && Math.random() < 0.35) n.flipAt = st.approach * 0.45;
      this.notes.push(n);
    },

    judge(n) {
      const d = n.t - n.due;
      if (Math.abs(d) <= PERFECT) return 'perfect';
      if (Math.abs(d) <= GOOD) return 'good';
      return d < 0 ? 'early' : 'late';
    },

    tapAt(x, y, id) {
      // szuper: a középső gomb püfölése
      if (this.superRun) {
        const b = this.superBtn();
        if (Math.hypot(x - b.x, y - b.y) < b.r + 20) {
          this.superRun.taps++;
          TT.audio.sfx('hit');
          this.superRun.pulse = 1;
        }
        return;
      }
      if (this.superReady) {
        const b = this.superBtn();
        if (Math.hypot(x - b.x, y - b.y) < b.r) {
          this.superReady = false;
          this.superM = 0;
          this.superRun = { t: 0, taps: 0, pulse: 0 };
          TT.audio.sfx('super');
          return;
        }
      }
      // a legközelebbi, még élő jel a koppintás alatt (lánc: csak a soron következő)
      const nextNum = Math.min(...this.notes.filter((n) => n.chain).map((n) => n.num), 99);
      let best = null, bd = 1e9;
      for (const n of this.notes) {
        if (n.done || n.held) continue;
        const r = n.kind === 'hold' ? 48 : 40;
        const dd = Math.hypot(x - n.x, y - n.y);
        if (dd < r + 14 && Math.abs(n.t - n.due) < bd) {
          bd = Math.abs(n.t - n.due);
          best = n;
        }
      }
      if (!best) return;
      const n = best;
      if (n.kind === 'bomb') {
        n.done = true;
        this.pop(n.x, n.y - 30, 'BUMM!', '#e84545', 20);
        TT.fx.burst(n.x, n.y, 16, { colors: ['#e84545', '#ffb000'], shape: 'square', speed: 260, size: 7, life: 0.5, layer: 1 });
        this.hurtMe(14);
        return;
      }
      if (n.chain && n.num !== nextNum) {
        n.done = true;
        this.pop(n.x, n.y - 30, 'ROSSZ SORREND', '#ff8a80', 15);
        this.combo = 0;
        return;
      }
      const j = this.judge(n);
      if (j === 'early' || j === 'late') {
        n.done = true;
        this.miss(n);
        return;
      }
      const perfect = j === 'perfect';
      if (n.kind === 'hold') {
        n.held = { id, k: 0, perfect };
        TT.audio.sfx('windup');
        return;
      }
      n.done = true;
      this.good(perfect);
      if (n.kind === 'atk') this.hitBoss(this.myDmg(perfect ? 4.2 : 2.8), n.x, n.y, perfect);
      else {
        // védekezés: pontosan = visszavágás is
        this.pop(n.x, n.y - 30, perfect ? 'VISSZAVÁG!' : 'VÉDVE', perfect ? '#7bff6b' : '#ffd23f', 17);
        TT.audio.sfx(perfect ? 'perfect' : 'block');
        if (perfect) this.hitBoss(this.myDmg(1.6), n.x, n.y, true);
      }
    },

    miss(n) {
      this.pop(n.x, n.y - 30, 'HIBA', '#ff8a80', 16);
      if (n.kind === 'def') this.hurtMe(12);
      else if (n.kind === 'hold') this.hurtMe(8);
      else this.combo = 0;
    },

    superBtn() {
      return { x: TT.W / 2, y: 290, r: 70 };
    },

    update(dt) {
      this.t += dt;
      this.shake = Math.max(0, this.shake - dt);
      this.flash = Math.max(0, this.flash - dt);
      for (const f of this.fx) f.t += dt;
      this.fx = this.fx.filter((f) => f.t < 0.8);
      if (this.act3) this.act3.t += dt;
      if (this.foe3) this.foe3.t += dt;
      const I = TT.input;
      if (TT.ui.overlayActive()) return;
      if (I.hit('back')) {
        TT.ui.confirm('Kilépsz a Tükörvilágból? Az eddigi haladás elvész.', (ok) => ok && this.leave(), 'Kilépek', 'Maradok');
        return;
      }
      if (this.state !== 'play') return;
      const st = STAGES[this.stage];
      // szuper püfölés
      if (this.superRun) {
        const sr = this.superRun;
        sr.t += dt;
        sr.pulse = Math.max(0, sr.pulse - dt * 4);
        for (const tp of I.taps) this.tapAt(tp.x, tp.y, tp.id);
        if (I.hit('ok')) {
          sr.taps++;
          sr.pulse = 1;
          TT.audio.sfx('hit');
        }
        if (sr.t >= SUPER_T) {
          this.superRun = null;
          // legfeljebb 30 koppintás számít (ennyit egy ember 2,6 mp alatt reálisan bír)
          const dmg = this.myDmg(1.2) * Math.min(30, sr.taps);
          TT.shake && TT.shake(12, 0.4);
          this.pop(TT.W / 2, 200, `SZUPER ×${sr.taps}!`, '#ffd23f', 28);
          this.hitBoss(dmg, 700, 260, true);
        }
        return;
      }
      // jelek
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawn();
        this.spawnT = st.every * U.rand(0.75, 1.25);
      }
      for (const n of this.notes) {
        if (n.done) continue;
        n.t += dt;
        if (n.flipAt && !n.flipped && n.t >= n.flipAt) {
          n.flipped = true;
          n.x = AREA.x0 + AREA.x1 - n.x;
          n.y = AREA.y0 + AREA.y1 - n.y;
          TT.audio.sfx('teleport');
        }
        if (n.held) {
          const ptr = I.pointers.get(n.held.id);
          const keyHeld = n.held.id === 'key' && I.act('ok');
          if (ptr || keyHeld) {
            n.held.k += dt / HOLD_T;
            if (n.held.k >= 1) {
              n.done = true;
              this.good(n.held.perfect);
              this.hitBoss(this.myDmg(n.held.perfect ? 11 : 8), n.x, n.y, n.held.perfect);
            }
          } else {
            n.done = true;
            this.good(false);
            this.hitBoss(this.myDmg(2.2), n.x, n.y, false);
          }
          continue;
        }
        if (n.t - n.due > GOOD) {
          n.done = true;
          if (n.kind === 'bomb') this.score += 50;
          else this.miss(n);
        }
      }
      this.notes = this.notes.filter((n) => !n.done);
      for (const tp of I.taps) this.tapAt(tp.x, tp.y, tp.id);
      // billentyűzet: Szóköz/Enter a legkorábban esedékes jelre (a bombákat kihagyja)
      if (I.hit('ok')) {
        const live = this.notes.filter((n) => !n.done && !n.held && n.kind !== 'bomb').sort((a, b) => (a.due - a.t) - (b.due - b.t));
        if (live.length) this.tapAt(live[0].x, live[0].y, 'key');
      }
    },

    // ---------- rajz ----------
    drawNote(ctx, n) {
      const st = STAGES[this.stage];
      const col = KIND_COL[n.kind];
      const k = U.clamp(n.t / n.due, 0, 1.2);
      let alpha = U.clamp(n.t / 0.12, 0, 1);
      // Trigon trükkje: a jel csak a közeledés második felében látszik
      if (st.dark) alpha = U.clamp((k - 0.45) / 0.25, 0, 1);
      if (n.t > n.due) alpha *= U.clamp(1 - (n.t - n.due) / GOOD, 0, 1);
      const r = n.kind === 'hold' ? 46 : 36, now = Math.abs(n.t - n.due) < PERFECT;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(n.x, n.y);
      // szűkülő kör
      if (!n.held) {
        const R = r + 3 + (1 - Math.min(1, k)) * 74;
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.lineWidth = 9;
        ctx.strokeStyle = 'rgba(8,3,28,0.4)';
        ctx.stroke();
        ctx.lineWidth = 5;
        ctx.strokeStyle = now ? '#ffffff' : col;
        ctx.stroke();
      }
      const p = 1 + (now ? 0.12 : 0);
      ctx.scale(p, p);
      if (n.kind === 'bomb') D.star(ctx, 0, 0, r + 6, r - 5, 10, TT.time * 2);
      else {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
      }
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, 2, 0, 0, r * 1.1);
      g.addColorStop(0, U.shade(col, 0.45));
      g.addColorStop(1, U.shade(col, -0.2));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      const label = n.chain ? String(n.num) : { atk: 'ÜSS', def: 'VÉDD', bomb: 'NE!', hold: 'TARTSD' }[n.kind];
      D.text(ctx, label, 0, 1, { size: n.chain ? 38 : n.kind === 'hold' ? 19 : 22, align: 'center', color: '#ffffff', lw: 6, display: true });
      if (n.held) {
        ctx.beginPath();
        ctx.arc(0, 0, r + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * n.held.k);
        ctx.lineWidth = 11;
        ctx.strokeStyle = '#ffd23f';
        ctx.stroke();
      }
      ctx.restore();
    },

    draw(ctx) {
      ctx.save();
      const me = this.me();
      if (!this.s3) {
        if (this.shake > 0) ctx.translate(U.rand(-6, 6) * this.shake * 4, U.rand(-6, 6) * this.shake * 4);
        D.backdrop(ctx, '#6a2ac8', '#120530');
        if (me) TT.art.drawFigure(ctx, me.fig, TT.L + 95, 500, 1.15, { pedestal: false, facing: 1, t: this.t, live3d: true, paint: TT.paintOf(me.id) });
        if (this.boss) TT.art.drawFigure(ctx, this.boss.fig, TT.R - 95, 500, this.boss.who === 'trigon' ? 1.35 : 1.15, { pedestal: false, facing: -1, t: this.t, live3d: true });
      }
      if (STAGES[this.stage] && STAGES[this.stage].dark && this.state === 'play') D.fill(ctx, 'rgba(5,0,15,0.4)');
      for (const n of this.notes) this.drawNote(ctx, n);
      // szuper gomb
      if (this.superReady || this.superRun) {
        const b = this.superBtn(), run = this.superRun;
        const k = 1 + (run ? run.pulse * 0.14 : Math.sin(this.t * 8) * 0.05);
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(k, k);
        D.star(ctx, 3, 7, b.r + 26, b.r + 4, 14, this.t);
        ctx.fillStyle = 'rgba(8,3,28,0.45)';
        ctx.fill();
        D.star(ctx, 0, 0, b.r + 26, b.r + 4, 14, this.t);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        D.star(ctx, 0, 0, b.r + 17, b.r - 2, 14, this.t);
        const g = ctx.createRadialGradient(0, -20, 5, 0, 0, b.r + 16);
        g.addColorStop(0, '#fff2a0');
        g.addColorStop(1, '#ff9a1f');
        ctx.fillStyle = g;
        ctx.fill();
        D.text(ctx, run ? String(run.taps) : 'SZUPER', 0, -8, { size: run ? 60 : 36, align: 'center', lw: 9, display: true });
        D.text(ctx, run ? `PÜFÖLD! ${Math.max(0, SUPER_T - run.t).toFixed(1)} mp` : 'koppints!', 0, 34, { size: 16, align: 'center' });
        ctx.restore();
      }
      // hatások
      for (const f of this.fx) {
        ctx.save();
        ctx.globalAlpha = U.clamp((0.8 - f.t) * 3, 0, 1);
        const z = 0.6 + U.ease.outBack(U.clamp(f.t / 0.18, 0, 1)) * 0.4;
        ctx.translate(f.x, f.y - f.t * 34);
        ctx.scale(z, z);
        D.text(ctx, f.text, 0, 0, { size: f.size * 1.25, align: 'center', color: f.color, display: true });
        ctx.restore();
      }
      if (this.flash > 0) {
        const g = ctx.createRadialGradient(TT.W / 2, TT.H / 2, 200, TT.W / 2, TT.H / 2, TT.VW * 0.62);
        g.addColorStop(0, 'rgba(232,30,60,0)');
        g.addColorStop(1, `rgba(232,30,60,${this.flash * 2.4})`);
        D.fill(ctx, g);
      }
      ctx.restore();
      this.drawHud(ctx);
      TT.fx.draw(ctx, 1);
    },

    drawHud(ctx) {
      const pane = (x, w, c, mir) => {
        D.card(ctx, x, TT.TOP + 12, w, 76, { fill: '#2b1f5c', side: mir ? null : c, r: 12 });
      };
      const Y = TT.TOP + 12;
      // csapat HP
      pane(TT.L + 14, 306, '#3fa7ff');
      this.team.forEach((m, i) => {
        const y = Y + 11 + i * 22;
        D.text(ctx, m.fig.short, TT.L + 36 - i * 2, y + 7, { size: 14, color: i === this.cur ? '#ffd23f' : m.hp > 0 ? '#ffffff' : '#8a7ab8', maxWidth: 96 });
        D.bar(ctx, TT.L + 136 - i * 2, y, 168, 14, m.hp / 100, { color: m.hp > 50 ? '#4cd964' : m.hp > 25 ? '#ffcc00' : '#ff3b30' });
      });
      if (this.boss) {
        pane(TT.R - 320, 306, '#ff4fa3', true);
        D.text(ctx, STAGES[this.stage].name, TT.R - 298, Y + 24, { size: 18, maxWidth: 220 });
        D.text(ctx, `${this.stage + 1}/3`, TT.R - 34, Y + 24, { size: 20, align: 'right', color: '#ffd23f', display: true });
        D.bar(ctx, TT.R - 296, Y + 44, 264, 22, this.boss.hp / this.boss.max, { color: '#b45aff' });
      }
      // kombó, pont, szupermérő
      const M = TT.W / 2, hot = this.combo >= 10;
      D.text(ctx, `×${this.combo}`, M, Y + 24, { size: 34 + Math.min(12, this.combo * 0.5), align: 'center', color: hot ? '#ffd23f' : '#ffffff', display: true, lw: 8 });
      D.text(ctx, `KOMBÓ · ${U.fmt(this.score)} pont`, M, Y + 54, { size: 14, align: 'center', color: '#e0d4ff' });
      D.bar(ctx, M - 100, Y + 68, 200, 12, this.superM / 100, { color: this.superM >= 100 ? '#ffd23f' : '#ff4fd8' });
      if (this.me() && this.boss) {
        const m1 = TT.matchMult(this.me().fig, this.boss.fig);
        if (Math.abs(m1 - 1) > 0.001) D.tag(ctx, (m1 > 1 ? 'Előny +' : 'Hátrány −') + Math.round(Math.abs(m1 - 1) * 100) + '%', TT.L + 100, Y + 106, { size: 14, color: m1 > 1 ? '#7bff6b' : '#ff8a80' });
      }
    },
  };

  TT.use3d(scene, (G) => {
    const V = new G.ArenaView({ key: 'mind', orbit: 0.08, blur: 0.3, cam: { y: 2.0, pitch: 0.1, dist: 10.4 } });
    const F = V.A.vfx;
    V.ex = () => Math.min(4.9, 3.05 * (TT.VW / TT.VH) - 1.05) * 0.86;
    // koppintás helye → a figurák síkja
    V.strike = (mine, px, py, big) => {
      const b = V.at((mine ? 1 : -1) * V.ex(), 1.2, 0.5), c = mine ? '#7fd8ff' : '#ff4a6a';
      if (mine && px != null && F.beam) {
        const o = V.at((px - 480) / 88, 2 - (py - 270) / 88, 0.8);
        F.beam(o, b, c, big ? 0.4 : 0.16, big ? 0.4 : 0.22);
      }
      F.flashDisc(b.x, b.y, b.z, c, big ? 2 : 1.1);
      F.emit({ x: b.x, y: b.y, z: b.z, n: big ? 36 : 12, f: 'spark', colors: [c, '#ffffff'], speed: big ? 8 : 5, life: 0.45, size: 0.4, stretch: 0.45, drag: 2 });
      TT.shake(mine ? (big ? 8 : 2) : 8, 0.2);
      if (big) G.punch(1.2);
    };
    V.ko = () => {
      const b = V.at(V.ex(), 1.2, 0);
      G.flash(0.7);
      G.punch(1.6);
      F.wave(b.x, b.y, b.z, '#c07aff', 7, { flat: false, face: true, life: 0.8 });
      F.emit({ x: b.x, y: b.y, z: b.z, n: 60, f: 'shard', add: false, colors: ['#d8c8ff', '#9a6aff', '#ffffff'], speed: 8, grav: 7, life: 1.5, size: 0.4, size1: 0.25, spin: 9 });
    };
    V.tick0 = () => {
      const am = V.A.ambient;
      if (am && Math.random() < 0.12) F.emit({ x: (Math.random() - 0.5) * 14, y: Math.random() * 5, z: -4 + Math.random() * 5, f: am.f, colors: am.colors, up: am.up, life: 2, size: 0.2, speed: 0.2 });
    };
    V.onFrame = V.tick0;
    return V;
  }, function (V) {
    const me = this.me(), X = V.ex();
    if (me) {
      const a = V.actor('me', me.id, { h: 2.1, paint: TT.paintOf(me.id), rimC: '#a8d8ff' });
      V.put(a, -X, 0, Math.PI / 2 - 0.65);
      const c = this.act3, f = this.foe3;
      a.setAnim(this.state === 'over' && this.team.every((m) => m.hp <= 0) ? { name: 'ko' } : f && f.t < 0.4 ? { name: 'hurt', t: f.t } : c && c.t < 0.55 ? { name: 'ability', slot: c.big ? 'super' : 0, p: 0.3 + c.t / 0.55 * 0.7 } : { name: 'idle' });
      a.flash = f && f.t < 0.12 ? 0.8 : 0;
    } else V.drop('me');
    if (this.boss) {
      const b = V.actor('foe', this.boss.who, { h: this.boss.who === 'trigon' ? 2.7 : 2.15, rimC: '#ff8ac8' });
      V.put(b, X, 0, -Math.PI / 2 + 0.65);
      const c = this.act3, f = this.foe3;
      b.setAnim(this.boss.hp <= 0 ? { name: 'ko' } : f && f.t < 0.6 ? { name: 'ability', slot: 0, p: 0.3 + f.t / 0.6 * 0.7 } : c && c.t < 0.35 ? { name: 'hurt', t: c.t } : { name: 'idle' });
      b.flash = c && c.t < 0.1 ? 0.6 : 0;
    } else V.drop('foe');
  });

  TT.register('mirror', scene);
})(window.TT);
