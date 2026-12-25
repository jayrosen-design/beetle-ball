# Beetle Ball

A 3D browser game for phones and computers. You are a green dung beetle, and your ball picks up everything smaller than itself. Start at 4 cm among seeds and petals, and finish with the barn.

Level 1, Petal Patch Farm, is playable. Level 2, a theme park, is only an idea until Level 1 has been tested.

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
- `game/js/level.js`: the farm's layout, and what changes from one run to the next
- `game/js/catalog.js`: names, sizes and behaviour of the 224 kinds of thing
- `game/js/items.js`, `ground.js`, `sky.js`: drawing
- `game/js/input.js`, `ui.js`, `sound.js`: controls, screens, sound (all sound is made in code)
- `game/data/`: packed models and pictures, made by the tools below
- `tools/`: everything that makes or tests the game

## Tuning

- How fast the ball rolls: `topSpeed` in `game/js/ball.js`
- How much each thing adds: `GAIN` in `game/js/ball.js`
- Length of a round and sizes for the stars: `ROUND` and `STARS` in `game/js/main.js`

Adding `?seed=5&mood=0` to the address always gives the same farm, in the same light (moods 0 to 3).

## Tests

```sh
node tools/check.mjs                   # 60 farms: every kind is there, nothing is out of reach
node tools/bot.mjs 1,2,3 300 0.5       # plays whole rounds without a screen: seeds, seconds, skill 0 to 1
node tools/flow.mjs <folder>           # touch, keys, pause, results, collection; saves pictures
node tools/play.mjs <folder> <name>    # plays in a browser and takes pictures
node tools/perf.mjs 390x844 1 4        # the page's own work per frame, slowed down 4 times
```

The last three need Playwright with Chromium, installed globally (`export NODE_PATH=$(npm root -g)`).

## Changing the models

```sh
node tools/pack.mjs tools/low          # packs every item into game/data
node tools/icons.mjs                   # draws the small pictures again
python3 tools/sculpt/beetle.py anim    # the beetle's movements -> tools/out/beetle.glb, then pack again
```

The props are in `tools/props/`, the beetle and farm animals in `tools/sculpt/` (Python with numpy, scipy, numba, trimesh, xatlas, pillow, scikit-image and fast_simplification). `tools/low/` holds light versions of the animals and plants, made with `dump.mjs`, `convert.py` and `flora.mjs`.

## Credits

69 of the 224 kinds (Florida animals and plants) come from [Floridamon](https://github.com/jayrosen-design/floridamon). [three.js](https://threejs.org) is under the MIT licence. The fonts Bagel Fat One and Nunito are under the SIL Open Font License. The licences are in `game/vendor/`.
