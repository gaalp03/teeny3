'use strict';
// 3D színpadok a játékmódokhoz: stúdió (memória, kvíz, szerencsekerék), a Rébusz Torony táblája, a Menta Gyár.
(function (TT) {
  const T = window.THREE;
  if (!T || !TT.g3) return;
  const G = TT.g3, U = TT.U, K = G.kit;
  const TAN = Math.tan((17 * Math.PI) / 180);
  const distFor = (px) => TT.VH / (2 * TAN * px);
  const turn = (a, h, dt, k) => {
    const d = Math.atan2(Math.sin(h - a.heading), Math.cos(h - a.heading));
    a.heading += d * (1 - Math.exp(-dt * (k || 12)));
  };

  // ======================= STÚDIÓ =======================
  // rögzített kamera: 1 egység = S képpont, a talp vonala a képernyő FY magasságában
  const S = 100, FY = 486;
  class Studio {
    constructor(kind, o) {
      this.o = o = Object.assign({ a: '#5a3aff', b: '#120836', floor: '#2a1c6e', trim: '#ffd23f', rays: 14 }, o || {});
      this.A = G.arenaBase({ sky: '#e4dcff', gnd: '#6a4a90', hemi: 1.35, key: '#fff4e6', keyI: 2.2, keyP: [-4, 8, 8], rim: o.a, rimI: 2.2, envI: 0.7, bg: o.b, post: { bloom: 0.7, thr: 0.86, tilt: 0, vig: 0.4 } });
      const A = this.A, scene = this.scene = A.scene;
      this.u = { a: { value: new T.Color(o.a) }, b: { value: new T.Color(o.b) }, t: { value: 0 }, k: { value: 1 }, n: { value: o.rays } };
      const bg = G.raysMesh(this.u);
      bg.position.set(0, 2.2, -6);
      scene.add(bg);
      const bulbs = [];
      A.mesh((g) => {
        // színpad és lépcsője
        g.cyl(0, -0.3, -1, 7.6, 7.6, 0.3, o.floor, { seg: 72, top: U.shade(o.floor, 0.16), dark: 0.4 });
        g.cyl(0, -0.62, -1, 8.4, 8.4, 0.32, U.shade(o.floor, -0.25), { seg: 72, dark: 0.4 });
        g.mat(1.6, 0, 0);
        g.cyl(0, -0.05, -1, 7.63, 7.63, 0.035, o.trim, { seg: 72, cap: false });
        g.mat(0, 0, 0);
        if (kind !== 'wheel') for (const s of [-1, 1]) {
          // redőzött függöny két oldalt
          for (let i = 0; i < 9; i++) g.cyl(s * (7.4 + i * 0.52), -0.6, -3.6 + (i % 2) * 0.22, 0.34, 0.4, 9, i % 2 ? o.curtain || '#c0204a' : U.shade(o.curtain || '#c0204a', -0.16), { seg: 10, cap: false, dark: 0.2 });
        }
      });
      const n = 40;
      for (let i = 0; i <= n; i++) {
        const a = Math.PI * (0.02 + (0.96 * i) / n);
        bulbs.push([Math.cos(a) * 8.05, -0.27, -1 + Math.sin(a) * 8.05]);
      }
      if (kind === 'wheel') this.wheel(o, bulbs);
      const bm = this.bulbs = new T.InstancedMesh(new T.SphereGeometry(0.085, 10, 8), new T.MeshBasicMaterial({ toneMapped: false }), bulbs.length);
      const m = new T.Matrix4();
      bulbs.forEach((b, i) => {
        m.makeTranslation(b[0], b[1], b[2]);
        bm.setMatrixAt(i, m);
        bm.setColorAt(i, new T.Color(o.trim));
      });
      bm.frustumCulled = false;
      scene.add(bm);
      for (const [x, c] of o.cones || [[-4.2, '#ff8ce0'], [4.2, '#7fd8ff']]) {
        const c3 = G.arenaCone(A, x, 7.2, -1.2, c, 8, 1.9);
        c3.rotation.z = -x * 0.05;
        c3.material.uniforms.k.value = 0.22;
      }
      if (o.sign) {
        const s = K.sign(A.env, o.sign, { h: o.signH || 0.9, bg: null, color: '#fff2a8', outline: o.signC || '#e0245e', night: 1.7 });
        s.position.set(0, o.signY || 4.1, -4.4);
        scene.add(s);
      }
      this.actors = {};
      this.t = 0;
      this.stage = { scene, camera: A.camera, post: A.post, onTier: A.onTier, update: (dt) => this.update(dt) };
    }

    wheel(o, bulbs) {
      const A = this.A, y = this.wy = (FY - 262) / S, R = 1.6;
      A.mesh((g) => {
        for (const s of [-1, 1]) {
          g.push(s * 0.75, 0, -0.75, 0, 1, 0, s * 0.28);
          g.box(0, 0, 0, 0.26, y + 0.25, 0.3, '#ffb31f', { b: 0.05 });
          g.pop();
        }
        g.box(0, 0, -0.7, 3.0, 0.24, 1.0, '#e0245e', { b: 0.06 });
        g.push(0, y, -0.35, 0, 1, Math.PI / 2);
        g.cyl(0, -0.12, 0, R + 0.2, R + 0.2, 0.3, '#ffb31f', { seg: 64, top: '#ffd76a' });
        g.pop();
      });
      this.disc = new T.Mesh(new T.CylinderGeometry(R, R, 0.16, 72).rotateX(Math.PI / 2), [
        new T.MeshStandardMaterial({ color: '#3a1c70', roughness: 0.4 }),
        new T.MeshStandardMaterial({ map: K.tex(o.face), roughness: 0.3 }),
        new T.MeshStandardMaterial({ color: '#3a1c70' }),
      ]);
      this.disc.position.set(0, y, 0.04);
      this.disc.castShadow = true;
      A.scene.add(this.disc);
      A.mesh((g) => {
        g.push(0, y, 0.12, 0, 1, Math.PI / 2);
        g.cyl(0, 0, 0, 0.36, 0.3, 0.14, '#ffd23f', { seg: 32, top: '#fff0a0' });
        g.pop();
        // mutató
        g.prism([[-0.2, y + R + 0.34], [0.2, y + R + 0.34], [0, y + R - 0.16]], 0.14, 0.3, '#ffffff');
      });
      for (let i = 0; i < 24; i++) bulbs.push([Math.cos((i / 24) * 6.2832) * (R + 0.1), y + Math.sin((i / 24) * 6.2832) * (R + 0.1), 0]);
    }

    // figura egy képpont-helyen: { x, foot, h, yaw, anim, paint, tilt }
    act(key, id, o) {
      let a = this.actors[key];
      if (a && a.id !== id) {
        a.dispose();
        a = null;
      }
      if (!a) {
        a = this.actors[key] = new G.Actor(id, { h: o.h || 2, env: this.A.env, paint: o.paint, rim: 0.8 });
        a.heading = o.yaw || 0;
        this.scene.add(a.root);
      }
      a.o2 = o;
      a.root.position.set((o.x - 480) / S, (FY - (o.foot || FY)) / S, o.z || 0);
      a.setAnim(o.anim || { name: 'idle' });
    }
    // képpont → világ (z = 0 sík)
    at(px, py) { return { x: (px - 480) / S, y: (FY - py) / S, z: 0.3 }; }
    update(dt) {
      this.t += dt;
      const A = this.A, t = this.t;
      A.tick(dt);
      this.u.t.value = t;
      for (const a of Object.values(this.actors)) {
        turn(a, a.o2.yaw || 0, dt);
        a.update(dt);
      }
      if (this.disc) this.disc.rotation.z = -(this.rot || 0);
      const c = new T.Color(), on = new T.Color(this.o.trim).multiplyScalar(2.2), off = new T.Color(this.o.trim).multiplyScalar(0.35);
      const step = Math.floor(t * (this.fast ? 14 : 4));
      if (step !== this.st) {
        this.st = step;
        for (let i = 0; i < this.bulbs.count; i++) this.bulbs.setColorAt(i, c.copy((i + step) % 3 ? off : on));
        this.bulbs.instanceColor.needsUpdate = true;
      }
      if (Math.random() < dt * 5) A.vfx.emit({ x: (Math.random() - 0.5) * 13, y: Math.random() * 4.4, z: -2 + Math.random() * 3, f: 'star4', colors: [this.o.trim, '#ffffff', this.o.a], up: 0.15, speed: 0.1, life: 1.8, size: 0.16 });
      const cam = A.camera, sh = TT.shakeOffset(), cy = (FY - 270) / S, d = distFor(S);
      cam.position.set(Math.sin(t * 0.25) * 0.16 + sh.x * 0.01, cy + 0.35 + sh.y * 0.01, d);
      cam.lookAt(0, cy, 0);
      cam.aspect = TT.VW / TT.VH;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      A.vfx.update(dt, cam);
    }
    dispose() {
      for (const a of Object.values(this.actors)) a.dispose();
      this.A.vfx.clear();
      G.disposeScene(this.scene);
    }
  }
  G.Studio = Studio;

  // ======================= RÉBUSZ TORONY: TÁBLA =======================
  const COLS = 7, ROWS = 5, BZ = 1.02;
  const BX = (c) => c - 3, BY = (r) => (r - 2) * BZ;
  class Board {
    constructor(tiles) {
      const A = this.A = G.arenaBase({ fog: '#0a1a2c', fogN: 12, fogF: 34, sky: '#b4ffd8', gnd: '#3a2a70', hemi: 1.2, key: '#fff6e6', keyI: 2.3, keyP: [-5, 10, 6], rim: '#a060ff', rimI: 2.4, envI: 0.65, post: { bloom: 0.75, thr: 0.84, tilt: 0.35, tiltC: 0.5, tiltR: 0.42, vig: 0.42 } });
      Object.assign(A.key.shadow.camera, { left: -6, right: 6, top: 5, bottom: -5 });
      const scene = this.scene = A.scene;
      this.tiles = tiles;
      const qtex = (bg, fg, ch) => K.tex(K.canvas(128, 128, (g) => {
        g.fillStyle = bg;
        g.fillRect(0, 0, 128, 128);
        TT.D.text(g, ch, 64, 68, { size: 92, align: 'center', color: fg, stroke: false, display: true });
      }));
      A.mesh((g) => {
        // vastag, lebegő alaplap neon peremmel
        g.box(0, -0.72, 0, COLS + 0.7, 0.5, ROWS * BZ + 0.7, '#152840', { b: 0.12, dark: 0.35 });
        g.mat(1.7, 0, 0);
        for (const s of [-1, 1]) {
          g.box(0, -0.26, s * (ROWS * BZ * 0.5 + 0.22), COLS + 0.56, 0.06, 0.06, '#3dff8a', { b: 0 });
          g.box(s * (COLS / 2 + 0.22), -0.26, 0, 0.06, 0.06, ROWS * BZ + 0.5, '#3dff8a', { b: 0 });
        }
        g.mat(0, 0, 0);
        g.cyl(0, -3.6, 0, 1.4, 3.0, 2.9, '#1a3350', { seg: 8, dark: 0.6 });
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
          const t = tiles[r][c].t, x = BX(c), z = BY(r);
          const col = t === 'heal' ? '#2a7a5a' : t === 'trap' ? '#5a2c48' : (c + r) % 2 ? '#3f6f92' : '#345c7e';
          g.box(x, -0.22, z, 0.95, 0.22, 0.95 * BZ, col, { b: 0.05, dark: 0.35 });
          if (t === 'trap') {
            for (const [a, b] of [[-0.24, -0.2], [0.24, -0.2], [0, 0.02], [-0.24, 0.24], [0.24, 0.24]]) g.cyl(x + a, 0, z + b, 0.09, 0.005, 0.3, '#ff6a7a', { seg: 6, cap: false });
          } else if (t === 'heal') {
            g.mat(1.5, 0, 0);
            g.box(x, 0, z, 0.5, 0.03, 0.17, '#7bffb0', { b: 0 });
            g.box(x, 0, z, 0.17, 0.032, 0.5, '#7bffb0', { b: 0 });
            g.mat(0, 0, 0);
          } else if (t === 'wall') {
            // kristálycsoport
            g.mat(0.5, 0, 1);
            g.cyl(x, 0, z, 0.34, 0.4, 0.62, '#25b066', { seg: 6, dark: 0.45, cap: false });
            g.cyl(x, 0.62, z, 0.4, 0.02, 0.5, '#6dffa8', { seg: 6, cap: false });
            for (const [a, b, h, k] of [[-0.3, 0.2, 0.5, 0.16], [0.3, 0.22, 0.4, 0.15], [0.24, -0.26, 0.6, 0.15]]) {
              g.cyl(x + a, 0, z + b, k, k * 1.1, h * 0.6, '#1f9a58', { seg: 5, cap: false, dark: 0.4 });
              g.cyl(x + a, h * 0.6, z + b, k * 1.1, 0.01, h * 0.55, '#4df094', { seg: 5, cap: false });
            }
            g.mat(0, 0, 0);
          }
        }
      });
      // forgó kulcs-érmék
      this.keys = [];
      const gold = new T.MeshStandardMaterial({ color: '#ffb31f', roughness: 0.25, metalness: 0.35, emissive: '#7a4a00' });
      const face = new T.MeshStandardMaterial({ map: qtex('#ffd23f', '#7a4a00', '?'), roughness: 0.3, emissive: '#ffffff', emissiveIntensity: 0.45 });
      face.emissiveMap = face.map;
      const gface = new T.MeshStandardMaterial({ map: qtex('#2ecc71', '#eafff1', '✓'), roughness: 0.3, emissive: '#ffffff', emissiveIntensity: 0.35 });
      gface.emissiveMap = gface.map;
      const geo = new T.CylinderGeometry(0.3, 0.3, 0.09, 36).rotateY(Math.PI / 2).rotateX(Math.PI / 2);
      tiles.forEach((row, r) => row.forEach((tl, c) => {
        if (tl.t !== 'key') return;
        const m = new T.Mesh(geo, [gold, face, face]);
        m.castShadow = true;
        scene.add(m);
        this.keys.push({ m, tl, x: BX(c), z: BY(r), gface, gold });
      }));
      // kijelölések
      const plane = new T.PlaneGeometry(0.9, 0.9 * BZ).rotateX(-Math.PI / 2);
      const hmap = K.tex(K.canvas(128, 128, (g) => {
        g.fillStyle = 'rgba(255,255,255,0.42)';
        TT.D.rr(g, 6, 6, 116, 116, 18);
        g.fill();
        g.lineWidth = 9;
        g.strokeStyle = '#ffffff';
        g.stroke();
      }));
      this.hl = Array.from({ length: 24 }, () => {
        const m = new T.Mesh(plane, new T.MeshBasicMaterial({ map: hmap, transparent: true, depthWrite: false, toneMapped: false }));
        m.renderOrder = 4;
        m.visible = false;
        scene.add(m);
        return m;
      });
      // háttér: csillagos ég és lebegő, világító kérdőjelek
      const sky = K.sky(), u = sky.userData.u;
      u.top.value.set('#050416');
      u.mid.value.set('#141a4a');
      u.low.value.set('#1c6a5a');
      u.night.value = 1;
      u.cloud.value = 0.5;
      u.cloudCol.value.set('#2a2468');
      scene.add(sky);
      A.ticks.push((dt, t) => {
        u.t.value = t * 2;
        sky.position.copy(A.camera.position);
      });
      this.marks = Array.from({ length: 14 }, (_, i) => {
        const c = i % 2 ? '#7bff9b' : '#c08cff';
        const s = K.sign(A.env, '?', { h: 0.9 + (i % 3) * 0.5, bg: null, color: c, outline: '#1a1050', night: 1.2 });
        const a = Math.PI + (i / 13) * Math.PI, r = 7.5 + (i % 4) * 1.9;
        s.userData.b = [Math.cos(a) * r * 1.15, -2.6 + (i % 5) * 1.0, Math.sin(a) * r * 0.9 - 1.5, i];
        scene.add(s);
        return s;
      });
      this.bubble = new T.Mesh(new T.SphereGeometry(0.72, 28, 20), new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: A.env.uTime, k: { value: 0 } },
        vertexShader: 'varying vec3 n, e, p; void main(){ p = position; vec4 q = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; e = -q.xyz; gl_Position = projectionMatrix * q; }',
        fragmentShader: 'varying vec3 n, e, p; uniform float t, k; void main(){ float f = pow(1.0 - abs(dot(normalize(n), normalize(e))), 2.0); float h = smoothstep(0.82, 1.0, sin(p.y * 22.0 - t * 4.0)); gl_FragColor = vec4(mix(vec3(0.35, 0.85, 1.0), vec3(1.0), k), f * 1.1 + h * 0.18 + k * 0.6 + 0.07); }',
      }));
      this.bubble.renderOrder = 8;
      scene.add(this.bubble);
      this.act = new Map();
      this.t = 0;
      this.stage = { scene, camera: A.camera, post: A.post, onTier: A.onTier, update: (dt) => this.update(dt) };
    }

    pos(c, r, h) { return { x: BX(c), y: h || 0, z: BY(r) }; }
    project(c, r, h) { return G.project(BX(c), h || 0, BY(r), this.A.camera); }
    // logikai képernyőpont → mező
    pick(x, y) {
      const cam = this.A.camera;
      const v = new T.Vector3(((x - TT.L) / TT.VW) * 2 - 1, 1 - ((y - TT.TOP) / TT.VH) * 2, 0.5).unproject(cam).sub(cam.position);
      const k = -cam.position.y / v.y;
      if (k <= 0) return null;
      const c = Math.round(cam.position.x + v.x * k + 3), r = Math.round((cam.position.z + v.z * k) / BZ + 2);
      return c < 0 || r < 0 || c >= COLS || r >= ROWS ? null : { c, r };
    }

    sync(sc) {
      const t = this.t;
      let i = 0;
      const mark = (c, r, col, a) => {
        const m = this.hl[i++];
        if (!m) return;
        m.visible = true;
        m.position.set(BX(c), 0.03, BY(r));
        m.material.color.set(col).multiplyScalar(1.5);
        m.material.opacity = a;
      };
      const pulse = 0.5 + Math.sin(t * 6) * 0.5;
      if (sc.sel) mark(sc.sel.x, sc.sel.y, '#ffd23f', 0.95);
      for (const [k, path] of sc.moveMap) if (path.length) mark(k % COLS, Math.floor(k / COLS), '#3fa7ff', 0.5 + pulse * 0.25);
      for (const o of sc.targets) mark(o.x, o.y, '#ff3b4a', 0.65 + pulse * 0.35);
      for (; i < this.hl.length; i++) this.hl[i].visible = false;
      this.bubble.visible = false;
      for (const p of sc.pieces) {
        let a = this.act.get(p);
        if (!a) {
          a = new G.Actor(p.id, { h: p.boss ? 1.3 : 1.12, env: this.A.env, paint: p.side === 0 ? TT.paintOf(p.id) : null, rim: 0.8, rimC: p.side ? '#ff9ab0' : '#a8d8ff' });
          a.heading = p.side ? -1 : 1;
          this.scene.add(a.root);
          this.act.set(p, a);
        }
        const dead = !p.alive;
        a.root.visible = !dead || p.dying > 0;
        if (!a.root.visible) continue;
        let ox = 0, oz = 0, jump = 0, an = { name: 'idle' };
        const m = p.anim;
        let head = p.side ? -0.95 : 0.95;
        if (m) {
          const k = m.t < 0.2 ? (-m.t / 0.2) * 0.25 : m.t < 0.34 ? -0.25 + ((m.t - 0.2) / 0.14) * 1.25 : 1 - U.clamp((m.t - 0.34) / 0.4, 0, 1);
          if (m.kind === 'melee') {
            ox = m.dx * 0.42 * k;
            oz = m.dy * 0.42 * k;
          }
          head = Math.atan2(m.dx, m.dy);
          an = { name: 'ability', slot: 0, p: U.clamp(m.t / 0.8, 0, 1) };
        } else if (p.hurt > 0) an = { name: 'hurt', t: 0.35 - p.hurt };
        const dx = p.vx - (a.px == null ? p.vx : a.px), dz = p.vy - (a.pz == null ? p.vy : a.pz);
        a.px = p.vx;
        a.pz = p.vy;
        const mv = Math.hypot(dx, dz) > 0.0005;
        if (mv) {
          head = Math.atan2(dx, dz);
          jump = Math.abs(Math.sin(t * 13)) * 0.16;
        }
        if (dead) an = { name: 'ko', t: 0.8 - p.dying };
        a.setAnim(an);
        a.head = head;
        a.root.position.set(BX(p.vx) + ox, jump, BY(p.vy) + oz);
        a.flash = p.flash > 0 ? 0.8 : 0;
        a.alpha = dead ? U.clamp(p.dying / 0.6, 0, 1) : 1;
        const g = p.side === 0 && p.acted && sc.state === 'player' ? 0.5 : 1;
        a.u.uTint.value.setRGB(g, g, g * 1.1);
        if (p.boss && !dead && sc.shielded()) {
          this.bubble.visible = true;
          this.bubble.position.set(a.root.position.x, 0.62 + jump, a.root.position.z);
          this.bubble.scale.setScalar(1 + Math.sin(t * 3) * 0.03 + sc.shieldFlash * 0.12);
          this.bubble.material.uniforms.k.value = Math.min(1, sc.shieldFlash * 1.6);
        }
      }
      for (const k of this.keys) {
        k.m.position.set(k.x, 0.42 + Math.sin(t * 2.4 + k.x) * 0.06, k.z);
        k.m.rotation.y = Math.sin(t * 1.6 + k.x) * 0.7;
        if (k.tl.got && !k.done) {
          k.done = true;
          k.m.material = [k.gold, k.gface, k.gface];
        }
        // ha épp áll rajta valaki, a kulcs a feje fölé emelkedik
        const on = sc.pieces.some((p) => p.alive && Math.abs(BX(p.vx) - k.x) < 0.4 && Math.abs(BY(p.vy) - k.z) < 0.4);
        k.up = U.lerp(k.up || 0, on ? 1 : 0, 0.12);
        k.m.position.y += k.up * 1.5;
        k.m.scale.setScalar(1 - k.up * 0.35);
        k.m.visible = !(on && k.tl.got);
        if (!k.tl.got && Math.random() < 0.07) this.A.vfx.emit({ x: k.x, y: 0.4, z: k.z, r: 0.4, f: 'star4', color: '#ffe58a', up: 0.5, life: 0.7, size: 0.2 });
      }
    }

    // ---------- események a jelenetből ----------
    burst(c, r, h, o) { this.A.vfx.emit(Object.assign({ x: BX(c), y: h, z: BY(r) }, o)); }
    strike(att, def, ranged) {
      const V = this.A.vfx, c = TT.TYPES[att.fig.type].color;
      const a = { x: BX(att.vx), y: 0.7, z: BY(att.vy) }, b = { x: BX(def.vx), y: 0.6, z: BY(def.vy) };
      if (ranged && V.beam) V.beam(a, b, c, 0.14, 0.28);
      V.flashDisc(b.x, b.y, b.z + 0.2, c, 0.8);
      V.wave(b.x, 0.05, b.z, c, 1.5, { life: 0.45 });
      V.emit({ x: b.x, y: b.y, z: b.z, n: 14, f: 'spark', colors: [c, '#ffffff'], speed: 4, life: 0.4, size: 0.3, stretch: 0.4, drag: 2 });
      TT.shake(4, 0.15);
    }

    update(dt) {
      this.t += dt;
      const A = this.A, t = this.t;
      A.tick(dt);
      if (this.src) this.sync(this.src);
      for (const a of this.act.values()) {
        turn(a, a.head || 0, dt, 14);
        a.update(dt);
      }
      for (const s of this.marks) {
        const b = s.userData.b;
        s.position.set(b[0], b[1] + Math.sin(t * 0.6 + b[3]) * 0.3, b[2]);
        s.rotation.y = Math.sin(t * 0.5 + b[3] * 1.3) * 0.5;
      }
      if (Math.random() < dt * 6) A.vfx.emit({ x: (Math.random() - 0.5) * 11, y: -1 + Math.random() * 3, z: -3 + Math.random() * 6, f: 'glow', colors: ['#7bffb0', '#c08cff'], up: 0.3, speed: 0.1, life: 2.4, size: 0.1, size1: 0.02 });
      const cam = A.camera, sh = TT.shakeOffset(), P = 0.86, d = distFor(91) * 1.02;
      const yaw = Math.sin(t * 0.22) * 0.05;
      cam.position.set(Math.sin(yaw) * d * Math.cos(P) + sh.x * 0.01, Math.sin(P) * d + sh.y * 0.01, Math.cos(yaw) * Math.cos(P) * d + 0.15);
      cam.lookAt(0, 0, 0.15);
      cam.aspect = TT.VW / TT.VH;
      cam.setViewOffset(TT.VW, TT.VH, 0, 4, TT.VW, TT.VH);
      cam.updateMatrixWorld();
      A.vfx.update(dt, cam);
    }
    dispose() {
      for (const a of this.act.values()) a.dispose();
      this.A.vfx.clear();
      G.disposeScene(this.scene);
    }
  }
  G.Board = Board;

  // ======================= MENTA GYÁR =======================
  const FX = (px) => px / 32, YAW = { '>': 0, '<': Math.PI, '^': Math.PI / 2, v: -Math.PI / 2 };
  class Factory {
    constructor(grid, sc) {
      this.sc = sc;
      const A = this.A = G.arenaBase({ fog: '#0c2628', fogN: 18, fogF: 40, sky: '#c8fff0', gnd: '#305a58', hemi: 1.25, key: '#fff4e0', keyI: 2.3, keyP: [-5, 12, 6], rim: '#5affd0', rimI: 1.4, envI: 0.6, post: { bloom: 0.65, thr: 0.88, tilt: 0.6, tiltC: 0.48, tiltR: 0.3, vig: 0.4 } });
      const scene = this.scene = A.scene;
      this.grid = grid;
      const rnd = U.rng(sc.fi * 77 + 5);
      const conv = [];
      this.doors = [];
      this.btns = [];
      this.chests = [];
      A.mesh((g) => {
        g.box(15, -0.4, 7.5, 60, 0.2, 40, '#0c2022', { b: 0 });
        for (let y = 0; y < 15; y++) for (let x = 0; x < 30; x++) {
          const c = grid[y][x], X = x + 0.5, Z = y + 0.5;
          if (c === '#') {
            const edge = x === 0 || y === 0 || x === 29 || y === 14, h = edge ? 1.5 : 1.15;
            g.box(X, 0, Z, 1, h, 1, edge ? '#2c5a5c' : '#39706e', { b: 0, dark: 0.45, top: edge ? '#3d7a78' : '#4f9590' });
            // világító csík a szabad oldalon
            if (grid[y + 1] && grid[y + 1][x] !== '#') {
              g.mat(1.3, 0, 0);
              g.box(X, h * 0.62, Z + 0.505, 1, 0.07, 0.03, '#6dffce', { b: 0 });
              g.mat(0, 0, 0);
              if (rnd() < 0.3) g.box(X, 0.12, Z + 0.52, 0.6, 0.34, 0.06, '#244a4c', { b: 0.02 });
            }
            if (!edge && rnd() < 0.35) {
              const w = 0.4 + rnd() * 0.3;
              g.box(X, h, Z, w, 0.3 + rnd() * 0.35, w, ['#c8a165', '#7fe0b5', '#b98a4e'][Math.floor(rnd() * 3)], { b: 0.03 });
            }
            continue;
          }
          g.box(X, -0.12, Z, 0.97, 0.12, 0.97, (x + y) % 2 ? '#a9d6c8' : '#97c8b9', { b: 0.015, dark: 0.2 });
          if (YAW[c] != null) {
            conv.push([X, Z, YAW[c]]);
            g.box(X, -0.02, Z, 1, 0.07, 1, '#3a4048', { b: 0 });
          } else if (c === 'E') {
            for (let i = 0; i < 4; i++) g.box(X, 0, Z + 0.36 - i * 0.24, 0.9, 0.12 + i * 0.16, 0.24, i % 2 ? '#ffd23f' : '#ffb31f', { b: 0.02 });
          } else if (c === 'B') {
            g.cyl(X, 0, Z, 0.42, 0.36, 0.07, '#2a3840', { seg: 22 });
            this.btns.push([x, y]);
          } else if (c === 'D') this.doors.push([x, y]);
          else if (c === 'C') this.chests.push([x, y]);
          else if (rnd() < 0.02) g.box(X, 0, Z, 0.3, 0.02, 0.3, '#7fb0a2', { b: 0 });
        }
        // csövek a hátfal fölött
        for (let i = 0; i < 3; i++) g.box(15, 1.7 + i * 0.35, 0.1 - i * 0.2, 30, 0.2, 0.2, ['#ff9a4a', '#5affd0', '#8f9cb8'][i], { b: 0.08 });
        for (let x = 1; x < 30; x += 4) g.box(x, 0, -0.3, 0.3, 3, 0.3, '#244a4c', { b: 0.02 });
      });
      // futószalagok: gördülő nyilak
      this.belt = K.tex(K.canvas(128, 128, (g) => {
        g.fillStyle = '#434a54';
        g.fillRect(0, 0, 128, 128);
        g.fillStyle = '#363c45';
        for (let i = 0; i < 4; i++) g.fillRect(i * 32, 0, 14, 128);
        g.strokeStyle = '#ffd23f';
        g.lineWidth = 15;
        g.lineJoin = 'round';
        g.beginPath();
        g.moveTo(44, 28);
        g.lineTo(82, 64);
        g.lineTo(44, 100);
        g.stroke();
      }));
      this.belt.wrapS = T.RepeatWrapping;
      if (conv.length) {
        const im = new T.InstancedMesh(new T.PlaneGeometry(1, 0.94).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: this.belt, roughness: 0.6 }), conv.length);
        const m = new T.Matrix4();
        conv.forEach((c, i) => im.setMatrixAt(i, m.makeRotationY(c[2]).setPosition(c[0], 0.06, c[1])));
        im.receiveShadow = true;
        im.frustumCulled = false;
        scene.add(im);
      }
      const one = (fn, x, z) => {
        const g = new K.Geo();
        fn(g);
        const m = new T.Mesh(g.build(), A.mat);
        m.castShadow = m.receiveShadow = true;
        m.position.set(x, 0, z);
        scene.add(m);
        return m;
      };
      this.btns = this.btns.map(([x, y]) => {
        const m = new T.Mesh(new T.CylinderGeometry(0.27, 0.3, 0.16, 24), new T.MeshStandardMaterial({ color: '#ff3b4a', emissive: '#ff2030', emissiveIntensity: 1.1, roughness: 0.3 }));
        m.position.set(x + 0.5, 0.12, y + 0.5);
        scene.add(m);
        return { m, key: sc.btnKey(x, y), x: x + 0.5, z: y + 0.5 };
      });
      this.doors = this.doors.map(([x, y]) => one((g) => {
        g.box(0, 0, 0, 0.98, 1.2, 0.5, '#7fe0b5', { b: 0.05 });
        for (let i = -1; i <= 1; i++) g.box(i * 0.28, 0.12, 0.27, 0.1, 0.96, 0.05, '#2a9d8f', { b: 0.01 });
        g.mat(1.6, 0, 0);
        g.box(0, 1.02, 0.3, 0.3, 0.1, 0.05, '#ff4a4a', { b: 0 });
        g.mat(0, 0, 0);
      }, x + 0.5, y + 0.5));
      this.chests = this.chests.map(([x, y]) => {
        const root = one((g) => {
          g.box(0, 0, 0, 0.82, 0.4, 0.56, '#a8743a', { b: 0.04 });
          for (const s of [-1, 1]) g.box(s * 0.3, 0, 0, 0.1, 0.41, 0.58, '#ffc93c', { b: 0.02 });
        }, x + 0.5, y + 0.5);
        const g = new K.Geo();
        g.box(0, 0, 0.28, 0.84, 0.24, 0.58, '#c08a48', { b: 0.08 });
        for (const s of [-1, 1]) g.box(s * 0.3, 0, 0.28, 0.1, 0.25, 0.6, '#ffc93c', { b: 0.03 });
        g.box(0, -0.08, 0.6, 0.16, 0.2, 0.06, '#ffe58a', { b: 0.02 });
        const lid = new T.Mesh(g.build(), A.mat);
        lid.position.set(0, 0.4, -0.28);
        lid.castShadow = true;
        root.add(lid);
        return { root, lid, key: sc.btnKey(x, y), x: x + 0.5, z: y + 0.5 };
      });
      for (let y = 0; y < 15; y++) for (let x = 0; x < 30; x++) if (grid[y][x] === 'E') {
        const s = K.sign(A.env, 'FEL', { h: 0.4, bg: '#1fbf55', color: '#ffffff', night: 1.4 });
        s.position.set(x + 0.5, 1.35, y + 0.4);
        scene.add(s);
        this.exit = { x: x + 0.5, z: y + 0.5 };
      }
      this.robots = new Map();
      this.pl = new G.Actor('robin', { h: 1.3, env: A.env, paint: TT.paintOf('robin'), rim: 0.7 });
      scene.add(this.pl.root);
      this.look = { x: FX(sc.pl.x), z: FX(sc.pl.y) };
      this.t = 0;
      this.stage = { scene, camera: A.camera, post: A.post, onTier: A.onTier, update: (dt, rdt) => this.update(dt, rdt) };
    }

    project(px, py, h) { return G.project(FX(px), h || 0, FX(py), this.A.camera); }

    update(dt, rdt) {
      const A = this.A, sc = this.sc, V = A.vfx;
      this.t += dt;
      const t = this.t;
      A.tick(dt);
      this.belt.offset.x = -((t * 1.25) % 1);
      const pl = sc.pl, a = this.pl, HD = G.HEAD;
      a.root.position.set(FX(pl.x), 0, FX(pl.y));
      turn(a, HD[pl.dir], dt, 14);
      a.setAnim({ name: 'idle' });
      a.wk = U.approach(a.wk || 0, pl.moving ? 1 : 0, dt * 7);
      a.walk(pl.walk, a.wk);
      a.update(dt);
      for (const r of sc.robots) {
        let m = this.robots.get(r);
        if (!m) {
          m = new G.Actor(r.boss ? 'boxbot' : 'mintguard', { h: r.boss ? 2.1 : 1.35, env: A.env, paint: r.boss ? 'gold' : null, rim: 0.7, rimC: '#ff8a8a' });
          A.scene.add(m.root);
          this.robots.set(r, m);
          m.lx = r.x;
          m.lz = r.y;
        }
        m.root.visible = !sc.st.beaten[r.key];
        if (!m.root.visible) continue;
        const dx = r.x - m.lx, dz = r.y - m.lz;
        if (Math.hypot(dx, dz) > 0.05) m.hd = Math.atan2(dx, dz);
        m.lx = r.x;
        m.lz = r.y;
        m.root.position.set(FX(r.x), 0, FX(r.y));
        turn(m, m.hd || 0, dt, 8);
        m.setAnim({ name: 'idle' });
        m.walk(r.walk, 1);
        m.update(dt);
      }
      for (const b of this.btns) {
        const on = sc.st.buttons[b.key];
        b.m.position.y = U.lerp(b.m.position.y, on ? 0.06 : 0.12, 0.2);
        if (on && !b.on) {
          b.on = true;
          b.m.material.color.set('#2ecc71');
          b.m.material.emissive.set('#18c050');
          if (t > 0.5) {
            V.wave(b.x, 0.08, b.z, '#7bff9b', 2.4);
            V.emit({ x: b.x, y: 0.3, z: b.z, n: 14, f: 'star4', colors: ['#7bff9b', '#ffffff'], speed: 3, life: 0.6, size: 0.35, drag: 2 });
          }
        }
      }
      const open = sc.doorsOpen();
      for (const d of this.doors) d.position.y = U.approach(d.position.y, open ? -1.3 : 0, dt * 1.6);
      for (const c of this.chests) {
        const o = sc.st.chests[c.key];
        c.lid.rotation.x = U.approach(c.lid.rotation.x, o ? -1.9 : 0, dt * 7);
        if (o && !c.o) {
          c.o = true;
          if (t > 0.5) {
            V.pillar(c.x, 0.3, c.z, '#ffd23f', 0.6, 4);
            V.emit({ x: c.x, y: 0.5, z: c.z, n: 26, f: 'star4', colors: ['#ffd23f', '#ffffff'], speed: 3.5, up: 2, grav: 4, life: 1, size: 0.4 });
          }
        } else if (!o && Math.random() < dt * 5) V.emit({ x: c.x, y: 0.6, z: c.z, r: 0.5, f: 'star4', color: '#ffe58a', up: 0.5, life: 0.7, size: 0.24 });
      }
      if (this.exit && Math.random() < dt * 8) V.emit({ x: this.exit.x, y: 0.2, z: this.exit.z, r: 0.5, f: 'glow', color: '#7bff9b', up: 1, life: 0.9, size: 0.14 });
      // a kamera a játékost követi, a pálya szélénél megáll
      const L = this.look, e = 1 - Math.exp(-rdt * 5), D = 13.5, P = 0.98;
      const hw = D * TAN * (TT.VW / TT.VH) * 0.86;
      L.x = U.lerp(L.x, U.clamp(FX(pl.x), Math.min(15, hw - 0.4), Math.max(15, 30.4 - hw)), e);
      L.z = U.lerp(L.z, U.clamp(FX(pl.y), 3.4, 11.4), e);
      const cam = A.camera, sh = TT.shakeOffset();
      A.key.target.position.set(L.x, 0, L.z);
      A.key.target.updateMatrixWorld();
      A.key.position.set(L.x - 5, 12, L.z + 6);
      cam.position.set(L.x + sh.x * 0.01, Math.sin(P) * D + sh.y * 0.01, L.z + Math.cos(P) * D);
      cam.lookAt(L.x, 0, L.z);
      cam.aspect = TT.VW / TT.VH;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      V.update(dt, cam);
    }
    dispose() {
      this.pl.dispose();
      for (const m of this.robots.values()) m.dispose();
      this.A.vfx.clear();
      G.disposeScene(this.scene);
    }
  }
  G.Factory = Factory;

  // ======================= PIZZAFOGÓ: hulló tárgyak =======================
  class Pizza {
    constructor() {
      const V = this.V = new G.ArenaView({ key: 'street', dark: 0, orbit: 0, blur: 0.35, cam: { y: 2.15, pitch: 0.03, dist: distFor(S) } });
      this.mat = K.material(V.A.env, { key: 'arena' });
      const geo = (fn) => {
        const g = new K.Geo();
        fn(g);
        return g.build();
      };
      const slice = (c, crust, dots) => geo((g) => {
        g.prism([[-0.34, 0.3], [0.34, 0.3], [0, -0.44]], -0.05, 0.05, c);
        g.box(0, 0.26, 0, 0.8, 0.17, 0.2, crust, { b: 0.06 });
        for (const [x, y] of dots) for (const s of [-1, 1]) {
          g.push(x, y, s * 0.045, 0, 1, Math.PI / 2);
          g.cyl(0, -0.02, 0, 0.085, 0.085, 0.04, '#d62828', { seg: 12 });
          g.pop();
        }
      });
      this.geo = {
        pizza: slice('#ffcf5b', '#c8803a', [[-0.1, 0.1], [0.12, 0.02], [0.0, -0.18]]),
        gold: geo((g) => {
          g.mat(0.7, 0, 1);
          g.prism([[-0.34, 0.3], [0.34, 0.3], [0, -0.44]], -0.06, 0.06, '#ffe04a');
          g.box(0, 0.26, 0, 0.82, 0.18, 0.22, '#ffb31f', { b: 0.06 });
        }),
        tape: geo((g) => {
          g.push(0, 0, 0, 0, 1, Math.PI / 2);
          g.cyl(0, -0.12, 0, 0.36, 0.36, 0.24, '#c8a165', { seg: 28 });
          g.cyl(0, -0.13, 0, 0.17, 0.17, 0.26, '#7fe0b5', { seg: 20 });
          g.pop();
        }),
      };
      this.map = new Map();
      this.pool = [];
      this.stage = V.stage;
    }
    // képpont → a figura síkja
    at(px, py) { return { x: (px - 480) / S, y: 2.15 - (py - 270) / S }; }
    sync(sc) {
      const V = this.V, me = V.actor('me', 'beastboy', { h: 1.9, rim: 0.8 });
      const p = this.at(sc.x, 470), mv = Math.abs(sc.vx) > 40;
      V.put(me, p.x, 0, 0);
      const head = mv ? (sc.vx > 0 ? 1.1 : -1.1) : 0;
      me.hd = U.lerp(me.hd || 0, head, 0.2);
      me.heading = me.hd;
      me.setAnim({ name: sc.stun > 0 ? 'stun' : sc.state === 'end' ? 'cheer' : 'idle' });
      me.wk = U.lerp(me.wk || 0, mv ? 1 : 0, 0.2);
      me.walk(sc.t * 14, me.wk, true);
      for (const it of sc.items) {
        let m = this.map.get(it);
        if (!m) {
          m = this.pool.pop() || new T.Mesh(this.geo.pizza, this.mat);
          m.geometry = this.geo[it.kind];
          m.castShadow = true;
          V.root.add(m);
          this.map.set(it, m);
        }
        const q = this.at(it.x, it.y), w = V.at(q.x, q.y, 0.1);
        m.position.set(w.x, w.y, w.z);
        m.rotation.set(Math.sin(it.rot) * 0.5, it.rot * 1.2, it.rot * 0.5);
        if (it.kind === 'gold' && Math.random() < 0.3) V.A.vfx.emit({ x: w.x, y: w.y, z: w.z, r: 0.3, f: 'star4', color: '#ffe58a', life: 0.5, size: 0.3 });
      }
      for (const [it, m] of this.map) if (!sc.items.includes(it)) {
        this.map.delete(it);
        V.root.remove(m);
        this.pool.push(m);
      }
    }
    pop(px, py, good) {
      const V = this.V, q = this.at(px, py), w = V.at(q.x, q.y, 0.4);
      V.A.vfx.emit({ x: w.x, y: w.y, z: w.z, n: 14, f: good ? 'star4' : 'square', colors: good ? ['#ffd23f', '#ffffff', '#ff8c42'] : ['#c8a165', '#7fe0b5'], speed: 3.6, life: 0.5, size: good ? 0.4 : 0.2, drag: 2 });
    }
    dispose() {
      this.V.dispose();
      for (const g of Object.values(this.geo)) g.dispose();
      this.mat.dispose();
    }
  }
  G.Pizza = Pizza;
})(window.TT);
