'use strict';
// A harcon és a városon kívüli 3D színpadok: címképernyő (a torony tetején), figura-bemutató (doboznyitás,
// gyűjtemény), játékbolt, bejárható belső terek (Titánok Tornya, H.I.V.E. Akadémia) és aréna-hátterek a menükhöz.
(function (TT) {
  const T = window.THREE;
  if (!T || !TT.g3) return;
  const G = TT.g3, U = TT.U, K = G.kit;
  const TAN = Math.tan((17 * Math.PI) / 180);
  // ekkora távolságból lesz egy világegység ennyi logikai képpont magas
  const distFor = (px) => TT.VH / (2 * TAN * px);

  function lights(scene, o) {
    const hemi = new T.HemisphereLight(o.sky || '#cfd6ff', o.gnd || '#6a5a8a', o.hemi || 1.3);
    const key = new T.DirectionalLight(o.key || '#fff2e0', o.keyI || 2.2);
    key.position.fromArray(o.keyP || [-4, 9, 7]);
    key.castShadow = true;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.03;
    const e = o.ext || 9;
    Object.assign(key.shadow.camera, { left: -e, right: e, top: e * 0.8, bottom: -e * 0.8, near: 0.5, far: 40 });
    const rim = new T.DirectionalLight(o.rim || '#8fb4ff', o.rimI != null ? o.rimI : 1.4);
    rim.position.fromArray(o.rimP || [4, 6, -8]);
    scene.add(hemi, key, rim);
    return { hemi, key, rim };
  }
  const tierShadow = (key) => (q) => {
    key.castShadow = q.shadow > 0;
    if (q.shadow && key.shadow.mapSize.x !== q.shadow) {
      key.shadow.mapSize.set(q.shadow, q.shadow);
      if (key.shadow.map) {
        key.shadow.map.dispose();
        key.shadow.map = null;
      }
    }
  };
  const mkEnv = (night) => {
    const env = K.makeEnv();
    env.uNight.value = night != null ? night : 1;
    env.uLmK.value = 0;
    env.uAoK.value = 0;
    return env;
  };

  // forgó fénysugaras, raszterpontos háttérlap: u = { a, b, t, k, n }
  function raysMesh(u) {
    return new T.Mesh(new T.PlaneGeometry(60, 40), new T.ShaderMaterial({
        uniforms: u, depthWrite: false,
        vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 p; uniform vec3 a, b; uniform float t, k, n;
          void main(){ float r = length(p), an = atan(p.y, p.x);
            float s = smoothstep(-0.12, 0.12, sin(an * n + t * 0.35)), s2 = smoothstep(-0.3, 0.3, sin(an * n * 0.5 - t * 0.22 + 1.0));
            float f = exp(-r * 0.16);
            vec3 c = mix(b, a, clamp(f * (0.75 + 0.35 * s * k + 0.2 * s2 * k), 0.0, 1.0));
            c += a * exp(-r * 0.5) * 0.7;
            // képregényes raszterpontok kifelé
            vec2 g = fract(p * 1.25) - 0.5; float d = smoothstep(0.42 * clamp(r * 0.045 - 0.12, 0.0, 0.8), 0.0, length(g) - 0.02);
            c += a * d * 0.12;
            gl_FragColor = vec4(c, 1.0); }`,
      }));
  }
  G.raysMesh = raysMesh;

  // ======================= FIGURA-BEMUTATÓ =======================
  class Showcase {
    constructor() {
      const scene = this.scene = new T.Scene();
      this.env = mkEnv();
      scene.environment = G.envMap();
      scene.environmentIntensity = 0.75;
      this.camera = new T.PerspectiveCamera(34, 16 / 9, 0.1, 100);
      this.L = lights(scene, { hemi: 1.15, keyI: 2.5, keyP: [-3, 6, 5], rimI: 2.6, rimP: [3, 4, -5], ext: 3.4 });
      this.onTier = tierShadow(this.L.key);
      this.post = { bloom: 0.75, thr: 0.85, vig: 0.42, sat: 1.12, con: 1.05, expo: 1 };
      this.c1 = new T.Color();
      this.u = { a: { value: new T.Color('#5a3aff') }, b: { value: new T.Color('#0c0626') }, t: { value: 0 }, k: { value: 1 }, n: { value: 12 } };
      const bg = raysMesh(this.u);
      bg.position.set(0, 1.0, -7);
      bg.renderOrder = -5;
      scene.add(bg);
      this.bg = bg;
      // emelvény: fényes korong világító peremmel
      const g = new K.Geo();
      g.cyl(0, -0.34, 0, 1.55, 1.42, 0.3, '#2a2158', { seg: 56, top: '#41358c' });
      g.cyl(0, -0.7, 0, 2.2, 2.05, 0.36, '#1b1440', { seg: 56, top: '#2a2158' });
      this.mat = K.material(this.env, { key: 'arena' });
      const base = this.base = new T.Mesh(g.build(), this.mat);
      base.receiveShadow = base.castShadow = true;
      base.position.y = 0.03;
      this.ringMat = new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
      this.rings = [[1.44, 0.02, 0.022], [2.07, -0.3, 0.03]].map(([r, y, w]) => {
        const m = new T.Mesh(new T.TorusGeometry(r, w, 8, 72).rotateX(Math.PI / 2), this.ringMat);
        m.position.y = y;
        scene.add(m);
        return m;
      });
      scene.add(base);
      this.vfx = new G.VFX(scene, { cap: 500 });
      this.stage = { scene, camera: this.camera, post: this.post, onTier: this.onTier, update: (dt, rdt) => this.update(rdt) };
      this.t = 0;
      this.yaw = 0;
      this.o = {};
    }

    // o: { id, paint, color, rays, px (egység magassága képpontban), cx, cy (a talp helye logikai koordinátában), yaw, anim, pedestal }
    set(o) {
      this.o = o;
      if (!this.a || this.aid !== o.id || this.apaint !== o.paint) {
        if (this.a) this.a.dispose();
        this.a = new G.Actor(o.id, { h: 1.62, env: this.env, paint: o.paint, rim: 0.9, rimC: '#ffffff' });
        this.aid = o.id;
        this.apaint = o.paint;
        this.scene.add(this.a.root);
        this.pop = o.pop === false ? 1 : 0;
      }
      this.u.a.value.set(o.color || '#6c5ce7');
      this.u.b.value.set(o.dark || '#0c0626');
      this.u.n.value = o.rays || 12;
      this.ringMat.color.set(o.color || '#8f7bff').multiplyScalar(1.6);
    }

    update(dt) {
      const o = this.o;
      this.t += dt;
      this.env.uTime.value = this.t;
      this.u.t.value = this.t;
      const px = Math.min(o.px || 150, (o.maxH || 400) / (this.a ? this.a.h : 1)), d = distFor(px) * (o.zoom || 1);
      const cam = this.camera;
      // a talp (0,0,0) a kért logikai pontra kerüljön: a képet toljuk el
      const pitch = o.pitch != null ? o.pitch : 0.1;
      cam.position.set(0, 1 + Math.sin(pitch) * d, Math.cos(pitch) * d);
      cam.lookAt(0, 1, 0);
      const foot = 1 * Math.cos(pitch) * px;
      const dx = (o.cx != null ? o.cx : 480) - 480, dy = (o.cy != null ? o.cy : 400) - 270 - foot;
      const sh = TT.shakeOffset();
      cam.aspect = TT.VW / TT.VH;
      cam.setViewOffset(TT.VW, TT.VH, -dx + sh.x * 0.5, -dy + sh.y * 0.5, TT.VW, TT.VH);
      cam.updateMatrixWorld();
      this.bg.scale.setScalar(Math.max(1, d / 9));
      if (this.a) {
        this.pop = Math.min(1, this.pop + dt / 0.45);
        const s = o.scale != null ? o.scale : U.ease.outBack(this.pop);
        this.a.root.visible = s > 0.02;
        this.a.root.scale.setScalar(Math.max(0.01, s));
        this.a.root.position.y = o.y || 0;
        this.a.heading = o.yaw || 0;
        this.a.setAnim(o.anim || { name: 'idle' });
        this.a.u.uTint.value.set(o.silhouette ? '#000000' : '#ffffff');
        this.a.u.uFlash.value = o.flash || 0;
        this.a.update(dt);
        if (this.a.waiting && M3ready(this.aid)) this.a.build();
      }
      const v = this.o.pedestal !== false;
      this.base.visible = v;
      for (const r of this.rings) r.visible = v;
      if (Math.random() < dt * (o.dust != null ? o.dust : 7)) this.vfx.emit({ x: (Math.random() - 0.5) * 5, y: -0.2 + Math.random() * 2, z: (Math.random() - 0.7) * 3, f: 'star4', color: o.color || '#ffffff', up: 0.4, speed: 0.1, life: 1.8, size: 0.14, size1: 0.02 });
      this.vfx.update(dt, cam);
    }
  }
  const M3ready = (id) => TT.model3d && TT.model3d.has(id);
  let show = null;
  G.showcase = () => show || (show = new Showcase());

  // ======================= CÍMKÉPERNYŐ =======================
  class Title {
    constructor() {
      this.A = G.arena('tower');
      const A = this.A;
      this.root = new T.Group();
      A.scene.add(this.root);
      const L = [['robin', 0, 0.9, 1.05], ['starfire', 1.75, -0.25, 1.1], ['raven', -1.7, -0.15, 1.0], ['cyborg', 3.35, -1.35, 1.28], ['beastboy', -3.2, -1.1, 1.0]];
      this.a = L.map(([id, x, z, k], i) => {
        const a = new G.Actor(id, { h: 1.9 * k, env: A.env, rim: 0.9, rimC: '#ffcf9a' });
        this.root.add(a.root);
        a.root.position.set(A.ox + x, A.y, A.oz + z);
        a.heading = -x * 0.06;
        a.hop = 0;
        a.i = i;
        return a;
      });
      this.t = 0;
      this.stage = { scene: A.scene, camera: A.camera, post: A.post, onTier: A.onTier, update: (dt) => this.update(dt) };
    }
    update(dt) {
      const A = this.A;
      this.t += dt;
      const t = this.t;
      const d = TT.scenes.world.darkness ? TT.scenes.world.darkness() : 0;
      A.tick(dt, { dark: Math.max(0.46, d) });
      const k = U.ease.outCubic(U.clamp(t / 2.4, 0, 1));
      this.a.forEach((a, i) => {
        const e = U.clamp((t - 0.35 - i * 0.16) / 0.5, 0, 1);
        a.root.visible = e > 0;
        a.body.position.y = (1 - U.ease.outBounce(e)) * 3.2;
        if (e >= 1 && !a.landed) {
          a.landed = true;
          A.vfx.emit({ x: a.root.position.x, y: A.y + 0.1, z: a.root.position.z, n: 8, f: 'smoke', add: false, color: '#e8dff4', speed: 1.7, flat: true, up: 0.3, life: 0.5, size: 0.3, size1: 0.9, a: 0.5, drag: 3 });
        }
        const ph = (t * 0.24 + i * 0.21) % 1;
        a.setAnim(t > 3 && ph > 0.8 ? { name: 'cheer' } : { name: 'idle' });
        a.update(dt);
      });
      const cam = A.camera, yaw = 0.16 + Math.sin(t * 0.16) * 0.12 + (1 - k) * 0.7, dist = 9.6 + (1 - k) * 7, pitch = 0.02 + (1 - k) * 0.35;
      const tx = A.ox + 0.1, ty = A.y + 1.35, tz = A.oz - 0.2;
      cam.position.set(tx + Math.sin(yaw) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist, tz + Math.cos(yaw) * Math.cos(pitch) * dist);
      cam.lookAt(tx, ty, tz);
      cam.near = 0.5;
      cam.far = 420;
      cam.fov = 34;
      cam.aspect = TT.VW / TT.VH;
      cam.setViewOffset(TT.VW, TT.VH, -TT.VW * 0.145, 0, TT.VW, TT.VH);
      cam.updateMatrixWorld();
      if (Math.random() < dt * 5) A.vfx.emit({ x: tx + (Math.random() - 0.5) * 12, y: A.y + Math.random() * 3, z: tz - 3 + Math.random() * 5, f: 'glow', colors: ['#ffd98a', '#ff9ed0'], up: 0.25, speed: 0.15, life: 3, size: 0.08, size1: 0.03 });
      A.vfx.update(dt, cam);
    }
    dispose() {
      for (const a of this.a) a.dispose();
      this.A.scene.remove(this.root);
      this.A.vfx.clear();
      this.A.camera.clearViewOffset();
      G.leaveCity(this.A.city);
    }
  }
  G.Title = Title;

  // ======================= ARÉNA-HÁTTÉR (menük, minijátékok) =======================
  // cfg: { key, dark, dim, orbit, cam: {x,y,z,yaw,pitch,dist}, offX }
  class ArenaView {
    constructor(cfg) {
      this.cfg = cfg;
      this.A = G.arena(cfg.key);
      const A = this.A;
      this.root = new T.Group();
      A.scene.add(this.root);
      this.t = 0;
      this.actors = {};
      this.post = Object.assign({}, A.post);
      this.stage = { scene: A.scene, camera: A.camera, post: this.post, onTier: A.onTier, update: (dt) => this.update(dt) };
    }
    actor(key, id, o) {
      let a = this.actors[key];
      if (a && a.id !== id) {
        a.dispose();
        a = null;
      }
      if (!a) {
        a = this.actors[key] = new G.Actor(id, Object.assign({ h: 1.98, env: this.A.env, rim: 0.7 }, o));
        this.root.add(a.root);
      }
      return a;
    }
    drop(key) {
      if (this.actors[key]) this.actors[key].dispose();
      delete this.actors[key];
    }
    // helyi → világ, a színpad közepéhez képest
    at(x, y, z) {
      const A = this.A, c = Math.cos(A.rot), s = Math.sin(A.rot);
      const wx = A.ox + x * c + z * s, wz = A.oz - x * s + z * c;
      return { x: wx, y: y + (A.y || (A.city ? A.city.standY(wx, wz) : 0)), z: wz };
    }
    put(a, x, z, head, y) {
      const p = this.at(x, 0, z);
      a.root.position.set(p.x, p.y, p.z);
      a.body.position.y = y || 0;
      a.heading = (head || 0) + this.A.rot;
      return p;
    }
    project(x, y, z) {
      const p = this.at(x, y, z);
      return G.project(p.x, p.y, p.z, this.A.camera);
    }
    update(dt) {
      const A = this.A, C = this.cfg, c = C.cam || {};
      this.t += dt;
      A.tick(dt, { dark: C.dark || 0 });
      if (A.cheer) A.cheer.value = C.cheer || 0.15;
      if (this.onFrame) this.onFrame(dt);
      for (const a of Object.values(this.actors)) a.update(dt);
      const yaw = (c.yaw || 0) + Math.sin(this.t * 0.12) * (C.orbit != null ? C.orbit : 0.25), pitch = c.pitch != null ? c.pitch : 0.12;
      const wide = TT.VW / TT.VH < 1.75 ? 1.75 / (TT.VW / TT.VH) : 1, dist = (c.dist || 11) * (C.fit ? wide : 1);
      const sh = TT.shakeOffset();
      const p = this.at((c.x || 0) + Math.sin(yaw) * Math.cos(pitch) * dist, 0, (c.z || 0) + Math.cos(yaw) * Math.cos(pitch) * dist), q = this.at(c.x || 0, 0, c.z || 0);
      const cam = A.camera, by = A.y || 0, cy = c.y != null ? c.y : 1.5;
      cam.position.set(p.x + sh.x * 0.008, by + Math.max(0.2, cy + Math.sin(pitch) * dist) + sh.y * 0.008, p.z);
      cam.lookAt(q.x, by + cy, q.z);
      cam.near = A.city ? Math.max(0.5, dist * 0.52) : 0.4;
      cam.far = 420;
      cam.fov = 34;
      cam.aspect = TT.VW / TT.VH;
      if (C.offX) cam.setViewOffset(TT.VW, TT.VH, -C.offX, 0, TT.VW, TT.VH);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      Object.assign(this.post, A.post, { expo: (A.post.expo || 1) * (1 - (C.dim || 0)), tilt: C.blur != null ? C.blur : 0.5 });
      A.vfx.update(dt, cam);
    }
    dispose() {
      for (const k of Object.keys(this.actors)) this.drop(k);
      this.A.scene.remove(this.root);
      this.A.vfx.clear();
      this.A.camera.clearViewOffset();
      if (this.A.city) G.leaveCity(this.A.city);
    }
  }
  G.ArenaView = ArenaView;

  // ======================= VAKDOBOZ =======================
  function boxFace(color) {
    return K.tex(K.canvas(256, 300, (g, w, h) => {
      const q = g.createLinearGradient(0, 0, w * 0.4, h);
      q.addColorStop(0, U.shade(color, 0.3));
      q.addColorStop(1, U.shade(color, -0.18));
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 0.25;
      g.drawImage(TT.D.halftone(), -40, h - 170, 340, 170);
      g.globalAlpha = 1;
      g.save();
      g.translate(w / 2, h * 0.43);
      g.rotate(-0.06);
      TT.D.star(g, 0, 0, 98, 52, 9, 0.2);
      g.fillStyle = '#1b1248';
      g.fill();
      TT.D.star(g, 0, -4, 90, 47, 9, 0.2);
      g.fillStyle = '#ffffff';
      g.fill();
      TT.D.text(g, '?', 0, 0, { size: 104, align: 'center', color, lw: 14, display: true });
      g.restore();
      TT.D.text(g, 'TEENY TITANS', w / 2, h - 44, { size: 31, align: 'center', display: true });
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = 6;
      g.strokeRect(8, 8, w - 16, h - 16);
    }));
  }
  class BlindBox {
    constructor(env, color) {
      this.color = color;
      this.root = new T.Group();
      this.body = new T.Group();
      this.root.add(this.body);
      const face = new T.MeshStandardMaterial({ map: boxFace(color), roughness: 0.32 });
      const side = new T.MeshStandardMaterial({ color: new T.Color(U.shade(color, -0.12)), roughness: 0.32 });
      const top = new T.MeshStandardMaterial({ color: new T.Color(U.shade(color, 0.2)), roughness: 0.32 });
      this.mats = [face, side, top];
      const m = new T.Mesh(new T.BoxGeometry(1, 1.18, 0.86).translate(0, 0.59, 0), [side, side, top, side, face, face]);
      m.castShadow = m.receiveShadow = true;
      this.body.add(m);
      this.lid = new T.Group();
      const l = new T.Mesh(new T.BoxGeometry(1.08, 0.2, 0.94).translate(0, 0.1, 0), top);
      l.castShadow = true;
      this.lid.add(l);
      const g = new K.Geo();
      for (const s of [-1, 1]) g.box(s * 0.13, 0.2, 0, 0.2, 0.1, 0.12, '#ffffff', { b: 0.03 });
      g.box(0, 0, 0, 0.14, 0.215, 0.98, '#ffffff', { b: 0 });
      const bow = new T.Mesh(g.build(), K.material(env, { key: 'arena' }));
      this.lid.add(bow);
      this.lid.position.y = 1.18;
      this.body.add(this.lid);
    }
    dispose() {
      this.root.traverse((o) => o.geometry && o.geometry.dispose());
      for (const m of this.mats) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
      if (this.root.parent) this.root.parent.remove(this.root);
    }
  }
  G.BlindBox = BlindBox;

  // ======================= JÁTÉKBOLT =======================
  class Shop {
    // items: [{color, locked}], x középpontok logikai koordinátában
    constructor(boxes) {
      const scene = this.scene = new T.Scene();
      this.env = mkEnv(1);
      scene.environment = G.envMap();
      scene.environmentIntensity = 0.7;
      scene.background = new T.Color('#5a1f6a');
      this.camera = new T.PerspectiveCamera(34, 16 / 9, 0.1, 80);
      this.L = lights(scene, { sky: '#ffe9f4', gnd: '#a0607a', hemi: 1.5, keyI: 2.3, keyP: [-4, 8, 8], rim: '#ff9ed8', rimI: 1.0, ext: 8 });
      this.onTier = tierShadow(this.L.key);
      this.post = { bloom: 0.6, thr: 0.9, tilt: 0.7, tiltC: 0.52, tiltR: 0.3, vig: 0.32, sat: 1.12, con: 1.04, expo: 1 };
      this.mat = K.material(this.env, { key: 'arena' });
      const g = new K.Geo();
      const cols = ['#ff4f81', '#3fa7ff', '#ffc93c', '#7bd65b', '#c06bff', '#ff8c42', '#2ec4b6'];
      const rnd = U.rng(9);
      // hátfal csíkos tapétával
      for (let i = -14; i <= 14; i++) g.box(i * 0.95, -1.6, -4.4, 0.95, 9, 0.3, i % 2 ? '#ff7fb0' : '#ff93bf', { b: 0 });
      g.box(0, -1.6, -4.2, 27, 1.0, 0.2, '#7a2f8a', { b: 0.04 });
      // polcok, tele dobozokkal és játékokkal
      for (let r = 0; r < 4; r++) {
        const y = 0.05 + r * 1.42;
        g.box(0, y - 0.12, -3.75, 25, 0.12, 1.1, '#fff3e0', { b: 0.03 });
        g.mat(1.5, 0, 0);
        g.box(0, y - 0.17, -3.22, 25, 0.05, 0.05, '#ffd98a', { b: 0 });
        g.mat(0, 0, 0);
        for (let x = -12; x < 12;) {
          const k = rnd();
          const c = cols[Math.floor(rnd() * cols.length)];
          if (k < 0.62) {
            const w = 0.55 + rnd() * 0.3, h = 0.6 + rnd() * 0.45;
            g.box(x + w / 2, y, -3.75 + (rnd() - 0.5) * 0.2, w, h, 0.6, c, { b: 0.04 });
            g.box(x + w / 2, y + h * 0.24, -3.42 + 0.02, w * 0.56, h * 0.44, 0.05, '#ffffff', { b: 0 });
            x += w + 0.08;
          } else if (k < 0.8) {
            g.ball(x + 0.32, y + 0.32, -3.7, 0.32, c, { seg: 12 });
            x += 0.72;
          } else {
            g.cyl(x + 0.25, y, -3.7, 0.22, 0.22, 0.5, c, { seg: 10 });
            g.ball(x + 0.25, y + 0.68, -3.7, 0.22, '#ffe0c0', { seg: 10 });
            x += 0.62;
          }
          if (rnd() < 0.12) x += 0.4;
        }
      }
      for (const s of [-1, 1]) for (const x of [4.1, 8.4, 12.4]) g.box(s * x, -1.6, -3.72, 0.16, 8, 1.14, '#ffe2c4', { b: 0.02 });
      // padló
      for (let j = 0; j < 11; j++) for (let i = -12; i < 12; i++) g.box(i + 0.5, -1.66, -3.7 + j, 1, 0.06, 1, (i + j) % 2 ? '#8a4fb0' : '#a062c8', { b: 0 });
      // pult dobogókkal
      this.X = boxes.map((b) => (b.x - 480) / 100);
      for (const x of this.X) {
        g.cyl(x, -1.6, 0, 0.98, 0.86, 1.32, '#fff6ea', { seg: 40, top: '#ffffff', dark: 0.22 });
        g.mat(1.6, 0, 0);
        g.cyl(x, -0.42, 0, 0.9, 0.9, 0.06, '#ffd23f', { seg: 40, cap: false });
        g.mat(0, 0, 0);
        g.cyl(x, -0.3, 0, 0.78, 0.78, 0.05, '#ffd23f', { seg: 40, top: '#ffe58a' });
      }
      const m = new T.Mesh(g.build(), this.mat);
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
      const s = K.sign(this.env, 'TEENY JÁTÉKBOLT', { h: 0.95, bg: null, color: '#fff2a8', outline: '#e0245e', night: 1.8 });
      s.position.set(0, 2.92, -2.95);
      scene.add(s);
      this.boxes = boxes.map((b, i) => {
        const q = new BlindBox(this.env, b.locked ? '#6a6488' : b.color);
        q.root.position.set(this.X[i], -0.25, 0);
        q.root.scale.setScalar(0.98);
        scene.add(q.root);
        q.locked = b.locked;
        return q;
      });
      this.vfx = new G.VFX(scene, { cap: 500 });
      this.t = 0;
      this.zoom = 0;
      this.stage = { scene, camera: this.camera, post: this.post, onTier: this.onTier, update: (dt, rdt) => this.update(rdt) };
    }
    open(op) {
      this.op = op;
      this.big = new BlindBox(this.env, op.box.color);
      this.scene.add(this.big.root);
      this.dropped = this.popped = false;
    }
    update(dt) {
      this.t += dt;
      this.env.uTime.value = this.t;
      const t = this.t, op = this.op;
      this.boxes.forEach((b, i) => {
        b.root.rotation.y = Math.sin(t * 0.7 + i * 1.7) * 0.42 - this.X[i] * 0.05;
        const h = Math.max(0, Math.sin(t * 1.6 + i * 2.1));
        b.root.position.y = -0.25 + (b.locked ? 0 : Math.pow(h, 6) * 0.18);
        if (!b.locked && Math.random() < dt * 1.6) this.vfx.emit({ x: this.X[i], y: 0.4, z: 0.3, r: 0.7, ry: 1.2, f: 'star4', colors: [b.color, '#ffffff'], up: 0.3, life: 0.8, size: 0.24 });
      });
      this.zoom = U.approach(this.zoom, op ? 1 : 0, dt * 3);
      const z = U.ease.inOutQuad(this.zoom);
      if (op && this.big) {
        const k = U.clamp(op.t / 0.5, 0, 1), b = this.big;
        const s = 1.35 + op.taps * 0.09 + op.shake * 0.06;
        b.root.position.set(0, -0.62 + (1 - U.ease.outBounce(k)) * 5, 3.1);
        b.root.scale.set(s * (1 + op.shake * 0.08), s * (1 - op.shake * 0.08), s);
        b.root.rotation.set(0, 0.35 * Math.sin(t * 1.1), op.shake * Math.sin(op.t * 60) * 0.13);
        if (k > 0.36 && !this.dropped) {
          this.dropped = true;
          this.vfx.emit({ x: 0, y: -0.55, z: 3.1, n: 14, f: 'smoke', add: false, color: '#ffe9f4', speed: 2.4, flat: true, up: 0.3, life: 0.5, size: 0.35, size1: 1, a: 0.6, drag: 3 });
          TT.shake(5, 0.2);
        }
        if (op.taps !== this.taps) {
          this.taps = op.taps;
          if (op.taps) this.vfx.emit({ x: 0, y: 0.9, z: 3.6, n: 10 + op.taps * 6, f: 'star4', colors: [op.box.color, '#ffffff', '#ffd23f'], speed: 3 + op.taps, life: 0.6, size: 0.4, drag: 2 });
        }
        // a rések egyre jobban világítanak
        b.lid.position.y = 1.18 + op.taps * 0.025 + (op.done ? op.burstT3 * 6 : 0);
        if (op.done) {
          op.burstT3 = (op.burstT3 || 0) + dt;
          b.lid.rotation.set(-op.burstT3 * 5, 0, op.burstT3 * 3);
          if (!this.popped) {
            this.popped = true;
            G.flash(0.9);
            G.punch(1.6);
            this.vfx.pillar(0, 0.6, 3.1, op.box.color, 1.0, 9, { life: 0.7 });
            this.vfx.wave(0, 0.8, 3.6, '#ffffff', 3.4, { flat: false, face: true });
            this.vfx.emit({ x: 0, y: 0.9, z: 3.2, n: 46, f: 'square', add: false, colors: ['#ffd23f', '#ff4f81', '#3fa7ff', '#7bd65b', '#c06bff', '#ffffff'], speed: 6, up: 4, grav: 8, life: 1.4, size: 0.16, size1: 0.16, spin: 9, hold: 0.8 });
            this.vfx.emit({ x: 0, y: 0.9, z: 3.2, n: 26, f: 'star4', colors: [op.box.color, '#ffffff'], speed: 7, life: 0.8, size: 0.6, drag: 1.6 });
          }
        } else if (op.taps && Math.random() < dt * 20 * op.taps) this.vfx.emit({ x: 0, y: 1.0, z: 3.15, r: 0.7, f: 'spark', colors: [op.box.color, '#ffe9a0'], up: 3, life: 0.5, size: 0.2, stretch: 0.3 });
      } else if (!op && this.big) {
        this.big.dispose();
        this.big = null;
        this.taps = 0;
      }
      const cam = this.camera, d = distFor(100);
      const sh = TT.shakeOffset();
      cam.position.set(Math.sin(t * 0.2) * 0.12 + sh.x * 0.01, 0.35 + z * 0.25 + sh.y * 0.01, d + z * 0.4);
      cam.lookAt(0, 0.05 + z * 0.1, 0);
      cam.aspect = TT.VW / TT.VH;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      this.post.expo = 1 - z * 0.3;
      this.post.vig = 0.32 + z * 0.35;
      this.post.tiltC = 0.52;
      this.vfx.update(dt, cam);
    }
    dispose() {
      for (const b of this.boxes) b.dispose();
      if (this.big) this.big.dispose();
      this.vfx.clear();
      G.disposeScene(this.scene);
    }
  }
  G.Shop = Shop;

  // ======================= BEJÁRHATÓ BELSŐ TEREK =======================
  // a jelenet képpontban számol (padló: x 60–900, y 318–512), itt ebből lesz méter
  const IX = (x) => (x - 480) / 58, IZ = (y) => (y - 420) / 40;
  class Interior {
    constructor(kind) {
      const scene = this.scene = new T.Scene();
      this.kind = kind;
      this.env = mkEnv(1);
      scene.environment = G.envMap();
      this.camera = new T.PerspectiveCamera(34, 16 / 9, 0.3, 200);
      const hive = kind === 'academy';
      scene.environmentIntensity = hive ? 0.5 : 0.75;
      this.L = lights(scene, hive ? { sky: '#a8a0d8', gnd: '#4a4030', hemi: 1.25, key: '#fff0d0', keyI: 2.1, keyP: [-3, 9, 6], rim: '#ffb020', rimI: 1.4, ext: 11 }
        : { sky: '#e4e0ff', gnd: '#8a70a0', hemi: 1.45, key: '#fff0dc', keyI: 2.2, keyP: [-3, 10, 7], rim: '#a8c8ff', rimI: 1.3, ext: 11 });
      this.onTier = tierShadow(this.L.key);
      this.post = { bloom: hive ? 0.7 : 0.5, thr: 0.9, tilt: 0.55, tiltC: 0.45, tiltR: 0.3, vig: 0.32, sat: 1.1, con: 1.04, expo: 1 };
      this.mat = K.material(this.env, { key: 'arena' });
      this.root = new T.Group();
      scene.add(this.root);
      this.ticks = [];
      if (hive) this.academy();
      else this.tower();
      this.vfx = new G.VFX(scene, { cap: 300 });
      this.actors = new Map();
      this.look = { x: 0, z: 0 };
      this.t = 0;
      this.stage = { scene, camera: this.camera, post: this.post, onTier: this.onTier, update: (dt, rdt) => this.update(dt, rdt) };
    }
    mesh(fn) {
      const g = new K.Geo();
      fn(g);
      const m = new T.Mesh(g.build(), this.mat);
      m.castShadow = m.receiveShadow = true;
      this.scene.add(m);
      return m;
    }
    tower() {
      const dark = TT.scenes.world.darkness ? TT.scenes.world.darkness() : 0;
      // kilátás az ablakon: az ég és a város sziluettje
      const kd = K.dayKeys(dark);
      const view = new T.Mesh(new T.PlaneGeometry(26, 9), new T.MeshBasicMaterial({ map: K.tex(K.canvas(1024, 354, (g, w, h) => {
        const q = g.createLinearGradient(0, 0, 0, h);
        q.addColorStop(0, '#' + kd.top.clone().getHexString());
        q.addColorStop(0.62, '#' + kd.mid.clone().getHexString());
        q.addColorStop(1, '#' + kd.low.clone().getHexString());
        g.fillStyle = q;
        g.fillRect(0, 0, w, h);
        const rnd = U.rng(42);
        for (let L = 0; L < 2; L++) for (let x = -10; x < w;) {
          const bw = 26 + rnd() * 46, bh = (L ? 60 : 110) + rnd() * 120;
          g.fillStyle = L ? U.mix('#4a6a98', '#141a40', dark) : U.mix('#8fb2d8', '#232c60', dark);
          g.fillRect(x, h - bh, bw, bh);
          g.fillStyle = dark > 0.4 ? '#ffd98a' : 'rgba(255,255,255,0.35)';
          for (let y = h - bh + 8; y < h - 6; y += 12) for (let wx = x + 5; wx < x + bw - 6; wx += 9) if (rnd() < 0.42) g.fillRect(wx, y, 4, 6);
          x += bw + 2;
        }
      })) }));
      view.position.set(3.4, 2.9, -9);
      this.scene.add(view);
      this.mesh((g) => {
        const W = 9.2, zB = -3.4;
        // padló: fahajópadló és nagy szőnyeg
        for (let j = 0; j < 9; j++) for (let i = 0; i < 7; i++) {
          const x0 = -W + i * 2.8 + (j % 2 ? 1.2 : 0);
          g.box(x0, -0.1, zB + 0.4 + j * 0.78, 2.76, 0.1, 0.74, ['#8f6cc4', '#8561b8', '#9a78cc'][(i * 2 + j) % 3], { b: 0 });
        }
        g.box(0, -0.14, 6.2, W * 2.4, 0.1, 5, '#6f50a0', { b: 0 });
        g.cyl(-0.2, 0, 0.35, 3.9, 3.8, 0.04, '#ff9a6a', { seg: 48 });
        g.cyl(-0.2, 0.01, 0.35, 3.3, 3.3, 0.05, '#ffd9a8', { seg: 48 });
        // a „T” a szőnyegen
        g.box(-0.2, 0.05, -0.45, 2.6, 0.025, 0.8, '#ff6b35', { b: 0 });
        g.box(-0.2, 0.05, 0.75, 0.8, 0.025, 1.7, '#ff6b35', { b: 0 });
        // hátfal ablaknyílással (x 0.6 … 8.4)
        g.box(-4.6, 0, zB, 9.8, 6.4, 0.3, '#f0ecfa', { b: 0.02, dark: 0.1 });
        g.box(4.6, 0, zB, 8.8, 1.0, 0.3, '#f0ecfa', { b: 0.02 });
        g.box(4.6, 5.1, zB, 8.8, 1.3, 0.3, '#f0ecfa', { b: 0.02 });
        g.box(8.95, 0, zB, 0.5, 6.4, 0.3, '#f0ecfa', { b: 0.02 });
        g.box(0, 0, zB + 0.18, W * 2, 0.32, 0.1, '#5a4aa0', { b: 0.02 });
        for (let i = 0; i <= 4; i++) g.box(0.4 + i * 2.08, 1.0, zB, 0.16, 4.1, 0.36, '#c8c4e4', { b: 0.03 });
        for (const y of [1.0, 5.0]) g.box(4.55, y - 0.04, zB, 8.5, 0.16, 0.4, '#c8c4e4', { b: 0.03 });
        // oldalfalak
        for (const s of [-1, 1]) g.box(s * (W + 0.15), 0, 1.4, 0.3, 6.4, 10, '#ddd6f0', { b: 0.02, dark: 0.12 });
        // tévéfal
        g.box(-6.5, 0, zB + 0.75, 3.1, 0.62, 0.7, '#5a4aa0', { b: 0.06 });
        g.box(-6.5, 0.85, zB + 0.45, 3.0, 1.75, 0.16, '#17123a', { b: 0.06 });
        // vitrin
        g.box(-2.3, 0.75, zB + 0.35, 3.9, 3.0, 0.5, '#7a4a2b', { b: 0.06 });
        g.box(-2.3, 0.92, zB + 0.45, 3.56, 2.66, 0.44, '#f6ecd8', { b: 0 });
        for (let r = 0; r < 3; r++) {
          g.box(-2.3, 0.92 + r * 0.9, zB + 0.62, 3.56, 0.07, 0.42, '#a87a4c', { b: 0.01 });
          g.mat(1.4, 0, 0);
          g.box(-2.3, 1.76 + r * 0.9, zB + 0.8, 3.4, 0.03, 0.03, '#fff0c0', { b: 0 });
          g.mat(0, 0, 0);
        }
        // kanapé
        const cz = -1.95, cx = -0.25;
        g.box(cx, 0.12, cz, 5.4, 0.42, 1.25, '#5647a8', { b: 0.14 });
        g.box(cx, 0.4, cz - 0.52, 5.4, 0.95, 0.42, '#6a5ac4', { b: 0.16 });
        for (const s of [-1, 1]) g.box(cx + s * 2.65, 0.12, cz, 0.42, 0.85, 1.3, '#6a5ac4', { b: 0.16 });
        for (let i = -1; i <= 1; i++) g.box(cx + i * 1.62, 0.5, cz + 0.1, 1.54, 0.26, 0.98, '#8272e0', { b: 0.1 });
        g.push(cx - 1.9, 0.72, cz - 0.05, 0.3, 1, -0.3);
        g.box(0, 0, 0, 0.62, 0.62, 0.2, '#ffd23f', { b: 0.09 });
        g.pop();
        // konyhapult
        g.box(6.7, 0, -1.9, 3.6, 0.98, 1.15, '#ffffff', { b: 0.06, dark: 0.12 });
        g.box(6.7, 0.98, -1.9, 3.8, 0.12, 1.3, '#ffb35c', { b: 0.04 });
        g.box(5.6, 1.1, -1.9, 0.6, 0.55, 0.5, '#ff4f5e', { b: 0.08 });
        g.cyl(6.8, 1.1, -1.8, 0.36, 0.42, 0.08, '#e8e2ff', { seg: 20 });
        g.cyl(6.8, 1.17, -1.8, 0.34, 0.34, 0.06, '#ffcf6b', { seg: 20 });
        for (let i = 0; i < 5; i++) g.cyl(6.8 + Math.cos(i * 1.25) * 0.2, 1.22, -1.8 + Math.sin(i * 1.25) * 0.2, 0.06, 0.06, 0.03, '#d62828', { seg: 8 });
        g.box(8.4, 0, -2.4, 1.0, 2.5, 0.9, '#bfe4ff', { b: 0.08 });
        g.box(7.86, 1.3, -1.92, 0.06, 0.6, 0.06, '#8894b4', { b: 0.02 });
        // növény, állólámpa
        for (const [x, z] of [[-8.3, -0.2]]) {
          g.cyl(x, 0, z, 0.32, 0.42, 0.6, '#ff8c42', { seg: 14 });
          g.mat(0, 0.6, 0);
          for (let i = 0; i < 9; i++) g.push(x, 0.6, z, i * 0.7, 1, 0.5 + (i % 3) * 0.2), g.box(0, 0, 0, 0.16, 1.3 + (i % 2) * 0.3, 0.05, i % 2 ? '#4fae4a' : '#6cc65c', { b: 0.01 }), g.pop();
          g.mat(0, 0, 0);
        }
        g.cyl(8.3, 0, 1.2, 0.3, 0.26, 0.08, '#3a3450', { seg: 16 });
        g.cyl(8.3, 0.08, 1.2, 0.04, 0.04, 2.1, '#3a3450', { seg: 8 });
        g.mat(1.35, 0, 0);
        g.cyl(8.3, 2.05, 1.2, 0.42, 0.26, 0.5, '#ffe9b0', { seg: 18, cap: false });
        g.mat(0, 0, 0);
        // edzőszőnyeg a robotnak és a kijárat
        g.box(IX(720), 0, IZ(462), 2.0, 0.05, 1.3, '#3fa7ff', { b: 0.02 });
        g.box(0, 0, IZ(516) + 0.35, 2.4, 0.045, 0.9, '#2b1e5c', { b: 0.02 });
      });
      const tv = new T.Mesh(new T.PlaneGeometry(2.8, 1.55), new T.MeshBasicMaterial({ map: K.tex(K.canvas(448, 248, (g, w, h) => {
        const q = g.createLinearGradient(0, 0, w, h);
        q.addColorStop(0, '#3fa7ff');
        q.addColorStop(1, '#c06bff');
        g.fillStyle = q;
        g.fillRect(0, 0, w, h);
        g.globalAlpha = 0.25;
        g.drawImage(TT.D.halftone(), 0, 0, w, h);
        g.globalAlpha = 1;
        TT.D.text(g, 'TT3', w / 2, h / 2 - 8, { size: 110, align: 'center', color: '#ffd23f', display: true });
        TT.D.text(g, 'CSAPATSZERKESZTŐ', w / 2, h - 36, { size: 30, align: 'center', display: true });
      })) }));
      tv.position.set(-6.5, 1.72, -2.86);
      this.scene.add(tv);
      // a vitrinben a megszerzett figurák képei
      const owned = TT.FIG_LIST.filter((f) => TT.save.owned[f.id]).slice(-18);
      const vit = new T.Mesh(new T.PlaneGeometry(3.5, 2.7), new T.MeshBasicMaterial({ transparent: true, map: K.tex(K.canvas(700, 540, (g) => {
        owned.forEach((f, i) => g.drawImage(TT.art.figureCanvas(f.id, 160, { pedestal: false }), 6 + (i % 6) * 115, 360 - Math.floor(i / 6) * 180, 118, 164));
      })) }));
      vit.position.set(-2.3, 2.28, -2.62);
      this.scene.add(vit);
      const s = K.sign(this.env, 'KIJÁRAT', { h: 0.42, bg: '#1fbf55', color: '#ffffff', night: 1.2 });
      s.position.set(0, 0.3, IZ(516) + 0.8);
      s.rotation.x = -0.75;
      this.scene.add(s);
      this.camCfg = { y: 1.15, dist: 13.4, pitch: 0.4, zoff: -0.55, xk: 0.42 };
    }
    academy() {
      this.scene.background = new T.Color('#120e1e');
      const zB = -3.2;
      this.mesh((g) => {
        const W = 9.4;
        for (let j = 0; j < 11; j++) for (let i = -10; i < 10; i++) g.box(i + 0.5, -0.1, zB + 0.6 + j, 1, 0.1, 1, (i + j) % 2 ? '#4a4560' : '#5a5474', { b: 0 });
        g.box(0, 0, zB, W * 2, 7, 0.3, '#3a3450', { b: 0.02, dark: 0.2 });
        for (const s of [-1, 1]) g.box(s * (W + 0.15), 0, 1.6, 0.3, 7, 10, '#322d46', { b: 0.02, dark: 0.2 });
        // sárga–fekete csík
        for (let i = -19; i < 19; i++) g.prism([[i * 0.5, 0.1], [i * 0.5 + 0.25, 0.1], [i * 0.5 + 0.45, 0.42], [i * 0.5 + 0.2, 0.42]], zB + 0.15, zB + 0.2, '#ffc21f');
        // hatszögek a falon
        for (let i = 0; i < 22; i++) {
          const x = -8.8 + (i % 11) * 1.76 + (i > 10 ? 0.88 : 0), y = 4.6 + (i > 10 ? 1.4 : 0);
          if (Math.abs(x) < 2.4) continue;
          const p = [];
          for (let k = 0; k < 6; k++) p.push([x + Math.cos((k * Math.PI) / 3 + Math.PI / 6) * 0.8, y + Math.sin((k * Math.PI) / 3 + Math.PI / 6) * 0.8]);
          g.mat(i % 5 === 0 ? 1.2 : 0, 0, 0);
          g.prism(p, zB + 0.12, zB + 0.22, i % 5 === 0 ? '#e09a10' : '#463f60');
          g.mat(0, 0, 0);
        }
        // nagy H jelvény
        const hx = (r) => [0, 1, 2, 3, 4, 5].map((k) => [Math.cos((k * Math.PI) / 3 + Math.PI / 6) * r, 4.35 + Math.sin((k * Math.PI) / 3 + Math.PI / 6) * r]);
        g.prism(hx(1.62), zB + 0.15, zB + 0.3, '#16121f');
        g.mat(1.3, 0, 0);
        g.prism(hx(1.45), zB + 0.3, zB + 0.38, '#ffc21f');
        g.mat(0, 0, 0);
        for (const s of [-1, 1]) g.box(s * 0.5, 3.62, zB + 0.42, 0.36, 1.46, 0.12, '#16121f', { b: 0.02 });
        g.box(0, 4.18, zB + 0.42, 0.8, 0.34, 0.12, '#16121f', { b: 0.02 });
        // ajtók
        for (const [x, w, c] of [[0, 1.7, '#a0202c'], [IX(830), 1.5, '#3f4c6a']]) {
          g.box(x, 0, zB + 0.2, w + 0.4, 2.35, 0.3, '#16121f', { b: 0.05 });
          g.box(x, 0, zB + 0.38, w, 2.1, 0.12, c, { b: 0.05 });
          g.box(x, 0.12, zB + 0.45, 0.05, 1.9, 0.05, '#16121f', { b: 0 });
          g.mat(1.8, 0, 0);
          g.box(x, 2.18, zB + 0.42, w, 0.07, 0.06, '#ffb41f', { b: 0 });
          g.ball(x + w * 0.38, 1.0, zB + 0.48, 0.08, '#ffd23f', { seg: 8 });
          g.mat(0, 0, 0);
        }
        // szekrények
        for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
          const x = s * (1.75 + i * 0.66) + (s > 0 ? 0 : 0);
          if (s > 0 && x > 4.6) continue;
          g.box(x, 0, zB + 0.42, 0.62, 2.0, 0.5, i % 2 ? '#7c88a4' : '#8f9cb8', { b: 0.04 });
          for (let k = 0; k < 3; k++) g.box(x, 1.55 + k * 0.1, zB + 0.68, 0.34, 0.035, 0.02, '#2a2838', { b: 0 });
          g.box(x + 0.2, 0.95, zB + 0.69, 0.05, 0.2, 0.05, '#ffc21f', { b: 0 });
        }
        // padok és tankönyvkupacok
        for (const [x, z] of [[-6.8, 1.0], [6.9, 1.2]]) {
          g.box(x, 0.42, z, 1.9, 0.12, 0.6, '#c8923a', { b: 0.03 });
          for (const s of [-1, 1]) g.box(x + s * 0.75, 0, z, 0.12, 0.42, 0.5, '#2a2838', { b: 0.02 });
          for (let i = 0; i < 3; i++) g.box(x - 0.4 + i * 0.03, 0.54 + i * 0.11, z, 0.5, 0.1, 0.36, ['#a0202c', '#2f5aa8', '#ffc21f'][i], { b: 0.01 });
        }
        g.box(0, 0, IZ(516) + 0.35, 2.4, 0.045, 0.9, '#16121f', { b: 0.02 });
        for (const x of [-7.8, 7.8]) {
          g.mat(1.7, 0, 0);
          g.cyl(x, 3.0, zB + 0.35, 0.22, 0.22, 0.5, '#ffd98a', { seg: 12 });
          g.mat(0, 0, 0);
          g.cyl(x, 2.9, zB + 0.35, 0.3, 0.3, 0.1, '#16121f', { seg: 12 });
          g.cyl(x, 3.5, zB + 0.35, 0.3, 0.3, 0.1, '#16121f', { seg: 12 });
        }
      });
      for (const [txt, x] of [['VIZSGATEREM', 0], ['BÜNTETŐTEREM', IX(830)]]) {
        const s = K.sign(this.env, txt, { h: 0.46, bg: '#ffc21f', color: '#16121f', outline: null, night: 1.15 });
        s.position.set(x, 2.68, zB + 0.5);
        this.scene.add(s);
      }
      this.board = new T.Mesh(new T.PlaneGeometry(2.3, 1.6), new T.MeshBasicMaterial());
      this.board.position.set(IX(165) - 0.1, 1.9, zB + 0.3);
      this.scene.add(this.board);
      const s = K.sign(this.env, 'KIJÁRAT', { h: 0.42, bg: '#1fbf55', color: '#ffffff', night: 1.2 });
      s.position.set(0, 0.3, IZ(516) + 0.8);
      s.rotation.x = -0.75;
      this.scene.add(s);
      this.camCfg = { y: 1.2, dist: 13.2, pitch: 0.36, zoff: -0.5, xk: 0.42 };
    }
    setBoard(best, clears) {
      const key = best + ':' + clears;
      if (this.bk === key || !this.board) return;
      this.bk = key;
      const c = K.canvas(368, 256, (g, w, h) => {
        g.fillStyle = '#8b5a2b';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#1f4030';
        g.fillRect(14, 14, w - 28, h - 28);
        TT.D.text(g, 'VIZSGA', w / 2, 60, { size: 40, align: 'center', color: '#eafff0', stroke: false, display: true });
        for (let i = 0; i < 5; i++) {
          TT.D.star(g, 68 + i * 58, 130, 25, 11, 5);
          g.fillStyle = i < best ? '#ffd23f' : 'rgba(255,255,255,0.18)';
          g.fill();
        }
        TT.D.text(g, 'Kitűnő: ' + clears, w / 2, 204, { size: 32, align: 'center', color: '#eafff0', stroke: false });
      });
      this.board.material.map = K.tex(c);
      this.board.material.needsUpdate = true;
    }

    // szereplők: s = { key, id, x, y (képpont), h, head, moving, walk, hop, paint, anim }
    sync(list) {
      const used = new Set();
      for (const s of list) {
        used.add(s.key);
        let a = this.actors.get(s.key);
        if (a && (a.id !== s.id || a.pk !== s.paint)) {
          a.dispose();
          a = null;
        }
        if (!a) {
          a = new G.Actor(s.id, { h: s.h || 1.62, env: this.env, paint: s.paint, rim: 0.5 });
          a.pk = s.paint;
          a.heading = s.head || 0;
          this.root.add(a.root);
          this.actors.set(s.key, a);
        }
        a.s = s;
      }
      for (const [k, a] of this.actors) if (!used.has(k)) {
        a.dispose();
        this.actors.delete(k);
      }
    }
    update(dt, rdt) {
      this.t += dt;
      this.env.uTime.value = this.t;
      if (this.onSync) this.onSync();
      for (const a of this.actors.values()) {
        const s = a.s;
        a.root.position.set(IX(s.x), 0, IZ(s.y));
        let dh = (s.head || 0) - a.heading;
        dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        a.heading += dh * (1 - Math.exp(-dt * 12));
        a.setAnim(s.anim || { name: 'idle' });
        a.wk = U.approach(a.wk || 0, s.moving ? 1 : 0, dt * 7);
        a.walk(s.walk || 0, a.wk);
        if (s.hop) a.body.position.y = s.hop;
        a.update(dt);
      }
      const f = this.focus || { x: 480, y: 420 }, C = this.camCfg, L = this.look;
      const e = 1 - Math.exp(-rdt * 4);
      const wide = TT.VW / TT.VH > 1.75 ? 1 : 1.75 / (TT.VW / TT.VH);
      const zoom = TT.ui.overlayActive() && TT.ui.top().kind === 'dialog' ? 0.68 : 1;
      this.zm = U.lerp(this.zm || 1, zoom, e);
      const lim = zoom < 1 ? 0.95 : C.xk;
      this.lk = U.lerp(this.lk || C.xk, lim, e);
      L.x = U.lerp(L.x, IX(f.x) * this.lk, e);
      L.z = U.lerp(L.z, IZ(f.y) * 0.3, e);
      const cam = this.camera, d = C.dist * this.zm * Math.min(1.25, wide);
      cam.position.set(L.x * 0.86, C.y + Math.sin(C.pitch) * d, L.z + C.zoff + Math.cos(C.pitch) * d);
      cam.lookAt(L.x, C.y, L.z + C.zoff);
      cam.aspect = TT.VW / TT.VH;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      this.vfx.update(dt, cam);
    }
    // képpont-hely → képernyő
    project(x, y, h) { return G.project(IX(x), h || 0, IZ(y), this.camera); }
    dispose() {
      for (const a of this.actors.values()) a.dispose();
      this.actors.clear();
      this.vfx.clear();
      G.disposeScene(this.scene);
    }
  }
  G.Interior = Interior;
})(window.TT);
