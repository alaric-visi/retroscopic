# Liquid Crystal

A real-time, zero-dependency WebGL2 + TypeScript polarizing-microscope simulation rendered at 60 fps in **32 KB** of script: a **quarter-resolution forward-mode auto-differentiated 40-step folded crystal**, a **live GPU active-nematic director and cholesteric fingerprint simulation**, **26,000 flow-advected lit rod molecules**, **44 refracting Maltese-cross ball-lens droplets**, temporal super-sampling, and a native-resolution green-to-white-cyan phosphor CRT shader.

![Liquid Crystal Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Equal-Thickness Fringes & Crystal Terraces**<br>![Fringes and Terraces](screenshots/fringes-and-terraces.png) | The 40-step folded crystal rendered under crossed polarizers: adaptive equal-thickness interference fringes that split in flat zones and merge on steep slopes, anisotropic vinyl-groove sheen, cliff shadows, and glowing fault lines. |
| **Polarized Droplets & Topological Defects**<br>![Droplets and Defects](screenshots/droplets-and-defects.png) | Floating ball-lens droplets inverting and refracting the crystal behind them while displaying authentic crossed-polarizer Maltese crosses and concentric Newton rings, above an active nematic cell filled with bright topological point defects and 26,000 swimming rods. |

---

## 1. Forward-Mode Auto-Differentiated Folded Crystal (`src/crystal.ts`, `src/shaders/crystal.frag.glsl`)

The original prototype (`html-page-archive/liquid-crystal.html`) evaluated a 40-step 3D folded crystal formula at full Retina resolution (5.2M pixels, ~28 ms per frame) and mapped its accumulated depth to a flat green tint, hiding the terraces, cliffs, and smooth cells inside the field.

This rewrite keeps the exact 3-fold `abs`/sort iteration and its six slow sinusoidal parameter drifts (`startDepth`, `foldX`, `foldY`, `shrink`, `toneOffset`, `toneScale` in `crystal.ts`), but transforms how it is evaluated:

- **Quarter-Resolution with Exact Analytical Slopes (`CRYSTAL_SHRINK = 2`)**: `crystal.frag.glsl` runs for only **1 in 4 pixels** (dropping crystal cost from ~13 ms to ~3 ms) using **forward-mode automatic differentiation**. Each coordinate `x`, `y`, `z` is stored as a `vec3(value, ∂/∂screenX, ∂/∂screenY)` that propagates exact screen-space derivatives through every sign flip, sort swap (`swapIfLess`), stretch, and norm across all 40 iterations.
- **Full-Resolution Optical Shading (`surface.frag.glsl`)**: Using the exact `(depth, ∂depth/∂x, ∂depth/∂y, smoothDepth)` output from `crystal`, `surface.frag.glsl` extrapolates thickness across neighboring full-res pixels to render:
  - Adaptive equal-thickness interference fringes that stay uniformly crisp across both steep cliffs and broad flat plateaus.
  - Directional lamp lighting, cliff contact shadows, anisotropic groove sheen, slanted crystal sheets, sparks, and glowing fault leaks where `depth` jumps discontinuously.

---

## 2. Live Active Nematic & Cholesteric Fingerprint Simulation (`src/liquid.ts`, `src/shaders/molecules.frag.glsl`, `src/shaders/fingerprint.frag.glsl`)

Inside the crystal's smooth cells lives a real-time, tiling, fixed-resolution GPU simulation of rod-shaped liquid-crystal molecules (independent of display resolution, paced at `60` steps/s regardless of refresh rate):

1. **Active Nematic Director & Flow (`molecules.frag.glsl`, `256 × 256` `RGBA16F` ping-pong, warmed up 240 steps)**:
   - `RG` encodes the local nematic director as a doubled-angle vector (`Q`-tensor) whose magnitude is the scalar order parameter; `BA` encodes the 2D fluid velocity.
   - Each step advects along `-flow * STEP` and integrates Frank elasticity (`STIFFNESS = 0.22`), Landau-de Gennes ordering (`ORDER * (1 - |lie|²) * lie`), active elastic stress (`-PUSH * ∇·Q`), flow vorticity & shear alignment (`ALIGN = 0.35`), drag (`0.965`), and periodic background currents — spontaneously generating authentic Schlieren dark brushes and bright $\pm\tfrac{1}{2}$ topological point defects.
2. **Cholesteric Fingerprint Stripes (`fingerprint.frag.glsl`, `1536 × 1536` `R16F` ping-pong, warmed up 40 steps)**:
   - Advects along the nematic flow and runs an anisotropic reaction-diffusion kernel that agrees with neighbors along the local director (`±2.0`, `±4.5` texels) and disagrees across it (`±HALF_STRIPE = 4.6` texels), growing organic fingerprint ridges, loops, and disclination forks directly aligned to the live molecules.

---

## 3. Advected Rods & Refracting Polarized Droplets (`src/shaders/rod.*`, `src/shaders/droplet.*`)

Drawn with zero mesh buffers via instanced 4-vertex billboard sprites (`Draw.sprites`) and premultiplied hybrid blending (`gl.ONE, gl.ONE_MINUS_SRC_ALPHA`):

- **26,000 Advected Lit Rods (`rod.vert.glsl`, `rod.frag.glsl`)**: Tiny elongated rod molecules sampled from the live `uMolecules` director field and carried inside the smooth liquid cells, thinned smoothly by `quality.detail` on slower hardware.
- **44 Floating Ball-Lens Droplets (`droplet.vert.glsl`, `droplet.frag.glsl`)**: Each droplet casts a soft halo shadow, refracts and inverts the resolved picture behind it (`seen = vCentre - vOn * vRadius * (0.9 + 1.6 * r²)`), and renders radial-director crossed-polarizer optics: a rotating dark **Maltese cross** (`brush()`), concentric Newton interference rings (`cos(TAU * dome * vRadius * 110.0)`), Fresnel rim, and sharp specular glint.

---

## 4. Multi-Pass Half-Float Pipeline & CRT Presentation (`src/renderer.ts`, `src/shaders/resolve.frag.glsl`, `src/shaders/present.frag.glsl`)

```mermaid
flowchart LR
  Sim["1. Fixed-Size Liquid Sim (60 steps/s)<br/>256^2 RGBA16F Active Nematic -> 1536^2 R16F Fingerprints"] --> Surface
  Crystal["2. Quarter-Res Crystal (RGBA16F)<br/>40-Step Fold + Forward-Mode Auto-Diff Slopes"] --> Surface
  Surface["3. Full-Res Surface Shading (RG16F)<br/>Fringes, Terraces, Faults, Schlieren Brushes & Fingerprints"] --> Resolve["4. Temporal Resolve (RG16F Ping-Pong)<br/>View Reprojection + 1.25-Sigma Neighborhood Clamp"]
  Resolve --> Float["5. Copy + Floating Sprites (RG16F)<br/>26,000 Advected Rods + 44 Refracting Droplets"]
  Float --> Bloom["6. 6-Level Bloom Pyramid (RG16F)<br/>Threshold 0.55 -> Downsample -> Additive Upsample"]
  Float --> Present["7. CRT Present (Native Display Res)<br/>Unsharp Mask, Green-to-White-Cyan Tube, Scanlines, Flicker"]
  Bloom --> Present
```

- **Temporal Super-Sampling (`resolve.frag.glsl`)**: Combines Halton `(2, 3)` crystal jitter and `(5, 7)` surface jitter with view-drifted history reprojection (`screenAt(placeAt(vUv, uView), uLastView)`) and `1.25σ` neighborhood clamping (`NEW_LIGHT = 0.09`), smoothing every fringe and fault edge for the cost of one sample per frame.
- **CRT Presentation (`present.frag.glsl`)**: Applies a 4-neighbor unsharp mask (`SHARPEN = 0.35`), adds `0.30×` bloom, and maps `(signal, heat)` through a green-to-white-cyan phosphor response curve with rolling 3-CSS-pixel beam-spread scanlines, 24-step CRT flicker, rounded bezel vignette, and animated grain.
- **Reduced Motion Support (`main.ts`)**: Honors `prefers-reduced-motion: reduce` by slowing time to `0.15×` (`CALM_PACE`).

---

## 5. Memory Budget & Adaptive Quality (`src/quality.ts`)

- **Pixel Caps**: Display backing resolution is capped at `MAX_DISPLAY_PIXELS = 6,000,000` (`MAX_PIXEL_RATIO = 2`) and the scene pass at `MAX_SCENE_PIXELS = 2,000,000`, holding total allocated GPU memory at **49 MB** even in a 5K window.
- **Resolution + Detail Scaling**: `Quality` monitors 60-frame rolling averages and steps down both `sceneScale` and `detail` (thinning the 26,000 rods) when sustained frame times exceed `21 ms` — down to **4 ms** per frame at the lowest tier — and recovers automatically when headroom returns.

### Measured Performance (8 GB M1, 1440×900 Retina)

Measured in headless Chrome against the original prototype (`html-page-archive/liquid-crystal.html`):

| Metric | Original Prototype | Upgraded WebGL2 (`liquid-crystal`) |
| --- | --- | --- |
| Frame time | 28 ms (excl. CSS filters) | **10 ms** (**4 ms** at min quality) |
| Scene pixels | 5.2M uncapped | **≤ 2.0M** |
| Allocated GPU memory | — | **49 MB** (capped up to 5K) |
| Script bundle | Three.js + piece | **32 KB** (zero runtime dependencies) |

---

## 6. Codebase Structure

```text
liquid-crystal/
├── index.html                   # Fullscreen #canvas host
├── package.json                 # Zero-runtime-dependency Vite + TypeScript config
├── tsconfig.json                # Strict ES2022 bundler config
├── screenshots/                 # Captured WebGL2 frames
└── src/
    ├── main.ts                  # WebGL2 boot, reduced-motion pacing, resize & rAF loop
    ├── crystal.ts               # Six crystal parameter drifts & drifting viewport window
    ├── liquid.ts                # Fixed-size 60 Hz active-nematic & fingerprint simulation
    ├── gl.ts                    # WebGL2 + EXT_color_buffer_float, Ping-Pong Pair & targets
    ├── draw.ts                  # Vertex-less fullscreen fill & instanced sprite helpers
    ├── renderer.ts              # 7-pass pipeline (sim -> crystal -> surface -> resolve -> sprites -> bloom -> CRT)
    ├── quality.ts               # Pixel caps, adaptive resolution & detail scaler
    ├── style.css                # Fullscreen canvas & error notice layout
    └── shaders/
        ├── common.glsl          # Shared Frame UBO, lamp, polariser brush() & hash helpers
        ├── crystal.frag.glsl    # Quarter-res 40-step folded crystal with forward-mode auto-diff
        ├── surface.frag.glsl    # Adaptive fringes, terrace lighting, faults & Schlieren cells
        ├── molecules.frag.glsl  # 256x256 active-nematic Q-tensor + hydrodynamic flow solver
        ├── fingerprint.frag.glsl# 1536x1536 director-aligned cholesteric stripe reaction-diffusion
        ├── resolve.frag.glsl    # View-reprojected 1.25-sigma temporal super-sampling
        ├── copy.frag.glsl       # Copies resolved RG picture into scene target
        ├── rod.{vert,frag}.glsl # 26,000 flow-advected lit rod molecule sprites
        ├── droplet.{vert,frag}.glsl # 44 refracting ball-lens Maltese-cross droplets
        ├── fullscreen.vert.glsl # Vertex-less fullscreen triangle
        ├── bloom.frag.glsl      # 6-level thresholded tent downsample & additive upsample
        └── present.frag.glsl    # Unsharp mask, green-to-white-cyan CRT, scanlines & grain
```

---

## 7. Running Locally

Requires **Node.js 18+** and a browser with **WebGL2** and **`EXT_color_buffer_float`** support.

```bash
cd liquid-crystal
npm install
npm run dev
```

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server with HMR |
| `npm run typecheck` | Run strict TypeScript type checking (`tsc --noEmit`) |
| `npm run build` | Type-check and build a static production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
