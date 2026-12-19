# Wickfall

Top-down pixel extraction game with bullet-hell combat. Solo against bots and monsters. No build step to play.

Play it: https://geoboardman.github.io/Wickfall/

    npm install
    npm start            # online server at http://localhost:8080, solo at /?solo
    npm test             # rules that must never break
    npm run test:online  # starts the server and connects 11 players
    npm run balance 200  # 200 bot-only raids, prints how each class did
    npm run build:solo   # one self-contained file in dist/index.html

## Where things are

| File | What it does |
|---|---|
| `shared/config.js` | Every number worth tuning: classes, skills, weapons, monsters, gear, passives, raid timing |
| `shared/sim.js` | The rules. No drawing, no network |
| `shared/stash.js` | Stash, selling, melting, improving, upgrade prices |
| `shared/map.js` | Dungeon layout, movement, bullets, line of sight |
| `shared/bot.js` | Bots. They press the same buttons you do |
| `public/client.js` | Drawing, input, menus, stash |
| `public/preview.js` | The live skill previews in the menu. `PLAN` sets where everyone stands |
| `public/pad.js` | Xbox controller: mapping, dead zone, aim assist strength |
| `public/art.js` | Sprites, written as rows of characters |
| `server/server.js` | Online play: saves, lobbies, raids, rejoining |

## How gear works

A piece is `{ slot, tier, q, mod, mq, w, sealed }`. `q` and `mq` are roll quality from 0 to 1 inside the ranges in `SLOTS` and `MODS`. `CAPS` limits what a full set can add. `compare()` decides the arrows and the numbers on every item card. `SEAL` holds the sealed relic odds, minimum roll and unopened price.

## Floors

`RAID` is the rules for the first floor and `DEEP` is what the Tallow Deep changes. `WELLS` controls the ways down. A floor is its own `Room`; `descend()` moves a player from one to the other with everything they carry, and the top room passes input and snapshots along. To add a third floor, extend `rulesFor`, `makeMap` and `placeWorld`.

## Squads

`SQUAD` sets how raids scale: how many squads, how tough monsters are, and each member's share of loot. The map stays the same size. In a squad, drops carry `own` and only that player can see or take them. Anything a player drops is open to everyone.

`GUTTER` controls going down and being relit: time left, how long a relight takes, and how many chances you get. Solo players die outright.

## Sound

`HEAR` sets how far each sound carries and `STRIDE` how often feet land. The simulation decides who can hear what; `sfx()` in the client turns it into direction, distance and muffling. `sound.js` holds the effects, all made from oscillators.

## Rule that keeps multiplayer possible

The client sends buttons and bag commands, and receives a snapshot of what that player can see. It never changes game state itself. Keep new features inside `sim.js` and online play stays a hosting job.

## Rolling, blocking and loot colors

Space rolls (`ROLL`). Bellwarden holds it to block instead (`GUARD`). Loot runs grey, green, blue, purple, gold, red (`TIERS`). What each part of the dungeon drops is `LOOT` in `shared/sim.js`; the rest is in `shared/config.js`.

Heavy attacks (`HEAVY`), slower movement while firing (`FIRE_SLOW`) and how much the mirror sends back (`REFLECT`) are in `shared/config.js`. `node tools/duel.js 120` checks that fighting smart beats holding the trigger, and shows which class beats which.

## Trying rare pieces

Add `?vault` to the address (with no server, `?vault` on the hosted page works too) to play with one of every necklace, ring and super rare weapon. Nothing there is saved.

`node tools/pace.js 40` shows how a raid unfolds with only bots: who is left each minute, what kills them, and how often rivals meet. Raid length, latecomers (`LATE`), refilling rooms (`RESTOCK`) and monster damage (`MOBS`, `ELDER`) are in `shared/config.js`.

`node tools/powers.js 70 piper` plays bot raids with and without each special piece, to find ones that are too strong or too weak. Necklaces and rings live in `JEWELS`, super rare weapons in `WEAPONS` (marked `legend`), and how often they drop in `TREASURE`, all in `shared/config.js`.

## Playing with friends

`npm start` prints the addresses to use.

**Same network (LAN party).** Everyone opens the "same network" address. Windows may ask to allow Node through the firewall the first time: allow private networks.

**Over the internet, for an evening.** In a second terminal run `cloudflared tunnel --url http://localhost:8080` and share the link it prints, with `/?room=friday` on the end. Close it when you are done.

Same room name means same raid. Same squad name means same side, up to three. A named room waits until someone presses start. Empty seats are filled with bots, up to 12 players.

Saves live in `profiles.json` beside the project, one per browser. Copy that file to back them up. `FAKE_LAG=100 npm start` lets you feel a slow connection on your own.

## Good gear is protected
Hallowed and better, sealed, special and star-rolled Fine pieces (`precious` in `shared/stash.js`) ask before they are sold or melted, as does anything you are wearing. The bulk buttons skip them, and when the stash is full they wait in the haul instead of being sold.
Right click equips and never sells, sends or drops. The last ten sales and melts can be undone (`undo` in `shared/stash.js`).

## Campfires
Everyone starts a raid with one kit and can carry two. Press C (D-pad down), stand still for two seconds, then sit still inside the ring to heal 5 a second for up to 30 seconds. A hit or a step stops it. Rivals can hear the fire, share it, or hold C beside it to put it out. The Lampwright builds faster and their fires last longer. Numbers are in `CAMP` in `shared/config.js`, and `tools/pace.js` reports how often bots rest and how often they are caught doing it.
