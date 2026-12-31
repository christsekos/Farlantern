<p align="center">
  <img src="docs/media/banner.jpg" width="100%" alt="Farlantern: relight the way to the next star. An explorer stands before a lit lantern at night, with a ringed giant planet and ribbons of light in the sky.">
</p>

<p align="center">
  <b>An original space exploration game that runs in your browser.</b><br>
  Fly from orbit to the ground with no loading screen, ride the creatures that live there,<br>
  and relight the lanterns that open the way to the next star.
</p>

<p align="center">
  <a href="#play-it">Play it</a> ·
  <a href="#seven-kinds-of-world">Worlds</a> ·
  <a href="#eighteen-creatures">Creatures</a> ·
  <a href="#the-dark-fights-back">Fights</a> ·
  <a href="#seven-wardens">Wardens</a> ·
  <a href="#controls">Controls</a> ·
  <a href="#how-its-made">How it's made</a>
</p>

<p align="center"><i>Built to burn remaining tokens. It got a little out of hand.</i></p>

---

## From orbit to the ground

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/dive.jpg">
  <img src="docs/media/dive.webp" width="100%" alt="The ship dives from space through the clouds and levels out over a green meadow, in one unbroken shot.">
</picture>

Pick a spot from space, point the ship at it and go. The planet never swaps out for a level: the coastline you saw from orbit is the one you land on. Step outside, look up, and the giant you flew past is hanging over the hills.

## Seven kinds of world

<img src="docs/media/worlds.jpg" width="100%" alt="Seven kinds of world: verdant, tidal, glacial, luminous, volcanic, arid and barren.">

Every star system grows from a seed, with its own planets, names, skies and wildlife. Everyone who visits the same star finds the same worlds.

## Eighteen creatures

<img src="docs/media/creatures.jpg" width="100%" alt="Twelve of the creatures: Pæonixum, Cloud mantle, Tide leviathan, Kilnwalker, Geet, Shard bearer, Bell drifter, Garden shellback, Veil strider, Silk pennon, Glass crawler and Tripod wader.">

They graze, hunt, sing, rest and keep an eye on you. Share some of your light with one and it becomes a friend. Eight species can be ridden, on land, in the air or at sea, and a smaller friend can come along in the ship to the next world.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/ride.jpg">
  <img src="docs/media/ride.webp" width="100%" alt="Riding a Pæonixum through a meadow, then flying on a Cloud mantle over a river delta at sunset.">
</picture>

## The dark fights back

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/fight.jpg">
  <img src="docs/media/fight.webp" width="100%" alt="The explorer burns away shades with a ring of light, then fights three wardens: a bell whose rings must be jumped, a crown that drops its blades, and an arch whose roots burst out of the meadow.">
</picture>

The lanterns didn't go out by themselves. The **Quell**, a living darkness, put them out and wants them to stay that way. There are no guns here. You fight with light that moves with your body: sweep it, gather it into a wave, or turn a blow back on whoever threw it.

Light is also your life, and your fuel. Relighting a lantern earns it, getting hit costs it, and a jump to another star takes 100.

Just here for the view? Set danger to Light, or turn it off.

## Seven wardens

<img src="docs/media/wardens.jpg" width="100%" alt="The seven wardens, one for each kind of world: an arch of roots, standing water, a hanging crown, a dark flower, a cracked bell, a split pane of glass and a ring of broken stones.">

The fifth lantern on every world is held by a **warden** the size of a building, and every kind of world has its own. Break one down and it changes shape, twice. Each also has an attack of its own:

| World | Its warden | Watch out |
|---|---|---|
| **Verdant** | A walking arch of thorned roots | Roots race at you through the ground |
| **Tidal** | Black water that has stood up | An arm of water falls, then drags sideways |
| **Glacial** | A crown of black glass, hanging in the air | Its blades drop one by one along a spiral |
| **Luminous** | A dark flower that drinks the light | A beam of dusk sweeps round it |
| **Volcanic** | A cracked bell with a cold spark for a clapper | It tolls, and you jump the rings that roll out |
| **Arid** | A huge split pane of black glass | It dives and hunts you under the sand |
| **Barren** | Broken stones circling an empty middle | They close in around you, and only the ring of warm light is safe |

