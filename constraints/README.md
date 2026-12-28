# Constraints

A real-time, zero-dependency WebGL2 + TypeScript 3D golden-ratio mechanism rendered in **~750,000 procedural triangles across 21 draw calls**: a 1,040-floret phyllotactic sunflower core, 12 breathing three-strand twisted cables with vernier graduated dials, two counter-handed golden spirals, six orbiting sites of 3-level nested counter-rotating barbed vortices, 9,000 flow-aligned field needles, and 5,200 vortex sparks — all driven 100% on the GPU and presented through a green-to-white-cyan phosphor CRT shader.

![Constraints Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **3D Vortex Parallax**<br>![3D Vortex Parallax](screenshots/vortex-parallax.png) | Gentle camera drift revealing the 3D separation between overlapping vortex pairs: inward vortices sink into funnels (`sense = -1`) while outward vortices rise into domes (`sense = +1`), each built from pitched, ribbed, 44-barb turbine blades and two nested tiers of counter-rotating sub-vortices. |
| **Breathing Cables & Vernier Dials**<br>![Breathing Cables and Vernier Dials](screenshots/rings-and-dials.png) | Concentric three-strand twisted wire cables expanding and lifting in $Z$ on sinusoidal breathing phases, flanked by procedural vernier graduation rings (`360 / 72 / 12` ticks + golden-angle arc markers), rider beads, and the 9,000-needle iron-filing flow field behind the machine. |

---

## 1. Golden-Ratio Composition & GPU Kinematics (`src/composition.ts`, `src/camera.ts`)

Every proportion, count, and angular velocity in `constraints` is anchored to the golden ratio $\varphi = \frac{1 + \sqrt{5}}{2}$ and injected once at shader compile time (`SHADER_CONSTANTS` in `gl.ts`), so TypeScript and GLSL share a single source of truth:

- **Wrapped Frame-Rate-Independent Motion (`motionAt`)**: Runs at the original 60 fps pace (`DRAWING_SPEED = 1.2`) regardless of display refresh rate, wrapping all four phase angles modulo $2\pi$ so floating-point precision never degrades over days of continuous running:
  - `orbit`: $0.2\,t$
  - `spinInward`: $t / \varphi - \text{orbit}$
  - `spinOutward`: $t \cdot \varphi + \text{orbit}$
  - `breath`: $t$
- **Zero Per-Frame Geometry Uploads**: All ~750,000 triangles are animated entirely in vertex shaders from a single 28-float `std140` `Frame` UBO (`viewProjection`, `eye + seconds`, `motionAt`, `pixelsPerUnit`).
- **Drifting Top-Down Camera (`driftingCamera`)**: Looks down from $z = 6.5$ with a slow Lissajous drift (`[sin(0.13t) * 0.9, sin(0.17t + 1) * 0.7]`) that reveals the 3D funnel/dome relief and cable stacking while keeping the shorter viewport edge locked to `VIEW_HEIGHT = 3` units.

---

## 2. Three-Level Nested Counter-Rotating Vortices (`src/shaders/vortex.glsl`, `src/shaders/arm.vert.glsl`)

Six orbital sites sit at radius `ORBIT = 2.25`. Each site hosts an overlapping inward (`sense = -1`) and outward (`sense = +1`) vortex separated cleanly in depth via parabolic funnel height:

$$z(\text{along}) = \text{sense} \cdot 0.62 \cdot r \cdot (1 - \text{along})^2$$

- **Recursive GPU Nesting (`findVortex`)**:
  - **Level 0** (12 vortices × 8 arms = 96 barbed turbine blades): Primary funnels and domes.
  - **Level 1** (60 vortices × 8 arms = 480 blades): 5 counter-rotating sub-vortices nested inside each primary vortex at distance $r / (1.5\varphi)$, scaled in radius by $1/\varphi$ and flipped in `sense`.
  - **Level 2** (300 vortices × 8 arms = **2,400 additive filaments**): A third nested tier drawn in the additive light pass (`bladeMesh(22, 1, 0)`) so fine interior filaments brighten rather than darken the blades around them.
- **Barbed Turbine Blades (`bladeMesh`, `arm.vert.glsl`)**: Level 0 and 1 arms share a single `bladeMesh(48, 4, 44)` grid with 44 triangular barbs per side. The vertex shader pitches each blade by `0.45 * sense` like a turbine vane so adjacent arms catch the core and directional lamp differently, while `solid.frag.glsl` carves `fwidth`-filtered ribs (`groove()`) and sends travelling light pulses along each arm.

---

## 3. Core, Cables, Vernier Dials, Flow Needles & Sparks (`src/meshes.ts`, `src/renderer.ts`)

All scene geometry is split into **opaque depth-tested solids** (5 instanced draw calls) followed by **additive depth-tested lights** (5 instanced/procedural draw calls):

| Element | Geometry / Pass | Technical Detail |
| --- | --- | --- |
| **Sunflower Core** (`floret.vert.glsl`) | `1,040` instanced teardrop spheres (`ballMesh(6, 8)`) | Phyllotactic golden-angle dome packing (`aIndex * GOLDEN_ANGLE`) with radial height-wave ripples, white-cyan hot at the center and acting as an inverse-square point light (`core`) in `solid.frag.glsl`. |
| **Core Corona** (`corona.vert.glsl`) | `420` procedural triangle strips (`12` rows) | Vertex-less procedural corona hairs radiating from the core rim (`gl_VertexID` + `gl_InstanceID`). |
| **Twisted Cables & Spirals** (`cable.glsl`, `cable.vert.glsl`) | `14` instanced 3-strand cables (`cableMesh(480, 5, 3)`) | 12 breathing rings (radius scaled by $\varphi^{(r \bmod 3) - 1}$, lifting in $Z$ as they expand) + 2 opposite-handed 3-turn golden spirals, each built from a central wire wrapped by 2 helical strands. |
| **Cable Beads** (`bead.vert.glsl`) | `86` instanced spheres (`ballMesh(8, 12)`) | 5 golden-angle rider beads per ring (`60`) plus 13 quarter-turn corner beads per spiral (`26`). |
| **Vernier Dials** (`dial.vert.glsl`, `dial.frag.glsl`) | `12` procedural rings (`240` segments) | Anti-aliased `fwidth`-filtered graduations at `360`, `72`, and `12` divisions plus 8 shrinking arc markers spaced by the golden angle, slowly counter-rotating per ring. |
| **Flow Field Needles** (`needle.vert.glsl`) | `9,000` procedural quads (additive) | Golden-angle disk behind the machine (`z = -0.85`); each needle aligns to the analytical velocity field `flowAt()` of alternating-sign vortices meshing like gears, modulated by outward ripples. |
| **Vortex Sparks** (`spark.vert.glsl`, `spark.frag.glsl`) | `5,200` additive `gl.POINTS` | Procedural spark streams pulled inward into sinking funnels and flung outward from rising domes. |

---

## 4. Optimized Four-Pass `RG16F` Render Pipeline (`src/renderer.ts`, `src/gl.ts`)

Intermediate framebuffers use a **two-channel `RG16F` signal format** (`R = phosphor signal`, `G = emissive glow`, falling back to `RG8`), halving VRAM and memory bandwidth relative to `RGBA16F`:

```mermaid
flowchart LR
  UBO["Frame UBO (28 floats)<br/>Camera, Motion Angles, PixelsPerUnit"] --> Scene
  Scene["1. Scene Pass (4x MSAA RG16F + D24)<br/>5 Solid Draws -> 5 Additive Light Draws"] --> Resolve["Blit Resolve + Invalidate MSAA"]
  Resolve --> Trail["2. Phosphor Trail (Half-Res Ping-Pong)<br/>max(scene, blur(prev) * decay)"]
  Trail --> Bloom["3. 5-Level Bloom Pyramid (Starts from Trail)<br/>Extract Glow -> Downsample -> Additive Upsample"]
  Resolve --> Present["4. CRT Present (Native Display Res)<br/>Green-to-White-Cyan Phosphor, Rolling Scanlines, Flicker, Bezel"]
  Trail --> Present
  Bloom --> Present
```

- **Trail-Seeded Bloom Optimization**: `drawBloom()` starts directly from the half-resolution `trail` buffer (creating 5 levels at `1/4` through `1/64` scale) instead of full-resolution `scene`. Skipping the two largest bloom passes saves substantial fill-rate and VRAM while keeping bloom soft and cohesive with phosphor persistence.
- **Tile-Friendly MSAA Resolve**: After `blitFramebuffer` resolves 4× MSAA into `scene`, `invalidateFramebuffer` discards the multisampled color and depth renderbuffers so tile-based GPUs avoid writing transient MSAA memory back to RAM.
- **Single-Pass CRT Presentation (`present.frag.glsl`)**: Replaces the original prototype's 3× upscaled 2D canvas, 6-step CSS filter, and 4 animated DOM layers with one native-resolution shader implementing green-to-white-cyan phosphor compression, rolling 3-CSS-pixel scanlines with dynamic beam spread, 24-step CRT flicker, rounded bezel vignette, and animated grain.

---

## 5. Memory Budget & Adaptive Quality (`src/quality.ts`)

- **Pixel Caps**: Display backing resolution is capped at `MAX_DISPLAY_PIXELS = 6,000,000` (`MAX_PIXEL_RATIO = 2`) and the 3D scene pass at `MAX_SCENE_PIXELS = 2,000,000`, holding total allocated GPU memory at **77 MB** even on 4K/5K displays.
- **Adaptive Resolution Scaler**: `Quality` monitors 60-frame rolling averages (ignoring gaps > 250 ms). Sustained frame times above `21 ms` step `sceneScale` down through `[1.0, 0.85, 0.70, 0.55, 0.42]`, cautiously recovering after 8 smooth windows or restoring full resolution if pixel reduction yields less than 8% speedup.

### Measured Performance (8 GB M1, 1440×900 Retina)

Measured on battery against the original 2D canvas prototype (`html-page-archive/constraints.html`):

| Metric | Original 2D Prototype | Upgraded WebGL2 (`constraints`) |
| --- | --- | --- |
| Resolution | 1440×900 stretched 3× (6×6 blocks on Retina) | **1789×1118** 4× MSAA scene, **2880×1800** CRT present |
| Geometry | Flat 2D strokes | **~750,000 triangles** in **21 draw calls** |
| GPU frame time | — | **8–9 ms** (half of a 60 fps budget) |
| Allocated GPU memory | — | **77 MB** (capped up to 5K) |

---

## 6. Codebase Structure

```text
constraints/
├── index.html                   # Fullscreen #phiCanvas host
├── package.json                 # Zero-runtime-dependency Vite + TypeScript config
├── tsconfig.json                # Strict ES2022 bundler config
├── screenshots/                 # Captured WebGL2 frames
└── src/
    ├── main.ts                  # WebGL2 boot, resize, rAF loop, context-loss recovery
    ├── composition.ts           # Golden-ratio constants, wrapped motion & instance tables
    ├── camera.ts                # Drifting top-down orthographic-feel perspective camera
    ├── meshes.ts                # Parametric blade, 3-strand cable & unit sphere builders
    ├── gl.ts                    # WebGL2 context, constant injection, RG16F & MSAA helpers
    ├── renderer.ts              # 4-pass pipeline, Frame UBO & solid/light part registries
    ├── quality.ts               # Pixel caps and adaptive resolution scaler
    ├── style.css                # Full-bleed black viewport layout
    └── shaders/
        ├── common.glsl          # Shared Frame UBO, golden angle, hash & direction helpers
        ├── vortex.glsl          # 3-level nested counter-rotating funnel/dome kinematics
        ├── cable.glsl           # Breathing rings & opposite-handed golden spiral curves
        ├── solid.glsl           # Shared solid vertex outputs
        ├── solid.frag.glsl      # Core point light, directional lamp, fwidth ribs & pulses
        ├── arm.vert.glsl        # Pitched barbed turbine blades & level-2 filaments
        ├── hub.vert.glsl        # Level 0 & 1 vortex core hubs
        ├── cable.vert.glsl      # 3-strand helical twisted wire deformation
        ├── bead.vert.glsl       # Golden-angle ring riders & spiral corner beads
        ├── floret.vert.glsl     # 1,040-floret phyllotactic sunflower dome core
        ├── corona.vert.glsl     # 420 procedural core corona hairs
        ├── dial.{vert,frag}.glsl# Procedural vernier graduation rings & golden-angle markers
        ├── needle.vert.glsl     # 9,000 flow-field iron-filing needles
        ├── spark.{vert,frag}.glsl # 5,200 inward/outward vortex spark streams
        ├── light.frag.glsl      # Additive light output shader
        ├── fullscreen.vert.glsl # Vertex-less fullscreen triangle
        ├── trail.frag.glsl      # Phosphor persistence feedback
        ├── bloom.frag.glsl      # 5-level tent downsample/extract & additive upsample
        └── present.frag.glsl    # Green-to-white-cyan CRT phosphor, scanlines, flicker & bezel
```

---

## 7. Running Locally

Requires **Node.js 18+** and a browser with **WebGL2** support.

```bash
cd constraints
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
