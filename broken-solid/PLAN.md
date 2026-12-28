# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.** Measured on an 8 GB M1 in a 1440×900 Retina window, old and new
builds alternated on battery:

| | Before | After |
|---|---|---|
| Time per frame | 4.4 ms | 9.5 ms typical, 12 ms at worst 5% (60 fps allows 16.7) |
| 3D pixels drawn | 1.3 million | 2.0 million, 4× anti-aliased |
| Canvas | 1440×900, stretched | 2880×1800, native |
| Graphics memory | not measured | about 120 MB, the same in a larger window |

The "before" time leaves out the page's CSS effects, which the new build no longer has.
Memory counts what the piece allocates, not the browser's own window buffers.

Not yet tested: Intel or Windows machines, Safari, Firefox.

## Where it started (8 GB M1, 1440×900 Retina window)

| | |
|---|---|
| Geometry | 20 flat triangles plus hairline wires |
| Pixels drawn | 1440×900, stretched over a 2880×1800 screen |
| Where the time went | mostly a six-step CSS filter and four animated page layers, not the 3D |
| Motion | tied to refresh rate, so twice as fast on a 120 Hz screen |

## The idea

The shape is a truncated tetrahedron that is wrong twice over: 2 of its 12 corners are
out of place, and most faces join corners that should not meet. Those mistakes *are*
the piece, so the corners and faces stay exactly as they were.
The plan is to make it look physically broken: each flat face becomes an armoured
plate that has shattered, with light leaking through the cracks.

What must not change: the corner and face tables, one-sided faces (so you still see
into it), camera framing, rotation speed, black background, green phosphor with cyan
highlights, scanlines, flicker and dark rounded edges.

## Detail added

1. **Shattered plates**: every face is cut into bevelled shards that lift and settle
   as stress waves pass through.
2. **Plating**: panels, vents, rivets, circuits and lamps with real depth. Baked once
   into textures at start-up, so it costs almost nothing per frame.
3. **Cracks**: a hot membrane under each plate shows through the gaps.
4. **Girders**: the white wires become trusses with a lit core.
5. **Joints**: a ringed hub on each of the 12 corners.
6. **The ghost**: a small intact truncated tetrahedron glows at the centre, the shape
   this one should have been.
7. **Debris and dust** drifting around the break.
8. **Light**: cast shadows, reflections, and light from the ghost.
9. **Image**: bloom, phosphor trails and the CRT look, all in one final shader.

## Memory and speed budget

- Scene capped at 2 million pixels, so 4K and 5K screens do not multiply the cost.
- Buffers store two channels (signal and glow) rather than four.
- Fixed sizes for the plating textures and shadow map.
- Sustained slow frames lower the resolution a notch; it recovers if they pass.

## Code structure

| File | Job |
|---|---|
| `main.ts` | Start-up and the frame loop |
| `solid.ts` | The 12 corners, the 20 broken faces, and the edges derived from them |
| `shards.ts` | Shatters the faces |
| `parts.ts` | Girder, hub, filament and debris meshes |
| `stage.ts` | Assembles and animates the scene |
| `pipeline.ts` | The passes: shadow → scene → trail → bloom → present |
| `plating.ts` | Bakes the surface textures |
| `quality.ts` | Resolution cap and adaptive scaling |
| `shaders/` | One file per job, with shared code in `common.glsl` and `lighting.glsl` |
