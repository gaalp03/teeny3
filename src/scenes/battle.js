'use strict';
// Harcrendszer: valós idejű, töltődő támadások, blokk/tökéletes blokk, csere, szuper.
// A Combat osztály tiszta logika (szimulálható), a jelenet rajzol és kezeli a bemenetet.
(function (TT) {
  const U = TT.U;
  const D = TT.D;
  const PERFECT_WINDOW = 0.36;
  const EASY_WINDOW = 0.5;
  // a tökéletes blokk ablaka a nehézség szerint (a Blokk-edzés is ezt használja, hogy ugyanazt az időzítést tanítsa)
  TT.perfectWindow = () => (TT.settings.difficulty === 'easy' ? EASY_WINDOW : PERFECT_WINDOW);
  const KNOCK_T = 0.3;
  // Krypto kellék: a TT2 kiegészítő 3D modellje (ha a saját APK-ból megvan), beugrik, harap, elszalad
  const KRYPTO = { id: 'acc_krypto' };
  const KRYPTO_BITE = 0.28, KRYPTO_DUR = 1.4;
  // Lámpás-gyűrű: a TT2 zöld lámpása lebeg a figura mellett, amíg a pajzs tart
  const LANTERN = { id: 'acc_lantern' }; // találatkor a visszalökés hossza (mp)
  const SWAP_CD = 3.5;

  // ======================= LOGIKA =======================
  function mkFighter(id, lvl, side, idx, stars, mult) {
    const fig = TT.FIG[id];
    const st = TT.statsFor(fig, lvl, stars, mult);
    const passive = TT.passiveOf(fig);
    return {
      id, fig, lvl, st, side, idx, stars: stars || 0, passive,
      maxHp: st.hp, hp: st.hp, ghost: st.hp,
      moves: fig.moves.map((m, i) => ({ m: TT.figMove(fig, i), c: Math.random() * 0.3 + (i === 0 ? 0.45 : 0.1) })),
      sup: TT.MOVES[fig.sup],
      superM: passive === 'firstwind' ? 40 : 0,
      status: passive === 'shieldstart' ? { shield: { t: 60, v: Math.round(st.hp * 0.12), max: 60 } } : {},
      stun: 0, guard: 100, blocking: false, blockT: 0, blockCd: 0, pw: PERFECT_WINDOW,
      action: null, alive: true, koT: 0,
      // animáció
      x: 0, y: 0, hurtT: 0, flashT: 0,
    };
  }

  class Combat {
    constructor(teamA, teamB, opts, emit) {
      opts = opts || {};
      this.emit = emit || (() => {});
      this.sides = [teamA, teamB].map((team, s) => {
        const syn = TT.synergy(team.map((t) => t.id));
        return {
          idx: s, synergy: syn,
          fighters: team.map((t, i) => mkFighter(t.id, t.lvl, s, i, t.stars, syn && TT.FIG[t.id].team === syn.team ? 1 + syn.bonus : 1)),
          active: 0, swapCd: 0, swapAnim: 0, koWait: 0,
        };
      });
      this.time = 0;
      this.started = false;
      this.winner = null;
      this.ai = [opts.aiA != null ? new AI(opts.aiA) : null, new AI(opts.ai != null ? opts.ai : 0.4)];
      this.aiPaused = false;
    }
    act(s) {
      const side = this.sides[s];
      return side.fighters[side.active];
    }
    opp(s) {
      return this.act(1 - s);
    }
    canAct(f) {
      const side = this.sides[f.side];
      return this.started && this.winner == null && f.alive && !f.action && f.stun <= 0 && side.swapAnim <= 0 && side.fighters[side.active] === f;
    }

    useMove(s, slot) {
      const f = this.act(s);
      if (!this.canAct(f)) return false;
      let move;
      if (slot === 'super') {
        if (f.superM < 100) return false;
        f.superM = 0;
        move = f.sup;
      } else {
        const mv = f.moves[slot];
        if (!mv || mv.c < 1) return false;
        mv.c = 0;
        move = mv.m;
      }
      f.blocking = false;
      this.startAction(f, move, slot === 'super', slot);
      return true;
    }

    // Harcmódok (modes.js): azonnali támadás töltés nélkül. o: { at (mp az első találatig), windup, mul (sebzésszorzó), mode }
    force(s, slot, o) {
      const f = this.act(s);
      if (!this.canAct(f)) return null;
      const move = slot === 'super' ? f.sup : f.moves[slot].m;
      if (slot === 'super') f.superM = 0;
      f.blocking = false;
      const lead = move.kind === 'beam' ? 0.08 : move.kind === 'slam' ? 0.2 : move.kind === 'shot' || (move.kind === 'multi' && !move.melee) ? 0.3 : 0.12;
      this.startAction(f, move, slot === 'super', slot, Object.assign({}, o, { windup: o.at != null ? Math.max(0.08, o.at - lead) : o.windup }));
      return f.action;
    }
    // mozdulat nélküli találat (eltalált lövedék, meteor)
    poke(s, slot, power, o) {
      const f = this.act(s), d = this.act(1 - s);
      if (!this.started || this.winner != null || !f.alive || !d.alive) return false;
      const move = f.moves[slot].m;
      this.resolveHit(f, Object.assign({ move, hits: [0], isSuper: false, kind: move.kind, melee: false, slot, mul: (power * (move.hits || 1)) / move.power }, o), 0);
      return true;
    }

    startAction(f, move, isSuper, slot, o) {
      const a = Object.assign({ move, t: 0, windup: move.windup, hits: [], hi: 0, launched: false, isSuper, kind: move.kind, slot }, o);
      if (a.windup == null) a.windup = move.windup;
      move = Object.assign({}, move, { windup: a.windup });
      if (isSuper) {
        const side = this.sides[f.side];
        const partner = side.fighters.find((o) => o !== f && o.alive && TT.comboOf(f.id, o.id));
        if (partner) a.combo = { partner, name: TT.comboOf(f.id, partner.id) };
      }
      const n = move.hits || 1;
      if (move.kind === 'self') a.hits = [move.windup];
      else if (move.kind === 'shot' || (move.kind === 'multi' && !move.melee)) {
        for (let i = 0; i < n; i++) a.hits.push(move.windup + 0.3 + i * 0.11);
      } else if (move.kind === 'beam') {
        for (let i = 0; i < n; i++) a.hits.push(move.windup + 0.08 + i * 0.1);
      } else if (move.kind === 'slam') a.hits = [move.windup + 0.2];
      else for (let i = 0; i < n; i++) a.hits.push(move.windup + 0.12 + i * 0.13);
      a.melee = move.kind === 'melee' || !!move.melee;
      a.end = a.hits[a.hits.length - 1] + (a.melee ? 0.34 : 0.24);
      f.action = a;
      this.emit('windup', { f, move: a.move, a });
    }

    setBlock(s, on) {
      const f = this.act(s);
      if (!f) return;
      if (on) {
        if (!f.blocking && f.blockCd <= 0 && f.alive && !f.action && f.stun <= 0 && f.guard > 5 && this.sides[s].swapAnim <= 0 && this.started && this.winner == null) {
          f.blocking = true;
          f.blockT = 0;
        }
      } else if (f.blocking) {
        f.blocking = false;
        f.blockCd = 0.18;
      }
    }

    swap(s, benchSlot) {
      const side = this.sides[s];
      const cur = side.fighters[side.active];
      const bench = side.fighters.map((f, i) => i).filter((i) => i !== side.active);
      const target = bench[benchSlot];
      if (target == null) return false;
      const nf = side.fighters[target];
      if (!nf.alive || side.swapCd > 0 || side.swapAnim > 0 || this.winner != null || !this.started) return false;
      if (cur.alive && (cur.action || cur.stun > 0)) return false;
      this.doSwap(side, target, true);
      return true;
    }

    doSwap(side, target, manual) {
      const cur = side.fighters[side.active];
      cur.blocking = false;
      cur.action = null;
      cur.status = {};
      side.active = target;
      side.swapAnim = 0.4;
      if (manual) side.swapCd = SWAP_CD;
      const nf = side.fighters[target];
      nf.blocking = false;
      nf.stun = 0;
      nf.enterT = 0; // a 3D figura beugrás-animációja
      this.emit('swap', { side: side.idx, from: cur, to: nf });
    }

    applyStatus(f, s, d, v, src) {
      if (!f.alive) return;
      if (s === 'stun') {
        f.stun = Math.max(f.stun, d);
        f.blocking = false;
        if (f.action) f.action = null;
      } else {
        const cur = f.status[s];
        f.status[s] = { t: Math.max(cur ? cur.t : 0, d), v: v != null ? v : cur ? cur.v : 0, max: Math.max(cur ? cur.max : 0, d) };
      }
      this.emit('status', { f, s, src });
    }

    damage(def, amount) {
      const sh = def.status.shield;
      if (sh && sh.v > 0) {
        const ab = Math.min(sh.v, amount);
        sh.v -= ab;
        amount -= ab;
        if (sh.v <= 0) delete def.status.shield;
      }
      def.hp -= amount;
      if (def.hp <= 0 && def.alive) this.ko(def);
      return amount;
    }

    ko(f) {
      f.hp = 0;
      f.alive = false;
      f.action = null;
      f.blocking = false;
      f.status = {};
      f.koT = 0;
      this.sides[f.side].koWait = 1.0;
      this.emit('ko', { f });
    }

    resolveHit(att, a, hitIdx) {
      const move = a.move;
      const def = this.opp(att.side);
      if (!def || !def.alive || !att.alive) return;
      const per = move.power / (move.hits || 1);
      const atkMul = (att.status.atkUp ? 1.3 : 1) * (att.status.weak ? 0.72 : 1);
      const defMul = (def.status.defUp ? 0.65 : 1) * (def.status.mark ? 1.25 : 1);
      const typeM = TT.typeMult(att.fig.type, def.fig.type);
      const rarM = TT.rarityMult(att.fig.rarity, def.fig.rarity);
      // szerencse: kitérés
      if (a.res === 'dodge' || (def.passive === 'lucky' && !def.blocking && Math.random() < 0.1)) {
        this.emit('dodge', { att, def, move, a, hitIdx });
        return;
      }
      let crit = a.crit || Math.random() < (move.crit || (att.fig.type === 'speed' ? 0.1 : 0.06)) + (att.passive === 'crit' ? 0.12 : 0);
      let dmg = per * 1.35 * att.st.lf * Math.pow(att.st.atk / def.st.def, 0.6) * typeM * rarM * atkMul * defMul * U.rand(0.92, 1.08);
      if (crit) dmg *= 1.5;
      if (att.passive === 'berserk' && att.hp < att.maxHp * 0.35) dmg *= 1.3;
      if (def.passive === 'armor') dmg *= 0.88;
      if (a.combo) dmg *= 1.3;
      if (a.mul != null) dmg *= a.mul;
      let perfect = false, blocked = false, broke = false;
      if (a.res === 'block') {
        // harcmódban a mozdulat dönti el, sikerült-e a védés
        blocked = true;
        dmg *= 0.3;
        crit = false;
      } else if (def.blocking || a.res === 'perfect') {
        if (a.res === 'perfect' || def.blockT <= def.pw || def.perfectChain) {
          perfect = true;
          def.perfectChain = def.blocking;
          dmg *= a.isSuper ? 0.2 : 0;
          crit = false;
          def.superM = Math.min(100, def.superM + 12);
          if (a.melee && hitIdx === a.hits.length - 1 && !a.isSuper) this.applyStatus(att, 'stun', 0.7, null, 'counter');
        } else {
          blocked = true;
          dmg *= 0.3;
          crit = false;
          def.guard -= per * 1.5;
          if (def.guard <= 0) {
            def.guard = 0;
            broke = true;
            blocked = false;
            dmg /= 0.3;
            def.blocking = false;
            this.applyStatus(def, 'stun', 1.2, null, 'guardbreak');
          }
        }
      }
      dmg = Math.round(dmg);
      const dealt = this.damage(def, dmg);
      this.checkPhase(def);
      if (att.passive === 'vampire' && dmg > 0 && att.alive) att.hp = Math.min(att.maxHp, att.hp + dmg * 0.1);
      if (def.passive === 'thorns' && a.melee && dmg > 0 && !perfect && att.alive) {
        const back = Math.max(1, Math.round(dmg * 0.15));
        this.damage(att, back);
        this.emit('thorns', { f: att, amount: back });
      }
      att.superM = Math.min(100, att.superM + ((dmg / def.maxHp) * 75 + (perfect ? 0 : 1.5)) * (att.passive === 'leader' ? 1.2 : 1));
      def.superM = Math.min(100, def.superM + (dmg / def.maxHp) * 45);
      def.hurtT = perfect ? 0 : 0.28;
      def.flashT = perfect ? 0 : 0.12;
      this.emit('hit', { att, def, dmg, dealt, perfect, blocked, broke, crit, typeM, rarM, move, a, hitIdx, last: hitIdx === a.hits.length - 1 });
      if (hitIdx === 0 && def.alive) {
        for (const e of move.eff) {
          if (e.self) continue;
          const p = perfect ? 0 : blocked ? e.p * 0.4 : e.p;
          if (Math.random() < p) this.applyStatus(def, e.s, e.d * (att.passive === 'burnplus' ? 1.4 : 1), e.v, 'hit');
        }
      }
    }

    // Kellék használata az aktív figurán
    useItem(s, item) {
      const f = this.act(s);
      if (!f || !f.alive || !this.started || this.winner != null) return false;
      if (item === 'pizza') {
        const h = Math.round(f.maxHp * 0.3);
        f.hp = Math.min(f.maxHp, f.hp + h);
        this.emit('heal', { f, amount: h });
      } else if (item === 'energy') {
        const before = f.superM;
        f.superM = Math.min(100, f.superM + 50);
        if (before < 100 && f.superM >= 100) this.emit('superReady', { f });
      } else if (item === 'cleanse') {
        for (const k of Object.keys(f.status)) if (!TT.STATUS[k].good) delete f.status[k];
        f.stun = 0;
      } else if (item === 'krypto') {
        const e = this.act(1 - s);
        if (!e || !e.alive) return false;
        const dmg = this.damage(e, Math.round(e.maxHp * 0.1));
        this.emit('item', { f, item, target: e, dmg });
        this.applyStatus(e, 'stun', 0.8, null, 'item');
        return true;
      } else if (item === 'lantern') {
        this.applyStatus(f, 'shield', 12, Math.round(f.maxHp * 0.2), 'item');
      }
      this.emit('item', { f, item });
      return true;
    }

    checkPhase(f) {
      if (!f.boss || f.phase2 || !f.alive || f.hp > f.maxHp * 0.5) return;
      f.phase2 = true;
      this.applyStatus(f, 'shield', 12, Math.round(f.maxHp * 0.15), 'phase');
      this.applyStatus(f, 'atkUp', 10, null, 'phase');
      this.applyStatus(f, 'haste', 10, null, 'phase');
      f.superM = Math.min(100, f.superM + 35);
      this.emit('phase', { f });
    }

    applySelf(f, move) {
      if (move.heal) {
        const h = Math.round(f.maxHp * move.heal);
        f.hp = Math.min(f.maxHp, f.hp + h);
        this.emit('heal', { f, amount: h });
      }
      if (move.shield) this.applyStatus(f, 'shield', 10, Math.round(f.maxHp * move.shield), 'self');
      for (const e of move.eff) if (e.self) this.applyStatus(f, e.s, e.d, e.v, 'self');
    }

    updateAction(f, dt) {
      const a = f.action;
      a.t += dt;
      if (!a.launched && a.t >= a.windup) {
        a.launched = true;
        this.emit('launch', { f, move: a.move, a, target: this.opp(f.side) });
        if (a.kind === 'self') this.applySelf(f, a.move);
      }
      while (f.action === a && a.hi < a.hits.length && a.t >= a.hits[a.hi]) {
        if (a.kind !== 'self') this.resolveHit(f, a, a.hi);
        a.hi++;
        // saját erősítés az utolsó ütés után akkor is, ha az ellenfél már kiesett vagy kitért
        if (a.hi === a.hits.length && a.kind !== 'self' && f.alive) {
          for (const e of a.move.eff) if (e.self) this.applyStatus(f, e.s, e.d, e.v, 'self');
        }
      }
      if (f.action === a && a.t >= a.end) f.action = null;
    }

    tickStatus(f, dt, active) {
      for (const k of Object.keys(f.status)) {
        const st = f.status[k];
        st.t -= dt;
        if (st.t <= 0) delete f.status[k];
      }
      if (!active || !f.alive) return;
      if (f.status.burn) this.damage(f, f.maxHp * 0.025 * dt);
      if (f.status.poison) this.damage(f, f.maxHp * 0.035 * dt);
      if (f.status.regen && f.alive) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.02 * dt);
      if (f.passive === 'regen' && f.alive) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.006 * dt);
    }

    update(dt) {
      if (this.winner != null) {
        for (const side of this.sides) for (const f of side.fighters) {
          if (f.action) this.updateAction(f, dt);
          f.koT += dt;
        }
        return;
      }
      this.time += dt;
      for (const side of this.sides) {
        side.swapCd = Math.max(0, side.swapCd - dt);
        side.swapAnim = Math.max(0, side.swapAnim - dt);
        const act = side.fighters[side.active];
        for (const f of side.fighters) {
          f.koT += dt;
          if (!f.alive) continue;
          const isAct = f === act;
          this.tickStatus(f, dt, isAct);
          if (!f.alive) continue;
          f.blockCd = Math.max(0, f.blockCd - dt);
          if (isAct && f.stun > 0) {
            f.stun -= dt;
            continue;
          }
          let rate = 0.85 + (f.st.spd - 10) * 0.015;
          if (!isAct) rate *= 0.6;
          if (f.status.slow) rate *= 0.55;
          if (f.status.haste) rate *= 1.5;
          if (f.passive === 'swift') rate *= 1.1;
          if (f.blocking) rate *= 0.5;
          for (const mv of f.moves) {
            if (mv.c < 1) {
              mv.c = Math.min(1, mv.c + (dt * rate) / mv.m.charge);
              if (mv.c >= 1 && isAct) this.emit('ready', { f, mv });
            }
          }
          if (isAct) {
            const before = f.superM;
            f.superM = Math.min(100, f.superM + dt * 1.2);
            if (before < 100 && f.superM >= 100) this.emit('superReady', { f });
            if (f.blocking) {
              f.blockT += dt;
              if (f.blockT > 0.6) f.perfectChain = false;
            } else {
              f.perfectChain = false;
              f.guard = Math.min(100, f.guard + dt * 22);
            }
          }
        }
        if (act.alive && act.action) this.updateAction(act, dt);
      }
      // kiesett figura cseréje
      for (const side of this.sides) {
        const act = side.fighters[side.active];
        if (!act.alive) {
          side.koWait -= dt;
          if (side.koWait <= 0) {
            const order = [1, 2].map((k) => (side.active + k) % side.fighters.length);
            const next = side.fighters.findIndex((f, i) => f.alive && order.includes(i));
            if (next >= 0) this.doSwap(side, next, false);
          }
        }
      }
      // győztes
      for (const side of this.sides) {
        if (side.fighters.every((f) => !f.alive)) {
          this.winner = 1 - side.idx;
          this.emit('end', { winner: this.winner });
          return;
        }
      }
      if (!this.aiPaused) {
        for (let s = 0; s < 2; s++) if (this.ai[s]) this.ai[s].update(dt, this, s);
      }
    }
  }

  // ======================= MESTERSÉGES INTELLIGENCIA =======================
  class AI {
    // pilot: a játékos AUTO módja — ugyanaz a döntéshozó, de rendesen védekezik és időben cserél
    constructor(skill, pilot) {
      this.k = U.clamp(skill, 0, 1);
      this.pilot = !!pilot;
      this.think = 0.8;
      this.plan = null;
      // kellékek (pizzaszelet): a főellenfelek kapnak egyet, ha nagy a baj, megeszik
      this.items = 0;
      // (kiegyensúlyozva: korábban az ellenfél az ütések ~40-60%-át blokkolta, és minden feltöltött
      // támadását azonnal elsütötte — embernek túl nehéz volt)
      this.react = 0.6 - this.k * 0.3;
      this.blockChance = 0.05 + this.k * 0.32;
      this.perfectChance = this.k * 0.2;
      this.aggr = 0.35 + this.k * 0.35;
      this.interval = 0.8 - this.k * 0.3;
      if (pilot) {
        this.blockChance = 0.55;
        this.perfectChance = 0.35;
      }
    }
    update(dt, c, s) {
      const me = c.act(s);
      const op = c.opp(s);
      if (!me || !me.alive) return;
      const side = c.sides[s];
      const oa = op && op.alive ? op.action : null;
      // blokk tervezése a bejövő támadásra
      if (oa && oa.kind !== 'self' && oa.hi < oa.hits.length) {
        if (this.plan == null || this.plan.a !== oa) {
          const block = Math.random() < this.blockChance * (oa.isSuper || oa.move.charged ? 1.25 : 1);
          const perfect = Math.random() < this.perfectChance;
          const first = oa.hits[0];
          this.plan = {
            a: oa, block,
            startAt: perfect ? first - U.rand(0.08, 0.22) : Math.min(first - 0.05, oa.t + this.react + U.rand(0, 0.2)),
            until: oa.hits[oa.hits.length - 1] + 0.05,
          };
        }
        const p = this.plan;
        if (p.block) {
          if (oa.t >= p.startAt && oa.t <= p.until) c.setBlock(s, true);
          if (oa.hits[0] - oa.t < 0.9) return;
        }
      } else if (me.blocking) {
        c.setBlock(s, false);
        this.plan = null;
      }
      this.think -= dt;
      if (this.think > 0 || !c.canAct(me)) return;
      this.think = this.interval * U.rand(0.7, 1.4);
      if (this.items > 0 && me.hp / me.maxHp < 0.3 && Math.random() < 0.5 && c.useItem(s, 'pizza')) {
        this.items--;
        return;
      }
      // csere, ha nagy a baj
      if (me.hp / me.maxHp < 0.28 && side.swapCd <= 0 && Math.random() < (this.pilot ? 0.8 : this.k * 0.35)) {
        const bench = side.fighters.map((f, i) => i).filter((i) => i !== side.active);
        const slot = bench.findIndex((i) => side.fighters[i].alive && side.fighters[i].hp / side.fighters[i].maxHp > 0.5);
        if (slot >= 0 && c.swap(s, slot)) return;
      }
      if (me.superM >= 100 && Math.random() < 0.3 + this.k * 0.5) {
        c.useMove(s, 'super');
        return;
      }
      const ready = me.moves.map((mv, i) => ({ mv, i })).filter((o) => o.mv.c >= 1);
      if (!ready.length) return;
      const heal = ready.find((o) => o.mv.m.heal);
      if (heal && me.hp / me.maxHp < 0.5) {
        c.useMove(s, heal.i);
        return;
      }
      const selfs = ready.filter((o) => o.mv.m.kind === 'self' && !o.mv.m.heal);
      if (selfs.length && Math.random() < 0.6) {
        c.useMove(s, selfs[0].i);
        return;
      }
      const atks = ready.filter((o) => o.mv.m.kind !== 'self').sort((x, y) => y.mv.m.power - x.mv.m.power);
      if (atks.length && Math.random() < this.aggr) {
        // néha kivár egy erősebb támadásra
        const pick = Math.random() < 0.75 ? atks[0] : U.pick(atks);
        c.useMove(s, pick.i);
      }
    }
  }

  TT.Combat = Combat;
  TT.AI = AI;

  // ======================= JELENET =======================
  const SLOTS = [
    [{ x: 300, y: 400, s: 1.55 }, { x: 150, y: 355, s: 0.9 }, { x: 62, y: 372, s: 0.9 }],
    [{ x: 660, y: 400, s: 1.55 }, { x: 810, y: 355, s: 0.9 }, { x: 898, y: 372, s: 0.9 }],
  ];
  const STATUS_LBL = { burn: 'ÉG', poison: 'MÉ', slow: 'S-', stun: 'KÁ', weak: 'E-', mark: 'CÉ', shield: 'PA', atkUp: 'E+', defUp: 'V+', regen: 'HP+', haste: 'S+' };

  // a rajzolt (2D) becsapódás-effektek csak akkor kellenek, ha nem a 3D színpad fut
  const fx2 = {
    burst(...a) { if (!scene.f3) TT.fx.burst(...a); },
    ring(...a) { if (!scene.f3) TT.fx.ring(...a); },
  };

  const scene = {
    // 3D színpad (g3/arena3.js); ha a WebGL nem megy, a régi rajzolt út marad
    stage3d() {
      if (!TT.g3 || !TT.g3.Fight || !TT.g3.enabled() || !this.c) return null;
      if (!this.f3 || this.f3.c !== this.c) {
        if (this.f3) this.f3.dispose();
        this.f3 = null;
        this.f3 = new TT.g3.Fight(this);
        this.f3.c = this.c;
      }
      return this.f3.stage;
    },
    exit() {
      if (this.f3) this.f3.dispose();
      this.f3 = null;
    },
    enter(p) {
      if (this.f3) this.f3.dispose();
      this.f3 = null;
      this.toastY = null;
      this.p = p;
      // nehézség: az ellenfél szintje és ügyessége
      // könnyűn a saját Titánjaid tökéletes blokk ablaka is szélesebb
      const DIFF = { easy: { lvl: -2, ai: -0.18, xp: 0.9, pw: EASY_WINDOW }, normal: { lvl: 0, ai: 0, xp: 1 }, hard: { lvl: 2, ai: 0.12, xp: 1.25 } };
      const df = DIFF[TT.settings.difficulty || 'normal'] || DIFF.normal;
      this.diff = df;
      const en = Object.assign({}, p.enemy, {
        ai: U.clamp((p.enemy.ai || 0.4) + (p.tutorial ? 0 : df.ai), 0, 0.95),
        team: p.enemy.team.map((t) => Object.assign({}, t, { lvl: U.clamp(t.lvl + (p.tutorial ? 0 : df.lvl), 1, TT.MAX_LVL) })),
      });
      this.en = en;
      this.bg = en.bg || 'dome';
      // éjjel a szabadtéri terepek besötétülnek (a fedett arénákban nincs különbség)
      this.night = !!p.night && ['street', 'park', 'beach', 'tower'].includes(this.bg);
      const pteam = (p.playerTeam || TT.save.team).filter((id) => TT.save.owned[id]).map((id) => ({ id, lvl: TT.save.owned[id].lvl, stars: TT.starsOf(id) }));
      this.dark = this.night ? (TT.scenes.world && TT.scenes.world.darkness ? Math.max(0.6, TT.scenes.world.darkness()) : 1) : 0;
      this.c = new Combat(pteam, en.team, { ai: en.ai }, (type, d) => this.onEvent(type, d));
      if (df.pw && !p.tutorial) for (const f of this.c.sides[0].fighters) f.pw = df.pw;
      if (TT.audio.isBossTune(en.music)) {
        for (const f of this.c.sides[1].fighters) if (f.id === en.who) f.boss = true;
        // a főellenfél egy pizzaszeletet is hozott magával: nehéz fokozaton mindig, normálon csak akkor,
        // ha a csapatod szintje legalább akkora, mint az övé (hogy ne nehezítse a már amúgy is kemény harcokat)
        const avg = (arr) => arr.reduce((a, t) => a + t.lvl, 0) / arr.length;
        const diff = TT.settings.difficulty || 'normal';
        if (!p.tutorial && (diff === 'hard' || (diff === 'normal' && avg(pteam) >= avg(en.team)))) this.c.ai[1].items = 1;
      }
      if (p.hpFrac) {
        for (const f of this.c.sides[0].fighters) {
          const fr = p.hpFrac[f.id];
          if (fr != null) f.hp = f.ghost = Math.max(1, Math.round(f.maxHp * fr));
        }
      }
      this.itemsUsed = 0;
      this.itemLimit = p.noItems ? 0 : TT.ITEMS_PER_BATTLE;
      this.forfeit = false;
      this.t = 0;
      this.state = 'intro';
      this.projectiles = [];
      this.beams = [];
      this.banners = [];
      this.waves = [];
      this.auras = [];
      this.tip = null;
      this.tipsShown = {};
      this.results = null;
      this.menu = new TT.ui.Menu();
      this.flashT = 0;
      this.superCine = null;
      this.blockHeld = false;
      for (let s = 0; s < 2; s++) this.layout(s, true);
      // a bemutatkozás és a VS alatt a TT2 harc előtti zenéje szól (ha megvan), a harc indulásakor vált
      // melyik szám szól a harcban (a TT2 harci számai között váltakozik)
      this.tune = TT.audio.pickBattle(en.music);
      TT.audio.music(TT.audio.hasSampled('prebattle') ? 'prebattle' : this.tune);
      if (en.intro && en.intro.length) {
        // főellenfél előtt drámai „dum-dum-dum” (TT2)
        if (TT.audio.isBossTune(en.music)) TT.audio.sfx('dramatic');
        TT.ui.say(en.intro, () => this.startVs());
      } else this.startVs();
      if (p.tutorial) this.c.aiPaused = true;
      // harcmód: minden ellenfélnek saját, ujjal játszható szabálya van (modes.js)
      this.modes = TT.modesFor ? TT.modesFor(en, p) : ['cards'];
      this.modeI = 0;
      this.mode = null;
      this.how = false;
      this.speed = this.modes[0] === 'cards' ? TT.settings.battleSpeed || 1 : 1;
      this.auto = false;
      // a mentett AUTO csak a kártyás harcban kapcsol be magától: a többi módot érdemes kézzel játszani
      if (TT.settings.autoBattle && !p.tutorial && this.modes.every((m) => m === 'cards')) this.setAuto(true);
    },
    startVs() {
      this.state = 'vs';
      this.vsT = TT.g3 && TT.g3.enabled() ? 2.7 : 1.9;
      this.t = 0;
      TT.audio.sfx('crowd');
      // a VS alatt a csapatod első Titánja felvezeti a harcot (eredeti TT2-szinkron);
      // Gotham és Metropolis zenéjére a TT2 városos beszólásai jönnek
      const ids = this.c.sides[0].fighters.map((f) => f.id);
      const city = /^(gotham|metropolis)/.exec(this.en.music || '');
      if (!(city && TT.audio.voiceFrom(ids, city[1], 1))) TT.audio.voiceFrom(ids, 'prebattle', 0.8);
    },

    // célpozíciók a slotokhoz
    layout(s, instant) {
      const side = this.c.sides[s];
      const order = [side.active].concat(side.fighters.map((f, i) => i).filter((i) => i !== side.active));
      order.forEach((fi, k) => {
        const f = side.fighters[fi];
        const sl = SLOTS[s][k];
        f.tx = sl.x;
        f.ty = sl.y;
        f.ts = sl.s;
        if (instant) {
          f.x = sl.x;
          f.y = sl.y;
          f.s = sl.s;
        }
      });
    },

    onEvent(type, d) {
      if (this.f3) this.f3.event(type, d);
      switch (type) {
        case 'windup': {
          const f = d.f;
          if (d.a.isSuper) {
            if (f.side === 0) TT.save.stats.supers = (TT.save.stats.supers || 0) + 1;
            TT.audio.sfx('super');
            if (!d.a.mode) {
              this.superCine = { f, t: 0 };
              TT.slowmo(0.35, 0.5);
            }
          } else TT.audio.sfx('windup');
          TT.audio.voice(f.id, 'attack', d.a.isSuper ? 1 : 0.4);
          this.banners.push({ f, text: d.a.combo ? `KOMBÓ: ${d.a.combo.name}!` : d.move.name, t: 0, dur: d.a.windup + 0.5, color: d.a.isSuper ? '#ffd23f' : '#ffffff', sup: d.a.isSuper });
          if (d.a.combo) {
            d.a.combo.partner.cameo = { t: 0, dur: d.a.windup + 0.9, host: f };
            if (f.side === 0) TT.save.flags.comboUsed = true;
          }
          if (this.p.tutorial && f.side === 1 && !this.tipsShown.block) {
            this.tipsShown.block = true;
            this.showTip(`VÉDEKEZZ! Tartsd lenyomva a BLOKK gombot${TT.input.isTouch() ? '' : ' (Szóköz)'}. Ha a kör zöld, amikor becsapódik: TÖKÉLETES blokk!`, 7);
            TT.slowmo(0.3, 1.2);
          }
          break;
        }
        case 'launch': {
          const { f, move, a } = d;
          const t = d.target;
          const dir = f.side === 0 ? 1 : -1;
          // eredeti képességhang, ha van; különben a beépített
          const own = TT.audio.move(move);
          const sfx = (n) => { if (!own) TT.audio.sfx(n); };
          if (move.kind === 'shot' || (move.kind === 'multi' && !move.melee)) {
            for (let i = 0; i < (move.hits || 1); i++) {
              this.projectiles.push({
                fx: move.fx, color: move.color, delay: i * 0.11, t: 0, dur: 0.3,
                x0: f.x + dir * 40, y0: f.y - 80 * f.s / 1.55, x1: t.x - dir * 10, y1: t.y - 70 + U.rand(-14, 14), big: a.isSuper,
              });
            }
            sfx(move.fx === 'magic' || move.fx === 'hex' ? 'magic' : 'whoosh');
          } else if (move.kind === 'beam') {
            const dur = (a.hits[a.hits.length - 1] - a.windup) + 0.22;
            this.beams.push({ f, target: t, color: move.color, fx: move.fx, t: 0, dur, big: a.isSuper });
            sfx(move.fx === 'sonic' ? 'zap' : move.fx === 'fire' ? 'burn' : 'zap');
          } else if (move.kind === 'slam') {
            sfx('whoosh');
          } else if (move.kind === 'self') {
            this.auras.push({ f, color: move.color, t: 0, dur: 0.8 });
            sfx(move.heal ? 'heal' : move.shield ? 'shield' : 'buff');
            if (move.heal) TT.audio.voice(f.id, 'heal', 0.8);
          } else {
            sfx('whoosh');
          }
          break;
        }
        case 'hit': {
          const { def, dmg, perfect, blocked, broke, crit, typeM, rarM, move, a, att } = d;
          const hx = def.x, hy = def.y - 70;
          if (!blocked && !perfect && def.alive) TT.audio.voice(def.id, 'hurt', 0.35);
          if (perfect) {
            TT.audio.sfx('perfect');
            TT.fx.text(hx, hy - 50, 'TÖKÉLETES!', { color: '#7bff6b', tsize: 30 });
            fx2.ring(hx, hy, { color: '#7bff6b', size: 20, size2: 110, life: 0.45, lw: 6 });
            fx2.burst(hx, hy, 14, { colors: ['#7bff6b', '#ffffff'], shape: 'star', speed: 320, size: 8, life: 0.6 });
            TT.slowmo(0.25, 0.25);
            if (def.side === 0) TT.save.stats.perfects++;
            if (this.p.tutorial && !this.tipsShown.perfect) {
              this.tipsShown.perfect = true;
              this.showTip('Tökéletes blokk! Nulla sebzés, és a közelharcos támadó megszédül.', 4);
            }
          } else if (blocked) {
            TT.audio.sfx('block');
            TT.fx.text(hx, hy - 40, 'BLOKK ' + dmg, { color: '#b8c2cc', tsize: 22 });
            // a játékosnak megmutatjuk, miért nem lett tökéletes: túl korán nyomta le
            if (def.side === 0 && d.hitIdx === 0 && !a.res) TT.fx.text(hx, hy - 78, 'Túl korán! Nyomd, amikor zöld', { color: '#ffd23f', tsize: 17, vy: -50 });
            fx2.burst(hx - (def.side === 0 ? -1 : 1) * 30, hy, 8, { color: '#d8e0ff', shape: 'spark', speed: 220, size: 5, life: 0.3 });
            def.kbT = KNOCK_T;
            def.kbA = 7;
          } else {
            const big = dmg > def.maxHp * 0.12 || crit || a.isSuper;
            TT.audio.sfx(crit ? 'crit' : big ? 'hit2' : 'hit');
            TT.fx.text(hx + U.rand(-16, 16), hy - 40, String(dmg), { color: crit ? '#ffd23f' : '#ffffff', tsize: crit ? 38 : big ? 32 : 26 });
            if (crit) TT.fx.text(hx, hy - 80, 'KRITIKUS!', { color: '#ffd23f', tsize: 20, vy: -80 });
            if (typeM > 1 && d.hitIdx === 0) TT.fx.text(hx, hy - 105, 'Hatásos!', { color: '#ff8c42', tsize: 18, vy: -60 });
            if (typeM < 1 && d.hitIdx === 0) TT.fx.text(hx, hy - 105, 'Nem túl hatásos…', { color: '#b8c2cc', tsize: 16, vy: -60 });
            if (rarM > 1 && d.hitIdx === 0) TT.fx.text(hx, hy - (typeM !== 1 ? 128 : 105), 'Ritkaság-előny!', { color: TT.RARITY[att.fig.rarity].color, tsize: 15, vy: -60 });
            this.impact(hx, hy, move, big);
            TT.shake(big ? 9 : 4, big ? 0.3 : 0.15);
            // az eltalált figura hátracsúszik a talapzaton; kritikusnál és a szuper utolsó ütésénél egy pillanatra megáll az idő
            def.kbT = KNOCK_T;
            def.kbA = big ? 30 : 16;
            if (crit || (a.isSuper && d.last)) TT.slowmo(0.1, 0.07);
            if (broke) {
              TT.audio.sfx('guardbreak');
              TT.fx.text(hx, hy - 120, 'BLOKK TÖRVE!', { color: '#ff4f4f', tsize: 26 });
            }
            if (a.isSuper && d.last) {
              this.flashT = 0.25;
              TT.shake(16, 0.5);
            }
          }
          if (att.side === 0 && dmg > 0 && !this.tipsShown.super && att.superM >= 100 && this.p.tutorial) {
            // a szuper tipp a superReady eseménynél jön
          }
          break;
        }
        case 'phase':
          TT.audio.sfx('super');
          TT.shake(14, 0.6);
          this.flashT = 0.2;
          this.banners.push({ f: d.f, text: '2. FÁZIS! ' + d.f.fig.short + ' feldühödött!', t: 0, dur: 2.2, color: '#ff4f4f', sup: true });
          fx2.ring(d.f.x, d.f.y - 70, { color: '#ff4f4f', size: 20, size2: 220, life: 0.6, lw: 10 });
          break;
        case 'item': {
          const it = TT.ITEMS[d.item];
          TT.audio.sfx({ pizza: 'heal', energy: 'buff', krypto: 'krypto', lantern: 'lantern' }[d.item] || 'shield');
          if (d.item === 'lantern') this.lantern = { f: d.f, t: 0 };
          if (d.f.side === 1) this.banners.push({ f: d.f, text: d.f.fig.short + ' megette a pizzáját!', t: 0, dur: 1.8, color: '#ffcf6b' });
          if (d.target) {
            // Krypto beugrik, és a harapás pillanatában jön a sebzés látványa
            const t = d.target;
            this.krypto = { t: 0, from: d.f.x + 40, to: t.x - 120, y: t.y + 6 };
            setTimeout(() => {
              if (TT.scene !== this) return;
              TT.fx.text(t.x, t.y - 110, String(d.dmg), { color: '#3fa7ff', tsize: 30 });
              this.impact(t.x, t.y - 70, { color: '#3fa7ff', fx: 'punch' }, true);
              TT.shake(7, 0.25);
              t.kbT = KNOCK_T;
              t.kbA = 26;
            }, KRYPTO_BITE * 1000);
          }
          if (d.item === 'pizza') TT.audio.voice(d.f.id, 'heal', 0.8);
          TT.fx.text(d.f.x, d.f.y - 175, it.name + '!', { color: it.color, tsize: 22, vy: -60 });
          fx2.burst(d.f.x, d.f.y - 70, 14, { color: it.color, shape: 'star', speed: 160, size: 6, life: 0.6 });
          break;
        }
        case 'dodge':
          TT.audio.sfx('whoosh');
          TT.fx.text(d.def.x, d.def.y - 130, 'KITÉRÉS!', { color: '#9be7ff', tsize: 24 });
          break;
        case 'thorns':
          TT.fx.text(d.f.x, d.f.y - 120, 'Tüske ' + d.amount, { color: '#c8a165', tsize: 18 });
          break;
        case 'heal':
          TT.fx.text(d.f.x, d.f.y - 120, '+' + d.amount, { color: '#7bff6b', tsize: 28 });
          fx2.burst(d.f.x, d.f.y - 60, 16, { color: '#9bff9b', shape: 'star', speed: 120, size: 6, life: 0.9, g: -120 });
          break;
        case 'status': {
          const st = TT.STATUS[d.s];
          if (d.src === 'counter') {
            TT.fx.text(d.f.x, d.f.y - 150, 'SZÉDÜL!', { color: '#ffe066', tsize: 22 });
            TT.audio.sfx('stun');
          } else if (d.src !== 'guardbreak' && d.src !== 'phase') {
            TT.fx.text(d.f.x, d.f.y - 188, st.name + (st.good ? '!' : ''), { color: st.color, tsize: 20, vy: -70 });
            if (d.s === 'burn' || d.s === 'poison') TT.audio.sfx('burn');
            else if (d.s === 'slow') TT.audio.sfx('freeze');
            else if (d.s === 'stun') TT.audio.sfx('stun');
            else if (!st.good) TT.audio.sfx('debuff');
          }
          break;
        }
        case 'ko':
          TT.audio.sfx('ko');
          TT.audio.voice(d.f.id, 'ko', 1);
          TT.fx.text(d.f.x, d.f.y - 140, 'K.O.!', { color: '#ff4f4f', tsize: 44, vy: -60 });
          fx2.burst(d.f.x, d.f.y - 60, 24, { colors: ['#ffd23f', '#ff6b35', '#ffffff'], shape: 'star', speed: 380, size: 9, life: 0.9 });
          TT.slowmo(0.3, 0.6);
          TT.shake(12, 0.4);
          if (d.f.side === 0) {
            // nothing
          } else TT.save.stats.kos++;
          break;
        case 'swap':
          TT.audio.sfx('swap');
          setTimeout(() => TT.scene === this && TT.audio.sfx('land'), 180);
          TT.audio.voice(d.to.id, 'enter', 0.8);
          this.layout(d.side);
          // vegyes harc: minden új ellenféllel új szabály jön
          if (d.side === 1 && this.modes.length > 1 && !d.from.alive) this.nextMode();
          fx2.burst(d.to.tx, d.to.ty - 50, 12, { color: '#ffffff', shape: 'circle', speed: 160, size: 6, life: 0.4 });
          break;
        case 'ready':
          if (d.f.side === 0) TT.audio.sfx('ready');
          break;
        case 'superReady':
          if (d.f.side === 0) {
            TT.audio.sfx('superfull');
            if (!this.tipsShown.super && (this.p.tutorial || TT.save.stats.wins < 2)) {
              this.tipsShown.super = true;
              this.showTip('A SZUPER mérő megtelt! Nyomd meg a SZUPER gombot (R / 4) egy hatalmas támadásért!', 5);
            }
          }
          break;
        case 'end':
          if (this.mode) this.mode.stop();
          this.state = 'finish';
          this.t = 0;
          this.tip = null;
          this.banners = [];
          TT.slowmo(0.3, 1.0);
          TT.audio.music(d.winner === 0 ? 'victory' : 'defeat');
          {
            const ws = this.c.sides[d.winner];
            const wf = ws && ws.fighters[ws.active];
            if (wf) setTimeout(() => TT.audio.voice(wf.id, 'win', 1), 700);
          }
          if (d.winner === 0 && !this.f3) {
            for (let i = 0; i < 60; i++) {
              TT.fx.spawn(U.rand(0, TT.W), U.rand(-60, -10), {
                vx: U.rand(-40, 40), vy: U.rand(80, 220), g: 60, drag: 0.99, life: 3.5, shape: 'square', size: U.rand(6, 11),
                color: U.pick(['#ffd23f', '#ff4f4f', '#3fa7ff', '#7bd65b', '#c06bff', '#ffffff']), layer: 1,
              });
            }
          }
          break;
        default:
          break;
      }
    },

    impact(x, y, move, big) {
      const n = big ? 18 : 10;
      const c = move.color || '#ffffff';
      fx2.burst(x, y, n, { colors: [c, '#ffffff', U.shade(c, -0.2)], shape: 'spark', speed: big ? 420 : 300, size: big ? 7 : 5, life: 0.35 });
      fx2.ring(x, y, { color: c, size: 8, size2: big ? 90 : 55, life: 0.3, lw: big ? 7 : 4 });
      if (move.fx === 'fire' || move.fx === 'bomb' || move.fx === 'rocket') {
        fx2.burst(x, y, 8, { colors: ['#ff6b35', '#ffd23f'], shape: 'smoke', speed: 90, size: 14, life: 0.6, g: -60 });
      } else if (move.fx === 'rock' || move.fx === 'brick' || move.fx === 'stamp' || move.fx === 'box') {
        fx2.burst(x, y + 50, 10, { colors: ['#9aa0a8', '#c8a165'], shape: 'square', speed: 260, size: 8, life: 0.7, g: 600, angle: -Math.PI / 2, spread: 1.1 });
      } else if (move.fx === 'wave' || move.fx === 'blob' || move.fx === 'bubble') {
        fx2.burst(x, y, 10, { colors: [c, '#ffffff'], shape: 'circle', speed: 240, size: 6, life: 0.5, g: 500 });
      } else if (move.fx === 'lightning' || move.fx === 'laser' || move.fx === 'sonic') {
        fx2.burst(x, y, 10, { colors: ['#ffffff', c], shape: 'spark', speed: 500, size: 4, life: 0.25 });
      } else if (move.fx === 'note') {
        fx2.burst(x, y, 5, { color: c, shape: 'note', speed: 120, size: 10, life: 0.8, g: -100 });
      } else if (move.fx === 'heart') {
        fx2.burst(x, y, 6, { color: '#ff6b8a', shape: 'star', speed: 140, size: 8, life: 0.7 });
      }
    },

    showTip(text, dur) {
      this.tip = { text, t: 0, dur: dur || 5 };
    },

    // ---------- Bemenet ----------
    controlsLayout() {
      const f = this.c.act(0);
      const L = TT.L, R = TT.R, T = TT.TOP, B = TT.BOT, M = TT.W / 2;
      const cw = U.clamp((TT.VW - 330) / 3 - 8, 148, 186), h = 78, y = B - h - 14;
      const circ = (cx, cy, r) => ({ x: cx - r, y: cy - r, w: r * 2, h: r * 2 });
      const pw = Math.min(340, TT.VW / 2 - 124);
      return {
        cards: f.moves.map((mv, i) => ({ x: L + 14 + i * (cw + 6), y, w: cw, h, i, mv })),
        sup: circ(R - 178, B - 62, 45),
        block: circ(R - 68, B - 70, 53),
        item: circ(R - 266, B - 50, 30),
        plates: [{ x: L + 10, y: T + 8, w: pw, h: 72 }, { x: R - 10 - pw, y: T + 8, w: pw, h: 72 }],
        bench: [0, 1].map((k) => ({ x: L + 14 + k * 122, y: this.benchY(0), w: 118, h: 40, k })),
        pause: { x: M - 27, y: T + 8, w: 54, h: 40 },
        speed: { x: M - 110, y: T + 8, w: 76, h: 40 },
        auto: { x: M + 34, y: T + 8, w: 76, h: 40 },
        chart: { x: M - 108, y: T + 56, w: 216, h: 28 },
      };
    },

    benchY(s) {
      const f = this.c.act(s);
      return TT.TOP + 86 + (f && (Object.keys(f.status).length || f.stun > 0) ? 22 : 0);
    },

    handleInput() {
      const I = TT.input;
      const c = this.c;
      const L = this.controlsLayout();
      if (I.tapIn(L.chart.x, L.chart.y, L.chart.w, L.chart.h) && !TT.ui.overlayActive()) {
        TT.ui.counterChart({ a: c.act(0).fig, b: c.act(1).fig });
        return;
      }
      if (I.hit('menu') || I.tapIn(L.pause.x, L.pause.y, L.pause.w, L.pause.h)) {
        this.pause();
        return;
      }
      if (I.pressed('KeyC') || I.tapIn(L.plates[0].x, L.plates[0].y, L.plates[0].w, L.plates[0].h)) {
        this.showInfo(0);
        return;
      }
      if (I.tapIn(L.plates[1].x, L.plates[1].y, L.plates[1].w, L.plates[1].h)) {
        this.showInfo(1);
        return;
      }
      if (!this.p.tutorial && (I.pressed('KeyT') || I.tapIn(L.auto.x, L.auto.y, L.auto.w, L.auto.h))) this.setAuto(!this.auto);
      const md = this.live();
      if (md) {
        if (!this.p.noItems && I.tapIn(L.speed.x, L.speed.y, L.speed.w, L.speed.h)) {
          this.openItems();
          return;
        }
        for (const b of L.bench) if (I.tapIn(b.x, b.y, b.w, b.h)) {
          if (!c.swap(0, b.k)) TT.audio.sfx('error');
          else TT.save.stats.swaps = (TT.save.stats.swaps || 0) + 1;
        }
        return;
      }
      if (I.pressed('KeyG') || I.tapIn(L.speed.x, L.speed.y, L.speed.w, L.speed.h)) {
        this.speed = this.speed > 1 ? 1 : 1.6;
        TT.settings.battleSpeed = this.speed;
        TT.store.writeSettings();
        TT.audio.sfx('select');
      }
      const used = (slot) => {
        if (c.useMove(0, slot)) {
          if (this.p.tutorial) this.c.aiPaused = false;
          return true;
        }
        TT.audio.sfx('error');
        return false;
      };
      if (I.hit('b1')) used(0);
      if (I.hit('b2')) used(1);
      if (I.hit('b3')) used(2);
      if (I.hit('super')) used('super');
      for (const card of L.cards) if (I.tapIn(card.x, card.y, card.w, card.h)) used(card.i);
      if (I.tapIn(L.sup.x, L.sup.y, L.sup.w, L.sup.h)) used('super');
      if (!this.p.tutorial && (I.pressed('KeyF') || I.tapIn(L.item.x, L.item.y, L.item.w, L.item.h))) {
        this.openItems();
        return;
      }
      // csere
      const doSwap = (k) => {
        if (!c.swap(0, k)) TT.audio.sfx('error');
        else TT.save.stats.swaps = (TT.save.stats.swaps || 0) + 1;
      };
      if (I.hit('swapL')) doSwap(0);
      if (I.hit('swapR')) doSwap(1);
      for (const b of L.bench) if (I.tapIn(b.x, b.y, b.w, b.h)) doSwap(b.k);
      // blokk (tartás)
      const hold = I.act('block') || I.holdIn(L.block.x, L.block.y, L.block.w, L.block.h);
      if (this.auto && !hold) {
        this.blockHeld = false;
        return;
      }
      if (hold && !this.blockHeld) c.setBlock(0, true);
      if (hold && !c.act(0).blocking) c.setBlock(0, true);
      if (!hold && this.blockHeld) c.setBlock(0, false);
      if (!hold && c.act(0).blocking) c.setBlock(0, false);
      this.blockHeld = hold;
    },

    openItems() {
      const s = TT.save;
      s.items = s.items || {};
      const left = this.itemLimit - this.itemsUsed;
      if (left <= 0) {
        TT.audio.sfx('error');
        TT.ui.toast(this.itemLimit ? 'Ebben a harcban már nem használhatsz több kelléket.' : 'Ebben a kihívásban nem használhatsz kelléket.', { color: '#ff8a80' });
        return;
      }
      TT.audio.sfx('select');
      TT.ui.choose({
        title: 'Kellékek',
        text: `Még ${left} használható ebben a harcban. Vásárlás: Pizzéria.`,
        buttonH: 52, width: 560, size: 19,
        options: Object.entries(TT.ITEMS).map(([id, it]) => ({
          label: `${it.name} (${s.items[id] || 0} db)`, value: id, desc: it.desc, disabled: !(s.items[id] > 0), color: '#ff6b35',
          onDisabled: () => TT.ui.toast('Nincs ilyen kelléked. A Pizzériában vehetsz.', { color: '#ff8a80' }),
        })).concat([{ label: 'Mégse', value: null }]),
      }, (v) => {
        if (!v || !(s.items[v] > 0)) return;
        if (this.c.useItem(0, v)) {
          s.items[v]--;
          if (v === 'krypto' && !s.flags.kryptoPet) s.flags.kryptoPet = s.flags.kryptoPetNew = true;
          s.stats.items = (s.stats.items || 0) + 1;
          this.itemsUsed++;
          TT.store.write();
        }
      });
    },

    // Vereség utáni tipp: az ellenfél fő típusa ellen erős típus, és egy meglévő figura belőle
    counterTip() {
      const ct = TT.counterType(this.en.team);
      if (!ct) return null;
      const { main, counter } = ct;
      const s = TT.save;
      const fits = (id) => TT.FIG[id] && s.owned[id] && TT.FIG[id].type === counter;
      const pick = s.team.find(fits) || Object.keys(s.owned).filter(fits)
        .sort((a, b) => TT.power(TT.FIG[b], s.owned[b].lvl) - TT.power(TT.FIG[a], s.owned[a].lvl))[0];
      const tn = (k) => TT.TYPES[k].name;
      const az = (w) => (/^[aáeéiíoóöőuúüű]/i.test(w) ? 'az ' : 'a ') + w;
      let text = `Tipp: az ellenfél csapata főleg ${tn(main)} típusú. Ellenük ${az(tn(counter))} típus 30%-kal többet sebez`;
      if (!pick) text += ' — ilyen figurát a dobozokból szerezhetsz.';
      else if (s.team.includes(pick)) text += ` — ${TT.FIG[pick].short} már a csapatodban van, őt küldd elsőnek!`;
      else text += `. Próbáld ki a csapatodban: ${TT.FIG[pick].short}!`;
      return text;
    },

    setAuto(on) {
      this.auto = on;
      this.c.ai[0] = on ? new AI(0.85, true) : null;
      if (!on) this.c.setBlock(0, false);
      if (this.mode) {
        // AUTO alatt a csapat magától, kártyákkal harcol
        this.mode[on ? 'stop' : 'start']();
        this.speed = on ? TT.settings.battleSpeed || 1 : 1;
      } else {
        TT.settings.autoBattle = on;
        TT.store.writeSettings();
      }
      TT.audio.sfx('select');
    },

    // a most játszott harcmód (kártyás harcban és AUTO alatt nincs)
    live() {
      return this.mode && !this.auto && this.state === 'fight' ? this.mode : null;
    },
    modeDef(i) {
      const m = TT.MODES && TT.MODES[this.modes[(i != null ? i : this.modeI) % this.modes.length]];
      return m && m.cls ? m : null;
    },
    nextMode() {
      this.setMode(this.modeI + 1);
      const m = this.modeDef();
      if (!m || this.auto) return;
      this.showTip(`ÚJ SZABÁLY: ${m.name}! ${m.how[0]}`, 4.5);
      if (!(TT.save.flags.modes || {})[m.key]) setTimeout(() => TT.scene === this && this.state === 'fight' && !TT.ui.overlayActive() && TT.showMode(m), 700);
    },
    setMode(i) {
      if (this.mode) this.mode.stop();
      this.modeI = i;
      const m = this.modeDef();
      this.mode = m ? new m.cls(this, m) : null;
      if (this.mode && !this.auto) this.mode.start();
      else this.c.aiPaused = !!this.p.tutorial;
    },

    // Figura-adatlap harc közben (a harc addig szünetel)
    showInfo(side) {
      TT.audio.sfx('select');
      const scene = this;
      const x = 120, y = 34, w = 720, h = 472;
      const tabs = [{ x: x + 24, y: y + 14, w: 200, h: 38 }, { x: x + 236, y: y + 14, w: 200, h: 38 }];
      const close = { x: TT.W / 2 - 110, y: y + h - 58, w: 220, h: 46 };
      let s = side;
      TT.ui.push({
        update() {
          const I = TT.input;
          if (I.hit('back') || I.hit('ok') || I.pressed('KeyC') || I.tapIn(close.x, close.y, close.w, close.h)) {
            TT.audio.sfx('back');
            this.close();
            return;
          }
          if (I.hit('left') || I.hit('right') || I.hit('swapL') || I.hit('swapR')) s = 1 - s;
          tabs.forEach((t, i) => {
            if (I.tapIn(t.x, t.y, t.w, t.h)) s = i;
          });
        },
        draw(ctx) {
          D.fill(ctx, 'rgba(8,3,28,0.66)');
          D.panel(ctx, x, y, w, h, { fill: '#2b1e5c', r: 18, lw: 4 });
          tabs.forEach((t, i) => {
            const fi = scene.c.act(i);
            D.button(ctx, t.x, t.y, t.w, t.h, (i === 0 ? 'Te: ' : 'Ellenfél: ') + fi.fig.short, { color: i === s ? (i === 0 ? '#3f6fd8' : '#c0392b') : '#4a3a7a', size: 15 });
          });
          scene.drawInfo(ctx, s, x, y + 60, w);
          D.button(ctx, close.x, close.y, close.w, close.h, 'Vissza a harcba', { color: '#2ecc71', size: 18 });
        },
      });
    },

    drawInfo(ctx, s, x, y, w) {
      const c = this.c;
      const f = c.act(s), opp = c.act(1 - s);
      const fig = f.fig, T = TT.TYPES[fig.type];
      // figura
      ctx.drawImage(TT.art.figureCanvas(f.id, 150, { pedestal: false, paint: s === 0 ? undefined : null }), x + 18, y + 4, 150, 150);
      const tx = x + 182;
      D.text(ctx, fig.name, tx, y + 18, { size: 24, color: '#ffffff', maxWidth: w - 200 });
      D.rarityStars(ctx, fig.rarity, tx + 8, y + 44, 15);
      D.text(ctx, `Szint ${f.lvl}` + (f.stars ? `  ·  ${f.stars}★` : ''), tx + 8 + TT.RARITY[fig.rarity].stars * 16 + 8, y + 45, { size: 15, color: '#ffd23f', lw: 3 });
      D.typeIcon(ctx, fig.type, tx + 10, y + 72, 11);
      const weakTo = Object.keys(TT.TYPES).find((k) => TT.TYPES[k].beats === fig.type);
      D.text(ctx, `${T.name}  ·  Erős: ${TT.TYPES[T.beats].name} és ${TT.RARITY[TT.RARITY[fig.rarity].beats].name} ellen  ·  Gyenge: ${TT.TYPES[weakTo].name} ellen`, tx + 28, y + 73, { size: 14, color: '#e8e2ff', lw: 3, maxWidth: w - 220 });
      const m = TT.matchMult(fig, opp.fig);
      const vs = m > 1.001 ? `+${Math.round((m - 1) * 100)}% sebzés` : m < 0.999 ? `−${Math.round((1 - m) * 100)}% sebzés` : 'normál sebzés';
      D.text(ctx, `${opp.fig.short} ellen: ${vs}`, tx, y + 98, { size: 15, color: m > 1.001 ? '#7bff6b' : m < 0.999 ? '#ff8a80' : '#c8b8f0', lw: 3 });
      D.text(ctx, `HP ${Math.ceil(f.hp)}/${f.maxHp}   Támadás ${Math.round(f.st.atk)}   Védekezés ${Math.round(f.st.def)}`, tx, y + 122, { size: 14, color: '#ffffff', lw: 3 });
      const P = TT.PASSIVES[f.passive];
      if (P) {
        D.text(ctx, 'Passzív: ' + P.name, tx, y + 146, { size: 15, color: '#ffe066', lw: 3 });
        D.text(ctx, P.desc, tx + 8 + D.measure(ctx, 'Passzív: ' + P.name, 15) + 4, y + 146, { size: 13, color: '#e8e2ff', lw: 2.5, maxWidth: w - 200 - D.measure(ctx, 'Passzív: ' + P.name, 15) });
      }
      // támadások
      const my = y + 166;
      const list = f.moves.map((mv) => mv.m).concat([f.sup]);
      list.forEach((mv, i) => {
        const col = i % 2, row = Math.floor(i / 2);
        const bx = x + 18 + col * ((w - 48) / 2 + 12), by = my + row * 50, bw = (w - 48) / 2;
        const sup = i === list.length - 1;
        D.panel(ctx, bx, by, bw, 44, { fill: sup ? '#5a4a1a' : '#3a2a7a', r: 10, lw: 2, shadow: false });
        D.text(ctx, (sup ? '★ ' : '') + mv.name, bx + 10, by + 14, { size: 14, color: sup ? '#ffd23f' : '#ffffff', lw: 3, maxWidth: bw - 70 });
        if (!sup) D.text(ctx, mv.charge + ' mp', bx + bw - 10, by + 14, { size: 12, align: 'right', color: '#a89cd8', lw: 2.5 });
        D.text(ctx, mv.desc || '', bx + 10, by + 32, { size: 12, color: '#c8b8f0', lw: 2.5, maxWidth: bw - 20 });
      });
      // állapotok
      const sy = my + 104;
      // kábulat és rossz állapotok elöl; ha nem fér ki mind, a többi egy rövid összegző sorba kerül
      const keys = Object.keys(f.status).sort((a, b) => (TT.STATUS[a].good ? 1 : 0) - (TT.STATUS[b].good ? 1 : 0));
      const sts = keys.map((k) => ({ name: TT.STATUS[k].name, t: Math.ceil(f.status[k].t), desc: TT.STATUS[k].desc }));
      if (f.stun > 0) sts.unshift({ name: 'Kábulat', t: Math.ceil(f.stun), desc: 'nem tud támadni.' });
      D.text(ctx, sts.length ? 'Állapotok:' : 'Nincs aktív állapot.', x + 22, sy + 10, { size: 15, color: '#9be7ff', lw: 3 });
      const full = sts.length > 3 ? sts.slice(0, 2) : sts;
      full.forEach((o, i) => D.text(ctx, `${o.name} (${o.t} mp): ${o.desc}`, x + 30, sy + 32 + i * 20, { size: 13, color: '#e8e2ff', lw: 2.5, maxWidth: w - 60 }));
      if (sts.length > 3) {
        const rest = sts.slice(2).map((o) => `${o.name} ${o.t} mp`).join(' · ');
        D.text(ctx, `+${sts.length - 2}: ${rest}`, x + 30, sy + 72, { size: 13, color: '#c8b8f0', lw: 2.5, maxWidth: w - 60 });
      }
    },

    pause() {
      TT.audio.sfx('pause');
      TT.ui.choose({
        title: 'Szünet',
        options: [{ label: 'Folytatás', value: 'go' }].concat(this.live() ? [{ label: 'Hogyan kell játszani?', value: 'how', color: '#6c5ce7' }] : []).concat([{ label: this.p.noForfeit ? 'Feladás (nem lehet)' : 'Feladás', value: 'quit', color: '#e84545', disabled: !!this.p.noForfeit }]),
      }, (v) => {
        if (v === 'how') TT.showMode(this.modeDef());
        if (v === 'quit') {
          this.c.winner = 1;
          this.onEvent('end', { winner: 1 });
          this.forfeit = true;
        }
      });
    },

    // ---------- Frissítés ----------
    update(dt) {
      if (this.state === 'fight' || this.state === 'finish') dt *= this.speed;
      this.t += dt;
      const c = this.c;
      const paused = TT.ui.overlayActive();
      if (this.state === 'vs' && this.t > 0.5 && !paused && (TT.input.hit('ok') || TT.input.tapIn(TT.L, TT.TOP, TT.VW, TT.VH))) this.t = Math.max(this.t, this.vsT - 0.12);
      if (this.state === 'vs' && this.t > this.vsT) {
        // új harcmódnál előbb megmutatjuk, mit kell csinálni
        const nm = this.modeDef();
        if (nm && !this.how && !(TT.save.flags.modes || {})[nm.key]) {
          this.t = this.vsT;
          if (!paused) TT.showMode(nm, () => { this.how = true; });
          return;
        }
        this.state = 'count';
        this.t = 0;
        TT.audio.sfx('countdown');
      } else if (this.state === 'count') {
        if (this.t > 1.2 && !c.started) {
          c.started = true;
          this.state = 'fight';
          this.setMode(0);
          TT.audio.music(this.tune || this.en.music || 'battle');
          TT.audio.sfx('go');
          TT.audio.voiceFrom(c.sides[0].fighters.map((f) => f.id), 'go', 1);
          // az ellenfél első figurája is bemutatkozik (pl. Hood, Bizarro, Slade saját TT2-hangján)
          const foe = c.act(1);
          setTimeout(() => TT.scene === this && foe && foe.alive && TT.audio.voice(foe.id, 'enter', 1), 1300);
          // harc eleje: az aktív figurák beugranak a talapzatra
          for (const sd of c.sides) sd.fighters[sd.active].enterT = 0;
          TT.audio.sfx('land');
          if (this.p.tutorial) this.showTip('TÁMADJ! A kártyák feltöltődnek — koppints rájuk, vagy nyomd az 1, 2, 3 gombot!', 6);
        }
      } else if (this.state === 'fight') {
        if (!paused) {
          this.handleInput();
          if (this.live()) this.mode.frame(dt);
          c.update(dt);
          if (this.p.tutorial && c.time > 14 && !this.tipsShown.swap) {
            this.tipsShown.swap = true;
            this.showTip('Csere: Q / E, vagy koppints a bal felső kis portrékra. A pihenő figurák támadásai is töltődnek!', 6);
          }
        }
      } else if (this.state === 'finish') {
        c.update(dt);
        if (this.t > 2.4) this.buildResults();
      } else if (this.state === 'results') {
        this.updateResults(dt);
      }

      // animációk
      for (const side of c.sides) for (const f of side.fighters) {
        if (f.cameo) {
          f.cameo.t += dt;
          if (f.cameo.t > f.cameo.dur) f.cameo = null;
        }
        const k = 1 - Math.pow(0.0005, dt);
        f.x = U.lerp(f.x, f.tx, k);
        f.y = U.lerp(f.y, f.ty, k);
        f.s = U.lerp(f.s, f.ts, k);
        f.hurtT = Math.max(0, f.hurtT - dt);
        if (f.kbT > 0) f.kbT = Math.max(0, f.kbT - dt);
        f.flashT = Math.max(0, f.flashT - dt);
        if (f.enterT != null) f.enterT += dt;
        f.ghost = f.ghost > f.hp ? Math.max(f.hp, f.ghost - f.maxHp * dt * 0.6) : f.hp;
      }
      if (this.krypto && (this.krypto.t += dt) > KRYPTO_DUR) this.krypto = null;
      if (this.lantern) {
        const lf = this.lantern.f;
        this.lantern.t += dt;
        if (!lf.alive || !lf.status.shield || lf !== c.act(lf.side)) this.lantern = null;
      }
      for (const p of this.projectiles) {
        if (p.delay > 0) p.delay -= dt;
        else p.t += dt;
      }
      this.projectiles = this.projectiles.filter((p) => p.t < p.dur);
      for (const b of this.beams) b.t += dt;
      this.beams = this.beams.filter((b) => b.t < b.dur);
      for (const b of this.banners) b.t += dt;
      this.banners = this.banners.filter((b) => b.t < b.dur);
      for (const a of this.auras) a.t += dt;
      this.auras = this.auras.filter((a) => a.t < a.dur);
      if (this.tip) {
        this.tip.t += dt;
        if (this.tip.t > this.tip.dur) this.tip = null;
      }
      if (this.superCine) {
        this.superCine.t += dt;
        if (this.superCine.t > 0.9) this.superCine = null;
      }
      this.flashT = Math.max(0, this.flashT - dt);
    },

    // ---------- Eredmények ----------
    buildResults() {
      this.toastY = 146;
      const c = this.c;
      const won = c.winner === 0;
      const s = TT.save;
      const en = this.en;
      const avgLvl = en.team.reduce((a, t) => a + t.lvl, 0) / en.team.length;
      const xpBase = Math.round((30 + avgLvl * 18) * (this.diff ? this.diff.xp : 1));
      const rows = c.sides[0].fighters.map((f) => {
        const xp = won ? (f.alive ? xpBase : Math.round(xpBase * 0.65)) : this.forfeit ? 0 : Math.round(xpBase * 0.3);
        const o = s.owned[f.id];
        const before = { lvl: o.lvl, xp: o.xp };
        const ups = TT.addXp(f.id, xp);
        return { id: f.id, xp, before, after: { lvl: o.lvl, xp: o.xp }, ups };
      });
      let coins = 0;
      const figs = [];
      if (won) {
        coins = en.coins || Math.round(40 + avgLvl * 12);
        s.coins += coins;
        s.stats.wins++;
        for (const id of this.p.rewardFigs || []) figs.push(Object.assign({ id }, TT.grantFigure(id)));
        const syn = c.sides[0].synergy;
        if (syn && syn.n >= 3) s.flags.synWin = true;
        s.stats.lossStreak = 0;
      } else {
        s.stats.losses++;
        s.stats.lossStreak = (s.stats.lossStreak || 0) + 1;
        // két (és öt) egymás utáni vereség után Raven felajánlja a könnyebb nehézséget
        const ls = s.stats.lossStreak;
        if ((ls === 2 || ls === 5) && (TT.settings.difficulty || 'normal') !== 'easy' && !this.p.tutorial) {
          setTimeout(() => {
            if (TT.scene !== this || this.state !== 'results') return;
            TT.ui.say([{ who: 'raven', text: 'Ez most nem jött össze… Ha túl nehéz, átállíthatom a harcokat Könnyűre. A Beállításokban bármikor visszaállíthatod.' }], () => {
              TT.ui.confirm('Legyen Könnyű a nehézség?', (ok) => {
                if (!ok) return;
                TT.settings.difficulty = 'easy';
                TT.store.writeSettings();
              }, 'Igen, könnyebben', 'Nem, maradjon');
            });
          }, 1400);
        } else if (!this.p.tutorial) {
          const tip = this.counterTip();
          if (tip) {
            setTimeout(() => {
              if (TT.scene !== this || this.state !== 'results') return;
              TT.ui.say([{ who: 'robin', text: tip }]);
            }, 1400);
          }
        }
      }
      if (this.p.onResult) this.p.onResult(won, this);
      TT.store.write();
      TT.checkAch();
      this.results = { won, coins, rows, figs, t: 0 };
      this.state = 'results';
      this.t = 0;
      if (rows.some((r) => r.ups > 0)) setTimeout(() => TT.audio.sfx('levelup'), 700);
      if (figs.length) setTimeout(() => TT.audio.sfx('reveal'), 1100);
      const items = [];
      const bw = 220;
      if (won) {
        items.push({ id: 'cont', x: TT.W / 2 - bw / 2, y: TT.BOT - 60, w: bw, h: 50, label: 'Tovább', color: '#2ecc71', onClick: () => this.finish(true) });
      } else if (this.p.noRetry) {
        items.push({ id: 'back', x: TT.W / 2 - bw / 2, y: TT.BOT - 60, w: bw, h: 50, label: 'Vissza', color: '#6c5ce7', onClick: () => this.finish(false) });
      } else {
        items.push({ id: 'retry', x: TT.W / 2 - bw - 10, y: TT.BOT - 60, w: bw, h: 50, label: 'Újra', color: '#ff6b35', onClick: () => this.retry() });
        items.push({ id: 'back', x: TT.W / 2 + 10, y: TT.BOT - 60, w: bw, h: 50, label: 'Vissza', color: '#6c5ce7', onClick: () => this.finish(false) });
      }
      this.menu.set(items);
    },
    updateResults(dt) {
      this.results.t += dt;
      if (this.results.t > 0.6) this.menu.update();
    },
    retry() {
      TT.go('battle', this.p);
    },
    finish(won) {
      const go = () => {
        if (this.p.after) this.p.after(won, this);
        else TT.go('world');
      };
      const outro = this.en.outro;
      if (won && outro && outro.length) TT.ui.say(outro, go);
      else go();
    },

    // ======================= RAJZOLÁS =======================
    draw(ctx) {
      const c = this.c;
      if (this.f3) {
        TT.fx.draw(ctx, 0);
        this.drawTelegraph(ctx);
        for (const b of this.banners) this.drawBanner(ctx, b);
        this.drawOverlay(ctx);
        return;
      }
      const sh = TT.shakeOffset();
      ctx.save();
      ctx.translate(sh.x, sh.y);
      TT.backdrop.draw(ctx, this.bg, TT.time);
      if (this.night) {
        ctx.fillStyle = 'rgba(14,20,64,0.48)';
        ctx.fillRect(-20, -20, TT.W + 40, TT.H + 40);
        const g = ctx.createRadialGradient(TT.W / 2, 400, 40, TT.W / 2, 400, 420);
        g.addColorStop(0, 'rgba(255,236,190,0.22)');
        g.addColorStop(1, 'rgba(255,236,190,0)');
        ctx.fillStyle = g;
        ctx.fillRect(-20, -20, TT.W + 40, TT.H + 40);
      }

      // szuper sötétítés
      if (this.superCine) {
        const a = Math.sin(Math.min(1, this.superCine.t / 0.9) * Math.PI) * 0.55;
        ctx.fillStyle = `rgba(10,5,25,${a})`;
        ctx.fillRect(-20, -20, TT.W + 40, TT.H + 40);
      }

      // figurák: előbb a pihenők, aztán az aktívak
      const all = [];
      for (const side of c.sides) side.fighters.forEach((f, i) => all.push({ f, active: i === side.active }));
      all.sort((a, b) => (a.active ? 1 : 0) - (b.active ? 1 : 0) || a.f.y - b.f.y);
      for (const o of all) this.drawFighter(ctx, o.f, o.active);
      if (this.krypto) this.drawKrypto(ctx, this.krypto);
      this.drawPet(ctx);
      if (this.lantern && TT.art.has3d(LANTERN.id)) {
        // a TT2 idle animációja elrepítené és a (fényként rajzolt) csillagot sötéten mutatná: a megjelenés egy kockáján áll
        const { f, t } = this.lantern;
        const facing = f.side === 0 ? 1 : -1;
        const k = U.ease.outBack(U.clamp(t / 0.4, 0, 1));
        TT.art.drawFigure(ctx, LANTERN, f.x - facing * 70, f.y - 120 + Math.sin(t * 2.5) * 8, 2.2 * k, {
          pedestal: false, yaw3d: t * 1.2, anim3d: { name: 'enter', t: Math.min(t, 0.2) }, live3d: true,
        });
      }

      // auras
      for (const a of this.auras) {
        const k = a.t / a.dur;
        ctx.save();
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = a.color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(a.f.x, a.f.y - 4, 50 + k * 30, 14 + k * 8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        if (Math.random() < 0.5) TT.fx.spawn(a.f.x + U.rand(-40, 40), a.f.y - U.rand(0, 40), { vy: -160, color: a.color, shape: 'star', size: 5, life: 0.6 });
      }
      for (const b of this.beams) this.drawBeam(ctx, b);
      for (const p of this.projectiles) if (p.delay <= 0) this.drawProjectile(ctx, p);
      TT.fx.draw(ctx, 0);
      this.drawTelegraph(ctx);
      for (const b of this.banners) this.drawBanner(ctx, b);
      ctx.restore();

      if (this.flashT > 0) {
        D.fill(ctx, `rgba(255,255,255,${this.flashT * 2.5})`);
      }
      this.drawOverlay(ctx);
    },

    // kezelőfelület és feliratok (a 3D és a rajzolt színpad fölött is ugyanaz)
    drawOverlay(ctx) {
      const st = this.state;
      // a kezelőfelület a visszaszámláláskor csúszik be, a harc végén kicsúszik
      const k = st === 'fight' ? 1 : st === 'count' ? U.ease.outCubic(U.clamp((this.t - 0.1) / 0.45, 0, 1)) : st === 'finish' ? 1 - U.ease.inOutQuad(U.clamp(this.t / 0.4, 0, 1)) : 0;
      // szuper alatt mozis csíkok; a sajátodnál a gombok is kimennek (az ellenfelénél kell a BLOKK)
      const sc = this.f3 && this.superCine && st === 'fight' ? this.superCine : null;
      this.cineK = U.approach(this.cineK || 0, sc ? 1 : 0, 0.09);
      this.cineC = U.approach(this.cineC || 0, sc && sc.f.side === 0 ? 1 : 0, 0.09);
      if (this.cineK > 0) {
        const h = 50 * U.ease.outCubic(this.cineK);
        ctx.fillStyle = '#0b0524';
        ctx.fillRect(TT.L, TT.TOP, TT.VW, h);
        ctx.fillRect(TT.L, TT.BOT - h, TT.VW, h);
      }
      if (k > 0) {
        ctx.save();
        ctx.translate(0, -(1 - k * (1 - U.ease.inOutQuad(this.cineK))) * 170);
        this.drawHud(ctx);
        ctx.restore();
        ctx.save();
        ctx.translate(0, (1 - k * (1 - U.ease.inOutQuad(this.cineC))) * 170);
        this.drawControls(ctx);
        ctx.restore();
      }
      if (this.tip) this.drawTip(ctx);
      if (st === 'vs') this.drawVs(ctx);
      if (st === 'count') this.drawCount(ctx);
      if (st === 'finish') this.drawFinish(ctx);
      TT.fx.draw(ctx, 1);
      if (st === 'results') this.drawResults(ctx);
    },

    // a városi kiskedvenc a harcban is ott ül a padon ülők előtt, győzelemkor ugrál örömében
    drawPet(ctx) {
      const key = TT.petOf && TT.petOf(TT.save);
      const pet = key && TT.PETS[key];
      if (!pet || !TT.art.has3d(pet.id)) return;
      const won = (this.state === 'finish' || this.state === 'results') && this.c.winner === 0;
      const hop = won ? Math.abs(Math.sin(TT.time * 7)) * 16 : Math.abs(Math.sin(TT.time * 1.6)) * 2;
      TT.art.drawFigure(ctx, pet, 108, 420 - hop, pet.scale * 1.15, {
        pedestal: false, yaw3d: won ? TT.time * 4 : -0.7, anim3d: { name: 'idle', t: won ? TT.time : 0 }, live3d: won,
      });
    },

    drawKrypto(ctx, k) {
      // beugrás → harapás (a TT2 „shoot” animációja) → visszaugrás és elhalványulás
      let x, alpha = 1, hop = 0;
      if (k.t < KRYPTO_BITE) {
        const p = U.ease.outCubic(k.t / KRYPTO_BITE);
        x = U.lerp(k.from, k.to, p);
        hop = Math.sin(p * Math.PI) * 50;
      } else if (k.t < 0.9) x = k.to;
      else {
        const p = (k.t - 0.9) / (KRYPTO_DUR - 0.9);
        x = U.lerp(k.to, k.from - 80, U.ease.inOutQuad(p));
        hop = Math.sin(p * Math.PI) * 40;
        alpha = 1 - p;
      }
      if (TT.art.has3d(KRYPTO.id)) {
        const anim3d = k.t < KRYPTO_BITE ? { name: 'enter', t: k.t } : k.t < 0.9 ? { name: 'ability', slot: 0, p: (k.t - KRYPTO_BITE) / (0.9 - KRYPTO_BITE) } : { name: 'idle', t: k.t };
        TT.art.drawFigure(ctx, KRYPTO, x, k.y - hop, 1.1, { pedestal: false, alpha, yaw3d: k.t < 0.9 ? 0.25 : Math.PI - 0.25, anim3d, live3d: true });
      } else {
        // a modell nélkül egy kék csík jelzi a rohamot
        ctx.save();
        ctx.globalAlpha = alpha * 0.8;
        ctx.fillStyle = '#3fa7ff';
        D.rr(ctx, x - 40, k.y - hop - 60, 80, 26, 13);
        ctx.fill();
        ctx.restore();
      }
    },

    drawFighter(ctx, f, active) {
      const c = this.c;
      const facing = f.side === 0 ? 1 : -1;
      let x = f.x, y = f.y;
      if (f.cameo && f.alive) {
        // kombó: a társ beugrik az aktív figura mellé
        const cm = f.cameo;
        const k = U.ease.outBack(U.clamp(cm.t / 0.35, 0, 1)) * (1 - U.clamp((cm.t - cm.dur + 0.3) / 0.3, 0, 1));
        const hx = cm.host.x - facing * 95, hy = cm.host.y + 6;
        const cx = U.lerp(f.x, hx, k), cy = U.lerp(f.y, hy, k) - Math.sin(Math.min(1, cm.t / 0.35) * Math.PI) * 60;
        TT.art.drawFigure(ctx, f.fig, cx, cy, U.lerp(f.s, 1.3, k), { facing, pose: cm.t > 0.35 ? 'cast' : 'cheer', t: TT.time + f.idx, pedestal: false, paint: f.side === 0 ? TT.paintOf(f.id) : null });
        if (Math.random() < 0.5) TT.fx.spawn(cx + U.rand(-30, 30), cy - U.rand(20, 110), { vy: -90, color: '#ffd23f', shape: 'star', size: 5, life: 0.5 });
        return;
      }
      let pose = 'idle', lean = 0, alpha = 1, rot = 0;
      const a = f.action;
      if (!f.alive) {
        const k = U.clamp(f.koT / 0.6, 0, 1);
        pose = 'ko';
        rot = -facing * U.ease.outBounce(k) * 1.35;
        alpha = active ? 1 - U.clamp((f.koT - 0.7) / 0.5, 0, 1) * 0.6 : 0.45;
      } else if (a) {
        const m = a.move;
        const opp = c.opp(f.side);
        if (a.t < a.windup) {
          pose = m.kind === 'melee' || m.melee || m.kind === 'slam' ? 'windup' : 'cast';
          lean = -0.05;
          if (a.isSuper) {
            TT.fx.spawn(x + U.rand(-30, 30), y - U.rand(20, 120), { vy: -100, color: '#ffd23f', shape: 'star', size: 6, life: 0.5 });
          }
        } else {
          pose = m.kind === 'self' || m.kind === 'beam' || (m.kind === 'shot' || (m.kind === 'multi' && !m.melee)) ? 'cast' : 'attack';
          if (a.melee && opp) {
            const last = a.hits[a.hits.length - 1];
            let k;
            if (a.t < a.windup + 0.12) k = (a.t - a.windup) / 0.12;
            else if (a.t < last + 0.06) k = 1;
            else k = 1 - (a.t - last - 0.06) / Math.max(0.01, a.end - last - 0.06);
            k = U.clamp(k, 0, 1);
            const dist = Math.abs(opp.x - f.x) - 110;
            x += facing * dist * U.ease.outCubic(k);
            if (a.hits.length > 1) lean += Math.sin(a.t * 30) * 0.1;
          }
          if (m.kind === 'slam') {
            const k = U.clamp((a.t - a.windup) / 0.2, 0, 1);
            y -= Math.sin(k * Math.PI) * 70;
            if (k >= 1 && !a._quake) {
              a._quake = true;
              TT.shake(10, 0.35);
              const t = c.opp(f.side);
              TT.fx.ring(f.x, f.y, { color: m.color, size: 20, size2: 140, life: 0.4, lw: 8 });
              if (t) TT.fx.burst(t.x, t.y, 12, { colors: [m.color, '#ffffff'], shape: 'square', speed: 260, size: 8, life: 0.6, g: 700, angle: -Math.PI / 2, spread: 1 });
            }
          }
        }
      } else if (f.stun > 0) pose = 'stun';
      else if (f.blocking) pose = 'block';
      if (f.kbT > 0 && f.alive && !a) {
        // visszalökés: gyorsan hátra, majd rugalmasan vissza a helyére
        const k = 1 - f.kbT / KNOCK_T;
        const push = k < 0.25 ? U.ease.outCubic(k / 0.25) : 1 - U.ease.inOutQuad((k - 0.25) / 0.75);
        x -= facing * f.kbA * push;
        lean -= 0.1 * push * (f.kbA / 30);
      }
      else if (f.hurtT > 0) pose = 'hurt';
      const over = this.state === 'finish' || this.state === 'results';
      // a harc végén a győztes csapat minden élő figurája ünnepel (a padon ülők is), a vesztesek szédelegnek
      if (pose === 'idle' && over && f.alive) pose = c.winner === f.side ? 'cheer' : 'stun';
      if (!active && f.alive) alpha = 0.92;

      ctx.save();
      ctx.globalAlpha = alpha;
      if (rot) {
        ctx.translate(x, y);
        ctx.rotate(rot * 0.2);
        ctx.translate(-x, -y);
      }
      // a 3D figurák saját animációja a harc állapotából
      let anim3d = { name: 'idle', t: TT.time + f.idx };
      if (!f.alive) anim3d = { name: 'ko', t: f.koT };
      else if (a) anim3d = { name: 'ability', slot: a.isSuper ? 'super' : a.slot, p: a.t / Math.max(0.01, a.end) };
      else if (f.stun > 0) anim3d = { name: 'stun', t: TT.time };
      else if (f.hurtT > 0) anim3d = { name: 'hurt', t: 0.28 - f.hurtT };
      else if (pose === 'cheer') anim3d = { name: 'cheer', t: TT.time + f.idx * 0.37 };
      else if (pose === 'stun') anim3d = { name: 'stun', t: TT.time + f.idx * 0.37 };
      else if (active && f.enterT != null && f.enterT < 0.9) anim3d = { name: 'enter', t: f.enterT };
      // a padon ülők nyugodt, álló pózban várnak (csak a rajz ring finoman): a ritkán frissülő kis kép
      // így nem lépked, és a harcoló figurák gyorsabban frissülhetnek
      if (!active && f.alive && pose === 'idle') anim3d = { name: 'idle', t: 0.4 + f.idx * 0.37 };
      // feltöltős támadás: fény a figura körül és töltés-kör a feje fölött
      if (a && a.move.charged && a.t < a.windup && f.alive) {
        const k = U.clamp(a.t / a.windup, 0, 1);
        const cy = y - 70 * f.s;
        ctx.save();
        const gl = ctx.createRadialGradient(x, cy, 4, x, cy, 90 * f.s);
        gl.addColorStop(0, U.rgba(a.move.color || '#ffd23f', 0.15 + 0.35 * k + Math.sin(TT.time * 18) * 0.06));
        gl.addColorStop(1, U.rgba(a.move.color || '#ffd23f', 0));
        ctx.fillStyle = gl;
        ctx.fillRect(x - 100 * f.s, cy - 100 * f.s, 200 * f.s, 200 * f.s);
        const ry = y - 168 * f.s / 1.55 - 26;
        ctx.beginPath();
        ctx.arc(x, ry, 17, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(18,10,44,0.85)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, ry, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
        ctx.lineWidth = 6;
        ctx.strokeStyle = k > 0.97 ? '#ffffff' : '#ffd23f';
        ctx.stroke();
        ctx.restore();
        D.text(ctx, String(Math.max(1, Math.ceil(a.windup - a.t))), x, ry + 1, { size: 15, align: 'center', color: '#ffffff' });
        if (Math.random() < 0.5) TT.fx.spawn(x + U.rand(-60, 60) * f.s, cy + U.rand(-60, 60) * f.s, { vx: 0, vy: -40, color: a.move.color || '#ffd23f', shape: 'star', size: 4, life: 0.4 });
      }
      // talapzat helyett csak egy puha árnyék a talpuk alatt (a földön marad, ha a figura felugrik)
      ctx.save();
      ctx.globalAlpha *= 0.28 * (1 - U.clamp((f.y - y) / 160, 0, 0.6));
      ctx.beginPath();
      ctx.ellipse(x, f.y + 3, 30 * f.s, 8 * f.s, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.restore();
      TT.art.drawFigure(ctx, f.fig, x, y, f.s, {
        facing, pose, lean, anim3d, flash: f.flashT > 0 ? 1 : 0, t: TT.time + f.idx,
        pedestal: false, paint: f.side === 0 ? TT.paintOf(f.id) : null, live3d: !active && f.alive && pose !== 'idle',
      });
      ctx.restore();
      if (pose === 'ko' && active && f.koT < 1.2) {
        // a figura kiesik — csillagok
        for (let i = 0; i < 3; i++) {
          const ang = TT.time * 4 + i * 2.1;
          D.star(ctx, x + Math.cos(ang) * 30, y - 40 + Math.sin(ang) * 8, 6, 2.5, 5);
          ctx.fillStyle = '#ffd23f';
          ctx.fill();
        }
      }
      // állapot jelzések a figurán
      if (f.alive && active) {
        if (f.stun > 0) {
          for (let i = 0; i < 3; i++) {
            const ang = TT.time * 5 + i * 2.1;
            D.star(ctx, x + Math.cos(ang) * 26, y - 165 * f.s / 1.55 + Math.sin(ang) * 7, 7, 3, 5);
            ctx.fillStyle = '#ffe066';
            ctx.fill();
            ctx.strokeStyle = '#1d1433';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }
        if (f.status.shield) {
          ctx.save();
          ctx.globalAlpha = 0.35 + Math.sin(TT.time * 6) * 0.1;
          ctx.beginPath();
          ctx.ellipse(x, y - 75, 70, 95, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#9be7ff';
          ctx.fill();
          ctx.globalAlpha = 0.8;
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
          ctx.restore();
        }
        if (f.blocking) {
          ctx.save();
          const perfect = f.blockT <= f.pw;
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.arc(x + facing * 48, y - 75, 62, -Math.PI / 2.4, Math.PI / 2.4, facing < 0);
          ctx.lineWidth = 10;
          ctx.strokeStyle = perfect ? '#7bff6b' : '#9be7ff';
          ctx.stroke();
          ctx.restore();
        }
        if (f.status.burn && Math.random() < 0.4) TT.fx.spawn(x + U.rand(-25, 25), y - U.rand(20, 120), { vy: -90, color: '#ff8c42', color2: '#ffd23f', shape: 'circle', size: 6, life: 0.5 });
        if (f.status.poison && Math.random() < 0.3) TT.fx.spawn(x + U.rand(-25, 25), y - U.rand(20, 120), { vy: -60, color: '#7bd65b', shape: 'circle', size: 5, life: 0.6 });
        if (f.status.slow && Math.random() < 0.2) TT.fx.spawn(x + U.rand(-30, 30), y - U.rand(20, 130), { vy: 40, color: '#bfefff', shape: 'star', size: 4, life: 0.6 });
        if (f.status.atkUp && Math.random() < 0.15) TT.fx.spawn(x + U.rand(-30, 30), y - U.rand(0, 30), { vy: -150, color: '#ff8c42', shape: 'spark', size: 4, life: 0.5 });
        if (f.status.regen && Math.random() < 0.15) TT.fx.spawn(x + U.rand(-30, 30), y - U.rand(20, 120), { vy: -80, color: '#7bff6b', shape: 'star', size: 4, life: 0.6 });
      }
    },

    drawProjectile(ctx, p) {
      const k = U.clamp(p.t / p.dur, 0, 1);
      const x = U.lerp(p.x0, p.x1, k);
      const y = U.lerp(p.y0, p.y1, k) - Math.sin(k * Math.PI) * (p.fx === 'banana' || p.fx === 'pie' || p.fx === 'rock' || p.fx === 'brick' || p.fx === 'box' ? 60 : 12);
      const dir = Math.sign(p.x1 - p.x0) || 1;
      const sz = p.big ? 1.6 : 1;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sz, sz);
      const col = p.color;
      const spin = TT.time * 18;
      const OUT = '#1d1433';
      const blob = (r, c) => {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = c;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = OUT;
        ctx.stroke();
      };
      // csóva
      if (Math.random() < 0.7) TT.fx.spawn(x, y, { color: col, size: 5 * sz, life: 0.25, shape: 'circle', alpha: 0.6 });
      switch (p.fx) {
        case 'bird':
          ctx.rotate(spin);
          ctx.beginPath();
          ctx.moveTo(-14, 6);
          ctx.quadraticCurveTo(0, -12, 14, 6);
          ctx.quadraticCurveTo(0, -2, -14, 6);
          ctx.fillStyle = col;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = OUT;
          ctx.stroke();
          break;
        case 'star':
        case 'shuriken':
          ctx.rotate(spin);
          D.star(ctx, 0, 0, 12, p.fx === 'shuriken' ? 4 : 5.5, p.fx === 'shuriken' ? 4 : 5);
          ctx.fillStyle = col;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = OUT;
          ctx.stroke();
          break;
        case 'arrow':
          ctx.scale(dir, 1);
          ctx.fillStyle = '#8b5a2b';
          ctx.fillRect(-18, -1.5, 26, 3);
          ctx.beginPath();
          ctx.moveTo(14, 0);
          ctx.lineTo(6, -6);
          ctx.lineTo(6, 6);
          ctx.closePath();
          ctx.fillStyle = col;
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-20, -4, 6, 8);
          break;
        case 'note':
          ctx.fillStyle = col;
          ctx.font = TT.font(30);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 4;
          ctx.strokeStyle = OUT;
          ctx.strokeText('♪', 0, 0);
          ctx.fillText('♪', 0, 0);
          break;
        case 'hex':
          ctx.rotate(spin * 0.5);
          ctx.beginPath();
          for (let i = 0; i <= 6; i++) ctx.lineTo(Math.cos(i * 1.047) * 12, Math.sin(i * 1.047) * 12);
          ctx.fillStyle = U.rgba(col, 0.75);
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
          break;
        case 'rock':
        case 'brick':
          ctx.rotate(spin * 0.4);
          ctx.beginPath();
          ctx.moveTo(-12, -6);
          ctx.lineTo(-4, -13);
          ctx.lineTo(10, -9);
          ctx.lineTo(13, 6);
          ctx.lineTo(0, 12);
          ctx.lineTo(-11, 7);
          ctx.closePath();
          ctx.fillStyle = p.fx === 'brick' ? '#b5523b' : col;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = OUT;
          ctx.stroke();
          break;
        case 'banana':
          ctx.rotate(spin * 0.6);
          ctx.beginPath();
          ctx.arc(0, -8, 14, 0.3, Math.PI - 0.3);
          ctx.arc(0, -14, 14, Math.PI - 0.5, 0.5, true);
          ctx.closePath();
          ctx.fillStyle = '#ffe066';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = OUT;
          ctx.stroke();
          break;
        case 'rocket':
          ctx.scale(dir, 1);
          D.rr(ctx, -14, -5, 24, 10, 5);
          ctx.fillStyle = '#d8dde6';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = OUT;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(10, -5);
          ctx.lineTo(17, 0);
          ctx.lineTo(10, 5);
          ctx.fillStyle = '#ff4f4f';
          ctx.fill();
          TT.fx.spawn(x - dir * 16, y, { color: '#ffb000', color2: '#ff4f4f', size: 7, life: 0.25, shape: 'circle' });
          break;
        case 'card':
          ctx.rotate(spin * 0.7);
          D.rr(ctx, -8, -11, 16, 22, 3);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = OUT;
          ctx.stroke();
          D.star(ctx, 0, 0, 5, 2.4, 4);
          ctx.fillStyle = col;
          ctx.fill();
          break;
        case 'rabbit':
          blob(10, '#ffffff');
          ctx.beginPath();
          ctx.ellipse(-4, -14, 3, 8, -0.2, 0, Math.PI * 2);
          ctx.ellipse(4, -14, 3, 8, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ff6b8a';
          ctx.beginPath();
          ctx.arc(0, 2, 2, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'heart':
          ctx.beginPath();
          ctx.moveTo(0, 10);
          ctx.bezierCurveTo(-16, -2, -8, -14, 0, -5);
          ctx.bezierCurveTo(8, -14, 16, -2, 0, 10);
          ctx.fillStyle = col;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = OUT;
          ctx.stroke();
          break;
        case 'pie':
          ctx.rotate(spin * 0.3);
          ctx.beginPath();
          ctx.ellipse(0, 0, 16, 7, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#e0a060';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = OUT;
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(0, -2, 12, 4, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          break;
        case 'box':
          ctx.rotate(spin * 0.25);
          D.rr(ctx, -13, -13, 26, 26, 2);
          ctx.fillStyle = p.color;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = OUT;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.6)';
          ctx.fillRect(-3, -13, 6, 26);
          break;
        case 'bubble':
          ctx.beginPath();
          ctx.arc(0, 0, 11, 0, Math.PI * 2);
          ctx.fillStyle = U.rgba(col, 0.45);
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(-4, -4, 3, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          break;
        case 'tape':
          ctx.rotate(spin * 0.5);
          ctx.beginPath();
          ctx.arc(0, 0, 11, 0, Math.PI * 2);
          ctx.fillStyle = '#c8a165';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = OUT;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, 5, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.stroke();
          break;
        case 'peanut':
          ctx.rotate(spin * 0.4);
          ctx.beginPath();
          ctx.ellipse(-4, 0, 6, 5, 0, 0, Math.PI * 2);
          ctx.ellipse(4, 0, 6, 5, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#fffbe6';
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = OUT;
          ctx.stroke();
          break;
        case 'fish':
          ctx.scale(dir, 1);
          ctx.beginPath();
          ctx.ellipse(0, 0, 12, 7, 0, 0, Math.PI * 2);
          ctx.fillStyle = col;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = OUT;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-10, 0);
          ctx.lineTo(-18, -7);
          ctx.lineTo(-18, 7);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        case 'moth':
          ctx.beginPath();
          ctx.ellipse(-6, 0, 8, 12 * Math.abs(Math.sin(spin)), -0.4, 0, Math.PI * 2);
          ctx.ellipse(6, 0, 8, 12 * Math.abs(Math.sin(spin)), 0.4, 0, Math.PI * 2);
          ctx.fillStyle = col;
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = OUT;
          ctx.stroke();
          break;
        case 'lasso':
          ctx.rotate(spin * 0.5);
          ctx.beginPath();
          ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2);
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = col;
          ctx.stroke();
          break;
        case 'pillow':
          ctx.rotate(spin * 0.3);
          D.rr(ctx, -14, -9, 28, 18, 7);
          ctx.fillStyle = col;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = OUT;
          ctx.stroke();
          break;
        case 'bomb':
          blob(10, '#2a2a36');
          ctx.fillStyle = '#ffb000';
          ctx.beginPath();
          ctx.arc(6, -10, 3 + Math.random() * 2, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'smoke':
          blob(12, '#9aa5b1');
          break;
        case 'coin':
          D.coin(ctx, 0, 0, 11);
          break;
        default: {
          // gömb (magic, orb, blob…)
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 14);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.4, col);
          g.addColorStop(1, U.rgba(col, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, 16, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
      }
      ctx.restore();
    },

    drawBeam(ctx, b) {
      const f = b.f, t = b.target;
      if (!t) return;
      const k = b.t / b.dur;
      const dir = f.side === 0 ? 1 : -1;
      const x0 = f.x + dir * 36, y0 = f.y - 82 * f.s / 1.55;
      const x1 = t.x, y1 = t.y - 70;
      const grow = U.clamp(b.t / 0.08, 0, 1);
      const xe = U.lerp(x0, x1, grow);
      const w = (b.big ? 34 : 18) * (1 - Math.pow(k, 3)) * (0.85 + Math.sin(TT.time * 50) * 0.15);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.strokeStyle = U.rgba(b.color, 0.55);
      ctx.lineWidth = w * 1.8;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      if (b.fx === 'lightning') {
        for (let i = 1; i < 8; i++) ctx.lineTo(U.lerp(x0, xe, i / 8), U.lerp(y0, y1, i / 8) + U.rand(-14, 14));
      }
      ctx.lineTo(xe, y1);
      ctx.stroke();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = w;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = w * 0.35;
      ctx.stroke();
      if (b.fx === 'sonic') {
        for (let i = 0; i < 4; i++) {
          const q = ((TT.time * 3 + i / 4) % 1);
          ctx.beginPath();
          ctx.ellipse(U.lerp(x0, xe, q), U.lerp(y0, y1, q), 8, w * 0.9, 0, 0, Math.PI * 2);
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        }
      }
      ctx.restore();
      if (Math.random() < 0.6) TT.fx.spawn(x1 + U.rand(-10, 10), y1 + U.rand(-10, 10), { color: b.color, shape: 'spark', vx: -dir * U.rand(50, 250), vy: U.rand(-200, 200), size: 4, life: 0.3 });
    },

    // Bejövő támadás jelzése: zsugorodó kör a célpont körül (zöld = tökéletes blokk ablak)
    // a soron következő ellenséges találatig hátralévő idő (null, ha nem jön támadás)
    incoming() {
      const c = this.c;
      if (this.state !== 'fight') return null;
      const en = c.act(1), me = c.act(0);
      if (!en || !me || !en.alive || !me.alive) return null;
      const a = en.action;
      if (!a || a.kind === 'self' || a.hi >= a.hits.length) return null;
      const tt = a.hits[a.hi] - a.t;
      if (tt < -0.05) return null;
      return { en, me, a, tt };
    },

    drawTelegraph(ctx) {
      if (this.live()) return;
      const inc = this.incoming();
      if (!inc) return;
      const { en, me, a, tt } = inc;
      const total = Math.max(0.3, a.hits[0]);
      const k = U.clamp(tt / total, 0, 1);
      const S = U.clamp(me.s / 1.55, 0.7, 1.5), cy = me.y - 52 * me.s;
      const r0 = 46 * S, rp = (46 + (me.pw / total) * 110) * S, r = (46 + k * 110) * S;
      const inPerfect = tt <= me.pw;
      ctx.save();
      // a jó pillanat sávja: ha a kör ide ér, tökéletes a blokk
      ctx.beginPath();
      ctx.arc(me.x, cy, rp, 0, Math.PI * 2);
      ctx.arc(me.x, cy, r0, 0, Math.PI * 2, true);
      ctx.fillStyle = inPerfect ? 'rgba(93,255,122,0.5)' : 'rgba(93,255,122,0.2)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(93,255,122,0.75)';
      ctx.beginPath();
      ctx.arc(me.x, cy, rp, 0, Math.PI * 2);
      ctx.stroke();
      const c = inPerfect ? '#5dff7a' : tt < 0.6 ? '#ffd23f' : '#ffffff';
      ctx.shadowColor = c;
      ctx.shadowBlur = 14;
      ctx.lineWidth = (inPerfect ? 9 : 5) * S;
      ctx.strokeStyle = c;
      ctx.beginPath();
      ctx.arc(me.x, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 4 * S;
      for (let i = 0; i < 4; i++) {
        const q = (i * Math.PI) / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(me.x + Math.cos(q) * (r + 4 * S), cy + Math.sin(q) * (r + 4 * S));
        ctx.lineTo(me.x + Math.cos(q) * (r + 16 * S), cy + Math.sin(q) * (r + 16 * S));
        ctx.stroke();
      }
      ctx.restore();
      // felkiáltójel az ellenfél feje felett
      const ey = Math.max(TT.TOP + 176, en.y - 104 * en.s - 16) + Math.sin(TT.time * 14) * 3;
      D.badge(ctx, en.x, ey, '!', { r: 19, color: a.isSuper ? '#ffb000' : '#ff3d5a' });
      // tanulóidőben (az első 10 tökéletes blokkig, vagy könnyű fokozaton) a zöld ablak elején „MOST!” és egy csippanás
      const learning = (TT.save.stats.perfects || 0) < 10 || TT.settings.difficulty === 'easy';
      if (learning && inPerfect && !me.blocking) {
        const key = a.hi + ':' + a.hits[a.hi];
        if (this.cue !== a || this.cueKey !== key) {
          this.cue = a;
          this.cueKey = key;
          TT.audio.sfx('cue');
        }
        D.text(ctx, 'MOST!', me.x, Math.max(TT.TOP + 170, me.y - 104 * me.s - 18), { size: 42 * (1 + Math.sin(TT.time * 20) * 0.06), align: 'center', color: '#7bff6b', lw: 8 });
      }
    },

    drawBanner(ctx, b) {
      const f = b.f;
      const inK = U.ease.outBack(U.clamp(b.t / 0.16, 0, 1));
      const a = Math.min(1, b.t / 0.08) * Math.min(1, (b.dur - b.t) / 0.22);
      const size = b.sup ? 34 : 22;
      const w = D.measure(ctx, b.text, size) + size * 2.4;
      const x = U.clamp(f.x, TT.L + w / 2 + 16, TT.R - w / 2 - 16);
      const y = Math.max(TT.TOP + (b.sup ? 184 : 172), f.y - 104 * f.s - (b.sup ? 52 : 30));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(x + (f.side === 0 ? -1 : 1) * (1 - inK) * 60, y);
      ctx.scale(inK, inK);
      D.banner(ctx, b.text, 0, 0, { size, color: b.sup ? (f.side === 0 ? '#ff9a1f' : '#e0245e') : f.side === 0 ? '#2f7dff' : '#e8354d', textColor: b.color, tilt: b.sup ? -0.03 : 0 });
      ctx.restore();
    },

    // arckép ferde keretben
    portrait(ctx, f, x, y, s, o) {
      o = o || {};
      const T = TT.TYPES[f.fig.type], ln = s > 50 ? 4 : 2.5, r = s * 0.2;
      ctx.save();
      D.rr(ctx, x - ln, y - ln, s + ln * 2, s + ln * 2 + (s > 50 ? 4 : 0), r + ln);
      ctx.fillStyle = D.INK;
      ctx.fill();
      D.rr(ctx, x, y, s, s, r);
      ctx.fillStyle = o.edge || T.color;
      ctx.fill();
      ctx.clip();
      // ritkaság: kemény szélű sarokcsík
      ctx.fillStyle = TT.RARITY[f.fig.rarity].color;
      ctx.beginPath();
      ctx.moveTo(x, y + s * 0.72);
      ctx.lineTo(x + s, y + s * 0.5);
      ctx.lineTo(x + s, y + s);
      ctx.lineTo(x, y + s);
      ctx.fill();
      if (!f.alive) ctx.filter = 'grayscale(1)';
      const img = TT.art.figureCanvas(f.id, 160, { pedestal: false, paint: f.side === 0 ? undefined : null });
      const z = s * 1.62;
      ctx.drawImage(img, x + s / 2 - z / 2, y - s * 0.02, z, z);
      ctx.restore();
    },

    drawHud(ctx) {
      const c = this.c;
      const L = this.controlsLayout();
      const T0 = TT.TOP;
      // sötétítés felül, hogy minden háttéren olvasható legyen
      const sg = ctx.createLinearGradient(0, T0, 0, T0 + 130);
      sg.addColorStop(0, 'rgba(8,3,28,0.55)');
      sg.addColorStop(1, 'rgba(8,3,28,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(TT.L, T0, TT.VW, 130);
      for (let s = 0; s < 2; s++) {
        const side = c.sides[s];
        const f = side.fighters[side.active];
        const right = s === 1;
        const P = L.plates[s];
        const { x, y, w, h } = P;
        const px = right ? x + w - h : x; // arckép helye
        const bx = right ? x + 6 : x + h + 4, bw = w - h - 10;
        const col = right ? '#e8354d' : '#2f7dff';
        // lemez
        D.card(ctx, right ? x : x + h * 0.4, y + 4, w - h * 0.4, h - 10, { fill: '#2b1f5c', band: col === '#e8354d' ? D.PAL.red : D.PAL.blue, bandH: 25, r: 11 });
        this.portrait(ctx, f, px + 2, y + 1, h - 4, { edge: f.phase2 ? '#ff2a2a' : undefined });
        D.typeIcon(ctx, f.fig.type, right ? px + h - 6 : px + 5, y + h - 9, 12);
        // név és szint
        const nx = right ? bx + bw - 8 : bx + 10;
        D.text(ctx, f.fig.short, nx, y + 17.5, { size: 20, align: right ? 'right' : 'left', maxWidth: bw - 76, display: true, stroke: false, color: right ? '#ffffff' : D.INK });
        D.text(ctx, String(f.lvl), right ? bx + 14 : bx + bw - 12, y + 17.5, { size: 20, align: right ? 'left' : 'right', display: true, stroke: false, color: right ? '#ffffff' : D.INK });
        D.text(ctx, 'SZINT', right ? bx + 16 + D.measure(ctx, String(f.lvl), 20) + 4 : bx + bw - 14 - D.measure(ctx, String(f.lvl), 20) - 4, y + 19, { size: 11, align: right ? 'left' : 'right', stroke: false, color: right ? '#ffffff' : D.INK });
        // élet
        const fr = f.hp / f.maxHp;
        const hpc = fr > 0.5 ? '#3fe06a' : fr > 0.25 ? '#ffc400' : '#ff3b45';
        ctx.save();
        if (right) {
          // az ellenfél sávja középről kifelé fogy (tükrözve)
          ctx.translate(bx * 2 + bw, 0);
          ctx.scale(-1, 1);
        }
        D.bar(ctx, bx + 4, y + 35, bw - 12, 17, fr, { color: hpc, ghost: f.ghost / f.maxHp, ghostColor: '#ffffff' });
        // szuper és pajzs
        const full = f.superM >= 100;
        D.bar(ctx, bx + 4, y + 58, bw * 0.58, 7, f.superM / 100, { color: full ? '#ffd23f' : '#b45cff', stroke: full ? '#ffe9a0' : 'rgba(255,255,255,0.45)' });
        D.bar(ctx, bx + bw * 0.62 + 6, y + 58, bw * 0.38 - 14, 7, f.guard / 100, { color: '#7fd4ff', stroke: 'rgba(255,255,255,0.45)' });
        ctx.restore();
        D.text(ctx, Math.ceil(f.hp) + ' / ' + f.maxHp, bx + bw / 2, y + 43.5, { size: 13, align: 'center', lw: 3 });
        // állapotok
        let sx = right ? x + w - h - 12 : x + h + 12;
        const chip = (lbl, color, left) => {
          D.rr(ctx, sx - 20, y + h + 1, 40, 23, 8);
          ctx.fillStyle = D.INK;
          ctx.fill();
          D.rr(ctx, sx - 17.5, y + h + 3.5, 35, 18, 6);
          ctx.fillStyle = '#5a4f80';
          ctx.fill();
          ctx.save();
          ctx.clip();
          ctx.fillStyle = color;
          ctx.fillRect(sx - 18, y + h + 3 + 19 * (1 - left), 36, 19);
          ctx.restore();
          D.text(ctx, lbl, sx, y + h + 12, { size: 12, align: 'center', lw: 3 });
          sx += right ? -43 : 43;
        };
        if (f.stun > 0) chip('KÁ', '#ffb400', 1);
        for (const k of Object.keys(f.status)) {
          const o = f.status[k];
          chip(STATUS_LBL[k] || '?', TT.STATUS[k].color, o.max ? U.clamp(o.t / o.max, 0, 1) : 1);
        }
        // pihenők
        const bench = side.fighters.filter((ff, i) => i !== side.active);
        bench.forEach((bf, k) => {
          const B = right ? { x: TT.R - 12 - 118 - k * 122, y: this.benchY(1), w: 118, h: 40 } : L.bench[k];
          const canSwap = s === 0 && bf.alive && side.swapCd <= 0 && this.state === 'fight';
          ctx.save();
          ctx.globalAlpha = bf.alive ? 1 : 0.55;
          D.card(ctx, B.x, B.y, B.w, B.h - 3, { fill: canSwap ? D.PAL.cream : '#4a4170', r: 9, lip: canSwap ? 4 : 2, line: 3 });
          const bi = canSwap ? D.INK : '#ffffff';
          this.portrait(ctx, bf, B.x + 4, B.y + 3, 31);
          D.text(ctx, bf.fig.short, B.x + 44, B.y + 12, { size: 14, maxWidth: B.w - 50, stroke: false, color: bi });
          D.bar(ctx, B.x + 44, B.y + 23, B.w - 54, 9, bf.hp / bf.maxHp, { color: bf.hp / bf.maxHp > 0.35 ? '#3fe06a' : '#ff5a45', stroke: 'rgba(255,255,255,0.5)' });
          ctx.restore();
          if (!bf.alive) D.text(ctx, 'K.O.', B.x + 80, B.y + 27, { size: 16, align: 'center', color: '#ff5a5a', display: true });
          // típus-előny a mostani ellenféllel szemben: zöld fel-nyíl, ha erős ellene, piros le-nyíl, ha gyenge
          const foe = this.c.act(1 - s);
          if (s === 0 && bf.alive && foe && foe.alive) {
            const up = TT.matchMult(bf.fig, foe.fig) > 1.001, down = TT.matchMult(foe.fig, bf.fig) > 1.001;
            if (up || down) {
              const ax = B.x + 38, ay = B.y + 32, d = up ? -1 : 1;
              ctx.beginPath();
              ctx.arc(ax, ay, 8.5, 0, Math.PI * 2);
              ctx.fillStyle = up ? '#1fbf55' : '#e8354d';
              ctx.fill();
              ctx.lineWidth = 1.5;
              ctx.strokeStyle = '#ffffff';
              ctx.stroke();
              ctx.beginPath();
              ctx.moveTo(ax, ay + 4.5 * d);
              ctx.lineTo(ax + 4.5, ay - 3 * d);
              ctx.lineTo(ax - 4.5, ay - 3 * d);
              ctx.closePath();
              ctx.fillStyle = '#ffffff';
              ctx.fill();
            }
          }
          if (s === 0 && this.state === 'fight') {
            if (!TT.input.isTouch()) D.keycap(ctx, k === 0 ? 'Q' : 'E', B.x + B.w - 8, B.y + 4, { size: 11 });
            if (side.swapCd > 0 && bf.alive) {
              ctx.save();
              D.rr(ctx, B.x, B.y, B.w, B.h - 3, 9);
              ctx.clip();
              ctx.fillStyle = 'rgba(8,3,28,0.6)';
              ctx.fillRect(B.x, B.y, B.w * (side.swapCd / SWAP_CD), B.h);
              ctx.restore();
            }
          }
        });
      }
      if (this.state === 'fight') {
        if (this.mode && !this.auto) {
          const left = this.itemLimit - this.itemsUsed;
          D.button(ctx, L.speed.x, L.speed.y, L.speed.w, L.speed.h, String(left), { color: left > 0 ? 'teal' : '#8d86a6', size: 19, icon: 'pizza', disabled: !this.itemLimit });
        } else D.button(ctx, L.speed.x, L.speed.y, L.speed.w, L.speed.h, this.speed > 1 ? '×1.6' : '×1', { color: this.speed > 1 ? 'gold' : 'cream', size: 19 });
        if (!this.p.tutorial) D.button(ctx, L.auto.x, L.auto.y, L.auto.w, L.auto.h, 'AUTO', { color: this.auto ? 'green' : 'cream', size: 19, icon: false });
      }
      // ki kit kontráz most: élő jelző a felső gombok alatt (koppintásra a teljes táblázat)
      const me = c.act(0), foe = c.act(1);
      if (me && foe && (this.state === 'fight' || this.state === 'count')) {
        const m1 = TT.matchMult(me.fig, foe.fig), m2 = TT.matchMult(foe.fig, me.fig);
        const fmt = (m) => (m > 1.001 ? '+' : m < 0.999 ? '−' : '±') + Math.round(Math.abs(m - 1) * 100) + '%';
        const cl = L.chart;
        D.card(ctx, cl.x, cl.y, cl.w, cl.h - 3, { fill: D.PAL.cream, r: 9, lip: 4, line: 3 });
        const cc = (m, me2) => (m > 1.001 ? (me2 ? '#0a8a3a' : '#d0281a') : m < 0.999 ? (me2 ? '#d0281a' : '#0a8a3a') : D.INK);
        D.text(ctx, 'Te ' + fmt(m1), cl.x + 12, cl.y + cl.h / 2 - 0.5, { size: 16, color: cc(m1, true), stroke: false });
        D.icon(ctx, 'versus', cl.x + cl.w / 2, cl.y + cl.h / 2 - 1.5, 20, D.INK);
        D.text(ctx, 'Ő ' + fmt(m2), cl.x + cl.w - 12, cl.y + cl.h / 2 - 0.5, { size: 16, align: 'right', color: cc(m2, false), stroke: false });
      }
      D.button(ctx, L.pause.x, L.pause.y, L.pause.w, L.pause.h, '', { color: 'cream', icon: 'pause' });
      // kevés élet: lüktető vörös keret
      if (me && me.alive && me.hp / me.maxHp < 0.25 && this.state === 'fight') {
        const a = 0.22 + 0.16 * Math.sin(TT.time * 6);
        const g = ctx.createRadialGradient(TT.W / 2, 270, TT.VH * 0.52, TT.W / 2, 270, TT.VW * 0.62);
        g.addColorStop(0, 'rgba(255,20,50,0)');
        g.addColorStop(1, `rgba(255,20,50,${a})`);
        D.fill(ctx, g);
      }
    },

    drawControls(ctx) {
      if (this.modeDef() && !this.auto) {
        if (this.live()) this.mode.paint(ctx);
        return;
      }
      const c = this.c;
      const f = c.act(0);
      if (!f) return;
      const L = this.controlsLayout();
      const canAct = c.canAct(f);
      const keys = !TT.input.isTouch();
      const B0 = TT.BOT;
      const sg = ctx.createLinearGradient(0, B0, 0, B0 - 150);
      sg.addColorStop(0, 'rgba(8,3,28,0.6)');
      sg.addColorStop(1, 'rgba(8,3,28,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(TT.L, B0 - 150, TT.VW, 150);
      const tcol = TT.TYPES[f.fig.type].color;
      L.cards.forEach((card, i) => {
        const mv = card.mv, m = mv.m;
        const ready = mv.c >= 1;
        const { x, y, w, h } = card;
        // a kész kártya kicsit kiemelkedik, a frissen megtelt megpattan
        this.cardPop = this.cardPop || [0, 0, 0];
        this.cardPop[i] = ready ? Math.min(1, this.cardPop[i] + 0.12) : 0;
        const lift = ready ? 5 * U.ease.outBack(this.cardPop[i]) : 0;
        ctx.save();
        ctx.translate(0, -lift);
        const on = ready && canAct;
        D.card(ctx, x, y, w, h - 5, { fill: ready ? D.PAL.cream : '#b9b0d0', sel: on, selColor: '#ffffff', r: 12, lip: 6, line: 4 });
        ctx.save();
        D.rr(ctx, x, y, w, h - 5, 12);
        ctx.clip();
        // töltés: a papír alulról színesedik ki
        if (!ready) {
          ctx.fillStyle = D.PAL.cream;
          ctx.fillRect(x, y + (h - 5) * (1 - mv.c), w, h);
          ctx.fillStyle = D.INK;
          ctx.fillRect(x, y + (h - 5) * (1 - mv.c) - 1.5, w, 3);
        }
        ctx.fillStyle = ready ? tcol : U.mix(tcol, '#b9b0d0', 0.45);
        ctx.fillRect(x, y, w, 28);
        ctx.fillStyle = D.INK;
        ctx.fillRect(x, y + 28, w, 3);
        ctx.restore();
        D.text(ctx, m.name, x + 11, y + 15.5, { size: 17, maxWidth: w - (keys ? 40 : 20), color: '#ffffff', lw: 3.5, display: true });
        const info = m.kind === 'self' ? (m.heal ? 'Gyógyít' : m.shield ? 'Pajzs' : 'Erősít') : String(m.power) + (m.hits > 1 ? ' ×' + m.hits : '');
        if (m.kind === 'self') {
          D.icon(ctx, m.shield ? 'shield' : 'plus', x + 21, y + 47, 20, '#0a8a3a');
          D.text(ctx, info, x + 36, y + 48, { size: 18, color: '#0a8a3a', stroke: false, display: true });
        } else {
          D.icon(ctx, 'hurt', x + 21, y + 47, 21, D.PAL.red);
          D.text(ctx, info, x + 36, y + 48, { size: 24, color: D.INK, stroke: false, display: true });
        }
        if (m.eff.length) {
          const e = m.eff[0];
          D.text(ctx, TT.STATUS[e.s].name + (e.p < 1 ? ' ' + Math.round(e.p * 100) + '%' : ''), x + 12, y + h - 18, { size: 13, color: '#5a4a78', stroke: false, maxWidth: w - (m.charged ? 78 : 24) });
        }
        if (m.charged) {
          D.rr(ctx, x + w - 62, y + h - 28, 54, 18, 6);
          ctx.fillStyle = D.PAL.gold;
          ctx.fill();
          D.text(ctx, 'TÖLT ' + TT.CHARGE_T + 'mp', x + w - 35, y + h - 18.5, { size: 11, align: 'center', color: D.INK, stroke: false });
        }
        if (keys) D.keycap(ctx, String(i + 1), x + w - 15, y + 15, { size: 12 });
        ctx.restore();
      });
      // ---- szuper: kerek mérő, tele állapotban izzik
      const circ = (o) => [o.x + o.w / 2, o.y + o.h / 2, o.w / 2];
      {
        const [cx, cy, r] = circ(L.sup);
        const full = f.superM >= 100;
        if (full) {
          // tele: forgó, tuskontúros csillagkoszorú
          ctx.save();
          D.star(ctx, cx, cy, r + 20 + Math.sin(TT.time * 7) * 3, r + 4, 14, TT.time * 0.9);
          ctx.fillStyle = '#ffffff';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 8;
          ctx.strokeStyle = D.INK;
          ctx.stroke();
          ctx.fill();
          ctx.restore();
        }
        D.roundButton(ctx, cx, cy, r, '', { color: full ? 'gold' : '#4a4470' });
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, 7);
        ctx.clip();
        if (!full) {
          const lv = cy + r - 2 * r * (f.superM / 100);
          ctx.fillStyle = D.PAL.violet;
          ctx.beginPath();
          ctx.moveTo(cx - r, cy + r);
          for (let q = 0; q <= 8; q++) ctx.lineTo(cx - r + (q / 8) * r * 2, lv + Math.sin(TT.time * 4 + q * 1.1) * 2.5);
          ctx.lineTo(cx + r, cy + r);
          ctx.lineWidth = 5;
          ctx.strokeStyle = D.INK;
          ctx.stroke();
          ctx.fill();
        }
        ctx.restore();
        D.icon(ctx, 'star', cx, cy - 10, r * 0.78, full ? D.INK : '#ffffff');
        D.text(ctx, 'SZUPER', cx, cy + r * 0.42, { size: 19, align: 'center', color: full ? D.INK : '#ffffff', stroke: !full, lw: 4, display: true });
        if (full) D.tag(ctx, f.sup.name, U.clamp(cx, TT.L, TT.R - 110), cy - r - 32, { size: 15, color: '#ffc91f' });
        else D.text(ctx, Math.floor(f.superM) + '%', cx, cy + r * 0.76, { size: 12, align: 'center', color: '#e9d8ff', lw: 3 });
        if (keys) D.keycap(ctx, 'R', cx + r * 0.78, cy - r * 0.72, { size: 12 });
      }
      // ---- kellék
      if (!this.p.tutorial) {
        const [cx, cy, r] = circ(L.item);
        const left = this.itemLimit - this.itemsUsed;
        const total = Object.values(TT.save.items || {}).reduce((a, b) => a + b, 0);
        const on = left > 0 && total > 0;
        D.roundButton(ctx, cx, cy, r, '', { color: on ? 'teal' : '#4a4470' });
        D.icon(ctx, 'pizza', cx, cy + 1, r * 1.15, on ? D.INK : '#5d5774');
        D.text(ctx, 'KELLÉK', cx, cy + r + 9, { size: 13, align: 'center' });
        if (this.itemLimit) D.badge(ctx, cx + r * 0.75, cy - r * 0.7, String(left), { r: 11, color: on ? '#ff3d5a' : '#6a6490' });
        if (keys) D.keycap(ctx, 'F', cx - r * 0.8, cy - r * 0.75, { size: 11 });
      }
      // ---- blokk
      {
        const [cx, cy, r] = circ(L.block);
        const on = f.blocking;
        // bejövő támadásnál a gomb is jelez: sárgán villog, a tökéletes blokk ablakban zölden világít
        const inc = this.incoming();
        if (inc && !on) {
          const hot = inc.tt <= inc.me.pw;
          ctx.save();
          ctx.globalAlpha = hot ? 1 : 0.7 + 0.3 * Math.sin(TT.time * 18);
          ctx.lineWidth = hot ? 10 : 7;
          ctx.strokeStyle = hot ? '#5dff7a' : '#ffd23f';
          ctx.beginPath();
          ctx.arc(cx, cy, r + 9, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        D.roundButton(ctx, cx, cy, r, '', { color: on ? 'green' : 'blue', pressed: on });
        const oy = on ? 4 : 0;
        // a pajzs ereje körben
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, cy + oy, r - 7, Math.PI * 0.75, Math.PI * 2.25);
        ctx.strokeStyle = 'rgba(8,3,28,0.45)';
        ctx.stroke();
        if (f.guard > 1) {
          ctx.beginPath();
          ctx.arc(cx, cy + oy, r - 7, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * (f.guard / 100)));
          ctx.strokeStyle = f.guard > 35 ? '#d6f3ff' : '#ff8a5a';
          ctx.stroke();
        }
        ctx.restore();
        D.icon(ctx, 'shield', cx, cy - 8 + oy, r * 0.92, D.INK);
        D.text(ctx, 'BLOKK', cx, cy + r * 0.56 + oy, { size: 20, align: 'center', display: true, color: D.INK, stroke: false });
        if (keys) D.keycap(ctx, 'Szóköz', cx, cy - r - 12, { size: 11 });
      }
    },

    drawTip(ctx) {
      const tp = this.tip;
      const a = Math.min(1, tp.t / 0.2) * Math.min(1, (tp.dur - tp.t) / 0.4);
      ctx.save();
      ctx.globalAlpha = a;
      const lines = D.wrap(ctx, tp.text, 540, 19);
      const h = 26 + lines.length * 24, y = TT.TOP + 146 - (1 - a) * 16;
      D.card(ctx, TT.W / 2 - 300, y, 600, h, { fill: '#fff8e8', side: D.PAL.gold, r: 13, lip: 6 });
      lines.forEach((l, i) => D.text(ctx, l, TT.W / 2, y + 25 + i * 24, { size: 19, align: 'center', color: '#1b1140', stroke: false }));
      ctx.restore();
    },

    // bemutatkozás: előbb a te csapatod, aztán az ellenfél, közben a kamera közel megy hozzájuk
    drawVs(ctx) {
      const p = U.clamp(this.t / this.vsT, 0, 1);
      const L = TT.L, R = TT.R, W = TT.VW;
      // mozis csíkok
      const bar = 46 * U.ease.outCubic(U.clamp(this.t / 0.25, 0, 1)) * (1 - U.clamp((p - 0.92) / 0.08, 0, 1));
      ctx.fillStyle = '#0b0524';
      ctx.fillRect(L, TT.TOP, W, bar);
      ctx.fillRect(L, TT.BOT - bar, W, bar);
      const strip = (s, k) => {
        if (k <= 0) return;
        const inK = U.ease.outCubic(U.clamp(k / 0.18, 0, 1)), out = U.clamp((k - 0.88) / 0.12, 0, 1);
        const y = TT.BOT - 206, h = 112, w = Math.min(W * 0.72, 760);
        const right = s === 1;
        const off = (1 - inK + out * out) * (w + 40);
        ctx.save();
        ctx.translate(right ? off : -off, 0);
        const x0 = right ? R - w : L - 40;
        D.card(ctx, x0, y, w + 40, h, { fill: right ? D.PAL.red : D.PAL.blue, r: 14, lip: 10, line: 6 });
        const c = this.c.sides[s];
        const name = right ? this.en.name.toUpperCase() : 'TITÁNOK';
        const tx = right ? R - 46 : L + 46;
        D.text(ctx, name, tx, y + 42, { size: 58, align: right ? 'right' : 'left', maxWidth: w - 90, display: true, lw: 9 });
        D.text(ctx, c.fighters.map((f) => f.fig.short).join('  ·  '), tx + (right ? -4 : 2), y + 82, { size: 19, align: right ? 'right' : 'left', color: '#ffe9a0', maxWidth: w - 110 });
        this.drawSynergy(ctx, s, tx, y + h + 30, right ? 'right' : 'left');
        ctx.restore();
      };
      strip(0, p / 0.46);
      strip(1, (p - 0.46) / 0.54);
      // VS villanás a váltásnál
      const v = (p - 0.36) / 0.24;
      if (v > 0 && v < 1) {
        const sc = U.ease.outBack(U.clamp(v * 4, 0, 1)) * (1 + v * 0.12), a = 1 - U.clamp((v - 0.75) / 0.25, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(TT.W / 2 + TT.VW * 0.16 * (1 - U.clamp((v - 0.45) * 4, 0, 1)), 196);
        ctx.scale(sc, sc);
        ctx.rotate(-0.08);
        D.star(ctx, 0, 0, 120, 74, 12, TT.time * 0.6);
        ctx.fillStyle = '#ff3d5a';
        ctx.fill();
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        D.text(ctx, 'VS', 0, 4, { size: 104, align: 'center', color: '#ffd23f', lw: 16, display: true });
        ctx.restore();
      }
      // milyen szabállyal megy a harc
      const md = this.modeDef();
      if (md) {
        const mk = U.ease.outBack(U.clamp((this.t - 0.25) / 0.35, 0, 1)), label = this.modes.length > 1 ? 'VEGYES HARC' : md.name;
        const mw = D.measure(ctx, label, 26, true) + 96;
        ctx.save();
        ctx.translate(TT.W / 2, TT.TOP + 82);
        ctx.scale(mk, mk);
        D.card(ctx, -mw / 2, -26, mw, 48, { fill: D.PAL.cream, side: D.pal(md.color), r: 11, lip: 6, line: 4 });
        D.icon(ctx, md.icon, -mw / 2 + 38, -2, 28, D.INK);
        D.text(ctx, label, 22, -1, { size: 26, align: 'center', color: D.INK, stroke: false, display: true });
        ctx.restore();
      }
      if (this.t > 0.5 && !this.p.tutorial) D.text(ctx, 'Koppints az átugráshoz', R - 24, TT.TOP + 24, { size: 14, align: 'right', color: '#cfc4ff', alpha: 0.8 });
    },

    drawSynergy(ctx, s, x, y, align) {
      const syn = this.c.sides[s].synergy;
      if (!syn) return;
      D.text(ctx, `Csapatbónusz: ${TT.TEAM_NAMES[syn.team]} ×${syn.n} (+${Math.round(syn.bonus * 100)}%)`, x, y, { size: 18, align, color: '#ffe066' });
    },

    drawCount(ctx) {
      const k = this.t / 1.2, first = k < 0.5;
      const kk = first ? k / 0.5 : (k - 0.5) / 0.5;
      const sc = (first ? 1.5 - 0.5 * U.ease.outCubic(Math.min(1, kk * 3)) : 0.5 + 0.6 * U.ease.outBack(Math.min(1, kk * 2.6))) * (1 + kk * 0.05);
      ctx.save();
      ctx.globalAlpha = Math.min(1, kk * 6) * (1 - U.clamp((kk - 0.82) / 0.18, 0, 1));
      ctx.translate(TT.W / 2, 246);
      ctx.scale(sc, sc);
      ctx.rotate(-0.05);
      if (!first) {
        D.star(ctx, 0, 0, 235, 128, 16, 0.1);
        ctx.fillStyle = 'rgba(255,61,90,0.92)';
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
      D.text(ctx, first ? 'KÉSZ?' : 'HARC!', 0, 4, { size: first ? 92 : 116, align: 'center', color: first ? '#ffffff' : '#ffd23f', lw: 16, display: true });
      ctx.restore();
    },

    drawFinish(ctx) {
      const won = this.c.winner === 0;
      const k = U.ease.outBack(U.clamp(this.t / 0.45, 0, 1));
      ctx.save();
      ctx.translate(TT.W / 2, TT.TOP + 142);
      ctx.scale(k, k);
      D.banner(ctx, won ? 'GYŐZELEM!' : this.forfeit ? 'FELADVA' : 'VERESÉG', 0, 0, { size: 84, color: won ? '#ff9a1f' : '#6a3a9a', textColor: won ? '#fff6c8' : '#ffd6e0', tilt: -0.03 });
      ctx.restore();
    },

    // Eredmény: felül szalag a felirattal, középen látszik az ünneplő (vagy szomorú) csapat,
    // alul kompakt kártyák a tapasztalattal, a gombok legalul
    drawResults(ctx) {
      const r = this.results;
      const a = U.clamp(r.t / 0.3, 0, 1);
      const T0 = TT.TOP, B0 = TT.BOT;
      ctx.save();
      const shade = ctx.createLinearGradient(0, T0, 0, B0);
      shade.addColorStop(0, `rgba(8,3,28,${0.6 * a})`);
      shade.addColorStop(0.28, 'rgba(8,3,28,0)');
      shade.addColorStop(0.6, `rgba(8,3,28,${0.1 * a})`);
      shade.addColorStop(1, `rgba(8,3,28,${0.88 * a})`);
      D.fill(ctx, shade);
      ctx.globalAlpha = a;
      const pop = U.ease.outBack(U.clamp(r.t / 0.45, 0, 1));
      ctx.save();
      ctx.translate(TT.W / 2, T0 + 54);
      ctx.scale(pop, pop);
      D.banner(ctx, r.won ? 'GYŐZELEM!' : 'VERESÉG', 0, 0, { size: 52, color: r.won ? '#ff9a1f' : '#6a3a9a', textColor: r.won ? '#fff6c8' : '#ffd6e0', tilt: -0.015 });
      ctx.restore();
      if (r.won) {
        const shown = Math.floor(r.coins * U.clamp((r.t - 0.3) / 0.8, 0, 1));
        const cw = D.measure(ctx, '+' + shown, 26) + 74;
        D.card(ctx, TT.W / 2 - cw / 2, T0 + 102, cw, 36, { fill: '#2b1f5c', r: 10, lip: 4 });
        D.coin(ctx, TT.W / 2 - cw / 2 + 28, T0 + 121, 13);
        D.text(ctx, '+' + shown, TT.W / 2 - cw / 2 + 50, T0 + 122, { size: 26, color: '#ffd23f', display: true });
      } else {
        const sub = this.forfeit ? 'Feladtad a harcot — ezért nem jár tapasztalat.'
          : this.p.noRetry ? 'A figurák kevés tapasztalatot kaptak.' : 'A figurák kevés tapasztalatot kaptak. Próbáld újra!';
        D.text(ctx, sub, TT.W / 2, T0 + 112, { size: 18, align: 'center', color: '#e8e2ff' });
      }
      // tapasztalat-kártyák
      const n = r.rows.length, gap = 12, cw = Math.min(300, (TT.VW - 40 - gap * (n - 1)) / n);
      const cx0 = TT.W / 2 - (n * cw + (n - 1) * gap) / 2;
      r.rows.forEach((row, i) => {
        const fig = TT.FIG[row.id];
        const k1 = U.ease.outCubic(U.clamp((r.t - 0.15 - i * 0.1) / 0.4, 0, 1));
        const x = cx0 + i * (cw + gap), y = B0 - 146 + (1 - k1) * 60, h = 76;
        ctx.save();
        ctx.globalAlpha *= k1;
        D.card(ctx, x, y, cw, h, { fill: '#fff8e8', r: 12, lip: 6 });
        this.portrait(ctx, { fig, id: row.id, side: 0, alive: true }, x + 10, y + 9, 56);
        const k2 = U.clamp((r.t - 0.4 - i * 0.15) / 0.9, 0, 1);
        const showUp = row.ups > 0 && k2 >= 1;
        D.text(ctx, fig.short, x + 84, y + 20, { size: 20, maxWidth: cw - 170, color: D.INK, stroke: false, display: true });
        D.text(ctx, '+' + row.xp + ' XP', x + cw - 16, y + 20, { size: 16, align: 'right', color: '#0a8a3a', stroke: false });
        D.text(ctx, 'Szint ' + (showUp ? row.after.lvl : row.before.lvl), x + 84, y + 42, { size: 15, color: '#6a5a8a', stroke: false });
        let frac;
        if (row.ups > 0) frac = k2 < 0.6 ? U.lerp(row.before.xp / TT.xpToNext(row.before.lvl), 1, k2 / 0.6) : (row.after.xp / TT.xpToNext(row.after.lvl)) * ((k2 - 0.6) / 0.4);
        else frac = U.lerp(row.before.xp / TT.xpToNext(row.before.lvl), row.after.xp / TT.xpToNext(row.after.lvl), k2);
        D.bar(ctx, x + 84, y + 54, cw - 102, 11, frac, { color: '#b45cff' });
        if (showUp) {
          const p = 1 + Math.sin(TT.time * 8) * 0.06;
          ctx.save();
          ctx.translate(x + cw - 66, y + 42);
          ctx.scale(p, p);
          D.text(ctx, 'SZINTLÉPÉS!', 0, 0, { size: 16, align: 'center', color: '#e0301c', stroke: false, display: true });
          ctx.restore();
        }
        ctx.restore();
      });
      // kapott figurák a szalag alatt
      if (r.figs.length) {
        const fy = T0 + 238;
        r.figs.forEach((f, i) => {
          const fx = TT.W / 2 - (r.figs.length - 1) * 130 / 2 + i * 130;
          const k3 = U.ease.outBack(U.clamp((r.t - 1.0 - i * 0.2) / 0.5, 0, 1));
          ctx.save();
          ctx.translate(fx, fy);
          ctx.scale(k3, k3);
          const g = ctx.createRadialGradient(0, -20, 4, 0, -20, 90);
          g.addColorStop(0, 'rgba(255,240,160,0.85)');
          g.addColorStop(1, 'rgba(255,240,160,0)');
          ctx.fillStyle = g;
          ctx.fillRect(-90, -110, 180, 180);
          ctx.drawImage(TT.art.figureCanvas(f.id, 128), -52, -84, 104, 104);
          D.tag(ctx, (f.isNew ? 'ÚJ: ' : '+' + f.xp + ' XP: ') + TT.FIG[f.id].short, 0, 32, { size: 16, color: f.isNew ? '#7bff6b' : '#ffe9a0' });
          ctx.restore();
        });
      }
      ctx.restore();
      if (r.t > 0.6) this.menu.draw(ctx);
    },
  };

  TT.register('battle', scene);
})(window.TT);
