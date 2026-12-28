'use strict';
// Címképernyő.
(function (TT) {
  const U = TT.U;
  const D = TT.D;
  const LINEUP = ['beastboy', 'raven', 'robin', 'starfire', 'cyborg'];

  const scene = {
    // 3D: az öt Titán a torony tetején, mögöttük a város naplementében
    stage3d() {
      if (!TT.g3 || !TT.g3.Title || !TT.g3.enabled()) return null;
      if (!this.s3) this.s3 = new TT.g3.Title();
      return this.s3.stage;
    },
    exit() {
      if (this.s3) this.s3.dispose();
      this.s3 = null;
    },

    enter() {
      this.t = 0;
      this.menu = new TT.ui.Menu();
      this.hasSave = TT.store.load();
      TT.audio.music('title');
      this.build();
    },

    build() {
      const items = [];
      const g3 = TT.g3 && TT.g3.enabled();
      // 3D-ben a menü balra kerül, a figurák jobbra
      const bw = 300, bx = g3 ? TT.L + 34 : TT.W / 2 - bw / 2;
      let y = this.hasSave ? 268 : 312;
      if (this.hasSave) {
        items.push({ id: 'cont', x: bx, y, w: bw, h: 62, label: 'Folytatás', size: 30, color: '#1fbf55', glow: true, onClick: () => this.cont() });
        y += 76;
      }
      items.push({ id: 'new', x: bx - (g3 ? 6 : 0), y, w: bw, h: this.hasSave ? 52 : 62, label: 'Új játék', size: this.hasSave ? 24 : 30, color: '#ff5a2a', glow: !this.hasSave, onClick: () => this.newGame() });
      y += this.hasSave ? 66 : 76;
      items.push({ id: 'set', x: bx - (g3 ? 11 : 0), y, w: 145, h: 44, label: 'Beállítások', size: 17, color: '#4a3bb0', onClick: () => TT.openSettings() });
      items.push({ id: 'imp', x: bx - (g3 ? 11 : 0) + 155, y, w: 145, h: 44, label: 'Mentés betöltése', size: 15, color: '#4a3bb0', onClick: () => this.importSave() });
      // kétszemélyes mód: mentés nélkül is játszható
      items.push({ id: 'party', x: TT.R - 210, y: TT.TOP + 70, w: 190, h: 54, label: '2 játékos', icon: 'team', size: 21, color: 'teal', glow: true, onClick: () => TT.go('party', {}) });
      items.push({ id: 'news', x: TT.R - 210, y: TT.TOP + 16, w: 190, h: 44, label: TT.newsPending() ? 'Frissítések (ÚJ!)' : 'Frissítések', size: 17, color: '#e0349a', glow: TT.newsPending(), onClick: () => TT.showNews(() => this.build()) });
      this.menu.set(items);
      this.vw = TT.VW;
    },

    cont() {
      TT.store.load();
      TT.go('world', {});
      // visszatérés Jump Citybe: egy Titán köszönti a várost (TT2-szinkron)
      setTimeout(() => TT.audio.voiceFrom(U.shuffle(TT.save.team.slice()), 'jumpcity', 1), 900);
    },

    newGame() {
      const start = () => {
        TT.store.newGame();
        // új játékosnak nem kell az „újdonságok” összefoglaló
        TT.settings.newsSeen = TT.NEWS_VERSION;
        TT.store.writeSettings();
        TT.go('world', { event: 'newgame', pos: TT.WORLD.start, dir: 'down' });
      };
      if (this.hasSave) TT.ui.confirm('Biztosan új játékot kezdesz? A régi mentés elvész!', (ok) => ok && start(), 'Új játék', 'Mégse');
      else start();
    },

    importSave() {
      const apply = (box) => {
        const code = (box.text || '').replace(/\s+/g, '');
        if (!code) {
          box.say('Még üres. Illeszd be a mentéskódot.', true);
          return false;
        }
        if (TT.store.importString(code)) {
          TT.ui.toast('Mentés betöltve!');
          this.hasSave = true;
          this.build();
          return true;
        }
        box.say('Hibás mentéskód. A teljes kódot másold be, a végén lévő = jelekkel együtt.', true);
        return false;
      };
      TT.ui.codeBox({
        title: 'Mentés betöltése',
        hint: 'Illeszd be a mentéskódot (Beállítások → Mentés exportálása).',
        actions: [
          { label: 'Betöltés', primary: true, keepOpen: true, run: (box) => apply(box) && box.close() },
          {
            label: 'Beillesztés',
            keepOpen: true,
            run: (box) => {
              try {
                navigator.clipboard.readText().then((t) => {
                  box.text = t || '';
                  box.say(t ? 'Beillesztve (' + t.length + ' karakter). Nyomd meg a Betöltést!' : 'A vágólap üres.', !t);
                }, () => box.say('A vágólap nem olvasható: nyomj hosszan a dobozra, és válaszd a Beillesztést.', true));
              } catch (e) {
                box.say('A vágólap nem olvasható: nyomj hosszan a dobozra, és válaszd a Beillesztést.', true);
              }
            },
          },
          {
            label: 'Fájlból',
            keepOpen: true,
            run: (box) => {
              const inp = document.createElement('input');
              inp.type = 'file';
              inp.accept = 'text/plain,.txt';
              inp.onchange = () => {
                const f = inp.files && inp.files[0];
                if (!f) return;
                const r = new FileReader();
                r.onload = () => {
                  box.text = String(r.result || '');
                  box.say('Fájl beolvasva. Nyomd meg a Betöltést!');
                };
                r.readAsText(f);
              };
              inp.click();
            },
          },
        ],
      });
    },

    update(dt) {
      this.t += dt;
      if (this.vw !== TT.VW) this.build(); // elforgatás, ablakméretezés
      this.menu.update();
      // az első érintés után egy Titán bekiáltja a címet (amíg be nem töltődik a hang, újrapróbálja)
      if (!this.shout && TT.audio.unlocked && this.t < 8) {
        this.shout = TT.audio.voiceFrom(U.shuffle(['robin', 'raven', 'starfire', 'beastboy', 'cyborg']), 'title', 1);
      }
    },

    // logó: két ferde sor és egy robbanó 3-as
    logo(ctx, x, y, k) {
      const t = this.t, inn = (t0) => U.ease.outBack(U.clamp((t - t0) / 0.4, 0, 1));
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(k, k);
      ctx.rotate(-0.045);
      const line = (str, yy, size, t0, dir, c1, c2) => {
        const e = inn(t0);
        if (e <= 0) return;
        ctx.save();
        ctx.translate(dir * (1 - e) * 420, yy);
        ctx.font = TT.font(size, true);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        // vastag, mély árnyékkal kiemelt betűk
        for (let i = 10; i > 0; i -= 2) {
          ctx.lineWidth = 20;
          ctx.strokeStyle = i > 8 ? 'rgba(8,3,28,0.5)' : '#1a0f4a';
          ctx.strokeText(str, 0, i);
        }
        ctx.lineWidth = 20;
        ctx.strokeStyle = '#1a0f4a';
        ctx.strokeText(str, 0, 0);
        ctx.lineWidth = 9;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeText(str, 0, 0);
        const g = ctx.createLinearGradient(0, -size * 0.42, 0, size * 0.42);
        g.addColorStop(0, c1);
        g.addColorStop(0.52, c2);
        g.addColorStop(0.54, U.shade(c2, -0.14));
        g.addColorStop(1, c2);
        ctx.fillStyle = g;
        ctx.fillText(str, 0, 0);
        ctx.restore();
      };
      line('TEENY', -46, 92, 0.1, -1, '#9be8ff', '#2f9bff');
      line('TITANS', 40, 104, 0.24, -1, '#fff2a0', '#ffb31f');
      const e = inn(0.55);
      if (e > 0) {
        ctx.save();
        ctx.translate(388, -36);
        ctx.scale(e, e);
        ctx.rotate(0.12 + Math.sin(TT.time * 2.2) * 0.04);
        D.star(ctx, 3, 9, 88, 54, 10, 0.2);
        ctx.fillStyle = 'rgba(8,3,28,0.55)';
        ctx.fill();
        D.star(ctx, 0, 0, 88, 54, 10, 0.2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        D.star(ctx, 0, 0, 76, 47, 10, 0.2);
        const g = ctx.createRadialGradient(0, -10, 4, 0, 0, 76);
        g.addColorStop(0, '#ff7a5a');
        g.addColorStop(1, '#e0143c');
        ctx.fillStyle = g;
        ctx.fill();
        D.text(ctx, '3', 0, 5, { size: 96, align: 'center', color: '#ffffff', lw: 14, display: true });
        ctx.restore();
      }
      ctx.restore();
    },

    draw3d(ctx) {
      const g = ctx.createLinearGradient(TT.L, 0, TT.L + TT.VW * 0.56, 0);
      g.addColorStop(0, 'rgba(12,5,44,0.82)');
      g.addColorStop(0.55, 'rgba(12,5,44,0.42)');
      g.addColorStop(1, 'rgba(12,5,44,0)');
      ctx.fillStyle = g;
      ctx.fillRect(TT.L, TT.TOP, TT.VW * 0.56, TT.VH);
      this.logo(ctx, TT.L + 42, 124, Math.min(0.92, TT.VW / 1180));
      const a = U.clamp((this.t - 0.8) / 0.4, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      D.text(ctx, 'A Világliga — rajongói kiadás', TT.L + 46, 218, { size: 19, color: '#fff3da', lw: 5 });
      const ev = TT.activeEvent();
      if (ev) D.banner(ctx, ev.name + ' esemény!', TT.R - 150, TT.BOT - 62, { size: 22, color: ev.color, tilt: -0.03 });
      ctx.restore();
      ctx.save();
      ctx.translate(-(1 - U.ease.outCubic(U.clamp((this.t - 0.5) / 0.5, 0, 1))) * 380, 0);
      this.menu.draw(ctx);
      ctx.restore();
      D.text(ctx, 'Nem hivatalos rajongói játék. A Teen Titans Go! a Warner Bros. / Cartoon Network védjegye.', TT.L + 34, TT.BOT - 16, { size: 12, color: '#d8ccff', lw: 2.5 });
      if (TT.custom.count) D.text(ctx, `Saját textúrák betöltve: ${TT.custom.count}`, TT.R - 20, TT.BOT - 16, { size: 12, align: 'right', color: '#7bff6b', stroke: false });
    },

    draw(ctx) {
      if (this.s3) {
        this.draw3d(ctx);
        return;
      }
      const t = TT.time;
      D.sunburst(ctx, TT.W / 2, 160, 900, 18, '#2b1e5c', '#33246e', t * 0.08);
      const g = ctx.createRadialGradient(TT.W / 2, 160, 50, TT.W / 2, 200, 640);
      g.addColorStop(0, 'rgba(255,107,53,0.25)');
      g.addColorStop(1, 'rgba(13,8,32,0.85)');
      D.fill(ctx, g);

      // figura sor
      LINEUP.forEach((id, i) => {
        const x = TT.W / 2 + (i - 2) * 170;
        const y = 268 + Math.abs(i - 2) * -10 + (i === 2 ? 4 : 0);
        const k = U.ease.outBack(U.clamp((this.t - 0.15 * i) / 0.6, 0, 1));
        if (k <= 0) return;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(k, k);
        TT.art.drawFigure(ctx, TT.FIG[id], 0, 0, i === 2 ? 1.3 : 1.05, { t: t + i, pose: Math.sin(t * 0.8 + i) > 0.85 ? 'cheer' : 'idle', facing: i < 2 ? 1 : i > 2 ? -1 : 1 });
        ctx.restore();
      });
      // a figurák mögé rajzolt gombok elé sötét sáv
      const pulse = 1 + Math.sin(t * 2.4) * 0.02;
      ctx.save();
      ctx.translate(TT.W / 2, 74);
      ctx.scale(pulse, pulse);
      ctx.rotate(-0.025);
      D.text(ctx, 'TEENY TITANS', 0, 0, { size: 78, align: 'center', color: '#ffd23f', lw: 14, shadow: '#c0392b' });
      ctx.restore();
      ctx.save();
      ctx.translate(TT.W / 2 + 250, 108);
      ctx.rotate(0.12 + Math.sin(t * 3) * 0.04);
      D.star(ctx, 0, 0, 52, 30, 8);
      ctx.fillStyle = '#ff4f4f';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#120a2c';
      ctx.stroke();
      D.text(ctx, '3', 0, 4, { size: 64, align: 'center', color: '#ffffff', lw: 10 });
      ctx.restore();
      D.text(ctx, 'A Világliga — rajongói kiadás', TT.W / 2, 132, { size: 22, align: 'center', color: '#ff9ecd' });
      const ev = TT.activeEvent();
      if (ev) {
        const p = 1 + Math.sin(t * 4) * 0.04;
        ctx.save();
        ctx.translate(812, 372);
        ctx.rotate(0.1);
        ctx.scale(p, p);
        D.panel(ctx, -90, -22, 180, 44, { fill: ev.color, r: 14, lw: 3 });
        D.text(ctx, ev.name + ' esemény!', 0, 1, { size: 20, align: 'center' });
        ctx.restore();
      }
      this.menu.draw(ctx);
      D.text(ctx, 'Nem hivatalos rajongói játék. A Teen Titans Go! a Warner Bros. / Cartoon Network védjegye.', TT.W / 2, TT.H - 14, { size: 12, align: 'center', color: '#8a80b8', stroke: false });
      if (TT.custom.count) D.text(ctx, `Saját textúrák betöltve: ${TT.custom.count}`, 12, TT.H - 14, { size: 12, color: '#7bff6b', stroke: false });
    },
  };

  TT.register('title', scene);
})(window.TT);
