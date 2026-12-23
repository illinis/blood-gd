# BloodField

Open [index.html](index.html) in a modern browser. The compiled Blood simulation is bundled in [battle.js](battle.js), so you can play offline without a server or build step.

## Set up a battle

1. **Choose the battlefield** under the clock. Dustfall Desert opens by default. The wind button toggles blowing sand. Test Ground is the original meadow. The terrain and weather are visual and have no effect on targeting or movement.
2. **Build each army** by opening the troop cards at the bottom. The number on a card is the combined count of its two unit types. Use the plus and minus buttons to deploy 1–60 units per army, up to 20 of any type.
3. **Choose each side’s formation** from the Ranks menu. Ranks forms an isometric block, Line spreads the front, Wedge leads with a spearhead, and Column forms a narrow advance. Applying a formation replaces only that side’s manual placements.
4. **Fine-tune positions** by dragging troops on your half of the battlefield. Shift-drag moves all units of that type. Drag a flag to move the entire army. On a touchscreen you can tap a unit, flag or the move icon beside a unit type, then tap the destination. The outlined area shows the deployment zone.
5. **Start Battle** to let both armies fight automatically. The last army standing wins. Simultaneous elimination is a draw.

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

Start with [src/battle.blood](src/battle.blood). Try changing the bowmen’s `reach` in `stats` from `174.0` to `220.0`. Run `node build.mjs`, refresh the browser and watch when the first volley launches.

The project targets [Blood 0.0.21](https://github.com/anomalyco/blood/releases/tag/v0.0.21). For a fresh checkout, install Blood, a WebAssembly-capable Clang, wasm-ld and Node.js 20 or later. The build recognizes `BLOOD`, `BLOOD_CC` and `BLOOD_WASM_LD` as executable paths. See the [Blood setup guide](https://github.com/anomalyco/blood#get-started) and [Windows notes](https://github.com/anomalyco/blood/blob/v0.0.21/docs/windows-bootstrap.md).

```sh
blood test --engine vm
node build.mjs
node --test tests/simulation.mjs
```

On Windows the build also detects a local compiler in `.tools/bin` and [WASI SDK 35](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-35) in `.tools/wasi-sdk-35.0-x86_64-windows`. These tools are ignored by Git. Use `.\.tools\bin\blood.exe test --engine vm` in PowerShell if the local compiler is outside PATH.

## How it works

- [battle.blood](src/battle.blood) places formations, chooses targets, plans simultaneous movement, tracks projectiles and resolves damage at 30 ticks per second. The same army composition, starting coordinates and seed reproduce a battle.
- [build.mjs](build.mjs) compiles the exported Blood function to WebAssembly and embeds the bytes in a classic script for offline loading.
- [game.js](game.js) runs the clock, controls, camera and combat effects. [deployment.js](deployment.js) converts screen coordinates to the ground plane and writes player positions into Blood’s shared memory before the first tick.
- [units.js](units.js) and [extra-units.js](extra-units.js) rasterize 3D models into pixel sprites. [art.js](art.js) draws the interface icons and standards. [weather.js](weather.js) layers animated sand over the field with a separate random seed.
- The generated background art is documented in [Dustfall Desert](assets/desert.md) and [Test Ground](assets/meadow.md). [Jersey 10](https://github.com/google/fonts/tree/main/ofl/jersey10) is included under the [SIL Open Font License](assets/OFL.txt).
