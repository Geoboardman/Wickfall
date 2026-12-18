// All art is drawn from these strings or generated in code. Edit a character, reload, done.
import { JEWELS } from '/shared/config.js';
const P = {
  warden: { k: '#1a1013', b: '#c98a2e', B: '#f0c35a', d: '#7d4d1d', e: '#fff3c4', c: '#5c2f33', C: '#7e4242', m: '#8d98a0' },
  cinder: { k: '#1a1013', h: '#3a1f2b', H: '#5a2f3c', r: '#d8432b', o: '#ff9a3d', s: '#e8b792', c: '#6d2330', C: '#97323a', e: '#1a1013' },
  fletcher: { k: '#131a10', h: '#3f6130', H: '#6c9440', t: '#b98a52', s: '#d7a77a', c: '#4a3a26', C: '#6d5535', e: '#131a10' },
  snuffer: { k: '#120f1c', h: '#4d4270', H: '#7a69a8', e: '#f4e27a', c: '#2c2643', C: '#403660', m: '#b9bdc9' },
  lampwright: { k: '#1a150c', m: '#6b5b3c', M: '#a08a55', g: '#ffe88a', G: '#fffbe0', o: '#ffab3a', c: '#2f5560', C: '#467a84' },
  piper: { k: '#0f1a1b', w: '#e9e2c9', W: '#bdb394', e: '#0f1a1b', t: '#8a7b5c', c: '#1f5a5c', C: '#34807d' },
  mite: { k: '#140d1c', b: '#5a3a78', B: '#8658a8', e: '#ff6a8a' },
  censer: { k: '#171012', m: '#8a6a3a', M: '#c9a256', o: '#ff6a3a', c: '#5a4426' },
  folio: { k: '#171012', p: '#e6d7b0', P: '#b59e70', r: '#a02a3a', e: '#171012' },
  skull: { k: '#0f1a1b', w: '#e9e2c9', W: '#a9d6d0', e: '#0f1a1b' },
  bone: { k: '#0f1a1b', w: '#e9e2c9', W: '#b8ad8c' },
  sexton: { k: '#0e0a12', h: '#2b2336', H: '#463a58', e: '#ff4d6a', w: '#cfc6ae', W: '#978d75', m: '#7d848c', M: '#b4bcc4', r: '#6d1f35' },
  tallow: { k: '#2a1a12', w: '#f3e3b8', W: '#d9b978', d: '#a8803f', e: '#3a1a0c', o: '#ff8a2a', y: '#fff3b0' },
  droplet: { k: '#2a1a12', w: '#f3e3b8', W: '#d9b978', e: '#3a1a0c', o: '#ff8a2a' },
  moth: { k: '#1a1418', g: '#8c7a6a', G: '#c9b79a', d: '#5c4a44', e: '#ffd23a', o: '#ff8a2a' },
  weeper: { k: '#2a1a12', w: '#f3e3b8', W: '#d9b978', d: '#a8803f', e: '#3a1a0c', o: '#ff8a2a', y: '#fff3b0', b: '#5b8fa8' },
  chandler: { k: '#1c100c', a: '#5a2c1e', A: '#84432a', w: '#f3e3b8', W: '#d9b978', e: '#ffd23a', o: '#ff8a2a', y: '#fff3b0', m: '#7d848c', M: '#b4bcc4', d: '#a8803f' },
  pall: { k: '#110d14', h: '#3a3040', H: '#574a60', w: '#e9e2c9', e: '#ff5a3a', b: '#6b4226', B: '#946038', m: '#c9a256' },
  dummy: { k: '#1a1013', s: '#d9b36a', S: '#a87f3e', w: '#6b4226', r: '#c8371f' },
  chest: { k: '#170f0c', b: '#6b4226', B: '#946038', m: '#c9a256', e: '#fff0b0' },
};
const S = {
  warden: ['.....kkkk.....','....kBBBbk....','...kBBbbbdk...','...kBbbbbdk...','..kBbbbbbbdk..','..kBkeekeekk..','..kBbbbbbbdk..','.kBBbbbbbbbdk.','.kkkkkkkkkkkk.','..kCcmmmmcck..','.kCCcmmmmccck.','.kCccmmmmcck..','..kkccccccck..'],
  cinder: ['........koo...','......kkHrk...','.....kHHhk....','....kHHhhk....','....krrrrk....','.kkkHHhhhhkkk.','kHHHHhhhhhhhhk','.kkksesseskkk.','...kssssssk...','...kCcccck....','..kCCcccccck..','..kCccccccck..','..kkccccccck..'],
  fletcher: ['.t..........t.','.tt.kkkkkk.tt.','..tkHHHhhhkt..','...kHHhhhhhk..','..kHHhhhhhhk..','..kHhssssshk..','..kHhsesseshk.','..kkhssssshk..','...kkhhhhkk...','..kCCcHccck...','..kCccchcck...','..kCccccHck...','..kkccccckk...'],
  snuffer: ['......kk......','.....kHhk.....','.....kHhk.....','....kHHhhk....','....kHhhhk....','...kHHhhhhk...','...kHkkkkhk...','..kHkekkekhk..','..kHhkkkkhhk..','...kCcccck....','..kmCccccmk...','..kmkccckmk...','...kkccckk....'],
  lampwright: ['.....kkkk.....','....k....k....','...kkmmmmkk...','..kMMmmmmmmk..','...kgGGGgk....','..kMgGooGgmk..','..kMgGooGgmk..','..kMggGGggmk..','..kMMmmmmmmk..','...kCcccck....','..kCCccccck...','..kCcccccck...','..kkccccckk...'],
  piper: ['.kk........kk.','kwWk.kkkk.kwWk','kwk.kwwwwk.kwk','kwwkwwwwwwkwwk','.kkwwwwwwwWkk.','..kwkkwwkkWk..','..kwkkwwkkWk..','...kwwwwWWk...','....kwkkWk....','...kCkWWkck...','..kCCckkcck...','..kCcccccck...','..kkccccckk...'],
  mite: ['..............','...k......k...','....k.kk.k....','...kkBBBkkk...','..kBBBbbbbbk..','.kBBbbbbbbbbk.','.kBekbbbekbbk.','.kbeebbbeebbk.','..kbbbbbbbbk..','.k.kkkkkkkk.k.','k..k..kk..k..k','..k..k..k..k..'],
  censer: ['......kk......','.....kMMk.....','......kk......','....kkMMkk....','...kMMmmmck...','..kMMmmmmmck..','..kMkookookk..','..kmooooooomk.','..kmkookookk..','...kmmmmmck...','....kkmmkk....','.....kcck.....','......kk......'],
  folio: ['kkkk......kkkk','kppPkk..kkPppk','kpppPPkkPPpppk','kprrpPkkPprrpk','kppppPrrPppppk','kpekpPrrPpekpk','kpeepPrrPpeepk','kppppPrrPppppk','kkkppPrrPppkkk','...kkPrrPkk...','.....kkkk.....'],
  skull: ['..kkkkkk..','.kwwwwwWk.','kwwwwwwwWk','kwkkwwkkWk','kwkkwwkkWk','.kwwkkwWk.','..kwwwWk..','..kwkwkk..','...kkkk...'],
  bone: ['..kk.kk...','.kwwkwwk..','.kwwwwwk..','..kwwWk...','..kwwWk...','..kwwWk...','..kwwWk...','..kwwWk...','.kwwwwWk..','.kwWkwWk..','..kk.kk...'],
  sexton: ['.........kkkkkk.........','.......kkHHHHhhkk.......','......kHHHHhhhhhhk......','.....kHHHhhhhhhhhhk.....','.....kHHkkkkkkkkhhk.....','....kHHkkwwwwwwkkhhk....','....kHhkwkkwwkkWkhhk....','....kHhkwkewwkeWkhhk....','....kHhkwwwwwwWWkhhk....','....kHhkkwkwkwWkkhhk....','...kHHhhkkwkwkkkhhhhk...','..kHHHhhhkkkkkkhhhhhhk..','.kHHHhhhhhkrrkhhhhhhhhk.','.kHHhhkhhhkrrkhhhhkhhhk.','.kHhhkkhhhkrrkhhhhkkhhk.','.kwwk.khhhkrrkhhhhk.kwwk','.kwWk.khhhkrrkhhhhk.kwWk','..kk..khhhkrrkhhhhk..kk.','......kHhhkrrkhhhhk.....','.....kHHhhkrrkhhhhhk....','.....kHhhhkrrkhhhhhk....','....kHHhhkhhhhkhhhhhk...','....kkkhhkkhhkkhhkkkk...','.......kk..kk..kk.......'],
  tallow: ['......oy......', '......yo......', '.....kkkk.....', '...kkwwwwkk...', '..kwwwwwwWWk..', '..kweewweeWk..', '..kweewweeWk..', '..kwwwwwwWWk..', '.kkwwkkkkWWkk.', 'kwwkwwwwWWkWWk', 'kwWkwwwwWWkWdk', 'kwk.kwwwWWk.kk', '.k..kwwwWWk...', '...kwwwwWWWk..', '..kwwWWWWWddk.', '..kkkkkkkkkkk.'],
  droplet: ['....oo....', '....kk....', '...kwwk...', '..kwwwWk..', '.kwewweWk.', '.kwwwwWWk.', '.kwwwWWWk.', '..kkkkkk..'],
  moth: ['.kk..........kk.', 'kGgk..o..o..kgGk', 'kGGgk.k..k.kgGGk', 'kGeGgkkddkkgGeGk', 'kGGGgkdGGdkgGGGk', '.kGGgkeddekgGGk.', '..kggkdGGdkggk..', '...kkkddddkkk...', '..kgGkdGGdkGgk..', '..kGgk.kk.kgGk..', '...kk......kk...'],
  weeper: ['......oy......', '......oy......', '.....kyok.....', '.....kkkk.....', '....kwwwWk....', '...kwwwwWWk...', '...kwkwwkWk...', '...kebwwebk...', '...kwbwwbWk...', '..kwwbwwbWWk..', '..kwwwkkwWWk..', '..kwwwwwwWWk..', '.kwwWwwwWWWdk.', '.kwwWwwwWWddk.', 'kwwWWWWWWWdddk', 'kkkkkkkkkkkkkk'],
  chandler: ['..o...o...oo...o...o....', '..y...y...yy...y...y....', '..w...w...ww...w...w....', '..w...w...ww...w...w....', '.mmmmmmmmmmmmmmmmmmm....', '...k....kkkkkk....k.....', '......kkwwwwwwkk........', '.....kwwwwwwwwWWk.......', '.....kwkkwwwkkwWk.......', '.....kwkekwkekwWk....kk.', '.....kwwwwwwwwWWk...kMMk', '......kwkwkwkwWk....kMmk', '....kkkkwwwwwWkkkk..kmmk', '...kAAaakkkkkkaaAAk.kMk.', '..kAAaaaaAAaaaaaAAakMk..', '.kAAakaaaAAaaaakaAakk...', '.kAak.kaaAAaaak.kaak....', '.kwwk.kaaAAaaak.kwwk....', '.kwWk.kaaAAaaak.kwWk....', '..kk.kAaaAAaaaak.kk.....', '.....kAaaAAaaaak........', '....kAAaaAAaaaaak.......', '....kdwWdkkdwWdwk.......', '....kkkkk..kkkkkk.......'],
  pall: ['.....kkkk.....', '....kHHhhk....', '...kHHhhhhk...', '...kHkkkkhk...', '...kHkekekk...', '...kkwwwwkk...', '..kHHkwwkhhk..', '.kHHhhkkhhhhk.', 'kBBkhhhhhhkBBk', 'kBbkhhmmhhkbBk', 'kBbkhhmmhhkbBk', 'kkkkhhhhhhkkkk', '...khhkkhhk...', '..kHhhkkhhhk..', '..kkkkkkkkkk..'],
  dummy: ['....kkkkkk....', '...kssssSSk...', '...ksksksSk...', '...kssssSSk...', '....kkkkkk....', '.kkkssssSSkkk.', 'kwwksrrrsSkwwk', '.kkksrsrsSkkk.', '...ksrrrsSk...', '...kssssSSk...', '....kkkkkk....', '.....kwwk.....', '.....kwwk.....', '.....kwwk.....', '....kwwwwk....', '....kkkkkk....'],
  chest: ['.kkkkkkkkkkkk.','kBBBBBmmBBBBbk','kBBBBBmmBBBbbk','kmmmmmmmmmmmmk','kkkkkkeekkkkkk','kBBBBkeekBBBbk','kBBBBBmmBBBbbk','kbbbbbmmbbbbbk','kmbbbbbbbbbbmk','.kkkkkkkkkkkk.'],
  chestOpen: ['.kkkkkkkkkkkk.','kbbbbbbbbbbbbk','kkkkkkkkkkkkkk','k............k','kkkkkkkkkkkkkk','kBBBBkmmkBBBbk','kBBBBBmmBBBbbk','kbbbbbmmbbbbbk','kmbbbbbbbbbbmk','.kkkkkkkkkkkk.'],
};
S.double = S.snuffer; P.double = { ...P.snuffer, h: '#b8b09c', H: '#f0ead8', c: '#9a927e', C: '#d0c8b0' };
export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const cache = {};
// tint: solid colour for hit flashes; gold: recolour a chest
export function sprite(name, tint = '') {
  const key = name + tint; if (cache[key]) return cache[key];
  const rows = S[name], pal = P[name] || P.chest, w = Math.max(...rows.map(r => r.length)), c = cv(w, rows.length), g = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '.') return; g.fillStyle = tint || pal[ch] || '#14101a'; g.fillRect(x, y, 1, 1); }));
  return (cache[key] = c);
}
export const footColor = { warden: '#3a2326', cinder: '#3a1f2b', fletcher: '#33281a', snuffer: '#1c182c', lampwright: '#1f3840', piper: '#143a3c' };

