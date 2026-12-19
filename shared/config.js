// Every number you are likely to tune lives here. Speeds are px/s, times are seconds.
export const TICK = 30, DT = 1 / TICK, TILE = 16, MAP = 64;

export const RAID = {
  size: 8,              // players + bots per raid
  length: 420,          // hard end of raid
  flueFirst: 120,       // first exits light up
  flueEvery: 45,        // new exit wave
  fluesPerWave: 2,
  flueHold: 3,          // seconds standing still-ish in the flue
  chestHold: 1.1,
  gutterStart: 110,     // the dark starts closing
  gutterEndRadius: 70,
  gutterDps: [3, 12],   // early, late
  draughts: 2, draughtHeal: 45, draughtTime: 1.6,
};

// Floor 2 changes these rules and keeps the rest. It starts when the first player climbs down a well.
export const DEEP = {
  length: 210, flueFirst: 60, flueEvery: 30, gutterStart: 25, gutterDps: [5, 16],
  low: .25, seal: .65,  // no gear rolls below `low`, and more Relics are sealed
  gift: 1,              // draughts you get for going down
};
// Rivals who slip in mid-raid, so seven minutes never run empty: from this second until this long before the end, whenever fewer than `keep` of the rival squads are left
export const LATE = { from: 40, until: 70, every: 8, keep: .75, most: 16 };
export const RESTOCK = { every: 7, most: 34 }; // a cleared room out of sight fills with monsters again, up to this many in the dungeon
export const FLOORS = [null, { name: 'The Halls' }, { name: 'The Tallow Deep' }];
export const WELLS = { count: 2, close: 25 }; // wells open with the first flue and shut this many seconds before the end
export const rulesFor = floor => floor === 2 ? { ...RAID, ...DEEP } : RAID;

// Squads only: at zero health you gutter instead of dying, if a teammate on your floor is still standing.
// Raids scale with squad size (1, 2 or 3) by changing who is in them, not the map.
// These team counts give every size about the same number of rival teams met, and about the same time to the first one.
export const SQUAD = {
  teams: [0, 8, 5, 4],            // squads in a raid
  rivals: [0, 5, 3, 2],           // squads already waiting in the Deep
  tough: [0, 1, 1.3, 1.55],       // monster health
  boss: [0, 1, 1.6, 2.2],         // boss health
  range: 260,                     // how close you must be to share in a chest or a kill, about one screen
  share: n => n > 1 ? SQUAD.teams[n] / SQUAD.teams[1] : 1, // fewer squads split the same dungeon, so each member's cut is smaller
};
// How far each sound carries, in world pixels (a screen is about 260 from you to the edge). Walls muffle, they do not block.
export const FIRE_SLOW = .76;     // how fast you move while holding attack. Thornstring already pays for drawing instead
export const REFLECT = .6;        // share of a shot's damage that Mirror stance sends back
// The heavy attack: hold to wind up, let go to strike, let go early to fake it. It smashes through blocks, the mirror and a Pallbearer's lid
export const HEAVY = {
  wind: .55, slow: .6, rest: .45, cd: 2.6, poise: 15, stagger: .6, // rest = open after striking, unless it lands. poise = damage taken during the wind-up that breaks it
  warden:     { name: 'Hammer toll',   n: 5, spread: .75, dmg: 17, speed: 300, life: .24, r: 6 },
  cinder:     { name: 'Great ember',   dmg: 34, speed: 200, life: .85, r: 8, burst: 10, k: 'ember' },
  fletcher:   { name: 'Pinning thorn', dmg: 40, speed: 520, life: .55, r: 4, pin: .9 },
  snuffer:    { name: 'Lunge',         n: 3, spread: .5, dmg: 19, speed: 330, life: .13, r: 5, dash: .16 },
  lampwright: { name: 'Glass lance',   dmg: 38, speed: 340, life: .7, r: 5, bounce: 3, pierce: 1 },
  piper:      { name: 'Full chorus',   dmg: 27, speed: 235, life: .95, r: 7, push: 130, skulls: 11 },
};
export const HEAR = { crackle: 240, kindle: 200, douse: 200, step: 210, rummage: 330, chest: 380, drink: 170, tend: 220, roll: 150, wind: 170, heavy: 420, climb: 560, growl: 220, death: 620, other: 600 }; // other = attacks and skills
// The campfire: slow health for anyone who sits still beside it. Quiet it is not
export const CAMP = {
  kits: 1, carry: 2,      // what you start with, the most you can hold
  set: 2, burn: 30,       // seconds to build, seconds it lasts
  heal: 5, settle: 1,     // health a second, after this long without moving, attacking or being hit
  reach: 34, stamp: .8,   // how close you must sit. Hold the button beside a lit fire this long to stamp it out, whoever made it
  chest: .16,             // chance of a kit in a chest
  lampwright: { set: 1, burn: 45 },
};
export const STRIDE = 27; // pixels between footsteps. Holding the slow-down key, vanishing or crawling makes none
export const GUTTER = {
  time: [20, 10],   // seconds before you burn out, first and second time. After that you die outright
  hold: 3,          // seconds a teammate must stand beside you
  reach: 20, back: .35, safe: 1.5, crawl: 26,
  burn: .22,        // seconds lost per point of damage taken while guttering
};

