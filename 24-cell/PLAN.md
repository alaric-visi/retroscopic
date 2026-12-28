# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.** Measured on an 8 GB M1 at 1440×900 Retina, old and new builds
alternated on battery with other apps open:

| | Before | After |
|---|---|---|
| Frame time | 39 ms | 12 ms (13 ms with 8 clicks active) |
| 3D pixels drawn | 604×378 | 1789×1118, 4× anti-aliased |
| Geometry | 96 plain tubes | about 525,000 triangles |
| Graphics buffers | 3.5 MB | 75 MB, capped at any window size |

Not yet tested: Intel or Windows machines, Safari, Firefox.

## Where it started (measured on an 8 GB M1, 1440×900 window)

| | |
|---|---|
| Pixels actually raymarched | 604×378, then stretched to fill the window |
| Frame time | 26–36 ms (under 40 fps) |
| Anti-aliasing | none |

Every pixel ran up to 26 ray steps, and every step near the structure re-projected
all 24 vertices and tested all 96 edges. Cost grew with *pixels × steps × edges*,
so there was no room for more detail. When a ray ran out of steps the strut was
simply missing, which is why pieces appeared to float.

## The idea

The 24-cell is 96 straight struts. Draw them as instanced meshes instead of
searching for them per pixel. Vertices are projected once per frame on the CPU,
and the GPU gets real geometry at native resolution with 4× MSAA.

What must not change: camera path, 4D rotation, breathing, pointer warp, click
shockwaves, wakefulness, phosphor trails, and the green CRT identity.

## Detail added

1. **Struts**: machined end collars, clamps, a centre coupling with a lit slit,
   an etched core, and three strands wound around it.
2. **Hubs**: a faceted joint with a gyroscope ring at each of the 24 vertices.
3. **Dual 24-cell**: the shape is self-dual, so a second, finer one sits exactly
   on the centres of its 24 octahedral cells, drawn as glowing filaments.
4. **Faces**: all 96 triangles as faint etched glass.
5. **Energy**: pulses that travel along struts, stronger as the piece wakes.
6. **Atmosphere**: drifting dust, a faint graticule, depth fog.
7. **Image**: multi-level bloom, softer phosphor trails, highlights that roll off
   to pale mint instead of clipping to flat green.

## Memory and speed budget

- Graphics buffers: about **75 MB** at most, whatever the window size.
- Scene resolution is capped at 2 million pixels, so 4K and 5K displays do not
  multiply the cost.
- The picture is a single-colour phosphor signal, so buffers store two channels
  (signal and glow) rather than four. That halves their size.
- Adaptive quality: sustained slow frames lower the scene resolution a notch, and
  it steps back up if the slowdown passes.
- Old buffers are freed on resize (they used to leak).

## Code structure

| File | Job |
|---|---|
| `main.ts` | Start-up and the frame loop |
| `gl.ts` | Context, shader programs, render targets |
| `camera.ts` | The slow orbit and its projection |
| `cell24.ts` | Generates the 24-cell, its dual and faces; 4D rotation |
| `meshes.ts` | Builds the detailed strut, hub and filament meshes |
| `interaction.ts` | Pointer spring, clicks, wakefulness |
| `quality.ts` | Resolution cap and adaptive scaling |
| `renderer.ts` | The passes: scene → trail → bloom → present |
| `shaders/` | One file per pass, with shared code in `frame.glsl` |
