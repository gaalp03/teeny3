'use strict';
// 3D szereplők: a TT2 csontvázas figurái a videokártyán animálva. Egy modell összes animációja egy kis
// lebegőpontos textúrában van; a csúcsárnyaló két kocka között átmenetet számol, animációváltáskor pedig
// összemossa a régit az újjal — így folyamatos a mozgás, és a processzort nem terheli.
// Ha egy figurának nincs modellje, a rajzolt képe jelenik meg álló lapként.
(function (TT) {
  const T = window.THREE;
  if (!T) return;
  const G = TT.g3, U = TT.U, K = G.kit;
  const M3 = TT.model3d;

  const texCache = {}; // modell-azonosító → { név: textúra }

  function identityAnim() {
    const d = new T.DataTexture(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]), 3, 1, T.RGBAFormat, T.FloatType);
    d.needsUpdate = true;
    return d;
  }

  // a modell részei textúránként összevonva, minden csúcs csontindexszel
  function buildModel(data) {
    if (data._g3) return data._g3;
    const rig = data.rig;
    const parts = rig ? rig.parts : data.parts;
    const groups = new Map();
    for (const p of parts) {
      const key = (p.tex || '-') + (p.cutout ? ':c' : '');
      let g = groups.get(key);
      if (!g) groups.set(key, (g = { tex: p.tex, cutout: !!p.cutout, list: [], nv: 0, ni: 0 }));
      const idx = M3.decode(p.idx, p.i32 ? Uint32Array : Uint16Array);
      const pos = M3.decode(p.pos, Float32Array);
      g.list.push({ p, idx, pos });
      g.nv += pos.length / 3;
      g.ni += idx.length;
    }
    const out = { groups: [], clips: {}, fps: rig ? rig.fps : 15 };
    for (const g of groups.values()) {
      const P = new Float32Array(g.nv * 3), N = new Float32Array(g.nv * 3), UV = new Float32Array(g.nv * 2);
      const BI = new Uint8Array(g.nv * 4), BW = new Uint8Array(g.nv * 4);
      const I = g.nv > 65535 ? new Uint32Array(g.ni) : new Uint16Array(g.ni);
      let vo = 0, io = 0;
      for (const { p, idx, pos } of g.list) {
        const n = pos.length / 3;
        P.set(pos, vo * 3);
        N.set(M3.decode(p.nrm, Float32Array), vo * 3);
        if (p.uv) {
          const uv = M3.decode(p.uv, Float32Array);
          for (let i = 0; i < n; i++) {
            UV[(vo + i) * 2] = uv[i * 2];
            UV[(vo + i) * 2 + 1] = 1 - uv[i * 2 + 1];
          }
        }
        if (p.bi) {
          const bi = M3.decode(p.bi, Uint16Array), bw = M3.decode(p.bw, Uint8Array);
          for (let i = 0; i < n * 4; i++) BI[vo * 4 + i] = bi[i];
          BW.set(bw, vo * 4);
        } else {
          for (let i = 0; i < n; i++) {
            BI[(vo + i) * 4] = p.slot || 0;
            BW[(vo + i) * 4] = 255;
          }
        }
        for (let i = 0; i < idx.length; i++) I[io + i] = idx[i] + vo;
        vo += n;
        io += idx.length;
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(P, 3));
      geo.setAttribute('normal', new T.BufferAttribute(N, 3));
      geo.setAttribute('uv', new T.BufferAttribute(UV, 2));
      geo.setAttribute('aBi', new T.BufferAttribute(BI, 4, false));
      geo.setAttribute('aBw', new T.BufferAttribute(BW, 4, true));
      geo.setIndex(new T.BufferAttribute(I, 1));
      geo.boundingSphere = new T.Sphere(new T.Vector3(0, 0.6, 0), 1.6);
      out.groups.push({ geo, tex: g.tex, cutout: g.cutout });
    }
    if (rig) {
      const W = rig.slots * 3;
      let H = 0;
      for (const [n, c] of Object.entries(rig.clips)) {
        out.clips[n] = { row: H, n: c.n };
        H += c.n;
      }
      const buf = new Uint16Array(W * H * 4);
      for (const [n, c] of Object.entries(rig.clips)) buf.set(M3.decode(c.m, Uint16Array), out.clips[n].row * W * 4);
      const t = new T.DataTexture(buf, W, H, T.RGBAFormat, T.HalfFloatType);
      t.needsUpdate = true;
      out.anim = t;
      out.rig = { clips: rig.clips, abilities: rig.abilities };
    } else out.anim = identityAnim();
    data._g3 = out;
    return out;
  }

  function texturesOf(id) {
    if (texCache[id]) return texCache[id];
    const m = M3.models[id];
    const out = {};
    for (const [n, img] of Object.entries(m.pics || {})) {
      if (!img) continue;
      const t = new T.Texture(img);
      t.flipY = false;
      t.colorSpace = T.SRGBColorSpace;
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.minFilter = T.LinearMipmapLinearFilter;
      t.anisotropy = 2;
      t.needsUpdate = true;
      out[n] = t;
    }
    texCache[id] = out;
    return out;
  }

  // ---------- A nem használt figurák GPU-memóriája ----------
  // Az adatok a memóriában maradnak, csak a videókártya felejti el a rég nem látott figurákat;
  // ha újra kellenek, a three.js magától feltölti őket.
  const pool = new Map(); // erőforrás → { refs, used, free }
  let clock = 0;
  function hold(key, free) {
    let r = pool.get(key);
    if (!r) pool.set(key, (r = { refs: 0, used: 0, free }));
    r.refs++;
    r.used = ++clock;
    return r;
  }
  function trimPool() {
    const max = (G.tier > 0 ? 30 : 18) * 2; // figuránként egy modell és egy textúracsomag
    if (pool.size <= max) return;
    const idle = [...pool.entries()].filter((e) => e[1].refs <= 0).sort((a, b) => a[1].used - b[1].used);
    for (const [k, r] of idle.slice(0, pool.size - max)) {
      r.free();
      pool.delete(k);
    }
  }
  G.poolSize = () => pool.size;

  const VP = `
    attribute vec4 aBi; attribute vec4 aBw;
    uniform highp sampler2D uAnim; uniform vec3 uA, uB; uniform float uX;
    void ttRow(int x, vec3 a, out vec4 r0, out vec4 r1, out vec4 r2){
      int f0 = int(a.x + 0.5), f1 = int(a.y + 0.5);
      r0 = texelFetch(uAnim, ivec2(x, f0), 0); r1 = texelFetch(uAnim, ivec2(x + 1, f0), 0); r2 = texelFetch(uAnim, ivec2(x + 2, f0), 0);
      if (a.z > 0.001) {
        r0 = mix(r0, texelFetch(uAnim, ivec2(x, f1), 0), a.z);
        r1 = mix(r1, texelFetch(uAnim, ivec2(x + 1, f1), 0), a.z);
        r2 = mix(r2, texelFetch(uAnim, ivec2(x + 2, f1), 0), a.z);
      }
    }
    mat4 ttPose(){
      vec4 a0 = vec4(0.0), a1 = vec4(0.0), a2 = vec4(0.0), r0, r1, r2;
      for (int j = 0; j < 4; j++) {
        float w = aBw[j];
        if (w <= 0.0) continue;
        int x = int(aBi[j] + 0.5) * 3;
        ttRow(x, uA, r0, r1, r2);
        if (uX > 0.001) {
          vec4 q0, q1, q2;
          ttRow(x, uB, q0, q1, q2);
          r0 = mix(r0, q0, uX); r1 = mix(r1, q1, uX); r2 = mix(r2, q2, uX);
        }
        a0 += r0 * w; a1 += r1 * w; a2 += r2 * w;
      }
      return transpose(mat4(a0, a1, a2, vec4(0.0, 0.0, 0.0, 1.0)));
    }`;

  // festések (Festőműhely): valódi arany, ezüst, neon… felület
  const PAINT = {
    gold: { c: '#ffb81f', k: 0.94, metal: 0.95, rough: 0.24, em: 0.06 },
    silver: { c: '#dfe6f2', k: 0.94, metal: 0.95, rough: 0.2, em: 0.05 },
    neon: { c: '#2bffb0', k: 0.6, metal: 0, rough: 0.5, em: 0.75 },
    shadow: { c: '#2a2140', k: 0.9, metal: 0.2, rough: 0.35, em: 0 },
    ice: { c: '#9fe4ff', k: 0.78, metal: 0.1, rough: 0.08, em: 0.16 },
    candy: { c: '#ff8cc8', k: 0.6, metal: 0, rough: 0.16, em: 0.05 },
  };

  function makeMaterial(u, map, cutout, paint, env) {
    const pt = paint && PAINT[paint];
    const mat = new T.MeshStandardMaterial({
      map: map || null, color: 0xffffff, roughness: pt ? pt.rough : 0.46, metalness: pt && !cutout ? pt.metal : 0,
      envMapIntensity: pt ? 1.25 : 0.62, side: cutout ? T.DoubleSide : T.FrontSide, alphaTest: cutout ? 0.42 : 0,
      polygonOffset: cutout, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const un = Object.assign({}, u, {
      uPaintC: { value: new T.Color(pt && !cutout ? pt.c : '#ffffff') }, uPaintK: { value: pt && !cutout ? pt.k : 0 }, uPaintE: { value: pt && !cutout ? pt.em : 0 },
      uLm: env.uLm, uLmS: env.uLmS, uLmK: env.uLmK, uNight: env.uNight,
    });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, un);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWp;' + VP)
        .replace('#include <beginnormal_vertex>', 'mat4 ttB = ttPose();\nvec3 objectNormal = mat3(ttB) * normal;')
        .replace('#include <begin_vertex>', 'vec3 transformed = (ttB * vec4(position, 1.0)).xyz;\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vWp; uniform vec3 uPaintC, uRimC, uTint, uFlashC; uniform float uPaintK, uPaintE, uFlash, uRim, uAlpha, uLmK, uNight; uniform sampler2D uLm; uniform vec4 uLmS;`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          if (uAlpha < 0.995 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > uAlpha) discard;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (uPaintK > 0.0) { float pl = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); diffuseColor.rgb = mix(diffuseColor.rgb, uPaintC * (0.45 + 0.75 * sqrt(pl)), uPaintK); }
          { float wl = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)); diffuseColor.rgb *= 1.0 - 0.36 * smoothstep(0.62, 0.98, wl); } // a hófehér részek ne égjenek ki
          diffuseColor.rgb *= uTint;`)
        .replace('#include <opaque_fragment>', `
          { float mx = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); if (mx > 0.7) outgoingLight *= (0.7 + (mx - 0.7) / (1.0 + (mx - 0.7) * 2.2)) / mx; }
          float ttF = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.2);
          outgoingLight += uRimC * ttF * uRim;
          outgoingLight += diffuseColor.rgb * texture2D(uLm, (vWp.xz - uLmS.xy) * uLmS.zw).rgb * uLmK * uNight * 0.9;
          outgoingLight += uPaintC * uPaintE * (0.4 + ttF);
          outgoingLight = mix(outgoingLight, uFlashC, uFlash);
          #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'ttActor' + (cutout ? 'c' : '');
    // árnyék: ugyanaz a csontváz
    const dep = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide, map: cutout ? map : null, alphaTest: cutout ? 0.42 : 0 });
    dep.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, un);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + VP)
        .replace('#include <begin_vertex>', 'vec3 transformed = (ttPose() * vec4(position, 1.0)).xyz;');
    };
    dep.customProgramCacheKey = () => 'ttActorD' + (cutout ? 'c' : '');
    return { mat, dep };
  }

  const defaultEnv = K.makeEnv();

  class Actor {
    // o: { h: magasság világegységben, paint, env, shadow, noBlob }
    constructor(id, o) {
      o = o || {};
      this.id = id;
      this.o = o;
      this.fig = (TT.FIG && TT.FIG[id]) || (TT.NPC_LOOKS && TT.NPC_LOOKS[id] ? { id, look: TT.NPC_LOOKS[id].look } : { id, look: {} });
      this.look = this.fig.look || {};
      this.h = (o.h || 1.7) * (this.look.scale || 1);
      this.root = new T.Group();
      this.body = new T.Group(); // mozdulatok (dőlés, ugrás, lapulás)
      this.root.add(this.body);
      this.u = {
        uAnim: { value: null }, uA: { value: new T.Vector3() }, uB: { value: new T.Vector3() }, uX: { value: 0 },
        uFlash: { value: 0 }, uFlashC: { value: new T.Color('#ffffff') }, uRim: { value: o.rim != null ? o.rim : 0.35 }, uRimC: { value: new T.Color(o.rimC || '#cfe0ff') }, uTint: { value: new T.Color('#ffffff') }, uAlpha: { value: 1 },
      };
      this.heading = 0; // 0 = a kamera (+Z) felé néz
      this.t = Math.random() * 3;
      this.anim = { name: 'idle' };
      this.clip = null;
      this.fade = 0;
      this.paint = o.paint || null;
      this.blob = null;
      if (!o.noBlob) {
        this.blob = K.blob(0.42 * this.h / 1.7 * 1.25);
        this.blob.position.y = 0.02;
        this.root.add(this.blob);
      }
      this.build();
    }

    build() {
      const has = TT.settings.fig3d !== false && M3 && M3.models[this.id] !== undefined || (M3 && M3.lazy[this.id]);
      if (has && M3.lazy[this.id]) M3.has(this.id); // az átszínezett változat most készül el
      const model = M3 && TT.settings.fig3d !== false && M3.models[this.id];
      if (this.mesh) {
        this.body.remove(this.mesh);
        this.disposeMats();
      }
      this.mats = [];
      this.mesh = new T.Group();
      this.body.add(this.mesh);
      if (!model) {
        this.flat = true;
        this.waiting = !!(M3 && (M3.pending || 0) > 0 || this.id in (TT.SKINS3D || {}));
        this.buildFlat();
        return;
      }
      this.flat = false;
      this.waiting = false;
      const env = this.o.env || defaultEnv;
      const B = buildModel(model.data);
      const tx = texturesOf(this.id);
      this.B = B;
      this.held = [
        hold(B, () => {
          for (const g of B.groups) g.geo.dispose();
          B.anim.dispose();
        }),
        hold(tx, () => {
          for (const t of Object.values(tx)) t.dispose();
        }),
      ];
      trimPool();
      this.u.uAnim.value = B.anim;
      for (const g of B.groups) {
        const { mat, dep } = makeMaterial(this.u, g.tex ? tx[g.tex] : null, g.cutout, this.paint, env);
        const m = new T.Mesh(g.geo, mat);
        m.customDepthMaterial = dep;
        m.castShadow = this.o.shadow !== false && !g.cutout;
        m.receiveShadow = this.o.receive !== false;
        this.mats.push(mat, dep);
        this.mesh.add(m);
      }
      // a TT2 modelljei bal sodrású térben vannak: tükrözve kerülnek ide
      this.mesh.scale.set(-this.h, this.h, this.h);
      this.setAnim(this.anim, true);
    }

    buildFlat() {
      const S = 256;
      const c = TT.makeCanvas(S, S);
      const g = c.getContext('2d');
      const s = (S * 0.8) / 104 / (this.look.scale || 1);
      TT.art.drawFigure(g, this.fig, S / 2, S * 0.96, s, { t: 0.4, pedestal: false, paint: this.paint });
      const t = K.tex(c);
      const mat = new T.MeshLambertMaterial({ map: t, alphaTest: 0.4, side: T.DoubleSide, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.22 });
      const H = this.h / 0.8;
      const m = new T.Mesh(new T.PlaneGeometry(H, H), mat);
      m.position.y = H / 2 - H * 0.04;
      m.castShadow = this.o.shadow !== false;
      this.mats.push(mat);
      this.mesh.add(m);
    }

    // anim: { name: 'idle'|'ability'|'hurt'|'ko'|'stun'|'cheer'|'enter', slot, p (0..1), t (mp), speed }
    setAnim(a, instant) {
      const prev = this.anim;
      this.anim = a;
      if (a.t != null) this.t = a.t;
      else if (!prev || prev.name !== a.name || prev.slot !== a.slot) this.t = a.t0 || 0;
      if (this.flat || !this.B || !this.B.rig) return;
      const pick = M3.pickClip(this.B.rig, Object.assign({ t: this.t }, a));
      const name = this.B.clips[pick.name] ? pick.name : 'idle';
      if (this.clip !== name) {
        if (this.clip && !instant) {
          this.u.uB.value.copy(this.u.uA.value);
          this.fade = 1;
        }
        this.clip = name;
      }
      this.pick = pick;
    }

    applyFrame() {
      if (this.flat || !this.B || !this.B.rig || !this.pick) return;
      const c = this.B.clips[this.clip];
      if (!c) return;
      const n = c.n;
      let ft, loop = false;
      if (this.anim.p != null) ft = U.clamp(this.anim.p, 0, 1) * (n - 1);
      else {
        ft = Math.max(0, this.t) * this.B.fps;
        if (this.pick.once) ft = Math.min(n - 1, ft);
        else {
          ft %= n;
          loop = true;
        }
      }
      const f0 = Math.floor(ft), f1 = f0 + 1 < n ? f0 + 1 : loop ? 0 : f0;
      this.u.uA.value.set(c.row + f0, c.row + f1, ft - f0);
      this.u.uX.value = this.fade > 0 ? U.ease.inOutQuad(this.fade) : 0;
    }

    update(dt) {
      if (this.waiting && M3 && (M3.models[this.id] || M3.lazy[this.id])) this.build();
      this.t += dt * (this.anim.speed || 1);
      if (this.fade > 0) this.fade = Math.max(0, this.fade - dt / 0.16);
      this.applyFrame();
      const turn = this.flat ? 0 : this.B && this.B.rig ? Math.PI / 4 : 0;
      this.mesh.rotation.y = this.flat ? Math.max(-0.7, Math.min(0.7, this.heading)) : this.heading + turn;
      if (this.flat) this.mesh.scale.x = Math.sin(this.heading) < -0.05 ? -1 : 1;
    }

    // játékfigurás járás: apró ugrások billegéssel, földet éréskor lapulás
    walk(phase, k, run) {
      const s = Math.abs(Math.sin(phase));
      const hop = s * (run ? 0.2 : 0.13) * this.h * k;
      this.body.position.y = hop;
      this.body.rotation.z = Math.cos(phase) * 0.09 * k;
      this.body.rotation.x = (run ? 0.17 : 0.08) * k;
      const sq = 1 - (1 - s) * (1 - s) * 0.09 * k;
      this.body.scale.set(1 + (1 - sq) * 0.7, sq, 1 + (1 - sq) * 0.7);
    }

    set flash(v) { this.u.uFlash.value = v; }
    set alpha(v) {
      this.u.uAlpha.value = v;
      if (this.blob) this.blob.visible = v > 0.4;
    }
    set tint(c) { this.u.uTint.value.set(c); }
    setPaint(p) {
      p = p || null;
      if (p === this.paint) return;
      this.paint = p;
      this.build();
    }
    set shadow(on) {
      for (const m of this.mesh.children) if (!m.material.alphaTest || this.flat) m.castShadow = on;
    }

    disposeMats() {
      for (const r of this.held || []) r.refs--;
      this.held = null;
      for (const m of this.mats || []) {
        if (this.flat && m.map) m.map.dispose();
        m.dispose();
      }
    }
    dispose() {
      if (this.root.parent) this.root.parent.remove(this.root);
      this.disposeMats();
    }
  }

  G.Actor = Actor;
  G.PAINT3D = PAINT;
})(window.TT);
