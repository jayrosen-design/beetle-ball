# Beetle Ball

[![A ball of dung rolls up fences, cows and the barn, then treasure and volcanoes underground, then giraffes, a painted sky and a theme park](docs/trailer.webp)](docs/trailer.mp4)

**[Watch the trailer](docs/trailer.mp4)** (60 seconds, with sound)

A 3D browser game for phones and computers. You are a green dung beetle, and your ball picks up everything smaller than itself. Start at 4 cm among seeds and petals, and finish almost 10 m wide.

Three levels, six minutes each:

1. **Petal Patch Farm**: roll up the garden, the animals, the orchard and finally the barn.
2. **Down the ant hole**: start at an ant hole and go down through the ant city, lost toys, a dinosaur dig, a buried temple and a cave of glowing mushrooms, to the volcanoes at the Earth's core.
3. **The Serengeti**: go home to where dung beetles come from. But something is odd about that sky.

## The Serengeti

[![A ball rolls up a savanna, tears down the painted sky and rolls through the theme park behind it](docs/safari-demo.webp)](docs/safari-demo.mp4)

**[Watch the Serengeti video](docs/safari-demo.mp4)** (40 seconds, with sound; it gives the surprise away)

The round starts at a pile of dung on the savanna. Then a park ticket lies in the grass, a rock turns out to be a loudspeaker, and the horizon turns out to be a wall. When the ball is big enough it rolls up the sky itself, and behind it lies Bug Gardens, a Florida theme park: this Serengeti was an exhibit all along. The park has a carousel, a coaster whose track you can take away, a big wheel and, on its hill, a giant beetle.

| | |
|---|---|
| ![A small ball on red earth in front of a cooking pot](docs/safari-dawn.jpg) | ![A ball of pots and termite mounds on the savanna; the horizon behind it is painted](docs/safari-wall.jpg) |
| ![Panels of painted sky tip over onto the ball, and a theme park shows behind them](docs/safari-sky.jpg) | ![A ball with two giraffes on it rolls after a third one, straight through the camp](docs/safari-herd.jpg) |
| ![A ball carries off the coaster station, rails and all](docs/safari-coaster.jpg) | ![A ball rolls through the fair, past the teacups](docs/safari-park.jpg) |

## Down the ant hole

[![A ball of crystals and mushrooms rolls through a glowing cave](docs/deep-demo.webp)](docs/deep-demo.mp4)

**[Watch the underground video](docs/deep-demo.mp4)** (40 seconds, with sound)

