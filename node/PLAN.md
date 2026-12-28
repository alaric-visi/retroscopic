# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.** Measured on an 8 GB M1 in a 1440×900 Retina window, in headless Chrome:

| | Before | After |
|---|---|---|
| Time per frame, middle value over a turn | 2.2 ms | 10.2 ms (60 fps allows 16.7) |
| Time per frame, slowest view | 2.7 ms | 12.5 ms |
| Drawn per frame | 95,000 triangles, 6,000 lines | 640,000 to 690,000 triangles; up to 1.5 million close up |
| Draw calls | 443 | 28 to 30 |
| 3D pixels | 5.2 million, no limit | 2.0 million at most, 4× anti-aliased |
| Graphics memory | under 1 MB, plus the window's own buffers | 66 MB, plus the window's own buffers |

Time is a batch of frames drawn at full speed, divided by the count. The "before" time leaves
out the page's CSS effects, which the new build no longer has. Memory is what the piece asks
for, and stays at 66 MB in a 5K window. At the lowest quality step a frame takes about 5 ms and
memory falls to 22 MB. Start-up work takes about 0.3 seconds.

Not yet tested: Intel or Windows machines, Safari, Firefox, a real touch screen.

## Where it started (8 GB M1, 1440×900 Retina window)

| | |
|---|---|
| Shapes | 448 plain balls about 3 pixels wide, 650 one-pixel lines, 260 square dots |
| Speed | 2.2 ms per frame, plus page-wide CSS effects; 443 draw calls |
| Pixels | 5.2 million 3D pixels; grows with the screen, up to twice the window size each way |
| Slow machines | no fallback |
| Code | one 473-line file |

Faults found on the way:

- The balls turned but the lines did not, so links drifted away from the nodes they join.
- Links were meant to join near neighbours, but the 46-unit limit is shorter than the usual gap.
  Most fell back to "the next node in the list", which drew long horizontal scratches.
- Every shell had a node at each pole, which stacked them into a vertical line.
- Spin was per frame, so twice as fast on a 120 Hz screen.
- On touch screens, letting go after a drag also counted as a tap.

## The idea

The original comments call it a "dense organic brain-like volume". Build that: every node becomes
a nerve cell, every link an axon that grows, carries signals and withdraws.

What must not change: 448 nodes in seven shells, 650 links that live 2.5 to 7.5 seconds, 260
pulses, the orbit camera, tapping to rewire, the black background, and the green phosphor
with scanlines, flicker and dark rounded edges.

## Deliberate changes

- Links now join near neighbours, with about one in eight reaching right across. The long
  horizontal scratches are gone.
- Cells are much bigger than the old dots, or their detail could not be seen.
- Tapping a cell withdraws its links and new ones grow, instead of swapping them at once.
- Everything turns together, at the camera's old idle speed, whatever the screen's refresh rate.
- People who ask their system for less motion get a slower version.

## Detail added

1. **Cells**: a lumpy body with a glowing nucleus, drawn out towards its branches.
2. **Dendrites**: about 50 tapering branches per cell, with fine spines up close.
3. **Axons**: curved tubes in a segmented sheath, ending in a swelling at the next cell.
4. **Growth**: links grow out and withdraw along their length instead of fading.
5. **Signals**: a pulse bulges the axon as it travels. When it arrives the cell fires, a
   wave of light runs out along its branches, and the signal carries on down another link.
6. **Outer mesh**: the faint globe becomes a web of fine curved fibres.
7. **Motes**: the 2,400 square stars become 12,000 soft drifting specks.
8. **Glow in the tissue**: a firing cell lights the space around it.
9. **Image**: bloom and the CRT look, in one final shader instead of CSS layers.

## Memory and speed budget

- Under 12 ms for a typical frame on an 8 GB M1, and under 150 MB of graphics memory.
- 3D pixels are capped, so 4K and 5K screens do not multiply the cost.
- Each shape is stored once and drawn many times (instancing).
- Three levels of detail, chosen by size on screen. Anything out of view is skipped.
- Only two small tables (about 40 KB) go to the graphics card per frame.
- Two channels per pixel (signal and glow) rather than four.
- Sustained slow frames lower the resolution and detail a notch; it recovers if they pass.

## Code structure

| File | Job |
|---|---|
| `main.ts` | Start-up and the frame loop |
| `network.ts` | The cells, links and pulses, and how they change |
| `neuron.ts` | The cell mesh at three levels of detail |
| `stage.ts` | Assembles the scene and picks what to draw at which detail |
| `shapes.ts` | The simpler meshes: axon tube, outer mesh, motes, glow |
| `orbit.ts` | Drag, zoom, idle turn, and telling a tap from a drag |
| `pipeline.ts` | The passes: scene → haze → bloom → present |
| `materials.ts`, `fullscreen.ts`, `random.ts` | Small helpers |
| `quality.ts` | Resolution cap and adaptive scaling |
| `shaders/` | One file per job, with shared code in `common`, `cell`, `axon` and `lighting` |
