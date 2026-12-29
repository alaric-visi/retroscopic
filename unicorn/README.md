# Unicorn

A real-time three.js + TypeScript piece: a **unicorn galloping through the edge of the sea** at dusk, seen through a green night scope. It has **one skin over modelled muscle**, and a mane and tail of about **11,000 strands** that follow simulated hairs. Waves break, wet sand mirrors the unicorn, and every hoof throws up water or sand. It draws about **2.1 million triangles** a frame, shadows and reflections included, with no image or model files.

![Unicorn Overview](screenshots/hero-overview.png)

## Visual Highlights

The three crops use a camera placed by hand, closer than the automatic shots.

| View | What It Demonstrates |
| --- | --- |
| **Head & Horn**<br>![Head and horn](screenshots/head-and-horn.png) | Native-pixel crop: short fur that follows the face, a lidded eye, and a spiral horn with light welling up through its groove. |
| **Splash**<br>![Splash](screenshots/splash.png) | Native-pixel crop: a hoof lands in the shallows and throws up a crown of drops and a ring of foam. Long hair hangs over the ringed hooves. |
| **Tail**<br>![Tail](screenshots/tail.png) | Native-pixel crop: separate strands, each lit as a thin cylinder. |
| **Shore**<br>![Shore](screenshots/shore.png) | The other side of the beach: palms, dune grass, driftwood, rocks and hoofprints, with the legs mirrored in wet sand. |

**Controls:** drag to look around, and scroll or pinch to zoom. Left alone for 14 seconds, the camera goes back to gliding between six shots.

### Before & After

Both are three seconds in.

| Original | Upgraded |
| --- | --- |
| ![Original version](screenshots/original-version.png) | ![Upgraded version](screenshots/opening-view.png) |

[PLAN.md](PLAN.md) has the full list of what changed and why.

---

## 1. The Body (`src/unicorn/anatomy.ts`, `src/unicorn/skin.ts`)

The body is written as a list of muscles, bones and tendons, then turned into a single skin when the page loads. This takes a little under a second on an M1.

- **The shapes melt together.** `field.ts` measures the distance to the nearest shape and blends neighbours, so there are no seams at the shoulder or hip.
- **`polygonize.ts` finds the surface** on a grid, with cells of 16.5 mm for the body and 8.5 mm for the head. Only one half is built, then mirrored.
- **Each point of the skin follows up to four of the 27 bones.** It also stores which way its fur lies and how much open air it sees, so folds come out darker.
- **`parts.ts` adds** the hooves, horn, eyes and ears. The whole animal is 144,968 triangles.

---

## 2. The Gallop (`src/unicorn/gait.ts`)

- **The rhythm, stride and footfalls are the original's:** 1.5 strides a second, with each hoof on the ground for 30% of a stride.
- **Hooves do not slide.** The ground's speed, 3.7 metres a second, is worked out from the stride.
- **Legs reach for the ground.** The shoulder or hip turns first, then the knee and fetlock bend to put the hoof where it should be.
- **The unicorn stays put and the beach scrolls past.** The beach repeats every 512 metres, which keeps the numbers small, so detail stays sharp however long the page is open.

---

## 3. The Hair (`src/unicorn/guides.ts`, `src/unicorn/strands.ts`)

| Hair | Guide hairs | Strands |
| --- | --- | --- |
| Mane | 92 | 5,336 |
| Tail | 60 | 4,320 |
| Leg feathers | 36 | 1,224 |
| Forelock | 11 | 396 |
| Beard | 5 | 150 |

- **Only the 204 guide hairs are simulated.** Each has 12 points moved by gravity, wind and its own stiffness, and is kept out of the neck, head and body.
- **The graphics chip grows the rest.** Each strand is drawn as a smooth curve between two neighbouring guides.
- **Strands are never thinner than a pixel.** They fade instead, or they would sparkle.
- **Shadows and reflections use a third of the strands,** drawn wider to make up for it.

---

## 4. Sea, Sand & Sky (`src/beach.ts`, `src/shoreline.ts`, `src/shaders/`)

