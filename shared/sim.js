// Authoritative raid simulation. No DOM, no network: the server, the solo page and the balance tool all run this file.
import { CAMP, HEAR, STRIDE, PVP, GUTTER, SQUAD, TICK, DT, TILE, MAP,  BTN, HITBOX, SIGHT, TIER_GOLD, CLASSES, MOBS, MODS, DEEP, WELLS, FLOORS, rulesFor, CLASS_IDS, PERKS, BAG, statsOf, worth, fits, fireOf, makeGear, compare, starred, SEAL, JEWELS, BURN, ROLL, GUARD, HEAVY, REFLECT, RELIC, TREASURE, BOSS_TREASURE, RIVAL_TREASURE, treasure, rivalGear, rivalKit, placeFor, special, ELDER, DAZED, LATE, RESTOCK } from './config.js';
import { makeMap, rng, movePlayer, slide, los, solid, blocked, field, stepBullet, tileAt } from './map.js';
import { botInput } from './bot.js';

const T = s => Math.round(s * TICK), TAU = Math.PI * 2;
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const FLAG = { STANCE: 1, STEALTH: 2, DRINK: 4, DASH: 8, SNARE: 16, SPIRAL: 32, CHARGE: 64, SAFE: 128, DOWN: 256, BURN: 512, GLINT: 1024, ROLL: 2048, GUARD: 4096, EDGE: 8192, WIND: 16384 };

// A sealed piece gives nothing away, not even over the network
const veil = i => i?.sealed ? { slot: i.slot, tier: i.tier, sealed: 1 } : i;
const has = (p, id) => p.perks?.includes(id) || p.jw?.includes(id); // a passive, or jewelry being worn

// What ordinary loot can be, by how deep it lies: chance of Bare, Tempered, Fine, Hallowed, Relic. Depth 3 and 5 are boss rooms, 4 is the Deep
const LOOT = [[.5, .4, .1, 0, 0], [.28, .44, .22, .055, .005], [.08, .38, .34, .155, .045], [0, 0, .28, .4, .32], [0, .18, .41, .28, .13], [0, 0, .08, .42, .5]];

export class Room {
  constructor({ seed = 1, seats, floor = 1, top = null, size = 0, late = false }) {
    this.late = late ? 0 : 1e9;
    const count = {}; for (const s of seats) count[s.team] = (count[s.team] || 0) + 1; this.squads = count; this.size = size || Math.min(3, Math.max(1, ...Object.values(count)));
    this.floor = floor; this.rules = rulesFor(floor); this.top = top; this.deep = null; this.wells = [];
    this.seed = seed; this.map = makeMap(seed, floor); this.R = rng(seed ^ 0x5bd1e995);
    this.k = 0; this.nid = floor === 1 ? 1 : 1e6; // ids never clash between floors
    this.over = false;
    this.players = new Map(); this.mobs = new Map(); this.bullets = new Map(); this.items = new Map();
    this.chests = []; this.flues = []; this.zones = []; this.camps = []; this.fields = new Map(); this.todo = []; this.results = top ? top.results : [];
    this.placeWorld(seats);
  }
  rnd(a, b) { return a + this.R() * (b - a); }
  id() { return this.nid++; }

  placeWorld(seats) {
    const { rooms } = this.map, deep = this.floor === 2, ring = deep ? [0, 1, 2, 3, 7, 11, 15, 14, 13, 12, 8, 4] : [0, 1, 2, 3, 4, 9, 14, 19, 24, 23, 22, 21, 20, 15, 10, 5], L = ring.length;
    const teams = [...new Set(seats.map(s => s.team))], off = Math.floor(this.R() * L), used = new Set();
    teams.forEach((tm, n) => {
      const r = rooms[ring[(off + Math.floor(n * L / teams.length)) % L]]; used.add(r);
      seats.filter(s => s.team === tm).forEach((s, i) => this.addPlayer(s, r, i));
    });
    const inner = rooms.filter(r => Math.abs(r.i - (deep ? 1.5 : 2)) <= 1 && Math.abs(r.j - (deep ? 1.5 : 2)) <= 1), c = inner[Math.floor(this.R() * inner.length)];
    this.zone = { x: c.cx * TILE, y: c.cy * TILE, r: 640 }; // starts just big enough to hold every room
    this.zone.r0 = this.zone.r = 24 + Math.max(...rooms.flatMap(r => [r.x, r.x + r.w].flatMap(x => [r.y, r.y + r.h].map(y => Math.hypot(x * TILE - this.zone.x, y * TILE - this.zone.y)))));
    for (const r of rooms) {
      const depth = deep ? (r.boss ? 5 : 4) : r.boss ? 3 : used.has(r) ? 0 : 2 - Math.min(1, Math.max(Math.abs(r.i - 2), Math.abs(r.j - 2)) - 1);
      const n = r.boss ? 3 : deep ? (this.R() < .5 ? 2 : 1) : this.R() < 0.35 ? 2 : 1;
      for (let i = 0; i < n; i++) { const p = this.spot(r, 1); this.chests.push({ id: this.id(), ...p, open: 0, gold: depth >= 2 ? 1 : 0, depth }); }
      if (r.boss) { this.addMob(deep ? 'chandler' : 'sexton', (r.cx + .5) * TILE, (r.cy + .5) * TILE); continue; }
      if (used.has(r)) { const p = this.spot(r, 1); this.addMob(deep ? 'droplet' : 'mite', p.x, p.y); continue; }
      if (deep) { for (const k of [['tallow', 'moth'], ['weeper', 'droplet', 'droplet'], ['tallow', 'tallow'], ['moth', 'moth'], ['weeper', 'moth']][Math.floor(this.R() * 5)]) { const p = this.spot(r, 1); this.addMob(k, p.x, p.y); } continue; }
      this.stock(r, depth);
    }
  }
  stock(r, depth) {
      const kinds = [['mite', 'mite'], ['censer'], ['folio', 'mite'], ['pall'], ['censer', 'mite'], ['folio', 'folio'], ['pall', 'mite']][Math.floor(this.R() * (depth > 1 ? 7 : 4))];
      if (depth > 0 && this.R() < .5) kinds.push('mite');
      const old = this.R() < ELDER.chance; kinds.forEach((k, i) => { const p = this.spot(r, 1); this.addMob(k, p.x, p.y, 0, old && !i ? { elder: 1 } : {}); });
  }
  restock() {
    let n = 0; for (const m of this.mobs.values()) n += m.team === 0; if (n >= RESTOCK.most) return; const here = [...this.players.values()].filter(p => p.alive), x = r => (r.cx + .5) * TILE, y = r => (r.cy + .5) * TILE;
    const r = this.map.rooms.filter(r => !r.boss && Math.hypot(x(r) - this.zone.x, y(r) - this.zone.y) < this.zone.r && here.every(p => Math.hypot(x(r) - p.x, y(r) - p.y) > 300) && ![...this.mobs.values()].some(m => Math.hypot(m.x - x(r), m.y - y(r)) < 90)).sort(() => this.R() - .5)[0]; if (r) this.stock(r, 2 - Math.min(1, Math.max(Math.abs(r.i - 2), Math.abs(r.j - 2)) - 1));
  }
  spot(r, pad = 0) {
    for (let i = 0; i < 40; i++) {
      const x = (r.x + pad + Math.floor(this.R() * (r.w - pad * 2)) + .5) * TILE, y = (r.y + pad + Math.floor(this.R() * (r.h - pad * 2)) + .5) * TILE;
      if (!blocked(this.map, x, y, 7) && !this.chests.some(c => Math.hypot(c.x - x, c.y - y) < 20)) return { x, y };
    }
    return { x: (r.cx + .5) * TILE, y: (r.cy + .5) * TILE };
  }
  addPlayer(s, r, i) {
    const c = CLASSES[s.cls], p = {
      id: this.id(), name: s.name, cls: s.cls, team: s.team, bot: !!s.bot, wire: !s.bot, key: s.key, sq: Math.min(3, this.squads[s.team] || 1), gift: null, sk: s.sk || ['q', 'e'], perks: (s.perks || []).filter(k => Object.hasOwn(PERKS[s.cls], k)).slice(0, 2),
      x: (r.cx + .5) * TILE + (i % 2) * 14, y: (r.cy + .5) * TILE + (i >> 1) * 14, a: 0, dt: 0, dx: 0, dy: 0, sp: c.speed,
      gear: [0, 1, 2, 3, 4, 5, 6].map(i => s.gear?.[i] && fits(s.gear[i], s.cls) ? s.gear[i] : null), bag: [], gold: 0, dr: this.rules.draughts, ck: CAMP.kits, cs: 0, ease: 0, xQ: 1, xE: 1, cF: 0, cQ: 0, cE: 0, hv: 0, rec: 0, cH: 0, poise: 0, lunge: null, stance: 0, stealth: 0, bonus: 0, spiral: 0, snare: 0, ram: null,
      ch: 0, pb: 0, ro: ROLL.charges, rb: 0, rt: 0, evade: 0, edge: 0, cleanCd: 0, gm: GUARD.hold, gb: 0, gw: 0, gT: 0, guard: 0, rl: 0, drink: 0, hold: 0, holdOn: 0, safe: T(3), q: [], bud: 0, ack: 0, down: 0, downMax: 0, downs: 0, relit: 0, downBy: null, kills: 0, dealt: 0, still: 0, combo: 0, nt: 0, march: 0, deep: 0, bt: 0, alive: true, out: { b: [], d: [], e: [] }, known: new Set(), bs: {},
    };
    if (blocked(this.map, p.x, p.y)) { p.x = (r.cx + .5) * TILE; p.y = (r.cy + .5) * TILE; }
    this.refit(p); p.hp = p.max; this.players.set(p.id, p); return p;
  }
  refit(p) { p.st = statsOf(p.gear); p.jw = p.gear.map(i => i?.j).filter(Boolean); p.fire = fireOf(p.cls, p.gear); p.ch = 0; const f = p.max ? p.hp / p.max : 1; p.max = CLASSES[p.cls].hp + p.st.hp; p.hp = f * p.max; } // keeps the same share of health, so swapping plates is not a heal
  addMob(k, x, y, team = 0, o = {}) { const c = MOBS[k], hp = team ? c.hp : Math.round(c.hp * (c.boss ? SQUAD.boss : SQUAD.tough)[this.size] * (o.elder ? ELDER.hp : 1)), m = { id: this.id(), k, x, y, hx: x, hy: y, hp, max: hp, r: c.r, team, t: Math.floor(this.rnd(0, 40)), a: 0, awake: 0, ttl: 0, vx: 0, vy: 0, ...o }; this.mobs.set(m.id, m); return m; }

