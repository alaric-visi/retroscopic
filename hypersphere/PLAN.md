# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.** Measured on an 8 GB M1 in a 1440×900 Retina window (2880×1800 pixels), on mains power:

| | Before | After |
|---|---|---|
| Frame rate | 60 fps | 60 fps (none of 1,800 frames slower than 21.2 ms) |
| Script time per frame | 3 to 5 ms | 0.2 ms |
| Full cost of a frame, drawn flat out | not measured | 9 to 12 ms, of the 16.7 ms allowed |
| Lines | 1,800, with corners | 9,000, smooth |
| Geometry | flat lines and dots | about 1.4 million triangles |
| Solid things | none | 32 jointed rails and 1,800 beads that hide what is behind them |
| Graphics memory | not measured | about 75 MB of picture buffers, and no more on larger windows |

The memory figure is worked out by hand. At the lowest automatic quality step a frame takes about 4.5 ms,
which is the reserve for weaker machines.

Not tested: Safari, Firefox, Windows, Intel graphics, real phones, and the reduced-motion setting.

## Where it started

- **Trails** were smeared into the canvas. They showed corners, got longer or shorter with the frame rate,
  and left a stain that never quite faded.
- **The core** added up past white and became a flat blob.
- **Depth**: nothing was ever in front of anything else.
- **Colour** was worked out in full, then a page filter turned it grey and tinted it green.

## The idea

**The turning depends only on the time.** So where any point was a moment ago can be worked out
exactly, and a trail does not have to be remembered. It is drawn as a smooth ribbon through the
point's past positions, all of it on the graphics chip, from one small table of past rotations.

That removes nearly all the script work and frees the time for real detail.

What did not change: the six-way 4D turning, the zoom that breathes, the pointer tilt, the white-hot core,
the comets, the chords, and the green tube with its scanlines. Points land within a thousandth of a
pixel of where the original formulas put them.

## Detail added

1. **Strands**: every line is now a bundle of five that spreads apart as it nears the eye. Close up, each
   one is three threads wound together.
2. **The hypersphere itself**: three nested tori of linked rings (the Hopf fibration), which is the shape
   the points really live on. They are jointed, cable-wrapped rails with lit collars.
3. **Membranes**: faint etched skins on those tori, brightest where they turn edge-on.
4. **Beads**: a small grooved bead with a lit band at the head of every main line.
5. **Chords**: follow the curve of the hypersphere, with pulses running along them.
6. **Dust**: 26,000 motes strung along finer rings.
7. **Sky**: 2,600 stars of many sizes.
8. **Light**: full brightness range, glow, and a core that stays white-hot but shows its filaments.
9. **Tube**: scanlines, vignette and flicker done once, in the last shader, at display resolution.

## Deliberate changes

- The scatter of points is the same on every visit. It used to be random each time.
- Chords are curved. They used to be straight.
- The tilt glides after the pointer. It used to jump.
- People who ask their system for less motion get a much slower piece. They used to get fewer lines
  at full speed.

## Memory and speed

- Raw WebGL2, no new dependencies.
- The scene is capped at 2 million pixels, so 4K and 5K screens do not multiply the cost.
- Shapes are made up in the shaders from vertex numbers, so there are no large models in memory.
- Sustained slow frames lower the resolution and the number of fine strands and motes; both recover.

## Code clean-up

| Problem in the original | What was done |
|---|---|
| One 250-line file doing everything | split by job, as in the sibling pieces |
| 12 sines and cosines worked out again for every point | one table of rotations per frame |
| New arrays made for every point, every frame | none; one table is reused |
| Colours worked out, then thrown away by a page filter | brightness worked out once, at start-up |
| Four page layers and a filter blended over the canvas every frame | deleted; the last shader does it |
| Frame-step value calculated but never used | deleted |
| Trail length depended on the screen's refresh rate | set in seconds |

## Files

| File | Job |
|---|---|
| `main.ts` | start-up, frame loop, notices, recovery when the graphics chip resets |
| `hypersphere.ts` | the points, chords and rings |
| `motion.ts` | the 4D turning, the zoom and the pointer tilt |
| `quality.ts` | choosing the resolution and amount of detail |
| `renderer.ts`, `gl.ts` | the drawing passes, and the WebGL2 helpers under them |
| `constants.ts` | numbers shared by TypeScript and the shaders |
| `shaders/common`, `ribbon`, `detail` | shared 4D projection, ribbons, and surface marks and light |
| `shaders/strand`, `chord`, `rail`, `skin`, `bead`, `mote`, `star` | one per layer |
| `shaders/bloom`, `present` | glow, and the green tube |