- **Waves steepen, break and run up the beach.** They come in 10 metres apart, with foam that thins into lace. Low sun glows through their tops.
- **The water's edge is written once,** in `shoreline.ts`, as a function for placing splashes and as code for the shaders.
- **Wet sand is a mirror.** The unicorn is drawn a second time, upside down, at half size. Sand and shallow water blend that with the sky.
- **Clouds have depth.** Each line of sight is followed through the cloud in 28 steps. The result is kept in a 4096 × 640 image and repainted one strip a frame, so the whole sky is renewed about every four seconds.
- **The shore** has 27 palms, 3,400 tufts of grass, 52 rocks, 900 pebbles, 230 shells, 22 starfish, 9 pieces of driftwood and 9 gulls. All are moved by the graphics chip.
- **Up to 2,600 drops, sparkles, sand grains and puffs of breath** share one list and one draw (`motes.ts`). Hoofprints last until the sea next covers them, or for 11 seconds (`splashes.ts`, `decals.ts`).

---

## 5. Render Pipeline (`src/pipeline.ts`)

```mermaid
flowchart LR
  sky["Sky<br>one strip a frame"] --> scene["Scene<br>4x MSAA"]
  shadow["Shadow<br>2048 x 2048"] --> scene
  shadow --> mirror["Reflection<br>1/2 size"]
  sky --> mirror
  mirror --> scene
  scene --> bloom["Bloom<br>5 levels"]
  bloom --> shafts["Sun shafts<br>1/4 size"]
  scene --> present["Present<br>scope, display size"]
  bloom --> present
  shafts --> present
```

- **Light is two numbers per pixel,** light and heat, because the scope only shows green. This halves the memory of a four-channel picture. Warm things such as the horn and eyes glow a little more.
- **An automatic iris** closes as the camera turns towards the sun, so no shot burns out.
- **The scope is one shader.** `present.frag.glsl` draws the scanlines, flicker, grain, curved picture and dark corners at display resolution. Flicker and moving grain are off for people who ask their system for less motion.
- **One noise image** (512 × 512, painted at start-up) supplies clouds, foam, fur and sand, so noise is looked up rather than worked out for every pixel.

---

## 6. Memory Budget & Adaptive Quality (`src/quality.ts`)

The scene is capped at 2 million pixels and the canvas at 6 million, so a 2560×1440 Retina window needs no more memory than a 1440×900 one. In a 1440×900 Retina window, worked out from the sizes it asks for:

| Held on the graphics chip | Memory |
| --- | --- |
| Scene while drawing (1789 × 1118, 4 samples, light and depth) | 64 MB |
| Finished scene, light and depth | 16 MB |
| Shadow map | 21 MB |
| Models and hair | 9 MB |
| Sky and noise | 8 MB |
| Reflection, bloom and shafts | 7 MB |
| **Total** | **about 125 MB** |

The browser's own canvas buffers are extra. The original held about 185 MB, plus an estimated 127 MB of canvas smoothing that never reached the picture.

If frames average more than 21 ms over 60 frames, quality drops a step, down to 42% of the scene's width and height. At that lowest step the total is about 54 MB. It steps back up after eight smooth spells in a row, at most three times. If the lowest step does not help, something else is limiting the speed, and full detail comes back.

**The number of triangles does not drop,** so that is the part a weaker graphics chip cannot shed. In a tiny window, where pixels hardly count, a frame still takes 5 ms on the M1.

### Measured Performance (8 GB M1, 1440×900 Retina)

Headless Chrome on Metal, on battery:

| | Original | Upgraded |
| --- | --- | --- |
| Median frame, live | 16.7 ms | 16.7 ms |
| Frames over 20 ms | 0 of 599 | 1 of 599 |
| Median frame, drawn back to back | 13.7 ms | 9.2 ms |
| Slowest batch, drawn back to back | 14.6 ms | 10.4 ms |
| Draw calls a frame | 159 | 36 |
| Triangles a frame | 0.3 million | 2.1 million |

16.7 ms is 60 frames a second, the limit of the screen. The script is 548 KB (147 KB gzipped), most of it three.js, against 538 KB for the original.

Not yet tested on other computers, in Safari or Firefox, on a real phone, or on a 120 Hz screen. Pinch zoom and the reduced-motion setting are also untested. There are no automated tests.

---

## 7. Settings Worth Changing