  // ---- messages -------------------------------------------------------
  emit(x, y, e, all) { const far = e[0] === 'sfx' ? e[6] || HEAR[e[1]] || HEAR.other : e[0] === 'death' ? HEAR.death : 420; for (const p of this.players.values()) if (p.wire && (all || Math.hypot(p.x - x, p.y - y) < far * (e[0] === 'sfx' && has(p, 'moth') ? 1.5 : 1))) p.out.e.push(e); }
  // Bots hear what a person would: roughly where, never exactly, and walls blur it more
  overhear(p, n, far) { for (const q of this.players.values()) if (q.bot && q.alive && q.team !== p.team) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d > far * .85) continue; const rank = n === 'climb' ? 4 : n === 'step' ? 1 : n === 'rummage' || n === 'chest' || n === 'drink' || n === 'crackle' ? 2 : 3, h = q.bs.heard; if (h && h.rank > rank && this.k - h.k < T(4)) continue; if (h && h.rank === rank && this.k - h.k < T(1)) continue; const off = los(this.map, q.x, q.y, p.x, p.y) ? 10 : 20 + d * .12; q.bs.heard = { x: p.x + this.rnd(-off, off), y: p.y + this.rnd(-off, off), k: this.k, rank }; } }
  noise(p, n) { this.overhear(p, n, n === 'step' && has(p, 'moth') ? HEAR.step * 1.6 : HEAR[n] || HEAR.other); this.emit(p.x, p.y, ['sfx', n, r1(p.x), r1(p.y), p.id, p.team, n === 'step' && has(p, 'moth') ? HEAR.step * 1.6 : 0]); }
  fx(x, y, r, c) { this.emit(x, y, ['fx', r1(x), r1(y), r, c]); }
  later(p, s, fn) { this.todo.push({ k: this.k + T(s), p, fn }); } // dropped if they die or leave the floor first
  nearest(team, x, y, r) { let best = null; for (const o of [...this.players.values(), ...this.mobs.values()]) if (o.team !== team && o.k !== 'bone' && (o.k || (o.alive && !o.down && !o.safe && !o.stealth))) { const d = Math.hypot(o.x - x, o.y - y); if (d < r && los(this.map, x, y, o.x, o.y)) { r = d; best = o; } } return best; }
  shoot(o, b) {
    const n = { id: this.id(), x: o.x, y: o.y, a: 0, s: 100, l: 30, age: 0, c: 0, w: 0, f: 0, n: 0, r: 3, o: o.id, tm: o.team, d: 5, k: 'shard', px: o.x, py: o.y, ...b };
    this.bullets.set(n.id, n);
    const wire = [n.id, r2(n.x), r2(n.y), +n.a.toFixed(4), r1(n.s), n.l, n.c, n.w, n.f, n.n, n.r, n.tm, n.k, this.k];
    for (const p of this.players.values()) if (p.wire && p.alive && Math.hypot(p.x - n.x, p.y - n.y) < 560) { p.out.b.push(wire); p.known.add(n.id); }
    return n;
  }
  kill(b) { if (!this.bullets.delete(b.id)) return; for (const p of this.players.values()) if (p.known.delete(b.id)) p.out.d.push(b.id); }
  burst(b, hit) {
    const own = this.players.get(b.o);
    if (b.bloom) { const x = b.x - Math.cos(b.a) * 3, y = b.y - Math.sin(b.a) * 3; for (let i = 0; i < b.bloom; i++) this.shoot({ x, y, id: b.o, team: b.tm }, { a: b.a + (i + .5) * TAU / b.bloom, s: 190, l: T(.45), r: 3, d: 8 * (b.mul || 1), k: 'thorn', spare: hit?.id }); this.fx(x, y, 12, JEWELS.bloom.color); }
    if (b.k !== 'ember' || b.pop === 0) return;
    const c = CLASSES.cinder.fire, n = (b.pop ?? c.burst) + (b.wild ? 5 : 0), off = this.rnd(0, TAU), mul = b.mul || 1;
    // step back so sparks are not born inside the wall the ember hit
    const x = b.x - Math.cos(b.a) * 3, y = b.y - Math.sin(b.a) * 3;
    for (let i = 0; i < n; i++) this.shoot({ x, y, id: b.o, team: b.tm }, { a: off + i * TAU / n, s: 105, l: T(0.5), r: 2.5, d: c.burstDmg * mul, k: 'spark' });
    this.emit(x, y, ['boom', r1(x), r1(y)]);
    if (own && has(own, 'implode')) this.later(own, .3, () => { const m = Math.min(9, n + 2); for (let i = 0; i < m; i++) { const t = off + i * TAU / m, u = x + Math.cos(t) * 46, v = y + Math.sin(t) * 46; if (los(this.map, x, y, u, v)) this.shoot({ x: u, y: v, id: b.o, team: b.tm }, { a: t + Math.PI, s: 115, l: T(.42), r: 2.5, d: c.burstDmg * mul, k: 'spark' }); } });
  }
  field(x, y) {
    const i = Math.floor(x / TILE), j = Math.floor(y / TILE), key = j * MAP + i;
    let f = this.fields.get(key); if (!f) { f = field(this.map, i, j); this.fields.set(key, f); if (this.fields.size > 150) this.fields.delete(this.fields.keys().next().value); }
    return f;
  }

  // ---- damage ---------------------------------------------------------
  // A dodge or block timed just right
  clean(p) { if (p.evade < T(ROLL.safe - ROLL.clean) || p.cleanCd) return; p.cleanCd = T(ROLL.reward); p.ro = Math.min(ROLL.charges, p.ro + 1); p.edge = T(2.5); this.fx(p.x, p.y, 22, '#ffffff'); this.emit(p.x, p.y, ['sfx', 'clean', r1(p.x), r1(p.y)]); p.out.e.push(['clean', 'Clean roll']); }
  guards(p, x, y) { return p.guard && Math.abs(angDiff(Math.atan2(y - p.y, x - p.x), p.a)) < GUARD.arc; }
  block(p, d, by, smash) {
    const s = { x: p.x + Math.cos(p.a) * 10, y: p.y + Math.sin(p.a) * 10 }; p.gw = T(GUARD.wait); p.lastHit = this.k;
    if (p.gT <= T(GUARD.parry) && !p.cleanCd) {
      p.cleanCd = T(1.5); p.edge = T(2.5); this.fx(s.x, s.y, 26, '#ffffff'); this.emit(p.x, p.y, ['sfx', 'clean', r1(p.x), r1(p.y)]); p.out.e.push(['clean', 'Perfect block']);
      if (by && Math.hypot(by.x - p.x, by.y - p.y) < GUARD.reach) { if (by.k) { if (!MOBS[by.k]?.boss) { by.w = null; by.leap = 0; by.daze = T(GUARD.stun); } } else if (by.alive) { by.snare = Math.max(by.snare, T(GUARD.stun)); by.cF = Math.max(by.cF, T(.5)); } } return;
    }
    if (smash) p.gm = 0; p.gm -= d; this.emit(p.x, p.y, ['sfx', 'ping', r1(p.x), r1(p.y)]);
    if (p.gm <= 0) { p.gm = 0; p.guard = 0; p.gb = T(GUARD.broken); p.snare = Math.max(p.snare, T(.7)); this.fx(p.x, p.y, 30, '#ff5a3a'); this.emit(p.x, p.y, ['sfx', 'shatter', r1(p.x), r1(p.y)]); p.out.e.push(['clean', 'Guard broken']); }
  }
  hurt(v, d, by, why, b) {
    if (!v.k && by && b?.k !== 'burn' && !v.down) { if (v.evade > 0) return this.clean(v); if (!b && this.guards(v, by.x, by.y)) return this.block(v, d * (by.team ? PVP : 1), by); }
    // passives that change a hit
    const mine = by && !by.k && by.perks && by.team !== v.team;
    if (mine && b?.k === 'needle' && has(by, 'backstab') && Math.abs(angDiff(Math.atan2(v.y - by.y, v.x - by.x), v.a)) < 1.1) d *= 1.6;
    if (by && v.still > 12 && has(v, 'rooted')) d *= .65;
    const burning = b?.k === 'burn';
    if (mine && b && !burning && v.k !== 'bone' && !v.safe) {
      if (v.snare > 0 || v.slow > 0) if (has(by, 'quarry') && b.k === 'thorn') d *= 1.4;
      let hot = (b.burn || 0) + (has(by, 'contagion') && /ember|spark|ash/.test(b.k) ? BURN.fever : 0) + (has(by, 'kindle') ? BURN.share : 0); if (hot) { v.heat = Math.min(60, (v.heat || 0) + d * hot); v.burn = T(BURN.time); v.burnBy = by; }
      if (has(by, 'kindle')) d *= .75;
      this.onHit(by, v, b);
    }
    if (v.k) { // monster
      if (v.daze) d *= DAZED;
      v.hp -= d; v.awake = T(6); this.emit(v.x, v.y, ['hit', r1(v.x), r1(v.y), Math.round(d), by?.id || 0]);
      if (by && !by.k) v.foe = by.id;
      if (v.hp <= 0 && this.mobs.delete(v.id)) {
        this.emit(v.x, v.y, ['pop', r1(v.x), r1(v.y), v.k]);
        if (v.k === 'tallow' && !v.team) for (const o of [-1, 1]) { const q = this.nearFloor(v.x + o * 9, v.y); this.addMob('droplet', q.x, q.y, 0, { awake: T(6) }); }
        if (v.k === 'double') this.popDouble(v); this.flare(v);
        if (v.team === 0) { this.dropMob(v, by?.perks ? by : null); if (mine) this.onKill(by, v); }
      }
      return;
    }
    if (!v.alive || v.safe > 0) return;
    if (by && by.team) d *= PVP;
    if (v.down) { // finishing someone off burns their time down
      v.down -= d * GUTTER.burn * TICK; v.relit = 0; v.lastHit = this.k; if (by?.team) v.downBy = { by, why }; this.emit(v.x, v.y, ['hit', r1(v.x), r1(v.y), Math.max(1, Math.round(d)), by?.id || 0, v.id]);
      if (v.down <= 0) this.die(v, v.downBy.by, v.downBy.why); return;
    }
    const dark = !by && why === 'the Gutter'; // the dark hurts, but it never breaks your grip on a flue, well or chest
    v.hp -= d; if (!burning) { if (!dark) v.hold = 0; v.lastHit = this.k; if (v.drink) v.drink = 0; if (v.hv && !dark && (v.poise += d) >= HEAVY.poise) { v.hv = 0; v.cH = T(1); v.out.e.push(['clean', 'Interrupted']); this.fx(v.x, v.y, 14, '#ff5a3a'); } }
    if (by?.st?.leech && by.alive && !by.down) by.hp = Math.min(by.max, by.hp + d * by.st.leech);
    if (by && by.team !== v.team) by.dealt = (by.dealt || 0) + d;
    this.emit(v.x, v.y, ['hit', r1(v.x), r1(v.y), Math.max(1, Math.round(d)), by?.id || 0, v.id]);
    if (v.hp <= 0 && has(v, 'lastlight')) { v.hp = 1; v.safe = T(1.5); v.burn = v.heat = 0; const i = v.gear.findIndex(g => g?.j === 'lastlight'); v.gear[i] = null; this.refit(v); v.hp = 1; this.fx(v.x, v.y, 44, JEWELS.lastlight.color); this.emit(v.x, v.y, ['sfx', 'shatter', r1(v.x), r1(v.y)]); v.out.e.push(['say', 'Last Light shattered. Run']); return; }
    if (v.hp <= 0) this.flare(v);
    if (v.hp <= 0) return this.mates(v).length && v.downs < GUTTER.time.length ? this.gutter(v, by, why) : this.die(v, by, why);
    if (by && has(v, 'bramble') && this.k >= (v.burrs || 0)) { v.burrs = this.k + T(1.2); for (let i = 0; i < 8; i++) this.shoot(v, { a: i * TAU / 8 + .2, s: 180, l: T(.6), r: 3, d: 7 * v.st.dmg, k: 'thorn' }); }
  }
  ready(p, sk, t) { const i = p.sk.indexOf(sk); if (i >= 0) { const k = i ? 'cE' : 'cQ'; p[k] = Math.max(0, p[k] - t); } }
  heal(p, n) { if (p.alive && !p.down) p.hp = Math.min(p.max, p.hp + n); }
  onHit(p, v, b) {
    if (b.heavy) { p.rec = 0; if (v.k && !MOBS[v.k]?.boss) { v.w = null; v.leap = 0; v.daze = Math.max(v.daze || 0, T(HEAVY.stagger)); } if (b.pin) { if (v.k) v.slow = T(b.pin); else v.snare = Math.max(v.snare, T(b.pin)); } }
    if (has(p, 'kindling') && /ember|spark|ash/.test(b.k)) for (const k of ['cQ', 'cE']) p[k] = Math.max(0, p[k] - T(b.k === 'ember' ? .5 * Math.min(1, p.fire.cd / .55) : .2));
    if (b.k === 'needle' && has(p, 'numbing')) { if (v.k) v.slow = T(.7); else v.snare = Math.max(v.snare, T(.35)); }
    if (b.k === 'needle' && has(p, 'restless') && b.atk !== p.lastAtk && (p.lastAtk = b.atk, ++p.combo >= 6)) { p.combo = 0; this.ready(p, 'e', 9999); }
    if (b.push && !MOBS[v.k]?.boss) { const t = Math.atan2(v.y - p.y, v.x - p.x); if (v.k) slide(this.map, v, Math.cos(t) * 20, Math.sin(t) * 20, 5); else { v.dx = Math.cos(t) * b.push; v.dy = Math.sin(t) * b.push; v.dt = T(.14); v.ram = null; v.ch = 0; } }
    if (b.skull && has(p, 'marrow')) this.heal(p, 2);
    if (b.k === 'thorn' && has(p, 'quarry')) { const t = b.full ? 1.1 : .35; if (v.k) v.slow = Math.max(v.slow || 0, T(t)); else v.snare = Math.max(v.snare, T(t)); }
    if (b.full && has(p, 'gale')) this.ready(p, 'e', T(4) * Math.min(1, p.fire.cd + (p.fire.charge || 0)));
  }
  // Burning: what is left is paid out evenly, three times a second
  scorch(v) {
    if (!v.burn) return; v.burn--; if (v.burn % 10) return; const n = v.burn / 10 + 1, d = v.heat / n; v.heat -= d;
    if (d > .05) this.hurt(v, d, v.burnBy, 'the flames', { k: 'burn' });
  }
  flare(v) { // Fever Locket: the dying pass it on
    const by = v.burnBy; if (!v.burn || !by || !has(by, 'contagion')) return; v.burn = 0; this.emit(v.x, v.y, ['boom', r1(v.x), r1(v.y)]); this.fx(v.x, v.y, 40, JEWELS.contagion.color);
    for (let i = 0; i < 12; i++) this.shoot({ x: v.x, y: v.y, id: by.id, team: by.team }, { a: i * TAU / 12, s: 130, l: T(.6), r: 3, d: 9 * by.st.dmg, k: 'ember', pop: 0, spare: v.id });
  }
  popDouble(m) { for (let i = 0; i < 12; i++) this.shoot({ x: m.x, y: m.y, id: m.own, team: m.team }, { a: i * TAU / 12, s: 230, l: T(.45), r: 2.5, d: 8 * (m.mul || 1), k: 'needle' }); this.fx(m.x, m.y, 22, JEWELS.twin.color); }
  minions(p, f) { return [...this.mobs.values()].filter(m => m.own === p.id && f(m)); }
  raise(p, ttl, o = {}) { const t = this.R() * TAU, s = this.nearFloor(p.x + Math.cos(t) * 18, p.y + Math.sin(t) * 18); return this.addMob('skull', s.x, s.y, p.team, { ttl, own: p.id, mul: p.st.dmg, ring: t, ...o }); }
  onKill(p, v) {
    if (p.alive && v) {
      if (has(p, 'hunger')) { for (const k of ['cQ', 'cE']) p[k] = v.k ? Math.max(0, p[k] - T(3)) : 0; if (!v.k) this.fx(p.x, p.y, 26, JEWELS.hunger.color); }
      if (has(p, 'exhume') && this.minions(p, m => m.dug).length < 6) { this.raise(p, T(12), { dug: 1 }); this.fx(v.x, v.y, 16, JEWELS.exhume.color); }
      if (has(p, 'grave') && v.k && !MOBS[v.k].boss && this.minions(p, m => m.risen).length < 3) { this.addMob(v.k, v.x, v.y, p.team, { ttl: T(10), own: p.id, risen: 1 }); this.fx(v.x, v.y, 16, JEWELS.grave.color); }
    }
    if (p.alive && has(p, 'gloaming')) { p.stealth = Math.max(p.stealth, T(2)); p.deep = T(2); p.bonus = Math.max(p.bonus, 2); } }
  drawTime(p) { const f = p.fire; return f.charge ? T(f.charge * (has(p, 'snapshot') ? .55 : 1)) : 24; }
  // ---- guttering: down but not out ------------------------------------
  mates(p) { return [...this.players.values()].filter(q => q !== p && q.alive && !q.down && q.team === p.team); }
  gutter(p, by, why) {
    p.down = p.downMax = T(GUTTER.time[p.downs++]); p.downBy = { by, why }; p.hp = 0;
    Object.assign(p, { hv: 0, rec: 0, cH: 0, poise: 0, lunge: null, relit: 0, dt: 0, stance: 0, stealth: 0, deep: 0, spiral: 0, snare: 0, march: 0, bonus: 0, ch: 0, drink: 0, hold: 0, holdOn: 0, ram: null, burn: 0, heat: 0, echo: null, drag: null });
    this.emit(0, 0, ['feed', p.name, '', p.cls, 'gutter'], true); this.emit(p.x, p.y, ['gutter', r1(p.x), r1(p.y), p.id, p.team]);
    const b = by && this.players.get(by.own || by.id); if (b && b.team !== p.team) this.onKill(b, p);
  }
  smoulder(p) { // one tick of guttering
    const near = this.mates(p); if (!near.length) return this.die(p, p.downBy.by, p.downBy.why); // nobody left to save you
    const help = near.find(q => Math.hypot(q.x - p.x, q.y - p.y) < GUTTER.reach && this.k - (q.lastHit ?? -999) > 8);
    if (!help) { p.relit = 0; if (--p.down <= 0) this.die(p, p.downBy.by, p.downBy.why); return; } // the flame holds while someone tends it
    if (p.relit % 14 === 6) this.noise(help, 'tend');
    if (++p.relit >= T(GUTTER.hold)) { p.down = p.relit = 0; p.hp = p.max * GUTTER.back; p.safe = T(GUTTER.safe); this.emit(0, 0, ['feed', help.name, p.name, help.cls, 'relit'], true); this.emit(p.x, p.y, ['relit', r1(p.x), r1(p.y)]); }
  }
  die(p, by, why) {
    p.down = 0;
    p.alive = false; p.hp = 0;
    const boss = by && this.players.get(by.own || by.id);
    if (boss && boss !== p) { boss.kills++; this.onKill(boss, p); }
    const name = boss ? boss.name : by?.k ? MOBS[by.k].name : why || 'the Gutter';
    this.emit(0, 0, ['feed', name, p.name, boss ? boss.cls : '', p.cls], true);
    this.overhear(p, 'death', HEAR.death); this.emit(p.x, p.y, ['death', r1(p.x), r1(p.y), p.cls]);
    const put = o => this.drop(p.x + this.rnd(-14, 14), p.y + this.rnd(-14, 14), o);
    for (const i of [...p.gear, ...p.bag]) if (i) put({ k: 'gear', ...i });
    if (p.gold) put({ k: 'gold', v: p.gold }); else put({ k: 'gold', v: 5 });
    for (let i = 0; i < p.dr; i++) put({ k: 'draught' });
    for (let i = 0; i < p.ck; i++) put({ k: 'kit' });
    this.finish(p, { out: false, by: name, boss });
  }
  finish(p, r) {
    this.release(p);
    const items = [...p.gear, ...p.bag].filter(Boolean), value = r.out ? p.gold + items.reduce((s, i) => s + worth(i), 0) : 0;
    const res = { id: p.id, name: p.name, cls: p.cls, team: p.team, bot: p.bot, out: r.out, by: r.by, byCls: r.boss?.cls, value, gold: r.out ? p.gold : 0, loot: r.out ? items : [], worn: r.out ? [...p.gear] : [], bagged: r.out ? [...p.bag] : [], lost: r.out ? 0 : p.gold, lostItems: r.out ? 0 : items.length, kills: p.kills, dealt: Math.round(p.dealt), time: Math.round((this.k + (p.t0 || 0)) / TICK), floor: this.floor };
    this.results.push(res); p.result = res; p.alive = false;
  }
  drop(x, y, o) { if (blocked(this.map, x, y, 4)) { const c = this.nearFloor(x, y); x = c.x; y = c.y; } if (o.k === 'gear') { // gear never lands on other gear, so every piece can be seen and stepped on by itself
      const near = [...this.items.values()].filter(i => i.k === 'gear' && (!i.own || !o.own || i.own === o.own) && Math.hypot(i.x - x, i.y - y) < 90), free = (u, v) => near.every(i => Math.hypot(i.x - u, i.y - v) >= 17); let hit = free(x, y);
      for (let r = 9; r < 80 && !hit; r += 9) for (let n = Math.ceil(r / 2.5), j = 0, t = r; j < n && !hit; j++) { const u = x + Math.cos(t + j * TAU / n) * r, v = y + Math.sin(t + j * TAU / n) * r; if (free(u, v) && !blocked(this.map, u, v, 4) && los(this.map, x, y, u, v)) { hit = true; x = u; y = v; break; } }
    }
    const i = { id: this.id(), x, y, ...o }; this.items.set(i.id, i); return i; }
  nearFloor(x, y) { for (let r = 4; r < 40; r += 4) for (let a = 0; a < TAU; a += .6) { const nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r; if (!blocked(this.map, nx, ny, 4)) return { x: nx, y: ny }; } return { x, y }; }
  rollGear(depth, cls) { const t = treasure(() => this.R(), cls, TREASURE[depth]); if (t) return { k: 'gear', ...t }; let r = this.R(), tier = LOOT[depth].findIndex(v => (r -= v) < 0); return this.gear(tier < 0 ? 1 : tier, cls); }
  gear(tier, cls, slot, sealed = tier >= 3 && this.R() < (this.rules.seal ?? SEAL.chance)) { return { k: 'gear', ...makeGear(() => this.R(), tier, cls, slot, sealed, this.rules.low) }; }
  // ---- who gets what ---------------------------------------------------
  // Solo: loot lands on the floor for anyone. Squads: every member nearby gets their own, and only they can see it.
  sharers(p, x, y) { return [...this.players.values()].filter(q => q === p || (q.alive && q.team === p.team && Math.hypot(q.x - x, q.y - y) < SQUAD.range)); }
  pay(q, v) { v = Math.max(1, Math.round(v * q.st.gold)); q.gold += v; q.out.e.push(['get', `+${v} gold`, 0]); }
  spoils(p, x, y, spread, gold, roll) { // roll(q) -> that person's items
    const at = () => [x + this.rnd(-spread, spread), y + this.rnd(-spread * .4, spread)];
    if (!p || p.sq === 1) { this.drop(...at(), { k: 'gold', v: Math.round(gold) }); for (const i of roll(p, 1)) this.drop(...at(), i); return; }
    const cut = SQUAD.share(p.sq); for (const q of this.sharers(p, x, y)) { this.pay(q, gold * cut); for (const i of roll(q, cut)) this.drop(...at(), { ...i, own: q.id }); }
  }
  dropMob(m, p) {
    const c = MOBS[m.k], deep = this.floor === 2;
    this.spoils(p, m.x, m.y, c.boss ? 24 : 10, c.gold * (m.elder ? ELDER.gold : 1) * this.rnd(.7, 1.4), (q, cut) => {
      if (c.boss) { const n = deep ? 4 : 3, shut = deep ? 2 : 1, list = []; for (let i = 0; i < n; i++) if (i === 0 || this.R() < (n * cut - 1) / (n - 1)) list.push(this.gear(i && this.R() < .5 ? 3 : RELIC, q?.cls, i === 1 ? 0 : undefined, i < shut)); if (this.R() < BOSS_TREASURE[deep ? 1 : 0] * cut) { const [a, b, d] = TREASURE[deep ? 5 : 3], s = a + b + d; list.push({ k: 'gear', ...treasure(() => this.R(), q?.cls, [a / s, b / s, 1]) }); } return list; }
      if (m.elder) return [this.R() < .15 ? this.rollGear(3, q?.cls) : this.gear(this.R() < .1 ? RELIC : this.R() < .4 ? 3 : 2, q?.cls), ...(this.R() < .5 ? [{ k: 'draught' }] : [])];
      if (m.k !== 'droplet' && this.R() < (deep ? .22 : .14) * cut) return [this.rollGear(deep ? 4 : 1, q?.cls)];
      return this.R() < .12 * cut ? [{ k: 'draught' }] : [];
    });
    if (c.boss) this.emit(0, 0, ['say', `${c.name} has fallen`], true);
  }
  // May this player take this item? Bots on a person's squad leave anything that person could use.
  wants(p, i) {
    if (i.own && i.own !== p.id) return false; if (p.bot && p.person && i.k === 'gear' && p.bag.length >= BAG) return false; if (!p.bot || i.own === p.id) return true;
    const you = [...this.players.values()].find(q => q.alive && !q.bot && q.team === p.team); if (!you) return true;
    if (i.k === 'draught') return p.dr < 1; if (i.k === 'kit') return p.ck < 1; if (i.k === 'gold') return true; if (i.sealed || i.j) return false;
    return compare(p.cls, p.gear, i).verdict === 'up' && (i.from === you.id || !this.suits(you, i));
  }
  suits(q, i) { const v = compare(q.cls, q.gear, i).verdict; return v === 'up' || (v === 'mix' && !!i.w && i.tier > (q.gear[0]?.tier || 0)); }
  // Bots hand over what suits you: it lands beside you, for you alone
  hand(p) {
    const you = p.gift && this.players.get(p.gift.to), at = p.gift ? p.bag.indexOf(p.gift.it) : -1; if (at < 0 || !you?.alive) { p.gift = null; return; }
    if (you.down || Math.hypot(you.x - p.x, you.y - p.y) > 70 || !los(this.map, p.x, p.y, you.x, you.y)) return;
    const it = p.bag.splice(at, 1)[0], t = Math.atan2(p.y - you.y, p.x - you.x); p.gift = null; this.drop(you.x + Math.cos(t) * 20, you.y + Math.sin(t) * 20, { ...it, k: 'gear', own: you.id }); you.out.e.push(['gift', p.name, veil(it)]);
  }
  release(p) { for (const i of this.items.values()) if (i.own === p.id) delete i.own; } // gone: what they left is anyone's

  // ---- players --------------------------------------------------------
  input(id, inp) {
    if (!this.players.has(id)) return this.deep?.input(id, inp);
    const p = this.players.get(id); if (!p || !p.alive) return;
    const n = v => Number.isFinite(v) ? v : 0;
    if (p.q.length < 12) p.q.push({ s: n(inp.s) | 0, mx: Math.max(-1, Math.min(1, n(inp.mx))), my: Math.max(-1, Math.min(1, n(inp.my))), a: n(inp.a), b: n(inp.b) | 0 });
  }
  speedOf(p) {
    if (p.down) return GUTTER.crawl;
    let v = CLASSES[p.cls].speed * p.st.spd;
    if (p.stealth) v *= CLASSES.snuffer.q.speed; if (p.snare) v *= .45; if (p.drink) v *= .5; if (p.ch) v *= .62; if (p.hv) v *= HEAVY.slow; if (p.rec) v *= .5; if (p.stance) v *= .7; if (p.march) v *= 1.15;
    return Math.round(v * 100) / 100;
  }
  act(p, inp) {
    const c = CLASSES[p.cls], a = p.a = inp.a, mul = p.st.dmg * (has(p, 'magpie') ? 1 + Math.min(.35, p.gold / 800) : 1);
    const was = p.pb, hit = b => (inp.b & b) && !(was & b); p.pb = inp.b;
    p.mv = Math.hypot(inp.mx, inp.my) > .1; p.still = p.mv || p.dt > 0 ? 0 : p.still + 1;
    if (inp.b & (BTN.FIRE | BTN.Q | BTN.E) && p.safe > 1) p.safe = 1;
    const ox = p.x, oy = p.y, spare = p.ro, block = p.cls === 'warden'; if (p.down || block || p.rec) p.ro = 0; p.fr = p.fire.charge || p.drink || p.stance || p.hv || p.rec ? 0 : 1;
    p.gd = block && !p.down && !p.gb && !p.rec && p.gm > 0 && p.dt <= 0 ? 1 : 0; const up = p.gd && inp.b & BTN.DODGE; if (up && !p.guard) { p.gT = 0; p.gm = Math.max(1, p.gm - GUARD.raise); } p.guard = up ? 1 : 0; if (up) { p.gT++; p.ch = p.drink = p.hv = 0; p.gm = Math.max(.5, p.gm - GUARD.drain / TICK); }
    movePlayer(this.map, p, inp); if (p.down || block || p.rec) p.ro = spare;
    if (p.rolled) { p.rolled = 0; p.evade = T(ROLL.safe); p.rl = T(ROLL.time); p.drink = p.hold = p.hv = 0; if (p.snare) { p.dx *= .6; p.dy *= .6; } this.noise(p, 'roll'); }
    if (p.mv && !p.down && !p.stealth && !(inp.b & BTN.FOCUS) && p.dt <= 0) { p.pace = (p.pace || 0) + Math.hypot(p.x - ox, p.y - oy); if (p.pace > STRIDE) { p.pace = 0; this.noise(p, 'step'); } }
    if (has(p, 'trail') && p.mv && !p.down) { p.ash = (p.ash || 0) + Math.hypot(p.x - ox, p.y - oy); if (p.ash > 15) { p.ash = 0; this.shoot({ x: ox, y: oy + 4, id: p.id, team: p.team }, { s: 0, l: T(2.6), r: 4.5, d: 8 * mul, k: 'coal' }); } }
    if (has(p, 'hush')) { p.calm = p.mv || p.dt > 0 || p.hold || p.ch || p.hv || inp.b & (BTN.FIRE | BTN.Q | BTN.E) ? 0 : (p.calm || 0) + 1; if (p.calm > T(1) && !p.down) p.stealth = Math.max(p.stealth, 3); }
    p.ease = p.still && !p.down && !(inp.b & (BTN.FIRE | BTN.Q | BTN.E | BTN.HEAVY | BTN.DODGE)) ? p.ease + 1 : 0;
    this.kindle(p, inp.b & BTN.CAMP, hit(BTN.CAMP));
    if (p.dt > 0 || p.down) return;
    if (hit(BTN.DRINK) && !p.guard && !p.hv && p.dr > 0 && !p.drink && p.hp < p.max) { p.drink = T(this.rules.draughtTime); p.dr--; this.noise(p, 'drink'); }
    const tip = { x: p.x, y: p.y, id: p.id, team: p.team };
    const snd = n => this.noise(p, n);
    const reveal = () => { if (p.stealth && !p.deep) p.stealth = 1; };
    // primary
    const full = T(HEAVY.wind);
    if (inp.b & BTN.HEAVY && !p.cH && !p.rec && !p.drink && !p.stance && !p.guard) { if (!p.hv) { p.poise = 0; this.noise(p, 'wind'); } p.hv = Math.min(full, p.hv + 1); p.ch = 0; }
    else if (p.hv) { const go = p.hv >= full; p.hv = 0; if (go) { this.heavy(p, mul); reveal(); } else p.cF = Math.max(p.cF, 3); }
    if (!p.drink && !p.stance && !p.guard && !p.hv && !p.rec) {
      const f = p.fire;
      if (f.charge) {
        if (inp.b & BTN.FIRE && !p.cF) { p.ch = p.prime ? this.drawTime(p) : Math.min(p.ch + 1, this.drawTime(p)); p.prime = 0; }
        else if (p.ch) { const q = p.ch / this.drawTime(p); p.ch = 0; p.cF = T(f.cd); this.attack(p, f, tip, mul, q); snd(q > .9 ? 'loose' : 'pluck'); }
      } else if (inp.b & BTN.FIRE && !p.cF) {
        p.cF = Math.max(2, T(f.cd * (p.hp < p.max / 2 && has(p, 'lowburn') ? .6 : 1) * (has(p, 'snapshot') ? .62 : 1))); this.attack(p, f, tip, mul, 1);
        snd({ warden: 'toll', cinder: 'ember', fletcher: 'loose', snuffer: 'needle', lampwright: 'glass', piper: 'note' }[p.cls]); reveal();
      }
    }
    if (p.spiral) { const q = CLASSES.cinder.q; if (p.spiral % 2 === 0) for (let i = 0; i < q.arms; i++) this.shoot(tip, { a: p.spiral * .13 + i * TAU / q.arms, s: q.speed, l: T(q.life), r: 3, d: q.dmg * mul, k: 'ash' }); }
    for (const [btn, i, cd, mx] of [[BTN.Q, 0, 'cQ', 'xQ'], [BTN.E, 1, 'cE', 'xE']]) if (hit(btn) && !p[cd] && !p.rec) {
      p.hv = 0;      p[cd] = p[mx] = T(c[p.sk[i]].cd * p.st.cool * (has(p, 'tithe') ? .55 : 1)); if (has(p, 'tithe')) p.hp = Math.max(1, p.hp - 5); p.drink = 0; p.ch = 0; this.cast(p, inp, p.sk[i], tip, mul, snd);
      if (has(p, 'flint')) for (let n = 0; n < 12; n++) this.shoot({ ...tip, x: p.x, y: p.y }, { a: a + n * TAU / 12, s: 150, l: T(.5), r: 2.5, d: 7 * mul, k: 'spark' });
      if (p.sk[i] !== 'q' || p.cls !== 'snuffer') reveal();
    }
  }
  heavy(p, mul) {
    const h = HEAVY[p.cls]; let d = h.dmg * mul; if (p.edge) { p.edge = 0; d *= ROLL.edge; } if (p.bonus) { p.bonus = 0; d *= CLASSES.snuffer.q.bonus; } p.nt++;
    p.cH = T(HEAVY.cd); p.rec = T(HEAVY.rest + (h.dash || 0)); this.noise(p, 'heavy');
    const atk = p.nt, strike = () => {
      const tip = { x: p.x, y: p.y, id: p.id, team: p.team }, n = h.n || 1, k = h.k || { warden: 'shard', fletcher: 'thorn', snuffer: 'needle', lampwright: 'glass', piper: 'note' }[p.cls];
      for (let i = 0; i < n; i++) this.shoot(tip, { a: p.a + (n > 1 ? (i / (n - 1) - .5) * h.spread : 0), s: h.speed, l: T(h.life), r: h.r, d, mul, atk, n: h.bounce || 0, push: h.push || 0, pin: h.pin, pop: h.burst, pierce: h.pierce ? new Set() : null, k, heavy: 1 });
      if (h.skulls) for (const m of this.minions(p, m => m.k === 'skull')) this.shoot({ x: m.x, y: m.y, id: p.id, team: p.team }, { a: Math.atan2(p.y + Math.sin(p.a) * 80 - m.y, p.x + Math.cos(p.a) * 80 - m.x), s: 235, l: T(.85), r: 4, d: h.skulls * mul, k: 'note', skull: 1 });
    };
    if (h.dash) { p.dt = T(h.dash); p.dx = Math.cos(p.a) * 330; p.dy = Math.sin(p.a) * 330; p.lunge = strike; } else strike();
  }
  // Every basic attack in the game, with or without a weapon. q = how far a bow was drawn, 0..1
  attack(p, f, tip, mul, q) {
    const a = p.a, pick = (v, t) => Array.isArray(v) ? v[0] + (v[1] - v[0]) * t : v; p.nt++;
    let d = pick(f.dmg, q * q) * mul; const peal = has(p, 'fullpeal') && p.nt % 3 === 0, n = peal ? Math.max(20, f.n) : f.n || 1, ring = peal || f.ring;
    if (p.cls === 'fletcher') d *= (has(p, 'snapshot') ? .75 : 1) * (p.still > 10 && has(p, 'stillhunt') ? 1.35 : 1);
    if (has(p, 'wildfire') && f.burst !== 0) d *= .7;
    if (p.prime && !f.charge) { p.prime = 0; d *= 1.6; }
    const full = q === 1 && (!!f.charge || p.nt % Math.max(1, Math.round(.9 / f.cd)) === 0), log = []; // weapons without a draw get a full one about once a second
    if (p.edge) { p.edge = 0; d *= ROLL.edge; }
    if (p.bonus) { p.bonus--; d *= CLASSES.snuffer.q.bonus; }
    const shot = { s: pick(f.speed, q), l: T(f.life), r: f.r, d, mul, atk: p.nt, n: f.bounce || 0, push: f.push || 0, pop: f.burst, wild: has(p, 'wildfire') && f.burst !== 0, burn: f.burn, sun: f.sun, full: p.cls === 'fletcher' && full, back: p.cls === 'snuffer' && has(p, 'boomer'), bloom: full && has(p, 'bloom') ? Math.ceil(8 / (f.n || 1)) : 0, k: { warden: 'shard', cinder: 'ember', fletcher: 'thorn', snuffer: 'needle', lampwright: 'glass', piper: 'note' }[p.cls] };
    if (p.cls === 'lampwright' && has(p, 'pinball')) { shot.n += 5; shot.l *= 2; shot.far = 1; }
    const thru = f.pierce || (q === 1 && has(p, 'skewer')), fire = (t, o, from = tip) => log.push([from, o, t]) && this.shoot(from, { ...shot, a: t, pierce: thru ? new Set() : null, ...o });
    for (let i = 0; i < n; i++) {
      const t = a + (ring ? i / n * TAU : n > 1 ? (i / (n - 1) - .5) * f.spread : 0) + (f.jit ? this.rnd(-f.jit, f.jit) / 2 : 0);
      if (f.wave) for (const w of [-1, 1]) fire(t, { w: w * f.wave, f: f.freq });
      else if (f.curl) for (const w of [-1, 1]) fire(t + w * f.curl, { c: -w * 2 * Math.sin(f.curl) * shot.s / f.meet });
      else if (p.cls === 'snuffer' && n === 1) { p.alt = -(p.alt || 1); fire(t, {}, { ...tip, x: p.x + Math.cos(a + 1.57) * 3 * p.alt, y: p.y + Math.sin(a + 1.57) * 3 * p.alt }); }
      else fire(t);
    }
    if (has(p, 'aftertoll')) { const at = { ...tip }; this.later(p, .5, () => { for (const [, o, t] of log) this.shoot(at, { ...shot, d: d * .5, push: 0, a: t, pierce: thru ? new Set() : null, ...o }); this.fx(at.x, at.y, 14, JEWELS.aftertoll.color); this.emit(at.x, at.y, ['sfx', 'toll', r1(at.x), r1(at.y)]); }); }
    if (f.raise && p.nt % f.raise === 0 && this.minions(p, m => m.crown).length < 4) this.raise(p, T(6), { crown: 1 });
    if (has(p, 'baton')) for (const m of this.minions(p, m => m.k === 'skull')) this.shoot({ x: m.x, y: m.y, id: p.id, team: p.team }, { a, s: 230, l: T(.85), r: 3, d: 6.5 * mul * (m.mul && has(p, 'fullchoir') ? .8 : 1) * Math.max(.3, Math.min(1.6, f.cd / .4)), k: 'note', skull: 1 });
    // fast weapons trigger this more often, so each one is lighter
    if (has(p, 'lownote') && p.nt % 3 === 0) this.shoot(tip, { a, s: 130, l: T(1.5), r: 6, d: 16 * mul * Math.max(.45, Math.min(1.5, f.cd / .4)), k: 'note' });
  }
  cast(p, inp, sk, tip, mul, snd) {
    const c = CLASSES[p.cls], a = p.a;
    if (sk === 'q') {
      const q = c.q;
      if (p.cls === 'warden') { p.stance = T(q.dur + (has(p, 'spite') ? .6 : 0)); p.echo = has(p, 'hoard') ? [] : null; snd('stance'); }
      if (p.cls === 'cinder') { p.spiral = T(q.dur); snd('spiral'); }
      if (p.cls === 'fletcher') { for (let i = 0; i < q.n; i++) { const o = i / (q.n - 1) - .5; this.shoot(tip, { a: a + o * q.spread, s: q.speed, l: T(q.life), r: 3, d: q.dmg * mul, c: -o * 2 * q.curl, k: 'thorn' }); } snd('loose'); }
      if (p.cls === 'snuffer') { p.stealth = T(q.dur); p.bonus = p.fire.n > 2 ? 2 : Math.max(2, Math.min(6, Math.round(q.burst / p.fire.cd))); // the same second of attacks whatever the weapon, less for wide fans
        if (has(p, 'twin')) this.addMob('double', p.x, p.y, p.team, { ttl: T(4), own: p.id, mul, a }); snd('snuff'); }
      if (p.cls === 'lampwright') { this.zones.push({ id: this.id(), x: p.x, y: p.y, team: p.team, l: T(q.dur), own: has(p, 'carried') ? p : null, gun: has(p, 'sentry') ? p : null }); snd('hearth'); }
      if (p.cls === 'piper') { const n = has(p, 'fullchoir') ? 5 : q.n, last = T(q.dur + (has(p, 'deathmarch') ? 3 : 0)); if (has(p, 'deathmarch')) p.march = last; for (let i = 0; i < n; i++) { const t = a + i * TAU / n, s = this.nearFloor(p.x + Math.cos(t) * 18, p.y + Math.sin(t) * 18); this.addMob('skull', s.x, s.y, p.team, { ttl: last, own: p.id, mul: mul * (n > 3 ? .8 : 1), t: i * 4, ring: i * TAU / n }); } snd('choir'); }
    }
    if (sk === 'e') {
      const e = c.e;
      const dash = (t, sp, d) => { p.dx = Math.cos(t) * sp; p.dy = Math.sin(t) * sp; p.dt = T(d); };
      const mv = p.mv ? Math.atan2(inp.my, inp.mx) : a;
      if (p.cls === 'warden') { dash(a, e.speed, e.dur); p.ram = new Set(); p.drag = has(p, 'undertow') ? [] : null; snd('ram'); }
      if (p.cls === 'cinder') { const g = { x: p.x, y: p.y }; for (let d = e.range; d > 8; d -= 4) { const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (!blocked(this.map, x, y) && los(this.map, p.x, p.y, x, y)) { p.x = x; p.y = y; break; } } if (has(p, 'backdraft')) { for (let i = 0; i < 16; i++) this.shoot({ ...tip, ...g }, { a: i * TAU / 16, s: 120, l: T(.55), r: 3, d: 8 * mul, k: 'spark' }); this.emit(g.x, g.y, ['boom', r1(g.x), r1(g.y)]); } this.emit(g.x, g.y, ['blink', r1(g.x), r1(g.y), r1(p.x), r1(p.y)]); snd('blink'); }
      if (p.cls === 'fletcher') { for (let i = -1; i < 2; i++) this.shoot({ ...tip, x: p.x + Math.cos(a) * 12 + Math.cos(a + 1.57) * 13 * i, y: p.y + Math.sin(a) * 12 + Math.sin(a + 1.57) * 13 * i }, { s: 0, l: T(5), r: 6, d: 5, k: 'snare' }); dash(a + Math.PI, e.speed, e.dur); p.prime = has(p, 'gale') ? 1 : 0; snd('vault'); }
      if (p.cls === 'snuffer') { for (let i = 0; i < 5; i++) this.shoot({ ...tip, x: p.x + Math.cos(mv) * i * 13, y: p.y + Math.sin(mv) * i * 13 }, { s: 0, l: T(e.life), r: 3.5, d: e.dmg * mul, k: 'mine' }); dash(mv, e.speed, e.dur); snd('vault'); }
      if (p.cls === 'lampwright') {
        let ate = 0; for (const b of [...this.bullets.values()]) if (b.tm !== p.team && Math.hypot(b.x - p.x, b.y - p.y) < e.radius) { this.kill(b); ate++; if (has(p, 'turncoat') && b.s && ate <= 36) this.shoot({ x: b.x, y: b.y, id: p.id, team: p.team }, { a: Math.atan2(b.y - p.y, b.x - p.x), s: Math.max(150, b.s * 1.2), l: T(1.1), r: b.r, d: Math.min(20, b.d * 1.2), k: 'glass' }); } if (has(p, 'afterglow')) this.heal(p, Math.min(25, ate * 2.5));
        for (const o of this.players.values()) if (o.alive && o.team !== p.team && Math.hypot(o.x - p.x, o.y - p.y) < e.radius) { const t = Math.atan2(o.y - p.y, o.x - p.x); o.dx = Math.cos(t) * e.push; o.dy = Math.sin(t) * e.push; o.dt = T(.2); o.ram = null; o.ch = 0; o.stealth = 0; }
        for (const m of this.mobs.values()) if (m.team !== p.team && !MOBS[m.k].boss && m.k !== 'bone' && Math.hypot(m.x - p.x, m.y - p.y) < e.radius) { const t = Math.atan2(m.y - p.y, m.x - p.x); slide(this.map, m, Math.cos(t) * 30, Math.sin(t) * 30); }
        this.emit(p.x, p.y, ['flash', r1(p.x), r1(p.y), e.radius]); snd('flash');
      }
      if (p.cls === 'piper' && has(p, 'ribcage')) { for (let i = 0; i < 8; i++) { const t = a + i * TAU / 8; this.addMob('bone', p.x + Math.cos(t) * 26, p.y + Math.sin(t) * 26, p.team, { ttl: T(e.dur * 2), hp: e.hp, max: e.hp, own: p.id, mul, a: t, orb: 1 }); } snd('ossuary'); }
      else if (p.cls === 'piper') { for (let i = 0; i < e.n; i++) { const t = a + (i / (e.n - 1) - .5) * 2, x = p.x + Math.cos(t) * 30, y = p.y + Math.sin(t) * 30; if (!solid(this.map, x, y)) this.addMob('bone', x, y, p.team, { ttl: T(e.dur), hp: e.hp, max: e.hp, own: p.id, mul, a: t }); } snd('ossuary'); }
    }
    if (sk === 'x') {
      const x = c.x;
      if (p.cls === 'warden') { for (let i = 0; i < x.n; i++) this.shoot(tip, { a: a + i * TAU / x.n, s: x.speed, l: T(x.life), r: 3.5, d: x.dmg * mul, k: 'shard' }); snd('knell'); }
      if (p.cls === 'cinder') { const f = c.fire; for (let i = 0; i < x.n; i++) this.shoot(tip, { a: a + (i / (x.n - 1) - .5) * x.spread, s: f.speed, l: T(f.life * .8), r: f.r, d: x.dmg * mul * (has(p, 'wildfire') ? .7 : 1), mul, wild: has(p, 'wildfire'), k: 'ember' }); snd('ember'); }
      if (p.cls === 'fletcher') { let d = x.range; while (d > 20 && !los(this.map, p.x, p.y, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d)) d -= 8; const cx = p.x + Math.cos(a) * d, cy = p.y + Math.sin(a) * d; for (let i = 0; i < x.n; i++) { const t = i * TAU / x.n, bx = cx + Math.cos(t) * x.ring, by = cy + Math.sin(t) * x.ring; if (!solid(this.map, bx, by)) this.shoot({ ...tip, x: bx, y: by }, { a: t + Math.PI, s: 75, l: T(1.25), r: 3, d: x.dmg * mul, k: 'thorn' }); } snd('loose'); }
      if (p.cls === 'snuffer') { for (let i = 0; i < x.n; i++) this.shoot(tip, { a: a + i * TAU / x.n, s: i % 2 ? 250 : 190, l: T(.6), r: 2.5, d: x.dmg * mul, k: 'needle' }); snd('loose'); }
      if (p.cls === 'lampwright') { this.shoot(tip, { a, s: x.speed, l: T(x.life), r: 7, d: x.dmg * mul, n: x.bounce, k: 'glass' }); snd('stance'); }
      if (p.cls === 'piper') { for (let i = 0; i < x.n; i++) for (const w of [-1, 1]) this.shoot(tip, { a: a + (i / (x.n - 1) - .5) * 1.3, s: 120, l: T(1.6), r: 3.5, d: x.dmg * mul, w: w * 1.1, f: 8, k: 'note' }); snd('choir'); }
    }
  }
  // Bag commands. i = bag index, s = worn slot
  command(id, m) {
    if (!this.players.has(id)) return this.deep?.command(id, m);
    const p = this.players.get(id); if (!p?.alive || p.down) return; const it = p.bag[m.i], w = p.gear[m.s];
    const toss = i => this.drop(p.x + Math.cos(p.a) * 22, p.y + Math.sin(p.a) * 22, { ...i, k: 'gear', from: p.id });
    if (m.c === 'equip' && it && fits(it, p.cls)) { const to = placeFor(p.gear, it), old = p.gear[to]; p.gear[to] = it; old ? p.bag[m.i] = old : p.bag.splice(m.i, 1); this.refit(p); }
    if (m.c === 'drop' && it) { p.bag.splice(m.i, 1); toss(it); }
    if (m.c === 'stow' && w && p.bag.length < BAG) { p.gear[m.s] = null; p.bag.push(w); this.refit(p); }
    if (m.c === 'shed' && w) { p.gear[m.s] = null; toss(w); this.refit(p); }
  }
  upkeep(p) {
    if (p.down) { for (const k of ['cF', 'cQ', 'cE', 'safe']) if (p[k] > 0) p[k]--; if (this.k % 10 === 0 && Math.hypot(p.x - this.zone.x, p.y - this.zone.y) > this.zone.r) this.hurt(p, 4, null, 'the Gutter'); if (p.down) this.smoulder(p); return; }
    for (const k of ['cF', 'cQ', 'cE', 'cH', 'rec', 'stance', 'stealth', 'spiral', 'snare', 'safe', 'march', 'deep', 'evade', 'edge', 'cleanCd', 'gb', 'gw', 'rl']) if (p[k] > 0) p[k]--;
    if (p.ro < ROLL.charges) { if (++p.rt >= T(ROLL.back)) { p.rt = 0; p.ro++; } } else p.rt = 0;
    if (!p.guard && !p.gw && !p.gb) p.gm = Math.min(GUARD.hold, p.gm + GUARD.regain / TICK);
    if (p.stealth > 1) p.bt = T(CLASSES.snuffer.q.keep); else if (p.bt > 0) p.bt--; else p.bonus = 0;
    if (p.echo && !p.stance) { const n = p.echo.length, w = Math.min(.9, n * .035); p.echo.forEach((d, i) => this.shoot(p, { a: p.a + (n > 1 ? (i / (n - 1) - .5) * w : 0), s: 260, l: T(1.1), r: 3.5, d: d * .8 * (has(p, 'spite') ? 2 : 1), k: 'mirror' })); if (n) { this.noise(p, 'knell'); this.fx(p.x, p.y, 24, JEWELS.hoard.color); } p.echo = null; }
    if (has(p, 'baton') && this.k >= (p.nextSk || 0) && this.minions(p, m => m.perm).length < 2) { p.nextSk = this.k + T(4); while (this.minions(p, m => m.perm).length < 2) this.raise(p, 0, { perm: 1, ring: this.minions(p, m => m.perm).length * Math.PI, t: 0 }); }
    if (p.drag) for (const o of p.drag) if (o.k ? this.mobs.has(o.id) : o.alive) { const x = o.x, y = o.y; slide(this.map, o, p.dx * DT, p.dy * DT, 5); if (Math.hypot(o.x - x, o.y - y) < Math.hypot(p.dx, p.dy) * DT * .45) { p.drag.splice(p.drag.indexOf(o), 1); if (o.k) o.slow = T(1); else o.snare = Math.max(o.snare, T(1)); this.fx(o.x, o.y, 20, '#ffffff'); this.noise(p, 'slam'); this.hurt(o, 26 * p.st.dmg, p); break; } }
    if (p.dt <= 0) p.drag = null;
    if (p.lunge && (p.dt <= 0 || [...this.players.values(), ...this.mobs.values()].some(o => o.team !== p.team && o.k !== 'bone' && (o.k || (o.alive && !o.down)) && Math.hypot(o.x - p.x, o.y - p.y) < 17 + (o.k ? o.r : 0)))) { const f = p.lunge; p.lunge = null; p.dt = 0; f(); } // stab whoever is first in the way
    this.scorch(p); if (!p.alive || p.down) return;
    if (p.drink) { p.drink--; p.hp = Math.min(p.max, p.hp + this.rules.draughtHeal / T(this.rules.draughtTime)); }
    p.rest = this.camps.length && this.resting(p) ? 1 : 0; if (p.rest) p.hp = Math.min(p.max, p.hp + CAMP.heal * DT);
    if (p.ram) {
      if (p.dt <= 0) p.ram = null; else {
        const e = CLASSES.warden.e, mul = p.st.dmg;
        for (const o of [...this.players.values(), ...this.mobs.values()]) if (o.team !== p.team && (o.k || o.alive) && !p.ram.has(o.id) && Math.hypot(o.x - p.x, o.y - p.y) < 14 + (o.k ? o.r : 0)) { p.ram.add(o.id); if (p.drag && o.k !== 'bone' && !MOBS[o.k]?.boss) p.drag.push(o); this.hurt(o, e.dmg * mul, p); if (has(p, 'bowling') && o.k !== 'bone') { this.heal(p, 12); this.ready(p, 'e', T(3)); } if (!o.k) { o.snare = Math.max(o.snare, T(.5)); } }
      }
    }
    if (Math.hypot(p.x - this.zone.x, p.y - this.zone.y) > this.zone.r) { const t = this.k / T(this.rules.length), d = this.rules.gutterDps; if (this.k % 10 === 0) this.hurt(p, (d[0] + (d[1] - d[0]) * t) / 3, null, 'the Gutter'); if (!p.alive) return; }
    // pick up
    for (const i of this.items.values()) if (Math.hypot(i.x - p.x, i.y - p.y) < 12 && this.wants(p, i)) {
      if (i.k === 'draught') { if (p.dr >= 4) continue; p.dr++; p.out.e.push(['get', 'Draught', 0]); }
      if (i.k === 'kit') { if (p.ck >= CAMP.carry) continue; p.ck++; p.out.e.push(['get', 'Campfire kit', 0]); }
      if (i.k === 'gold') { const all = p.sq > 1 ? this.sharers(p, p.x, p.y) : [p]; for (const q of all) this.pay(q, i.v / all.length); }
      if (i.k === 'gear') {
        if (p.bot && !p.person && !p.gift && i.own === p.id && !i.sealed && p.bag.length < BAG) { // would a squadmate get more from this?
          const you = [...this.players.values()].find(q => q.alive && !q.bot && q.team === p.team); if (you && this.suits(you, i)) { const { id, x, y, k, own, from, ...it } = i; p.bag.push(it); p.gift = { it, to: you.id }; this.items.delete(i.id); continue; }
        }
        const { id: _, x: _x, y: _y, k: _k, own: _o, from: _f, ...it } = i, use = fits(i, p.cls), to = placeFor(p.gear, i), old = p.gear[to];
        if (use && (!old || (p.bot && !p.person && i.tier > old.tier))) { p.gear[to] = it; this.refit(p); p.out.e.push(['get', it, i.tier, 1]); }
        else if (p.bot && !p.person && !(it.sealed && p.bag.length < BAG)) p.gold += worth(it) >> 1;
        else if (p.bag.length < BAG) { p.bag.push(it); p.out.e.push(['get', veil(it), i.tier]); }
        else { if (this.k - (p.full || 0) > 60) { p.full = this.k; p.out.e.push(['get', 'Bag full. Press Tab to make room', 0]); } continue; }
      }
      this.items.delete(i.id);
    }
    // stand-to-use: exits first, then chests
    const fl = this.flues.find(f => !f.gone && Math.hypot(f.x - p.x, f.y - p.y) < 16 && (!f.by || f.by === p.team));
    const well = !fl && (!p.bot || p.bs.goal?.well) && this.wells.find(w => !w.gone && Math.hypot(w.x - p.x, w.y - p.y) < 16);
    const ch = !fl && !well && this.chests.find(c => !c.open && Math.hypot(c.x - p.x, c.y - p.y) < 17);
    const on = fl || well || ch;
    if (!on || p.holdOn !== on.id) { p.hold = 0; p.holdOn = on ? on.id : 0; }
    if (on && p.hold % 9 === 4) this.noise(p, fl || well ? 'climb' : 'rummage');
    if (on && ++p.hold >= T(fl || well ? this.rules.flueHold : this.rules.chestHold)) {
      p.hold = 0;
      if (well) return this.descend(p);
      if (fl) { if (!fl.by) { fl.by = p.team; fl.die = this.k + T(8); } this.emit(0, 0, ['feed', p.name, '', p.cls, ''], true); this.emit(p.x, p.y, ['rise', r1(p.x), r1(p.y), p.cls]); this.finish(p, { out: true }); }
      else {
        ch.open = 1; this.noise(p, 'chest');
this.spoils(p, ch.x, ch.y + 8, 13, this.rnd(8, 16) * (1 + ch.depth), (q, cut) => { if (this.R() < CAMP.chest * cut) return [this.rollGear(ch.depth, q.cls), { k: 'kit' }]; // in a squad a chest may hold a drink for you instead of gear
          if (this.R() < Math.min(1, cut * 1.15)) return this.R() < .3 * cut ? [this.rollGear(ch.depth, q.cls), { k: 'draught' }] : [this.rollGear(ch.depth, q.cls)]; return this.R() < .5 ? [{ k: 'draught' }] : []; });
      }
    }
  }

  // ---- campfires ------------------------------------------------------
  // Press once and stand still to build one. A hit or a step stops you, and you keep the kit
  kindle(p, held, pressed) {
    const near = this.camps.find(c => Math.hypot(c.x - p.x, c.y - p.y) < 24 && los(this.map, p.x, p.y, c.x, c.y));
    if (p.cs > 0) {
      if (!p.ease || p.drink || p.hold || this.k - (p.lastHit ?? -999) < 3) { p.cs = 0; return; }
      const mine = CAMP[p.cls] || CAMP; if (p.cs % 12 === 1) this.noise(p, 'rummage'); if (++p.cs < T(mine.set)) return;
      p.cs = 0; p.ck--; let x = p.x + Math.cos(p.a) * 16, y = p.y + Math.sin(p.a) * 16; if (blocked(this.map, x, y, 5) || !los(this.map, p.x, p.y, x, y)) { x = p.x; y = p.y + 4; }
      this.camps.push({ id: this.id(), x, y, team: p.team, l: T(mine.burn), n: T(mine.burn) }); this.noise(p, 'kindle'); p.ckey = 1; return;
    }
    if (near) { if (held && !p.ckey && p.ease) { p.stamp = (p.stamp || 0) + 1; if (p.stamp >= T(CAMP.stamp)) { p.stamp = 0; p.ckey = 1; near.l = 0; this.noise(p, 'douse'); } } else { p.stamp = 0; if (!held) p.ckey = 0; } return; } // ckey: the press that built it must end before one can put it out
    p.stamp = 0; if (!held) p.ckey = 0; if (pressed && p.ck > 0 && !p.down && !p.drink && !p.hold && !p.hv && p.dt <= 0 && Math.hypot(p.x - this.zone.x, p.y - this.zone.y) < this.zone.r) p.cs = p.ease = 1;
  }
  campBy(p) { return this.camps.find(c => Math.hypot(c.x - p.x, c.y - p.y) < CAMP.reach && los(this.map, p.x, p.y, c.x, c.y)); }
  campTick() {
    for (const c of this.camps) {
      c.l--; if (Math.hypot(c.x - this.zone.x, c.y - this.zone.y) > this.zone.r) c.l = 0; if (c.l <= 0) { this.emit(c.x, c.y, ['pop', r1(c.x), r1(c.y), 'camp']); continue; }
      const on = c.n - c.l; if (on % T(.7) === 0) this.emit(c.x, c.y, ['sfx', 'crackle', r1(c.x), r1(c.y), c.id, c.team]); if (on % T(4) === 0) this.overhear(c, 'crackle', HEAR.crackle);
    }
    this.camps = this.camps.filter(c => c.l > 0);
  }
  resting(p) { return !p.down && p.hp < p.max && p.ease > T(CAMP.settle) && this.k - (p.lastHit ?? -999) > T(CAMP.settle) && !!this.campBy(p); }

  // ---- going down ----------------------------------------------------
  descend(p) {
    this.emit(0, 0, ['feed', p.name, '', p.cls, 'down'], true); this.emit(p.x, p.y, ['sink', r1(p.x), r1(p.y)]);
    this.release(p); this.players.delete(p.id); this.zones = this.zones.filter(z => z.own !== p); for (const m of this.mobs.values()) if (m.own === p.id) m.ttl = 1;
    if (!this.deep) { // the floor is made when someone first needs it
      const names = ['Hob', 'Ysolde', 'Crake', 'Merrin', 'Dunstan', 'Odile', 'Fenn'], n = this.size, seats = Array.from({ length: SQUAD.rivals[n] * n }, (_, i) => { const cls = CLASS_IDS[Math.floor(this.R() * 6)], own = s => { let g; do g = makeGear(() => this.R(), 2, cls, s); while (!fits(g, cls)); return g; }; return { name: names[i % 7], cls, team: 900 + (i / n | 0), bot: true, sk: [this.R() < .5 ? 'x' : 'q', 'e'], perks: Object.keys(PERKS[cls]).slice(i % 3, i % 3 + 2), gear: rivalGear(() => this.R(), cls, RIVAL_TREASURE[1], [0, 1, 2, 3].map(own)) }; });
      this.deep = new Room({ seed: (this.seed ^ 0x2f6e2b1) >>> 0, seats, floor: 2, top: this, size: this.size });
    }
    this.deep.admit(p, this.k);
  }
  admit(p, t0) {
    const all = [...this.players.values()].filter(q => q.alive), mate = all.find(q => q.team === p.team), room = r => ({ x: (r.cx + .5) * TILE, y: (r.cy + .5) * TILE }), gap = r => Math.min(999, ...all.map(q => Math.hypot(q.x - room(r).x, q.y - room(r).y)));
    const inside = this.map.rooms.filter(r => !r.boss && Math.hypot(room(r).x - this.zone.x, room(r).y - this.zone.y) < this.zone.r - 30), at = mate ? this.nearFloor(mate.x, mate.y) : this.spot((inside.length ? inside : this.map.rooms).sort((a, b) => gap(b) - gap(a))[0], 1); // beside a squadmate, or as far from rivals as possible
    Object.assign(p, { x: at.x, y: at.y, dt: 0, dx: 0, dy: 0, hv: 0, rec: 0, cH: 0, poise: 0, lunge: null, stance: 0, stealth: 0, spiral: 0, snare: 0, march: 0, deep: 0, ch: 0, cs: 0, ease: 0, stamp: 0, drink: 0, ram: null, hold: 0, holdOn: 0, still: 0, ro: ROLL.charges, rt: 0, evade: 0, edge: 0, cleanCd: 0, gm: GUARD.hold, gb: 0, gw: 0, gT: 0, guard: 0, rl: 0, burrs: 0, burn: 0, heat: 0, echo: null, drag: null, prime: 0, nextSk: 0, full: 0, lastHit: -999, safe: T(4), bs: {}, known: new Set(), dr: Math.max(p.dr, Math.min(4, p.dr + DEEP.gift)), t0 });
    p.out = { b: [], d: [], e: [] }; this.emit(0, 0, ['join', p.id, p.name, p.cls, p.team], true); this.players.set(p.id, p); p.out.go = this.hello(p.id);
  }
  everyone() { return [...this.players.values(), ...(this.deep ? this.deep.players.values() : [])]; }
  find(id) { return this.players.get(id) || this.deep?.find(id); }
  get humansLeft() { return this.everyone().some(q => q.alive && !q.bot); }

  // ---- monsters -------------------------------------------------------
  // A tell: the monster stops, shows where it will strike, then does it
  tell(m, kind, secs, a, fn) { m.w = { k: kind, t: T(secs), n: T(secs), a, fn }; this.emit(m.x, m.y, ['sfx', 'growl', r1(m.x), r1(m.y)]); }
  strike(m, r, d) { for (const o of [...this.players.values(), ...this.mobs.values()]) if (o !== m && o.team !== m.team && o.k !== 'bone' && (o.k || (o.alive && !o.safe)) && !m.hits.has(o.id) && Math.hypot(o.x - m.x, o.y - m.y) < r + (o.k ? o.r : 4)) { m.hits.add(o.id); this.hurt(o, d, m); } }
  mobTick(m) {
    const c = m.elder ? { ...MOBS[m.k], dmg: MOBS[m.k].dmg * ELDER.dmg } : MOBS[m.k]; m.t++; this.scorch(m); if (!this.mobs.has(m.id)) return;
    if (m.ttl && --m.ttl <= 0) {
      if (m.k === 'bone') { const e = CLASSES.piper.e; for (const o of [-.3, 0, .3]) this.shoot({ x: m.x, y: m.y, id: m.own, team: m.team }, { a: m.a + o, s: 190, l: T(.75), r: 3, d: e.dmg * (m.mul || 1), k: 'shard' }); this.emit(m.x, m.y, ['sfx', 'ossuary', r1(m.x), r1(m.y)]); }
      if (m.k === 'double') this.popDouble(m); this.mobs.delete(m.id); this.emit(m.x, m.y, ['pop', r1(m.x), r1(m.y), m.k]); return; }
    if (m.orb) { const o = this.players.get(m.own); if (o?.alive && !o.down) { m.a += .06; const x = o.x + Math.cos(m.a) * 26, y = o.y + Math.sin(m.a) * 26; if (!solid(this.map, x, y)) { m.x = x; m.y = y; } } else m.ttl = 1; }
    if (m.k === 'bone') return;
    if (m.risen) { const o = this.players.get(m.own); if (!o?.alive) { m.ttl = 1; return; } m.hx = o.x; m.hy = o.y; } // the raised stay near whoever raised them
    if (m.k === 'skull') { // skulls circle their piper, so they keep fighting while you move
      const o = this.players.get(m.own); if (!o?.alive) { m.ttl = 1; return; }
      const t = m.ring + m.t * .07, x = o.x + Math.cos(t) * 22, y = o.y + Math.sin(t) * 22; if (!solid(this.map, x, y)) { m.x = x; m.y = y; } else { m.x = o.x; m.y = o.y; }
      const led = has(o, 'baton'); if (m.perm && !led) { m.ttl = 1; return; } if (led) { m.a = o.a; return; } // the baton decides when and where they shoot
    }
    if (m.leap) { m.leap--; slide(this.map, m, Math.cos(m.a) * 285 * DT, Math.sin(m.a) * 285 * DT, 5); this.strike(m, 9, c.dmg); if (!m.leap) m.daze = T(.9); return; }
    if (m.daze) { m.daze--; return; }
    if (m.w) { m.a = m.w.a; if (--m.w.t <= 0) { const f = m.w.fn; m.w = null; f(); } return; }
    let foe = null, fd = m.awake ? c.wake * 1.8 : c.wake;
    if ((m.t + m.id) % 5 === 0 || !m.tg) {
      for (const o of this.players.values()) if (o.alive && o.team !== m.team && !o.stealth && !o.safe && !o.down) { const d = Math.hypot(o.x - m.x, o.y - m.y); if (d < fd && los(this.map, m.x, m.y, o.x, o.y)) { fd = d; foe = o; } }
      if (m.team) for (const o of this.mobs.values()) if (o.team !== m.team && o.k !== 'bone') { const d = Math.hypot(o.x - m.x, o.y - m.y); if (d < fd && los(this.map, m.x, m.y, o.x, o.y)) { fd = d; foe = o; } }
      m.tg = foe;
    } else { foe = m.tg; if (foe && (foe.k ? !this.mobs.has(foe.id) : !foe.alive || foe.down || foe.stealth || !this.players.has(foe.id))) foe = m.tg = null; }
    if (m.awake) m.awake--;
    if (!foe) { const d = Math.hypot(m.hx - m.x, m.hy - m.y); if (c.speed && d > 10) slide(this.map, m, (m.hx - m.x) / d * c.speed * DT * .7, (m.hy - m.y) / d * c.speed * DT * .7, 5); return; }
    const was = m.a, a = m.a = Math.atan2(foe.y - m.y, foe.x - m.x), d = Math.hypot(foe.x - m.x, foe.y - m.y), me = { x: m.x, y: m.y, id: m.id, team: m.team };
    if (m.slow) m.slow--; const go = (t, k = m.slow ? .4 : 1) => slide(this.map, m, Math.cos(t) * c.speed * DT * k, Math.sin(t) * c.speed * DT * k, 5);
    const every = s => m.t % T(s) === 0;
    if (m.k === 'skull') {
      const vx = m.lf === foe.id ? foe.x - m.lx : 0, vy = m.lf === foe.id ? foe.y - m.ly : 0; m.lf = foe.id; m.lx = foe.x; m.ly = foe.y; m.vx = m.vx * .7 + vx * .3; m.vy = m.vy * .7 + vy * .3;
      const n = d / 230 * TICK; if (every(c.cd)) this.shoot(me, { a: Math.atan2(foe.y + m.vy * n - m.y, foe.x + m.vx * n - m.x), s: 230, l: T(.85), r: 3, d: c.dmg * (m.mul || 1), k: 'note', o: m.own, skull: 1 }); return; }
    if (m.k === 'double' && every(c.cd)) this.shoot(me, { a, s: 285, l: T(.6), r: 2.5, d: c.dmg * (m.mul || 1), k: 'needle', o: m.own });
    const ready = m.t >= (m.nx || 0), rest = s => { m.nx = m.t + T(s); };
    if (m.k === 'mite') {
      if (d > 62) go(a + Math.sin(m.t * .1) * .6); else go(a + 1.7 * (m.id % 2 ? 1 : -1), m.slow ? .4 : .8);
      if (ready && d < 84 && los(this.map, m.x, m.y, foe.x, foe.y)) { rest(c.cd + 1.4); this.tell(m, 1, .5, a, () => { m.leap = T(.33); m.hits = new Set(); }); }
    }
    if (m.k === 'pall') {
      m.a = was + Math.max(-.05, Math.min(.05, angDiff(a, was))); if (d > 40) go(a);
      if (ready && d < 66 && Math.abs(angDiff(a, m.a)) < .35) { rest(c.cd + 1.6); const t = m.a; this.tell(m, 3, .65, t, () => { for (let i = -4; i < 5; i++) this.shoot({ x: m.x, y: m.y, id: m.id, team: m.team }, { a: t + i * .165, s: 200, l: T(.42), r: 3.5, d: c.dmg, k: 'knell' }); m.daze = T(1.4); }); }
    }
    if (m.k === 'folio') { go(d < 80 ? a + Math.PI : a + 1.5 * Math.sign(Math.sin(m.t * .03)), 1); if (ready) { rest(c.cd + 1); const fan = l => { for (const i of l) this.shoot({ x: m.x, y: m.y, id: m.id, team: m.team }, { a: a + i * .26, s: 118, l: T(1.5), d: c.dmg, k: 'foe' }); }; this.tell(m, 2, .45, a, () => { fan([-2, -1, 0, 1, 2]); this.tell(m, 2, .34, a, () => fan([-1.5, -.5, .5, 1.5])); }); } }
    if (m.k === 'censer' && ready && d < 52) { rest(4); this.tell(m, 4, .75, a, () => { for (let i = 0; i < 18; i++) this.shoot({ x: m.x, y: m.y, id: m.id, team: m.team }, { a: i * TAU / 18, s: 115, l: T(.75), r: 3.5, d: c.dmg * 1.5, k: 'foe' }); m.daze = T(1); }); return; }
    if (m.k === 'censer') { go(a); if (m.t % 120 < 66 && every(c.cd)) for (let i = 0; i < 3; i++) this.shoot(me, { a: m.t * .045 + i * TAU / 3, s: 72, l: T(2.1), d: c.dmg, k: 'foe' }); }
    if (m.k === 'tallow') { go(a); if (every(c.cd)) for (let i = -1; i < 2; i++) this.shoot(me, { a: a + i * .3, s: 82, l: T(2.1), r: 5, d: c.dmg, k: 'wax' }); }
    if (m.k === 'droplet') { go(d > 60 ? a + Math.sin(m.t * .15 + m.id) * .8 : a + 1.4, m.slow ? .4 : 1); if (every(c.cd)) this.shoot(me, { a, s: 120, l: T(1.1), d: c.dmg, k: 'wax' }); }
    if (m.k === 'moth') {
      const t = m.t % 100; if (t === 42) { m.dive = a; this.emit(m.x, m.y, ['sfx', 'growl', r1(m.x), r1(m.y)]); }
      if (t < 60) go(d > 95 ? a : d < 60 ? a + Math.PI : a + 1.5 * (m.id % 2 ? 1 : -1), m.slow ? .4 : .7);
      else if (t < 88) { go(m.dive, m.slow ? .8 : 1.9); if (t % 4 === 0) this.shoot(me, { s: 0, l: T(1.7), r: 3, d: c.dmg, k: 'dust' }); }
      else if (t === 90) for (let i = 0; i < 6; i++) this.shoot(me, { a: i * TAU / 6 + a, s: 95, l: T(1), r: 2.5, d: c.dmg * .7, k: 'dust' });
    }
    if (m.k === 'weeper' && every(c.cd)) { const way = (m.n = (m.n || 0) + 1) % 2 ? 1 : -1; for (let i = 0; i < 10; i++) this.shoot(me, { a: i * TAU / 10 + m.n * .31, s: 88, l: T(2.5), r: 3.5, d: c.dmg, c: way * .75, k: 'wax' }); }
    if (m.k === 'chandler') {
      const phase = Math.floor(m.t / 130) % 4, hard = m.hp < m.max / 2; if (Math.hypot(m.x - m.hx, m.y - m.hy) < 46) go(a, .6);
      if (phase === 0 && every(hard ? .13 : .17)) for (let i = 0; i < 3; i++) for (const w of [-1, 1]) this.shoot(me, { a: w * m.t * .05 + i * TAU / 3, s: 80, l: T(2.5), r: 3.5, d: c.dmg, c: w * .35, k: 'wax' }); // two wheels turning against each other
      if (phase === 1 && every(1)) { const gap = Math.floor(this.rnd(-3, 4)); for (let i = -7; i < 8; i++) if (Math.abs(i - gap) > 1) this.shoot(me, { a: a + i * .16, s: 92, l: T(2.4), r: 4, d: c.dmg, k: 'knell' }); this.emit(m.x, m.y, ['sfx', 'knell', r1(m.x), r1(m.y)]); } // a wall with one way through
      if (phase === 2) { if (m.t % 130 === 5 && [...this.mobs.values()].filter(q => q.k === 'droplet' && Math.hypot(q.x - m.x, q.y - m.y) < 160).length < 5) for (let i = 0; i < (hard ? 3 : 2); i++) { const q = this.nearFloor(m.x + this.rnd(-30, 30), m.y + this.rnd(-30, 30)); this.addMob('droplet', q.x, q.y, 0, { awake: T(6) }); } if (every(.8)) for (let i = -1; i < 2; i++) this.shoot(me, { a: a + i * .22, s: 135, l: T(1.7), r: 5, d: c.dmg, k: 'wax' }); }
      if (phase === 3 && every(.9)) { const n = hard ? 20 : 16; for (let i = 0; i < n; i++) this.shoot(me, { a: i * TAU / n + m.t * .02, s: i % 2 ? 70 : 105, l: T(2.3), r: 3.5, d: c.dmg, k: 'wax' }); }
    }
    if (m.k === 'sexton') {
      const phase = Math.floor(m.t / 120) % 3, hard = m.hp < m.max / 2;
      if (Math.hypot(m.x - m.hx, m.y - m.hy) < 40) go(a, .6);
      if (phase === 0 && every(.9)) { const n = hard ? 22 : 18, gap = this.rnd(0, TAU); for (let i = 0; i < n; i++) if (Math.abs(angDiff(i * TAU / n, gap)) > .35) this.shoot(me, { a: i * TAU / n, s: 78, l: T(2.4), r: 3.5, d: c.dmg, k: 'knell' }); this.emit(m.x, m.y, ['sfx', 'knell', r1(m.x), r1(m.y)]); }
      if (phase === 1 && every(.1)) for (let i = 0; i < (hard ? 4 : 3); i++) this.shoot(me, { a: m.t * .06 + i * TAU / (hard ? 4 : 3), s: 85, l: T(2.2), d: c.dmg, c: .5, k: 'foe' });
      if (phase === 2 && every(.7)) for (let i = -3; i < 4; i++) this.shoot(me, { a: a + i * .17, s: 110 + (i & 1) * 30, l: T(1.9), r: 3.5, d: c.dmg, k: 'knell' });
    }
  }

  // ---- bullets --------------------------------------------------------
  bulletTick(b) {
    const x0 = b.x, y0 = b.y, n0 = b.n, st = stepBullet(this.map, b);
    const own = this.players.get(b.o) || this.mobs.get(b.o) || { id: b.o, team: b.tm };
    if (b.n < n0 && b.k === 'glass' && own.perks) {
      if (has(own, 'trickshot')) { b.base ??= b.d; b.d = Math.min(b.d + b.base * .3, b.base * 2.2); }
      if (has(own, 'splitter') && !b.split) { b.split = 1; this.shoot({ x: b.x, y: b.y, id: b.o, team: b.tm }, { a: b.a + .45, s: b.s, l: b.l, n: b.n, r: b.r, d: b.d, base: b.base, split: 1, k: 'glass' }); }
    }
    if (b.sun && own.perks && b.age % 14 === 0) for (let i = 0; i < 3; i++) this.shoot({ x: b.x, y: b.y, id: b.o, team: b.tm }, { a: b.age * .11 + i * TAU / 3, s: 150, l: T(.6), r: 2.5, d: b.d * .2, k: 'glass' });
    if (b.s === 0 && b.age < 8) return;
    const near = (o, r) => { const dx = b.x - x0, dy = b.y - y0, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((o.x - x0) * dx + (o.y - y0) * dy) / l)) : 0; return Math.hypot(x0 + dx * t - o.x, y0 + dy * t - o.y) < r; };
    for (const p of this.players.values()) {
      if (!p.alive || p.team === b.tm || p.safe || b.spare === p.id) continue;
      if (p.stance && b.heavy && near(p, b.r + HITBOX)) { p.stance = 0; p.echo = null; this.fx(p.x, p.y, 30, '#ff5a3a'); p.out.e.push(['clean', 'Mirror broken']); }
      if (p.stance && b.s && !b.heavy && b.k !== 'mirror' && near(p, b.r + 10) && Math.abs(angDiff(Math.atan2(b.y - p.y, b.x - p.x) , p.a)) < CLASSES.warden.q.arc) {
        if (p.echo) { this.kill(b); if (p.echo.length < 30) p.echo.push(b.d); this.emit(p.x, p.y, ['sfx', 'ping', r1(p.x), r1(p.y)]); this.fx(p.x, p.y, 6 + p.echo.length, JEWELS.hoard.color); return; }
        this.kill(b); this.shoot({ x: p.x + Math.cos(p.a) * 8, y: p.y + Math.sin(p.a) * 8, id: p.id, team: p.team }, { a: b.a + Math.PI + this.rnd(-.12, .12), s: Math.max(b.s, 150) * 1.15, l: T(1.1), r: b.r, d: b.d * REFLECT * (has(p, 'spite') ? 2 : 1), k: 'mirror' });
        this.emit(p.x, p.y, ['sfx', 'ping', r1(p.x), r1(p.y)]); return;
      }
      if (p.evade > 0) { if (near(p, b.r + HITBOX)) this.clean(p); continue; }
      if (b.s && near(p, b.r + 9) && this.guards(p, x0, y0)) { this.kill(b); const perfect = p.gT <= T(GUARD.parry) && !p.cleanCd; this.block(p, b.d * (own.team ? PVP : 1), own, b.heavy); if (b.heavy && !perfect) this.hurt(p, b.d * .5, own, '', b); return; }
      if (near(p, b.r + HITBOX)) { if (b.pierce) { if (!b.pierce.has(p.id)) { b.pierce.add(p.id); this.hurt(p, b.d, own, '', b); } continue; } this.kill(b); if (b.k === 'snare') p.snare = T(CLASSES.fletcher.e.snare); this.hurt(p, b.d, own, '', b); this.burst(b, p); return; }
    }
    for (const m of this.mobs.values()) if (m.team !== b.tm && b.spare !== m.id && near(m, b.r + m.r)) {
      if (m.k === 'pall' && !m.daze && b.s && !b.heavy && !b.pierce && Math.abs(angDiff(Math.atan2(y0 - m.y, x0 - m.x), m.a)) < 1.05) { this.kill(b); this.burst(b, m); m.awake = T(6); this.emit(m.x, m.y, ['sfx', 'ping', r1(m.x), r1(m.y)]); return; }
      if (b.pierce) { if (!b.pierce.has(m.id)) { b.pierce.add(m.id); this.hurt(m, b.d, own, '', b); } continue; } this.kill(b); this.hurt(m, b.d, own, '', b); this.burst(b, m); return; }
    if (st !== true) {
      this.burst(b); this.kill(b);
      if (b.back && own.perks && own.alive) { const d = Math.hypot(own.x - b.x, own.y - b.y); this.shoot({ x: b.x, y: b.y, id: b.o, team: b.tm }, { a: Math.atan2(own.y - b.y, own.x - b.x), s: b.s * 1.1, l: Math.max(4, Math.min(T(1.2), Math.ceil(d / (b.s * 1.1) * TICK))), r: b.r, d: b.d * .8, pierce: b.pierce ? new Set() : null, atk: b.atk, k: 'needle' }); }
    }
  }

  tick() {
    this.k++; const z = this.zone, t = this.k / TICK;
    if (t > this.rules.gutterStart) z.r = Math.max(this.rules.gutterEndRadius, z.r0 - (z.r0 - this.rules.gutterEndRadius) * (t - this.rules.gutterStart) / (this.rules.length - 30 - this.rules.gutterStart));
    if (t >= this.rules.flueFirst && (t - this.rules.flueFirst) % this.rules.flueEvery < DT / 2 && t < this.rules.length - 4) this.lightFlues();
    for (const f of this.flues) if (f.die && this.k > f.die) f.gone = true;
    if (this.late < 1e9 && this.k % T(RESTOCK.every) === 0 && t > 30) this.restock();
    if (this.late < LATE.most && this.k % T(LATE.every) === 0 && t > LATE.from && t < this.rules.length - LATE.until) this.arrive();
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      p.sp = this.speedOf(p);
      if (p.bot) this.act(p, botInput(this, p));
      else { // consume one input per tick; catch up by one if the queue is backing up; never faster than real time on average
        p.bud = Math.min(p.bud + 1, 6);
        let n = p.q.length > 3 ? 2 : 1;
        while (n-- && p.q.length && p.bud >= 1) { const i = p.q.shift(); p.bud--; p.ack = i.s; this.act(p, i); }
      }
      if (p.alive) this.upkeep(p); if (p.gift && p.alive && !p.down) this.hand(p);
    }
    if (this.todo.length) { const now = this.todo.filter(q => q.k <= this.k); if (now.length) { this.todo = this.todo.filter(q => q.k > this.k); for (const q of now) if (q.p.alive && !q.p.down && this.players.has(q.p.id)) q.fn(); } }
    for (const m of this.mobs.values()) this.mobTick(m);
    for (const b of [...this.bullets.values()]) if (this.bullets.has(b.id)) this.bulletTick(b); // a copy: shots born this tick wait for the next one
    for (const z of this.zones) { z.l--; if (z.gun?.alive && z.l % T(.4) === 0) { const o = this.nearest(z.team, z.x, z.y, 170); if (o) this.shoot({ x: z.x, y: z.y, id: z.gun.id, team: z.team }, { a: Math.atan2(o.y - z.y, o.x - z.x), s: 230, l: T(1), r: 3, d: 10 * z.gun.st.dmg, n: 1, k: 'glass' }); } if (z.own?.alive) { z.x = z.own.x; z.y = z.own.y; } for (const p of this.players.values()) if (p.alive && !p.down && p.team === z.team && Math.hypot(p.x - z.x, p.y - z.y) < CLASSES.lampwright.q.radius) p.hp = Math.min(p.max, p.hp + CLASSES.lampwright.q.hps * DT); }
    this.zones = this.zones.filter(z => z.l > 0); this.campTick();
    if (t >= this.rules.length) for (const p of this.players.values()) if (p.alive) this.die(p, null, 'the Gutter');
    for (const w of this.wells) if (t > this.rules.length - WELLS.close) w.gone = true;
    this.deep?.tick(); if (!this.top) this.over = !this.everyone().some(q => q.alive);
  }
  arrive() { // a new bot squad, somewhere nobody can see
    const n = this.size, live = new Set([...this.players.values()].filter(p => p.alive && p.bot && !p.person).map(p => p.team)), here = [...this.players.values()].filter(p => p.alive); if (live.size >= (SQUAD.teams[n] - 1) * LATE.keep || !here.some(p => !p.bot || p.wire || !this.deep)) return;
    const mid = r => ({ x: (r.cx + .5) * TILE, y: (r.cy + .5) * TILE }), far = r => Math.min(...here.map(p => Math.hypot(mid(r).x - p.x, mid(r).y - p.y))), r = this.map.rooms.filter(r => !r.boss && Math.hypot(mid(r).x - this.zone.x, mid(r).y - this.zone.y) < this.zone.r - 60 && far(r) > 300).sort(() => this.R() - .5)[0]; if (!r) return;
    this.late++; const team = 500 + this.late; this.squads[team] = n;
    for (let i = 0; i < n; i++) { const cls = CLASS_IDS[Math.floor(this.R() * 6)], names = ['Bram', 'Isolde', 'Tansy', 'Rook', 'Ember', 'Wilmot', 'Sorrel', 'Garrick', 'Linnet', 'Cuthbert', 'Posy', 'Varley'], k = Math.floor(this.R() * 3), p = this.addPlayer({ name: names[(this.late * 5 + i) % 12], cls, team, bot: true, sk: [this.R() < .4 ? 'x' : 'q', 'e'], perks: Object.keys(PERKS[cls]).slice(k, k + 2), gear: rivalKit(() => this.R(), cls, RIVAL_TREASURE[0]) }, r, i); p.t0 = -this.k; this.emit(0, 0, ['join', p.id, p.name, cls, team], true); }
  }
  lightFlues() {
    const ok = this.map.rooms.filter(r => Math.hypot(r.cx * TILE - this.zone.x, r.cy * TILE - this.zone.y) < Math.max(this.zone.r - 90, 60) && !this.flues.some(f => !f.gone && f.room === r));
    const pool = ok.length ? ok : [...this.map.rooms].sort((a, b) => Math.hypot(a.cx * TILE - this.zone.x, a.cy * TILE - this.zone.y) - Math.hypot(b.cx * TILE - this.zone.x, b.cy * TILE - this.zone.y)).slice(0, 2);
    for (let i = 0; i < this.rules.fluesPerWave && pool.length; i++) { const r = pool.splice(Math.floor(this.R() * pool.length), 1)[0]; this.flues.push({ id: this.id(), ...this.spot(r, 1), room: r, by: 0, die: 0, gone: false }); }
    if (this.floor === 1) { // keep two ways down inside the circle
      const safe = w => Math.hypot(w.x - this.zone.x, w.y - this.zone.y) < this.zone.r - 60, spare = this.map.rooms.filter(r => !r.boss && safe({ x: r.cx * TILE, y: r.cy * TILE }) && ![...this.flues, ...this.wells].some(f => !f.gone && f.room === r));
      for (let n = this.wells.filter(safe).length; n < WELLS.count && spare.length; n++) { const r = spare.splice(Math.floor(this.R() * spare.length), 1)[0]; this.wells.push({ id: this.id(), ...this.spot(r, 1), room: r, gone: false }); }
    }
    this.emit(0, 0, ['say', this.floor === 1 && this.flues.length <= this.rules.fluesPerWave ? 'A flue has lit, and a well has opened. Up or down?' : 'A flue has lit. Find the light to escape'], true);
  }

  // A player whose connection dropped is played by a bot for the rest of the raid.
  roomOf(id) { return this.players.has(id) ? this : this.deep?.roomOf(id); }
  // The person is back: they take over from the bot. A moment of safety, because shots already in the air are not on their screen
  reclaim(id) { const w = this.roomOf(id), p = w?.players.get(id); if (!p) return null; Object.assign(p, { bot: false, wire: true, q: [], ack: 0, pb: 0, known: new Set(), out: { b: [], d: [], e: [] } }); if (this.k - (p.backAt ?? -9999) > T(30)) p.safe = Math.max(p.safe, T(2)); p.backAt = this.k; return w.hello(id); }
  abandon(id) { const p = this.find(id); if (p) { p.bot = true; p.wire = false; } }
  watch(id) { const p = this.find(id); if (p) p.wire = true; return p; }

  // ---- what one player is allowed to know ------------------------------
  sees(p, o, extra = 0) { const d = Math.hypot(o.x - p.x, o.y - p.y); if (d > SIGHT + extra) return false; return d < 20 || los(this.map, p.x, p.y, o.x, o.y) || los(this.map, p.x, p.y, o.x + 5, o.y - 5) || los(this.map, p.x, p.y, o.x - 5, o.y + 5); }
  tellOf(m) { if (m.w) return [m.w.k, r2(1 - m.w.t / m.w.n), r2(m.w.a)]; const t = m.t % 100; return m.k === 'moth' && m.tg && t >= 42 && t < 60 ? [1, r2((t - 42) / 18), r2(m.dive || 0)] : [0, 0, 0]; }
  flags(p) { return (p.stance ? 1 : 0) | (p.stealth ? 2 : 0) | (p.drink ? 4 : 0) | (p.dt > 0 ? 8 : 0) | (p.snare ? 16 : 0) | (p.spiral ? 32 : 0) | (p.ch ? 64 : 0) | (p.safe ? 128 : 0) | (p.down ? 256 : 0) | (p.burn ? 512 : 0) | (p.gold >= 80 && has(p, 'magpie') ? 1024 : 0) | (p.rl > 0 ? 2048 : 0) | (p.guard ? 4096 : 0) | (p.edge ? 8192 : 0) | (p.hv ? 16384 : 0); }
  hello(id) { return { t: 'go', id, seed: this.seed, floor: this.floor, roster: [...this.players.values()].map(p => [p.id, p.name, p.cls, p.team]), chests: this.chests.map(c => [c.id, c.x, c.y, c.gold]) }; }
  snapshot(id) {
    if (!this.players.has(id)) return this.deep.snapshot(id);
    const p = this.players.get(id), o = p.out; p.out = { b: [], d: [], e: [] };
    const s = { t: 's', k: this.k, ack: p.ack, z: [r1(this.zone.x), r1(this.zone.y), r1(this.zone.r)], n: [...this.players.values()].filter(q => q.alive).length };
    if (o.go) s.go = o.go; if (o.b.length) s.b = o.b; if (o.d.length) s.d = o.d; if (o.e.length) s.e = o.e;
    if (p.result) { s.res = p.result; return s; }
    s.me = { a: p.a, x: p.x, y: p.y, dt: p.dt, dx: p.dx, dy: p.dy, sp: this.speedOf(p), fr: p.fr || 0, hv: r2(p.hv / T(HEAVY.wind)), cH: p.cH, rec: p.rec, ro: p.down || p.rec || p.cls === 'warden' ? 0 : p.ro, rb: p.rb || 0, rt: r2(p.rt / T(ROLL.back)), gd: p.cls === 'warden' && !p.down && !p.gb && !p.rec && p.gm > 0 ? 1 : 0, gm: p.cls === 'warden' ? r2(p.gb ? 0 : p.gm / GUARD.hold) : -1, hp: r1(p.hp), max: p.max, gear: p.gear, bag: p.bag.map(veil), sk: p.sk, xQ: p.xQ, xE: p.xE, chm: this.drawTime(p), gold: p.gold, dr: p.dr, ck: p.ck, cs: p.cs ? r2(p.cs / T((CAMP[p.cls] || CAMP).set)) : p.stamp ? r2(p.stamp / T(CAMP.stamp)) : 0, rest: p.rest || 0, cF: p.cF, cQ: p.cQ, cE: p.cE, ch: p.ch, down: p.down ? [Math.ceil(p.down / TICK), p.down / p.downMax, p.relit / T(GUTTER.hold)] : 0, fl: this.flags(p), hold: p.hold, hf: this.flues.some(f => f.id === p.holdOn) ? 1 : this.wells.some(f => f.id === p.holdOn) ? 2 : 0, kills: p.kills };
    s.p = []; for (const q of this.players.values()) if (q !== p && q.alive && (q.team === p.team || (q.stealth ? Math.hypot(q.x - p.x, q.y - p.y) < 34 : this.sees(p, q)))) s.p.push([q.id, r1(q.x), r1(q.y), r2(q.a), Math.ceil(q.hp / q.max * 100), this.flags(q), q.mv ? 1 : 0, q.gear[0]?.w || '', q.gear[0]?.tier || 0, q.down ? r2(q.down / q.downMax) : 0, q.down ? r2(q.relit / T(GUTTER.hold)) : 0, q.gear[4]?.j || '', (q.gear[1] ? q.gear[1].tier + 1 : 0) * 8 + (q.gear[2] ? q.gear[2].tier + 1 : 0), r2(q.hv / T(HEAVY.wind))]);
    s.m = []; for (const m of this.mobs.values()) if (this.sees(p, m)) s.m.push([m.id, m.k, r1(m.x), r1(m.y), r2(m.a), Math.ceil(m.hp / m.max * 100), m.team, m.burn ? 1 : 0, ...this.tellOf(m), (m.elder ? 1 : 0) | (m.daze ? 2 : 0)]);
    s.i = []; for (const i of this.items.values()) if (i.own ? i.own === p.id : this.sees(p, i)) s.i.push([i.id, i.k, r1(i.x), r1(i.y), i.slot ?? 0, i.tier ?? 0, i.sealed ? '' : i.w || i.j || '', i.k === 'gear' ? compare(p.cls, p.gear, i).verdict : '', i.k === 'gear' && !i.sealed && (starred(i) || special(i)) ? 1 : 0, i.own ? 1 : 0]);
    s.c = this.chests.filter(c => c.open).map(c => c.id);
    s.f = this.flues.filter(f => !f.gone).map(f => [f.id, f.x, f.y, f.by === 0 ? 0 : f.by === p.team ? 1 : 2]);
    if (this.wells.length) s.w = this.wells.filter(w => !w.gone).map(w => [w.id, w.x, w.y]);
    if (this.camps.length) s.a = this.camps.filter(c => c.team === p.team || this.sees(p, c, 40)).map(c => [c.id, r1(c.x), r1(c.y), r2(c.l / c.n)]);
    s.h = this.zones.map(z => [z.id, r1(z.x), r1(z.y), z.team]);
    return s;
  }
}