export const BULLET = { coal: '#ff7a2a', wax: '#ff8f3a', dust: '#ffd05a', foe: '#ff5d7c', knell: '#ff3b5c', shard: '#ffc861', ember: '#ff8a3a', spark: '#ffb04a', ash: '#ff6f47', thorn: '#b6e36a', snare: '#8fae4a', needle: '#c9b2ff', mine: '#b497ff', glass: '#ffe98a', note: '#a6fff0', mirror: '#fff0c0' };
// Hostile shots: white core, hot ring, black rim. Friendly shots: flat and dim, so the eye can ignore them.
export function orb(r, col, hostile) {
  const key = 'o' + r + col + hostile; if (cache[key]) return cache[key];
  const R = Math.ceil(r) + (hostile ? 2 : 1), c = cv(R * 2 + 1, R * 2 + 1), g = c.getContext('2d');
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const d = Math.hypot(x, y); g.fillStyle = hostile ? (d < r * .45 ? '#fff' : d < r * .8 + .2 ? '#ffe3e0' : d < r + .5 ? col : d < r + 1.6 ? '#1a0410' : '') : (d < r * .55 ? col : d < r * .9 ? col + '88' : ''); if (hostile ? d < r + 1.6 : d < r * .9) g.fillRect(x + R, y + R, 1, 1); }
  return (cache[key] = c);
}
const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];
export function digits(g, n, x, y, col) { for (const ch of String(n)) { const m = DIG[ch]; for (let i = 0; i < 15; i++) if (m[i] === '1') { g.fillStyle = '#14060e'; g.fillRect(x + i % 3, y + (i / 3 | 0) + 1, 1, 1); } for (let i = 0; i < 15; i++) if (m[i] === '1') { g.fillStyle = col; g.fillRect(x + i % 3, y + (i / 3 | 0), 1, 1); } x += 4; } }

