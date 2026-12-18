// node tools/pace.js [raids]  -> how a raid unfolds when only bots play: who is left when, what kills them, how often rivals meet
import { Room } from '../shared/sim.js'; import { CLASS_IDS, PERKS, TICK, rivalKit, RIVAL_TREASURE, MOBS } from '../shared/config.js';
const N = +process.argv[2] || 40, why = {}, alive = {}; let out = 0, n = 0, len = 0, fights = 0, hunts = 0, mobHits = 0, t0 = Date.now();
const hurt = Room.prototype.hurt; Room.prototype.hurt = function (v, d, by, ...r) { if (!v.k && by?.k && !by.team) mobHits += Math.min(d, v.hp); return hurt.call(this, v, d, by, ...r); };
for (let g = 0; g < N; g++) {
  const r = new Room({ late: true, seed: 300 + g, seats: Array.from({ length: 8 }, (_, i) => { const cls = CLASS_IDS[(g + i) % 6], ks = Object.keys(PERKS[cls]); return { name: 'b' + i, cls, team: i + 1, bot: true, sk: [i % 2 ? 'x' : 'q', 'e'], perks: [ks[g % 4], ks[(g + 1) % 4]], gear: rivalKit(Math.random, cls, RIVAL_TREASURE[0]) }; }) }), met = new Set();
  while (!r.over) { r.tick(); if (r.k % 30 === 0) { const t = r.k / TICK; if (t % 60 === 0) (alive[t / 60] ||= []).push([...r.players.values()].filter(p => p.alive).length + (r.deep ? [...r.deep.players.values()].filter(p => p.alive && p.id < 1e6).length : 0)); for (const p of r.players.values()) { if (p.alive && p.bs.hunt > r.k) hunts++; const f = p.bs.foe; if (p.alive && f && !f.k) met.add([p.id, f.id].sort().join()); } } }
  fights += met.size * 2 / r.results.filter(e => e.id < 1e6).length; len += r.k / TICK; for (const e of r.results) if (e.id < 1e6) { n++; out += e.out; if (!e.out) { const w = e.byCls ? 'rivals' : Object.values(MOBS).find(m => m.name === e.by)?.boss ? 'bosses' : e.by === 'the Gutter' ? 'the dark' : 'monsters'; why[w] = (why[w] || 0) + 1; } }
}
const pc = v => Math.round(v * 100) + '%';
console.log(`${N} raids, mean ${Math.round(len / N)}s. Escaped ${pc(out / n)}. Killed by:`, Object.fromEntries(Object.entries(why).map(([k, v]) => [k, pc(v / (n - out))])));
console.log('still inside after each minute:', Object.entries(alive).map(([m, l]) => `${m}: ${(l.reduce((a, b) => a + b, 0) / N).toFixed(1)}`).join('  '));
console.log(`rivals met per person ${(fights / N).toFixed(1)} | seconds spent hunting per person ${Math.round(hunts / n)} | damage taken from monsters per person ${Math.round(mobHits / n)} | ${Math.round((Date.now() - t0) / N)}ms per raid`);
