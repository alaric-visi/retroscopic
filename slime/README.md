# Slime

A real-time, zero-dependency WebGL2 + TypeScript physical gel and slime-mould simulation rendered at 60 fps in **39 KB** (15 KB gzipped): a **map-space domain-warped heightfield** with 1/9th-resolution warp sub-sampling, a **160,000-cell GPU Physarum slime-mould vein network**, **384 interactive froth bubbles** that jostle, climb with menisci, and pop into an elastic skin wavefield, **heightfield raymarched Beer-Lambert subsurface gel** with Jacobian-compensated trapped bubbles and grains, interactive pointer denting and vein baiting, and an FXAA + ACES filmic presentation pass.

![Slime Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Interactive Pointer Dent & Vein Bait**<br>![Interactive Pointer Dent](screenshots/pointer-dent.png) | Pressing the pointer sinks a deep dent into the elastic skin (`finger.ts`) while emitting a chemotactic bait field (`cells.frag.glsl`) that draws the 160,000 simulated slime-mould cells to branch directly toward the touch point. |
| **Froth Bubbles, Subsurface Gel & Veins**<br>![Froth and Veins](screenshots/froth-and-veins.png) | Translucent raymarched ridges lit by a window-shaped overhead lamp and strip light, glowing Physarum veins softened beneath the gel, soap-film bubbles sliding downhill into creases with menisci, and Jacobian-compensated suspended grains. |

---

## 1. Map-Space Folds & 19× Noise Reduction (`src/renderer.ts`, `src/shaders/warp.frag.glsl`, `src/shaders/folds.frag.glsl`)

The original prototype (`html-page-archive/slime.html`) evaluated 20 layers of domain-warped noise per pixel across all 5.2 million Retina pixels (~39.4 ms / ~28 fps on an M1) and painted flat green smoke with no surface or lighting.

This rewrite keeps the exact original noise formula, pace (`FLOW_PACE = 0.15`), and four-green palette while cutting noise work by roughly **19×**:

- **World-Space Map (`MAP_POINTS = 800,000`)**: Noise is evaluated on a fixed-budget top-down map rather than per screen pixel, with the expensive three-quarters domain warp (`warp.frag.glsl`) evaluated at **1/9th density (`WARP_SHRINK = 3`)** and smoothly upsampled into `folds`.
- **Precision-Safe Reversing Flow (`flowAt`)**: Every `1,800` seconds (30 minutes), flow reverses smoothly back to 0 so floating-point coordinates never lose precision during long runs.

---

## 2. Live 160,000-Cell Physarum Mould & 384-Bubble Froth (`src/mould.ts`, `src/froth.ts`)

Both simulations run at a fixed `60` ticks/second (capped to at most 1 tick per frame so slow frames never spiral), warmed up for `90` ticks before the first displayed frame:

- **Physarum Slime Mould (`mould.ts`, `cells.frag.glsl`, `cell.*`, `trail.frag.glsl`)**:
  - `400 × 400 = 160,000` agents stored in an `RGBA32F` ping-pong texture `(x, y, heading, chance)`.
  - Each tick, every cell samples three forward sensors (`REACH = 8`, `SPREAD = 0.42 rad`) combining `uTrail`, `uFolds` (food ridges), and `uFinger` (pointer chemotactic bait), turns toward the strongest signal, and deposits glowing veins + travelling pulses (`RG16F` mipmapped trail map, softened for deep subsurface viewing). A small respawn rate (`0.0012`) keeps the network organically regenerating.
- **Interactive Froth & Elastic Skin (`froth.ts`, `bubbles.frag.glsl`, `skin.frag.glsl`)**:
  - `384` bubbles (`RGBA32F` `384 × 1` ping-pong) swell over their lifespan, slide downhill along `-uRelief.yz` into the creases, and repel overlapping neighbors (`0.93 * (r_a + r_b)`).
  - Bubbles add climbing menisci directly into the `thickness` heightfield (`drawMenisci`), kick an elastic quarter-res `skin` wavefield when they pop (`drawPops`, `SKIN_SHRINK = 4`), and render iridescent soap-film sprites over the raymarched gel (`drawFilms`).

---

## 3. Heightfield Raymarching, Subsurface Gel & Suspended Particles (`src/shaders/slime.frag.glsl`)

With `thickness` + menisci + `skin` smoothed into a mipmapped `RGBA16F` `relief` texture (`height, ∂h/∂x, ∂h/∂y`), `slime.frag.glsl` renders the gel from a slowly drifting tilted perspective camera (`camera.ts`):

- **Exact Surface Crossing (`surfacePoint`)**: Marches `9` steps between `z = HIGHEST (0.42)` and the floor `z = 0`, followed by `3` secant-refinement steps to lock onto the silhouette of every fold without stair-stepping.
- **Beer-Lambert Subsurface Scattering (`slimeTowardsLamp`)**: Marches `5` steps toward the overhead lamp to measure optical path length through the gel, attenuating light via `SOAKS_UP = vec3(3.0, 1.35, 7.0)` so thin edges glow bright lime while thick ridges deepen to rich emerald, with wet specular reflections of a window panel and strip light sliding over every curve.
- **Jacobian-Compensated Suspended Particles (`carriedAt`, `grains`, `heldBubble`)**: Evaluates trapped micro-bubbles and twinkling golden grains per pixel (zero particle memory) by inverting the local 2×2 Jacobian (`toWorld`) of the domain-warp field — allowing particles to flow with the slime while remaining round instead of shearing into streaks.

---

## 4. Multi-Pass Floating-Point Pipeline & FXAA Presentation (`src/renderer.ts`, `src/shaders/present.frag.glsl`)

```mermaid
flowchart LR
  Warp["1. Map Folds (800k Map)<br/>1/9-Res Warp (RGBA16F) -> Folds (Mipmapped RGBA16F)"] --> Sim
  Sim["2. 60 Hz Simulations<br/>160k Physarum Cells -> RG16F Trail | 384 Bubbles -> Elastic Skin"] --> Relief
  Relief["3. Separable Relief (R16F -> RG32F -> RGBA16F)<br/>Thickness + Menisci + Finger Dent -> Height & Slope"] --> Scene
  Scene["4. Tilted Scene (RGBA16F)<br/>9-Step Raymarched Gel + Beer-Lambert + 384 Soap-Film Bubbles"] --> Bloom["5. 6-Level Bloom Pyramid (RGBA16F)<br/>Extract -> Downsample -> Additive Upsample"]
  Scene --> Present["6. Display Present (Native Res)<br/>FXAA-Style Edge Smooth + Clamped Sharpen + ACES Filmic + Vignette"]
  Bloom --> Present
```

- **Adaptive FXAA + Clamped Sharpen + ACES (`present.frag.glsl`)**: Smooths high-contrast specular outlines along the local luminance edge direction (`contrast >= 0.10`) while applying a clamped unsharp lift (`±0.12`) to low-contrast interior texture, adds `0.16×` 6-level bloom, applies radial vignette, ACES filmic tone mapping, gamma `2.2` encoding, and subtle animated grain.
- **Interactive Touch (`finger.ts`)**: Hovering leaves a gentle `0.35` indentation (fading after `2.5` s idle); pressing sinks a full `1.0` dent that oozes back elastically while attracting nearby slime-mould veins.

---

## 5. Memory Budget & Adaptive Quality (`src/quality.ts`)

- **Pixel Caps**: Display backing resolution is capped at `MAX_DISPLAY_PIXELS = 6,000,000` (`MAX_PIXEL_RATIO = 2`) and the scene pass at `MAX_SCENE_PIXELS = 1,700,000`, holding total image buffer VRAM at **58 MB** even on 4K/5K displays.
- **Adaptive Scaling**: `Quality` monitors 60-frame rolling averages and scales down scene resolution, map density, and active Physarum cell count (`detail`) when sustained frame times exceed `21 ms` (dropping VRAM to **23 MB** at the lowest tier), recovering automatically when headroom returns.

### Measured Performance (8 GB M1, 1440×900 Retina)

Measured back-to-back on mains power against the original prototype (`html-page-archive/slime.html`):

| Metric | Original Prototype | Upgraded WebGL2 (`slime`) |
| --- | --- | --- |
| Typical frame time | 39.4 ms (~28 fps) | **13.1 ms** (60 fps) |
| Allocated GPU memory | — | **58 MB** (23 MB at min quality; capped up to 5K) |
| Script bundle | 4 KB source | **39 KB** (**15 KB** gzipped, zero dependencies) |

---

## 6. Codebase Structure

```text
slime/
├── index.html                   # Fullscreen #canvas host
├── package.json                 # Zero-runtime-dependency Vite + TypeScript config
├── tsconfig.json                # Strict ES2022 bundler config
├── screenshots/                 # Captured WebGL2 frames
└── src/
    ├── main.ts                  # WebGL2 boot, pointer binding, resize & rAF loop
    ├── shared.ts                # Shared shader constants (CELLS = 400, BUBBLES = 384)
    ├── camera.ts                # Slowly drifting tilted camera & pointer floor projection
    ├── finger.ts                # Hover/press dent depth easing & idle timeout
    ├── mould.ts                 # 160,000-cell Physarum simulation & mipmapped vein trail
    ├── froth.ts                 # 384-bubble downhill/jostle physics, menisci, pops & films
    ├── gl.ts                    # WebGL2 + EXT_color_buffer_float, Ping-Pong Pair & mipmaps
    ├── draw.ts                  # Vertex-less fullscreen fill, instanced sprites & point draws
    ├── renderer.ts              # 6-pass map-to-view pipeline & 24-float Frame UBO
    ├── quality.ts               # Pixel caps, adaptive resolution & map/cell detail scaler
    ├── style.css                # Fullscreen canvas & error notice layout
    └── shaders/
        ├── common.glsl          # Shared Frame UBO, map/world conversions, bubble & hash helpers
        ├── noise.glsl           # Original 3D domain-warped slime noise formula
        ├── light.glsl           # Overhead window lamp, strip light & Fresnel helpers
        ├── warp.frag.glsl       # 1/9-res domain warp pass
        ├── folds.frag.glsl      # Full map-res fold & warp-vector pass
        ├── cells.frag.glsl      # 160k Physarum 3-sensor chemotaxis & crawl update
        ├── cell.{vert,frag}.glsl# Agent trail & travelling pulse deposition
        ├── trail.frag.glsl      # Vein trail diffusion & decay
        ├── bubbles.frag.glsl    # 384-bubble downhill slide & pairwise repulsion solver
        ├── ring.vert.glsl       # Shared map-space sprite vertex shader for menisci & pops
        ├── meniscus.frag.glsl   # Climbing slime meniscus around each bubble
        ├── pop.frag.glsl        # Elastic skin impulse when a bubble bursts
        ├── skin.frag.glsl       # Quarter-res elastic surface ripple wave solver
        ├── thickness.frag.glsl  # Combines folds, veins, elastic skin & finger dent
        ├── relief.frag.glsl     # Separable smoothing & height/slope relief builder
        ├── slime.frag.glsl      # 9-step heightfield raymarch, Beer-Lambert gel & trapped particles
        ├── bubble.{vert,frag}.glsl # Iridescent soap-film bubble sprites
        ├── fullscreen.vert.glsl # Vertex-less fullscreen triangle
        ├── bloom.frag.glsl      # 6-level thresholded tent downsample & additive upsample
        └── present.frag.glsl    # FXAA-style edge smooth, clamped sharpen, ACES & grain
```

---

## 7. Running Locally

Requires **Node.js 18+** and a browser with **WebGL2** and **`EXT_color_buffer_float`** support.

```bash
cd slime
npm install
npm run dev
```

- **Hover** over the slime to leave a gentle resting dent; **click and hold** (or touch) to press a deep dent that attracts the living slime-mould veins.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server with HMR |
| `npm run typecheck` | Run strict TypeScript type checking (`tsc --noEmit`) |
| `npm run build` | Type-check and build a static production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