![Cutaway of the seven places from the doorstep to the Earth's core, with the lid that closes each one](docs/deep-map.jpg)

Each place is closed at the bottom by a lid that is also the next thing to roll up: a button, an old coin, a manhole cover, an ammonite, a golden sun disc and a diamond. When the ball is big enough to take the lid, it falls down a shaft into the next, larger place. The core is 118 m down.

| | |
|---|---|
| ![A ball with a walnut on it among glowing blue mushrooms and ants](docs/deep-ants.jpg) | ![A ball with a drum and a witch's hat on it among jam jars, tennis balls and teacups](docs/deep-lost.jpg) |
| ![A ball of boulders and a barrel in the dinosaur dig](docs/deep-dig.jpg) | ![A ball of columns and stone blocks among treasure chests in the buried temple](docs/deep-temple.jpg) |
| ![A ball of giant mushrooms and crystals in the glowing cave](docs/deep-glow.jpg) | ![The Earth's core lies beside a ball of crystals and dark rock, at the edge of the lava](docs/deep-core.jpg) |

## Petal Patch Farm

[![A ball of dung rolls up fences, cows, a farmhouse and finally the barn](docs/demo.webp)](docs/demo.mp4)

**[Watch the farm video](docs/demo.mp4)** (40 seconds, with sound)

| | |
|---|---|
| ![A 5 cm ball among dice, mushrooms and a radish](docs/start.jpg) | ![A ball with barrels on it rips through the picket fences](docs/fences.jpg) |
| ![Cows run from a ball of hay bales, crates and a giant toadstool](docs/cows.jpg) | ![A ball rolls through the corn field at dusk](docs/corn.jpg) |
| ![A ball full of maple trees comes for the farmhouse](docs/farmhouse.jpg) | ![The barn hangs on the ball, upside down](docs/barn.jpg) |

On a phone, one thumb does everything:

<p>
<img src="docs/phone-start.jpg" width="240" alt="Phone screen at the start of a round, with a 6 cm ball">
<img src="docs/phone-deep.jpg" width="240" alt="Phone screen in the glowing cave, 68 m down, with a ball of almost 7 m">
<img src="docs/phone-sky.jpg" width="240" alt="Phone screen at the painted sky, which is falling over">
</p>

<img src="docs/cover-small.jpg" width="240" alt="Album cover: the green beetle pushes a ball full of instruments, with the barn and a giraffe on top">

The music is 20 songs made for the game: each level has its own, and they change as the ball grows or goes deeper. [The soundtrack list](docs/soundtrack.md) says which song plays when.

The videos and pictures were taken in the game while a computer player rolled. Shots without the size and clock use a closer camera than the player gets.

## Play

```sh
npm install
npm start
```

Open the address it prints. The game is the `game/` folder: plain files with no build step, so any web server can host it.

| | Roll | Look around | Dash | Pause |
|---|---|---|---|---|
| Phone | Drag anywhere | Second finger | Yellow button | Pause button |
| Keyboard | Arrows or WASD | Q and E, or right mouse button | Space | Esc or P |
| Gamepad | Left stick | Right stick | Any face button | |

## What is where

- `game/js/main.js`: the round, the camera, scoring and saving
- `game/js/ball.js`, `field.js`, `beetle.js`: rolling, picking up, animals, the beetle
- `game/js/land.js`: hills, terraces, banks and water as heights
- `game/js/levels.js`: the three levels: names, goals, stars, ranks
- `game/js/level.js`: the farm's layout, the ways up and their size gates, and what changes from one run to the next
- `game/js/deep.js`, `descent.js`, `cave.js`: the underground: its shape, what lies where, and how rock, lava and light look
- `game/js/plains.js`, `safari.js`, `paintplains.js`, `moving.js`: the Serengeti: its shape, what lies where, its ground, and what moves by itself in the park (train, coaster cars, the falling sky)
- `game/js/placing.js`: how all levels put things down
- `game/js/catalog.js`: names, sizes and behaviour of the 567 kinds of thing (the farm uses 260, the underground 234, the Serengeti 234)
- `game/js/items.js`, `ground.js`, `paint.js`, `sky.js`, `suns.js`: drawing (`paint.js` paints the farm's paths, soils and meadows, `suns.js` the light over golden suns)
- `game/js/maps.js`, `air.js`, `mirror.js`, `lens.js`: the look: relief and roughness of surfaces, dust and sparks in the air, reflections in water, and what the lens adds (glow, sunbeams, motion blur, colour)
- `game/js/input.js`, `ui.js`: controls, screens
- `game/js/sound.js`, `music.js`: sound effects, made in code, and the player for the songs in `game/music/`
- `game/data/`: packed models and pictures, made by the tools below
- `tools/`: everything that makes or tests the game
- `docs/`: the videos and pictures on this page

## Tuning

- How fast the ball rolls: `topSpeed` in `game/js/ball.js`
- How much each thing adds: `GAIN`, `FIT` (how much more a right-sized thing counts than a small one) and `HEAVY` for big balls, in `game/js/ball.js`
- Size of one thing in the level: `need: [from, to]` in `game/js/level.js` and `descent.js` gives any model a size that suits a ball of that many metres, so one model can be small, large or giant
- Length of a round (6 minutes) and seconds for a golden sun: `ROUND` and `SUN` in `game/js/main.js` (`tools/bot.mjs` has its own `SUN`: change both)
- Sizes for the stars: `stars` in `game/js/levels.js`
- Size of the ball that opens each lid underground: `open` in `SHAFTS`, in `game/js/deep.js`
- Size of the ball that can take the painted sky, and of the one that can take the giant beetle: `OPENS` and `FINALE` in `game/js/safari.js`
- Music: `songs` in `game/js/levels.js` says from which size or place each song plays, and `tune` in `game/js/main.js` how loud (0.24 in play, 0.34 in menus). To swap a song, save the new one under the same name in `game/music/`
- Gates: a ball rolls up a ledge of about 0.38 times its own width, so a ledge of height h suits a sign of h / 0.38

Adding `?level=farm&seed=5&mood=0` to the address always gives the same farm, in the same light (moods 0 to 3). `?level=deep&seed=5&at=4` starts underground in the temple; the glowing cave is `at=5` and the core `at=6`. `?level=safari&seed=5&at=1` starts in the park.

## Tests

```sh
node tools/check.mjs 1-15              # farms 1 to 15: every kind is there, nothing is out of reach
node tools/climbs.mjs 4                # farm 4: every way up works from the size on its sign, not much before, and no spot holds a small ball
node tools/places.mjs                  # counts what lies at each place: enough things for the ball that arrives there, and for the next size up
node tools/bot.mjs 1,2,3 360 0.8       # plays whole rounds without a screen: seeds, seconds, skill 0 to 1 (add `"" pilot` for a simpler player, `"" stroller` for a careless one)
node tools/hold.mjs                    # holds one direction for 10 s from many places: speed each second, and what stops the ball
node tools/pens.mjs 4 2,4              # Serengeti 4: looks for pockets in the park that a ball of 2 or 4 m could not leave (add `in` for the savanna)
node tools/thumb.mjs                   # real touches in a browser: a still thumb keeps the ball at full speed
node tools/flow.mjs <folder>           # touch, keys, pause, results, collection; saves pictures
node tools/songs.mjs                   # goes through the moments of a level in a browser and listens: is it the right song?
node tools/play.mjs <folder> <name>    # plays in a browser and takes pictures
node tools/perf.mjs 390x844 1 4        # the page's own work per frame, slowed down 4 times
```

`LEVEL=deep` or `LEVEL=safari` in front of `check`, `climbs`, `bot`, `hold`, `flow`, `songs` or `perf` tests the underground or the Serengeti instead of the farm (`play` takes `level=deep` or `level=safari` in its query). For `bot`, `AT=1` to `AT=6` starts further down in the underground. For `climbs`, `SLOTS=1` to `SLOTS=6` looks for spots in one place underground that would hold a ball. `places` and `thumb` only know the farm.

`thumb`, `flow`, `songs`, `play` and `perf` need Playwright with Chromium, installed globally (`export NODE_PATH=$(npm root -g)`).

## Changing the models

```sh
node tools/pack.mjs tools/low          # packs every item into game/data
node tools/icons.mjs                   # draws the small pictures again
python3 tools/sculpt/beetle.py anim    # the beetle's movements -> tools/out/beetle.glb, then pack again
```

The props are in `tools/props/`, the beetle and farm animals in `tools/sculpt/` (Python with numpy, scipy, numba, trimesh, xatlas, pillow, scikit-image and fast_simplification). `tools/low/` holds light versions of the animals and plants, made with `dump.mjs`, `convert.py` and `flora.mjs`.

## Credits

69 of the 567 kinds (Florida animals and plants) come from [Floridamon](https://github.com/jayrosen-design/floridamon). [three.js](https://threejs.org) is under the MIT licence. The fonts Bagel Fat One and Nunito are under the SIL Open Font License. The licences are in `game/vendor/`.
