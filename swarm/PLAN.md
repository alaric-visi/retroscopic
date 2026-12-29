# Graphics plan: far more detail, safe on 8 GB machines

**Status: built and measured.** Results are at the end.

## Where it started

Measured on an 8 GB M1 in a 1440×900 Retina window, in headless Chrome, on mains power:

| | |
|---|---|
| Speed | 60 frames a second; 4.6 ms a frame when nothing holds it back |
| Shapes | 65,536 darts of 2 flat triangles each |
| Picture | drawn at 1440×900 with no smoothing, then stretched to 2880×1800, so edges are jagged |
| Light | four fixed lamps. Nothing in the swarm lights or shades anything else |
| Script | 587 KB: three.js and threejs-toys, for one shape and one bloom |

This piece is not slow. It has time to spare, and spends none of it on detail.

## The idea

It is called Swarm, and it glows green. Make it a swarm: every dart becomes a firefly.

## What stays

65,536 of them, the flow formula that moves them, their sizes, the four lamps, dragging to orbit and scrolling to zoom,
a click giving two new shades, the black background, and the green scope with its scanlines, flicker and dark round edge.

## Detail to add

1. **Fireflies**: ribbed wing cases, a neck shield, faceted eyes, feelers, six jointed legs, a banded body and a lantern.
2. **Wings**: veined, see-through, bending as they beat, with an oily sheen.
3. **Lanterns that light the swarm**: every lantern lights its neighbours, and clusters shade each other.
4. **Synchrony**: a firefly that sees a flash hurries its own, as real ones do, so waves of light cross the swarm.
5. **Air**: haze lit by the lanterns, with shafts of light and shadow from the lamp in the middle.
6. **Touch**: a click sends out a ring of alarm. Fireflies flash and scatter as it passes.
7. **Flight**: they bank into turns and bob, and move smoothly at any refresh rate.
8. **Image**: edges smoothed 4 times over, wide bloom, afterglow, and a sharp tube at full display resolution.

## What pays for it

- **Three models of one insect.** Only fireflies big enough to show it get the full model. Those a few pixels long get
  16 triangles, and those out of view get none.
- **Light is kept in a coarse 3D grid** (40 cells each way), not worked out between pairs of fireflies.
- **Per-firefly work is done once per firefly**, not once per corner.
- **Two numbers per pixel**, light and warmth, not four. The scope only ever shows shades of one green.
- **Pixel caps**: 1.5 million for the scene, 6 million for the display.
- **Fallback**: sustained slow frames lower the resolution and the number of detailed models, and it recovers.

## Memory and speed budget

- Raw WebGL2, with no libraries.
- A steady 60 frames a second (16.7 ms each) on an 8 GB M1, and under 100 MB of graphics memory for the piece's own images.

## Code clean-up

| Problem in the original | Smell | Fix |
|---|---|---|
| three.js and threejs-toys are loaded for one shape | needless dependency | removed |
| A hand-written type file for a library without types | incomplete library | removed with it |
| Colours come from a page filter that turns them grey, then green | wasted work | one `present` shader |
| 65,536 colours recalculated and sent again on each click | wasted work | two numbers, blended in the shader |
| Speed depends on the screen's refresh rate | hidden coupling | fixed steps of 1/60 s |
| Dragging to orbit also counts as a click | fault | only a tap counts |
| Canvas resolution has no upper limit, and no slow-machine fallback | unbounded work | capped, with `quality.ts` |

## Results

Same machine and window as above. "Work" is the time to draw one frame when frames are drawn back to back.

| | Original | Now |
|---|---|---|
| Frames a second | 60 | 60 |
| Work, whole swarm in view | 3.5 ms | 12.6 ms |
| Work, close / right inside | not measured | 12.2 ms / 9.1 ms |
| Frames over 20 ms, of 299 | 0 | 0 whole view, 0 close, 1 inside |
| Triangles in the closest model | 2 | 1,520 |
| Script | 587 KB | 52 KB |
| Images and buffers held by the piece | not measured | 70 MB, not counting the browser's own copy of the canvas |

- The extra detail costs about 3.5 times the work, and leaves about a quarter of each frame spare at 60 Hz.
- A 2560x1440 Retina window needs no more memory than this one, because of the pixel caps.
- With slow frames simulated, the fallback cut the images from 68 MB to 20 MB.
- The rewritten noise matches the original's to within a millionth.

## Changed on purpose

- Darts became fireflies, and their lanterns flash.
- The view turns slowly when left alone.
- A click sends out a ring of alarm as well as changing the shades, and the end of a drag no longer counts as a click.

## Not tested

Intel or Windows machines, Safari, Firefox, a real phone, a 120 Hz screen, a real graphics reset, and hours of running.
There are no automated tests.
