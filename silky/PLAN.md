# Graphics plan: far more detail, safe on 8 GB machines

**Status: built and measured. Nothing is committed.** Results are at the end. The [README](README.md) explains how the finished piece works.

## Where it started

Measured on an 8 GB M1 in a 1440×900 Retina window, in headless Chrome:

| | |
|---|---|
| Speed | 60 frames a second, none over 20 ms |
| Shapes | 169 flat discs, each its own page element |
| Picture | the discs overlap and add up to one flat white blob with a cyan and green edge |
| Empty space | about four fifths of the window is black |

## The idea

The motion is better than the drawing. The centre of the grid leads, and the edges trail behind it. That is how a piece
of silk moves when it is pulled by the middle, and the piece is called Being Silky. So build the silk.

## What stays

The 13 × 13 grid, its larger and brighter centre, the way the centre leads and the edges trail, the same wandering path,
following the pointer and going back to wandering after 1.5 seconds, the pulse that spreads from the centre every
6 seconds, and the green tube.

## Detail to add

1. **Cloth**: a real cloth simulation, with slack, so that it folds, billows and swings.
2. **Satin**: light that stretches along the threads, a visible weave, and a damask figure that shows only as a change of sheen.
3. **Embroidery**: raised cord around and between the 169 points, which lights up as a pulse passes.
4. **Pearls**: the 169 discs become pearls, lit from inside and sewn to the cloth.
5. **Fringe**: about a thousand threads, knotted into tassels, that swing as the cloth moves.
6. **Shadow**: folds and pearls cast shadows on the cloth.
7. **Loom**: hundreds of fine threads sweep under and behind the silk, and ripple with each pulse.
8. **Air**: dust, and loose fibres that catch the light.
9. **Image**: bloom, afterglow and the tube, in one shader at full display resolution.

## Memory and speed budget

- Raw WebGL2, with no new dependencies.
- Steady 60 frames a second on an 8 GB M1, and under 100 MB of graphics memory.
- The scene is capped at 2 million pixels, so 4K and 5K screens do not multiply the cost.
- Two numbers per pixel (light and heat) rather than four.
- The cloth is simulated at 65 × 65 points and smoothed by the graphics chip to a much finer mesh.
- Sustained slow frames lower the resolution a notch, and it recovers if they pass.

## Code clean-up

| Problem in the original | Smell | Fix |
|---|---|---|
| `main.ts` does set-up, input, motion, pulses and drawing | divergent change | one file per job |
| Two arrays kept in step with a third by index | data clump | one table, worked out once |
| `tx`, `ty` never used; `left` and `top` set twice | dead code | deleted |
| `autoX` and `autoY` are the same function with different numbers | duplicate code | one `sweep` function |
| 169 pairs of nested timers for each pulse | temporary field | a pulse is one number, its age |
| Colours chosen, turned grey by a page filter, then tinted green | wasted work | one `present` shader |
| Motion counted in frames | hidden fault | motion follows time, so a faster screen no longer speeds it up |
| Lamp direction, pulse speed and cloth spacing needed by both the page and the shaders | shotgun surgery | written once, in `shared.ts` |

## Results

Same 8 GB M1, on battery, 1440×900 Retina window, headless Chrome with Energy Saver off:

| | Before | After |
|---|---|---|
| Speed | 60 frames a second, 0 of 601 over 20 ms | 60 frames a second, 0 of 600 over 20 ms |
| The same, clicking four times a second | not measured | 1 of 419 over 20 ms |
| Time per frame with the screen's limit removed | 2.1 ms | 7.0 ms, and 10.8 ms for the slowest 5% |
| Shapes | 169 flat discs | about 410,000 triangles in 8 draw calls |
| Graphics memory for textures (worked out, not measured) | not worked out | about 81 MB, and capped on larger screens |
| Script | 3 KB | 39 KB (15 KB compressed) |

- **Speed and memory budgets met.** The lowest quality step was seen to work, but its speed was not measured.
- **Low battery.** Chrome holds every page to 30 frames a second at 20% battery, the original included. The piece looks
  softer for about 8 seconds while it finds that dropping detail does not help, then goes back to full detail.

Deliberate changes from the original:

- The silk is larger than the grid of discs was, so the wandering path swings less far up and down.
- The pearls swell and settle smoothly. The discs jumped to their new size and back.
- A click or tap sends a pulse.
- The view is from slightly above, and drifts.

Not tested: Intel or Windows machines, Safari, Firefox, or a real phone. The repository has no automated tests. The motion
and the cloth were checked by script at 30, 60 and 120 frames a second, and the picture by eye in landscape, portrait and
ultrawide windows.
