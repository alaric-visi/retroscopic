# Oneiric Sculpture 2

A real-time, zero-dependency WebGL2 + TypeScript dream object, drawn in **53 KB** of script with no meshes and no image files: a **knot of living coral**, braided from three strands around a glowing nerve, with **1,560 polyps** that open, close and flinch, and **three flowers** in orbit that melt into it as they pass. Rays stride through a **distance field that is rebuilt as the coral moves**, light finds its way through a **second volume of lit air**, and **small, shifted frames build up into a sharp picture** behind a green CRT shader at display resolution.

![Oneiric Sculpture 2 Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Polyps & Vessel**<br>![Polyps and Vessel](screenshots/polyps-and-vessel.png) | Native-pixel crop: rings of arms with glowing tips standing on beaded skin, wound together with a glassy strand that carries beads of light under a net of fibres. |
| **Flower**<br>![Flower](screenshots/flower.png) | Native-pixel crop: three rings of thin, pleated petals with veins and bright edges, lit through from the heart. |
| **Click Ripple**<br>![Click Ripple](screenshots/click-ripple.png) | Under half a second after a click: a ring of light spreads from the place under the pointer, and the polyps it has passed have pulled in their arms. They open again within a few seconds. |

**Controls:** move the pointer to lean the camera, make the coral bulge and coax the nearest polyps open; click or tap to startle it. The more it is played with, the more it wakes up: polyps and flowers open, the vessel fills with light and the nerve glows brighter. Left alone, it slowly goes back to sleep.

### Before & After

The same moment, 3 seconds in, in the same 1440×900 window:

| Original | Upgraded |
| --- | --- |
| ![Original version](screenshots/original-version.png) | ![Upgraded opening view](screenshots/opening-view.png) |

The original was also raw WebGL2, but worked out the whole shape at every step of every ray. To keep up, it drew at 864×540, stretched the result to fill the window, and simplified its coral to eight capsules melted into one smooth blob. [PLAN.md](PLAN.md) has the full list of what changed and why.

---

## 1. The Knot (`src/shaders/knot.glsl`, `src/pose.ts`)

Everything grows along one closed curve, a trefoil given by a formula. For any place in space, the shaders need the nearest point on it:

- **`nearestTwo(p)`** makes two guesses from the angle around the middle, and corrects each one twice. This is only done while filling the distance volume, which also stores the answer.
- **`settle(p, u)`** corrects an answer read back from the volume once more. This is all a ray needs.
- **`pieceAt(u)`** treats the curve near that point as a straight piece, with its own directions sideways and along. The strands, polyps and skin are all laid out in those directions.

What changes with time alone, such as the slide of the curve and the place of each flower, is worked out once per frame in `poseAt()`. The shaders get both this frame's knot and the last one's, so they know how far the coral has moved.

---

## 2. The Shape (`src/shaders/shape.glsl`)

One signed distance function, `sculpture()`, covers everything:

- **Braid:** `strandAt()` finds the nearest of three strands, which make nine turns about each other.
- **Polyps:** `polyp()` describes a single cup with ten arms. `placeAt()` repeats it over two of the strands like bricks in a wall, 130 along and 6 around, each with its own size, position and rhythm. All of them cost about as much as one.
- **Vessel and nerve:** the third strand is smooth, and a thin bright thread runs through the middle of the braid.
- **Flowers:** `petals()` draws one ring of petals, used three times with nine, seven and five petals. They fuse with the coral when they come close (`MELT`).
- **Warps:** `warped()` adds the bulge under the pointer, the bend of a waking piece, its breathing, and the shaking from clicks. It also reports how startled the coral is, which closes the polyps in `openness()`.

---

## 3. Two Volumes That Pay for the Detail (`src/shaders/field.frag.glsl`, `src/shaders/glow.frag.glsl`, `src/shaders/lookup.glsl`)

| Volume | Size | Format | Holds | Refreshed |
| --- | --- | --- | --- | --- |
| `uField` | 128 × 128 × 80 | `RG16F` | Distance to the sculpture without its polyps, and the nearest place on the knot | a third each frame |
| `uGlow` | 64 × 64 × 40 | `RG16F` | Light arriving from the main light, and from the nerve and flowers | a third each frame |

WebGL2 has no compute shaders, so `slab.glsl` fills eight layers per draw through eight colour outputs.

- **`roughDistance(p)`** is a single texture read. It carries rays across empty space, and answers soft shadows, contact shading and reflections.
- **`roughPlace(p)`** gives the nearest place on the knot. It is never blended, because two neighbours may be near different parts of the curve.
- **`airLight(p)`** gives the haze, the light on the specks, and the glow that reaches a surface through the gaps.

---

## 4. Finding and Lighting a Surface (`src/shaders/march.frag.glsl`, `src/shaders/surface.glsl`)

1. **Stride:** `find()` steps through the distance volume, leaving a margin (`DOUBT`) for the height of the polyps and the coarseness of the volume.
2. **Close in:** near a surface (`CLOSE`) it switches to the exact `sculpture()`, until it is within a pixel or so.
3. **Carve:** `normalAt()` takes four samples and adds `engraving()`: beaded skin, rings along the arms, the net of the vessel, and veins in the petals. The finest of these fade out before they become smaller than a pixel, so they do not shimmer.
4. **Light:** `shade()` adds a main light with soft shadows, light passing through petals and arms, light from the nerve, a small lamp at the pointer, contact shading, rim light, and one rough reflection with bands like those on a bubble.

---

## 5. Small Frames, Full-Size Picture (`src/shaders/resolve.frag.glsl`)

Rays are the most expensive part, so each frame draws only about a fifth of the scene's pixels (`MARCH_SHRINK = 2.2` each way), shifted along a 16-step Halton pattern. `resolve` adds them to a picture carried over from earlier frames:

- The coral moves all the time, so `movedSince()` works out how far each visible spot has travelled since the last frame. Together with the depth, this tells `resolve` exactly where to find it in the old picture.
- The old picture is read with a five-tap Catmull-Rom filter, so it stays sharp.
- Old light is limited to the range of its new surroundings, and mostly replaced where something has just come into view.
- After a click, new light is taken in twice as fast until the shape stops shaking.

---

## 6. Render Pipeline (`src/renderer.ts`)

```mermaid
flowchart LR
  field["Distance volume"] --> glow["Light volume"]
  field --> march["March<br>small, jittered"]
  glow --> march
  march --> resolve["Resolve<br>build up over time"]
  resolve --> scene["Scene<br>+ specks"]
  scene --> bloom["Bloom<br>6 levels"]
  scene --> present["Present<br>CRT, display size"]
  bloom --> present
```

- **Light is two numbers**, not a colour: ordinary light and heat. `present.frag.glsl` turns the pair into phosphor green, rising to pale cyan where it is hot. This halves the size of the scene and bloom textures.
- **7,000 specks** are placed in their vertex shader, with no vertex buffers. Just under half are spores let go by the coral, and the rest is drifting dust. They blur close to the eye, and are hidden by comparing their distance with the depth of the picture.
- **`present`** sharpens the scene and adds bloom, scanlines, vignette, flicker and grain in one pass. It replaces a CSS filter and four page layers.
- **One uniform block** (`Frame` in `common.glsl`) carries everything that changes per frame. Its order must match `writeFrameBlock()` in `renderer.ts`.

---

## 7. Memory Budget & Adaptive Quality (`src/quality.ts`)

The scene is capped at 1.7 million pixels and the canvas at 6 million, so 4K and 5K screens cost little more than a laptop's. In a 1440×900 Retina window:

| Texture | Size | Memory |
| --- | --- | --- |
| Distance and light volumes, noise | see above, and 32³ | 6.0 MB |
| March, light and movement | 750 × 469 `RGBA16F` × 2 | 5.6 MB |
| Picture, now and one frame ago | 1649 × 1031 `RGBA16F` × 2 | 27.2 MB |
| Scene | 1649 × 1031 `RG16F` | 6.8 MB |
| Bloom, 6 levels | from 825 × 516 `RG16F` | 2.3 MB |
| **Total** | | **about 48 MB** |

These figures are worked out from texture sizes, not measured. The browser's own canvas buffers add about 20 MB each.

If frames average more than 18.5 ms over a second or so, the scene drops a step: 100%, 85%, 70%, 55%, then 42% of its width and height. After a smooth spell it cautiously steps back up, at most three times. If dropping made no difference, for example on a 30 Hz display, it goes back to full detail.

### Measured Performance (8 GB M1, 1440×900 Retina)

Headless Chrome on Metal, with other programs running. Live playback, with quality free to adapt, stayed at full detail throughout:

| Frames over 20 ms, out of 599 | Original | Upgraded |
| --- | --- | --- |
| Left alone | 0 | 0 |
| A click every second | not measured | 0 |

The times below are a stricter test: they wait for the graphics chip to finish after every frame, which is slower than normal playback. Quality is fixed at the step shown.

| Moment | Original, median | Upgraded, median | Upgraded, 95th percentile |
| --- | --- | --- | --- |
| Left alone, 3 s in | 13.6 ms | 16.5 ms | 20.3 ms |
| Left alone, 20 s in | 12.6 ms | 14.4 ms | 19.5 ms |
| Left alone, 45 s in | 11.2 ms | 13.3 ms | 18.6 ms |
| Just after a click | 13.0 ms | 18.4 ms | 22.1 ms |
| Just after a burst of 6 clicks | not measured | 23.2 ms | 25.8 ms |
| 2560×1440 Retina window, 3 s in | not measured | 16.3 ms | 19.6 ms |
| Lowest quality step, 3 s in | none | 7.4 ms | 11.5 ms |

So this machine runs it at 60 frames a second with little to spare. Slower ones will lean on the quality steps, and rapid clicking may briefly soften the picture.

Not yet tested on Intel or Windows machines, in Safari or Firefox, or on a real phone.

---

## 8. Settings Worth Changing

| Constant | File | Effect |
| --- | --- | --- |
| `MARCH_SHRINK` | `renderer.ts` | Lower for crisper motion, higher for speed |
| `MAX_SCENE_PIXELS`, `SLOW_FRAME_MS` | `quality.ts` | Limits on detail and memory, and how soon quality drops |
| `MOTES` | `renderer.ts` | Number of specks |
| `PLACES`, `ROWS`, `ARMS` | `shape.glsl` | Polyps along and around each strand, and arms on each. `ROWS` must be even |
| `TWISTS` | `shape.glsl` | How tightly the strands wind. Must be a multiple of 3, so that each strand meets itself |
| `RING`, `LOBE` | `knot.glsl` | Size and thickness of the knot |
| `FIELD`, `NARROWEST` | `camera.ts` | Width of the view, and how it widens in narrow windows |
| `MOVE_INTEREST`, `CLICK_INTEREST`, `FORGETTING` | `visitor.ts` | How quickly the piece wakes and falls asleep |
| `EXPOSURE`, `SHARPEN` | `present.frag.glsl` | Brightness and crispness |

Some numbers appear in both TypeScript and GLSL and must match. Each is marked with a "must match" comment: `FLOWERS`, `MAX_RIPPLES`, `RIPPLE_LIFE` and `GRAIN_SIZE`, and `SLAB_LAYERS` with the outputs of `slab.glsl`.

---

## 9. Codebase Structure

```text
oneiric-2/
├── index.html                   # Fullscreen #canvas host
├── package.json                 # Zero-runtime-dependency Vite + TypeScript config
├── tsconfig.json                # Strict ES2022 bundler config
├── PLAN.md                      # What was planned, what changed and why
├── screenshots/                 # Captured frames, including one of the original version
└── src/
    ├── main.ts                  # WebGL2 boot, notices, reduced-motion pacing, resize & rAF loop
    ├── camera.ts                # Drifting camera, and the place in the world under the pointer
    ├── visitor.ts               # Pointer, ripples & how awake the piece is
    ├── pose.ts                  # Knot, flowers & breathing, once per frame
    ├── renderer.ts              # Passes, targets & the Frame uniform block
    ├── quality.ts               # Pixel caps & adaptive resolution
    ├── draw.ts                  # Vertex-less fullscreen fill, points & additive blending
    ├── gl.ts                    # WebGL2 context, programs, targets, volumes & noise
    ├── vector.ts                # Small vec3 helpers
    ├── style.css                # Fullscreen canvas & error notice layout
    └── shaders/
        ├── common.glsl          # Frame UBO, projection, hash & ripple helpers
        ├── knot.glsl            # The curve, its directions & its nearest point
        ├── shape.glsl           # Braid, polyps & flowers as a signed distance function
        ├── lookup.glsl          # Quick reads from the two volumes & soft shadows
        ├── slab.glsl            # Fills eight layers of a volume per draw
        ├── field.frag.glsl      # Distance volume
        ├── glow.frag.glsl       # Light volume
        ├── surface.glsl         # Skin, net, veins, sky, reflections & lighting
        ├── march.frag.glsl      # Ray march, normals, movement & haze
        ├── resolve.frag.glsl    # Reprojection & build-up over time
        ├── copy.frag.glsl       # Resolved picture to scene
        ├── mote.{vert,frag}.glsl # 7,000 spores & specks of dust
        ├── fullscreen.vert.glsl # Vertex-less fullscreen triangle
        ├── bloom.frag.glsl      # 6-level thresholded downsample & additive upsample
        └── present.frag.glsl    # Sharpen, phosphor response, scanlines, mask & grain
```

---

## 10. Running Locally

Requires **Node.js 20.19+** (or 22.12+) and a browser with **WebGL2** and **`EXT_color_buffer_float`** support.

```bash
cd oneiric-2
npm install
npm run dev
```

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server with HMR |
| `npm run typecheck` | Run strict TypeScript type checking (no files written) |
| `npm run build` | Type-check and build a static production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
