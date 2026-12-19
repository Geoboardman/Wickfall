// Bots press the same buttons a person does. They get no extra information beyond line of sight.
import { TICK, TILE, MAP, BTN, MOBS, HEAVY, CAMP } from './config.js';
import { los } from './map.js';

const RANGE = { warden: 42, cinder: 115, fletcher: 150, snuffer: 62, lampwright: 115, piper: 110 };
const SHOT = { warden: 240, cinder: 150, fletcher: 420, snuffer: 270, lampwright: 210, piper: 175 };
const REACH = { warden: 88, cinder: 160, fletcher: 230, snuffer: 130, lampwright: 200, piper: 180 };

export function botInput(w, p) {
  const armed = p.gear[0]?.w, f = p.fire, spd = Array.isArray(f.speed) ? f.speed[1] * .9 : f.speed, REACHP = armed ? Math.min(230, spd * f.life * .95) : REACH[p.cls], WANT = armed ? REACHP * .58 : RANGE[p.cls], SHOTP = armed ? spd : SHOT[p.cls];
  const s = p.bs, inp = { mx: 0, my: 0, a: p.a, b: 0 }, k = w.k, R = w.R;
  if (s.t === undefined) Object.assign(s, { t: Math.floor(R() * 9), side: R() < .5 ? 1 : -1, skill: .5 + R() * .5, nerve: R(), ax: 0 }); // nerve: over .55 hunts, under .25 would rather not
  s.t++;
  if (p.down) { // crawl toward whoever can help
    const m = w.mates(p).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; s.goal = null; if (m) { const d = Math.hypot(m.x - p.x, m.y - p.y); if (d > 14 && los(w.map, p.x, p.y, m.x, m.y)) { inp.mx = (m.x - p.x) / d; inp.my = (m.y - p.y) / d; } } return inp;
  }
  // --- look
  if (s.t % 6 === 0) {
    let best = null, bd = 1e9;
    for (const o of w.players.values()) if (o.alive && !o.down && o.team !== p.team && !o.safe) { const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < (o.stealth ? 34 : k - (p.lastHit || -999) < 90 ? 210 : o.bot ? (s.hunt > k ? 130 : 80) : REACHP + 10) && d * .7 < bd && los(w.map, p.x, p.y, o.x, o.y)) { bd = d * .7; best = o; } }
    for (const o of w.mobs.values()) if (o.team !== p.team && o.k !== 'bone') { const d = Math.hypot(o.x - p.x, o.y - p.y); if (MOBS[o.k].boss && p.st.tiers < (w.floor === 2 ? 99 : 7)) continue; if (d < 150 && d < bd && los(w.map, p.x, p.y, o.x, o.y)) { bd = d; best = o; } }
    if (best !== s.foe) s.react = Math.round((.5 - s.skill * .3) * TICK);
    s.foe = best; s.err = (R() - .5) * (.42 - s.skill * .26);
    if (R() < .12) s.side *= -1;
  }
  if (s.react > 0) s.react--;
  let foe = s.foe; if (foe && (foe.k ? !w.mobs.has(foe.id) : !foe.alive || foe.down || !w.players.has(foe.id))) foe = s.foe = null;
  const low = p.hp < p.max * .38, quiet = !foe && k - (p.lastHit || -999) > 60;
  if ((low || (quiet && p.hp < p.max * .6)) && p.dr && !p.drink && s.t % 20 === 0 && (!foe || Math.hypot(foe.x - p.x, foe.y - p.y) > 70)) inp.b |= BTN.DRINK;

  // --- sizing it up: break off a fight that is being lost, and drink once out of sight
  const rival = foe && !foe.k; if (rival && !(s.flee > k)) { const mine = p.hp * (1 + p.st.tiers * .05), theirs = foe.hp * (1 + foe.st.tiers * .05); if (p.hp < p.max * (.5 - s.nerve * .25) && theirs > mine * 1.25 && !(s.fled > k)) { s.flee = k + TICK * 5; s.fled = k + TICK * 14; s.from = { x: foe.x, y: foe.y }; s.goal = null; } }
  // hurt, out of drink and nobody about: build a fire, or share one, and sit until whole. A noise nearby gets them up again
  const calm = k - (p.lastHit || -999) > 60 && !foe && ![...w.players.values()].some(m => m.down && m.team === p.team), alarm = s.heard && k - s.heard.k < 45 && s.heard.rank > 2 && Math.hypot(s.heard.x - p.x, s.heard.y - p.y) < 110, inside = Math.hypot(p.x - w.zone.x, p.y - w.zone.y) < w.zone.r - 25, by = calm && inside && w.camps.length && w.campBy(p);
  let sit = calm && inside && !s.plain && (p.cs > 0 || (by && p.hp < p.max * .93 && !alarm));
  if (calm && inside && !sit && !by && !alarm && p.ck && !p.dr && p.hp < p.max * .55 && s.t % 10 === 0 && w.k / TICK < w.rules.length - 50 && !w.flues.some(f => !f.gone && f.by === p.team)) { inp.b |= BTN.CAMP; sit = true; }
  const running = s.flee > k && (!s.goal || s.goal.away || s.goal.urgent);
  // --- where to go
  if (!sit && (!s.goal || s.t % (s.goal.rescue ? 10 : 30) === 0)) s.goal = pickGoal(w, p, low, foe);
  let gx = 0, gy = 0;
  if (s.goal && !sit) {
    const d = Math.hypot(s.goal.x - p.x, s.goal.y - p.y);
    if (d < 12 && s.goal.wait) { /* hold still on chest or flue */ }
    else if (d < 26 && los(w.map, p.x, p.y, s.goal.x, s.goal.y)) { gx = (s.goal.x - p.x) / d; gy = (s.goal.y - p.y) / d; if (d < 10) s.goal = null; }
    else {
      const f = w.field(s.goal.x, s.goal.y), i = Math.floor(p.x / TILE), j = Math.floor(p.y / TILE); let b = f[j * MAP + i], bx = i, by = j; if (b < 0) b = 1e9;
      for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = f[(j + v) * MAP + i + u]; if (q >= 0 && q < b) { b = q; bx = i + u; by = j + v; } }
      const tx = (bx + .5) * TILE - p.x, ty = (by + .5) * TILE - p.y, l = Math.hypot(tx, ty) || 1; gx = tx / l; gy = ty / l;
      if (s.px !== undefined && s.t % 15 === 0) { if (Math.hypot(p.x - s.px, p.y - s.py) < 3) s.jig = 10; }
    }
  }
  if (s.t % 15 === 0) { s.px = p.x; s.py = p.y; }
  const urgent = s.goal?.urgent;

  // --- fight
  if (foe) {
    const d = Math.hypot(foe.x - p.x, foe.y - p.y), a = Math.atan2(foe.y - p.y, foe.x - p.x), want = WANT;
    const lead = d / SHOTP * s.skill, vx = (foe.x - (s.lx ?? foe.x)) * TICK, vy = (foe.y - (s.ly ?? foe.y)) * TICK;
    s.vx = (s.vx || 0) * .8 + (s.lf === foe.id ? vx : 0) * .2; s.vy = (s.vy || 0) * .8 + (s.lf === foe.id ? vy : 0) * .2; s.lx = foe.x; s.ly = foe.y; s.lf = foe.id;
    inp.a = Math.atan2(foe.y + s.vy * lead - p.y, foe.x + s.vx * lead - p.x) + s.err;
    if (!urgent && !running) { const out = low ? 1.5 : 1, rr = d < want * out ? -1 : d > want * out * 1.25 ? 1 : 0; gx = Math.cos(a) * rr + Math.cos(a + 1.57) * s.side * .8; gy = Math.sin(a) * rr + Math.sin(a + 1.57) * s.side * .8; }
    if (!s.react && d < REACHP) {
      if (p.fire.charge) { if (p.ch < w.drawTime(p) * (.55 + .4 * s.skill)) inp.b |= BTN.FIRE; } else inp.b |= BTN.FIRE;
      // Think before pulling the trigger. s.plain turns all of this off, so tools/duel.js can measure what it is worth
      const shut = !foe.k && (foe.stance || foe.guard) && Math.abs(Math.atan2(Math.sin(a + Math.PI - foe.a), Math.cos(a + Math.PI - foe.a))) < 1.1, HR = { warden: 58, snuffer: 72 }[p.cls] || Math.min(130, HEAVY[p.cls].speed * HEAVY[p.cls].life * .8);
      if (!s.plain) {
        if (shut && s.skill > .62) inp.b &= ~BTN.FIRE;
        const open = !foe.k ? foe.rec || foe.snare || foe.gb || foe.drink : foe.daze || MOBS[foe.k]?.boss; if (!s.hv && !p.cH && !p.rec && d < HR && !low && R() < s.skill * (shut ? .2 : open ? .12 : foe.hv ? 0 : foe.k ? .008 : .018)) s.hv = Math.round(HEAVY.wind * TICK) + 1 + (R() * 5 | 0);
      }
      const big = !foe.k || MOBS[foe.k]?.boss;
      if (big && !p.cQ && s.t % 8 === 0) {
        if (p.sk[0] === 'x') { if (d < 115) inp.b |= BTN.Q; }
        else if (p.cls === 'warden') { if (near(w, p, 70) > 1) inp.b |= BTN.Q; }
        else if (p.cls === 'snuffer' || p.cls === 'lampwright') { if (p.hp < p.max * .7) inp.b |= BTN.Q; }
        else if (d < 130) inp.b |= BTN.Q;
      }
      if (big && !p.cE && s.t % 8 === 4) {
        if (p.cls === 'warden') { if (d > 34 && d < 90) inp.b |= BTN.E; }
        else if (p.cls === 'cinder') { if (d < 60) { inp.a = a + Math.PI; inp.b |= BTN.E; } }
        else if (p.cls === 'fletcher') { if (d < 70) inp.b |= BTN.E; }
        else if (p.cls === 'lampwright') { if (d < 60 || near(w, p, 60) > 4) inp.b |= BTN.E; }
        else if (p.cls === 'piper') { if (p.hp < p.max * .75) inp.b |= BTN.E; }
        else inp.b |= BTN.E;
      }
    }
  } else if (gx || gy) inp.a = Math.atan2(gy, gx);

  // --- dodge: sidestep the bullets that would actually connect
  let ex = 0, ey = 0, imm = 0, ix = 0, iy = 0; // imm = damage about to land that a sidestep will not avoid
  for (const b of w.bullets.values()) {
    if (b.tm === p.team) continue; const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy); if (d > 58) continue;
    if (!b.s) { if (d < 16) { ex += dx / d; ey += dy / d; } continue; }
    const c = Math.cos(b.a), q = Math.sin(b.a), along = dx * c + dy * q; if (along < 0) continue;
    const side = dx * -q + dy * c; if (Math.abs(side) > 12) continue;
    if (Math.abs(side) < 8 && along / b.s < .13) { imm += b.d; ix -= c; iy -= q; }
    const g = (1 - d / 58) * (Math.sign(side) || 1); ex += -q * g; ey += c * g;
  }
  for (const m of w.mobs.values()) if (m.w && m.team !== p.team) { // read the tell, if sharp enough to
    const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy) || 1; if (d > 100 || 1 - m.w.t / m.w.n < .75 - s.skill * .6) continue;
    if (m.w.k === 1) { const c = Math.cos(m.w.a), q = Math.sin(m.w.a), side = dx * -q + dy * c; if (dx * c + dy * q > 0 && Math.abs(side) < 20) { const g = Math.sign(side) || s.side; ex += -q * g; ey += c * g; } } else if (m.w.k > 2 && d < 88) { ex += dx / d; ey += dy / d; }
  }
  for (const m of w.mobs.values()) if (m.team !== p.team && (m.leap || (m.w && m.w.t < 4)) && Math.hypot(m.x - p.x, m.y - p.y) < 60) { imm += 12; const l = Math.hypot(m.x - p.x, m.y - p.y) || 1; ix += (m.x - p.x) / l; iy += (m.y - p.y) / l; }
  // roll or block what cannot be walked around. Sharper bots react more often, none of them always
  if (p.cls === 'warden' && !(s.hv > 0)) { if (s.gu > 0) { s.gu--; inp.b |= BTN.DODGE; inp.b &= ~BTN.FIRE; if (ix || iy) inp.a = Math.atan2(iy, ix); } else if (imm > 9 && p.gd !== 0 && !(s.rk > k) && R() < s.skill * .3) { s.gu = 12 + R() * 14 | 0; s.rk = k + TICK * (2.4 - s.skill); inp.a = Math.atan2(iy, ix); inp.b |= BTN.DODGE; inp.b &= ~BTN.FIRE; } }
  else if (p.cls !== 'warden' && p.ro && !(s.rk > k) && imm > (p.hp < p.max * .5 ? 7 : 13) && R() < s.skill * .3) { s.rk = k + TICK * (2.2 - s.skill); inp.b |= BTN.DODGE; if (!ex && !ey) { ex = -iy * s.side; ey = ix * s.side; } ex *= 9; ey *= 9; }
  if (s.hv > 0) { // winding up: keep hold of it, unless something worse is about to land
    if (p.cH || (imm > 20 && R() < s.skill * .3)) s.hv = 0; else if (--s.hv > 0) { inp.b |= BTN.HEAVY; inp.b &= ~(BTN.FIRE | BTN.Q | BTN.E | BTN.DODGE); }
  }
  if (!s.plain && foe && !foe.k) { const d = Math.hypot(foe.x - p.x, foe.y - p.y); // someone is winding up at me: leave the line, or hit them hard enough to stop it
    if (foe.hv > HEAVY.wind * TICK * .6 && d < 140) { const a = Math.atan2(p.y - foe.y, p.x - foe.x); ex += Math.cos(a + 1.57) * s.side * .8; ey += Math.sin(a + 1.57) * s.side * .8; }
    if (Math.hypot(ex, ey) > .55 && !p.fire.charge && R() < s.skill * .75) inp.b &= ~BTN.FIRE; } // stop shooting to dodge properly
  // creep up on whoever is ahead, and lie quiet when waiting
  if (!foe && s.goal?.sneak && Math.hypot(s.goal.x - p.x, s.goal.y - p.y) < 130 && !ex && !ey) inp.b |= BTN.FOCUS;
  const dodge = .6 + s.skill * 1.3; gx += ex * dodge; gy += ey * dodge;
  if (s.jig > 0) { s.jig--; gx = Math.cos(s.t); gy = Math.sin(s.t * 1.7); }
  const l = Math.hypot(gx, gy); if (l > .15) { inp.mx = gx / Math.max(1, l); inp.my = gy / Math.max(1, l); }
  return inp;
}
const near = (w, p, r) => { let n = 0; for (const b of w.bullets.values()) if (b.tm !== p.team && b.s && Math.hypot(b.x - p.x, b.y - p.y) < r) n++; return n; };

