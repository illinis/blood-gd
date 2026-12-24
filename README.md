# BloodField

BloodField is an isometric battle simulator with a mixed First and Second World War roster. Both armies can field the same infantry, cavalry, armoured vehicles and support crews.

Open [index.html](index.html) in a modern browser. The compiled Blood simulation is bundled in [battle.js](battle.js), so you can play offline without a server or build step.

## Set up a battle

1. **Choose the battlefield** under the clock. Dustfall Desert opens with a severe sandstorm. Use the wind button to calm the weather. Frostline has a snow-covered supply depot and two prepared trench lines. Choose Ashwick for house-to-house fighting or Test Ground for an open meadow.
2. **Build each army.** Click the number next to Blue Army or Red Army to scale its current mix to 50, 100, 250 or 500 troops and reapply its formation. Open a troop card to type an exact count for each type. The ± buttons adjust by one, or by ten with Shift. Each army needs 1–500 troops, in any combination.
3. **Choose each side’s formation** from the Ranks menu. Ranks forms an isometric block, Line spreads the front, Wedge leads with a spearhead, and Column forms a narrow advance. Applying a formation replaces only that side’s manual placements.
4. **Fine-tune positions** by dragging troops on your half of the battlefield. Shift-drag moves all units of that type. Drag a flag to move the entire army. On a touchscreen you can tap a unit, flag or the move icon beside a unit type, then tap the destination. Select one foot soldier to highlight available buildings, trees and ruins with gold corners.
5. **Open Fieldworks** to place up to six trenches or sandbag walls and twelve mines on each half. Both armies can use cover. Each mine belongs to the army on its half of the field. Tap to lay multiple mines, then tap Fieldworks or press Escape to finish. Reopen the menu to undo or clear placements. Each map remembers its own fieldworks until reset or reload.
6. **Tap the clock** to choose dawn, noon, dusk or midnight and a full cycle of 36, 72, 144 or 300 seconds at 1×. The new light appears immediately. Changing maps or replaying a battle keeps your settings. Reset in deployment restores the default dawn start and 72-second cycle.
7. **Start Battle** to let both armies fight automatically. The deployment controls disappear. The counters include everyone still alive, even wounded or panicked troops. The battle ends when one side reaches zero. Both sides reaching zero in the same tick is a draw.

### Organize and place squads

Open **Squads** under the clock and choose **Blue Army** or **Red Army**. Squads work on all four battlefields. By default, nearby infantry, cavalry, reconnaissance vehicles and armour each group with others in their category. Officers, medics, mortar crews and isolated troops start independently.

1. Select a squad from the list or choose **+ New squad**. On phones, the squad selector replaces the list. Filter the roster by troop type or choose **Independent**.
2. Tap **+** to transfer a troop into the squad. You can mix any troop types, including support units. Each squad holds up to five. The first troop leads. Tap a different portrait to promote that member or **×** to detach one.
3. Choose **Loose**, **Line**, **Wedge** or **Column**, then **Position squad**. Tap open ground on your half or drag a highlighted member to move the squad. The gold marker identifies the leader. Placement adjusts around other troops and occupied buildings.
4. Use the arrows under the clock to cycle between squads, or tap a member of another friendly squad. The squad icon reopens the editor. Press **Done** or **Escape** to return to individual placement. You can also **Alt-drag** a squad member directly from deployment.

Editing or positioning a squad keeps the current groups for that army across map changes and rematches. **Disband** releases its members. **Auto-group** rebuilds one army’s squads from their current positions. Choosing a new army formation clears manual positions but keeps edited membership. Resetting in setup restores both default armies.

## Watch a battle

Scroll, pinch or use **+** and **−** to zoom. Drag open ground or hold **WASD** to pan. During deployment you can also drag with the right or middle mouse button to pan over a formation.

**Click or tap a living soldier** during combat or while paused. The camera zooms in and follows them with a small health bar. Drag away, press **Escape** or tap the soldier again to stop tracking. Press **0** or the frame button between − and + to bring both armies into view. Pause to see orders, morale and cover markers or access sound, help and fullscreen.

Choose **Inspect battlefield** after the fight to examine the ground. Bodies, blood trails, debris, wrecks and blast marks stay where they fell until a reset or rematch. Blood darkens as it dries. A rematch restores the original deployment and rearms placed mines.

Squads start farther apart and take separate routes toward contact. Cavalry swings wide. Infantry look for unclaimed cover along the way and pause on the sheltered side of a building to let squadmates catch up. If the enemy takes that position, the leader looks for another route.

