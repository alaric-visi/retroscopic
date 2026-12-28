# Oneiric Sculpture 1

A real-time, zero-dependency WebGL2 + TypeScript dream object, drawn in **43 KB** of script with no meshes and no image files: a **six-level folded lattice of jewels** set in walls of **carved rose windows**, lit from inside by a beating heart. Rays stride through a **distance field that is rebuilt as the shape moves**, light finds its way through a **second volume of lit air**, and **half-resolution frames build up into a sharp picture** behind a green CRT shader at display resolution.

![Oneiric Sculpture 1 Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Jewels & Windows**<br>![Jewels and Windows](screenshots/jewels-and-windows.png) | Native-pixel crop, two minutes in: ringed octahedra at several sizes spilling out through the windows, turned mouldings, rays cut into the stone, and a glowing thread running over the wall. |
| **Click Ripple**<br>![Click Ripple](screenshots/click-ripple.png) | Under half a second after a click: a ring of light spreads from the place under the pointer, while the wall and the jewels around it are pushed out of shape. |
| **Orbiting Body**<br>![Orbiting Body](screenshots/orbiting-body.png) | Native-pixel crop: an engraved, ringed body shedding sparks along the path it has taken, with the heart shining through the windows above. |

**Controls:** move the pointer to lean the camera and make the shape bulge, click or tap to send out a ripple. The more it is played with, the more the sculpture wakes up: the petals of the windows open, the stone draws back from the jewels, and the heart beats brighter. Left alone, it slowly goes back to sleep.

### Before & After

The same moment, 3 seconds in, in the same 1440×900 window:

| Original | Upgraded |
| --- | --- |
| ![Original version](screenshots/original-version.png) | ![Upgraded opening view](screenshots/opening-view.png) |

The original was also raw WebGL2, but worked out the whole shape at every step of every ray. To keep up, it drew at 60% of the window's size and blended its lattice into one smooth block. [PLAN.md](PLAN.md) has the full list of what changed and why.

---

## 1. The Shape (`src/shaders/shape.glsl`, `src/pose.ts`)

Everything solid is one signed distance function, `sculpture(p)`:

- **Lattice:** space is mirrored, shifted, turned and enlarged six times (`FOLDS`). Each level places a `jewel()`, an octahedron with a ring through it. The three smallest levels are slimmed the most (`SHRINK`), so that the large jewels show between them.
- **Walls:** a hollow box, open above and below in a cross. `inWindow()` repeats a 5 × 3 grid of windows over each of the four sides, and `petals()` cuts eight openings around an eye. The stone is then cut back around every jewel by `gap`, which widens as the piece wakes.
- **Orbiting bodies:** three engraved octahedra with tipped points and two crossed rings.
- **Warps:** `warped()` adds the bulge under the pointer, the sway of a waking piece, and the shaking from clicks, which lasts 3 seconds.

The parts that change with time alone, such as the angle of each fold or the place of each body, are worked out once per frame in `poseAt()` and sent to the shaders. The original recalculated them at every step of every ray.

---

## 2. Two Volumes That Pay for the Detail (`src/shaders/field.frag.glsl`, `src/shaders/glow.frag.glsl`, `src/shaders/lookup.glsl`)

| Volume | Size | Format | Holds | Refreshed |
| --- | --- | --- | --- | --- |
| `uField` | 128 × 128 × 96 | `R16F` | Distance to the sculpture | half each frame |
| `uGlow` | 64 × 64 × 48 | `RG16F` | Light arriving from the main light and from the heart | a third each frame |

WebGL2 has no compute shaders, so `slab.glsl` fills eight layers per draw through eight colour outputs. The refreshed layers are interleaved, so no part of the shape lags more than a frame or two behind.

- **`roughDistance(p)`** is a single texture read. It carries rays across empty space, and answers soft shadows, contact shading and reflections.
- **`airLight(p)`** gives the haze, the light on the specks, and the glow that reaches a surface through the gaps.

---

## 3. Finding and Lighting a Surface (`src/shaders/march.frag.glsl`, `src/shaders/surface.glsl`)

1. **Stride:** `find()` steps through the distance volume, leaving a margin (`DOUBT`) for its coarseness.
2. **Close in:** within `CLOSE = 0.11` of a surface it switches to the exact `sculpture()`, until it is within a fraction of a pixel. Steps are shorter while a click is shaking the shape.
3. **Carve:** `normalAt()` takes four samples and adds `engraving()`: borders and rays on the stone, triangles on the jewels. Lines fade out before they become finer than a pixel, so they do not shimmer.
4. **Light:** `shade()` adds a main light with soft shadows, light from the heart, a small lamp at the pointer, contact shading, rim light, and one rough reflection with bands like those on a bubble.

The bright threads on the walls (`veins()`) follow a level line of 3D noise. Dividing by the slope of the noise keeps them one width.

---

## 4. Half-Size Frames, Full-Size Picture (`src/shaders/resolve.frag.glsl`)

Rays are the most expensive part, so each frame draws only a quarter of the scene's pixels (`MARCH_SHRINK = 2`), shifted along a 16-step Halton pattern. `resolve` adds them to a picture carried over from earlier frames:

- The old picture is moved to where the camera now sees it, using the depth of each pixel, and read with a five-tap Catmull-Rom filter so it stays sharp.
- Orbiting bodies move by themselves, so each pixel records which body it belongs to and is moved with it. Without this they smear.
- Old light is limited to the range of its new surroundings, and mostly replaced where something has just come into view.
- After a click, new light is taken in twice as fast until the shape stops shaking.

---

## 5. Render Pipeline (`src/renderer.ts`)

```mermaid
flowchart LR
  field["Distance volume"] --> glow["Light volume"]
  field --> march["March<br>half size, jittered"]
  glow --> march
  march --> resolve["Resolve<br>build up over time"]
  resolve --> scene["Scene<br>+ stars + specks"]
  scene --> bloom["Bloom<br>6 levels"]
  scene --> present["Present<br>CRT, display size"]
  bloom --> present
```

- **Light is two numbers**, not a colour: ordinary light and heat. `present.frag.glsl` turns the pair into phosphor green, rising to pale cyan where it is hot. This halves the size of the scene and bloom textures.
- **Stars and specks** are 5,000 and 7,000 points placed in their vertex shaders, with no vertex buffers. They are hidden by comparing their distance with the depth of the picture. About a third of the specks follow the trails of the orbiting bodies.
- **`present`** sharpens the scene and adds bloom, scanlines, vignette, flicker and grain in one pass. It replaces a CSS filter and four page layers.
- **One uniform block** (`Frame` in `common.glsl`) carries everything that changes per frame. Its order must match `writeFrameBlock()` in `renderer.ts`.

---

## 6. Memory Budget & Adaptive Quality (`src/quality.ts`)

The scene is capped at 2 million pixels and the canvas at 6 million, so 4K and 5K screens cost little more than a laptop's. In a 1440×900 Retina window:

| Texture | Size | Memory |
| --- | --- | --- |
| Distance and light volumes, noise | see above, and 32³ | 3.8 MB |
| March | 895 × 559 `RGBA16F` | 3.8 MB |
| Picture, now and one frame ago | 1789 × 1118 `RGBA16F` × 2 | 30.5 MB |
| Scene | 1789 × 1118 `RG16F` | 7.6 MB |
| Bloom, 6 levels | from 895 × 559 `RG16F` | 2.5 MB |
| **Total** | | **about 48 MB** |

These figures are worked out from texture sizes, not measured. The browser's own canvas buffers add about 20 MB each.

If frames average more than 18.5 ms over a second or so, the scene drops a step: 100%, 85%, 70%, 55%, then 42% of its width and height. After a smooth spell it cautiously steps back up, at most three times. If dropping made no difference, for example on a 30 Hz display, it goes back to full detail.

### Measured Performance (8 GB M1, 1440×900 Retina)

Headless Chrome on Metal, with other programs running. Frame times wait for the graphics chip to finish, with quality fixed at the step shown:

| Moment | Median | 95th percentile |
| --- | --- | --- |
| Left alone, 3 s in | 15.4 ms | 18.9 ms |
| Left alone, 20 s and 45 s in | 11.8 and 11.9 ms | 14.6 and 15.2 ms |
| Just after a burst of 12 clicks | 16.0 ms | 19.2 ms |
| 2560×1440 Retina window, 3 s in | 15.0 ms | 18.1 ms |
| Lowest quality step, 3 s in | 6.5 ms | 8.3 ms |

Live playback, with quality free to adapt:

| Frames over 20 ms, out of 600 | Original | Upgraded |
| --- | --- | --- |
| Left alone | 227 | 0 |
| A click every second | 209 | 12 |

Not yet tested on Intel or Windows machines, in Safari or Firefox, or on a real phone.

---

## 7. Settings Worth Changing

| Constant | File | Effect |
| --- | --- | --- |
| `MARCH_SHRINK` | `renderer.ts` | Lower for crisper motion, higher for speed |
| `MAX_SCENE_PIXELS`, `SLOW_FRAME_MS` | `quality.ts` | Limits on detail and memory, and how soon quality drops |
| `STARS`, `MOTES` | `renderer.ts` | Number of stars and specks |
| `SHRINK`, `MOON_ORBIT` | `pose.ts` | Slimness of the small jewels, and distance of the orbiting bodies |
| `FIELD`, `NARROWEST` | `camera.ts` | Width of the view, and how it widens in narrow windows |
| `MOVE_INTEREST`, `CLICK_INTEREST`, `FORGETTING` | `visitor.ts` | How quickly the piece wakes and falls asleep |
| `EXPOSURE`, `SHARPEN` | `present.frag.glsl` | Brightness and crispness |

Some numbers appear in both TypeScript and GLSL and must match. Each is marked with a "must match" comment: `FOLDS`, `MOONS`, `TRAIL_POINTS`, `MAX_RIPPLES`, `RIPPLE_LIFE` and `GRAIN_SIZE`, and `SLAB_LAYERS` with the outputs of `slab.glsl`.

---

## 8. Codebase Structure

```text
oneiric-1/
├── index.html                   # Fullscreen #canvas host and click hint
├── package.json                 # Zero-runtime-dependency Vite + TypeScript config
├── tsconfig.json                # Strict ES2022 bundler config
├── PLAN.md                      # What was planned, what changed and why
├── screenshots/                 # Captured frames, including one of the original version
└── src/
    ├── main.ts                  # WebGL2 boot, notices, reduced-motion pacing, resize & rAF loop
    ├── camera.ts                # Drifting camera, and the place in the world under the pointer
    ├── visitor.ts               # Pointer, ripples & how awake the piece is
    ├── pose.ts                  # Folds, orbiting bodies & their trails, once per frame
    ├── renderer.ts              # Passes, targets & the Frame uniform block
    ├── quality.ts               # Pixel caps & adaptive resolution
    ├── draw.ts                  # Vertex-less fullscreen fill, points & additive blending
    ├── gl.ts                    # WebGL2 context, programs, targets, volumes & noise
    ├── vector.ts                # Small vec3 helpers
    ├── style.css                # Fullscreen canvas, hint & error notice layout
    └── shaders/
        ├── common.glsl          # Frame UBO, projection, hash & squeeze helpers
        ├── shape.glsl           # The sculpture as a signed distance function
        ├── lookup.glsl          # Quick reads from the two volumes & soft shadows
        ├── slab.glsl            # Fills eight layers of a volume per draw
        ├── field.frag.glsl      # Distance volume
        ├── glow.frag.glsl       # Light volume
        ├── surface.glsl         # Engraving, veins, sky, reflections & lighting
        ├── march.frag.glsl      # Ray march, normals, haze & the heart
        ├── resolve.frag.glsl    # Reprojection & build-up over time
        ├── copy.frag.glsl       # Resolved picture to scene
        ├── star.vert.glsl       # 5,000 stars
        ├── mote.{vert,frag}.glsl # 7,000 spores & sparks; stars share the fragment shader
        ├── fullscreen.vert.glsl # Vertex-less fullscreen triangle
        ├── bloom.frag.glsl      # 6-level thresholded downsample & additive upsample
        └── present.frag.glsl    # Sharpen, phosphor response, scanlines, mask & grain
```

---

## 9. Running Locally

Requires **Node.js 20.19+** (or 22.12+) and a browser with **WebGL2** and **`EXT_color_buffer_float`** support.

```bash
cd oneiric-1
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
