import { CAMP, TICK, DT, TILE, MAP, RAID, SQUAD, HEAR, MOBS, FLOORS, rulesFor, BTN, CLASSES, CLASS_IDS, SLOTS, TIERS, TIER_GOLD, PERKS, MODS, BAG, itemName, itemText, worth, WEAPONS, fits, fireOf, makeGear, lines, compare, totals, TIER_COLOR, HEAVY, statsOf, starred, STAR, SEAL, JEWELS, WORN, NECK, RIVAL_TREASURE, rivalGear, rivalKit, ELDER, classOf, special, placeFor } from '/shared/config.js';
import { loadProfile, apply, enter, settle, makeStock, price, cap, nextCost, scrapOf, IMPROVE, STASH, vault, precious } from '/shared/stash.js';
import { makeMap, movePlayer, stepBullet, solid, los } from '/shared/map.js';
import { Room } from '/shared/sim.js';
import { sprite, footColor, orb, BULLET, digits, bakeMap, cv, icon, drawShot, gemOf } from './art.js';
import { Preview } from './preview.js';
import { pad, PAD, poll, navigate, leavePanel, rumble } from './pad.js';
import { play, setMute, muted, wake } from './sound.js';

const $ = id => document.getElementById(id), TAU = Math.PI * 2;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('wickfall.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('wickfall.' + k, JSON.stringify(v)); } catch { } } };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------------------------------------------------------------- transports
// Both give the Game the same messages, so solo and online run identical client code.
class LocalLink {
  constructor(seats, watch) {
    this.room = new Room({ seed: (Math.random() * 1e9) | 0, seats, late: true }); this.local = true;
    const ps = [...this.room.players.values()]; this.id = (ps.find(p => !p.bot) || ps[0]).id; if (watch) this.room.watch(this.id);
  }
  start(g) { g.receive(this.room.hello(this.id)); }
  send(inp) { if (inp) this.room.input(this.id, inp); }
  after(g) { this.room.tick(); g.receive(this.room.snapshot(this.id)); }
  cmd(m) { this.room.command(this.id, m); }
  close() { }
}
class NetLink { // the connection itself belongs to `net`, which outlives any one raid
  constructor() { this.local = false; }
  start() { }
  send(inp) { if (inp) net.send({ t: 'i', ...inp }); }
  after() { }
  cmd(m) { net.send({ t: 'c', ...m }); }
  close() { }
}

// ---------------------------------------------------------------- game
const view = $('view'), vg = view.getContext('2d'); let W = 480, H = 270, SC = 2, shade = cv(8, 8), sg = shade.getContext('2d');
function resize() {
  const w = innerWidth, h = innerHeight; let s = Math.max(w / 540, h / 310); if (w / s < 230) s = w / 230; SC = devicePixelRatio > 1.4 ? Math.ceil(s * 2) / 2 : Math.ceil(s); SC = Math.max(1, SC);
  W = view.width = Math.ceil(w / SC); H = view.height = Math.ceil(h / SC); view.style.width = W * SC + 'px'; view.style.height = H * SC + 'px'; shade = cv(W, H); sg = shade.getContext('2d'); vg.imageSmoothingEnabled = false;
}
addEventListener('resize', resize); resize();

const keys = new Set(), mouse = { x: W / 2, y: H / 2, b: 0 };
let game = null, cues = store.get('cues', false); // cues = also draw sounds you cannot see

class Game {
  constructor(link, demo) { this.link = link; this.demo = demo; this.seq = 0; this.pend = []; this.snaps = []; this.bul = new Map(); this.fx = []; this.nums = []; this.err = { x: 0, y: 0 }; this.ct = 0; this.acc = 0; this.rk = 0; this.shake = 0; this.seen = new Set(); this.beams = new Set(); this.cues = []; this.feed = []; this.gets = []; this.say = ''; this.sayT = 0; this.flash = new Map(); link.start(this); }
  receive(m) {
    if (m.t === 'go') {
      if (this.map) { this.bul.clear(); this.snaps = []; this.pred = this.prev = null; this.err = { x: 0, y: 0 }; this.ct = this.rk = 0; this.seen.clear(); this.beams.clear(); this.fx = []; this.nums = []; this.flash.clear(); this.lx = this.ly = 0; this.fade = 1; this.say = `${FLOORS[m.floor].name}. Harder, richer, and only a flue leads out`; this.sayT = 6; if (!this.demo) play('descend', .8); }
      this.floor = m.floor || 1; this.rules = rulesFor(this.floor); this.id = m.id; this.map = makeMap(m.seed, this.floor); Object.assign(this, bakeMap(this.map, MAP, TILE)); this.roster = new Map(m.roster.map(r => [r[0], { name: r[1], cls: r[2], team: r[3] }])); this.self = this.roster.get(m.id); this.chests = m.chests; this.bakeMini(); return; }
    if (m.go) this.receive(m.go); if (m.t !== 's' || !this.map) return;
    for (const w of m.b || []) { const b = { id: w[0], x: w[1], y: w[2], a: w[3], s: w[4], l: w[5], c: w[6], w: w[7], f: w[8], n: w[9], r: w[10], tm: w[11], k: w[12], at: w[13], age: 0 }; b.px = b.x; b.py = b.y; this.bul.set(b.id, b); }
    for (const id of m.d || []) { const b = this.bul.get(id); if (b) { this.puff(b.x, b.y, BULLET[b.k], 4); this.bul.delete(id); } }
    for (const e of m.e || []) this.event(e);
    if (m.res) { if (!this.done) { this.done = m.res; this.onEnd?.(m.res); } this.last = { ...this.last, k: m.k, z: m.z, n: m.n }; return; }
    this.last = m; this.snaps.push(m); if (this.snaps.length > 12) this.snaps.shift();
    const me = m.me, old = this.pred; this.pend = this.pend.filter(i => i.s > m.ack);
    const p = { x: me.x, y: me.y, dt: me.dt, dx: me.dx, dy: me.dy, sp: me.sp, ro: me.ro, rb: me.rb, gd: me.gd, fr: me.fr }; let pv = { x: p.x, y: p.y };
    for (const i of this.pend) { pv = { x: p.x, y: p.y }; movePlayer(this.map, p, i); }
    if (old) { const ex = old.x - p.x, ey = old.y - p.y; if (!this.link.local && Math.hypot(ex, ey) < 30) { this.err.x += ex; this.err.y += ey; } else if (this.link.local) { this.prev = Math.hypot(ex, ey) < 30 ? { x: old.x, y: old.y } : { x: p.x, y: p.y }; } else this.prev = { x: p.x, y: p.y }; }
    this.pred = p; this.prev ||= { x: p.x, y: p.y };
  }
  event(e) {
    const [t, a, b, c, d, f] = e; if (t === 'get' && typeof a === 'object') return this.found(a, c); if (t === 'gift') { this.say = `${a} left you a ${itemName(b)}`; this.sayT = 5; play('gear', .5); return; }
    if (t === 'hit') { this.puff(a, b, '#ffd9c0', 5); const was = this.nums.find(q => q.t < .25 && q.f === f && Math.hypot(q.ox - a, q.oy - b) < 16); if (was && (d === this.id || f === this.id)) { was.v += c; was.t = 0; was.ox = a; was.oy = b; } else if (d === this.id || f === this.id) this.nums.push({ f, ox: a, oy: b,  x: a - 3 + Math.random() * 6, y: b - 12, v: c, t: 0, c: f === this.id ? '#ff6b6b' : '#fff3c9' }); if (f) this.flash.set(f, 4); if (f === this.id) { this.shake = Math.min(6, 2 + c / 5); this.hurtT = 8; rumble(120, Math.min(1, .25 + c / 30)); this.sfx('hurt', a, b); } else if (d === this.id) this.sfx('hit', a, b); }
    if (t === 'pop') { this.puff(a, b, c === 'camp' ? '#8d8590' : c === 'bone' || c === 'skull' ? '#e9e2c9' : '#8658a8', 14); this.sfx('pop', a, b); }
    if (t === 'death') { this.puff(a, b, CLASSES[c].color, 34); this.ring(a, b, 34, CLASSES[c].color); this.sfx('death', a, b); }
    if (t === 'boom') { this.ring(a, b, 13, '#ff8a3a'); this.sfx('boom', a, b); }
    if (t === 'fx') { this.ring(a, b, c, d); this.puff(a, b, d, 8); }
    if (t === 'clean') { this.gets = [...this.gets, { s: a, c: /broken|Interr/.test(a) ? 5 : 4, t: 1.1 }].slice(-4); if (!/broken|Interr/.test(a)) rumble(70, .5); }
    if (t === 'blink') { this.puff(a, b, '#8a7f8c', 16); this.puff(c, d, '#ff8a3a', 12); }
    if (t === 'flash') { this.ring(a, b, c, '#fff3b0'); this.ring(a, b, c * .6, '#ffffff'); }
    if (t === 'rise') { for (let i = 0; i < 30; i++) this.fx.push({ x: a + Math.random() * 16 - 8, y: b, vx: 0, vy: -50 - Math.random() * 90, l: 1, c: '#ffe9a0' }); this.sfx('rise', a, b); }
    if (t === 'gutter') { this.puff(a, b, '#ff8a3a', 16); this.sfx('gutter', a, b); if (c === this.id) this.shake = 6; else if (d === this.self.team) { this.say = `${this.roster.get(c).name} is guttering. Stand beside them to relight`; this.sayT = 5; } }
    if (t === 'relit') { this.ring(a, b, 30, '#ffe9a0'); for (let i = 0; i < 16; i++) this.fx.push({ x: a + Math.random() * 14 - 7, y: b + 4, vx: 0, vy: -30 - Math.random() * 60, l: .7, c: '#ffcf6a' }); this.sfx('relit', a, b); }
    if (t === 'join') this.roster.set(a, { name: b, cls: c, team: d });
    if (t === 'sink') this.ring(a, b, 22, '#6fd6c4');
    if (t === 'sfx') this.sfx(a, b, c, d, f, e[6]);
    if (t === 'say') { this.say = a; this.sayT = 4; play('bell', .5); }
    if (t === 'feed') { this.feed.push({ t: 6, s: d === 'relit' ? `${a} relit ${b}` : b ? `${a} snuffed ${b}` : d === 'down' ? `${a} went deeper` : d === 'gutter' ? `${a} ${a === 'You' ? 'are' : 'is'} guttering` : `${a} escaped` }); if (this.feed.length > 5) this.feed.shift(); }
    if (t === 'get') { this.gets.push({ t: 2.2, s: typeof a === 'object' ? `${itemName(a)}: ${itemText(a)}` : a, c: b }); if (this.gets.length > 4) this.gets.shift(); play(b > 1 ? 'gear' : 'coin', .4); }
  }
  wears(j) { return !!this.last?.me?.gear.some(i => i?.j === j); }
  found(it, worn) { if (this.demo) return; this.offer = { it, worn, t: it.sealed ? 5 : 7 }; offerUI(this); play(special(it) ? 'treasure' : it.sealed || starred(it) ? 'bell' : it.tier > 1 ? 'gear' : 'coin', .5); }
  // Wear the piece you just picked up without opening the bag
  // With several pieces at your feet, name them: best first, yours marked
  ground(L, x, y) {
    const near = L.i.filter(i => i[1] === 'gear' && Math.hypot(i[2] - x, i[3] - y) < 95 && (i[5] > 1 || i[7] === 'up')).sort((a, b) => b[5] - a[5] || (b[7] === 'up') - (a[7] === 'up')), full = L.me.bag.length >= BAG, key = near.length < 3 || !$('bag').hidden || L.me.down ? '' : full + near.map(i => i[0] + i[7]).join(); if (key === this.gk) return; this.gk = key; $('ground').hidden = !key; if (!key) return;
    const name = ([, , , , sl, ti, wp, vd]) => vd === 'sealed' ? `Sealed ${WORN[sl]}` : JEWELS[wp]?.name || WEAPONS[wp]?.name || `${TIERS[ti]} ${WORN[sl]}`;
    $('ground').replaceChildren(el('b', { textContent: full ? 'Bag full. Around you:' : 'Around you' }), ...near.slice(0, 7).map(i => { const r = el('div', { className: 't' + i[5] }, el('span', { textContent: name(i) })); r.prepend(copy(icon(i[4], i[5], i[6], i[7] === 'sealed'))); if (i[7] === 'up') r.append(el('i', { textContent: '▲' })); if (i[7] === 'other') { const w = JEWELS[i[6]]?.cls || WEAPONS[i[6]]?.cls; if (w) r.append(el('small', { textContent: CLASSES[w].name })); } return r; }), ...(near.length > 7 ? [el('small', { textContent: `and ${near.length - 7} more` })] : []));
  }
  quickWear() { const o = this.offer, b = this.last?.me?.bag; if (!o || o.worn || !b) return; const k = JSON.stringify(o.it), i = b.findLastIndex(x => JSON.stringify(x) === k); if (i >= 0 && fits(o.it, this.self.cls)) { this.link.cmd({ c: 'equip', i }); this.offer = null; offerUI(this); play('gear', .5); } }
// Where a sound is, how far, and whether a wall is in the way. Your squad is kept quieter so strangers stand out.
  sfx(n, x, y, who, team, loud) {
    if (this.demo || !this.pred) return; const me = this.pred, dx = x - me.x, d = Math.hypot(dx, y - me.y), moth = this.wears('moth'), far = (loud || HEAR[n] || HEAR.other) * (moth ? 1.5 : 1); if (d > far) return;
    if (who === this.id) return void play(n, n === 'step' ? .13 : n === 'rummage' ? .4 : .55);
    const clear = los(this.map, me.x, me.y, x, y), ours = team === this.self.team, vol = (1 - d / far) ** 1.2 * (clear ? 1 : .72) * (ours ? .35 : n === 'step' || n === 'rummage' ? 1.15 : .7);
    play(n, Math.max(.03, vol), { pan: Math.max(-.95, Math.min(.95, dx / 170)), cut: clear ? 12000 - d / far * 8000 : 1100 - d / far * 600 });
    if (who && !ours && !clear && (cues || moth || n === 'climb')) { const a = Math.atan2(y - me.y, dx), k = n === 'climb' ? 'climb' : n === 'step' ? 'step' : n === 'rummage' || n === 'chest' ? 'loot' : n === 'crackle' || n === 'kindle' ? 'camp' : 'fight', old = this.cues.find(c => c.k === k && Math.abs(Math.atan2(Math.sin(c.a - a), Math.cos(c.a - a))) < .4); if (old) { old.a = a; old.t = .9; } else this.cues.push({ a, k, t: .9 }); }
  }
  puff(x, y, c, n) { if (calm) n = Math.ceil(n / 3); for (let i = 0; i < n && this.fx.length < 400; i++) { const a = Math.random() * TAU, v = 15 + Math.random() * 60; this.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: .25 + Math.random() * .3, c }); } }
  ring(x, y, r, c) { this.fx.push({ x, y, r, ring: true, l: .3, L: .3, c, vx: 0, vy: 0 }); }
  bakeMini() { const c = this.mini = cv(MAP, MAP), g = c.getContext('2d'); for (let i = 0; i < MAP * MAP; i++) { const v = this.map.t[i]; if (v !== 1) { g.fillStyle = v ? (this.floor === 2 ? '#c98a3a' : '#2a1c30') : this.floor === 2 ? '#8a7350' : '#7a6468'; g.fillRect(i % MAP, i / MAP | 0, 1, 1); } } }

  controls() {
    const on = (...k) => k.some(x => keys.has(x)), bag = !$('bag').hidden; let mx = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), my = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp'), a = Math.atan2(mouse.y - this.sy, mouse.x - this.sx), b = 0;
    if (pad.on) {
      mx = pad.mx; my = pad.my; a = this.padAim(); const h = i => pad.b[i] > .5; if (pad.b[7] > PAD.fire) b |= BTN.FIRE; if (h(4)) b |= BTN.Q; if (h(5)) b |= BTN.E; if (h(0) && !bag) b |= BTN.DODGE; if (pad.b[6] > .35) b |= BTN.HEAVY; if (h(1) && !bag) b |= BTN.FOCUS; if (h(2) && !bag) b |= BTN.DRINK;
    }
    if (mouse.b & 1) b |= BTN.FIRE; if (mouse.b & 2) b |= BTN.HEAVY; if (on('KeyQ')) b |= BTN.Q; if (on('KeyE')) b |= BTN.E; if (on('Space')) b |= BTN.DODGE; if (on('ShiftLeft', 'ShiftRight')) b |= BTN.FOCUS; if (on('KeyF', 'Digit1')) b |= BTN.DRINK; if (on('KeyC', 'Digit2') || (pad.on && !bag && pad.b[13] > .5)) b |= BTN.CAMP;
    this.focus = !!(b & BTN.FOCUS); this.aim = a || 0; return { s: ++this.seq, mx, my, a: +(a || 0).toFixed(3), b };
  }
  // Right stick aims. Let go and you face where you walk. A near miss is pulled onto the closest visible enemy.
  padAim() {
    if (pad.aiming) this.pa = Math.atan2(pad.ay, pad.ax); else if (pad.b[7] <= PAD.fire && (pad.mx || pad.my)) this.pa = Math.atan2(pad.my, pad.mx);
    let a = this.pa || 0, best = PAD.assist; const L = this.last, me = this.pred; if (!L?.p || !me) return a; const from = a;
    const look = (x, y, pri) => { const d = Math.hypot(x - me.x, y - me.y); if (d > PAD.assistRange || d < 6) return; const t = Math.atan2(y - me.y, x - me.x), o = Math.abs(Math.atan2(Math.sin(t - from), Math.cos(t - from))) * pri; if (o < best) { best = o; a = t; } };
    for (const p of L.p) if (this.roster.get(p[0]).team !== this.self.team) look(p[1], p[2], .8); for (const m of L.m) if (m[6] !== this.self.team && m[1] !== 'bone') look(m[2], m[3], 1); return a;
  }
  step() { // one 30 Hz client tick
    if (!this.map) return;
    if (!this.demo && !this.done && this.last) { const i = this.controls(); this.link.send(i); this.pend.push(i); if (this.pend.length > 60) this.pend.shift(); if (!this.link.local && this.pred) { this.prev = { x: this.pred.x, y: this.pred.y }; movePlayer(this.map, this.pred, i); } }
    this.link.after(this);
    // Bullets are shown at the tick your inputs will be judged on, so what you dodge on screen you dodge on the server.
    if (!this.last) return; const want = this.last.k + (this.done ? 0 : this.pend.length); this.ct++; if (want - this.ct > 2 || this.link.local) this.ct = want; else if (this.ct - want > 2) this.ct--;
    for (const b of this.bul.values()) { let n = 0; while (b.at < this.ct && n++ < 40) { b.px = b.x; b.py = b.y; b.at++; const r = stepBullet(this.map, b); if (r !== true) { if (r === 2) this.puff(b.x, b.y, BULLET[b.k], 3); this.bul.delete(b.id); break; } } if (!n) { b.px = b.x; b.py = b.y; } }
    for (const [k, v] of this.flash) v > 1 ? this.flash.set(k, v - 1) : this.flash.delete(k); if (this.hurtT) this.hurtT--;
  }
  lerpEnts(key, rk) { // everyone else is drawn slightly in the past, between two real snapshots
    const S = this.snaps; let i = S.length - 1; while (i > 0 && S[i - 1].k >= rk) i--; const B = S[i], A = S[i - 1] || B; if (!B) return [];
    const t = B.k === A.k ? 1 : Math.max(0, Math.min(1, (rk - A.k) / (B.k - A.k))), old = new Map(A[key].map(e => [e[0], e])), o = key === 'm' ? 2 : 1;
    return B[key].map(e => { const q = old.get(e[0]); if (!q || Math.hypot(q[o] - e[o], q[o + 1] - e[o + 1]) > 40) return e; const r = [...e]; r[o] = q[o] + (e[o] - q[o]) * t; r[o + 1] = q[o + 1] + (e[o + 1] - q[o + 1]) * t; return r; });
  }
  frame(dt) {
    if (this.paused) return; this.acc += Math.min(dt, .25); let n = 0; while (this.acc >= DT && n++ < 8) { this.acc -= DT; this.step(); } if (n >= 8) this.acc = 0;
    if (!this.last?.me || !this.pred) return; this.draw(dt, this.acc / DT);
  }
  draw(dt, al) {
    const g = vg, L = this.last, me = L.me, now = performance.now() / 1000;
    const lk = this.snaps[this.snaps.length - 1].k; if (this.link.local) this.rk = lk - 1 + al; else { this.rk += dt * TICK; const want = lk - 3; if (Math.abs(want - this.rk) > 8) this.rk = want; this.rk += (want - this.rk) * Math.min(1, dt * 4); }
    const f = Math.exp(-dt * 12); this.err.x *= f; this.err.y *= f;
    const x = this.prev.x + (this.pred.x - this.prev.x) * al + this.err.x, y = this.prev.y + (this.pred.y - this.prev.y) * al + this.err.y;
    let lx = 0, ly = 0; if (!this.demo) { const k = Math.min(1, dt * 7), on = pad.on, tx = on ? (pad.aiming ? Math.cos(this.aim) * 46 * Math.hypot(pad.ax, pad.ay) : 0) : (mouse.x - W / 2) * .2, ty = on ? (pad.aiming ? Math.sin(this.aim) * 34 * Math.hypot(pad.ax, pad.ay) : 0) : (mouse.y - H / 2) * .2; if (on || this.wasPad) { lx = (this.lx || 0) + (tx - (this.lx || 0)) * k; ly = (this.ly || 0) + (ty - (this.ly || 0)) * k; this.wasPad = on || Math.hypot(tx - lx, ty - ly) > 1; } else { lx = tx; ly = ty; } this.lx = lx; this.ly = ly; } if (this.demo && innerWidth > 760) lx = -Math.min(600, innerWidth * .5) / SC / 2; if (this.demo && innerWidth <= 760) ly = H * .36;
    this.shake *= Math.exp(-dt * 9); const sh = calm ? 0 : this.shake, cx = Math.round(x + lx - W / 2 + (Math.random() - .5) * sh), cy = Math.round(y + ly - H / 2 + (Math.random() - .5) * sh); this.sx = x - cx; this.sy = y - cy;
    g.fillStyle = '#120c14'; g.fillRect(0, 0, W, H); g.drawImage(this.img, -cx, -cy);
    const vis = (a, b) => a > cx - 30 && b > cy - 30 && a < cx + W + 30 && b < cy + H + 30;
    const lit = []; // extra lights
    for (const t of this.torches) if (vis(t.x, t.y)) { const k = Math.sin(now * 9 + t.x) > 0 ? 1 : 0; g.fillStyle = '#ff8a3a'; g.fillRect(t.x - cx - 2, t.y - cy - 3, 4, 4); g.fillStyle = '#ffe59a'; g.fillRect(t.x - cx - 1, t.y - cy - 3 - k, 2, 4); lit.push([t.x, t.y + 10, 46 + k * 2, '#ff8a3a']); }
    // flues
    for (const [, fx, fy, st] of L.f) { if (!vis(fx, fy)) continue; const X = fx - cx | 0, Y = fy - cy | 0, c = st === 2 ? '#6b5560' : '#ffe9a0'; g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.ellipse(X, Y, 15, 10, 0, 0, TAU); g.stroke(); if (st < 2) { for (let i = 0; i < 9; i++) { const h = (now * 40 + i * 17) % 60; g.fillStyle = i % 2 ? '#fff6cf' : '#ffcf6a'; g.globalAlpha = 1 - h / 60; g.fillRect(X - 10 + (i * 7) % 21, Y - h, 2, 4); } g.globalAlpha = .16; g.fillStyle = '#ffe9a0'; g.fillRect(X - 12, Y - 70, 24, 72); g.globalAlpha = 1; lit.push([fx, fy, 70, '#ffe9a0']); } }
    // wells: a dark mouth with cold light drifting down into it
    for (const [, wx, wy] of L.w || []) { if (!vis(wx, wy)) continue; const X = wx - cx | 0, Y = wy - cy | 0, e = (rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(X, Y, rx, ry, 0, 0, TAU); g.fill(); }; e(17, 12, '#2a3133'); e(16, 11, '#7c8a88'); e(13, 8.5, '#1d3a3c'); e(11, 7, '#06090c'); for (let i = 0; i < 9; i++) { const h = (now * 26 + i * 13) % 40, q = 1 - h / 40; g.globalAlpha = q < .15 ? q * 5 : .9; g.fillStyle = i % 2 ? '#bff5ea' : '#6fd6c4'; g.fillRect(X + Math.sin(i * 2.4 + now) * 14 * q | 0, Y - 34 * q | 0, 2, 2); } g.globalAlpha = 1; lit.push([wx, wy, 60, '#6fd6c4']); }
    for (const [, hx, hy, tm] of L.h) { const r = CLASSES.lampwright.q.radius; g.fillStyle = tm === this.self.team ? '#ffe88a2a' : '#ff6a6a22'; g.beginPath(); g.arc(hx - cx, hy - cy, r, 0, TAU); g.fill(); g.strokeStyle = tm === this.self.team ? '#ffe88a' : '#ff8a7a'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#6b5b3c'; g.fillRect(hx - cx - 3 | 0, hy - cy - 8 | 0, 6, 9); g.fillStyle = '#fffbe0'; g.fillRect(hx - cx - 2 | 0, hy - cy - 6 | 0, 4, 5); lit.push([hx, hy, 60, '#ffe88a']); }
    // campfires: a ring shows how close to sit
    for (const [id, ax, ay, q] of L.a || []) { if (!vis(ax, ay)) continue; const X = ax - cx | 0, Y = ay - cy | 0, big = .55 + q * .45, f = calm ? 0 : Math.sin(now * 13 + id), R = (c, u, v, w, h) => { g.fillStyle = c; g.fillRect(X + u, Y + v, w, h); };
      g.strokeStyle = me.rest ? '#ffcf8acc' : '#ffcf8a55'; g.lineWidth = 1; g.setLineDash([3, 4]); g.beginPath(); g.arc(X, Y, CAMP.reach, 0, TAU); g.stroke(); g.setLineDash([]);
      R('#00000066', -9, 4, 19, 4); for (const [u, v] of [[-8, 3], [-4, 5], [1, 6], [5, 4], [-6, 1], [6, 1]]) R('#8d8590', u, v, 3, 2); R('#3a2016', -6, 3, 13, 3); R('#6b3d22', -6, 2, 5, 2); R('#6b3d22', 2, 2, 5, 2);
      const h = Math.round(13 * big); R('#e0552a', -4, 3 - h * .6 | 0, 9, h * .6 + 1 | 0); R('#e0552a', -2 + Math.round(f), 2 - h, 4, h); R('#ffb13d', -2, 3 - h * .55 | 0, 5, h * .55 | 0); R('#ffb13d', -1 + Math.round(f), 4 - h * .85 | 0, 2, 4); R('#fff3b0', -1, 1, 3, 2);
      if (!calm) for (let i = 0; i < 3; i++) { const t = (now * 22 + i * 13) % 34; g.globalAlpha = 1 - t / 34; R('#ffb13d', Math.round(Math.sin(i * 3 + now * 2) * 5), -8 - t | 0, 1, 1); } g.globalAlpha = 1; lit.push([ax, ay, (84 + f * 2) * big, '#ff9a4a']); }
    for (const c of this.chests) { if (!vis(c[1], c[2])) continue; const open = L.c.includes(c[0]); if (!open && los(this.map, x, y, c[1], c[2])) this.seen.add(c[0]); const s = sprite(open ? 'chestOpen' : 'chest'); g.fillStyle = '#00000055'; g.fillRect(c[1] - cx - 7 | 0, c[2] - cy + 3 | 0, 14, 3); g.drawImage(s, c[1] - cx - 7 | 0, c[2] - cy - 6 | 0); if (c[3] && !open) { g.fillStyle = '#ffcf4a'; g.fillRect(c[1] - cx - 1 | 0, c[2] - cy - 11 + Math.sin(now * 4) * 1.5 | 0, 2, 2); } }
    if (this.wears('moth')) for (const c of this.chests) if (Math.hypot(c[1] - x, c[2] - y) < 330) this.seen.add(c[0]);
    const TC = TIER_COLOR;
    // loot: light first, then every piece on top of it, so nothing is hidden by a glow
    const big = L.i.filter(i => i[1] === 'gear' && (i[5] > 3 || i[8] || (i[7] === 'sealed' && i[5] > 2))).sort((a, b) => b[5] - a[5]), tall = [];
    for (const i of big) { const [id, , ix, iy, sl, ti, wp, vd] = i, seal = vd === 'sealed', rare = !seal && (sl > 3 || WEAPONS[wp]?.legend), c = rare && sl > 3 ? gemOf(wp) : TC[ti]; lit.push([ix, iy, 22, c, 1]);
      if (!this.beams.has(id)) { this.beams.add(id); this.sfx(rare || (seal && sl > 3) ? 'treasure' : 'bell', ix, iy); }
      if (tall.some(t => Math.hypot(t[2] - ix, t[3] - iy) < 44)) continue; tall.push(i); // in a pile, only the best piece gets a beam
      const X = ix - cx | 0, Y = iy - cy | 0; g.fillStyle = c; for (const [w, al] of [[5, .13], [1, .5]]) { g.globalAlpha = al; g.fillRect(X - (w >> 1), Y - 44, w, 40); } g.globalAlpha = 1; }
    for (const [id, k, ix, iy, sl, ti, wp, vd, star] of L.i) { if (k === 'kit') { const X = ix - cx | 0, Y = iy - cy + Math.sin(now * 4 + id) * 1.4 | 0, R = (c, u, v, w, h) => { g.fillStyle = c; g.fillRect(X + u, Y + v, w, h); }; R('#00000066', -5, 5, 11, 2); R('#1a0a10', -6, -4, 13, 9); R('#8a5530', -5, -3, 11, 3); R('#6b3d22', -5, 1, 11, 3); R('#d9a066', -5, -3, 2, 3); R('#d9a066', -5, 1, 2, 3); R('#e9e2c9', 0, -4, 2, 9); continue; } const junk = k === 'gear' && ti < 2 && !star && vd !== 'up', X = ix - cx | 0, Y = iy - cy + (junk ? 0 : Math.sin(now * 4 + id) * 1.4) | 0; g.fillStyle = '#00000066'; g.fillRect(X - 3, iy - cy + 4 | 0, 7, 2); if (k === 'gold') { g.fillStyle = '#7a4a10'; g.fillRect(X - 3, Y - 2, 7, 5); g.fillStyle = '#ffcf4a'; g.fillRect(X - 2, Y - 2, 5, 4); g.fillStyle = '#fff3b0'; g.fillRect(X - 1, Y - 1, 1, 2); continue; } if (k === 'draught') { g.fillStyle = '#1a0a10'; g.fillRect(X - 3, Y - 5, 7, 10); g.fillStyle = '#e0435a'; g.fillRect(X - 2, Y - 1, 5, 5); g.fillStyle = '#e9e2c9'; g.fillRect(X - 1, Y - 4, 3, 3); continue; }
      const seal = vd === 'sealed'; if (junk) { g.globalAlpha = .45; g.drawImage(icon(sl, ti, wp, seal), X - 5, Y - 6); g.globalAlpha = 1; continue; } // nothing you need: faded, no arrow
      if (ti > 1 && !big.some(i => i[0] === id)) lit.push([ix, iy, 14, TC[ti], 1]); g.strokeStyle = TC[ti]; g.lineWidth = 1; g.beginPath(); g.ellipse(X + .5, iy - cy + 4.5 | 0, 7, 3, 0, 0, TAU); g.stroke(); g.drawImage(icon(sl, ti, wp, seal), X - 5, Y - 6);
      const ax = X + 6, ay = Y - 8, px = (c, q) => { g.fillStyle = '#14060e'; for (const [u, v, w, h] of q) g.fillRect(ax + u - 1, ay + v - 1, w + 2, h + 2); g.fillStyle = c; for (const [u, v, w, h] of q) g.fillRect(ax + u, ay + v, w, h); }; if (vd === 'up') px('#7fe08a', [[2, 0, 1, 1], [1, 1, 3, 1], [0, 2, 5, 1], [2, 3, 1, 3]]);
      const whose = sl > 3 ? JEWELS[wp]?.cls : WEAPONS[wp]?.cls; if (whose && whose !== this.self.cls) { g.fillStyle = '#14060e'; g.fillRect(X + 2, Y + 2, 5, 5); g.fillStyle = CLASSES[whose].color; g.fillRect(X + 3, Y + 3, 3, 3); } }
    // bodies, sorted by depth
    const bodies = []; if (!this.done) bodies.push({ y, d: () => me.down ? this.flame(g, this.self, x - cx, y - cy, true, me.down[1], me.down[2], this.flash.has(this.id)) : this.hero(g, this.self, x - cx, y - cy, this.demo ? me.a || this.demoAim() : this.aim, me.fl, Math.hypot(this.pred.x - this.prev.x, this.pred.y - this.prev.y) > .4, this.flash.has(this.id), me.ch * 24 / me.chm, true, null, me.gear[0]?.w, me.gear[0]?.tier, me.gear[4]?.j, (me.gear[1] ? me.gear[1].tier + 1 : 0) * 8 + (me.gear[2] ? me.gear[2].tier + 1 : 0), me.hv) });
    for (const e of this.lerpEnts('p', this.rk)) { const r = this.roster.get(e[0]); bodies.push({ y: e[2], d: () => e[9] ? this.flame(g, r, e[1] - cx, e[2] - cy, r.team === this.self.team, e[9], e[10], this.flash.has(e[0])) : this.hero(g, r, e[1] - cx, e[2] - cy, e[3], e[5], e[6], this.flash.has(e[0]), 0, r.team === this.self.team, e[4], e[7], e[8], e[11], e[12], e[13]) }); if (e[11] && !(e[5] & 2)) lit.push([e[1], e[2], 24, gemOf(e[11])]); if (!(e[5] & 2)) lit.push([e[1], e[2], e[9] ? 50 : 34, CLASSES[r.cls].color]); }
    for (const m of this.lerpEnts('m', this.rk)) { bodies.push({ y: m[3], d: () => { const s = sprite(m[1]), X = m[2] - cx | 0, Y = m[3] - cy | 0, hov = m[1] === 'bone' ? 0 : Math.sin(now * 5 + m[0]) * 2; g.fillStyle = '#00000066'; g.fillRect(X - (s.width >> 2), Y + (s.height >> 1) - 1, s.width >> 1, 2); g.drawImage(s, X - (s.width >> 1), Y - (s.height >> 1) + hov | 0); if (m[11] & 1) { const T = Y - (s.height >> 1) + hov - 4 | 0; g.strokeStyle = '#ffcf4a'; g.lineWidth = 1; g.beginPath(); g.ellipse(X + .5, Y + (s.height >> 1), (s.width >> 1) + 2, 3.5, 0, 0, TAU); g.stroke(); g.fillStyle = '#14060e'; g.fillRect(X - 5, T - 1, 11, 6); g.fillStyle = '#ffcf4a'; g.fillRect(X - 4, T + 2, 9, 2); for (const u of [-4, 0, 4]) g.fillRect(X + u, T, 1, 2); } if (m[11] & 2) for (let i = 0; i < 3; i++) { const u = now * 5 + i * TAU / 3; g.fillStyle = '#fff3b0'; g.fillRect(X + Math.cos(u) * 8 | 0, Y - (s.height >> 1) - 3 + Math.sin(u) * 3 | 0, 2, 2); } if (m[1] === 'pall' && !(m[11] & 2)) { g.save(); g.translate(X, Y); g.rotate(m[4]); g.fillStyle = '#110d14'; g.fillRect(9, -10, 6, 20); g.fillStyle = '#946038'; g.fillRect(10, -9, 4, 18); g.fillStyle = '#c9a256'; g.fillRect(11, -5, 2, 10); g.restore(); } if (m[7]) this.fire(g, X, Y, s.width >> 1); if (m[6] === this.self.team && !['skull', 'bone'].includes(m[1])) { g.strokeStyle = '#7fd08a'; g.lineWidth = 1; g.beginPath(); g.ellipse(X + .5, Y + (s.height >> 1), 8, 3, 0, 0, TAU); g.stroke(); } if (m[5] < 100 && m[1] !== 'bone') this.bar(g, X, Y - (s.height >> 1) - 6, m[5], MOBS[m[1]].boss ? 30 : 12, '#ff5d7c'); } }); if (m[1] !== 'bone') lit.push([m[2], m[3], 26, '#ff5d7c']); }
    bodies.sort((a, b) => a.y - b.y).forEach(b => b.d());
    for (const p of this.fx) { if (p.ring) { const t = 1 - p.l / p.L; g.globalAlpha = 1 - t; g.strokeStyle = p.c; g.lineWidth = 2; g.beginPath(); g.arc(p.x - cx, p.y - cy, p.r * (.3 + t * .7), 0, TAU); g.stroke(); g.globalAlpha = 1; } else { g.fillStyle = p.c; g.fillRect(p.x - cx | 0, p.y - cy | 0, p.l > .25 ? 2 : 1, p.l > .25 ? 2 : 1); } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .94; p.vy *= .94; p.l -= dt; } this.fx = this.fx.filter(p => p.l > 0);

    // the Gutter
    const z = L.z; g.fillStyle = '#2d0d3f99'; g.beginPath(); g.rect(0, 0, W, H); g.arc(z[0] - cx, z[1] - cy, z[2], 0, TAU, true); g.fill('evenodd'); g.fillStyle = '#c06bff'; const n = Math.min(720, z[2] * 1.4 | 0); for (let i = 0; i < n; i++) { const a = i / n * TAU, r = z[2] + Math.sin(i * 7.3 + now * 6) * 3, X = z[0] + Math.cos(a) * r - cx, Y = z[1] + Math.sin(a) * r - cy; if (X > -2 && Y > -2 && X < W && Y < H) g.fillRect(X | 0, Y | 0, 2, 2); }

    // sight and light
    const poly = new Path2D(), R = 252; for (let i = 0; i <= 420; i++) { const a = i / 420 * TAU, c = Math.cos(a), s = Math.sin(a); let d = 6; while (d < R && !solid(this.map, x + c * d, y + s * d)) d += 2; d = Math.min(R, d + 11); i ? poly.lineTo(x + c * d - cx, y + s * d - cy) : poly.moveTo(x + c * d - cx, y + s * d - cy); } poly.closePath();
    const out = Math.hypot(x - z[0], y - z[1]) > z[2], reach = (me.fl & 2 ? .7 : 1) * (out ? .6 : 1) * 245, fl = 1 + (calm ? 0 : Math.sin(now * 8) * .008);
    sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, W, H); sg.fillStyle = '#0d0710e0'; sg.fillRect(0, 0, W, H); sg.globalCompositeOperation = 'destination-out'; sg.save(); sg.clip(poly); sg.fillStyle = '#0000003c';
    for (const k of [1, .84, .69, .55, .42, .31]) { sg.beginPath(); sg.arc(x - cx, y - cy, reach * k * fl, 0, TAU); sg.fill(); } for (const q of lit) for (const k of [1, .7, .4]) { sg.beginPath(); sg.arc(q[0] - cx, q[1] - cy, q[2] * k, 0, TAU); sg.fill(); } sg.restore(); g.drawImage(shade, 0, 0);
    g.save(); g.clip(poly); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .05; g.fillStyle = '#ffb45a'; for (const k of [.7, .45, .25]) { g.beginPath(); g.arc(x - cx, y - cy, 150 * k * fl, 0, TAU); g.fill(); } for (const q of lit) { if (q[4]) continue; g.fillStyle = q[3]; for (const k of [1, .6]) { g.beginPath(); g.arc(q[0] - cx, q[1] - cy, q[2] * k, 0, TAU); g.fill(); } } g.restore();

    // bullets go over the darkness so they are always readable
    for (const b of this.bul.values()) {
      const bx = b.px + (b.x - b.px) * al, by = b.py + (b.y - b.py) * al; if (!vis(bx, by) || !los(this.map, x, y, bx, by)) continue; drawShot(g, b, bx - cx, by - cy, b.tm !== this.self.team);
    }
    for (const m of this.lerpEnts('m', this.rk)) this.tell(g, m, cx, cy);
    if (this.focus && !this.done) { g.fillStyle = '#fff'; g.fillRect(x - cx - 2 | 0, y - cy - 2 | 0, 5, 5); g.fillStyle = '#ff2d55'; g.fillRect(x - cx - 1 | 0, y - cy - 1 | 0, 3, 3); }
    for (const q of this.nums) { q.t += dt; digits(g, q.v, q.x - cx | 0, q.y - cy - q.t * 22 | 0, q.c); } this.nums = this.nums.filter(q => q.t < .7);
    if (me.down && !this.demo && !this.done) { g.fillStyle = '#0c060a66'; g.fillRect(0, 0, W, H); }
    if (this.hurtT && !this.demo) { g.fillStyle = `rgba(200,30,50,${this.hurtT / 40})`; g.fillRect(0, 0, W, H); }
    if (this.fade > 0) { g.globalAlpha = Math.min(1, this.fade); g.fillStyle = '#0a0608'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; this.fade -= dt * .9; }
    if (this.demo) return;
    for (const c of this.cues) { c.t -= dt; g.globalAlpha = Math.max(0, Math.min(1, c.t * 1.6)); g.strokeStyle = '#14060e'; g.lineWidth = 5; g.beginPath(); g.arc(x - cx, y - cy, 58, c.a - .24, c.a + .24); g.stroke(); g.strokeStyle = { climb: '#fff3b0', step: '#e9e2c9', loot: '#ffcf4a', camp: '#ff8a2a', fight: '#ff5d7c' }[c.k]; g.lineWidth = 3; g.beginPath(); g.arc(x - cx, y - cy, 58, c.a - .22, c.a + .22); g.stroke(); g.globalAlpha = 1; } this.cues = this.cues.filter(c => c.t > 0);
    // pointers to lit flues
    for (const [, fx, fy, st, dn] of [...L.f.map(f => [...f, 0]), ...(L.w || []).map(w => [...w, 0, 1]), ...L.p.filter(p => p[9] && this.roster.get(p[0]).team === this.self.team).map(p => [p[0], p[1], p[2], 0, 2])]) { if (st === 2) continue; const X = fx - cx, Y = fy - cy; if (X > 12 && Y > 12 && X < W - 12 && Y < H - 12) continue; const a = Math.atan2(fy - y, fx - x), k = Math.min((W / 2 - 16) / Math.abs(Math.cos(a)), (H / 2 - 16) / Math.abs(Math.sin(a))), px = W / 2 + Math.cos(a) * k, py = H / 2 + Math.sin(a) * k; g.save(); g.translate(px | 0, py | 0); g.rotate(a); g.fillStyle = '#1a0a08'; g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -7); g.lineTo(-6, 7); g.fill(); g.fillStyle = dn === 2 ? (Math.sin(now * 9) > 0 ? '#ff5a3a' : '#ffb13d') : dn ? '#6fd6c4' : '#ffe07a'; g.beginPath(); g.moveTo(6, 0); g.lineTo(-4, -4); g.lineTo(-4, 4); g.fill(); g.restore(); }
    if (me.cs && !this.done) this.bar(g, x - cx | 0, y - cy - 20 | 0, me.cs * 100, 24, '#ff9a3a');
    if (me.rest && !this.done && !calm && Math.random() < dt * 5) this.fx.push({ x: x + Math.random() * 14 - 7, y: y - 2, vx: 0, vy: -22, l: .6, c: '#8fe08a' });
    if (me.hold && !this.done) { const t = me.hold / (TICK * (me.hf ? this.rules.flueHold : this.rules.chestHold)); this.bar(g, x - cx | 0, y - cy - 20 | 0, t * 100, 24, me.hf === 2 ? '#6fd6c4' : '#ffe07a'); }
    if (!this.done && (pad.on || $('bag').hidden)) { const X = (pad.on ? this.sx + Math.cos(this.aim) * 72 : mouse.x) | 0, Y = (pad.on ? this.sy + Math.sin(this.aim) * 72 : mouse.y) | 0, s = 4 + (me.ch ? 4 - me.ch * 4 / me.chm : 0) | 0; g.fillStyle = '#14060e'; g.fillRect(X - s - 4, Y - 1, 5, 3); g.fillRect(X + s, Y - 1, 5, 3); g.fillRect(X - 1, Y - s - 4, 3, 5); g.fillRect(X - 1, Y + s, 3, 5); g.fillStyle = '#fff6d8'; g.fillRect(X - s - 3, Y, 3, 1); g.fillRect(X + s + 1, Y, 3, 1); g.fillRect(X, Y - s - 3, 1, 3); g.fillRect(X, Y + s + 1, 1, 3); g.fillRect(X, Y, 1, 1); }
    this.hud(dt, x, y); this.ground(L, x, y);
  }
  demoAim() { const q = [...this.bul.values()].filter(b => b.tm === this.self.team).pop(); if (q && Math.hypot(q.x - this.pred.x, q.y - this.pred.y) < 80) this.da = q.a; else if (Math.hypot(this.pred.x - this.prev.x, this.pred.y - this.prev.y) > .5) this.da = Math.atan2(this.pred.y - this.prev.y, this.pred.x - this.prev.x); return this.da || 0; }
  bar(g, x, y, v, w, c) { g.fillStyle = '#14060e'; g.fillRect(x - w / 2 - 1 | 0, y - 1 | 0, w + 2, 4); g.fillStyle = c; g.fillRect(x - w / 2 | 0, y | 0, Math.round(w * Math.min(1, v / 100)), 2); }
  // guttering: all that is left is a small flame in your class colour
  flame(g, r, x, y, ally, left, relit, hit) {
    const now = performance.now() / 1000, X = Math.round(x), Y = Math.round(y), f = Math.sin(now * 14 + X) > 0 ? 1 : 0, h = 4 + Math.round(left * 6), q = (c, u, v, w, t) => { g.fillStyle = c; g.fillRect(X + u, Y + v, w, t); };
    q('#00000070', -6, 6, 13, 3); q('#1a1013', -5, 2, 11, 6); q(footColor[r.cls], -4, 3, 9, 4); q(CLASSES[r.cls].color, -4, 3, 9, 1);
    q('#1a1013', -3, 1 - h - f, 7, h + 2); q(hit ? '#fff' : '#e0552a', -2, 2 - h - f, 5, h); q('#ffb13d', -1, 4 - h, 3, h - 2); q('#fff3b0', 0, 2 - (h >> 1), 1, h >> 1);
    g.lineWidth = 2; g.strokeStyle = '#14060e'; g.beginPath(); g.arc(X + .5, Y, 15, 0, TAU); g.stroke(); g.strokeStyle = relit ? '#ffe9a0' : ally ? '#ff8a3a' : '#ff4f6a'; g.beginPath(); g.arc(X + .5, Y, 15, -TAU / 4, -TAU / 4 + TAU * (relit || left)); g.stroke();
  }
  fire(g, X, Y, w) { const now = performance.now() / 70 | 0; for (let i = 0; i < 5; i++) { const h = (now + i * 5) % 11; g.fillStyle = h > 6 ? '#c8371f' : i % 2 ? '#ffb13d' : '#ff6a2a'; g.fillRect(X - w + (i * 7 + (now >> 3)) % (w * 2) | 0, Y + 5 - h | 0, 2, h > 6 ? 1 : 3); } }
  // a heavy attack being wound up: a ring closes in and the line it will take lights up
  windup(g, X, Y, a, t, ally) { const c = t >= 1 ? '#ffffff' : ally ? '#ffe07a' : '#ff5a5a', al = g.globalAlpha; g.strokeStyle = c; g.lineWidth = t >= 1 ? 2 : 1; g.beginPath(); g.arc(X, Y, 24 - t * 12, 0, TAU); g.stroke(); g.fillStyle = c; g.globalAlpha = al * .85; for (let i = 0; i < 9 * t; i++) g.fillRect(X + Math.cos(a) * (14 + i * 6) - 1 | 0, Y + Math.sin(a) * (14 + i * 6) - 1 | 0, 2, 2); g.globalAlpha = al; }
  // plate shows on the shoulders and tread on the feet, in the colour of their rarity, so you can size someone up before a fight
  armor(g, X, Y, bob, arm) {
    const p = arm >> 3 && TIER_COLOR[(arm >> 3) - 1], t = arm & 7 && TIER_COLOR[(arm & 7) - 1], q = (c, x, y, w, h) => { g.fillStyle = '#14060e'; g.fillRect(X + x - 1, Y + y - 1, w + 2, h + 2); g.fillStyle = c; g.fillRect(X + x, Y + y, w, h); };
    if (p) { q(p, -7, 1 - bob, 3, 3); q(p, 5, 1 - bob, 3, 3); g.fillStyle = '#ffffffa0'; g.fillRect(X - 7, Y + 1 - bob, 2, 1); g.fillRect(X + 5, Y + 1 - bob, 2, 1); } if (t) { g.fillStyle = t; g.fillRect(X - 4, Y + 7, 3, 1); g.fillRect(X + 1, Y + 7, 3, 1); g.fillRect(X - 4, Y + 6, 1, 1); g.fillRect(X + 3, Y + 6, 1, 1); }
  }
  // Where a monster is about to strike. It fills up, then it happens
  tell(g, m, cx, cy) {
    const k = m[8]; if (!k) return; const X = m[2] - cx, Y = m[3] - cy, t = m[9], a = m[10], foe = m[6] !== this.self.team, c = foe ? '255,70,80' : '127,208,138'; g.save(); g.translate(X, Y); g.rotate(a); g.lineWidth = 1; g.strokeStyle = `rgba(${c},.9)`;
    const shape = s => { g.beginPath(); if (k === 1) g.rect(4, -7, 94 * s, 14); else if (k === 4) g.arc(0, 0, 84 * s, 0, TAU); else { const w = k === 3 ? .72 : .58, R = (k === 3 ? 84 : 110) * s; g.moveTo(0, 0); g.arc(0, 0, R, -w, w); g.closePath(); } }; shape(1); g.fillStyle = `rgba(${c},.13)`; g.fill(); g.stroke(); shape(t); g.fillStyle = `rgba(${c},.3)`; g.fill(); g.restore();
    g.fillStyle = '#14060e'; g.fillRect(X - 2 | 0, Y - 19 | 0, 4, 9); g.fillStyle = foe ? '#ffe07a' : '#b6f0a0'; g.fillRect(X - 1 | 0, Y - 18 | 0, 2, 4); g.fillRect(X - 1 | 0, Y - 13 | 0, 2, 2);
  }
  // a necklace glows under its wearer, in its own colour, so others can learn what they face
  aura(g, X, Y, j) { const t = performance.now() / 1000, c = gemOf(j); g.strokeStyle = c; g.lineWidth = 1; const al = g.globalAlpha; g.globalAlpha = al * (.55 + Math.sin(t * 3) * .25); g.beginPath(); g.ellipse(X + .5, Y + 7, 10 + Math.sin(t * 3), 4.5, 0, 0, TAU); g.stroke(); g.fillStyle = c; for (let i = 0; i < 4; i++) { const h = (t * 14 + i * 5) % 18; g.globalAlpha = al * (1 - h / 18); g.fillRect(X - 8 + (i * 5 + 2) % 17, Y + 6 - h | 0, 1, 2); } g.globalAlpha = al; }
  hero(g, r, x, y, a, fl, moving, hit, ch, ally, hp, wp, wt, nk, arm = 0, hv = 0) {
    const now = performance.now() / 1000, X = Math.round(x), Y = Math.round(y), bob = moving ? Math.abs(Math.sin(now * 11)) * 2 | 0 : Math.sin(now * 2.4) > .6 ? 1 : 0, left = Math.cos(a) < 0, s = sprite(r.cls, hit ? '#fff6e8' : ''), up = Math.sin(a) < -.3, st = moving ? Math.sin(now * 11) : 0;
    g.globalAlpha = fl & 2 ? .35 : fl & 128 && Math.sin(now * 20) > 0 ? .55 : 1; g.fillStyle = '#00000070'; g.fillRect(X - 5, Y + 6, 11, 3); g.fillStyle = footColor[r.cls]; g.fillRect(X - 4, Y + 5 - (st > .3 ? 1 : 0), 3, 3); g.fillRect(X + 1, Y + 5 - (st < -.3 ? 1 : 0), 3, 3);
    if (nk) this.aura(g, X, Y, nk);
    if (!ally) { g.strokeStyle = '#ff4f6a'; g.lineWidth = 1; g.beginPath(); g.ellipse(X + .5, Y + 7.5, 9, 4, 0, 0, TAU); g.stroke(); }
    if (up) this.weapon(g, r.cls, X, Y, a, ch, wp, wt); g.save(); g.translate(X, Y - 7 - bob); if (left) g.scale(-1, 1); if (fl & 2048) { g.translate(0, 9); g.rotate(now * 27 % TAU); g.drawImage(s, -7, -8, 14, 15); } else g.drawImage(s, -7, 0); g.restore(); if (fl & 2048) { g.fillStyle = '#c9b79a90'; for (let i = 0; i < 4; i++) g.fillRect(X - 8 + (i * 5 + now * 60) % 16, Y + 6 - i % 2 * 2, 3, 2); } else this.armor(g, X, Y, bob, arm); if (fl & 4096) { g.save(); g.translate(X, Y); g.rotate(a); g.fillStyle = '#14060e'; g.fillRect(8, -10, 7, 20); g.fillStyle = '#c9a256'; g.fillRect(9, -9, 5, 18); g.fillStyle = '#ffe9a0'; g.fillRect(9, -9, 2, 18); g.fillStyle = '#7c5a24'; g.fillRect(11, -3, 3, 6); g.restore(); g.strokeStyle = '#fff3c4a0'; g.lineWidth = 1; g.beginPath(); g.arc(X, Y, 17, a - 1.15, a + 1.15); g.stroke(); } if (hv) this.windup(g, X, Y, a, hv, ally); if (fl & 8192 && now * 12 % 2 > 1) { g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.beginPath(); g.arc(X, Y, 11, 0, TAU); g.stroke(); } if (!up) this.weapon(g, r.cls, X, Y, a, ch, wp, wt);
    if (fl & 1) { g.strokeStyle = '#fff3c4'; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, 14, a - 1.25, a + 1.25); g.stroke(); } if (fl & 16) { g.fillStyle = '#8fae4a'; g.fillRect(X - 6, Y + 4, 13, 2); } if (fl & 4) { g.fillStyle = '#e0435a'; g.fillRect(X - 1, Y - 14 - (now * 12 % 5) | 0, 3, 3); }
    if (nk) { g.fillStyle = '#14060e'; g.fillRect(X - 1, Y + 1 - bob, 3, 3); g.fillStyle = gemOf(nk); g.fillRect(X, Y + 2 - bob, 1, 1); } if (fl & 512) this.fire(g, X, Y, 6); if (fl & 1024) for (let i = 0; i < 4; i++) { const q = (now * 2.2 + i * .25) % 1; g.fillStyle = i % 2 ? '#fff3b0' : '#ffcf4a'; if (q < .5) g.fillRect(X - 9 + (i * 13 + (now * 2.2 + i * .25 | 0) * 7) % 19, Y - 8 + (i * 11 + (now * 2.2 | 0) * 5) % 16, 2, 2); }
    g.globalAlpha = 1; if (hp !== null) this.bar(g, X, Y - 13, hp, 16, ally ? '#7fd08a' : '#ff5d7c');
  }
  weapon(g, cls, x, y, a, ch, wp, wt) {
    if (wp) { // the icon points up and right, so turn it 45 degrees further
      const s = icon(0, wt || 1, wp), two = wp === 'hooks' || wp === 'crescents'; g.save(); g.translate(Math.round(x + Math.cos(a) * 8), Math.round(y + 1 + Math.sin(a) * 7)); g.rotate(a + Math.PI / 4);
      if (two) { g.drawImage(s, -8, -8); g.drawImage(s, -2, -2); } else g.drawImage(s, -5, -6); g.restore();
      if (ch) { g.save(); g.translate(x + Math.cos(a) * 6, y + 1 + Math.sin(a) * 5); g.rotate(a); g.fillStyle = ch >= 24 ? '#fff' : '#b6e36a'; for (const o of wp === 'nock' ? [-3, 0, 3] : [0]) g.fillRect(2 - ch / 24 * 5, o - 1, 9, 1.5); g.restore(); } return;
    }
    g.save(); g.translate(x + Math.cos(a) * 6, y + 1 + Math.sin(a) * 5); g.rotate(a); const q = (c, X, Y, w, h) => { g.fillStyle = c; g.fillRect(X, Y, w, h); };
    if (cls === 'warden') { q('#1a1013', -2, -2, 9, 4); q('#6b4226', -1, -1, 6, 2); q('#1a1013', 5, -5, 6, 10); q('#c9a256', 6, -4, 4, 8); }
    if (cls === 'cinder') { q('#1a1013', -4, -2, 13, 3); q('#7a4a2c', -3, -1, 10, 1); q('#ff8a3a', 8, -2, 3, 3); q('#fff0b0', 9, -1, 1, 1); }
    if (cls === 'fletcher') { g.strokeStyle = '#1a1013'; g.lineWidth = 3; g.beginPath(); g.arc(-1, 0, 7, -1.2, 1.2); g.stroke(); g.strokeStyle = '#b98a52'; g.lineWidth = 1.4; g.stroke(); const p = ch / 24 * 5; g.strokeStyle = '#e9e2c9'; g.lineWidth = 1; g.beginPath(); g.moveTo(1.5, -6.5); g.lineTo(1.5 - p, 0); g.lineTo(1.5, 6.5); g.stroke(); if (ch) q(ch >= 24 ? '#fff' : '#b6e36a', 1 - p, -1, 9, 1.5); }
    if (cls === 'snuffer') for (const s of [-4, 3]) { q('#120f1c', -1, s - 1, 8, 3); q('#dfe3f0', 1, s, 5, 1); }
    if (cls === 'lampwright') { q('#150c0a', -2, -2, 10, 4); q('#a08a55', -1, -1, 5, 2); q('#ffe98a', 4, -1, 3, 2); }
    if (cls === 'piper') { q('#0f1a1b', -2, -3, 10, 6); q('#e9e2c9', -1, -2, 8, 2); q('#bdb394', -1, 1, 6, 1); }
    g.restore();
  }
  squad(L) { // teammates on this floor, with health or time left
    const mates = L.p.filter(p => this.roster.get(p[0]).team === this.self.team), key = mates.map(p => `${p[0]}:${p[4]}:${p[9]}:${p[10]}`).join(); if (key === this.sk) return; this.sk = key;
    $('mates').replaceChildren(...mates.map(p => { const m = this.roster.get(p[0]), bar = el('div', { className: 'track' }, el('i')), low = p[9]; bar.firstChild.style.width = (low ? (p[10] || p[9]) * 100 : p[4]) + '%'; return el('div', { className: 'mate' + (low ? p[10] ? ' relit' : ' low' : '') }, portrait(p[0] && m.cls), el('div', {}, el('span', { textContent: m.name + (low ? p[10] ? ', relighting' : ', guttering' : '') }), bar)); }));
  }
  hud(dt) {
    const L = this.last, me = L.me, c = CLASSES[this.self.cls], set = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };
    const left = Math.max(0, this.rules.length - L.k / TICK); set('clock', `${left / 60 | 0}:${String(left % 60 | 0).padStart(2, '0')}`); this.sayT -= dt;
    const z = L.z, out = Math.hypot(me.x - z[0], me.y - z[1]) > z[2], t = L.k / TICK; const aid = L.p.find(p => p[10] && this.roster.get(p[0]).team === this.self.team && Math.hypot(p[1] - me.x, p[2] - me.y) < 24); set('note', me.cs && !me.down ? (L.a || []).some(a => Math.hypot(a[1] - me.x, a[2] - me.y) < 24) ? 'Putting the fire out' : 'Building a fire. Stand still' : me.down ? (me.down[2] ? 'Hold on, you are being relit' : `You are guttering. Crawl to a teammate: ${me.down[0]}s`) : aid ? `Relighting ${this.roster.get(aid[0]).name}. Stay close` : out ? 'You are in the dark. Get back inside the circle' : me.hf === 2 && me.hold ? 'Climbing down. Step away to stay' : this.sayT > 0 ? this.say : L.f.some(f => f[3] < 2) ? (L.w?.length ? 'Flue to escape, well to go deeper' : 'Stand in a flue to escape') : t < this.rules.flueFirst ? `First flue in ${Math.ceil(this.rules.flueFirst - t)}s` : `Next flue in ${Math.ceil(this.rules.flueEvery - (t - this.rules.flueFirst) % this.rules.flueEvery)}s`);
    $('note').style.color = out ? '#ff9cae' : ''; set('left', `${FLOORS[this.floor].name}\n${L.n} alive`); set('hpn', me.down ? 'Guttering' : `${Math.ceil(me.hp)} / ${me.max}`); this.squad(L); if (me.gold !== this.gold) { const e = $('gold'); e.replaceChildren(coin(0), ` ${me.gold}`); e.setAttribute('aria-label', `${me.gold} gold carried`); if (this.gold !== undefined && !calm) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } this.gold = me.gold; } $('hpf').style.width = (me.down ? me.down[2] || me.down[1] : me.hp / me.max) * 100 + '%'; $('hpf').style.background = me.down ? me.down[2] ? '#ffe9a0' : '#ff8a3a' : '';
    if (!$('bag').hidden) bagUI(me); if (this.offer && (this.offer.t -= dt) <= 0) { this.offer = null; offerUI(this); } const gk = JSON.stringify(me.gear); if (gk !== this.gk) { this.gk = gk; $('jewels').replaceChildren(...me.gear.slice(4).filter(Boolean).map(it => { const s = el('span', { textContent: JEWELS[it.j].name }); s.prepend(copy(icon(it.slot, it.tier, it.j))); return s; })); $('gear').replaceChildren(...me.gear.slice(0, 4).map((it, i) => { const v = it ? it.tier : 'n'; const s = document.createElement('span'); s.className = 't' + v; s.textContent = `${it?.w ? WEAPONS[it.w].name : SLOTS[i].name}`; return s; })); }
    for (const [id, cd, max, txt] of [['bQ', me.cQ, me.xQ, c[me.sk[0]].name], ['bE', me.cE, me.xE, c[me.sk[1]].name]]) { const e = $(id); e.classList.toggle('ready', !cd); e.children[1].textContent = cd ? (cd / TICK).toFixed(cd < 30 ? 1 : 0) : txt; e.children[2].style.height = cd / max * 100 + '%'; }
    { const e = $('bH'); e.classList.toggle('ready', !me.cH); e.children[1].textContent = me.cH ? (me.cH / TICK).toFixed(1) : me.hv >= 1 ? 'Let go' : 'Heavy'; e.children[2].style.height = me.cH / TICK / HEAVY.cd * 100 + '%'; }
    { const e = $('bR'), w = me.gm >= 0, n = w ? me.gm : Math.max(me.ro > 0 ? 1 : me.rt, 0); e.classList.toggle('ready', w ? me.gd > 0 : me.ro > 0); e.children[1].textContent = w ? (me.gd ? 'Block' : 'Broken') : `Roll ×${me.ro}`; e.children[2].style.height = (1 - n) * 100 + '%'; }
    $('bF').classList.toggle('ready', me.dr > 0); $('bF').children[1].textContent = `Drink ×${me.dr}`; { const near = (L.a || []).some(a => Math.hypot(a[1] - me.x, a[2] - me.y) < CAMP.reach); $('bC').classList.toggle('ready', me.ck > 0 || me.rest > 0); $('bC').children[1].textContent = me.rest ? 'Resting' : near && me.hp < me.max ? 'Sit still' : `Camp ×${me.ck}`; }
    for (const f of this.feed) f.t -= dt; this.feed = this.feed.filter(f => f.t > 0); set('feed', this.feed.map(f => f.s).join('\n')); $('feed').style.whiteSpace = 'pre'; for (const f of this.gets) f.t -= dt; this.gets = this.gets.filter(f => f.t > 0); const gs = this.gets.map(f => f.s).join('|'); if (gs !== this.gs) { this.gs = gs; $('gets').replaceChildren(...this.gets.map(f => { const d = document.createElement('div'); d.className = 't' + f.c; d.textContent = f.s; return d; })); }
    const m = $('mini').getContext('2d'); m.imageSmoothingEnabled = false; m.clearRect(0, 0, 128, 128); m.drawImage(this.mini, 0, 0, 128, 128); const q = 2 / TILE; m.fillStyle = '#7a2fa866'; m.beginPath(); m.rect(0, 0, 128, 128); m.arc(z[0] * q, z[1] * q, z[2] * q, 0, TAU, true); m.fill('evenodd');
    const dot = (X, Y, col, s = 4) => { m.fillStyle = '#14060e'; m.fillRect(X * q - s / 2 - 1, Y * q - s / 2 - 1, s + 2, s + 2); m.fillStyle = col; m.fillRect(X * q - s / 2, Y * q - s / 2, s, s); };
    for (const h of this.chests) if (this.seen.has(h[0]) && !L.c.includes(h[0])) dot(h[1], h[2], '#c98a2e', 2); for (const f of L.f) if (f[3] < 2) dot(f[1], f[2], Math.sin(performance.now() / 150) > 0 ? '#fff6cf' : '#ffcf4a', 5); for (const i of L.i) if (i[9] && i[1] === 'gear') dot(i[2], i[3], '#8fd8ff', 3); for (const w of L.w || []) dot(w[1], w[2], '#6fd6c4', 5); for (const p of L.p) { const ours = this.roster.get(p[0]).team === this.self.team; dot(p[1], p[2], !ours ? '#ff4f6a' : p[9] ? (Math.sin(performance.now() / 110) > 0 ? '#ff5a3a' : '#ffe07a') : '#7fd08a', p[9] && ours ? 6 : 3); } dot(me.x, me.y, '#fff', 4);
  }
}

