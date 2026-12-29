# Torus Knot

A real-time, zero-dependency WebGL2 + TypeScript piece: a **woven metal knot** around a tube of light, turning inside a **ball race** and a **twisted cable**, seen through a green scope. Plated spheres and cut glass hang around it. It draws about **1.36 million triangles** a frame, shadows included, from **48 KB** of script (19 KB gzipped), with no image or model files.

![Torus Knot Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **The Weave**<br>![The weave](screenshots/weave.png) | Native-pixel crop, zoomed in: ribbons of twisted wire pass over and under each other, held by a studded clasp. The original's fractal glows in the gaps. |
| **Ball Race & Cable**<br>![Ball race and cable](screenshots/ball-race.png) | Native-pixel crop, zoomed in: mirrored balls roll over a strip of light, with the cable and one of its ferrules in front. |
| **Plates**<br>![Plates](screenshots/plates.png) | Native-pixel crop, zoomed in: a sphere's separate plates, etched with the fractal, lift in slow waves. |
| **Cut Glass**<br>![Cut glass](screenshots/cut-glass.png) | Native-pixel crop: light bends and bounces inside the octahedron. |

**Controls:** drag to look around, and scroll or pinch to zoom. Left alone, the camera circles the knot, slowly drawing back and closing in again.

### Before & After

Both are three seconds in.

| Original | Upgraded |
| --- | --- |
| ![Original version](screenshots/original-version.png) | ![Upgraded version](screenshots/opening-view.png) |

[PLAN.md](PLAN.md) has the full list of what changed and why.

---

## 1. The Scene (`src/scene.ts`, `src/view.ts`)

One list in `scene.ts` holds every piece: its model, how it is finished, and where it is at a given time.

- **The shapes and spins are the original's:** a knot, two rings, two spheres, an octahedron and a dodecahedron.
- **Nothing touches.** In the original, shapes passed through each other. Here the inner ring is wider and centred on the knot, and the small solids all sit at one distance, between the two rings.
- **Speed is the same on any screen.** Everything is worked out from the time, not from the number of frames. It runs at about a third of the speed for people who ask their system for less motion.
- **The camera follows the original's path.** Its lens also widens and narrows over 64 seconds, because the knot is hard to make out from close up.

---

## 2. The Models (`src/knot.ts`, `src/rings.ts`, `src/solids.ts`)

Every model is built from formulas when the page loads, then stays on the graphics chip.

| Piece | How it is made | Triangles |
| --- | --- | --- |
| Knot | 16 ribbons, 8 each way, and 12 clasps with 10 studs each | 415,104 |
| Outer ring | 4 twisted wires and 36 ferrules | 96,768 |
| Inner ring | Two rails with 216 teeth each, and 84 balls | 78,912 |
| Spheres | 252 plates each, 12 with five sides and the rest with six | 38,232 each |
| Light inside the knot and spheres | A plain tube and two plain balls. The shader does the rest | 21,216 |
| Octahedron and dodecahedron | An octahedron with trimmed corners and edges (26 faces), and a dodecahedron with 8 of its 20 corners trimmed (20 faces) | 92 and 68 |

- **`spine.ts`** measures a curve so that things can be spaced evenly along it. The knot and both rings are outlines swept along one.
- **The weave is exact.** Ribbons going one way rise at each crossing just where those going the other way dip.
- **`convex.ts`** carves solids out of flat cuts. Plates, gems, studs and teeth are all made this way.
- **Creases are shaded once, at start-up.** Each corner of the weave stores how much of its surroundings is hidden by other turns of the knot.

---

## 3. Light (`src/shaders/`)

- **The fractal** (`fold.glsl`) is the original's, which came out almost black. The lines that space folds onto are now drawn as glowing threads, on four skins one inside another, so they slide past each other as the view turns.
- **The knot lights the scene.** 24 points along it act as lamps, worked out per corner rather than per pixel to keep it cheap. Two pulses run round the knot in opposite directions.
- **One lamp casts real shadows,** from behind the piece, through a 2048 × 2048 shadow map. Metal and glass also reflect a dim studio of soft strip lights.
- **The glass is traced** (`gem.frag.glsl`). Each line of sight bends going in and bounces up to five times off the insides of the faces.
- **Haze is followed in 20 steps** along each line of sight, at a quarter of the scene's width and height. 1,400 specks of dust drift through it.

---

## 4. Render Pipeline (`src/renderer.ts`)

```mermaid
flowchart LR
  shadow["Shadow<br>2048 x 2048"] --> scene["Scene<br>4x MSAA"]
  shadow --> haze["Haze<br>1/4 size"]
  scene -->|depth| haze
  scene --> bloom["Bloom<br>6 levels"]
  scene --> present["Present<br>scope, display size"]
  haze --> present
  bloom --> present
```

- **Light is two numbers per pixel,** brightness and warmth, because the scope only shows shades of one green. `present.frag.glsl` turns the pair into colour: the knot's light leans to lime and lamplight to jade.
- **The scope is one shader.** Scanlines, flicker, grain and the dark round edge are drawn at display resolution. The original stacked a page filter and four overlays.
- **One uniform block** (`Frame` in `common.glsl`) carries what changes per frame. Its order must match `writeFrameBlock()`.
- **`shared.ts`** holds the numbers that both the page and the shaders need, so each is written once.

---

## 5. Memory Budget & Adaptive Quality (`src/quality.ts`)

The scene is capped at 1.55 million pixels and the canvas at 6 million, so a 2560×1440 Retina window needs no more memory than a small one. In a 1440×900 Retina window, worked out from the sizes it asks for:

| Held on the graphics chip | Memory |
| --- | --- |
| Scene while drawing (1575 × 984, 4 samples, light and depth) | 49.6 MB |
| Finished scene, light and depth | 12.4 MB |
| Shadow map | 8.4 MB |
| Bloom and haze | 2.5 MB |
| Models | 25.4 MB |
| **Total** | **about 98 MB** |

The browser's own canvas buffers are extra.

If frames average more than 21 ms over 60 frames, quality drops a step, down to 42% of the scene's width and height. At that lowest step the images take 20 MB instead of 73 MB. It steps back up after eight smooth spells in a row, at most three times. If the lowest step does not help, something else is limiting the speed, and full detail comes back.

### Measured Performance (8 GB M1, 1440×900 Retina)

Headless Chrome on Metal, on battery:

| | Original | Upgraded |
| --- | --- | --- |
| Median frame, live | 16.7 ms | 16.7 ms |
| Frames over 20 ms | 0 of 179 | 0 of 580 |
| Median frame, drawn back to back | 1.2 ms | 7.4 to 8.2 ms over a minute of the camera's path |
| Slowest batch, drawn back to back | 1.3 ms | 10.3 ms |

16.7 ms is 60 frames a second, the limit of the screen. The original's back-to-back figures leave out its page filter and overlays, which the browser draws separately. The script shrank from 467 KB to 48 KB, because three.js is gone.

Not yet tested on Intel or Windows machines, in Safari or Firefox, on a real phone, or on a 120 Hz screen. There are no automated tests.

---

## 6. Settings Worth Changing

| Constant | File | Effect |
| --- | --- | --- |
| `RIBBONS`, `TURNS` | `knot.ts` | How many ribbons go each way, and how tightly they wind |
| `NARROWEST` | `knot.ts` | How thin ribbons get between clasps. Lower shows more light |
| `COUNTS.CLASPS` | `shared.ts` | How many clasps hold the weave. `BAY_LENGTH` in `core.frag.glsl` must change with it |
| `BALLS`, `TEETH` | `rings.ts` | How many balls and teeth the inner ring has |
| `CUTS` | `solids.ts` | How finely the spheres are divided into plates |
| `DRIFT` | `scene.ts` | How far, and how fast, the fractal changes |
| `BOUNCES`, `BEND` | `gem.frag.glsl` | How long light is followed through the glass, and how sharply it bends |
| `YAW_PACE`, `WIDE_LENS` | `view.ts` | How fast the camera circles, and how far it draws back |
| `MAX_SCENE_PIXELS`, `SLOW_FRAME_MS` | `quality.ts` | Limits on detail and memory, and how soon quality drops |

---

## 7. Codebase Structure

```text
torus-knot/
├── index.html                      # Hosts the full-window canvas
├── PLAN.md                         # What changed from the original, why, and the results
├── screenshots/
└── src/
    ├── main.ts                     # Start-up, window size and the frame loop
    ├── shared.ts                   # Numbers the page and the shaders both need
    ├── scene.ts                    # Every piece, how it turns, and the knot's lamps
    ├── view.ts                     # The camera's path, dragging, zooming and matrices
    ├── renderer.ts                 # The order everything is drawn in
    ├── knot.ts                     # The weave, its clasps and the tube of light
    ├── rings.ts                    # The ball race and the cable
    ├── solids.ts                   # Plated spheres and cut glass
    ├── spine.ts                    # Curves that things are spaced along
    ├── convex.ts                   # Solids carved out of flat cuts
    ├── mesh.ts                     # Builds models and puts them on the graphics chip
    ├── quality.ts                  # Pixel limits and the slow-machine fallback
    ├── draw.ts                     # The few ways this piece draws anything
    ├── gl.ts                       # WebGL2 set-up, programs, images and MSAA
    ├── vector.ts                   # 3D vector sums
    ├── style.css                   # Full-window canvas and the error notice
    └── shaders/
        ├── common.glsl             # Frame block and helpers, in every shader
        ├── light.glsl              # Shadows, the studio, highlights and the knot's light
        ├── fold.glsl               # The fractal, as threads and as etching
        ├── solid.{vert,frag}.glsl  # Metal, plates, balls and lamps
        ├── core.frag.glsl          # The light inside the knot and the spheres
        ├── gem.frag.glsl           # Cut glass
        ├── mote.{vert,frag}.glsl   # Dust in the air
        ├── haze.frag.glsl          # Lit air
        ├── shadow.frag.glsl        # Depth only, seen from the lamp
        ├── bloom.frag.glsl         # Bright parts, blurred down and back up
        ├── present.frag.glsl       # The green scope
        └── fullscreen.vert.glsl    # One triangle that covers a target
```

---

## 8. Running Locally

Requires **Node.js 20.19+** (or 22.12+) and a browser with **WebGL2** and **`EXT_color_buffer_float`** support.

```bash
cd torus-knot
npm install
npm run dev
```

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run typecheck` | Run strict TypeScript type checking |
| `npm run build` | Type-check and build into `dist/` |
| `npm run preview` | Preview the production build locally |
