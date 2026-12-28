'use strict';
// Blokk-edzés: időzítéses minijáték a Toronyban. Tökéletes blokkokért tapasztalat jár.
(function (TT) {
  const U = TT.U;
  const D = TT.D;
  const ROUNDS = 15;
  const DAILY_FULL = 3;

  function today() {
    const d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  const scene = {
    enter(p) {
      this.p = p;
      this.t = 0;
      this.state = 'intro';
      // ugyanaz a tökéletes ablak, mint a harcban; a „jó” blokk még negyed másodperccel korábban is jár
      this.pw = TT.perfectWindow();
      this.goodW = this.pw + 0.25;
      this.n = 0;
      this.perfect = 0;
      this.good = 0;
      this.atk = null;
      this.wait = 1.4;
      this.fig = TT.FIG[TT.save.team[0]];
      this.bot = TT.FIG.mintguard;
      this.menu = new TT.ui.Menu();
      this.flash = 0;
      this.pose = 'idle';
      this.poseT = 0;
      TT.audio.music('training');
    },

    newAttack() {
      const wind = U.rand(0.6, 1.15) - this.n * 0.012;
      this.atk = { t: 0, impact: wind, pressed: null, done: false };
      TT.audio.sfx('windup');
    },

    press() {
      const a = this.atk;
      if (!a || a.done || a.pressed != null) return;
      a.pressed = a.t;
      this.pose = 'block';
      this.poseT = 0.35;
      if (a.impact - a.t > this.goodW) this.resolve('early');
    },

    resolve(kind) {
      const a = this.atk;
      if (!a || a.done) return;
      a.done = true;
      const px = 300, py = 330;
      if (!kind) {
        if (a.pressed == null) kind = 'miss';
        else {
          const before = a.impact - a.pressed;
          kind = before <= this.pw ? 'perfect' : before <= this.goodW ? 'good' : 'early';
        }
      }
      if (kind === 'perfect') {
        this.perfect++;
        TT.audio.sfx('perfect');
        TT.fx.text(px, py - 60, 'TÖKÉLETES!', { color: '#7bff6b', tsize: 32 });
        if (this.s3) this.s3.hit(true);
        TT.fx.ring(px, py, { color: '#7bff6b', size: 20, size2: 120, life: 0.45, lw: 6 });
        TT.fx.burst(px, py, 12, { colors: ['#7bff6b', '#ffffff'], shape: 'star', speed: 300, size: 7, life: 0.5 });
      } else if (kind === 'good') {
        this.good++;
        TT.audio.sfx('block');
        TT.fx.text(px, py - 60, 'Jó blokk', { color: '#9be7ff', tsize: 26 });
        TT.fx.text(px, py - 140, 'Kicsit korán — várd meg a zöldet', { color: '#ffd23f', tsize: 16, vy: -50 });
      } else {
        TT.audio.sfx('hit');
        TT.fx.text(px, py - 60, kind === 'early' ? 'Túl korai!' : 'Késő!', { color: '#ff8a80', tsize: 26 });
        TT.fx.text(px, py - 140, kind === 'early' ? 'Csak akkor nyomd, amikor zöld a kör' : 'Nyomd, amint zöldre vált a kör', { color: '#ffd23f', tsize: 16, vy: -50 });
        if (this.s3) this.s3.hit(false);
        this.flash = 0.15;
        this.pose = 'hurt';
        this.poseT = 0.3;
        TT.shake(5, 0.2);
      }
      this.n++;
      this.wait = U.rand(0.5, 1.1);
      if (this.n >= ROUNDS) setTimeout(() => this.finish(), 600);
    },

    finish() {
      if (this.state === 'end') return;
      const s = TT.save;
      s.trainDay = s.trainDay && s.trainDay.date === today() ? s.trainDay : { date: today(), plays: 0 };
      s.trainDay.plays++;
      s.stats.trains = (s.stats.trains || 0) + 1;
      const full = s.trainDay.plays <= DAILY_FULL;
      const xp = Math.round((this.perfect * 14 + this.good * 5) * (full ? 1 : 0.34));
      let ups = 0;
      for (const id of s.team) ups += TT.addXp(id, xp);
      const coins = full ? this.perfect * 3 : 0;
      s.coins += coins;
      if (this.perfect >= ROUNDS) s.flags.trainPerfect = true;
      s.flags.trainBest = Math.max(s.flags.trainBest || 0, this.perfect);
      TT.store.write();
      TT.checkAch();
      const score = this.perfect * 3 + this.good;
      this.grade = score >= 42 ? 'S' : score >= 33 ? 'A' : score >= 22 ? 'B' : 'C';
      this.result = { xp, coins, ups, full, left: Math.max(0, DAILY_FULL - s.trainDay.plays) };
      this.state = 'end';
      this.t = 0;
      TT.audio.sfx(ups ? 'levelup' : 'coin');
      this.menu.set([
        { id: 'again', x: TT.W / 2 - 230, y: 420, w: 220, h: 56, label: 'Újra', color: '#ff6b35', onClick: () => TT.go('training', this.p) },
        { id: 'back', x: TT.W / 2 + 10, y: 420, w: 220, h: 56, label: 'Vissza', color: '#6c5ce7', onClick: () => TT.go('tower', { back: this.p.back }) },
      ]);
    },

    update(dt) {
      this.t += dt;
      const I = TT.input;
      this.flash = Math.max(0, this.flash - dt);
      this.poseT -= dt;
      if (this.poseT <= 0) this.pose = 'idle';
      if (this.state === 'intro') {
        if (this.t > 0.5 && (I.hit('ok') || I.hit('block') || I.anyTap())) {
          this.state = 'play';
          this.t = 0;
          TT.audio.sfx('go');
        }
        return;
      }
      if (this.state === 'end') {
        if (this.t > 0.6) this.menu.update();
        return;
      }
      if (I.hit('back')) {
        this.finish();
        return;
      }
      if (I.hit('block') || I.hit('ok') || I.anyTap()) this.press();
      const a = this.atk;
      if (!a || a.done) {
        if (this.n < ROUNDS) {
          this.wait -= dt;
          if (this.wait <= 0) this.newAttack();
        }
      } else {
        a.t += dt;
        if (a.t >= a.impact) this.resolve();
      }
    },

    draw(ctx) {
      const a = this.atk;
      if (!this.s3) {
        D.backdrop(ctx, '#3a5ad8', '#141040');
        const lunge = a && !a.done ? U.clamp((a.t - a.impact + 0.12) / 0.12, 0, 1) : 0;
        TT.art.drawFigure(ctx, this.bot, 660 - lunge * 230, 430, 1.4, { facing: -1, paint: 'silver', pose: a && !a.done ? (a.t > a.impact - 0.15 ? 'attack' : 'windup') : 'idle' });
        TT.art.drawFigure(ctx, this.fig, 300, 430, 1.55, { pose: this.pose, flash: this.flash > 0 ? 1 : 0, paint: TT.paintOf(this.fig.id) });
      }
      if (this.pose === 'block') {
        ctx.save();
        for (let i = 0; i < 3; i++) {
          ctx.globalAlpha = (0.75 - i * 0.22) * U.clamp(this.poseT * 5, 0, 1);
          ctx.beginPath();
          ctx.arc(322, 328, 88 + i * 12, -Math.PI / 2.6, Math.PI / 2.6);
          ctx.lineWidth = 11 - i * 3;
          ctx.strokeStyle = '#9be7ff';
          ctx.stroke();
        }
        ctx.restore();
      }
      // célzó kör
      if (a && !a.done && this.state === 'play') {
        const tt = a.impact - a.t;
        const k = U.clamp(tt / a.impact, 0, 1);
        const inP = tt <= this.pw, c = inP ? '#7bff6b' : tt < this.goodW ? '#ffd23f' : '#ffffff';
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.lineWidth = 12;
        ctx.strokeStyle = 'rgba(8,3,28,0.45)';
        ctx.beginPath();
        ctx.arc(300, 328, 66 + k * 120, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = inP ? 9 : 5;
        ctx.strokeStyle = c;
        ctx.stroke();
        ctx.globalAlpha = 0.5;
        ctx.setLineDash([10, 7]);
        ctx.strokeStyle = '#7bff6b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(300, 328, 66 + Math.min(1, this.pw / a.impact) * 120, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        if (inP) D.banner(ctx, 'MOST!', 300, 170, { size: 40, color: '#1fbf55', tilt: -0.05 });
      }
      TT.fx.draw(ctx, 0);
      // HUD
      D.chip(ctx, TT.L + 16, TT.TOP + 14, 190, 'BLOKK-EDZÉS', `${Math.min(this.n + (a && !a.done ? 1 : 0), ROUNDS)} / ${ROUNDS}`);
      D.chip(ctx, TT.R - 176, TT.TOP + 14, 160, 'TÖKÉLETES', String(this.perfect), { color: '#7bff6b', vc: '#7bff6b', right: true });
      D.chip(ctx, TT.R - 176 + 5, TT.TOP + 80, 155, 'JÓ', String(this.good), { color: '#3fd8ff', right: true });
      if (this.state === 'intro') {
        D.introCard(ctx, 'BLOKK-EDZÉS', ['Az edzőrobot 15-ször támad. Nyomj BLOKK-ot, amikor a kör ZÖLD!', TT.input.isTouch() ? 'Koppints bárhová a blokkoláshoz.' : 'Szóköz vagy kattintás a blokkoláshoz.', 'A tökéletes blokkért sok tapasztalatot kap a csapatod.'], this.t);
        D.text(ctx, TT.input.isTouch() ? 'Koppints a kezdéshez' : 'Szóköz a kezdéshez', TT.W / 2, 400, { size: 26, align: 'center', color: '#7bff6b', display: true, alpha: 0.65 + Math.sin(TT.time * 4) * 0.35 });
      }
      if (this.state === 'end') {
        const r = this.result;
        D.resultCard(ctx, {
          title: 'EDZÉS VÉGE', y: 74, h: 388, color: '#2f7dff', grade: [this.grade, { S: '#ffd23f', A: '#7bff6b', B: '#3fa7ff', C: '#c8b8f0' }[this.grade]],
          main: `${this.perfect} tökéletes · ${this.good} jó blokk`,
          notes: [[`+${r.xp} XP a csapatnak` + (r.coins ? ` · +${r.coins} érme` : '') + (r.ups ? ' · SZINTLÉPÉS!' : ''), r.ups ? '#7bff6b' : '#ffd23f'],
            [r.full ? `Ma még ${r.left} teljes jutalmú edzés van hátra.` : 'Mára elfogytak a teljes jutalmú edzések.']],
        }, this.t);
        if (this.t > 0.6) this.menu.draw(ctx);
      }
      TT.fx.draw(ctx, 1);
    },
  };

  // 3D: a torony teteje; 105 képpont = 1 egység, a talp a 430-as magasságban van
  TT.use3d(scene, (G) => {
    const S = 105, V = new G.ArenaView({ key: 'tower', orbit: 0, blur: 0.4, cam: { y: 160 / S, pitch: 0.03, dist: TT.VH / (2 * Math.tan((17 * Math.PI) / 180) * S) } });
    V.X = (px) => (px - 480) / S;
    V.hit = (ok) => {
      const p = V.at(V.X(330), 1, 0.5), F = V.A.vfx;
      F.flashDisc(p.x, p.y, p.z, ok ? '#7bff6b' : '#ff4a4a', ok ? 1.6 : 1.1);
      F.wave(p.x, p.y, p.z, ok ? '#7bff6b' : '#ff8a80', ok ? 3 : 1.8, { flat: false, face: true });
      F.emit({ x: p.x, y: p.y, z: p.z, n: ok ? 26 : 12, f: ok ? 'star4' : 'spark', colors: ok ? ['#7bff6b', '#ffffff'] : ['#ff6b6b', '#ffd23f'], speed: ok ? 6 : 4, life: 0.55, size: 0.45, stretch: ok ? 0 : 0.4, drag: 2 });
    };
    return V;
  }, function (V) {
    const a = this.atk, on = a && !a.done;
    V.cfg.dark = TT.scenes.world.darkness ? TT.scenes.world.darkness() : 0;
    const lunge = on ? U.clamp((a.t - a.impact + 0.12) / 0.12, 0, 1) : a && this.poseT > 0 ? U.clamp(this.poseT * 3, 0, 1) * 0.6 : 0;
    V.lx = U.lerp(V.lx || 0, lunge, on && lunge > 0 ? 1 : 0.2);
    const bot = V.actor('bot', this.bot.id, { h: 2.05, paint: 'silver', rimC: '#ffb0b0' });
    V.put(bot, V.X(690 - V.lx * 270), 0, -Math.PI / 2 + 0.35, V.lx * 0.12);
    bot.setAnim(on ? { name: 'ability', slot: 0, p: U.clamp((a.t / a.impact) * 0.55, 0, 0.55) } : { name: 'idle' });
    const me = V.actor('me', this.fig.id, { h: 2.05, paint: TT.paintOf(this.fig.id), rimC: '#a8d8ff' });
    V.put(me, V.X(300), 0, Math.PI / 2 - 0.45);
    me.setAnim(this.pose === 'hurt' ? { name: 'hurt', t: 0.3 - this.poseT } : this.state === 'end' && this.t > 0.2 ? { name: 'cheer' } : { name: 'idle' });
    me.body.rotation.z = this.pose === 'block' ? 0.1 : 0;
    me.flash = this.flash > 0 ? 0.7 : 0;
  });

  TT.register('training', scene);
})(window.TT);