// Bake the whole dungeon once. Returns the picture and the list of wall torches.
export function bakeMap(map, MAP, T) {
  const c = cv(MAP * T, MAP * T), g = c.getContext('2d'), torches = [], deep = map.floor === 2; let s = map.seed * 7 + 13;
  const R = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, at = (x, y) => x < 0 || y < 0 || x >= MAP || y >= MAP ? 1 : map.t[y * MAP + x];
  // the Deep swaps grey brick for layered wax and dark pits for molten pools
  const WAX = { '#6c7a78': '#b8935a', '#8b9a95': '#f0d9a0', '#3a4446': '#6e4f2c', '#46524f': '#a27d48', '#59704a': '#e8cf95', '#2a3133': '#4a3018', '#2c3336': '#4a331e', '#54615f': '#8a6a3e', '#0a0710': '#c8641c', '#3a2d33': '#5e3a1c', '#241a20': '#8a4416', '#1c1226': '#ffc25a' };
  const px = (col, x, y, w = 1, h = 1) => { g.fillStyle = deep && WAX[col] || col; g.fillRect(x, y, w, h); };
  px('#120c14', 0, 0, c.width, c.height);
  const roomAt = (x, y) => map.rooms.find(r => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h);
  const floors = deep ? [['#6a5238', '#5e4830', '#745b40'], ['#5c4a36', '#51402e', '#66533d'], ['#70563a', '#634b32', '#7c6144']] : [['#57444a', '#4e3d44', '#614d51'], ['#4c4a4a', '#434243', '#575453'], ['#5a4a3c', '#504136', '#665445']];
  for (let y = 0; y < MAP; y++) for (let x = 0; x < MAP; x++) {
    const X = x * T, Y = y * T, v = at(x, y);
    if (v === 0) {
      const rm = roomAt(x, y), f = rm ? floors[rm.boss ? 0 : (rm.i + rm.j * 2) % 3] : floors[1]; px(f[R() < .2 ? 2 : R() < .3 ? 1 : 0], X, Y, T, T);
      px('#00000030', X, Y + T - 1, T, 1); px('#00000030', X + T - 1, Y, 1, T); px('#ffffff0c', X, Y, T - 1, 1);
      if (R() < .35) for (let i = 0; i < 5; i++) px(R() < .5 ? '#0000002a' : '#ffffff12', X + R() * 14 | 0, Y + R() * 14 | 0, 1 + R() * 2 | 0, 1);
      if (R() < .06) { let a = X + R() * 10 | 0, b = Y + R() * 8 | 0; for (let i = 0; i < 7; i++) { px('#0000004a', a, b); a += R() < .6 ? 1 : 0; b += R() < .6 ? 1 : 0; } }
      if (R() < .05) for (let i = 0; i < 9; i++) px(R() < .5 ? '#59663a' : '#46532f', X + R() * 13 | 0, Y + R() * 13 | 0, 2, 1);
      if (at(x, y - 1) === 1) { px('#00000055', X, Y, T, 3); px('#00000028', X, Y + 3, T, 3); }
      if (at(x - 1, y) === 1) px('#00000033', X, Y, 3, T);
    } else if (v === 2) { px('#0a0710', X, Y, T, T); if (at(x, y - 1) !== 2) { px('#3a2d33', X, Y, T, 4); px('#241a20', X, Y + 4, T, 3); } for (let i = 0; i < 3; i++) px('#1c1226', X + R() * 14 | 0, Y + 8 + R() * 7 | 0, 2, 1); }
    else {
      const face = at(x, y + 1) !== 1;
      if (face) {
        px('#6c7a78', X, Y, T, T); px('#8b9a95', X, Y, T, 2); px('#3a4446', X, Y + 2, T, 1);
        for (let r = 0; r < 3; r++) { px('#46524f', X, Y + 6 + r * 4, T, 1); for (let q = 0; q < 2; q++) px('#46524f', X + ((q * 8 + (r & 1) * 4) % 16), Y + 3 + r * 4, 1, 3); }
        if (R() < .3) px('#59704a', X + R() * 10 | 0, Y + 3, 4, 2 + R() * 5 | 0); px('#2a3133', X, Y + T - 1, T, 1); if (deep) for (let q = 0; q < 4; q++) { const l = 3 + R() * 9 | 0, u = X + q * 4 + (R() * 2 | 0); px('#dcbc80', u, Y + 2, 2, l); px('#f6e6ba', u, Y + 2, 1, l); px('#f6e6ba', u, Y + 2 + l, 2, 1); }
        const rm = roomAt(x, y + 1);
        if (rm && at(x, y + 1) === 0 && x === rm.x + 1 + ((rm.cx + rm.cy) % 2) || (rm && rm.boss && x % 4 === 0)) { torches.push({ x: X + 8, y: Y + 6 }); px('#2a1c12', X + 7, Y + 7, 2, 6); px('#6b4226', X + 6, Y + 7, 4, 2); }
      } else {
        const edge = at(x - 1, y) !== 1 || at(x + 1, y) !== 1 || at(x, y - 1) !== 1 || at(x - 1, y + 1) !== 1 || at(x + 1, y + 1) !== 1;
        px(edge ? '#2c3336' : '#171319', X, Y, T, T);
        if (at(x - 1, y) !== 1) px('#54615f', X, Y, 2, T); if (at(x + 1, y) !== 1) px('#54615f', X + T - 2, Y, 2, T); if (at(x, y - 1) !== 1) px('#54615f', X, Y, T, 2);
      }
    }
  }
  const b = map.rooms.find(r => r.boss), bx = (b.cx + .5) * T, by = (b.cy + .5) * T; g.strokeStyle = '#8a2d3a66'; g.lineWidth = 2; for (const r of [30, 38]) { g.beginPath(); g.arc(bx, by, r, 0, 7); g.stroke(); }
  return { img: c, torches };
}

