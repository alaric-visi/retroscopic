# Graphics plan: far more detail, safe on 8 GB machines

**Status: built and measured.** Nothing has been committed.

## Result

The same 8 GB M1 and window for both, one straight after the other, on mains power, with other programs using about half
the graphics chip:

| | Before | After |
|---|---|---|
| Typical time per frame | 39.4 ms | 13.1 ms (60 fps allows 16.7) |
| Live playback | not measured on mains power; about 28 fps on battery | 60 fps; 13 of 300 frames took over 20 ms |
| Lowest quality step | none | 23 MB; only slightly faster, about 13 ms against 15 in the same test |
| Graphics memory for images (added up from their sizes) | none, beyond the window's own | 58 MB, and capped on larger screens |
| Script | 4 KB of source | 39 KB (15 KB compressed) |

Time per frame moved with whatever else was running: later runs of the finished piece gave 13 to 15 ms.

Checked: portrait, ultrawide, very narrow and 5K windows, resizing, pressing, the notice shown without WebGL2, and that the
same moments give identical pixels in every run.

Not tested: Intel or Windows machines, Safari, Firefox, a real phone, or hours of running. There are no automated tests.

### Changes from the original

- The view is tilted, and drifts slowly. The original looked straight down.
- The pointer now does something.
- Dark areas are wet floor with reflections, not plain black.
- After 30 minutes the flow runs backwards for 30 minutes, so that the numbers never grow too large to be exact.
- On a machine too slow for 60 fps, veins and bubbles slow down before the folds do.

## Where it started

Measured on an 8 GB M1 in a 1440×900 Retina window, in headless Chrome, on battery:

| | |
|---|---|
| Time per frame | 37 ms (60 fps allows 16.7), so about 28 frames a second |
| Work | 20 layers of noise for each of 5.2 million pixels, growing with the screen, with no limit |
| Picture | flat green smoke: no surface, no light, nothing wet |

The original is already too slow for this machine. More detail has to come with less work.

## The idea

The formula makes good folds, but it only ever colours them in. Treat it as the *thickness* of a real layer of slime,
seen at an angle under a lamp: wet on top, clear inside, and alive.

## What stays

The original formula and its pace, the four greens and where each one falls, the scale of the folds, and the dark corners.

## Detail to add

1. **Relief**: the folds stand up, hide what is behind them and shade each other.
2. **Wet skin**: a window-shaped lamp and a strip light slide over every curve.
3. **Clear gel**: the surface bends what is inside it. Thick slime is deep green, and thin slime lets light through.
4. **Living veins**: 160,000 simulated slime mould cells spin a network through the folds, with lights running along it.
5. **Froth**: bubbles that swell, slide into the creases, jostle, and pop, leaving a ripple.
6. **Inside**: trapped bubbles and fine grains that travel and stretch with the slime.
7. **Touch**: the pointer presses a dent that oozes back, and the veins grow towards it.
8. **Image**: bloom, tone mapping and fine grain.

## What pays for it

- **The formula runs on a map, not on the screen.** 800,000 points instead of 5.2 million pixels, and the costly
  three quarters of it for one point in nine. That is about a nineteenth of the noise.
- **Fixed-size simulations**, which cost the same on every screen.
- **Pixel caps**: 1.7 million for the scene, 6 million for the display.
- **Grains and trapped bubbles are worked out per pixel**, so they take no memory.
- **Fallback**: sustained slow frames lower the resolution, the map and the number of cells. All three recover.

## Memory and speed budget

- Raw WebGL2, with no new dependencies.
- Under 14 ms a frame on an 8 GB M1, and under 100 MB of graphics memory.

## Code clean-up

| Problem in the original | Smell | Fix |
|---|---|---|
| `main.ts` does set-up, compiling, geometry, sizing and drawing at the top level | divergent change | one file per job |
| A vertex buffer of six points to cover the screen | needless data | three points made up in the shader |
| A failed link is logged, then drawn with anyway | swallowed error | it throws, and the page shows a notice |
| `glow` is worked out for every pixel and never used | dead code | deleted |
| Canvas resolution has no upper limit | unbounded work | capped |
| A lost graphics context leaves a dead canvas | missing recovery | the page reloads |
