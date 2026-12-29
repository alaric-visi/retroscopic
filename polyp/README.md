# Polyp

A real-time, zero-dependency WebGL2 + TypeScript sea creature, drawn in **49 KB** of script with no meshes and no image files: a **translucent, oozing body** with thin walls, a gut and glassy bubbles inside, crowned by **48 swaying tentacles** with glowing tips, on a sea floor crossed by a **net of light**. Rays stride through a **distance field that is rebuilt as the polyp moves**, light finds its way through a **second volume of lit water**, and **small, shifted frames build up into a sharp picture** behind a green CRT shader at display resolution.

![Polyp Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Crown**<br>![Crown](screenshots/crown.png) | Native-pixel crop: ringed, banded tentacles in three rings, pulses of light on their way to the tips, and spawn rising from the mouth. |
| **Skin & Sand**<br>![Skin and Sand](screenshots/skin-and-sand.png) | Native-pixel crop: warts, freckles and pale stripes over the lit inside, and the foot melting into rippled sand. |
| **From Above**<br>![From Above](screenshots/from-above.png) | The view dragged up as far as it goes. |

**Controls:** move the pointer to steer the light and press a dimple into the body; tentacles near it shrink back. Drag to look around. Left alone, the view turns slowly.

### Before & After

The same moment, 3 seconds in, in the same 1440×900 window:

| Original | Upgraded |
| --- | --- |
| ![Original version](screenshots/original-version.png) | ![Upgraded opening view](screenshots/opening-view.png) |

[PLAN.md](PLAN.md) has the full list of what changed and why.

---

## 1. The Shape (`src/shaders/shape.glsl`, `src/shaders/floor.glsl`, `src/pose.ts`)

- **Body:** `bodyDistance()` is a ball with slow lumps, a dished top, lips and a mouth, a spreading foot, and the dimple under the pointer. `warts()` adds rows of small domes.
- **Tentacles:** each is part of a circle, so `armDistance()` has a formula and needs no search. Waves are added on top. Only the nearest few in each ring are looked at, whatever their number.
- **Floor:** low dunes, with at most one pebble or bud in each square of a grid.

What changes with time alone, such as the bend of each tentacle and the place of each bubble, is worked out once per frame in `pose.ts`.

---

## 2. Two Volumes That Pay for the Detail (`field.frag.glsl`, `glow.frag.glsl`, `lookup.glsl`)

| Volume | Size | Format | Holds | Refreshed |
| --- | --- | --- | --- | --- |
| `uField` | 112 × 112 × 72 | `R16F` | Distance to the polyp without its warts | a quarter each frame |
| `uGlow` | 64 × 64 × 40 | `RG16F` | Light arriving from the main light, and from the bubbles | a quarter each frame |

- **`roughPolyp(p)`** is a single texture read. It carries rays across open water, and answers shadows, contact shading, and the way through the body.
- **Stored distances are kept cautious.** A tentacle that was not looked at may hang lower than its neighbours, so `bareDistance()` never claims more room than there is up to it. Without this, rays jump through tentacles.
- **`passage()`** lets some light through the polyp, so its shadow is soft and not quite dark.

---

## 3. Finding and Lighting a Surface (`march.frag.glsl`, `surface.glsl`)

1. **Stride** through the distance volume, then use the exact shape only next to the surface.
2. **Carve:** `heightBy()` adds pores, pleats, rings and sand ridges. The finest fade out before they become smaller than a pixel.
3. **Look inside:** `within()` bends the ray at the skin and follows it past 24 thin walls and the gut. `bubblesAlong()` adds the bubbles, each with a formula.
4. **Light:** wet highlights, a rim, reflected water, light soaking through flesh, and `ripplesOfLight()`, the net of bright lines on the sand.

---

## 4. Render Pipeline (`src/renderer.ts`)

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

- **Each frame draws about a sixth of the scene's pixels** (`MARCH_SHRINK = 2.4` each way). `resolve` adds them to earlier frames, using `movedSince()` to follow the tentacles.
- **Light is two numbers**, ordinary light and heat. `present` turns the pair into phosphor green, rising to pale cyan.
- **6,000 specks** are placed in their vertex shader, with no vertex buffers.
- **One uniform block** (`Frame` in `common.glsl`) carries everything that changes per frame. Its order must match `writeFrameBlock()`.

---

## 5. Memory Budget & Adaptive Quality (`src/quality.ts`)

The scene is capped at 1.7 million pixels and the canvas at 6 million. In a 1440×900 Retina window:

| Texture | Memory |
| --- | --- |
| Distance and light volumes, noise | 2.5 MB |
| March, light and movement (688 × 430 `RGBA16F` × 2) | 4.7 MB |
| Picture, now and one frame ago (1649 × 1031 `RGBA16F` × 2) | 27.2 MB |
| Scene (`RG16F`) and bloom | 9.1 MB |
| **Total** | **about 44 MB** |

These figures are worked out from texture sizes, not measured. The browser's own canvas buffers add about 20 MB each.

If frames average more than 18.5 ms over a second or so, the scene drops a step, down to 42% of its width and height, and cautiously steps back up after a smooth spell.

### Measured Performance (8 GB M1, 1440×900 Retina)

Headless Chrome on Metal. Live playback had no frame over 20 ms in ten seconds, left alone or with a click every second.

The times below are a stricter test: they wait for the graphics chip to finish after every frame. Quality is fixed at the step shown.

| Moment | Original, median | Upgraded, median | Upgraded, 95th percentile |
| --- | --- | --- | --- |
| 3 s in | 8.3 ms | 13.4 ms | 17.8 ms |
| 20 s in | 7.5 ms | 16.5 ms | 19.9 ms |
| 45 s in | 8.6 ms | 16.0 ms | 19.5 ms |
| From above | not measured | 16.7 ms | 20.2 ms |
| 2560×1440 Retina window, 3 s in | not measured | 13.0 ms | 17.2 ms |
| Lowest quality step, 20 s in | none | 8.1 ms | 9.9 ms |

So this machine runs it at 60 frames a second with little to spare. Slower ones will lean on the quality steps.

Not yet tested on Intel or Windows machines, in Safari or Firefox, or on a real phone.

---

## 6. Settings Worth Changing

| Constant | File | Effect |
| --- | --- | --- |
| `MARCH_SHRINK` | `renderer.ts` | Lower for crisper motion, higher for speed |
| `MAX_SCENE_PIXELS`, `SLOW_FRAME_MS` | `quality.ts` | Limits on detail and memory, and how soon quality drops |
| `RINGS` | `pose.ts` | Number, length and lean of the tentacles. Counts must match `COUNT`, `FIRST` and `ARMS` in the shaders |
| `BUBBLES` | `pose.ts` | Must match `common.glsl` |
| `FIELD`, `DISTANCE` | `camera.ts` | Width of the view, and how far away the camera is |
| `BARE`, `CELL` | `floor.glsl` | Clear space around the polyp, and how crowded the floor is |
| `EXPOSURE`, `SHARPEN` | `present.frag.glsl` | Brightness and crispness |

---

## 7. Running Locally

Requires **Node.js 20.19+** (or 22.12+) and a browser with **WebGL2** and **`EXT_color_buffer_float`** support.

```bash
cd polyp
npm install
npm run dev
```

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run typecheck` | Run strict TypeScript type checking |
| `npm run build` | Type-check and build into `dist/` |
| `npm run preview` | Preview the production build locally |
