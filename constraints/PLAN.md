# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.** Measured on an 8 GB M1 in a 1440×900 Retina window, on battery:

| | Before | After |
|---|---|---|
| Pixels drawn | 1440×900, stretched 3× | 1789×1118 for the scene, 4× anti-aliased, shown at 2880×1800 |
| Shapes | flat strokes | about 750,000 triangles in 21 draw calls |
| Graphics time per frame | not measurable the same way | 8 to 9 ms, about half of what 60 fps allows |
| Graphics memory | not measured | 77 MB, the same in every larger window up to 5K |

The time is from bursts of frames drawn back to back, which is steadier than timing single
frames. Memory counts what the piece allocates, not the browser's own window buffers.

Not yet tested: Intel or Windows machines, Safari, Firefox.

## Where it started

| | |
|---|---|
| Resolution | a 1× canvas enlarged 3× by CSS, so every drawn pixel became a 6×6 block on a Retina screen |
| Shapes | flat 2D strokes. Twelve vortices sit in overlapping pairs and merge into a blur |
| Colour | drawn in blue and orange, then a six-step CSS filter turned all of it green |
| Page | four animated layers on top for scanlines, flicker and dark edges |
| Motion | tied to refresh rate, so twice as fast on a 120 Hz screen |
| Code | one 186-line file, with a 60-line drawing function, repeated blocks and unused settings |

## The idea

The drawing is already a machine: a core, twelve breathing rings, two golden spirals, and six
sites where an inward and an outward vortex turn against each other. Build that machine in 3D
and look straight down on it. The composition stays; the strokes become objects.

What must not change: the framing, every radius and angle, the golden-ratio spin speeds, the
green phosphor with a white-cyan core, afterglow, scanlines, flicker and dark rounded edges.

## Detail added

1. **Vortices with depth**: inward ones sink into a funnel, outward ones rise into a dome, so
   the overlapping pairs separate.
2. **Arms become blades**: curved, ribbed and lit, with fine barbs along both edges.
3. **One more level of nesting**: the original stopped at vortices within vortices. A third
   level adds 2,400 filaments.
4. **Rings and spirals become cables**: a core wire with two strands wound round it.
5. **Dials**: fine graduations beside each ring, with markers spaced by the golden angle.
6. **The core becomes a seed head**: florets in the golden-angle pattern of a sunflower.
7. **A field of needles** behind everything, turning to follow the flow like iron filings.
8. **Streams of sparks**, drawn into the inward vortices and thrown out by the outward ones.
9. **Light**: the core lights the machine around it, and pulses run along arms and cables.
10. **Image**: bloom, afterglow and the CRT look, all in one final shader.

## Three deliberate changes

- The view drifts by a few degrees, so the depth shows. The original was still.
- Everything scales with the window. Before, the vortices and rings kept a fixed size while
  the distance between them changed. At 900 pixels tall the two match.
- Speed no longer depends on the screen. It is set to the original's pace at 60 fps.

## Memory and speed budget

- Raw WebGL2, no new dependencies.
- Scene capped at 2 million pixels, so 4K and 5K screens do not multiply the cost.
- Buffers store two channels (signal and glow) rather than four.
- Repeated parts are instanced: one blade in memory, drawn many times. The graphics chip
  works out all motion, so nothing is rebuilt or uploaded per frame but one small block.
- Bloom starts from the half-size afterglow image, which skips its two costliest steps.
- Sustained slow frames lower the resolution a notch; it recovers if they pass.

## Code structure

| File | Job |
|---|---|
| `main.ts` | Start-up and the frame loop |
| `composition.ts` | The design in numbers: sizes, counts, speeds, what nests in what |
| `meshes.ts` | Blade, cable and ball meshes |
| `camera.ts` | The view and its slow drift |
| `gl.ts` | Context, shader programs, buffers |
| `renderer.ts` | The passes: scene → trail → bloom → present |
| `quality.ts` | Resolution cap and adaptive scaling |
| `shaders/` | One file per job, with shared code in `common`, `vortex`, `cable` and `solid` |
