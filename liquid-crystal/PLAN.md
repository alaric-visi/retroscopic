# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.** Measured on an 8 GB M1 in a 1440×900 Retina window, in headless Chrome:

| | Before | After |
|---|---|---|
| Time per frame | 28 ms, too slow for 60 fps | 10 ms (60 fps allows 16.7) |
| Lowest quality step | none | 4 ms |
| Scene pixels | 5.2 million, no limit | 2 million at most, whatever the screen |
| Graphics memory | not measured | 49 MB, the same in a 5K window |
| Script | three.js plus the piece | 32 KB, no libraries |

Each time is the median of repeated frames, waiting for the graphics chip after every one. The "before"
time leaves out the page's CSS effects, which the new build no longer has. Memory counts what the piece
allocates, not the browser's own window buffers.

Not tested: Intel or Windows machines, Safari, Firefox.

## The idea

The original walks 40 steps through a folded 3D crystal and adds up a depth for every pixel. That
depth is full of terraces, cells and cliffs, but it only ever tinted a flat green, so none of it showed.

Real liquid crystals have the same problem and a known answer. They are clear until you look at them
through crossed polarisers, when every change in thickness becomes a bright or dark fringe. So: keep
the original formula, treat its depth as the thickness of a crystal, and look at it under a
polarising microscope.

What did not change: the fold and its constants, the six slow drifts, looking straight at the crystal,
the vertical seam and the mirror line across the picture, green phosphor, scanlines, flicker and dark
rounded edges.

## Detail added

1. **Fringes**: engraved lines of equal thickness. Lines split in two where the crystal is flat and
   merge where it is steep, so they stay evenly fine everywhere.
2. **Terraces**: lit by a slowly circling lamp, with shadows below the cliffs, a sheen along the grooves
   like a record's, fine slanted sheets across them, and sparks running along a few.
3. **Faults**: light leaking out where the crystal jumps.
4. **Liquid**: the smooth cells hold a live simulation of rod-shaped molecules that line up with their
   neighbours and stir themselves. It forms the dark brushes and bright point defects of the real thing.
5. **Fingerprints**: fine stripes that grow along the molecules, with loops and forks.
6. **Molecules**: 26,000 tiny lit rods carried by the liquid.
7. **Droplets**: 44 floating lenses that bend the picture behind them and show the dark cross and rings
   of real liquid-crystal droplets.
8. **Glow and tube**: bloom, and the CRT look done in one final shader at display resolution.

## What pays for it

- **One pixel in four.** The 40-step formula is the main cost. It now also works out its exact slope,
  so one result can be extended to its neighbours. That took the crystal from 13 ms to about 3.
- **Pictures build up over time.** Each frame samples a slightly different point in every pixel and adds
  it to the last picture, which smooths the edges for the price of one sample.
- **Fixed-size simulation.** It costs the same on any screen.
- **Pixel caps**: 2 million for the scene, 6 million for the display.
- **Fallback.** Sustained slow frames lower the resolution and the number of rods; both recover.

## Three deliberate changes

- The window drifts slowly and is wider than the original, so more of the crystal comes into view.
- The framing no longer depends on the screen. The original showed a different part of the crystal on
  Retina and ordinary displays.
- People who ask their system for less motion get a slower piece.

## Code clean-up

| Problem in the original | What was done |
|---|---|
| three.js is used only to draw one rectangle | deleted |
| Colours worked out in full, then a page filter turns them grey and tints them green | brightness only; tinted once, in the last pass |
| A brightness and a step size worked out again on each of 40 steps, though they never change | worked out once |
| 14 settings that never change, sent as variables; `minFold` never used; loop limits of 200 and 40 for loops of 40 and 3 | constants, or deleted |
| Rotation by 0.00000001 radians a second | deleted |
| Six drifts found by text key, with starting values that are overwritten at once | one typed table |
| Page size and pixel size mixed up | one size, in pixels |
| Four page layers blend over the canvas every frame | deleted; the shader does it |

## Files

| File | Job |
|---|---|
| `main.ts` | start-up, frame loop, notices, recovery when the graphics chip resets |
| `crystal.ts` | the slow drifts of the crystal and of the window we see it through |
| `liquid.ts` | the simulation |
| `quality.ts` | choosing the resolution and amount of detail (same file as in `hypersphere`) |
| `renderer.ts` | the order of the drawing passes |
| `draw.ts`, `gl.ts` | the few ways of drawing, and the WebGL2 helpers under them |
| `shaders/crystal`, `surface`, `resolve` | the original formula, its lighting, and building it up over time |
| `shaders/molecules`, `fingerprint` | the two steps of the simulation |
| `shaders/rod`, `droplet` | things that float on top |
| `shaders/bloom`, `present` | glow, and the green tube |
