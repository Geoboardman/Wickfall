// node tools/test.js  -> rules that must never break
import assert from 'node:assert/strict'; import { Room } from '../shared/sim.js'; import { CLASSES, CLASS_IDS, BTN, BAG, TICK, TILE, PERKS, WEAPONS, weaponsFor, makeGear, fits, lines, statsOf, compare, CAPS, SEAL, SLOTS, worth, totals } from '../shared/config.js'; import { los, field, makeMap } from '../shared/map.js';
import { loadProfile, act, buySpace, enter, settle, cap } from '../shared/stash.js';
const I = (o = {}) => ({ s: ++I.n, mx: 0, my: 0, a: 0, b: 0, ...o }); I.n = 0;
const solo = (cls, o = {}) => { const r = new Room({ seed: o.seed || 5, seats: [{ name: 'me', cls, team: 1, ...o }, { name: 'foe', cls: 'warden', team: 2 }] }); const [p, f] = [...r.players.values()]; r.mobs.clear(); p.safe = f.safe = 0; return { r, p, f, go(n, i) { while (n--) { r.input(p.id, I(i)); r.tick(); } } }; };
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok  ' + name); };
t('200 dungeons: every room reachable from every other', () => { for (let s = 1; s <= 200; s++) { const m = makeMap(s), f = field(m, m.rooms[12].cx, m.rooms[12].cy); for (const r of m.rooms) assert(f[r.cy * 64 + r.cx] >= 0, `seed ${s}`); } });
t('all 18 skills do something and go on cooldown', () => { for (const c of CLASS_IDS) for (const k of ['q', 'e', 'x']) { const g = solo(c, { sk: [k, k === 'q' ? 'e' : 'q'] }); const b = JSON.stringify([g.p.x, g.p.y, g.p.stance, g.p.stealth, g.r.zones.length, g.r.mobs.size]), id = g.r.nid; g.go(1, { b: BTN.Q }); g.go(2); assert(g.p.cQ > 0, c + k); assert(g.r.nid > id || b !== JSON.stringify([g.p.x, g.p.y, g.p.stance, g.p.stealth, g.r.zones.length, g.r.mobs.size]) || k === 'e', c + k); } });
t('bag: pick up, swap, stow, drop, full', () => {
  const g = solo('cinder', { gear: [{ slot: 0, tier: 1, mod: '' }] }), { r, p } = g, give = (slot, tier) => { r.drop(p.x, p.y, { k: 'gear', slot, tier, mod: '' }); g.go(1); };
  give(1, 2); assert.equal(p.gear[1].tier, 2); assert.equal(p.max, 85 + 21); give(0, 3); assert.equal(p.gear[0].tier, 1); assert.equal(p.bag.length, 1);
  r.command(p.id, { c: 'equip', i: 0 }); assert.equal(p.gear[0].tier, 3); assert.equal(p.bag[0].tier, 1); r.command(p.id, { c: 'stow', s: 1 }); assert.equal(p.max, 85); assert.equal(p.bag.length, 2);
  while (p.bag.length < BAG) give(0, 1); const floor = r.items.size; give(0, 1); assert.equal(p.bag.length, BAG); assert.equal(r.items.size, floor + 1); r.command(p.id, { c: 'equip', i: 99 }); r.command(p.id, { c: 'drop', i: -1 }); assert.equal(p.bag.length, BAG);
});
t('dying drops every item, escaping keeps every item', () => {
  let g = solo('piper', { gear: [{ slot: 0, tier: 2, mod: 'heavy' }] }); g.p.bag.push({ slot: 3, tier: 1, mod: '' }); g.r.hurt(g.p, 9999, g.f); assert.equal([...g.r.items.values()].filter(i => i.k === 'gear').length, 2); assert.equal(g.p.result.loot.length, 0);
  g = solo('piper', { gear: [{ slot: 0, tier: 2, mod: 'heavy' }] }); g.p.gold = 10; g.r.flues.push({ id: 9e6, x: g.p.x, y: g.p.y, by: 0, die: 0, gone: false }); g.go(TICK * 3 + 1); assert(g.p.result.out); assert.equal(g.p.result.loot[0].mod, 'heavy'); assert.equal(g.p.result.gold, 10);
});
t('chest opens by standing on it', () => { const g = solo('snuffer'), c = g.r.chests[0]; g.p.x = c.x; g.p.y = c.y; g.go(40); assert.equal(c.open, 1); });
t('all 24 passives: the right class only, and each one changes a fight', () => {
  const ids = CLASS_IDS.flatMap(c => Object.keys(PERKS[c])); assert.equal(new Set(ids).size, 24); assert.equal(solo('warden', { perks: ['marrow'] }).p.perks.length, 0);
  const run = (cls, perks, f) => { const g = solo(cls, { perks }); g.r.chests.length = 0; const b = g.r.map.rooms[12]; g.p.x = (b.cx - 2) * 16; g.p.y = g.f.y = (b.cy + .5) * 16; g.f.x = g.p.x + 60; g.f.hp = g.f.max = 5000; return f(g); }, differs = (c, k, f) => assert.notDeepEqual(run(c, [k], f), run(c, [], f), k);
  const fire = n => g => { g.go(n, { b: BTN.FIRE }); g.go(40); return [g.f.hp, g.r.nid]; };
  differs('warden', 'fullpeal', fire(60)); differs('warden', 'rooted', g => { g.go(20); g.r.hurt(g.p, 20, g.f); return g.p.hp; }); differs('warden', 'spite', g => { g.go(1, { b: BTN.Q }); g.r.shoot(g.f, { a: Math.PI, s: 200, l: 60, d: 20 }); g.go(50); return g.f.hp; }); differs('warden', 'bowling', g => { g.p.hp = 50; g.go(12, { b: BTN.E }); return g.p.hp; });
  differs('cinder', 'wildfire', fire(1)); differs('cinder', 'lowburn', g => { g.p.hp = 20; return fire(60)(g); }); differs('cinder', 'kindling', g => { g.p.cQ = 300; fire(60)(g); return g.p.cQ; }); differs('cinder', 'backdraft', g => { g.go(1, { b: BTN.E }); return g.r.bullets.size; });
  const draw = g => { g.go(26, { b: BTN.FIRE }); g.go(30); return g.f.hp; }; differs('fletcher', 'skewer', g => { g.r.addMob('folio', g.p.x + 30, g.p.y); return draw(g); }); differs('fletcher', 'snapshot', draw); differs('fletcher', 'stillhunt', draw); differs('fletcher', 'bramble', g => { g.r.hurt(g.p, 5, g.f); return g.r.bullets.size; });
  differs('snuffer', 'backstab', fire(10)); differs('snuffer', 'gloaming', g => { g.f.hp = 1; g.go(20, { b: BTN.FIRE }); return g.p.stealth > 0; }); differs('snuffer', 'numbing', g => { g.go(12, { b: BTN.FIRE }); return g.f.snare > 0; }); differs('snuffer', 'restless', g => { g.p.cE = 170; g.go(70, { b: BTN.FIRE }); return g.p.cE; });
  const bank = g => { g.f.x = 40; g.go(1, { b: BTN.FIRE, a: 1.2 }); let m = 0, d = 0; for (let i = 0; i < 38; i++) { g.go(1); m = Math.max(m, g.r.bullets.size); for (const b of g.r.bullets.values()) d = Math.max(d, b.d); } return [m, d]; }; differs('lampwright', 'trickshot', bank); differs('lampwright', 'splitter', bank); differs('lampwright', 'carried', g => { g.go(1, { b: BTN.Q }); g.go(20, { mx: 1 }); return g.r.zones[0].x; }); differs('lampwright', 'afterglow', g => { g.p.hp = 30; g.r.shoot(g.f, { s: 0, l: 60 }); g.go(1, { b: BTN.E }); return g.p.hp; });
  const sing = g => { g.p.hp = 30; g.go(1, { b: BTN.Q }); const n = g.r.mobs.size; g.go(60); return [n, g.p.hp, g.r.speedOf(g.p)]; }; differs('piper', 'fullchoir', sing); differs('piper', 'deathmarch', sing); differs('piper', 'marrow', sing); differs('piper', 'lownote', fire(60));
});
t('18 weapons: three per class, each fires its own pattern and hurts things', () => {
  assert.equal(Object.keys(WEAPONS).length, 18); const pats = new Set();
  for (const c of CLASS_IDS) { assert.equal(weaponsFor(c).length, 3); for (const w of [null, ...weaponsFor(c)]) {
    const g = solo(c, { gear: [w && { slot: 0, tier: 1, mod: '', w }] }); g.r.chests.length = 0; const b = g.r.map.rooms[12]; g.p.x = (b.cx - 2) * 16; g.p.y = g.f.y = (b.cy + .5) * 16; g.f.x = g.p.x + 50; g.f.hp = g.f.max = 9000; const s = [], o = g.r.shoot.bind(g.r); g.r.shoot = (a, b) => { s.push([b.a?.toFixed(1), b.s, b.r, b.c?.toFixed(1), b.w]); return o(a, b); };
    for (let k = 0; k < 120; k++) g.go(1, { b: k % 42 === 41 ? 0 : BTN.FIRE }); assert(g.f.hp < 8990, w || c); pats.add(c + JSON.stringify(s.slice(0, 5)) + s.length); } }
  assert.equal(pats.size, 24);
});
t('rolls: in range, tiers overlap, and gear as a whole is capped', () => {
  for (let i = 0; i < 4000; i++) { const tier = 1 + i % 3, it = makeGear(Math.random, tier, 'piper'), [m, k] = lines(it), r = SLOTS[it.slot].range[tier]; assert(m.v >= r[0] - .006 && m.v <= r[1] + .006); assert.equal(!!k, tier > 1); assert(worth(it) > 0); }
  for (const s of SLOTS) for (const t of [1, 2]) assert(s.range[t][1] > s.range[t + 1][0]);
  const god = [0, 1, 2, 3].map(slot => ({ slot, tier: 3, q: 1, mod: 'eager', mq: 1 })), st = statsOf(god); assert(st.cool >= 1 - CAPS.cool - 1e-9 && st.dmg <= 1 + CAPS.dmg);
  const a = { slot: 1, tier: 1, q: 1, mod: '' }, b = { slot: 1, tier: 2, q: 0, mod: 'heavy', mq: 0 }; assert.equal(compare('piper', [null, b, null, null], { ...a, mod: '' }).verdict, 'mix'); assert.equal(compare('piper', [null, { ...a, q: 0 }, null, null], a).verdict, 'up'); assert.equal(compare('piper', [null, a, null, null], { ...a, q: 0 }).verdict, 'down');
});
t('the stat sheet shows the numbers the game really uses', () => {
  for (const cls of CLASS_IDS) for (let i = 0; i < 40; i++) { const gear = [0, 1, 2, 3].map(s => { let it; do it = makeGear(Math.random, 1 + i % 3, cls, s); while (!fits(it, cls)); return it; }), g = solo(cls, { gear }), T = Object.fromEntries(totals(cls, gear).map(t => [t.label, t.v])); assert.equal(T.Health, g.p.max); assert(Math.abs(T.Speed - g.r.speedOf(g.p)) < .02); assert.equal(T['Healing from damage'], g.p.st.leech); let top = 0; const o = g.r.shoot.bind(g.r); g.r.shoot = (a, b) => { top = Math.max(top, b.d); return o(a, b); }; g.p.perks = []; for (let k = 0; k < 45; k++) g.go(1, { b: BTN.FIRE }); g.go(1); if (!['cinder'].includes(cls)) assert(Math.abs(top - T['Damage per shot']) < .01, cls + top + ' ' + T['Damage per shot']); }
});
t('sealed relics: hidden and unwearable in the raid, opened or sold after', () => {
  const g = solo('piper'), { r, p } = g, it = makeGear(Math.random, 3, 'piper', 0, true); assert(fits({ ...it, sealed: 0 }, 'piper')); r.drop(p.x, p.y, { k: 'gear', ...it }); r.tick();
  assert.equal(p.gear[0], null); assert.equal(p.bag[0].w, it.w); r.command(p.id, { c: 'equip', i: 0 }); assert.equal(p.gear[0], null); const snap = JSON.stringify(r.snapshot(p.id)); assert(snap.includes('sealed') && !snap.includes(it.w) && !snap.includes('"mq"'));
  r.command(p.id, { c: 'drop', i: 0 }); const floor = [...r.items.values()].find(i => i.sealed); assert.equal(floor.w, it.w); assert(!JSON.stringify(r.snapshot(p.id).i).includes(it.w));
  for (let i = 0; i < 500; i++) assert(makeGear(Math.random, 3, 'piper', 1, true).q >= SEAL.floor);
  const P = loadProfile(null, 'piper'); settle(P, 'piper', { out: true, gold: 0, value: 0, worn: [null, null, null, null], bagged: [it, { ...it }] }); for (const w of ['wear', 'melt', 'improve', 'send']) assert.equal(act(P, 'piper', 'haul', 0, w), false, w);
  const g0 = P.gold; act(P, 'piper', 'haul', 0, 'sell'); assert.equal(P.gold, g0 + SEAL.gold); assert(act(P, 'piper', 'haul', 0, 'open')); assert(!P.chars.piper.haul[0].sealed); assert(act(P, 'piper', 'haul', 0, 'wear'));
});
t('150 caves: every room reachable, and wells open only upstairs', () => { for (let i = 1; i <= 150; i++) { const m = makeMap(i, 2), f = field(m, m.boss.cx, m.boss.cy); assert.equal(m.rooms.length, 16); for (const r of m.rooms) assert(f[r.cy * 64 + r.cx] >= 0, 'cave ' + i); } });
t('going down: you keep everything, meet new things, and can escape from there', () => {
  const g = solo('piper', { gear: [{ slot: 0, tier: 2, mod: 'heavy', w: 'rattle' }] }), { r, p } = g; p.gold = 33; p.hp = 60; p.bag.push({ slot: 1, tier: 1, mod: '' }); const dr = p.dr; g.go(1, { b: BTN.Q }); r.wells.push({ id: 8e5, x: p.x, y: p.y, gone: false }); g.go(TICK * 3 + 2);
  const d = r.deep; assert(d && d.players.has(p.id) && !r.players.has(p.id)); assert.equal(p.gold, 33); assert.equal(p.gear[0].w, 'rattle'); assert.equal(p.bag.length, 1); assert.equal(p.dr, dr + 1); assert([...r.mobs.values()].every(m => m.own !== p.id));
  const s = r.snapshot(p.id); assert.equal(s.go.floor, 2); assert(s.go.roster.length === 6 && s.me.x === p.x); assert(!r.snapshot(p.id).go); assert([...d.mobs.values()].some(m => m.k === 'chandler')); assert.equal(d.wells.length, 0); assert(!r.over);
  const x = p.x; let moved = 0; for (const a of [[1, 0], [-1, 0], [0, 1]]) { g.go(12, { mx: a[0], my: a[1] }); moved += Math.abs(p.x - x); } assert(moved > 5); r.command(p.id, { c: 'stow', s: 0 }); assert.equal(p.gear[0], null);
  d.mobs.clear(); d.bullets.clear(); for (const q of d.players.values()) if (q !== p) q.alive = false; d.flues.push({ id: 2e6, x: p.x, y: p.y, by: 0, die: 0, gone: false }); g.go(TICK * 3 + 2); assert(p.result?.out && p.result.floor === 2); assert(r.snapshot(p.id).res); assert.equal(r.results.at(-1), p.result);
});
t('squadmates follow you down and land beside you', () => {
  const r = new Room({ seed: 9, seats: [{ name: 'me', cls: 'warden', team: 1 }, { name: 'pal', cls: 'piper', team: 1, bot: true }] }), [p, q] = [...r.players.values()]; r.mobs.clear(); r.chests.length = 0; r.wells.push({ id: 8e5, x: p.x, y: p.y, gone: false }); const wx = p.x; p.x += 60; for (let i = 0; i < TICK * 6; i++) { q.x = wx; q.y = p.y; p.hp = p.max; r.tick(); } assert(r.players.has(q.id), 'a bot must not fall in by itself'); p.x = wx;
  for (let i = 0; i < 100; i++) { p.hp = p.max; r.tick(); } assert(r.deep.players.has(p.id)); let near = 999; for (let i = 0; i < TICK * 20 && near > 60; i++) { p.hp = p.max; q.hp = q.max; r.tick(); if (r.deep.players.has(q.id)) near = Math.hypot(p.x - q.x, p.y - q.y); } assert(near < 60, 'distance ' + near);
});
t('deep loot is better, and a tallow walker splits in two', () => {
  const r = new Room({ seed: 4, seats: [], floor: 2 }), top = new Room({ seed: 4, seats: [] }), avg = (w, d) => { let n = 0; for (let i = 0; i < 3000; i++) { const g = w.rollGear(d, 'piper'); if (w === r) assert(g.q >= .25); n += worth({ ...g, sealed: 0 }); } return n / 3000; }; assert(avg(r, 4) > avg(top, 1) * 1.7); assert(avg(r, 5) > avg(top, 3) * 1.1);
  r.mobs.clear(); const m = r.addMob('tallow', r.map.boss.cx * 16, r.map.boss.cy * 16); r.hurt(m, 999, null); assert.equal([...r.mobs.values()].filter(m => m.k === 'droplet').length, 2);
});
t('every deep monster and every boss phase attacks', () => { for (const k of ['tallow', 'droplet', 'moth', 'weeper', 'chandler']) { const r = new Room({ seed: 3, seats: [{ name: 'a', cls: 'warden', team: 1 }], floor: 2 }), p = [...r.players.values()][0]; r.mobs.clear(); r.chests.length = 0; p.x = (r.map.boss.cx - 1) * 16; p.y = r.map.boss.cy * 16; const m = r.addMob(k, p.x + 60, p.y), seen = new Set(); m.t = 0; for (let i = 0; i < 530; i++) { p.hp = p.max; p.safe = 0; const id = r.nid; r.tick(); if (r.nid > id) seen.add(Math.floor(m.t / 130)); } assert(seen.size >= (k === 'chandler' ? 4 : 2), k); } });
t('no attack has a dead zone inside its range', () => { for (const c of CLASS_IDS) for (const w of [null, ...weaponsFor(c)]) for (const d of [20, 30, 40, 50, 60, 70]) {
  const g = solo(c, { gear: [w && { slot: 0, tier: 1, mod: '', w }] }); g.r.chests.length = 0; const b = g.r.map.rooms[12]; g.p.x = (b.cx - 4) * 16; g.p.y = g.f.y = (b.cy + .5) * 16; g.f.x = g.p.x + d; g.f.hp = g.f.max = 9000;
  for (let k = 0; k < 84; k++) { g.f.x = g.p.x + d; g.f.y = g.p.y; g.f.dt = 0; g.go(1, { b: k % 42 === 41 ? 0 : BTN.FIRE }); } g.go(40); assert(g.f.hp < 8985, `${w || c} at ${d}px`); } });
