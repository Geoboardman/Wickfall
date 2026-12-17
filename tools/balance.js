// node tools/balance.js [raids]  -> how each class does when only bots play. Change config.js, run again, compare.
import { Room } from '../shared/sim.js'; import { CLASS_IDS, PERKS, WEAPONS, weaponsFor, TICK, RAID } from '../shared/config.js';
const N = +process.argv[2] || 120, S = Object.fromEntries(CLASS_IDS.map(c => [c, { n: 0, out: 0, k: 0, gold: 0, t: 0, dmg: 0 }]));
const DP = { n: 0, out: 0, gold: 0, came: 0, made: 0, won: 0, up: 0, upGold: 0 };
const why = {}, K = {}; let len = 0, peak = 0; const t0 = Date.now();
const arm = c => { const w = [...weaponsFor(c), null][Math.random() * 4 | 0]; return [w && { slot: 0, tier: 1, mod: '', w }]; }, A = {};
const pairs = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]];
for (let g = 0; g < N; g++) {
  const r = new Room({ seed: 1000 + g, seats: Array.from({ length: RAID.size }, (_, i) => ({ gear: arm(CLASS_IDS[(g + i) % 6]), name: 'b' + i, cls: CLASS_IDS[(g + i) % 6], team: i + 1, bot: true, sk: [i % 2 ? 'x' : 'q', 'e'], perks: pairs[Math.random() * 6 | 0].map(j => Object.keys(PERKS[CLASS_IDS[(g + i) % 6]])[j]) })) });
  const seatsW = new Map([...r.players.values()].map(p => [p.id, p.gear[0]?.w]));
  while (!r.over) { r.tick(); peak = Math.max(peak, r.bullets.size); }
  len += r.k / TICK;
  for (const e of r.results) { if (e.floor === 2) { DP.n++; DP.out += e.out; DP.gold += e.value; if (e.id < 1e6) { DP.came++; DP.made += e.out; DP.won += e.value; } if (e.id >= 1e6) continue; } else { DP.up++; DP.upGold += e.value; } { const w = seatsW.get(e.id) || 'unarmed ' + e.cls, q = A[w] ||= { class: e.cls, raids: 0, out: 0, k: 0, dmg: 0 }; q.raids++; q.out += e.out; q.k += e.kills; q.dmg += e.dealt; } const s = S[e.cls]; for (const k of r.find(e.id).perks) { const q = K[k] ||= { class: e.cls, raids: 0, out: 0, dmg: 0 }; q.raids++; q.out += e.out; q.dmg += e.dealt; } s.n++; s.out += e.out; s.k += e.kills; s.gold += e.value; s.t += e.time; s.dmg += e.dealt; if (!e.out) { const w = e.byCls ? 'players' : e.by; why[w] = (why[w] || 0) + 1; } }
}
console.table(Object.fromEntries(CLASS_IDS.map(c => { const s = S[c]; return [c, { raids: s.n, 'escape %': Math.round(s.out / s.n * 100), 'kills/raid': +(s.k / s.n).toFixed(2), 'dmg/raid': Math.round(s.dmg / s.n), 'gold/raid': Math.round(s.gold / s.n), 'survived s': Math.round(s.t / s.n) }]; })));
console.log('deaths to', why, '| mean raid', Math.round(len / N) + 's', '| peak bullets', peak, '| ', ((Date.now() - t0) / N).toFixed(0) + 'ms per raid');
console.table(Object.fromEntries(Object.entries(K).sort((a, b) => a[1].class.localeCompare(b[1].class)).map(([k, q]) => [k, { class: q.class, raids: q.raids, 'escape %': Math.round(q.out / q.raids * 100), 'dmg/raid': Math.round(q.dmg / q.raids) }])));
console.table(Object.fromEntries(Object.entries(A).sort((a, b) => a[1].class.localeCompare(b[1].class)).map(([k, q]) => [k, { class: q.class, raids: q.raids, 'escape %': Math.round(q.out / q.raids * 100), 'kills/raid': +(q.k / q.raids).toFixed(2), 'dmg/raid': Math.round(q.dmg / q.raids) }])));
console.log(`Went down: ${DP.came} of ${DP.came + DP.up}. Escaped the Deep: ${Math.round(DP.made / DP.came * 100)}%. Gold per raid: ${Math.round(DP.won / DP.came)} going down, ${Math.round(DP.upGold / DP.up)} staying up`);
