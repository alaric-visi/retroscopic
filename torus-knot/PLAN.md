# Graphics plan: far more detail, safe on 8 GB machines

**Status: built and measured.** Results are at the end.

## Where it started

An 8 GB M1, in a 1440×900 Retina window.

- Seven smooth shapes, lit only at their edges. The fractal that colours them comes out almost black.
- The knot, rings and solids pass through each other as they turn.
- Spin depends on the screen's refresh rate.
- The 3D picture grows with the window and has no fallback for slow machines.
- three.js is loaded for seven shapes, and a page filter turns the colours grey, then green.

## The idea

Make it a working instrument: a woven metal knot around a tube of light, turning inside its rings.
The light is the original's own fractal, turned up until it can be seen.

## What stays

The same knot, two rings, two spheres, octahedron and dodecahedron. Their spins, the camera's path, the slow
changes to the fractal, the black background, and the green scope with scanlines, flicker and a dark round edge.

## Detail to add

1. **Knot**: metal ribbons woven over and under, held by studded clasps, opening to show the light inside.
2. **Light**: the fractal drawn as glowing threads with real depth, with pulses that run round the knot.
3. **Inner ring**: a toothed ball race, with balls rolling round it. **Outer ring**: twisted cable with ferrules.
4. **Spheres**: shells of separate plates that lift in waves and let light out.
5. **Octahedron and dodecahedron**: cut glass, with light bent and bounced inside.
6. **Lighting**: real shadows, light from the knot falling on everything near it, and shafts through the haze.
7. **Image**: 4× smoothed edges, bloom, and a sharp scope at full display resolution.

## What pays for it

- Shapes are built once at start-up and stay on the graphics chip.
- The knot lights things per corner, not per pixel. Haze is drawn at a quarter size.
- Two numbers per pixel (light and warmth), since the scope only shows one green.
- Limits on pixels, and a fallback that lowers resolution if frames stay slow.

Budget: 60 frames a second (16.7 ms each) on an 8 GB M1, and under 100 MB of images and buffers.

## Code clean-up

| Problem in the original | Smell | Fix |
|---|---|---|
| three.js loaded for seven shapes | needless dependency | removed |
| Seven near-identical blocks that make a shape, a material and a spin | duplicate code | one list of pieces in `scene.ts` |
| One script does shapes, camera, animation and drawing | long method | split by job |
| Seven copies of 15 shader settings, set again on every frame | wasted work | one shared block, sent once a frame |
| Settings matched by name as strings | primitive obsession | typed functions of time |
| A page filter and four overlays do the colouring | wasted work | one `present` shader |

## Results

Same machine and window, in headless Chrome, on battery. "Work" is the time to draw one frame when frames are drawn back to back.

| | Original | Now |
|---|---|---|
| Frames a second | 60 | 60 |
| Work, middle value | 1.2 ms | 7.4 to 8.2 ms over a minute of the camera's path |
| Work, slowest batch | 1.3 ms | 10.3 ms |
| Frames over 20 ms | 0 of 179 | 0 of 580 |
| Triangles drawn a frame, shadows included | not measured | 1.36 million, in 31 draw calls |
| Script | 467 KB | 48 KB |
| Images and buffers held by the piece | not measured | 98 MB, not counting the browser's own copy of the canvas |

- The original's work leaves out its page filter and overlays, which the browser draws separately.
- A 2560×1440 Retina window needs no more memory than this one, because of the pixel limits.
- With slow frames simulated, the fallback cut the images from 73 MB to 28 MB. That did not help the simulated
  slowness, so it then went back to full detail, as intended.
- The page recovers from a simulated graphics reset by reloading.

## Changed on purpose

- Nothing passes through anything else any more. To allow that, the inner ring is wider and centred on the knot, the
  small solids all sit at one distance, and the bigger sphere is about a quarter smaller.
- The camera slowly draws back and closes in again. The original stayed close, where the knot is hard to make out.
- Drag to look around; scroll or pinch to zoom.
- The fractal's slow changes keep away from two extremes that leave it nearly empty.
- Everything turns at the same speed on every screen, and slower for people who ask their system for less motion.

## Not tested

Intel or Windows machines, Safari, Firefox, a real phone, a 120 Hz screen, and hours of running.
There are no automated tests.
