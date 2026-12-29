# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.** Nothing has been committed. The [README](README.md) explains how the finished piece works.

## Result

The same 8 GB M1, window and method as below:

| | Before | After |
|---|---|---|
| Coral | eight capsules melted together | a braided knot with 1,560 polyps, a glassy vessel and a glowing nerve |
| Bodies in orbit | smooth blobs | three flowers with 21 veined petals each |
| Picture built at | 864×540 | 1649×1031 |
| Frames over 20 ms in ten seconds of live playback | 0 | 0, also with a click every second |
| Typical time per frame, 3, 20 and 45 s in | 13.6, 12.6 and 11.2 ms | 16.5, 14.4 and 13.3 ms |
| Lowest step of the quality ladder | none | 7.4 ms |
| Graphics memory for textures (worked out, not measured) | not worked out | about 48 MB, and capped on larger screens |
| Script | 14 KB (6 KB compressed) | 53 KB (20 KB compressed) |

It costs about a fifth more time per frame than the original, so there is little to spare at full detail on this machine.
Rapid clicking is the heaviest moment, at about 23 ms with the graphics chip made to finish every frame.

Not tested: Intel and Windows machines, Safari, Firefox, and a real phone.

## Where it started

Measured on an 8 GB M1 in a 1440×900 Retina window, in headless Chrome, waiting for the graphics chip after every frame:

| | |
|---|---|
| Time per frame | 11 to 14 ms, with one frame in twenty over 16 to 18 ms (60 fps allows 16.7) |
| Picture | drawn at 864×540 and stretched to 2880×1800 |
| Detail | almost none: the "coral knot" is eight capsules melted into one smooth blob |
| Light | a thin bright outline round a dark or evenly lit shape |

The comments in the code describe a blooming coral knot, a braided core, fusing petals and a living skin. None of that
could be seen, because each had been cut back for speed. The plan was to build what the code was aiming for.

## What stays

The knot and its path through space, the three bodies in orbit that melt into it, the close camera and its drift, the slow
breathing, the bulge under the pointer, the ripples from a click, the way the piece wakes as it is played with, soft haze
instead of stars, and the green tube.

## What pays for the detail

1. **The shape is worked out once per frame into a block of distances** (a 3D texture). Rays cross empty space, and light
   finds its way, by looking distances up. The full formula is only used close to a surface.
2. **The nearest point of the knot is solved for**, not searched for: two candidates, two corrections each. That gives a
   smooth curve instead of a chain of eight capsules, plus a place along and around it for the ornament. The answer is
   kept in the block of distances, so rays only need to correct it once more.
3. **One polyp is drawn, and repeated.** All 1,560 cost about the same as one.
4. **Each frame draws a fifth of the pixels**, slightly shifted, and adds them to a picture carried along with the camera
   and with the moving coral.
5. **Brightness and heat only**, two numbers a pixel; the last pass turns them green.
6. **A quality ladder and pixel caps**, as in the other pieces.

## Detail added

1. **Knot**: a true trefoil, braided from three strands around a glowing nerve that shows through the gaps.
2. **Polyps**: cups with ten ringed arms each, on two of the strands. They open as the piece wakes and near the pointer, and
   shrink back when a ripple passes, as real coral does.
3. **Vessel**: the third strand is smooth and glassy, with pulses of light running through it.
4. **Flowers**: the bodies in orbit become flowers with three rings of thin, veined petals.
5. **Light**: soft shadows, contact shading, light through thin petals, waves of living light, and a lit haze.
6. **Air**: spores leaving the coral, and soft drifting specks.
7. **Tube**: bloom and the original overlay, in one shader at full display resolution.

## Code clean-up

| Problem in the original | Smell | Fix |
|---|---|---|
| `main.ts` does set-up, input, memory of the visitor and drawing | divergent change | one file per job |
| Mouse and touch code written four times | duplicate code | one set of pointer events |
| `hash11`, `smax`, `PI`, `matId` never used; `deScene` only calls `deStructure` | dead code, middle man | deleted |
| Three arrays, a counter and a clock that describe one click | data clump | one list of ripples |
| Loose numbers in sums | magic numbers | named |
| `deStructure` does warping, knot, petals, noise and colour in one go | long method | one function per part |
| Colours worked out, turned grey by a page filter, then tinted green, under four page layers | shotgun surgery | one `present` shader |

Faults in the original, now fixed:

- Clicks and drawing used two different clocks, so ripples started late.
- Clicks landed on a fixed plane in the world, so once the camera had moved they missed the place clicked.
- Several speeds depended on the refresh rate of the screen.
- A tap on a touch screen could count twice.
- If a shader failed, the page stayed black without a word.
