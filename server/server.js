// Online play: files, saves, lobbies and raids. Players send buttons and requests; everything is decided here.
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { WebSocketServer } from 'ws';
import { Room } from '../shared/sim.js'; import { CLASSES, CLASS_IDS, SQUAD, TICK, RIVAL_TREASURE, rivalKit } from '../shared/config.js';
import { loadProfile, apply, enter, settle, makeStock, publicProfile } from '../shared/stash.js';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = +(process.env.PORT ?? 8080), WAIT = +process.env.LOBBY_SECONDS || 20, LAG = +process.env.FAKE_LAG || 0, MAX = 12;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png' };
const NAMES = ['Osric', 'Maud', 'Tibb', 'Hesper', 'Corvin', 'Wren', 'Aldous', 'Nettle', 'Piers', 'Sable', 'Godwin', 'Ivo'];

// ---- saves: one JSON file, written to a temporary file first so a crash cannot leave half a save
const DB = process.env.DB_FILE || path.join(ROOT, 'profiles.json'), saves = new Map(); let disk = {}, dirty = false;
try { disk = JSON.parse(fs.readFileSync(DB, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') { console.error(`${DB} cannot be read. Kept a copy as ${DB}.bad`); fs.copyFileSync(DB, DB + '.bad'); } }
for (const t of Object.keys(disk)) saves.set(t, loadProfile(disk[t], CLASS_IDS[0])); // also hands back gear from raids a restart cut short
const profile = t => { let P = saves.get(t); if (!P) { saves.set(t, P = loadProfile(null, CLASS_IDS[0])); dirty = true; } if (!P.shop.length && !P.stocked) { P.shop = makeStock(CLASS_IDS[0]); P.stocked = 1; } return P; };
const flush = () => { if (!dirty) return; dirty = false; fs.writeFileSync(DB + '.tmp', JSON.stringify(Object.fromEntries(saves))); fs.renameSync(DB + '.tmp', DB); };
setInterval(flush, 2000); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { dirty = true; flush(); process.exit(0); });

// ---- files
const server = http.createServer((q, s) => {
  let url; try { url = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { s.statusCode = 400; return s.end(); }
  if (url === '/api/hello') { s.setHeader('content-type', 'application/json'); return s.end(JSON.stringify({ ok: true, players: conns.size, raids: live.size })); }
  const f = path.normalize(path.join(url.startsWith('/shared/') ? ROOT : path.join(ROOT, 'public'), url === '/' ? '/index.html' : url));
  if (!['shared', 'public'].some(d => f.startsWith(path.join(ROOT, d) + path.sep))) { s.statusCode = 404; return s.end(); }
  fs.readFile(f, (e, d) => { if (e) { s.statusCode = 404; return s.end('Not found'); } s.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); s.setHeader('cache-control', 'no-cache'); s.end(d); });
});

// ---- connections
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1024 }), conns = new Map(), lobbies = new Map(), live = new Set(), seated = new Map(), missed = new Map(); // seated: token -> seat in a raid
const send = (c, m) => { if (c.ws.readyState !== 1) return; const d = JSON.stringify(m); LAG ? setTimeout(() => c.ws.readyState === 1 && c.ws.send(d), LAG / 2) : c.ws.send(d); };
const clean = (v, n) => String(v ?? '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, n), tellSave = (c, done) => send(c, { t: 'profile', P: publicProfile(profile(c.token)), done });
wss.on('connection', ws => {
  const c = { ws, n: 0, seen: Date.now() }; ws.on('error', () => { }); ws.on('pong', () => { c.seen = Date.now(); });
  const rate = setInterval(() => { c.n = 0; }, 1000), beat = setInterval(() => { if (Date.now() - c.seen > 15000) ws.terminate(); else ws.ping(); }, 5000);
  ws.on('message', d => { c.seen = Date.now(); if (++c.n > 120) return ws.close(); let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return; LAG ? setTimeout(() => handle(c, m), LAG / 2) : handle(c, m); });
  ws.on('close', () => { clearInterval(rate); clearInterval(beat); leave(c); if (conns.get(c.token) !== c) return; conns.delete(c.token); const seat = seated.get(c.token); if (seat) { seat.raid.room.abandon(seat.id); seat.c = null; } }); // a bot plays on until they return
});
function leave(c) { const l = c.lobby; if (!l) return; c.lobby = null; l.who = l.who.filter(x => x !== c); tell(l); }
function handle(c, m) {
  if (m.t === 'hi') return hello(c, m);
  if (!c.token || conns.get(c.token) !== c) return;
  const seat = seated.get(c.token);
  if (m.t === 'i') return seat?.raid.room.input(seat.id, m);
  if (m.t === 'c') return seat?.raid.room.command(seat.id, m);
  if (m.t === 'quit' && seat) { const p = seat.raid.room.find(seat.id); if (p?.alive) seat.raid.room.roomOf(seat.id).die(p, null, 'the Gutter'); return; }
  if (m.t === 'leave') return leave(c);
  if (m.t === 'start' && c.lobby) return launch(c.lobby);
  if (seat) return; // no shopping or joining while your character is in a raid
  if (m.t === 'op') { const ok = apply(profile(c.token), m.op); if (ok) dirty = true; return tellSave(c, ok ? m.n : 0); }
  if (m.t !== 'join' || c.lobby) return;
  c.name = clean(m.name, 14) || 'Stranger'; c.cls = Object.hasOwn(CLASSES, m.cls) ? m.cls : CLASS_IDS[0]; c.squad = clean(m.squad, 12).toLowerCase(); c.fill = !!m.fill;
  const code = clean(m.room, 12).toLowerCase(); let l = lobbies.get(code); if (!l) lobbies.set(code, l = { code, who: [], left: code ? null : WAIT }); // a named room waits for someone to press start
  c.lobby = l; l.who.push(c); tell(l); if (l.who.length >= MAX) launch(l);
}
function hello(c, m) {
  if (c.token || !/^[0-9a-f]{32}$/.test(m.token)) return; const tab = String(m.tab).slice(0, 40), old = conns.get(m.token);
  if (old && old.tab !== tab && old.ws.readyState === 1) return send(c, { t: 'busy' }); // the same browser is already playing in another window
  c.token = m.token; c.tab = tab; conns.set(c.token, c); if (old) { send(old, { t: 'replaced' }); leave(old); old.ws.close(); }
  tellSave(c);
  const seat = seated.get(c.token); if (seat) { seat.c = c; send(c, seat.raid.room.reclaim(seat.id)); } else if (missed.has(c.token)) { send(c, { t: 'missed', res: missed.get(c.token) }); missed.delete(c.token); }
}
const tell = l => { for (const c of l.who) send(c, { t: 'lobby', in: l.left, code: l.code, who: l.who.map(x => [x.name, x.cls, x.squad, x.fill]) }); };
setInterval(() => { for (const l of lobbies.values()) { if (!l.who.length) { lobbies.delete(l.code); continue; } if (l.left === null) continue; if (--l.left <= 0) launch(l); else tell(l); } }, 1000);

// ---- raids
const botSeat = (name, team, cls = CLASS_IDS[Math.random() * 6 | 0]) => ({ name, cls, gear: rivalKit(Math.random, cls, RIVAL_TREASURE[0]), team, bot: true, sk: [Math.random() < .4 ? 'x' : 'q', 'e'] });
function launch(l) {
  if (lobbies.get(l.code) !== l || !l.who.length) return; lobbies.delete(l.code);
  const teams = [], byName = new Map(); let next = 1;
  for (const c of l.who) { let t = c.squad && byName.get(c.squad); if (!t || t.n >= 3) { teams.push(t = { id: next++, n: 0, fill: false }); if (c.squad) byName.set(c.squad, t); } t.n++; t.fill ||= c.fill; c.team = t.id; }
  const seats = l.who.map(c => { const P = profile(c.token), load = P.load[c.cls]; return { name: c.name, cls: c.cls, team: c.team, sk: load || ['q', 'e'], perks: P.chars[c.cls].perks, gear: enter(P, c.cls), key: c }; });
  const names = [...NAMES].sort(() => Math.random() - .5); let k = 0; const bot = team => seats.push(botSeat(names[k++ % 12], team));
  for (const t of teams) if (t.fill) while (t.n < 3) { bot(t.id); t.n++; }
  const size = Math.max(...teams.map(t => t.n)); for (let n = teams.length; n < SQUAD.teams[size]; n++) { const id = next++; for (let i = 0; i < size; i++) bot(id); }
  const room = new Room({ late: true, seed: Math.random() * 2 ** 31 | 0, seats }), raid = { room, seats: [] }; live.add(raid); dirty = true;
  for (const p of room.players.values()) if (p.key) { const c = p.key, seat = { raid, id: p.id, token: c.token, cls: p.cls, c }; p.key = null; p.person = true; raid.seats.push(seat); seated.set(c.token, seat); c.lobby = null; send(c, room.hello(p.id)); }
}
function finishSeat(s, res) { // runs whether or not they are connected
  const P = profile(s.token); settle(P, s.cls, res); P.shop = makeStock(s.cls); dirty = true; seated.delete(s.token); s.done = true;
  const shown = { ...res, worn: [], bagged: [], loot: res.loot.map(() => 0) }; if (s.c) { tellSave(s.c); send(s.c, { t: 'missed', res: shown, live: true }); } else missed.set(s.token, shown);
}
let last = performance.now(), acc = 0; export const load = { worst: 0, ms: 0, n: 0, bytes: 0 };
setInterval(() => { // fixed steps, catching up after a stall
  const t = performance.now(); acc = Math.min(acc + t - last, 200); last = t;
  while (acc >= 1000 / TICK) {
    acc -= 1000 / TICK; const t0 = performance.now();
    for (const r of live) {
      try { r.room.tick(); } catch (e) { console.error('raid stopped', e); for (const s of r.seats) if (!s.done) { seated.delete(s.token); const P = profile(s.token); if (P.away) { P.chars[P.away.cls].worn = P.away.gear; P.away = null; } if (s.c) { tellSave(s.c); send(s.c, { t: 'crash' }); } } live.delete(r); continue; } // give the gear back, keep the server up
      for (const s of r.seats) if (!s.done) { const res = r.room.find(s.id)?.result; if (res) finishSeat(s, res); else if (s.c && s.c.ws.bufferedAmount < 200000) send(s.c, r.room.snapshot(s.id)); }
      if (r.room.over || r.seats.every(s => s.done)) live.delete(r);
    }
    const d = performance.now() - t0; load.ms += d; load.n++; load.worst = Math.max(load.worst, d);
  }
}, 8);
server.listen(PORT, () => {
  const port = server.address().port, lan = Object.values(os.networkInterfaces()).flat().filter(a => a.family === 'IPv4' && !a.internal).map(a => `http://${a.address}:${port}`);
  console.log(`Wickfall is running.\n  On this computer:    http://localhost:${port}` + lan.map(a => `\n  On the same network: ${a}`).join('') + `\n  Solo practice:       http://localhost:${port}/?solo` + (LAG ? `\n  Pretending everyone has ${LAG}ms of lag` : ''));
});
