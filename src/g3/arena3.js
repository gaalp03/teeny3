'use strict';
// 3D harci színpad: helyszínek (a szabadtéri harcok a valódi városban zajlanak, a többi külön aréna),
// a harcolók mozgatása, filmes kamera és a támadások effektjei. A harc szabályait a battle.js Combat osztálya adja.
(function (TT) {
  const T = window.THREE;
  if (!T) return;
  const G = TT.g3, U = TT.U, K = G.kit;

  // ======================= ARÉNÁK =======================
  // a városi helyszínek: középpont, elforgatás (rot = π: délre, a tengerre nézünk)
  const CITY = {
    street: { x: 46.6, z: 27.2, rot: 0 }, park: { x: 19.4, z: 42.2, rot: 0 }, beach: { x: 57, z: 58.4, rot: Math.PI },
    // a Titánok Tornyának tetején, alattunk az egész város
    tower: { x: 84.5, z: 8.6, rot: 0, y: 11.1, fog: [30, 190] },
  };

  // közös alap: jelenet, fények, köd, padló vászonból
  function base(o) {
    const scene = new T.Scene();
    const env = K.makeEnv();
    env.uNight.value = o.night != null ? o.night : 1;
    env.uLmK.value = 0;
    env.uAoK.value = 0;
    scene.environment = G.envMap();
    scene.environmentIntensity = o.envI != null ? o.envI : 0.6;
    if (o.fog) scene.fog = new T.Fog(o.fog, o.fogN || 14, o.fogF || 46);
    scene.background = new T.Color(o.bg || o.fog || '#0b0820');
    const hemi = new T.HemisphereLight(o.sky || '#8f9cff', o.gnd || '#3a2a5a', o.hemi || 1.2);
    const key = new T.DirectionalLight(o.key || '#fff2e0', o.keyI || 2.4);
    key.position.fromArray(o.keyP || [-5, 11, 8]);
    key.castShadow = true;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.03;
    Object.assign(key.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 40 });
    const rim = new T.DirectionalLight(o.rim || '#7fb0ff', o.rimI != null ? o.rimI : 1.4);
    rim.position.fromArray(o.rimP || [4, 6, -9]);
    scene.add(hemi, key, rim);
    const camera = new T.PerspectiveCamera(34, 16 / 9, 0.3, 260);
    const A = { scene, env, camera, key, hemi, ox: 0, oz: 0, y: 0, rot: 0, t: 0, ticks: [], mat: K.material(env, { key: 'arena' }) };
    A.mesh = (fn, shadow) => {
      const g = new K.Geo();
      fn(g);
      const m = new T.Mesh(g.build(), A.mat);
      m.castShadow = shadow !== false;
      m.receiveShadow = true;
      scene.add(m);
      return m;
    };
    A.vfx = new G.VFX(scene);
    A.post = Object.assign({ bloom: 0.7, thr: 0.82, tilt: 0.5, tiltC: 0.42, tiltR: 0.3, vig: 0.36, sat: 1.12, con: 1.05, expo: 1, gain: [1, 1, 1], lift: [0, 0, 0] }, o.post || {});
    A.onTier = (q) => {
      key.castShadow = q.shadow > 0;
      if (q.shadow && key.shadow.mapSize.x !== q.shadow) {
        key.shadow.mapSize.set(q.shadow, q.shadow);
        if (key.shadow.map) {
          key.shadow.map.dispose();
          key.shadow.map = null;
        }
      }
    };
    A.tick = (dt) => {
      A.t += dt;
      env.uTime.value = A.t;
      for (const f of A.ticks) f(dt, A.t);
    };
    return A;
  }

  // padló: vászonra rajzolt minta, külön világító réteggel
  function floor(A, r, draw, glow, o) {
    o = o || {};
    const S = 1024;
    const map = K.tex(K.canvas(S, S, (g) => {
      g.translate(S / 2, S / 2);
      draw(g, S / 2);
    }));
    const m = new T.MeshStandardMaterial({ map, roughness: o.rough != null ? o.rough : 0.42, metalness: o.metal || 0, envMapIntensity: 0.8 });
    if (glow) {
      m.emissiveMap = K.tex(K.canvas(S, S, (g) => {
        g.fillStyle = '#000';
        g.fillRect(0, 0, S, S);
        g.translate(S / 2, S / 2);
        glow(g, S / 2);
      }));
      m.emissive = new T.Color('#ffffff');
      m.emissiveIntensity = o.glow || 1.6;
    }
    const mesh = new T.Mesh(new T.CircleGeometry(r, 64).rotateX(-Math.PI / 2), m);
    mesh.position.y = o.y || 0;
    mesh.receiveShadow = true;
    A.scene.add(mesh);
    A.floor = m;
    return mesh;
  }
  const poly = (g, n, r, rot) => {
    g.beginPath();
    for (let i = 0; i <= n; i++) g[i ? 'lineTo' : 'moveTo'](Math.cos((i / n) * 6.28318 + (rot || 0)) * r, Math.sin((i / n) * 6.28318 + (rot || 0)) * r);
    g.closePath();
  };
  const ring = (g, r, w, c) => {
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.lineWidth = w;
    g.strokeStyle = c;
    g.stroke();
  };

  // fénykúp (reflektor)
  function cone(A, x, y, z, c, len, r) {
    const m = new T.Mesh(new T.CylinderGeometry(0.14, r || 1.9, len, 24, 1, true).translate(0, -len / 2, 0), new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { c: { value: new T.Color(c) }, k: { value: 0.5 } },
      vertexShader: 'varying vec2 v; varying vec3 n, e; void main(){ v = uv; vec4 q = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; e = -q.xyz; gl_Position = projectionMatrix * q; }',
      fragmentShader: 'varying vec2 v; varying vec3 n, e; uniform vec3 c; uniform float k; void main(){ float f = pow(v.y, 1.4) * pow(abs(dot(normalize(n), normalize(e))), 1.6); gl_FragColor = vec4(c, f * k); }',
    }));
    m.position.set(x, y, z);
    m.renderOrder = 6;
    A.scene.add(m);
    return m;
  }

  // nézőtér: egy bábu-alakzat sok példányban, a videokártyán ugrálva
  function crowd(A, spots, cheer) {
    const g = new K.Geo();
    g.cyl(0, 0, 0, 0.26, 0.2, 0.5, '#ffffff', { seg: 7, cap: false });
    const body = g.p.length / 3;
    g.ball(0, 0.72, 0, 0.3, '#ffd9b8', { seg: 8, rows: 6 });
    for (const s of [-1, 1]) g.box(s * 0.1, 0.72, 0.26, 0.06, 0.1, 0.05, '#1d1433', { b: 0 });
    const geo = g.build();
    void body;
    const u = { uCheer: cheer };
    const mat = K.material(A.env, {
      key: 'crowd', uniforms: u, vpars: 'uniform float uCheer; varying float vHead;',
      vpre: 'vHead = step(0.5, position.y); { float ph = instanceMatrix[3].x * 7.3 + instanceMatrix[3].z * 3.1; transformed.y += abs(sin(uTime * (3.0 + fract(ph) * 2.5) + ph)) * (0.06 + 0.5 * uCheer * fract(ph * 3.7)); }',
      fpars: 'varying float vHead;',
      after: (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n if (position.y > 0.5) vColor.xyz = color.xyz;\n#endif');
      },
    });
    const m = new T.InstancedMesh(geo, mat, spots.length);
    const q = new T.Matrix4(), cols = ['#ff4f5e', '#3fa7ff', '#ffd23f', '#7bd65b', '#c06bff', '#ff8c42', '#ffffff', '#2ec4b6', '#ff8cc8'].map((c) => new T.Color(c));
    spots.forEach((s, i) => {
      q.makeRotationY(s[3] || 0);
      q.setPosition(s[0], s[1], s[2]);
      m.setMatrixAt(i, q);
      m.setColorAt(i, cols[(i * 7 + (i >> 3)) % cols.length]);
    });
    m.frustumCulled = false;
    A.scene.add(m);
    return m;
  }

  const ARENAS = {
    dome() {
      const A = base({ fog: '#1a1250', fogN: 18, fogF: 52, sky: '#a8a4ff', gnd: '#4a2f7a', hemi: 1.35, key: '#fff4e4', keyI: 2.6, rim: '#5fd0ff', rimI: 2.0 });
      floor(A, 8.2, (g, R) => {
        const q = g.createRadialGradient(0, 0, 10, 0, 0, R);
        q.addColorStop(0, '#5a4fd0');
        q.addColorStop(0.6, '#3b32a0');
        q.addColorStop(1, '#251d70');
        g.fillStyle = q;
        g.fillRect(-R, -R, R * 2, R * 2);
        g.strokeStyle = 'rgba(255,255,255,0.09)';
        g.lineWidth = 3;
        for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) {
          g.save();
          g.translate(i * 62 + (j % 2 ? 31 : 0), j * 54);
          poly(g, 6, 34, Math.PI / 6);
          g.stroke();
          g.restore();
        }
        g.fillStyle = 'rgba(63,167,255,0.28)';
        g.fillRect(-R, -R, R, R * 2);
        g.fillStyle = 'rgba(255,79,110,0.28)';
        g.fillRect(0, -R, R, R * 2);
        g.beginPath();
        g.arc(0, 0, R * 0.3, 0, 7);
        g.fillStyle = '#1d1560';
        g.fill();
        TT.D.star(g, 0, 0, R * 0.24, R * 0.11, 5);
        g.fillStyle = '#ffd23f';
        g.fill();
      }, (g, R) => {
        ring(g, R * 0.965, 14, '#37d5ff');
        ring(g, R * 0.31, 8, '#ffd23f');
        ring(g, R * 0.62, 4, '#7a6bff');
        g.fillStyle = '#ffffff';
        g.fillRect(-3, -R * 0.95, 6, R * 0.62);
        g.fillRect(-3, R * 0.33, 6, R * 0.62);
        TT.D.star(g, 0, 0, R * 0.24, R * 0.11, 5);
        g.fillStyle = '#5a4500';
        g.fill();
      }, { glow: 1.5, rough: 0.28 });
      A.mesh((g) => {
        g.cyl(0, -0.62, 0, 8.7, 8.25, 0.6, '#2c2378', { seg: 48, cap: false });
        g.mat(1.8, 0, 0);
        g.cyl(0, -0.3, 0, 8.5, 8.5, 0.1, '#ff4fa3', { seg: 48, cap: false });
        g.mat(0, 0, 0);
        g.cyl(0, -0.64, 0, 40, 40, 0.02, '#15103c', { seg: 40 });
        // lelátó
        for (let k = 0; k < 5; k++) {
          const r = 11.5 + k * 1.75, y = -0.6 + k * 0.95;
          for (let i = 0; i < 26; i++) {
            const a = Math.PI + 0.12 + (i / 26) * (Math.PI - 0.24), a2 = a + (Math.PI - 0.24) / 52;
            g.push(Math.cos(a2) * r, 0, Math.sin(a2) * r, -a2 - Math.PI / 2);
            g.box(0, -1, 0, (r * Math.PI) / 26 + 0.25, y + 1.6, 1.8, k % 2 ? '#3a2f8c' : '#43379c', { b: 0.05 });
            g.pop();
          }
        }
        // rácsos tartó a reflektorokkal
        for (let i = -6; i <= 6; i++) {
          g.box(i * 1.9, 8.6, -7.5, 1.9, 0.12, 0.12, '#8a94c0', { b: 0 });
          g.box(i * 1.9, 9.3, -7.5, 1.9, 0.12, 0.12, '#8a94c0', { b: 0 });
          g.push(i * 1.9, 8.95, -7.5, 0, 1, 0, i % 2 ? 0.75 : -0.75);
          g.box(0, -0.5, 0, 0.08, 1.0, 0.08, '#8a94c0', { b: 0 });
          g.pop();
        }
        // kivetítők kerete
        for (const s of [-1, 1]) g.box(s * 5.6, 4.75, -11.4, 5.5, 3.5, 0.4, '#14103a', { b: 0.1 });
        g.box(0, 5.2, -11.8, 4.6, 2.6, 0.4, '#14103a', { b: 0.1 });
        for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
          g.mat(0, 1.1, 0);
          g.box(s * (9.6 + i * 1.6), 5.2, -9.6 + i, 1.1, 3.2, 0.06, i ? '#ffd23f' : s > 0 ? '#ff4f5e' : '#3fa7ff', { b: 0.02 });
          g.mat(0, 0, 0);
        }
      });
      const logo = K.sign(A.env, 'CSATAKUPOLA', { h: 1.5, bg: null, color: '#ffe95c', outline: '#ff3d7f', night: 1.9 });
      logo.position.set(0, 6.5, -11.55);
      logo.scale.setScalar(0.62);
      A.scene.add(logo);
      A.screens = [-1, 1].map((s) => {
        const m = new T.Mesh(new T.PlaneGeometry(5.1, 3.1), new T.MeshBasicMaterial({ color: 0xffffff }));
        m.position.set(s * 5.6, 6.5, -11.18);
        A.scene.add(m);
        return m;
      });
      const rnd = U.rng(77), spots = [];
      for (let k = 0; k < 5; k++) {
        const r = 11.35 + k * 1.75, n = 30 + k * 5;
        for (let i = 0; i < n; i++) {
          if (rnd() < 0.12) continue;
          const a = Math.PI + 0.16 + ((i + 0.5) / n) * (Math.PI - 0.32);
          spots.push([Math.cos(a) * r, -0.02 + k * 0.95, Math.sin(a) * r, -a - Math.PI / 2 + Math.PI + (rnd() - 0.5) * 0.4]);
        }
      }
      A.cheer = { value: 0.15 };
      crowd(A, spots, A.cheer);
      const cs = [[-7.5, '#4fc8ff'], [-3.6, '#ffffff'], [3.6, '#ffffff'], [7.5, '#ff6fa8']].map(([x, c]) => cone(A, x, 8.7, -7.3, c, 11.5, 2.3));
      A.ticks.push((dt, t) => cs.forEach((m, i) => m.rotation.set(-0.72 + Math.sin(t * 0.6 + i) * 0.16, 0, (i - 1.5) * -0.24 + Math.sin(t * 0.8 + i * 2) * 0.2)));
      A.ambient = { f: 'glow', colors: ['#7fdcff', '#ff9be0', '#ffe9a0'], n: 5 };
      return A;
    },

    vault() {
      const A = base({ fog: '#1d6a58', fogN: 16, fogF: 50, bg: '#0f3a32', sky: '#d8fff0', gnd: '#3f8f7a', hemi: 1.2, key: '#fff4dc', keyI: 2.1, keyP: [-7, 11, 5], rim: '#ffe08a', rimI: 1.7, night: 0.85 });
      floor(A, 16, (g, R) => {
        const s = R / 11;
        for (let j = -12; j < 12; j++) for (let i = -12; i < 12; i++) {
          g.fillStyle = (i + j) % 2 ? '#5fb698' : '#4a9c82';
          g.fillRect(i * s, j * s, s, s);
          g.fillStyle = 'rgba(255,255,255,0.16)';
          g.fillRect(i * s + 3, j * s + 3, s - 6, 3);
        }
        ring(g, R * 0.42, 16, '#a87408');
        ring(g, R * 0.42, 8, '#e0a820');
        g.beginPath();
        g.arc(0, 0, R * 0.13, 0, 7);
        g.fillStyle = '#e0a820';
        g.fill();
        g.fillStyle = '#1f7a64';
        g.font = TT.font(R * 0.2, true);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('M', 0, 4);
      }, null, { rough: 0.55 });
      A.mesh((g) => {
        g.box(0, -0.3, -11, 34, 11, 1.5, '#7fd8b8', { b: 0.1, dark: 0.25 });
        for (const s of [-1, 1]) {
          g.box(s * 14, -0.3, -4, 1.4, 11, 15, '#6fcaa8', { b: 0.1, dark: 0.25 });
          for (const x of [5.4, 9.8]) {
            g.cyl(s * x, -0.2, -9.6, 0.62, 0.55, 8.5, '#f4fffa', { seg: 16 });
            g.box(s * x, 0, -9.6, 1.7, 0.5, 1.7, '#ffd23f', { b: 0.08 });
            g.box(s * x, 7.2, -9.6, 1.7, 0.45, 1.7, '#ffd23f', { b: 0.08 });
          }
        }
        // óriás trezorajtó
        g.push(0, 3.6, -10.1, 0, 1, Math.PI / 2);
        g.cyl(0, 0, 0, 3.7, 3.7, 0.5, '#56707c', { seg: 48 });
        g.mat(0, 0, 0.7);
        g.cyl(0, 0.45, 0, 3.15, 2.95, 0.4, '#b9c9d2', { seg: 48 });
        g.mat(0, 0, 0);
        g.cyl(0, 0.85, 0, 2.1, 2.0, 0.12, '#8fa2ae', { seg: 40 });
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * 6.28318;
          g.cyl(Math.cos(a) * 3.4, 0.45, Math.sin(a) * 3.4, 0.17, 0.15, 0.2, '#ffd23f', { seg: 8 });
        }
        g.pop();
        // arany- és dobozhalmok
        const rnd = U.rng(5);
        for (const [x, z, k] of [[-7.6, -7.4, 1], [7.6, -7.2, 1.05], [-11.2, -5, 0.85], [11.2, -4.8, 0.9]]) {
          g.mat(0, 0, 0.5);
          g.cyl(x, -0.1, z, 2.0 * k, 0.25, 1.35 * k, '#f0b010', { seg: 16, dark: 0.3 });
          for (let i = 0; i < 46; i++) {
            const a = rnd() * 6.28, r = rnd() * 1.95 * k, y = (1 - r / (2.05 * k)) * 1.3 * k;
            g.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r, rnd() * 6, 1, (rnd() - 0.5) * 1.5, (rnd() - 0.5) * 1.5);
            g.cyl(0, 0, 0, 0.17, 0.17, 0.05, rnd() < 0.5 ? '#ffd23f' : '#ffe470', { seg: 9 });
            g.pop();
          }
          g.mat(0, 0, 0);
        }
        // polcok dobozolt figurákkal
        const cols = ['#ff4f81', '#3fa7ff', '#ffc93c', '#7bd65b', '#c06bff', '#ff8c42'];
        for (const s of [-1, 1]) for (let r = 0; r < 4; r++) {
          g.box(s * 12.9, 0.7 + r * 1.55, -4.2, 0.9, 0.12, 10, '#e9fff7', { b: 0.02 });
          for (let i = 0; i < 9; i++) {
            const z = -8.6 + i * 1.08, c = cols[Math.floor(rnd() * 6)];
            g.box(s * 12.8, 0.82 + r * 1.55, z, 0.6, 1.0, 0.78, c, { b: 0.04 });
            g.mat(0.8, 0, 0.6);
            const x = s * 12.8 - s * 0.31;
            g.quad([[x, 0.98 + r * 1.55, z - 0.27], [x, 0.98 + r * 1.55, z + 0.27], [x, 1.62 + r * 1.55, z + 0.27], [x, 1.62 + r * 1.55, z - 0.27]], [-s, 0, 0], '#e8fbff');
            g.mat(0, 0, 0);
          }
        }
      });
      const wheel = A.mesh((g) => {
        g.mat(0, 0, 0.6);
        for (let i = 0; i < 5; i++) {
          g.push(0, 0, 0, 0, 1, 0, (i / 5) * 6.28318);
          g.box(0, 0, 0, 0.2, 1.75, 0.2, '#ffd23f', { b: 0.04 });
          g.ball(0, 1.85, 0.1, 0.24, '#ff5f5f', { seg: 9 });
          g.pop();
        }
        g.push(0, 0, 0.05, 0, 1, Math.PI / 2);
        g.cyl(0, 0, 0, 0.62, 0.5, 0.35, '#ffd23f', { seg: 18 });
        g.pop();
      });
      wheel.position.set(0, 3.6, -9.05);
      A.ticks.push((dt, t) => { wheel.rotation.z = Math.sin(t * 0.25) * 1.6; });
      const s = K.sign(A.env, 'MINT TREZOR', { h: 1.1, bg: '#13594a', border: '#ffd23f', color: '#ffffff', night: 1.5 });
      s.position.set(0, 8.1, -9.9);
      A.scene.add(s);
      A.ambient = { f: 'star4', colors: ['#ffe9a0', '#ffffff'], n: 3 };
      return A;
    },

    hive() {
      const A = base({ fog: '#1f1830', fogN: 12, fogF: 42, bg: '#120e1e', sky: '#8f86c8', gnd: '#4a3a20', hemi: 1.15, key: '#fff0d0', keyI: 2.3, rim: '#ffb020', rimI: 2.4 });
      floor(A, 15, (g, R) => {
        g.fillStyle = '#2b2540';
        g.fillRect(-R, -R, R * 2, R * 2);
        const s = 40;
        for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) {
          g.save();
          g.translate(i * s * 1.76 + (j % 2 ? s * 0.88 : 0), j * s * 1.52);
          poly(g, 6, s * 0.94, Math.PI / 6);
          g.fillStyle = ['#3a3354', '#423a5e', '#352e4c'][Math.abs(i * 3 + j * 5) % 3];
          g.fill();
          g.lineWidth = 2;
          g.strokeStyle = 'rgba(255,255,255,0.08)';
          g.stroke();
          g.restore();
        }
      }, (g, R) => {
        const s = 40;
        for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) {
          const h = Math.abs(i * 7 + j * 13 + i * j) % 11;
          if (h > 1) continue;
          g.save();
          g.translate(i * s * 1.76 + (j % 2 ? s * 0.88 : 0), j * s * 1.52);
          poly(g, 6, s * 0.8, Math.PI / 6);
          g.lineWidth = 6;
          g.strokeStyle = '#ffb41f';
          g.stroke();
          if (h === 0) {
            g.fillStyle = 'rgba(255,180,31,0.35)';
            g.fill();
          }
          g.restore();
        }
        void R;
      }, { glow: 1.5, rough: 0.3, metal: 0.2 });
      A.mesh((g) => {
        const rnd = U.rng(31);
        // hatszög-oszlopok félkörben
        for (let i = 0; i < 34; i++) {
          const a = Math.PI + (i / 33) * Math.PI, row = i % 2, r = 10.2 + row * 1.7;
          const h = 2.4 + rnd() * 3.4 + row * 2.4 + (Math.abs(i - 16.5) < 6 ? -1.6 : 0.6);
          const x = Math.cos(a) * r * 1.15, z = Math.sin(a) * r * 0.85 - 0.6;
          g.cyl(x, -0.1, z, 1.02, 1.0, h, row ? '#2f2946' : '#3b3458', { seg: 6, rot: Math.PI / 6, dark: 0.35, top: '#4c4470' });
          g.mat(1.85, 0, 0);
          g.cyl(x, h * (0.35 + rnd() * 0.4), z, 1.04, 1.04, 0.1, '#ffb41f', { seg: 6, rot: Math.PI / 6, cap: false });
          g.mat(0, 0, 0);
        }
        // nagy H jel
        const hx = [];
        for (let i = 0; i < 6; i++) hx.push([Math.cos((i * Math.PI) / 3 + Math.PI / 6) * 2.0, 4.15 + Math.sin((i * Math.PI) / 3 + Math.PI / 6) * 2.0]);
        g.mat(1.35, 0, 0);
        g.prism(hx, -8.6, -8.2, '#ffc21f', { side: '#a87800' });
        g.mat(0, 0, 0);
        for (const s of [-1, 1]) g.box(s * 0.7, 3.15, -8.12, 0.5, 2.0, 0.2, '#1a1626', { b: 0.03 });
        g.box(0, 3.92, -8.12, 1.2, 0.46, 0.2, '#1a1626', { b: 0.03 });
        // monitorok
        for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
          const x = s * (5.4 + i * 2.7), y = 2.5 + i * 1.1;
          g.push(x, y, -7.6 + i * 1.1, -s * 0.35);
          g.box(0, 0, 0, 2.2, 1.35, 0.16, '#16121f', { b: 0.05 });
          g.mat(1.2, 0, 0);
          g.quad([[-0.98, 0.12, 0.09], [0.98, 0.12, 0.09], [0.98, 1.23, 0.09], [-0.98, 1.23, 0.09]], [0, 0, 1], i ? '#123a4a' : '#4a2f08');
          for (let q = 0; q < 6; q++) g.box(-0.8 + q * 0.32, 0.2, 0.1, 0.2, 0.2 + ((q * 37) % 60) / 80, 0.01, i ? '#4fe0ff' : '#ffb41f', { b: 0 });
          g.mat(0, 0, 0);
          g.pop();
        }
      });
      A.ambient = { f: 'glow', colors: ['#ffb41f', '#ffd980'], n: 4 };
      return A;
    },

    apokolips() {
      const A = base({ fog: '#5a1408', fogN: 12, fogF: 60, sky: '#ff9a6a', gnd: '#5a1a10', hemi: 1.15, key: '#ffd0a0', keyI: 2.3, keyP: [-6, 9, 7], rim: '#ff4a10', rimI: 3.2, rimP: [2, 3, -9], envI: 0.4, post: { gain: [1.05, 0.98, 0.94], bloom: 0.85 } });
      const sky = K.sky();
      const u = sky.userData.u;
      u.top.value.set('#1a0508');
      u.mid.value.set('#7a1a0a');
      u.low.value.set('#ff7a2a');
      u.cloudCol.value.set('#30080a');
      u.cloud.value = 1;
      u.sunDir.value.set(0.3, 0.14, -1);
      u.sunCol.value.set('#ff5a1a');
      A.scene.add(sky);
      A.ticks.push((dt, t) => {
        u.t.value = t * 3;
        sky.position.copy(A.camera.position);
      });
      const rnd0 = U.rng(8);
      const cracks = [];
      for (let i = 0; i < 26; i++) {
        let x = (rnd0() - 0.5) * 900, y = (rnd0() - 0.5) * 900, a = rnd0() * 6.28;
        const pts = [[x, y]];
        for (let k = 0; k < 6; k++) {
          a += (rnd0() - 0.5) * 1.5;
          x += Math.cos(a) * 50;
          y += Math.sin(a) * 50;
          pts.push([x, y]);
        }
        cracks.push(pts);
      }
      const drawCracks = (g, w, c) => {
        g.lineJoin = g.lineCap = 'round';
        g.lineWidth = w;
        g.strokeStyle = c;
        for (const p of cracks) {
          g.beginPath();
          p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]));
          g.stroke();
        }
      };
      floor(A, 9.5, (g, R) => {
        g.fillStyle = '#4a2f2c';
        g.fillRect(-R, -R, R * 2, R * 2);
        K.speckle(g, R * 2, R * 2, 1, ['#000'], 0, 0.01, U.rng(1));
        const rnd = U.rng(4);
        for (let i = 0; i < 260; i++) {
          g.fillStyle = ['rgba(90,58,50,0.6)', 'rgba(48,28,28,0.6)', 'rgba(110,72,60,0.4)'][i % 3];
          g.save();
          g.translate((rnd() - 0.5) * R * 2, (rnd() - 0.5) * R * 2);
          poly(g, 5, 20 + rnd() * 60, rnd() * 6);
          g.fill();
          g.restore();
        }
        drawCracks(g, 13, '#1d0a08');
      }, (g) => {
        drawCracks(g, 7, '#c03000');
        drawCracks(g, 3, '#ffb040');
      }, { glow: 1.9, rough: 0.85 });
      // láva
      const lava = new T.Mesh(new T.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new T.ShaderMaterial({
        uniforms: { t: A.env.uTime },
        vertexShader: 'varying vec3 w; varying float d; void main(){ vec4 q = modelMatrix * vec4(position, 1.0); w = q.xyz; vec4 e = viewMatrix * q; d = -e.z; gl_Position = projectionMatrix * e; }',
        fragmentShader: `varying vec3 w; varying float d; uniform float t;
          float h2(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
          float vn(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
          void main(){ vec2 p = w.xz * 0.35; float n = vn(p + t * 0.06) * 0.6 + vn(p * 2.3 - t * 0.09) * 0.4; float m = vn(p * 1.4 + n * 2.0 + t * 0.05);
            vec3 c = mix(vec3(0.10, 0.01, 0.0), vec3(1.5, 0.28, 0.02), smoothstep(0.38, 0.62, m)); c = mix(c, vec3(2.6, 1.3, 0.3), smoothstep(0.62, 0.78, m));
            c = mix(c, vec3(0.13, 0.012, 0.004), smoothstep(20.0, 80.0, d)); gl_FragColor = vec4(c, 1.0); }`,
      }));
      lava.position.y = -1.1;
      A.scene.add(lava);
      A.mesh((g) => {
        g.cyl(0, -1.6, 0, 8.4, 9.5, 1.6, '#3a2220', { seg: 26, cap: false, dark: 0.5 });
        const rnd = U.rng(17);
        for (let i = 0; i < 26; i++) {
          const a = Math.PI * 0.98 + rnd() * Math.PI * 1.04, r = 11.5 + rnd() * 20, h = 3 + rnd() * 9 + r * 0.12;
          g.push(Math.cos(a) * r * 1.2, -1.4, Math.sin(a) * r, rnd() * 6, 1, (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.3);
          g.cyl(0, 0, 0, 0.9 + rnd() * 1.4, 0.12, h, ['#3d2422', '#4a2c28', '#331c1c'][i % 3], { seg: 5, cap: false, dark: 0.55 });
          g.pop();
        }
        // tűztálak
        for (const s of [-1, 1]) for (const z of [-5.4]) {
          g.cyl(s * 6.2, 0, z, 0.35, 0.5, 1.5, '#2a1a1c', { seg: 8 });
          g.cyl(s * 6.2, 1.5, z, 0.5, 0.95, 0.5, '#5a3a30', { seg: 10 });
          g.mat(1.9, 0, 0);
          g.cyl(s * 6.2, 1.98, z, 0.82, 0.82, 0.04, '#ff9a2a', { seg: 10 });
          g.mat(0, 0, 0);
        }
      });
      A.ticks.push((dt) => {
        for (const s of [-1, 1]) if (Math.random() < dt * 26) A.vfx.emit({ x: s * 6.2, y: 2.05, z: -5.4, r: 0.5, f: 'flame', colors: ['#ff6a1a', '#ffc040'], up: 2.2, speed: 0.4, life: 0.6, size: 0.75, size1: 0.1, rot: 0 });
      });
      A.ambient = { f: 'glow', colors: ['#ff7a2a', '#ffc060'], n: 12, up: 0.9 };
      return A;
    },

    // Tükörvilág: Raven elméje. Fényes, tükröződő padló az űrben, mögötte a törött, hatalmas tükör
    mind() {
      const A = base({ fog: '#1a0a3a', fogN: 22, fogF: 90, sky: '#c8b0ff', gnd: '#3a1a70', hemi: 1.15, key: '#f4ecff', keyI: 2.2, rim: '#b45aff', rimI: 3.0, post: { bloom: 0.85, thr: 0.8 } });
      const sky = K.sky(), u = sky.userData.u;
      u.top.value.set('#050112');
      u.mid.value.set('#2a0d5c');
      u.low.value.set('#8a2a9a');
      u.cloudCol.value.set('#4a1a80');
      u.cloud.value = 0.9;
      u.night.value = 1;
      u.sunDir.value.set(0.55, 0.42, -1);
      u.sunCol.value.set('#ff4a6a');
      A.scene.add(sky);
      A.ticks.push((dt, t) => {
        u.t.value = t * 3;
        sky.position.copy(A.camera.position);
      });
      const rnd0 = U.rng(12), cr = [];
      for (let i = 0; i < 22; i++) {
        let a = (i / 22) * 6.283 + rnd0() * 0.2, r = 40;
        const pts = [[0, 0]];
        while (r < 520) {
          pts.push([Math.cos(a) * r, Math.sin(a) * r]);
          a += (rnd0() - 0.5) * 0.34;
          r += 60 + rnd0() * 60;
        }
        cr.push(pts);
      }
      const cracks = (g, w, c) => {
        g.lineWidth = w;
        g.strokeStyle = c;
        for (const p of cr) {
          g.beginPath();
          p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]));
          g.stroke();
        }
      };
      floor(A, 8.8, (g, R) => {
        const q = g.createRadialGradient(0, 0, 10, 0, 0, R);
        q.addColorStop(0, '#7a58c8');
        q.addColorStop(1, '#2c1768');
        g.fillStyle = q;
        g.fillRect(-R, -R, R * 2, R * 2);
        const rnd = U.rng(5);
        for (let i = 0; i < 90; i++) {
          g.fillStyle = ['rgba(190,160,255,0.16)', 'rgba(20,8,60,0.22)'][i % 2];
          g.save();
          g.translate((rnd() - 0.5) * R * 2, (rnd() - 0.5) * R * 2);
          poly(g, 3 + (i % 3), 30 + rnd() * 80, rnd() * 6);
          g.fill();
          g.restore();
        }
      }, (g, R) => {
        cracks(g, 6, '#5a1fb0');
        cracks(g, 2, '#e0b0ff');
        ring(g, R * 0.965, 12, '#9a4aff');
      }, { glow: 1.4, rough: 0.12, metal: 0.35 });
      A.mesh((g) => {
        g.cyl(0, -3.4, 0, 2.4, 8.8, 3.4, '#2a1758', { seg: 22, cap: false, dark: 0.7 });
        // tükörkeret
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * 6.2832;
          g.push(Math.cos(a) * 3.5, 4.1 + Math.sin(a) * 4.4, -8.4, 0, 1, 0, a);
          g.box(0, -0.6, 0, 0.62, 1.2, 0.7, i % 2 ? '#c89a3a' : '#a87a28', { b: 0.12 });
          g.pop();
        }
        g.mat(1.8, 0, 0);
        g.ball(0, 8.9, -8.2, 0.55, '#ff3b5a', { seg: 14 });
        g.mat(0, 0, 0);
        for (const s of [-1, 1]) g.cyl(s * 3.5, 0, -8.4, 0.5, 0.9, 1.5, '#a87a28', { seg: 8 });
        // lebegő sziklák, világító kristályokkal
        const rnd = U.rng(31);
        for (let i = 0; i < 20; i++) {
          const a = Math.PI + (i / 19) * Math.PI, r = 14 + rnd() * 14, x = Math.cos(a) * r * 1.2, z = Math.sin(a) * r, y = -4 + rnd() * 9, k = 0.8 + rnd() * 1.4;
          g.cyl(x, y - k * 1.5, z, 0.1, k, k * 1.5, '#3a2070', { seg: 6, cap: false, dark: 0.6 });
          g.cyl(x, y, z, k, k * 0.86, 0.35, '#54309a', { seg: 6 });
          if (i % 2) {
            g.mat(1.5, 0, 0);
            g.cyl(x, y + 0.35, z, 0.24, 0.02, 1.1, i % 4 === 1 ? '#c07aff' : '#6ae0ff', { seg: 5, cap: false });
            g.mat(0, 0, 0);
          }
        }
      });
      const glass = new T.Mesh(new T.CircleGeometry(1, 48).scale(3.3, 4.2, 1), new T.ShaderMaterial({
        uniforms: { t: A.env.uTime },
        vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 p; uniform float t;
          float h2(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
          void main(){ vec2 q = p * 1.1; float a = atan(q.y, q.x), r = length(q), d = 9.0, id = 0.0;
            for (int i = 0; i < 9; i++) { vec2 c = vec2(h2(vec2(float(i), 1.0)) - 0.5, h2(vec2(float(i), 7.0)) - 0.5) * vec2(6.5, 8.5); float e = length(q - c); if (e < d) { d = e; id = float(i); } }
            float sw = sin(a * 3.0 + r * 1.6 - t * 1.4 + id * 1.7) * 0.5 + 0.5;
            vec3 c = mix(vec3(0.16, 0.03, 0.42), vec3(0.62, 0.22, 1.05), sw); c += vec3(0.5, 0.75, 1.0) * pow(sw, 7.0) * 0.8;
            c *= 0.75 + 0.5 * h2(vec2(id, 3.0)); gl_FragColor = vec4(c, 1.0); }`,
      }));
      glass.position.set(0, 4.1, -8.5);
      A.scene.add(glass);
      // lassan forgó tükörszilánkok
      const sm = new T.InstancedMesh(new T.ConeGeometry(0.3, 0.6, 3).scale(0.7, 1.5, 0.16), new T.MeshStandardMaterial({ color: '#d8c8ff', roughness: 0.06, metalness: 0.75, emissive: '#4a2a90', emissiveIntensity: 0.5 }), 46);
      const rnd = U.rng(77), sh = Array.from({ length: 46 }, () => ({ a: rnd() * 6.28, r: 5.5 + rnd() * 9, y: 0.5 + rnd() * 8, s: 0.5 + rnd() * 1.2, w: 0.3 + rnd() }));
      const o3 = new T.Object3D();
      sm.frustumCulled = false;
      A.scene.add(sm);
      A.ticks.push((dt, t) => {
        sh.forEach((q, i) => {
          const a = q.a + t * 0.03;
          o3.position.set(Math.cos(a) * q.r * 1.25, q.y + Math.sin(t * q.w + i) * 0.3, Math.min(-1.5, Math.sin(a) * q.r) - 2);
          o3.rotation.set(t * q.w * 0.5 + i, t * q.w * 0.4, i);
          o3.scale.setScalar(q.s);
          o3.updateMatrix();
          sm.setMatrixAt(i, o3.matrix);
        });
        sm.instanceMatrix.needsUpdate = true;
      });
      A.ambient = { f: 'star4', colors: ['#c07aff', '#ffffff', '#6ae0ff'], n: 6, up: 0.4 };
      return A;
    },

    oa() {
      const A = base({ fog: '#062a1c', fogN: 20, fogF: 90, sky: '#a8ffd0', gnd: '#0f4a30', hemi: 1.25, key: '#f0fff4', keyI: 2.4, rim: '#3dff8a', rimI: 3.0, post: { bloom: 0.8 } });
      const sky = K.sky();
      const u = sky.userData.u;
      u.top.value.set('#02060f');
      u.mid.value.set('#043024');
      u.low.value.set('#0f7a4a');
      u.cloudCol.value.set('#0c5a3c');
      u.cloud.value = 0.6;
      u.night.value = 1;
      u.sunDir.value.set(-0.5, 0.35, -1);
      u.sunCol.value.set('#7dffb0');
      A.scene.add(sky);
      A.ticks.push((dt, t) => {
        u.t.value = t * 2;
        sky.position.copy(A.camera.position);
      });
      const lamp = (g, R) => {
        g.beginPath();
        g.arc(0, 0, R, 0, 7);
        g.fill();
        g.fillRect(-R * 1.05, -R * 1.42, R * 2.1, R * 0.26);
        g.fillRect(-R * 1.05, R * 1.16, R * 2.1, R * 0.26);
      };
      floor(A, 8.8, (g, R) => {
        const q = g.createRadialGradient(0, 0, 10, 0, 0, R);
        q.addColorStop(0, '#1f7a52');
        q.addColorStop(1, '#0c3a2a');
        g.fillStyle = q;
        g.fillRect(-R, -R, R * 2, R * 2);
        g.strokeStyle = 'rgba(200,255,225,0.2)';
        g.lineWidth = 4;
        for (let i = 0; i < 24; i++) {
          g.beginPath();
          g.moveTo(Math.cos((i / 24) * 6.283) * R * 0.36, Math.sin((i / 24) * 6.283) * R * 0.36);
          g.lineTo(Math.cos((i / 24) * 6.283) * R, Math.sin((i / 24) * 6.283) * R);
          g.stroke();
        }
      }, (g, R) => {
        ring(g, R * 0.96, 14, '#12c848');
        ring(g, R * 0.36, 8, '#12c848');
        ring(g, R * 0.7, 3, '#0f7a34');
        g.fillStyle = '#12c848';
        lamp(g, R * 0.17);
        g.fillStyle = '#000';
        g.beginPath();
        g.arc(0, 0, R * 0.1, 0, 7);
        g.fill();
      }, { glow: 1.5, rough: 0.2, metal: 0.3 });
      A.mesh((g) => {
        g.cyl(0, -2.6, 0, 3.2, 8.8, 2.6, '#1a4a38', { seg: 28, cap: false, dark: 0.7 });
        const rnd = U.rng(3);
        // kristálytornyok
        for (let i = 0; i < 24; i++) {
          const a = Math.PI + (i / 23) * Math.PI, r = 13 + rnd() * 12, h = 5 + rnd() * 10;
          const x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r;
          g.mat(i % 3 === 0 ? 1.25 : 0, 0, 1);
          g.cyl(x, -3, z, 0.7 + rnd() * 0.5, 1.0 + rnd() * 0.5, h, i % 3 === 0 ? '#1fae62' : '#1c7a4e', { seg: 6, dark: 0.5, cap: false });
          g.cyl(x, h - 3, z, 1.0, 0.02, 1.8 + rnd() * 2, i % 3 === 0 ? '#3dff8a' : '#2ea56c', { seg: 6, cap: false });
        }
        g.mat(0, 0, 0);
        // a nagy lámpás
        g.push(0, 0, -10.5, 0, 1.5);
        g.cyl(0, -0.6, 0, 2.6, 2.2, 0.8, '#17603f', { seg: 20 });
        g.cyl(0, 0.2, 0, 1.7, 1.3, 0.7, '#208a58', { seg: 20 });
        g.mat(1.3, 0, 0);
        g.ball(0, 2.3, 0, 1.45, '#1fe85a', { seg: 22, rows: 14 });
        g.mat(0, 0, 0);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * 6.283;
          g.push(Math.cos(a) * 1.55, 0.7, Math.sin(a) * 1.55, -a);
          g.box(0, 0, 0, 0.18, 3.2, 0.35, '#17603f', { b: 0.04 });
          g.pop();
        }
        g.cyl(0, 3.8, 0, 1.75, 1.2, 0.5, '#208a58', { seg: 20 });
        for (const s of [-1, 1]) g.box(s * 0.9, 4.3, 0, 0.2, 0.9, 0.25, '#17603f', { b: 0.03 });
        g.box(0, 5.1, 0, 2.0, 0.2, 0.25, '#17603f', { b: 0.03 });
        g.pop();
      });
      const rocks = [];
      const rr = U.rng(12);
      for (let i = 0; i < 9; i++) {
        const m = A.mesh((g) => g.ball(0, 0, 0, 0.5 + rr() * 0.9, '#3f6a58', { seg: 7, rows: 5, jitter: 0.35, grad: 0.5 }), false);
        const a = Math.PI + rr() * Math.PI;
        m.position.set(Math.cos(a) * (12 + rr() * 6), 3 + rr() * 5, Math.sin(a) * (10 + rr() * 5));
        rocks.push([m, m.position.y, rr() * 6]);
      }
      A.ticks.push((dt, t) => rocks.forEach(([m, y, p]) => {
        m.position.y = y + Math.sin(t * 0.6 + p) * 0.4;
        m.rotation.set(t * 0.1 + p, t * 0.13, 0);
      }));
      A.ambient = { f: 'glow', colors: ['#3dff8a', '#c8ffe0'], n: 7, up: 0.5 };
      return A;
    },
  };

  // a strandi harc díszlete: világítótorony-sziget, vitorlások, homokvár, pálmák (csak harc közben látszik)
  function beachDecor(C) {
    const g = new K.Geo(), P = CITY.beach, B = G.build3.P;
    const at = (x, z) => [P.x - x, P.z - z]; // rot = π: a helyi x és z tükrözve
    const put = (fn, x, z, ...a) => fn(g, ...at(x, z), ...a);
    void B;
    // sziget világítótoronnyal
    const [ix, iz] = at(3.4, -21);
    g.ball(ix, -1.3, iz, 4.2, '#e8cf98', { seg: 20, rows: 8, sy: 0.42, jitter: 0.05 });
    g.ball(ix + 1.4, -0.9, iz + 0.6, 2.7, '#6fbf4a', { seg: 16, rows: 8, sy: 0.55, jitter: 0.06 });
    for (let i = 0; i < 5; i++) g.cyl(ix - 0.6, 0.2 + i * 1.15, iz, 0.95 - i * 0.1, 0.85 - i * 0.1, 1.15, i % 2 ? '#ffffff' : '#ff4f5e', { seg: 18, cap: false });
    g.cyl(ix - 0.6, 5.95, iz, 0.78, 0.78, 0.14, '#3a3450', { seg: 18 });
    g.mat(1.6, 0, 0);
    g.cyl(ix - 0.6, 6.09, iz, 0.34, 0.34, 0.6, '#ffe9a0', { seg: 12 });
    g.mat(0, 0, 0);
    g.cyl(ix - 0.6, 6.69, iz, 0.6, 0.02, 0.55, '#ff4f5e', { seg: 14, cap: false });
    // vitorlások
    for (const [x, z, c, k] of [[-7.5, -15, '#ff8c42', 1.25], [10.5, -25, '#3fa7ff', 1.5], [-15, -30, '#ffd23f', 1.6]]) {
      const [bx, bz] = at(x, z);
      g.push(bx, -0.15, bz, 0.25, k);
      g.prism([[-1.3, 0.55], [1.3, 0.55], [0.95, 0], [-0.95, 0]], -0.42, 0.42, '#f7f2ea', { side: '#d8cfc4' });
      g.cyl(0, 0.5, 0, 0.05, 0.05, 3.3, '#8a5a35', { seg: 6 });
      g.prism([[0.1, 0.9], [1.25, 0.9], [0.1, 3.7]], -0.03, 0.03, c);
      g.prism([[-0.1, 0.9], [-0.1, 3.3], [-0.85, 0.9]], -0.03, 0.03, '#ffffff');
      g.pop();
    }
    // homokvár és strandlabda a háttérben
    const [cx, cz] = at(0.3, -2.7);
    for (const [x, z, h, r] of [[0, 0, 0.75, 0.34], [-0.52, 0.12, 0.5, 0.25], [0.52, 0.12, 0.5, 0.25], [0, 0.45, 0.32, 0.3]]) {
      g.cyl(cx + x, 0, cz - z, r * 1.12, r, h, '#f2d590', { seg: 12 });
      g.cyl(cx + x, h, cz - z, r * 1.05, 0.02, r * 1.15, '#e6bf6c', { seg: 12, cap: false });
    }
    g.box(cx, 1.02, cz, 0.02, 0.4, 0.02, '#8a5a35', { b: 0 });
    g.box(cx - 0.14, 1.26, cz, 0.26, 0.16, 0.02, '#ff4f5e', { b: 0 });
    const m = new T.Mesh(g.build(), C.arenaMat || (C.arenaMat = K.material(C.env, { key: 'arena' })));
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    void put;
    return m;
  }

  // leszálló a torony tetején: nagy „T”, világító perem, korlát, antennák
  function roofDecor(C) {
    const P = CITY.tower, grp = new T.Group(), g = new K.Geo(), R = 8.3;
    g.cyl(0, -0.7, 0, R - 0.5, R, 0.66, '#5a668c', { seg: 48, cap: false, dark: 0.3 });
    g.cyl(0, -1.6, 0, 3.4, R - 0.7, 0.9, '#3d4668', { seg: 48, cap: false, dark: 0.6 });
    g.mat(1.7, 0, 0);
    g.cyl(0, -0.2, 0, R + 0.03, R + 0.03, 0.12, '#ffb01f', { seg: 48, cap: false });
    g.mat(0, 0, 0);
    for (let i = 0; i < 26; i++) {
      const a = Math.PI + 0.06 + (i / 25) * (Math.PI - 0.12), x = Math.cos(a) * (R - 0.25), z = Math.sin(a) * (R - 0.25);
      g.cyl(x, 0, z, 0.05, 0.05, 0.85, '#dfe7f6', { seg: 6 });
      if (i < 25) {
        const b = a + (Math.PI - 0.12) / 50, l = (R * Math.PI) / 25;
        for (const y of [0.42, 0.82]) {
          g.push(Math.cos(b) * (R - 0.25), y, Math.sin(b) * (R - 0.25), -b - Math.PI / 2);
          g.box(0, 0, 0, l, 0.06, 0.06, '#ffffff', { b: 0 });
          g.pop();
        }
      }
    }
    for (const s of [-1, 1]) {
      g.push(s * 5.6, 0, -5.3, -s * 0.5);
      g.box(0, 0, 0, 1.5, 0.9, 1.0, '#aab4cc', { b: 0.07 });
      g.box(0, 0.9, 0, 1.2, 0.12, 0.8, '#8894b4', { b: 0.03 });
      g.cyl(0.3 * s, 0.9, 0, 0.05, 0.03, 2.8, '#8894b4', { seg: 6 });
      for (let i = 0; i < 3; i++) g.box(0.3 * s, 2.2 + i * 0.45, 0, 1.0 - i * 0.24, 0.05, 0.05, '#c6d0e4', { b: 0 });
      g.mat(2, 0, 0);
      g.ball(0.3 * s, 3.78, 0, 0.11, '#ff3b3b', { seg: 6 });
      g.mat(0, 0, 0);
      g.pop();
    }
    const m = new T.Mesh(g.build(), C.arenaMat || (C.arenaMat = K.material(C.env, { key: 'arena' })));
    m.castShadow = m.receiveShadow = true;
    grp.add(m);
    const map = K.tex(K.canvas(1024, 1024, (c) => {
      c.translate(512, 512);
      const q = c.createRadialGradient(0, 0, 10, 0, 0, 512);
      q.addColorStop(0, '#5b6794');
      q.addColorStop(1, '#434d74');
      c.fillStyle = q;
      c.fillRect(-512, -512, 1024, 1024);
      c.strokeStyle = 'rgba(255,255,255,0.07)';
      c.lineWidth = 3;
      for (let i = -8; i <= 8; i++) {
        c.beginPath();
        c.moveTo(i * 64, -512);
        c.lineTo(i * 64, 512);
        c.moveTo(-512, i * 64);
        c.lineTo(512, i * 64);
        c.stroke();
      }
      ring(c, 478, 12, '#ffffff');
      ring(c, 236, 20, '#ffd23f');
      c.fillStyle = '#ffd23f';
      c.fillRect(-132, -128, 264, 74);
      c.fillRect(-38, -128, 76, 262);
      for (let i = 0; i < 24; i++) {
        c.save();
        c.rotate((i / 24) * 6.283);
        c.fillStyle = i % 2 ? '#ffd23f' : '#2b3252';
        c.fillRect(-52, -512, 104, 22);
        c.restore();
      }
    }));
    const top = new T.Mesh(new T.CircleGeometry(R, 56).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map, roughness: 0.6 }));
    top.position.y = -0.01;
    top.receiveShadow = true;
    grp.add(top);
    grp.position.set(P.x, P.y, P.z);
    grp.rotation.y = P.rot;
    return grp;
  }

  // az aréna-sziget pályái (arenas3.js) ezekből az elemekből épülnek
  G.ARENAS = ARENAS;
  G.arenaKit = { base, floor, cone, crowd, poly, ring };
  G.arenaBase = base;
  G.arenaFloor = floor;
  G.arenaCone = cone;

  // egyszerre csak egy külön aréna marad a memóriában
  let cur = null, curKey = '';
  function arena(key) {
    if (CITY[key]) {
      const C = G.city(), P = CITY[key];
      if (key === 'beach' && !C.beachSet) {
        C.beachSet = beachDecor(C);
        C.scene.add(C.beachSet);
      }
      if (C.beachSet) C.beachSet.visible = key === 'beach';
      if (key === 'tower' && !C.roofSet) {
        C.roofSet = roofDecor(C);
        C.scene.add(C.roofSet);
      }
      if (C.roofSet) C.roofSet.visible = key === 'tower';
      const A = {
        city: C, scene: C.scene, env: C.env, camera: C.camera, vfx: C.vfx, ox: P.x, oz: P.z, y: P.y || 0, rot: P.rot, post: Object.assign({}, C.post), onTier: (q) => C.onTier(q), t: 0,
        tick(dt, o) {
          C.look.x = this.ox;
          C.look.z = this.oz;
          C.tick(dt, Object.assign({ shadowExt: 13 }, o));
          // a nap mindig a néző felől süssön, bárhogy fordul a színpad
          if (P.rot && C.sunDir !== this.sd) {
            const d = this.sd = C.sunDir, co = Math.cos(P.rot), si = Math.sin(P.rot), x = d.x, z = d.z;
            d.x = x * co + z * si;
            d.z = -x * si + z * co;
          }
          C.scene.fog.near = P.fog ? P.fog[0] : 30;
          C.scene.fog.far = P.fog ? P.fog[1] : 120;
          if (P.y) {
            C.sun.target.position.y = P.y;
            C.sun.position.y += P.y;
          }
          for (const m of C.cars) m.visible = false;
          for (const m of C.actors.values()) m.root.visible = false;
          if (C.items) for (const m of C.items.values()) m.visible = false;
          for (const m of C.gulls) m.g.visible = false;
          if (P.rot || P.y) C.env.uHole.value.w = 0;
          else C.env.uHole.value.set(P.x, 13, P.z - 1.6, 2);
          Object.assign(this.post, C.post, { tilt: 0.5, tiltC: 0.42, tiltR: 0.3, vig: 0.34 });
        },
      };
      return A;
    }
    const k = ARENAS[key] ? key : 'dome';
    if (cur && curKey === k) {
      cur.vfx.clear();
      return cur;
    }
    if (cur) G.disposeScene(cur.scene);
    cur = ARENAS[k]();
    curKey = k;
    return cur;
  }
  G.disposeScene = function (s) {
    s.traverse((o) => {
      if (o.geometry && !o.userData.keep) o.geometry.dispose();
      if (o.isLight && o.dispose) o.dispose(); // az árnyéktérkép is felszabadul
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of ms) {
        for (const k of ['map', 'emissiveMap']) if (m[k] && m[k].isCanvasTexture && m[k] !== K.glowTexture()) m[k].dispose();
        m.dispose();
      }
    });
  };
  G.arena = arena;
  // a városi színpad visszaállítása sétához
  G.leaveCity = function (C) {
    if (!C) return;
    if (C.beachSet) C.beachSet.visible = false;
    if (C.roofSet) C.roofSet.visible = false;
    C.day = null;
    C.env.uHole.value.w = 0;
    C.sun.target.position.y = 0;
    C.scene.fog.near = 30;
    C.scene.fog.far = 120;
    C.camera.clearViewOffset();
    C.camera.near = 0.5;
    C.camera.updateProjectionMatrix();
  };
  G.CITY_ARENA = CITY;

  // ======================= LÖVEDÉKEK =======================
  const PROJ = {
    bird: (g, c) => g.prism([[-0.5, 0.12], [-0.18, 0.06], [0, 0.17], [0.18, 0.06], [0.5, 0.12], [0.3, -0.06], [0.12, -0.05], [0, -0.15], [-0.12, -0.05], [-0.3, -0.06]], -0.04, 0.04, c),
    shuriken: (g, c) => {
      const p = [];
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4, r = i % 2 ? 0.1 : 0.32;
        p.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      g.prism(p, -0.03, 0.03, c);
    },
    arrow: (g, c) => {
      g.push(-0.4, 0, 0, 0, 1, 0, -Math.PI / 2);
      g.cyl(0, 0, 0, 0.03, 0.03, 0.75, '#b98a5a', { seg: 6 });
      g.cyl(0, 0.75, 0, 0.09, 0, 0.2, c, { seg: 6, cap: false });
      g.box(0, 0, 0, 0.2, 0.2, 0.02, '#ff4f5e', { b: 0 });
      g.pop();
    },
    rock: (g) => g.ball(0, 0, 0, 0.32, '#8d8f9c', { seg: 7, rows: 5, jitter: 0.4, grad: 0.3 }),
    brick: (g) => g.box(0, -0.13, 0, 0.6, 0.26, 0.3, '#c8553d', { b: 0.03 }),
    box: (g) => {
      g.box(0, -0.25, 0, 0.5, 0.5, 0.5, '#c8a165', { b: 0.03 });
      g.box(0, -0.26, 0, 0.12, 0.52, 0.52, '#e8d0a0', { b: 0 });
    },
    stamp: (g, c) => {
      g.box(0, -0.2, 0, 0.5, 0.18, 0.4, c, { b: 0.03 });
      g.cyl(0, -0.02, 0, 0.08, 0.13, 0.35, '#8a5a35', { seg: 8 });
    },
    banana: (g) => {
      for (let i = 0; i < 7; i++) {
        const a = -0.9 + (i / 6) * 1.8;
        g.ball(Math.sin(a) * 0.34, -Math.cos(a) * 0.34 + 0.25, 0, 0.1 - Math.abs(i - 3) * 0.014, i === 0 || i === 6 ? '#7a5a20' : '#ffd93b', { seg: 7 });
      }
    },
    rocket: (g, c) => {
      g.push(-0.35, 0, 0, 0, 1, 0, -Math.PI / 2);
      g.cyl(0, 0, 0, 0.13, 0.13, 0.5, '#f4f4fa', { seg: 10 });
      g.cyl(0, 0.5, 0, 0.13, 0.01, 0.24, c, { seg: 10, cap: false });
      for (let i = 0; i < 3; i++) {
        g.push(0, 0, 0, (i * 6.283) / 3);
        g.box(0.17, -0.02, 0, 0.16, 0.2, 0.03, c, { b: 0 });
        g.pop();
      }
      g.pop();
    },
    card: (g, c) => {
      g.box(0, -0.28, 0, 0.4, 0.56, 0.03, '#ffffff', { b: 0.01 });
      g.box(0, -0.14, 0, 0.18, 0.26, 0.05, c, { b: 0 });
    },
    rabbit: (g) => {
      g.ball(0, 0, 0, 0.22, '#ffffff', { seg: 8 });
      g.ball(0.16, 0.18, 0, 0.16, '#ffffff', { seg: 8 });
      for (const s of [-1, 1]) g.ball(0.12, 0.42, s * 0.07, 0.06, '#ffc8dc', { seg: 6, sy: 2.6 });
    },
    pie: (g) => {
      g.cyl(0, -0.08, 0, 0.24, 0.34, 0.14, '#d89a50', { seg: 14 });
      g.ball(0, 0.05, 0, 0.27, '#fff6ea', { seg: 10, sy: 0.5 });
      g.ball(0, 0.2, 0, 0.07, '#e23b3b', { seg: 6 });
    },
    tape: (g, c) => {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 6.283;
        g.push(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0, 0, 1, 0, a);
        g.box(0, -0.07, 0, 0.1, 0.14, 0.2, c, { b: 0 });
        g.pop();
      }
    },
    peanut: (g) => {
      for (const s of [-1, 1]) g.ball(s * 0.13, 0, 0, 0.16, '#d9a45a', { seg: 8 });
    },
    fish: (g, c) => {
      g.ball(0, 0, 0, 0.2, c, { seg: 9, sx: 1.7, sz: 0.6 });
      g.prism([[-0.28, 0], [-0.56, 0.2], [-0.56, -0.2]], -0.03, 0.03, c);
      g.ball(0.2, 0.05, 0.1, 0.04, '#111111', { seg: 5 });
    },
    moth: (g, c) => {
      for (const s of [-1, 1]) g.prism([[0, 0], [s * 0.42, 0.3], [s * 0.36, -0.06], [s * 0.2, -0.28]], -0.015, 0.015, c);
      g.ball(0, 0, 0, 0.08, '#5a4030', { seg: 6, sy: 2 });
    },
    pillow: (g) => g.box(0, -0.2, 0, 0.62, 0.4, 0.2, '#ffffff', { b: 0.09 }),
    bomb: (g) => {
      g.ball(0, 0, 0, 0.28, '#2a2838', { seg: 12 });
      g.cyl(0, 0.24, 0, 0.08, 0.08, 0.1, '#6a6880', { seg: 8 });
      g.mat(2, 0, 0);
      g.ball(0, 0.42, 0, 0.07, '#ffb030', { seg: 6 });
      g.mat(0, 0, 0);
    },
    coin: (g) => {
      g.push(0, 0, 0, 0, 1, Math.PI / 2);
      g.cyl(0, -0.03, 0, 0.24, 0.24, 0.06, '#ffc91f', { seg: 16 });
      g.pop();
    },
    heart: (g) => {
      const p = [];
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * 6.283;
        p.push([0.018 * 16 * Math.pow(Math.sin(a), 3), 0.018 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]);
      }
      g.mat(1.4, 0, 0);
      g.prism(p, -0.07, 0.07, '#ff5f8f');
      g.mat(0, 0, 0);
    },
    note: (g, c) => {
      g.mat(1.5, 0, 0);
      g.ball(-0.1, -0.2, 0, 0.12, c, { seg: 8, sx: 1.2 });
      g.box(0, -0.2, 0, 0.05, 0.55, 0.05, c, { b: 0 });
      g.box(0.1, 0.22, 0, 0.24, 0.12, 0.05, c, { b: 0 });
      g.mat(0, 0, 0);
    },
    lasso: (g, c) => PROJ.tape(g, c),
  };
  const SPIN = { bird: [0, 0, 22], shuriken: [0, 0, 26], rock: [6, 4, 8], brick: [3, 5, 10], box: [5, 6, 7], banana: [0, 0, 16], card: [0, 14, 0], pie: [0, 0, 9], tape: [0, 8, 8], peanut: [5, 9, 8], pillow: [6, 3, 6], bomb: [4, 0, 9], coin: [0, 20, 0], fish: [0, 0, 5], rabbit: [0, 0, 4], heart: [0, 5, 0], note: [0, 4, 0], stamp: [3, 3, 9], lasso: [0, 0, 14] };
  const LOB = new Set(['banana', 'pie', 'rock', 'brick', 'box', 'bomb', 'stamp', 'pillow', 'rabbit', 'peanut', 'coin']);
  // egy támadás-effekt hangulata: részecskeminta és színek
  const ELEM = {
    fire: { f: 'flame', cols: ['#ff5a1a', '#ffb030', '#ffe080'] }, bomb: { f: 'flame', cols: ['#ff5a1a', '#ffb030', '#ffe080'] }, rocket: { f: 'flame', cols: ['#ff5a1a', '#ffb030', '#ffe080'] },
    heart: { f: 'heart', cols: ['#ff5f8f', '#ffb0cc'] }, note: { f: 'note' }, star: { f: 'star4' }, bubble: { f: 'ring' }, blob: { f: 'drop' }, wave: { f: 'drop' }, coin: { f: 'star4', cols: ['#ffd23f'] }, leaf: { f: 'leaf' },
  };

  // ======================= HARC A SZÍNPADON =======================
  const SLOT = [[-2.5, 0.2], [-4.75, -1.55], [-6.3, -0.75]];
  const H = 1.98;

  class Fight {
    constructor(b) {
      this.b = b; // a harc-jelenet (battle.js)
      this.A = arena(b.bg);
      const A = this.A;
      this.stage = { scene: A.scene, camera: A.camera, post: A.post, onTier: A.onTier, update: (dt, rdt) => this.update(dt, rdt) };
      this.t = 0;
      this.f = new Map();
      this.root = new T.Group();
      A.scene.add(this.root);
      this.cam = { x: 0, y: 1.5, z: 0, yaw: -0.5, pitch: 0.12, dist: 9, k: 3 };
      this.punch = 0;
      this.dim = 0;
      this.proj = [];
      this.projMesh = {};
      this.mat = K.material(A.env, { key: 'proj' });
      this.kick = { x: 0, y: 0 };
      for (const side of b.c.sides) side.fighters.forEach((f) => this.add(f));
      this.stars = [0, 1].map(() => {
        const g = new K.Geo();
        g.mat(1.7, 0, 0);
        const p = [];
        for (let i = 0; i < 10; i++) p.push([Math.cos((i * Math.PI) / 5 + Math.PI / 2) * (i % 2 ? 0.07 : 0.16), Math.sin((i * Math.PI) / 5 + Math.PI / 2) * (i % 2 ? 0.07 : 0.16)]);
        g.prism(p, -0.03, 0.03, '#ffe066');
        const geo = g.build(), grp = new T.Group();
        for (let i = 0; i < 4; i++) grp.add(new T.Mesh(geo, this.mat));
        grp.visible = false;
        this.root.add(grp);
        return grp;
      });
      if (A.screens) this.screens();
      this.shots(0);
    }

    // helyi (aréna) → világkoordináta
    w(x, z) {
      const A = this.A, c = Math.cos(A.rot), s = Math.sin(A.rot);
      return [A.ox + x * c + z * s, A.oz - x * s + z * c];
    }
    floorY(x, z) {
      return this.A.y || (this.A.city ? this.A.city.standY(x, z) : 0);
    }

    add(f) {
      const s = this.slot(f);
      const boss = f.boss ? 1.14 : 1;
      const a = new G.Actor(f.id, { h: H * boss, env: this.A.env, paint: f.side === 0 ? TT.paintOf(f.id) : null, rim: 0.65, rimC: f.side === 0 ? '#bfe0ff' : '#ffc8d8' });
      this.root.add(a.root);
      a.heading = (f.side === 0 ? 1 : -1) * (Math.PI / 2 - 0.42) + this.A.rot;
      this.f.set(f, { a, x: s[0], y: 0, z: s[1], hop: 0, sx: s[0], sz: s[1], rot: 0, vis: 1, t: Math.random() * 3, hgt: H * boss * (f.fig.look && f.fig.look.scale || 1) });
    }
    slot(f) {
      const side = this.b.c.sides[f.side];
      const order = [side.active].concat(side.fighters.map((q, i) => i).filter((i) => i !== side.active));
      const k = order.indexOf(f.idx);
      const s = SLOT[k] || SLOT[2];
      // harcmódban az aktív figura elmozdulhat a helyéről
      const m = k === 0 && this.b.live && this.b.live(), q = m && m.off[f.side];
      return [(f.side === 0 ? s[0] : -s[0]) + (q ? q.x : 0), s[1] + (q ? q.z : 0), k];
    }
    chest(f, k) {
      const o = this.f.get(f);
      const [x, z] = this.w(o.px != null ? o.px : o.x, o.z);
      return { x, y: (o.gy || 0) + o.y + o.hgt * (k != null ? k : 0.52), z };
    }

    // a kivetítőkön a két harcoló képe
    screens() {
      const c = this.b.c;
      this.A.screens.forEach((m, s) => {
        const f = c.act(s);
        if (!f || m.userData.id === f.id + (f.alive ? '' : '!')) return;
        m.userData.id = f.id + (f.alive ? '' : '!');
        const cv = K.canvas(410, 250, (g, w, h) => {
          const q = g.createLinearGradient(0, 0, w, h);
          q.addColorStop(0, s ? '#ff4f6e' : '#2f8fff');
          q.addColorStop(1, s ? '#7a1040' : '#1a2a8c');
          g.fillStyle = q;
          g.fillRect(0, 0, w, h);
          g.globalAlpha = 0.2;
          g.drawImage(TT.D.halftone(), 0, 0, w, h);
          g.globalAlpha = 1;
          g.drawImage(TT.art.figureCanvas(f.id, 256, { pedestal: false }), s ? -20 : 150, -14, 290, 290);
          TT.D.text(g, f.fig.short, s ? w - 14 : 14, 36, { size: 34, align: s ? 'right' : 'left' });
          g.fillStyle = 'rgba(0,0,0,0.13)';
          for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 2);
        });
        if (m.material.map) m.material.map.dispose();
        m.material.map = K.tex(cv);
        m.material.needsUpdate = true;
      });
    }

    // ---------- Kamera ----------
    // a pillanatnyi helyzethez illő beállítás
    shots(dt) {
      const b = this.b, c = b.c, C = this.cam;
      const g = { x: 0, y: 1.42, z: 0, yaw: Math.sin(this.t * 0.23) * 0.05, pitch: 0.115, dist: 10.7, k: 4 };
      const st = b.state;
      const me = c.act(0), foe = c.act(1);
      if (st === 'intro') {
        g.dist = 6.6;
        g.x = 2.6;
        g.y = 0.75;
        g.yaw = -0.42 + Math.sin(this.t * 0.3) * 0.12;
        g.pitch = 0.07;
        g.k = 2;
      } else if (st === 'vs') {
        const p = U.clamp(b.t / (b.vsT || 1.7), 0, 1);
        if (p < 0.46) {
          g.x = -3.0;
          g.yaw = 0.62 - p * 0.5;
        } else {
          g.x = 3.0;
          g.yaw = -0.62 + (p - 0.46) * 0.5;
        }
        g.z = -0.4;
        g.y = 0.82;
        g.dist = 5.7;
        g.pitch = 0.05;
        g.k = 9;
      } else if (st === 'count') g.k = 3.4;
      else if (st === 'finish' || st === 'results') {
        const s = c.winner === 0 ? -1 : 1, won = c.winner === 0 || st === 'finish';
        void won;
        g.x = s * 3.5;
        g.z = -0.5;
        g.y = st === 'results' ? 0.78 : 1.62;
        g.dist = st === 'results' ? 7.8 : 7.2;
        g.yaw = s * -0.16 + Math.sin(this.t * 0.35) * 0.2;
        g.pitch = 0.09;
        g.k = 2.6;
        if (st === 'results') g.x = s * 3.3;
      } else {
        // harc: szuper közeli, kiütés, enyhe rátolás a támadóra
        const sc = b.superCine;
        const act = [me, foe].find((f) => f && f.action && f.alive);
        if (sc && sc.f.alive) {
          const s = sc.f.side === 0 ? -1 : 1, o = this.f.get(sc.f);
          g.x = o.x + s * -0.15;
          g.y = 1.12;
          g.dist = 4.5 - sc.t * 0.7;
          g.yaw = s * -0.62 + s * sc.t * 0.22;
          g.pitch = -0.02;
          g.k = 11;
        } else if (this.koF && this.koT < 0.9) {
          const o = this.f.get(this.koF);
          g.x = o.x * 0.75;
          g.y = 1.0;
          g.dist = 7.2;
          g.yaw = (o.x > 0 ? 1 : -1) * 0.24;
          g.k = 7;
        } else if (act) {
          const s = act.side === 0 ? -1 : 1, a = act.action;
          const k = act.side === 0 ? 1 : 0.55; // az ellenfél támadásánál a kamera nyugodtabb (blokkoláshoz)
          if (a.t < a.windup) {
            g.x = s * 0.55 * k;
            g.dist -= 1.0 * k;
            g.yaw += s * -0.06 * k;
          } else {
            g.x = -s * 0.5 * k;
            g.dist -= (a.isSuper ? 1.6 : 0.8) * k;
            g.yaw += s * 0.07 * k;
          }
          g.k = 5;
        }
        const md = b.live && b.live();
        if (md && md.cam && !(sc && sc.f.alive) && !(this.koF && this.koT < 0.9)) md.cam(g, act);
      }
      const e = dt ? 1 - Math.exp(-dt * g.k) : 1;
      for (const n of ['x', 'y', 'z', 'yaw', 'pitch', 'dist']) C[n] = U.lerp(C[n], g[n], e);
      // keskeny (tablet) képernyőn távolabbról, hogy mindkét figura beleférjen
      const asp = TT.VW / TT.VH;
      const wide = asp < 1.75 ? 1.75 / asp : 1;
      this.punch = Math.max(0, this.punch - dt * 5);
      const d = C.dist * wide - this.punch * 0.55;
      const sh = TT.shakeOffset();
      const cp = Math.cos(C.pitch), sp = Math.sin(C.pitch);
      const lx = C.x + Math.sin(C.yaw) * cp * d, lz = C.z + Math.cos(C.yaw) * cp * d, ly = C.y + sp * d;
      const [wx, wz] = this.w(lx, lz), [tx, tz] = this.w(C.x, C.z);
      const cam = this.A.camera, gy = this.A.y;
      cam.position.set(wx + sh.x * 0.008, Math.max(0.25, ly) + gy + sh.y * 0.008, wz);
      cam.lookAt(tx + sh.x * 0.004, C.y + gy, tz);
      cam.near = this.A.city ? Math.max(0.5, d * 0.52) : 0.4;
      cam.far = 420;
      cam.fov = 34;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
    }

    // ---------- Képkocka ----------
    update(dt, rdt) {
      const b = this.b, c = b.c, A = this.A;
      const sp = b.state === 'fight' || b.state === 'finish' ? b.speed || 1 : 1;
      dt *= sp;
      this.t += dt;
      const wx = TT.weatherNow(), xmas = !!(TT.activeEvent && TT.activeEvent() && TT.activeEvent().id === 'xmas');
      A.tick(dt, { dark: b.dark || 0, storm: wx === 'storm' ? 1 : wx === 'rain' ? 0.55 : 0, rain: wx !== 'clear' && !xmas, snow: xmas });
      if (A.cheer) A.cheer.value = U.approach(A.cheer.value, b.state === 'finish' || b.state === 'results' ? 1 : this.hype > 0 ? 0.75 : 0.15, dt * 2.5);
      this.hype = Math.max(0, (this.hype || 0) - dt);
      if (this.koF) this.koT += rdt;
      if (this.koT > 2) this.koF = null;
      if (A.ambient && Math.random() < dt * A.ambient.n) {
        const m = A.ambient;
        A.vfx.emit({ x: (Math.random() - 0.5) * 15, y: 0.2 + Math.random() * 4, z: -4 + Math.random() * 6, f: m.f, colors: m.colors, up: m.up || 0.25, speed: 0.15, life: 3, size: 0.09, size1: 0.04, sway: 0.4 });
      }
      for (const side of c.sides) side.fighters.forEach((f, i) => this.step(f, i === side.active, dt));
      this.extras(dt);
      this.shots(rdt);
      this.shotsFired(dt);
      // szuper alatt elsötétül a világ
      this.dim = U.approach(this.dim, b.superCine ? 1 : 0, rdt * 5);
      this.baseExpo = A.city ? A.city.post.expo : 1;
      A.post.expo = this.baseExpo * (1 - this.dim * 0.42);
      A.post.vig = 0.34 + this.dim * 0.3;
      A.post.ca = this.dim * 0.35;
      A.vfx.update(dt, A.camera);
      if (A.screens && b.state !== 'results') this.screens();
      // a 2D réteg (sebzésszámok, jelzések) a vetített helyekhez igazodik
      for (const [f, o] of this.f) {
        const [x, z] = this.w(o.px, o.pz);
        const p = G.project(x, (o.gy || 0), z, A.camera);
        f.x = f.tx = p.x;
        f.y = f.ty = p.y;
        f.s = f.ts = (p.s * o.hgt) / 104;
      }
    }

    step(f, active, dt) {
      const b = this.b, c = b.c, o = this.f.get(f), a3 = o.a, V = this.A.vfx;
      const s = f.side === 0 ? 1 : -1;
      const [tx, tz, k] = this.slot(f);
      // helycsere: íves ugrás az új helyre
      if (o.slot == null) o.slot = k;
      if (o.slot !== k) {
        o.slot = k;
        o.mv = 0;
        o.fx = o.x;
        o.fz = o.z;
        o.mvD = active ? 0.34 : 0.42;
      }
      let y = 0;
      if (o.mv != null) {
        o.mv += dt / o.mvD;
        const e = U.clamp(o.mv, 0, 1), q = U.ease.inOutQuad(e);
        o.x = U.lerp(o.fx, tx, q);
        o.z = U.lerp(o.fz, tz, q);
        y = Math.sin(e * Math.PI) * (active ? 1.25 : 0.7);
        if (o.mv >= 1) {
          o.mv = null;
          if (active) this.land(f, tx, tz);
        }
      } else {
        o.x = tx;
        o.z = tz;
      }
      let x = o.x, z = o.z, tilt = 0, lean = 0, sq = 1, alpha = 1;
      let head = s * (Math.PI / 2 - (active ? 0.42 : 0.62));
      let anim = { name: 'idle' };
      const a = f.action;
      const over = b.state === 'finish' || b.state === 'results';
      if (f.cameo && f.alive) {
        // kombó: a társ előreugrik a támadó mellé
        const m = f.cameo, e = U.ease.outCubic(U.clamp(m.t / 0.35, 0, 1)) * (1 - U.clamp((m.t - m.dur + 0.3) / 0.3, 0, 1));
        x = U.lerp(x, s * -3.6, e);
        z = U.lerp(z, 1.0, e);
        y = Math.sin(U.clamp(m.t / 0.35, 0, 1) * Math.PI) * 1.0;
        anim = m.t > 0.3 ? { name: 'ability', slot: 'super', p: U.clamp((m.t - 0.3) / Math.max(0.1, m.dur - 0.5), 0, 1) } : { name: 'cheer' };
        if (Math.random() < dt * 20) V.emit(Object.assign({ f: 'star4', color: '#ffd23f', up: 1.4, life: 0.5, size: 0.3, r: 0.5, ry: 1.4 }, this.at(x, 0.9, z)));
      } else if (!f.alive) {
        anim = { name: 'ko', t: f.koT };
        const e = U.clamp(f.koT / 0.55, 0, 1);
        x -= s * U.ease.outCubic(e) * (active ? 0.9 : 0);
        y = active ? Math.sin(e * Math.PI) * 0.75 : 0;
        lean = -U.ease.outQuad(e) * 0.35;
        alpha = active ? 1 - U.clamp((f.koT - 0.9) / 0.5, 0, 1) * 0.55 : 0.45;
        if (active && !o.fell && f.koT > 0.5) {
          o.fell = true;
          this.land(f, x, z, true);
        }
      } else if (a) {
        const m = a.move, opp = c.opp(f.side), oo = opp && this.f.get(opp);
        anim = { name: 'ability', slot: a.isSuper ? 'super' : a.slot, p: a.t / Math.max(0.01, a.end) };
        if (a.t < a.windup) {
          const w = a.t / a.windup;
          lean = -0.1 * Math.sin(w * Math.PI * 0.5);
          x -= s * 0.22 * w;
          if (a.isSuper || m.charged) {
            if (Math.random() < dt * 40) {
              const an = Math.random() * 6.28, r = 1.5;
              const p = this.at(x + Math.cos(an) * r, 0.2 + Math.random() * 1.6, z + Math.sin(an) * r * 0.6), q = this.at(x, 1.0, z);
              V.emit(Object.assign(p, { f: 'spark', color: m.color, vx: (q.x - p.x) * 2.6, vy: (q.y - p.y) * 2.6, vz: (q.z - p.z) * 2.6, life: 0.36, size: 0.22, stretch: 0.3 }));
            }
          }
        } else {
          if (a.melee && oo) {
            const last = a.hits[a.hits.length - 1];
            let q;
            if (a.t < a.windup + 0.12) q = (a.t - a.windup) / 0.12;
            else if (a.t < last + 0.06) q = 1;
            else q = 1 - (a.t - last - 0.06) / Math.max(0.01, a.end - last - 0.06);
            q = U.clamp(q, 0, 1);
            const gap = Math.abs(oo.x - o.x) - 1.15;
            x += s * (gap * U.ease.outCubic(q) + 0.22 * (1 - q));
            y += Math.sin(q * Math.PI) * 0.28;
            lean = 0.22 * Math.sin(Math.min(1, q) * Math.PI * 0.6);
            if (a.t < a.windup + 0.14) V.emit(Object.assign(this.at(x - s * 0.5, 0.8, z), { n: 2, ry: 1.3, f: 'spark', color: '#ffffff', vx: this.dx(-s) * 5, life: 0.22, size: 0.16, stretch: 0.5, a: 0.8 }));
          }
          if (m.kind === 'slam') {
            const q = U.clamp((a.t - a.windup) / 0.2, 0, 1);
            y += Math.sin(q * Math.PI) * 1.5;
            x += s * Math.sin(q * Math.PI * 0.5) * 0.7 * (1 - U.clamp((a.t - a.windup - 0.3) / 0.2, 0, 1));
            if (q >= 1 && !a._quake3) {
              a._quake3 = true;
              this.quake(f, x, z, m, opp);
            }
          }
          if (m.kind === 'beam') x -= s * 0.12;
        }
      } else if (f.pose) anim = f.pose;
      else if (f.stun > 0) anim = { name: 'stun' };
      else if (f.hurtT > 0) anim = { name: 'hurt', t: 0.28 - f.hurtT };
      else if (over) {
        anim = { name: c.winner === f.side ? 'cheer' : 'stun' };
        if (c.winner === f.side) {
          head = Math.sin(this.t * 0.8 + f.idx) * 0.25 + this.cam.yaw * 0.6;
          y += Math.abs(Math.sin(this.t * 5 + f.idx * 1.3)) * 0.16;
        }
      } else if (active && f.enterT != null && f.enterT < 0.9) anim = { name: 'enter', t: f.enterT };
      const md = active && b.live && b.live();
      if (md && f.alive) {
        y += md.off[f.side].y || 0;
        if (f.headTo != null) head = f.headTo;
      }
      if (f.kbT > 0 && f.alive && !a) {
        const q = 1 - f.kbT / 0.3;
        const push = q < 0.25 ? U.ease.outCubic(q / 0.25) : 1 - U.ease.inOutQuad((q - 0.25) / 0.75);
        x -= s * (f.kbA / 30) * 0.62 * push;
        lean -= 0.24 * push * (f.kbA / 30);
        sq = 1 - 0.1 * push;
      }
      if (f.blocking) {
        lean -= 0.05;
        sq = 0.96;
      }
      // egymásra váltás folyamatossága: ha most ért véget egy mozdulat, simán tér vissza
      o.px = o.px == null ? x : U.lerp(o.px, x, 1 - Math.exp(-dt * (a || !f.alive ? 60 : 22)));
      o.pz = z;
      o.y = y;
      const [wx, wz] = this.w(o.px, z);
      o.gy = this.floorY(wx, wz);
      a3.root.position.set(wx, o.gy, wz);
      if (a3.blob) a3.blob.scale.setScalar(0.52 * (o.hgt / H) * (1 - Math.min(0.6, y * 0.35)));
      const d = head + this.A.rot;
      let dh = d - a3.heading;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      a3.heading += dh * (1 - Math.exp(-dt * 12));
      a3.body.position.y = y;
      a3.body.rotation.z = -this.dx(s) * lean * 1 - tilt;
      a3.body.scale.set(1 + (1 - sq) * 0.8, sq, 1 + (1 - sq) * 0.8);
      const nm = anim.name + (anim.slot != null ? anim.slot : '');
      if (o.nm !== nm || anim.p != null || anim.t != null) {
        o.nm = nm;
        a3.setAnim(anim);
      }
      a3.flash = f.flashT > 0 ? 0.75 : 0;
      a3.alpha = alpha;
      a3.update(dt);
      this.status(f, o, active, dt);
    }
    dx(s) { return s * Math.cos(this.A.rot); }
    at(x, y, z) {
      const [wx, wz] = this.w(x, z);
      return { x: wx, y: y + this.floorY(wx, wz), z: wz };
    }

    // tartós állapotok: pajzs, blokk, égés, méreg, kábulat…
    status(f, o, active, dt) {
      const V = this.A.vfx, s = f.side === 0 ? 1 : -1;
      const p = this.chest(f, 0.5), on = f.alive && active;
      const keep = (key, want, make) => {
        if (want && !o[key]) o[key] = make();
        else if (!want && o[key]) {
          V.kill(o[key]);
          o[key] = null;
        }
        return o[key];
      };
      const sh = keep('sh', on && !!f.status.shield, () => V.spawn('shield', { color: '#7fd8ff', life: Infinity, a: 0.75 }));
      if (sh) {
        sh.m.position.set(p.x, p.y, p.z);
        sh.m.scale.set(0.98, 1.22, 0.98);
      }
      const bl = keep('bl', on && f.blocking, () => V.spawn('shield', { color: '#9be7ff', life: Infinity }));
      if (bl) {
        const perfect = f.blockT <= f.pw;
        bl.m.material.uniforms.color.value.set(perfect ? '#5dff7a' : '#6fb8ff');
        bl.m.material.uniforms.p.value = perfect ? 0.5 : 0.12;
        const q = 0.75 + 0.25 * U.ease.outBack(U.clamp(f.blockT / 0.12, 0, 1));
        bl.m.position.set(p.x + this.dx(s) * 0.25, p.y, p.z);
        bl.m.scale.set(1.0 * q, 1.2 * q, 1.0 * q);
      }
      const rage = keep('rage', on && f.phase2, () => V.spawn('aura', { color: '#ff2a2a', life: Infinity, a: 0.35 }));
      if (rage) {
        rage.m.position.set(p.x, o.gy, p.z);
        rage.m.scale.set(0.85, 2.3, 0.85);
      }
      const g = this.stars[f.side];
      if (active) {
        g.visible = on && f.stun > 0;
        if (g.visible) {
          g.position.set(p.x, o.gy + o.y + o.hgt * 1.04, p.z);
          g.children.forEach((m, i) => {
            const a = this.t * 4.6 + (i / 4) * 6.283;
            m.position.set(Math.cos(a) * 0.5, Math.sin(a * 2) * 0.05, Math.sin(a) * 0.5);
            m.rotation.y = a * 1.6;
          });
        }
      }
      if (!on) return;
      const em = (rate, q) => Math.random() < dt * rate && V.emit(Object.assign({ x: p.x, y: p.y - 0.1, z: p.z, r: 0.45, ry: 1.4, front: 0.3 }, q));
      const S = f.status;
      if (S.burn) em(22, { f: 'flame', colors: ['#ff5a1a', '#ffb030'], up: 1.5, life: 0.5, size: 0.42, size1: 0.05, rot: 0 });
      if (S.poison) em(12, { f: 'ring', color: '#7bff4a', up: 0.8, life: 0.8, size: 0.14, size1: 0.26 });
      if (S.slow) em(10, { f: 'flake', color: '#c8f0ff', up: -0.5, life: 0.9, size: 0.22, size1: 0.12, spin: 2 });
      if (S.atkUp) em(14, { f: 'spark', color: '#ff8c30', up: 2.8, life: 0.4, size: 0.2, stretch: 0.3 });
      if (S.defUp) em(6, { f: 'plus', color: '#7fb8ff', up: 0.7, life: 0.7, size: 0.18, rot: 0 });
      if (S.haste) em(12, { f: 'spark', color: '#fff27a', vx: this.dx(-s) * 2.5, life: 0.3, size: 0.18, stretch: 0.4 });
      if (S.regen) em(8, { f: 'plus', color: '#6dff8a', up: 1.0, life: 0.8, size: 0.2, rot: 0 });
      if (S.weak) em(7, { f: 'glow', color: '#a86bff', up: -0.8, life: 0.8, size: 0.22 });
      if (S.mark) em(5, { f: 'ring', color: '#ff4f4f', life: 0.5, size: 0.2, size1: 0.7 });
    }

    land(f, x, z, hard) {
      const p = this.at(x, 0.08, z);
      this.A.vfx.emit(Object.assign({}, p, { n: hard ? 14 : 9, f: 'smoke', add: false, color: '#e8e0f0', speed: hard ? 2.6 : 1.9, flat: true, up: 0.35, life: 0.55, size: 0.35, size1: 0.95, a: 0.55, drag: 3 }));
      if (!hard) this.A.vfx.wave(p.x, p.y, p.z, '#ffffff', 1.3, { a: 0.6 });
      if (hard) TT.shake(5, 0.2);
    }

    quake(f, x, z, m, opp) {
      const V = this.A.vfx, p = this.at(x, 0.05, z);
      TT.shake(11, 0.4);
      this.punch = 1;
      V.wave(p.x, p.y, p.z, m.color, 4.2, { life: 0.55 });
      V.wave(p.x, p.y, p.z, '#ffffff', 2.8, { life: 0.4, wait: 0.06 });
      V.emit(Object.assign({}, p, { n: 16, f: 'smoke', add: false, color: '#d8cfe0', speed: 4, flat: true, up: 0.6, life: 0.7, size: 0.5, size1: 1.4, a: 0.6, drag: 3 }));
      if (opp) {
        // a földből kitörő sziklák az ellenfél felé
        const q = this.chest(opp, 0);
        for (let i = 1; i <= 4; i++) {
          const k = i / 4, xx = U.lerp(p.x, q.x, k), zz = U.lerp(p.z, q.z, k);
          V.emit({ x: xx, y: this.A.y + 0.1, z: zz, n: 5, r: 0.3, wait: i * 0.02, f: 'shard', add: false, colors: ['#8d8f9c', '#6a6878', m.color], up: 4.5, speed: 1.8, grav: 13, life: 0.75, size: 0.3, size1: 0.18, spin: 8, floor: this.A.y + 0.08, hold: 0.7 });
        }
      }
    }

    // ---------- Események ----------
    event(type, d) {
      const V = this.A.vfx;
      switch (type) {
        case 'windup': {
          const o = this.f.get(d.f), p = this.at(o.x, 0.05, o.z), c = d.move.color || '#ffffff';
          if (d.a.isSuper) {
            this.hype = 2.5;
            V.rune(p.x, p.y, p.z, c, 1.9, d.a.windup + 0.5);
            V.spawn('aura', { x: p.x, y: p.y, z: p.z, color: c, life: d.a.windup + 0.25, fn: (e, k) => {
              const q = Math.min(1, k * 5) * (1 - U.clamp((k - 0.85) / 0.15, 0, 1));
              e.m.scale.set(1.15, 2.7 * q + 0.01, 1.15);
              e.alpha = q * 0.3;
            } });
            V.pillar(p.x, p.y, p.z - 0.5, c, 1.3, 9, { life: d.a.windup, a: 0.16 });
            V.emit(Object.assign({}, p, { n: 26, r: 1.2, f: 'spark', colors: [c, '#ffffff'], up: 4.5, life: 0.8, size: 0.26, stretch: 0.25, delay: 0.6 }));
          } else if (d.move.kind !== 'melee') V.rune(p.x, p.y, p.z, c, 0.95, d.a.windup + 0.25, { a: 0.7 });
          if (d.a.combo) V.wave(p.x, p.y, p.z, '#ffd23f', 3.6, { life: 0.7 });
          break;
        }
        case 'launch':
          this.launch(d.f, d.move, d.a, d.target);
          break;
        case 'hit':
          this.hit(d);
          break;
        case 'heal': {
          const p = this.chest(d.f, 0);
          V.pillar(p.x, p.y, p.z, '#5dff8a', 0.95, 3.6, { a: 0.6 });
          V.emit({ x: p.x, y: p.y + 0.3, z: p.z, n: 18, r: 0.7, f: 'plus', colors: ['#6dff8a', '#d8ffe0'], up: 1.8, life: 1, size: 0.28, size1: 0.12, rot: 0, delay: 0.4 });
          V.wave(p.x, p.y + 0.05, p.z, '#5dff8a', 1.7);
          break;
        }
        case 'status':
          if (d.s === 'shield' || d.src === 'self') {
            const p = this.chest(d.f, 0);
            V.wave(p.x, p.y + 0.05, p.z, TT.STATUS[d.s] ? TT.STATUS[d.s].color : '#ffffff', 1.6);
          }
          if (d.s === 'slow') {
            const p = this.chest(d.f);
            V.emit(Object.assign(p, { n: 12, f: 'flake', color: '#c8f0ff', speed: 2.2, life: 0.7, size: 0.34, size1: 0.1, spin: 3, drag: 2 }));
          }
          break;
        case 'thorns': {
          const p = this.chest(d.f);
          V.emit(Object.assign(p, { n: 8, f: 'shard', add: false, colors: ['#c8a165', '#8a6a3a'], speed: 3.5, grav: 7, life: 0.5, size: 0.2, spin: 7 }));
          break;
        }
        case 'dodge': {
          const p = this.chest(d.def);
          V.emit(Object.assign(p, { n: 10, ry: 1.4, f: 'spark', color: '#bff0ff', vx: this.dx(d.def.side ? 1 : -1) * 5, life: 0.3, size: 0.2, stretch: 0.4 }));
          break;
        }
        case 'ko': {
          const p = this.chest(d.f);
          this.koF = d.f;
          this.koT = 0;
          this.hype = 2;
          this.punch = 1;
          G.flash(0.55);
          G.punch(1.2);
          V.flashDisc(p.x, p.y, p.z, '#ffffff', 2.8, { life: 0.4 });
          V.wave(p.x, p.y, p.z, '#ffd23f', 3.4, { flat: false, face: true, life: 0.5 });
          V.wave(p.x, this.A.y + 0.06, p.z, '#ff6b35', 4.4, { life: 0.7 });
          V.emit(Object.assign({}, p, { n: 30, f: 'star', colors: ['#ffd23f', '#ff6b35', '#ffffff'], speed: 6, grav: 6, life: 1.1, size: 0.36, size1: 0.12, spin: 5, drag: 1.2 }));
          V.emit(Object.assign({}, p, { n: 24, f: 'spark', colors: ['#ffffff', '#ffe9a0'], speed: 9, life: 0.45, size: 0.24, stretch: 0.22, drag: 2.5 }));
          break;
        }
        case 'phase': {
          const p = this.chest(d.f, 0);
          this.hype = 2.5;
          G.flash(0.4, [1, 0.25, 0.2]);
          G.punch(1.3);
          V.pillar(p.x, p.y, p.z, '#ff2a2a', 1.7, 10, { life: 1.3 });
          V.rune(p.x, p.y + 0.05, p.z, '#ff3a2a', 2.6, 1.8);
          for (let i = 0; i < 3; i++) V.wave(p.x, p.y + 0.06, p.z, '#ff4f4f', 5, { life: 0.7, wait: i * 0.14 });
          V.emit({ x: p.x, y: p.y + 0.2, z: p.z, n: 34, r: 0.9, f: 'flame', colors: ['#ff2a1a', '#ff8a30'], up: 4, speed: 1.2, life: 0.9, size: 0.6, size1: 0.1, rot: 0, delay: 0.5 });
          break;
        }
        case 'item': {
          const p = this.chest(d.f), c = TT.ITEMS[d.item].color;
          V.wave(p.x, this.A.y + 0.06, p.z, c, 1.6);
          V.emit(Object.assign({}, p, { n: 16, f: 'star4', color: c, speed: 2.6, up: 0.8, life: 0.8, size: 0.34, drag: 2 }));
          if (d.target) this.krypto = { t: 0, to: d.target, dmg: d.dmg };
          break;
        }
        case 'superReady': {
          const p = this.chest(d.f, 0);
          V.wave(p.x, p.y + 0.05, p.z, '#ffd23f', 1.8);
          V.emit({ x: p.x, y: p.y + 0.2, z: p.z, n: 14, r: 0.7, f: 'star4', color: '#ffe066', up: 2.4, life: 0.8, size: 0.3, delay: 0.3 });
          break;
        }
        case 'swap': {
          const o = this.f.get(d.to), p = this.at(o.x, 0.6, o.z);
          V.emit(Object.assign(p, { n: 8, f: 'smoke', add: false, color: '#f0eaff', speed: 1.2, life: 0.4, size: 0.4, size1: 0.8, a: 0.5 }));
          const n = this.f.get(d.to);
          if (n.a.o.paint !== undefined) n.a.setPaint(d.to.side === 0 ? TT.paintOf(d.to.id) : null);
          break;
        }
        case 'end': {
          this.hype = 5;
          if (d.winner === 0) this.confetti = 3.2;
          break;
        }
        default:
      }
    }

    launch(f, move, a, target) {
      const V = this.A.vfx, s = f.side === 0 ? 1 : -1, c = move.color || '#ffffff', big = a.isSuper;
      const from = () => {
        const p = this.chest(f, 0.55);
        p.x += this.dx(s) * 0.55;
        return p;
      };
      const to = () => this.chest(target, 0.52);
      if (big) {
        G.flash(0.35);
        G.punch(1);
        this.punch = 1;
      }
      if (move.kind === 'shot' || (move.kind === 'multi' && !move.melee)) {
        for (let i = 0; i < (move.hits || 1); i++) this.proj.push({ fx: move.fx, c, from, to, t: -i * 0.11, dur: 0.3, big, jy: (Math.random() - 0.5) * 0.4, jz: (Math.random() - 0.5) * 0.5 });
        const p = from();
        V.flashDisc(p.x, p.y, p.z, c, big ? 1.3 : 0.7, { life: 0.18 });
      } else if (move.kind === 'beam') {
        const dur = a.hits[a.hits.length - 1] - a.windup + 0.24, w = big ? 1.5 : 0.62;
        if (move.fx === 'lightning') {
          for (let i = 0; i < (big ? 9 : 5); i++) V.bolt(from, () => {
            const q = to();
            q.y += (Math.random() - 0.5) * 0.5;
            return q;
          }, c, { wait: (i / (big ? 9 : 5)) * dur * 0.8, life: 0.2, w: big ? 0.11 : 0.07, amp: big ? 0.6 : 0.4, seg: 12 });
          V.beam(from, to, c, w * 0.5, dur, { a: 0.5 });
        } else {
          V.beam(from, to, c, w, dur);
          if (move.fx === 'sonic' || move.fx === 'wind') this.rings = { from, to, c, t: 0, dur, next: 0, big };
          if (move.fx === 'fire') this.flames = { from, to, t: 0, dur };
          if (move.fx === 'magic' || move.fx === 'hex') this.swirl = { from, to, c, t: 0, dur };
        }
        this.beamHit = { to, c, t: 0, dur, big };
        const p = from();
        V.flashDisc(p.x, p.y, p.z, c, big ? 2.2 : 1.1, { life: dur });
      } else if (move.kind === 'self') {
        const p = this.chest(f, 0);
        V.spawn('aura', { x: p.x, y: p.y, z: p.z, color: c, life: 0.9, fn: (e, k) => {
          e.m.scale.set(1.0, 2.4 * Math.min(1, k * 5), 1.0);
          e.alpha = (1 - k * k) * 0.5;
        } });
        V.wave(p.x, p.y + 0.05, p.z, c, 1.8);
        V.pillar(p.x, p.y, p.z, c, 0.95, 5, { a: 0.25 });
        V.emit({ x: p.x, y: p.y + 0.2, z: p.z, n: 16, r: 0.7, f: 'spark', color: c, up: 3.6, life: 0.7, size: 0.22, stretch: 0.25, delay: 0.3 });
      } else if (a.melee) {
        const p = this.chest(f, 0);
        V.emit({ x: p.x, y: this.A.y + 0.1, z: p.z, n: 7, f: 'smoke', add: false, color: '#ebe4f4', vx: this.dx(-s) * 1.6, speed: 0.8, up: 0.4, life: 0.45, size: 0.35, size1: 0.8, a: 0.5 });
      }
    }

    // lövedékek és folyamatos effektek léptetése
    shotsFired(dt) {
      const V = this.A.vfx;
      for (const p of this.proj) {
        p.t += dt;
        if (p.t < 0) continue;
        const k = U.clamp(p.t / p.dur, 0, 1);
        const A0 = p.a0 || (p.a0 = p.from()), B = p.to();
        const lob = LOB.has(p.fx) ? 1.0 : 0.16;
        const x = U.lerp(A0.x, B.x, k), y = U.lerp(A0.y, B.y + p.jy, k) + Math.sin(k * Math.PI) * lob, z = U.lerp(A0.z, B.z, k) + Math.sin(k * Math.PI) * p.jz;
        const S = p.big ? 1.6 : 1;
        if (!p.m) {
          if (PROJ[p.fx]) {
            const key = p.fx + p.c;
            let geo = this.projMesh[key];
            if (!geo) {
              const g = new K.Geo();
              PROJ[p.fx](g, p.c);
              geo = this.projMesh[key] = g.build();
            }
            p.m = new T.Mesh(geo, this.mat);
            p.m.castShadow = true;
            this.root.add(p.m);
          } else p.e = V.spawn('orb', { color: p.c, life: Infinity });
        }
        const dir = Math.sign(B.x - A0.x) || 1;
        if (p.m) {
          p.m.position.set(x, y, z);
          const sp = SPIN[p.fx] || [0, 0, 0];
          p.m.rotation.set(sp[0] * p.t, sp[1] * p.t + (dir < 0 && !sp[2] ? Math.PI : 0), -dir * sp[2] * p.t);
          p.m.scale.setScalar(S * 1.15);
        } else {
          p.e.m.position.set(x, y, z);
          const r = (p.fx === 'smoke' ? 0.26 : 0.2) * S;
          p.e.m.scale.set(r * 1.5, r, r);
        }
        // csóva
        const el = ELEM[p.fx];
        V.emit({ x, y, z, n: p.big ? 2 : 1, r: 0.08, f: p.fx === 'smoke' ? 'smoke' : el ? el.f : PROJ[p.fx] ? 'spark' : 'glow', add: p.fx !== 'smoke', colors: el && el.cols ? el.cols : [p.c, '#ffffff'], speed: 0.4, life: 0.32, size: (PROJ[p.fx] ? 0.16 : 0.34) * S, size1: 0.02 });
        if (k >= 1) p.done = true;
      }
      for (const p of this.proj) if (p.done) {
        if (p.m) this.root.remove(p.m);
        if (p.e) V.kill(p.e);
      }
      this.proj = this.proj.filter((p) => !p.done);
      const step = (key, fn) => {
        const q = this[key];
        if (!q) return;
        q.t += dt;
        if (q.t >= q.dur) this[key] = null;
        else fn(q);
      };
      step('rings', (q) => {
        q.next -= dt;
        if (q.next > 0) return;
        q.next = 0.05;
        const A0 = q.from(), B = q.to();
        V.spawn('wave', { color: q.c, life: 0.3, fn: (e, k) => {
          e.m.position.set(U.lerp(A0.x, B.x, k), U.lerp(A0.y, B.y, k), U.lerp(A0.z, B.z, k));
          e.m.rotation.set(0, Math.PI / 2, 0);
          e.m.scale.setScalar((q.big ? 1.0 : 0.5) * (0.4 + k * 0.8));
          e.m.material.uniforms.p.value = 0.4;
          e.alpha = 1 - k * 0.6;
        } });
      });
      step('flames', (q) => {
        const A0 = q.from(), B = q.to();
        for (let i = 0; i < 2; i++) V.emit({ x: A0.x, y: A0.y, z: A0.z, f: 'flame', colors: ELEM.fire.cols, vx: (B.x - A0.x) * 2.6, vz: (B.z - A0.z) * 2.6, vy: (Math.random() - 0.4) * 1.2, life: 0.4, size: 0.35, size1: 0.9 });
      });
      step('swirl', (q) => {
        const A0 = q.from(), B = q.to(), k = (this.t * 2.2) % 1, an = this.t * 22;
        for (const s of [0, Math.PI]) V.emit({ x: U.lerp(A0.x, B.x, k), y: U.lerp(A0.y, B.y, k) + Math.sin(an + s) * 0.36, z: U.lerp(A0.z, B.z, k) + Math.cos(an + s) * 0.36, f: 'glow', colors: [q.c, '#ffffff'], life: 0.3, size: 0.26 });
      });
      step('beamHit', (q) => {
        if (q.t < 0.06) return;
        const B = q.to();
        V.emit({ x: B.x, y: B.y, z: B.z, n: q.big ? 3 : 2, f: 'spark', colors: [q.c, '#ffffff'], speed: q.big ? 6 : 4.2, life: 0.3, size: 0.22, stretch: 0.25, drag: 2 });
        if (Math.random() < 0.3) V.flashDisc(B.x, B.y, B.z, q.c, q.big ? 1.7 : 0.9, { life: 0.12 });
      });
    }

    hit(d) {
      const { def, perfect, blocked, crit, move, a, dmg } = d;
      const V = this.A.vfx, p = this.chest(def, 0.52), c = move.color || '#ffffff';
      const s = def.side === 0 ? 1 : -1;
      const fr = { x: p.x + this.dx(s) * 0.4, y: p.y, z: p.z + 0.25 * Math.cos(this.A.rot) };
      if (perfect) {
        V.wave(fr.x, fr.y, fr.z, '#5dff7a', 1.9, { flat: false, face: true, life: 0.45 });
        V.wave(p.x, this.A.y + 0.06, p.z, '#5dff7a', 2.6);
        V.flashDisc(fr.x, fr.y, fr.z, '#c8ffd0', 1.7);
        V.emit(Object.assign({}, fr, { n: 18, f: 'star4', colors: ['#5dff7a', '#ffffff'], speed: 5, life: 0.6, size: 0.42, drag: 2.5 }));
        G.punch(0.6);
        this.hype = Math.max(this.hype || 0, 1.2);
        return;
      }
      if (blocked) {
        V.wave(fr.x, fr.y, fr.z, '#9be7ff', 1.0, { flat: false, face: true, life: 0.28 });
        V.emit(Object.assign({}, fr, { n: 9, f: 'spark', colors: ['#cfe6ff', '#ffffff'], speed: 4.5, life: 0.28, size: 0.2, stretch: 0.25, drag: 2 }));
        return;
      }
      const big = dmg > def.maxHp * 0.12 || crit || a.isSuper;
      const el = ELEM[move.fx] || {};
      const cols = el.cols || [c, '#ffffff', U.shade(c, 0.3)];
      this.punch = Math.max(this.punch, big ? 1 : 0.45);
      if (big) {
        G.punch(crit ? 1.1 : 0.7);
        this.hype = Math.max(this.hype || 0, 1);
      }
      V.flashDisc(fr.x, fr.y, fr.z, crit ? '#ffe066' : c, big ? 2.0 : 1.15, { life: big ? 0.28 : 0.2 });
      V.wave(fr.x, fr.y, fr.z, c, big ? 2.1 : 1.2, { flat: false, face: true, life: big ? 0.4 : 0.28 });
      V.emit(Object.assign({}, fr, { n: big ? 20 : 11, f: 'spark', colors: cols, speed: big ? 8.5 : 6, life: 0.36, size: big ? 0.3 : 0.22, stretch: 0.22, drag: 2.5 }));
      if (crit) V.emit(Object.assign({}, fr, { n: 9, f: 'star', color: '#ffd23f', speed: 5, grav: 5, life: 0.8, size: 0.36, spin: 5 }));
      const F = move.fx;
      if (F === 'fire' || F === 'bomb' || F === 'rocket') {
        V.emit(Object.assign({}, fr, { n: big ? 18 : 12, r: 0.3, f: 'flame', colors: cols, speed: 2.6, up: 1.4, life: 0.55, size: 0.75, size1: 0.1, drag: 2 }));
        V.emit(Object.assign({}, fr, { n: 9, f: 'smoke', add: false, color: '#4a4456', speed: 1.4, up: 1.3, life: 1.1, size: 0.6, size1: 1.7, a: 0.6, wait: 0.06 }));
        V.wave(p.x, this.A.y + 0.06, p.z, '#ff8a30', 2.8);
      } else if (['rock', 'brick', 'box', 'stamp'].includes(F)) {
        V.emit(Object.assign({}, fr, { n: 12, f: 'shard', add: false, colors: ['#8d8f9c', '#c8a165', '#6a6878'], speed: 4.6, up: 2.2, grav: 12, life: 0.8, size: 0.26, size1: 0.16, spin: 9, floor: this.A.y + 0.08, hold: 0.7 }));
        V.emit({ x: p.x, y: this.A.y + 0.15, z: p.z, n: 8, f: 'smoke', add: false, color: '#d8cfe0', speed: 2.2, flat: true, up: 0.4, life: 0.6, size: 0.4, size1: 1.1, a: 0.55 });
      } else if (F === 'lightning') {
        for (let i = 0; i < 4; i++) {
          const an = Math.random() * 6.28;
          V.bolt(p, { x: p.x + Math.cos(an) * 1.3, y: p.y + Math.sin(an) * 1.1, z: p.z + (Math.random() - 0.5) }, c, { life: 0.22, w: 0.045, amp: 0.22, seg: 6, wait: i * 0.03 });
        }
      } else if (F === 'slash' || F === 'claw' || F === 'staff' || F === 'kick') {
        const n = F === 'claw' ? 3 : big ? 2 : 1;
        for (let i = 0; i < n; i++) V.slash(fr.x, fr.y + (F === 'claw' ? (i - 1) * 0.24 : 0), fr.z, c, big ? 1.6 : 1.2, { ang: (Math.random() - 0.5) * 0.9 + (F === 'claw' ? -0.5 : i * 1.4), flip: s > 0, wait: i * 0.04 });
      } else if (F === 'magic' || F === 'hex' || F === 'orb' || F === 'smoke') {
        V.spawn('rune', { x: fr.x, y: fr.y, z: fr.z, color: c, life: 0.45, face: true, fn: (e, k) => {
          e.m.quaternion.copy(this.A.camera.quaternion);
          e.m.scale.setScalar(0.5 + U.ease.outCubic(k) * (big ? 1.3 : 0.8));
          e.alpha = 1 - k;
        } });
        V.emit(Object.assign({}, fr, { n: 12, f: 'glow', colors: cols, speed: 2.6, life: 0.6, size: 0.36, size1: 0.02, drag: 2.2 }));
      } else if (F === 'sonic' || F === 'wind') {
        for (let i = 0; i < 3; i++) V.wave(fr.x, fr.y, fr.z, i % 2 ? '#ffffff' : c, 1.5 + i * 0.5, { flat: false, face: true, life: 0.35, wait: i * 0.06 });
      } else if (el.f) {
        V.emit(Object.assign({}, fr, { n: 14, f: el.f, colors: cols, speed: 3.4, up: 0.8, grav: el.f === 'drop' ? 9 : 0, life: 0.75, size: 0.32, size1: 0.12, drag: 1.6, spin: 2 }));
      } else {
        // ütés: becsapódás-csillag
        V.emit(Object.assign({}, fr, { n: 1, f: 'star4', color: '#ffffff', life: 0.22, size: big ? 2.6 : 1.7, size1: 0.6, rot: Math.random() }));
      }
      if (a.isSuper && d.last) {
        G.flash(0.75);
        G.punch(1.6);
        V.wave(p.x, this.A.y + 0.06, p.z, c, 6, { life: 0.8 });
        V.wave(p.x, this.A.y + 0.07, p.z, '#ffffff', 4.2, { life: 0.6, wait: 0.05 });
        V.pillar(p.x, this.A.y + 0, p.z, c, 1.7, 9, { life: 0.9 });
        V.emit(Object.assign({}, p, { n: 34, f: 'spark', colors: cols, speed: 11, life: 0.6, size: 0.34, stretch: 0.2, drag: 2.2 }));
        V.emit({ x: p.x, y: this.A.y + 0.2, z: p.z, n: 14, f: 'smoke', add: false, color: '#cfc4dc', speed: 4, flat: true, up: 0.7, life: 0.9, size: 0.6, size1: 1.8, a: 0.6, drag: 2.5 });
      }
    }

    // Krypto, lámpás, kiskedvenc, konfetti
    extras(dt) {
      const b = this.b, c = b.c, V = this.A.vfx;
      if (this.krypto) {
        const k = this.krypto;
        k.t += dt;
        if (!k.a) {
          k.a = new G.Actor('acc_krypto', { h: 1.05, env: this.A.env });
          this.root.add(k.a.root);
        }
        const o = this.f.get(k.to), s = k.to.side === 1 ? 1 : -1;
        const x0 = s * -1.6, x1 = o.x - s * 1.05;
        let x = x1, y = 0, al = 1;
        if (k.t < 0.28) {
          const p = U.ease.outCubic(k.t / 0.28);
          x = U.lerp(x0, x1, p);
          y = Math.sin(p * Math.PI) * 0.9;
        } else if (k.t > 0.9) {
          const p = (k.t - 0.9) / 0.5;
          x = U.lerp(x1, x0 - s * 1.5, U.ease.inOutQuad(p));
          y = Math.sin(p * Math.PI) * 0.6;
          al = 1 - p;
        }
        const w = this.at(x, 0, 0.5);
        k.a.root.position.set(w.x, w.y, w.z);
        k.a.body.position.y = y;
        k.a.heading = (k.t > 0.9 ? -s : s) * 1.2 + this.A.rot;
        k.a.setAnim(k.t > 0.24 && k.t < 0.9 ? { name: 'ability', slot: 0, p: (k.t - 0.24) / 0.66 } : { name: 'idle' });
        k.a.alpha = al;
        k.a.update(dt);
        if (k.t > 1.4) {
          k.a.dispose();
          this.krypto = null;
        }
      }
      if (b.lantern && !this.lan) {
        this.lan = new G.Actor('acc_lantern', { h: 0.7, env: this.A.env, noBlob: true });
        this.root.add(this.lan.root);
      }
      if (this.lan) {
        this.lan.root.visible = !!b.lantern;
        if (b.lantern) {
          const o = this.f.get(b.lantern.f), s = b.lantern.f.side === 0 ? 1 : -1, k = U.ease.outBack(U.clamp(b.lantern.t / 0.4, 0, 1));
          const w = this.at(o.x - s * 0.95, 1.55 + Math.sin(this.t * 2.5) * 0.1, o.z + 0.2);
          this.lan.root.position.set(w.x, w.y, w.z);
          this.lan.root.scale.setScalar(Math.max(0.01, k));
          this.lan.heading = this.t * 1.2;
          this.lan.setAnim({ name: 'enter', t: Math.min(b.lantern.t, 0.2) });
          this.lan.update(dt);
          if (Math.random() < dt * 14) V.emit({ x: w.x, y: w.y + 0.35, z: w.z, r: 0.2, f: 'glow', color: '#3dff8a', up: 0.6, life: 0.6, size: 0.24 });
        }
      }
      const key = TT.petOf && TT.petOf(TT.save), pet = key && TT.PETS[key];
      if (pet && TT.art.has3d(pet.id)) {
        if (!this.pet) {
          this.pet = new G.Actor(pet.id, { h: 0.85, env: this.A.env });
          this.root.add(this.pet.root);
        }
        const won = (b.state === 'finish' || b.state === 'results') && c.winner === 0;
        const w = this.at(-4.1, 0, 0.55);
        this.pet.root.position.set(w.x, w.y, w.z);
        this.pet.body.position.y = won ? Math.abs(Math.sin(this.t * 7)) * 0.4 : Math.abs(Math.sin(this.t * 1.6)) * 0.03;
        this.pet.heading = (won ? this.t * 5 : 0.9) + this.A.rot;
        this.pet.update(dt);
      }
      if (this.confetti > 0) {
        this.confetti -= dt;
        for (let i = 0; i < 2; i++) {
          const w = this.at((Math.random() - 0.5) * 9 - 2, 5.2, (Math.random() - 0.5) * 4);
          V.emit(Object.assign(w, { f: Math.random() < 0.2 ? 'star' : 'square', add: false, colors: ['#ffd23f', '#ff4f6e', '#3fa7ff', '#7bd65b', '#c06bff', '#ffffff'], up: -1, speed: 0.6, grav: 1.1, drag: 0.6, life: 3.4, size: 0.17, size1: 0.17, spin: 9, sway: 1.2, asp: 0.6, hold: 0.8, floor: this.A.y + 0.05 }));
        }
      }
    }

    dispose() {
      for (const o of this.f.values()) o.a.dispose();
      for (const k of ['krypto']) if (this[k] && this[k].a) this[k].a.dispose();
      if (this.lan) this.lan.dispose();
      if (this.pet) this.pet.dispose();
      for (const g of Object.values(this.projMesh)) g.dispose();
      this.mat.dispose();
      this.A.scene.remove(this.root);
      this.A.vfx.clear();
      this.A.vfx.update(0.001, this.A.camera);
      this.A.camera.near = 0.5;
      G.leaveCity(this.A.city);
      this.A.camera.near = 0.5;
      const C = this.A.city;
      if (C) {
        C.day = null;
        C.env.uHole.value.w = 0;
        C.sun.target.position.y = 0;
        C.scene.fog.near = 30;
        C.scene.fog.far = 120;
      }
      this.A.camera.updateProjectionMatrix();
    }
  }

  G.Fight = Fight;
})(window.TT);
