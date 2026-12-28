'use strict';
// Figura-memória: párosítós kártyajáték a Képregényboltban.
(function (TT) {
  const U = TT.U;
  const D = TT.D;
  const COLS = 5, ROWS = 4, PAIRS = (COLS * ROWS) / 2;
  const CW = 92, CH = 100, GAP = 12;
  const GX = (TT.W - (COLS * CW + (COLS - 1) * GAP)) / 2, GY = 90;
  const DUR = 90;
  const DAILY_PAID = 3;
  const BEST_GOAL = 14;

  function today() {
    const d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  const scene = {
    enter(p) {
      this.p = p;
      this.t = 0;
      this.state = 'count';
      this.moves = 0;
      this.pairs = 0;
      this.open = [];
      this.wait = 0;
      this.cheer = 0;
      this.menu = new TT.ui.Menu();
      const s = TT.save;
      // inkább a saját figurák, ha kevés van, véletlen továbbiakkal kiegészítve
      const owned = U.shuffle(Object.keys(s.owned).filter((id) => TT.FIG[id]));
      const rest = U.shuffle(TT.FIG_LIST.map((f) => f.id).filter((id) => !s.owned[id]));
      const ids = owned.concat(rest).slice(0, PAIRS);
      const deck = U.shuffle(ids.concat(ids));
      this.cards = deck.map((id, i) => ({
        id, x: GX + (i % COLS) * (CW + GAP), y: GY + Math.floor(i / COLS) * (CH + GAP), up: false, done: false, f: 0, pop: 0,
      }));
      this.menu.set(this.cards.map((c, i) => ({
        id: 'c' + i, x: c.x, y: c.y, w: CW, h: CH, silent: true,
        draw: (ctx, b, focus) => this.drawCard(ctx, c, focus),
        onClick: () => this.pick(c),
      })));
      TT.audio.music('comics');
    },

    closeOpen() {
      for (const c of this.open) c.up = false;
      this.open = [];
      this.wait = 0;
    },

    pick(c) {
      if (this.state !== 'play' || c.done || c.up) return;
      // két rossz lap még nyitva: egy új koppintás azonnal visszafordítja őket
      if (this.open.length >= 2) this.closeOpen();
      c.up = true;
      this.open.push(c);
      TT.audio.sfx('whoosh');
      if (this.open.length < 2) return;
      this.moves++;
      const [a, b] = this.open;
      if (a.id !== b.id) {
        this.wait = 0.9;
        return;
      }
      a.done = b.done = true;
      a.pop = b.pop = 1;
      this.open = [];
      this.pairs++;
      this.cheer = 1;
      const f = TT.FIG[a.id];
      TT.audio.sfx('found');
      TT.fx.text(b.x + CW / 2, b.y + 4, f.short || f.name, { color: '#ffd23f', tsize: 20 });
      for (const k of [a, b]) {
        TT.fx.burst(k.x + CW / 2, k.y + CH / 2, 10, { colors: ['#ffd23f', '#ffffff', '#ff6b35'], shape: 'star', speed: 180, size: 5, life: 0.45 });
      }
      if (this.pairs >= PAIRS) this.finish(true);
    },

    finish(cleared) {
      if (this.state === 'end') return;
      const s = TT.save;
      s.memDay = s.memDay && s.memDay.date === today() ? s.memDay : { date: today(), plays: 0 };
      // azonnali kilépés (egy lépés nélkül) nem számít játéknak
      if (this.moves > 0) {
        s.memDay.plays++;
        s.stats.memGames = (s.stats.memGames || 0) + 1;
      }
      const paid = s.memDay.plays <= DAILY_PAID;
      // tökéletes játék (10 lépés) 200 érme, minden fölösleges lépés 4-gyel kevesebb
      const full = cleared ? 100 + Math.max(0, 25 - (this.moves - PAIRS)) * 4 : this.pairs * 8;
      const coins = paid ? full : Math.min(40, Math.round(full / 5));
      s.coins += coins;
      const best = s.flags.memBest || 0;
      this.newBest = cleared && (!best || this.moves < best);
      if (this.newBest) s.flags.memBest = this.moves;
      TT.store.write();
      TT.checkAch();
      this.cleared = cleared;
      this.leftAtEnd = this.state === 'play' ? Math.max(0, DUR - this.t) : DUR;
      this.result = { coins, paid, left: Math.max(0, DAILY_PAID - s.memDay.plays) };
      this.state = 'end';
      this.t = 0;
      this.closeOpen();
      TT.audio.sfx(cleared ? 'levelup' : 'coin');
      this.menu = new TT.ui.Menu();
      this.menu.set([
        { id: 'again', x: TT.W / 2 - 230, y: 400, w: 220, h: 56, label: 'Újra', color: '#ff6b35', onClick: () => TT.go('memory', this.p) },
        { id: 'back', x: TT.W / 2 + 10, y: 400, w: 220, h: 56, label: 'Vissza', color: '#6c5ce7', onClick: () => TT.go('world', { pos: this.p.back, dir: 'down' }) },
      ]);
    },

    update(dt) {
      this.t += dt;
      this.cheer = Math.max(0, this.cheer - dt);
      const I = TT.input;
      const peek = this.state === 'peek';
      for (const c of this.cards) {
        c.f = U.approach(c.f, c.up || c.done || peek ? 1 : 0, dt * 6);
        c.pop = Math.max(0, c.pop - dt * 2.5);
      }
      if (this.state === 'count') {
        if (this.t > 2.2) {
          this.state = 'peek';
          this.t = 0;
          TT.audio.sfx('go');
        }
        return;
      }
      if (this.state === 'peek') {
        if (this.t > 1.8) {
          this.state = 'play';
          this.t = 0;
        }
        return;
      }
      if (this.state === 'end') {
        if (this.t > 0.6) this.menu.update();
        return;
      }
      if (I.hit('back')) {
        this.finish(false);
        return;
      }
      if (this.wait > 0) {
        this.wait -= dt;
        if (this.wait <= 0) this.closeOpen();
      }
      this.menu.update();
      if (this.state === 'play' && this.t >= DUR) this.finish(false);
    },

    drawCard(ctx, c, focus) {
      const sx = Math.max(0.03, Math.abs(Math.cos(c.f * Math.PI)));
      const face = c.f > 0.5;
      const lift = Math.sin(c.f * Math.PI) * 0.12;
      const sc = 1 + c.pop * 0.16 + lift;
      // osztás: a lapok egymás után repülnek a helyükre
      const i = this.cards.indexOf(c), dk = this.state === 'count' ? U.ease.outBack(U.clamp((this.t - 0.25 - i * 0.045) / 0.35, 0, 1)) : 1;
      if (dk <= 0) return;
      ctx.save();
      ctx.translate(U.lerp(TT.W / 2, c.x + CW / 2, dk), U.lerp(TT.BOT + 120, c.y + CH / 2, dk));
      ctx.rotate((1 - dk) * 1.5);
      D.rr(ctx, -CW / 2 * sx + 3, -CH / 2 + 7 + lift * 30, CW * sx, CH, 11);
      ctx.fillStyle = 'rgba(8,3,28,0.38)';
      ctx.fill();
      ctx.scale(sx * sc, sc);
      D.rr(ctx, -CW / 2, -CH / 2, CW, CH, 11);
      const g = ctx.createLinearGradient(0, -CH / 2, 0, CH / 2);
      if (face) {
        const col = TT.TYPES[TT.FIG[c.id].type].color;
        g.addColorStop(0, '#ffffff');
        g.addColorStop(1, c.done ? '#b8ffc4' : U.mix(col, '#ffffff', 0.6));
        ctx.fillStyle = g;
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-CW / 2, CH / 2 - 14);
        ctx.lineTo(CW / 2, CH / 2 - 26);
        ctx.lineTo(CW / 2, CH / 2);
        ctx.lineTo(-CW / 2, CH / 2);
        ctx.fill();
        ctx.restore();
        ctx.drawImage(TT.art.figureCanvas(c.id, 96, { pedestal: false }), -48, -53, 96, 96);
        ctx.lineWidth = 4;
        ctx.strokeStyle = c.done ? '#1fbf55' : '#ffffff';
      } else {
        g.addColorStop(0, '#6a3cf0');
        g.addColorStop(1, '#3a1ca8');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.globalAlpha = 0.16;
        ctx.drawImage(D.halftone(), -CW / 2 - 60, -10, 220, 90);
        ctx.restore();
        D.star(ctx, 0, 0, 34, 20, 9, 0.2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        D.star(ctx, 0, 0, 29, 17, 9, 0.2);
        ctx.fillStyle = '#ff3b5a';
        ctx.fill();
        D.text(ctx, 'T', 0, 2, { size: 30, align: 'center', color: '#ffffff', lw: 5, display: true });
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      }
      D.rr(ctx, -CW / 2 + 2, -CH / 2 + 2, CW - 4, CH - 4, 10);
      ctx.stroke();
      ctx.restore();
      if (focus) {
        ctx.save();
        D.rr(ctx, c.x - 5, c.y - 5, CW + 10, CH + 10, 14);
        ctx.lineWidth = 4;
        ctx.strokeStyle = c.done ? 'rgba(123,255,107,0.8)' : '#ffd23f';
        ctx.stroke();
        ctx.restore();
      }
    },

    draw(ctx) {
      const happy = this.cheer > 0 || (this.state === 'end' && this.cleared);
      if (!this.s3) {
        D.backdrop(ctx, '#2f6fe8', '#14205c');
        TT.art.drawToy(ctx, TT.FIG.robin, TT.L + 105, 500, 1.05, { pose: happy ? 'cheer' : 'idle', t: this.t, yaw3d: -0.45, live: true });
        TT.art.drawToy(ctx, TT.FIG.raven, TT.R - 105, 500, 1.05, { pose: happy ? 'cheer' : 'cast', t: this.t, facing: -1, yaw3d: 0.45, live: true });
      }
      if (this.state === 'play') this.menu.draw(ctx);
      else for (const c of this.cards) this.drawCard(ctx, c, false);
      TT.fx.draw(ctx, 0);
      // HUD
      D.chip(ctx, TT.L + 16, TT.TOP + 14, 150, 'LÉPÉS', String(this.moves));
      D.chip(ctx, TT.L + 11, TT.TOP + 80, 150, 'PÁROK', `${this.pairs} / ${PAIRS}`, { color: '#7bff6b' });
      const left = this.state === 'play' ? Math.max(0, DUR - this.t) : this.state === 'end' ? this.leftAtEnd : DUR;
      D.timer(ctx, left, DUR, 15);
      D.chip(ctx, TT.R - 166, TT.TOP + 14, 150, 'REKORD', TT.save.flags.memBest ? TT.save.flags.memBest + ' lépés' : '—', { color: '#3fd8ff', right: true });
      if (this.state === 'count') {
        D.introCard(ctx, 'FIGURA-MEMÓRIA!', ['Találd meg a figurapárokat! Minél kevesebb lépés, annál több érme.',
          TT.input.isTouch() ? 'Koppints a kártyákra. Az elején egy pillanatra mindet látod!' : 'Kattints a kártyákra, vagy nyilak + Enter. Az elején egy pillanatra mindet látod!'], this.t, 0.75, 'FIGYELJ!');
      }
      if (this.state === 'end') {
        const tip = this.cleared && this.moves > BEST_GOAL && !(TT.save.ach || {}).memory ? `Tipp: ${BEST_GOAL} lépésen belül teljesítményt kapsz!` : '';
        D.resultCard(ctx, {
          title: this.cleared ? 'KÉSZ!' : 'VÉGE!', color: this.cleared ? '#1fbf55' : '#ff5a2a', y: 104,
          main: this.cleared ? `${this.moves} lépésből${this.newBest ? '  —  ÚJ REKORD!' : ''}` : `${this.pairs} pár ${PAIRS}-ből`, mainColor: this.newBest ? '#7bff6b' : '#ffffff', coins: this.result.coins,
          notes: [[this.result.paid ? `Ma még ${this.result.left} teljes jutalmú játék van hátra.` : 'Mára elfogytak a teljes jutalmak (holnap újra!).'], [tip, '#ffe066']],
        }, this.t);
        if (this.t > 0.6) this.menu.draw(ctx);
      }
      TT.fx.draw(ctx, 1);
    },
  };

  TT.use3d(scene, (G) => new G.Studio('memory', { a: '#2f8bff', b: '#0c1a52', floor: '#23409c', trim: '#ffd23f', curtain: '#3a4ad0', rays: 18 }), function (S) {
    const happy = this.cheer > 0 || (this.state === 'end' && this.cleared);
    const x = Math.min(395, TT.VW / 2 - 92);
    S.act('l', 'robin', { x: 480 - x, h: 2.05, yaw: 0.45, anim: { name: happy ? 'cheer' : 'idle' }, paint: TT.paintOf('robin') });
    S.act('r', 'raven', { x: 480 + x, h: 2.05, yaw: -0.45, anim: { name: happy ? 'cheer' : 'idle' }, paint: TT.paintOf('raven') });
    S.fast = happy;
  });

  TT.MEMORY_BEST_GOAL = BEST_GOAL;
  TT.register('memory', scene);
})(window.TT);
