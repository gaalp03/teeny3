'use strict';
// Az Aréna-sziget öt pályája: Kalózhajó, Cukorkaország, Dínó-dzsungel, Holdbázis, Neon Játékterem.
(function (TT) {
  const T = window.THREE;
  if (!T || !TT.g3 || !TT.g3.ARENAS) return;
  const G = TT.g3, U = TT.U, K = G.kit, { base, floor, poly, ring } = G.arenaKit, R2 = Math.PI * 2;

  // égbolt a megadott színekkel, a kamerával együtt mozog
  function sky(A, o) {
    const s = K.sky(), u = s.userData.u;
    u.top.value.set(o.top);
    u.mid.value.set(o.mid);
    u.low.value.set(o.low);
    u.cloudCol.value.set(o.cc || '#ffffff');
    u.cloud.value = o.cloud != null ? o.cloud : 0.6;
    u.night.value = o.night || 0;
    u.sunDir.value.fromArray(o.dir || [-0.5, 0.5, -1]);
    u.sunCol.value.set(o.sun || '#fff2c8');
    A.scene.add(s);
    A.ticks.push((dt, t) => {
      u.t.value = t * (o.wind || 1.5);
      s.position.copy(A.camera.position);
    });
    return s;
  }
  // hullámzó folyadék: c0 mély, c1 világos, c2 csillanás
  function sea(A, y, c0, c1, c2, far, o) {
    o = o || {};
    const m = new T.Mesh(new T.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      uniforms: { t: A.env.uTime, a: { value: new T.Color(c0) }, b: { value: new T.Color(c1) }, c: { value: new T.Color(c2) }, f: { value: new T.Color(far) }, s: { value: o.speed || 1 } },
      vertexShader: 'varying vec3 w; varying float d; void main(){ vec4 q = modelMatrix * vec4(position, 1.0); w = q.xyz; vec4 e = viewMatrix * q; d = -e.z; gl_Position = projectionMatrix * e; }',
      fragmentShader: `varying vec3 w; varying float d; uniform float t, s; uniform vec3 a, b, c, f;
        float h2(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 q){ vec2 i = floor(q), k = fract(q); k = k*k*(3.0-2.0*k); return mix(mix(h2(i), h2(i+vec2(1,0)), k.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), k.x), k.y); }
        void main(){ vec2 p = w.xz * vec2(0.22, 0.4); float g = t * s;
          float n = vn(p + vec2(g * 0.35, g * 0.1)) * 0.55 + vn(p * 2.4 - vec2(g * 0.3, -g * 0.25)) * 0.45;
          vec3 q = mix(a, b, smoothstep(0.3, 0.62, n)); q = mix(q, c, smoothstep(0.7, 0.74, n) * smoothstep(90.0, 12.0, d));
          gl_FragColor = vec4(mix(q, f, smoothstep(24.0, 150.0, d)), 1.0); }`,
    }));
    m.position.y = y;
    A.scene.add(m);
    return m;
  }
  // vászonra rajzolt, téglalap alakú padló
  function deck(A, w, d, z, draw, o) {
    const map = K.tex(K.canvas(1024, 1024, draw));
    const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new T.MeshStandardMaterial(Object.assign({ map, roughness: 0.62, envMapIntensity: 0.7 }, o)));
    m.position.set(0, 0, z);
    m.receiveShadow = true;
    A.scene.add(m);
    return m;
  }
  const group = (A, fn) => {
    const g = new K.Geo();
    fn(g);
    const m = new T.Mesh(g.build(), A.mat);
    m.castShadow = true;
    A.scene.add(m);
    return m;
  };
  // ív mentén rakott darabok (bordák, cukorbotok)
  function arc(g, x, y, z, r, a0, a1, n, th, cols, o) {
    o = o || {};
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * (i + 0.5)) / n, l = (r * Math.abs(a1 - a0)) / n, k = o.thin ? 1 - (i / n) * o.thin : 1;
      g.push(x + Math.cos(a) * r, y + Math.sin(a) * r, z, 0, 1, 0, a);
      g.cyl(0, -l * 0.56, 0, th * k, th * k, l * 1.12, cols[i % cols.length], { seg: o.seg || 9, cap: true });
      g.pop();
    }
  }

  // ======================= KALÓZHAJÓ =======================
  G.ARENAS.ship = function () {
    const A = base({ fog: '#a9dcf5', fogN: 60, fogF: 230, sky: '#dff4ff', gnd: '#c08a58', hemi: 1.25, key: '#fff0d0', keyI: 2.9, keyP: [-6, 11, 7], rim: '#ffd9a0', rimI: 1.2, night: 0.5, envI: 0.75, post: { bloom: 0.5, thr: 0.9, vig: 0.3, sat: 1.16 } });
    const sk = sky(A, { top: '#2f86e0', mid: '#7cc6f5', low: '#d8f2ff', dir: [-0.55, 0.42, -1], cloud: 0.85 });
    const water = sea(A, -3.4, '#0f6fb0', '#2fa6d8', '#dff9ff', '#a9dcf5', { speed: 1.4 });
    deck(A, 34, 15, 1.9, (g) => {
      const n = 13, h = 1024 / n, rnd = U.rng(4), cols = ['#b97a45', '#c4864e', '#ad6f3d', '#bd8049'];
      for (let j = 0; j < n; j++) {
        let x = -rnd() * 260;
        while (x < 1024) {
          const w = 210 + rnd() * 170;
          g.fillStyle = cols[Math.floor(rnd() * 4)];
          g.fillRect(x, j * h, w, h);
          g.strokeStyle = 'rgba(80,38,14,0.2)';
          g.lineWidth = 2;
          for (let k = 0; k < 3; k++) {
            const y = j * h + 12 + rnd() * (h - 24);
            g.beginPath();
            g.moveTo(x + 14, y);
            g.bezierCurveTo(x + w * 0.3, y - 7, x + w * 0.6, y + 7, x + w - 14, y);
            g.stroke();
          }
          g.fillStyle = '#5b3013';
          g.fillRect(x, j * h, 3, h);
          for (const q of [14, h - 14]) for (const e of [11, w - 9]) {
            g.beginPath();
            g.arc(x + e, j * h + q, 3, 0, 7);
            g.fill();
          }
          x += w;
        }
        g.fillStyle = '#5b3013';
        g.fillRect(0, j * h, 1024, 4);
      }
    });
    A.mesh((g) => {
      // hajótest, korlát
      g.box(0, -3.6, 2, 34, 3.55, 15, '#7a4522', { b: 0.1, dark: 0.4 });
      g.box(0, 0, -5.6, 34, 0.35, 0.42, '#8f5329', { b: 0.06 });
      g.box(0, 1.2, -5.6, 34, 0.2, 0.5, '#a5622f', { b: 0.06 });
      for (let i = -14; i <= 14; i++) if (Math.abs(i) % 5) g.cyl(i * 1.1, 0.3, -5.6, 0.13, 0.13, 0.92, '#c98a4a', { seg: 8, cap: false });
      // ágyúk a korlátnál
      for (const x of [-8.2, -3.1, 3.1, 8.2]) {
        g.box(x, 0, -4.7, 0.9, 0.42, 1.3, '#6d3c1c', { b: 0.06 });
        for (const s of [-1, 1]) for (const q of [-0.4, 0.4]) {
          g.push(x + s * 0.5, 0.22, -4.7 + q, 0, 1, 0, Math.PI / 2);
          g.cyl(0, -0.07, 0, 0.22, 0.22, 0.14, '#4a2810', { seg: 12 });
          g.pop();
        }
        g.mat(0, 0, 0.6);
        g.push(x, 0.72, -4.1, 0, 1, -Math.PI / 2);
        g.cyl(0, 0, 0, 0.33, 0.24, 1.9, '#343a4c', { seg: 16 });
        g.cyl(0, 1.75, 0, 0.3, 0.3, 0.2, '#454d64', { seg: 16 });
        g.ball(0, -0.06, 0, 0.3, '#343a4c', { seg: 12 });
        g.pop();
        g.mat(0, 0, 0);
      }
      // árbocok
      for (const [x, r] of [[-6.2, 0.34], [6.2, 0.34]]) {
        g.cyl(x, 0, -3.5, r, r * 0.7, 15, '#8a5228', { seg: 14 });
        g.cyl(x, 0, -3.5, r + 0.16, r + 0.12, 0.6, '#5b3013', { seg: 14 });
        for (const y of [3.35, 9.2]) {
          g.push(x, y, -3.35, 0, 1, 0, Math.PI / 2);
          g.cyl(0, -3.5, 0, 0.13, 0.13, 7, '#6d3c1c', { seg: 8 });
          g.pop();
        }
      }
      // kötélhágcsók
      for (const s of [-1, 1]) for (let q = 0; q < 2; q++) {
        const x0 = s * (9.6 + q * 1.1);
        g.push(x0, 1.2, -5.5, 0, 1, 0, s * 0.42);
        g.cyl(0, 0, 0, 0.035, 0.035, 9.5, '#e2c48e', { seg: 5, cap: false });
        g.pop();
      }
      for (const s of [-1, 1]) for (let i = 1; i < 9; i++) {
        const y = 1.2 + i * 0.95, x = s * (10.15 - i * 0.41);
        g.box(x, y, -5.5, 1.25, 0.05, 0.05, '#e2c48e', { b: 0 });
      }
      // hordók, ládák, kincs
      const barrel = (x, z, k) => {
        g.cyl(x, 0, z, 0.42 * k, 0.52 * k, 0.55 * k, '#a5622f', { seg: 14 });
        g.cyl(x, 0.55 * k, z, 0.52 * k, 0.42 * k, 0.55 * k, '#a5622f', { seg: 14 });
        for (const y of [0.18, 0.86]) g.cyl(x, y * k, z, 0.5 * k, 0.5 * k, 0.09 * k, '#3d4358', { seg: 14, cap: false });
      };
      barrel(-5.0, -4.4, 1);
      barrel(-9.8, -3.5, 1.15);
      barrel(-10.9, -4.1, 1);
      barrel(10.2, -3.9, 1.1);
      g.box(5.0, 0, -4.4, 0.95, 0.85, 0.95, '#c08a4e', { b: 0.05 });
      g.box(11.4, 0, -4.2, 1.2, 1.1, 1.2, '#b47c40', { b: 0.05 });
      g.box(0, 0, -4.7, 1.9, 0.75, 1.05, '#8f3f22', { b: 0.07 });
      g.mat(0, 0, 0.6);
      for (const s of [-0.86, 0, 0.86]) g.box(s, 0, -4.7, 0.16, 0.8, 1.12, '#ffc93c', { b: 0.03 });
      const rnd = U.rng(9);
      for (let i = 0; i < 40; i++) {
        g.push((rnd() - 0.5) * 1.6, 0.74 + rnd() * 0.28, -4.7 + (rnd() - 0.5) * 0.8, rnd() * 6, 1, (rnd() - 0.5) * 1.8, (rnd() - 0.5) * 1.8);
        g.cyl(0, 0, 0, 0.13, 0.13, 0.045, rnd() < 0.5 ? '#ffd23f' : '#ffe27a', { seg: 9 });
        g.pop();
      }
      g.mat(0, 0, 0);
      g.push(0, 1.05, -5.25, 0, 1, -0.55);
      g.box(0, 0, 0, 1.9, 0.8, 0.22, '#a04a28', { b: 0.07 });
      g.pop();
      // hátsó felépítmény a kormánykerékkel
      g.box(15.2, 0, -1.5, 4.6, 2.5, 9, '#8f5329', { b: 0.08, dark: 0.2 });
      g.box(15.2, 2.5, -1.5, 5, 0.2, 9.4, '#b5713a', { b: 0.05 });
      g.box(-15.4, 0, -1.5, 4.6, 1.6, 9, '#8f5329', { b: 0.08, dark: 0.2 });
    });
    // vitorlák: domború vászon, a halálfejjel, lengenek
    const skull = K.tex(K.canvas(512, 512, (g) => {
      g.fillStyle = '#fff6e2';
      g.fillRect(0, 0, 512, 512);
      g.fillStyle = 'rgba(214,52,58,0.92)';
      for (let i = 0; i < 4; i++) g.fillRect(32 + i * 128, 0, 64, 512);
    }));
    const flag = K.tex(K.canvas(512, 384, (g) => {
      g.fillStyle = '#1b1830';
      g.fillRect(0, 0, 512, 384);
      g.translate(256, 178);
      g.lineCap = 'round';
      for (const s of [-1, 1]) {
        g.strokeStyle = '#fff6e2';
        g.lineWidth = 30;
        g.beginPath();
        g.moveTo(-135 * s, 118);
        g.lineTo(135 * s, -12);
        g.stroke();
      }
      g.fillStyle = '#fff6e2';
      g.beginPath();
      g.arc(0, -30, 88, 0, 7);
      g.fill();
      TT.D.rr(g, -50, 20, 100, 66, 18);
      g.fill();
      g.fillStyle = '#1b1830';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(s * 36, -26, 25, 30, s * 0.2, 0, 7);
        g.fill();
        g.fillRect(s * 20 - 4, 54, 8, 34);
      }
      g.fillRect(-4, 54, 8, 34);
      poly(g, 3, 15, -Math.PI / 2);
      g.fill();
    }));
    const cloth = (map, w, h, x, y, z, bulge) => {
      const geo = new T.PlaneGeometry(w, h, 14, 8), m = new T.Mesh(geo, new T.MeshStandardMaterial({ map, side: T.DoubleSide, roughness: 0.85 }));
      const p0 = geo.attributes.position.array.slice();
      m.position.set(x, y, z);
      m.castShadow = true;
      A.scene.add(m);
      A.ticks.push((dt, t) => {
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const u = p0[i * 3] / w + 0.5, v = p0[i * 3 + 1] / h + 0.5;
          p.array[i * 3 + 2] = bulge > 0 ? Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.85 + 0.25) * (bulge + Math.sin(t * 1.1 + x) * 0.14) : Math.sin(u * 7 - t * 5) * 0.16 * u;
        }
        p.needsUpdate = true;
        if (G.frame === undefined || (A.t * 60 | 0) % 2 === 0) geo.computeVertexNormals();
      });
      return m;
    };
    cloth(skull, 6.6, 5.3, -6.2, 6.4, -3.05, 0.95);
    cloth(skull, 6.6, 5.3, 6.2, 6.4, -3.05, 0.95);
    cloth(flag, 2.9, 2.1, 0, 5.2, -7.4, 0);
    A.mesh((g) => {
      g.cyl(-1.5, -1, -7.4, 0.1, 0.08, 7.6, '#6d3c1c', { seg: 8 });
      g.ball(-1.5, 6.7, -7.4, 0.17, '#ffd23f', { seg: 9 });
    });
    // kormánykerék
    const wheel = group(A, (g) => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * R2;
        g.push(0, 0, 0, 0, 1, 0, a);
        g.cyl(0, 0, 0, 0.07, 0.06, 1.35, '#c98a4a', { seg: 7 });
        g.pop();
        for (let q = 0; q < 2; q++) {
          const b = a + (q * R2) / 16;
          g.push(Math.cos(b) * 0.95, Math.sin(b) * 0.95, 0, 0, 1, 0, b);
          g.box(0, -0.2, 0, 0.16, 0.4, 0.16, '#8f5329', { b: 0.03 });
          g.pop();
        }
      }
      g.ball(0, 0, 0, 0.24, '#ffd23f', { seg: 10 });
    });
    wheel.position.set(11.9, 1.7, -2.6);
    wheel.rotation.y = -0.7;
    A.ticks.push((dt, t) => { wheel.rotation.z = Math.sin(t * 0.5) * 0.9; });
    // távoli szigetek és egy másik hajó; a „himbálózás” az egész hátteret billenti
    const far = group(A, (g) => {
      const rnd = U.rng(21);
      for (const [x, z, r] of [[-34, -62, 13], [30, -78, 17], [66, -60, 10], [-78, -84, 18]]) {
        g.ball(x, -4.2, z, r, '#f4dba0', { sy: 0.12, seg: 18 });
        g.ball(x, -3.4, z, r * 0.72, '#5cb84f', { sy: 0.35, seg: 14 });
        g.cyl(x + r * 0.1, -3, z - 2, r * 0.42, r * 0.1, r * 0.75, '#7a9a78', { seg: 7 });
        for (let i = 0; i < 5; i++) {
          const a = rnd() * R2, px = x + Math.cos(a) * r * 0.72, pz = z + Math.abs(Math.sin(a)) * r * 0.5 + 2, h = 4 + rnd() * 2.5;
          g.push(px, -3.2, pz, 0, 1, 0, (rnd() - 0.5) * 0.4);
          g.cyl(0, 0, 0, 0.32, 0.2, h, '#a87444', { seg: 6 });
          for (let q = 0; q < 6; q++) {
            g.push(0, h, 0, (q / 6) * R2, 1, 0, -0.35);
            g.ball(1.5, 0, 0, 1.6, q % 2 ? '#3f9e4a' : '#54b858', { sy: 0.12, sz: 0.34, seg: 7 });
            g.pop();
          }
          g.pop();
        }
      }
    });
    const ship2 = group(A, (g) => {
      g.prism([[-5, 1.6], [-3.6, -1], [3.6, -1], [5.6, 2.2], [3.4, 1.4], [-3, 1.2]], -1.2, 1.2, '#4a2c4a');
      for (const x of [-2, 1.6]) {
        g.cyl(x, 1, 0, 0.16, 0.1, 8, '#3a2038', { seg: 6 });
        g.push(x, 3.2, 0.2, 0, 1, 0, 0);
        g.box(0, 0, 0, 3.0, 3.6, 0.15, '#3b3450', { b: 0.05 });
        g.pop();
      }
      g.box(2.2, 9, 0, 1.2, 0.8, 0.06, '#e8364a', { b: 0 });
    });
    A.ticks.push((dt, t) => {
      const r = Math.sin(t * 0.55) * 0.014, y = Math.sin(t * 0.8) * 0.18;
      for (const m of [water, far, sk]) m.rotation.z = r;
      far.position.y = y;
      water.position.y = -3.4 + y;
      ship2.position.set(-52 + ((t * 0.7) % 130), -3.4 + y + Math.sin(t * 0.9) * 0.2, -46);
      ship2.rotation.z = Math.sin(t * 0.7) * 0.05;
    });
    A.ambient = { f: 'glow', colors: ['#ffffff', '#dff9ff'], n: 4, up: 0.3 };
    return A;
  };

  // ======================= CUKORKAORSZÁG =======================
  G.ARENAS.candy = function () {
    const A = base({ fog: '#ffd3ec', fogN: 30, fogF: 105, sky: '#fff0fb', gnd: '#d878b0', hemi: 0.95, key: '#fff0dc', keyI: 1.9, keyP: [-5, 12, 8], rim: '#8fe6ff', rimI: 1.6, night: 0.5, envI: 0.5, post: { bloom: 0.35, thr: 0.97, vig: 0.28, sat: 1.18, con: 1.08 } });
    sky(A, { top: '#7fb8ff', mid: '#ffb8e4', low: '#fff0d8', cc: '#ffffff', cloud: 0.95, dir: [0.5, 0.5, -1] });
    sea(A, -3.2, '#5a2a18', '#7d4024', '#c98a5a', '#ffc4e2', { speed: 0.6 });
    floor(A, 8.4, (g, R) => {
      g.fillStyle = '#d96a9f';
      g.fillRect(-R, -R, R * 2, R * 2);
      const n = 12;
      for (let i = 0; i < n; i++) {
        g.beginPath();
        g.moveTo(0, 0);
        for (let r = 0; r <= R; r += 10) { const a = (i / n) * R2 + r * 0.0042; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        for (let r = R; r >= 0; r -= 10) { const a = ((i + 0.5) / n) * R2 + r * 0.0042; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.fillStyle = '#e9b4cf';
        g.fill();
      }
      ring(g, R * 0.95, R * 0.1, '#c23a80');
      const rnd = U.rng(6), cols = ['#ffd23f', '#4fc8ff', '#7bd65b', '#c06bff', '#ff5f6d'];
      for (let i = 0; i < 120; i++) {
        const a = rnd() * R2;
        g.save();
        g.translate(Math.cos(a) * R * (0.91 + rnd() * 0.08), Math.sin(a) * R * (0.91 + rnd() * 0.08));
        g.rotate(rnd() * 6);
        g.fillStyle = cols[i % 5];
        g.fillRect(-11, -4, 22, 8);
        g.restore();
      }
    }, null, { rough: 0.6 });
    A.mesh((g) => {
      // a színpad egy torta: krémcseppek, piskóta
      g.cyl(0, -1.0, 0, 8.55, 8.5, 1.0, '#fff6ee', { seg: 44, cap: false });
      g.cyl(0, -3.6, 0, 8.3, 8.3, 2.7, '#f2b56a', { seg: 44, cap: false, dark: 0.3 });
      for (let i = 0; i < 44; i++) {
        const a = (i / 44) * R2, h = 0.5 + ((i * 7) % 5) * 0.16;
        g.ball(Math.cos(a) * 8.42, -0.9 - h * 0.4, Math.sin(a) * 8.42, 0.42, '#fff6ee', { sy: 1 + h, seg: 8 });
        g.ball(Math.cos(a) * 8.5, 0.02, Math.sin(a) * 8.5, 0.34, i % 4 ? '#fff6ee' : '#ff5fae', { sy: 0.7, seg: 9 });
      }
      const gum = (x, z, r, c) => { g.mat(0, 0, 0.7); g.ball(x, -3.2 + r * 0.55, z, r, c, { sy: 1.15, seg: 18, rows: 12 }); g.mat(0, 0, 0); };
      const cols = ['#ff5f8f', '#ffd23f', '#5fd6a8', '#4fb8ff', '#b883ff', '#ff8c42'], rnd = U.rng(14);
      for (let i = 0; i < 30; i++) {
        const a = Math.PI + (i / 29) * Math.PI, r = 15 + rnd() * 24;
        // a mézeskalács ház előtt ne legyen domb
        if (Math.abs(Math.cos(a) * r * 1.3) < 11 && r < 27) continue;
        gum(Math.cos(a) * r * 1.3, Math.sin(a) * r - 2, 1.8 + rnd() * 3.4 + r * 0.05, cols[i % 6]);
      }
      // cukorbotok kétoldalt
      for (const s of [-1, 1]) for (const [x, z, h, k] of [[7.4, -6.2, 5.2, 0.34], [11.4, -8.4, 7.2, 0.44]]) {
        const n = Math.round(h / 0.5);
        for (let i = 0; i < n; i++) g.cyl(s * x, -1.4 + i * 0.5 + (i ? 1 : 0) * 0, z, k, k, 0.52, i % 2 ? '#ffffff' : '#f0364e', { seg: 12, cap: i === 0 });
        arc(g, s * (x - 1.1), -1.4 + n * 0.5, z, 1.1, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI * 1.12 : -Math.PI * 0.12, 9, k, n % 2 ? ['#ffffff', '#f0364e'] : ['#f0364e', '#ffffff'], { seg: 12 });
      }
      // mézeskalács ház
      g.push(0, -2.4, -17.5, 0, 1.25);
      g.box(0, 0, 0, 5.4, 3.7, 3.4, '#c97b3c', { b: 0.12 });
      g.gable(0, 3.7, 0, 5.4, 2.7, 3.4, '#8a4a22', { over: 0.45, wall: '#c97b3c', edge: '#fff6ee' });
      for (let i = -5; i <= 5; i++) g.ball(i * 0.56, 3.72 - Math.abs(i % 2) * 0.12, 2.12, 0.28, '#fff6ee', { sy: 1.2, seg: 8 });
      g.mat(0, 0, 0.6);
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) g.ball(s * (0.55 + i * 0.42), 6.2 - i * 0.42, 2.18, 0.2, cols[(i + (s > 0 ? 2 : 0)) % 6], { seg: 9 });
      g.box(0, 0, 1.75, 1.35, 2.2, 0.14, '#ff5f8f', { b: 0.08 });
      g.ball(0.42, 1.05, 1.9, 0.12, '#ffd23f', { seg: 8 });
      g.mat(0.9, 0, 0);
      for (const s of [-1, 1]) g.box(s * 1.75, 1.35, 1.72, 1.0, 1.05, 0.1, '#fff0a8', { b: 0.04 });
      g.mat(0, 0, 0);
      for (const s of [-1, 1]) {
        g.box(s * 1.75, 1.82, 1.8, 1.1, 0.12, 0.08, '#fff6ee', { b: 0.02 });
        g.box(s * 1.75, 1.35, 1.8, 0.12, 1.05, 0.08, '#fff6ee', { b: 0.02 });
      }
      g.pop();
      // pillecukrok a tejcsokiban
      for (const [x, z, k] of [[-11.6, -3.6, 1], [12.2, -2.6, 1.15], [-14, -6, 1.3]]) g.cyl(x, -3.5, z, 1.0 * k, 0.95 * k, 1.35 * k, x < -13 ? '#ffd9ec' : '#ffffff', { seg: 18 });
    });
    // nyalókák: forgó, csíkos korongok
    const pop = (c1, c2) => K.tex(K.canvas(256, 256, (g) => {
      g.translate(128, 128);
      g.fillStyle = c1;
      g.beginPath();
      g.arc(0, 0, 127, 0, 7);
      g.fill();
      g.strokeStyle = c2;
      g.lineWidth = 21;
      g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i < 260; i++) { const a = i * 0.075, r = i * 0.5; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      g.stroke();
      ring(g, 121, 12, c2);
    }));
    A.mesh((g) => {
      for (const [x, z, h] of [[-5.2, -8.6, 5.2], [5.2, -8.6, 5.2], [-9.6, -10.6, 7.6], [9.6, -10.6, 7.6]]) g.cyl(x, -3.2, z, 0.16, 0.16, h + 2, '#fffdf6', { seg: 9 });
    });
    [[-5.2, -8.6, 4.8, 1.55, '#ff5f8f', '#ffffff'], [5.2, -8.6, 4.8, 1.55, '#4fb8ff', '#ffffff'], [-9.6, -10.6, 7.2, 2.1, '#ffd23f', '#ff8c42'], [9.6, -10.6, 7.2, 2.1, '#8fe07a', '#2fa85a']].forEach(([x, z, y, r, a, b], i) => {
      const side = new T.MeshStandardMaterial({ color: a, roughness: 0.25 }), face = new T.MeshStandardMaterial({ map: pop(a, b), roughness: 0.2 });
      const m = new T.Mesh(new T.CylinderGeometry(r, r, 0.34, 36), [side, face, face]);
      m.position.set(x, y, z);
      m.castShadow = true;
      A.scene.add(m);
      A.ticks.push((dt, t) => m.rotation.set(Math.PI / 2, t * (i % 2 ? 0.5 : -0.5), Math.sin(t * 0.9 + i) * 0.1, 'XYZ'));
    });
    A.ambient = { f: 'heart', colors: ['#ff8fc4', '#ffffff', '#ffd23f'], n: 4, up: 0.5 };
    return A;
  };

  // ======================= DÍNÓ-DZSUNGEL =======================
  G.ARENAS.dino = function () {
    const A = base({ fog: '#7fb98a', fogN: 16, fogF: 78, sky: '#e6ffd0', gnd: '#3c5a2c', hemi: 1.0, key: '#fff0c4', keyI: 2.3, keyP: [-6, 11, 6], rim: '#ffb060', rimI: 1.7, night: 0.7, envI: 0.55, post: { bloom: 0.6, thr: 0.86, sat: 1.14 } });
    sky(A, { top: '#3f8fae', mid: '#a6d8a8', low: '#ffe6a0', cc: '#fff4d8', cloud: 0.75, dir: [0.55, 0.32, -1], sun: '#ffd890' });
    floor(A, 8.6, (g, R) => {
      g.fillStyle = '#566238';
      g.fillRect(-R, -R, R * 2, R * 2);
      const rnd = U.rng(8), cols = ['#8b8d72', '#7f8368', '#969679', '#747a5e'];
      // kőlapok gyűrűkben
      for (let k = 0; k < 5; k++) {
        const r0 = R * (0.16 + k * 0.17), r1 = r0 + R * 0.155, n = 7 + k * 5;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * R2 + k * 0.4, b = a + (R2 / n) * 0.93;
          g.beginPath();
          g.arc(0, 0, r1, a, b);
          g.arc(0, 0, r0, b, a, true);
          g.closePath();
          g.fillStyle = cols[Math.floor(rnd() * 4)];
          g.fill();
          g.strokeStyle = 'rgba(255,255,230,0.2)';
          g.lineWidth = 4;
          g.stroke();
        }
      }
      for (let i = 0; i < 90; i++) {
        g.fillStyle = ['rgba(92,150,62,0.5)', 'rgba(70,120,50,0.45)'][i % 2];
        g.beginPath();
        g.ellipse((rnd() - 0.5) * R * 2, (rnd() - 0.5) * R * 2, 14 + rnd() * 46, 10 + rnd() * 24, rnd() * 3, 0, 7);
        g.fill();
      }
      // lábnyomok
      const foot = (x, y, a, s) => {
        g.save();
        g.translate(x, y);
        g.rotate(a);
        g.scale(s, s);
        g.fillStyle = 'rgba(52,54,36,0.62)';
        g.beginPath();
        g.ellipse(0, 18, 26, 30, 0, 0, 7);
        g.fill();
        for (const q of [-0.6, 0, 0.6]) {
          g.save();
          g.rotate(q);
          g.beginPath();
          g.ellipse(0, -28, 11, 30, 0, 0, 7);
          g.fill();
          g.restore();
        }
        g.restore();
      };
      foot(0, 6, 0, 1.25);
      for (let i = 0; i < 6; i++) foot(-R * 0.72 + i * R * 0.29, R * (i % 2 ? 0.46 : 0.6), Math.PI / 2, 0.8);
    }, null, { rough: 0.9 });
    A.mesh((g) => {
      g.cyl(0, -1.2, 0, 9.4, 8.65, 1.2, '#6d7450', { seg: 30, cap: false, dark: 0.4 });
      g.cyl(0, -1.25, 0, 70, 70, 0.05, '#4f7f3c', { seg: 40 });
      const rnd = U.rng(33);
      // őserdő: páfrányok, pálmák
      const fern = (x, y, z, s, c) => {
        for (let i = 0; i < 8; i++) {
          g.push(x, y, z, (i / 8) * R2 + s, s, 0, 0.62 - (i % 3) * 0.16);
          g.mat(0, 0.5, 0);
          g.ball(0.95, 0, 0, 0.98, c[i % 2], { sy: 0.09, sz: 0.26, seg: 7 });
          g.pop();
        }
        g.mat(0, 0, 0);
      };
      for (let i = 0; i < 40; i++) {
        const a = Math.PI * 0.97 + (i / 39) * Math.PI * 1.06, r = 9.6 + rnd() * 6;
        fern(Math.cos(a) * r * 1.15, -1.1 + rnd() * 0.3, Math.sin(a) * r, 1.0 + rnd() * 1.2, i % 2 ? ['#3f9a44', '#57b84c'] : ['#2f8448', '#48a858']);
      }
      for (let i = 0; i < 22; i++) {
        const a = Math.PI + (i / 21) * Math.PI, r = 15 + rnd() * 13, h = 7 + rnd() * 6, x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r;
        g.push(x, -1.2, z, rnd() * 6, 1, 0, (rnd() - 0.5) * 0.24);
        g.cyl(0, 0, 0, 0.55, 0.32, h, '#7a5a38', { seg: 8, dark: 0.45 });
        for (let q = 0; q < 9; q++) {
          g.push(0, h, 0, (q / 9) * R2, 1, 0, -0.18 - (q % 3) * 0.24);
          g.mat(0, 0.6, 0);
          g.ball(2.0, 0, 0, 2.2, ['#2f8f46', '#43a84e', '#267a40'][q % 3], { sy: 0.09, sz: 0.3, seg: 8 });
          g.pop();
        }
        g.mat(0, 0, 0);
        g.pop();
      }
      // csontváz: gerinc, bordák, koponya
      const bone = ['#f6efd8'];
      g.push(-2.2, -1.95, -8.4, 0, 1);
      for (let i = 0; i < 9; i++) {
        const x = 5.6 - i * 1.15, y = 3.1 + Math.sin((i / 8) * Math.PI) * 1.1;
        g.push(x, y, 0, 0, 1, 0, Math.cos((i / 8) * Math.PI) * -0.36);
        g.box(0, 0, 0, 1.22, 0.46, 0.5, i % 2 ? '#f6efd8' : '#ece3c8', { b: 0.14 });
        g.pop();
        g.box(x, y + 0.38, 0, 0.3, 0.6, 0.2, '#e8dfc2', { b: 0.06 });
        if (i > 0 && i < 7) for (const s of [-1, 1]) {
          g.push(x, y - 1.55, 0, Math.PI / 2, 1);
          arc(g, 0, 0, 0, 1.7, Math.PI / 2, s > 0 ? -0.75 : Math.PI + 0.75, 7, 0.14, bone, { seg: 7, thin: 0.5 });
          g.pop();
        }
      }
      g.push(7.7, 3.2, 0.1, -0.35, 1.15);
      g.box(0, 0, 0, 1.9, 1.35, 1.35, '#f6efd8', { b: 0.3 });
      g.box(1.5, 0.05, 0, 1.6, 0.75, 1.05, '#f6efd8', { b: 0.2 });
      g.push(1.0, -0.42, 0, 0, 1, 0, -0.16);
      g.box(0.4, -0.25, 0, 2.5, 0.35, 0.95, '#e8dfc2', { b: 0.12 });
      g.pop();
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.cyl(0.85 + i * 0.27, -0.28, s * 0.46, 0.01, 0.09, 0.34, '#ffffff', { seg: 5 });
      g.ball(0.15, 0.85, 0.66, 0.3, '#33301f', { seg: 10, sz: 0.4 });
      g.ball(2.0, 0.62, 0.5, 0.11, '#33301f', { seg: 7, sz: 0.4 });
      g.pop();
      g.pop();
      // kőoszlopok fáklyával
      for (const s of [-1, 1]) {
        g.box(s * 7.6, 0, -5.4, 1.15, 0.4, 1.15, '#8f9474', { b: 0.08 });
        g.cyl(s * 7.6, 0.4, -5.4, 0.42, 0.36, 2.2, '#a8a888', { seg: 9, dark: 0.3 });
        g.box(s * 7.6, 2.6, -5.4, 1.05, 0.32, 1.05, '#9a9c7c', { b: 0.08 });
        g.cyl(s * 7.6, 2.92, -5.4, 0.3, 0.48, 0.3, '#5a4630', { seg: 10 });
      }
      // vulkán
      g.push(24, -2, -58, 0, 1);
      g.cyl(0, 0, 0, 22, 5, 21, '#6a5a58', { seg: 16, dark: 0.4, cap: false });
      g.mat(2, 0, 0);
      g.cyl(0, 20.7, 0, 4.8, 4.8, 0.2, '#ff7a2a', { seg: 14 });
      for (const [a, l] of [[1.3, 9], [1.75, 13], [2.2, 7]]) {
        for (let q = 0; q < l; q++) { const r = 5.1 + q * 0.82; g.ball(Math.cos(a + Math.sin(q) * 0.03) * r, 20.6 - q * 1.0, Math.sin(a) * r, 0.75, '#ff6a1a', { seg: 5 }); }
      }
      g.mat(0, 0, 0);
      g.pop();
    });
    // hosszúnyakú dínó a fák fölött: ringatja a nyakát és pislog
    const dino = new T.Group();
    const seg = [], n = 9;
    for (let i = 0; i < n; i++) {
      const m = group(A, (g) => {
        const r = 1.25 - i * 0.085;
        g.ball(0, 0, 0, r, i % 2 ? '#5aa9a0' : '#63b5aa', { seg: 12, sy: 1.15 });
        g.ball(0, 0, r * 0.35, r * 0.8, '#bfe3b8', { seg: 10, sy: 1.1 });
      });
      dino.add(m);
      seg.push(m);
    }
    const head = group(A, (g) => {
      g.ball(0, 0.1, 0, 1.0, '#63b5aa', { seg: 14 });
      g.ball(0, -0.2, 0.95, 0.75, '#63b5aa', { seg: 12, sy: 0.72, sz: 1.15 });
      g.ball(0, -0.36, 1.0, 0.68, '#bfe3b8', { seg: 12, sy: 0.6, sz: 1.1 });
      for (const s of [-1, 1]) {
        g.ball(s * 0.62, 0.5, 0.52, 0.34, '#ffffff', { seg: 10 });
        g.ball(s * 0.7, 0.5, 0.8, 0.17, '#1d1433', { seg: 8 });
        g.ball(s * 0.24, -0.02, 1.76, 0.09, '#2f6a66', { seg: 6 });
        g.ball(s * 0.5, 0.95, -0.1, 0.24, '#4a948c', { seg: 7 });
      }
    });
    dino.add(head);
    dino.position.set(-6.2, -3.4, -19);
    A.scene.add(dino);
    A.ticks.push((dt, t) => {
      let x = 0, y = 0;
      for (let i = 0; i < n; i++) {
        const a = Math.sin(t * 0.5 + i * 0.22) * 0.1 * i * 0.35 + 0.16 * (i / n);
        seg[i].position.set(x, y, 0);
        x += Math.sin(a) * 1.12;
        y += Math.cos(a) * 1.12;
      }
      head.position.set(x, y + 0.25, 0.25);
      head.rotation.set(0.12 + Math.sin(t * 0.7) * 0.1, 0.35 + Math.sin(t * 0.4) * 0.35, 0);
      for (const s of [-1, 1]) if (Math.random() < dt * 22) A.vfx.emit({ x: s * 7.6, y: 3.3, z: -5.4, r: 0.22, f: 'flame', colors: ['#ff6a1a', '#ffc040'], up: 2, speed: 0.3, life: 0.5, size: 0.55, size1: 0.08, rot: 0 });
    });
    A.ambient = { f: 'leaf', colors: ['#7bd65b', '#c8e86a', '#ffd23f'], n: 6, up: -0.35 };
    return A;
  };

  // ======================= HOLDBÁZIS =======================
  G.ARENAS.moon = function () {
    const A = base({ fog: '#0c0f24', fogN: 34, fogF: 130, sky: '#c4d2ff', gnd: '#3a3a56', hemi: 0.75, key: '#fff8ee', keyI: 2.5, keyP: [-8, 9, 6], rim: '#6fa8ff', rimI: 2.6, post: { bloom: 0.75, thr: 0.84, con: 1.08 } });
    sky(A, { top: '#01020a', mid: '#070a1e', low: '#161c40', cc: '#2a2f6a', cloud: 0.35, night: 1, dir: [-0.9, 0.5, -0.6], sun: '#fff4dc' });
    const craters = (g, R, n, seed) => {
      const rnd = U.rng(seed);
      for (let i = 0; i < n; i++) {
        const x = (rnd() - 0.5) * R * 2, y = (rnd() - 0.5) * R * 2, r = 9 + rnd() * rnd() * 74;
        g.fillStyle = 'rgba(70,72,100,0.42)';
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fill();
        g.strokeStyle = 'rgba(236,240,255,0.42)';
        g.lineWidth = Math.max(3, r * 0.13);
        g.beginPath();
        g.arc(x, y, r, 0.2, 2.6);
        g.stroke();
      }
    };
    floor(A, 40, (g, R) => {
      g.fillStyle = '#6c7090';
      g.fillRect(-R, -R, R * 2, R * 2);
      craters(g, R, 210, 5);
    }, null, { rough: 0.95, y: -0.34 });
    floor(A, 7.6, (g, R) => {
      const q = g.createRadialGradient(0, 0, 10, 0, 0, R);
      q.addColorStop(0, '#5f6684');
      q.addColorStop(1, '#3a405c');
      g.fillStyle = q;
      g.fillRect(-R, -R, R * 2, R * 2);
      g.strokeStyle = 'rgba(16,20,40,0.55)';
      g.lineWidth = 6;
      for (let i = 0; i < 16; i++) {
        g.beginPath();
        g.moveTo(Math.cos((i / 16) * R2) * R * 0.34, Math.sin((i / 16) * R2) * R * 0.34);
        g.lineTo(Math.cos((i / 16) * R2) * R, Math.sin((i / 16) * R2) * R);
        g.stroke();
      }
      for (const r of [0.34, 0.66]) ring(g, R * r, 6, 'rgba(16,20,40,0.55)');
      for (let i = 0; i < 36; i++) {
        g.save();
        g.rotate((i / 36) * R2);
        g.fillStyle = i % 2 ? '#ffd23f' : '#23283e';
        g.fillRect(R * 0.86, -R * 0.077, R * 0.09, R * 0.154);
        g.restore();
      }
      g.fillStyle = '#eef2ff';
      g.font = TT.font(R * 0.42, true);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('T', 0, R * 0.02);
    }, (g, R) => {
      ring(g, R * 0.975, 12, '#4fd0ff');
      ring(g, R * 0.34, 7, '#4fd0ff');
      for (let i = 0; i < 12; i++) {
        g.fillStyle = i % 2 ? '#ff7a3a' : '#ffffff';
        g.beginPath();
        g.arc(Math.cos((i / 12) * R2) * R * 0.74, Math.sin((i / 12) * R2) * R * 0.74, 11, 0, 7);
        g.fill();
      }
    }, { glow: 1.5, rough: 0.7, metal: 0.05 });
    A.mesh((g) => {
      g.cyl(0, -0.36, 0, 8.0, 7.65, 0.36, '#2d3350', { seg: 40, cap: false });
      const rnd = U.rng(12);
      // dombok, kövek
      for (let i = 0; i < 34; i++) {
        const a = Math.PI * 0.98 + (i / 33) * Math.PI * 1.04, r = 19 + rnd() * 20;
        g.ball(Math.cos(a) * r * 1.25, -1.6, Math.sin(a) * r, 3 + rnd() * 5, ['#8a8da8', '#7a7d98', '#989bb4'][i % 3], { sy: 0.55 + rnd() * 0.45, seg: 10, jitter: 0.16 });
      }
      for (let i = 0; i < 26; i++) {
        const a = Math.PI + rnd() * Math.PI, r = 8.8 + rnd() * 8;
        g.ball(Math.cos(a) * r * 1.1, -0.25, Math.sin(a) * r, 0.2 + rnd() * 0.55, '#7a7d98', { seg: 6, rows: 4, jitter: 0.35 });
      }
      // lakómodulok üvegkupolával
      g.push(-8.6, -0.35, -8.8, 0.3, 1);
      g.cyl(0, 0, 0, 3.1, 3.0, 1.5, '#e8ecfa', { seg: 26 });
      g.cyl(0, 1.5, 0, 3.05, 2.9, 0.25, '#ff7a3a', { seg: 26 });
      g.mat(0, 0, 0.9);
      g.ball(0, 1.65, 0, 2.55, '#4fb4ec', { seg: 24, rows: 14, sy: 0.85 });
      g.mat(0.9, 0, 0);
      for (let i = 0; i < 9; i++) { const a = 0.2 + i * 0.34; g.push(Math.cos(a) * 3.05, 0.55, Math.sin(a) * 3.05, -a + Math.PI / 2); g.box(0, 0, 0, 0.55, 0.5, 0.1, '#fff0a8', { b: 0.03 }); g.pop(); }
      g.mat(0, 0, 0);
      for (let i = 0; i < 6; i++) { g.push(0, 1.65, 0, (i / 6) * Math.PI); arc(g, 0, 0, 0, 2.58, 0, Math.PI, 9, 0.06, ['#dfe6fa'], { seg: 5 }); g.pop(); }
      g.push(4.0, 0.95, 0.5, 0, 1, 0, Math.PI / 2);
      g.cyl(0, -1.5, 0, 0.75, 0.75, 3, '#c2c9e0', { seg: 16 });
      g.pop();
      g.pop();
      // rakéta
      g.push(8.8, -0.35, -9.4, 0, 1.12);
      for (let i = 0; i < 3; i++) { g.push(0, 0, 0, (i / 3) * R2 + 0.5); g.prism([[0.8, 0.5], [2.1, 0], [2.1, 0.7], [0.9, 2.6]], -0.12, 0.12, '#f0364e'); g.pop(); }
      g.cyl(0, 0.35, 0, 0.75, 1.05, 0.5, '#454d64', { seg: 16 });
      g.cyl(0, 0.8, 0, 1.0, 1.3, 2.4, '#f4f6ff', { seg: 20 });
      g.cyl(0, 3.2, 0, 1.3, 1.1, 2.2, '#f4f6ff', { seg: 20 });
      g.cyl(0, 5.4, 0, 1.1, 0.1, 2.1, '#f0364e', { seg: 20 });
      g.cyl(0, 2.6, 0, 1.31, 1.33, 0.35, '#f0364e', { seg: 20, cap: false });
      g.push(0, 4.2, 1.16, 0, 1, Math.PI / 2);
      g.cyl(0, -0.1, 0, 0.55, 0.55, 0.2, '#ffd23f', { seg: 18 });
      g.mat(0, 0, 0.9);
      g.cyl(0, 0.08, 0, 0.42, 0.4, 0.06, '#7fd8ff', { seg: 18 });
      g.mat(0, 0, 0);
      g.pop();
      g.pop();
      // zászló
      g.cyl(4.2, -0.3, -7.2, 0.05, 0.05, 3.2, '#dfe6fa', { seg: 6 });
      g.box(4.95, 2.0, -7.2, 1.45, 0.85, 0.05, '#2f8fe8', { b: 0.01 });
      g.box(4.95, 2.33, -7.16, 0.62, 0.2, 0.05, '#ffffff', { b: 0.01 });
      g.box(4.95, 2.1, -7.16, 0.2, 0.3, 0.05, '#ffffff', { b: 0.01 });
      // antennatorony
      g.cyl(-3.8, -0.3, -8.4, 0.12, 0.08, 3.1, '#c2c9e0', { seg: 8 });
    });
    const dish = group(A, (g) => {
      g.push(0, 0, 0, 0, 1, 0.9);
      g.cyl(0, 0, 0, 0.12, 1.15, 0.5, '#eef2ff', { seg: 20 });
      g.cyl(0, 0.3, 0, 0.05, 0.05, 0.75, '#c2c9e0', { seg: 6 });
      g.mat(1.6, 0, 0);
      g.ball(0, 1.1, 0, 0.13, '#ff5f6d', { seg: 8 });
      g.pop();
    });
    dish.position.set(-3.8, 2.9, -8.4);
    // Föld
    const earth = new T.Mesh(new T.SphereGeometry(12, 40, 28), new T.ShaderMaterial({
      uniforms: { t: A.env.uTime },
      vertexShader: 'varying vec3 n, e, p; void main(){ p = normalize(position); n = normalize(mat3(modelMatrix) * normal); vec4 q = modelMatrix * vec4(position, 1.0); e = normalize(cameraPosition - q.xyz); gl_Position = projectionMatrix * viewMatrix * q; }',
      fragmentShader: `varying vec3 n, e, p; uniform float t;
        float h3(vec3 q){ return fract(sin(dot(q, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float vn(vec3 q){ vec3 i = floor(q), f = fract(q); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y), mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
        void main(){ float a = t * 0.02; vec3 q = vec3(p.x * cos(a) + p.z * sin(a), p.y, -p.x * sin(a) + p.z * cos(a));
          float l = vn(q * 2.4 + 3.0) * 0.6 + vn(q * 6.0) * 0.4; vec3 c = mix(vec3(0.03, 0.22, 0.75), vec3(0.08, 0.48, 0.95), smoothstep(0.3, 0.5, l));
          c = mix(c, vec3(0.16, 0.62, 0.22), smoothstep(0.52, 0.55, l)); c = mix(c, vec3(0.72, 0.66, 0.36), smoothstep(0.66, 0.72, l));
          c = mix(c, vec3(1.0), smoothstep(0.56, 0.68, vn(q * vec3(3.0, 7.0, 3.0) + t * 0.03))); 
          float d = clamp(dot(n, normalize(vec3(-0.6, 0.45, 0.7))) * 1.2 + 0.18, 0.03, 1.0); float r = pow(1.0 - max(dot(n, e), 0.0), 2.5);
          gl_FragColor = vec4(c * d + vec3(0.3, 0.65, 1.3) * r * (0.25 + d), 1.0); }`,
    }));
    earth.position.set(-19, 15, -92);
    A.scene.add(earth);
    // csészealj járőrözik
    const ufo = group(A, (g) => {
      g.mat(0, 0, 0.7);
      g.cyl(0, -0.22, 0, 0.8, 2.0, 0.3, '#8a92b8', { seg: 28 });
      g.cyl(0, 0.08, 0, 2.0, 0.9, 0.35, '#b6bede', { seg: 28 });
      g.mat(1.1, 0, 0.8);
      g.ball(0, 0.35, 0, 0.85, '#8dffb0', { seg: 18 });
      g.mat(2, 0, 0);
      for (let i = 0; i < 10; i++) g.ball(Math.cos((i / 10) * R2) * 1.78, 0.02, Math.sin((i / 10) * R2) * 1.78, 0.14, i % 2 ? '#ffd23f' : '#ff5fd0', { seg: 7 });
    });
    A.ticks.push((dt, t) => {
      dish.rotation.y = t * 0.5;
      ufo.position.set(Math.sin(t * 0.32) * 13, 7.4 + Math.sin(t * 1.1) * 0.5, -17 + Math.cos(t * 0.32) * 4);
      ufo.rotation.set(0, t * 1.4, Math.cos(t * 0.32) * 0.2);
    });
    A.ambient = { f: 'glow', colors: ['#bcd4ff', '#ffffff'], n: 4, up: 0.15 };
    return A;
  };

  // ======================= NEON JÁTÉKTEREM =======================
  G.ARENAS.neon = function () {
    const A = base({ fog: '#1c0838', fogN: 20, fogF: 88, sky: '#b08cff', gnd: '#3a1468', hemi: 0.95, key: '#ffe6ff', keyI: 1.6, rim: '#25e6ff', rimI: 1.7, post: { bloom: 0.8, thr: 0.86, sat: 1.18 } });
    sky(A, { top: '#07021c', mid: '#2a0a5a', low: '#c02a8a', cc: '#4a1a80', cloud: 0.25, night: 1, dir: [0, -0.9, -1] });
    // végtelen rács
    const grid = new T.Mesh(new T.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      uniforms: { t: A.env.uTime },
      vertexShader: 'varying vec3 w; varying float d; void main(){ vec4 q = modelMatrix * vec4(position, 1.0); w = q.xyz; vec4 e = viewMatrix * q; d = -e.z; gl_Position = projectionMatrix * e; }',
      fragmentShader: `varying vec3 w; varying float d; uniform float t;
        void main(){ vec2 p = vec2(w.x, w.z - t * 1.6) / 2.4; vec2 f = abs(fract(p - 0.5) - 0.5) / fwidth(p); float l = 1.0 - min(min(f.x, f.y) / 1.6, 1.0);
          vec2 g = abs(fract(p - 0.5) - 0.5); float b = exp(-min(g.x, g.y) * 13.0) * 0.42; vec3 c = vec3(0.06, 0.015, 0.16) + (vec3(1.0, 0.16, 0.85) * l * 1.5 + vec3(0.6, 0.08, 0.75) * b) * smoothstep(95.0, 12.0, d);
          gl_FragColor = vec4(mix(c, vec3(0.32, 0.045, 0.26), smoothstep(40.0, 120.0, d)), 1.0); }`,
    }));
    grid.position.y = -1.6;
    A.scene.add(grid);
    // csíkos nap
    const sun = new T.Mesh(new T.CircleGeometry(19, 64), new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: A.env.uTime },
      vertexShader: 'varying vec2 p; void main(){ p = position.xy / 19.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 p; uniform float t; void main(){ float y = p.y; float s = fract(y * 6.5 + t * 0.12); float cut = y < 0.25 ? step(0.12 + (0.25 - y) * 0.42, s) : 1.0;
        gl_FragColor = vec4(mix(vec3(1.5, 0.12, 0.7), vec3(1.6, 1.05, 0.2), smoothstep(-0.7, 0.8, y)), cut * smoothstep(1.0, 0.985, length(p))); }`,
    }));
    sun.position.set(0, 13, -84);
    A.scene.add(sun);
    floor(A, 8.4, (g, R) => {
      g.fillStyle = '#1b0f45';
      g.fillRect(-R, -R, R * 2, R * 2);
      const s = R / 6;
      for (let j = -6; j < 6; j++) for (let i = -6; i < 6; i++) {
        g.fillStyle = (i + j) % 2 ? '#2b1a6a' : '#20124f';
        g.fillRect(i * s + 3, j * s + 3, s - 6, s - 6);
      }
    }, (g, R) => {
      const s = R / 6, rnd = U.rng(3), cols = ['#25e6ff', '#ff3fc8', '#ffe03f', '#5dff8f'];
      for (let j = -6; j < 6; j++) for (let i = -6; i < 6; i++) {
        g.strokeStyle = '#3a1a90';
        g.lineWidth = 4;
        g.strokeRect(i * s + 3, j * s + 3, s - 6, s - 6);
        if (rnd() < 0.2) {
          g.globalAlpha = 0.5;
          g.fillStyle = cols[Math.floor(rnd() * 4)];
          g.fillRect(i * s + 10, j * s + 10, s - 20, s - 20);
          g.globalAlpha = 1;
        }
      }
      ring(g, R * 0.97, 14, '#25e6ff');
      ring(g, R * 0.9, 5, '#ff3fc8');
    }, { glow: 1.5, rough: 0.72 });
    A.mesh((g) => {
      g.cyl(0, -1.6, 0, 8.6, 8.45, 1.55, '#241058', { seg: 40, cap: false });
      g.mat(1.8, 0, 0);
      g.cyl(0, -0.5, 0, 8.6, 8.6, 0.1, '#ff3fc8', { seg: 40, cap: false });
      g.cyl(0, -1.0, 0, 8.64, 8.64, 0.08, '#25e6ff', { seg: 40, cap: false });
      g.mat(0, 0, 0);
      // drótvázas hegyek: sötét lapok, világító élek
      const rnd = U.rng(19);
      for (let i = 0; i < 18; i++) {
        const s = i % 2 ? 1 : -1, x = s * (20 + (i >> 1) * 6.5 + rnd() * 3), h = 6 + rnd() * 11, z = -44 - rnd() * 14, w = 6 + rnd() * 3;
        g.prism([[x - w, -1.6], [x + w, -1.6], [x, h]], z - 0.2, z, '#1c0a40');
        g.mat(1.4, 0, 0);
        for (const q of [-1, 1]) {
          const L = Math.hypot(w, h + 1.6);
          g.push(x + q * w / 2, (h - 1.6) / 2, z + 0.1, 0, 1, 0, q * Math.atan2(w, h + 1.6));
          g.box(0, -L / 2, 0, 0.16, L, 0.1, i % 3 ? '#25e6ff' : '#ff3fc8', { b: 0 });
          g.pop();
        }
        g.mat(0, 0, 0);
      }
      // pixelszívek és hangfalak
      for (const s of [-1, 1]) {
        g.box(s * 6.6, 0, -6.4, 1.5, 2.9, 1.2, '#150a36', { b: 0.06 });
        g.mat(1.5, 0, 0);
        for (const [y, r] of [[0.8, 0.52], [2.05, 0.38]]) { g.push(s * 6.6, y, -5.78, 0, 1, Math.PI / 2); g.cyl(0, 0, 0, r, r, 0.04, '#25e6ff', { seg: 20 }); g.pop(); }
        g.mat(0, 0, 0);
        for (const [y, r] of [[0.8, 0.44], [2.05, 0.31]]) { g.push(s * 6.6, y, -5.76, 0, 1, Math.PI / 2); g.cyl(0, 0, 0, r, r * 0.4, 0.08, '#2a1c5c', { seg: 18 }); g.pop(); }
      }
    });
    // óriás játékgépek, a képernyőn élő pixeljáték fut
    const cv = K.canvas(128, 128, () => {}), g2 = cv.getContext('2d'), map = K.tex(cv);
    map.magFilter = T.NearestFilter;
    const INV = ['00100100', '01111110', '11011011', '11111111', '10111101', '10100101', '00011000'];
    const inv = (g, x, y, p, c) => {
      g.fillStyle = c;
      INV.forEach((r, j) => { for (let i = 0; i < 8; i++) if (r[i] === '1') g.fillRect(x + i * p, y + j * p, p, p); });
    };
    let last = -1;
    A.ticks.push((dt, t) => {
      const f = Math.floor(t * 8);
      if (f === last) return;
      last = f;
      g2.fillStyle = '#0a0430';
      g2.fillRect(0, 0, 128, 128);
      const ox = Math.abs((f % 40) - 20) * 1.2;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) if ((i * 7 + j * 5 + (f >> 5)) % 6) inv(g2, 6 + ox + i * 24, 12 + j * 22 + (f % 2), 2, ['#5dff8f', '#ffe03f', '#ff3fc8'][j]);
      const px = 56 + Math.sin(f * 0.13) * 40;
      g2.fillStyle = '#25e6ff';
      g2.fillRect(px, 112, 18, 6);
      g2.fillRect(px + 7, 106, 4, 6);
      g2.fillStyle = '#ffffff';
      g2.fillRect(px + 8, 104 - ((f * 9) % 90), 3, 9);
      map.needsUpdate = true;
    });
    const screen = new T.MeshBasicMaterial({ map });
    for (const [x, z, k, ry, c] of [[-10.6, -9.4, 1.5, 0.42, '#ff3fc8'], [10.6, -9.4, 1.5, -0.42, '#25e6ff'], [-4.1, -12.4, 1.3, 0.12, '#ffe03f'], [4.1, -12.4, 1.3, -0.12, '#5dff8f']]) {
      const m = A.mesh((g) => {
        g.box(0, 0, 0, 2.6, 2.0, 2.2, '#26124f', { b: 0.08 });
        g.box(0, 2.0, -0.35, 2.6, 2.6, 1.5, '#26124f', { b: 0.08 });
        g.box(0, 4.6, 0, 2.7, 0.95, 2.0, '#3a1a78', { b: 0.08 });
        g.push(0, 1.98, 0.75, 0, 1, 0.25);
        g.box(0, 0, 0, 2.5, 0.14, 0.95, '#3a1a78', { b: 0.03 });
        g.ball(-0.6, 0.5, 0, 0.19, '#ff4f5e', { seg: 10 });
        g.cyl(-0.6, 0.1, 0, 0.05, 0.05, 0.35, '#c2c9e0', { seg: 6 });
        g.mat(1.4, 0, 0);
        for (let i = 0; i < 3; i++) g.cyl(0.2 + i * 0.36, 0.12, 0, 0.13, 0.13, 0.09, ['#ffe03f', '#5dff8f', '#25e6ff'][i], { seg: 12 });
        g.pop();
        for (const s of [-1, 1]) {
          g.box(s * 1.33, 0, 0.98, 0.08, 2.0, 0.08, c, { b: 0 });
          g.box(s * 1.33, 2.0, 0.4, 0.08, 2.6, 0.08, c, { b: 0 });
        }
        g.box(0, 4.75, 1.02, 2.3, 0.6, 0.06, c, { b: 0.02 });
        g.mat(0, 0, 0);
      });
      const s = new T.Mesh(new T.PlaneGeometry(2.15, 2.15), screen);
      s.position.set(0, 3.3, 0.42);
      s.rotation.x = -0.08;
      m.add(s);
      m.position.set(x, -1.55, z);
      m.rotation.y = ry;
      m.scale.setScalar(k);
    }
    // lebegő pixel-lények
    const bits = [['#ff3fc8', -7.6, 6.4, -11], ['#25e6ff', 7.6, 6.8, -11], ['#5dff8f', 0, 8.4, -14]].map(([c, x, y, z]) => {
      const m = group(A, (g) => {
        g.mat(1.25, 0, 0);
        INV.forEach((r, j) => { for (let i = 0; i < 8; i++) if (r[i] === '1') g.box((i - 3.5) * 0.3, (3 - j) * 0.3, 0, 0.29, 0.29, 0.29, c, { b: 0.02 }); });
      });
      m.userData.p = [x, y, z];
      return m;
    });
    A.ticks.push((dt, t) => bits.forEach((m, i) => {
      const p = m.userData.p;
      m.position.set(p[0] + Math.round(Math.sin(t * 0.7 + i * 2) * 5) * 0.2, p[1] + Math.round(Math.sin(t * 1.6 + i) * 3) * 0.13, p[2]);
      m.rotation.y = Math.sin(t * 0.8 + i) * 0.5;
    }));
    A.ambient = { f: 'glow', colors: ['#25e6ff', '#ff3fc8', '#ffe03f'], n: 6, up: 0.6 };
    return A;
  };
})(window.TT);
