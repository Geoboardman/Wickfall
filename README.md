# Wickfall

Top-down pixel extraction game with bullet-hell combat. Solo against bots and monsters. No build step to play.

Play it: https://geoboardman.github.io/Wickfall/

    npm install
    npm start            # http://localhost:8080, solo
    npm test             # rules that must never break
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
| `server/server.js` | Serves the files. Also holds the parked online mode |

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

Parked: open `http://localhost:8080/?online` in two windows and use the same room name. `FAKE_LAG=120 npm start` simulates a slow connection. Online raids start with no gear, because stash and shop are saved only in the browser.