export const BTN = { FIRE: 1, Q: 2, E: 4, FOCUS: 8, DRINK: 16, DODGE: 32, HEAVY: 64, CAMP: 128 };
// The dodge button. Five classes roll, Bellwarden raises a guard instead
export const ROLL = { speed: 290, time: .23, safe: .2, charges: 2, back: 3.4, clean: .1, reward: 2.2, edge: 1.35 }; // safe = untouchable for this long. A hit that would land in the first `clean` seconds gives the roll back and makes your next attack hit harder, at most once per `reward` seconds
export const GUARD = { slow: .5, arc: 1.15, hold: 55, raise: 5, regain: 16, wait: .8, broken: 3, parry: .2, stun: 1, reach: 130, drain: 9 }; // hold = damage it soaks up. A hit in the first `parry` seconds costs nothing and stuns whoever dealt it
export const FOCUS_SPEED = 0.5;
export const HITBOX = 3.5;   // bullets test against this, not the sprite
export const BODY = 5;       // walls test against this
export const PVP = 0.55;       // player-vs-player damage scale: lower means longer fights
export const SIGHT = 250;    // server never sends enemies beyond this

// Gear. Every piece rolls inside its tier's range, and ranges overlap: a great Tempered beats a poor Fine.
// q = how good the main roll is (0..1), mq = the same for the mark. Fine and Relic pieces carry a mark.
const pct = v => `${Math.round(v * 100)}%`;
export const SLOTS = [
  { id: 'edge',  name: 'Weapon', key: 'dmg',  range: [[.01, .05], [.04, .11], [.09, .16], [.14, .22], [.19, .28], [.19, .28]], show: v => `+${pct(v)} damage` },
  { id: 'plate', name: 'Plate',  key: 'hp',   range: [[2, 7], [6, 15], [12, 23], [19, 33], [28, 42], [28, 42]],        show: v => `+${Math.round(v)} health` },
  { id: 'tread', name: 'Tread',  key: 'spd',  range: [[.01, .03], [.02, .06], [.05, .08], [.07, .11], [.10, .14], [.10, .14]], show: v => `+${pct(v)} speed` },
  { id: 'wick',  name: 'Wick',   key: 'cool', range: [[.01, .05], [.04, .10], [.08, .15], [.13, .20], [.18, .26], [.18, .26]], show: v => `${pct(v)} faster skills` },
];
// Jewelry is worn in places 4 (necklace), 5 and 6 (rings). It never carries plain stats: armor makes you stronger, jewelry makes you different.
export const WORN = ['Weapon', 'Plate', 'Tread', 'Wick', 'Necklace', 'Ring', 'Ring'], NECK = 4, RING = 5;
// Grey, green, blue, purple, gold, red. Fine and up carry a bonus, Relics carry two, and Fabled is only for necklaces and super rare weapons
export const TIERS = ['Bare', 'Tempered', 'Fine', 'Hallowed', 'Relic', 'Fabled'], RELIC = 4, FABLED = 5;
export const TIER_COLOR = ['#b9b4ae', '#86d672', '#7fc4ff', '#cb94ff', '#ffcf4a', '#ff5a4a']; // on dark backgrounds. The menu's darker set is in index.html
const RANK = [.5, 1, 1.6, 2.3, 3, 3]; // how strong a piece counts when bots size you up
export const TIER_GOLD = [5, 12, 34, 75, 130, 200];
export const MODS = {
  thirsty: { name: 'Thirsty', key: 'leech', range: [.04, .10], show: v => `heal ${pct(v)} of damage dealt` },
  heavy:   { name: 'Heavy',   key: 'dmg',   range: [.03, .09], show: v => `+${pct(v)} damage` },
  swift:   { name: 'Swift',   key: 'spd',   range: [.02, .06], show: v => `+${pct(v)} speed` },
  stout:   { name: 'Stout',   key: 'hp',    range: [6, 18],    show: v => `+${Math.round(v)} health` },
  eager:   { name: 'Eager',   key: 'cool',  range: [.03, .09], show: v => `${pct(v)} faster skills` },
  greedy:  { name: 'Greedy',  key: 'gold',  range: [.15, .40], show: v => `+${pct(v)} gold found` },
};
export const CAPS = { dmg: .40, hp: 70, spd: .22, cool: .40, leech: .18, gold: 1 }; // most that gear can add in total, so skill still decides fights
export const SEAL = { chance: .5, floor: .35, gold: [0, 0, 0, 90, 150, 210] }; // share of Hallowed and Relic pieces that drop sealed, the lowest roll they can have, price unopened by tier
export const STAR = .9; // rolls this good get a star
// Passives. Each class has its own four and the player picks two. The rules live in sim.js: search for has(p, 'id').
export const PERKS = {
  warden: {
    fullpeal:  { name: 'Full peal', text: 'Every third swing rings out in a complete circle' },
    rooted:    { name: 'Rooted', text: 'Stand still and you take 35% less damage' },
    spite:     { name: 'Polished spite', text: 'Reflected shots hit twice as hard, and Mirror stance lasts longer' },
    bowling:   { name: 'Rolling bell', text: 'Each enemy you Ram heals you for 12 and cuts 3 seconds off Ram' },
  },
  cinder: {
    wildfire:  { name: 'Wildfire', text: 'Embers burst into 11 sparks, but hit 30% softer on contact' },
    lowburn:   { name: 'Burning low', text: 'Below half health you attack 40% faster' },
    kindling:  { name: 'Kindling', text: 'Every hit with fire shortens your skill cooldowns' },
    backdraft: { name: 'Backdraft', text: 'Smoke step leaves an explosion of sparks where you stood' },
  },
  fletcher: {
    skewer:    { name: 'Skewer', text: 'Fully drawn thorns pass through everyone they hit' },
    snapshot:  { name: 'Snap draw', text: 'Draw almost twice as fast, for 25% less damage' },
    stillhunt: { name: 'Still hunter', text: 'Loose while standing still for 35% more damage' },
    bramble:   { name: 'Bramble coat', text: 'When you are hit, thorns burst out of you' },
  },
  snuffer: {
    backstab:  { name: 'From behind', text: 'Needles hit 60% harder when the target faces away' },
    gloaming:  { name: 'Gloaming', text: 'Any kill makes you vanish for 2 seconds, and shooting does not break it' },
    numbing:   { name: 'Numbing needles', text: 'Needles slow whatever they hit' },
    restless:  { name: 'Restless', text: 'Every sixth attack that lands readies Skitter again' },
  },
  lampwright: {
    trickshot: { name: 'Trick shot', text: 'Bolts gain 30% damage with each wall they bounce off' },
    splitter:  { name: 'Split glass', text: 'Bolts break into two on their first bounce' },
    carried:   { name: 'Carried flame', text: 'Hearth follows you instead of staying put' },
    afterglow: { name: 'Afterglow', text: 'Flashpulse heals you for each shot it erases' },
  },
  piper: {
    fullchoir: { name: 'Full choir', text: 'Raise five skulls instead of three. Each hits 20% softer' },
    deathmarch:{ name: 'Death march', text: 'Skulls last 3 seconds longer, and you move 15% faster beside them' },
    marrow:    { name: 'Marrow thief', text: 'Every skull hit heals you for 2' },
    lownote:   { name: 'Low note', text: 'Every third attack adds a slow, heavy note straight down the middle' },
  },
};
// Necklaces belong to one class and change how it plays. Rings fit anyone, and most have a catch. Rules live in sim.js: search for has(p, 'id').
export const JEWELS = {
  hoard:     { cls: 'warden', name: 'Hoarder\'s Bell', color: '#ffd76a', text: 'Mirror stance keeps every shot it catches, then throws them all at once where you aim' },
  undertow:  { cls: 'warden', name: 'Grapnel Chain', color: '#9fb4c4', text: 'Ram drags enemies along with you. Slam them into a wall for heavy damage' },
  aftertoll: { cls: 'warden', name: 'Second Toll', color: '#7fe0d0', text: 'Every attack rings again half a second later, from where you stood' },
  contagion: { cls: 'cinder', name: 'Fever Locket', color: '#ff5a2a', text: 'Your fire sets enemies burning. Anyone who dies burning explodes and spreads it' },
  trail:     { cls: 'cinder', name: 'Cinder Hem', color: '#ffb03a', text: 'You leave burning coals behind you wherever you walk' },
  implode:   { cls: 'cinder', name: 'Drawn Breath', color: '#e08aff', text: 'After every burst, a second ring of sparks closes in on the same spot' },
  bloom:     { cls: 'fletcher', name: 'Briar Heart', color: '#ff6a9a', text: 'Full draws burst into a ring of thorns on whatever they hit, walls included' },
  gale:      { cls: 'fletcher', name: 'Swallow\'s Knot', color: '#8fd8ff', text: 'Vault fully draws your next shot. Landing a full draw takes 4 seconds off Vault' },
  quarry:    { cls: 'fletcher', name: 'Quarry Tooth', color: '#c8e070', text: 'Your thorns snare what they hit, and you hit snared enemies 40% harder' },
  twin:      { cls: 'snuffer', name: 'Paper Double', color: '#f0ead8', text: 'Snuff out leaves a double of you that fights on, then bursts into needles' },
  boomer:    { cls: 'snuffer', name: 'Homing Thread', color: '#ff8a8a', text: 'Needles that miss turn around and fly back to you, hitting whatever is between' },
  hunger:    { cls: 'snuffer', name: 'Hungry Locket', color: '#c04aff', text: 'Snuffing a rival readies both skills. Killing a monster takes 3 seconds off them' },
  sentry:    { cls: 'lampwright', name: 'Watchman\'s Lens', color: '#fff3a0', text: 'Your Hearth also shoots at the nearest enemy' },
  pinball:   { cls: 'lampwright', name: 'Marble Heart', color: '#7fb8ff', text: 'Your bolts bounce five more times and last twice as long' },
  turncoat:  { cls: 'lampwright', name: 'Turncoat Mirror', color: '#d8e0e8', text: 'Flashpulse turns enemy shots around instead of erasing them' },
  exhume:    { cls: 'piper', name: 'Gravedigger\'s Tag', color: '#8fe08a', text: 'Everything you kill rises as a skull that fights for you for 12 seconds' },
  ribcage:   { cls: 'piper', name: 'Ribcage', color: '#f4ecd0', text: 'Ossuary circles you as you move and lasts twice as long' },
  baton:     { cls: 'piper', name: 'Conductor\'s Baton', color: '#ffcf4a', text: 'Two skulls always follow you, and all your skulls shoot where you aim, when you attack' },
  kindle:    { name: 'Ember Ring', color: '#ff7a2a', text: 'Your hits set enemies burning for 3 seconds', cost: 'They land 25% softer' },
  lastlight: { name: 'Last Light', color: '#fff3b0', text: 'A killing blow leaves you at 1 health and safe for a moment', cost: 'Then the ring shatters for good' },
  grave:     { name: 'Grave Ring', color: '#8fb08a', text: 'Monsters you kill get up and fight for you for 10 seconds, three at a time' },
  moth:      { name: 'Moth Ring', color: '#c9b79a', text: 'Hear everything from half again as far, and sense chests through walls', cost: 'Your own footsteps carry further too' },
  tithe:     { name: 'Tithe Ring', color: '#d8203a', text: 'Your skills recharge 45% sooner', cost: 'Each one costs you 5 health' },
  hush:      { name: 'Hush Ring', color: '#7a8ab0', text: 'Stand still for a second and you vanish until you move', cost: 'Attacking or opening something shows you' },
  magpie:    { name: 'Magpie Ring', color: '#ffe04a', text: 'Hit 1% harder for every 8 gold you carry, up to 35%', cost: 'Everyone can see you glitter' },
  flint:     { name: 'Flint Ring', color: '#e8a070', text: 'Using a skill throws sparks out all around you' },
};
export const necksFor = cls => Object.keys(JEWELS).filter(j => JEWELS[j].cls === cls), RINGS = Object.keys(JEWELS).filter(j => !JEWELS[j].cls);
export const JEWEL_GOLD = { neck: 260, ring: 160, legend: 280 };
export const BURN = { time: 3, share: .55, fever: .45 };  // seconds, and the share of a hit that burns on top (ring, necklace)
// Chance that a piece of loot is something special instead, by how deep it lies: [legend, necklace, ring]. Depth 3 and 5 are boss rooms.
export const TREASURE = [[.001, .003, .005], [.002, .007, .011], [.004, .015, .022], [.03, .07, .09], [.01, .025, .035], [.05, .11, .13]];
export const BOSS_TREASURE = [.45, .8];                   // chance that a boss drops one, on top of its relics: Halls, Deep
// How well a bot rival is equipped: [share of rivals, chance of a piece in each place, the tiers it can be]. Their armor shows, so you can size them up
export const RIVAL_KIT = [[.45, .35, [0, 0, 1]], [.37, .75, [0, 1, 1, 1, 2]], [.18, 1, [1, 2, 2, 3]]];
export const RIVAL_TREASURE = [.1, .25];                  // share of bot rivals who wear one. Beat them and it is yours

