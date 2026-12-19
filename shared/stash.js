// What you own between raids. Plain data in, plain data out, so a server can run the same rules later.
import { CLASS_IDS, MODS, PERKS, WEAPONS, weaponsFor, fits, worth, makeGear, necksFor, RINGS, legendFor, classOf, special, starred, placeFor, RELIC, FABLED } from './config.js';
export const STASH = { base: 12, step: 6, costs: [80, 180, 350, 600] };   // each upgrade adds a row of 6
export const SCRAP = [1, 2, 4, 8, 15, 20];                                      // from melting, by tier
export const IMPROVE = [3, 5, 10, 20, 0, 0];                                   // scrap to raise a piece one tier. The rolls keep their quality, so a great Tempered becomes a great Fine
export const scrapOf = it => SCRAP[it.tier];
// Gear worth stopping someone over: Hallowed and up, anything sealed, every special piece, and a Fine with a star roll
export const precious = it => !!it && (it.tier >= 3 || !!it.sealed || special(it) || (it.tier === 2 && starred(it)));
const EMPTY = () => [null, null, null, null, null, null, null], pad = l => EMPTY().map((_, i) => l?.[i] || null);
const newChar = id => ({ worn: EMPTY(), stash: [{ slot: 0, tier: 1, mod: '', w: weaponsFor(id)[0] }, { slot: 1, tier: 1, mod: '' }], haul: [], ups: 0, perks: Object.keys(PERKS[id]).slice(0, 2) });
export const cap = c => STASH.base + c.ups * STASH.step;
export const nextCost = c => STASH.costs[c.ups] ?? null;

// Gold and scrap are shared. Worn gear, stash, stash size and perks belong to one class.
export function loadProfile(old, pick) {
  const P = { gold: 40, scrap: 0, best: 0, raids: 0, out: 0, shop: [], gone: [], load: {}, ...old, chars: { ...(old?.chars || {}) } };
  for (const id of CLASS_IDS) P.chars[id] = { ...newChar(id), ...P.chars[id] };
  if (old && !old.chars) { // first version had one stash for everyone: it goes to the class last played
    const c = P.chars[pick]; if (old.worn) c.worn = old.worn; if (old.stash) c.stash = old.stash; if (Array.isArray(old.away)) c.worn = old.away; P.away = null;
    while (c.stash.length > cap(c) && nextCost(c) !== null) c.ups++;
  }
  for (const id of CLASS_IDS) if (P.chars[id].perks.some(k => !Object.hasOwn(PERKS[id], k))) P.chars[id].perks = Object.keys(PERKS[id]).slice(0, 2);
  // weapons from before weapons had names: hand out the class's three in turn
  for (const id of CLASS_IDS) { const c = P.chars[id]; let n = 0; for (const it of [...(P.away?.cls === id ? P.away.gear : []), ...c.worn, ...c.stash, ...c.haul]) if (it?.slot === 0 && !WEAPONS[it.w]) it.w = weaponsFor(id)[n++ % 3]; }
  P.shop = P.shop.filter(it => it.slot || WEAPONS[it.w]);
  delete P.worn; delete P.stash; delete P.perks;
  if (P.away?.cls && P.chars[P.away.cls]) { P.chars[P.away.cls].worn = P.away.gear; P.away = null; } // page closed mid-raid: hand the gear back
  if (old && old.v !== 2) { // saves from when there were four tiers: the old Relic is now the fifth of six
    const up = i => { if (i) i.tier = i.j ? (i.slot === 4 ? FABLED : RELIC) : WEAPONS[i.w]?.legend ? FABLED : i.tier === 3 ? RELIC : i.tier; }; for (const id of CLASS_IDS) for (const l of ['worn', 'stash', 'haul']) (P.chars[id][l] || []).forEach(up); P.shop.forEach(up);
  }
  P.v = 2;
  for (const id of CLASS_IDS) P.chars[id].worn = pad(P.chars[id].worn); // saves from before jewelry had four places
  return P;
}
// The last few pieces sold or melted, so a mistake can be taken back
const lose = (P, id, it, k, n) => { P[k] += n; P.gone = [...(P.gone || []), { id, it, k, n }].slice(-10); };
export function undo(P) { const g = P.gone?.at(-1); if (!g || P[g.k] < g.n) return false; P[g.k] -= g.n; P.gone.pop(); const c = P.chars[g.id]; (c.stash.length < cap(c) ? c.stash : c.haul).push(g.it); return true; }
export function act(P, id, from, i, what) {
  const c = P.chars[id], list = c[from], it = list?.[i]; if (!it) return false;
  const take = () => { if (from === 'worn') list[i] = null; else list.splice(i, 1); };
  if (what === 'sell') { take(); lose(P, id, it, 'gold', worth(it)); return true; }
  if (what === 'open') { if (!it.sealed) return false; list[i] = { ...it }; delete list[i].sealed; return true; }
  if (it.sealed && what !== 'keep') return false; // a sealed piece can only be opened, sold or stored
  if (what === 'melt') { take(); lose(P, id, it, 'scrap', scrapOf(it)); return true; }
  if (what === 'keep') { if (from === 'stash' || c.stash.length >= cap(c)) return false; take(); c.stash.push(it); return true; }
  if (what === 'wear') { if (from === 'worn' || !fits(it, id)) return false; const to = placeFor(c.worn, it), was = c.worn[to]; c.worn[to] = it; if (was) list[i] = was; else list.splice(i, 1); return true; }
  if (what === 'send') { const to = classOf(it), d = P.chars[to]; if (!d || to === id || d.stash.length >= cap(d)) return false; take(); d.stash.push(it); return true; }
  if (what === 'improve') { const n = IMPROVE[it.tier]; if (!n || P.scrap < n) return false; P.scrap -= n; const m = Object.keys(MODS); list[i] = { ...it, tier: it.tier + 1, mod: it.mod || m[Math.random() * m.length | 0], mq: it.mq ?? (it.mod ? .5 : Math.round(Math.random() * 100) / 100) }; const up = list[i]; if (up.tier < 2) { up.mod = ''; delete up.mq; } if (up.tier === RELIC && !up.mod2) { const o = m.filter(k => k !== up.mod); up.mod2 = o[Math.random() * o.length | 0]; up.mq2 = Math.round(Math.random() * 100) / 100; } return true; }
  return false;
}
export function buySpace(P, id) { const c = P.chars[id], n = nextCost(c); if (n === null || P.gold < n) return false; P.gold -= n; c.ups++; return true; }
// Clears the haul, best pieces first. Other classes' weapons go to their own stash. What does not fit is sold, except precious gear, which waits in the haul
export function clearHaul(P, id) { const c = P.chars[id]; let sold = 0; const left = []; for (const it of c.haul.sort((a, b) => special(b) - special(a) || b.tier - a.tier)) { const d = it.sealed || fits(it, id) ? c : P.chars[classOf(it)], to = d.stash.length < cap(d) ? d : c; if (to.stash.length < cap(to)) { to.stash.push(it); continue; } if (precious(it)) { left.push(it); continue; } lose(P, id, it, 'gold', worth(it)); sold++; } c.haul = left; return sold; }
export function enter(P, id) { clearHaul(P, id); const c = P.chars[id], gear = c.worn; P.raids++; P.away = { cls: id, gear }; c.worn = EMPTY(); return gear; }
export function settle(P, id, r) { P.away = null; P.gold += r.gold; if (!r.out) return; const c = P.chars[id]; P.out++; if (r.floor === 2) P.deep = (P.deep || 0) + 1; P.best = Math.max(P.best, r.value); c.worn = pad(r.worn); c.haul.push(...r.bagged); }

