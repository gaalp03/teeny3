'use strict';
// 3D effektek: részecskék (egyetlen rajzolással, közös mintalapról), lökéshullámok, sugarak, villámok,
// pajzsok, aurák, fényoszlopok. Minden színpadnak saját VFX-e van; a méretek világegységben értendők.
(function (TT) {
  const T = window.THREE;
  if (!T) return;
  const G = TT.g3, U = TT.U, K = G.kit;

  // ---------- Mintalap (4×4) ----------
  const F = { glow: 0, spark: 1, star: 2, ring: 3, smoke: 4, shard: 5, heart: 6, note: 7, leaf: 8, drop: 9, flake: 10, plus: 11, square: 12, slash: 13, flame: 14, star4: 15 };
  let atlas = null;
  function atlasTex() {
    if (atlas) return atlas;
    const S = 128;
    const c = TT.makeCanvas(S * 4, S * 4), g = c.getContext('2d');
    const cell = (i, fn) => {
      g.save();
      g.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2);
      g.fillStyle = g.strokeStyle = '#fff';
      g.lineJoin = g.lineCap = 'round';
      fn();
      g.restore();
    };
    const soft = (r, stops) => {
      const q = g.createRadialGradient(0, 0, 0, 0, 0, r);
      for (const [a, b] of stops) q.addColorStop(a, `rgba(255,255,255,${b})`);
      g.fillStyle = q;
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.fill();
    };
    const starPath = (n, R, r) => {
      g.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / n, q = i % 2 ? r : R;
        g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
      }
      g.closePath();
    };
    cell(F.glow, () => soft(62, [[0, 1], [0.2, 0.75], [0.5, 0.22], [1, 0]]));
    cell(F.spark, () => {
      g.scale(1, 0.22);
      soft(62, [[0, 1], [0.35, 0.9], [0.7, 0.3], [1, 0]]);
    });
    cell(F.star, () => {
      starPath(5, 52, 24);
      g.lineWidth = 10;
      g.stroke();
      g.fill();
    });
    cell(F.ring, () => {
      g.lineWidth = 9;
      g.shadowColor = '#fff';
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(0, 0, 46, 0, 7);
      g.stroke();
    });
    cell(F.smoke, () => {
      for (const [x, y, r, a] of [[0, 4, 40, 0.75], [-20, 8, 28, 0.6], [22, 6, 27, 0.6], [-8, -18, 27, 0.6], [14, -16, 25, 0.55]]) {
        g.save();
        g.translate(x, y);
        soft(r, [[0, a], [0.6, a * 0.72], [1, 0]]);
        g.restore();
      }
    });
    cell(F.shard, () => {
      g.beginPath();
      g.moveTo(-34, 22); g.lineTo(4, -48); g.lineTo(36, 4); g.lineTo(8, 40);
      g.closePath();
      g.fill();
    });
    cell(F.heart, () => {
      g.beginPath();
      g.moveTo(0, 46);
      g.bezierCurveTo(-74, -6, -40, -62, 0, -24);
      g.bezierCurveTo(40, -62, 74, -6, 0, 46);
      g.fill();
    });
    cell(F.note, () => {
      g.beginPath();
      g.ellipse(-18, 34, 17, 13, -0.3, 0, 7);
      g.ellipse(28, 24, 17, 13, -0.3, 0, 7);
      g.fill();
      g.fillRect(-7, -40, 7, 74);
      g.fillRect(38, -50, 7, 74);
      g.beginPath();
      g.moveTo(-7, -42); g.lineTo(45, -54); g.lineTo(45, -36); g.lineTo(-7, -24);
      g.fill();
    });
    cell(F.leaf, () => {
      g.beginPath();
      g.moveTo(-46, 26);
      g.quadraticCurveTo(-30, -42, 46, -30);
      g.quadraticCurveTo(28, 40, -46, 26);
      g.fill();
    });
    cell(F.drop, () => {
      g.beginPath();
      g.moveTo(0, -50);
      g.bezierCurveTo(10, -14, 32, 4, 32, 22);
      g.arc(0, 22, 32, 0, Math.PI);
      g.bezierCurveTo(-32, 4, -10, -14, 0, -50);
      g.fill();
    });
    cell(F.flake, () => {
      g.lineWidth = 7;
      for (let i = 0; i < 6; i++) {
        g.save();
        g.rotate((i * Math.PI) / 3);
        g.beginPath();
        g.moveTo(0, 0); g.lineTo(0, -48);
        g.moveTo(-14, -40); g.lineTo(0, -26); g.lineTo(14, -40);
        g.stroke();
        g.restore();
      }
    });
    cell(F.plus, () => {
      g.fillRect(-15, -44, 30, 88);
      g.fillRect(-44, -15, 88, 30);
    });
    cell(F.square, () => g.fillRect(-36, -36, 72, 72));
    cell(F.slash, () => {
      g.beginPath();
      g.moveTo(-58, 18);
      g.quadraticCurveTo(0, -46, 58, 18);
      g.quadraticCurveTo(0, -18, -58, 18);
      g.fill();
    });
    cell(F.flame, () => {
      const q = g.createLinearGradient(0, -56, 0, 50);
      q.addColorStop(0, 'rgba(255,255,255,0.1)');
      q.addColorStop(0.5, 'rgba(255,255,255,0.8)');
      q.addColorStop(1, 'rgba(255,255,255,1)');
      g.fillStyle = q;
      g.beginPath();
      g.moveTo(0, -58);
      g.bezierCurveTo(8, -22, 42, -6, 34, 26);
      g.bezierCurveTo(28, 54, -28, 54, -34, 26);
      g.bezierCurveTo(-38, 4, -14, -4, 0, -58);
      g.fill();
    });
    cell(F.star4, () => {
      soft(24, [[0, 1], [1, 0]]);
      g.fillStyle = '#fff';
      starPath(4, 60, 9);
      g.fill();
    });
    atlas = K.tex(c, { data: true });
    return atlas;
  }

  const PVS = `
    attribute vec3 iPos; attribute vec4 iSz; attribute vec4 iCol; attribute vec2 iUv;
    varying vec2 vUv2; varying vec4 vC;
    void main(){
      vec4 mv = viewMatrix * modelMatrix * vec4(iPos, 1.0);
      vec2 p = position.xy * iSz.xy;
      float c = cos(iSz.z), s = sin(iSz.z);
      mv.xy += vec2(p.x * c - p.y * s, p.x * s + p.y * c);
      mv.z += iSz.w;
      gl_Position = projectionMatrix * mv;
      vUv2 = (iUv + vec2(uv.x, 1.0 - uv.y)) * 0.25; vUv2.y = 1.0 - vUv2.y;
      vC = iCol;
    }`;
  const PFS = `
    uniform sampler2D map; varying vec2 vUv2; varying vec4 vC;
    void main(){
      float a = texture2D(map, vUv2).a * vC.a;
      if (a < 0.004) discard;
      gl_FragColor = vec4(vC.rgb, a);
      #include <colorspace_fragment>
    }`;

  class Layer {
    constructor(cap, add) {
      this.cap = cap;
      this.n = 0;
      const g = new T.InstancedBufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
      g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      const at = (n) => {
        const a = new T.InstancedBufferAttribute(new Float32Array(cap * n), n);
        a.setUsage(T.DynamicDrawUsage);
        return a;
      };
      g.setAttribute('iPos', (this.pos = at(3)));
      g.setAttribute('iSz', (this.sz = at(4)));
      g.setAttribute('iCol', (this.col = at(4)));
      g.setAttribute('iUv', (this.uv = at(2)));
      g.instanceCount = 0;
      this.mesh = new T.Mesh(g, new T.ShaderMaterial({
        vertexShader: PVS, fragmentShader: PFS, transparent: true, depthWrite: false, uniforms: { map: { value: atlasTex() } },
        blending: add ? T.AdditiveBlending : T.NormalBlending, fog: false,
      }));
      this.mesh.frustumCulled = false;
      this.mesh.renderOrder = add ? 21 : 20;
    }
    flush() {
      this.mesh.geometry.instanceCount = this.n;
      this.mesh.visible = this.n > 0;
      if (!this.n) return;
      for (const a of [this.pos, this.sz, this.col, this.uv]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, this.n * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }

  const NOISE = `
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }`;
  const VS = 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }';
  const shader = (fs, o) => new T.ShaderMaterial(Object.assign({
    vertexShader: VS, fragmentShader: `uniform vec3 color; uniform float a, t, p; varying vec2 vUv; varying vec3 vN, vV;${NOISE}\n${fs}`,
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false,
    uniforms: { color: { value: new T.Color('#fff') }, a: { value: 1 }, t: { value: 0 }, p: { value: 0 } },
  }, o || {}));
  const OUT = '\n#include <colorspace_fragment>\n';

  // effekt-hálók gyártói (készletben tartva)
  const KINDS = {
    // lökéshullám: táguló, vékonyodó gyűrű
    wave: () => new T.Mesh(new T.PlaneGeometry(2, 2), shader(`void main(){
      vec2 q = vUv * 2.0 - 1.0; float r = length(q); float an = atan(q.y, q.x);
      float w = mix(0.34, 0.05, p); float k = smoothstep(1.0 - w, 0.97 - w * 0.1, r) * smoothstep(1.0, 0.975, r);
      k *= 0.75 + 0.5 * vn(vec2(an * 3.0, t * 2.0));
      gl_FragColor = vec4(color * 1.6, k * a);${OUT}}`)),
    // telt, elhaló korong (becsapódás a földön)
    disc: () => new T.Mesh(new T.PlaneGeometry(2, 2), shader(`void main(){
      vec2 q = vUv * 2.0 - 1.0; float r = length(q);
      gl_FragColor = vec4(color, pow(max(0.0, 1.0 - r), 1.6) * a);${OUT}}`)),
    // varázskör
    rune: () => new T.Mesh(new T.PlaneGeometry(2, 2), shader(`void main(){
      vec2 q = vUv * 2.0 - 1.0; float r = length(q); float an = atan(q.y, q.x) + t * 0.6;
      float k = smoothstep(0.02, 0.0, abs(r - 0.94)) + smoothstep(0.015, 0.0, abs(r - 0.76));
      float seg = abs(fract(an / 6.2831 * 12.0) - 0.5);
      k += smoothstep(0.02, 0.0, abs(r - 0.85)) * step(0.2, seg);
      float b = an - t * 1.4; vec2 z = vec2(cos(b), sin(b)) * r;
      for (int i = 0; i < 6; i++) { float w = float(i) * 1.0472; vec2 n = vec2(cos(w), sin(w)); k += smoothstep(0.018, 0.0, abs(dot(z, n) - 0.375)) * step(r, 0.75); }
      gl_FragColor = vec4(color * 1.7, clamp(k, 0.0, 1.0) * a * step(r, 0.97) + max(0.0, 0.16 * (1.0 - r)) * a);${OUT}}`)),
    // fényoszlop
    pillar: () => new T.Mesh(new T.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0), shader(`void main(){
      float f = pow(1.0 - vUv.y, 1.5); float s = 0.65 + 0.35 * vn(vec2(vUv.x * 24.0, vUv.y * 2.0 - t * 3.0));
      float e = pow(abs(dot(normalize(vN), normalize(vV))), 0.8);
      gl_FragColor = vec4(color * 1.3, f * s * a * (0.25 + 0.75 * e));${OUT}}`)),
    // aura: felfelé áramló láng
    aura: () => new T.Mesh(new T.CylinderGeometry(1.12, 0.86, 1, 28, 1, true).translate(0, 0.5, 0), shader(`void main(){
      float n = vn(vec2(vUv.x * 18.0, vUv.y * 3.0 - t * 4.2)) * 0.65 + vn(vec2(vUv.x * 40.0, vUv.y * 6.0 - t * 7.0)) * 0.35;
      float k = smoothstep(vUv.y * 1.05, vUv.y * 1.05 + 0.3, n + 0.12) * smoothstep(0.0, 0.08, vUv.y);
      gl_FragColor = vec4(color * 1.5, k * a * 0.8);${OUT}}`)),
    // hatszögrácsos energiapajzs
    shield: () => new T.Mesh(new T.SphereGeometry(1, 32, 20), shader(`
      float hex(vec2 q){ q.x *= 1.1547; q.y += mod(floor(q.x), 2.0) * 0.5; q = abs(fract(q) - 0.5); return abs(max(q.x * 1.5 + q.y, q.y * 2.0) - 1.0); }
      void main(){
      float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
      float h = smoothstep(0.12, 0.0, hex(vUv * vec2(26.0, 14.0)));
      float sw = smoothstep(0.12, 0.0, abs(fract(vUv.y - t * 0.5) - 0.5));
      gl_FragColor = vec4(color * 1.35, (fr * 0.95 + h * (0.16 + 0.5 * sw) + 0.05 + p * 0.5) * a);${OUT}}`, { side: T.FrontSide })),
    // sugár: a hossza mentén áramló energia (az X tengely mentén 0..1)
    beam: () => new T.Mesh(new T.PlaneGeometry(1, 1).translate(0.5, 0, 0), shader(`void main(){
      float y = abs(vUv.y - 0.5) * 2.0;
      float n = vn(vec2(vUv.x * 10.0 - t * 14.0, vUv.y * 3.0));
      float core = smoothstep(0.34 + n * 0.12, 0.05, y); float halo = pow(max(0.0, 1.0 - y), 2.0) * (0.6 + 0.5 * n);
      float e = smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.985, vUv.x) * step(vUv.x, p);
      gl_FragColor = vec4(mix(color * 1.5, vec3(2.6), core * 0.85), (core + halo * 0.8) * a * e);${OUT}}`)),
    // vágásnyom (félhold)
    slash: () => new T.Mesh(new T.PlaneGeometry(2, 2), shader(`void main(){
      vec2 q = vUv * 2.0 - 1.0; float r = length(q); float an = atan(q.y, q.x) / 3.14159;
      float s = (an + 1.0) * 0.5; float head = p * 1.25;
      float k = smoothstep(0.62, 0.86, r) * smoothstep(1.0, 0.9, r);
      k *= smoothstep(head, head - 0.04, s) * smoothstep(head - 0.55, head, s);
      gl_FragColor = vec4(mix(color * 1.6, vec3(2.4), smoothstep(0.8, 0.94, r)), k * a);${OUT}}`)),
    // fénygömb (lövedék)
    orb: () => new T.Mesh(new T.SphereGeometry(1, 20, 14), shader(`void main(){
      float f = abs(dot(normalize(vN), normalize(vV))); float n = vn(vUv * vec2(9.0, 5.0) + t * 2.0);
      gl_FragColor = vec4(mix(color * 1.2, vec3(2.6), pow(f, 3.0)), (0.35 + f * 0.65) * (0.75 + 0.35 * n) * a);${OUT}}`, { side: T.FrontSide })),
  };

  const tmp = new T.Vector3(), tmp2 = new T.Vector3(), rt = new T.Vector3(), up = new T.Vector3(), fw = new T.Vector3();
  const FLAT = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0));

  class VFX {
    constructor(scene, o) {
      this.scene = scene;
      this.group = new T.Group();
      scene.add(this.group);
      const cap = (o && o.cap) || 800;
      this.add = new Layer(cap, true);
      this.alpha = new Layer(cap, false);
      this.group.add(this.alpha.mesh, this.add.mesh);
      this.parts = [];
      this.free = {};
      this.live = [];
      this.bolts = [];
      this.t = 0;
    }

    // Részecskék: { x, y, z, n, f: minta, color | colors, speed, up, spread, grav, drag, life, size, size1, add, spin, stretch, vx, vy, vz, r (kiindulási sugár), hdr, front }
    emit(o) {
      const q = G.q();
      let n = o.n || 1;
      if (n > 3) n = Math.max(2, Math.round(n * (q.detail === 0 ? 0.45 : q.detail === 1 ? 0.75 : 1)));
      for (let i = 0; i < n; i++) {
        if (this.parts.length >= q.parts) break;
        const a = Math.random() * Math.PI * 2;
        const el = o.flat ? 0 : Math.asin(Math.random() * 2 - 1);
        const sp = (o.speed || 0) * (0.45 + Math.random() * 0.75);
        const r = (o.r || 0) * Math.sqrt(Math.random());
        const c = o.colors ? o.colors[Math.floor(Math.random() * o.colors.length)] : o.color || '#ffffff';
        const life = (o.life || 0.6) * (0.7 + Math.random() * 0.6);
        this.parts.push({
          x: o.x + Math.cos(a) * r, y: o.y + (o.ry ? (Math.random() - 0.5) * o.ry : 0), z: o.z + Math.sin(a) * r * (o.rz != null ? o.rz : 1),
          vx: Math.cos(a) * Math.cos(el) * sp + (o.vx || 0), vy: Math.sin(el) * sp * (o.dome ? 0 : 1) + (o.dome ? Math.abs(Math.sin(el)) * sp : 0) + (o.up || 0) * (0.7 + Math.random() * 0.6), vz: Math.sin(a) * Math.cos(el) * sp + (o.vz || 0),
          g: o.grav || 0, d: o.drag || 0, life, t: -(o.delay || 0) * Math.random() - (o.wait || 0), s0: (o.size || 0.2) * (0.75 + Math.random() * 0.5), s1: o.size1 != null ? o.size1 : 0,
          c: K.lin(c), k: o.hdr != null ? o.hdr : o.add === false ? 1 : 1.7, a: o.a != null ? o.a : 1, rot: o.rot != null ? o.rot : o.stretch ? 0 : Math.random() * 6.28, spin: (o.spin || 0) * (Math.random() - 0.5) * 2,
          f: F[o.f || 'glow'], add: o.add !== false, st: o.stretch || 0, floor: o.floor, sway: o.sway || 0, asp: o.asp || 1, dz: o.front || 0, hold: o.hold || 0,
        });
      }
      return this;
    }

    mesh(kind) {
      const f = this.free[kind] || (this.free[kind] = []);
      let m = f.pop();
      if (!m) {
        m = KINDS[kind]();
        m.frustumCulled = false;
        m.renderOrder = 19;
        this.group.add(m);
      }
      m.visible = true;
      m.quaternion.identity();
      m.scale.setScalar(1);
      return m;
    }
    // o: { x, y, z, life, color, r0, r1, a, flat, face, fn(e, p) }
    spawn(kind, o) {
      const m = this.mesh(kind);
      const e = Object.assign({ kind, m, t: -(o.wait || 0), life: o.life || 0.5 }, o);
      m.material.uniforms.color.value.set(o.color || '#ffffff');
      if (o.hdr) m.material.uniforms.color.value.multiplyScalar(o.hdr);
      m.position.set(o.x || 0, o.y || 0, o.z || 0);
      if (o.flat) m.quaternion.copy(FLAT);
      if (o.wait) m.visible = false;
      this.live.push(e);
      return e;
    }
    kill(e) {
      if (!e || e.dead) return;
      e.dead = true;
      e.m.visible = false;
      this.free[e.kind].push(e.m);
    }

    wave(x, y, z, color, r, o) {
      return this.spawn('wave', Object.assign({ x, y, z, color, r0: r * 0.12, r1: r, life: 0.5, flat: true }, o || {}));
    }
    flashDisc(x, y, z, color, r, o) {
      return this.spawn('disc', Object.assign({ x, y, z, color, r0: r * 0.7, r1: r, life: 0.32, face: true, hdr: 1.8 }, o || {}));
    }
    pillar(x, y, z, color, r, h, o) {
      return this.spawn('pillar', Object.assign({ x, y, z, color, life: 0.9, fn: (e, p) => {
        const w = p < 0.2 ? U.ease.outCubic(p / 0.2) : 1 - (p - 0.2) * 0.75;
        e.m.scale.set(r * w, h, r * w);
        e.alpha = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
      } }, o || {}));
    }
    rune(x, y, z, color, r, life, o) {
      return this.spawn('rune', Object.assign({ x, y, z, color, flat: true, life, fn: (e, p) => {
        e.m.scale.setScalar(r * U.ease.outBack(U.clamp(p * 4, 0, 1)));
        e.alpha = Math.min(1, p * 5, (1 - p) * 4);
      } }, o || {}));
    }
    beam(a, b, color, w, life, o) {
      return this.spawn('beam', Object.assign({ color, life, a3: a, b3: b, fn: (e, p) => {
        const A = typeof a === 'function' ? a() : a, B = typeof b === 'function' ? b() : b;
        this.ribbon(e.m, A, B, w * (p < 0.12 ? p / 0.12 : p > 0.75 ? (1 - p) / 0.25 : 1) * (0.9 + 0.12 * Math.sin(this.t * 60)));
        e.m.material.uniforms.p.value = U.clamp(p / 0.12, 0, 1);
        e.alpha = 1;
      } }, o || {}));
    }
    // két pont közé feszített, a kamera felé forduló lap
    ribbon(m, A, B, w) {
      tmp.set(B.x - A.x, B.y - A.y, B.z - A.z);
      const L = tmp.length() || 0.001;
      tmp.divideScalar(L);
      tmp2.set(this.cam.position.x - (A.x + B.x) / 2, this.cam.position.y - (A.y + B.y) / 2, this.cam.position.z - (A.z + B.z) / 2).normalize();
      up.crossVectors(tmp2, tmp).normalize();
      fw.crossVectors(tmp, up).normalize();
      m.position.set(A.x, A.y, A.z);
      m.matrixAutoUpdate = true;
      const mt = new T.Matrix4().makeBasis(tmp, up, fw);
      m.quaternion.setFromRotationMatrix(mt);
      m.scale.set(L, w, 1);
    }
    slash(x, y, z, color, r, o) {
      return this.spawn('slash', Object.assign({ x, y, z, color, life: 0.28, fn: (e, p) => {
        e.m.quaternion.copy(this.cam.quaternion);
        e.m.rotateZ((o && o.ang) || 0);
        e.m.scale.set(r * ((o && o.flip) ? -1 : 1), r * 0.72, 1);
        e.m.material.uniforms.p.value = U.ease.outCubic(p);
        e.alpha = 1 - p * p;
      } }, o || {}));
    }
    // villám két pont között: szaggatott szalag, többször újrarajzolva
    bolt(a, b, color, o) {
      o = o || {};
      const n = o.seg || 9;
      const m = this.boltFree && this.boltFree.pop() || (() => {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(24 * 2 * 3), 3).setUsage(T.DynamicDrawUsage));
        const idx = [];
        for (let i = 0; i < 23; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        g.setIndex(idx);
        const q = new T.Mesh(g, new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
        q.frustumCulled = false;
        q.renderOrder = 22;
        this.group.add(q);
        return q;
      })();
      m.visible = true;
      m.material.color.set(color).lerp(new T.Color('#ffffff'), 0.45).multiplyScalar(2.2);
      this.bolts.push({ m, a, b, n: Math.min(23, n), t: -(o.wait || 0), life: o.life || 0.25, w: o.w || 0.07, amp: o.amp || 0.35, next: 0 });
    }
    drawBolt(q) {
      const p = q.m.geometry.attributes.position, A = typeof q.a === 'function' ? q.a() : q.a, B = typeof q.b === 'function' ? q.b() : q.b;
      const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, L = Math.hypot(dx, dy, dz) || 1;
      const sx = -dy / L * 0.7 + up.x * 0.7, sy = dx / L * 0.7 + up.y * 0.7;
      for (let i = 0; i <= q.n; i++) {
        const t = i / q.n, k = Math.sin(t * Math.PI), j = (Math.random() - 0.5) * 2 * q.amp * k, j2 = (Math.random() - 0.5) * q.amp * k;
        const x = A.x + dx * t + sx * j, y = A.y + dy * t + sy * j + j2 * 0.4, z = A.z + dz * t + j2;
        const w = q.w * (0.5 + k * 0.8);
        // a szélesség a képsíkban, a menetirányra merőlegesen
        const vx = dx / L, vy = dy / L;
        const px = -vy * rt.x * 0 + (-vy), py = vx;
        const pl = Math.hypot(px, py) || 1;
        p.setXYZ(i * 2, x + (px / pl) * w, y + (py / pl) * w, z);
        p.setXYZ(i * 2 + 1, x - (px / pl) * w, y - (py / pl) * w, z);
      }
      p.needsUpdate = true;
      q.m.geometry.setDrawRange(0, q.n * 6);
    }

    update(dt, cam) {
      this.t += dt;
      this.cam = cam;
      rt.setFromMatrixColumn(cam.matrixWorld, 0);
      up.setFromMatrixColumn(cam.matrixWorld, 1);
      const P = this.parts;
      this.add.n = this.alpha.n = 0;
      let j = 0;
      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        p.t += dt;
        if (p.t >= p.life) continue;
        P[j++] = p;
        if (p.t < 0) continue;
        const dr = p.d ? Math.exp(-p.d * dt) : 1;
        p.vx *= dr;
        p.vz *= dr;
        p.vy = p.vy * dr - p.g * dt;
        p.x += p.vx * dt + (p.sway ? Math.sin(this.t * 2 + p.rot * 5) * p.sway * dt : 0);
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.floor != null && p.y < p.floor) {
          p.y = p.floor;
          p.vy *= -0.4;
          p.vx *= 0.6;
          p.vz *= 0.6;
          p.spin *= 0.4;
        }
        p.rot += p.spin * dt;
        const k = p.t / p.life;
        const L = p.add ? this.add : this.alpha;
        if (L.n >= L.cap) continue;
        const n = L.n++;
        const s = U.lerp(p.s0, p.s0 * 0 + p.s1, k);
        let w = s, h = s * p.asp, r = p.rot;
        if (p.st) {
          const sx = p.vx * rt.x + p.vy * rt.y + p.vz * rt.z, sy = p.vx * up.x + p.vy * up.y + p.vz * up.z;
          r = Math.atan2(sy, sx);
          w = s * (1 + Math.min(6, Math.hypot(sx, sy) * p.st));
        }
        L.pos.array[n * 3] = p.x;
        L.pos.array[n * 3 + 1] = p.y;
        L.pos.array[n * 3 + 2] = p.z;
        L.sz.array[n * 4] = w;
        L.sz.array[n * 4 + 1] = h;
        L.sz.array[n * 4 + 2] = r;
        L.sz.array[n * 4 + 3] = p.dz;
        const fade = p.a * Math.min(1, k * 12, k > p.hold ? (1 - k) / (1 - p.hold) * 1.4 : 1);
        L.col.array[n * 4] = p.c[0] * p.k;
        L.col.array[n * 4 + 1] = p.c[1] * p.k;
        L.col.array[n * 4 + 2] = p.c[2] * p.k;
        L.col.array[n * 4 + 3] = fade;
        L.uv.array[n * 2] = p.f % 4;
        L.uv.array[n * 2 + 1] = Math.floor(p.f / 4);
      }
      P.length = j;
      this.add.flush();
      this.alpha.flush();

      for (let i = this.live.length - 1; i >= 0; i--) {
        const e = this.live[i];
        if (!e.dead) {
          e.t += dt;
          if (e.t >= e.life && e.life !== Infinity) this.kill(e);
        }
        if (e.dead) {
          this.live.splice(i, 1);
          continue;
        }
        if (e.t < 0) continue;
        e.m.visible = true;
        const p = e.life === Infinity ? 0 : e.t / e.life;
        const u = e.m.material.uniforms;
        u.t.value = this.t;
        if (e.r1 != null) {
          const s = U.lerp(e.r0, e.r1, U.ease.outCubic(p));
          e.m.scale.setScalar(s);
          u.p.value = p;
          e.alpha = 1 - p * p;
        }
        if (e.face) e.m.quaternion.copy(cam.quaternion);
        if (e.fn) e.fn(e, p, dt);
        u.a.value = (e.alpha != null ? e.alpha : 1) * (e.a != null ? e.a : 1);
      }
      for (let i = this.bolts.length - 1; i >= 0; i--) {
        const q = this.bolts[i];
        q.t += dt;
        q.m.visible = q.t >= 0;
        if (q.t >= q.life) {
          q.m.visible = false;
          (this.boltFree || (this.boltFree = [])).push(q.m);
          this.bolts.splice(i, 1);
          continue;
        }
        if (q.t < 0) continue;
        q.next -= dt;
        if (q.next <= 0) {
          q.next = 0.045;
          this.drawBolt(q);
        }
        q.m.material.opacity = Math.min(1, (1 - q.t / q.life) * 2);
      }
    }

    clear() {
      this.parts.length = 0;
      for (const e of this.live) this.kill(e);
      for (const q of this.bolts) q.t = q.life;
    }
  }

  G.VFX = VFX;
})(window.TT);