// Weapons replace parts of a class's basic attack: anything in `fire` overrides CLASSES[cls].fire.
// n/spread = fan, ring = full circle, jit = random scatter, wave = weaving pair, curl/meet = pair that starts wide and crosses `meet` px ahead, push = knockback.
export const WEAPONS = {
  handbells: { cls: 'warden', name: 'Handbells', text: 'Quick, narrow strikes', fire: { cd: .31, n: 3, spread: .42, dmg: 8.5 } },
  gravebell: { cls: 'warden', name: 'Grave Bell', text: 'Slow swings that hit all around you', fire: { cd: .74, n: 20, ring: 1, dmg: 13, life: .44 } },
  clapper:   { cls: 'warden', name: 'Long Clapper', text: 'One heavy shot that reaches far and knocks enemies back', fire: { cd: .78, n: 1, dmg: 25, r: 6, speed: 235, life: .75, push: 170 } },
  taper:     { cls: 'cinder', name: 'Taper Wand', text: 'Fast little embers with a small pop', fire: { cd: .27, dmg: 8.5, r: 3, speed: 215, life: .75, burst: 2 } },
  kettle:    { cls: 'cinder', name: 'Coal Kettle', text: 'A huge, slow ember that bursts into 14 sparks', fire: { cd: .95, dmg: 20, r: 6.5, speed: 110, life: 1.25, burst: 14 } },
  fuse:      { cls: 'cinder', name: 'Twin Fuse', text: 'Two embers that weave around each other', fire: { cd: .6, dmg: 9, r: 4, speed: 165, wave: .36, freq: 9, burst: 4 } },
  crank:     { cls: 'fletcher', name: 'Crank Bow', text: 'No drawing. Hold to fire steady, full-strength bolts', fire: { cd: .52, charge: 0, dmg: 19, speed: 360 } },
  nock:      { cls: 'fletcher', name: 'Triple Nock', text: 'Looses three thorns in a fan', fire: { n: 3, spread: .26, dmg: [7, 23] } },
  warbough:  { cls: 'fletcher', name: 'Warbough', text: 'Very slow to draw, devastating when full', fire: { charge: 1.25, dmg: [12, 68], speed: [240, 600], r: 3.5 } },
  hooks:     { cls: 'snuffer', name: 'Barbed Hooks', text: 'A fan of five at arm\'s length', fire: { cd: .38, n: 5, spread: .7, dmg: 9.5, life: .33 } },
  dart:      { cls: 'snuffer', name: 'Hollow Dart', text: 'Single hard darts from a safe distance', fire: { cd: .46, dmg: 18, r: 3, speed: 350, life: .68 } },
  crescents: { cls: 'snuffer', name: 'Crescent Knives', text: 'A wide pair that curves in and crosses ahead of you', fire: { cd: .32, dmg: 9.5, r: 4.5, speed: 250, life: .6, curl: .31, meet: 95 } },
  scatter:   { cls: 'lampwright', name: 'Scatterlens', text: 'Five short bolts at once', fire: { cd: .54, n: 5, spread: .7, dmg: 6, life: .8, bounce: 1 } },
  beacon:    { cls: 'lampwright', name: 'Beacon Rod', text: 'A fast bolt that passes through everyone', fire: { cd: .62, dmg: 13, speed: 440, life: .6, bounce: 1, pierce: 1 } },
  drifter:   { cls: 'lampwright', name: 'Drifting Lantern', text: 'Big, slow lights that linger and fill a room', fire: { cd: .72, dmg: 15, r: 7, speed: 78, life: 2.5, bounce: 3 } },
  splitreed: { cls: 'piper', name: 'Split Reed', text: 'Three tight notes that fly straight and far', fire: { cd: .44, n: 3, spread: .14, dmg: 7, speed: 265, life: 1.05, wave: 0 } },
  femur:     { cls: 'piper', name: 'Bass Femur', text: 'One heavy note that shoves enemies back', fire: { cd: .74, dmg: 23, r: 7, speed: 150, life: 1.35, wave: 0, push: 170 } },
  // Super rare, one per class. These bend the class into something else
  tidebell:  { cls: 'warden', legend: 1, name: 'The Drowned Bell', text: 'Each swing sends a slow wave across the whole room, through everyone', fire: { cd: .95, n: 13, spread: 1, dmg: 10, speed: 165, life: 1.6, r: 4, pierce: 1 } },
  wyrm:      { cls: 'cinder', legend: 1, name: 'Wyrm\'s Throat', text: 'Hold to breathe fire. Everything it touches burns', fire: { cd: .1, jit: .3, dmg: 5, r: 5.5, speed: 200, life: .62, burst: 0, burn: .7 } },
  hail:      { cls: 'fletcher', legend: 1, name: 'Hail of Thorns', text: 'No drawing. Hold to pour out a stream of thorns', fire: { cd: .1, charge: 0, jit: .14, dmg: 6.5, speed: 390, life: .75, r: 2.5 } },
  reaver:    { cls: 'snuffer', legend: 1, name: 'Moonreaver', text: 'One huge blade of moonlight that passes through everyone', fire: { cd: .58, dmg: 22, r: 9, speed: 235, life: .8, pierce: 1 } },
  sun:       { cls: 'lampwright', legend: 1, name: 'Captive Sun', text: 'A slow, huge sun that bounces around the room and throws off sparks', fire: { cd: 1.2, dmg: 30, r: 10, speed: 62, life: 4.2, bounce: 6, pierce: 1, sun: 1 } },
  crown:     { cls: 'piper', legend: 1, name: 'Crown Flute', text: 'Every third attack calls up a skull to fight beside you, up to four', fire: { cd: .42, dmg: 7, raise: 3 } },
  rattle:    { cls: 'piper', name: 'Rattle', text: 'A rapid spray that rewards getting close', fire: { cd: .13, jit: .42, dmg: 7.5, speed: 250, life: .48, r: 3, wave: 0 } },
};
export const weaponsFor = cls => Object.keys(WEAPONS).filter(w => WEAPONS[w].cls === cls && !WEAPONS[w].legend), legendFor = cls => Object.keys(WEAPONS).find(w => WEAPONS[w].cls === cls && WEAPONS[w].legend);
export const classOf = it => it?.w ? WEAPONS[it.w]?.cls : it?.j ? JEWELS[it.j]?.cls : undefined; // whose piece is it? undefined = anyone's
export const special = it => !!(it?.j || WEAPONS[it?.w]?.legend);
// Where a piece goes when you put it on. Two of the same ring never stack, so a twin swaps with the one you wear
export const placeFor = (gear, it) => it.slot !== RING ? it.slot : gear[5]?.j === it.j && it.j ? 5 : gear[6]?.j === it.j && it.j ? 6 : !gear[5] ? 5 : !gear[6] ? 6 : 5;
export const fits = (it, cls) => !it?.sealed && (!it?.w || WEAPONS[it.w]?.cls === cls) && (!it?.j || (!!JEWELS[it.j] && (JEWELS[it.j].cls || cls) === cls));
export const fireOf = (cls, gear) => ({ ...CLASSES[cls].fire, ...(gear[0]?.w && fits(gear[0], cls) ? WEAPONS[gear[0].w].fire : null) });
export const DROPS = { weapon: .4, otherClass: 1 / 3 }; // share of gear that is a weapon, and share of those meant for another class
// The one place new gear is made. R = random 0..1, cls = who it is mostly for
export function makeGear(R, tier, cls, slot = R() < DROPS.weapon ? 0 : 1 + Math.floor(R() * 3), sealed = false, low = 0) {
  const any = l => l[Math.floor(R() * l.length)], roll = () => Math.round(((f => f + (1 - f) * R())(Math.max(low, sealed ? SEAL.floor : 0))) * 100) / 100, it = { slot, tier, mod: tier >= 2 ? any(Object.keys(MODS)) : '', q: roll() };
  if (it.mod) it.mq = roll(); if (tier >= RELIC) { it.mod2 = any(Object.keys(MODS).filter(m => m !== it.mod)); it.mq2 = roll(); } if (sealed) it.sealed = 1;
  if (slot === 0) it.w = any(weaponsFor(cls && (sealed || R() >= DROPS.otherClass) ? cls : any(CLASS_IDS.filter(c => c !== cls))));
  return it;
}
const pickOf = (R, l) => l[Math.floor(R() * l.length)];
export const makeNeck = (R, cls, sealed) => ({ slot: NECK, tier: FABLED, j: pickOf(R, necksFor(cls && (sealed || R() >= DROPS.otherClass) ? cls : pickOf(R, CLASS_IDS))), ...(sealed ? { sealed: 1 } : null) });
export const makeRing = R => ({ slot: RING, tier: RELIC, j: pickOf(R, RINGS) });
export function makeLegend(R, cls, sealed) { const it = makeGear(R, FABLED, cls, 0, sealed, .4); it.w = legendFor(classOf(it)); return it; }
// Roll for something special. Returns null most of the time
export function treasure(R, cls, odds) { const r = R(), [a, b, c] = odds; return r < a ? makeLegend(R, cls, R() < .5) : r < a + b ? makeNeck(R, cls, R() < .5) : r < a + b + c ? makeRing(R) : null; }
// What a bot rival wears: jewelry they can use, or nothing
export function rivalGear(R, cls, luck, gear = []) { const g = [0, 1, 2, 3, 4, 5, 6].map(i => gear[i] || null); if (R() < luck) { if (R() < .5) g[4] = { slot: 4, tier: FABLED, j: pickOf(R, necksFor(cls)) }; else g[5] = makeRing(R); } return g; }
export function rivalKit(R, cls, luck) {
  let r = R(); const [, fill, good] = RIVAL_KIT.find(k => (r -= k[0]) < 0) || RIVAL_KIT[0];
  return rivalGear(R, cls, luck, [0, 1, 2, 3].map(s => { if (R() >= (s ? fill : Math.max(.6, fill))) return null; const tier = good[Math.floor(R() * good.length)]; let it; do it = makeGear(R, tier, cls, s); while (!fits(it, cls)); return it; }));
}
export const BAG = 8;
const within = (r, q = .5) => r[0] + (r[1] - r[0]) * q, tidy = (k, v) => k === 'hp' ? Math.round(v) : Math.round(v * 100) / 100; // what you read is exactly what you get
// The rolled lines of a piece: [{ key, v, q, text }]
export const lines = i => !i || i.sealed || i.j ? [] : [[SLOTS[i.slot], SLOTS[i.slot].range[i.tier], i.q ?? .5], i.mod && [MODS[i.mod], MODS[i.mod].range, i.mq ?? .5], i.mod2 && [MODS[i.mod2], MODS[i.mod2].range, i.mq2 ?? .5]].filter(Boolean).map(([d, r, q]) => { const v = tidy(d.key, within(r, q)); return { key: d.key, v, q, text: d.show(v) }; });
export const starred = i => lines(i).some(l => l.q >= STAR);
export const itemName = i => i.sealed ? i.slot > 3 ? `Sealed ${WORN[i.slot]}` : `Sealed ${TIERS[i.tier]} ${WORN[i.slot]}` : i.j ? JEWELS[i.j].name : WEAPONS[i.w]?.legend ? WEAPONS[i.w].name : `${i.mod ? MODS[i.mod].name + ' ' : ''}${TIERS[i.tier]} ${i.w ? WEAPONS[i.w].name : SLOTS[i.slot].name}`;
export const itemText = i => i.sealed ? 'Its powers stay hidden until you escape and break the seal' : i.j ? `${JEWELS[i.j].text}${JEWELS[i.j].cost ? '. ' + JEWELS[i.j].cost : ''}` : (i.w ? `${CLASSES[WEAPONS[i.w].cls].name} weapon. ${WEAPONS[i.w].text}. ` : '') + lines(i).map(l => l.text).join(', ');
export const worth = i => !i ? 0 : i.sealed ? SEAL.gold[i.tier] : i.slot === NECK ? JEWEL_GOLD.neck : i.slot === RING ? JEWEL_GOLD.ring : WEAPONS[i.w]?.legend ? JEWEL_GOLD.legend : Math.round(TIER_GOLD[i.tier] * (.7 + .6 * (i.q ?? .5)));
export function statsOf(gear) {
  const t = { dmg: 0, hp: 0, spd: 0, cool: 0, leech: 0, gold: 0 }; let tiers = 0;
  for (const g of gear) if (g && !g.j) { tiers += RANK[g.tier]; for (const l of lines(g)) t[l.key] += l.v; }
  for (const k in t) t[k] = Math.min(CAPS[k], t[k]);
  return { dmg: 1 + t.dmg, hp: t.hp, spd: 1 + t.spd, cool: 1 - t.cool, gold: 1 + t.gold, leech: t.leech, tiers };
}
// What you actually fight with: [label, number, text]
export function totals(cls, gear) {
  const c = CLASSES[cls], s = statsOf(gear), f = fireOf(cls, gear), top = Array.isArray(f.dmg) ? f.dmg[1] : f.dmg, one = v => String(Math.round(v * 10) / 10);
  // where the number comes from, and whether gear has reached its limit
  const full = (k, v) => v >= CAPS[k] - 1e-9 ? ', at the limit' : '', plus = Math.round(c.speed * s.spd) - c.speed, notes = {
    'Damage per shot': s.dmg > 1 ? `+${pct(s.dmg - 1)} from gear${full('dmg', s.dmg - 1)}` : '', 'Health': s.hp ? `${c.hp} + ${s.hp} from gear${full('hp', s.hp)}` : '', 'Speed': plus > 0 ? `${c.speed} + ${plus} from gear${full('spd', s.spd - 1)}` : '',
    'Skills recharge': s.cool < 1 ? `from gear${full('cool', 1 - s.cool)}` : '', 'Healing from damage': s.leech ? `from gear${full('leech', s.leech)}` : '', 'Extra gold': s.gold > 1 ? 'from gear' : '' };
  return [['Damage per shot', top * s.dmg, one], ['Shots per attack', f.ring ? f.n : (f.n || 1) * (f.wave || f.curl ? 2 : 1), one], ['Attacks per second', 1 / (f.cd + (f.charge || 0)), one], ['Health', c.hp + s.hp, one], ['Speed', c.speed * s.spd, v => String(Math.round(v))], ['Skills recharge', 1 - s.cool, v => pct(v) + ' faster'], ['Healing from damage', s.leech, pct], ['Extra gold', s.gold - 1, pct]].map(([label, v, show]) => ({ label, v, text: show(v), note: notes[label] || '' }));
}
// Wearing `it` instead of what is in that slot. verdict: up, down, same, mix (a trade, or a different kind of weapon), other (another class), sealed
export function compare(cls, gear, it) {
  if (it.sealed) return { verdict: 'sealed', rows: [] }; if (!fits(it, cls)) return { verdict: 'other', rows: [] }; if (it.j) { const on = gear[placeFor(gear, it)]; return { rows: [], verdict: !on ? 'up' : on.j === it.j ? 'same' : 'mix' }; }
  const next = [...gear]; next[it.slot] = it; const a = totals(cls, gear), b = totals(cls, next), rows = a.map((x, i) => ({ label: x.label, from: x.text, to: b[i].text, up: b[i].v > x.v })).filter(r => r.from !== r.to);
  const up = rows.some(r => r.up), down = rows.some(r => !r.up); return { rows, verdict: it.slot === 0 && gear[0]?.w !== it.w ? 'mix' : up && down ? 'mix' : up ? 'up' : down ? 'down' : 'same' };
}