// ---------------------------------------------------------------- menu
const BOT_NAMES = ['Osric', 'Maud', 'Tibb', 'Hesper', 'Corvin', 'Wren', 'Aldous', 'Nettle', 'Piers', 'Sable', 'Godwin', 'Ivo'];
// ---------------------------------------------------------------- online
// One connection for the whole visit: saves, lobby and raids. If it drops, it keeps trying and puts you back in your raid.
const hex = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const session = (k, make) => { try { let v = sessionStorage.getItem('wickfall.' + k); if (!v && make) sessionStorage.setItem('wickfall.' + k, v = make()); return v; } catch { return make ? (session[k] ||= make()) : null; } };
const net = {
  on: false, ws: null, n: 0, waits: new Map(), tries: 0, stop: false,
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); },
  ask(o, after) { const n = ++this.n; if (after) this.waits.set(n, after); this.send({ t: 'op', op: o, n }); },
  token() { let t = session('guest') || store.get('token', ''); if (!t) store.set('token', t = hex()); return t; },
  connect() {
    const ws = this.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => this.send({ t: 'hi', token: this.token(), tab: session('tab', hex) }); ws.onmessage = e => this.hear(JSON.parse(e.data));
    ws.onclose = () => { if (ws !== this.ws || this.stop) return; this.waits.clear(); this.tries++; const raid = game && !game.demo && !game.done; if (raid || !$('lobby').hidden) { show(raid ? 'hud lost' : 'menu lost'); } $('neterr').textContent = 'Not connected. Trying again.'; setTimeout(() => this.connect(), Math.min(4000, 400 + this.tries * 400)); };
  },
  hear(m) {
    if (m.t === 's') { if (game && !game.demo) game.receive(m); return; }
    if (m.t === 'profile') { const first = this.tries || !this.ready; this.ready = true; this.tries = 0; P = m.P; $('neterr').textContent = ''; if (!$('menu').hidden) menu(); const f = this.waits.get(m.done); this.waits.delete(m.done); f?.(); if (first && !$('lost').hidden) this.back = setTimeout(home, 600); return; } // nothing to rejoin: back to the menu
    if (m.t === 'go') { clearTimeout(this.back); begin(new NetLink()); game.receive(m); return; }
    if (m.t === 'missed') { clearTimeout(this.back); if (m.live && game && !game.demo) { game.done = m.res; finish(m.res); } else { show('menu'); ending(m.res); } return; }
    if (m.t === 'lobby') { show('lobby'); $('lobt').textContent = m.in === null ? `Room "${m.code}". Anyone can start when everyone is here. Empty seats are filled with bots.` : `Starts in ${m.in}s. Empty seats are filled with bots.`; $('loblist').replaceChildren(...m.who.map(w => el('li', {}, el('span', { textContent: w[0] + (w[2] ? ` (${w[2]})` : '') + (w[3] ? ', with bots' : '') }), el('span', { textContent: CLASSES[w[1]].name })))); return; }
    if (m.t === 'busy') { session('guest', hex); this.ws.onclose = null; this.ws.close(); return this.connect(); } // a second window plays as a separate character
    if (m.t === 'replaced') { this.stop = true; home(); $('neterr').textContent = 'You opened Wickfall in another window. Refresh to play here.'; return; }
    if (m.t === 'crash') { home(); $('neterr').textContent = 'That raid broke and was stopped. Your gear was returned.'; }
  },
  join() { wake(); mode = 'net'; sel = null; for (const k of ['name', 'room', 'squad']) store.set(k, $(k).value.trim()); if (this.ws?.readyState !== 1) return void ($('neterr').textContent = 'Not connected. Trying again.'); this.send({ t: 'join', name: $('name').value, room: $('room').value, squad: $('squad').value, cls: pick, fill: $('trio').checked }); },
};
const TABS = ['Skills', 'Gear', 'Controls'];
let pick = store.get('cls', 'cinder'), mode = 'solo', tab = 'Skills', sel = null; if (!Object.hasOwn(CLASSES, pick)) pick = 'cinder';
const trying = new URLSearchParams(location.search).has('vault'); // ?vault = one of every special piece, nothing saved
let P = trying ? vault() : loadProfile(store.get('profile', null), pick); const me = () => P.chars[pick]; if (trying) { tab = 'Gear'; $('trial').hidden = false; }
const save = () => { if (!net.on && !trying) store.set('profile', P); };
// Ask for a change. Solo it happens here; online the server does it and answers with the new save
function op(o, after) { o = { cls: pick, ...o }; if (net.on) return net.ask(o, after); if (apply(P, o)) { save(); menu(); after?.(); } }
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const copy = c => { const d = cv(c.width, c.height); d.getContext('2d').drawImage(c, 0, 0); return d; }, loadout = id => P.load[id] || ['q', 'e'];
function portrait(id) { const c = cv(14, 16), g = c.getContext('2d'); g.drawImage(sprite(id), 0, 0); g.fillStyle = footColor[id]; g.fillRect(3, 13, 3, 3); g.fillRect(8, 13, 3, 3); return c; }
const ARROW = { up: '▲', down: '▼', mix: '◆', same: '=', other: '', sealed: '' }, VERDICT = { up: 'Better than what you wear', down: 'Worse than what you wear', mix: 'A trade-off', same: 'Same as what you wear', other: '', sealed: '' };
// The one item card: name, each roll with a bar for how good it is, then what would change if you wore it
// Everything you fight with. Pass a piece to preview wearing it: changed rows turn green or red
function sheet(id, cls, gear, it) {
  const worn = it && gear.some(g => g && JSON.stringify(g) === JSON.stringify(it)), next = it && !worn && fits(it, cls) ? gear.map((g, s) => s === placeFor(gear, it) ? it : g) : null, now = totals(cls, gear), then = next && totals(cls, next);
  $(id).replaceChildren(el('div', { className: 'shead', textContent: next ? `If you wear ${itemName(it)}` : `${CLASSES[cls].name} stats` }), ...now.map((r, i) => { const n = then?.[i], d = n && n.text !== r.text ? (n.v > r.v ? 'u' : 'd') : ''; return el('div', { title: r.note, className: 'srow ' + d + (r.v || d ? '' : ' nil') }, el('span', { textContent: r.label }), el('b', { textContent: d ? `${r.text} → ${n.text} ${d === 'u' ? '▲' : '▼'}` : r.text }), el('small', { textContent: r.note, className: next ? 'hush' : '' })); }));
}
const coin = kind => { const c = cv(9, 9), g = c.getContext('2d'), q = (f, x, y, w, h) => { g.fillStyle = f; g.fillRect(x, y, w, h); }; if (kind) { q('#26151a', 1, 2, 7, 6); q('#8f9c9a', 2, 3, 5, 4); q('#d8dedb', 2, 3, 3, 2); q('#26151a', 4, 1, 4, 3); q('#b4bcc4', 5, 2, 2, 2); } else { q('#26151a', 2, 0, 5, 9); q('#26151a', 0, 2, 9, 5); q('#26151a', 1, 1, 7, 7); q('#ffcf4a', 2, 1, 5, 7); q('#ffcf4a', 1, 2, 7, 5); q('#fff3b0', 3, 2, 1, 5); q('#b87a1c', 5, 3, 1, 3); } c.className = 'coin'; return c; };
function card(it, gear, cls, worn, brief) {
  const c = compare(cls, gear, it), same = worn || gear.some(g => g && JSON.stringify(g) === JSON.stringify(it));
  const out = [el('div', { className: 'cname c' + it.tier, textContent: itemName(it) + (starred(it) ? ' ★' : '') })];
  if (it.j && !it.sealed) { const J = JEWELS[it.j]; out.push(el('div', { className: 'kind', textContent: J.cls ? `${CLASSES[J.cls].name} necklace` : 'Ring, for any class' }), el('div', { textContent: J.text + '.' })); if (J.cost) out.push(el('div', { className: 'cost', textContent: J.cost + '.' })); }
  if (WEAPONS[it.w]?.legend && !it.sealed) out.push(el('div', { className: 'kind', textContent: 'Super rare weapon' }));
  if (it.sealed) out.push(el('div', { textContent: `${itemText(it)}. ${it.slot > 3 ? '' : 'Always a good roll. '}Sells unopened for ${worth(it)} gold.` }));
  if (it.w && !it.sealed) out.push(el('div', { textContent: `${fits(it, cls) ? '' : CLASSES[WEAPONS[it.w].cls].name + ' only. '}${WEAPONS[it.w].text}.` }));
  for (const l of lines(it)) { const bar = el('span', { className: 'roll' + (l.q >= STAR ? ' top' : '') }, el('i')); bar.firstChild.style.width = Math.max(4, l.q * 100) + '%'; bar.title = `Roll ${Math.round(l.q * 100)} of 100`; out.push(el('div', { className: 'line' }, el('span', { textContent: l.text }), bar)); }
  if (same) out.push(el('div', { className: 'vs', textContent: 'You are wearing this.' }));
  else if (it.j) { const on = gear[placeFor(gear, it)]; if (on && c.verdict !== 'other') out.push(el('div', { className: 'vs v-mix', textContent: `◆ Takes the place of ${itemName(on)}` })); }
  else if (VERDICT[c.verdict]) out.push(el('div', { className: 'vs v-' + c.verdict, textContent: `${ARROW[c.verdict]} ${VERDICT[c.verdict]}` }), ...(brief ? [] : c.rows).map(r => el('div', { className: 'cmp ' + (r.up ? 'u' : 'd') }, el('span', { textContent: r.label }), el('span', { textContent: `${r.from} → ${r.to} ${r.up ? '▲' : '▼'}` }))));
  return out;
}
function offerUI(g) { const o = g.offer, box = $('offer'); box.hidden = !o; if (!o) return; const c = compare(g.self.cls, g.last.me.gear, o.it); box.replaceChildren(...card(o.it, o.worn ? g.last.me.gear.map(i => JSON.stringify(i) === JSON.stringify(o.it) ? null : i) : g.last.me.gear, g.self.cls), el('div', { className: 'hint', textContent: o.worn ? 'Now wearing it.' : o.it.sealed ? 'In your bag. Get it out alive.' : c.verdict === 'other' ? 'In your bag, for another class or to sell.' : `In your bag. ${pad.on ? 'D-pad up' : 'R'} to wear it now.` })); }
function cell(it, label, tip, click, alt) {
  const b = el('button', { className: 'it' + (it ? ' r' + it.tier : '') + (it && !it.sealed && !fits(it, pick) ? ' off' : '') + (it?.sealed ? ' sealed' : '') + (it && starred(it) ? ' star' : ''), onclick: it ? e => e.shiftKey && tip !== 'none' ? alt?.() : click(e) : null, oncontextmenu: e => { e.preventDefault(); if (it) (tip !== 'none' && e.isTrusted ? click : alt)?.(); } }, it ? copy(icon(it.slot, it.tier, it.w || it.j, it.sealed)) : label);
  b.setAttribute('aria-label', it ? `${itemName(it)}, ${itemText(it)}` : label || 'Empty'); const say = () => { if (!it) return; if (tip === 'none') return sheet('stats', pick, me().worn, it); $(tip).replaceChildren(...card(it, game.last.me.gear, game.self.cls, false, true)); sheet('bstats', game.self.cls, game.last.me.gear, it); $('bstats').hidden = !!it.j; }; b.onpointerenter = say; b.onfocus = say; b.onpointerleave = () => { if (tip === 'none') return restat(); $('bstats').hidden = false; sheet('bstats', game.self.cls, game.last.me.gear); }; return b;
}
if (!P.shop.length) P.shop = makeStock(pick);
// ---- skills tab: every row plays its skill for real, with your weapon and your passives
let stages = [];
const actor = { weapon: Game.prototype.weapon, bar: Game.prototype.bar, armor: Game.prototype.armor, aura: Game.prototype.aura, windup: Game.prototype.windup, fire: Game.prototype.fire }, act1 = (...a) => Game.prototype.hero.apply(actor, a);
function skillTab(c, L) {
  const C = me(), gun = C.worn[0], T = Object.fromEntries(totals(pick, C.worn).map(t => [t.label, t.text])), cool = statsOf(C.worn).cool; stages = [];
  const stage = k => { const v = el('canvas', { className: 'stage' }); v.setAttribute('role', 'img'); v.setAttribute('aria-label', 'Preview'); stages.push(new Preview(v, pick, k, C.perks, gun, act1, C.worn[NECK])); return v; };
  $('who').replaceChildren(el('p', { textContent: c.blurb }), el('div', { className: 'pills' }, el('span', { textContent: `${T.Health} health` }), el('span', { textContent: `${T.Speed} speed` }), el('span', { textContent: pick === 'warden' ? 'Space to block' : 'Space to roll' }), el('span', { textContent: `Heavy: ${HEAVY[pick].name}` })));
  const row = (k, name, text, side, on) => el('div', { className: 'skill' + (on ? ' on' : '') }, stage(k), el('div', { className: 'what' }, el('b', { textContent: name }), el('p', { textContent: text })), side);
  $('kit').replaceChildren(row('fire', gun?.w ? WEAPONS[gun.w].name : c.fire.name, gun?.w ? WEAPONS[gun.w].text : 'Unarmed attack. Wear a weapon to change it', el('div', { className: 'side' }, el('small', { textContent: 'Attack' })), true),
    ...['q', 'e', 'x'].map(k => row(k, c[k].name, c[k].text, el('div', { className: 'side' }, el('small', { textContent: `${Math.round(c[k].cd * cool * 10) / 10}s wait` }), el('div', { className: 'pick' }, ...['Q', 'E'].map((key, i) => { const b = el('button', { className: 'key', textContent: key, onclick: () => op({ do: 'key', k, i }, () => play('gear', .35)) }); b.setAttribute('aria-pressed', L[i] === k); b.setAttribute('aria-label', `Put ${c[k].name} on ${key}`); return b; }))), L.includes(k))));
  $('pn').textContent = `${C.perks.length} of 2 chosen`;
  $('perks').replaceChildren(...Object.entries(PERKS[pick]).map(([k, p]) => { const b = el('button', { className: 'perk', onclick: () => op({ do: 'perk', k }, () => play('gear', .35)) }, el('i', {}), el('span', {}, el('b', { textContent: p.name }), p.text)); b.setAttribute('aria-pressed', C.perks.includes(k)); return b; }));
}
function menu() {
  $('cls').replaceChildren(...CLASS_IDS.map(id => { const b = el('button', { onclick: () => { pick = id; sel = null; note = ''; store.set('cls', id); menu(); } }, portrait(id), el('span', { textContent: CLASSES[id].name }), el('small', { textContent: CLASSES[id].role })); b.setAttribute('aria-pressed', id === pick); return b; }));
  for (const t of TABS) { $('t' + t).setAttribute('aria-pressed', t === tab); $('p' + t).hidden = t !== tab; }
  const c = CLASSES[pick], L = loadout(pick); $('menu').classList.toggle('gear', tab === 'Gear'); $('dock').hidden = tab !== 'Gear';
  skillTab(c, L);
  gearTab();
  $('wallet').replaceChildren(el('span', { className: 'purse' }, coin(0), el('b', { textContent: P.gold }), ' gold'), el('span', { className: 'purse' }, coin(1), el('b', { textContent: P.scrap }), ' scrap')); $('bank').replaceChildren(`Best haul ${P.best}. Escaped ${P.out} of ${P.raids}${P.deep ? `, ${P.deep} from the Deep` : ''}.`);
}
let note = ''; // what the last click did
const restat = () => sheet('stats', pick, me().worn, sel && me()[sel.from][sel.i]); // back to the selected piece, or to plain stats
function gearTab() {
  const C = me(), full = C.stash.length >= cap(C), it = sel && C[sel.from][sel.i]; if (!it) sel = null;
  const told = t => { note = t; gearTab(); }, called = x => x.sealed ? `the sealed ${WORN[x.slot].toLowerCase()}` : itemName(x);
  const todo = (from, i, what, sure) => { const x = C[from][i], was = what === 'wear' && C.worn[placeFor(C.worn, x)], to = what === 'send' && CLASSES[classOf(x)].name, text = { wear: () => `Equipped ${itemName(x)}.${was ? ` ${itemName(was)} went to your ${from === 'haul' ? 'haul' : 'stash'}.` : ''}`, keep: () => `Put ${called(x)} in your stash.`, send: () => `Sent ${itemName(x)} to ${to}'s stash. Pick ${to} above to equip it.`, sell: () => `Sold ${called(x)} for ${worth(x)} gold.`, melt: () => `Melted ${itemName(x)} for ${scrapOf(x)} scrap.` }[what]?.(); if (what !== 'improve' && what !== 'open') sel = null; op({ do: 'act', from, i, what, ...(sure ? { sure: 1 } : {}) }, () => { play(what === 'open' ? 'win' : what === 'sell' ? 'coin' : what === 'melt' ? 'pop' : 'gear', .4); if (text) told(text); if (what === 'open') { const t = $('tip'); t.classList.remove('reveal'); void t.offsetWidth; t.classList.add('reveal'); } }); };
  const row = (id, from, n, label) => $(id).replaceChildren(...Array.from({ length: n }, (_, i) => { const b = cell(C[from][i], label?.(i) || '', 'none', () => { sel = { from, i }; note = ''; gearTab(); if (pad.on) $('acts').querySelector('button:not(:disabled)')?.focus(); }, () => { const x = C[from][i]; if (from !== 'worn' && !x.sealed && !fits(x, pick)) { sel = { from, i }; note = ''; return gearTab(); } todo(from, i, from === 'worn' ? 'keep' : x.sealed ? 'open' : 'wear'); }); if (sel?.from === from && sel.i === i) b.classList.add('sel'); return b; }));
  $('gname').textContent = 'Worn'; row('worn', 'worn', 7, i => i === NECK ? 'Neck' : WORN[i]); row('stash', 'stash', Math.max(cap(C), C.stash.length)); $('stn').textContent = `${C.stash.length} of ${cap(C)}`;
  $('haulbox').hidden = !C.haul.length; row('haul', 'haul', C.haul.length);
  if (it) $('tip').replaceChildren(...card(it, C.worn, pick, sel.from === 'worn', true)); else $('tip').textContent = note || 'Click a piece to choose what to do with it. Right click equips it, takes it off or breaks its seal straight away. Right click never sells.';
  const btn = (t, on, f) => el('button', { className: 'opt', textContent: t, disabled: !on, onclick: f }), go = w => () => todo(sel.from, sel.i, w);
  const first = b => { b.classList.add('seal'); return b; };
  const bin = w => () => { if (!precious(it) && sel.from !== 'worn') return todo(sel.from, sel.i, w); sel.ask = w; gearTab(); $('acts').querySelector('button').focus(); }; // good or worn gear asks first
  if (it && sel.ask) {
    const w = sel.ask, yes = btn(w === 'sell' ? `Sell it for ${worth(it)} gold` : `Melt it for ${scrapOf(it)} scrap`, false, () => todo(sel.from, sel.i, w, true)); setTimeout(() => { yes.disabled = false; }, 500); // so a double click cannot answer it
    const why = it.sealed ? 'You have not seen what is inside' : sel.from === 'worn' ? 'You are wearing this' : special(it) ? 'This is a special piece' : starred(it) ? 'This has a star roll' : `This is ${TIERS[it.tier]} gear`;
    $('acts').replaceChildren(el('div', { className: 'ask', role: 'alert' }, el('b', { textContent: `${w === 'sell' ? 'Sell' : 'Melt'} ${it.sealed ? `the sealed ${WORN[it.slot].toLowerCase()}` : itemName(it)}?` }), el('span', { textContent: `${why}.` })), btn('Keep it', true, () => { delete sel.ask; gearTab(); }), yes);
  } else $('acts').replaceChildren(...(it?.sealed ? [(b => { b.classList.add('seal'); return b; })(btn('Break the seal', true, go('open'))), sel.from !== 'stash' && btn('Store it sealed', !full, go('keep')), btn(`Sell unopened, +${worth(it)} gold`, true, bin('sell'))].filter(Boolean) : it ? [sel.from !== 'worn' && fits(it, pick) && first(btn('Equip', true, go('wear'))), !fits(it, pick) && btn(`Only ${CLASSES[classOf(it)].name} can equip this`, false), !fits(it, pick) && (d => btn(`Send to ${CLASSES[classOf(it)].name}${d.stash.length >= cap(d) ? ' (stash full)' : ''}`, d.stash.length < cap(d), go('send')))(P.chars[classOf(it)]), sel.from !== 'stash' && btn('Put in stash', !full, go('keep')), btn(`Sell, +${worth(it)} gold`, true, bin('sell')), btn(`Melt, +${scrapOf(it)} scrap`, true, bin('melt')), IMPROVE[it.tier] > 0 && btn(`Improve to ${TIERS[it.tier + 1]}, ${IMPROVE[it.tier]} scrap`, P.scrap >= IMPROVE[it.tier], go('improve'))].filter(Boolean) : P.gone?.length ? [(g => btn(`Undo: get ${called(g.it)} back for ${g.n} ${g.k}`, P[g.k] >= g.n, () => op({ do: 'undo' }, () => { play('gear', .4); told(`${called(g.it)} is back in ${g.id === pick ? 'your' : CLASSES[g.id].name + "'s"} stash.`.replace(/^t/, 'T')); })))(P.gone.at(-1))] : []));
  restat();
  const cost = nextCost(C); $('space').replaceChildren(cost === null ? el('span', { textContent: 'Stash is at full size.' }) : btn(`Add ${STASH.step} stash slots, ${cost} gold`, P.gold >= cost, () => op({ do: 'space' }, () => play('chest', .5))));
  const shut = C.haul.findIndex(i => i.sealed), seals = C.haul.filter(i => i.sealed).length;
  const all = w => () => { sel = null; op({ do: 'all', what: w }, () => { play(w === 'sell' ? 'coin' : 'pop', .4); told(`${w === 'sell' ? 'Sold' : 'Melted'} the plain gear.`); }); };
  $('haulacts').replaceChildren(...(shut < 0 ? [] : [(b => { b.classList.add('seal'); return b; })(btn(seals > 1 ? `Break a seal, ${seals} left` : 'Break the seal', true, () => { sel = { from: 'haul', i: shut }; todo('haul', shut, 'open'); }))]), btn(C.haul.length > cap(C) - C.stash.length ? "Move all to stash, sell plain gear that won't fit" : 'Move all to stash', true, () => { sel = null; op({ do: 'clear' }, () => { play('gear', .4); told('Moved to your stash. Gear for other classes went to theirs.'); }); }), btn('Sell all but the good gear', C.haul.some(i => !precious(i)), all('sell')), btn('Melt all but the good gear', C.haul.some(i => !precious(i)), all('melt')), ...(full && C.haul.some(precious) ? [el('small', { textContent: 'Your stash is full. Good gear waits here until you make room.' })] : []));
  $('shop').replaceChildren(...(P.shop.length ? P.shop.map((it, i) => {
    const cost = price(it), why = full ? 'Stash full' : cost > P.gold ? `${cost - P.gold} gold short` : '', buy = el('button', { className: 'opt buy', disabled: !!why, onclick: () => op({ do: 'buy', i }, () => play('coin', .5)) }, el('span', {}, coin(0), ` ${cost}`), el('small', { textContent: why || 'Buy' })), peek = () => sheet('stats', pick, C.worn, it);
    buy.setAttribute('aria-label', `Buy ${itemName(it)} for ${cost} gold${why ? '. ' + why : ''}`); buy.onfocus = peek;
    const pic = el('div', { className: 'it r' + it.tier + (starred(it) ? ' star' : '') + (fits(it, pick) ? '' : ' off') }, copy(icon(it.slot, it.tier, it.w))); return el('div', { className: 'ware', onpointerenter: peek, onpointerleave: restat }, pic, el('div', {}, ...card(it, C.worn, pick)), buy);
  }) : [el('p', { className: 'keys', textContent: 'Sold out. New stock after your next raid.' })]));
}
$('cues').checked = cues; $('cues').onchange = e => { cues = e.target.checked; store.set('cues', cues); };
for (const t of TABS) $('t' + t).onclick = () => { tab = t; menu(); };
$('pausekeys').append($('pControls').querySelector('table').cloneNode(true)); // one table, shown in both places
let bagKey = '';
function bagUI(me, force) { const k = JSON.stringify([me.gear, me.bag]); if (k === bagKey && !force) return; bagKey = k; const L = game.link, go = m => () => L.cmd(m);
  $('bworn').replaceChildren(...me.gear.map((it, s) => cell(it, s === NECK ? 'Neck' : WORN[s], 'btip', go({ c: 'stow', s }), go({ c: 'shed', s })))); $('bbag').replaceChildren(...Array.from({ length: BAG }, (_, i) => cell(me.bag[i], '', 'btip', go({ c: 'equip', i }), go({ c: 'drop', i })))); $('bn').textContent = `${me.bag.length} of ${BAG}`; $('bstats').hidden = false; sheet('bstats', game.self.cls, me.gear); $('btip').textContent = pad.on ? 'D-pad to choose, A to swap, X to drop. The dungeon does not wait.' : 'Click or right click to equip, or to take off what you wear. Shift and click to drop. The dungeon does not wait.'; }
