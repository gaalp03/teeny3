'use strict';
// Csatakupola / Mint Trezor / Aréna-sziget: kupák, pályák, meccsek, Végtelen Aréna.
(function (TT) {
  const U = TT.U;
  const D = TT.D;

  function teamAvg() {
    const s = TT.save;
    return s.team.reduce((a, id) => a + (s.owned[id] ? s.owned[id].lvl : 1), 0) / s.team.length;
  }

  // a hosszú sorozatok körönként más pályán zajlanak
  const TOUR = ['dome', 'ship', 'candy', 'dino', 'moon', 'neon'];

  // Végtelen Aréna ellenfele
  function endlessEnemy(wave) {
    const rnd = U.rng(wave * 7919 + 13);
    const pool = TT.FIG_LIST.map((f) => f.id);
    const team = [];
    const lvl = Math.min(TT.MAX_LVL, 17 + wave);
    for (let i = 0; i < 3; i++) team.push({ id: pool[Math.floor(rnd() * pool.length)], lvl });
    const boss = wave % 5 === 0;
    const bosses = ['slade', 'trigon', 'mrmint', 'robin_ultra', 'cyborg_3000'];
    if (boss) team[2] = { id: bosses[Math.floor(rnd() * bosses.length)], lvl: Math.min(TT.MAX_LVL, lvl + 2) };
    return {
      name: boss ? `Aréna Bajnok – ${wave}. hullám` : `Aréna – ${wave}. hullám`, who: TT.FIG[team[2].id].id,
      team, ai: Math.min(0.9, 0.55 + wave * 0.02), coins: 220 + wave * 30, bg: TOUR[wave % 6], music: boss ? 'boss' : 'battle',
    };
  }

  // Túlélő Torna: napi 5 harc gyógyulás nélkül
  function todayKey() {
    const d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function survivalState() {
    const s = TT.save;
    if (!s.survival || s.survival.date !== todayKey()) s.survival = { date: todayKey(), round: 0, hp: {}, over: false, won: false };
    return s.survival;
  }
  function survivalEnemy(round) {
    const rnd = U.rng(U.hash(todayKey() + ':' + round));
    const pool = TT.FIG_LIST.filter((f) => f.rarity !== 'legendary').map((f) => f.id);
    // az első kör után a rögzített csapat szintje számít (csapatcserével ne lehessen gyengíteni az ellenfelet)
    const s = TT.save, sv = survivalState();
    const ids = sv.round > 0 && sv.team ? sv.team : s.team;
    const avg = ids.reduce((a, id) => a + (s.owned[id] ? s.owned[id].lvl : 1), 0) / ids.length;
    const lvl = U.clamp(Math.round(avg + round * 0.6), 2, TT.MAX_LVL);
    const team = [0, 1, 2].map(() => ({ id: pool[Math.floor(rnd() * pool.length)], lvl }));
    const boss = round === 4;
    if (boss) {
      const legends = TT.FIG_LIST.filter((f) => f.rarity === 'legendary').map((f) => f.id);
      team[2] = { id: legends[Math.floor(rnd() * legends.length)], lvl: Math.min(TT.MAX_LVL, lvl + 1) };
    }
    return {
      name: boss ? 'Torna-bajnok' : `Túlélő – ${round + 1}. kör`, who: team[2].id, team,
      ai: Math.min(0.85, 0.42 + round * 0.06), coins: 120 + round * 40, bg: TOUR[(round + 1) % 6], music: boss ? 'boss' : 'battle',
    };
  }

  // Heti kihívás: hetente más szabály, 3 meccs, a végén prémium doboz
  const WEEKLY_RULES = [
    { id: 'brawn', text: 'Csak Erő típusú figurák', ok: (f) => f.type === 'brawn' },
    { id: 'tech', text: 'Csak Tech típusú figurák', ok: (f) => f.type === 'tech' },
    { id: 'mystic', text: 'Csak Misztikus figurák', ok: (f) => f.type === 'mystic' },
    { id: 'speed', text: 'Csak Gyorsaság típusú figurák', ok: (f) => f.type === 'speed' },
    { id: 'titans', text: 'Csak Titánok és Titánok Kelet', ok: (f) => f.team === 'titans' || f.team === 'east' },
    { id: 'villains', text: 'Csak gonoszok', ok: (f) => f.team !== 'titans' && f.team !== 'east' },
    { id: 'small', text: 'Csak közönséges és ritka figurák', ok: (f) => f.rarity === 'common' || f.rarity === 'rare' },
    { id: 'noitems', text: 'Bármilyen csapat, de kellékek nélkül', ok: () => true, noItems: true },
  ];
  const WEEKLY_PRIZE = 600;
  function weekKey() {
    const d = new Date();
    const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
    return m.getFullYear() + '-' + (m.getMonth() + 1) + '-' + m.getDate();
  }
  function weeklyRule() {
    return WEEKLY_RULES[Math.floor(U.rng(U.hash('weekly:' + weekKey()))() * WEEKLY_RULES.length)];
  }
  function weeklyState() {
    const s = TT.save;
    if (!s.weekly || s.weekly.week !== weekKey()) s.weekly = { week: weekKey(), step: 0, done: false };
    return s.weekly;
  }
  // a szabálynak megfelelő csapat: előbb a saját csapatból, aztán a legerősebb megfelelő figurák
  function weeklyTeam() {
    const s = TT.save, rule = weeklyRule();
    const fits = (id) => s.owned[id] && TT.FIG[id] && rule.ok(TT.FIG[id]);
    const team = s.team.filter(fits);
    const rest = Object.keys(s.owned).filter((id) => fits(id) && team.indexOf(id) < 0).sort((a, b) => s.owned[b].lvl - s.owned[a].lvl);
    return team.concat(rest).slice(0, 3);
  }
  function weeklyEnemy(step) {
    const rule = weeklyRule();
    const rnd = U.rng(U.hash('weekly:' + weekKey() + ':' + step));
    const team = weeklyTeam();
    const s = TT.save;
    const avg = team.length ? team.reduce((a, id) => a + s.owned[id].lvl, 0) / team.length : teamAvg();
    const lvl = U.clamp(Math.round(avg + step * 0.8), 2, TT.MAX_LVL);
    let pool = TT.FIG_LIST.filter((f) => rule.ok(f) && f.rarity !== 'legendary').map((f) => f.id);
    if (pool.length < 3) pool = TT.FIG_LIST.filter((f) => f.rarity !== 'legendary').map((f) => f.id);
    const boss = step === 2;
    // a főellenség előbb sorsolódik, és nem szerepelhet még egyszer a csapatban (különben kettő kapna 2. fázist)
    let bossId = null;
    if (boss) {
      const top = TT.FIG_LIST.filter((f) => rule.ok(f) && (f.rarity === 'legendary' || f.rarity === 'epic')).map((f) => f.id);
      const from = top.length ? top : pool;
      bossId = from[Math.floor(rnd() * from.length)];
      pool = pool.filter((id) => id !== bossId);
    }
    const ids = [0, 1, 2].map(() => ({ id: pool[Math.floor(rnd() * pool.length)], lvl }));
    if (bossId) ids[2] = { id: bossId, lvl: Math.min(TT.MAX_LVL, lvl + 1) };
    return {
      name: boss ? 'Heti bajnok' : `Heti kihívás – ${step + 1}. meccs`, who: ids[2].id, team: ids,
      ai: Math.min(0.85, 0.45 + step * 0.12), coins: 150 + step * 75, bg: TOUR[(U.hash(weekKey()) + step) % 6], music: boss ? 'boss' : 'battle',
    };
  }

  const scene = {
    enter(p) {
      this.p = p;
      this.venue = p.venue || 'dome';
      this.t = 0;
      this.veil = null;
      this.menu = new TT.ui.Menu();
      const cups = this.cups();
      const firstOpen = cups.findIndex((c) => c.id !== 'endless' && this.unlocked(c) && !TT.cupDone(c.id));
      this.sel = p.sel != null ? p.sel : Math.max(0, firstOpen);
      TT.audio.music(this.venue === 'vault' ? 'vault' : 'dome');
      this.build();
      this.menu.focus = this.sel;
      TT.checkAch();
      if (this.venue === 'vault' && !TT.save.flags.vaultIntro) {
        TT.save.flags.vaultIntro = true;
        setTimeout(() => TT.ui.say([
          { who: 'mrmint', text: 'Üdvözöllek a trezoromban. Nézz körül: minden polc bontatlan kincs.' },
          { who: 'mrmint', text: 'A Menta Kupa szabályai egyszerűek: ha nyersz, a figuráid szabadok. Ha veszítesz… dobozba kerülnek.' },
        ]), 300);
      }
    },

    // a kiválasztott pálya helyszíne
    bgOf() {
      const c = this.cups()[this.sel];
      return (c && c.bg) || (this.venue === 'vault' ? 'vault' : 'dome');
    },
    cups() {
      if (this.venue === 'arenas') return TT.ARENAS;
      if (this.venue === 'vault') return [TT.CUP.mint];
      const list = TT.CUPS.filter((c) => c.venue === 'dome');
      list.push({ id: 'friend', name: 'Barát kihívása', color: '#ff9ecd', desc: 'Csapatkóddal megküzdhetsz egy barátod csapatával — vagy elküldheted a sajátodat.' });
      if (TT.cupDone('rookie')) list.push({ id: 'weekly', name: 'Heti kihívás', color: '#c06bff', desc: `E heti szabály: ${weeklyRule().text}. 3 meccs; a végén ${WEEKLY_PRIZE} érme és egy prémium doboz figura. Hétfőnként új szabály!` });
      if (TT.cupDone('rookie')) list.push({ id: 'survival', name: 'Túlélő Torna', color: '#2a9d8f', desc: '5 harc egymás után, gyógyulás nélkül — a kiesett figurák kiesve maradnak. Naponta egyszer. Fődíj: 1500 érme + legendás doboz!' });
      if (TT.cupDone('mint')) list.push({ id: 'endless', name: 'Végtelen Aréna', color: '#ff6b35', desc: 'Egyre erősebb csapatok, egyre nagyobb jutalmak. Minden 5. hullám egy bajnok!' });
      return list;
    },
    unlocked(c) {
      if (c.id === 'endless' || c.id === 'survival' || c.id === 'friend' || c.id === 'weekly') return true;
      return !c.req || TT.cupDone(c.req);
    },

    build() {
      const cups = this.cups();
      const step = Math.min(92, (TT.BOT - 82 - 74) / cups.length);
      const ch = step - 6;
      const items = cups.map((c, i) => ({
        id: 'cup' + i, x: TT.L + 20, y: 74 + i * step, w: 300, h: ch, cup: c, i,
        onClick: () => {
          const bg = this.bgOf();
          this.sel = i;
          // másik pálya: egy sötét pillanat alatt épül fel az új 3D színpad
          if (this.s3 && this.bgOf() !== bg) this.veil = { n: 0, a: 1 };
          this.build();
        },
        draw: (ctx, b, focus) => this.drawCupCard(ctx, b, focus),
      }));
      const c = cups[this.sel];
      const sv = c && c.id === 'survival' ? survivalState() : null;
      const wk = c && c.id === 'weekly' ? weeklyState() : null;
      const re = c && this.again(c);
      const ok = c && this.unlocked(c) && (c.id === 'endless' || re || (sv ? !sv.over : wk ? !wk.done : !TT.cupDone(c.id)));
      const label = re ? 'VISSZAVÁGÓ!' : sv ? (sv.over ? 'Holnap újra!' : 'HARC!') : wk ? (wk.done ? 'Jövő héten!' : 'HARC!') : c && TT.cupDone(c.id) && c.id !== 'endless' ? 'Megnyerve!' : 'HARC!';
      items.push({ id: 'fight', x: TT.R - 330, y: TT.BOT - 82, w: 310, h: 68, label, color: '#ff4f4f', size: 30, disabled: !ok,
        onDisabled: () => TT.ui.toast(sv ? 'A mai tornának vége. Holnap újra próbálhatod!' : wk ? 'Az e heti kihívást már teljesítetted. Hétfőn új jön!' : c && TT.cupDone(c.id) ? 'Ezt a kupát már megnyerted!' : 'Ez a kupa még zárva van.', { color: '#ff8a80' }),
        onClick: () => this.fight(), glow: ok });
      items.push({ id: 'team', x: TT.R - 570, y: TT.BOT - 82, w: 226, h: 68, label: 'Csapat', size: 24, color: '#3fa7ff', onClick: () => TT.go('collection', { from: 'dome', venue: this.venue, back: this.p.back, sel: this.sel, foe: this.foeTeam() }) });
      items.push({ id: 'back', x: TT.L + 20, y: TT.BOT - 70, w: 150, h: 54, label: 'Vissza', color: '#6c5ce7', sfx: 'back', onClick: () => TT.go('world', { pos: this.p.back, dir: 'down' }) });
      this.menu.set(items);
      this.vw = TT.VW;
    },

    // a kiválasztott versenyben a következő ellenfél figurái (a csapatszerkesztő ehhez igazítja a „legjobb csapatot”)
    foeTeam() {
      const c = this.cups()[this.sel];
      if (!c || !this.unlocked(c)) return null;
      const m = this.nextMatch(c).m;
      return m && m.team && m.team.length ? m.team.map((t) => t.id) : null;
    },

    // a megnyert arénák újrajátszhatók, a csapatodhoz igazodó szinttel
    again: (c) => c.venue === 'arenas' && TT.cupDone(c.id),

    nextMatch(c) {
      const s = TT.save;
      if (this.again(c)) {
        const all = c.matches.concat([c.boss]), i = (s.cupStep[c.id] || 0) % 4, m = all[i], avg = Math.round(teamAvg());
        return { again: true, boss: false, step: i, m: Object.assign({}, m, { intro: null, outro: null, ai: Math.min(0.85, m.ai + 0.15), coins: Math.round(m.coins * 0.6 + avg * 6),
          team: m.team.map((t) => ({ id: t.id, lvl: Math.min(TT.MAX_LVL, Math.max(t.lvl, avg)) })) }) };
      }
      if (c.id === 'endless') return { m: endlessEnemy((s.endless || 0) + 1), boss: (s.endless + 1) % 5 === 0, step: s.endless || 0 };
      if (c.id === 'survival') {
        const sv = survivalState();
        return { m: survivalEnemy(sv.round), boss: sv.round === 4, step: sv.round };
      }
      if (c.id === 'friend') {
        const f = s.lastFriend;
        return { m: f ? this.friendEnemy(f) : { name: 'Nincs még kód', who: 'robin', team: [] }, boss: false, step: 0 };
      }
      if (c.id === 'weekly') {
        const wk = weeklyState();
        const st = Math.min(2, wk.step);
        return { m: weeklyEnemy(st), boss: st === 2, step: st };
      }
      const step = s.cupStep[c.id] || 0;
      if (step < c.matches.length) return { m: c.matches[step], boss: false, step };
      return { m: c.boss, boss: true, step };
    },

    fight() {
      const s = TT.save;
      const c = this.cups()[this.sel];
      const { m, boss } = this.nextMatch(c);
      if (c.id === 'survival') {
        this.fightSurvival(m);
        return;
      }
      if (c.id === 'friend') {
        this.friendMenu();
        return;
      }
      if (c.id === 'weekly') {
        this.fightWeekly(m);
        return;
      }
      const go = () => {
        const sel = this.sel;
        const venue = this.venue;
        const back = this.p.back;
        TT.go('battle', {
          enemy: Object.assign({ bg: c.bg || (venue === 'vault' ? 'vault' : 'dome') }, m),
          rewardFigs: [],
          after: (won) => {
            if (!won) {
              TT.go('dome', { venue, back, sel });
              return;
            }
            if (c.id === 'endless') {
              s.endless = (s.endless || 0) + 1;
              const extra = [];
              if (s.endless === 10 && !s.owned.trigon) extra.push('trigon');
              else if (s.endless % 5 === 0) extra.push(TT.rollBox(TT.BOXES[2]));
              TT.store.write();
              if (extra.length) {
                const info = TT.grantFigure(extra[0]);
                TT.store.write();
                TT.go('dome', { venue, back, sel });
                setTimeout(() => TT.ui.reveal(extra[0], info), 500);
              } else TT.go('dome', { venue, back, sel });
              return;
            }
            s.cupStep[c.id] = (s.cupStep[c.id] || 0) + 1;
            if (boss) {
              s.cups[c.id] = true;
              s.coins += c.reward.coins;
              let info = null;
              if (c.reward.fig) info = TT.grantFigure(c.reward.fig);
              TT.store.write();
              if (venue === 'arenas') TT.go('dome', { venue, back, sel });
              else TT.go('world', { pos: back, dir: 'down', event: 'cup_' + c.id });
              setTimeout(() => {
                TT.ui.toast(`${c.name} megnyerve! +${c.reward.coins} érme`, { dur: 4 });
                if (c.reward.fig) TT.ui.reveal(c.reward.fig, info);
              }, 200);
            } else {
              TT.store.write();
              TT.go('dome', { venue, back, sel });
            }
          },
        });
      };
      if (teamAvg() < (c.minLvl || 1) - 1) {
        TT.ui.confirm(`A csapatod átlagszintje ${teamAvg().toFixed(1)}, az ajánlott ${c.minLvl}. Biztos belevágsz?`, (ok) => ok && go(), 'Harc!', 'Inkább edzek');
      } else go();
    },

    friendEnemy(f) {
      return {
        name: f.name + ' csapata', who: f.team[2].id, team: f.team.map((t) => ({ id: t.id, lvl: t.lvl, stars: t.stars })),
        ai: 0.72, coins: 60, bg: 'dome', music: 'battle',
        intro: [{ who: f.team[0].id, text: `${f.name} csapata kihívást küldött! Lássuk, ki a jobb Teeny edző!` }],
      };
    },

    friendMenu() {
      const s = TT.save;
      TT.ui.choose({
        title: 'Barát kihívása',
        text: 'Másold ki a csapatkódod és küldd el, vagy írd be a barátodét!',
        options: [
          { label: 'Barát kódjának beírása', value: 'enter', color: '#ff6b35' },
          { label: s.lastFriend ? `Visszavágó: ${s.lastFriend.name}` : 'Visszavágó (nincs még)', value: 'again', disabled: !s.lastFriend, color: '#ff4f4f' },
          { label: 'Csapatkódom másolása', value: 'copy', color: '#2ecc71' },
          { label: 'Nevem: ' + (s.playerName || 'Titán'), value: 'name', color: '#3fa7ff' },
          { label: 'Mégse', value: null },
        ],
      }, (v) => {
        if (v === 'copy') {
          const code = TT.teamCode();
          try {
            navigator.clipboard.writeText(code).then(() => TT.ui.toast('Csapatkód a vágólapon! Küldd el a barátodnak.'), () => window.prompt('Csapatkódod (másold ki):', code));
          } catch (e) {
            window.prompt('Csapatkódod (másold ki):', code);
          }
        } else if (v === 'name') {
          const n = window.prompt('Hogy hívjanak? (max 16 betű)', s.playerName || '');
          if (n && n.trim()) {
            s.playerName = n.trim().slice(0, 16);
            TT.store.write();
            this.friendMenu();
          }
        } else if (v === 'enter') {
          const code = window.prompt('Írd be / illeszd be a barátod csapatkódját:');
          if (!code) return;
          const f = TT.parseTeamCode(code);
          if (!f) {
            TT.ui.toast('Hibás csapatkód!', { color: '#ff8a80' });
            return;
          }
          s.lastFriend = f;
          TT.store.write();
          this.build();
          this.fightFriend(f);
        } else if (v === 'again' && s.lastFriend) this.fightFriend(s.lastFriend);
      });
    },

    fightFriend(f) {
      const s = TT.save;
      const sel = this.sel, venue = this.venue, back = this.p.back;
      TT.go('battle', {
        enemy: this.friendEnemy(f), rewardFigs: [],
        after: (won) => {
          if (won) s.flags.friendWins = (s.flags.friendWins || 0) + 1;
          TT.store.write();
          TT.go('dome', { venue, back, sel });
          if (won) setTimeout(() => TT.ui.toast(`Legyőzted ${f.name} csapatát!`), 300);
        },
      });
    },

    fightWeekly(m) {
      const s = TT.save;
      const wk = weeklyState();
      const rule = weeklyRule();
      const team = weeklyTeam();
      if (!team.length) {
        TT.ui.toast('Nincs a szabálynak megfelelő figurád. Szerezz egyet a Játékboltban!', { color: '#ff8a80', dur: 3.5 });
        return;
      }
      const sel = this.sel, venue = this.venue, back = this.p.back;
      TT.go('battle', {
        enemy: m, rewardFigs: [], playerTeam: team, noItems: !!rule.noItems,
        after: (won) => {
          if (!won) {
            TT.go('dome', { venue, back, sel });
            return;
          }
          wk.step++;
          if (wk.step >= 3) {
            wk.done = true;
            s.coins += WEEKLY_PRIZE;
            s.flags.weeklyWins = (s.flags.weeklyWins || 0) + 1;
            const id = TT.rollBox(TT.BOXES[1]);
            const info = TT.grantFigure(id);
            TT.store.write();
            TT.go('dome', { venue, back, sel });
            setTimeout(() => {
              TT.ui.toast(`Heti kihívás teljesítve! +${WEEKLY_PRIZE} érme`, { dur: 4 });
              TT.ui.reveal(id, info, () => TT.checkAch());
            }, 300);
            return;
          }
          TT.store.write();
          TT.go('dome', { venue, back, sel });
        },
      });
    },

    fightSurvival(m) {
      const s = TT.save;
      const sv = survivalState();
      const sel = this.sel, venue = this.venue, back = this.p.back;
      const team = s.team.filter((id) => sv.hp[id] == null || sv.hp[id] > 0);
      if (!team.length) {
        sv.over = true;
        this.build();
        return;
      }
      // első kör: a csapat rögzül
      if (sv.round === 0) sv.team = s.team.slice();
      TT.go('battle', {
        enemy: m, rewardFigs: [], playerTeam: sv.team.filter((id) => sv.hp[id] == null || sv.hp[id] > 0), hpFrac: sv.hp, noRetry: true,
        after: (won, sc) => {
          if (!won) {
            sv.over = true;
            TT.store.write();
            TT.go('dome', { venue, back, sel });
            setTimeout(() => TT.ui.toast(`A torna véget ért a(z) ${sv.round + 1}. körben. Holnap újra!`, { color: '#ff8a80', dur: 4 }), 300);
            return;
          }
          for (const f of sc.c.sides[0].fighters) sv.hp[f.id] = f.alive ? f.hp / f.maxHp : 0;
          sv.round++;
          if (sv.round >= 5) {
            sv.over = true;
            sv.won = true;
            s.coins += 1500;
            s.flags.survivalWins = (s.flags.survivalWins || 0) + 1;
            const id = TT.rollBox(TT.BOXES[2]);
            const info = TT.grantFigure(id);
            TT.store.write();
            TT.go('dome', { venue, back, sel });
            setTimeout(() => {
              TT.ui.toast('Túlélő Torna megnyerve! +1500 érme', { dur: 4 });
              TT.ui.reveal(id, info, () => TT.checkAch());
            }, 300);
            return;
          }
          TT.store.write();
          TT.go('dome', { venue, back, sel });
        },
      });
    },

    update(dt) {
      this.t += dt;
      if (TT.input.hit('back')) {
        TT.audio.sfx('back');
        TT.go('world', { pos: this.p.back, dir: 'down' });
        return;
      }
      if (this.vw !== TT.VW) this.build();
      const prev = this.sel;
      this.menu.update();
      const f = this.menu.items[this.menu.focus];
      if (f && f.cup && TT.input.lastDevice !== 'touch' && TT.input.lastDevice !== 'mouse' && f.i !== this.sel) {
        this.sel = f.i;
        this.build();
      }
      if (prev !== this.sel) this.build();
    },

    drawCupCard(ctx, b, focus) {
      const c = b.cup;
      const sel = b.i === this.sel;
      const unl = this.unlocked(c);
      const done = c.id !== 'endless' && TT.cupDone(c.id);
      const x = b.x + (sel ? 14 : 0);
      D.card(ctx, x, b.y, b.w, b.h - 6, { fill: unl ? (sel ? D.PAL.cream : '#2b1f5c') : '#4a4366', side: unl ? c.color : '#8d86a6', sel: sel || focus, selColor: focus && !sel ? '#ffd23f' : '#ffffff', r: 11 });
      const ink = sel && unl;
      // kupa ikon
      ctx.save();
      ctx.translate(x + 46, b.y + b.h / 2 - 3);
      if (b.h < 55) ctx.scale(0.78, 0.78);
      ctx.beginPath();
      ctx.moveTo(-16, -20);
      ctx.lineTo(16, -20);
      ctx.quadraticCurveTo(16, 6, 0, 8);
      ctx.quadraticCurveTo(-16, 6, -16, -20);
      ctx.closePath();
      ctx.fillStyle = unl ? c.color : '#6a6480';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#1d1433';
      ctx.stroke();
      ctx.fillRect(-3, 8, 6, 8);
      ctx.fillRect(-11, 15, 22, 6);
      ctx.strokeRect(-11, 15, 22, 6);
      ctx.restore();
      const ly = b.h - (b.h < 55 ? 16 : b.h < 80 ? 21 : 29);
      D.text(ctx, c.name, x + 76, b.y + b.h * 0.33, { size: b.h < 55 ? 19 : b.h < 60 ? 21 : 24, display: true, maxWidth: b.w - 90, color: ink ? D.INK : '#ffffff', stroke: false });
      if (!unl) D.text(ctx, 'Zárva', x + 76, b.y + ly, { size: 16, color: '#d8d2ea', stroke: false });
      else if (c.id === 'endless') D.text(ctx, `Legjobb: ${TT.save.endless || 0}. hullám`, x + 76, b.y + ly, { size: 16, color: ink ? '#8a4a00' : '#ffe9a0', stroke: false });
      else if (c.id === 'friend') {
        D.text(ctx, TT.save.lastFriend ? 'Utolsó: ' + TT.save.lastFriend.name : 'Csapatkóddal', x + 76, b.y + ly, { size: 16, color: ink ? '#8a4a00' : '#ffe9a0', stroke: false, maxWidth: 210 });
      } else if (c.id === 'survival') {
        const sv = survivalState();
        D.text(ctx, sv.won ? 'Ma megnyerted!' : sv.over ? 'Ma véget ért' : `Kör: ${sv.round + 1}/5`, x + 76, b.y + ly, { size: 16, color: sv.won ? (ink ? '#0a7a34' : '#7bff6b') : sv.over ? (ink ? '#b81c10' : '#ff8a80') : ink ? '#8a4a00' : '#ffe9a0', stroke: false });
      } else if (c.id === 'weekly') {
        const wk = weeklyState();
        D.text(ctx, wk.done ? 'E héten kész!' : `Meccs: ${wk.step + 1}/3`, x + 76, b.y + ly, { size: 16, color: wk.done ? (ink ? '#0a7a34' : '#7bff6b') : ink ? '#8a4a00' : '#ffe9a0', stroke: false });
      }
      else {
        const step = TT.save.cupStep[c.id] || 0;
        for (let i = 0; i < 4; i++) {
          const dx = x + 80 + i * 30, dy = b.y + ly;
          ctx.beginPath();
          if (i === 3) D.star(ctx, dx, dy, 10, 4.5, 5);
          else ctx.arc(dx, dy, 8, 0, Math.PI * 2);
          ctx.fillStyle = i < step || done ? '#7bff6b' : i === step ? '#ffd23f' : '#4a3a7a';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#1d1433';
          ctx.stroke();
        }
        if (done) D.text(ctx, 'KÉSZ', x + b.w - 20, b.y + ly, { size: 16, align: 'right', color: ink ? '#0a7a34' : '#7bff6b', stroke: false });
      }
    },

    // a kiválasztott meccs csapata a színpadon (vagy a győztes Robin)
    lineup() {
      const c = this.cups()[this.sel];
      if (!c || !this.unlocked(c)) return { ids: [], done: false };
      const sv = c.id === 'survival' ? survivalState() : null, wk = c.id === 'weekly' ? weeklyState() : null;
      const done = sv ? sv.over : wk ? wk.done : c.id !== 'endless' && !this.again(c) && TT.cupDone(c.id);
      if (done) return { ids: sv && !sv.won ? [] : TT.save.team.slice(0, 3), done: true };
      return { ids: this.nextMatch(c).m.team.map((t) => t.id), done: false };
    },

    draw(ctx) {
      const cups = this.cups(), c = cups[this.sel];
      if (!this.s3) TT.backdrop.draw(ctx, this.bgOf(), TT.time);
      const vl = this.veil;
      if (vl) {
        ctx.fillStyle = `rgba(13,6,38,${vl.a})`;
        ctx.fillRect(TT.L, TT.TOP, TT.VW, TT.VH);
        if (++vl.n === 2 && this.s3) {
          this.s3.dispose();
          this.s3 = null;
        }
        if (vl.n > 4) vl.a -= 0.09;
        if (vl.a <= 0) this.veil = null;
      }
      const sh = ctx.createLinearGradient(TT.L, 0, TT.L + 420, 0);
      sh.addColorStop(0, 'rgba(8,3,28,0.7)');
      sh.addColorStop(1, 'rgba(8,3,28,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(TT.L, TT.TOP, 420, TT.VH);
      const V = { vault: ['MINT TREZOR', '#12a886'], arenas: ['ARÉNA-SZIGET', '#7a3ff0'] }[this.venue] || ['CSATAKUPOLA', '#ff5a2a'];
      D.banner(ctx, V[0], TT.L + 158, TT.TOP + 36, { size: 32, color: V[1] });
      TT.drawCoins(ctx, TT.R - 18, TT.TOP + 14);

      // részletek: üveglap fent, alatta a színpadon az ellenfél csapata
      const px = TT.L + 356, pw = TT.R - 20 - px, py = 66;
      if (c) {
        const dl = D.wrap(ctx, c.desc || '', pw - 60, 16), unl = this.unlocked(c);
        const nm = unl ? this.nextMatch(c) : null, m = nm && nm.m;
        const L = this.lineup();
        const h = 52 + dl.length * 20 + (unl && !L.done ? 58 : 6);
        D.card(ctx, px, py, pw, h, { fill: '#2b1f5c', side: c.color, r: 14, lip: 6 });
        D.text(ctx, c.name, px + 34, py + 26, { size: 30, color: c.color, stroke: false, display: true, maxWidth: pw - 60 });
        dl.forEach((l, i) => D.text(ctx, l, px + 33, py + 54 + i * 20, { size: 16, color: '#ece6ff', stroke: false }));
        const M = px + pw / 2, by = py + 54 + dl.length * 20;
        const sv = c.id === 'survival' ? survivalState() : null, wk = c.id === 'weekly' ? weeklyState() : null;
        if (!unl) D.banner(ctx, 'Nyerd meg előbb: ' + TT.CUP[c.req].name, M, 280, { size: 28, color: '#5a5478' });
        else if (L.done) D.banner(ctx, sv ? (sv.won ? 'MA MEGNYERTED!' : 'MÁRA VÉGE — HOLNAP ÚJRA!') : wk ? 'E HETI KIHÍVÁS TELJESÍTVE!' : 'MEGNYERTED EZT A KUPÁT!', M, py + h + 34, { size: 30, color: sv && !sv.won ? '#e8203a' : '#1fbf55', tilt: -0.02 });
        else {
          const lab = nm.again ? `Visszavágó · ${nm.step + 1}/4` : nm.boss ? 'FŐELLENSÉG' : c.id === 'endless' ? `${nm.step + 1}. hullám` : sv ? `${nm.step + 1}/5. kör` : c.id === 'friend' ? 'Kihívás' : wk ? `${nm.step + 1}/3. meccs` : `${nm.step + 1}. meccs`;
          D.text(ctx, c.id === 'friend' && !TT.save.lastFriend ? 'Nyomd meg a HARC! gombot a kódhoz.' : lab.toUpperCase(), px + 32, by + 6, { size: 17, color: nm.boss ? '#ff6b6b' : '#ffd23f', display: true });
          D.text(ctx, m.name, px + 31, by + 32, { size: 27, display: true, maxWidth: pw * 0.46 });
          // ajánlott szint (a heti kihívásnál a ténylegesen harcoló csapaté)
          const wt = wk ? weeklyTeam() : null;
          if (m.team.length) {
            const avg = wt && wt.length ? wt.reduce((a, id) => a + TT.save.owned[id].lvl, 0) / wt.length : teamAvg();
            const rec = (!nm.again && c.minLvl) || Math.round(m.team.reduce((a, t) => a + t.lvl, 0) / m.team.length);
            D.text(ctx, `Átlagszinted ${avg.toFixed(1)} · Ajánlott ${rec}+`, px + pw - 28, by + 8, { size: 15, align: 'right', color: avg + 1 >= rec ? '#7bff6b' : '#ff8a80' });
          }
          const mode = TT.battleMode && TT.battleMode(Object.assign({ bg: this.bgOf() }, m));
          if (mode) D.text(ctx, 'Harcmód: ' + mode.name, px + pw - 28, by + 34, { size: 16, align: 'right', color: mode.color });
          // nevek a figurák alatt
          const spots = m.team.map((t, i) => (this.s3 ? this.s3.spot(i) : { x: px + 90 + i * (pw - 180) / 2, y: 410 }));
          m.team.forEach((t, i) => {
            const f = TT.FIG[t.id], q = spots[i];
            if (!this.s3) TT.art.drawFigure(ctx, f, q.x, q.y, 0.95, { facing: -1, t: TT.time + i });
            const str = f.short, w = Math.max(96, D.measure(ctx, str, 17) + 52);
            D.card(ctx, q.x - w / 2, q.y + 8, w, 46, { fill: D.PAL.cream, r: 9, lip: 4, line: 3 });
            ctx.fillStyle = TT.RARITY[f.rarity].color;
            ctx.fillRect(q.x - w / 2 + 8, q.y + 48, w - 16, 3.5);
            D.typeIcon(ctx, f.type, q.x - w / 2 + 20, q.y + 29, 10);
            D.text(ctx, str, q.x + 12, q.y + 22, { size: 16, align: 'center', maxWidth: w - 44, color: D.INK, stroke: false });
            D.text(ctx, 'Szint ' + t.lvl, q.x + 12, q.y + 39, { size: 13, align: 'center', color: '#6a5a8a', stroke: false });
          });
          // típus-tipp az ellenfél ellen; heti kihívásnál a szabály szerinti csapat
          const ct = !wk && m.team.length && TT.counterType(m.team);
          if (ct) D.tag(ctx, `Tipp: ${TT.TYPES[ct.counter].name} típus ellenük +30%`, M, py + h + 8, { size: 15, color: TT.TYPES[ct.counter].color });
          if (wk) D.tag(ctx, wt.length ? 'Csapatod: ' + wt.map((id) => TT.FIG[id].short).join(', ') : 'Nincs a szabálynak megfelelő figurád!', M, py + h + 8, { size: 15, color: wt.length ? '#9be7ff' : '#ff8a80' });
        }
      }
      // saját csapat kicsiben (heti kihívásnál a szabály szerinti csapat)
      const shown = c && c.id === 'weekly' && weeklyTeam().length ? weeklyTeam() : TT.save.team;
      if (TT.VW > 1010) shown.forEach((id, i) => ctx.drawImage(TT.art.figureCanvas(id, 96, { pedestal: false }), TT.L + 186 + i * 54, TT.BOT - 78, 62, 62));
      this.menu.draw(ctx);
    },
  };

  TT.use3d(scene, function (G) {
    const V = new G.ArenaView({ key: this.bgOf(), orbit: 0.1, blur: 0.4, cheer: 0.35, cam: { y: 1.55, pitch: 0.09, dist: 12.8 }, offX: 170 });
    V.sx = [-2.5, 0, 2.5];
    V.z = (i) => (V.sx[i] === 0 ? 0.4 : 0);
    V.spot = (i) => V.project(V.sx[i], 0, V.z(i));
    return V;
  }, function (V) {
    const L = this.lineup(), k = L.ids.join();
    if (V.k !== k) {
      V.k = k;
      V.pop = 0;
      V.A.vfx.clear();
    }
    V.pop = Math.min(2, V.pop + Math.min(0.1, TT.time - (V.lt || TT.time)));
    V.lt = TT.time;
    // egy vagy két ellenfél középre rendezve áll
    V.sx = [[-2.5, 0, 2.5], [0, 0, 0], [-1.45, 1.45, 0], [-2.5, 0, 2.5]][L.ids.length] || [-2.5, 0, 2.5];
    V.cfg.offX = (TT.L + 356 + TT.R - 20) / 2 - 480;
    [0, 1, 2].forEach((i) => {
      if (!L.ids[i]) return V.drop('e' + i);
      const a = V.actor('e' + i, L.ids[i], { h: 1.95, paint: L.done ? TT.paintOf(L.ids[i]) : null });
      const e = U.clamp((V.pop - i * 0.1) / 0.35, 0, 1);
      V.put(a, V.sx[i], V.z(i), -V.sx[i] * 0.06, (1 - U.ease.outBounce(e)) * 2.4);
      a.root.visible = e > 0;
      a.setAnim({ name: L.done || (V.pop > 0.5 && V.pop < 1.5) ? 'cheer' : 'idle' });
    });
  });

  TT.register('dome', scene);
})(window.TT);
