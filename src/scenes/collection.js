'use strict';
// Gyűjtemény és csapatszerkesztő.
(function (TT) {
  const U = TT.U;
  const D = TT.D;
  const COLS = 5, CW = 96, CH = 104, GW = COLS * CW, GY = 190;
  // elrendezés: balra a rács, jobbra a 3D figura és az adatlapja (a szélesebb telefonon több hely jut neki)
  const lay = () => {
    const gx = TT.L + 18, dx = gx + GW + 20, dw = TT.R - 14 - dx, fw = U.clamp(dw * 0.46, 176, 300);
    return { gx, gh: TT.BOT - GY - 6, dx, dw, fw, tx: dx + fw + 8, tw: dw - fw - 14, fig: { x: dx, y: 66, w: fw, h: 236 } };
  };
  const inRect = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

  const scene = {
    enter(p) {
      this.p = p;
      this.t = 0;
      this.scroll = 0;
      this.slot = 0;
      this.filter = 'all';
      this.menu = new TT.ui.Menu();
      this.drag = null;
      const first = TT.save.team[0];
      this.sel = first;
      this.list = this.makeList();
      TT.audio.music('collection');
    },

    makeList() {
      const own = TT.save.owned;
      let l = TT.FIG_LIST.slice();
      if (this.filter === 'own') l = l.filter((f) => own[f.id]);
      if (this.filter === 'missing') l = l.filter((f) => !own[f.id]);
      const sort = TT.settings.collSort || 'base';
      const idx = new Map(TT.FIG_LIST.map((f, i) => [f.id, i]));
      const serIdx = new Map();
      TT.SERIES.forEach((ser, si) => ser.ids.forEach((id, k) => serIdx.set(id, si * 100 + k)));
      const serPos = (id) => (serIdx.has(id) ? serIdx.get(id) : 1e6);
      const by = {
        base: () => 0,
        lvl: (a, b) => (own[b.id] ? own[b.id].lvl : -1) - (own[a.id] ? own[a.id].lvl : -1),
        rarity: (a, b) => TT.RARITY[b.rarity].order - TT.RARITY[a.rarity].order,
        type: (a, b) => Object.keys(TT.TYPES).indexOf(a.type) - Object.keys(TT.TYPES).indexOf(b.type),
        team: (a, b) => Object.keys(TT.TEAM_NAMES).indexOf(a.team) - Object.keys(TT.TEAM_NAMES).indexOf(b.team),
        // sorozatonként egymás mellett, a sorozaton belül a felsorolás rendjében; a sorozaton kívüliek a végén
        series: (a, b) => serPos(a.id) - serPos(b.id),
      }[sort];
      l.sort((a, b) => by(a, b) || idx.get(a.id) - idx.get(b.id));
      return l.map((f) => f.id);
    },

    leave() {
      TT.audio.sfx('back');
      const p = this.p;
      if (p.from === 'dome') TT.go('dome', { venue: p.venue, back: p.back, sel: p.sel });
      else if (p.from === 'shop') TT.go('shop', { back: p.back });
      else if (p.from === 'tower') TT.go('tower', { back: p.back });
      else if (p.from === 'training') TT.go('tower', { back: p.back });
      else TT.go('world', { dir: 'down' });
    },

    setTeam(id) {
      const s = TT.save;
      if (!s.owned[id]) return;
      const cur = s.team.indexOf(id);
      if (cur >= 0 && cur !== this.slot) {
        // csere a két hely között
        s.team[cur] = s.team[this.slot];
      }
      s.team[this.slot] = id;
      TT.store.write();
      TT.audio.sfx('swap');
      // a TT2 karakterválasztó hangja: a Titán örül, hogy beválasztottad
      TT.audio.voice(id, 'pick', 0.8);
      this.slot = (this.slot + 1) % 3;
    },

    // A legerősebb csapat a meglévő figurákból: a 8 legerősebb közül minden hármast kipróbál,
    // a csapatbónusszal és a kombókkal együtt pontozva.
    bestTeam() {
      const s = TT.save;
      // a Csatakupolából nyitva a következő ellenfél típusaihoz is igazít (támadó előny / védekező hátrány)
      const foe = (this.p.foe || []).filter((id) => TT.FIG[id]);
      const avg = (fn) => foe.reduce((a, fid) => a + fn(TT.FIG[fid]), 0) / foe.length;
      const vsFoe = (id) => (foe.length ? avg((ff) => TT.matchMult(TT.FIG[id], ff)) / avg((ff) => TT.matchMult(ff, TT.FIG[id])) : 1);
      const score = (id) => TT.power(TT.FIG[id], s.owned[id].lvl) * (1 + TT.starsOf(id) * TT.STAR_BONUS) * vsFoe(id);
      const top = Object.keys(s.owned).filter((id) => TT.FIG[id]).sort((a, b) => score(b) - score(a)).slice(0, 8);
      if (top.length < 3) return null;
      let best = null, bestV = -1;
      for (let i = 0; i < top.length; i++) {
        for (let j = i + 1; j < top.length; j++) {
          for (let k = j + 1; k < top.length; k++) {
            const ids = [top[i], top[j], top[k]];
            const syn = TT.synergy(ids);
            const combos = [[0, 1], [0, 2], [1, 2]].filter(([a, b]) => TT.comboOf(ids[a], ids[b])).length;
            const v = ids.reduce((a, id) => a + score(id), 0) * (1 + (syn ? syn.bonus : 0) + combos * 0.03);
            if (v > bestV) { bestV = v; best = ids; }
          }
        }
      }
      return best;
    },

    autoTeam() {
      const best = this.bestTeam();
      const s = TT.save;
      if (!best) return;
      if (best.every((id) => s.team.includes(id))) {
        TT.ui.toast(this.p.foe ? 'Már a legjobb csapatod áll ki ellenük!' : 'Már a legerősebb csapatod áll ki!', { color: '#7bff6b' });
        TT.audio.sfx('select');
        return;
      }
      s.team = best;
      TT.store.write();
      TT.audio.sfx('swap');
      TT.ui.toast('Legerősebb csapat: ' + best.map((id) => TT.FIG[id].short).join(', '), { color: '#7bff6b' });
    },

    train(id) {
      const s = TT.save;
      const o = s.owned[id];
      if (!o || o.lvl >= TT.MAX_LVL) return;
      const cost = this.trainCost(id);
      if (s.coins < cost) {
        TT.ui.toast('Nincs elég érméd!', { color: '#ff8a80' });
        TT.audio.sfx('error');
        return;
      }
      s.coins -= cost;
      const ups = TT.addXp(id, 100);
      TT.store.write();
      TT.audio.sfx(ups ? 'levelup' : 'buy');
      TT.audio.voice(id, 'train', 0.8);
      if (ups) TT.checkAch();
      TT.fx.text(lay().dx + lay().fw / 2, 180, ups ? 'SZINTLÉPÉS!' : '+100 XP', { color: ups ? '#7bff6b' : '#c8b8f0', tsize: 26, layer: 1 });
    },
    trainCost(id) {
      const o = TT.save.owned[id];
      return 60 + (o ? o.lvl : 1) * 12;
    },

    buildButtons() {
      const s = TT.save, L = lay(), gx = L.gx, own = s.owned;
      const items = [], top = TT.TOP + 10;
      items.push({ id: 'back', x: gx, y: top, w: 112, h: 50, label: 'Vissza', color: '#6c5ce7', size: 20, sfx: 'back', onClick: () => this.leave() });
      // szűrő: mind → megvan → hiányzik (a gyűjtés befejezéséhez)
      const FILTERS = [['all', 'Mind'], ['own', 'Megvan'], ['missing', 'Hiányzik']];
      const fi = Math.max(0, FILTERS.findIndex((x) => x[0] === this.filter));
      items.push({
        id: 'filter', x: gx + 122, y: top, w: 132, h: 50, size: 18, label: FILTERS[fi][1], color: this.filter === 'all' ? '#4a3bb0' : '#ff5a2a',
        onClick: () => {
          this.filter = FILTERS[(fi + 1) % FILTERS.length][0];
          this.list = this.makeList();
          this.scroll = 0;
        },
      });
      const SORTS = [['base', 'Alap'], ['lvl', 'Szint'], ['rarity', 'Ritkaság'], ['type', 'Típus'], ['team', 'Csapat'], ['series', 'Sorozat']];
      const cur = SORTS.findIndex((x) => x[0] === (TT.settings.collSort || 'base'));
      items.push({
        id: 'sort', x: gx + 264, y: top, w: 212, h: 50, size: 17, label: 'Rend: ' + SORTS[cur][1], color: '#4a3bb0',
        onClick: () => {
          TT.settings.collSort = SORTS[(cur + 1) % SORTS.length][0];
          TT.store.writeSettings();
          this.list = this.makeList();
        },
      });
      // csapat helyek
      s.team.forEach((id, i) => {
        items.push({
          id: 'slot' + i, x: gx + i * 104, y: 72, w: 98, h: 104, silent: false,
          onClick: () => { this.slot = i; this.sel = id; },
          draw: (ctx, b, focus) => this.drawSlot(ctx, b, i, focus),
        });
      });
      items.push({ id: 'best', x: gx + 318, y: 72, w: 162, h: 48, size: 16, label: this.p.foe ? 'Legjobb ellenük' : 'Legerősebb', color: '#1fbf55', onClick: () => this.autoTeam() });
      items.push({ id: 'chart', x: gx + 314, y: 127, w: 162, h: 48, size: 16, label: 'Ki kit kontráz?', color: '#e0349a', onClick: () => TT.ui.counterChart() });
      // rács
      const focused = this.menu.items[this.menu.focus];
      const fromGrid = !!(focused && focused.id.startsWith('fig_'));
      this.list.forEach((id, k) => {
        const col = k % COLS, row = Math.floor(k / COLS);
        const x = gx + col * CW, y = GY + row * CH - this.scroll;
        const vis = y > GY - CH + 10 && y < GY + L.gh - 10;
        // billentyűvel/kontrollerrel a rácson belül a következő (még nem látható) sor is elérhető, odagörget
        const kb = TT.input.lastDevice === 'keyboard' || TT.input.lastDevice === 'pad';
        const nav = vis || (kb && fromGrid && y > GY - 2 * CH + 10 && y < GY + L.gh + CH - 10);
        items.push({
          id: 'fig_' + id, x, y, w: CW - 7, h: CH - 7, skip: !nav, hidden: !vis, silent: true,
          onClick: () => {
            if (this.sel === id && own[id]) this.setTeam(id);
            else TT.audio.sfx('move');
            this.sel = id;
          },
          draw: (ctx, b, focus) => this.drawCell(ctx, b, id, focus),
        });
      });
      // részletek gombjai
      const sel = this.sel;
      if (sel && own[sel]) {
        const inTeam = s.team.indexOf(sel), by = TT.BOT - 66, bw = (L.dw - 10) / 2;
        items.push({ id: 'add', x: L.dx, y: by, w: bw, h: 58, size: 20, label: inTeam >= 0 ? `${inTeam + 1}. helyen` : `Csapatba (${this.slot + 1}.)`, color: '#1fbf55', disabled: inTeam === this.slot, onClick: () => this.setTeam(sel) });
        const maxed = own[sel].lvl >= TT.MAX_LVL;
        items.push({ id: 'train', x: L.dx + bw + 10, y: by, w: bw, h: 58, size: 19, label: maxed ? 'Max szint' : `Edzés: ${this.trainCost(sel)} érme`, color: '#f09a10', disabled: maxed, onClick: () => this.train(sel) });
        const cw = (L.fw - 12) / 3, cy = 262;
        if (TT.art.has3d(sel)) items.push({ id: 'view', x: L.dx, y: cy, w: cw, h: 42, size: 15, label: 'Nagy', color: '#2f7dff', onClick: () => this.openViewer(sel) });
        items.push({ id: 'paint', x: L.dx + cw + 6, y: cy, w: cw, h: 42, size: 15, label: 'Festés', color: '#e0349a', onClick: () => TT.openPaintShop(sel) });
        const hasCustom = TT.custom.figures[sel];
        items.push({
          id: 'img', x: L.dx + (cw + 6) * 2, y: cy, w: cw, h: 42, size: 15, label: hasCustom ? 'Törlés' : 'Kép', color: '#6c5ce7',
          onClick: () => {
            if (hasCustom) TT.custom.remove('fig', sel).then(() => TT.ui.toast('Saját kép törölve'));
            else TT.custom.pickFor('fig', sel, (ok) => TT.ui.toast(ok ? 'Saját kép beállítva!' : 'Hibás kép', { color: ok ? '#7bff6b' : '#ff8a80' }));
          },
        });
      }
      this.menu.set(items);
    },

    update(dt) {
      this.t += dt;
      const I = TT.input;
      if (this.view) {
        this.updateViewer(dt);
        return;
      }
      if (I.hit('back')) {
        this.leave();
        return;
      }
      this.spin3d(dt);
      // görgetés
      const rows = Math.ceil(this.list.length / COLS);
      const L = lay(), GH = L.gh, maxScroll = Math.max(0, rows * CH - GH + 10);
      if (I.wheel) this.scroll += I.wheel * 0.6;
      for (const tp of I.taps) if (tp.x < L.gx + GW && tp.y > GY) this.drag = { id: tp.id, y: tp.y, s: this.scroll, moved: 0 };
      if (this.drag) {
        const ptr = I.pointers.get(this.drag.id);
        if (!ptr) this.drag = null;
        else {
          const dy = ptr.y - this.drag.y;
          this.drag.moved = Math.max(this.drag.moved, Math.abs(dy));
          if (this.drag.moved > 10) this.scroll = this.drag.s - dy;
        }
      }
      this.scroll = U.clamp(this.scroll, 0, maxScroll);
      this.buildButtons();
      // húzás közben ne válasszon
      if (this.drag && this.drag.moved > 10) I.consumeTaps();
      const before = this.menu.focus;
      this.menu.update();
      const f = this.menu.items[this.menu.focus];
      if (before !== this.menu.focus && f && f.id.startsWith('fig_') && (I.lastDevice === 'keyboard' || I.lastDevice === 'pad')) {
        this.sel = f.id.slice(4);
        // fókusz láthatóvá görgetése
        if (f.y < GY) this.scroll -= GY - f.y;
        if (f.y + f.h > GY + GH) this.scroll += f.y + f.h - GY - GH;
      }
    },

    drawSlot(ctx, b, i, focus) {
      const s = TT.save, id = s.team[i], f = TT.FIG[id], sel = this.slot === i;
      D.card(ctx, b.x, b.y, b.w, b.h - 6, { fill: TT.TYPES[f.type].color, sel: sel || focus, selColor: sel ? '#ffc91f' : '#ffffff', r: 11 });
      ctx.drawImage(TT.art.figureCanvas(id, 128, { pedestal: false }), b.x - 5, b.y - 10, 108, 108);
      D.badge(ctx, b.x + 13, b.y + 13, String(i + 1), { r: 11, color: sel ? 'gold' : 'cream' });
      D.rr(ctx, b.x + 8, b.y + b.h - 27, b.w - 16, 18, 6);
      ctx.fillStyle = D.INK;
      ctx.fill();
      D.text(ctx, 'Szint ' + (s.owned[id] ? s.owned[id].lvl : 1), b.x + b.w / 2, b.y + b.h - 17.5, { size: 13, align: 'center', stroke: false });
    },

    drawCell(ctx, b, id, focus) {
      if (b.y + b.h < GY - 4 || b.y > TT.BOT) return;
      const own = TT.save.owned[id], f = TT.FIG[id], sel = this.sel === id, R = TT.RARITY[f.rarity];
      const inTeam = TT.save.team.indexOf(id) >= 0;
      if (sel || focus) {
        D.rr(ctx, b.x - 5, b.y - 5, b.w + 10, b.h + 10, 14);
        ctx.fillStyle = sel ? '#ffc91f' : '#ffffff';
        ctx.fill();
      }
      D.rr(ctx, b.x - 2.5, b.y - 2.5, b.w + 5, b.h + 5, 12);
      ctx.fillStyle = D.INK;
      ctx.fill();
      D.rr(ctx, b.x, b.y, b.w, b.h, 10);
      ctx.fillStyle = own ? U.mix(R.color, '#ffffff', 0.28) : '#33285e';
      ctx.fill();
      ctx.save();
      ctx.clip();
      if (own) {
        // ritkaság-színű, kemény szélű sáv és névcsík
        ctx.fillStyle = R.ring;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y + b.h * 0.56);
        ctx.lineTo(b.x + b.w, b.y + b.h * 0.34);
        ctx.lineTo(b.x + b.w, b.y + b.h);
        ctx.lineTo(b.x, b.y + b.h);
        ctx.fill();
        ctx.fillStyle = D.INK;
        ctx.fillRect(b.x, b.y + b.h - 20, b.w, 20);
      }
      ctx.restore();
      ctx.drawImage(TT.art.figureCanvas(id, 96, { silhouette: !own, pedestal: false }), b.x, b.y - 6, b.w, b.w);
      if (own) {
        D.text(ctx, f.short, b.x + b.w / 2, b.y + b.h - 10, { size: 13, align: 'center', maxWidth: b.w - 8, stroke: false });
        D.text(ctx, String(own.lvl), b.x + 7, b.y + 13, { size: 17, color: '#ffd23f', lw: 4, display: true });
        const st = TT.starsOf(id);
        if (st > 0) D.text(ctx, '★' + st, b.x + b.w - 6, b.y + b.h - 29, { size: 13, align: 'right', color: '#ffd23f', lw: 3 });
        if (inTeam) {
          D.star(ctx, b.x + b.w - 13, b.y + 13, 11, 5, 5);
          ctx.fillStyle = '#ff5a2a';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        }
      } else D.text(ctx, '?', b.x + b.w / 2, b.y + 46, { size: 38, align: 'center', color: 'rgba(160,140,255,0.5)', stroke: false, display: true });
    },

    draw(ctx) {
      if (this.view) {
        this.drawViewer(ctx);
        return;
      }
      const s = TT.save, L = lay(), GH = L.gh;
      if (!this.s3) D.backdrop(ctx, '#3a2a9c', '#0f0930', { cx: L.dx + L.fw / 2, cy: 190 });
      // a bal oldali rács alatti sötét lap
      ctx.fillStyle = '#241a4e';
      ctx.fillRect(TT.L - 1, TT.TOP - 1, L.gx + GW + 11 - TT.L, TT.VH + 2);
      ctx.fillStyle = D.INK;
      ctx.fillRect(L.gx + GW + 10, TT.TOP - 1, 5, TT.VH + 2);
      
      TT.drawCoins(ctx, TT.R - 16, TT.TOP + 12);

      // rács kivágva
      ctx.save();
      ctx.beginPath();
      ctx.rect(TT.L, GY - 5, L.gx + GW + 10 - TT.L, GH + 14);
      ctx.clip();
      this.menu.items.forEach((b, i) => {
        if (b.id.startsWith('fig_')) b.draw(ctx, b, this.menu.showFocus() && i === this.menu.focus);
      });
      ctx.restore();
      // görgetősáv
      const total = Math.ceil(this.list.length / COLS) * CH;
      if (total > GH) {
        const sh = Math.max(30, (GH / total) * GH), sy = GY + (this.scroll / (total - GH + 10)) * (GH - sh);
        D.rr(ctx, L.gx + GW + 1, sy, 6, sh, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fill();
      }
      // csapatbónusz és kombók: vékony sáv a rács fölött
      const syn = TT.synergy(s.team), combos = [];
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
        const n = TT.comboOf(s.team[i], s.team[j]);
        if (n) combos.push(n);
      }
      this.drawDetail(ctx, L, syn, combos);
      this.menu.items.forEach((b, i) => {
        if (b.id.startsWith('fig_')) return;
        const focus = this.menu.showFocus() && i === this.menu.focus;
        if (b.draw) b.draw(ctx, b, focus);
        else D.button(ctx, b.x, b.y, b.w, b.h, b.label, { color: b.color, disabled: b.disabled, focus, size: b.size });
      });
      TT.fx.draw(ctx, 1);
    },

    // Nagy nézegető: a TT2-es 3D figura teljes képernyőn, ujjal forgatható, és bemutatja a mozdulatait
    openViewer(id) {
      const f = TT.FIG[id];
      this.view = { id, yaw: this.yaw == null ? 0.3 : this.yaw, act: null, at: 0, slot: 0, drag: {} };
      this.vmenu = new TT.ui.Menu();
      const acts = [
        { id: 'atk', label: 'Támadás', color: '#ff6b35' },
        { id: 'sup', label: 'Szuper', color: '#9d4edd' },
        { id: 'dance', label: 'Tánc', color: '#ff4fa3' },
        { id: 'hurt', label: 'Sérülés', color: '#e84545' },
        { id: 'ko', label: 'Kiesés', color: '#6c5ce7' },
        { id: 'close', label: 'Bezár', color: '#3a3a52' },
      ];
      const bw = 146, gap = 10, x0 = (TT.W - acts.length * bw - (acts.length - 1) * gap) / 2;
      this.vmenu.set(acts.map((a, i) => ({
        id: a.id, x: x0 + i * (bw + gap), y: TT.BOT - 74, w: bw, h: 60, size: 21, label: a.label, color: a.color,
        onClick: () => (a.id === 'close' ? this.closeViewer() : this.viewAct(a.id, f)),
      })));
      TT.audio.sfx('select');
    },

    closeViewer() {
      this.yaw = this.view.yaw;
      this.view = null;
      TT.input.consumeTaps();
    },

    viewAct(kind, f) {
      const v = this.view;
      const DUR = { atk: 1.3, sup: 1.8, dance: 2.6, hurt: 0.7, ko: 1.8 };
      v.act = kind;
      v.at = 0;
      v.dur = DUR[kind];
      if (kind === 'atk') {
        v.cur = v.slot;
        const mv = TT.figMove(f, v.slot % f.moves.length);
        v.slot = (v.slot + 1) % f.moves.length;
        if (!TT.audio.move(mv)) TT.audio.sfx('whoosh');
        TT.audio.voice(f.id, 'attack', 0.6);
      } else if (kind === 'sup') {
        if (!TT.audio.move(TT.MOVES[f.sup])) TT.audio.sfx('super');
        TT.audio.voice(f.id, 'attack', 1);
      } else if (kind === 'dance') TT.audio.voice(f.id, 'dance', 1);
      else if (kind === 'hurt') {
        TT.audio.sfx('hit');
        TT.audio.voice(f.id, 'hurt', 1);
      } else if (kind === 'ko') {
        TT.audio.sfx('ko');
        TT.audio.voice(f.id, 'ko', 1);
      }
    },

    updateViewer(dt) {
      const I = TT.input;
      const v = this.view;
      if (I.hit('back')) {
        TT.audio.sfx('back');
        this.closeViewer();
        return;
      }
      this.vmenu.update();
      if (!this.view) return;
      // húzással forgatás (a gombsoron kívül)
      let held = false;
      for (const p of I.pointers.values()) {
        if (p.sy > TT.BOT - 84) continue;
        held = true;
        const last = v.drag[p.id];
        if (last != null) v.yaw += (p.x - last) * 0.02;
        v.drag[p.id] = p.x;
      }
      for (const r of I.releases) delete v.drag[r.id];
      if (v.act) {
        v.at += dt;
        if (v.at >= v.dur) v.act = null;
      }
      if (!held && !v.act) v.yaw += dt * 0.35;
    },

    viewAnim() {
      const v = this.view;
      let anim3d = { name: 'idle', t: TT.time };
      if (v.act === 'atk') anim3d = { name: 'ability', slot: v.cur, p: v.at / v.dur };
      else if (v.act === 'sup') anim3d = { name: 'ability', slot: 'super', p: v.at / v.dur };
      else if (v.act === 'dance') anim3d = { name: 'cheer', t: v.at };
      else if (v.act === 'hurt') anim3d = { name: 'hurt', t: v.at };
      else if (v.act === 'ko') anim3d = { name: 'ko', t: v.at };
      return anim3d;
    },

    drawViewer(ctx) {
      const v = this.view;
      const f = TT.FIG[v.id];
      const R = TT.RARITY[f.rarity];
      if (!this.s3) D.backdrop(ctx, U.shade(R.ring, -0.2), '#120a2c');
      const anim3d = this.viewAnim();
      if (!this.s3) TT.art.drawFigure(ctx, f, TT.W / 2, 440, 2.7, { t: TT.time, paint: TT.paintOf(v.id), yaw3d: v.yaw, anim3d, pedestal: true });
      D.banner(ctx, f.name, TT.W / 2, TT.TOP + 40, { size: 38, color: R.ring });
      D.rarityStars(ctx, f.rarity, TT.W / 2, TT.TOP + 82, 20, 'center');
      if (v.act === 'atk' || v.act === 'sup') {
        const mv = v.act === 'sup' ? TT.MOVES[f.sup] : TT.figMove(f, v.cur % f.moves.length);
        D.text(ctx, mv.name, TT.W / 2, TT.TOP + 114, { size: 26, display: true, align: 'center', color: v.act === 'sup' ? '#ffd23f' : '#ffffff' });
      } else D.text(ctx, 'Húzd ujjal a forgatáshoz', TT.W / 2, TT.TOP + 112, { size: 16, align: 'center', color: '#c8b8f0', stroke: false });
      this.vmenu.draw(ctx);
    },

    // 3D figura az adatlapon: lassan forog, húzással körbe forgatható, koppintásra táncol
    spin3d(dt) {
      const I = TT.input;
      const F = lay().fig, ax = F.x, ay = F.y, aw = F.w, ah = F.h - 42;
      this.yaw = this.yaw == null ? 0.3 : this.yaw;
      this.dance = Math.max(0, (this.dance || 0) - dt);
      this.spinDrag = this.spinDrag || {};
      let held = false;
      for (const p of I.pointers.values()) {
        if (p.sx < ax || p.sx > ax + aw || p.sy < ay || p.sy > ay + ah) continue;
        held = true;
        const last = this.spinDrag[p.id];
        if (last != null) this.yaw += (p.x - last) * 0.03;
        this.spinDrag[p.id] = p.x;
      }
      for (const r of I.releases) {
        delete this.spinDrag[r.id];
        if (r.sx >= ax && r.sx <= ax + aw && r.sy >= ay && r.sy <= ay + ah && Math.hypot(r.x - r.sx, r.y - r.sy) < 8 && TT.model3d && TT.model3d.has(this.sel)) {
          this.dance = 2.6;
          TT.audio.sfx('select');
          TT.audio.voice(this.sel, 'dance', 1);
        }
      }
      if (!held) this.yaw += dt * 0.5;
    },

    drawDetail(ctx, L, syn, combos) {
      const id = this.sel;
      if (!id) return;
      const f = TT.FIG[id], own = TT.save.owned[id], R = TT.RARITY[f.rarity];
      const { dx: x, dw: w, tx, tw } = L, y = 66;
      if (!this.s3) {
        if (own) TT.art.drawFigure(ctx, f, x + L.fw / 2, y + 180, 1.2, { t: TT.time, paint: TT.paintOf(id), yaw3d: this.yaw, anim3d: this.dance > 0 ? { name: 'cheer', t: 2.6 - this.dance } : null });
        else ctx.drawImage(TT.art.figureCanvas(id, 160, { silhouette: true, pedestal: false }), x + L.fw / 2 - 90, y + 6, 180, 180);
      }
      // adatlap: krémszínű papír a figura mellett
      D.card(ctx, tx - 8, y, tw + 8, own ? 236 : 104, { fill: '#2b1f5c', r: 13 });
      D.tag(ctx, `${Object.keys(TT.save.owned).length} / ${TT.FIG_LIST.length} figura`, TT.R - 250, TT.TOP + 30, { size: 15 });
      // név és típus
      let size = 28;
      const nm = own ? f.name : '???';
      while (size > 16 && D.measure(ctx, nm, size) * 1.08 > tw - 14) size--;
      D.text(ctx, nm, tx + 4, y + 22, { size, display: true, stroke: false, maxWidth: tw - 14 });
      D.rarityStars(ctx, f.rarity, tx + 4 + 9, y + 46, 17);
      D.text(ctx, R.name, tx + 4 + 12 + R.stars * 18, y + 47, { size: 15, color: R.color, lw: 3 });
      D.typeIcon(ctx, f.type, tx + 4 + 11, y + 70, 11);
      D.text(ctx, TT.TYPES[f.type].name + (TT.TEAM_NAMES[f.team] ? ' · ' + TT.TEAM_NAMES[f.team] : ''), tx + 4 + 28, y + 71, { size: 15, color: '#f0eaff', lw: 3, maxWidth: tw - 30 });
      const beats = TT.TYPES[f.type].beats, rb = TT.RARITY[R.beats];
      const head = 'Erős: ' + TT.TYPES[beats].name + ' és ';
      D.text(ctx, head, tx + 4, y + 92, { size: 13, color: TT.TYPES[beats].color, lw: 3 });
      D.text(ctx, rb.name + ' ellen', tx + 4 + D.measure(ctx, head, 13), y + 92, { size: 13, color: rb.color, lw: 3 });
      const ser = f.series && TT.SERIES.find((x2) => x2.id === f.series);
      if (ser) {
        const have = ser.ids.filter((sid) => TT.save.owned[sid]).length;
        D.tag(ctx, ser.short + ' ' + have + '/' + ser.ids.length, x + L.fw / 2, y + 12, { size: 13, color: have === ser.ids.length ? '#7bff6b' : '#ff9ecd' });
      }
      if (!own) {
        D.panel(ctx, x, 312, w, 120, { fill: '#2b1f70', lw: 3 });
        D.wrap(ctx, 'Még nincs meg ez a figura. Hol szerezhető: ' + TT.figSource(id), w - 40, 17).slice(0, 4).forEach((l, i) => D.text(ctx, l, x + 22, 338 + i * 24, { size: 17, color: '#ece6ff', stroke: false }));
        return;
      }
      const lvl = own.lvl, stars = TT.starsOf(id), st = TT.statsFor(f, lvl, stars);
      D.text(ctx, 'Szint ' + lvl, tx + 4, y + 116, { size: 22, color: '#ffd23f', display: true });
      for (let i = 0; i < TT.MAX_STARS; i++) {
        D.star(ctx, tx + tw - 18 - (TT.MAX_STARS - 1 - i) * 17, y + 113, 8, 3.6, 5);
        ctx.fillStyle = i < stars ? '#ffd23f' : 'rgba(255,255,255,0.2)';
        ctx.fill();
      }
      if (lvl < TT.MAX_LVL) {
        D.bar(ctx, tx + 5, y + 128, tw - 18, 14, own.xp / TT.xpToNext(lvl), { color: '#c06bff' });
        D.text(ctx, own.xp + ' / ' + TT.xpToNext(lvl) + ' XP', tx + 4 + tw / 2, y + 135.5, { size: 11, align: 'center', lw: 2.5 });
      }
      // értékek sávokkal
      const stats = [['Élet', st.hp, '#4cd964', 1600], ['Támadás', Math.round(st.atk * st.lf * 10), '#ff6b35', 420], ['Védelem', Math.round(st.def * st.lf * 10), '#3fa7ff', 420], ['Gyorsaság', f.spd * 10, '#ffd23f', 100]];
      stats.forEach(([n, v, c, m], i) => {
        const sy = y + 158 + i * 20;
        D.text(ctx, n, tx + 4, sy, { size: 13, color: '#e0d8ff', stroke: false });
        D.bar(ctx, tx + 4 + 74, sy - 5, tw - 78 - 52, 9, U.clamp(v / m, 0.05, 1), { color: c });
        D.text(ctx, String(v), tx + tw - 9, sy, { size: 14, align: 'right', lw: 3 });
      });
      // támadások: két oszlopban
      const moves = f.moves.map((m, i) => TT.figMove(f, i)).concat([TT.MOVES[f.sup]]);
      const y0 = 312, bot = TT.BOT - 74, info = 38, mh = Math.min(56, (bot - y0 - info - 6) / 2), mw = (w - 8) / 2;
      moves.forEach((m, i) => {
        const mx = x + (i % 2) * (mw + 8), my = y0 + Math.floor(i / 2) * (mh + 6), sup = i === 3;
        D.card(ctx, mx, my, mw, mh - 5, { fill: sup ? '#ffc91f' : '#fff3da', r: 9, lip: 4, line: 3 });
        D.text(ctx, (sup ? '★ ' : '') + m.name, mx + 14, my + 15, { size: 16, color: m.charged && !sup ? '#b8380a' : D.INK, stroke: false, maxWidth: mw - (sup ? 26 : 64) });
        if (!sup) D.text(ctx, m.charge + ' mp', mx + mw - 12, my + 15, { size: 13, align: 'right', color: '#7a6a96', stroke: false });
        D.wrap(ctx, m.desc || '', mw - 26, 12).slice(0, mh > 50 ? 2 : 1).forEach((l, k) => D.text(ctx, l, mx + 14, my + 31 + k * 14, { size: 12, color: '#5a4a78', stroke: false }));
      });
      // passzív és csapatbónusz
      const pas = TT.PASSIVES[TT.passiveOf(f)], py = y0 + 2 * (mh + 6) + 9;
      D.text(ctx, pas.name + ': ' + pas.desc, x + 4, py, { size: 13, color: '#ffe066', lw: 3, maxWidth: w - 8 });
      const bon = [syn ? `${TT.TEAM_NAMES[syn.team]} ×${syn.n}: +${Math.round(syn.bonus * 100)}%` : '', combos.length ? 'Kombó: ' + combos.join(', ') : ''].filter(Boolean).join('  ·  ');
      D.text(ctx, bon ? 'Csapatod — ' + bon : 'Tipp: azonos csapatból válogatva bónusz jár!', x + 4, py + 19, { size: 13, color: bon ? '#7bffb0' : '#b8acec', lw: 3, maxWidth: w - 8 });
    },
  };

  // 3D figura az adatlapon, a nézegetőben pedig középen, nagyban
  scene.stage3d = function () {
    const G = TT.g3;
    if (!G || !G.showcase || !G.enabled() || !this.sel) {
      this.s3 = null;
      return null;
    }
    const V = this.s3 = G.showcase(), v = this.view, L = lay(), id = v ? v.id : this.sel, f = TT.FIG[id], R = TT.RARITY[f.rarity], own = TT.save.owned[id];
    const o = { id, paint: own ? TT.paintOf(id) : null, color: R.color, dark: U.shade(R.color, -0.82), rays: 14, silhouette: !own };
    if (v) Object.assign(o, { px: 210, maxH: 320, cx: TT.W / 2, cy: TT.BOT - 128, yaw: v.yaw, anim: this.viewAnim(), dust: 14, pop: false });
    else Object.assign(o, { px: 118, maxH: 172, cx: L.dx + L.fw / 2, cy: 244, yaw: this.yaw, anim: this.dance > 0 ? { name: 'cheer' } : { name: 'idle' } });
    V.set(o);
    if (v && v.act === 'sup' && v.at < 0.05) {
      G.punch(1.2);
      V.vfx.pillar(0, 0, 0, R.color, 1.2, 8, { life: 1.2, a: 0.35 });
      V.vfx.wave(0, 0.05, 0, '#ffffff', 4.5, { life: 0.7 });
    }
    return V.stage;
  };

  TT.register('collection', scene);
})(window.TT);
