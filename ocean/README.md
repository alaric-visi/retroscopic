# Ocean

A real-time, zero-dependency WebGL2 + TypeScript phosphor sea rendered at 60 fps in **35 KB** of script: **three cascaded FFT wave tables** riding on the original swell formula, a **252,000-triangle procedural sea mesh** with no vertex buffers, a **roughness-aware moonlight path**, Jacobian-driven foam and spray, an aurora sky shared by the view and its reflections, the glowing wire grid, and a native-resolution green CRT shader.

![Ocean Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Foam, Wires & Moonlight**<br>![Foam, Wires and Moonlight](screenshots/foam-and-moonlight.png) | Native-pixel crop: lacy foam where the water is squeezed together, glints from the slope of each ripple, wires draped over the waves with their light spreading below the surface, and thin contour lines of equal height. |
| **Aurora & Moon**<br>![Aurora and Moon](screenshots/aurora-and-moon.png) | Native-pixel crop: rayed aurora curtains, a mottled moon, clouds, stars, scanlines, and the grid fading into haze at the horizon. |

There are no controls. The camera flies forward over the sea by itself, swaying gently.

---

## 1. Cascaded FFT Waves (`src/waves.ts`, `src/shaders/spectrum`, `evolve`, `fourier`, `ripple`)

The original ran an eight-step ray search through its sea formula for every pixel. This version works the waves out once per frame, in three `256 × 256` tables that every vertex and pixel then looks up.

Each table is a repeating square patch of sea. The bands of wavelengths do not overlap, so no wave is counted twice:

| Table | Patch width | Wavelengths | Moves the mesh | Shades the surface |
| --- | --- | --- | --- | --- |
| 0 | 61 units | 61 to 1.2 | yes, fading out by 220 units | yes |
| 1 | 7.3 units | 1.2 to 0.18 | yes, fading out by 28 units | yes |
| 2 | 1.1 units | 0.18 to 0.017 | no | yes |

Four shaders make them, writing all three tables at once (three layers of a texture array, `RGBA16F`):

1. **`spectrum`** runs once at start-up. It gives each wave a random phase and a strength that falls off as `k⁻⁴`, with most of the energy along the wind.
2. **`evolve`** moves every wave to the present moment using the deep-water dispersion relation, plus surface tension for the smallest ripples. Height and sideways movement are packed so that one transform handles both.
3. **`fourier`** is one step of a radix-2 Stockham inverse FFT. It runs 16 times: 8 along rows, 8 along columns.
4. **`ripple`** derives slope, foam and mean squared slope, then builds mipmaps. Foam appears where the Jacobian of the sideways movement shows water being squeezed together, and thins to about a third in 1.6 seconds.

---

## 2. Bufferless Sea Mesh (`src/shaders/sea.vert.glsl`)

- **No Stored Geometry**: 420 instanced triangle strips of 300 columns are placed from `gl_InstanceID` and `gl_VertexID` alone.
- **Widening Fan**: Ribbon spacing grows with distance, from 1.1 to 3,000 units ahead, so triangles stay a few pixels wide on screen.
- **Original Swell Kept**: The two longest octaves of the original formula still shape the big waves. The tables replace its smaller octaves.
- **Distance Fade**: Each band of waves stops moving the mesh before the triangles get too wide to follow it. Its slopes still show in the shading.
- **Infinite Far Plane**: `project()` in `common.glsl` builds the projection directly from the camera's axes, so there are no matrices.

---

## 3. Water, Wires & Spray (`src/shaders/sea.frag.glsl`, `src/shaders/spray.*`)

- **Filtered Roughness**: The tables store slope and slope squared. Where mipmapping hides ripples, the difference between the two becomes extra roughness, so far water shows a broad sheen instead of sparkling noise.
- **Reflection and Glow**: Fresnel reflection reads the sky at a blur level set by that roughness. Tall crests facing the moon let light through.
- **Moonlight Path**: A Beckmann-style highlight on the per-pixel normal breaks the moon's image into glints.
- **Wire Grid**: The original 4-unit grid and its travelling pulse, now with pixel-width antialiasing, light refracted through the water beneath, knots at the crossings, close-up ticks and running sparks.
- **Contour Lines**: Lines of equal height, drawn a pixel or two wide and faded out where they would crowd. A mistake in the original made these a flat fill.
- **Spray**: 14,000 candidate drops are thrown on ballistic paths from random spots near the camera. Only those over foam are drawn.

---

## 4. Shared Sky (`src/shaders/heavens.frag.glsl`, `src/shaders/sky.*`)

- **One Panorama, Two Uses**: `heavens` paints glow, three aurora curtains and moonlit cloud into a `1024 × 384` mipmapped `RG16F` picture (`R` = light, `G` = how much shows through). Both the view and the reflections read it.
- **Sliced Updates**: One quarter of the panorama is redrawn each frame, since the sky drifts slowly.
- **Sharp Detail on Top**: `sky` adds the moon and twinkling stars at scene resolution, dimmed by the clouds in front.

---

## 5. Render Pipeline (`src/renderer.ts`, `src/shaders/present.frag.glsl`)

The scene uses a **two-channel `RG16F` signal format** (`R` = phosphor signal, `G` = heat, which turns the tube white). Colour is added only in the last pass. A frame takes 34 draw calls, 18 of them for the wave tables.

```mermaid
flowchart LR
  Waves["1. Wave Tables (3 x 256^2 RGBA16F)<br/>Evolve -> 16 FFT Steps -> Slopes and Foam"] --> Scene
  Heavens["2. Sky Panorama (1024x384 RG16F)<br/>Glow, Aurora, Cloud, 1/4 per Frame"] --> Scene
  Scene["3. Scene (4x MSAA RG16F)<br/>Sea Mesh, Moon and Stars, Spray"] --> Bloom["4. 6-Level Bloom Pyramid (RG16F)<br/>Threshold -> Downsample -> Additive Upsample"]
  Scene --> Present["5. CRT Present (Native Display Res)<br/>Clamped Sharpen, Phosphor, Scanlines, Sweep"]
  Bloom --> Present
```

- **CRT in One Shader**: Sharpening clamped to neighbouring pixels, a green-to-white phosphor response, scanlines three CSS pixels apart, the original's sweeping beam and torn rows, flicker, grain and vignette.
- **Shared Frame Block**: Time, camera and scene size reach every shader through one uniform buffer. Its order must match in `renderer.ts` and `common.glsl`.
- **Time-Driven Motion**: The camera and waves depend only on elapsed time. Foam is the only thing carried over from earlier wave states.
- **Reduced Motion Support (`main.ts`)**: Honors `prefers-reduced-motion: reduce` by slowing time to `0.15×` (`CALM_PACE`).
- **Failure Handling (`main.ts`)**: Shows a notice if WebGL2 or half-float targets are missing, and reloads after a graphics reset.

---

## 6. Memory Budget & Adaptive Quality (`src/quality.ts`)

| Allocation | Size at full quality |
| --- | --- |
| 4× MSAA colour and depth | 64 MB |
| Resolved scene | 8 MB |
| Bloom pyramid | 2.7 MB |
| Wave tables | 8.9 MB |
| Sky panorama | 2.1 MB |
| **Total** | **86 MB** |

- **Pixel Caps**: The display buffer is capped at 6,000,000 pixels and the scene at 2,000,000, so a 5K window needs no more memory than a laptop screen.
- **Resolution + Mesh Scaling**: `Quality` averages 60 frames at a time. When they stay slower than `21 ms`, it lowers the resolution, sea ribbons and spray together, through five steps down to `0.42×`. It steps back up when headroom returns.

### Measured Performance (8 GB M1, 1440×900 Retina)

Measured in headless Chrome against the previous Three.js version of this piece:

| Metric | Original | Upgraded WebGL2 (`ocean`) |
| --- | --- | --- |
| Frame time (median) | 64 ms (about 15 fps) | **11 ms** (**6 ms** at min quality) |
| Frame time (5K window) | not measured | **12 ms** |
| Live playback | not measured | **60 fps**, none of 600 frames over 20 ms |
| Scene pixels | 5.2M uncapped | **≤ 2.0M**, 4× MSAA |
| Allocated GPU memory | almost none | **86 MB** (24 MB at min quality) |
| Script bundle | Three.js + piece | **35 KB** (zero runtime dependencies) |

Frame times wait for the graphics chip after every frame. Memory leaves out the window's own buffers. Not yet tested on Intel or Windows machines, Safari, Firefox or a real phone.

---

## 7. Settings Worth Changing

| Constant | File | Effect |
| --- | --- | --- |
| `SPEED`, `EYE_HEIGHT`, `PITCH` | `camera.ts` | Flight speed (negative flies backwards, as the original did), height and tilt |
| `STRENGTH` | `spectrum.frag.glsl` | How rough the wind waves are |
| `WIND`, `MOON` | `common.glsl` | Directions of the wind and the moon |
| `BREAKS_AT`, `FOAM_LIFE` | `ripple.frag.glsl` | How easily waves break, and how long foam lasts |
| `CELL`, `CONTOURS` | `sea.frag.glsl` | Grid spacing, and contour lines per unit of height |
| `SEA_ROWS`, `SEA_COLUMNS`, `SPRAY` | `renderer.ts` | Mesh density and number of drops |
| `MAX_SCENE_PIXELS` | `quality.ts` | Main control over speed and memory |

`TABLE_SIZE` and `TABLES` appear in both `waves.ts` and `common.glsl` and must match.

---

## 8. Codebase Structure

```text
ocean/
├── index.html                   # Fullscreen #canvas host
├── package.json                 # Zero-runtime-dependency Vite + TypeScript config
├── tsconfig.json                # Strict ES2022 bundler config
├── PLAN.md                      # What was planned, what changed and why
├── screenshots/                 # Captured WebGL2 frames
└── src/
    ├── main.ts                  # WebGL2 boot, notices, reduced-motion pacing, resize & rAF loop
    ├── camera.ts                # Camera position and axes from the time alone
    ├── waves.ts                 # Wave tables: spectrum, FFT, slopes & foam
    ├── renderer.ts              # 5-stage pipeline (waves -> sky panorama -> scene -> bloom -> CRT)
    ├── quality.ts               # Pixel caps, adaptive resolution & detail scaler
    ├── draw.ts                  # Vertex-less fullscreen fill & instanced strip helpers
    ├── gl.ts                    # WebGL2 context, programs, layered / MSAA targets & ping-pong Pair
    ├── style.css                # Fullscreen canvas & error notice layout
    └── shaders/
        ├── common.glsl          # Frame UBO, wave constants, projection, sky mapping & noise
        ├── spectrum.frag.glsl   # Starting strength and phase of every wave (runs once)
        ├── evolve.frag.glsl     # Moves each wave to the present moment
        ├── fourier.frag.glsl    # One radix-2 Stockham inverse FFT step
        ├── ripple.frag.glsl     # Slopes, Jacobian foam & mean squared slope
        ├── sea.{vert,frag}.glsl # Procedural mesh, original swell, water, foam & wire grid
        ├── heavens.frag.glsl    # Glow, aurora & cloud panorama
        ├── sky.{vert,frag}.glsl # Moon & stars over the panorama
        ├── spray.{vert,frag}.glsl # Ballistic drops over foam
        ├── fullscreen.vert.glsl # Vertex-less fullscreen triangle
        ├── bloom.frag.glsl      # 6-level thresholded downsample & additive upsample
        └── present.frag.glsl    # Clamped sharpen, phosphor response, scanlines, sweep & grain
```

---

## 9. Running Locally

Requires **Node.js 20.19+** (or 22.12+) and a browser with **WebGL2** and **`EXT_color_buffer_float`** support.

```bash
cd ocean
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