const ICON = [
  ['.........kk', '........kTk', '.......kTtk', '......kTtk.', '.....kTtk..', 'k...kTtk...', 'kk.kTtk....', '.kkttk.....', '..kbkk.....', '.kbk.kk....', 'kkk........'],
  ['.kk.....kk.', 'kTTkkkkkTtk', 'kTTTTTTtttk', '.kTTTTtttk.', '.kTTTTtttk.', '.kTTTTtttk.', '.kbbbbbbbk.', '.kTTTTtttk.', '..kTTtttk..', '...kkkkk...', '...........'],
  ['...kkkkk...', '...kTTtk...', '...kTTtk...', '...kbbbk...', '...kTTtk...', '...kTTtkkk.', '..kTTTTTttk', '..kTTTTtttk', '..kkkkkkkkk', '..kbbbbbbbk', '..kkkkkkkkk'],
  ['.....k.....', '....kok....', '....kok....', '...koyok...', '....kyk....', '...kkkkk...', '...kTTtk...', '...kTTtk...', '...kTTtk...', '..kbbbbbk..', '..kkkkkkk..'],
  ['.kk.....kk.', 'kTk.....kTk', 'kTk.....kTk', '.kTk...kTk.', '..kTkkkTk..', '...kkkkk...', '..kJGGJJk..', '.kJGsGJJJk.', '.kJGGJJJJk.', '..kJJJJJk..', '...kkkkk...'],
  ['...kkkkk...', '..kJGsJJk..', '..kGsGJJk..', '..kJGJJJk..', '.kkkJJJkkk.', 'kTTkkkkkttk', 'kTk.....ktk', 'kTk.....ktk', 'kTTk...kttk', '.kTTTtttkk.', '..kkkkkkk..'],
];
// Weapons point up and to the right. The same picture is the bag icon and what you hold. T/t take the tier colour.
const WICON = {
  sealed:    ['...k...k...', '...kTkTk...', '....kTk....', '...kTTtk...', '..kTTTttk..', '.kTTrrrttk.', '.kTrrprrtk.', '.kTrprrrtk.', '.kTTrrrttk.', '..kTTTttk..', '...kkkkk...'],
  handbells: ['......kkk..', '.....kTTtk.', '....kTTttk.', '....kTttkk.', '.kkkkkkkbk.', 'kTTtk.kbk..', 'kTttkkbk...', 'kttkbkk....', '.kkbk......', '..kk.......', '...........'],
  gravebell: ['....kkkkk..', '...kTTTttk.', '..kTTTTttk.', '..kTTTtttkk', '..kTTttttk.', '..kkttttkk.', '.kbkkkkkk..', 'kbk........', 'bk.........', 'k..........', '...........'],
  clapper:   ['.......kkk.', '......kTTtk', '......kTttk', '.....kkttk.', '....kbkkk..', '...kbk.....', '..kbk......', '.kbk.......', 'kbk........', 'kk.........', '...........'],
  taper:     ['.......k...', '......koyk.', '......kyok.', '.....kskk..', '....ksk....', '...ksk.....', '..kTk......', '.kTtk......', 'kbkk.......', 'kk.........', '...........'],
  kettle:    ['...kkkkk...', '..kooyook..', '.kTkkkkktk.', '.kTTTttttk.', '.kTTTttttk.', '.kTTttttk..', '..kkttkk...', '..kbkk.....', '.kbk.......', 'kbk........', 'kk.........'],
  fuse:      ['....ok...ok', '...kyk..kyk', '...ks..ksk.', '..ksk.ksk..', '..kskksk...', '...kTtk....', '..kTtk.....', '.kbkk......', 'kbk........', 'kk.........', '...........'],
  crank:     ['.kkkk......', '.kTTTkk....', '..kkkTTk...', '...bkkTTk..', '..kbbkkTk..', '.kbbk.kTTk.', 'kbbk...kTk.', 'kbk.....kk.', '.k.........', '...........', '...........'],
  nock:      ['kTTTTkk....', '.s.kkbTk...', '.s..kkbTk..', '..s..kkbk..', '..s...kbk..', '...s..kkTk.', '....s..kTk.', '.....sskTk.', '........Tk.', '........k..', '...........'],
  warbough:  ['kkkTTTkk...', 'kbbbbbTTk..', '.skkkkbbTk.', '.s....kkbTk', '..s....kkbT', '..s.....kbT', '...s....kbT', '....s...kbk', '.....ss.kbk', '.......skbk', '........kkk'],
  hooks:     ['...........', '....kkkk...', '...kTTTtk..', '...kTkktk..', '...kk.ktk..', '.....kttk..', '....kttk...', '...kbkk....', '..kbk......', '.kbk.......', '.kk........'],
  dart:      ['.........k.', '........kT.', '.......kTk.', '......kTk..', '.....kTk...', '....ktk....', '...ktk.....', '..kbk......', 'kobk.......', 'kook.......', '.kk........'],
  crescents: ['..kkkkk....', '.kTTTTTkk..', 'kTTkkkTTtk.', 'kTk...kTtk.', 'kk.....ktk.', '.......ktk.', '......kbk..', '.....kbk...', '....kbk....', '....kk.....', '...........'],
  scatter:   ['.....kkkkk.', '....kTgggTk', '...kTgsgggk', '...kggggTk.', '...kTggTkk.', '...kkTTk...', '..kbkkk....', '.kbk.......', 'kbk........', 'kk.........', '...........'],
  beacon:    ['........kkk', '.......kgsk', '......kTggk', '.....kTtkk.', '....kTtk...', '...kTtk....', '..kTtk.....', '.kbbk......', 'kbbk.......', 'kkk........', '...........'],
  drifter:   ['......kk...', '.....kTTk..', '....kTggTk.', '....kgssgk.', '....kgssgk.', '....kTggtk.', '....kkttk..', '...kbkkk...', '..kbk......', '.kbk.......', '.kk........'],
  splitreed: ['.....k.k.k.', '....kTkTkTk', '....kTkTkTk', '...kTkTkTk.', '...kwwwwk..', '..kwkwwk...', '..kwwwk....', '.kwkwk.....', '.kwwk......', '..kk.......', '...........'],
  femur:     ['......kk.kk', '.....kwwkwk', '.....kwwwwk', '......kwwk.', '.....kTtkk.', '....kTtk...', '..kkwwk....', '.kwwwk.....', '.kwwwk.....', '..kkwk.....', '....k......'],
  tidebell:  ['...kkkkkk..', '..kTTTTttk.', '.kTggTTtttk', '.kTTTTTtttk', '.kTTTTtttkk', 'ggTTTTttk..', '.gggkkttk..', 'g.gggkkk...', '.kbkggg.g..', 'kbk..g.g...', 'kk.........'],
  wyrm:      ['......kk.kk', '.....kTTkTk', '....kTrTTTk', '....kTTToyo', '...kTTtkyoy', '...kTtkkkoo', '..kTtk.....', '..kTtk.....', '.kbtk......', 'kbbk.......', 'kkk........'],
  hail:      ['.kkTTTTkk..', 'kTtkkkkbTk.', '.s.gs..kbTk', '..s.gs.kbTk', '.g.s.gs.kbT', '..g.s.g.kbT', '...g.s..kbT', '....g.s.kTk', '.....g.sTk.', '........k..', '...........'],
  reaver:    ['..kkkkkkk..', '.ksssssTTk.', 'kssTTTTTTtk', 'ksTkkkkTTtk', 'kTk...kkTtk', 'kk...kbkTtk', '....kbk.ktk', '...kbk..kk.', '..kbk......', '.kbk.......', '.kk........'],
  sun:       ['...y...y...', '....kkkk..y', 'y..kyyyyk..', '..kyssyygk.', '..kyssyygk.', '..kyyyyggk.', '...kyyggk.y', '...kkkkk...', '..kbk..y...', '.kbk.......', '.kk........'],
  crown:     ['.....T.T.Tk', '....kTTTTTk', '....kwwwwk.', '...kwkwkwk.', '...kwwwwwk.', '....kwkwk..', '...kTTtk...', '..kTtk.....', '.kTtk......', 'kTtk.......', '.kk........'],
  rattle:    ['....kkkkk..', '...kTTTttk.', '..kTkTtktk.', '..kTTTtttk.', '..kTtktttk.', '..kkttttk..', '..kwkkkk...', '.kwk.......', 'kwk........', 'kk.........', '...........'],
};
export const gemOf = j => JEWELS[j]?.color || '#c8371f';
const TIERC = [['#c9c5bf', '#8a8680'], ['#9be08a', '#4c9a4a'], ['#8fd0ff', '#3f86c4'], ['#d9aaff', '#8e4fcf'], ['#ffd95a', '#d1872a'], ['#ff7a62', '#c22a20']];
export function icon(slot, tier, w = '', sealed = 0) {
  if (sealed) w = slot > 3 ? 'shut' : 'sealed'; const gem = slot > 3 ? gemOf(w) : '';
  const key = 'i' + slot + tier + w; if (cache[key]) return cache[key]; const c = cv(11, 11), g = c.getContext('2d'), m = { k: '#140d14', T: TIERC[tier][0], t: TIERC[tier][1], b: '#6b4226', o: '#ff8a3a', w: '#e9e2c9', g: '#ffe98a', s: '#f4ecd8', r: '#c8371f', p: '#ff9a80', y: '#fff0b0', J: gem, G: gem };
  (WICON[w] || ICON[slot]).forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = m[ch]; g.fillRect(x, y, 1, 1); if (ch === 'J') { g.fillStyle = '#00000038'; g.fillRect(x, y, 1, 1); } } })); return (cache[key] = c);
}

