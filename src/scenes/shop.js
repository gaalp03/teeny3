'use strict';
// Teeny Játékbolt: vakdobozok vásárlása és kibontása.
(function (TT) {
  const U = TT.U;
  const D = TT.D;

  // Vakdoboz rajza
  function drawBox(ctx, x, y, s, color, o) {
    o = o || {};
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    if (o.rot) ctx.rotate(o.rot);
    const w = 70, h = 84, d = 16;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1d1433';
    // oldal
    ctx.beginPath();
    ctx.moveTo(w / 2, -h);
    ctx.lineTo(w / 2 + d, -h - d * 0.6);
    ctx.lineTo(w / 2 + d, -d * 0.6);
    ctx.lineTo(w / 2, 0);
    ctx.closePath();
    ctx.fillStyle = U.shade(color, -0.3);
    ctx.fill();
    ctx.stroke();
    // teteje (nyitáskor felpattan)
    ctx.save();
    if (o.lid) {
      ctx.translate(0, -h - o.lid * 60);
      ctx.rotate(-o.lid * 0.8);
      ctx.translate(0, h);
    }
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h);
    ctx.lineTo(-w / 2 + d, -h - d * 0.6);
    ctx.lineTo(w / 2 + d, -h - d * 0.6);
    ctx.lineTo(w / 2, -h);
    ctx.closePath();
    ctx.fillStyle = U.shade(color, 0.25);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // eleje
    D.rr(ctx, -w / 2, -h, w, h, 4);
    const g = ctx.createLinearGradient(0, -h, 0, 0);
    g.addColorStop(0, U.shade(color, 0.15));
    g.addColorStop(1, U.shade(color, -0.12));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.stroke();
    D.star(ctx, 0, -h * 0.58, 22, 10, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    D.text(ctx, '?', x, y - h * 0.58 * s + 2 * s, { size: 30 * s, align: 'center', color: color });
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    D.text(ctx, 'TT3', 0, -14, { size: 14, align: 'center', color: '#fff' });
    ctx.restore();
  }
  TT.drawBlindBox = drawBox;

  const SERIES_BOX = { id: 'series', name: 'Sorozat-doboz', price: 1500, color: '#ff4fa3', req: 'east' };

  const scene = {
    stage3d() {
      if (!TT.g3 || !TT.g3.Shop || !TT.g3.enabled() || !this.menu) return null;
      if (!this.s3) this.s3 = new TT.g3.Shop(this.menu.items.filter((b) => b.box).map((b) => ({ x: b.x + b.w / 2, color: b.box.color, locked: b.locked })));
      if (this.opening && this.s3.op !== this.opening) this.s3.open(this.opening);
      else if (!this.opening) this.s3.op = null;
      return this.s3.stage;
    },
    exit() {
      if (this.s3) this.s3.dispose();
      this.s3 = null;
    },

    enter(p) {
      this.p = p;
      this.t = 0;
      this.menu = new TT.ui.Menu();
      this.opening = null;
      TT.audio.music('shop');
      // a csapatból egy Titán köszön a boltban (ha van hozzá eredeti szinkron)
      setTimeout(() => TT.scene === this && TT.audio.voiceFrom(TT.save.team.slice(), 'shop', 1), 500);
      this.build();
      if (!TT.save.flags.shopVisited) {
        TT.save.flags.shopVisited = true;
        setTimeout(() => TT.ui.say([
          { who: 'kid_geza', text: 'Üdv a Teeny Játékboltban! Itt vakdobozokat vehetsz: sosem tudod, melyik figura van benne!' },
          { who: 'kid_geza', text: 'Ha duplát kapsz, a figurád tapasztalatot kap tőle. Szóval minden doboz megéri!' },
        ]), 300);
      }
    },

    build() {
      const s = TT.save;
      const items = TT.BOXES.map((b, i) => {
        const locked = b.req && !TT.cupDone(b.req);
        return {
          id: b.id, x: 90 + i * 270, y: 380, w: 240, h: 56,
          label: locked ? 'Zárva' : `${b.price} érme`, color: locked ? '#5a5470' : b.color,
          disabled: locked || s.coins < b.price,
          onDisabled: () => TT.ui.toast(locked ? `Előbb nyerd meg: ${TT.CUP[b.req].name}` : 'Nincs elég érméd!', { color: '#ff8a80' }),
          onClick: () => this.buy(b),
          box: b, locked,
        };
      });
      items.push({ id: 'back', x: TT.L + 18, y: TT.BOT - 68, w: 150, h: 52, label: 'Vissza', color: '#6c5ce7', sfx: 'back', onClick: () => TT.go('world', { pos: this.p.back, dir: 'down' }) });
      const off = TT.dailyOffer();
      this.offer = off;
      items.push({
        id: 'offer', x: 584, y: 464, w: 128, h: 50, size: 17,
        label: off.bought ? 'Megvetted' : `${U.fmt(off.price)} érme`, color: '#ffb000',
        disabled: off.bought || s.coins < off.price,
        onDisabled: () => TT.ui.toast(off.bought ? 'A mai ajánlatot már megvetted. Holnap új jön!' : 'Nincs elég érméd!', { color: '#ff8a80' }),
        onClick: () => this.buyOffer(off),
      });
      items.push({ id: 'team', x: TT.R - 206, y: TT.BOT - 68, w: 188, h: 52, label: 'Gyűjtemény', color: '#3fa7ff', onClick: () => TT.go('collection', { from: 'shop', back: this.p.back }) });
      const serLocked = !TT.cupDone(SERIES_BOX.req);
      items.push({
        id: 'series', x: TT.R - 232, y: TT.TOP + 64, w: 214, h: 42, size: 16, label: serLocked ? 'Sorozat-doboz (zárva)' : 'Sorozat-doboz',
        color: serLocked ? '#5a5470' : SERIES_BOX.color, disabled: serLocked,
        onDisabled: () => TT.ui.toast(`Előbb nyerd meg: ${TT.CUP[SERIES_BOX.req].name}`, { color: '#ff8a80' }),
        onClick: () => this.chooseSeries(),
      });
      this.menu.set(items);
      this.vw = TT.VW;
    },

    // Sorozat-doboz: a kiválasztott sorozatból garantáltan olyan figura, ami még hiányzik
    chooseSeries() {
      const s = TT.save;
      TT.audio.sfx('select');
      TT.ui.choose({
        title: 'Sorozat-doboz',
        text: `${SERIES_BOX.price} érme · garantáltan új figura a sorozatból`,
        width: 760, buttonH: 40, size: 18, columns: 2,
        options: TT.SERIES.map((ser) => {
          const missing = ser.ids.filter((id) => !s.owned[id]);
          return {
            label: `${ser.name} (${ser.ids.length - missing.length}/${ser.ids.length})`, value: ser.id, color: SERIES_BOX.color,
            disabled: !missing.length || s.coins < SERIES_BOX.price,
            onDisabled: () => TT.ui.toast(missing.length ? 'Nincs elég érméd!' : 'Ez a sorozat már teljes!', { color: missing.length ? '#ff8a80' : '#7bff6b' }),
          };
        }).concat([{ label: 'Mégse', value: null }]),
      }, (v) => {
        const ser = v && TT.SERIES.find((x) => x.id === v);
        if (!ser) return;
        const missing = ser.ids.filter((id) => !s.owned[id]);
        if (!missing.length || s.coins < SERIES_BOX.price) return;
        s.coins -= SERIES_BOX.price;
        s.stats.boxes++;
        const id = U.pick(missing);
        const info = TT.grantFigure(id);
        TT.store.write();
        TT.audio.sfx('buy');
        TT.audio.voiceFrom(s.team.slice(), 'buy', 0.8);
        this.opening = { box: SERIES_BOX, id, info, t: 0, taps: 0, shake: 0, done: false };
      });
    },

    buyOffer(off) {
      const s = TT.save;
      if (off.bought || s.coins < off.price) return;
      s.coins -= off.price;
      s.offerBought = off.key;
      const info = TT.grantFigure(off.id);
      TT.store.write();
      TT.audio.sfx('buy');
      TT.audio.voiceFrom(s.team.slice(), 'offer', 1);
      TT.ui.reveal(off.id, info, () => {
        this.build();
        TT.checkAch();
      });
    },

    buy(b) {
      const s = TT.save;
      if (s.coins < b.price) return;
      s.coins -= b.price;
      s.stats.boxes++;
      const id = TT.rollBox(b);
      const info = TT.grantFigure(id);
      TT.store.write();
      TT.audio.sfx('buy');
      // a csapatból egy Titán megjegyzést tesz a vásárlásra (eredeti TT2-szinkron)
      TT.audio.voiceFrom(s.team.slice(), 'buy', 0.8);
      this.opening = { box: b, id, info, t: 0, taps: 0, shake: 0, done: false };
    },

    update(dt) {
      this.t += dt;
      const I = TT.input;
      const op = this.opening;
      if (op) {
        op.t += dt;
        op.shake = Math.max(0, op.shake - dt * 4);
        if (op.t > 0.4 && (I.hit('ok') || I.anyTap())) {
          op.taps++;
          op.shake = 1;
          TT.audio.sfx('box');
          TT.shake(4 + op.taps * 2, 0.15);
        }
        if ((op.taps >= 3 || op.t > 4) && !op.done) {
          op.done = true;
          op.burstT = 0;
          if (!this.s3) TT.fx.burst(TT.W / 2, 300, 40, { colors: ['#ffffff', op.box.color, '#ffd23f'], shape: 'star', speed: 520, size: 10, life: 0.9, layer: 1 });
          if (!this.s3) TT.fx.ring(TT.W / 2, 290, { color: '#ffffff', size: 20, size2: 300, life: 0.5, lw: 10, layer: 1 });
          TT.shake(12, 0.35);
          // a doboz kipattan: egy Titán bekiabál, ahogy a TT2-ben a figura kirepül
          TT.audio.voiceFrom(U.shuffle(TT.save.team.slice()), 'open', 0.9);
          setTimeout(() => {
            TT.ui.reveal(op.id, op.info, () => {
              this.opening = null;
              this.build();
              TT.checkAch();
            });
          }, 380);
        }
        return;
      }
      if (I.hit('back')) {
        TT.audio.sfx('back');
        TT.go('world', { pos: this.p.back, dir: 'down' });
        return;
      }
      this.menu.update();
    },

    draw(ctx) {
      if (this.vw !== TT.VW && !this.opening) this.build();
      if (!this.s3) this.draw2d(ctx);
      if (!this.opening) this.drawShelf(ctx);
      else this.drawOpening(ctx);
      TT.fx.draw(ctx, 0);
      TT.fx.draw(ctx, 1);
    },

    // rajzolt háttér (ha nincs 3D)
    draw2d(ctx) {
      D.backdrop(ctx, '#7a2f8a', '#e0559a');
      for (let r = 0; r < 2; r++) {
        ctx.fillStyle = '#ffe2c4';
        ctx.fillRect(TT.L, 118 + r * 90, TT.VW, 10);
        for (let i = -3; i < 18; i++) {
          const col = ['#3fa7ff', '#c06bff', '#ffc93c', '#ff6b8a', '#7bd65b'][(i + 5 + r * 3) % 5];
          ctx.save();
          ctx.globalAlpha = 0.85;
          drawBox(ctx, 40 + i * 68 + r * 20, 118 + r * 90, 0.62, col);
          ctx.restore();
        }
      }
    },

    drawShelf(ctx) {
      const sg = ctx.createLinearGradient(0, TT.TOP, 0, TT.TOP + 100);
      sg.addColorStop(0, 'rgba(20,6,48,0.6)');
      sg.addColorStop(1, 'rgba(20,6,48,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(TT.L, TT.TOP, TT.VW, 100);
      if (!this.s3) D.banner(ctx, 'TEENY JÁTÉKBOLT', TT.W / 2, TT.TOP + 34, { size: 32, color: '#ff5a2a' });
      TT.drawCoins(ctx, TT.R - 18, TT.TOP + 12);
      D.tag(ctx, 'Figurák: ' + Object.keys(TT.save.owned).length + ' / ' + TT.FIG_LIST.length, TT.L + 106, TT.TOP + 32, { size: 17 });
      // dobozok: a 3D doboz fent, alatta a leírás
      this.menu.items.forEach((it) => {
        if (!it.box) return;
        const b = it.box, cx = it.x + it.w / 2, y = 262, h = 186;
        D.card(ctx, it.x - 8, y, it.w + 16, h, { fill: '#2b1f5c', band: it.locked ? '#8d86a6' : b.color, bandH: 40, r: 14 });
        if (!this.s3) drawBox(ctx, cx - 6, 246 + Math.sin(TT.time * 2 + it.x) * 4, 1.05, b.color);
        if (it.locked) {
          ctx.save();
          ctx.lineWidth = 7;
          ctx.strokeStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(cx, 176, 17, Math.PI, 0);
          ctx.lineTo(cx + 17, 186);
          ctx.moveTo(cx - 17, 176);
          ctx.lineTo(cx - 17, 186);
          ctx.stroke();
          D.rr(ctx, cx - 25, 184, 50, 38, 8);
          ctx.fillStyle = '#ffd23f';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#1b1140';
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx, 200, 5, 0, 7);
          ctx.fillStyle = '#1b1140';
          ctx.fill();
          ctx.fillRect(cx - 2, 200, 4, 12);
          ctx.restore();
        }
        D.text(ctx, b.name, cx, y + 21, { size: 25, align: 'center', color: D.INK, stroke: false, display: true });
        const lines = D.wrap(ctx, b.desc, it.w - 24, 13.5);
        lines.slice(0, 2).forEach((l, i) => D.text(ctx, l, cx, y + 56 + i * 17, { size: 13.5, align: 'center', color: '#e4dcff', stroke: false }));
        // esélyek
        const odds = Object.entries(b.odds);
        const tot = odds.reduce((a, [, w]) => a + w, 0);
        const bw = it.w - 32;
        let ox = it.x + 16;
        ctx.save();
        D.rr(ctx, it.x + 13, y + 83, bw + 6, 17, 7);
        ctx.fillStyle = D.INK;
        ctx.fill();
        D.rr(ctx, it.x + 16, y + 86, bw, 11, 5);
        ctx.clip();
        odds.forEach(([r, w]) => {
          const ww = (bw * w) / tot;
          ctx.fillStyle = TT.RARITY[r].color;
          ctx.fillRect(ox - 2, y + 86, ww + 4, 11);
          ox += ww;
        });
        ctx.restore();
        ox = it.x + 16;
        odds.forEach(([r, w]) => {
          const ww = (bw * w) / tot;
          if (ww > 30) D.text(ctx, Math.round((w / tot) * 100) + '%', ox + ww / 2, y + 106, { size: 12, align: 'center', color: TT.RARITY[r].color, lw: 3 });
          ox += ww;
        });
      });
      // napi ajánlat
      const off = this.offer;
      if (off) {
        const f = TT.FIG[off.id];
        const x = 196, y = 458, w = 528, h = 62;
        D.card(ctx, x, y, w, h - 4, { fill: '#2b1f5c', side: TT.RARITY[f.rarity].color, r: 12 });
        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 14, y - 40, 90, h + 35);
        ctx.clip();
        ctx.drawImage(TT.art.figureCanvas(off.id, 160, { pedestal: false }), x - 4, y - 28, 96, 96);
        ctx.restore();
        D.text(ctx, 'NAPI AJÁNLAT', x + 96, y + 14, { size: 15, color: '#ffd23f', lw: 3 });
        D.text(ctx, f.name, x + 95, y + 34, { size: 21, maxWidth: 270 });
        D.rarityStars(ctx, f.rarity, x + 101, y + 51, 11);
        if (TT.save.owned[off.id]) D.text(ctx, 'megvan: +csillag', x + 170, y + 52, { size: 12, color: '#c8b8f0', lw: 2.5 });
      }
      this.menu.draw(ctx);
    },

    drawOpening(ctx) {
      const op = this.opening;
      if (!this.s3) {
        D.fill(ctx, 'rgba(10,5,25,0.6)');
        const drop = U.ease.outBounce(U.clamp(op.t / 0.5, 0, 1));
        const sh = op.shake * Math.sin(op.t * 60) * 0.12;
        if (!op.done) drawBox(ctx, TT.W / 2, -100 + drop * 440, 2.4 + op.taps * 0.15, op.box.color, { rot: sh, lid: 0 });
      }
      if (!op.done && op.t > 0.4) {
        const k = 1 + Math.sin(TT.time * 6) * 0.03;
        ctx.save();
        ctx.translate(TT.W / 2, TT.BOT - 62);
        ctx.scale(k, k);
        D.banner(ctx, op.taps === 0 ? 'Koppints a doboz kinyitásához!' : ['', 'Még!', 'Még egyszer!'][op.taps] || '', 0, 0, { size: 28, color: op.box.color });
        ctx.restore();
      }
    },
  };

  TT.register('shop', scene);
})(window.TT);
