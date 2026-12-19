import { MAP, TILE, BODY, DT, FOCUS_SPEED, BTN, ROLL, GUARD, TICK, FIRE_SLOW } from './config.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Tiles: 0 floor, 1 wall, 2 pit (bullets cross it, feet do not)
export function makeMap(seed, floor = 1) {
  const R = rng(seed), t = new Uint8Array(MAP * MAP).fill(1), deep = floor === 2, N = deep ? 4 : 5, C = deep ? 14 : 12, O = deep ? 4 : 2;
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const set = (x, y, v) => { if (x > 0 && y > 0 && x < MAP - 1 && y < MAP - 1) t[y * MAP + x] = v; };
  const rooms = [], bi = deep ? ri(1, 2) : 2, bj = deep ? ri(1, 2) : 2;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const mid = i === bi && j === bj, w = mid ? C - (deep ? 1 : 0) : deep ? ri(9, 12) : ri(6, 10), h = mid ? C - (deep ? 1 : 0) : deep ? ri(8, 11) : ri(6, 9);
    const x = O + i * C + Math.floor((C - w) / 2) + (mid ? 0 : ri(-1, 1)), y = O + j * C + Math.floor((C - h) / 2) + (mid ? 0 : ri(-1, 1));
    const r = { i, j, x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1), boss: mid };
    rooms.push(r);
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (!deep || ((xx + .5 - x - w / 2) / (w / 2)) ** 2 + ((yy + .5 - y - h / 2) / (h / 2)) ** 2 < .95 + R() * .35) set(xx, yy, 0); // caves are ragged ovals
  }
  // spanning tree, then extra loops so nobody gets trapped in a dead end
  const edges = [];
  for (const r of rooms) { if (r.i < N - 1) edges.push([r, rooms[r.j * N + r.i + 1]]); if (r.j < N - 1) edges.push([r, rooms[(r.j + 1) * N + r.i]]); }
  for (let i = edges.length - 1; i > 0; i--) { const j = ri(0, i); [edges[i], edges[j]] = [edges[j], edges[i]]; }
  const par = rooms.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
  for (const [a, b] of edges) {
    const A = find(rooms.indexOf(a)), B = find(rooms.indexOf(b));
    if (A === B && R() > 0.5) continue;
    par[A] = B;
    const wide = R() < (deep ? .6 : .3) ? 2 : 1;
    let x = a.cx, y = a.cy;
    const dig = () => { for (let q = 0; q <= wide; q++) for (let p = 0; p <= wide; p++) set(x + p, y + q, 0); };
    if (a.j === b.j) { while (x !== b.cx) { dig(); x += Math.sign(b.cx - x); } while (y !== b.cy) { dig(); y += Math.sign(b.cy - y); } }
    else { while (y !== b.cy) { dig(); y += Math.sign(b.cy - y); } while (x !== b.cx) { dig(); x += Math.sign(b.cx - x); } }
    dig();
  }
  // cover and pits, kept off the centre lines the corridors use
  for (const r of rooms) {
    const style = r.boss ? 0 : ri(0, 3);
    if (style === 3 || r.w < 7 || r.h < 7) continue;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const px = r.cx + (sx < 0 ? -3 : (r.boss ? 4 : 3)), py = r.cy + (sy < 0 ? -2 : 3);
      if (px <= r.x || py <= r.y || px >= r.x + r.w - 1 || py >= r.y + r.h - 1) continue;
      set(px, py, style === 1 ? 2 : 1);
      if (style === 1 && R() < 0.6) set(px + sx, py, px + sx > r.x && px + sx < r.x + r.w - 1 ? 2 : 0);
    }
  }
  const map = { seed, floor, t, rooms, boss: rooms.find(r => r.boss) };
  // Safety net: anything the pillars cut off becomes floor-reachable or is sealed.
  const f = field(map, map.boss.cx, map.boss.cy);
  for (let i = 0; i < t.length; i++) if (t[i] === 0 && f[i] < 0) t[i] = 1;
  return map;
}

export const tileAt = (m, x, y) => { const i = Math.floor(x / TILE), j = Math.floor(y / TILE); return i < 0 || j < 0 || i >= MAP || j >= MAP ? 1 : m.t[j * MAP + i]; };
export const solid = (m, x, y) => tileAt(m, x, y) === 1;
export const blocked = (m, x, y, b = BODY) => tileAt(m, x - b, y - b) || tileAt(m, x + b, y - b) || tileAt(m, x - b, y + b) || tileAt(m, x + b, y + b);

export function slide(m, o, dx, dy, b = BODY) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4));
  for (let i = 0; i < n; i++) {
    if (!blocked(m, o.x + dx / n, o.y, b)) o.x += dx / n;
    if (!blocked(m, o.x, o.y + dy / n, b)) o.y += dy / n;
  }
}

// The ONE movement function. Server and client prediction both call it, so they agree.
export function movePlayer(m, s, inp) {
  const press = inp.b & BTN.DODGE; if (!press) s.rb = 0;
  if (press && !s.rb && s.ro > 0 && !(s.dt > 0)) { // roll the way you are moving, or straight back if you stand still
    const l = Math.hypot(inp.mx, inp.my), a = l > .1 ? Math.atan2(inp.my, inp.mx) : inp.a + Math.PI; s.ro--; s.rb = 1; s.rolled = 1; s.dt = Math.round(ROLL.time * TICK); s.dx = Math.cos(a) * ROLL.speed; s.dy = Math.sin(a) * ROLL.speed;
  }
  if (s.dt > 0) { s.dt--; slide(m, s, s.dx * DT, s.dy * DT); return; }
  let { mx, my } = inp; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  const v = s.sp * (inp.b & BTN.FOCUS ? FOCUS_SPEED : 1) * (s.gd && press ? GUARD.slow : 1) * (s.fr && inp.b & BTN.FIRE ? FIRE_SLOW : 1) * DT;
  slide(m, s, mx * v, my * v);
}

export function los(m, x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 5);
  for (let i = 1; i < n; i++) if (solid(m, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false;
  return true;
}

// Distance field for pathfinding (4-way flood, tiles)
export function field(m, tx, ty) {
  const f = new Int16Array(MAP * MAP).fill(-1), q = [ty * MAP + tx]; f[q[0]] = 0;
  for (let h = 0; h < q.length; h++) { const c = q[h]; for (const d of [1, -1, MAP, -MAP]) { const n = c + d; if (n >= 0 && n < f.length && f[n] < 0 && m.t[n] === 0) { f[n] = f[c] + 1; q.push(n); } } }
  return f;
}

// Bullets are fully deterministic, so the network only carries births and deaths.
// Returns false when the bullet is finished, 2 when it struck a wall.
export function stepBullet(m, b) {
  if (--b.l <= 0) return false;
  b.age++;
  let a = b.a;
  if (b.c) { b.a += b.c * DT; a = b.a; }
  if (b.w) a += b.w * Math.cos(b.age * DT * b.f);
  if (!b.s) return true;
  const nx = b.x + Math.cos(a) * b.s * DT, ny = b.y + Math.sin(a) * b.s * DT;
  if (solid(m, nx, ny) || solid(m, (nx + b.x) / 2, (ny + b.y) / 2)) {
    if (b.n > 0) { b.n--; if (solid(m, nx, b.y)) b.a = Math.PI - b.a; else b.a = -b.a; return true; }
    return 2;
  }
  b.x = nx; b.y = ny; return true;
}
