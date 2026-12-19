// Little stages that show a skill by really casting it: the same Room and the same casting code as a raid.
import { TICK, DT, BTN, MAP, CLASSES } from '/shared/config.js';
import { Room } from '/shared/sim.js';
import { sprite, drawShot, cv } from './art.js';

export const STAGE = { w: 124, h: 58 }; // world pixels, shown at 2x
const OX = 30 * 16, OY = 30 * 16, MID = OY + STAGE.h / 2, TAU = Math.PI * 2, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
// x = where you stand, foe = where the target stands, loop in seconds
const base = { x: 30, foe: 100, loop: 2.6 };
const PLAN = {
  attack: { warden: { foe: 78 }, snuffer: { foe: 92 }, lampwright: { walls: 1, aim: .55, foe: 96 } },
  q: { warden: { x: 40, shots: 1, loop: 2.2 }, cinder: { x: 56, foe: 112 }, fletcher: {}, snuffer: { after: 1, foe: 92 }, lampwright: { x: 56, foe: 0, hurt: 1, loop: 3.4 }, piper: { x: 50, foe: 106, loop: 3.6 } },
  e: { warden: { x: 20, foe: 70, loop: 1.8 }, cinder: { x: 18, foe: 0, loop: 1.8 }, fletcher: { x: 76, foe: 108, loop: 1.9 }, snuffer: { x: 22, foe: 0, loop: 2 }, lampwright: { x: 50, shots: 1, at: 1.1, loop: 2.2 }, piper: { x: 30, shots: 1, loop: 3.4 } },
  x: { warden: { x: 56, foe: 108, loop: 2 }, cinder: {}, fletcher: { x: 14, foe: 126, pan: 56, loop: 2.4 }, snuffer: { x: 56, foe: 106, loop: 1.7 }, lampwright: { walls: 1, aim: .6, foe: 96, loop: 3 }, piper: { loop: 2.8 } },
};

