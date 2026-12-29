# The trailer

<img alt="The amber drone lifts off a floor painted in orange and gold strokes, a bridge and a city behind it at dusk" src="../assets/img/trailer.jpg" width="100%">

Two minutes and four seconds, 3840 x 2160, 60 frames a second. It runs the page's own show frame by frame and draws into it: the geese, the whale and its splash, the seed head, the launch floor, pieces of the city and the harbour. The drones and their light come from the page's own engine. Only two things are changed in them: the drones that are not part of the name burn lower while it stands, and a ring of lamps lights up on the film's cue at the end.

## Watch it

```bash
node trailer/serve.mjs
```

Open http://127.0.0.1:8391/trailer/ in Chrome. Arrow keys step one frame. `?w=3840` draws at full size.

## Files

| File | What is in it |
|---|---|
| `cut.js` | timing, camera, and what is drawn when |
| `film.js` | runs it frame by frame |
| `site.js` | drives the show's engine from `site/js` |
| `expose.js` | loads a module of the show with one line added, to read its anatomy |
| `brand.js` | the opening and the end card |
| `opening.js` | flower, moon and name |
| `machine.js`, `floor.js`, `shore.js` | the one drone, the painted floor, the ground beside it |
| `geese.js`, `whale.js`, `splash.js`, `clock.js` | the geese, the whale, its splash, the seed head |
| `city.js`, `water.js` | the shore, the harbour and its boats |
| `flown.js` | the show's second at every moment, so that a jump lands where playback would. After a change to `pace`, `linger` or `LEAVE` in `cut.js`, run `flown.mjs` again |
| `export.mjs` | renders the MP4 |

## Render it

`export.mjs` needs Chrome, ffmpeg, playwright-core and a recording of the music that is not in this repository. Its first lines say how to call it.

## Licence

The code is under the MIT License of this repository. The `brand` folder is not: see [its notice](brand/LICENSE.txt).
