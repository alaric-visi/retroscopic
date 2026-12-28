# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.**

## Result

Same machine and window as "Where it started", on the finished code:

| | Before | After |
|---|---|---|
| Time per frame, left alone | 14 to 18 ms | 12 to 15.5 ms |
| Time per frame, during and after a burst of clicks | not measured | 12 to 16 ms |
| Live playback, frames over 20 ms | 227 of 600 | 0 of 600 |
| The same with a click every second | 209 of 600 | 12 of 600 |
| Picture drawn at | 864×540 | builds up to 1789×1118 |
| Levels of folding | 4 | 6 |
| Script | 15 KB | 43 KB (17 KB zipped) |

Frame times are at full detail. Live playback may drop to a lower step of the quality ladder. The lowest step takes
6.5 ms a frame.

Textures take about 50 MB of graphics memory in that window. The pixel caps keep it there on 4K and 5K screens. This is
worked out from their sizes, not measured, and leaves out the browser's own canvas buffers (about 20 MB each).

**Not tested:** Intel or Windows machines, Safari, Firefox, or a real phone.

## Where it started

Measured on an 8 GB M1 in a 1440×900 Retina window, in headless Chrome, waiting for the graphics chip after every frame:

| | |
|---|---|
| Time per frame | 14 to 18 ms (60 fps allows 16.7) |
| Live playback | 227 of 600 frames took over 20 ms |
| Picture | drawn at 864×540 and stretched to 2880×1800 |
| Detail | the lattice is there, but a very wide blend melts it into one smooth block |
| Light | everything is close to full brightness, so shape is hard to read |
| Stars | smeared into dashes, because they are cut from a grid that ignores perspective |

So the piece was both too plain and too slow.

## What stays

The folded lattice of octahedra and rings with its own sizes and speeds, the block with its crossed chambers, the
drifting camera, the small bodies in orbit, the bulge under the pointer, the ripples from a click, the way the piece
wakes up as it is played with, and the green tube.

## What pays for the detail

1. **The shape is worked out once per frame into a block of distances** (a 3D texture). Rays cross empty space, and light
   finds its way, by looking distances up. The full formula is only used for the last few steps to a surface.
2. **Everything that only changes with time is worked out once, in TypeScript**, not at every step of every pixel.
3. **Each frame draws fewer pixels, at slightly different positions**, and adds them to a picture carried along with the camera.
4. **Brightness and heat only**, two numbers a pixel; the last pass turns them green.
5. **A quality ladder and pixel caps**, as in the other pieces.

## Detail added

1. **Lattice**: six levels of folding instead of four, no longer melted together.
2. **Block**: walls pierced by carved rose windows and cut back around the lattice, so light escapes through the gaps.
   The petals open as the piece wakes.
3. **Engraving**: the fine ornament that the original had switched off for speed.
4. **Heart**: a light in the middle that beats harder and brighter as the piece wakes.
5. **Light**: soft shadows, contact shading, reflections, light shafts, thin bright veins instead of blobs.
6. **Orbiting bodies**: ringed and engraved, three as the spacing in the code intended, each trailing sparks.
7. **Air and sky**: spores, round stars, faint nebula.
8. **Tube**: bloom and the original overlay, in one shader at full display resolution.

## Code clean-up

| Problem in the original | Smell | Fix |
|---|---|---|
| `main.ts` does set-up, input, memory of the visitor and drawing | divergent change | one file per job |
| Mouse and touch code written four times | duplicate code | one set of pointer events |
| `hash11`, `hash33`, `sdSphere`, `foldAbs`, `ang`, `matId` and others never used | dead code | deleted |
| `deScene` only calls `deLattice` | middle man | deleted |
| Five arrays and counters that describe one click | data clump | one list of ripples |
| Loose numbers in sums | magic numbers | named |
| Colours worked out, turned grey by a page filter, then tinted green, under four page layers | shotgun surgery | one `present` shader |

Faults fixed on the way:

- Clicks and drawing used two different clocks, so ripples started late.
- Clicks landed on a fixed plane in the world, so once the camera had moved they missed the place clicked.
- Several speeds depended on the refresh rate of the screen.
- A tap on a touch screen could count twice.
- If a shader failed, the page stayed black without a word.
