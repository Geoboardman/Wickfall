// node tools/duel.js [fights]  -> does thinking beat holding the trigger? Two identical bots fight in one room.
// One only ever holds attack (it still dodges, rolls and uses skills). The other also winds up heavies, stops shooting into blocks and stops to dodge.
import { Room } from '../shared/sim.js'; import { CLASS_IDS, PERKS, TICK } from '../shared/config.js';
const N = +process.argv[2] || 100;
export function duel(a, b, seed, plainA, plainB, skill = .85) {
  const seat = (cls, team) => ({ name: cls, cls, team, bot: true, sk: ['q', 'e'], perks: Object.keys(PERKS[cls]).slice(seed % 3, seed % 3 + 2), gear: [] }), r = new Room({ seed, seats: [seat(a, 1), seat(b, 2)] }), [p, q] = [...r.players.values()], c = r.map.rooms[12], st = { heavy: [0, 0], land: [0, 0], broke: 0 };
  r.mobs.clear(); r.chests.length = 0; r.lightFlues = () => { }; const x = (c.cx + .5) * 16, y = (c.cy + .5) * 16, flip = seed % 2 ? 1 : -1; p.x = x - 38 * flip; q.x = x + 38 * flip; p.y = q.y = y; for (const [o, z] of [[p, plainA], [q, plainB]]) { o.dr = 0; o.ck = 0; o.safe = 0; o.bs = { plain: z }; }
  const heavy = r.heavy, onHit = r.onHit, block = r.block; r.heavy = (o, m) => { st.heavy[o.team - 1]++; heavy.call(r, o, m); }; const seen = new Set(); r.onHit = (o, v, s) => { if (s.heavy && !seen.has(o.id + ':' + s.atk)) { seen.add(o.id + ':' + s.atk); st.land[o.team - 1]++; } onHit.call(r, o, v, s); }; r.block = (o, d, by, sm) => { if (sm) st.broke++; block.call(r, o, d, by, sm); };
  let k = 0; while (p.alive && q.alive && k++ < TICK * 60) { r.zone.r = 9999; for (const o of [p, q]) { o.bs.skill = skill; o.bs.nerve = 0; o.bs.goal ||= { x, y }; o.bs.flee = 0; o.bs.hunt = r.k + 9; o.lastHit = r.k; if (Math.hypot(p.x - q.x, p.y - q.y) > 100 || !o.bs.foe) o.bs.goal = { x: (o === p ? q : p).x, y: (o === p ? q : p).y }; o.bs.fled = 1e9; } r.tick(); if (p.down || q.down) break; }
  const A = p.alive && !p.down ? p.hp / p.max : 0, B = q.alive && !q.down ? q.hp / q.max : 0; return { win: A > B ? 1 : A < B ? 0 : .5, t: k / TICK, ...st };
}
if (process.argv[1].endsWith('duel.js')) {
  const rows = {}; for (const c of CLASS_IDS) { let w = 0, t = 0, h = 0, l = 0; for (let i = 0; i < N; i++) { const d = duel(c, c, 100 + i, 0, 1); w += d.win; t += d.t; h += d.heavy[0]; l += d.land[0]; } rows[c] = { 'thinking wins %': Math.round(w / N * 100), 'seconds': +(t / N).toFixed(1), 'heavies per fight': +(h / N).toFixed(1), 'heavies landed %': Math.round(l / Math.max(1, h) * 100) }; }
  console.table(rows); const m = {}; for (const a of CLASS_IDS) { m[a] = {}; let s = 0; for (const b of CLASS_IDS) { if (a === b) continue; let w = 0; for (let i = 0; i < N / 2; i++) w += duel(a, b, 500 + i, 0, 0).win; m[a][b] = Math.round(w / (N / 2) * 100); s += m[a][b]; } m[a].average = Math.round(s / 5); } console.log('row beats column, % of fights, both thinking'); console.table(m);
}