## Lanterns and ribbons

<img src="docs/media/play.jpg" width="100%" alt="The game as you play it: the explorer looks up at coloured ribbons of light crossing the night sky, with the light meter and lantern count on screen.">

Every lantern has its own name and flame colour. Lit ones are joined by ribbons of light across the sky, and near a lantern each ribbon wears the colour of the one it leads to, so you can find your way by looking up. Light all five and the whole world wakes.

## Play it

There's nothing to install or build. Clone the repo, start any static web server in the `game` folder, and open it in a desktop browser with WebGL2:

```sh
git clone https://github.com/christsekos/Farlantern.git
cd Farlantern
python -m http.server 8000 --directory game
```

Then go to <http://localhost:8000>. A dedicated graphics card looks best, but the quality settings go low enough for a built-in chip.

## Controls

| On foot | | In the ship | |
|---|---|---|---|
| <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> | Walk | <kbd>Mouse</kbd> | Steer |
| <kbd>Shift</kbd> | Run | <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> | Speed up, slow down, slide |
| <kbd>Space</kbd> | Jump, hold to fly | <kbd>Space</kbd> <kbd>C</kbd> | Rise, sink |
| <kbd>E</kbd> | Hold to relight or share light | <kbd>Q</kbd> <kbd>E</kbd> | Roll |
| <kbd>F</kbd> | Board the ship, ride a friend | <kbd>Shift</kbd> | Boost |
| <kbd>Q</kbd> | Scan | <kbd>R</kbd> | Hold for the pulse drive |
| <kbd>Click</kbd> | Sweep light, hold for a wave | <kbd>Click</kbd> | Burst of light |
| <kbd>Right click</kbd> | Turn a blow back | <kbd>X</kbd> | Scan |
| <kbd>C</kbd> | Slip aside | <kbd>B</kbd> | Brake hard |
| <kbd>R</kbd> | Burst of light, leap | <kbd>F</kbd> | Land, step outside |

Anywhere: <kbd>M</kbd> star chart, <kbd>J</kbd> journal, <kbd>P</kbd> photo mode, <kbd>V</kbd> change the view, <kbd>H</kbd> hide the display.

## How it's made

The whole game is plain JavaScript and WebGL2. No ready-made engine, no libraries, no build step, and not a single image, model or sound file in the `game` folder: the terrain, the animals, the lanterns, the music and the sound effects are all made in code. The only thing it fetches from elsewhere is its two fonts.

- **Planets hundreds of kilometres across.** Terrain streams in from background workers, from a view of the whole globe down to the pebbles at your feet.
- **A renderer of its own.** Deferred shading, volumetric clouds, scattering skies, aurora, water, shadows and temporal anti-aliasing.
- **Creatures from scratch.** Soft shapes become meshes with skeletons, gaits and moods. One file per species.
- **A score that reacts.** The music follows where you are and how much trouble you're in.

| Look here | For |
|---|---|
| [`game/js`](game/js) | The game |
| [`tools`](tools) | Tests, and scripts that play the game and take pictures |
| [`docs/GAME.md`](docs/GAME.md) | How the game fits together |
| [`docs/CREATURES.md`](docs/CREATURES.md) | How to make a creature |
| [`PROJECT_MEMORY.md`](PROJECT_MEMORY.md) | Every decision, and the build log |

## Where it stands

Playable now, and still being worked on. The seven wardens are the newest addition.

<sub>Everything pictured here comes from the game itself. The scenes are staged, most of them with a free camera at top quality. The picture with the display on screen is the view you play in.</sub>
