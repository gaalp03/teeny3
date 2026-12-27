'use strict';
// 3D motor: egy WebGL2-vászon a 2D (HUD) vászon alatt. A jelenetek egy „színpadot” (stage) adnak át:
// { scene, camera, update(dt), post } — a motor kirajzolja, majd utóeffektekkel (fényudvar, makett-hatású
// mélységélesség, színezés, matricaszél) a képernyőre teszi. Gyenge gépen magától lejjebb vált.
(function (TT) {
  const T = window.THREE;
  const U = TT.U;

  // Minőségszintek: h = a 3D kép legnagyobb magassága képpontban
  const TIERS = [
    { id: 'low', name: 'Alacsony', h: 480, msaa: 0, post: false, shadow: 0, parts: 160, detail: 0 },
    { id: 'mid', name: 'Közepes', h: 600, msaa: 2, post: true, tilt: false, shadow: 1024, parts: 320, detail: 1 },
    { id: 'high', name: 'Magas', h: 780, msaa: 4, post: true, tilt: true, shadow: 1536, parts: 520, detail: 2 },
    { id: 'ultra', name: 'Ultra', h: 1080, msaa: 4, post: true, tilt: true, shadow: 2048, parts: 800, detail: 2 },
  ];

  const G = {
    T, TIERS, ok: false, failed: false, tier: 2, stage: null, time: 0, fx: { flash: 0, ca: 0, flashColor: [1, 1, 1] },
    w: 1, h: 1, stats: {},
  };

  let canvas, renderer, quad, quadCam, quadScene, rt = {}, mats = {}, sizeKey = '';
  const perf = { sum: 0, n: 0, wait: 4 };

  G.q = () => TIERS[G.tier];

  // a beállításban rögzített szint, vagy (automata módban) a legutóbb jónak talált
  function wantedTier() {
    const st = TT.settings || {};
    if (st.lite) return 0;
    const fixed = TIERS.findIndex((t) => t.id === st.gfx);
    if (fixed >= 0) return fixed;
    if (st.gfxAuto != null) return U.clamp(st.gfxAuto, 0, 3);
    const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    return touch ? 2 : 3;
  }
  G.isAuto = () => {
    const st = TT.settings || {};
    return !st.lite && !TIERS.some((t) => t.id === st.gfx);
  };

  G.enabled = () => G.ok && !(TT.settings && TT.settings.g3 === false);

  G.init = function (cv) {
    if (G.ok || G.failed) return G.ok;
    G.failed = true;
    if (!T) return false;
    try {
      const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
      if (!gl) return false;
      canvas = cv;
      renderer = new T.WebGLRenderer({ canvas: cv, context: gl, antialias: false, alpha: false });
      renderer.setPixelRatio(1);
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.NoToneMapping;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      renderer.info.autoReset = false;
      G.half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
      G.renderer = renderer;
      G.maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      buildPost();
      G.ok = true;
      G.failed = false;
      G.tier = wantedTier();
      applyTier();
      cv.addEventListener('webglcontextlost', (e) => {
        // a rendszer elvette a grafikus környezetet: visszaváltunk a 2D rajzolásra
        e.preventDefault();
        G.ok = false;
        G.stage = null;
        cv.style.display = 'none';
      });
    } catch (e) {
      G.ok = false;
      G.error = String(e && e.message || e);
    }
    return G.ok;
  };

  function applyTier() {
    const q = G.q();
    renderer.shadowMap.enabled = q.shadow > 0;
    sizeKey = '';
    if (G.stage && G.stage.onTier) G.stage.onTier(q);
  }
  G.setTier = function (i) {
    i = U.clamp(i, 0, 3);
    if (i === G.tier || !G.ok) return;
    G.tier = i;
    applyTier();
    G.resize();
  };
  G.refreshTier = () => G.ok && G.setTier(wantedTier());

  // A vászon mérete: a látható terület (TT.view.fullW × fullH css képpont)
  G.resize = function () {
    if (!G.ok) return;
    const v = TT.view, q = G.q();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const k = Math.min(dpr, q.h / v.fullH);
    const w = Math.max(2, Math.round(v.fullW * k)), h = Math.max(2, Math.round(v.fullH * k));
    canvas.style.width = v.fullW + 'px';
    canvas.style.height = v.fullH + 'px';
    const key = w + 'x' + h + ':' + G.tier;
    if (key === sizeKey) return;
    sizeKey = key;
    G.w = w;
    G.h = h;
    renderer.setSize(w, h, false);
    for (const r of Object.values(rt)) r.dispose();
    rt = {};
    if (q.post) {
      const type = G.half ? T.HalfFloatType : T.UnsignedByteType;
      const mk = (ww, hh, o) => new T.WebGLRenderTarget(Math.max(2, Math.round(ww)), Math.max(2, Math.round(hh)), Object.assign({
        type, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
      }, o || {}));
      rt.main = mk(w, h, { depthBuffer: true, samples: q.msaa });
      rt.a1 = mk(w / 2, h / 2);
      if (q.tilt) rt.a2 = mk(w / 4, h / 4), rt.a3 = mk(w / 4, h / 4);
      rt.b1 = mk(w / 4, h / 4);
      rt.b2 = mk(w / 8, h / 8);
      rt.b3 = mk(w / 16, h / 16);
      rt.b4 = mk(w / 32, h / 32);
      rt.u3 = mk(w / 16, h / 16);
      rt.u2 = mk(w / 8, h / 8);
      rt.u1 = mk(w / 4, h / 4);
    }
  };

  // ---------- Utóeffektek ----------
  function buildPost() {
    const VS = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const mk = (fs, uni) => new T.ShaderMaterial({
      vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, depthTest: false, depthWrite: false, blending: T.NoBlending, toneMapped: false,
      uniforms: Object.assign({ t: { value: null }, px: { value: new T.Vector2() } }, uni || {}),
    });
    // lekicsinyítés 4 lineáris mintával, k: küszöb (0 = nincs)
    mats.down = mk(`
      uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){
        vec3 c = texture2D(t, vUv + px * vec2(-1.0,-1.0)).rgb + texture2D(t, vUv + px * vec2(1.0,-1.0)).rgb
               + texture2D(t, vUv + px * vec2(-1.0,1.0)).rgb + texture2D(t, vUv + px * vec2(1.0,1.0)).rgb;
        c *= 0.25;
        if (k > 0.0) {
          float m = max(c.r, max(c.g, c.b));
          float s = clamp(m - k + 0.18, 0.0, 0.36); s = s * s / 0.72;
          c *= max(s, m - k) / max(m, 1e-4);
          c = min(c, vec3(6.0));
        }
        gl_FragColor = vec4(c, 1.0);
      }`, { k: { value: 0 } });
    // felnagyítás sátorszűrővel, hozzáadva a nagyobb szint
    mats.up = mk(`
      uniform sampler2D t; uniform sampler2D t2; uniform vec2 px; uniform float mixv;
      void main(){
        vec3 c = texture2D(t, vUv).rgb * 4.0;
        c += (texture2D(t, vUv + px*vec2(1.0,0.0)).rgb + texture2D(t, vUv - px*vec2(1.0,0.0)).rgb + texture2D(t, vUv + px*vec2(0.0,1.0)).rgb + texture2D(t, vUv - px*vec2(0.0,1.0)).rgb) * 2.0;
        c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + px*vec2(1.0,-1.0)).rgb + texture2D(t, vUv + px*vec2(-1.0,1.0)).rgb;
        gl_FragColor = vec4(c / 16.0 * mixv + texture2D(t2, vUv).rgb, 1.0);
      }`, { t2: { value: null }, mixv: { value: 1 } });
    // puha elmosás a makett-hatáshoz
    mats.blur = mk(`
      uniform sampler2D t; uniform vec2 px;
      void main(){
        vec3 c = vec3(0.0); float w = 0.0;
        for (int i = 0; i < 12; i++) {
          float a = float(i) * 2.39996, r = sqrt(float(i) + 0.5) / 3.5;
          c += texture2D(t, vUv + px * vec2(cos(a), sin(a)) * r * 3.2).rgb; w += 1.0;
        }
        gl_FragColor = vec4(c / w, 1.0);
      }`);
    mats.final = mk(`
      uniform sampler2D t; uniform sampler2D tBloom; uniform sampler2D tBlur; uniform vec2 px;
      uniform float bloom, tilt, tiltC, tiltR, vig, sat, con, ca, expo, seed;
      uniform vec3 gain, lift, flashC; uniform float flash;
      vec3 shoulder(vec3 x){ vec3 a = min(x, vec3(0.72)); vec3 b = max(x - 0.72, vec3(0.0)); return a + 0.28 * (1.0 - exp(-b / 0.28)); }
      vec3 toS(vec3 c){ return mix(1.055 * pow(max(c, vec3(0.0)), vec3(1.0/2.4)) - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
      float n21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
      void main(){
        vec2 d = vUv - 0.5;
        vec3 c = texture2D(t, vUv).rgb;
        if (ca > 0.001) {
          c.r = texture2D(t, vUv - d * ca * 0.03).r;
          c.b = texture2D(t, vUv + d * ca * 0.03).b;
        }
        if (tilt > 0.0) {
          float k = smoothstep(tiltR, tiltR + 0.34, abs(vUv.y - tiltC)) * tilt;
          c = mix(c, texture2D(tBlur, vUv).rgb, k);
        }
        c += texture2D(tBloom, vUv).rgb * bloom;
        c *= expo;
        c = c * gain + lift;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, sat);
        c = shoulder(max(c, vec3(0.0)));
        c = toS(c);
        c = clamp((c - 0.5) * con + 0.5, 0.0, 1.0);
        c *= 1.0 - vig * smoothstep(0.32, 0.92, length(d * vec2(1.12, 1.0)));
        c = mix(c, flashC, flash);
        c += (n21(vUv * 917.0) - 0.5) / 255.0 * 1.6;
        gl_FragColor = vec4(c, 1.0);
      }`, {
      tBloom: { value: null }, tBlur: { value: null }, bloom: { value: 0.6 }, tilt: { value: 0 }, tiltC: { value: 0.45 }, tiltR: { value: 0.18 },
      vig: { value: 0.3 }, sat: { value: 1.1 }, con: { value: 1.04 }, ca: { value: 0 }, expo: { value: 1 }, seed: { value: 0 },
      gain: { value: new T.Vector3(1, 1, 1) }, lift: { value: new T.Vector3(0, 0, 0) }, flash: { value: 0 }, flashC: { value: new T.Vector3(1, 1, 1) },
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    quad = new T.Mesh(g, mats.final);
    quad.frustumCulled = false;
    quadScene = new T.Scene();
    quadScene.add(quad);
    quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  function pass(mat, src, dst) {
    mat.uniforms.t.value = src.texture;
    mat.uniforms.px.value.set(1 / src.width, 1 / src.height);
    quad.material = mat;
    renderer.setRenderTarget(dst);
    renderer.render(quadScene, quadCam);
  }

  const POST0 = { bloom: 0.55, thr: 0.86, tilt: 0, tiltC: 0.45, tiltR: 0.18, vig: 0.28, sat: 1.08, con: 1.03, expo: 1, gain: [1, 1, 1], lift: [0, 0, 0] };

  G.render = function (dt) {
    const st = G.stage;
    if (!st || !G.ok) return;
    G.time += dt;
    const cam = st.camera;
    const asp = G.w / G.h;
    if (cam.isPerspectiveCamera && Math.abs(cam.aspect - asp) > 1e-3) {
      cam.aspect = asp;
      cam.updateProjectionMatrix();
    }
    renderer.info.reset();
    const q = G.q();
    const P = Object.assign({}, POST0, st.post || {});
    const flash = Math.min(1, G.fx.flash);
    if (!q.post) {
      renderer.setRenderTarget(null);
      renderer.render(st.scene, cam);
      G.flash2d = flash;
    } else {
      G.flash2d = 0;
      renderer.setRenderTarget(rt.main);
      renderer.render(st.scene, cam);
      mats.down.uniforms.k.value = 0;
      pass(mats.down, rt.main, rt.a1);
      if (q.tilt && P.tilt > 0) {
        pass(mats.down, rt.a1, rt.a2);
        pass(mats.blur, rt.a2, rt.a3);
      }
      mats.down.uniforms.k.value = P.thr;
      pass(mats.down, rt.a1, rt.b1);
      mats.down.uniforms.k.value = 0;
      pass(mats.down, rt.b1, rt.b2);
      pass(mats.down, rt.b2, rt.b3);
      pass(mats.down, rt.b3, rt.b4);
      const up = (small, big, dst, m) => {
        mats.up.uniforms.t2.value = big.texture;
        mats.up.uniforms.mixv.value = m;
        pass(mats.up, small, dst);
      };
      up(rt.b4, rt.b3, rt.u3, 1);
      up(rt.u3, rt.b2, rt.u2, 0.9);
      up(rt.u2, rt.b1, rt.u1, 0.8);
      const u = mats.final.uniforms;
      u.tBloom.value = rt.u1.texture;
      u.tBlur.value = rt.a3 ? rt.a3.texture : rt.a1.texture;
      u.bloom.value = P.bloom;
      u.tilt.value = q.tilt ? P.tilt : 0;
      u.tiltC.value = P.tiltC;
      u.tiltR.value = P.tiltR;
      u.vig.value = P.vig;
      u.sat.value = P.sat;
      u.con.value = P.con;
      u.expo.value = P.expo;
      u.ca.value = Math.min(1.6, G.fx.ca + (P.ca || 0));
      u.gain.value.fromArray(P.gain);
      u.lift.value.fromArray(P.lift);
      u.flash.value = flash;
      u.flashC.value.fromArray(G.fx.flashColor);
      u.seed.value = (G.time * 7.13) % 10;
      pass(mats.final, rt.main, null);
    }
    G.stats.calls = renderer.info.render.calls;
    G.stats.tris = renderer.info.render.triangles;
    G.fx.flash = Math.max(0, G.fx.flash - dt * 4.2);
    G.fx.ca = Math.max(0, G.fx.ca - dt * 3.4);
  };

  // automata minőség: 2,5 mp átlaga dönt (lefelé gyorsan, felfelé nem próbálkozik: ne villogjon a kép)
  G.watch = function (raw) {
    if (!G.isAuto() || !G.stage || document.hidden) return;
    if (perf.wait > 0) {
      perf.wait -= raw;
      return;
    }
    if (raw > 0.5) return;
    perf.sum += raw;
    perf.n++;
    if (perf.sum < 2.5) return;
    const avg = perf.sum / perf.n;
    perf.sum = perf.n = 0;
    if (avg > 1 / 40 && G.tier > 0) {
      G.setTier(G.tier - 1);
      TT.settings.gfxAuto = G.tier;
      if (TT.store) TT.store.writeSettings();
      perf.wait = 3;
    }
  };

  // Színpadváltás
  G.setStage = function (st) {
    if (G.stage === st) return;
    G.stage = st;
    perf.wait = Math.max(perf.wait, 2.5);
    perf.sum = perf.n = 0;
    if (st) {
      if (st.onTier) st.onTier(G.q());
      G.resize();
    }
  };

  // Világkoordináta → a 2D réteg logikai koordinátája (x, y), s: ennyi logikai képpont egy világegység ott
  const pv = new T.Vector3();
  G.project = function (x, y, z, cam) {
    cam = cam || (G.stage && G.stage.camera);
    if (!cam) return { x: 0, y: 0, s: 1, front: false };
    pv.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
    const depth = -pv.z;
    pv.applyMatrix4(cam.projectionMatrix);
    const f = TT.VH / 2 / Math.tan((cam.fov * Math.PI) / 360);
    return {
      x: (pv.x * 0.5 + 0.5) * TT.VW + TT.L, y: (-pv.y * 0.5 + 0.5) * TT.VH + TT.TOP,
      s: f / Math.max(0.01, depth), front: depth > 0.05, depth,
    };
  };

  G.flash = (a, c) => {
    G.fx.flash = Math.max(G.fx.flash, a);
    G.fx.flashColor = c || [1, 1, 1];
  };
  G.punch = (a) => { G.fx.ca = Math.max(G.fx.ca, a); };

  // ---------- Környezeti tükröződés a műanyag játékfigurákhoz ----------
  G.envMap = function () {
    if (G._env) return G._env;
    const pm = new T.PMREMGenerator(renderer);
    const s = new T.Scene();
    const sky = new T.Mesh(new T.SphereGeometry(10, 24, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 p; void main(){
        vec3 c = mix(vec3(0.30,0.27,0.36), vec3(0.62,0.70,0.86), smoothstep(-0.4, 0.7, p.y));
        c += vec3(2.6,2.45,2.2) * smoothstep(0.80, 0.93, dot(p, normalize(vec3(-0.5,0.75,0.45))));
        c += vec3(1.1,1.2,1.6) * smoothstep(0.86, 0.96, dot(p, normalize(vec3(0.85,0.35,-0.3))));
        c += vec3(0.5,0.42,0.4) * smoothstep(0.5, 0.95, dot(p, normalize(vec3(0.0,0.2,1.0))));
        gl_FragColor = vec4(c, 1.0); }`,
    }));
    s.add(sky);
    G._env = pm.fromScene(s, 0.02).texture;
    pm.dispose();
    return G._env;
  };

  TT.g3 = G;
})(window.TT);