function pickGoal(w, p, low, foe) {
  const s = p.bs, k = w.k;
  const z = w.zone, inZone = (o, m = 30) => Math.hypot(o.x - z.x, o.y - z.y) < z.r - m, dist = o => { const f = w.field(o.x, o.y), v = f[Math.floor(p.y / TILE) * MAP + Math.floor(p.x / TILE)]; return v < 0 ? 999 : v; };
  const close = (list) => { let b = null, bd = 1e9; for (const o of list) { const d = dist(o); if (d < bd) { bd = d; b = o; } } return b && { x: b.x, y: b.y, d: bd }; };
  const worth = p.gold + p.st.tiers * 25, time = w.k / TICK, left = w.rules.length - time;
  const fl = close(w.flues.filter(f => !f.gone && (!f.by || f.by === p.team)));
  // a teammate is guttering: go and stand by them, unless they are too far gone to reach
  const hurt = close([...w.players.values()].filter(o => o.down && o.team === p.team)); if (hurt && hurt.d < 60 && left > 8) return { ...hurt, wait: true, rescue: true, urgent: hurt.d < 3 && !p.bs.foe };
  const down = close(w.wells.filter(o => !o.gone)), gone = down && w.deep && [...w.deep.players.values()].some(o => o.alive && !o.bot && o.team === p.team);
  if (gone) return { ...down, well: true, wait: true, urgent: true }; // their person went down, so they follow
  const led = fl && w.flues.some(f => !f.gone && f.by === p.team), tied = [...w.players.values()].some(o => o.alive && !o.bot && o.team === p.team);
  if (led) { const f = w.flues.find(f => !f.gone && f.by === p.team); return { x: f.x, y: f.y, wait: true, urgent: true }; }
  const at = r => ({ x: (r.cx + .5) * TILE, y: (r.cy + .5) * TILE });
  // running away: the nearest exit if one is close, otherwise the nearby room furthest from the danger
  if (s.flee > k && !hurt) {
    if (fl && fl.d < 22) return { ...fl, wait: true, urgent: true }; const f = s.from, o = close(w.map.rooms.map(at).filter(r => inZone(r) && Math.hypot(r.x - f.x, r.y - f.y) > Math.hypot(p.x - f.x, p.y - f.y) + 50)); if (o) return { ...o, away: true, wait: true };
  }
  // hunting: follow a noise, quietly for the last stretch. Someone climbing out is worth running for
  const h = s.heard, age = h ? k - h.k : 1e9, fit = p.hp > p.max * .65, keen = s.nerve + (h?.rank === 4 ? .2 : h?.rank === 3 ? .05 : -.1) - Math.min(.35, worth / 900);
  if (!tied && time > 35 && h && age < TICK * 7 && fit && keen > .5 && inZone(h) && !(s.bored > k)) {
    if (Math.hypot(h.x - p.x, h.y - p.y) < 24) { s.heard = null; s.bored = k + TICK * 8; } else { const q = at(w.map.rooms.reduce((a, b) => Math.hypot(at(a).x - h.x, at(a).y - h.y) < Math.hypot(at(b).x - h.x, at(b).y - h.y) ? a : b)), d = w.field(h.x, h.y)[Math.floor(p.y / TILE) * MAP + Math.floor(p.x / TILE)], g = d >= 0 ? h : q; s.hunt = k + TICK * 3; if (dist(g) < 45) return { x: g.x, y: g.y, sneak: h.rank !== 4, hunt: true }; }
  }
  // lying in wait near a lit exit
  if (!tied && fl && s.nerve > .72 && fit && left > 70 && worth < 300) { if (!s.lurk && k % 7 === p.id % 7) s.lurk = k + TICK * 18; if (s.lurk > k && fl.d < 40) { const r = w.map.rooms.reduce((a, b) => Math.hypot(at(a).x - fl.x, at(a).y - fl.y) < Math.hypot(at(b).x - fl.x, at(b).y - fl.y) ? a : b), c = { x: (r.x + 1.5) * TILE, y: (r.y + 1.5) * TILE }; s.hunt = k + TICK * 3; return { ...c, sneak: true, wait: true, d: 0 }; } }
  if (down && !tied && p.id % 3 === 0 && worth > 170 && p.hp > p.max * .6 && left > 45) return { ...down, well: true, wait: true, urgent: down.d < 4 };
  if (fl && (!tied || left < 25) && (worth > 320 + s.nerve * 200 || (low && !p.dr) || left < 190 - (p.id % 5) * 32)) return { ...fl, wait: true, urgent: fl.d < 4 || left < 35 };
  if (!inZone(p, 20)) { const c = close(w.map.rooms.map(r => ({ x: (r.cx + .5) * TILE, y: (r.cy + .5) * TILE })).filter(o => inZone(o, 50))); return { ...(c || { x: z.x, y: z.y }), urgent: true }; }
  // squadmates of a person stay with that person
  const boss = [...w.players.values()].find(o => o.alive && !o.bot && o.team === p.team);
  if (boss && Math.hypot(boss.x - p.x, boss.y - p.y) > 90) return { x: boss.x, y: boss.y };
  const warm = p.hp < p.max * .7 && !foe && close(w.camps.filter(c => inZone(c) && (c.team === p.team || w.sees(p, c)))); if (warm && warm.d < 14) return { ...warm, rest: true };
  const it = close([...w.items.values()].filter(i => inZone(i) && w.wants(p, i) && Math.hypot(i.x - p.x, i.y - p.y) < 160 && !(i.k === 'draught' && p.dr >= 4) && !(i.k === 'kit' && p.ck >= CAMP.carry))); if (it && it.d < 14) return it;
  const strong = p.st.tiers >= 7;
  const ch = close(w.chests.filter(c => !c.open && inZone(c) && (c.depth < 3 || c.depth === 4 || strong))); if (ch) return { ...ch, wait: true };
  const r = w.map.rooms.filter(r => inZone({ x: r.cx * TILE, y: r.cy * TILE }, 20)); if (!r.length) return { x: z.x, y: z.y }; const q = r[Math.floor(w.R() * r.length)]; return { x: (q.cx + .5) * TILE, y: (q.cy + .5) * TILE };
}
