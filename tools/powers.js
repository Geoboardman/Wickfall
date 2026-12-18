// node tools/powers.js [raids] [class or rings] [piece]  -> how each necklace, ring and super rare weapon does when only bots play.
// Every raid has 8 bots in Fine gear. One of them wears the piece being measured, and the same seat is run again without it.
import { Room } from '../shared/sim.js'; import { CLASS_IDS, JEWELS, WEAPONS, PERKS, RINGS, weaponsFor, legendFor } from '../shared/config.js';
const N = +process.argv[2] || 60, only = process.argv[3], fine = w => [{ slot: 0, tier: 2, q: .5, mod: 'heavy', mq: .5, w }, ...[1, 2, 3].map(slot => ({ slot, tier: 2, q: .5, mod: 'stout', mq: .5 })), null, null, null];
function run(cls, put, n) {
  const s = { out: 0, k: 0, dmg: 0, t: 0 }; for (let g = 0; g < n; g++) {
    const seats = Array.from({ length: 8 }, (_, i) => { const c = i ? CLASS_IDS[(g + i) % 6] : cls, gear = fine(weaponsFor(c)[g % 3]); if (!i) put(gear); const ks = Object.keys(PERKS[c]); return { name: 'b' + i, cls: c, team: i + 1, bot: true, sk: ['q', 'e'], perks: [ks[g % 4], ks[(g + 1) % 4]], gear }; });
    const r = new Room({ seed: 5000 + g, seats }), id = [...r.players.keys()][0]; while (!r.over && !r.find(id).result) r.tick(); const e = r.find(id).result; s.out += e.out; s.k += e.kills; s.dmg += e.dealt; s.t += e.time;
  } return [Math.round(s.out / n * 100), +(s.k / n).toFixed(2), Math.round(s.dmg / n), Math.round(s.t / n)];
}
const pick = process.argv[4], want = j => !pick || pick === j; // third argument: one piece only
const rows = {}, add = (name, r) => { rows[name] = { 'escape %': r[0], 'kills/raid': r[1], 'dmg/raid': r[2], 'survived s': r[3] }; };
for (const c of CLASS_IDS) { if (only && only !== c) continue; add(`${c} plain`, run(c, () => { }, N * 2)); for (const j in JEWELS) if (JEWELS[j].cls === c && want(j)) add(`  ${j}`, run(c, g => { g[4] = { slot: 4, tier: 5, j }; }, N)); if (want(legendFor(c))) add(`  ${legendFor(c)} (weapon)`, run(c, g => { g[0] = { ...g[0], w: legendFor(c) }; }, N)); }
if (!only || only === 'rings') for (const j of [null, ...RINGS]) { const t = [0, 0, 0, 0]; for (const c of CLASS_IDS) run(c, g => { if (j) g[5] = { slot: 5, tier: 4, j }; }, Math.ceil(N / 2)).forEach((v, i) => t[i] += v / 6); add(j ? `ring ${j}` : 'no ring', t.map(v => +v.toFixed(2))); }
console.table(rows);
