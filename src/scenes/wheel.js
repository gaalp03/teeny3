'use strict';
// Napi szerencsekerék: naponta egy ingyenes pörgetés érméért, kellékért vagy (ritkán) új figuráért.
// A pörgés és a megállás hangja a TT2 tofu-ruletté (ha a saját APK-ból megvan).
(function (TT) {
  const U = TT.U;
  const D = TT.D;
  const SPIN = 4.6;
  const CX = TT.W / 2, CY = 262, R = 160;

  const SEGS = [
    { label: '50', kind: 'coins', v: 50, color: '#ffd23f', w: 22 },
    { label: 'Pizza', kind: 'item', v: 'pizza', color: '#ff6b35', w: 16 },
    { label: '150', kind: 'coins', v: 150, color: '#7bd65b', w: 18 },
    { label: 'Energia', kind: 'item', v: 'energy', color: '#3fa7ff', w: 12 },
    { label: '300', kind: 'coins', v: 300, color: '#ff4fa3', w: 10 },
    { label: 'Krypto', kind: 'item', v: 'krypto', color: '#9d4edd', w: 9 },
    { label: '600', kind: 'coins', v: 600, color: '#2ecc71', w: 5 },
    { label: 'Figura!', kind: 'fig', color: '#ffc93c', w: 8 },
  ];
  const SEG = (Math.PI * 2) / SEGS.length;

  function today() {
    const d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  TT.wheelReady = () => !!TT.save && TT.save.wheelDay !== today();

  const scene = {
    enter(p) {
      this.p = p;
      this.t = 0;
      this.rot = -SEG / 2;
      this.spin = null;
      this.result = null;
      this.menu = new TT.ui.Menu();
      this.build();
      TT.audio.music('shop');
    },

    build() {
      const ready = TT.wheelReady() && !this.spin;
      this.menu.set([
        { id: 'spin', x: TT.W / 2 - 230, y: TT.BOT - 66, w: 220, h: 54, label: ready ? 'Pörgesd!' : 'Holnap újra!', color: '#ff6b35', disabled: !ready, glow: ready, onClick: () => this.startSpin() },
        { id: 'back', x: TT.W / 2 + 10, y: TT.BOT - 66, w: 220, h: 54, label: 'Vissza', color: '#6c5ce7', disabled: !!this.spin, onClick: () => this.leave() },
      ]);
    },

    leave() {
      TT.audio.sfx('back');
      TT.go('world', { pos: this.p.back, dir: 'down' });
    },

    startSpin() {
      if (!TT.wheelReady() || this.spin) return;
      const s = TT.save;
      s.wheelDay = today();
      s.stats.spins = (s.stats.spins || 0) + 1;
      TT.store.write();
      const idx = U.weighted(SEGS.map((sg, i) => ({ v: i, w: sg.w })));
      // a mutató felül van (-90°): úgy forgatunk, hogy a nyertes cikk közepe (kis szórással) oda essen
      const want = -Math.PI / 2 - (idx + 0.5) * SEG + U.rand(-0.32, 0.32) * SEG;
      const base = this.rot - (this.rot % (Math.PI * 2));
      const to = base + Math.PI * 2 * 6 + (((want - base) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      this.spin = { t: 0, from: this.rot, to, idx, tick: this.segAt(this.rot) };
      this.result = null;
      this.sound = TT.audio.sfx('wheel');
      this.build();
    },

    // melyik cikk van a mutató alatt az adott elforgatásnál
    segAt(rot) {
      const a = (((-Math.PI / 2 - rot) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      return Math.floor(a / SEG);
    },

    finish() {
      const sp = this.spin;
      this.spin = null;
      if (this.sound && this.sound.stop) {
        try { this.sound.stop(); } catch (e) { /* már leállt */ }
      }
      TT.audio.sfx('wheelstop');
      const sg = SEGS[sp.idx];
      const s = TT.save;
      s.items = s.items || {};
      if (this.s3) {
        const V = this.s3.A.vfx, q = this.s3.at(CX, CY - R);
        V.emit({ x: q.x, y: q.y, z: 0.4, n: 40, f: 'star4', colors: [sg.color, '#ffffff', '#ffd23f'], speed: 6, life: 0.9, size: 0.5, drag: 1.6 });
        V.wave(0, this.s3.wy, 0.3, sg.color, 3.6, { flat: false, face: true });
      } else TT.fx.burst(CX, CY - R, 24, { colors: [sg.color, '#ffffff', '#ffd23f'], shape: 'star', speed: 320, size: 8, life: 0.8, layer: 1 });
      if (sg.kind === 'coins') {
        s.coins += sg.v;
        this.result = `+${sg.v} érme!`;
        setTimeout(() => TT.audio.sfx('coin'), 250);
      } else if (sg.kind === 'item') {
        const it = TT.ITEMS[sg.v];
        if ((s.items[sg.v] || 0) >= TT.ITEM_MAX) {
          s.coins += 100;
          this.result = `${it.name} — tele a hátizsák, helyette +100 érme`;
        } else {
          s.items[sg.v] = (s.items[sg.v] || 0) + 1;
          this.result = `+1 ${it.name}!`;
        }
      } else {
        const id = TT.rollBox(TT.BOXES[0]);
        const info = TT.grantFigure(id);
        s.flags.wheelFig = true;
        this.result = `${TT.FIG[id].name}!`;
        TT.store.write();
        setTimeout(() => TT.scene === this && TT.ui.reveal(id, info, () => TT.checkAch()), 500);
      }
      TT.audio.voiceFrom(U.shuffle(s.team.slice()), sg.kind === 'fig' || sg.v >= 300 ? 'offer' : 'chat', 0.8);
      TT.store.write();
      if (sg.kind !== 'fig') TT.checkAch();
      this.build();
    },

    update(dt) {
      this.t += dt;
      const I = TT.input;
      if (this.spin) {
        const sp = this.spin;
        sp.t += dt;
        const k = U.clamp(sp.t / SPIN, 0, 1);
        this.rot = U.lerp(sp.from, sp.to, 1 - Math.pow(1 - k, 4));
        const cur = this.segAt(this.rot);
        if (cur !== sp.tick) {
          sp.tick = cur;
          if (k > 0.55) TT.audio.sfx('move');
        }
        if (k >= 1) this.finish();
        return;
      }
      if (I.hit('back')) {
        this.leave();
        return;
      }
      this.menu.update();
    },

    // a kerék lapja (a rajzolt változat forgatja, a 3D-s a korongra feszíti)
    face(ctx, r) {
      SEGS.forEach((sg, i) => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r, i * SEG, (i + 1) * SEG);
        ctx.closePath();
        const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
        g.addColorStop(0, U.shade(sg.color, 0.3));
        g.addColorStop(1, U.shade(sg.color, -0.12));
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = r * 0.024;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.save();
        ctx.rotate((i + 0.5) * SEG);
        const k = r / 160;
        D.text(ctx, sg.label, r * 0.6, 1, { size: (sg.kind === 'coins' ? 30 : 21) * k, align: 'center', color: '#ffffff', lw: 7 * k, display: true });
        if (sg.kind === 'coins') D.coin(ctx, r * 0.88, 0, 10 * k);
        ctx.restore();
      });
    },

    draw(ctx) {
      if (!this.s3) this.draw2d(ctx);
      D.banner(ctx, 'SZERENCSEKERÉK', CX, TT.TOP + 38, { size: 38, color: '#e0349a' });
      TT.drawCoins(ctx, TT.R - 18, TT.TOP + 14);
      if (this.result) D.banner(ctx, this.result, CX, TT.BOT - 96, { size: 28, color: '#1fbf55', tilt: -0.015 });
      else if (!this.spin) D.tag(ctx, TT.wheelReady() ? 'Naponta egy ingyenes pörgetés!' : 'Ma már pörgettél. Gyere vissza holnap!', CX, TT.BOT - 94, { size: 17 });
      this.menu.draw(ctx);
      TT.fx.draw(ctx, 1);
    },

    draw2d(ctx) {
      D.backdrop(ctx, '#e0349a', '#3a0f5c');
      ctx.save();
      ctx.translate(CX, CY);
      ctx.beginPath();
      ctx.arc(0, 0, R + 12, 0, Math.PI * 2);
      ctx.fillStyle = '#ffb31f';
      ctx.fill();
      ctx.rotate(this.rot);
      this.face(ctx, R);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(CX, CY, 34, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd23f';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(CX - 20, CY - R - 26);
      ctx.lineTo(CX + 20, CY - R - 26);
      ctx.lineTo(CX, CY - R + 12);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    },
  };

  TT.use3d(scene, function (G) {
    // a henger teteje a nézőre néz: a vászon x tengelye jobbra, y lefelé mutat, így a szögek egyeznek a rajzolttal
    const face = G.kit.canvas(1024, 1024, (g) => {
      g.translate(512, 512);
      this.face(g, 512);
    });
    return new G.Studio('wheel', { a: '#ff3c9a', b: '#3a0650', floor: '#8a1c70', trim: '#ffd23f', rays: 20, face });
  }, function (S) {
    S.rot = this.rot;
    S.fast = !!this.spin || !!this.result;
    const x = Math.min(330, TT.VW / 2 - 110), happy = !!this.result;
    S.act('l', 'starfire', { x: 480 - x, h: 2.15, yaw: 0.4, anim: { name: happy ? 'cheer' : 'idle' }, paint: TT.paintOf('starfire') });
    S.act('r', 'beastboy', { x: 480 + x, h: 2.0, yaw: -0.4, anim: { name: happy ? 'cheer' : 'idle' }, paint: TT.paintOf('beastboy') });
  });

  TT.register('wheel', scene);
})(window.TT);
