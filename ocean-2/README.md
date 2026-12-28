# Ocean 2

A real-time, zero-dependency WebGL2 + TypeScript sunset at sea, rendered at 60 fps in **43 KB** of script: **three cascaded FFT wave tables** riding on the original's eight swells, a **136,000-triangle procedural sea mesh** with no vertex buffers, **ray-marched clouds** shared by the sky and its reflections, a **roughness-aware sun path**, Jacobian-driven foam, spindrift, and a native-resolution green CRT shader.

![Ocean 2 Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Sun Path & Foam**<br>![Sun Path and Foam](screenshots/sun-path-and-foam.png) | Native-pixel crop: glints from the slope of each ripple, crests that hide the water behind them, and lacy foam where the water is squeezed together. |
| **Clouds & Stars**<br>![Clouds and Stars](screenshots/clouds-and-stars.png) | Native-pixel crop, facing away from the sun: cumulus lit from the side, shadowed underneath, with stars and high wisps behind. |
| **From Above**<br>![From Above](screenshots/from-above.png) | Dragged up to look down on the water: old foam drawn into streaks, gusts that ruffle the surface, and the sun path breaking up on the swells. |

**Controls:** drag to orbit, from just above the crests to straight overhead. Left alone, the view sways gently.

### Before & After

The opening view of each version, 20 seconds in, in the same 1440×900 window:

| Original (Three.js) | Upgraded WebGL2 |
| --- | --- |
| ![Original version](screenshots/original-version.png) | ![Upgraded opening view](screenshots/opening-view.png) |

The original drew its waves on a flat sheet. They are now real shapes that rise and hide each other. Its foam was strongest on flat water, which put a haze over everything, and its opening view cut off the top of the sun. Both are fixed.

---

## 1. Cascaded FFT Waves (`src/waves.ts`, `src/shaders/spectrum`, `evolve`, `fourier`, `ripple`)

Distances are in metres. The original's eight swells (`swell.glsl`) are kept, and thousands of wind waves are added from three `256 × 256` tables, worked out once per frame. The bands of wavelengths do not overlap, so no wave is counted twice:

| Table | Patch width | Wavelengths | Moves the mesh | Shades the surface |
| --- | --- | --- | --- | --- |
| 0 | 211 m | 211 to 4.8 m | yes, until rows are 14 m apart | yes |
| 1 | 29 m | 4.8 to 0.68 m | yes, until rows are 1 m apart | yes |
| 2 | 4.1 m | 0.68 to 0.06 m | no | yes |

1. **`spectrum`** runs once at start-up and gives each wave a random phase, and a strength that falls off as `k⁻⁴`.
2. **`evolve`** moves every wave to the present moment using the deep-water dispersion relation.
3. **`fourier`** is one step of a radix-2 Stockham inverse FFT. It runs 16 times: 8 along rows, 8 along columns.
4. **`ripple`** derives slope, foam and mean squared slope, then builds mipmaps. Foam appears where the Jacobian of the sideways movement shows water being squeezed together.

---

## 2. Screen-Fitted Sea Mesh (`src/shaders/sea.vert.glsl`)

- **No Stored Geometry**: 340 instanced triangle strips of 200 columns are placed from `gl_InstanceID` and `gl_VertexID` alone.
- **Fitted to the View**: Rows run from the depth at the bottom of the picture to the depth at the top, or to 20 km when the horizon shows. Triangles stay a few pixels wide from any angle, including straight down.
- **Fade by Spacing**: Each wave stops moving the mesh once rows are too far apart to follow it. Its slope still shows in the shading, and later becomes roughness.

---

## 3. Water, Foam & Spindrift (`src/shaders/sea.frag.glsl`, `src/shaders/spindrift.*`)

- **Filtered Roughness**: Ripples and swells too small for a pixel widen the highlight instead of sparkling.
- **Sun Path**: A Beckmann highlight, dimmed when cloud crosses the sun.
- **Reflection**: Fresnel reflection reads the sky at a blur level set by the roughness.
- **Light Through Crests**: Raised water glows when it stands between the eye and the sun.
- **Foam**: Fresh foam from the wave tables plus old foam drawn into streaks down the wind, both shown as a lacy net.
- **Gusts & Mist**: Patches of ruffled water move with the wind, and drifting mist takes its light from the horizon behind it.
- **Spindrift**: 12,000 candidate puffs are thrown from random spots. Only those over breaking crests are drawn.

---

## 4. Shared Sky (`src/shaders/heavens.frag.glsl`, `src/shaders/sky.*`)

- **One Panorama, Two Uses**: `heavens` paints dusk glow, high wisps and clouds into a `3072 × 768` mipmapped `RG16F` picture (`R` = light, `G` = how much shows through). Both the view and the reflections read it.
- **Sliced Updates**: 1/64 of the panorama is redrawn each frame, about once a second in all.
- **Two-Speed Ray March**: Long strides through clear air, steps a fifth as long near a cloud. Three samples towards the sun shade each step.
- **Baked Noise (`src/billows.ts`)**: A repeating `128³` `RGBA8` block made at start-up: heaped shapes, finer curls, and two plain noises that the sea uses too.
- **Sharp Detail on Top**: `sky` adds the sun's disc, shafts of light and stars at scene resolution, hidden by the clouds in front.

---

## 5. Render Pipeline (`src/renderer.ts`, `src/shaders/present.frag.glsl`)

The scene uses a **two-channel `RG16F` signal format** (`R` = phosphor signal, `G` = heat, which turns the tube white). Colour is added only in the last pass. A frame takes 34 draw calls, 18 of them for the wave tables.

```mermaid
flowchart LR
  Waves["1. Wave Tables (3 x 256^2 RGBA16F)<br/>Evolve -> 16 FFT Steps -> Slopes and Foam"] --> Scene
  Billows["Baked Noise (128^3 RGBA8)<br/>Once at Start-up"] --> Heavens
  Billows --> Scene
  Heavens["2. Sky Panorama (3072x768 RG16F)<br/>Glow, Wisps, Clouds, 1/64 per Frame"] --> Scene
  Scene["3. Scene (4x MSAA RG16F)<br/>Sea Mesh, Sun and Stars, Spindrift"] --> Bloom["4. 6-Level Bloom Pyramid (RG16F)<br/>Threshold -> Downsample -> Additive Upsample"]
  Scene --> Present["5. CRT Present (Native Display Res)<br/>Clamped Sharpen, Phosphor, Scanlines, Mask"]
  Bloom --> Present
```

- **CRT in One Shader**: The original's page filter and four overlay layers became one pass: phosphor response, creeping scanlines three CSS pixels apart, flicker, grain and the round mask.
- **Shared Frame Block**: Time, camera and scene size reach every shader through one uniform buffer. Its order must match in `renderer.ts` and `common.glsl`.
- **Reduced Motion Support (`main.ts`)**: Honors `prefers-reduced-motion: reduce` by slowing time to `0.15×` (`CALM_PACE`).
- **Failure Handling (`main.ts`)**: Shows a notice if WebGL2 or half-float targets are missing, and reloads after a graphics reset.

---

## 6. Memory Budget & Adaptive Quality (`src/quality.ts`)

| Allocation | Size at full quality |
| --- | --- |
| 4× MSAA colour and depth | 64 MB |
| Sky panorama | 12.6 MB |
| Baked noise | 9.6 MB |
| Wave tables | 8.9 MB |
| Resolved scene | 8 MB |
| Bloom pyramid | 2.7 MB |
| **Total** | **106 MB** |

- **Pixel Caps**: The display buffer is capped at 6,000,000 pixels and the scene at 2,000,000, so a 5K window needs no more memory than a laptop screen.
- **Resolution + Mesh Scaling**: `Quality` averages 60 frames at a time. When they stay slower than `21 ms`, it lowers the resolution, sea rows and spindrift together, through five steps down to `0.42×`. It steps back up when headroom returns.

### Measured Performance (8 GB M1, 1440×900 Retina)

Measured in headless Chrome, with other programs running, against the previous Three.js version of this piece:

| Metric | Original | Upgraded WebGL2 (`ocean-2`) |
| --- | --- | --- |
| Frame time (median) | **6 ms** | **13 ms** (**7 ms** at min quality) |
| Frame time (5K window) | not measured | **14 ms** |
| Live playback | 60 fps | **60 fps**, none of 600 frames over 20 ms |
| Scene pixels | 5.2M uncapped | **≤ 2.0M**, 4× MSAA |
| Graphics memory | about 170 MB (estimated), grows with the window | **106 MB** (44 MB at min quality) |
| Script bundle | 512 KB | **43 KB** (zero runtime dependencies) |

Frame times wait for the graphics chip after every frame. The new memory figure leaves out the window's own buffers. The original's is worked out from the size of its anti-aliased window. Not yet tested on Intel or Windows machines, Safari, Firefox or a real phone.

---

## 7. Settings Worth Changing

| Constant | File | Effect |
| --- | --- | --- |
| `START`, `RADIUS` | `camera.ts` | Opening view, and distance from the middle |
| `SWELL`, `SWELL_HEIGHT` | `swell.glsl` | The eight long waves |
| `STRENGTH` | `spectrum.frag.glsl` | How rough the wind waves are |
| `WIND`, `SUN` | `common.glsl` | Directions of the wind and the sun |
| `BREAKS_AT`, `FOAM_LIFE` | `ripple.frag.glsl` | How easily waves break, and how long foam lasts |
| `edge` in `insideAt` | `heavens.frag.glsl` | How much cloud there is: lower for more |
| `EXPOSURE` | `present.frag.glsl` | Overall brightness |
| `SEA_ROWS`, `SEA_COLUMNS`, `SPINDRIFT` | `renderer.ts` | Mesh density and number of puffs |
| `MAX_SCENE_PIXELS` | `quality.ts` | Main control over speed and memory |

`TABLE_SIZE` and `TABLES` appear in both `waves.ts` and `common.glsl` and must match. So must the width of `HEAVENS` in `renderer.ts` and `HEAVENS_TEXEL` in `sea.frag.glsl`.

---

## 8. Codebase Structure

```text
ocean-2/
├── index.html                   # Fullscreen #canvas host and drag hint
├── package.json                 # Zero-runtime-dependency Vite + TypeScript config
├── tsconfig.json                # Strict ES2022 bundler config
├── PLAN.md                      # What was planned, what changed and why
├── screenshots/                 # Captured frames, including one of the original version
└── src/
    ├── main.ts                  # WebGL2 boot, notices, reduced-motion pacing, resize & rAF loop
    ├── camera.ts                # Pointer-drag orbit with coasting and idle sway
    ├── waves.ts                 # Wave tables: spectrum, FFT, slopes & foam
    ├── billows.ts               # Bakes the block of noise at start-up
    ├── renderer.ts              # 5-stage pipeline (waves -> sky panorama -> scene -> bloom -> CRT)
    ├── quality.ts               # Pixel caps, adaptive resolution & detail scaler
    ├── draw.ts                  # Vertex-less fullscreen fill & instanced strip helpers
    ├── gl.ts                    # WebGL2 context, programs, layered / MSAA targets & ping-pong Pair
    ├── style.css                # Fullscreen canvas, hint & error notice layout
    └── shaders/
        ├── common.glsl          # Frame UBO, wave constants, sun, projection, sky mapping & noise
        ├── swell.glsl           # The original's eight swells, shared by sea and spindrift
        ├── spectrum.frag.glsl   # Starting strength and phase of every wave (runs once)
        ├── evolve.frag.glsl     # Moves each wave to the present moment
        ├── fourier.frag.glsl    # One radix-2 Stockham inverse FFT step
        ├── ripple.frag.glsl     # Slopes, Jacobian foam & mean squared slope
        ├── billows.frag.glsl    # Heaped, curled and plain noise (runs once per layer)
        ├── sea.{vert,frag}.glsl # Screen-fitted mesh, water, foam & mist
        ├── heavens.frag.glsl    # Glow, wisps & ray-marched cloud panorama
        ├── sky.{vert,frag}.glsl # Sun, shafts & stars over the panorama
        ├── spindrift.{vert,frag}.glsl # Spray torn off breaking crests
        ├── fullscreen.vert.glsl # Vertex-less fullscreen triangle
        ├── bloom.frag.glsl      # 6-level thresholded downsample & additive upsample
        └── present.frag.glsl    # Clamped sharpen, phosphor response, scanlines, mask & grain
```

---

## 9. Running Locally

Requires **Node.js 20.19+** (or 22.12+) and a browser with **WebGL2** and **`EXT_color_buffer_float`** support.

```bash
cd ocean-2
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
