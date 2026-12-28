'use strict';
// A Titánok Tornya belseje: bejárható nappali, Titánok, figuravitrin, tévé, kanapé.
(function (TT) {
  const U = TT.U;
  const D = TT.D;
  const FLOOR = { x0: 60, x1: 900, y0: 318, y1: 512 };
  const PET_K = 1.5; // a Toronyban a figurák másfélszer akkorák, mint a városban

  const QUIPS = {
    cyborg: [
      'BOOYAH! Új rekord a Teeny Titans játékban! …Várj, ez mi vagyunk.',
      'Tipp: a Tech figurák keményen ütnek a Misztikusokra. Mr. Mint csapata is tele van Tech-kel — Erővel törd át!',
      'Az AUTO gomb a harcban jól jön gyakorláshoz. De a tökéletes blokkot a gép nem csinálja olyan jól, mint te.',
      'Láttad a járőröző Menta-őröket? Gyakorlásnak tökéletesek. Ráadásul érmét is hoznak!',
      'Ha a Menü gombon piros felkiáltójel van, pörgess a Szerencsekeréken! Naponta egyszer ingyen. BOOYAH!',
      'Elakadtál? Nyomd meg az M-et: a térképen sárga csillag mutatja, hová kell menned.',
      'A Lámpás-gyűrű pajzsa a nagy ütéseket is elnyeli. Főellenfél ellen aranyat ér.',
      'A főellenfelek most már pizzát is esznek, ha bajban vannak. Tartsd meg a szuperedet a végére!',
    ],
    beastboy: [
      'Dude, a dupla figurák csillagot adnak! Öt csillag = szuper erős figura!',
      'Ha három azonos csapatú figurát viszel harcba, kapsz +12% bónuszt. Titánok ×3 a legjobb, naná.',
      'A pizzériában van egy pizzafogó játék. Én mindig nyerek. Mert megeszem a pizzát.',
      'Szerinted ha gorillává változom, a figurám is gorillává változik? …Megvan: van Gorilla Beast Boy figura!',
      'Dude, Krypto a legjobb! Vesd be egyszer harcban, és utána mindenhova követ. Még érmét is talál!',
      'A Gyűjteményben a „Mutat: Hiányzik” megmutatja, mi hiányzik még. Koppints rá, és megtudod, hol szerezheted meg!',
      'Ha legyőzöd Lex Luthort, kapsz egy kis pingvint cilinderben. Cilinderben, dude!',
      'A Gyűjteményben a „Nagy” gombbal körbeforgathatod a figurákat. Én mindig a táncomat nézem.',
    ],
    raven: [
      'Csend. Meditálok. …Jó, mondd gyorsan.',
      'A zöld kör a lényeg. Akkor blokkolj, amikor zöld. Nem korábban. Nem később.',
      'A pihenő figurák támadásai is töltődnek. Cserélj, mielőtt elfogy a HP.',
      'Mr. Mint szerint a figurák a dobozban a legszebbek. Szerintem ez szomorú. Ne mondd el senkinek, hogy ezt mondtam.',
      'Amíg tanulod a blokkolást, felvillan a MOST! felirat. Nem szégyen. Én is így kezdtem. …Nem igaz, de te igen.',
      'Túl hangosak vagyunk? A Beállításokban külön lehalkíthatod a beszédünket. Kérlek.',
      'A Blokk-edzés most pont ugyanúgy időzít, mint az igazi harc. Gyakorolj itt, mielőtt a kupán élesben kell.',
      'Ha nyersz, a kiskedvenced körbe-körbe ugrál. Ez… aranyos. Ezt sem mondtam.',
    ],
    starfire: [
      'Sütöttem nektek tamarani pudingot! Miért fut el mindenki?',
      'Silkie nagyon szereti a játékait. Ha elveszít egyet, segítünk megkeresni, igaz?',
      'A napi jutalom minden nap egyre nagyobb, ha egymás után gyűjtöd! Ez glorious!',
      'A vitrinben láthatod az összes figuránkat. Még nem teljes! Gyűjtsünk még!',
      'A Büfében új kellékek vannak: Krypto, a kutya, és egy zöld gyűrű! Miért nincs tamarani kellék?',
      'A Szerencsekerék néha figurát is ad! Az az igazi glorious főnyeremény!',
      'Krypto és a kis pingvin barátok lettek! A Menüben a Kiskedvenc gombbal választhatod ki, ki kísérjen.',
      'Ha a városban sárga nyilat látsz a képernyő szélén, arra menj! Az a következő kalandod iránya.',
    ],
  };

  const scene = {
    enter(p) {
      this.p = p;
      this.t = 0;
      this.pl = { x: 480, y: 500, dir: 'up', walk: 0, moving: false };
      this.joy = null;
      this.okCooldown = 0.4;
      this.npcs = [
        { who: 'cyborg', x: 170, y: 420, face: -1, pose: 'idle' },
        { who: 'beastboy', x: 470, y: 372, face: 1, pose: 'idle' },
        { who: 'raven', x: 690, y: 360, face: -1, float: true },
        { who: 'starfire', x: 830, y: 430, face: -1, pose: 'idle' },
        { who: 'silkie', x: 560, y: 470, face: -1 },
      ];
      this.spots = [
        { id: 'tv', x: 110, y: 380, label: 'Csapat' },
        { id: 'couch', x: 380, y: 360, label: 'Mentés' },
        { id: 'vitrin', x: 280, y: 330, label: 'Vitrin' },
        { id: 'door', x: 480, y: 516, label: 'Kijárat' },
        { id: 'train', x: 690, y: 478, label: 'Blokk-edzés' },
      ];
      TT.audio.music('tower');
    },

    exitTower() {
      TT.audio.sfx('door');
      TT.go('world', { pos: this.p.back, dir: 'down' });
    },

    interact(it) {
      if (it.npc) {
        const n = it.npc;
        if (n.who === 'silkie') {
          TT.ui.say([{ who: 'silkie', text: U.pick(['*boldog Silkie hangok*', '*Silkie hempereg*', '*Silkie rágcsál valamit… remélhetőleg nem egy figurát*']) }]);
          return;
        }
        TT.ui.say([{ who: n.who, text: U.pick(QUIPS[n.who]) }]);
        return;
      }
      switch (it.id) {
        case 'tv':
          TT.go('collection', { from: 'tower', back: this.p.back });
          break;
        case 'couch':
          TT.store.write();
          TT.audio.sfx('heal');
          TT.ui.toast('Kipihented magad. Játék elmentve!');
          this.okCooldown = 1.5;
          break;
        case 'vitrin':
          this.openVitrin();
          TT.audio.voice('robin', 'vitrin', 0.8);
          break;
        case 'door':
          this.exitTower();
          break;
        case 'train':
          TT.go('training', { back: this.p.back });
          break;
        default:
          break;
      }
    },

    openVitrin() {
      const own = TT.save.owned;
      const list = TT.FIG_LIST;
      let scroll = 0, drag = null;
      const cols = 9, cw = 96, chh = 112;
      const x0 = (TT.W - cols * cw) / 2, y0 = 92;
      TT.audio.sfx('select');
      TT.ui.push({
        update() {
          const I = TT.input;
          const rows = Math.ceil(list.length / cols);
          const max = Math.max(0, rows * chh - (TT.BOT - y0 - 20));
          if (I.hit('back') || I.hit('ok') || I.tapIn(TT.R - 74, TT.TOP + 10, 60, 60)) {
            TT.audio.sfx('back');
            this.close();
            return;
          }
          if (I.wheel) scroll += I.wheel * 0.6;
          if (I.act('down')) scroll += 8;
          if (I.act('up')) scroll -= 8;
          for (const t of I.taps) drag = { id: t.id, y: t.y, s: scroll };
          if (drag) {
            const pp = I.pointers.get(drag.id);
            if (!pp) drag = null;
            else scroll = drag.s - (pp.y - drag.y);
          }
          scroll = U.clamp(scroll, 0, max);
        },
        draw(ctx) {
          ctx.save();
          D.backdrop(ctx, '#5a3418', '#1e0f08');
          D.banner(ctx, `FIGURAVITRIN  ${Object.keys(own).length}/${list.length}`, TT.W / 2, TT.TOP + 40, { size: 32, color: '#c8782a' });
          D.button(ctx, TT.R - 70, TT.TOP + 14, 52, 52, '×', { color: '#e8354d', size: 32 });
          ctx.beginPath();
          ctx.rect(TT.L, y0 - 10, TT.VW, TT.BOT - y0 + 10);
          ctx.clip();
          list.forEach((f, i) => {
            const x = x0 + (i % cols) * cw, y = y0 + Math.floor(i / cols) * chh - scroll;
            if (y > TT.BOT || y + chh < y0 - 20) return;
            if (i % cols === 0) {
              ctx.fillStyle = '#b5763c';
              ctx.fillRect(TT.L, y + 88, TT.VW, 14);
              ctx.fillStyle = 'rgba(255,224,160,0.55)';
              ctx.fillRect(TT.L, y + 88, TT.VW, 2);
              ctx.fillStyle = '#6a3f1c';
              ctx.fillRect(TT.L, y + 102, TT.VW, 6);
            }
            const has = own[f.id];
            ctx.drawImage(TT.art.figureCanvas(f.id, 96, { silhouette: !has }), x, y, 96, 96);
            if (has) {
              D.text(ctx, f.short, x + 48, y + 98, { size: 11, align: 'center', lw: 2.5, maxWidth: 92, color: TT.RARITY[f.rarity].color });
            } else D.text(ctx, '?', x + 48, y + 50, { size: 26, align: 'center', color: '#8a6a4a' });
          });
          ctx.restore();
        },
      });
    },

    nearest() {
      const pl = this.pl;
      let best = null, bd = 70;
      for (const n of this.npcs) {
        const d = U.dist(pl.x, pl.y, n.x, n.y);
        if (d < bd) {
          bd = d;
          best = { npc: n, x: n.x, y: n.y - 70, label: 'Beszélj' };
        }
      }
      for (const s of this.spots) {
        const d = U.dist(pl.x, pl.y, s.x, s.y);
        if (d < bd) {
          bd = d;
          best = { id: s.id, x: s.x, y: s.y - 40, label: s.label };
        }
      }
      return best;
    },

    update(dt) {
      this.t += dt;
      const I = TT.input;
      const pl = this.pl;
      if (I.hit('back')) {
        this.exitTower();
        return;
      }
      // mozgás (billentyű + érintéses joystick)
      let mx = 0, my = 0;
      if (I.act('left')) mx -= 1;
      if (I.act('right')) mx += 1;
      if (I.act('up')) my -= 1;
      if (I.act('down')) my += 1;
      if (I.stick.x || I.stick.y) {
        mx = I.stick.x;
        my = I.stick.y;
      }
      const aBtn = { x: TT.R - 92, y: TT.BOT - 92, r: 52 };
      for (const tp of I.taps) {
        if (tp.x < TT.W * 0.5 && !this.joy) this.joy = { id: tp.id, ox: tp.x, oy: tp.y, x: tp.x, y: tp.y };
      }
      if (this.joy) {
        const ptr = I.pointers.get(this.joy.id);
        if (!ptr) this.joy = null;
        else {
          this.joy.x = ptr.x;
          this.joy.y = ptr.y;
          const dx = ptr.x - this.joy.ox, dy = ptr.y - this.joy.oy, d = Math.hypot(dx, dy);
          if (d > 8) {
            mx = dx / Math.max(d, 50);
            my = dy / Math.max(d, 50);
          }
        }
      }
      const mag = Math.hypot(mx, my);
      pl.moving = mag > 0.1 && !TT.ui.overlayActive();
      // a kiskedvenc a Toronyban is a nyomodban jár
      const pk = TT.petOf && TT.petOf(TT.save);
      if (!pk || !TT.art.has3d(TT.PETS[pk].id)) this.pet = null;
      else {
        if (!this.pet || this.pet.key !== pk) this.pet = { key: pk, x: pl.x + 30, y: pl.y - 30, dir: pl.dir, walk: 0, moving: false };
        TT.petStep(this.pet, pl, dt, PET_K);
      }
      if (pl.moving) {
        const sp = 170 * Math.min(1, mag);
        pl.x = U.clamp(pl.x + (mx / Math.max(1, mag)) * sp * dt, FLOOR.x0, FLOOR.x1);
        pl.y = U.clamp(pl.y + (my / Math.max(1, mag)) * sp * dt, FLOOR.y0, FLOOR.y1);
        if (Math.abs(mx) > Math.abs(my)) pl.dir = mx > 0 ? 'right' : 'left';
        else pl.dir = my > 0 ? 'down' : 'up';
        pl.walk += dt * 11;
        if (pl.y >= FLOOR.y1 - 1 && Math.abs(pl.x - 480) < 50 && my > 0.5) {
          this.exitTower();
          return;
        }
      }
      this.prompt = this.nearest();
      this.okCooldown -= dt;
      const aTap = I.tapIn(aBtn.x - aBtn.r, aBtn.y - aBtn.r, aBtn.r * 2, aBtn.r * 2);
      if (aTap && this.joy && this.joy.id === aTap.id) this.joy = null;
      if ((I.hit('ok') || aTap) && this.prompt && this.okCooldown <= 0) this.interact(this.prompt);
      // a Titánok a játékos felé fordulnak
      for (const n of this.npcs) if (U.dist(pl.x, pl.y, n.x, n.y) < 160) n.face = pl.x > n.x ? 1 : -1;
    },

    // 3D szoba: a szereplők képpont-helyeiből a színpad számol méterre
    stage3d() {
      if (!TT.g3 || !TT.g3.Interior || !TT.g3.enabled() || !this.pl) return null;
      if (!this.s3) {
        const S = this.s3 = new TT.g3.Interior('tower');
        S.onSync = () => this.sync3d(S);
        S.look.x = 0;
      }
      return this.s3.stage;
    },
    exit() {
      if (this.s3) this.s3.dispose();
      this.s3 = null;
    },
    sync3d(S) {
      const HD = TT.g3.HEAD, pl = this.pl;
      const list = this.npcs.map((n) => ({
        key: n.who, id: n.who, x: n.x, y: n.y, h: n.who === 'silkie' ? 0.95 : 1.62, head: n.face * 0.5 - (n.x - 480) * 0.0008, hop: n.float ? 0.28 + Math.sin(this.t * 2) * 0.1 : 0,
      }));
      list.push({ key: 'bot', id: 'mintguard', x: 720, y: 462, head: -0.5, paint: 'silver' });
      if (this.pet) {
        const q = this.pet;
        list.push({ key: 'pet', id: TT.PETS[q.key].id, x: q.x, y: q.y, h: 0.85, head: HD[q.dir], moving: q.moving, walk: q.walk });
      }
      list.push({ key: 'pl', id: 'robin', x: pl.x, y: pl.y, head: HD[pl.dir], moving: pl.moving, walk: pl.walk, paint: TT.paintOf('robin') });
      S.sync(list);
      S.focus = pl;
    },
    // a képpont-hely a képernyőn (feliratokhoz)
    onScreen(x, y, h) {
      const p = this.s3.project(x, y, h);
      return { x: U.clamp(p.x, TT.L + 60, TT.R - 60), y: Math.max(TT.TOP + 80, p.y) };
    },

    drawRoom(ctx) {
      // hátsó fal
      ctx.fillStyle = '#e8e4f4';
      ctx.fillRect(0, 0, TT.W, 300);
      // ablak a városra (napszak szerint)
      const dark = TT.scenes.world.darkness ? TT.scenes.world.darkness() : 0;
      const g = ctx.createLinearGradient(0, 30, 0, 250);
      g.addColorStop(0, U.mix('#ff9e7a', '#141040', dark));
      g.addColorStop(1, U.mix('#ffe2a8', '#3a2a7a', dark));
      ctx.fillStyle = g;
      ctx.fillRect(520, 30, 410, 220);
      const rnd = U.rng(42);
      for (let x = 524; x < 926;) {
        const w = 24 + rnd() * 36, h = 40 + rnd() * 110;
        ctx.fillStyle = U.mix('#7a5aa8', '#241a50', dark);
        ctx.fillRect(x, 250 - h, w, h);
        ctx.fillStyle = dark > 0.4 ? 'rgba(255,233,160,0.8)' : 'rgba(255,255,255,0.3)';
        for (let wy = 250 - h + 8; wy < 244; wy += 14) for (let wx = x + 5; wx < x + w - 6; wx += 10) if (rnd() < 0.5) ctx.fillRect(wx, wy, 4, 6);
        x += w + 3;
      }
      ctx.strokeStyle = '#c8c4dc';
      ctx.lineWidth = 8;
      ctx.strokeRect(520, 30, 410, 220);
      ctx.beginPath();
      for (let i = 1; i < 4; i++) {
        ctx.moveTo(520 + i * 102.5, 30);
        ctx.lineTo(520 + i * 102.5, 250);
      }
      ctx.stroke();
      // vitrin a falon
      ctx.fillStyle = '#7a4a2b';
      D.rr(ctx, 186, 40, 300, 220, 8);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#1d1433';
      ctx.stroke();
      ctx.fillStyle = '#f4ead8';
      ctx.fillRect(198, 52, 276, 196);
      const owned = TT.FIG_LIST.filter((f) => TT.save.owned[f.id]);
      for (let r = 0; r < 3; r++) {
        ctx.fillStyle = '#a07a50';
        ctx.fillRect(198, 112 + r * 64, 276, 8);
        for (let i = 0; i < 6; i++) {
          const f = owned[r * 6 + i];
          if (!f) continue;
          ctx.drawImage(TT.art.figureCanvas(f.id, 96), 202 + i * 45, 66 + r * 64, 48, 48);
        }
      }
      D.text(ctx, 'VITRIN', 336, 28, { size: 18, align: 'center', color: '#7a4a2b', stroke: false });
      // tévé
      ctx.fillStyle = '#1d1433';
      D.rr(ctx, 20, 120, 150, 96, 8);
      ctx.fill();
      const tg = ctx.createLinearGradient(28, 128, 162, 208);
      tg.addColorStop(0, '#3fa7ff');
      tg.addColorStop(1, '#c06bff');
      ctx.fillStyle = tg;
      ctx.fillRect(28, 128, 134, 80);
      D.text(ctx, 'TT3', 95, 168, { size: 26 + Math.sin(this.t * 3) * 2, align: 'center', color: '#ffd23f' });
      ctx.fillStyle = '#5a5470';
      ctx.fillRect(80, 216, 30, 14);
      // padló
      const fg = ctx.createLinearGradient(0, 290, 0, TT.H);
      fg.addColorStop(0, '#8a6ab8');
      fg.addColorStop(1, '#5a4a8a');
      ctx.fillStyle = fg;
      ctx.fillRect(0, 290, TT.W, TT.H - 290);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let i = 0; i < 12; i++) ctx.fillRect(i * 84, 290, 2, TT.H);
      ctx.fillStyle = '#1d1433';
      ctx.fillRect(0, 286, TT.W, 6);
      // szőnyeg
      ctx.beginPath();
      ctx.ellipse(470, 430, 230, 60, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ff9e7a';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#1d1433';
      ctx.stroke();
      // kanapé
      D.rr(ctx, 300, 300, 330, 70, 18);
      ctx.fillStyle = '#5a4aa0';
      ctx.fill();
      ctx.stroke();
      D.rr(ctx, 312, 330, 306, 40, 12);
      ctx.fillStyle = '#7a6ac8';
      ctx.fill();
      ctx.stroke();
      // konyhapult
      D.rr(ctx, 760, 300, 180, 70, 6);
      ctx.fillStyle = '#d8d4ee';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.arc(820, 298, 14, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      // ajtó (alul)
      ctx.fillStyle = '#2b1e5c';
      ctx.fillRect(420, TT.H - 14, 120, 14);
      D.text(ctx, '▼ KIJÁRAT', 480, TT.H - 22, { size: 13, align: 'center', color: '#ffd23f', lw: 3 });
    },

    draw(ctx) {
      if (this.s3) {
        this.drawHud(ctx);
        return;
      }
      this.drawRoom(ctx);
      const items = [];
      for (const n of this.npcs) {
        items.push({
          y: n.y, draw: () => {
            const fy = n.float ? n.y - 18 + Math.sin(this.t * 2) * 6 : n.y;
            ctx.save();
            ctx.globalAlpha = 0.25;
            ctx.beginPath();
            ctx.ellipse(n.x, n.y + 2, 18, 6, 0, 0, Math.PI * 2);
            ctx.fillStyle = '#000';
            ctx.fill();
            ctx.restore();
            TT.art.drawToy(ctx, TT.FIG[n.who], n.x, fy, 0.9, { facing: n.face, t: this.t + n.x });
          },
        });
      }
      items.push({
        y: 470, draw: () => {
          TT.art.drawFigure(ctx, TT.FIG.mintguard, 720, 470, 0.75, { facing: -1, paint: 'silver', t: this.t, rarity: 'common' });
          D.panel(ctx, 670, 486, 100, 22, { fill: '#2b1e5c', r: 6, lw: 2, shadow: false });
          D.text(ctx, 'EDZŐROBOT', 720, 497, { size: 12, align: 'center', color: '#ffd23f', lw: 2.5 });
        },
      });
      const pl = this.pl;
      const pet = this.pet;
      if (pet) items.push({ y: pet.y, draw: () => TT.drawPet(ctx, pet, pet.x, pet.y, PET_K) });
      items.push({
        y: pl.y, draw: () => {
          ctx.save();
          ctx.globalAlpha = 0.25;
          ctx.beginPath();
          ctx.ellipse(pl.x, pl.y + 2, 18, 6, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#000';
          ctx.fill();
          ctx.restore();
          TT.art.drawToy(ctx, TT.FIG.robin, pl.x, pl.y, 0.9, { dir: pl.dir, moving: pl.moving, walk: pl.walk, paint: TT.paintOf('robin'), live: true });
        },
      });
      items.sort((a, b) => a.y - b.y);
      for (const it of items) it.draw();
      this.drawHud(ctx);
    },

    drawHud(ctx) {
      D.banner(ctx, 'TITÁNOK TORNYA', TT.L + 150, TT.TOP + 34, { size: 25, color: '#2f7dff' });
      // interakció jelzés
      const p = this.prompt;
      const touch = TT.input.isTouch();
      if (p && !TT.ui.overlayActive()) {
        const q = this.s3 ? (p.npc ? this.onScreen(p.npc.x, p.npc.y, p.npc.who === 'silkie' ? 1.25 : 2.05) : this.onScreen(p.x, p.y + 40, p.id === 'door' ? -0.35 : 1.5)) : p;
        D.tag(ctx, p.label, q.x, q.y + Math.sin(TT.time * 6) * 2, { size: 17, key: touch ? null : 'E' });
      }
      if (touch) {
        D.roundButton(ctx, TT.R - 92, TT.BOT - 92, 50, '', { color: p ? 'red' : 'cream', icon: TT.promptIcon(p), alpha: p ? 1 : 0.55 });
        if (this.joy) TT.drawJoy(ctx, this.joy);
      }
    },
  };

  TT.register('tower', scene);
})(window.TT);