function toggleBag(v = $('bag').hidden) { $('bag').hidden = !v; leavePanel(); if (!v) document.activeElement?.blur(); document.body.classList.toggle('open', v); if (v) $('offer').hidden = true; if (v && game?.last?.me) bagUI(game.last.me, true); }
function pause(v) { if (game.link.local) game.paused = v; $('pause').hidden = !v; keys.clear(); mouse.b = 0; document.body.classList.toggle('play', !v); if (v) $('resume').focus(); else document.activeElement?.blur(); }
$('resume').onclick = () => pause(false); $('quit').onclick = () => { if (net.on) { $('pause').hidden = true; net.send({ t: 'quit' }); } else { if (trying) me().worn = P.away.gear; P.away = null; save(); home(); } };
function demo() { const s = BOT_NAMES.slice(0, 8).map((name, i) => ({ name, cls: CLASS_IDS[(i + (Math.random() * 6 | 0)) % 6], team: i + 1, bot: true })); for (const q of s) q.gear = rivalKit(Math.random, q.cls, .35); game = new Game(new LocalLink(s, true), true); for (let i = 0; i < 240; i++) game.step(); }
function show(what) { toggleBag(false); $('offer').hidden = true; for (const i of ['menu', 'hud', 'lobby', 'end', 'pause', 'lost']) $(i).hidden = !what.includes(i); document.body.classList.toggle('play', what === 'hud'); }
function home() { game?.link.close(); show('menu'); menu(); if (sel) $('menu').scrollTop = 0; demo(); }
function begin(link) { game?.link.close(); game = new Game(link, false); game.onEnd = finish; show('hud'); }
function solo() {
  wake(); mode = 'solo'; sel = null; const gear = enter(P, pick); save();
  const trio = $('trio').checked, n = trio ? SQUAD.teams[3] * 3 : SQUAD.teams[1], names = [...BOT_NAMES].sort(() => Math.random() - .5), others = CLASS_IDS.filter(c => c !== pick).sort(() => Math.random() - .5);
  const seats = Array.from({ length: n }, (_, i) => i ? { name: names[i], cls: others[i % 5], team: trio ? (i / 3 | 0) + 1 : i + 1, bot: true, sk: [Math.random() < .4 ? 'x' : 'q', 'e'], perks: Object.keys(PERKS[others[i % 5]]).sort(() => Math.random() - .5).slice(0, 2), gear: rivalKit(Math.random, others[i % 5], trio && i < 3 ? 0 : RIVAL_TREASURE[0]) } : { name: 'You', cls: pick, team: 1, sk: loadout(pick), perks: me().perks, gear });
  begin(new LocalLink(seats));
}
function finish(r) {
  if (mode === 'solo') { const kept = P.away?.gear; settle(P, pick, r); if (trying && kept) me().worn = kept; P.shop = makeStock(pick); save(); }
  play(r.out ? 'win' : 'lose', .7); setTimeout(() => { if (game?.done) ending(r); }, 1100);
}
function ending(r) {
    $('bag').hidden || toggleBag(false); show('hud end'); $('endh').textContent = r.out ? 'You got out' : 'Snuffed out'; $('endp').textContent = r.out ? `You climbed out${r.floor === 2 ? ' of the Tallow Deep' : ''} with ${r.value} gold of loot${r.loot.length ? `, ${r.loot.length} pieces of gear included` : ''}.` : `${r.by} got you${r.floor === 2 ? ' in the Tallow Deep' : ''}. You left ${r.lost} gold and ${r.lostItems} pieces of gear on the floor.`;
    $('endl').replaceChildren(...[['Rivals snuffed', r.kills], ['Damage to rivals', r.dealt], ['Time in the dungeon', `${r.time / 60 | 0}:${String(r.time % 60).padStart(2, '0')}`], ['Gold in the bank', P.gold]].map(([a, b]) => el('li', {}, el('span', { textContent: a }), el('span', { textContent: b })))); const haul = me().haul.length; $('back').textContent = haul ? `Sort ${haul} new piece${haul > 1 ? 's' : ''}` : 'Change class'; const shut = haul ? me().haul.findIndex(i => i.sealed) : -1; if (haul) { tab = 'Gear'; sel = { from: 'haul', i: Math.max(0, shut) }; } if (shut >= 0) $('back').textContent = me().haul[shut].slot === NECK ? 'Open your sealed necklace' : 'Open your sealed relic'; $(haul ? 'back' : 'again').focus();
}
const play1 = () => net.on ? net.join() : solo();
$('solo').onclick = play1; $('lobgo').onclick = () => net.send({ t: 'start' }); $('lobout').onclick = () => { net.send({ t: 'leave' }); home(); }; $('again').onclick = play1; $('back').onclick = home;
if (!globalThis.WICK_SOLO && !trying && !new URLSearchParams(location.search).has('solo')) fetch('/api/hello').then(r => r.ok && r.json()).then(r => {
  if (!r?.ok) return; net.on = true; $('net').hidden = false; for (const k of ['name', 'room', 'squad']) $(k).value = store.get(k, ''); const q = new URLSearchParams(location.search).get('room'); if (q) $('room').value = q; net.connect();
}).catch(() => { });

