// PARKED: online play. Works with bare loadouts; stash and shop are browser-only for now.
// Static files, lobbies and raids. Players send buttons only; everything else is decided here.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { WebSocketServer } from 'ws';
import { Room } from '../shared/sim.js'; import { CLASSES, CLASS_IDS, SQUAD, TICK } from '../shared/config.js';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = +process.env.PORT || 8080, WAIT = +process.env.LOBBY_SECONDS || 20, LAG = +process.env.FAKE_LAG || 0;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png' };
const NAMES = ['Osric', 'Maud', 'Tibb', 'Hesper', 'Corvin', 'Wren', 'Aldous', 'Nettle', 'Piers', 'Sable', 'Godwin', 'Ivo'];

// --- banked gold, one JSON file. Swap for a database when this leaves your machine.
const DB = process.env.DB_FILE || path.join(ROOT, 'profiles.json'); let db = {}; try { db = JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { } db = Object.assign(Object.create(null), db);
let dirty = false; setInterval(() => { if (dirty) { dirty = false; fs.writeFile(DB, JSON.stringify(db), () => { }); } }, 2000);
const profile = t => db[t] ||= { gold: 60, best: 0, raids: 0, out: 0 };

const server = http.createServer((q, s) => {
  const url = new URL(q.url, 'http://x').pathname; if (url === '/api/hello') { s.setHeader('content-type', 'application/json'); return s.end(JSON.stringify({ ok: true, raids: live.size })); }
  const base = url.startsWith('/shared/') ? ROOT : path.join(ROOT, 'public'); let f; try { f = path.normalize(path.join(base, decodeURIComponent(url === '/' ? '/index.html' : url))); } catch { s.statusCode = 400; return s.end(); }
  if (!f.startsWith(path.join(ROOT, 'shared') + path.sep) && !f.startsWith(path.join(ROOT, 'public') + path.sep)) { s.statusCode = 404; return s.end(); }
  fs.readFile(f, (e, d) => { if (e) { s.statusCode = 404; return s.end('Not found'); } s.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); s.setHeader('cache-control', 'no-cache'); s.end(d); });
});
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1024 }), lobbies = new Map(), live = new Set();
const send = (c, m) => { if (c.ws.readyState !== 1) return; const d = JSON.stringify(m); LAG ? setTimeout(() => c.ws.readyState === 1 && c.ws.send(d), LAG / 2) : c.ws.send(d); };
const clean = (v, n) => String(v ?? '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, n);

wss.on('connection', ws => {
  const c = { ws, n: 0 }; ws.on('error', () => { });
  const rate = setInterval(() => { c.n = 0; }, 1000);
  ws.on('message', d => { if (++c.n > 90) return ws.close(); let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return; LAG ? setTimeout(() => handle(c, m), LAG / 2) : handle(c, m); });
  ws.on('close', () => { clearInterval(rate); if (c.lobby) { c.lobby.who = c.lobby.who.filter(x => x !== c); tell(c.lobby); } if (c.raid) { c.raid.room.abandon(c.id); c.raid.who.delete(c); } });
});
function handle(c, m) {
  if (m.t === 'i') return c.raid?.room.input(c.id, m);
  if (m.t === 'c') return c.raid?.room.command(c.id, m);
  if (m.t === 'start' && c.lobby) return launch(c.lobby);
  if (m.t !== 'join' || c.lobby || c.raid) return;
  if (!/^[0-9a-f]{32}$/.test(m.token)) return c.ws.close();
  c.token = m.token; c.name = clean(m.name, 14) || 'Stranger'; c.cls = Object.hasOwn(CLASSES, m.cls) ? m.cls : CLASS_IDS[0]; c.squad = clean(m.squad, 12).toLowerCase(); c.sk = Array.isArray(m.sk) && m.sk.length === 2 && m.sk[0] !== m.sk[1] && m.sk.every(k => ['q', 'e', 'x'].includes(k)) ? m.sk : ['q', 'e']; c.perks = Array.isArray(m.perks) ? [...new Set(m.perks.map(String))] : [];
  send(c, { t: 'bank', bank: profile(c.token) });
  const code = clean(m.room, 12).toLowerCase(); let l = lobbies.get(code); if (!l) lobbies.set(code, l = { code, who: [], left: WAIT });
  c.lobby = l; l.who.push(c); tell(l); if (l.who.length >= 12) launch(l);
}
const tell = l => { for (const c of l.who) send(c, { t: 'lobby', in: l.left, who: l.who.map(x => [x.name, x.cls, x.squad]) }); };
setInterval(() => { for (const l of lobbies.values()) { if (!l.who.length) { lobbies.delete(l.code); continue; } if (--l.left <= 0) launch(l); else tell(l); } }, 1000);

function launch(l) {
  if (lobbies.get(l.code) !== l) return; lobbies.delete(l.code);
  const teams = new Map(); let next = 1; const squads = [];
  const seats = l.who.map(c => {
    let tm; if (c.squad) { let s = teams.get(c.squad); if (!s || s.n >= 3) teams.set(c.squad, s = { id: next++, n: 0 }); s.n++; tm = s.id; squads[tm] = s.n; } else tm = next++;
    const p = profile(c.token); p.raids++; dirty = true;
    return { name: c.name, cls: c.cls, team: tm, sk: c.sk, perks: c.perks, key: c };
  });
  const size = Math.max(1, ...squads.filter(Boolean)), names = [...NAMES].sort(() => Math.random() - .5); // bots squad up to match the biggest human squad
  const want = SQUAD.teams[size], have = new Set(seats.map(s => s.team)).size;
  for (let i = 0; i < (want - have) * size; i++) { if (i % size === 0 && i) next++; seats.push({ name: names[i % 12], cls: CLASS_IDS[Math.random() * 6 | 0], team: next, bot: true }); }
  const room = new Room({ seed: Math.random() * 2 ** 31 | 0, seats }), raid = { room, who: new Set(l.who) }; live.add(raid);
  for (const p of room.players.values()) if (p.key) { const c = p.key; c.id = p.id; c.lobby = null; c.raid = raid; send(c, room.hello(p.id)); }
}
// fixed-step loop that catches up if the process stalls
let last = performance.now(), acc = 0;
setInterval(() => {
  const t = performance.now(); acc = Math.min(acc + t - last, 200); last = t;
  while (acc >= 1000 / TICK) {
    acc -= 1000 / TICK;
    for (const r of live) {
      r.room.tick();
      for (const c of r.who) { const s = r.room.snapshot(c.id); if (s.res && !c.paid) { c.paid = true; const p = profile(c.token); p.gold += s.res.value; if (s.res.out) { p.out++; p.best = Math.max(p.best, s.res.value); } dirty = true; send(c, { t: 'bank', bank: p }); } if (c.ws.bufferedAmount < 200000) send(c, s); }
      if (r.room.over || !r.who.size || !r.room.humansLeft) { live.delete(r); }
    }
  }
}, 8);
server.listen(PORT, () => console.log(`Wickfall on http://localhost:${PORT}` + (LAG ? ` with ${LAG}ms fake lag` : '')));
