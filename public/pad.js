// Xbox-style controller. Play: twin stick. Menus: move focus, A press, X second action, B back, LB/RB tabs.
export const PAD = { dead: .22, fire: .35, assist: .16, assistRange: 190 }; // assist = how far off (radians) aim may be and still be pulled on target. 0 turns it off
export const pad = { on: false, mx: 0, my: 0, ax: 0, ay: 0, aiming: false, b: [], hit: () => false };
let was = [], last = null, repeat = 0, index = 0, panel = null;
const stick = (x, y) => { const l = Math.hypot(x, y); if (l < PAD.dead) return [0, 0]; const k = Math.min(1, (l - PAD.dead) / (.95 - PAD.dead)) / l; return [x * k, y * k]; };
export function poll(onUse) {
  let g = null; try { const all = [...navigator.getGamepads()].filter(q => q?.connected); g = all.find(q => q.mapping === 'standard') || all[0]; } catch { } // some embedded pages block controllers
  if (!g) { const had = pad.on; pad.on = false; pad.b = []; was = []; last = null; pad.hit = () => false; return had ? 'lost' : null; }
  last = g; const b = g.buttons.map(q => q.value); [pad.mx, pad.my] = stick(g.axes[0] || 0, g.axes[1] || 0); [pad.ax, pad.ay] = stick(g.axes[2] || 0, g.axes[3] || 0); pad.aiming = Math.hypot(pad.ax, pad.ay) > .05;
  const p = was; pad.b = b; pad.hit = i => b[i] > .5 && !(p[i] > .5); was = b;
  if (b.some(v => v > .5) || pad.mx || pad.my || pad.aiming) onUse(); return null;
}
export function rumble(ms, strong) { if (pad.on) try { last?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * .7 })?.catch?.(() => { }); } catch { } }

const items = root => [...root.querySelectorAll('button,input')].filter(e => !e.disabled && e.offsetParent);
// Move keyboard focus around a panel. dpadOnly keeps the left stick free for walking while the bag is open.
export const leavePanel = () => { panel = null; };
export function navigate(root, dpadOnly, now) {
  const list = items(root); if (!list.length) return; if (panel !== root) { panel = root; index = 0; } let cur = document.activeElement;
  if (!list.includes(cur)) { cur = list[Math.min(index, list.length - 1)]; cur.focus({ focusVisible: true }); }
  let dx = (pad.b[15] > .5) - (pad.b[14] > .5), dy = (pad.b[13] > .5) - (pad.b[12] > .5); if (!dpadOnly && !dx && !dy) { if (Math.abs(pad.mx) > .5) dx = Math.sign(pad.mx); else if (Math.abs(pad.my) > .5) dy = Math.sign(pad.my); }
  if (!dx && !dy) repeat = 0; else if (now > repeat) {
    const first = !repeat; repeat = now + (first ? 320 : 120); const a = cur.getBoundingClientRect(), cx = a.x + a.width / 2, cy = a.y + a.height / 2; let best = null, bd = 1e9;
    for (const e of list) { if (e === cur) continue; const r = e.getBoundingClientRect(), x = r.x + r.width / 2 - cx, y = r.y + r.height / 2 - cy, along = x * dx + y * dy, off = Math.abs(x * dy) + Math.abs(y * dx); if (along < 6) continue; const d = along + off * 2; if (d < bd) { bd = d; best = e; } }
    if (best) { best.focus({ focusVisible: true }); best.scrollIntoView({ block: 'nearest' }); cur = best; }
  }
  index = list.indexOf(cur);
  if (pad.hit(0)) cur.click(); else if (pad.hit(2)) cur.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
}
