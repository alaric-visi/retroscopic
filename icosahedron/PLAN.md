# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.** Measured on an 8 GB M1 in a 1440×900 Retina window, in headless Chrome:

| | Before | After |
|---|---|---|
| Time per frame | 4.5 ms | 8.7 ms (60 fps allows 16.7) |
| Triangles per frame | about 180, plus lines and dots | 1.0 million, in 23 draw calls |
| 3D pixels | 5.2 million, no limit | 2.0 million at most, 4× anti-aliased |
| Graphics memory | not measured | 73 MB, the same in a 5K window |
| Downloads while running | six photos | none |

Time is a batch of frames drawn at full GPU speed, divided by the count. The "before" time
leaves out the page's CSS effects, which the new build no longer has. Memory counts what the
piece allocates, not the browser's own window buffers. At the lowest quality step a frame
takes 3.9 ms.

Not yet tested: Intel or Windows machines, Safari, Firefox.

## Where it started (8 GB M1, 1440×900 Retina window)

| | |
|---|---|
| Geometry | a 180-triangle black mirror ball, 270 hairlines, 92 square dots |
| Speed | 60 fps, 4.5 ms per frame, plus page-wide CSS effects |
| Pixels | 5.2 million 3D pixels; grows with the screen, with no limit |
| Reflections | six photos downloaded from threejs.org, so it needs the internet |
| Slow machines | no fallback |

## The idea

An icosahedron subdivided into a geodesic sphere, seen from so close that the near
lattice frames the far one. The plan is to build that sphere as a real machine: a
lattice of trusses around a glowing core, skinned in mosaic tiles that open like an
iris wherever the viewer looks in.

What must not change: the shape (92 nodes, 270 edges, 180 faces), camera path,
rotation, framing, black background, green phosphor with scanlines, flicker and dark
rounded edges, and the caption.

## Detail to add

1. **Lattice**: every line becomes a truss with rails, cross-bracing, clamps, bolts and
   a glowing wire carrying pulses. The 30 edges of the original icosahedron are heavier,
   so the solid in the title can be read inside the sphere.
2. **Nodes**: every dot becomes a turned hub with a lamp, a light groove and bolts.
3. **Mosaic skin**: each face splits into bevelled tiles of mixed sizes. They fold away
   on the side facing the viewer and close again on the far side.
4. **Glass**: the near faces keep the original mirror look as etched, reflective panes.
5. **Core**: a small icosahedron, the seed of the sphere, caging a star.
6. **Light**: the star throws the cage's moving shadow over the whole interior, with
   beams and lit dust between.
7. **Ripples**: a wave of light spreads from one node at a time, lifting the tiles.
8. **Reflections**: a palace courtyard drawn at start-up replaces the downloaded photos.
9. **Image**: bloom and the CRT look, in one final shader instead of CSS layers.

## Memory and speed budget

- Under 12 ms per frame on an 8 GB M1, and under 150 MB of graphics memory.
- 3D capped at 2 million pixels, so 4K and 5K screens do not multiply the cost.
- Two channels per pixel (signal and glow) rather than four.
- No shadow map: the cage's shadow is worked out from the icosahedron's symmetry.
- Repeated parts are instanced, so each shape is stored once.
- Sustained slow frames lower the resolution a notch; it recovers if they pass.

## Code structure

| File | Job |
|---|---|
| `main.ts` | Start-up and the frame loop |
| `geodesic.ts` | Corners, edges and faces of the subdivided icosahedron |
| `tiles.ts` | Splits the faces into mosaic tiles |
| `parts.ts` | Truss and hub meshes |
| `stage.ts` | Assembles and animates the scene |
| `courtyard.ts` | Draws the reflected surroundings once |
| `pipeline.ts` | The passes: beams → scene → bloom → present |
| `materials.ts`, `fullscreen.ts` | Small helpers for shaders and full-screen passes |
| `quality.ts` | Resolution cap and adaptive scaling |
| `shaders/` | One file per job, with shared code in `common.glsl`, `detail.glsl` and `lighting.glsl` |