export class Preview {
  constructor(canvas, cls, skill, perks, weapon, draw, neck) {
    this.c = canvas; canvas.width = STAGE.w; canvas.height = STAGE.h; this.g = canvas.getContext('2d'); this.draw = draw; this.cls = cls; this.skill = skill; this.plan = { ...base, ...PLAN[skill === 'fire' ? 'attack' : skill][cls] }; this.acc = 0; this.fx = [];
    const r = this.r = new Room({ seed: 7, seats: [{ name: '', cls, team: 1, sk: [skill === 'fire' ? 'q' : skill, skill === 'e' ? 'q' : 'e'], perks, gear: [weapon, null, null, null, neck] }] });
    r.map.t.fill(0); if (this.plan.walls) for (let x = 0; x < MAP; x++) for (let y = 0; y < MAP; y++) if (y < 30 || y > 32 || x < 29 || x > 36) r.map.t[y * MAP + x] = 1;
    r.chests = []; r.lightFlues = () => { }; const tick = r.mobTick; r.mobTick = m => { if (m !== this.foe) tick.call(r, m); }; this.p = [...r.players.values()][0]; this.reset();
    if (still) { for (let i = 0; i < TICK * Math.min(1, this.plan.loop / 2); i++) this.step(); this.paint(1); }
  }
  reset() {
    const { r, p, plan } = this; this.n = 0; this.fx = []; r.k = 0; r.bullets.clear(); r.mobs.clear(); r.items.clear(); r.zones = []; r.todo = []; r.zone.r = 9999;
    Object.assign(p, { x: OX + plan.x, y: MID, px: OX + plan.x, py: MID, a: plan.aim || 0, hp: plan.hurt ? p.max * .3 : p.max, safe: 0, cF: 0, cQ: 0, cE: 0, cH: 0, lunge: null, hv: 0, rec: 0, ch: 0, pb: 0, dt: 0, stance: 0, stealth: 0, spiral: 0, snare: 0, bonus: 0, deep: 0, march: 0, still: 0, ram: null, nt: 0, burrs: 0, combo: 0, nextSk: 0, echo: null, drag: null, prime: 0, burn: 0, heat: 0, ash: 0 }); p.q.length = 0;
    this.foe = plan.foe ? r.addMob('folio', OX + plan.foe, MID + (plan.walls ? 8 : 0)) : null; if (this.foe) { this.foe.hp = this.foe.max = 1e6; this.foe.r = 7; } this.hit = 0;
  }
  step() {
    const { r, p, plan, skill } = this; if (++this.n > plan.loop * TICK) this.reset();
    const t = this.n / TICK, at = plan.at || .35; let b = 0; p.px = p.x; p.py = p.y;
    if (skill === 'fire') { const f = p.fire; if (t > .25 && (!f.charge || p.ch < r.drawTime(p))) b |= BTN.FIRE; } else { if (t >= at && t < at + .1) b |= BTN.Q; if (plan.after && t > at + .7) b |= BTN.FIRE; }
    if (plan.shots && this.n % 9 === 0 && t < plan.loop - .5) r.shoot({ id: -1, team: 9, x: OX + STAGE.w + 6, y: MID + (this.n % 4 - 1.5) * 7 }, { a: Math.PI, s: 105, l: 60, r: 3, d: 1, k: 'foe' });
    r.input(p.id, { s: this.n, mx: 0, my: 0, a: plan.aim || 0, b }); const hp = this.foe?.hp; r.tick(); r.zone.r = 9999; if (p.hp < 10) p.hp = p.max; if (plan.hurt && t < .2) p.hp = p.max * .3;
    if (this.foe) { this.foe.x = OX + plan.foe; this.foe.y = MID + (plan.walls ? 8 : 0); if (this.foe.hp < hp) this.hit = 4; else if (this.hit) this.hit--; }
    for (const e of p.out.e) { if (e[0] === 'fx') this.fx.push([e[1], e[2], e[3], e[4], 10]); if (e[0] === 'boom') this.fx.push([e[1], e[2], 13, '#ff8a3a', 8]); if (e[0] === 'flash') this.fx.push([e[1], e[2], e[3], '#fff3b0', 10]); if (e[0] === 'blink') this.fx.push([e[1], e[2], 12, '#8a7f8c', 9], [e[3], e[4], 12, '#ff8a3a', 9]); } p.out = { b: [], d: [], e: [], go: null }; p.known.clear();
    this.fx = this.fx.filter(f => f[4]-- > 0);
  }
  frame(dt) { if (still) return; this.acc = Math.min(this.acc + dt, .1); while (this.acc >= DT) { this.acc -= DT; this.step(); } this.paint(this.acc / DT); }
  paint(al) {
    const { g, r, p, plan } = this, now = performance.now() / 1000, W = STAGE.w, H = STAGE.h, px = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }; g.imageSmoothingEnabled = false;
    if (!this.bg) { const s = this.bg = cv(W, H), q = s.getContext('2d'); q.fillStyle = '#3d3036'; q.fillRect(0, 0, W, H); for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { q.fillStyle = ['#41343a', '#3a2d33', '#463840'][(x * 5 + y * 3) % 7 % 3]; q.fillRect(x * 16, y * 16, 15, 15); } if (plan.walls) { q.fillStyle = '#6c7a78'; q.fillRect(0, 48, W, 10); q.fillRect(112, 0, 12, H); q.fillStyle = '#8b9a95'; q.fillRect(0, 48, 112, 2); q.fillRect(112, 0, 2, 50); } }
    const t = this.n / TICK - (plan.at || .35), pan = plan.pan ? Math.round(plan.pan * Math.max(0, Math.min(1, t * 2.2))) : 0; g.drawImage(this.bg, -pan % 112, 0); if (pan) g.drawImage(this.bg, 112 - pan % 112, 0); g.save(); g.translate(-OX - pan, -OY);
    for (const z of r.zones) { g.fillStyle = '#ffe88a33'; g.strokeStyle = '#ffe88a'; g.lineWidth = 1; g.beginPath(); g.arc(z.x, z.y, CLASSES.lampwright.q.radius * .6, 0, TAU); g.fill(); g.stroke(); px('#6b5b3c', z.x - 3 | 0, z.y - 8 | 0, 6, 9); px('#fffbe0', z.x - 2 | 0, z.y - 6 | 0, 4, 5); }
    for (const m of r.mobs.values()) { if (m === this.foe) { const s = sprite('dummy', this.hit ? '#fff6e8' : ''); px('#00000055', m.x - 5, m.y + 8, 11, 2); g.drawImage(s, Math.round(m.x - 7 + (this.hit ? 1 : 0)), Math.round(m.y - 9)); } else { const s = sprite(m.k); g.drawImage(s, Math.round(m.x - s.width / 2), Math.round(m.y - s.height / 2)); } }
    const x = p.px + (p.x - p.px) * al, y = p.py + (p.y - p.py) * al, near = Math.hypot(p.x - p.px, p.y - p.py) < 30;
    this.draw(g, { cls: this.cls }, near ? x : p.x, near ? y : p.y, p.a, r.flags(p), p.dt > 0, false, p.ch * 24 / r.drawTime(p), true, plan.hurt ? p.hp / p.max * 100 : null, p.gear[0]?.w, p.gear[0]?.tier, p.gear[4]?.j);
    for (const b of r.bullets.values()) drawShot(g, b, b.px === undefined ? b.x : b.x, b.y, b.tm === 9);
    for (const f of this.fx) { const t = 1 - f[4] / 10; g.globalAlpha = Math.max(0, 1 - t); g.strokeStyle = f[3]; g.lineWidth = 2; g.beginPath(); g.arc(f[0], f[1], Math.max(1, f[2] * (.3 + t * .7)), 0, TAU); g.stroke(); g.globalAlpha = 1; }
    g.restore();
  }
}
