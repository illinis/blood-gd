# BloodField

Open [index.html](index.html) in a modern browser. The compiled Blood simulation is bundled in [battle.js](battle.js), so you can play offline without a server or build step.

## Set up a battle

1. **Choose the battlefield** under the clock. Dustfall Desert opens with a severe sandstorm. Use the wind button to calm the weather. Choose Test Ground for a meadow with stable terrain.
2. **Build each army** by opening the troop cards at the bottom. The number on a card is the combined count of its two unit types. Use the plus and minus buttons to deploy 1–60 units per army, up to 20 of any type.
3. **Choose each side’s formation** from the Ranks menu. Ranks forms an isometric block, Line spreads the front, Wedge leads with a spearhead, and Column forms a narrow advance. Applying a formation replaces only that side’s manual placements.
4. **Fine-tune positions** by dragging troops on your half of the battlefield. Shift-drag moves all units of that type. Drag a flag to move the entire army. On a touchscreen you can tap a unit, flag or the move icon beside a unit type, then tap the destination. The outlined area shows the deployment zone.
5. **Place cover** with the shovel button. Choose a trench or sandbags and click the ground. Either army can occupy a position. Blue shields mark protected troops. You can place six defenses on each side. Reopen Cover to undo or clear them.
6. **Start Battle** to let both armies fight automatically. The last army on the field wins. A soldier who crawls out alive counts as an escapee. If both armies leave or fall on the same tick, the result is a draw.

## Surviving Dustfall

- **Shifting sand.** Wind carries sand across a simulated heightfield ten times per second. Erosion opens hollows and deposits their sand in new ridges. High dunes and hollows slow movement. Deep pits and collapsing slip faces can bury soldiers from either army. Turning off the storm stops lethal erosion and leaves a gentle drift.
- **Sight and aim.** The readouts show sight relative to clear daylight and the base chance to land a ranged hit. Troops outside visual range can approach a reported sector but cannot fire at unseen enemies. Storms and darkness reduce both sight and accuracy. At 1x speed, a game day takes 12 seconds. Battles start at 06:00.
- **Cover.** Trenches cut ranged damage by 58% and sand damage by 80%. Sandbags cut these by 42% and 45%. Ranged units hold their ground in cover for up to eight seconds before advancing if the enemy stays out of reach.
- **Fear.** Injuries and nearby deaths can make troops panic. Look for an exclamation mark over a retreating unit. Troops regroup after seeking shelter or falling back. Tanks, walkers and rune golems never panic.
- **Wounds.** Arm loss reduces damage and aim. Leg loss slows movement. Head loss is fatal. Critically wounded soldiers stop attacking, dismount if necessary, and crawl toward their home edge. The results show escapes and deaths from sand separately.

| Troop card | First unit | Second unit |
| --- | --- | --- |
| Infantry | Riflemen fire at medium range | Guards counter cavalry |
| Archers | Bowmen have the longest range | Crossbows deal extra damage to heavy units |
| Cavalry | Lancers charge archers | Dragoons use mounted rifles |
| Mages | Storm mages counter machines | Fire mages counter beasts |
| Beasts | Dire wolves close quickly | Rune golems absorb damage |
| Machines | Tracked tanks use machine guns | Walkers carry mobile twin guns |

| Control | Action |
| --- | --- |
| Space | Start, pause, resume or play a rematch with a new random seed |
| Arrow keys | Nudge a selected unit or group |
| Escape | Cancel a selection or close a menu |
| 1, 2, 4 | Change simulation speed |
| R | Return to the last deployment. Press again in setup for the default rosters and formations |
| M | Toggle sound |
| F | Toggle fullscreen where supported |
| ? | Open the field manual and freeze the simulation until closed |

## Experiment with Blood

Start with [src/battle.blood](src/battle.blood). Try changing the bowmen’s `reach` in `stats` from `174.0` to `220.0`. Run `node build.mjs`, refresh the browser and compare the first volley on Test Ground to the same troops in a storm.

The project targets [Blood 0.0.21](https://github.com/anomalyco/blood/releases/tag/v0.0.21). For a fresh checkout, install Blood, a WebAssembly-capable Clang, wasm-ld and Node.js 20 or later. The build recognizes `BLOOD`, `BLOOD_CC` and `BLOOD_WASM_LD` as executable paths. See the [Blood setup guide](https://github.com/anomalyco/blood#get-started) and [Windows notes](https://github.com/anomalyco/blood/blob/v0.0.21/docs/windows-bootstrap.md).

```sh
blood test --engine vm
node build.mjs
node --test tests/simulation.mjs
```

On Windows the build also detects a local compiler in `.tools/bin` and [WASI SDK 35](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-35) in `.tools/wasi-sdk-35.0-x86_64-windows`. These tools are ignored by Git. Use `.\.tools\bin\blood.exe test --engine vm` in PowerShell if the local compiler is outside PATH.

## How it works

- [battle.blood](src/battle.blood) places formations, chooses targets, plans simultaneous movement and tracks projectiles at 30 ticks per second. Replaying the same setup, cover, seed and weather inputs reproduces a battle.
- [desert.blood](src/desert.blood) transports sand on a 161 by 121 grid, conserves displaced material, and sets sight distance and the time of day. [morale.blood](src/morale.blood) handles burial, limb injuries, panic, retreat and escape.
- [terrain.js](terrain.js) shades the same grid that troops move across. [cover.js](cover.js) draws fortifications, and [battlefield.js](battlefield.js) handles placement, lighting and injury effects.
- [build.mjs](build.mjs) compiles the exported Blood function to WebAssembly and embeds the bytes in a classic script for offline loading.
- [game.js](game.js) runs the clock, controls, camera and combat effects. [deployment.js](deployment.js) converts screen coordinates to the ground plane and writes player positions into Blood’s shared memory before the first tick.
- [units.js](units.js) and [extra-units.js](extra-units.js) rasterize 3D models into pixel sprites. [art.js](art.js) draws the interface icons and standards. [weather.js](weather.js) layers animated sand over the field with a separate random seed.
- The generated background art is documented in [Dustfall Desert](assets/desert.md) and [Test Ground](assets/meadow.md). [Jersey 10](https://github.com/google/fonts/tree/main/ofl/jersey10) is included under the [SIL Open Font License](assets/OFL.txt).
