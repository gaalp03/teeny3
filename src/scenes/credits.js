'use strict';
// Stáblista a Menta Kupa után.
(function (TT) {
  const D = TT.D;
  const LINES = [
    ['GRATULÁLUNK!', 48, '#ffd23f'],
    ['A Teeny Titans 3 Világliga bajnokai vagytok!', 24, '#ffffff'],
    ['', 20],
    ['Mr. Mint gyűjteménye kibontva.', 22, '#7fe0b5'],
    ['A figurák újra szabadok — és játszhatók.', 22, '#7fe0b5'],
    ['', 20],
    ['TEENY TITANS 3', 36, '#ff9ecd'],
    ['rajongói kiadás', 20, '#ff9ecd'],
    ['', 20],
    ['Minden figura, pálya, zene és hang kódból készült.', 18, '#c8b8f0'],
    ['Saját textúrákat a Gyűjteményben adhatsz meg.', 18, '#c8b8f0'],
    ['', 20],
    ['Utójáték: Végtelen Aréna a Csatakupolában', 22, '#ffffff'],
    ['Gyűjtsd össze mind a ' + TT.FIG_LIST.length + ' figurát!', 22, '#ffffff'],
    ['', 20],
    ['Titánok… HARCRA FEL!', 34, '#ffd23f'],
  ];

  const scene = {
    enter() {
      this.t = 0;
      this.leaving = false;
      TT.audio.music('credits');
      this.parade = TT.FIG_LIST.map((f) => f.id);
      // Raven vagy Cyborg elköszön a TT2 stáblistás szinkronjával (3 és 16 másodpercnél)
      this.creditVoice = [3, 16];
    },
    update(dt) {
      this.t += dt;
      if (this.creditVoice.length && this.t > this.creditVoice[0]) {
        this.creditVoice.shift();
        TT.audio.voiceFrom(TT.U.shuffle(['raven', 'cyborg']), 'credits', 1);
      }
      if (this.t > 2 && (TT.input.hit('ok') || TT.input.hit('back') || TT.input.anyTap())) this.done();
      if (this.t > 34) this.done();
    },
    done() {
      if (this.leaving) return;
      this.leaving = true;
      TT.go('world', { dir: 'down' });
    },
    draw(ctx) {
      if (!this.s3) {
        D.backdrop(ctx, '#3a2a9c', '#0f0930');
        const n = this.parade.length;
        for (let i = 0; i < n; i++) {
          const x = ((i * 110 - this.t * 70) % (n * 110) + n * 110) % (n * 110) - 160;
          if (x < TT.L - 80 || x > TT.R + 80) continue;
          TT.art.drawFigure(ctx, TT.FIG[this.parade[i]], x, TT.BOT - 30, 0.75, { pose: 'walk', walk: TT.time * 10 + i, facing: -1, t: TT.time + i });
        }
      }
      const g = ctx.createLinearGradient(0, TT.TOP, 0, TT.BOT);
      g.addColorStop(0, 'rgba(8,3,28,0.75)');
      g.addColorStop(0.6, 'rgba(8,3,28,0.35)');
      g.addColorStop(0.8, 'rgba(8,3,28,0)');
      D.fill(ctx, g);
      let y = 330 - this.t * 36;
      for (const [txt, size, color] of LINES) {
        const a = Math.min(1, (TT.BOT - 170 - y) / 40, (y - TT.TOP + 20) / 40);
        if (txt && a > 0) D.text(ctx, txt, TT.W / 2, y, { size: size * 1.12, align: 'center', color, alpha: a, display: size >= 30 });
        y += size + 24;
      }
      D.text(ctx, 'Koppints a folytatáshoz', TT.R - 20, TT.TOP + 22, { size: 14, align: 'right', color: '#c8bcf4', stroke: false });
    },
  };

  // felvonulás a város utcáján, naplementében
  TT.use3d(scene, (G) => {
    const V = new G.ArenaView({ key: 'street', dark: 0.5, orbit: 0.12, blur: 0.5, cam: { y: 2.3, pitch: 0.05, dist: 10.5 } });
    V.slots = [];
    return V;
  }, function (V) {
    const N = 9, GAP = 1.75, SP = 1.15, n = this.parade.length;
    for (let k = 0; k < N; k++) {
      const lap = Math.floor((this.t * SP + (N - 1 - k) * GAP) / (N * GAP));
      const x = N * GAP * 0.5 - ((this.t * SP + (N - 1 - k) * GAP) % (N * GAP));
      const id = this.parade[(k + lap * N) % n];
      const a = V.actor('p' + k, id, { h: 1.8 });
      V.put(a, x, 0.4 + (k % 2) * 0.7, -Math.PI / 2 + 0.55);
      a.setAnim({ name: 'idle' });
      a.walk(this.t * 9 + k * 1.3, 1);
    }
  });

  TT.register('credits', scene);
})(window.TT);