Follow a soldier to mark their squadmates. A double marker identifies the acting leader. Another member takes over if the leader falls or panics.

### Street fighting in Ashwick

Ashwick starts with 294 intact buildings and 76 ruined lots. Broad avenues and tram lines divide the blocks. Narrow alleys cut between the houses. Each house has four firing positions. Drop riflemen onto a roof to watch an intersection, or place assault troops in the rubble beside it. Troops that cannot enter a building form up in the nearby streets.

Ranged troops move from house to house, pausing to check the next street. They hold a window while they have a clear shot. Intervening buildings block direct fire, so troops move up through side streets or take another position. Mortar crews can fire over the roofs.

Ashwick squads can use one smoke grenade and one grenade for a defended building. At least two infantry or weapons section soldiers must still be fit to start a throw. These decisions are automatic and specific to Ashwick.

- **Street crossings.** The leader looks for an exposed road on the way to an enemy. The front of the squad pauses for the smoke to build, then the others cross in succession. The cloud expands and thins over about four seconds. It blocks direct fire in both directions, except at close quarters. Mortars can still fire over the screen.
- **Window assaults.** Watch for a grenade arcing into an occupied window. Defenders duck, then the blast hits whoever is still inside. The targeted window takes the most damage. The assault team moves in after the explosion, even if the thrower fell. A change of pennant shows the new occupants.

To try a small encounter, put a few riflemen and an assault soldier on one side of the central tram crossing and station enemy riflemen in the house across the street. Start at 1× speed and follow the assault soldier.

### Buildings, trees and rubble

On Ashwick, Dustfall and Frostline, troops look for nearby firing positions on their own. Panicked soldiers can shelter on the way back to their lines.

- **Walls.** Troops and vehicles must go around intact buildings unless they have a place inside. Shooters can duck behind a corner to reload. A wall between a soldier and an explosion cuts blast damage by 85% and stops the soldier from being thrown.
- **Entry and stairs.** Foot soldiers except mortar crews can enter a house. They take a moment to get inside, then climb to an assigned upper window if there is one. Watch for the door opening and light behind the panes. Each trip up or down takes 0.6 seconds at 1×. Troops cannot shoot while moving inside. Soldiers placed in a building before battle start at their windows.
- **Visibility.** Intact buildings hide troops behind them, even when the camera is following a soldier. Upper windows give a higher view over dunes and extend sight by 12%. Soldiers come downstairs before leaving. A collapse interrupts the journey.
- **Windows.** A pennant marks the occupying army. Each defender gets a separate window. Click one during combat to follow the occupant. An undamaged building cuts incoming ranged damage by 76% and blast damage by 78%. As the walls crumble, defenders become more exposed to gunfire.
- **Trees.** Two foot soldiers can share a tree. Mortar crews can also use trees. Shooters shift around the trunk as the enemy moves. A tree reduces ranged damage by 40% and blast damage by 28%.
- **Destruction.** Heavy weapons can break through the first building in their line of fire. Watch for impact flashes, cracks and a health bar. Two direct mortar hits can bring down a house. The collapse injures the garrison and opens a route through the rubble. Tank fire and mortars can also fell trees. Reset or rematch restores the map.
- **Rubble.** Foot soldiers, including mortar crews, can take cover in existing ruins or move into a newly collapsed house. Rubble reduces ranged damage by 50% and blast damage by 42%.
- **Blast motion.** Mortars and mines can knock foot soldiers off their feet and throw earlier casualties again. The force falls off with distance and cover. An intact building prevents displacement. Fallen bodies settle at their new positions while the original blood stains remain.

### Support

Each default army fields one officer, two mortar crews and two field medics. Open **Support** to change their numbers or positions.

- **Officers** order an advance before contact, direct flanking movements when enemies come into view and call a rally when the line starts breaking. Panicked troops can regroup near an officer. Losing an officer shocks nearby allies.
- **Field medics** seek wounded allies, kneel and use a dressing to restore up to 12 health and reduce fear. Each medic carries two dressings. Critically wounded soldiers cannot be treated.
- **Mortar crews** fire at reported positions, including beyond direct sight. A round takes 0.8 seconds to arrive, so a moving target can escape the blast. Crews use sidearms at close range.
- **Mines** detonate once when an enemy enters the marked circle. Mines and mortar shells can injure either army. Cover reduces blast damage and shock.

## Battlefield conditions

All four battlefields span 3,660 by 1,716 ground units, four times their original area.

