# Swarm

A real-time, zero-dependency WebGL2 + TypeScript piece: **65,536 fireflies** seen through a green night scope. Every one has a body, beating wings and a lantern of its own. The lanterns **light their neighbours**, clusters **shade each other**, and flashes **fall into step** as they do in real swarms. It draws up to about **1.7 million triangles** a frame from **52 KB** of script (20 KB gzipped), with no image or model files.

![Swarm Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **A Lit Lantern**<br>![A lit lantern](screenshots/lit-lantern.png) | Native-pixel crop: the firefly's own light picks out its tail and shines through its wing, against the lit swarm behind. |
| **Wings**<br>![Wings](screenshots/wings.png) | Native-pixel crop: veined, see-through wings that bend as they beat, on the full 1,520-triangle model. |
| **In the Crowd**<br>![In the crowd](screenshots/crowd.png) | Native-pixel crop: eyes, feelers and banded bodies, with light from many lanterns filling the gaps. |
| **Alarm**<br>![Alarm](screenshots/alarm.png) | Three quarters of a second after a click. Fireflies flash and scatter as the ring of alarm reaches them. |

**Controls:** drag to turn, scroll or pinch to zoom, and right-drag, shift-drag or use two fingers to slide. Click or tap to raise the alarm and change the swarm's two shades. Left alone, the view turns slowly.

**This piece flashes.** A click can brighten much of the picture at once, so take care around anyone sensitive to flashing light.

### Before & After

Both are the opening view. The swarm starts from random places, so no two runs look the same.

| Original | Upgraded |
| --- | --- |
| ![Original version](screenshots/original-version.png) | ![Upgraded version](screenshots/opening-view.png) |

[PLAN.md](PLAN.md) has the full list of what changed and why.

---

## 1. Flight (`src/swarm.ts`, `src/shaders/fly.frag.glsl`)

Places, speeds and moods live in 256 × 256 images on the graphics chip, one pixel per firefly. Each step reads one set and writes the other.

- **The flow is the original's.** Each firefly is pushed by the gradient of a churning 3D noise field, held to a top speed, and called home once it is 150 to 250 units out. The noise is `psrdnoise3` by Stefan Gustavson and Ian McEwan, cut down to what is needed. Its MIT notice is in `noise.glsl`.
- **Speed is the same on any screen.** The swarm takes 60 fixed steps a second and is drawn part-way between the last two. It takes at most two steps a frame, so below 30 fps it slows down rather than making slow frames slower.
- **Bodies follow their flight.** `pose.frag.glsl` points each firefly where it is going, banks it into turns and adds a small bob. This is done once per firefly, not once per corner.

---

## 2. Lanterns & Synchrony (`src/shaders/fly.frag.glsl`, `src/shaders/glow.frag.glsl`)

- **Each lantern has a clock.** Alone, a firefly flashes about every 4 seconds, some faster than others.
- **Seeing a flash hurries the clock,** by up to eight times, so neighbours drift into step. A firefly that has just flashed ignores what it sees, or a flash would go round and round.
- **A click sends out a ring** at 130 units a second from the point under the pointer. It sets off lanterns, pushes fireflies away and lets them fly up to six times faster for a moment. Up to four rings can spread at once.

### The light grid

Working out how 65,536 lanterns light each other pair by pair would take billions of sums. Instead the light is kept in a cube of 40 × 40 × 40 cells, stored as slices side by side in one 320 × 200 image. Each step:

1. **`crowd`** drops every firefly into the grid, spread smoothly over 3 × 3 × 3 cells.
2. **`glow`** lets the light seep one cell further, less easily where it is crowded. It also works out how much light from the lamp in the middle gets through to each cell.

Fireflies, haze and the flash clocks all read this one grid.

---

## 3. The Firefly (`src/firefly.ts`, `src/wing.ts`)

The model is built from formulas when the page loads. The wing's veins are drawn once on a 2D canvas and used as a texture.

| Model | Used when a firefly is | At most | Triangles | Lit |
| --- | --- | --- | --- | --- |
| Close | 42 pixels long or more | 1,000 | 1,520 | per pixel, with fine relief such as pores and ribs |
| Middling | 15 pixels long or more | 9,000 | 106 | body per pixel, wings per corner |
| Far | anything smaller | all | 16 | per corner |

`casting.ts` chooses the model:

- **It works on the processor,** from places read back from the graphics chip a few frames late, so it never waits for them. Fireflies out of view are left out.
- **The sizes adapt.** As a model nears its limit, the size needed to get it rises by 3% a frame. No firefly is then refused at random, and few change model at once.

---

## 4. Render Pipeline (`src/renderer.ts`)

```mermaid
flowchart LR
  fly["Fly<br>60 steps a second"] --> crowd["Crowd<br>into the grid"]
  crowd --> glow["Glow<br>light spreads"]
  glow -.->|next step| fly
  fly --> pose["Pose<br>once per firefly"]
  glow --> pose
  glow --> haze["Haze<br>1/6 size"]
  fly -.->|read back| casting["Casting<br>on the processor"]
  pose --> scene["Scene<br>4x MSAA"]
  haze --> scene
  casting --> scene
  scene --> bright["Bright parts<br>half size"]
  bright --> bloom["Bloom<br>6 levels"]
  bright --> trail["Afterglow<br>half size"]
  scene --> present["Present<br>scope, display size"]
  bloom --> present
  trail --> present
```

- **Light is two numbers per pixel,** brightness and warmth, because the scope only shows shades of one green. `present.frag.glsl` turns the pair into colour: lantern light leans to lime and lamp light to jade. This halves the memory of a four-channel picture.
- **The scope is one shader.** Scanlines, flicker, grain and the dark round edge are drawn at display resolution. The original stacked a page filter and four overlays.
- **The scope turns itself down up close,** so the nearest fireflies do not burn out to white.
- **One uniform block** (`Frame` in `common.glsl`) carries what changes per frame. Its order must match `writeFrameBlock()`.
- **`shared.ts`** holds the numbers that both the page and the shaders need, so each is written once.

---

## 5. Memory Budget & Adaptive Quality (`src/quality.ts`)

The scene is capped at 1.5 million pixels and the canvas at 6 million. In a 1440×900 Retina window, worked out from the sizes it asks for:

| Texture | Memory |
| --- | --- |
| Scene while drawing (1549 × 968, 4 samples, light and depth) | 48.0 MB |
| Finished scene (`RG16F`) | 6.0 MB |
| Flight, now and one step ago | 5.2 MB |
| Bright parts, afterglow, bloom and haze | 5.2 MB |
| Poses | 2.6 MB |
| Light grid | 1.3 MB |
| **Total** | **about 68 MB** |

Buffers and the wing add about 2 MB. The browser's own canvas buffers are extra.

If frames average more than 21 ms over 60 frames, quality drops a step, down to 42% of the scene's width and height and 42% of the two better models' limits. At that lowest step the images take 20 MB. It steps back up after eight smooth spells in a row, at most three times. If the lowest step does not help, something else is limiting the speed, and full detail comes back.

### Measured Performance (8 GB M1, 1440×900 Retina)

Headless Chrome on Metal, on mains power:

| | Original | Upgraded, opening view | Upgraded, close | Upgraded, right inside |
| --- | --- | --- | --- | --- |
| Median frame, live | 16.7 ms | 16.7 ms | 16.7 ms | 16.6 ms |
| Frames over 20 ms | 0 of 299 | 0 of 299 | 0 of 299 | 1 of 299 |
| Median frame, drawn back to back | 3.5 ms | 12.6 ms | 12.2 ms | 9.1 ms |

16.7 ms is 60 frames a second, the limit of the screen. The script shrank from 587 KB to 52 KB, because three.js and threejs-toys are gone.

Not yet tested on Intel or Windows machines, in Safari or Firefox, on a real phone, or on a 120 Hz screen. There are no automated tests.

---

## 6. Settings Worth Changing

| Constant | File | Effect |
| --- | --- | --- |
| `COUNTS.SIDE` | `shared.ts` | How many fireflies there are: this number squared |
| `CLOSE_UPS` | `casting.ts` | How big a firefly must be to get a better model, and how many may have one |
| `CUTS` | `firefly.ts` | How finely each model is cut |
| `FLASH_STEPS`, `TOP_PACE` | `fly.frag.glsl` | Time between flashes, and top speed |
| `KEPT`, `CROWD_SHADES` | `glow.frag.glsl` | How far lantern light spreads, and how strongly clusters block the lamp |
| `HAZE` | `air.glsl` | How thick the air looks |
| `ALARM_PACE` | `common.glsl` | How fast a ring of alarm spreads |
| `IDLE_TURN` | `orbit.ts` | How fast the view turns by itself. 0 stops it |
| `MAX_SCENE_PIXELS`, `SLOW_FRAME_MS` | `quality.ts` | Limits on detail and memory, and how soon quality drops |

---

## 7. Codebase Structure

```text
swarm/
├── index.html                      # Hosts the full-window canvas
├── PLAN.md                         # What changed from the original, why, and the results
├── screenshots/
└── src/
    ├── main.ts                     # Start-up, clicks, window size and the frame loop
    ├── shared.ts                   # Numbers the page and the shaders both need
    ├── renderer.ts                 # The order everything is drawn in
    ├── swarm.ts                    # Flight, lantern clocks and the light grid
    ├── casting.ts                  # Which fireflies get which model
    ├── firefly.ts                  # The model, from formulas, at three levels of detail
    ├── wing.ts                     # Draws the wing's outline and veins
    ├── mesh.ts                     # One model on the graphics chip, drawn many times
    ├── orbit.ts                    # Turning, zooming, sliding and tapping
    ├── quality.ts                  # Pixel limits and the slow-machine fallback
    ├── draw.ts                     # The few ways this piece draws anything
    ├── gl.ts                       # WebGL2 set-up, programs, images and MSAA
    ├── vector.ts                   # 3D vector sums
    ├── style.css                   # Full-window canvas and the error notice
    └── shaders/
        ├── common.glsl             # Frame block, light grid and helpers, in every shader
        ├── noise.glsl              # psrdnoise3, gradient only
        ├── light.glsl              # Lamps, highlights and light from neighbours
        ├── surface.glsl            # What bodies and wings are made of
        ├── air.glsl                # Looking through lit haze
        ├── fly.frag.glsl           # One step of flight, clocks and alarm
        ├── crowd.{vert,frag}.glsl  # Drops fireflies into the light grid
        ├── glow.frag.glsl          # Spreads the light and shades the lamp
        ├── pose.frag.glsl          # Where each firefly is, faces, and how it is lit
        ├── haze.frag.glsl          # The air behind everything
        ├── backdrop.frag.glsl      # Puts the haze behind the scene
        ├── firefly.{vert,frag}.glsl # Bodies, and the movement of wings and legs
        ├── wing.frag.glsl          # See-through wings, close up
        ├── speck.frag.glsl         # Parts lit at their corners
        ├── halo.{vert,frag}.glsl   # The glow around a lit lantern
        ├── bloom.frag.glsl         # Bright parts, blurred down and back up
        ├── afterglow.frag.glsl     # The tube glowing on for a moment
        ├── present.frag.glsl       # The green scope
        └── fullscreen.vert.glsl    # One triangle that covers a target
```

---

## 8. Running Locally

Requires **Node.js 20.19+** (or 22.12+) and a browser with **WebGL2** and **`EXT_color_buffer_float`** support.

```bash
cd swarm
npm install
npm run dev
```

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run typecheck` | Run strict TypeScript type checking |
| `npm run build` | Type-check and build into `dist/` |
| `npm run preview` | Preview the production build locally |
