# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.** Measured on an 8 GB M1 in a 1440×900 Retina window, in headless Chrome:

| | Before | After |
|---|---|---|
| Time per frame, middle value over a full turn | 3.9 ms | 11.6 ms (60 fps allows 16.7) |
| Time per frame, slowest view | 4.3 ms | 12.2 to 13.5 ms |
| Processor time per frame | 2.8 ms | about 0.7 ms |
| Drawn per frame | 15,000 lines and 15,000 dots | about 590,000 triangles, in 20 draw calls |
| 3D pixels | 5.2 million, no limit | 2.0 million at most, 4× anti-aliased |
| Graphics memory | 1 MB, plus the window's own buffers | 62 MB, plus the window's own buffers |

Time is a batch of frames drawn at full GPU speed, divided by the count. The "before" time
leaves out the page's CSS effects, which the new build no longer has. At the lowest quality
step a frame takes 5.9 ms and memory falls to 12 MB. Start-up work takes about 0.3 seconds.

Not yet tested: Intel or Windows machines, Safari, Firefox.

## Where it started (8 GB M1, 1440×900 Retina window)

| | |
|---|---|
| Geometry | 15,000 one-pixel lines and 15,000 square dots |
| Speed | 3.9 ms per frame, 2.8 of it on the CPU, plus page-wide CSS effects |
| Pixels | 5.2 million 3D pixels; grows with the screen, with no limit |
| Slow machines | no fallback |
| Bug | line colours were mixed towards white from their own last value, so the wave of light burned out of the lines soon after loading |

## The idea

5,000 tiny triangles drift in a cube while waves of light pass through them. The plan is
to build every triangle as a real object, a lantern of metal and glass, and to let the
waves light the space between them.

What must not change: 5,000 triangles in an 800-unit cube, the camera, the rotation, the
wave formulas, the black background, and the green phosphor with scanlines, flicker and
dark rounded edges.

## Detail to add

1. **Frames**: every edge becomes a bevelled rail with a glowing wire set in a groove.
2. **Lamps**: every dot becomes a turned lantern with caps, a collar and a lit globe.
3. **Inner rings**: smaller triangles float inside each frame and lift apart as a wave
   of light passes.
4. **Glass**: each triangle is glazed with an etched, reflective pane lit by its lamps.
5. **Large shards**: about one in fourteen is at least twice the size, and a few are six times, so the
   fine work can be read.
6. **Threads**: fine wires join neighbouring shards and carry pulses.
7. **Chips**: tiny tumbling splinters that glint in the wave.
8. **Haze**: a soft fog that shows the waves crossing the cube.
9. **Image**: bloom and the CRT look, in one final shader instead of CSS layers.

## Memory and speed budget

- Under 12 ms for a typical frame on an 8 GB M1, and under 150 MB of graphics memory.
- 3D pixels are capped, so 4K and 5K screens do not multiply the cost.
- All wave maths moves from the CPU to the graphics card.
- Each shape is stored once and drawn many times (instancing).
- Each shard's lamp brightness is worked out once per frame, in a 200×25 pixel pass.
- Three levels of detail, chosen by size on screen. Shards out of view are skipped.
- Two channels per pixel (signal and glow) rather than four.
- Sustained slow frames lower the resolution and detail a notch; it recovers if they pass.

## Code structure

| File | Job |
|---|---|
| `main.ts` | Start-up and the frame loop |
| `shards.ts` | Scatters the triangles, finds neighbours, packs them for the graphics card |
| `lantern.ts` | The lantern mesh at three levels of detail |
| `stage.ts` | Assembles the scene, animates it, picks what to draw at which detail |
| `pipeline.ts` | The passes: lamps → haze → scene → bloom → present |
| `materials.ts`, `fullscreen.ts` | Small helpers for shaders and full-screen passes |
| `quality.ts` | Resolution cap and adaptive scaling |
| `shaders/` | One file per job, with shared code in `common.glsl`, `shard.glsl`, `shard.vert.glsl` and `lighting.glsl` |