// ---------------------------------------------------------------- input
const playing = () => game && !game.demo && $('end').hidden && $('lobby').hidden && $('pause').hidden && $('lost').hidden;
addEventListener('keydown', e => { if (e.code === 'Escape' && !$('pause').hidden) return pause(false); if (!playing() || !game) return; if (e.code === 'Tab' || e.code === 'KeyI') { e.preventDefault(); if (!e.repeat) toggleBag(); return; } if (e.code === 'KeyR' && !e.repeat) game.quickWear(); if (e.code === 'KeyM' && !e.repeat) setMute(!muted()); if (e.code === 'Escape') return $('bag').hidden ? pause(true) : toggleBag(false); useKeys(); keys.add(e.code); if (/Space|Arrow|Tab/.test(e.code)) e.preventDefault(); }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); mouse.b = 0; });
const at = e => { mouse.x = e.clientX / SC; mouse.y = e.clientY / SC; };
view.addEventListener('pointerdown', e => { if (!playing()) return; e.preventDefault(); useKeys(); at(e); mouse.b = e.buttons; });
addEventListener('pointermove', e => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 3) useKeys(); at(e); if (playing() && e.target === view) mouse.b = e.buttons; });
addEventListener('pointerup', e => { mouse.b = e.buttons; }); addEventListener('contextmenu', e => { if (playing()) e.preventDefault(); });

