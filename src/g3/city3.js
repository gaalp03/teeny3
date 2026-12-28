'use strict';
// 3D Jump City: a csempetérképből épített makettváros. 1 csempe = 1 egység; x = kelet, z = dél, y = fel.
// A játékszabályok (ütközés, küldetések) a world.js-ben maradnak, ez csak a látványt adja.
(function (TT) {
  const T = window.THREE;
  if (!T) return;
  const G = TT.g3, U = TT.U, K = G.kit;

  const R = 4; // mezőtextúra felbontása: képpont / csempe
  const PITCH = 0.6, DIST = 15, FOV = 34;

  // ---------- Távolságmezők ----------
  function edt(f, w, h) {
    const INF = 1e9, n = Math.max(w, h);
    const d = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1), q = new Float32Array(n);
    const pass = (off, st, len) => {
      for (let i = 0; i < len; i++) q[i] = f[off + i * st];
      let k = 0;
      v[0] = 0;
      z[0] = -INF;
      z[1] = INF;
      for (let i = 1; i < len; i++) {
        let s;
        do {
          const p = v[k];
          s = (q[i] + i * i - (q[p] + p * p)) / (2 * i - 2 * p);
        } while (s <= z[k] && --k > -1);
        k++;
        v[k] = i;
        z[k] = s;
        z[k + 1] = INF;
      }
      k = 0;
      for (let i = 0; i < len; i++) {
        while (z[k + 1] < i) k++;
        d[i] = (i - v[k]) * (i - v[k]) + q[v[k]];
      }
      for (let i = 0; i < len; i++) f[off + i * st] = d[i];
    };
    for (let x = 0; x < w; x++) pass(x, w, h);
    for (let y = 0; y < h; y++) pass(y * w, 1, w);
  }
  function boxBlur(a, w, h, r) {
    const b = new Float32Array(a.length);
    const run = (src, dst, off, st, n) => {
      let s = 0;
      for (let i = -r; i <= r; i++) s += src[off + U.clamp(i, 0, n - 1) * st];
      for (let i = 0; i < n; i++) {
        dst[off + i * st] = s / (2 * r + 1);
        s += src[off + Math.min(n - 1, i + r + 1) * st] - src[off + Math.max(0, i - r) * st];
      }
    };
    for (let y = 0; y < h; y++) run(a, b, y * w, 1, w);
    for (let x = 0; x < w; x++) run(b, a, x, w, h);
  }
  // előjeles távolság csempében: pozitív = belül
  function field(W, test, blur) {
    const w = W.MW * R, h = W.MH * R;
    const a = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = test(Math.floor(x / R), Math.floor(y / R)) ? 1 : 0;
    if (blur) {
      boxBlur(a, w, h, blur);
      boxBlur(a, w, h, blur);
    }
    const i = new Float32Array(w * h), o = new Float32Array(w * h);
    for (let k = 0; k < a.length; k++) {
      i[k] = a[k] >= 0.5 ? 1e9 : 0;
      o[k] = a[k] >= 0.5 ? 0 : 1e9;
    }
    edt(i, w, h);
    edt(o, w, h);
    for (let k = 0; k < a.length; k++) a[k] = (Math.min(60, Math.sqrt(i[k])) - Math.min(60, Math.sqrt(o[k])) + (a[k] >= 0.5 ? -0.5 : 0.5)) / R;
    return a;
  }
  function packFields(list, w, h, range) {
    const d = new Uint8Array(w * h * 4);
    for (let k = 0; k < w * h; k++) for (let c = 0; c < 4; c++) d[k * 4 + c] = list[c] ? U.clamp(Math.round((list[c][k] / (2 * range) + 0.5) * 255), 0, 255) : 0;
    const t = new T.DataTexture(d, w, h, T.RGBAFormat);
    t.minFilter = t.magFilter = T.LinearFilter;
    t.needsUpdate = true;
    return t;
  }

  // ---------- Ismétlődő részletmintázat: R = fű, G = aszfalt, B = kőlap, A = homok (4×4 egység) ----------
  let detTex = null;
  function detail() {
    if (detTex) return detTex;
    const S = 512, rnd = U.rng(11);
    const layer = (fn) => {
      const c = TT.makeCanvas(S, S), g = c.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#808080';
      g.fillRect(0, 0, S, S);
      fn(g);
      return g.getImageData(0, 0, S, S).data;
    };
    const gray = (v, a) => `rgba(${v},${v},${v},${a})`;
    const grass = layer((g) => {
      K.speckle(g, S, S, 60, [gray(60, 0.12), gray(200, 0.12)], 18, 50, rnd);
      const blade = (gg, x, y, r) => {
        gg.moveTo(x - r * 0.18, y);
        gg.lineTo(x + r * 0.1, y - r * 1.5);
        gg.lineTo(x + r * 0.22, y);
      };
      K.speckle(g, S, S, 900, [gray(40, 0.35), gray(90, 0.4)], 5, 9, rnd, blade);
      K.speckle(g, S, S, 1300, [gray(190, 0.42), gray(235, 0.36), gray(150, 0.4)], 5, 9, rnd, blade);
    });
    const asphalt = layer((g) => {
      K.speckle(g, S, S, 40, [gray(90, 0.12), gray(170, 0.1)], 20, 60, rnd);
      K.speckle(g, S, S, 5200, [gray(40, 0.3), gray(200, 0.28), gray(120, 0.4)], 0.8, 2, rnd);
    });
    const pave = layer((g) => {
      const q = S / 4;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const v = 128 + Math.round((rnd() - 0.5) * 46);
        g.fillStyle = gray(v, 1);
        g.fillRect(i * q, j * q, q, q);
        g.fillStyle = gray(230, 0.4);
        g.fillRect(i * q + 5, j * q + 5, q - 10, 3);
        g.fillRect(i * q + 5, j * q + 5, 3, q - 10);
        g.fillStyle = gray(30, 0.32);
        g.fillRect(i * q + 5, j * q + q - 8, q - 10, 3);
        g.fillRect(i * q + q - 8, j * q + 5, 3, q - 10);
        g.fillStyle = gray(18, 0.75);
        g.fillRect(i * q, j * q, q, 4);
        g.fillRect(i * q, j * q, 4, q);
      }
      K.speckle(g, S, S, 500, [gray(60, 0.12), gray(210, 0.12)], 1, 4, rnd);
    });
    const sand = layer((g) => {
      g.lineWidth = 5;
      for (let i = 0; i < 16; i++) {
        g.strokeStyle = i % 2 ? gray(200, 0.22) : gray(60, 0.16);
        g.beginPath();
        for (let x = -8; x <= S + 8; x += 8) {
          const y = (i + 0.5) * (S / 16) + Math.sin((x / S) * Math.PI * 4 + i * 0.9) * 9 + Math.sin((x / S) * Math.PI * 10 + i) * 3;
          g[x < 0 ? 'moveTo' : 'lineTo'](x, y);
        }
        g.stroke();
      }
      K.speckle(g, S, S, 1500, [gray(40, 0.2), gray(240, 0.25)], 0.8, 2, rnd);
    });
    const d = new Uint8Array(S * S * 4);
    for (let i = 0; i < S * S; i++) {
      d[i * 4] = grass[i * 4];
      d[i * 4 + 1] = asphalt[i * 4];
      d[i * 4 + 2] = pave[i * 4];
      d[i * 4 + 3] = sand[i * 4];
    }
    detTex = new T.DataTexture(d, S, S, T.RGBAFormat);
    detTex.wrapS = detTex.wrapT = T.RepeatWrapping;
    detTex.magFilter = T.LinearFilter;
    detTex.minFilter = T.LinearMipmapLinearFilter;
    detTex.generateMipmaps = true;
    detTex.anisotropy = G.maxAniso || 1;
    detTex.needsUpdate = true;
    return detTex;
  }

  const v3 = (hex, k) => {
    const c = K.lin(hex);
    return `vec3(${c.map((v) => (v * (k || 1)).toFixed(4)).join(',')})`;
  };

  class City {
    constructor() {
      const W = TT.WORLD;
      this.W = W;
      this.scene = new T.Scene();
      this.camera = new T.PerspectiveCamera(FOV, 16 / 9, 0.5, 420);
      this.env = K.makeEnv();
      this.scene.fog = new T.Fog('#bfe3fb', 30, 120);
      this.scene.environment = G.envMap();
      this.hemi = new T.HemisphereLight('#bfe0ff', '#a99a86', 1.5);
      this.sun = new T.DirectionalLight('#fff0cf', 3);
      this.sun.castShadow = true;
      this.sun.shadow.bias = -0.0006;
      this.sun.shadow.normalBias = 0.035;
      this.sun.shadow.radius = 2.4;
      this.scene.add(this.hemi, this.sun, this.sun.target);
      this.sky = K.sky();
      this.scene.add(this.sky);
      this.fields();
      this.mat = K.material(this.env, { key: 'city' });
      this.matHole = this.mat;
      this.ground();
      this.water();
      this.vfx = new G.VFX(this.scene);
      this.spin = [];
      this.smoke = [];
      this.beams = [];
      this.boxes = [];
      this.build();
      this.lightmap();
      this.extras();
      this.weatherMeshes();
      this.actors = new Map();
      this.cars = [];
      this.t = 0;
      this.day = -1;
      this.look = { x: 50, y: 0.9, z: 36, dist: DIST, pitch: PITCH, yaw: 0, fov: FOV };
      this.goal = Object.assign({}, this.look);
      this.post = { bloom: 0.5, thr: 0.92, tilt: 0.62, tiltC: 0.45, tiltR: 0.27, vig: 0.26, sat: 1.1, con: 1.04, expo: 1, gain: [1, 1, 1], lift: [0, 0, 0] };
      this.setDay(0);
    }

    onTier(q) {
      const s = this.sun.shadow;
      this.sun.castShadow = q.shadow > 0;
      if (q.shadow && s.mapSize.x !== q.shadow) {
        s.mapSize.set(q.shadow, q.shadow);
        if (s.map) {
          s.map.dispose();
          s.map = null;
        }
      }
    }

    tileKind(x, y) {
      // a rászórt tárgyak (fa, virág, szikla, sövény) alatti talaj
      const W = this.W, A = W.T;
      const v = W.tile(x, y);
      if (v === A.TREE || v === A.FLOWER || v === A.TALL) return A.GRASS;
      if (v === A.ROCK || v === A.HEDGE || v === A.FENCE) {
        const n = {};
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
          const q = W.tile(x + i, y + j);
          if (q === A.SAND || q === A.DARK || q === A.MINT || q === A.GRASS) n[q] = (n[q] || 0) + 1;
        }
        const best = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
        return best != null ? +best : A.GRASS;
      }
      return v;
    }

    fields() {
      const W = this.W, A = W.T;
      const w = W.MW * R, h = W.MH * R;
      const kind = new Uint8Array(W.MW * W.MH);
      for (let y = 0; y < W.MH; y++) for (let x = 0; x < W.MW; x++) kind[y * W.MW + x] = this.tileKind(x, y);
      const at = (x, y) => (x < 0 || y < 0 || x >= W.MW || y >= W.MH ? A.WATER : kind[y * W.MW + x]);
      this.kindAt = at;
      const isLand = (x, y) => { const v = at(x, y); return v !== A.WATER && v !== A.BRIDGE && v !== A.DOCK; };
      const road = (x, y) => { const v = at(x, y); return v === A.ROAD || v === A.CROSS; };
      const paved = (x, y) => { const v = at(x, y); return v === A.ROAD || v === A.CROSS || v === A.WALK || v === A.PLAZA || v === A.DARK || v === A.MINT; };
      const land = field(W, isLand, 3);
      this.land = land;
      const f1 = packFields([land, field(W, road, 1), field(W, paved, 1), field(W, (x, y) => at(x, y) === A.SAND || at(x, y) === A.WATER || at(x, y) === A.DOCK, 3)], w, h, 2);
      const f2 = packFields([field(W, (x, y) => at(x, y) === A.PLAZA, 1), field(W, (x, y) => at(x, y) === A.DARK, 1), field(W, (x, y) => at(x, y) === A.MINT || (y < 16 && x < 26 && at(x, y) === A.WATER), 1), land], w, h, 2);
      // a víz habjához szélesebb tartományú parttávolság
      const f3 = packFields([land, land, land, land], w, h, 6);
      this.F1 = f1;
      this.F2 = f2;
      this.F3 = f3;
      this.fs = new T.Vector4(0, 0, 1 / W.MW, 1 / W.MH);
    }

    landAt(x, z) {
      const W = this.W, w = W.MW * R, h = W.MH * R;
      const fx = U.clamp(x * R - 0.5, 0, w - 1.001), fz = U.clamp(z * R - 0.5, 0, h - 1.001);
      const i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, L = this.land;
      return (L[j * w + i] * (1 - a) + L[j * w + i + 1] * a) * (1 - b) + (L[(j + 1) * w + i] * (1 - a) + L[(j + 1) * w + i + 1] * a) * b;
    }
    // talajmagasság
    groundY(x, z) {
      const d = this.landAt(x, z);
      return d > 0.4 ? 0 : -1.15 * U.ease.inOutQuad(U.clamp((0.4 - d) / 1.7, 0, 1));
    }
    // ahol a szereplők állnak (híd és móló fölött a pallón)
    standY(x, z) {
      const A = this.W.T, v = this.W.tile(Math.floor(x), Math.floor(z));
      return v === A.BRIDGE || v === A.DOCK ? 0.07 : Math.max(-0.12, this.groundY(x, z));
    }

    ground() {
      const W = this.W;
      const P = [], N = [], I = [];
      const vert = (x, z, y) => {
        const e = 0.12, Y = y != null ? y : this.groundY(x, z);
        P.push(x, Y, z);
        if (Y === 0) N.push(0, 1, 0);
        else {
          const nx = this.groundY(x - e, z) - this.groundY(x + e, z), nz = this.groundY(x, z - e) - this.groundY(x, z + e), l = Math.hypot(nx, 2 * e, nz);
          N.push(nx / l, (2 * e) / l, nz / l);
        }
        return P.length / 3 - 1;
      };
      const quad = (x0, z0, x1, z1) => {
        const a = vert(x0, z0), b = vert(x1, z0), c = vert(x1, z1), d = vert(x0, z1);
        I.push(a, d, c, a, c, b);
      };
      for (let z = 0; z < W.MH; z++) {
        let run = -1;
        for (let x = 0; x <= W.MW; x++) {
          let flat = false, skip = x === W.MW;
          if (!skip) {
            let mn = 9, mx = -9;
            for (let j = 0; j <= 2; j++) for (let i = 0; i <= 2; i++) {
              const d = this.landAt(x + i / 2, z + j / 2);
              mn = Math.min(mn, d);
              mx = Math.max(mx, d);
            }
            flat = mn > 0.45;
            skip = mx < -1.6;
          }
          if (flat) {
            if (run < 0) run = x;
            if (x - run >= 12) {
              quad(run, z, x, z + 1);
              run = x;
            }
            continue;
          }
          if (run >= 0) {
            if (x > run) quad(run, z, x, z + 1);
            run = -1;
          }
          if (skip) continue;
          for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) quad(x + i / 3, z + j / 3, x + (i + 1) / 3, z + (j + 1) / 3);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      g.setIndex(I);
      const m = new T.MeshLambertMaterial({ color: 0xffffff });
      K.patch(m, this.env, {
        ground: true, noFx: true, key: 'ground',
        uniforms: { uF1: { value: this.F1 }, uF2: { value: this.F2 }, uDet: { value: detail() }, uFS: { value: this.fs } },
        fpars: 'uniform sampler2D uF1, uF2, uDet; uniform vec4 uFS; float ttPaved, ttRoad;',
        snowK: 'mix(smoothstep(0.40, 0.58, d2.r * 0.7 + texture2D(uDet, vWp.xz * 0.017 + 0.7).g * 0.35 + d1.r * 0.12 + (1.0 - ttPaved) * 0.05), 0.22, ttPaved * 0.75) * (1.0 - ttRoad) * (1.0 - sandK * (1.0 - ttPaved) * 0.55)',
        color: `
          vec2 fu = (vWp.xz - uFS.xy) * uFS.zw;
          vec4 f1 = (texture2D(uF1, fu) - 0.5) * 4.0, f2 = (texture2D(uF2, fu) - 0.5) * 4.0;
          vec4 d1 = texture2D(uDet, vWp.xz * 0.25), d2 = texture2D(uDet, vWp.xz * 0.043 + 0.31), d3 = texture2D(uDet, mat2(0.7071, -0.7071, 0.7071, 0.7071) * vWp.xz * 0.36);
          float px = max(fwidth(vWp.x) + fwidth(vWp.z), 0.012);
          #define EDGE(f, o) smoothstep(-px, px, (f) - (o))
          float gm = d1.r * 0.62 + d2.r * 0.55 - 0.1;
          vec3 c = mix(${v3('#3f8f3a')}, ${v3('#8fd45a')}, gm);
          c = mix(c, ${v3('#5fb04a')}, smoothstep(0.45, 0.62, d2.a) * 0.35);
          float sandK = EDGE(f1.a + (d1.r - 0.5) * 0.22, 0.0);
          vec3 sc = mix(${v3('#e0b56c')}, ${v3('#fff0c0')}, d1.a * 0.75 + d2.r * 0.3 - 0.05);
          sc *= mix(0.62, 1.0, smoothstep(-0.25, 0.55, f1.r));
          c = mix(c, sc, sandK);
          ttPaved = EDGE(f1.b, 0.0);
          c *= 1.0 - 0.3 * smoothstep(-0.28, 0.0, f1.b) * (1.0 - ttPaved);
          vec3 pv = mix(${v3('#a79fb8')}, ${v3('#e8e2ee')}, d1.b * 1.15 - 0.1);
          float plz = EDGE(f2.r, 0.0);
          pv = mix(pv, mix(${v3('#c99a6a')}, ${v3('#fbe3b8')}, d3.b * 1.2 - 0.12) * mix(0.93, 1.05, d2.r), plz);
          pv = mix(pv, ${v3('#d8c8ea')}, (smoothstep(px, 0.0, abs(f2.r - 0.12) - 0.05)) * 0.85);
          float dk = EDGE(f2.g, 0.0), mt = EDGE(f2.b, 0.0);
          pv = mix(pv, mix(${v3('#2e2944')}, ${v3('#6a5f94')}, d3.b * 1.1 - 0.1), dk);
          pv = mix(pv, mix(${v3('#6fc8a8')}, ${v3('#d8fff0')}, d3.b * 1.15 - 0.1), mt);
          pv = mix(pv, ${v3('#f0ecf6')}, smoothstep(0.16, 0.10, f1.b) * (1.0 - dk) * 0.6);
          c = mix(c, pv, ttPaved);
          ttRoad = EDGE(f1.g, 0.0);
          float curb = EDGE(f1.g, -0.2) * (1.0 - ttRoad);
          c = mix(c, ${v3('#f2eef8')}, curb * 0.9);
          vec3 rd = mix(${v3('#3a3950')}, ${v3('#5c5b74')}, d1.g * 0.9 + d2.g * 0.2 - 0.05);
          rd *= mix(0.72, 1.0, smoothstep(0.0, 0.22, f1.g));
          c = mix(c, rd, ttRoad);
          diffuseColor.rgb = c;`,
        light: `
          if (uWet > 0.0) {
            vec3 ttV2 = normalize(cameraPosition - vWp);
            float fr2 = pow(1.0 - saturate(ttV2.y), 2.2) * 0.75 + 0.1;
            float pud = ttPaved * (0.45 + 0.55 * smoothstep(0.48, 0.56, d2.b + d1.g * 0.15)) * uWet;
            outgoingLight = mix(outgoingLight, outgoingLight * 0.62 + fogColor * fr2 * 0.8 + ttL.rgb * uNight * 0.35, pud);
          }`,
      });
      const mesh = new T.Mesh(g, m);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.roadMarks();
    }

    roadMarks() {
      const W = this.W, A = W.T;
      const g = new K.Geo();
      const flat = (x0, z0, x1, z1, c) => g.quad([[x0, 0.012, z0], [x1, 0.012, z0], [x1, 0.012, z1], [x0, 0.012, z1]], [0, 1, 0], c);
      const Y = '#ffd65a', Wt = '#f4f1fa';
      const roads = [[5, 29, 91, 2], [5, 45, 91, 2], [29, 20, 2, 36], [56, 20, 2, 36], [83, 19, 2, 37], [15, 19, 2, 10]];
      const isX = (x, z) => W.tile(Math.floor(x), Math.floor(z)) === A.CROSS;
      const roadAt = (x, z) => { const v = W.tile(Math.floor(x), Math.floor(z)); return v === A.ROAD; };
      const inCross = (x, z) => roads.filter(([a, b, w, h]) => x >= a - 1.2 && x < a + w + 1.2 && z >= b - 1.2 && z < b + h + 1.2).length > 1;
      for (const [x, y, w, h] of roads) {
        if (w > h) for (let i = x + 0.3; i < x + w - 0.8; i += 1.5) {
          if (!inCross(i, y + 1) && !inCross(i + 0.8, y + 1) && roadAt(i, y)) flat(i, y + 0.955, i + 0.85, y + 1.045, Y);
        } else for (let j = y + 0.3; j < y + h - 0.8; j += 1.5) {
          if (!inCross(x + 1, j) && !inCross(x + 1, j + 0.8) && roadAt(x, j)) flat(x + 0.955, j, x + 1.045, j + 0.85, Y);
        }
      }
      for (let z = 0; z < W.MH; z++) for (let x = 0; x < W.MW; x++) {
        if (!isX(x, z)) continue;
        const vert = isX(x - 1, z) || isX(x + 1, z); // vízszintes sor → függőleges csíkok
        for (let i = 0; i < 2; i++) {
          if (vert) flat(x + 0.12 + i * 0.5, z + 0.08, x + 0.38 + i * 0.5, z + 0.92, Wt);
          else flat(x + 0.08, z + 0.12 + i * 0.5, x + 0.92, z + 0.38 + i * 0.5, Wt);
        }
      }
      const m = new T.Mesh(g.build(), K.material(this.env, { ground: true, key: 'marks', snowK: '0.15', mat: { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } }));
      m.receiveShadow = true;
      this.scene.add(m);
    }

    waterMat(pond) {
      const u = this.wu || (this.wu = {
        uTime: this.env.uTime, uNight: this.env.uNight, uF: { value: this.F3 }, uFS: { value: this.fs }, uDet: { value: detail() },
        deep: { value: new T.Color('#1f8fd6') }, shal: { value: new T.Color('#46d0dc') }, skyC: { value: new T.Color('#bfe3fb') }, sunD: { value: new T.Vector3(0, 1, 0) }, sunC: { value: new T.Color('#fff') },
      });
      const m = new T.ShaderMaterial({
        transparent: true, fog: true, depthWrite: !pond,
        uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), u),
        vertexShader: `varying vec3 vW;
          #include <fog_pars_vertex>
          void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
          }`,
        fragmentShader: `varying vec3 vW; uniform float uTime, uNight; uniform sampler2D uF, uDet; uniform vec4 uFS; uniform vec3 deep, shal, skyC, sunD, sunC;
          #include <fog_pars_fragment>
          float h2(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
          float vn(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.0-2.0*f);
            return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
          void main(){
            vec2 p = vW.xz;
            float d = ${pond ? '-1.4' : `-(texture2D(uF, (p - uFS.xy) * uFS.zw).r - 0.5) * 12.0`};
            ${pond ? '' : `vec2 q = (p - uFS.xy) * uFS.zw; vec2 o = max(abs(q - 0.5) - 0.5, 0.0) / uFS.zw; d = max(d, length(o)) ;`}
            float t = uTime;
            float a = vn(p * 0.55 + vec2(t * 0.22, t * 0.13)), b = vn(p * 1.3 - vec2(t * 0.31, -t * 0.2)), c2 = vn(p * 3.1 + vec2(-t * 0.5, t * 0.42));
            float hgt = a * 0.55 + b * 0.3 + c2 * 0.15;
            vec3 N = normalize(vec3((vn(p * 1.3 - vec2(t * 0.31, -t * 0.2) + vec2(0.12, 0.0)) - b) * 1.5 + (vn(p * 3.1 + vec2(-t * 0.5 + 0.1, t * 0.42)) - c2) * 0.8, 1.0, (vn(p * 1.3 - vec2(t * 0.31, -t * 0.2) + vec2(0.0, 0.12)) - b) * 1.5 + (vn(p * 3.1 + vec2(-t * 0.5, t * 0.42 + 0.1)) - c2) * 0.8));
            vec3 V = normalize(cameraPosition - vW);
            float k = smoothstep(0.0, 4.5, d + a * 0.8);
            vec3 c = mix(shal, deep, k);
            c *= 0.86 + 0.3 * hgt;
            float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
            c = mix(c, skyC, fr * 0.55);
            vec3 H = normalize(V + normalize(sunD));
            c += sunC * pow(max(dot(N, H), 0.0), 220.0) * 1.6;
            float cell = smoothstep(0.60, 0.72, vn(p * 1.05 + vec2(sin(t * 0.3), t * 0.12)) * 0.6 + b * 0.5);
            c += mix(vec3(0.10, 0.13, 0.13), vec3(0.02, 0.03, 0.06), uNight) * cell;
            float al = mix(0.62, 0.97, smoothstep(0.1, 1.8, d));
            ${pond ? 'al = 0.94;' : `
            float w1 = d - 0.42 - 0.22 * sin(t * 0.9 + a * 3.0);
            float foam = smoothstep(0.13 + b * 0.12, 0.0, abs(w1)) + smoothstep(0.2, 0.05, d + (b - 0.5) * 0.25);
            float r2 = fract(d * 0.62 - t * 0.11 + a * 0.5); foam += smoothstep(0.09, 0.0, abs(r2 - 0.5)) * smoothstep(3.6, 0.8, d) * smoothstep(0.42, 0.62, b) * 0.6;
            foam = clamp(foam, 0.0, 1.0) * mix(1.0, 0.5, uNight);
            c = mix(c, vec3(0.93, 0.98, 1.0) * mix(1.0, 0.5, uNight), foam); al = max(al, foam);`}
            gl_FragColor = vec4(c, al);
            #include <fog_fragment>
          }`,
      });
      return m;
    }
    water() {
      const m = new T.Mesh(new T.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), this.waterMat(false));
      m.position.set(50, -0.34, 36);
      m.renderOrder = 2;
      this.scene.add(m);
      this.waterMesh = m;
      const p = new T.Mesh(new T.CircleGeometry(2.62, 40).rotateX(-Math.PI / 2), this.waterMat(true));
      p.position.set(14, 0.05, 37.5);
      p.renderOrder = 2;
      this.scene.add(p);
    }

    // ---------- Épületek, növények, tárgyak darabokba (chunk) összevonva ----------
    build() {
      const W = this.W, A = W.T;
      const CW = 25, CH = 24;
      const chunks = new Map();
      const at = (x, z) => {
        const k = Math.floor(U.clamp(x, 0, 99) / CW) + ',' + Math.floor(U.clamp(z, 0, 71) / CH);
        if (!chunks.has(k)) chunks.set(k, new K.Geo());
        return chunks.get(k);
      };
      this.lights = [];
      this.occ = [];
      const B = G.build3.B, P = G.build3.P;
      for (const b of W.buildings) {
        const cx = b.x + b.w / 2, cz = b.y + b.h / 2;
        const g = at(cx, cz);
        const out = { signs: [], lights: [], spin: [], smoke: [], beams: [] };
        const before = g.p.length;
        g.push(cx, 0, cz);
        (B[b.kind] || B.house)(g, b, out, this.env);
        g.pop();
        let top = 0;
        for (let i = before + 1; i < g.p.length; i += 3) top = Math.max(top, g.p[i]);
        this.boxes.push({ x0: b.x + 0.1, x1: b.x + b.w - 0.1, z0: b.y + 0.1, z1: b.y + b.h - 0.1, h: top });
        this.occ.push([b.x, b.y, b.w, b.h]);
        for (const l of out.lights) this.lights.push({ x: cx + l[0], z: cz + l[1], r: l[2], c: l[3], k: l[4] });
        for (const s of out.signs) {
          const m = K.sign(this.env, s.text, s);
          m.position.set(cx + s.x, s.y, cz + s.z);
          if (s.tilt) m.rotation.z = s.tilt;
          this.scene.add(m);
        }
        for (const s of out.spin) this.addSpin(s, cx, cz);
        for (const s of out.smoke) this.smoke.push({ x: cx + s[0], y: s[1], z: cz + s[2], c: s[3], k: s[4] || 1, t: Math.random() });
        for (const s of out.beams) this.beams.push(Object.assign({}, s, { x: cx + s.x, z: cz + s.z }));
      }
      // növényzet a csempék szerint
      const rnd = U.rng(4242);
      this.trees = [];
      for (let z = 0; z < W.MH; z++) for (let x = 0; x < W.MW; x++) {
        const v = W.tile(x, z);
        const g = at(x, z);
        const cx = x + 0.5, cz = z + 0.5;
        if (v === A.TREE) {
          if (z > 15 && this.landAt(cx, cz) < 2.4) P.palm(g, cx, cz, rnd);
          else P.tree(g, cx, cz, rnd);
          this.trees.push([cx, cz]);
        } else if (v === A.FLOWER) P.flower(g, cx, cz, rnd);
        else if (v === A.ROCK) P.rock(g, cx, cz, rnd, 0, this.kindAt(x, z) === A.DARK ? '#6a6090' : '#b0a89c');
        else if (v === A.HEDGE) P.hedge(g, cx, cz, rnd);
        else if (v === A.GRASS && rnd() < 0.55 && this.landAt(cx, cz) > 0.7) P.tuft(g, cx + rnd() * 0.6 - 0.3, cz + rnd() * 0.6 - 0.3, rnd);
        else if (v === A.SAND && this.landAt(cx, cz) > 1 && rnd() < 0.018 && z > 55) this.shell(g, cx, cz, rnd);
      }
      // díszek
      W.props.forEach((p, i) => {
        const x = p.x, z = p.y, g = at(x, z);
        if (p.kind === 'fountain') {
          P.fountain(g, x + 1.5, z + 1);
          this.fountain = { x: x + 1.5, z: z + 1 };
        } else if (p.kind === 'statue') P.statue(g, x + 0.5, z + 0.3);
        else if (p.kind === 'bench') P.bench(g, x + 1, z + 0.55);
        else if (p.kind === 'lamp') this.lamp(g, x + 0.5, z + 0.3);
        else if (p.kind === 'umbrella') P.umbrella(g, x + 0.5, z + 0.3, 0, i);
        else if (p.kind === 'crate') P.crate(g, x + 0.5, z + 0.5);
        else if (p.kind === 'hydrant') P.hydrant(g, x + 0.5, z + 0.35);
        else if (p.kind === 'sign') {
          P.sign(g, x, z - 0.2);
          const m = K.sign(this.env, p.text, { h: 0.42, bg: '#a5682f', border: '#5b3518', color: '#fff6d8', outline: '#5b3518', night: 0.7, r: 14 });
          m.position.set(x + 0.5, 1.06, z + 0.38);
          this.scene.add(m);
        } else if (p.kind === 'portal') this.portal(g, x + 0.5, z + 0.5);
      });
      // utcai lámpák, kukák, közlekedési lámpák az utak mentén (csak látvány, a járda szélén)
      for (const z of [28.12, 31.88, 44.12, 47.88]) for (let x = 8.5; x < 95; x += 8) {
        const kx = Math.floor(x), kz = Math.floor(z);
        if (W.tile(kx, kz) !== A.WALK) continue;
        if (W.buildings.some((b) => b.door && Math.abs(b.door[0] - x) < 1.8 && Math.abs(b.door[1] - z) < 3.6)) continue;
        this.lamp(at(x, z), x, z < 30 || (z > 40 && z < 46) ? z - 0.02 : z + 0.02);
        if (rnd() < 0.4) P.bin(at(x, z), x + 0.6, z);
      }
      for (const vx of [29, 56, 83]) for (const hz of [29, 45]) {
        P.traffic(at(vx, hz), vx - 0.35, hz + 2.35, 0, 0);
        P.traffic(at(vx, hz), vx + 2.35, hz - 0.35, 0, Math.PI);
      }
      // tóparti kövek és tavirózsák
      {
        const g = at(14, 37);
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2;
          g.ball(14 + Math.cos(a) * 2.66, 0.03, 37.5 + Math.sin(a) * 2.66, 0.26 + rnd() * 0.12, ['#b8b2c0', '#a29cae', '#cbc5d2'][i % 3], { seg: 6, rows: 4, sy: 0.7, jitter: 0.25, grad: 0.4 });
        }
        for (const [x, z, r] of [[-1.2, 0.6, 0.34], [-0.7, 1.1, 0.26], [1.3, -0.8, 0.32], [1.5, 0.3, 0.24]]) {
          g.cyl(14 + x, 0.06, 37.5 + z, r, r, 0.03, '#3f9d4a', { seg: 10, top: '#58c065' });
          if (r > 0.3) g.ball(14 + x, 0.14, 37.5 + z, 0.11, '#ff9ec4', { seg: 6 });
        }
      }
      this.planks(at);
      this.gates();
      this.carnival(at(50, 10));
      this.chunks = [];
      for (const g of chunks.values()) {
        if (g.empty) continue;
        const m = new T.Mesh(g.build(), this.mat);
        m.castShadow = m.receiveShadow = true;
        this.scene.add(m);
        this.chunks.push(m);
      }
      this.skyline();
    }

    shell(g, x, z, rnd) {
      if (rnd() < 0.5) {
        const c = ['#ff9e7a', '#ffd0a8'][Math.floor(rnd() * 2)], st = [];
        g.push(x, 0.03, z, rnd() * 6, 1, -Math.PI / 2);
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? 0.07 : 0.18, a = (i * Math.PI) / 5;
          st.push([Math.cos(a) * r, Math.sin(a) * r]);
        }
        g.prism(st, 0, 0.05, c);
        g.pop();
      } else g.ball(x, 0.02, z, 0.11, '#fff0e0', { seg: 6, sy: 0.6 });
    }

    lamp(g, x, z) {
      G.build3.P.lamp(g, x, z);
      this.lights.push({ x, z: z + 0.1, r: 3.4, c: [1, 0.78, 0.45], k: 1.1 });
      this.occ.push([x - 0.12, z - 0.12, 0.24, 0.24]);
    }

    // hidak és móló: pallók, korlátok, cölöpök
    planks(at) {
      const W = this.W, A = W.T;
      const rnd = U.rng(9);
      const is = (x, z, v) => W.tile(x, z) === v;
      for (let z = 0; z < W.MH; z++) for (let x = 0; x < W.MW; x++) {
        const v = W.tile(x, z);
        if (v !== A.BRIDGE && v !== A.DOCK) continue;
        const g = at(x, z), br = v === A.BRIDGE;
        const cols = br ? ['#c98a4e', '#b87a42', '#d6985a'] : ['#a87a4e', '#96693f', '#b58658'];
        for (let i = 0; i < 3; i++) g.box(x + 0.5, -0.05, z + (i + 0.5) / 3, 1.0, 0.11, 0.3, cols[Math.floor(rnd() * 3)], { b: 0.015 });
        const L = !is(x - 1, z, v), Rr = !is(x + 1, z, v), Up = !is(x, z - 1, v), Dn = !is(x, z + 1, v);
        const open = (nx, nz) => W.tile(nx, nz) !== A.WATER;
        const post = (px, pz) => {
          g.cyl(px, -1.2, pz, 0.1, 0.09, br ? 2.0 : 1.75, '#7a5230', { seg: 6 });
          g.ball(px, br ? 0.84 : 0.58, pz, 0.12, br ? '#ffd23f' : '#8a6038', { seg: 6 });
        };
        if (L && !open(x - 1, z)) {
          g.box(x + 0.05, br ? 0.55 : 0.36, z + 0.5, 0.08, 0.08, 1.0, '#8a5c34', { b: 0.01 });
          if (z % 2 === 0) post(x + 0.05, z + 0.5);
        }
        if (Rr && !open(x + 1, z)) {
          g.box(x + 0.95, br ? 0.55 : 0.36, z + 0.5, 0.08, 0.08, 1.0, '#8a5c34', { b: 0.01 });
          if (z % 2 === 0) post(x + 0.95, z + 0.5);
        }
        if (!br && Up && !open(x, z - 1)) {
          g.box(x + 0.5, 0.36, z + 0.05, 1.0, 0.08, 0.08, '#8a5c34', { b: 0.01 });
          if (x % 2 === 0) post(x + 0.5, z + 0.05);
        }
        if (!br && Dn && !open(x, z + 1)) {
          g.box(x + 0.5, 0.36, z + 0.95, 1.0, 0.08, 0.08, '#8a5c34', { b: 0.01 });
          if (x % 2 === 0) post(x + 0.5, z + 0.95);
        }
      }
    }

    gates() {
      this.gateMeshes = [];
      for (const g0 of this.W.gates) {
        const g = new K.Geo();
        const w = g0.w, h = g0.h, vert = h > w;
        const L = Math.max(w, h);
        g.push(g0.x + w / 2, 0.05, g0.y + h / 2, vert ? Math.PI / 2 : 0);
        for (const s of [-1, 1]) {
          g.box(s * (L / 2 - 0.08), 0, 0, 0.24, 1.35, 0.3, '#3a3658', { b: 0.03 });
          g.mat(1.9, 0, 0);
          g.ball(s * (L / 2 - 0.08), 1.47, 0, 0.14, '#ff4040', { seg: 8 });
          g.mat(0, 0, 0);
        }
        for (const y of [0.4, 0.88]) {
          const n = Math.round((L - 0.2) / 0.25);
          for (let i = 0; i < n; i++) g.box(-L / 2 + 0.1 + ((i + 0.5) * (L - 0.2)) / n, y, 0, (L - 0.2) / n + 0.01, 0.24, 0.12, i % 2 ? '#ff4f4f' : '#fff4f0', { b: 0 });
        }
        // lakat
        g.box(0, 0.42, 0.13, 0.42, 0.36, 0.14, '#ffc93c', { b: 0.05 });
        g.box(-0.12, 0.76, 0.13, 0.07, 0.22, 0.07, '#c8ccd8', { b: 0.02 });
        g.box(0.12, 0.76, 0.13, 0.07, 0.22, 0.07, '#c8ccd8', { b: 0.02 });
        g.box(0, 0.94, 0.13, 0.31, 0.07, 0.07, '#c8ccd8', { b: 0.02 });
        g.pop();
        const m = new T.Mesh(g.build(), this.mat);
        m.castShadow = true;
        this.scene.add(m);
        this.gateMeshes.push({ g: g0, m });
      }
    }

    portal(g, x, z) {
      const n = 14;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        g.push(x + Math.cos(a) * 1.0, 1.25 + Math.sin(a) * 1.15, z, 0, 1, 0, a);
        g.box(0, -0.2, 0, 0.3, 0.46, 0.36, i % 2 ? '#4a3a78' : '#5d4a94', { b: 0.05 });
        g.pop();
      }
      g.box(x, 0, z, 1.8, 0.16, 0.8, '#3d3068', { b: 0.04 });
      const m = new T.Mesh(new T.CircleGeometry(0.98, 36), new T.ShaderMaterial({
        transparent: true, side: T.DoubleSide, uniforms: { t: this.env.uTime, k: { value: 1 } },
        vertexShader: 'varying vec2 v; void main(){ v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 v; uniform float t, k; void main(){ float r = length(v), a = atan(v.y, v.x);
          float s = sin(a * 3.0 + r * 9.0 - t * 2.6) * 0.5 + 0.5; float s2 = sin(a * 5.0 - r * 14.0 + t * 3.4) * 0.5 + 0.5;
          vec3 c = mix(vec3(0.10, 0.02, 0.30), vec3(0.75, 0.22, 1.5), s * s) + vec3(0.3, 0.9, 1.4) * pow(s2, 6.0) * 0.6 + vec3(1.4, 1.0, 2.0) * smoothstep(0.35, 0.0, r);
          gl_FragColor = vec4(c * k, smoothstep(1.0, 0.94, r)); }`,
      }));
      m.scale.y = 1.12;
      m.position.set(x, 1.25, z + 0.02);
      this.scene.add(m);
      this.portalMesh = m;
      this.lights.push({ x, z: z + 0.7, r: 3, c: [0.7, 0.3, 1], k: 1.2 });
    }

    // forgó részek: pizza a tetőn, kérdőjel a Rébusz Tornyon
    addSpin(s, cx, cz) {
      const g = new K.Geo();
      if (s.kind === 'pizza') {
        g.push(0, 0, 0, 0, 1, Math.PI / 2);
        g.cyl(0, -0.1, 0, 1.0, 1.0, 0.2, '#e0a050', { seg: 24 });
        g.cyl(0, 0.08, 0, 0.88, 0.86, 0.06, '#ffd65a', { seg: 24 });
        g.cyl(0, -0.14, 0, 0.88, 0.86, 0.06, '#ffd65a', { seg: 24 });
        for (let i = 0; i < 7; i++) {
          const a = i * 2.4, r = i === 0 ? 0 : 0.34 + (i % 3) * 0.13;
          for (const y of [0.13, -0.17]) g.cyl(Math.cos(a) * r, y, Math.sin(a) * r, 0.15, 0.15, 0.04, '#d8402a', { seg: 10 });
        }
        g.pop();
      } else if (s.kind === 'star') {
        const pts = [];
        for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 0.36 : 0.8; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
        g.mat(1.25, 0, 0);
        g.prism(pts, -0.16, 0.16, '#ffd23f');
      } else {
        // vastag kérdőjel gömbsorból
        g.mat(1.5, 0, 0);
        const pts = [];
        for (let i = 0; i <= 12; i++) {
          const a = Math.PI * 1.05 - (i / 12) * Math.PI * 1.5;
          pts.push([Math.cos(a) * 0.55, 0.7 + Math.sin(a) * 0.55]);
        }
        pts.push([0, -0.05], [0, -0.3]);
        for (const [x, y] of pts) g.ball(x, y, 0, 0.24, '#3dff7a', { seg: 9 });
        g.ball(0, -0.85, 0, 0.27, '#3dff7a', { seg: 10 });
      }
      const m = new T.Mesh(g.build(), this.mat);
      m.position.set(cx + s.x, s.y, cz + s.z);
      m.castShadow = true;
      this.scene.add(m);
      this.spin.push({ m, sp: s.kind === 'pizza' ? 0.7 : 1.1, y: s.y, bob: s.kind === 'pizza' ? 0 : 0.18 });
    }

    // vidámparki móló északon: óriáskerék, sátrak
    carnival(g) {
      for (let x = 43; x < 58; x++) for (let z = 8; z < 15; z++) g.box(x + 0.5, -0.08, z + 0.5, 0.98, 0.14, 0.98, (x + z) % 2 ? '#a87a4e' : '#b58658', { b: 0.02 });
      for (let x = 43; x <= 58; x += 3) for (const z of [8.1, 11.5, 14.9]) g.cyl(x, -1.4, z, 0.16, 0.16, 1.5, '#6a4628', { seg: 6 });
      const tent = (x, z, r, c1, c2) => {
        g.cyl(x, 0.05, z, r, r, 1.1, c2, { seg: 12, cap: false });
        for (let i = 0; i < 12; i++) {
          const a0 = (i / 12) * 6.2832, a1 = ((i + 1) / 12) * 6.2832, am = (a0 + a1) / 2, q = r * 1.16;
          const ids = [[x, 2.4, z], [x + Math.cos(a0) * q, 1.1, z + Math.sin(a0) * q], [x + Math.cos(a1) * q, 1.1, z + Math.sin(a1) * q]].map((p) => g.vert(p[0], p[1], p[2], Math.cos(am) * 0.7, 0.7, Math.sin(am) * 0.7, i % 2 ? c1 : c2));
          g.face3(ids[0], ids[1], ids[2], Math.cos(am) * 0.7, 0.7, Math.sin(am) * 0.7);
        }
        g.mat(0, 1, 0);
        g.box(x + 0.2, 2.4, z, 0.4, 0.25, 0.03, c1, { b: 0 });
        g.mat(0, 0, 0);
      };
      tent(44.8, 12.8, 1.3, '#ff4f81', '#fff4f0');
      tent(56.3, 13, 1.25, '#3fa7ff', '#fff4f0');
      tent(56.2, 9.6, 1.1, '#ffd23f', '#ff8c42');
      for (const s of [-1, 1]) {
        for (const q of [-1, 1]) {
          g.push(50.5 + q * 1.5, 0, 10.6 + s * 0.75, 0, 1, 0, q * 0.27);
          g.box(0, 0, 0, 0.24, 5.9, 0.2, '#f4f1fa', { b: 0.03 });
          g.pop();
        }
      }
      // a kerék külön forog
      const w = new K.Geo();
      const RR = 4.7;
      for (const z of [-0.42, 0.42]) for (let i = 0; i < 32; i++) {
        const a = (i / 32) * 6.2832;
        w.push(Math.cos(a) * RR, Math.sin(a) * RR, z, 0, 1, 0, a);
        w.box(0, -0.47, 0, 0.14, 0.95, 0.12, i % 4 < 2 ? '#ff5f8f' : '#ffd23f', { b: 0 });
        w.pop();
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.2832;
        for (const z of [-0.42, 0.42]) {
          w.push(0, 0, z, 0, 1, 0, a);
          w.box(0, 0, 0, 0.1, RR, 0.08, '#e8e4f8', { b: 0 });
          w.pop();
        }
      }
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * 6.2832;
        w.mat(1.8, 0, 0);
        w.ball(Math.cos(a) * RR, Math.sin(a) * RR, 0.55, 0.1, ['#fff2b0', '#ff9be0', '#8fe0ff'][i % 3], { seg: 5, rows: 3 });
      }
      w.mat(1.4, 0, 0);
      w.push(0, 0, 0.5, 0, 1, Math.PI / 2);
      w.cyl(0, 0, 0, 0.55, 0.55, 0.15, '#ffd23f', { seg: 14 });
      w.pop();
      const m = new T.Mesh(w.build(), this.mat);
      m.position.set(50.5, 5.75, 10.6);
      m.castShadow = true;
      this.scene.add(m);
      this.wheel = m;
      this.cabins = [];
      const cols = ['#ff5f6d', '#3fa7ff', '#ffd23f', '#7bd65b', '#c06bff', '#ff8c42', '#2ec4b6', '#ff8cc8'];
      for (let i = 0; i < 8; i++) {
        const c = new K.Geo();
        c.box(0, -1.0, 0, 0.85, 0.5, 0.75, cols[i], { b: 0.12 });
        c.box(0, -0.12, 0, 0.95, 0.12, 0.85, cols[i], { b: 0.04 });
        for (const s of [-1, 1]) c.box(s * 0.36, -0.55, 0, 0.06, 0.5, 0.06, '#f4f1fa', { b: 0 });
        c.mat(0.9, 0, 0);
        c.box(0, -0.25, 0, 0.3, 0.1, 0.3, '#fff0c0', { b: 0 });
        const q = new T.Mesh(c.build(), this.mat);
        this.scene.add(q);
        this.cabins.push(q);
      }
    }

    // távoli városrész az öböl túlpartján
    skyline() {
      const g = new K.Geo();
      const rnd = U.rng(606);
      const pal = ['#6f8fc0', '#8aa4cf', '#5f7fb4', '#9a8fc8', '#7fb0c8', '#b08fb8'];
      const tower = (x, z, w, h, far) => {
        const c = pal[Math.floor(rnd() * pal.length)];
        g.mat(0, 0, 0);
        g.box(x, -0.5, z, w, h, w * 0.8, c, { b: 0.12, dark: 0.1 });
        if (rnd() < 0.6) g.box(x, h - 0.6, z, w * 0.6, 1.2 + rnd() * 2, w * 0.5, U.shade(c, 0.08), { b: 0.1 });
        const nx = Math.max(2, Math.floor(w / 0.8)), ny = Math.floor(h / 1.15);
        const s = far ? -1 : 1;
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          if (rnd() < 0.35) continue;
          const wx = x - w / 2 + ((i + 0.5) * w) / nx;
          g.mat(rnd() < 0.6 ? 0.4 + rnd() * 0.6 : 0, 0, 0.4);
          g.quad([[wx - 0.22, j * 1.15, z + s * (w * 0.4 + 0.02)], [wx + 0.22, j * 1.15, z + s * (w * 0.4 + 0.02)], [wx + 0.22, j * 1.15 + 0.62, z + s * (w * 0.4 + 0.02)], [wx - 0.22, j * 1.15 + 0.62, z + s * (w * 0.4 + 0.02)]], [0, 0, s], rnd() < 0.5 ? '#a8d8f8' : '#7ab8e8');
        }
        g.mat(0, 0, 0);
      };
      g.box(50, -1.2, -34, 190, 1.1, 22, '#8fae7a', { b: 0.3 });
      for (let i = 0; i < 46; i++) {
        const x = -38 + i * 3.9 + rnd() * 1.6;
        const c = 1 - Math.abs(x - 48) / 100;
        tower(x, -31 - rnd() * 8, 2.4 + rnd() * 1.8, 4 + rnd() * 9 * c + 10 * c * c, false);
      }
      // hegyek a távolban
      for (let i = 0; i < 13; i++) {
        const x = -90 + i * 23 + rnd() * 8, r = 14 + rnd() * 12;
        g.cyl(x, -1, -78 - rnd() * 14, r, 0.5, 13 + rnd() * 14, ['#7fa3c8', '#8fb0d0', '#7898c4'][i % 3], { seg: 7, cap: false, rot: rnd() * 3 });
      }
      const m = new T.Mesh(g.build(), this.mat);
      this.scene.add(m);
      this.skylineMesh = m;
    }

    // AO és éjszakai lámpafény a talajhoz és a falak aljához
    lightmap() {
      const W = this.W, q = 4, w = W.MW * q, h = W.MH * q;
      const c = TT.makeCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#000';
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'lighter';
      for (const l of this.lights) {
        const x = l.x * q, y = l.z * q, r = l.r * q * 1.15;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const col = (k) => `rgb(${l.c.map((v) => Math.round(U.clamp(v * k * l.k * 0.5, 0, 1) * 255)).join(',')})`;
        gr.addColorStop(0, col(1));
        gr.addColorStop(0.35, col(0.55));
        gr.addColorStop(0.7, col(0.14));
        gr.addColorStop(1, 'rgb(0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      const rgb = g.getImageData(0, 0, w, h).data;
      const ao = new Float32Array(w * h);
      const fill = (x, y, ww, hh, v) => {
        for (let j = Math.floor(y * q); j < Math.ceil((y + hh) * q); j++) for (let i = Math.floor(x * q); i < Math.ceil((x + ww) * q); i++) if (i >= 0 && j >= 0 && i < w && j < h) ao[j * w + i] = Math.max(ao[j * w + i], v);
      };
      for (const [x, y, ww, hh] of this.occ) fill(x, y, ww, hh, 1);
      for (const [x, y] of this.trees) fill(x - 0.42, y - 0.42, 0.84, 0.84, 0.8);
      for (let z = 0; z < W.MH; z++) for (let x = 0; x < W.MW; x++) if (W.tile(x, z) === W.T.HEDGE) fill(x, z, 1, 1, 0.9);
      boxBlur(ao, w, h, 2);
      boxBlur(ao, w, h, 2);
      const d = new Uint8Array(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        d[i * 4] = rgb[i * 4];
        d[i * 4 + 1] = rgb[i * 4 + 1];
        d[i * 4 + 2] = rgb[i * 4 + 2];
        d[i * 4 + 3] = Math.round(255 * (1 - 0.62 * Math.min(1, ao[i] * 1.15)));
      }
      const t = new T.DataTexture(d, w, h, T.RGBAFormat);
      t.minFilter = t.magFilter = T.LinearFilter;
      t.needsUpdate = true;
      this.env.uLm.value = t;
      this.env.uLmS.value.set(0, 0, 1 / W.MW, 1 / W.MH);
      this.env.uLmK.value = 1.25;
      this.env.uAoK.value = 1;
    }

    // léghajó, hajók, sirályok
    extras() {
      const mk = (fn) => {
        const g = new K.Geo();
        fn(g);
        const m = new T.Mesh(g.build(), this.mat);
        this.scene.add(m);
        return m;
      };
      this.blimp = mk((g) => {
        g.mat(0, 0, 0.3);
        g.ball(0, 0, 0, 1.35, '#ff5f6d', { sx: 2.5, seg: 18, rows: 12 });
        g.ball(0.05, 0, 0, 1.37, '#fff4f0', { sx: 0.95, seg: 18, rows: 12 });
        g.mat(0, 0, 0);
        g.box(0.2, -1.95, 0, 1.6, 0.6, 0.75, '#3a3658', { b: 0.12 });
        for (const [y, z, r] of [[1.0, 0, 0], [-1.0, 0, 0], [0, 1.0, 1.57], [0, -1.0, 1.57]]) {
          g.push(-2.9, y, z, 0, 1, r);
          g.box(0, -0.5, 0, 1.2, 1.0, 0.1, '#3f6fd8', { b: 0.02 });
          g.pop();
        }
        g.mat(1.8, 0, 0);
        g.ball(3.4, 0, 0, 0.14, '#ff4040', { seg: 6 });
      });
      const bs = K.sign(this.env, 'TEENY TITANS 3', { h: 0.95, bg: null, color: '#ffffff', outline: '#2b1e5c', night: 1.9 });
      bs.position.set(0, 0, 1.5);
      this.blimp.add(bs);
      const boat = (c1, c2) => mk((g) => {
        g.prism([[-1.3, 0.35], [1.7, 0.35], [1.1, -0.25], [-1.1, -0.25]], -0.55, 0.55, c1, { side: c1 });
        g.box(0, 0.35, 0, 2.6, 0.08, 1.15, '#c98a4e', { b: 0.01 });
        g.cyl(0.1, 0.35, 0, 0.06, 0.05, 3.0, '#7a5230', { seg: 6 });
        for (const s of [1, -1]) {
          const a = g.vert(0.18, 0.75, 0, 0, 0.1, s, c2), b = g.vert(1.45, 0.75, 0, 0, 0.1, s, c2), d = g.vert(0.18, 3.1, 0, 0, 0.1, s, c2);
          g.face3(a, b, d, 0, 0, s);
          const e = g.vert(0.02, 0.75, 0, 0, 0.1, s, '#ffffff'), f = g.vert(-1.15, 0.75, 0, 0, 0.1, s, '#ffffff'), h = g.vert(0.02, 2.7, 0, 0, 0.1, s, '#ffffff');
          g.face3(e, f, h, 0, 0, s);
        }
      });
      this.boats = [
        { m: boat('#ffffff', '#ff5f6d'), z: 1.5, x: 10, v: 0.5 }, { m: boat('#3fa7ff', '#ffd23f'), z: -6, x: 60, v: -0.42 },
        { m: boat('#ff8c42', '#ffffff'), z: 69.5, x: 70, v: 0.36 }, { m: boat('#7bd65b', '#c06bff'), z: 66.5, x: 12, v: -0.3 },
      ];
      this.gulls = [];
      for (let i = 0; i < 6; i++) {
        const g = new T.Group();
        const body = new K.Geo();
        body.ball(0, 0, 0, 0.12, '#ffffff', { sx: 2, seg: 7 });
        body.ball(0.24, 0.05, 0, 0.09, '#ffffff', { seg: 6 });
        body.ball(0.35, 0.03, 0, 0.04, '#ffb300', { seg: 5, sx: 1.6 });
        g.add(new T.Mesh(body.build(), this.mat));
        const wings = [-1, 1].map((s) => {
          const wg = new K.Geo();
          const col = '#f4f7ff';
          for (const n of [1, -1]) {
            const a = wg.vert(-0.1, 0, 0, 0, n, 0, col), b = wg.vert(0.14, 0, 0, 0, n, 0, col), c = wg.vert(0.02, 0, s * 0.62, 0, n, 0, '#9fb0cc');
            wg.face3(a, b, c, 0, n, 0);
          }
          const m = new T.Mesh(wg.build(), this.mat);
          g.add(m);
          return m;
        });
        g.scale.setScalar(0.72);
        this.scene.add(g);
        this.gulls.push({ g, wings, cx: [30, 47, 70, 55, 20, 84][i], cz: [60, 63, 62, 14, 62, 14][i], r: 4 + i, h: 3.4 + (i % 3) * 0.7, a: i * 1.4, v: 0.28 + (i % 3) * 0.07 });
      }
      // éjszakai fénypászták a Csatakupola fölött
      this.beamMeshes = this.beams.map((b) => {
        const m = new T.Mesh(new T.CylinderGeometry(1.5, 0.16, 15, 20, 1, true).translate(0, 7.5, 0), new T.ShaderMaterial({
          transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { c: { value: new T.Color(b.c) }, k: this.env.uNight },
          vertexShader: 'varying vec2 v; varying vec3 n, e; void main(){ v = uv; vec4 q = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; e = -q.xyz; gl_Position = projectionMatrix * q; }',
          fragmentShader: 'varying vec2 v; varying vec3 n, e; uniform vec3 c; uniform float k; void main(){ float f = pow(1.0 - v.y, 1.6) * pow(abs(dot(normalize(n), normalize(e))), 1.5); gl_FragColor = vec4(c, f * 0.55 * k); }',
        }));
        m.position.set(b.x, b.y, b.z);
        m.renderOrder = 5;
        this.scene.add(m);
        return m;
      });
    }

    // eső és hó: a kamera körüli dobozban, teljesen a videokártyán
    weatherMeshes() {
      const mk = (n, snow) => {
        const g = new T.InstancedBufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
        g.setIndex([0, 1, 2, 0, 2, 3]);
        const o = new Float32Array(n * 4), rnd = U.rng(3);
        for (let i = 0; i < n * 4; i++) o[i] = rnd();
        g.setAttribute('off', new T.InstancedBufferAttribute(o, 4));
        g.instanceCount = n;
        const m = new T.Mesh(g, new T.ShaderMaterial({
          transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new T.Vector3() }, a: { value: 1 } },
          vertexShader: `attribute vec4 off; uniform float t; uniform vec3 c; varying vec2 v; varying float f;
            void main(){ v = position.xy; vec3 B = vec3(34.0, 17.0, 26.0);
            vec3 p = off.xyz * B; ${snow
    ? 'p.y -= t * (0.9 + off.w * 0.9); p.x += sin(t * 0.7 + off.w * 30.0) * 0.8; p.z += cos(t * 0.5 + off.w * 20.0) * 0.5;'
    : 'p.y -= t * (17.0 + off.w * 6.0); p.x -= t * 2.2;'}
            p = mod(p - c, B) + c - B * vec3(0.5, 0.0, 0.62);
            vec4 q = viewMatrix * vec4(p, 1.0); f = smoothstep(0.0, 1.5, p.y - c.y + 0.3);
            ${snow ? 'q.xy += position.xy * (0.06 + off.w * 0.07);' : 'q.xy += vec2(position.x * 0.022 + position.y * 0.08, position.y * 0.75);'}
            gl_Position = projectionMatrix * q; }`,
          fragmentShader: snow
            ? 'varying vec2 v; varying float f; uniform float a; void main(){ gl_FragColor = vec4(vec3(0.95, 0.97, 1.0), smoothstep(0.5, 0.2, length(v)) * a); }'
            : 'varying vec2 v; varying float f; uniform float a; void main(){ gl_FragColor = vec4(vec3(0.75, 0.86, 1.0), (0.5 - abs(v.y)) * 0.6 * a); }',
        }));
        m.frustumCulled = false;
        m.renderOrder = 23;
        m.visible = false;
        this.scene.add(m);
        return m;
      };
      this.rain = mk(620, false);
      this.snow = mk(520, true);
    }

    // ---------- Napszak ----------
    setDay(d, storm) {
      const key = Math.round(d * 200) + (storm ? 1000 * storm : 0);
      if (key === this.day) return;
      this.day = key;
      const k = K.dayKeys(d);
      const s = storm || 0;
      const grey = new T.Color('#7c8aa6').lerp(new T.Color('#1a2140'), d);
      for (const n of ['top', 'mid', 'low', 'fog']) k[n].lerp(grey, s * 0.72);
      const u = this.sky.userData.u;
      u.top.value.copy(k.top);
      u.mid.value.copy(k.mid);
      u.low.value.copy(k.low);
      u.sunDir.value.fromArray(k.dir);
      u.sunCol.value.copy(k.sun).multiplyScalar(d > 0.75 ? 0.5 : 1);
      u.cloudCol.value.copy(k.cloud).lerp(grey, s * 0.6);
      u.cloud.value = 0.65 + s * 0.35;
      u.night.value = U.clamp((d - 0.5) * 2, 0, 1) * (1 - s);
      this.scene.fog.color.copy(k.fog);
      this.sun.color.copy(k.sun);
      this.sun.intensity = k.sunI * (1 - s * 0.55);
      this.sunDir = new T.Vector3().fromArray(k.dir).normalize();
      this.hemi.color.copy(k.sky);
      this.hemi.groundColor.copy(k.gnd);
      this.hemi.intensity = k.hemi * (1 - s * 0.12);
      this.env.uNight.value = U.clamp(U.ease.inOutQuad(U.clamp((d - 0.15) / 0.75, 0, 1)) + s * 0.25 * (1 - d), 0, 1);
      this.scene.environmentIntensity = U.lerp(0.85, 0.42, d) * (1 - s * 0.2);
      if (this.wu) {
        this.wu.deep.value.copy(k.water[0]).lerp(grey, s * 0.4);
        this.wu.shal.value.copy(k.water[1]).lerp(grey, s * 0.4);
        this.wu.skyC.value.copy(k.mid);
        this.wu.sunD.value.copy(this.sunDir);
        this.wu.sunC.value.copy(k.sun).multiplyScalar(1 - s);
      }
      this.post.expo = k.expo;
      this.post.gain = k.gain;
      this.post.bloom = U.lerp(0.42, 0.62, this.env.uNight.value);
      this.post.thr = U.lerp(1.0, 0.85, this.env.uNight.value);
    }

    // ---------- Szereplők ----------
    actor(key, id, o) {
      let a = this.actors.get(key);
      if (a && a.id !== id) {
        a.dispose();
        this.actors.delete(key);
        a = null;
      }
      if (!a) {
        a = new G.Actor(id, Object.assign({ h: 1.72, env: this.env }, o || {}));
        this.scene.add(a.root);
        this.actors.set(key, a);
      }
      a.used = this.frame;
      a.root.visible = true;
      return a;
    }
    place(a, x, z, dt, o) {
      a.root.position.set(x, this.standY(x, z), z);
      const h = o.heading;
      if (h != null) {
        let d = h - a.heading;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        a.heading += d * (1 - Math.exp(-dt * (o.turn || 11)));
      }
      a.wk = U.approach(a.wk || 0, o.moving ? 1 : 0, dt * 7);
      a.walk(o.walk || 0, a.wk, o.run);
      a.update(dt);
    }

    // felvehető tárgyak: érme, csillag (rejtett figura), szív (Silkie játéka), ajándék, tök
    item(key, kind, x, z, o) {
      o = o || {};
      this.items = this.items || new Map();
      let m = this.items.get(key);
      if (!m) {
        this.itemGeo = this.itemGeo || {};
        const geo = this.itemGeo[kind] || (this.itemGeo[kind] = itemGeo(kind));
        m = new T.Mesh(geo, this.mat);
        m.castShadow = true;
        this.scene.add(m);
        this.items.set(key, m);
      }
      m.userData.used = this.frame;
      m.visible = true;
      const y = this.standY(x, z);
      m.position.set(x, y + (o.y != null ? o.y : 0.55) + (o.still ? 0 : Math.sin(this.t * 2.6 + x) * 0.09), z);
      m.rotation.y = o.still ? o.ry || 0 : this.t * (o.spin || 1.8) + x;
      if (o.glow && Math.random() < 0.1) this.vfx.emit({ x, y: y + 0.6, z, r: 0.45, ry: 0.7, n: 1, f: 'star4', color: o.glow, up: 0.5, life: 0.8, size: 0.22 });
      return m;
    }

    carMesh(c) {
      const key = c.color + c.kind;
      this.carGeo = this.carGeo || {};
      const geo = this.carGeo[key] || (this.carGeo[key] = G.build3.P.car(c.color, c.kind === 'van'));
      const m = new T.Mesh(geo, this.mat);
      m.castShadow = true;
      // fényszóró-folt az úton
      const b = new T.Mesh(this.headGeo || (this.headGeo = new T.PlaneGeometry(2.6, 1.5).rotateX(-Math.PI / 2)), this.headMat || (this.headMat = new T.MeshBasicMaterial({ map: K.glowTexture(), color: '#ffe9a8', transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 })));
      b.position.set(1.95, 0.03, 0);
      b.renderOrder = 3;
      m.add(b);
      this.scene.add(m);
      return m;
    }

    // takarja-e épület a játékost? (a kamera felé húzott szakasz és a dobozok metszése)
    hidden(px, py, pz) {
      const c = this.camera.position;
      const d = [c.x - px, c.y - py, c.z - pz], o = [px, py, pz];
      const hit = (x0, x1, y0, y1, z0, z1) => {
        let a = 0.001, b = 1;
        const lo = [x0, y0, z0], hi = [x1, y1, z1];
        for (let i = 0; i < 3; i++) {
          if (Math.abs(d[i]) < 1e-6) {
            if (o[i] < lo[i] || o[i] > hi[i]) return false;
            continue;
          }
          let t0 = (lo[i] - o[i]) / d[i], t1 = (hi[i] - o[i]) / d[i];
          if (t0 > t1) [t0, t1] = [t1, t0];
          a = Math.max(a, t0);
          b = Math.min(b, t1);
          if (a > b) return false;
        }
        return true;
      };
      for (const b of this.boxes) if (hit(b.x0 - 0.25, b.x1 + 0.25, 0, b.h, b.z0, b.z1 + 0.2)) return true;
      for (const [x, z] of this.trees) if (Math.abs(x - px) < 2 && z > pz && z < pz + 6 && hit(x - 0.8, x + 0.8, 0.5, 2.6, z - 0.7, z + 0.7)) return true;
      return false;
    }

    snap() {
      Object.assign(this.look, this.goal);
      this.placeCam(0);
    }
    placeCam(dt) {
      const L = this.look, A = this.goal;
      const k = dt ? 1 - Math.exp(-dt * 6.5) : 1, k2 = dt ? 1 - Math.exp(-dt * 3.2) : 1;
      L.x = U.lerp(L.x, A.x, k);
      L.z = U.lerp(L.z, A.z, k);
      L.y = U.lerp(L.y, A.y, k2);
      L.dist = U.lerp(L.dist, A.dist, k2);
      L.pitch = U.lerp(L.pitch, A.pitch, k2);
      L.yaw = U.lerp(L.yaw, A.yaw, k2);
      const cp = Math.cos(L.pitch), sp = Math.sin(L.pitch);
      const c = this.camera;
      const sh = TT.shakeOffset();
      c.position.set(L.x + Math.sin(L.yaw) * cp * L.dist, L.y + sp * L.dist, L.z + Math.cos(L.yaw) * cp * L.dist);
      c.lookAt(L.x + sh.x * 0.02, L.y + sh.y * 0.02, L.z);
      c.updateMatrixWorld();
    }

    // közös képkocka-frissítés (a városi séta és a címképernyő is ezt hívja)
    tick(dt, o) {
      o = o || {};
      this.t += dt;
      this.frame = (this.frame || 0) + 1;
      const env = this.env, t = this.t;
      env.uTime.value = t;
      this.setDay(o.dark || 0, o.storm || 0);
      env.uSnow.value = o.snow ? 1 : 0;
      env.uWet.value = U.approach(env.uWet.value, o.rain ? 1 : 0, dt * 0.5);
      env.uWind.value = o.storm ? 2.2 : 1;
      this.sky.userData.u.t.value = t;
      if (this.headMat) this.headMat.opacity = 0.5 * env.uNight.value;
      // a nap (árnyéktérkép) a kamera célpontját követi, képpontra kerekítve
      const L = this.look, S = this.sun.shadow.camera, ext = o.shadowExt || 17;
      if (S.right !== ext) {
        S.left = -ext;
        S.right = ext;
        S.top = ext;
        S.bottom = -ext;
        S.near = 1;
        S.far = 90;
        S.updateProjectionMatrix();
      }
      const step = (ext * 2) / (this.sun.shadow.mapSize.x || 1024) * 4;
      const tx = Math.round(L.x / step) * step, tz = Math.round((L.z - 2.5) / step) * step;
      this.sun.target.position.set(tx, 0, tz);
      this.sun.position.set(tx + this.sunDir.x * 45, this.sunDir.y * 45, tz + this.sunDir.z * 45);
      // mozgó díszek
      this.wheel.rotation.z = t * 0.12;
      this.cabins.forEach((m, i) => {
        const a = t * 0.12 + (i / 8) * Math.PI * 2;
        m.position.set(50.5 + Math.cos(a) * 4.7, 5.75 + Math.sin(a) * 4.7, 10.6);
        m.rotation.z = Math.sin(t * 1.3 + i) * 0.06;
      });
      for (const s of this.spin) {
        s.m.rotation.y = t * s.sp;
        if (s.bob) s.m.position.y = s.y + Math.sin(t * 1.6) * s.bob;
      }
      this.blimp.position.set(50 + Math.sin(t * 0.03) * 46, 16.5 + Math.sin(t * 0.5) * 0.3, 14 + Math.sin(t * 0.021) * 8);
      this.blimp.rotation.y = Math.cos(t * 0.03) > 0 ? 0 : 0;
      this.blimp.rotation.z = Math.sin(t * 0.4) * 0.03;
      for (const b of this.boats) {
        b.x += b.v * dt;
        if (b.x > 118) b.x = -18;
        if (b.x < -18) b.x = 118;
        b.m.position.set(b.x, -0.25 + Math.sin(t * 1.1 + b.z) * 0.07, b.z);
        b.m.rotation.set(Math.sin(t * 0.9 + b.z) * 0.05, b.v > 0 ? 0 : Math.PI, Math.sin(t * 1.3 + b.z) * 0.04);
      }
      for (const q of this.gulls) {
        const a = q.a + t * q.v;
        q.g.position.set(q.cx + Math.cos(a) * q.r, q.h + Math.sin(t * 0.7 + q.a) * 0.6, q.cz + Math.sin(a) * q.r * 0.6);
        q.g.rotation.y = -a - Math.PI / 2;
        const f = Math.sin(t * 7 + q.a * 3) * (0.35 + 0.35 * Math.sin(t * 0.8 + q.a));
        q.wings[0].rotation.x = f;
        q.wings[1].rotation.x = -f;
        q.g.visible = !o.storm;
      }
      this.beamMeshes.forEach((m, i) => {
        m.visible = env.uNight.value > 0.05;
        m.rotation.set(Math.sin(t * 0.5 + i * 2) * 0.45 - 0.15, 0, Math.sin(t * 0.37 + i * 1.7) * 0.5);
      });
      // füst, szökőkút
      for (const s of this.smoke) {
        s.t -= dt;
        if (s.t > 0 || Math.abs(s.x - L.x) > 16 || s.z - L.z > 8 || L.z - s.z > 22) continue;
        s.t = 0.22;
        this.vfx.emit({ x: s.x, y: s.y, z: s.z, n: 1, f: 'smoke', add: false, color: s.c, up: 0.8, speed: 0.12, life: 2.6, size: 0.5 * s.k, size1: 1.5 * s.k, a: 0.5 * (1 - env.uNight.value * 0.55), spin: 0.4, vx: 0.25 });
      }
      const F = this.fountain;
      if (F && Math.abs(F.x - L.x) < 14 && Math.abs(F.z - L.z) < 14) {
        this.ft = (this.ft || 0) - dt;
        if (this.ft <= 0) {
          this.ft = 0.03;
          this.vfx.emit({ x: F.x, y: 1.62, z: F.z, n: 1, f: 'glow', color: '#c8f2ff', up: 3.1, speed: 0.5, grav: 6.5, life: 0.85, size: 0.17, size1: 0.1, hdr: 0.9, a: 0.75 });
          const a = Math.random() * 6.28;
          this.vfx.emit({ x: F.x + Math.cos(a) * 0.65, y: 1.2, z: F.z + Math.sin(a) * 0.65, n: 1, f: 'glow', color: '#aee8ff', vx: Math.cos(a) * 0.35, vz: Math.sin(a) * 0.35, grav: 6, life: 0.6, size: 0.13, size1: 0.06, hdr: 0.8, a: 0.7 });
        }
      }
      if (this.portalMesh) {
        this.portalMesh.material.uniforms.k.value = o.portal ? 1.25 : 0.4;
        if (o.portal && Math.abs(88.5 - L.x) < 12 && L.z < 22 && Math.random() < dt * 14) this.vfx.emit({ x: 88.5, y: 1.25, z: 7.6, r: 0.8, ry: 1.8, n: 1, f: 'glow', color: '#b86bff', up: 0.5, speed: 0.3, life: 1.2, size: 0.14 });
      }
      const wm = (m, on, a) => {
        m.visible = !!on;
        if (!on) return;
        m.material.uniforms.t.value = t;
        m.material.uniforms.c.value.set(L.x, 0, L.z);
        m.material.uniforms.a.value = a;
      };
      wm(this.rain, o.rain, o.storm ? 1 : 0.75);
      wm(this.snow, o.snow && G.tier > 0, 0.95);
      if (o.rain && G.tier > 0 && Math.random() < dt * 40) {
        const x = L.x + (Math.random() - 0.5) * 20, z = L.z + (Math.random() - 0.62) * 16;
        if (this.landAt(x, z) > 0.2) this.vfx.wave(x, 0.04, z, '#bfe0ff', 0.28, { life: 0.35, a: 0.5 });
      }
      this.sky.position.copy(this.camera.position);
    }

    endFrame(dt) {
      for (const a of this.actors.values()) if (a.used !== this.frame) a.root.visible = false;
      if (this.items) for (const m of this.items.values()) if (m.userData.used !== this.frame) m.visible = false;
      this.vfx.update(dt, this.camera);
    }

    setHole(x, y, z, dt) {
      const on = this.hidden(x, y, z);
      this.holeK = U.approach(this.holeK || 0, on ? 1 : 0, dt * 5);
      const h = this.env.uHole.value;
      if (this.holeK <= 0.01) {
        h.w = 0;
        return;
      }
      const p = G.project(x, y, z, this.camera);
      h.set(((p.x - TT.L) / TT.VW) * G.w, (1 - (p.y - TT.TOP) / TT.VH) * G.h, p.s * 2.3 * U.ease.outCubic(this.holeK) * (G.h / TT.VH), 1);
      this.env.uHoleD.value = p.depth - 0.5;
    }
  }

  function itemGeo(kind) {
    const g = new K.Geo();
    const star = (n, r0, r1) => {
      const st = [];
      for (let i = 0; i < n * 2; i++) {
        const r = i % 2 ? r1 : r0, a = Math.PI / 2 + (i * Math.PI) / n;
        st.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      return st;
    };
    if (kind === 'coin') {
      g.push(0, 0, 0, 0, 1, Math.PI / 2);
      g.mat(0, 0, 0.8);
      g.cyl(0, -0.05, 0, 0.32, 0.32, 0.1, '#f2a900', { seg: 20, top: '#ffd23f' });
      g.cyl(0, -0.051, 0, 0.32, 0.32, 0.001, '#ffd23f', { seg: 20, cap: false });
      g.pop();
      g.mat(1.25, 0, 0);
      g.prism(star(5, 0.2, 0.09), -0.075, 0.075, '#ffe98a');
    } else if (kind === 'star') {
      g.mat(1.7, 0, 0);
      g.prism(star(5, 0.36, 0.17), -0.09, 0.09, '#fff3b0', { side: '#ffc93c' });
    } else if (kind === 'heart') {
      const st = [];
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        st.push([0.022 * 16 * Math.pow(Math.sin(a), 3), 0.022 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]);
      }
      g.mat(1.45, 0, 0);
      g.prism(st, -0.09, 0.09, '#ff5fae', { side: '#d8307f' });
    } else if (kind === 'gift') {
      g.box(0, -0.35, 0, 0.62, 0.5, 0.62, '#e23b3b', { b: 0.04 });
      g.box(0, 0.12, 0, 0.7, 0.14, 0.7, '#c62828', { b: 0.03 });
      g.mat(1.1, 0, 0);
      g.box(0, -0.35, 0, 0.13, 0.63, 0.72, '#ffd23f', { b: 0.01 });
      g.box(0, -0.35, 0, 0.72, 0.63, 0.13, '#ffd23f', { b: 0.01 });
      for (const s of [-1, 1]) g.ball(s * 0.14, 0.34, 0, 0.15, '#ffd23f', { seg: 7, sy: 0.65, sz: 0.5 });
    } else if (kind === 'pumpkin') {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        g.ball(Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17, 0.25, i % 2 ? '#ff8c1a' : '#f57c00', { seg: 8, sy: 1.05 });
      }
      g.cyl(0, 0.2, 0, 0.06, 0.04, 0.17, '#3f7d32', { seg: 6 });
      g.mat(1.9, 0, 0);
      for (const s of [-1, 1]) g.prism([[s * 0.13 - 0.07, 0.03], [s * 0.13 + 0.07, 0.03], [s * 0.13, 0.15]], 0.38, 0.42, '#ffe066');
      g.prism([[-0.2, -0.04], [-0.1, -0.09], [0, -0.04], [0.1, -0.09], [0.2, -0.04], [0.1, -0.18], [-0.1, -0.18]], 0.38, 0.42, '#ffe066');
    }
    return g.build();
  }

  let inst = null;
  G.city = () => inst || (inst = new City());
  G.cityReady = () => !!inst;
  G.HEAD = { down: 0, right: Math.PI / 2, left: -Math.PI / 2, up: Math.PI };
})(window.TT);
