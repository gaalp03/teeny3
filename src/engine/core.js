'use strict';
// Vászon, skálázás, jelenetkezelő és a fő ciklus.
(function (TT) {
  const U = TT.U;

  TT.W = 960;
  TT.H = 540;
  TT.time = 0;
  TT.scenes = {};
  TT.scene = null;
  TT.sceneName = '';
  // A tervezési (biztonságos) terület 960×540; a valódi kijelző ennél szélesebb (telefon) vagy magasabb (tablet):
  // a látható rész TT.L..TT.R × TT.TOP..TT.BOT, mérete TT.VW × TT.VH. A hátterek ezt töltik ki, a gombok a szélekhez igazodnak.
  TT.L = 0;
  TT.R = TT.W;
  TT.TOP = 0;
  TT.BOT = TT.H;
  TT.VW = TT.W;
  TT.VH = TT.H;
  TT.view = { k: 1, left: 0, top: 0, cssW: TT.W, cssH: TT.H, fullW: TT.W, fullH: TT.H };
  const MAX_ASPECT = 2.4, MIN_ASPECT = 1.3;

  // Címbetű a nagy feliratokhoz, jól olvasható szövegbetű a kicsikhez (TT.font mérettől függően választ)
  const FONT = "'TT3 Display', 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif";
  const FONT_TEXT = "'TT3 Text', 'Trebuchet MS', sans-serif";
  TT.FONT = FONT;
  TT.DISPLAY_FROM = 23;

  let canvas, ctx;
  let fade = { a: 1, state: 'in', next: null, params: null, speed: 3 };
  let shake = { t: 0, dur: 0, amp: 0 };
  let last = 0;

  // A belső rajzfelület legnagyobb szélessége: nagy (pl. 1080p-s emulátor-) képernyőn a teljes felbontás
  // akár 3840 képpont lenne, ami fölöslegesen lassú; ha mégis akadozik, a játék magától lejjebb veszi
  const QUALITY = [1920, 1440, 1200, 960, 720];
  let quality = 0;
  const perf = { sum: 0, n: 0, wait: 2 };

  TT.resize = function () {
    const ww = window.innerWidth, wh = window.innerHeight;
    let cssW = ww, cssH = wh;
    if (ww / wh > MAX_ASPECT) cssW = Math.floor(wh * MAX_ASPECT);
    if (ww / wh < MIN_ASPECT) cssH = Math.floor(ww / MIN_ASPECT);
    const scale = Math.min(cssW / TT.W, cssH / TT.H);
    TT.VW = cssW / scale;
    TT.VH = cssH / scale;
    TT.L = (TT.W - TT.VW) / 2;
    TT.R = TT.W - TT.L;
    TT.TOP = (TT.H - TT.VH) / 2;
    TT.BOT = TT.H - TT.TOP;
    const q = TT.settings && TT.settings.lite ? QUALITY.length - 1 : quality;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, QUALITY[q] / cssW);
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const r = canvas.getBoundingClientRect();
    TT.view = { k: canvas.width / TT.VW, left: r.left, top: r.top, cssW, cssH, fullW: cssW, fullH: cssH };
    if (TT.g3) TT.g3.resize();
  };

  // Képernyő-koordináta → logikai koordináta
  TT.toLogical = function (clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * TT.VW + TT.L,
      y: ((clientY - r.top) / r.height) * TT.VH + TT.TOP,
    };
  };

  TT.register = function (name, scene) {
    TT.scenes[name] = scene;
  };

  // Jelenetváltás áttűnéssel
  TT.go = function (name, params, opts) {
    opts = opts || {};
    if (!TT.scenes[name]) throw new Error('Nincs ilyen jelenet: ' + name);
    if (opts.instant || !TT.scene) {
      switchScene(name, params);
      fade.state = 'in';
      fade.a = opts.instant ? 0 : 1;
      return;
    }
    fade.state = 'out';
    fade.next = name;
    fade.params = params;
    fade.speed = opts.speed || 3.2;
  };

  function switchScene(name, params) {
    if (TT.scene && TT.scene.exit) TT.scene.exit();
    TT.fx.clear();
    if (TT.g3) TT.g3.setStage(null);
    TT.scene = TT.scenes[name];
    TT.sceneName = name;
    if (TT.scene.enter) TT.scene.enter(params || {});
  }

  TT.isFading = () => fade.state === 'out';

  TT.shake = function (amp, dur) {
    if (TT.settings && TT.settings.shake === false) return;
    if (amp >= shake.amp * (shake.t / Math.max(shake.dur, 0.001))) {
      shake.amp = amp;
      shake.dur = dur || 0.3;
      shake.t = shake.dur;
    }
  };
  TT.shakeOffset = function () {
    if (shake.t <= 0) return { x: 0, y: 0 };
    const p = shake.t / shake.dur;
    const a = shake.amp * p;
    return { x: (Math.random() * 2 - 1) * a, y: (Math.random() * 2 - 1) * a };
  };

  // Időlassítás (pl. tökéletes blokknál)
  let slowmo = { t: 0, f: 1 };
  TT.slowmo = function (factor, dur) {
    slowmo.f = factor;
    slowmo.t = dur;
  };

  function frame(ts) {
    requestAnimationFrame(frame);
    if (!last) last = ts;
    const raw = (ts - last) / 1000;
    let rdt = Math.min(0.05, raw);
    last = ts;
    if (rdt <= 0) return;

    // akadozás figyelése: ha 3 mp-en át átlagosan 45 FPS alatt fut, lépcsőzetesen kisebb belső
    // felbontásra vált (az FPS-t nem korlátozzuk, a takarékos mód a legkisebb felbontást jelenti)
    if (perf.wait > 0) perf.wait -= rdt;
    else if (!document.hidden && raw < 1 && quality < QUALITY.length - 1) {
      perf.sum += raw;
      perf.n++;
      if (perf.sum > 3) {
        if (perf.sum / perf.n > 1 / 45 && canvas.width > QUALITY[quality + 1] && !(TT.g3 && TT.g3.stage && TT.g3.isAuto() && TT.g3.tier > 0)) {
          quality++;
          TT.resize();
          perf.wait = 2;
        }
        perf.sum = perf.n = 0;
      }
    }

    let dt = rdt;
    if (slowmo.t > 0) {
      slowmo.t -= rdt;
      dt = rdt * slowmo.f;
    }
    TT.time += dt;
    TT.rtime = (TT.rtime || 0) + rdt;
    if (shake.t > 0) shake.t -= rdt;

    TT.input.poll();

    // Átfedések (párbeszéd, választó) elnyelik a bemenetet
    if (fade.state === 'out') TT.input.swallow();
    if (TT.ui.overlayActive()) {
      TT.ui.updateOverlays(rdt);
      TT.input.swallow();
    } else {
      TT.ui.updateOverlays(rdt);
    }

    if (TT.scene && TT.scene.update) TT.scene.update(dt);
    // játékidő minden jelenetben (a címképernyőn kívül), valós időben
    if (TT.save && TT.sceneName && TT.sceneName !== 'title') TT.save.playTime = (TT.save.playTime || 0) + rdt;
    TT.fx.update(dt);

    if (fade.state === 'out') {
      fade.a += rdt * fade.speed;
      if (fade.a >= 1) {
        fade.a = 1;
        switchScene(fade.next, fade.params);
        fade.state = 'in';
      }
    } else if (fade.state === 'in') {
      fade.a -= rdt * fade.speed;
      if (fade.a <= 0) {
        fade.a = 0;
        fade.state = 'none';
      }
    }

    // Rajzolás: alul a 3D színpad (ha a jelenetnek van), fölötte a 2D réteg
    const k = TT.view.k;
    ctx.setTransform(k, 0, 0, k, -TT.L * k, -TT.TOP * k);
    ctx.imageSmoothingEnabled = true;
    const G = TT.g3;
    const over = TT.ui.stage3d && TT.ui.stage3d(); // egy átfedés (pl. figura-felfedés) saját 3D színpada
    const use3d = G && G.enabled() && (over || (TT.scene && TT.scene.stage3d && TT.scene.stage3d()));
    if (use3d) {
      G.setStage(use3d);
      G.watch(raw);
      if (use3d.update) use3d.update(dt, rdt);
      G.render(rdt);
      ctx.clearRect(TT.L - 2, TT.TOP - 2, TT.VW + 4, TT.VH + 4);
      if (G.flash2d > 0) {
        ctx.fillStyle = `rgba(255,255,255,${G.flash2d})`;
        ctx.fillRect(TT.L, TT.TOP, TT.VW, TT.VH);
      }
    } else {
      if (G && G.stage) G.setStage(null);
      ctx.fillStyle = '#0d0820';
      ctx.fillRect(TT.L, TT.TOP, TT.VW, TT.VH);
    }
    if (TT.scene && TT.scene.draw && !over) TT.scene.draw(ctx);
    TT.ui.drawOverlays(ctx);

    if (fade.a > 0) drawWipe(ctx, fade.a, fade.state);
    TT.ui.drawToasts(ctx);
    if (window.innerHeight > window.innerWidth * 1.15) {
      ctx.fillStyle = 'rgba(13,8,32,0.8)';
      ctx.fillRect(TT.L, TT.BOT - 60, TT.VW, 60);
      TT.D.text(ctx, 'Fordítsd el a telefont fekvő helyzetbe a nagyobb képhez!', TT.W / 2, TT.BOT - 30, { size: 26, align: 'center', color: '#ffd23f' });
    }

    TT.input.endFrame();
  }

  // Képernyőváltás: képregényes, ferde sávok csukódnak össze, majd nyílnak szét (a = 0..1 takarás)
  const WIPE = ['#ffd23f', '#ff4f81', '#6c5ce7', '#120a2c'];
  function drawWipe(g, a, state) {
    const W = TT.VW, H = TT.VH, slant = H * 0.32;
    const e = U.ease.inOutQuad(U.clamp(a, 0, 1));
    g.save();
    g.translate(TT.L, TT.TOP);
    WIPE.forEach((c, i) => {
      const lag = (WIPE.length - 1 - i) * 0.09;
      const k = U.clamp(e * (1 + lag * 1.2), 0, 1);
      const x = k * (W + slant + 8);
      g.beginPath();
      if (state === 'out') {
        g.moveTo(-2, -2);
        g.lineTo(x, -2);
        g.lineTo(x - slant, H + 2);
        g.lineTo(-2, H + 2);
      } else {
        g.moveTo(W + 2, -2);
        g.lineTo(W + slant - x, -2);
        g.lineTo(W - x, H + 2);
        g.lineTo(W + 2, H + 2);
      }
      g.closePath();
      g.fillStyle = c;
      g.fill();
    });
    g.restore();
  }

  TT.start = function (firstScene) {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    TT.canvas = canvas;
    TT.ctx = ctx;
    const gl = document.getElementById('gl');
    if (TT.g3 && gl) TT.g3.init(gl);
    TT.resize();
    window.addEventListener('resize', TT.resize);
    window.addEventListener('orientationchange', () => setTimeout(TT.resize, 200));
    TT.input.init(canvas);
    const ld = document.getElementById('loading');
    if (ld) ld.remove();
    canvas.focus();
    TT.go(firstScene, {}, { instant: true });
    fade.a = 1;
    fade.state = 'in';
    requestAnimationFrame(frame);
  };

  // Offscreen vászon létrehozása
  TT.makeCanvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };

  TT.font = function (size, display) {
    const d = display != null ? display : size >= TT.DISPLAY_FROM;
    return d ? `${size}px ${FONT}` : `${(size * 1.04).toFixed(1)}px ${FONT_TEXT}`;
  };

  document.addEventListener('visibilitychange', () => {
    if (TT.audio) TT.audio.setHidden(document.hidden);
    last = 0;
  });

  void U;
})(window.TT);
