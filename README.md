# Beetle Ball

[![A ball of dung rolls up fences, cows, a farmhouse and finally the barn](docs/demo.webp)](docs/demo.mp4)

**[Watch the demo video](docs/demo.mp4)** (40 seconds, with sound)

A 3D browser game for phones and computers. You are a green dung beetle, and your ball picks up everything smaller than itself. Start at 4 cm among seeds and petals, and finish with the barn.

Level 1, Petal Patch Farm, is playable. Level 2, a theme park, is only an idea until Level 1 has been tested.

## Screenshots

| | |
|---|---|
| ![A 5 cm ball among clover, dice and cherries](docs/start.jpg) | ![A ball with barrels on it rips through the picket fences](docs/fences.jpg) |
| ![A cow runs from a ball of garden beds, fences and a scarecrow](docs/cows.jpg) | ![A ball full of planks and garden beds rolls through the corn field](docs/corn.jpg) |
| ![A ball with silos on it takes the farmhouse](docs/farmhouse.jpg) | ![The barn swings up on the ball](docs/barn.jpg) |

On a phone, one thumb does everything:

<p>
<img src="docs/phone-start.jpg" width="240" alt="Phone screen at the start of a round, with a 5 cm ball">
<img src="docs/phone-corn.jpg" width="240" alt="Phone screen in the corn field, with a 2 m ball">
<img src="docs/phone-barn.jpg" width="240" alt="Phone screen with the barn on a ball almost 10 m wide">
</p>

The video and pictures were taken in the game while a computer player rolled. Shots without the size and clock use a closer camera than the player gets.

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
- `game/js/level.js`: the farm's layout, the ways up and their size gates, and what changes from one run to the next
- `game/js/catalog.js`: names, sizes and behaviour of the 260 kinds of thing
- `game/js/items.js`, `ground.js`, `paint.js`, `sky.js`, `suns.js`: drawing (`paint.js` paints the ground's paths, soils and meadows, `suns.js` the light over golden suns)
- `game/js/input.js`, `ui.js`, `sound.js`: controls, screens, sound (all sound is made in code)
- `game/data/`: packed models and pictures, made by the tools below
- `tools/`: everything that makes or tests the game
- `docs/`: the video and pictures on this page

## Tuning

- How fast the ball rolls: `topSpeed` in `game/js/ball.js`
- How much each thing adds: `GAIN`, `FIT` (how much more a right-sized thing counts than a small one) and `HEAVY` for big balls, in `game/js/ball.js`
- Size of one thing in the level: `need: [from, to]` in `game/js/level.js` gives any model a size that suits a ball of that many metres, so one model can be small, large or giant
- Length of a round (6 minutes), seconds for a golden sun and sizes for the stars: `ROUND`, `SUN` and `STARS` in `game/js/main.js` (`tools/bot.mjs` has its own `SUN`: change both)
- Gates: a ball rolls up a ledge of about 0.38 times its own width, so a ledge of height h suits a sign of h / 0.38

Adding `?seed=5&mood=0` to the address always gives the same farm, in the same light (moods 0 to 3).

## Tests

```sh
node tools/check.mjs 1-15              # farms 1 to 15: every kind is there, nothing is out of reach
node tools/climbs.mjs 4                # farm 4: every way up works from the size on its sign, not much before, and no spot holds a small ball
node tools/places.mjs                  # counts what lies at each place: enough things for the ball that arrives there, and for the next size up
node tools/bot.mjs 1,2,3 360 0.8       # plays whole rounds without a screen: seeds, seconds, skill 0 to 1 (add `"" pilot` for a simpler player, `"" stroller` for a careless one)
node tools/hold.mjs                    # holds one direction for 10 s from many places: speed each second, and what stops the ball
node tools/thumb.mjs                   # real touches in a browser: a still thumb keeps the ball at full speed
node tools/flow.mjs <folder>           # touch, keys, pause, results, collection; saves pictures
node tools/play.mjs <folder> <name>    # plays in a browser and takes pictures
node tools/perf.mjs 390x844 1 4        # the page's own work per frame, slowed down 4 times
```

`thumb`, `flow`, `play` and `perf` need Playwright with Chromium, installed globally (`export NODE_PATH=$(npm root -g)`).

## Changing the models

```sh
node tools/pack.mjs tools/low          # packs every item into game/data
node tools/icons.mjs                   # draws the small pictures again
python3 tools/sculpt/beetle.py anim    # the beetle's movements -> tools/out/beetle.glb, then pack again
```

The props are in `tools/props/`, the beetle and farm animals in `tools/sculpt/` (Python with numpy, scipy, numba, trimesh, xatlas, pillow, scikit-image and fast_simplification). `tools/low/` holds light versions of the animals and plants, made with `dump.mjs`, `convert.py` and `flora.mjs`.

## Credits

69 of the 260 kinds (Florida animals and plants) come from [Floridamon](https://github.com/jayrosen-design/floridamon). [three.js](https://threejs.org) is under the MIT licence. The fonts Bagel Fat One and Nunito are under the SIL Open Font License. The licences are in `game/vendor/`.