| Constant | File | Effect |
| --- | --- | --- |
| `TRUNK`, `NECK`, `HEAD` | `unicorn/anatomy.ts` | The shape of the animal |
| `BODY_CELL`, `HEAD_CELL` | `unicorn/skin.ts` | How finely the skin is built. Smaller is slower to load |
| `MANE`, `TAIL` | `unicorn/guides.ts` | How stiff and full the hair is |
| `SEGMENTS`, `ROUGH_SHARE` | `unicorn/strands.ts` | How smooth each strand is, and how many cast shadows and reflections |
| `STRIDES_PER_SECOND`, `REACH` | `unicorn/gait.ts` | Pace and length of stride. The ground's speed follows |
| `SUN_DIRECTION` | `shared.ts` | Where the sun is |
| `SPACING`, `PACE` | `ocean.vert.glsl` | How far apart the breakers are, and how fast they come in |
| `SHOTS`, `SHOT_SECONDS` | `view.ts` | The automatic camera shots, and how long each lasts |
| `MAX_SCENE_PIXELS`, `SLOW_FRAME_MS` | `quality.ts` | Limits on detail and memory, and how soon quality drops |

On a weak graphics chip, try fewer tufts of grass (`props.ts`) or a lower `SEGMENTS` first.

---

## 8. Codebase Structure

```text
unicorn/
├── index.html                      # Hosts the full-window canvas
├── PLAN.md                         # What changed from the original, why, and the results
├── screenshots/
└── src/
    ├── main.ts                     # Start-up, window size and the frame loop
    ├── shared.ts                   # Small sums, the sun and the beach's length
    ├── view.ts                     # Camera shots, dragging, zooming and the iris
    ├── pipeline.ts                 # The order everything is drawn in
    ├── quality.ts                  # Pixel limits and the slow-machine fallback
    ├── materials.ts                # Values and code that every shader shares
    ├── fullscreen.ts               # Runs a shader over a whole image
    ├── beach.ts                    # Sand, dunes and sea
    ├── shoreline.ts                # The water's edge and dune heights, defined once
    ├── skydome.ts                  # Puts the sky behind everything
    ├── props.ts                    # Where things on the shore go
    ├── meshes.ts                   # Shapes of palms, grass, rocks, shells and gulls
    ├── splashes.ts                 # What hooves, horn and breath give off
    ├── motes.ts                    # Everything small that flies
    ├── decals.ts                   # Hoofprints and foam rings
    ├── style.css                   # Full-window canvas
    ├── unicorn/
    │   ├── anatomy.ts              # Muscles, bones and tendons, as a list
    │   ├── field.ts                # Distance to those shapes, blended
    │   ├── polygonize.ts           # Turns distances into triangles
    │   ├── skin.ts                 # Builds the skin and ties it to the bones
    │   ├── parts.ts                # Hooves, horn, eyes and ears
    │   ├── bones.ts                # Joints, and where they rest
    │   ├── gait.ts                 # The gallop
    │   ├── guides.ts               # The simulated hairs
    │   ├── strands.ts              # The visible hairs
    │   └── unicorn.ts              # Puts the animal together
    └── shaders/
        ├── common.glsl             # Shared values and helpers, in every shader
        ├── lighting.glsl           # Sun, shadows, sky light and the horn's light
        ├── noise.frag.glsl         # Paints the noise image
        ├── sky.frag.glsl           # Paints the sky image
        ├── skydome.{vert,frag}.glsl # Shows the sky image
        ├── unicorn.{vert,frag}.glsl # Fur, hooves, horn and eyes
        ├── strand.{vert,frag}.glsl # Hair
        ├── sand.{vert,frag}.glsl   # Beach and dunes
        ├── ocean.{vert,frag}.glsl  # Swell, breakers and foam
        ├── prop.{vert,frag}.glsl   # Things on the shore
        ├── gull.vert.glsl          # Gulls beating and gliding
        ├── mote.{vert,frag}.glsl   # Drops, sparkles, sand and breath
        ├── decal.{vert,frag}.glsl  # Hoofprints and foam rings
        ├── shadow.frag.glsl        # Depth only, seen from the sun
        ├── bloom.frag.glsl         # Bright parts, blurred down and back up
        ├── shafts.frag.glsl        # Shafts of sunlight
        ├── present.frag.glsl       # The green scope
        └── fullscreen.vert.glsl    # One triangle that covers a target
```

---

## 9. Running Locally

Requires **Node.js 20.19+** (or 22.12+) and a browser with **WebGL2** and **`EXT_color_buffer_float`** support.

```bash
cd unicorn
npm install
npm run dev
```

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run typecheck` | Run strict TypeScript type checking |
| `npm run build` | Type-check and build into `dist/` |
| `npm run preview` | Preview the production build locally |