- **Shifting sand.** The desert grid updates ten times per second. Each gust spends four to six seconds carving a hollow and piling sand downwind. Low ripples travel faster than the tallest dunes. Troops slow on steep slopes and angle around deep hollows when they can. During storms, pits and sand sliding onto a soldier can kill. Turning off the storm leaves a gentle, harmless drift.
- **Snow and trenches.** Frostline opens with five connected sections of trench on each side. Clear them in Fieldworks or press Reset in setup to restore the original lines. Snowfall leaves sight and aim unchanged. Wheel tracks and old craters are scenery.
- **Day and night.** By default, daylight and night each last 36 seconds at 1×. The sun rises at 06:00 and sets at 18:00. Shadows turn and shorten toward noon. Light, visibility and accuracy change gradually around dawn and dusk. The readouts show sight relative to clear daylight and the base chance to land a ranged hit.
- **Firing lanes.** Buildings and dune crests can screen enemies from direct fire. A shooter checks for another exposed target in range or moves to get a shot. Windows give a higher viewpoint. Mortars can fire over obstacles, with extra scatter when the crew cannot see the target.
- **Cover.** Ranged infantry spread out along nearby trenches and sandbag walls, looking for free positions with a clear shot. They can wait in cover for the first eight seconds of battle if the enemy is still approaching. Trenches cut ranged damage by 58% and sand damage by 80%. Sandbags cut these by 42% and 45%.
- **Signal lamps.** Signalmen spread out across a formation and stay alongside other troops. Their lamps improve night sight and aim for either side within 80 ground units. The effect fades with distance and stops when a signalman crawls or dies.
- **Fear.** Towering dunes, injuries, explosions and nearby deaths can make troops panic. Soldiers duck, scramble, stagger or bolt toward cover. Witnessing a rout can scare nearby allies. An exclamation mark indicates retreat. Vehicle crews stay with their vehicles.
- **Wounds.** Arm loss reduces damage and aim. Leg loss slows movement. Head loss is fatal. Soldiers at 22% health or less stop attacking, dismount if necessary and crawl toward home. They remain targets even at the map edge and bleed out within eight seconds.

| Troop card | Units and roles |
| --- | --- |
| Infantry | Riflemen carry service rifles, assault troops fire submachine guns and signalmen carry lamps and pistols. |
| Gunners | Marksmen fire at long range. Machine gunners suppress infantry. |
| Cavalry | Mounted scouts carry carbines. Mounted riflemen can engage from farther away. |
| Anti-tank | Anti-tank rifles pierce light armour. Bazooka rockets can also breach walls. |
| Recon | Motorcycles, armoured cars and half-tracks provide mobile fire support. |
| Armour | Light, medium and heavy tanks, tank destroyers and assault guns can demolish buildings. |
| Support | Officers command the line, mortar crews provide indirect fire and field medics treat the wounded. |

| Control | Action |
| --- | --- |
| Space | Start, pause, resume or play a rematch with a new random seed |
| Arrow keys | Nudge a selected unit or group |
| Alt-drag | Position a squad by grabbing one of its members |
| Escape | Stop following, cancel a selection or close a menu |
| 1, 2, 4 | Change simulation speed |
| R | Return to the last deployment. Press again in setup for the default rosters and formations |
| M | Toggle sound |
| F | Toggle fullscreen where supported |
| ? | Open the field manual and freeze the simulation until closed |

## Experiment with Blood

Start with [src/battle.blood](src/battle.blood). Try changing the marksmen’s `reach` in `stats` from `185.0` to `220.0`. Run `node build.mjs`, refresh the browser and compare the first volley on Test Ground to the same troops in a storm.

