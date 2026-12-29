# Graphics plan: far more detail, safe on 8 GB machines

**Status: built and measured.**

| 1440×900 Retina window, 8 GB M1, on battery | Original | Now |
|---|---|---|
| Work per frame (median) | 13.7 ms | 9.2 ms |
| Slowest frame group measured | 14.6 ms | 10.4 ms |
| Images and buffers held for the graphics chip | 185 MB | 125 MB |
| Unused canvas smoothing (estimate) | 127 MB | none |
| Draw calls per frame | 159 | 36 |
| Triangles per frame, all passes | 0.3 million | 2.1 million |

A 2560×1440 Retina window holds the same 125 MB.

## Where it started

An 8 GB M1, in a 1440×900 Retina window, on battery.

- The unicorn is a mannequin: smooth tubes and balls that show their joins at the shoulder, hip and knees.
- The mane is 104 flat ribbons with gaps between them.
- Seen from the front, sky and animal both burn out to plain green. The "head and horn" shot misses the head.
- Sea, sand and sky are close to flat colour. Rocks and palms are rough shapes, rarely in view.
- It already takes 13.3 ms of the 16.7 ms a frame allows, and holds about 185 MB of images and buffers. Its canvas
  also asks for edge smoothing that never reaches the picture, at an estimated 127 MB more.

## The idea

A real animal, filmed at dusk through a night scope: one skin over real muscle, hair you can see strand by strand, a
breaking sea, and wet sand that mirrors it all.

## What stays

The gallop (its rhythm, stride and footfalls), the beach, the low sun over the sea, the six-shot camera, the magic
sparkles, and the green scope with scanlines, grain, curved edges and dark corners.

## Detail to add

1. **Body**: one continuous skin over modelled muscle, bone and tendon, bending at the joints with no seams.
2. **Coat**: short fur that follows the body, dapples, veins, a dark muzzle, wet legs, light glowing through the ears.
3. **Mane, tail, forelock and leg feathers**: thousands of fine strands that follow the moving hair.
4. **Horn, eyes and hooves**: a fluted spiral horn lit from within, real eyes with lids, ringed hooves.
5. **Sea**: waves that rise, break and run up the beach, with lacy foam and sun glitter.
6. **Sand**: ripples, grains and pressed hoofprints. Wet sand mirrors the sky and the unicorn.
7. **Sky**: lit, layered cloud, a real sun and shafts of light.
8. **Shore**: feathered palms, dune grass, weathered rocks, shells and driftwood, and gulls that beat their wings.
9. **Splash**: streaking droplets, foam rings, kicked sand and breath.
10. **Scope**: smoothed edges, bloom, and an automatic iris so no shot burns out.

## What pays for it

- The picture is green, so scene images store two numbers per pixel (light and heat), not four.
- The second drawing of the unicorn, for heat, goes away: heat is written with the light.
- Noise is looked up from one small repeating image, not worked out again for every pixel.
- Clouds are painted into one sky image at start-up, then refreshed a thin strip at a time.
- Hair moves as a few hundred guide hairs on the processor. The graphics chip grows the rest.
- The 3D picture is limited to about 2 million pixels, whatever the screen, and shrinks if frames stay slow.

Budget: 60 frames a second (16.7 ms each) on an 8 GB M1, and less graphics memory than the original.

## Code clean-up

| Problem in the original | Smell | Fix |
|---|---|---|
| `step()` runs gait, hair, scenery, splash, camera and drawing | long method | one module per job, one short frame loop |
| Daylight and thermal modes that nothing can switch on | dead code | removed |
| Three.js materials hold colour that the scope then discards | wasted work | light-only shaders |
| Shared mutable `export let` parts filled in later | inappropriate intimacy | objects that own their parts |
| Shoreline and dune shapes written twice, "keep in sync" | duplicate code | one definition that produces both versions |
| Eleven parallel arrays per particle | data clumps | one packed buffer |
| Objects created every frame for collisions and decals | wasted work | reused |

## Where things are

| File | Job |
|---|---|
| `main.ts` | start-up and the frame loop |
| `pipeline.ts`, `quality.ts`, `materials.ts`, `fullscreen.ts` | the passes, the picture size, shared shader values |
| `view.ts` | camera shots, dragging and zooming |
| `beach.ts`, `shoreline.ts`, `skydome.ts` | sand, dunes, sea and sky |
| `props.ts`, `meshes.ts` | things on the shore, and their shapes |
| `splashes.ts`, `motes.ts`, `decals.ts` | what the hooves, horn and breath throw up or leave behind |
| `unicorn/anatomy.ts` | the muscles and bones, as a plain list: **edit here to reshape the animal** |
| `unicorn/field.ts`, `polygonize.ts`, `skin.ts`, `parts.ts` | turn that list into one skin, plus hooves, horn, eyes and ears |
| `unicorn/gait.ts`, `guides.ts`, `strands.ts` | the gallop and the hair |

## Changed on purpose

- The unicorn has a horse's proportions now, not the mannequin's.
- The "head and horn" shot frames the head. The front and high shots moved slightly.
- The black start-up cover is gone.
- Very large windows draw the 3D scene at up to 2 million pixels, then scale it up under the scanlines.

## Known limits

- The skin is built at start-up, which takes a little under a second on the M1.
- When frames stay slow the picture gets softer, but the number of triangles stays the same. In a tiny window, where
  pixels hardly count, a frame still takes 5 ms on the M1. That is the floor a weaker machine cannot shed.

## Not tested

- Any machine but the 8 GB M1, and any browser but Chrome.
- Real phones and touch. Phone-shaped windows were checked.
- Pinch zoom, the reduced-motion setting, and recovery after a graphics reset.
