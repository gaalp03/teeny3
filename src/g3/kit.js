'use strict';
// 3D építőkészlet: kódból rajzolt, csúcsszínes hálók (letört élű dobozok, hengerek, tetők, fák…),
// közös „makett” anyag (éjszakai ablakfény, szél, hó, nedvesség, átlátszó lyuk a játékos előtt), táblák, égbolt.
(function (TT) {
  const T = window.THREE;
  if (!T) return;
  const G = TT.g3, U = TT.U;
  const K = {};

  // ---------- Színek (sRGB → lineáris, gyorsítótárazva) ----------
  const cc = new Map();
  K.lin = function (hex) {
    let c = cc.get(hex);
    if (!c) {
      const k = new T.Color(hex);
      c = [k.r, k.g, k.b];
      cc.set(hex, c);
    }
    return c;
  };

  // ---------- Hálóépítő ----------
  class Geo {
    constructor() {
      this.p = [];
      this.n = [];
      this.c = [];
      this.f = [];
      this.i = [];
      this.stack = [new T.Matrix4()];
      this.nm = new T.Matrix3();
      this.v = new T.Vector3();
      this.fx = [0, 0, 0];
      this.ao = 0;
      this.setNm();
    }
    get m() { return this.stack[this.stack.length - 1]; }
    setNm() { this.nm.getNormalMatrix(this.m); }
    push(x, y, z, ry, s, rx, rz) {
      const m = new T.Matrix4();
      const e = new T.Euler(rx || 0, ry || 0, rz || 0, 'YXZ');
      const sc = Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s || 1, s || 1, s || 1);
      m.compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(e), sc);
      this.stack.push(this.m.clone().multiply(m));
      this.setNm();
      return this;
    }
    pop() {
      this.stack.pop();
      this.setNm();
      return this;
    }
    // világítás (0..1 = ablak éjjel, 1 fölött = saját színű neon mindig), szél, fényes
    mat(glow, sway, gloss) {
      this.fx = [glow || 0, sway || 0, gloss || 0];
      return this;
    }
    vert(x, y, z, nx, ny, nz, col, fx) {
      const v = this.v.set(x, y, z).applyMatrix4(this.m);
      this.p.push(v.x, v.y, v.z);
      v.set(nx, ny, nz).applyMatrix3(this.nm).normalize();
      this.n.push(v.x, v.y, v.z);
      const c = Array.isArray(col) ? col : K.lin(col);
      this.c.push(c[0], c[1], c[2]);
      const f = fx || this.fx;
      this.f.push(f[0], f[1], f[2]);
      return this.p.length / 3 - 1;
    }
    tri(a, b, c) { this.i.push(a, b, c); }
    // négy sarok (tetszőleges körbejárás), a normál irányába fordítva
    quad(pts, n, col, fx) {
      const ids = pts.map((q) => this.vert(q[0], q[1], q[2], n[0], n[1], n[2], Array.isArray(col) && Array.isArray(col[0]) ? col[pts.indexOf(q)] : col, fx));
      const [a, b, c] = pts;
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const d = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
      if (d >= 0) this.i.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
      else this.i.push(ids[0], ids[2], ids[1], ids[0], ids[3], ids[2]);
      return this;
    }
    // letört élű doboz: y0 az alja; o: { b: letörés, top: tetőszín, dark: az alja sötétebb (0..1) }
    box(cx, y0, cz, w, h, d, col, o) {
      o = o || {};
      const b = Math.min(o.b != null ? o.b : 0.05, w * 0.45, h * 0.45, d * 0.45);
      const hx = w / 2, hz = d / 2;
      const base = K.lin(col), topc = o.top ? K.lin(o.top) : base;
      const dk = o.dark != null ? o.dark : 0;
      const low = [base[0] * (1 - dk), base[1] * (1 - dk), base[2] * (1 - dk)];
      if (b < 0.004) {
        // sima doboz (apró részletekhez)
        const X0 = cx - hx, X1 = cx + hx, Y0 = y0, Y1 = y0 + h, Z0 = cz - hz, Z1 = cz + hz;
        this.quad([[X0, Y0, Z1], [X1, Y0, Z1], [X1, Y1, Z1], [X0, Y1, Z1]], [0, 0, 1], base);
        this.quad([[X0, Y0, Z0], [X1, Y0, Z0], [X1, Y1, Z0], [X0, Y1, Z0]], [0, 0, -1], base);
        this.quad([[X1, Y0, Z0], [X1, Y0, Z1], [X1, Y1, Z1], [X1, Y1, Z0]], [1, 0, 0], base);
        this.quad([[X0, Y0, Z0], [X0, Y0, Z1], [X0, Y1, Z1], [X0, Y1, Z0]], [-1, 0, 0], base);
        this.quad([[X0, Y1, Z0], [X1, Y1, Z0], [X1, Y1, Z1], [X0, Y1, Z1]], [0, 1, 0], topc);
        return this;
      }
      const id = {};
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        const X = cx + sx * hx, Y = sy < 0 ? y0 : y0 + h, Z = cz + sz * hz;
        const bc = sy < 0 ? low : base;
        const k = sx + ',' + sy + ',' + sz;
        id['x' + k] = this.vert(X, Y - sy * b, Z - sz * b, sx, 0, 0, bc);
        id['y' + k] = this.vert(X - sx * b, Y, Z - sz * b, 0, sy, 0, sy > 0 ? topc : low);
        id['z' + k] = this.vert(X - sx * b, Y - sy * b, Z, 0, 0, sz, bc);
      }
      const face = (a, q, r, s, nx, ny, nz) => this.face4(a, q, r, s, nx, ny, nz);
      for (const s of [-1, 1]) {
        face(id[`x${s},-1,-1`], id[`x${s},1,-1`], id[`x${s},1,1`], id[`x${s},-1,1`], s, 0, 0);
        if (s > 0 || o.bottom) face(id[`y-1,${s},-1`], id[`y1,${s},-1`], id[`y1,${s},1`], id[`y-1,${s},1`], 0, s, 0);
        face(id[`z-1,-1,${s}`], id[`z1,-1,${s}`], id[`z1,1,${s}`], id[`z-1,1,${s}`], 0, 0, s);
      }
      for (const a of [-1, 1]) for (const c of [-1, 1]) {
        if (a > 0 || o.bottom) {
          face(id[`x${c},${a},-1`], id[`x${c},${a},1`], id[`y${c},${a},1`], id[`y${c},${a},-1`], c, a, 0);
          face(id[`z-1,${a},${c}`], id[`z1,${a},${c}`], id[`y1,${a},${c}`], id[`y-1,${a},${c}`], 0, a, c);
        }
        face(id[`x${a},-1,${c}`], id[`x${a},1,${c}`], id[`z${a},1,${c}`], id[`z${a},-1,${c}`], a, 0, c);
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.face3(id[`x${sx},1,${sz}`], id[`y${sx},1,${sz}`], id[`z${sx},1,${sz}`], sx, 1, sz);
      return this;
    }
    // indexelt lapok a megadott (helyi) normál felé fordítva
    face3(a, b, c, nx, ny, nz) {
      const P = this.p, v = this.v.set(nx, ny, nz).applyMatrix3(this.nm);
      const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
      const ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az, wx = P[c * 3] - ax, wy = P[c * 3 + 1] - ay, wz = P[c * 3 + 2] - az;
      const d = (uy * wz - uz * wy) * v.x + (uz * wx - ux * wz) * v.y + (ux * wy - uy * wx) * v.z;
      if (d >= 0) this.i.push(a, b, c);
      else this.i.push(a, c, b);
    }
    face4(a, b, c, d, nx, ny, nz) {
      this.face3(a, b, c, nx, ny, nz);
      this.face3(a, c, d, nx, ny, nz);
    }
    // csonkakúp/henger; o: { top, cap: false, seg, dark, a0, a1 }
    cyl(cx, y0, cz, r0, r1, h, col, o) {
      o = o || {};
      const seg = o.seg || 12;
      const c1 = K.lin(col), dk = o.dark || 0;
      const c0 = [c1[0] * (1 - dk), c1[1] * (1 - dk), c1[2] * (1 - dk)];
      const ny = (r0 - r1) / Math.max(0.001, h);
      const rows = [[], []];
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2 + (o.rot || 0);
        const ca = Math.cos(a), sa = Math.sin(a);
        rows[0].push(this.vert(cx + ca * r0, y0, cz + sa * r0, ca, ny, sa, c0));
        rows[1].push(this.vert(cx + ca * r1, y0 + h, cz + sa * r1, ca, ny, sa, c1));
      }
      for (let i = 0; i < seg; i++) {
        const a = ((i + 0.5) / seg) * Math.PI * 2 + (o.rot || 0);
        this.face4(rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1], Math.cos(a), 0, Math.sin(a));
      }
      if (o.cap !== false && r1 > 0.001) {
        const tc = o.top || col;
        const m = this.vert(cx, y0 + h, cz, 0, 1, 0, tc);
        let prev = null;
        for (let i = 0; i <= seg; i++) {
          const a = (i / seg) * Math.PI * 2 + (o.rot || 0);
          const v = this.vert(cx + Math.cos(a) * r1, y0 + h, cz + Math.sin(a) * r1, 0, 1, 0, tc);
          if (prev != null) this.face3(m, prev, v, 0, 1, 0);
          prev = v;
        }
      }
      return this;
    }
    // gömb/ellipszoid; o: { sx, sy, sz, seg, rows, from (0 = teljes, 0.5 = félgömb), grad: alsó sötétítés, jitter }
    ball(cx, cy, cz, r, col, o) {
      o = o || {};
      const seg = o.seg || 10, rows = o.rows || Math.max(4, Math.round(seg * 0.6));
      const sx = o.sx || 1, sy = o.sy || 1, sz = o.sz || 1;
      const end = o.half ? Math.PI / 2 : Math.PI;
      const c = K.lin(col), gd = o.grad || 0;
      const grid = [];
      const rnd = o.jitter ? U.rng(Math.floor((cx * 13 + cy * 7 + cz * 31) * 100) + 5) : null;
      for (let j = 0; j <= rows; j++) {
        const th = (j / rows) * end, st = Math.sin(th), ct = Math.cos(th);
        const row = [];
        for (let i = 0; i <= seg; i++) {
          const a = (i / seg) * Math.PI * 2;
          let q = 1;
          if (rnd && j > 0 && j < rows && i < seg) q = 1 + (rnd() - 0.5) * o.jitter;
          if (rnd && i === seg) q = row[0].q;
          const nx = Math.cos(a) * st, ny = ct, nz = Math.sin(a) * st;
          const k = 1 - gd * (0.5 - ct * 0.5);
          const id = this.vert(cx + nx * r * sx * q, cy + ny * r * sy * q, cz + nz * r * sz * q, nx / sx, ny / sy, nz / sz, [c[0] * k, c[1] * k, c[2] * k]);
          row.push({ id, q });
        }
        grid.push(row);
      }
      for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
        const a = ((i + 0.5) / seg) * Math.PI * 2, th = ((j + 0.5) / rows) * end;
        const n = [Math.cos(a) * Math.sin(th), Math.cos(th), Math.sin(a) * Math.sin(th)];
        if (j > 0) this.face3(grid[j][i].id, grid[j][i + 1].id, grid[j + 1][i].id, ...n);
        if (j < rows - 1 || o.half) this.face3(grid[j][i + 1].id, grid[j + 1][i + 1].id, grid[j + 1][i].id, ...n);
      }
      return this;
    }
    // nyeregtető (gerinc az X tengely mentén), over: túlnyúlás
    gable(cx, y0, cz, w, h, d, col, o) {
      o = o || {};
      const ov = o.over != null ? o.over : 0.2, th = o.th || 0.12;
      const hx = w / 2 + ov, hz = d / 2 + ov;
      const L = Math.hypot(hz, h), nz = h / L, ny = hz / L;
      for (const s of [-1, 1]) {
        this.quad([[cx - hx, y0, cz + s * hz], [cx + hx, y0, cz + s * hz], [cx + hx, y0 + h, cz], [cx - hx, y0 + h, cz]], [0, ny, s * nz], col);
        this.quad([[cx - hx, y0 - th, cz + s * hz], [cx + hx, y0 - th, cz + s * hz], [cx + hx, y0, cz + s * hz], [cx - hx, y0, cz + s * hz]], [0, 0, s], o.edge || col);
        for (const e of [-1, 1]) this.quad([[cx + e * hx, y0 - th, cz + s * hz], [cx + e * hx, y0, cz + s * hz], [cx + e * hx, y0 + h, cz], [cx + e * hx, y0 + h - th * 1.2, cz]], [e, 0, 0], o.edge || col);
      }
      // oromfal
      for (const e of [-1, 1]) {
        const a = this.vert(cx + e * w / 2, y0, cz - d / 2, e, 0, 0, o.wall || col), b = this.vert(cx + e * w / 2, y0, cz + d / 2, e, 0, 0, o.wall || col), c = this.vert(cx + e * w / 2, y0 + h * 0.96, cz, e, 0, 0, o.wall || col);
        this.face3(a, b, c, e, 0, 0);
      }
      return this;
    }
    // sík sokszög kihúzva (pts: [[x, y], …] az XY síkban, z irányú vastagság)
    prism(pts, z0, z1, col, o) {
      o = o || {};
      const sh = T.MathUtils && pts;
      const tris = triangulate(sh);
      for (const [z, s] of [[z1, 1], [z0, -1]]) {
        const ids = pts.map((q) => this.vert(q[0], q[1], z, 0, 0, s, col));
        for (const t of tris) this.face3(ids[t[0]], ids[t[1]], ids[t[2]], 0, 0, s);
      }
      let area = 0;
      pts.forEach((q, i) => {
        const r = pts[(i + 1) % pts.length];
        area += q[0] * r[1] - r[0] * q[1];
      });
      const sg = area > 0 ? 1 : -1;
      pts.forEach((q, i) => {
        const r = pts[(i + 1) % pts.length];
        const dx = r[0] - q[0], dy = r[1] - q[1], l = Math.hypot(dx, dy) || 1;
        this.quad([[q[0], q[1], z0], [r[0], r[1], z0], [r[0], r[1], z1], [q[0], q[1], z1]], [(dy / l) * sg, (-dx / l) * sg, 0], o.side || col);
      });
      return this;
    }
    get empty() { return !this.i.length; }
    build() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      const n8 = new Int8Array(this.n.length / 3 * 4);
      for (let i = 0, j = 0; i < this.n.length; i += 3, j += 4) {
        n8[j] = Math.round(this.n[i] * 127);
        n8[j + 1] = Math.round(this.n[i + 1] * 127);
        n8[j + 2] = Math.round(this.n[i + 2] * 127);
      }
      const nb = new T.BufferAttribute(n8, 4, true);
      g.setAttribute('normal', nb);
      g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
      g.setAttribute('aFx', new T.Float32BufferAttribute(this.f, 3));
      const big = this.p.length / 3 > 65535;
      g.setIndex(new T.BufferAttribute(big ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
      g.computeBoundingSphere();
      return g;
    }
  }
  K.Geo = Geo;

  // egyszerű fülvágó háromszögelés
  function triangulate(pts) {
    const n = pts.length, V = [...Array(n).keys()];
    let area = 0;
    for (let i = 0; i < n; i++) area += pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1];
    if (area < 0) V.reverse();
    const cr = (a, b, c) => (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[a][0]);
    const out = [];
    let guard = 0;
    while (V.length > 3 && guard++ < 500) {
      let cut = false;
      for (let i = 0; i < V.length; i++) {
        const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length];
        if (cr(a, b, c) <= 1e-9) continue;
        if (V.some((q) => q !== a && q !== b && q !== c && cr(a, b, q) >= -1e-9 && cr(b, c, q) >= -1e-9 && cr(c, a, q) >= -1e-9)) continue;
        out.push([a, b, c]);
        V.splice(i, 1);
        cut = true;
        break;
      }
      if (!cut) break;
    }
    if (V.length === 3) out.push([V[0], V[1], V[2]]);
    return out;
  }

  // ---------- Közös anyag ----------
  // Minden makett-anyag ugyanazokat a „környezeti” uniformokat kapja (egy színpadhoz egy env tartozik)
  let blank = null; // egyetlen közös üres textúra minden színhelynek
  K.makeEnv = function (o) {
    o = o || {};
    if (!blank) {
      blank = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
      blank.needsUpdate = true;
    }
    return Object.assign({
      uTime: { value: 0 }, uWind: { value: 1 }, uNight: { value: 0 }, uSnow: { value: 0 }, uWet: { value: 0 },
      uLm: { value: blank }, uLmS: { value: new T.Vector4(0, 0, 1, 1) }, uLmK: { value: 0 }, uAoK: { value: 0 },
      uHole: { value: new T.Vector4(0, 0, 1, 0) }, uHoleD: { value: 0 }, uHoleY: { value: 0.6 },
      uGlowC: { value: new T.Color('#ffc873') },
    }, o);
  };

  const VPARS = `
    attribute vec3 aFx; varying vec3 vFx; varying vec3 vWp; varying vec3 vWn;
    uniform float uTime, uWind;`;
  const VMAIN = `
    #ifdef USE_INSTANCING
      mat4 ttM = modelMatrix * instanceMatrix;
    #else
      mat4 ttM = modelMatrix;
    #endif
    vec4 ttW = ttM * vec4(transformed, 1.0);
    if (aFx.y > 0.0) {
      float ph = ttW.x * 0.6 + ttW.z * 0.45;
      float sw = (sin(uTime * 1.6 + ph) + 0.5 * sin(uTime * 3.7 + ph * 2.3)) * aFx.y * 0.05 * uWind;
      transformed.x += sw; transformed.z += sw * 0.6;
      ttW = ttM * vec4(transformed, 1.0);
    }
    vWp = ttW.xyz; vFx = aFx;`;
  const FPARS = `
    varying vec3 vFx; varying vec3 vWp; varying vec3 vWn;
    uniform float uNight, uSnow, uWet, uLmK, uAoK, uHoleD, uHoleY; uniform sampler2D uLm; uniform vec4 uLmS, uHole; uniform vec3 uGlowC;
    float ttIgn(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;

  // o: { ground: true → a talajnál nincs lyuk és hó mindig ráül, map stb. a MeshLambertMaterial beállításai }
  K.patch = function (mat, env, o) {
    o = o || {};
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, env);
      if (o.uniforms) Object.assign(sh.uniforms, o.uniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\n' + VPARS + (o.vpars || ''))
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vpre || '') + VMAIN)
        .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
          #ifdef USE_INSTANCING
            vWn = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
          #else
            vWn = normalize(mat3(modelMatrix) * objectNormal);
          #endif`);
      if (o.noFx) sh.vertexShader = sh.vertexShader.replace('attribute vec3 aFx;', 'const vec3 aFx = vec3(0.0);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + FPARS + (o.fpars || ''))
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          ${o.ground ? '' : `if (uHole.w > 1.5) {
            // harc a városban: a harcolók előtti fák, lámpák nem takarhatnak
            if (vWp.y > 0.12 && vWp.z > uHole.z && abs(vWp.x - uHole.x) < uHole.y) discard;
          } else if (uHole.w > 0.5 && vWp.y > uHoleY && vViewPosition.z < uHoleD) {
            float hd = distance(gl_FragCoord.xy, uHole.xy) / uHole.z;
            if (hd < 1.0 && ttIgn(gl_FragCoord.xy) > smoothstep(0.42, 1.0, hd) * 0.96 + 0.04) discard;
          }`}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 ttN = normalize(vWn);
          ${o.color || ''}
          if (uSnow > 0.0) {
            float sn = smoothstep(${o.ground ? '0.75, 0.92' : '0.45, 0.75'}, ttN.y) * uSnow * step(vFx.x, 0.001);
            sn *= ${o.snowK || '1.0'};
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.85, 0.96), saturate(sn) * 0.94);
          }
          vec4 ttL = texture2D(uLm, (vWp.xz - uLmS.xy) * uLmS.zw);
          float ttAo = mix(1.0, ttL.a, uAoK * (1.0 - smoothstep(0.0, 0.9, vWp.y)));
          diffuseColor.rgb *= ttAo;`)
        .replace('#include <opaque_fragment>', `
          outgoingLight += diffuseColor.rgb * ttL.rgb * uLmK * uNight * (1.0 - smoothstep(0.6, 4.2, vWp.y));
          if (vFx.x > 1.0) outgoingLight = diffuseColor.rgb * (0.55 + (vFx.x - 1.0) * (0.6 + 1.5 * uNight));
          else if (vFx.x > 0.001) outgoingLight = mix(outgoingLight, uGlowC * vFx.x * 1.55, smoothstep(0.12, 0.7, uNight));
          if (vFx.z > 0.0) {
            vec3 ttV = normalize(vViewPosition);
            float fr = pow(1.0 - saturate(dot(normalize(vNormal), ttV)), 3.0);
            outgoingLight += vec3(0.55, 0.72, 0.95) * (fr * 0.55 + 0.05) * vFx.z * (1.0 - uNight * 0.75);
          }
          ${o.light || ''}
          #include <opaque_fragment>`);
      if (o.after) o.after(sh);
    };
    mat.customProgramCacheKey = () => 'tt:' + (o.key || (o.ground ? 'g' : 'o')) + (o.noFx ? ':n' : '');
    return mat;
  };

  K.material = function (env, o) {
    o = o || {};
    const m = new T.MeshLambertMaterial(Object.assign({ vertexColors: true }, o.mat || {}));
    return K.patch(m, env, o);
  };

  // árnyéktérképhez: a ringó növények árnyéka is mozogjon (egyszerű változat: nem mozog, elég a statikus)

  // ---------- Vászonból rajzolt textúrák ----------
  K.canvas = (w, h, draw) => {
    const c = TT.makeCanvas(w, h);
    draw(c.getContext('2d'), w, h);
    return c;
  };
  K.tex = function (c, o) {
    o = o || {};
    const t = new T.CanvasTexture(c);
    t.colorSpace = o.data ? T.NoColorSpace : T.SRGBColorSpace;
    if (o.repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = G.maxAniso || 1;
    t.generateMipmaps = o.mip !== false;
    t.minFilter = o.mip === false ? T.LinearFilter : T.LinearMipmapLinearFilter;
    return t;
  };

  // ismételhető zajfoltok: n folt, a szélén átlógók a túloldalon is megjelennek
  K.speckle = function (g, w, h, n, colors, r0, r1, rnd, shape) {
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h, r = r0 + rnd() * (r1 - r0);
      g.fillStyle = colors[Math.floor(rnd() * colors.length)];
      for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
        const X = x + ox, Y = y + oy;
        if (X < -r * 3 || Y < -r * 3 || X > w + r * 3 || Y > h + r * 3) continue;
        g.beginPath();
        if (shape) shape(g, X, Y, r, i);
        else g.arc(X, Y, r, 0, Math.PI * 2);
        g.fill();
      }
    }
  };

  // Tábla/felirat: vászonra írt, éjjel világító lap. Visszaad: Mesh (közép a (0,0,0)-ban, +Z felé néz)
  K.sign = function (env, text, o) {
    o = o || {};
    const lines = String(text).split('\n');
    const pxH = o.px || 128;
    const probe = TT.makeCanvas(4, 4).getContext('2d');
    probe.font = TT.font(pxH * 0.62 / Math.max(1, lines.length * 0.62));
    const fs = pxH * 0.62 / Math.max(1, lines.length * 0.62);
    const tw = Math.max(...lines.map((l) => probe.measureText(l).width));
    const cw = Math.ceil(o.fit === false ? pxH * (o.w / o.h) : tw + pxH * 0.5);
    const c = K.canvas(cw, pxH, (g, w, h) => {
      if (o.bg !== null) {
        g.fillStyle = o.bg || '#2b1e5c';
        TT.D.rr(g, 3, 3, w - 6, h - 6, o.r != null ? o.r : h * 0.2);
        g.fill();
        if (o.border !== null) {
          g.lineWidth = h * 0.07;
          g.strokeStyle = o.border || '#ffd23f';
          TT.D.rr(g, 3 + h * 0.05, 3 + h * 0.05, w - 6 - h * 0.1, h - 6 - h * 0.1, (o.r != null ? o.r : h * 0.2) * 0.8);
          g.stroke();
        }
      }
      g.font = TT.font(fs);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      lines.forEach((l, i) => {
        const y = h / 2 + (i - (lines.length - 1) / 2) * fs * 1.02 + fs * 0.03;
        if (o.outline) {
          g.lineJoin = 'round';
          g.lineWidth = fs * 0.2;
          g.strokeStyle = o.outline;
          g.strokeText(l, w / 2, y);
        }
        g.fillStyle = o.color || '#ffffff';
        g.fillText(l, w / 2, y);
      });
    });
    const t = K.tex(c);
    const H = o.h || 0.6, W = o.w && o.fit === false ? o.w : (H * cw) / pxH;
    const mat = new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.05, fog: true });
    mat.userData.day = o.day != null ? o.day : 0.86;
    mat.userData.night = o.night != null ? o.night : 1.35;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uNight = env.uNight;
      sh.uniforms.uDN = { value: new T.Vector2(mat.userData.day, mat.userData.night) };
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; uniform vec2 uDN;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(uDN.x, uDN.y, uNight);');
    };
    const m = new T.Mesh(new T.PlaneGeometry(W, H), mat);
    m.userData.size = [W, H];
    return m;
  };

  // ---------- Égbolt ----------
  K.sky = function () {
    const u = {
      top: { value: new T.Color('#2f7fe0') }, mid: { value: new T.Color('#8fd0ff') }, low: { value: new T.Color('#dff4ff') },
      sunDir: { value: new T.Vector3(0.4, 0.7, 0.3) }, sunCol: { value: new T.Color('#fff2c8') }, night: { value: 0 }, t: { value: 0 }, cloud: { value: 0.6 }, cloudCol: { value: new T.Color('#ffffff') },
    };
    const m = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: u,
      vertexShader: 'varying vec3 p; void main(){ p = position; vec4 q = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = q.xyww; }',
      fragmentShader: `varying vec3 p; uniform vec3 top, mid, low, sunDir, sunCol, cloudCol; uniform float night, t, cloud;
        float h2(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.0-2.0*f);
          return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
        void main(){
          vec3 d = normalize(p);
          float y = d.y;
          vec3 c = mix(low, mid, smoothstep(-0.02, 0.22, y));
          c = mix(c, top, smoothstep(0.12, 0.75, y));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          c += sunCol * (pow(s, 900.0) * 6.0 + pow(s, 60.0) * 0.35 + pow(s, 8.0) * 0.16);
          if (night > 0.01) {
            vec2 g = d.xz / (0.35 + max(y, 0.0)) * 46.0; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
            float r = h2(id); float tw = 0.6 + 0.4 * sin(t * (1.0 + r * 3.0) + r * 40.0);
            c += vec3(0.8, 0.88, 1.0) * smoothstep(0.16, 0.0, length(f)) * step(0.955, r) * tw * night * smoothstep(0.03, 0.25, y) * 1.4;
          }
          if (cloud > 0.0 && y > 0.0) {
            vec2 q = d.xz / (y + 0.16) * 1.1 + vec2(t * 0.008, 0.0);
            float n = vn(q * 1.4) * 0.55 + vn(q * 3.1) * 0.28 + vn(q * 6.7) * 0.17;
            float k = smoothstep(0.52, 0.64, n) * smoothstep(0.0, 0.16, y) * cloud;
            c = mix(c, cloudCol * (0.86 + 0.2 * smoothstep(0.6, 0.8, n)), k * 0.85);
          }
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    m.frustumCulled = false;
    m.renderOrder = -10;
    m.scale.setScalar(50);
    m.userData.u = u;
    return m;
  };

  // ---------- Puha fényfolt (éjszakai lámpafény, árnyékfolt, ragyogás) ----------
  let glowTex = null;
  K.glowTexture = function () {
    if (glowTex) return glowTex;
    glowTex = K.tex(K.canvas(128, 128, (g) => {
      const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, 'rgba(255,255,255,1)');
      r.addColorStop(0.25, 'rgba(255,255,255,0.55)');
      r.addColorStop(0.6, 'rgba(255,255,255,0.14)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 128, 128);
    }));
    return glowTex;
  };
  let blobMat = null, blobGeo = null;
  K.blob = function (r) {
    if (!blobMat) {
      blobMat = new T.MeshBasicMaterial({ map: K.glowTexture(), color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      blobGeo = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    }
    const m = new T.Mesh(blobGeo, blobMat);
    m.scale.setScalar(r || 0.5);
    m.renderOrder = 1;
    return m;
  };

  K.lerpColor = (out, a, b, t) => out.set(a).lerp(new T.Color(b), t);

  // Három napszak-kulcs keverése: d = 0 nappal, 0.5 alkony, 1 éj
  const KEYS = [
    { top: '#2f86ec', mid: '#7cc6ff', low: '#dff3ff', fog: '#bfe3fb', sun: '#fff0cf', sunI: 3.1, sky: '#bfe0ff', gnd: '#a99a86', hemi: 1.55, dir: [-0.52, 0.86, 0.5], cloud: '#ffffff', expo: 1.0, water: ['#1f8fd6', '#46d0dc'], gain: [1.02, 1.0, 0.98] },
    { top: '#4a3f9e', mid: '#ff8f6b', low: '#ffd08a', fog: '#e9a68c', sun: '#ffbd80', sunI: 3.3, sky: '#b9b4f2', gnd: '#a08690', hemi: 1.6, dir: [-0.85, 0.42, 0.42], cloud: '#ffc3a8', expo: 1.02, water: ['#3a5fae', '#e89a92'], gain: [1.04, 1.0, 0.97] },
    { top: '#070a26', mid: '#16235c', low: '#2f4c94', fog: '#1b2c62', sun: '#9db8ff', sunI: 1.15, sky: '#6f86dd', gnd: '#2a2550', hemi: 0.95, dir: [0.45, 0.82, 0.42], cloud: '#3a4a86', expo: 1.08, water: ['#0d2560', '#2a6aa8'], gain: [0.98, 1.0, 1.08] },
  ];
  K.dayKeys = function (d) {
    const seg = d < 0.5 ? 0 : 1, t = U.ease.inOutQuad(d < 0.5 ? d * 2 : (d - 0.5) * 2);
    const a = KEYS[seg], b = KEYS[seg + 1];
    const o = {};
    for (const k of Object.keys(a)) {
      if (Array.isArray(a[k])) o[k] = a[k].map((v, i) => (typeof v === 'string' ? new T.Color(v).lerp(new T.Color(b[k][i]), t) : U.lerp(v, b[k][i], t)));
      else if (typeof a[k] === 'string') o[k] = new T.Color(a[k]).lerp(new T.Color(b[k]), t);
      else o[k] = U.lerp(a[k], b[k], t);
    }
    return o;
  };

  G.kit = K;
})(window.TT);