export const price = it => Math.round(worth(it) * 1.8);
// The peddler always has one weapon for the class you last played
export function makeStock(cls) { const R = Math.random, roll = slot => makeGear(R, [0, 1, 1, 1, 1, 2, 2, 3][R() * 8 | 0], cls, slot); let w; do w = roll(0); while (!fits(w, cls)); return [w, roll(), roll(1 + (R() * 3 | 0))]; }

// Every change the menu can make goes through here, in solo play and on the server. Returns true if anything changed.
export function apply(P, op) {
  if (!op || typeof op !== 'object' || !CLASS_IDS.includes(op.cls)) return false; const id = op.cls, c = P.chars[id], i = op.i;
  if (op.do === 'act') return ['worn', 'stash', 'haul'].includes(op.from) && Number.isInteger(i) && i >= 0 && !((op.what === 'sell' || op.what === 'melt') && !op.sure && precious(c[op.from]?.[i])) && act(P, id, op.from, i, op.what); // precious gear needs a second yes
  if (op.do === 'undo') return undo(P);
  if (op.do === 'space') return buySpace(P, id);
  if (op.do === 'clear') { if (!c.haul.length) return false; clearHaul(P, id); return true; }
  if (op.do === 'all') { if (op.what !== 'sell' && op.what !== 'melt') return false; let n = 0; for (let k = c.haul.length; k--;) if (!precious(c.haul[k]) && act(P, id, 'haul', k, op.what)) n++; return n > 0; }
  if (op.do === 'buy') { const it = Number.isInteger(i) && P.shop[i]; if (!it || price(it) > P.gold || c.stash.length >= cap(c)) return false; P.gold -= price(it); c.stash.push(it); P.shop.splice(i, 1); return true; }
  if (op.do === 'perk') { if (!Object.hasOwn(PERKS[id], op.k)) return false; c.perks = c.perks.includes(op.k) ? c.perks.filter(q => q !== op.k) : [...c.perks, op.k].slice(-2); return true; }
  if (op.do === 'key') { if (!['q', 'e', 'x'].includes(op.k) || (i !== 0 && i !== 1)) return false; const n = [...(P.load[id] || ['q', 'e'])]; if (n[1 - i] === op.k) n[1 - i] = n[i]; n[i] = op.k; P.load[id] = n; return true; }
  return false;
}
// What a player's own browser is told. Sealed pieces stay secret until opened
export function publicProfile(P) { const veil = i => i?.sealed ? { slot: i.slot, tier: i.tier, sealed: 1 } : i, chars = {}; for (const id in P.chars) { const c = P.chars[id]; chars[id] = { ...c, stash: c.stash.map(veil), haul: c.haul.map(veil) }; } return { ...P, chars, gone: (P.gone || []).map(g => ({ ...g, it: veil(g.it) })), away: null }; }

// A throwaway save with one of every special piece, for trying them out. The page never stores it
export function vault() {
  const P = loadProfile(null, CLASS_IDS[0]); P.gold = 999; P.scrap = 99;
  for (const id of CLASS_IDS) { const c = P.chars[id]; c.ups = 2; c.stash = [...necksFor(id).map(j => ({ slot: 4, tier: FABLED, j })), { slot: 0, tier: FABLED, q: .6, mod: 'eager', mq: .5, w: legendFor(id) }, ...RINGS.map(j => ({ slot: 5, tier: RELIC, j })), ...weaponsFor(id).map(w => ({ slot: 0, tier: 2, q: .5, mod: 'stout', mq: .5, w })), ...[1, 2, 3].map(slot => ({ slot, tier: 2, q: .5, mod: 'swift', mq: .5 }))]; }
  return P;
}