// Every class has three skills: q, e and x. The player slots any two.
export const CLASSES = {
  warden: {
    name: 'Bellwarden', role: 'Front line', hp: 155, speed: 86, color: '#e0a63c',
    fire: { name: 'Toll', cd: 0.6, dmg: 8.5, n: 7, spread: 1.15, speed: 250, life: 0.36, r: 3 },
    q: { name: 'Mirror stance', cd: 10, dur: 1.4, arc: 1.25, text: 'Send shots from the front back at their owner' },
    e: { name: 'Ram', cd: 7, speed: 330, dur: 0.27, dmg: 18, text: 'Charge through and hurt what you hit' },
    x: { name: 'Great knell', cd: 10, n: 20, dmg: 9, speed: 120, life: 1.3, text: 'Ring out twenty heavy shards in every direction' },
    blurb: 'Short, wide shard arcs. Wins by walking bullets back to sender.',
  },
  cinder: {
    name: 'Cinderwitch', role: 'Area damage', hp: 85, speed: 84, color: '#f0603a',
    fire: { name: 'Ember', cd: 0.55, dmg: 15, speed: 150, life: 0.95, r: 4.5, burst: 6, burstDmg: 5 },
    q: { name: 'Ashen spiral', cd: 11, dur: 1.2, arms: 4, dmg: 6, speed: 115, life: 1.5, text: 'Pour out a four-armed spiral while you move' },
    e: { name: 'Smoke step', cd: 8, range: 84, text: 'Blink toward your aim' },
    x: { name: 'Coal scatter', cd: 9, n: 5, spread: 1.1, dmg: 9, text: 'Throw five embers at once. Each one still pops' },
    blurb: 'Slow embers that pop into rings. Owns corners and doorways.',
  },
  fletcher: {
    name: 'Thornstring', role: 'Long range', hp: 95, speed: 87, color: '#7fb04a',
    fire: { name: 'Drawn thorn', cd: 0.22, charge: 0.8, dmg: [11, 42], speed: [230, 460], life: 0.9, r: 3 },
    q: { name: 'Briar fan', cd: 8, n: 9, spread: 1.5, dmg: 8, speed: 170, life: 1.1, curl: 1.3, text: 'Nine thorns that curl inward' },
    e: { name: 'Vault', cd: 7, speed: 300, dur: 0.24, snare: 1.5, text: 'Leap away from your aim, leave snares' },
    x: { name: 'Closing briar', cd: 10, n: 14, dmg: 8, ring: 50, range: 110, text: 'A circle of thorns closes on the spot you aim at' },
    blurb: 'Hold to draw, release to loose. One full draw takes a third of a life.',
  },
  snuffer: {
    name: 'Snuffer', role: 'Ambush', hp: 108, speed: 98, color: '#9a7bd0',
    fire: { name: 'Needles', cd: 0.17, dmg: 8.4, speed: 285, life: 0.5, r: 3 },
    q: { name: 'Snuff out', cd: 14, dur: 3.2, speed: 1.18, bonus: 2, burst: 1, keep: 1.6, text: 'Vanish. Your opening burst hits double' }, // burst = seconds of attacks that hit double, keep = how long the bonus lasts once you are seen,
    e: { name: 'Skitter', cd: 6, speed: 320, dur: 0.2, dmg: 9, life: 2.4, text: 'Dash and drop hanging needles behind you' },
    x: { name: 'Needle wheel', cd: 9, n: 18, dmg: 8, text: 'Spin out a ring of fast needles' },
    blurb: 'Fast, frail, close. Put out your light and choose the fight.',
  },
  lampwright: {
    name: 'Lampwright', role: 'Support', hp: 98, speed: 84, color: '#f4d35e',
    fire: { name: 'Glassbolt', cd: 0.34, dmg: 10, speed: 210, life: 1.3, r: 3, bounce: 2 },
    q: { name: 'Hearth', cd: 15, dur: 5, hps: 9, radius: 44, text: 'Plant a lantern that heals your squad' },
    e: { name: 'Flashpulse', cd: 10, radius: 78, push: 220, text: 'Erase nearby enemy shots and shove foes back' },
    x: { name: 'Prism', cd: 9, dmg: 26, speed: 135, life: 3.2, bounce: 5, text: 'One huge slow bolt that banks off five walls' },
    blurb: 'Bolts that bank off walls, a healing lantern, and a panic button.',
  },
  piper: {
    name: 'Bonepiper', role: 'Summoner', hp: 92, speed: 82, color: '#a9d6d0',
    fire: { name: 'Twin notes', cd: 0.4, dmg: 8, speed: 175, life: 1.15, r: 3.5, wave: 0.37, freq: 11 },
    q: { name: 'Skull choir', cd: 14, n: 3, dur: 7, text: 'Three skulls circle you and shoot the nearest enemy for 7 seconds' },
    e: { name: 'Ossuary', cd: 10, n: 7, dur: 2.5, hp: 30, dmg: 8, text: 'A wall of bone blocks shots, then bursts into shards' },
    x: { name: 'Dirge', cd: 9, n: 5, dmg: 8, text: 'A wide spread of slow, weaving note pairs' },
    blurb: 'Weaving notes that cross and uncross. Never fights alone.',
  },
};
export const CLASS_IDS = Object.keys(CLASSES);

