# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.** Measured on an 8 GB M1 in a 1440×900 Retina window, on battery, new and
old builds alternated over a full turn of the butterfly:

| | Before | After |
|---|---|---|
| Time per frame | 16.7 ms average, 22.8 ms at worst 5% | 8.5 to 11.2 ms average, 10.9 to 13.7 ms at worst 5% |
| Triangles | not counted | about 400,000 |
| Graphics memory | not measured | about 107 MB, and the scene part does not grow with the window |

Both times force the graphics chip to finish every frame, so they run a little higher than in
normal use. The "before" time leaves out its CSS filter. Memory counts what the piece
allocates, not the browser's own window buffers.

Not yet tested: Intel or Windows machines, Safari, Firefox.

## Where it started (8 GB M1, 1440×900 Retina window)

| | |
|---|---|
| Wings | flat single-colour shapes. The amber fields, veins and spots were modelled, but buried under the dark base sheet |
| Lights | four lights that did nothing, because every material ignored light |
| Background | about 20,000 rectangles repainted every frame (6.8 ms of CPU), completely hidden behind the 3D canvas |
| Colour | a six-step CSS filter over the full Retina canvas, plus four page layers |
| Motion | tied to refresh rate, so twice as fast on a 120 Hz screen |

## The idea

The wing spots were meant to be small ovals. A scale on the wrong axis stretched each one
into a two-unit blade, and those blades are what make this an abstraction and not just a
butterfly. They stay, at the same places, angles and sizes.
The plan is to make the blades feathers, and to bring the buried wing to the surface.

What must not change: wing outlines and pose, blade positions and sizes, the beaded body,
camera framing, turning speed, black background, green phosphor with pale cyan highlights,
scanlines, flicker and dark rounded edges.

## Detail added

1. **Blades become quills**: a shaft with hundreds of separate barbs, light running along them.
2. **Wing scales**: overlapping rows of tiny scales that glint one by one as the wing turns.
3. **Wing pattern**: the buried amber field, veins, spots and eyespot, plus fine cell walls.
   The forewing's field was drawn beside its outline, so it stays there as a second panel.
4. **Veins** as real raised cords, with pulses of light.
5. **Fringe and fur**: hairs along the wing edges, thorax and head.
6. **Body**: ridged plates, faceted compound eyes, segmented antennae, coiled proboscis.
7. **Air**: loose scales shed from the wings, and dust.
8. **Light**: the original's three lights, now working, with light passing through the wings.
9. **Image**: bloom, phosphor trails and the CRT look, all in one final shader.

## Memory and speed budget

- Scene capped at 2 million pixels, so 4K and 5K screens do not multiply the cost.
- Buffers store two channels (signal and glow) rather than four.
- Wing art is baked once at start-up; the scales are one small repeating tile.
- Repeated parts are instanced: one feather in memory, drawn many times.
- Sustained slow frames lower the resolution a notch; it recovers if they pass.

## Two deliberate changes

- The wings breathe by two or three degrees. The original held them still.
- Veins stop at the edge of the wing. Several were drawn running off it, unseen until now.

## Code structure

| File | Job |
|---|---|
| `main.ts` | Start-up and the frame loop |
| `wings.ts` | The two wing designs, as plain tables |
| `wing-shape.ts` | Turns those tables into curves and arched surfaces |
| `parts.ts` | Membrane, vein, feather, hair and flake meshes |
| `body.ts` | Head, thorax, abdomen, antennae and fur |
| `bake.ts` | Paints the wing and scale textures at start-up |
| `stage.ts` | Assembles and animates the scene |
| `pipeline.ts` | The passes: scene → trail → bloom → present |
| `quality.ts` | Resolution cap and adaptive scaling |
| `shaders/` | One file per job, with shared code in `common.glsl` and `lighting.glsl` |
