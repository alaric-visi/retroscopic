# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.** Measured on an 8 GB M1 in a 1440×900 Retina window, in headless Chrome, with other programs running:

| | Before | After |
|---|---|---|
| Time per frame | 6 ms | 13 ms (60 fps allows 16.7) |
| Lowest quality step | none | 7 ms, 44 MB |
| Live playback | 60 fps | 60 fps; none of 600 frames took over 20 ms |
| Sea surface | one flat rectangle, shaded to look wavy | 136,000 triangles, 4× anti-aliased |
| Scene pixels | 5.2 million, no limit | 2 million at most, whatever the screen |
| Graphics memory | about 170 MB (estimate), growing with the window | 106 MB, the same in a 5K window (14 ms a frame there) |
| Script | 512 KB | 43 KB, no libraries |

Each time is the median of repeated frames, waiting for the graphics chip after every one. The aim was 12 ms, so
13 is a slight miss. "After" memory counts what the piece allocates, not the browser's own window buffers. "Before" is
worked out from the size of its anti-aliased window, which the browser allocates and does not report.

Also checked: phone-shaped windows, resizing, dragging, looking straight down, reduced motion, a browser without
WebGL2, and the picture after ten hours of running.

Not tested: Intel or Windows machines, Safari, Firefox, a real phone.

## Where it started

Speed was never the problem. There was little to look at: eight sine waves shading a flat rectangle, a two-colour
sky, and a white blob for a sun. Faults found on the way:

- **The foam was upside down.** It was meant for crests, but the test was strongest on *level* water, so it
  laid an even white wash over the whole sea and hid the waves.
- **The waves had no height**, so nothing ever rose or overlapped.
- **The far water sparkled with noise**: waves smaller than a pixel were still drawn at full strength.
- **The first view cut off the sun**, and the "drag to orbit" hint was drawn underneath the dark vignette.

## What stays

The low sun straight ahead, the eight original swells with their sizes and speeds, dragging to look around,
the green tube with its creeping scanlines and flicker, and the dark round mask.

## Detail added

1. **Waves**: thousands of wind waves, from 200 metres to 6 centimetres, on top of the original eight. They move a
   real mesh, so crests stand up and hide what is behind them.
2. **Sun path**: glints from the slope of each ripple; ripples too small to see blur it instead of sparkling.
3. **Light through crests**, between the eye and the sun.
4. **Foam** where water is squeezed together, thinning into lace, and old foam in streaks along the wind.
5. **Spindrift** torn off breaking crests, glowing against the sun.
6. **Clouds** with real depth, lit from the side by the low sun, in the view and in the reflections. High wisps above.
7. **The sun**: a mottled disc with spots and a shivering lower edge, cloud across it, and shafts of light.
   **Stars** on the far side of the sky.
8. **Gusts**: patches of ruffled water that travel with the wind. **Sea mist** towards the horizon.
9. **Tube**: bloom, and the original overlay moved into one shader.

## What pays for it

- **Waves in tables**, worked out once a frame by a Fourier transform, then only looked up.
- **A mesh made on the graphics chip**, spread evenly over the screen rather than over the sea. No stored points.
- **One sky, used twice.** It is painted into a picture, 1/64 of it each frame. View and reflections share it.
- **Noise made once.** A 128³ block, baked at start-up, replaced noise worked out for every pixel. The first working
  version took 21 ms a frame; this, a thinner sky slice and a coarser mesh brought it to 13.
- **Brightness and heat only**, two numbers a pixel instead of four; the last pass turns them green.
- **A quality ladder.** Sustained slow frames lower the resolution, mesh and spray a notch; it recovers if they pass.

## Deliberate changes

- The camera starts lower, so that the whole sun is in view, and sways a little when left alone.
- Letting go of a drag coasts to a stop. The hint is readable now, and fades after the first drag.
- The swells are bent slightly, so their crests are not ruler-straight all the way to the horizon.
- People who ask their system for less motion get a slower piece.

## Code clean-up

| Problem in the original | Smell | Fix |
|---|---|---|
| three.js used to draw one rectangle and one ball | oversized dependency | deleted; small WebGL2 helpers, as in `ocean` |
| Two lights that lit nothing, an unused `vUv`, see-through water with nothing under it | dead code | deleted |
| The same drag code twice, for mouse and for touch | duplicate code | one set of pointer events |
| `main.ts` doing camera, sky, water, input and window size | divergent change | one file per job |
| Wave height added up three times a pixel to find a slope | duplicate work | exact slope, once |
| Wave sizes and speeds as loose numbers in sums | magic numbers | one table of swells |
| Four stacked page layers and a page filter for the green look | shotgun surgery | one `present` shader |

`gl.ts`, `draw.ts`, `quality.ts`, `waves.ts` and the wave-table shaders began as copies from `ocean`, as each piece
in this collection stands alone. Two faults in them were found here and are now fixed in both pieces:

- `evolve.frag.glsl`: the wind waves ran *against* the wind.
- `draw.ts`: drops of spray could cut holes in the drops behind them.