// Whichever device you touched last is the one in use, and the on-screen prompts follow it.
const LABEL = { bR: ['Space', 'A'], bH: ['Right', 'LT'], bQ: ['Q', 'LB'], bE: ['E', 'RB'], bF: ['F', 'X'], bC: ['C', 'Down'], bB: ['Tab', 'Y'] };
function device(on) { if (pad.on === on) return; pad.on = on; keys.clear(); mouse.b = 0; document.body.classList.toggle('pad', on); for (const k in LABEL) $(k).children[0].textContent = LABEL[k][+on]; }
function useKeys() { device(false); }
function padFrame(now) {
  if (poll(() => device(true)) === 'lost') { device(false); pad.on = false; document.body.classList.remove('pad'); for (const k in LABEL) $(k).children[0].textContent = LABEL[k][0]; if (playing()) pause(true); return; }
  if (!pad.on) return; const open = id => !$(id).hidden;
  if (open('pause')) { if (pad.hit(9) || pad.hit(1)) return pause(false); return navigate($('pause'), false, now); }
  if (open('end')) return navigate($('end'), false, now);
  if (open('lobby')) return navigate($('lobby'), false, now);
  if (open('menu')) { if (pad.hit(1) && sel?.ask) { delete sel.ask; gearTab(); return $('acts').querySelector('button:not(:disabled)')?.focus(); } if (pad.hit(4) || pad.hit(5)) { tab = TABS[(TABS.indexOf(tab) + (pad.hit(5) ? 1 : TABS.length - 1)) % TABS.length]; menu(); } if (pad.hit(9)) return $('solo').click(); return navigate($('menu'), false, now); }
  if (!playing()) return; if (pad.hit(9)) return pause(true); if (pad.hit(3)) return toggleBag(); if (open('bag')) { if (pad.hit(1)) return toggleBag(false); navigate($('bag'), true, now); } else if (pad.hit(12)) game.quickWear();
}

// ---------------------------------------------------------------- loop
home(); let prev = performance.now();
function loop(t) { const dt = Math.max(0, Math.min(.25, (t - prev) / 1000)); prev = t; padFrame(t); if (game?.demo && game.done) demo(); game?.frame(dt); if (game?.demo && tab === 'Skills') for (const s of stages) try { s.frame(dt); } catch (e) { stages = stages.filter(q => q !== s); console.error('preview', s.cls, s.skill, e); } requestAnimationFrame(loop); } requestAnimationFrame(loop);
globalThis.wick = { get game() { return game; } };
