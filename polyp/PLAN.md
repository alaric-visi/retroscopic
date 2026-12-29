# Graphics plan: far more detail, safe on 8 GB machines

**Status: built.** Nothing has been committed. The [README](README.md) explains how the finished piece works.

## Result

The same 8 GB M1, window and method as below:

| | Before | After |
|---|---|---|
| Body | one smooth ball | ridges, warts and freckles, with walls, a gut and up to 18 glassy bubbles inside |
| Crown | none | 48 ringed tentacles with glowing tips |
| Floor | bare | rippled sand, pebbles and buds under a net of light |
| Picture built at | 864×540 | 1649×1031 |
| Frames over 20 ms in ten seconds of live playback | 0 | 0, also with a click every second |
| Typical time per frame, 3, 20 and 45 s in | 8.3, 7.5 and 8.6 ms | 13.4, 16.5 and 16.0 ms |
| Lowest step of the quality ladder | none | 8.1 ms |
| Graphics memory for textures (worked out, not measured) | not worked out | about 44 MB, and capped on larger screens |
| Script | 10 KB (4 KB compressed) | 49 KB (19 KB compressed) |

It costs about twice the original's time per frame, which leaves little to spare at full detail on this machine.

Not tested: Intel and Windows machines, Safari, Firefox, and a real phone.

## Where it started

Measured on an 8 GB M1 in a 1440×900 Retina window, in headless Chrome, waiting for the graphics chip after every frame:

| | |
|---|---|
| Time per frame | 7.5 to 8.6 ms, with one frame in twenty over 10 to 12 ms (60 fps allows 16.7) |
| Picture | drawn at 864×540 and stretched to 2880×1800 |
| Detail | one smooth ball, melted into a bare floor |
| Light | so bright that most of the picture is one flat green |

The code describes something better: translucent slime, light passing through it, glowing bubbles inside, and a surface
that gives under a fingertip. Almost none of that could be seen. The plan is to build what the code was aiming for, and
what the name promises: a living polyp.

## What stays

The round, oozing body melted into the floor, the bubbles that rise and sink inside it, the dimple and glint under the
pointer, the light that follows the pointer, dragging to look around, the slow turn, the moods that drift by themselves,
and the green tube.

## What pays for the detail

1. **The shape is worked out once per frame into a block of distances** (a 3D texture). Rays cross empty space, and light
   finds its way, by looking distances up. The full formula is only used close to a surface.
2. **One tentacle per ring is drawn, and repeated** around the mouth.
3. **Each frame draws a fifth of the pixels**, slightly shifted, and adds them to a picture carried along with the camera
   and with the moving tentacles.
4. **Brightness and heat only**, two numbers a pixel; the last pass turns them green.
5. **A quality ladder and pixel caps**, as in the other pieces.

## Detail added

1. **Crown**: three rings of tentacles with swollen, glowing tips, that sway, and curl away from the pointer.
2. **Body**: a dished top with a mouth, ridges down the sides, and rows of small warts.
3. **Inside**: light bent by the surface and followed through the body, past thin walls, a gut and glassy bubbles.
4. **Sea floor**: rippled sand, pebbles and small buds, instead of a bare plane.
5. **Light**: soft shadows that let some light through, ripples of light from the water above, and a lit haze.
6. **Water**: drifting specks, and spawn rising from the crown.
7. **Tube**: bloom and the original overlay, in one shader at full display resolution.

## Code clean-up

| Problem in the original | Smell | Fix |
|---|---|---|
| `main.ts` does set-up, input, moods and drawing | divergent change | one file per job |
| Mouse and touch code written twice | duplicate code | one set of pointer events |
| Tiles on the floor mixed in at strength 0; an unused height for each bubble; `sdSphere` used once | dead code | deleted |
| Three colours worked out from a colour wheel, turned grey by a page filter, then tinted green | wasted work, shotgun surgery | one `present` shader |
| Four animated page layers over the picture | shotgun surgery | the same shader |
| Thirteen loose uniforms, set by name | long parameter list | one block of values per frame |
| `main()` in the shader does the camera, the search, light and fog in one go | long method | one function per part |

Faults in the original, now fixed:

- The ooze ran faster and faster, and at times backwards, the longer the page stayed open.
- The dimple was on a fixed side of the body, so once the camera had turned it was not under the pointer.
- The light was also fixed to one side, so for half of each turn it was behind the body.
- The camera could be dragged below the floor.
- Dragging past the limit of the tilt had to be undone before the view moved again.
- Several speeds depended on the refresh rate of the screen.
- Bubbles popped in and out of view.
- If a shader failed, the page stayed black without a word.