t('weapons are class locked in a raid, and drops favour your class', () => {
  const g = solo('piper'), { r, p } = g; r.drop(p.x, p.y, { k: 'gear', slot: 0, tier: 3, mod: '', w: 'kettle' }); g.go(1); assert.equal(p.gear[0], null); assert.equal(p.bag[0].w, 'kettle'); r.command(p.id, { c: 'equip', i: 0 }); assert.equal(p.gear[0], null); r.command(p.id, { c: 'drop', i: 0 }); assert([...r.items.values()].some(i => i.w === 'kettle'));
  let own = 0, all = 0; for (let i = 0; i < 6000; i++) { const it = makeGear(Math.random, 2, 'piper'); if (it.slot) assert(!it.w); else { all++; own += fits(it, 'piper'); } } assert(Math.abs(own / all - 2 / 3) < .05); assert(Math.abs(all / 6000 - .4) < .04);
});
t('nobody starts in the dark', () => { for (let s = 1; s < 80; s++) { const r = new Room({ seed: s, seats: CLASS_IDS.map((cls, i) => ({ name: cls, cls, team: i + 1 })) }); for (const p of r.players.values()) assert(Math.hypot(p.x - r.zone.x, p.y - r.zone.y) < r.zone.r, 'seed ' + s); } });
t('two mirrors facing each other do not freeze the game', () => { const g = solo('warden', { perks: ['spite'] }); g.f.x = g.p.x + 14; g.f.y = g.p.y; g.f.a = Math.PI; g.p.stance = g.f.stance = 60; g.r.shoot({ id: 1, x: g.p.x + 7, y: g.p.y, team: 9 }, { a: 0, s: 150, l: 60 }); g.go(40); assert(g.r.nid < 1000); });
t('nobody is told about enemies behind walls', () => { const g = solo('cinder'); g.go(1); const s = g.r.snapshot(g.p.id); assert.equal(s.p.length, g.r.sees(g.p, g.f) ? 1 : 0); assert(!g.r.sees(g.p, g.f)); });
t('bad input cannot break movement', () => { const g = solo('cinder'); g.go(5, { mx: NaN, my: 1e9, a: 'x', b: {} }); assert(Number.isFinite(g.p.x + g.p.y)); });
t('every bot raid ends on time', () => { for (let s = 1; s < 12; s++) { const r = new Room({ seed: s, seats: CLASS_IDS.map((cls, i) => ({ name: cls, cls, team: i + 1, bot: true })) }); while (!r.over) { r.tick(); assert(r.k <= 425 * TICK); } assert.equal(r.results.filter(q => q.id < 1e6).length, 6); } });
t('stash: each class keeps its own, and an old save carries over', () => {
  const it = (slot, tier) => ({ slot, tier, mod: '' }), P = loadProfile({ gold: 500, worn: [it(0, 3), null, null, null], stash: Array.from({ length: 20 }, () => it(1, 1)), perks: ['lightfoot'], load: {} }, 'piper');
  assert.equal(P.chars.piper.worn[0].tier, 3); assert.equal(P.chars.piper.stash.length, 20); assert(cap(P.chars.piper) >= 20); assert.equal(P.chars.cinder.stash.length, 2); assert.deepEqual(loadProfile(JSON.parse(JSON.stringify(P)), 'cinder'), P);
  const all = () => P.chars.cinder.stash.length; act(P, 'cinder', 'stash', 0, 'sell'); assert.equal(P.gold, 512); act(P, 'cinder', 'stash', 0, 'melt'); assert.equal(P.scrap, 1); assert.equal(all(), 0); assert.equal(act(P, 'cinder', 'stash', 0, 'sell'), false);
  const c0 = cap(P.chars.cinder); buySpace(P, 'cinder'); assert.equal(cap(P.chars.cinder), c0 + 6); assert.equal(P.gold, 432); P.gold = 0; assert.equal(buySpace(P, 'cinder'), false);
  P.scrap = 5; assert(act(P, 'piper', 'stash', 0, 'improve')); assert.equal(P.chars.piper.stash[0].tier, 2); assert(P.chars.piper.stash[0].mod); assert.equal(P.scrap, 0);
  const g = enter(P, 'piper'); assert.equal(P.chars.piper.worn[0], null); settle(P, 'piper', { out: true, gold: 9, value: 9, worn: g, bagged: [it(2, 2)] }); assert.equal(P.chars.piper.worn[0].tier, 3); assert.equal(P.chars.piper.haul.length, 1);
  enter(P, 'piper'); act(P, 'cinder', 'stash', 0, 'sell'); P.chars.cinder.stash = [{ slot: 0, tier: 1, mod: '', w: 'rattle' }]; assert.equal(act(P, 'cinder', 'stash', 0, 'wear'), false); const was = P.chars.piper.stash.length; P.chars.piper.ups = 4; assert(act(P, 'cinder', 'stash', 0, 'send')); assert.equal(P.chars.piper.stash.length, was + 1); const back = loadProfile(JSON.parse(JSON.stringify(P)), 'piper'); assert.equal(back.chars.piper.worn[0].tier, 3);
});
console.log(n + ' checks passed');
