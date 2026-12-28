# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.** Measured on an 8 GB M1 in a 1440×900 Retina window, on mains power:

| | Before | After |
|---|---|---|
| Frame rate | 30 fps | 60 fps (slowest of 240 frames: 17.9 ms) |
| Graphics time per frame | 32 ms | 10.6 ms |
| Pixels drawn | 1440×900, stretched 2× | 1789×1118 for the scene, shown at 2880×1800 |
| Stars | one flat layer | about 80,000, most of them placed inside the gas |
| Graphics memory | not measured | about 51 MB, and no more on larger windows |
| Start-up work | none | about 60 ms, once |

Graphics time is from bursts of frames drawn back to back. Memory counts what the piece
allocates, not the browser's own window buffers. At the lowest automatic quality step a frame
takes 3.3 ms, which is the reserve for weaker machines.

Not yet tested: Intel or Windows machines, Safari, Firefox.

## Where it started

| | |
|---|---|
| Resolution | 1440×900, stretched 2× to fill a Retina screen |
| Speed | 32 ms of graphics time per frame, so already stuck at 30 fps |
| Sharpening it directly | 124 ms per frame at full Retina: 8 fps |
| Colour | rounded to 14 levels, which turns soft gas into visible bands and blotches |
| Light | no glow, no depth cues, one flat layer of similar stars stuck to the screen |
| Reach | rays stopped just short of the centre, so the core and the far half were never drawn |
| Code | one shader doing everything, a storage class nobody reads, three unused inputs |

Every frame walked up to 120 steps through the fractal for every pixel, then threw the result away.

## The idea

**The galaxy never changes shape. Only the camera moves.** So a frame does not need to be
drawn from nothing: work out a quarter of the pixels, with fewer steps, at slightly
different positions each time, and add them to a picture that is carried from frame to frame
and turned to follow the camera. Within a fraction of a second every pixel has been sampled
many times over. That is sharper than the original and costs much less.

The same fact allows a second saving. At start-up the galaxy is mapped once into a small 3D
grid of where its light is. Rays use the map to take short steps through threads and long ones
through empty space. Against a 1,000-step reference picture, this halved the error in the hot
knots at half the cost of evenly spaced steps.

The savings pay for the new detail.

What must not change: the fractal, the slow orbit, dragging to turn the view, green phosphor
with amber heat, scanlines, sweep, grain and flicker, the fade-in, and the live editor (Ctrl/Cmd+L).

## Detail added

1. **Sharpness**: Retina-class resolution, built up over frames.
2. **Finer threads**: extra levels of the fractal, drawn thinner than any the original had.
3. **Smooth light**: full brightness range with no banding, so faint gas becomes visible.
4. **The core and the far side**: the original never drew them. The blazing centre is the
   biggest visible change. The far half is dimmer, so that the original foreground still leads.
5. **Heat**: dense knots glow amber, gold and then white, as the original colours intended.
6. **Stars inside the gas**: tens of thousands, sitting on the threads themselves, so they
   slide past each other as the view turns. The fractal chooses where they go.
7. **A real sky**: stars of many sizes with a dense band across it, and small distant galaxies.
   It turns with the camera, and thick gas hides what is behind it.
8. **Glow**: bloom around bright gas and stars.
9. **CRT look**: moved from page layers into the final shader, at full display resolution.

Tried and dropped: dark dust veins. They dimmed the picture without showing up as veins.

## Deliberate changes

- The core and far half are now visible.
- Stars turn with the view. They used to be fixed to the screen.
- Colours are smooth, not rounded to 14 levels, and the flicker is gentler.
- A mistake in the live editor keeps the last working galaxy on screen, not a plain gradient.
- The live editor shows the galaxy itself, not the CRT effects, and no longer offers the
  `touch`, `pointers` and `pointerCount` inputs, which the galaxy never used.

## Memory and speed budget

- Raw WebGL2, no new dependencies.
- Under 12 ms of graphics time per frame on an 8 GB M1, so 60 fps has room to spare.
- Under 100 MB of graphics memory, capped so 4K and 5K screens do not multiply it.
- Nothing built or uploaded per frame but one small block of camera numbers.
- Sustained slow frames lower the resolution a notch; it recovers if they pass.

## Code clean-up

| Problem | Fix |
|---|---|
| `Store` saves shader edits but nothing ever loads them (dead code) | delete it |
| `touch`, `pointers`, `pointerCount` are fed to a shader that ignores them | delete them |
| `Renderer` has seven public setters that must be called in the right order | one `render(view)` call |
| Each edit compiles the shader twice and leaks a buffer | compile once, free the old one |
| The live editor opened behind the canvas, so its text could not be seen | fix |
| The drawing area is scaled twice, so the picture is off-centre on 3× screens | fix |
| Shader errors are inserted into the page as HTML | insert as text |
| Two page layers with blend modes redraw over the canvas every frame | delete; the shader does it |

| File | Job |
|---|---|
| `main.ts` | Start-up, the frame loop, and the live editor hook-up |
| `camera.ts` | The orbit and dragging |
| `gl.ts` | Context, shader programs, textures |
| `renderer.ts` | The map and star placing at start-up, then the passes: march → resolve → stars → bloom → present |
| `quality.ts` | Resolution cap and adaptive scaling |
| `editor.ts` | The live shader editor |
| `shaders/galaxy.glsl` | The galaxy itself. This is what the live editor shows |
| `shaders/` | One file per pass, with shared code in `common.glsl` |
