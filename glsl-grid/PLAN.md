# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.**

## Where it started

Measured on an 8 GB M1 in a 1440×900 Retina window (2880×1800 pixels):

| | |
|---|---|
| Speed | 28 ms of graphics time per frame, so already too slow for 60 fps |
| Detail | plain tubes and plain balls; nothing more to see up close |
| Edges | no smoothing, so thin far-off pillars break into crawling dots |
| Light | no shadows, no contact shading, no glow, no reflections |
| Framing | the vanishing point sits in the bottom-left corner on Retina screens |
| Camera | flies through pillars, which fills the screen with flat green |
| Code | drawing, mouse, touch, zoom and animation all in one file; the whole of three.js to draw one rectangle |

## Result

Milliseconds of graphics time per frame on the same 8 GB M1 at 2880×1800, median of repeated runs:

| Moment | Before | After |
|---|---|---|
| 3 s | 24.3 | 12.3 |
| 8 s | 28.2 | 13.1 |
| 16 s | 24.4 | 12.4 |
| 30 s | 27.2 | 12.5 |
| 47 s | 33.3 | 12.1 |

60 fps allows 16.7 ms. The aim was under 12 ms, so this lands slightly over it. At the lowest quality step
a frame takes 6 to 7.5 ms.

## How it works

The original walked up to 80 steps through the lattice for every pixel, every frame, and threw the
result away. Three changes pay for the new detail:

1. **Draw the lattice as solid parts.** Struts, hubs, stays and balls are each modelled once and drawn
   many times. Parts out of view are skipped, and plainer models take over with distance.
2. **Keep a plain lattice formula for light only.** Shadows, contact shading and reflections feel
   their way through simple tubes and balls, which is cheap because the lattice repeats.
3. **Keep what was already worked out.** Each frame draws the lattice 1.6 times smaller, at a slightly
   different position, and adds it to a picture that is carried along with the camera. That also
   smooths every edge.

What did not change: the endless lattice of pillars with balls floating between them, the slow
breathing of their sizes, the turning light, the bright rims, the drift, drag, inertia and zoom, and
the green tube with white-cyan highlights.

### Tried and dropped

- **A coarse first pass that finds empty space to skip**: no measurable gain.
- **Walking through the detailed lattice**: about 18 ms a frame once it was drawn correctly.

## Detail added

1. **Pillars**: ribbed sleeves, collars, bolted flanges where cells meet, cables clamped alongside.
2. **Junctions**: machined hubs where three pillars cross.
3. **Balls**: grooved shells with a lit core showing through, inside slowly turning gyroscope rings.
4. **Stays**: hair-thin wires holding each ball to its hubs.
5. **Surface**: panel seams, plates of differing sheen, rows of small lit windows. Finer marks fade in
   as they come close, so they never shimmer far off.
6. **Light**: soft shadows, contact shading, reflections of the lattice in itself, light from the balls'
   cores falling on nearby struts, and pulses of energy running along the pillars.
7. **Air**: drifting dust that passes behind and in front of the structure.
8. **Glow and tube**: bloom, and the CRT look done in the final shader at full display resolution.

## Memory and speed

- Raw WebGL2, no libraries. The built page is 39 KB of script.
- About 53 MB of graphics memory for the picture buffers at the size cap. This is worked out by hand,
  not measured. The cap (2 million scene pixels, 6 million display pixels) stops 4K and 5K screens
  from multiplying it.
- Sustained slow frames lower the resolution a notch; it recovers if they pass.

## Files

| File | Job |
|---|---|
| `main.ts` | start-up, frame loop, notices, recovery when the graphics chip resets |
| `camera.ts` | drift, drag, inertia, zoom |
| `quality.ts` | choosing the resolution (same file as in `galaxy`) |
| `meshes.ts` | the shapes of the parts |
| `visible.ts` | which parts are in view, and how detailed each should be |
| `renderer.ts`, `gl.ts` | the drawing passes, and the WebGL2 helpers under them |
| `constants.ts` | numbers shared by TypeScript and the shaders |
| `shaders/solid.*`, `surface`, `lattice`, `common` | placing the parts, their materials and light |
| `shaders/resolve`, `copy`, `dust.*`, `bloom`, `present` | building up the picture, air, glow, green tube |

## Not tested

Only Chrome on the M1 was tested. Safari, Firefox, Windows and Intel graphics were not.

## Code clean-up

| Problem in the original | What was done |
|---|---|
| three.js is used only to draw one rectangle | delete it |
| Colours are worked out in full, then a page filter turns them grey and tints them green | work out brightness only; tint once, in the last pass |
| `smin`, `sdSphere` and `sdCapsule` are never called; `fov`, `maxSteps`, `maxDist`, `hitEps`, `cellSize` never change | delete them, or make them constants |
| The "walls" formula collapses to stray specks | delete it |
| Mouse and touch dragging are the same code twice, and two handlers fight over pinching | one set of pointer events |
| Speeds depend on the screen's refresh rate | work from elapsed time |
| The view jumps when it is grabbed, and again when let go | keep the drift where it was |
| Page size and pixel size are mixed up, which puts the view off-centre | one size, in pixels |
| Four page layers blend over the canvas every frame | delete; the shader does it |
