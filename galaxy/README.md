# Galaxy (Retroscope)

A real-time, zero-dependency WebGL2 + TypeScript volumetric fractal nebula rendered at 60 fps through **3D guide-volume importance marching**, **quarter-resolution Halton-jittered temporal reprojection**, **~80,000 GPU-seeded volumetric stars and distant island galaxies**, an interactive **`Ctrl/Cmd+L` live GLSL shader editor**, and a native-resolution green-amber-white CRT phosphor shader.

![Galaxy Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Interactive Orbit & Hot Knots**<br>![Dragged Orbit View](screenshots/dragged-orbit.png) | Pointer-dragged orbital view showing the blazing white-gold galactic core, smooth unbanded emerald-to-amber fractal filaments, 65,536 volumetric stars embedded directly inside the gas threads (with true parallax and gas occlusion), and 14,000 background sky stars. |
| **Live GLSL Shader Editor (`Ctrl/Cmd+L`)**<br>![Live Shader Editor](screenshots/live-editor.png) | Built-in live editor exposing `shaders/galaxy.glsl` over the active nebula. Pausing typing for 1 second recompiles the marcher, rebuilds the `128³` 3D guide volume, and re-runs the GPU hill-climbing star seeder — keeping the last working galaxy alive on syntax error. |

---

## 1. Volumetric Fractal & Adaptive Guide-Volume Marching (`src/shaders/galaxy.glsl`, `src/shaders/guide.frag.glsl`)

The nebula is defined by a 12-iteration 3D Kali-style folding fractal (`swirls(vec3 p)`):

- Iterations `0..8` build the broad swirling filaments (`exp(-19.0 * abs(dot(p, centre)))`), while iterations `9..11` carve finer high-frequency threads (`exp(-32.0 * abs(dot(p, centre)))`).
- Optical density scales nonlinearly via `opacity(matter) = (exp(2.0 * matter) - 1.0) / 11.0`, so dense knots self-occlude and glow amber-to-white while faint haze stays translucent.
- A distance `spotlight()` gently dims foreground haze right in front of the lens and attenuates the far half of the galaxy so the blazing core and foreground threads lead the composition.

### Startup `128³` 3D Guide Volume (`createVolume`, `guide.frag.glsl`)

Because the fractal's shape is static and only the camera moves, `Renderer.createGalaxy()` bakes a `128 × 128 × 128` `R16F` 3D texture once at startup (~60 ms total):

- Each voxel evaluates `24` jittered Monte-Carlo samples of `brightness(swirls(p))` and stores their root-mean-square (`richness(p)`).
- During raymarching (`march()`), every step computes an adaptive stride:
  $$\text{stride} = \text{clamp}\!\left(\frac{0.16}{\sqrt{\text{richness}(\mathbf{p}) + 10^{-4}}},\; 0.03,\; 0.9\right)$$
  Rays take tight `0.03` steps inside dense glowing threads and leap `0.9` units across empty space — halving integration error in hot knots against a 1,000-step reference at half the cost of uniform stepping.

---

## 2. Quarter-Res Jittered Raymarch & Temporal Reprojection (`src/shaders/march.frag.glsl`, `src/shaders/resolve.frag.glsl`)

Raymarching a 12-iteration volumetric fractal at full Retina resolution every frame takes ~124 ms (8 fps) on an M1. Instead, `galaxy` decouples raymarch cost from output resolution:

1. **Half-Width × Half-Height Jittered March (`march.frag.glsl`)**: Evaluates only **1/4 of the scene pixels** per frame (`MARCH_SHRINK = 2`), offset by a 16-frame Halton `(2, 3)` sub-pixel sequence (`uJitter`) and golden-ratio interleaved gradient noise dithering (`fract(still + uFrame * 0.61803399)`). Output is `RGBA16F`: `(gasLight, hotLight, weightedMeanDepth, transmittance)`.
2. **Depth-Guided Temporal Resolve (`resolve.frag.glsl`)**:
   - Computes the previous frame's screen UV (`previousPosition(current.z)`) by reprojecting each pixel's weighted mean gas depth from `uView` into `uLastView`.
   - Samples the full-resolution `RGBA16F` history buffer with a **5-tap Catmull-Rom filter** (`sharpSample`) instead of bilinear filtering to prevent cumulative blurring across frames.
   - Clamps history to the `3 × 3` neighborhood's `mean ± 3σ` variance box (`TOLERANCE = 3.0`) to reject disoccluded ghosts, then blends with `NEW_LIGHT = 0.09 * closest`. Within a fraction of a second, every full-res pixel accumulates dozens of sub-pixel samples.

---

## 3. ~80,000 GPU-Seeded Volumetric Stars, Sky & Island Galaxies (`src/shaders/seed.frag.glsl`, `src/renderer.ts`)

All stars and distant galaxies are rendered with zero CPU vertex buffers (`gl.drawArrays(gl.POINTS, 0, count)` using `gl_VertexID`):

- **65,536 Gas-Embedded Stars (`SEED_GRID = 256`, `seed.frag.glsl`, `seeded-star.vert.glsl`)**: Placed once at startup (and regenerated on live shader edits) via a `256 × 256` `RGBA16F` GPU hill-climbing pass. Each star samples 20 random points on a shell (`r ∈ [1, 13]`) to find the densest spot, then runs 20 exponentially shrinking local hill-climbing steps (`0.4 * exp2(-k * 0.25)`) to lock onto the exact spine of a fractal gas thread. At render time, each star is occluded by the volumetric gas's depth and transmittance (`visibility(view)`), so foreground gas hides stars behind it while stars inside threads slide past each other with true 3D parallax.
- **14,000 Background Sky Stars (`sky-star.vert.glsl`)**: Distributed across the celestial sphere with a denser galactic band, turning with the camera and occluded by foreground gas transmittance.
- **260 Distant Island Galaxies (`island.vert.glsl`, `island.frag.glsl`)**: Small tilted procedural spirals scattered in the deep background.

---

## 4. Multi-Pass Half-Float Pipeline & Live Editor (`src/renderer.ts`, `src/editor.ts`)

```mermaid
flowchart LR
  Startup["Startup / Live Edit (~60 ms)<br/>128^3 R16F Guide Volume + 256x256 Hill-Climbing Star Seeds"] --> March
  Startup --> Stars
  March["1. Quarter-Res March (RGBA16F)<br/>90 Adaptive Steps + Halton Jitter + IGN Dither"] --> Resolve
  Resolve["2. Temporal Resolve (Full-Res RGBA16F Ping-Pong)<br/>Depth Reprojection + 5-Tap Catmull-Rom + 3-Sigma Clamp"] --> Stars
  Stars["3. Copy + Additive Points (RG16F)<br/>260 Island Galaxies + 14k Sky Stars + 65.5k Seeded Stars"] --> Bloom["4. 6-Level Bloom Pyramid (RG16F)<br/>Threshold 0.25 -> Downsample -> Additive Upsample"]
  Stars --> Present["5. CRT Present (Native Display Res)<br/>Unsharp Mask, Green-Amber-Gold-White Tube, Scanlines, Sweep, Grain"]
  Bloom --> Present
```

- **CRT Phosphor & Unsharp Mask (`present.frag.glsl`)**: Applies a subtle 4-neighbor unsharp mask (`SHARPEN = 0.6`), adds `0.35×` bloom, and maps `(signal, heat)` through a continuous green (`PHOSPHOR`) $\to$ `AMBER` $\to$ `GOLD` $\to$ `WHITE_HOT` (`vec3(0.99, 0.97, 0.84)`) tube curve, followed by 3-CSS-pixel beam-spread scanlines, a slow vertical sweep, vignette, animated grain, and gentle 47 Hz flicker.
- **Live GLSL Editor (`editor.ts`, `main.ts`)**: Press **`Ctrl+L` / `Cmd+L`** to toggle the editor overlay showing `shaders/galaxy.glsl`. Edits debounce for `1,000 ms`, then atomically compile and swap `march`, `guide`, and `seeds` via `renderer.setGalaxy()`. If compilation fails, the previous working `Galaxy` stays live on screen and a line marker highlights the failing GLSL line.
- **Interactive Orbit Camera (`camera.ts`)**: Circles the galaxy continuously (`pitch = -0.05 rad/s`, `yaw = 0.025 rad/s`) and supports click-and-drag orbiting in any direction.

---

## 5. Memory Budget & Adaptive Quality (`src/quality.ts`)

- **Hard Pixel Caps**: Display backing resolution is capped at `MAX_DISPLAY_PIXELS = 6,000,000` (`MAX_PIXEL_RATIO = 2`) and the scene pass at `MAX_SCENE_PIXELS = 2,000,000`, keeping total allocated GPU memory at **~51 MB** across all window sizes (including 4K/5K displays).
- **Adaptive Resolution Scaler**: `Quality` tracks 60-frame rolling averages (ignoring gaps > 250 ms) and steps `sceneScale` through `[1.0, 0.85, 0.70, 0.55, 0.42]` whenever sustained frame time exceeds `21 ms` (down to **3.3 ms** per frame at the lowest tier), recovering automatically after 8 smooth windows.

### Measured Performance (8 GB M1, 1440×900 Retina)

Measured against the original single-pass prototype (`html-page-archive/galaxy.html`):

| Metric | Original Prototype | Upgraded WebGL2 (`galaxy`) |
| --- | --- | --- |
| Frame rate | 30 fps (32 ms GPU time) | **60 fps** (**10.6 ms** GPU time, 3.3 ms at min quality) |
| Resolution | 1440×900 stretched 2× | **1789×1118** temporally resolved, **2880×1800** CRT present |
| Stars | 1 flat screen-locked layer | **~80,000** (65.5k volumetric + 14k sky + 260 island galaxies) |
| Allocated GPU memory | — | **~51 MB** (capped up to 5K) |
| Startup bake | — | **~60 ms** once |

---

## 6. Codebase Structure

```text
galaxy/
├── index.html                   # Canvas, status notice & live editor DOM
├── package.json                 # Zero-runtime-dependency Vite + TypeScript config
├── tsconfig.json                # Strict ES2022 bundler config
├── screenshots/                 # Captured WebGL2 frames
└── src/
    ├── main.ts                  # WebGL2 boot, rAF loop & Ctrl/Cmd+L live editor wiring
    ├── camera.ts                # Continuous orbit & pointer-drag orientation matrix
    ├── gl.ts                    # WebGL2 + EXT_color_buffer_float, RG16F/RGBA16F & R16F 3D volume
    ├── renderer.ts              # Startup guide/seed baker & 5-pass temporal/star/bloom/CRT pipeline
    ├── editor.ts                # Tab/Enter-aware GLSL textarea with compiler error line indicator
    ├── quality.ts               # Pixel caps and adaptive resolution scaler
    ├── style.css                # Fullscreen canvas & translucent editor overlay styling
    └── shaders/
        ├── common.glsl          # Shared Frame UBO, camera projection, richness() & hash helpers
        ├── galaxy.glsl          # Editable 12-iteration volumetric fractal & adaptive raymarcher
        ├── guide.frag.glsl      # Startup 128^3 3D Monte-Carlo RMS guide volume baker
        ├── seed.frag.glsl       # Startup 256x256 GPU hill-climbing star seeder
        ├── march.frag.glsl      # Quarter-res Halton-jittered + IGN-dithered raymarch pass
        ├── resolve.frag.glsl    # Depth reprojection, 5-tap Catmull-Rom & 3-sigma temporal resolve
        ├── copy.frag.glsl       # Copies resolved RG gas channels into scene target
        ├── star.glsl            # Shared point-sprite projection & gas-occlusion visibility()
        ├── seeded-star.vert.glsl# 65,536 volumetric gas-embedded stars
        ├── sky-star.vert.glsl   # 14,000 background celestial-sphere stars
        ├── star.frag.glsl       # Point-star radial falloff & diffraction core
        ├── island.{vert,frag}.glsl # 260 distant procedural spiral island galaxies
        ├── fullscreen.vert.glsl # Vertex-less fullscreen triangle
        ├── bloom.frag.glsl      # 6-level thresholded tent downsample & additive upsample
        └── present.frag.glsl    # Unsharp mask, green-amber-white CRT tube, scanlines & grain
```

---

## 7. Running Locally

Requires **Node.js 18+** and a browser with **WebGL2** and **`EXT_color_buffer_float`** support.

```bash
cd galaxy
npm install
npm run dev
```

- **Drag** anywhere on the canvas to orbit the camera manually.
- Press **`Ctrl+L`** (Windows/Linux) or **`Cmd+L`** (macOS) to open the live GLSL editor for `src/shaders/galaxy.glsl`.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server with HMR |
| `npm run typecheck` | Run strict TypeScript type checking (`tsc --noEmit`) |
| `npm run build` | Type-check and build a static production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
