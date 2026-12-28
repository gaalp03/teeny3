'use strict';
// Titán-kvíz: Control Freak kvízműsora a Képregényboltban. A kérdések a játék saját adataiból készülnek.
(function (TT) {
  const U = TT.U;
  const D = TT.D;
  const COUNT = 8;
  const TIME = 12;
  const DAILY_PAID = 3;
  const BW = 330, BH = 58, BGAP = 14;
  const BX = (TT.W - (BW * 2 + BGAP)) / 2, BY = 362;

  function today() {
    const d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  // 4 válaszlehetőség: a helyes + 3 különböző rossz, összekeverve
  function options(right, wrongPool) {
    const wrong = U.shuffle(wrongPool.filter((w) => w !== right)).filter((w, i, a) => a.indexOf(w) === i).slice(0, 3);
    const opts = U.shuffle([right].concat(wrong));
    return { opts, answer: opts.indexOf(right) };
  }

  // Sziluettek összehasonlítása: a két körvonal eltérő pixeleinek aránya az együttes területhez
  const SIL = 64, SIL_MIN = 0.08;
  const masks = {};
  function mask(id) {
    if (masks[id]) return masks[id];
    const m = new Uint8Array(SIL * SIL);
    try {
      const d = TT.art.figureCanvas(id, SIL, { pedestal: false, silhouette: true, paint: null }).getContext('2d').getImageData(0, 0, SIL, SIL).data;
      for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 128 ? 1 : 0;
    } catch (e) {
      m.fill(2); // nem olvasható kép: mindenki „különbözőnek” számít
    }
    masks[id] = m;
    return m;
  }
  function silDiff(a, b) {
    const x = mask(a), y = mask(b);
    if (x[0] === 2 || y[0] === 2) return 1;
    let diff = 0, union = 0;
    for (let i = 0; i < x.length; i++) {
      if (x[i] !== y[i]) diff++;
      if (x[i] || y[i]) union++;
    }
    return union ? diff / union : 0;
  }

  const article = (w) => (/^[aáeéiíoóöőuúüű]/i.test(w) ? 'az' : 'a');

  // Kérdéstípusok: mindegyik egy kérdést ad vissza, vagy null-t, ha épp nem tud jót csinálni
  const figs = () => TT.FIG_LIST.filter((f) => f.look);
  const names = (list) => list.map((f) => f.name);
  const GEN = {
    who() {
      const f = U.pick(figs());
      // a rossz válaszok közt ne legyen a változata, se szinte ugyanolyan körvonalú figura
      const same = figs().filter((x) => x.id !== f.id && TT.baseOf(x.id) !== TT.baseOf(f.id) && silDiff(f.id, x.id) > SIL_MIN);
      return Object.assign({ text: 'Ki ez a figura?', fig: f.id, sil: true }, options(f.name, names(U.shuffle(same))));
    },
    type() {
      const f = U.pick(figs());
      return Object.assign({ text: `Milyen típusú ${f.name}?`, fig: f.id }, options(TT.TYPES[f.type].name, Object.values(TT.TYPES).map((t) => t.name)));
    },
    rarity() {
      const f = U.pick(figs());
      return Object.assign({ text: `Milyen ritka ${f.name}?`, fig: f.id }, options(TT.RARITY[f.rarity].name, Object.values(TT.RARITY).map((r) => r.name)));
    },
    beats() {
      const k = U.pick(Object.keys(TT.TYPES));
      const t = TT.TYPES[k];
      return Object.assign({ text: `Melyik típust győzi le ${article(t.name)} ${t.name} típus?` }, options(TT.TYPES[t.beats].name, Object.values(TT.TYPES).map((x) => x.name)));
    },
    sup() {
      const f = U.pick(figs());
      const m = TT.MOVES[f.sup];
      // több figura is használhatja ugyanazt a szupert: a rossz válaszok közt ne legyen ilyen
      const others = figs().filter((x) => x.sup !== f.sup);
      return Object.assign({ text: `Kinek a szuper támadása: „${m.name}”?` }, options(f.name, names(U.shuffle(others))));
    },
    passive() {
      const f = U.pick(figs());
      const p = TT.passiveOf(f);
      return Object.assign({ text: `Mi ${f.name} passzív képessége?`, fig: f.id }, options(TT.PASSIVES[p].name, Object.values(TT.PASSIVES).map((x) => x.name)));
    },
    combo() {
      const c = U.pick(TT.COMBOS);
      const a = TT.FIG[c[0]], b = TT.FIG[c[1]];
      if (!a || !b) return null;
      const partners = new Set(TT.COMBOS.filter((k) => k[0] === c[0] || k[1] === c[0]).map((k) => (k[0] === c[0] ? k[1] : k[0])));
      // a társ változatai is kombót adnának, és a saját változatai is félrevezetők lennének
      const wrong = figs().filter((x) => TT.baseOf(x.id) !== TT.baseOf(a.id) && !partners.has(TT.baseOf(x.id)) && !partners.has(x.id));
      return Object.assign({ text: `Kivel alkot barátság-kombót ${a.name}? („${c[2]}”)`, fig: a.id }, options(b.name, names(U.shuffle(wrong))));
    },
    strongest() {
      const four = U.shuffle(figs().filter((f) => !f.noBox)).slice(0, 4);
      const key = U.pick(['hp', 'atk', 'spd']);
      // 1. szinten, csillagok nélkül, a ritkasággal együtt (a Gyűjtemény egy 1. szintű figuránál ugyanezt mutatja)
      const val = (f) => Math.round(TT.statsFor(f, 1)[key] * 10);
      const top = four.slice().sort((x, y) => val(y) - val(x));
      if (val(top[0]) === val(top[1])) return null;
      const opts = four.map((f) => f.name);
      const text = {
        hp: 'Melyik figurának van a legtöbb életereje (HP) 1. szinten?',
        atk: 'Melyik figurának a legnagyobb a támadóereje 1. szinten?',
        spd: 'Melyik figura a leggyorsabb?',
      }[key];
      return { text, opts, answer: opts.indexOf(top[0].name) };
    },
  };
  const ORDER = ['who', 'type', 'sup', 'beats', 'who', 'rarity', 'combo', 'passive', 'strongest', 'who'];

  function makeQuestions() {
    const out = [];
    const used = new Set();
    let guard = 0;
    // két „Ki ez?” kérdés mindig lesz, a többi vegyes
    const kinds = ['who', 'who'].concat(U.shuffle(ORDER.filter((k) => k !== 'who')));
    while (out.length < COUNT && guard++ < 200) {
      const kind = kinds[out.length % kinds.length] || U.pick(ORDER);
      const q = GEN[kind]();
      if (!q || q.opts.length < 4 || q.answer < 0) continue;
      const sig = q.text + '|' + (q.fig || '');
      if (used.has(sig)) continue;
      used.add(sig);
      q.kind = kind;
      out.push(q);
    }
    return U.shuffle(out);
  }

  const scene = {
    enter(p) {
      this.p = p;
      this.t = 0;
      this.state = 'count';
      this.qs = makeQuestions();
      this.i = 0;
      this.right = 0;
      this.answered = 0;
      this.streak = 0;
      this.bestStreak = 0;
      this.score = 0;
      this.picked = -1;
      this.left = TIME;
      this.host = 'Üdv a Titán-kvízben! Én vagyok Control Freak, a műsorvezető. Lássuk, mennyire ismered a figurákat!';
      this.menu = new TT.ui.Menu();
      TT.audio.music('comics');
    },

    setAnswers() {
      const q = this.qs[this.i];
      this.menu = new TT.ui.Menu();
      this.menu.set(q.opts.map((label, k) => ({
        id: 'a' + k, x: BX + (k % 2) * (BW + BGAP), y: BY + Math.floor(k / 2) * (BH + BGAP), w: BW, h: BH, silent: true,
        draw: (ctx, b, focus, pressed) => this.drawAnswer(ctx, b, k, label, focus, pressed),
        onClick: () => this.answer(k),
      })));
    },

    ask() {
      this.state = 'ask';
      this.t = 0;
      this.left = TIME;
      this.picked = -1;
      this.setAnswers();
      TT.audio.sfx('whoosh');
    },

    answer(k) {
      if (this.state !== 'ask') return;
      const q = this.qs[this.i];
      this.picked = k;
      this.answered++;
      this.state = 'reveal';
      this.t = 0;
      if (k === q.answer) {
        this.right++;
        this.streak++;
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = 100 + Math.ceil(this.left) * 10 + (this.streak >= 3 ? 50 : 0);
        this.score += pts;
        TT.audio.sfx('found');
        const b = this.menu.items[k];
        TT.fx.text(b.x + b.w / 2, b.y - 6, '+' + pts, { color: '#7bff6b', tsize: 22 });
        TT.fx.burst(b.x + b.w / 2, b.y + b.h / 2, 12, { colors: ['#7bff6b', '#ffd23f', '#ffffff'], shape: 'star', speed: 200, size: 5, life: 0.5 });
        this.host = U.pick(['Helyes! Ezt a figurák nagykönyve is így írja!', 'Pontosan! A közönség tombol!', 'Telitalálat! Ez igazi rajongói tudás!', 'Így van! Még a távirányítóm is tapsol!'])
          + (this.streak >= 3 ? ` ${this.streak} jó válasz egymás után!` : '');
      } else {
        this.streak = 0;
        TT.audio.sfx('error');
        this.host = k < 0
          ? `Lejárt az idő! A helyes válasz: ${q.opts[q.answer]}.`
          : U.pick(['Áááá, nem talált!', 'Ó, ez nem nyert!', 'Hibás válasz, kedves néző!']) + ` A helyes: ${q.opts[q.answer]}.`;
      }
    },

    next() {
      this.i++;
      if (this.i >= this.qs.length) this.finish();
      else this.ask();
    },

    finish() {
      if (this.state === 'end') return;
      const s = TT.save;
      s.quizDay = s.quizDay && s.quizDay.date === today() ? s.quizDay : { date: today(), plays: 0 };
      // válasz nélküli kilépés nem számít játéknak
      if (this.answered > 0) {
        s.quizDay.plays++;
        s.stats.quizGames = (s.stats.quizGames || 0) + 1;
      }
      const paid = s.quizDay.plays <= DAILY_PAID;
      const full = this.right * 20 + (this.right >= COUNT ? 100 : 0);
      const coins = paid ? full : Math.min(30, Math.round(full / 5));
      s.coins += coins;
      const best = s.flags.quizBest || 0;
      this.newBest = this.answered > 0 && this.right > best;
      if (this.newBest) s.flags.quizBest = this.right;
      TT.store.write();
      TT.checkAch();
      this.result = { coins, paid, left: Math.max(0, DAILY_PAID - s.quizDay.plays) };
      this.state = 'end';
      this.t = 0;
      this.host = this.right >= COUNT ? 'HIBÁTLAN! Te vagy a Titán-kvíz bajnoka!' : this.right >= 5 ? 'Szép teljesítmény! Gyere vissza holnap is!' : 'Gyakorolj még! A Gyűjteményben minden adat ott van.';
      TT.audio.sfx(this.right >= 5 ? 'levelup' : 'coin');
      this.menu = new TT.ui.Menu();
      this.menu.set([
        { id: 'again', x: TT.W / 2 - 230, y: 410, w: 220, h: 56, label: 'Újra', color: '#ff6b35', onClick: () => TT.go('quiz', this.p) },
        { id: 'back', x: TT.W / 2 + 10, y: 410, w: 220, h: 56, label: 'Vissza', color: '#6c5ce7', onClick: () => TT.go('world', { pos: this.p.back, dir: 'down' }) },
      ]);
    },

    update(dt) {
      this.t += dt;
      const I = TT.input;
      if (this.state === 'count') {
        if (this.t > 2.6 || (this.t > 0.6 && I.hit('ok'))) this.ask();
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
      if (this.state === 'reveal') {
        if (this.t > 2.2 || (this.t > 0.5 && I.hit('ok'))) this.next();
        return;
      }
      this.left = Math.max(0, TIME - this.t);
      this.menu.update();
      if (this.state === 'ask' && this.left <= 0) this.answer(-1);
    },

    drawAnswer(ctx, b, k, label, focus, pressed) {
      const q = this.qs[this.i], rev = this.state === 'reveal';
      let color = ['#ff5a2a', '#2f7dff', '#12a86a', '#a83cf0'][k];
      if (rev) color = k === q.answer ? '#1fbf55' : k === this.picked ? '#e8203a' : '#4a4468';
      const e = U.ease.outBack(U.clamp((this.t - k * 0.07) / 0.3, 0, 1));
      const x = b.x + (rev ? 0 : (1 - e) * (k % 2 ? 300 : -300));
      ctx.save();
      if (!rev) ctx.globalAlpha = U.clamp(e, 0, 1);
      D.button(ctx, x, b.y, b.w, b.h, '', { color, focus: focus && this.state === 'ask', pressed });
      D.skew(ctx, x + 12, b.y + b.h / 2 - 17, 38, 34, 8, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      D.text(ctx, 'ABCD'[k], x + 31, b.y + b.h / 2 + 1, { size: 25, align: 'center', color, stroke: false, display: true });
      let size = 21;
      while (size > 13 && D.measure(ctx, label, size) > b.w - 100) size--;
      D.text(ctx, label, x + 62, b.y + b.h / 2 + 1, { size, maxWidth: b.w - 96 });
      if (rev && k === q.answer) D.text(ctx, '✔', x + b.w - 26, b.y + b.h / 2, { size: 26, align: 'center', color: '#ffffff' });
      ctx.restore();
    },

    // a műsorvezető beszédbuborékja
    bubble(ctx, x, y, w, text, size) {
      const lines = D.wrap(ctx, text, w - 44, size).slice(0, 3), h = 22 + lines.length * (size + 6);
      D.skew(ctx, x + 3, y + 5, w, h, 12, 9);
      ctx.fillStyle = 'rgba(8,3,28,0.4)';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + 14, y + h / 2 - 10);
      ctx.lineTo(x - 20, y + h / 2 + 8);
      ctx.lineTo(x + 14, y + h / 2 + 12);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      D.skew(ctx, x, y, w, h, 12, 9);
      ctx.fill();
      lines.forEach((l, i) => D.text(ctx, l, x + 24, y + 11 + (size + 6) / 2 + i * (size + 6), { size, color: '#1d1433', stroke: false }));
    },

    draw(ctx) {
      if (!this.s3) {
        D.backdrop(ctx, '#7a2ad0', '#1c0a4a');
        TT.art.drawToy(ctx, TT.FIG.controlfreak, TT.L + 84, 480, 1.0, { pose: this.state !== 'ask' ? 'cheer' : 'idle', t: this.t, yaw3d: -0.4, live: true });
      }
      if (this.state !== 'end') {
        D.chip(ctx, TT.L + 16, TT.TOP + 14, 150, 'KÉRDÉS', `${Math.min(this.i + 1, COUNT)} / ${COUNT}`);
        D.chip(ctx, TT.L + 11, TT.TOP + 80, 150, 'JÓ VÁLASZ', String(this.right), { color: '#7bff6b' });
        D.chip(ctx, TT.R - 166, TT.TOP + 14, 150, 'PONTSZÁM', U.fmt(this.score), { color: '#ffd23f', vc: '#ffd23f', right: true });
      }

      if (this.state === 'count') {
        const k = U.ease.outBack(U.clamp(this.t / 0.4, 0, 1));
        ctx.save();
        ctx.translate(TT.W / 2, 126);
        ctx.scale(k, k);
        D.banner(ctx, 'TITÁN-KVÍZ!', 0, 0, { size: 66, color: '#a83cf0', tilt: -0.03 });
        ctx.restore();
        this.bubble(ctx, 262, 214, 520, this.host, 20);
        D.text(ctx, `${COUNT} kérdés, kérdésenként ${TIME} másodperc. A gyors válasz több pontot ér!`, TT.W / 2, 400, { size: 20, align: 'center' });
        D.text(ctx, TT.input.isTouch() ? 'Koppints a válaszra.' : 'Kattints a válaszra, vagy nyilak + Enter.', TT.W / 2, 432, { size: 16, align: 'center', color: '#dcd2ff' });
        TT.fx.draw(ctx, 1);
        return;
      }

      if (this.state === 'end') {
        D.resultCard(ctx, {
          title: this.right >= COUNT ? 'HIBÁTLAN!' : 'VÉGE!', color: '#a83cf0', y: 112, h: 356, main: `${this.right} / ${COUNT} jó válasz${this.newBest ? '  —  ÚJ REKORD!' : ''}`, mainColor: this.newBest ? '#7bff6b' : '#ffffff', coins: this.result.coins,
          notes: [[this.host, '#ffffff'], [this.result.paid ? `Ma még ${this.result.left} teljes jutalmú játék van hátra.` : 'Mára elfogytak a teljes jutalmak (holnap újra!).']],
        }, this.t);
        if (this.t > 0.6) this.menu.draw(ctx);
        TT.fx.draw(ctx, 1);
        return;
      }

      const q = this.qs[this.i], rev = this.state === 'reveal';
      // kérdés kártya
      const ke = rev ? 1 : U.ease.outBack(U.clamp(this.t / 0.3, 0, 1));
      ctx.save();
      ctx.translate(TT.W / 2, 160);
      ctx.scale(ke, ke);
      ctx.translate(-TT.W / 2, -160);
      const qx = q.fig ? 322 : 190, qw = TT.W - 190 - qx + (q.fig ? 20 : 0);
      D.panel(ctx, qx, 94, qw, 132, { fill: '#2b1f70', lw: 3 });
      const lines = D.wrap(ctx, q.text, qw - 50, 24).slice(0, 4);
      lines.forEach((l, k) => D.text(ctx, l, qx + qw / 2, 160 + (k - (lines.length - 1) / 2) * 30, { size: 24, align: 'center', color: '#ffffff' }));
      if (q.fig) {
        D.skew(ctx, 182, 92, 138, 138, 12, 10);
        const g = ctx.createLinearGradient(0, 92, 0, 230);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(1, '#c8b4ff');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#ffd23f';
        ctx.stroke();
        ctx.drawImage(TT.art.figureCanvas(q.fig, 128, { pedestal: false, silhouette: q.sil && !rev, paint: null }), 187, 96, 128, 128);
        if (q.sil && !rev) D.text(ctx, '?', 251, 162, { size: 54, align: 'center', color: '#ffd23f', display: true });
      }
      ctx.restore();
      D.timer(ctx, this.left, TIME, 4);
      if (rev) this.bubble(ctx, BX + 34, 240, BW * 2 + BGAP - 34, this.host, 17);
      else if (this.streak >= 2) D.banner(ctx, `SOROZAT ×${this.streak}`, TT.W / 2, 268, { size: 26, color: '#e0349a', tilt: -0.03 });
      this.menu.draw(ctx);
      TT.fx.draw(ctx, 0);
      TT.fx.draw(ctx, 1);
    },
  };

  TT.use3d(scene, (G) => new G.Studio('quiz', { a: '#b03cff', b: '#1c0644', floor: '#4a1c90', trim: '#ff7ad8', curtain: '#d0205a', rays: 16 }), function (S) {
    const big = this.state === 'count' || this.state === 'end';
    const good = this.state === 'reveal' && this.streak > 0;
    S.hx = U.lerp(S.hx == null ? 170 : S.hx, big ? 170 : Math.max(TT.L + 88, 0), 0.12);
    S.act('host', 'controlfreak', { x: this.state === 'end' ? 100 : S.hx, h: 2.15, yaw: 0.4, anim: { name: this.state !== 'ask' ? 'cheer' : 'idle' } });
    S.fast = good;
  });

  TT.QUIZ_COUNT = COUNT;
  TT.register('quiz', scene);
})(window.TT);