export const MOBS = {
  // Every attack has a tell. Learn it, dodge it, and the monster is open for a moment
  mite:   { name: 'Gloom mite',   hp: 32,  speed: 66, r: 6,  gold: 4,  cd: 1.5, dmg: 17, wake: 135 }, // crouches, then pounces in a straight line and lies dazed
  censer: { name: 'Censer',       hp: 70,  speed: 16, r: 7,  gold: 9,  cd: 0.2, dmg: 9,  wake: 130 }, // turning arms of smoke. Stand too close and it bursts
  folio:  { name: 'Loose folio',  hp: 48,  speed: 36, r: 7,  gold: 7,  cd: 2.2, dmg: 11, wake: 155 }, // a fan of pages, then a second one through the gaps
  pall:   { name: 'Pallbearer',   hp: 115, speed: 32, r: 8,  gold: 16, cd: 2.4, dmg: 13, wake: 145 }, // its coffin lid stops shots from the front. Get behind it, or bait the swing
  sexton: { name: 'The Sexton',   hp: 620, speed: 24, r: 13, gold: 90, cd: 0.1, dmg: 8,  wake: 62, boss: 1 },
  // the Tallow Deep
  tallow:   { name: 'Tallow walker', hp: 95,   speed: 27,  r: 8,  gold: 14,  cd: 1.7, dmg: 16, wake: 140 }, // splits into two droplets
  droplet:  { name: 'Wax droplet',   hp: 20,   speed: 74,  r: 5,  gold: 2,   cd: 1.1, dmg: 10, wake: 170 },
  moth:     { name: 'Wick moth',     hp: 40,   speed: 96,  r: 6,  gold: 11,  cd: 1,   dmg: 12, wake: 165 }, // circles, then dives, trailing dust
  weeper:   { name: 'Weeping taper', hp: 85,   speed: 0,   r: 8,  gold: 15,  cd: 1.5, dmg: 12, wake: 150 }, // rooted, throws curling rings
  chandler: { name: 'The Chandler',  hp: 1050, speed: 30,  r: 13, gold: 220, cd: 0.1, dmg: 10, wake: 75, boss: 1 },
  skull:  { name: 'Skull',        hp: 26,  speed: 0,  r: 5,  gold: 0,  cd: 0.6,  dmg: 6, wake: 170 },
  double: { name: 'Paper double', hp: 50, speed: 0,  r: 6,  gold: 0,  cd: .4,  dmg: 6, wake: 170 },
  bone:   { name: 'Bone wall',    hp: 30,  speed: 0,  r: 6,  gold: 0,  cd: 9,   dmg: 0,  wake: 0 },
};
// Elders: a tougher version of any ordinary monster, crowned, with better loot
export const ELDER = { chance: .14, hp: 1.9, dmg: 1.3, gold: 4 };
export const DAZED = 1.5; // damage taken by a monster that has just missed
export const TELLS = ['', 'line', 'fan', 'cone', 'burst'];
