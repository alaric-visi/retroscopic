# Graphics plan: far more detail, safe on 8 GB machines

**Status: built and measured. Nothing is committed.** Results are at the end.

## Where it started

Measured on an 8 GB M1 in a 1440×900 Retina window, in headless Chrome:

| | |
|---|---|
| Speed | 43 ms per frame, about 23 frames a second. 594 of 595 frames took over 20 ms |
| Cause | a shadow blur on nearly every stroke, then a six-step page filter and four animated page layers. The script itself takes 0.5 ms |
| Picture | drawn at 1440×900 and stretched to 2880×1800 |
| Shapes | flat strokes: four words, each a circle with 16 spokes and dots |
| Legibility | after the first phase the words pile up on one spot and merge into one green blur |

## The idea

The piece turns the words PSYCHO KILLER CHICKEN DINNER into 16-number vectors, and moves them through four phases:
vectorization, embedding space, clustering and transformation. The drawing is already a diagram of a machine. Build the
machine: each word becomes a turned metal instrument, standing in a real 3D space that each phase reshapes.

## What stays

The four words, their formulas, the 16 spokes whose length and size show each value, the pulsing and turning, the four
phases and their titles, the warped grid, the twelve axes, the clusters, the spiral, the ring echoes, the click burst,
and the green tube.

## Detail to add

1. **Instruments**: a bezel with a lit groove, a tilting outer ring, studs and a stepped hub.
2. **Spokes**: rods wound with springs that stretch as the values pulse, ending in glass bulbs.
3. **Chart**: a graduated dial behind each word, with its 16 values drawn as one closed shape.
4. **Links**: braided cables carrying packets of light, instead of dashed lines.
5. **Space**: one sheet that is flat, then sinks into wells, rises into contoured hills, and shears.
6. **Field**: about 2,600 compass needles instead of about 200 strokes.
7. **Points**: 14,000 neighbours that ring the words, scatter, gather into clusters and swirl.
8. **Echoes**: the original's smeared rings become a crisp tunnel running back in depth.
9. **Lettering**: raised letters, titles that decode, and live read-outs of every vector.
10. **Image**: bloom, afterglow and the tube, in one shader at full display resolution.

## Memory and speed budget

- Raw WebGL2, with no new dependencies.
- Under 12 ms for a typical frame on an 8 GB M1, and under 100 MB of graphics memory.
- The 3D scene is capped at 2 million pixels, so 4K and 5K screens do not multiply the cost.
- Two numbers per pixel (light and heat) rather than four.
- Each shape is stored once and drawn many times. The graphics chip works out nearly all motion.
- Sustained slow frames lower the resolution a notch, and it recovers if they pass.

## Code clean-up

| Problem in the original | Smell | Fix |
|---|---|---|
| `main.ts` does set-up, input, motion and drawing in 600 lines | large class, divergent change | one file per job |
| Each `draw…` function moves the words as well as drawing them | long method | motion in `show.ts`, drawing in `renderer.ts` |
| A `switch` on the phase, and `phase === 3` checks inside the classes | switch statements | a table of phases |
| Cosine similarity written out twice, glow set-up about 15 times | duplicate code | one function, one bloom pass |
| Unused `animationId`; morph values overwritten before use | dead code | deleted, or made to work |
| Colours chosen, turned grey by a page filter, then tinted green | wasted work | one `present` shader |

Faults in the original, all fixed:

- Words shook in the cluster phase, because their target was picked at random on every frame.
- The transformation never showed its morph: the values were overwritten before they were drawn.
- The yellow arrow for the sum of a vector was almost never long enough to be drawn.
- Everything ran at the speed of the screen, so it was faster on a faster machine.
- On a narrow window the four words overlapped from the start.

## Results

Same 8 GB M1, on battery, 1440×900 Retina window, headless Chrome:

| | Before | After |
|---|---|---|
| Typical frame | 42.9 ms (about 23 a second) | 16.7 ms (60 a second, the screen's limit) |
| Slowest 5% of frames | over 63.6 ms | over 17.6 ms |
| Frames over 20 ms | 594 of 595 | 0 of 1,195 |
| The same, clicking four times a second | not measured | 5 of 995, the worst 21.2 ms |
| Picture | 1440×900, stretched | 3D scene and lettering at up to 2 million pixels, smoothed at 4 samples each; tube effects at up to 6 million |
| Triangles | none, flat strokes | about 473,000, in 19 draw calls |

- **Speed budget met.** The graphics work takes about 7 to 9 ms of each frame in all four phases, against a limit of 12.
- **Memory budget met.** The piece asks for about 80 MB of graphics memory, against a limit of 100. That stays the same in
  a 2560×1440 Retina window. It leaves out the browser's own window buffers.
- **Fallback works.** With slow frames simulated, it steps down to about 15 MB and 4 to 5 ms a frame.
- **Download.** The script is 57 KB, or 21 KB compressed.

Deliberate changes from the original:

- Each phase lasts 6 seconds and blends into the next.
- The words spread out in a ring, or in depth, instead of piling up.
- The view tilts for each phase and drifts slowly.
- The vector read-outs are hidden in portrait windows, where there is no room for them.

Not tested: Intel or Windows machines, Safari, Firefox, or a real phone. There are no automated tests; the picture was
checked by eye in all four phases, and in portrait, landscape-phone and ultrawide windows.
