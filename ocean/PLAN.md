# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.** Measured on an 8 GB M1 in a 1440×900 Retina window, in headless Chrome:

| | Before | After |
|---|---|---|
| Time per frame | 64 ms, about 15 fps | 11 ms (60 fps allows 16.7) |
| Lowest quality step | none | 6 ms, 24 MB |
| Live playback | not measured | 60 fps; none of 600 frames took over 20 ms |
| Sea surface | found by search, eight steps a pixel | 252,000 triangles, 4× anti-aliased |
| Scene pixels | 5.2 million, no limit | 2 million at most, whatever the screen |
| Graphics memory | almost none | 86 MB, the same in a 5K window (12 ms a frame there) |
| Script | three.js plus the piece | 35 KB, no libraries |

Each time is the median of repeated frames, waiting for the graphics chip after every one. Memory counts
what the piece allocates, not the browser's own window buffers. Also checked: ultrawide and phone-shaped
windows, reduced motion, and the picture after ten hours of running.

Not tested: Intel or Windows machines, Safari, Firefox, a real phone.

## Where it started (8 GB M1, 1440×900 Retina window)

| | |
|---|---|
| Speed | 64 ms per frame, about 15 fps |
| Pixels | 5.2 million, each walking a ray through the sea formula; grows with the screen |
| Slow machines | no fallback |
| Detail | one wave formula, one grid, an empty sky |

Faults found on the way:

- **Contour lines never drew.** They were passed through the grid function with a constant 0 on the other
  axis, which counts as "on a line" everywhere. The result was a flat green fill.
- **The camera flew backwards**, and its sway was worked out for every pixel but never used.
- **Ragged wave edges**: eight steps are too few to find a crest reliably.
- **The horizon was a hard cut**, with a crawling band of noise below it.
- **Scanlines were one pixel tall**, so on a Retina screen they only dimmed the picture.

## The idea

Stop searching for the sea in every pixel. Work the waves out once per frame in small fixed-size tables,
lay them over a real mesh, and spend the time saved on detail.

What must not change: the original swell formula, the glowing 4-unit grid and its pulse, eye height and speed,
the glows on the horizon, the sweeping beam, torn rows, flicker, grain and the green phosphor.

## Detail added

1. **Waves**: thousands of separate wind waves, from 61 units long to a fiftieth of one, riding on the original swell.
2. **Water**: reflects the sky, more so at a glancing angle, with light glowing through thin crests.
3. **Moon path**: glints from the real slope of every ripple. Ripples too small to see blur it correctly.
4. **Foam and spray**: lace where the water is squeezed together, thinning out over a few seconds, and drops
   thrown up from it.
5. **Grid**: a sharp thread with a glow, light spreading through the water below it, knots where wires cross,
   finer ticks close up, and sparks that run along the wires.
6. **Contour lines**: working at last.
7. **Sky**: a mottled moon, drifting clouds lit from behind, aurora and twinkling stars, all reflected but the stars.
8. **Tube**: bloom, and scanlines that look the same on every screen.

## Memory and speed budget

- Under 12 ms for a typical frame on an 8 GB M1, and under 150 MB of graphics memory.
- Scene pixels are capped, so 4K and 5K screens do not multiply the cost.
- Sustained slow frames lower the resolution and the mesh a notch; it recovers if they pass.

## What pays for it

- **Waves in tables.** Three 256×256 tables are worked out once per frame by a Fourier transform. Every
  pixel then just looks them up.
- **A mesh, not a search.** Its ribbons widen with distance, so triangles stay a few pixels wide.
  It is made up on the graphics chip and takes no memory.
- **One sky, used twice.** The view and the reflections share a picture, a quarter of it redrawn each frame.
- **Brightness and heat only**, two numbers a pixel instead of four; the last pass turns them green.

## Deliberate changes

- The camera flies forwards, and sways gently.
- The horizon sits a little higher, and lines fade into haze before it.
- The swell uses the same formula with different random numbers, so individual waves are not in the same places.
- The original's third to fifth layers of small waves are replaced by the tables.
- People who ask their system for less motion get a slower piece.

## Code clean-up

| Problem in the original | What was done |
|---|---|
| three.js used only to draw one rectangle | deleted |
| `map` and `map_detailed`: the same function twice | one `swell` |
| One long shader doing sea, sky and screen effects | one file per job |
| Camera angles worked out for every pixel, then ignored | `camera.ts`, once per frame, and used |
| Three timers and three listeners to catch window changes | the size is checked each frame |
| Canvas styled from script | `style.css` |

## Files

| File | Job |
|---|---|
| `main.ts` | start-up, frame loop, notices, recovery when the graphics chip resets |
| `camera.ts` | where we are and which way we look, from the time alone |
| `waves.ts` | the wave tables |
| `renderer.ts` | the order of the drawing passes |
| `quality.ts` | choosing the resolution and amount of detail (same file as in `liquid-crystal`) |
| `draw.ts`, `gl.ts` | the few ways of drawing, and the WebGL2 helpers under them |
| `shaders/spectrum`, `evolve`, `fourier`, `ripple` | the four steps of making waves |
| `shaders/sea`, `sky`, `heavens`, `spray` | what is seen |
| `shaders/bloom`, `present` | glow, and the green tube |