The project targets [Blood 0.0.21](https://github.com/anomalyco/blood/releases/tag/v0.0.21). For a fresh checkout, install Blood, a WebAssembly-capable Clang, wasm-ld and Node.js 20 or later. The build recognizes `BLOOD`, `BLOOD_CC` and `BLOOD_WASM_LD` as executable paths. See the [Blood setup guide](https://github.com/anomalyco/blood#get-started) and [Windows notes](https://github.com/anomalyco/blood/blob/v0.0.21/docs/windows-bootstrap.md).

```sh
blood test --engine vm
node build.mjs
node --test tests/simulation.mjs
```

On Windows the build also detects a local compiler in `.tools/bin` and [WASI SDK 35](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-35) in `.tools/wasi-sdk-35.0-x86_64-windows`. These tools are ignored by Git. Use `.\.tools\bin\blood.exe test --engine vm` in PowerShell if the local compiler is outside PATH.

The optional desktop and touch test uses Playwright and Chromium. With `playwright` available to Node, run `node --test tests/browser.cjs`. Set `CHROME_PATH` to use a local Chrome executable in place of Playwright’s Chromium.

Run `node benchmarks/battle.cjs` with the same browser setup to measure all four maps at 1366 × 768. Each battle starts with two identical 500-troop rosters and a fixed seed, then runs for 1,200 ticks at 4× speed. The table shows average frames per second, the 95th percentile frame interval, the number of frames over 50 ms and simulation ticks per second (120 at full speed). Pass a previous checkout as the first argument to compare builds on the same machine. The benchmark skips maps missing from that checkout. Keep the browser and system load consistent between runs.

## How it works

- [battle.blood](src/battle.blood) places formations, plans simultaneous movement and tracks projectiles at 30 ticks per second. Troops search adjacent sectors for enemies and lamplight, and share reports of distant enemies. Replaying the same setup, cover, seed and weather inputs reproduces a battle.
- [desert.blood](src/desert.blood) transports sand on a 161 by 121 grid, conserves displaced material, and sets sight distance and the time of day. [morale.blood](src/morale.blood) handles burial, limb injuries, panic, retreat and bleeding.
- [landscape.blood](src/landscape.blood) checks the ground along a line of sight, finds exposed targets and adjusts a troop’s path for steep slopes and hollows. [fieldworks.blood](src/fieldworks.blood) reserves three firing positions along each trench or sandbag wall.
- [command.blood](src/command.blood) distributes signalmen and selects orders. [ordnance.blood](src/ordnance.blood) resolves timed shell impacts, mines, blast damage and displacement. [ordnance.js](ordnance.js) draws their flight, smoke, flashes and scorch marks.
- [shelter.blood](src/shelter.blood) assigns windows, reserves nearby cover and resolves damage to buildings and trees. [quarters.blood](src/quarters.blood) tracks entry, assigned floors and stair movement.
- [walls.blood](src/walls.blood) defines building footprints for movement and firing lanes. [urban.blood](src/urban.blood) steers troops around walls. [breach.blood](src/breach.blood) handles intercepted projectiles, structural damage and blast shielding.
- [maneuver.blood](src/maneuver.blood) picks flanks and reserves cover along each squad’s approach. [ashwick.js](ashwick.js) lays out the city blocks and [streets.js](streets.js) paints the roads and alleys on the same grid.
- [squads.blood](src/squads.blood) forms squads, coordinates their movement and resolves grenades inside buildings. [smoke.blood](src/smoke.blood) finds street crossings and checks sight lines against expanding smoke. [squad-fx.js](squad-fx.js) draws the throws, clouds and window blasts.
- [squad-desk.js](squad-desk.js) tracks edits by troop type and serial number. Blood command 3 previews the final squads before the first tick. [squad-placement.js](squad-placement.js) fits the selected formation around troops and cover.
- [terrain.js](terrain.js) shades the same grid that troops move across. [cover.js](cover.js) draws fortifications, [battlefield.js](battlefield.js) handles placement and time of day, and [aftermath.js](aftermath.js) keeps fallen troops and blood anchored to the shifting ground.
- [front.js](front.js) draws snow, rutted roads, shell holes and vehicle tracks. [scenery.js](scenery.js) draws buildings, trees, rubble and defenders in windows. The desert, winter and city thumbnails are screenshots of the in-game maps.
- [build.mjs](build.mjs) compiles the exported Blood function to WebAssembly and embeds the bytes in a classic script for offline loading.
- [game.js](game.js) runs the clock, controls and combat effects. [camera.js](camera.js) controls zoom, pan and tracking. [deployment.js](deployment.js) writes player positions into Blood’s shared memory before the first tick.
- [lighting.js](lighting.js) casts long shadows in low sunlight, projects flickering pools of light onto local dune slopes, shades voxel faces and casts silhouettes away from the strongest nearby torch.
- [units.js](units.js) and [extra-units.js](extra-units.js) rasterize 3D models into pixel sprites. [art.js](art.js) draws the interface icons and standards. [weather.js](weather.js) layers animated sand over the field with a separate random seed.
- The generated background art is documented in [Dustfall Desert](assets/desert.md) and [Test Ground](assets/meadow.md). [Jersey 10](https://github.com/google/fonts/tree/main/ofl/jersey10) is included under the [SIL Open Font License](assets/OFL.txt).
