# Being Silky

A real-time, zero-dependency WebGL2 + TypeScript piece: a square of **embroidered damask silk**, pulled through the air by its middle. The cloth is a **live physics simulation of 4,225 points**, sewn with **169 lit pearls**, hung with **1,152 threads of fringe**, and set over the warp of a loom. It draws about **410,000 triangles** a frame from **39 KB** of script, with no image or model files, behind a green CRT shader at display resolution.

![Being Silky Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Satin & Pearls**<br>![Satin and Pearls](screenshots/satin-and-pearls.png) | Native-pixel crop: light stretches along the threads, and the woven flowers show only as a change of sheen. |
| **Fringe**<br>![Fringe](screenshots/fringe.png) | Native-pixel crop: threads gathered into knotted tassels, thrown out as the cloth moves. |
| **Pulse**<br>![Pulse](screenshots/pulse.png) | Every 6 seconds a wave spreads from the middle. It kicks the cloth, swells the pearls and lights the embroidery. |
| **Opening View**<br>![Opening View](screenshots/opening-view.png) | The cloth before it is first pulled away. |

**Controls:** move the pointer, or a finger, and the silk follows. Click or tap to send a pulse. Leave it for 1.5 seconds and it wanders by itself.

### Before & After

| Original | Upgraded |
| --- | --- |
| ![Original version](screenshots/original-version.png) | ![Upgraded version](screenshots/hero-overview.png) |

[PLAN.md](PLAN.md) has the full list of what changed and why.

---

## 1. Motion (`src/hand.ts`, `src/pulses.ts`)

- **`Hand`** is what the silk follows: the pointer, or a wandering path when the pointer rests.
- **`Pulses`** holds the age of each wave in seconds. The physics and the shaders both work from that one number.
- **Speed is the same on any screen,** because motion follows time and not frames.

---

## 2. The Cloth (`src/cloth.ts`)

- **The middle leads and the edges trail,** at the same rates as the dots in the original.
- **Slack makes the folds.** There is 22% more cloth than the space it is held in, so it has to buckle.
- **Threads** join each point to its neighbours along the weave, across it, and further off to resist bending.
- **Fixed steps** of 1/120 of a second keep it stable. It costs about 2.4 ms a frame at 60 fps.
- The cloth does not collide with itself, so in a tight bunch one fold can pass through another.

---

## 3. What Is Drawn (`src/shaders/`)

| Element | Count | How |
| --- | --- | --- |
| Silk | 115,200 triangles | `spline.glsl` runs a smooth surface through the 65 × 65 points |
| Weave, damask and embroidery | per pixel | `silk.frag.glsl`. The figure is threads lying the other way, as in real damask |
| Pearls | 169 | Nacre over a small lamp, brighter and larger towards the middle |
| Fringe | 1,152 threads | `fringe.vert.glsl`, swung by the speed of the cloth's edge |
| Loom | 340 threads | `loom.vert.glsl`. They pass under the silk, sweep up behind it, and shiver with each pulse |
| Loose fibres and dust | 170 and 6,000 | Placed in their vertex shaders, with no vertex buffers |

---

## 4. Render Pipeline (`src/renderer.ts`)

```mermaid
flowchart LR
  cloth["Cloth<br>physics"] --> shadow["Shadow map<br>1024 x 1024"]
  cloth --> scene["Scene<br>4x MSAA"]
  shadow --> scene
  scene --> resolve["Resolve"]
  resolve --> trail["Afterglow<br>half size"]
  resolve --> bloom["Bloom<br>5 levels"]
  resolve --> present["Present<br>CRT, display size"]
  trail --> present
  bloom --> present
```

- **Light is two numbers**, ordinary light and heat. `present.frag.glsl` turns the pair into phosphor green, rising to pale cyan. This halves the memory of a four-channel picture.
- **One uniform block** (`Frame` in `common.glsl`) carries what changes per frame. Its order must match `writeFrameBlock()`.
- **`shared.ts`** holds every number that both the page and the shaders need, so each is written once.

---

## 5. Memory Budget & Adaptive Quality (`src/quality.ts`)

The scene is capped at 2 million pixels and the canvas at 6 million. In a 1440×900 Retina window, worked out from the sizes it asks for:

| Texture | Memory |
| --- | --- |
| Scene while drawing (1789 × 1118, 4 samples, light and depth) | 64.0 MB |
| Finished scene (`RG16F`) | 8.0 MB |
| Afterglow, now and one frame ago | 4.0 MB |
| Bloom | 2.7 MB |
| Shadow map and cloth | 2.2 MB |
| **Total** | **about 81 MB** |

Vertex data adds about 2 MB. The browser's own canvas buffers are extra.

If frames average more than 21 ms over 60 frames, the scene drops a step, down to 42% of its width and height. If the lowest step does not help, something else is limiting the speed, and full detail comes back. Chrome's Energy Saver does this: it holds pages to 30 fps when a laptop's battery falls to 20%. The picture is then softer for about 8 seconds while the piece finds out.

### Measured Performance (8 GB M1, 1440×900 Retina)

Live playback in headless Chrome on Metal, on battery, with Energy Saver off:

| | Original | Upgraded | Upgraded, four clicks a second |
| --- | --- | --- | --- |
| Median frame | 16.7 ms | 16.7 ms | 16.7 ms |
| Frames over 20 ms | 0 of 601 | 0 of 600 | 1 of 419 |
| Median frame with the screen's limit removed | 2.1 ms | 7.0 ms | not measured |

16.7 ms is 60 frames a second, the limit of the screen.

Not yet tested on Intel or Windows machines, in Safari or Firefox, or on a real phone.

---

## 6. Settings Worth Changing

| Constant | File | Effect |
| --- | --- | --- |
| `COUNTS` | `shared.ts` | How many threads, fibres and motes there are |
| `SLACK` | `shared.ts` | How much spare cloth there is, and so how deeply it folds |
| `BREEZE`, `GRAVITY`, `DRAG` | `cloth.ts` | How the silk hangs and floats |
| `HOLD_MIDDLE`, `HOLD_EDGE` | `cloth.ts` | How firmly the hand pulls |
| `SWEEPS` | `cloth.ts` | How stiff the threads are. More costs more time |
| `THREADS` | `silk.frag.glsl` | Fineness of the weave |
| `MAX_SCENE_PIXELS`, `SLOW_FRAME_MS` | `quality.ts` | Limits on detail and memory, and how soon quality drops |

---

## 7. Running Locally

Requires **Node.js 20.19+** (or 22.12+) and a browser with **WebGL2** support.

```bash
cd silky
npm install
npm run dev
```

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run typecheck` | Run strict TypeScript type checking |
| `npm run build` | Type-check and build into `dist/` |
| `npm run preview` | Preview the production build locally |