// One bullet at screen position X, Y
export function drawShot(g, b, X, Y, foe) {
  const col = foe && b.tm ? '#ff4f6a' : BULLET[b.k];
  if (b.k === 'snare' || b.k === 'mine') { g.fillStyle = foe ? '#ff4f6a' : col; const q = b.k === 'snare' ? 5 : 3; for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.fillRect(X + u * q * .6 - 1 | 0, Y + v * q * .6 - 1 | 0, 2, 2); g.fillRect(X - 1 | 0, Y - 1 | 0, 2, 2); return; }
  if (b.k === 'thorn' || b.k === 'needle') { const c = Math.cos(b.a), s = Math.sin(b.a), l = b.k === 'thorn' ? 9 : 6; g.lineWidth = foe ? 5 : 2; g.strokeStyle = foe ? '#1a0410' : col + 'aa'; g.beginPath(); g.moveTo(X - c * l, Y - s * l); g.lineTo(X + c * 2, Y + s * 2); g.stroke(); if (foe) { g.lineWidth = 3; g.strokeStyle = col; g.stroke(); } }
  if (b.k === 'coal') { const f = (performance.now() / 90 + (b.id || 0) * 3 | 0) % 3, q = (c, u, v, w, h) => { g.fillStyle = c; g.fillRect((X | 0) + u, (Y | 0) + v, w, h); }; q(foe ? '#1a0410' : '#1a1013aa', -4, 0, 9, 4); q(col, -3, 0, 7, 3); q(foe ? '#ffe3e0' : '#ffd05a', -2 + f, 0, 2, 2); q(col, -1 + f % 2, -3, 2, 3); return; }
  const o = orb(b.r, col, foe); g.drawImage(o, Math.round(X) - (o.width >> 1), Math.round(Y) - (o.height >> 1));
}
