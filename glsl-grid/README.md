# GLSL Grid

A real-time, zero-dependency WebGL2 + TypeScript infinite 3D lattice rendered through a **hybrid instanced-LOD rasterizer**, an **analytical 48-fold lattice SDF for soft shadows, contact occlusion, and reflections**, **1.6× sub-resolution Halton-jittered temporal reprojection**, **7,000 volumetric dust motes**, and a native-resolution green-to-white-cyan phosphor CRT shader.

![GLSL Grid Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Close-Up Mechanical Detail**<br>![Close-Up Mechanical Detail](screenshots/close-up-detail.png) | Zoomed-in view showcasing ribbed pillar sleeves, bolted flanges, clamped energy cables, machined 3-axis hubs, grooved shells cut open along three great circles and six circular ports revealing pulsing inner mesh cores, tumbling dual gyroscope rings, and clean near-plane cutaway (`NEAR = 0.3`). |
| **Deep Infinite Corridor**<br>![Deep Infinite Corridor](screenshots/deep-corridor.png) | Oblique view looking down the endless `CELL = 2` cubic lattice: smooth LOD transitions across four distance tiers, hair-thin tension stays tying every sphere to its surrounding hubs, travelling energy pulses along cables, soft analytical SDF shadows, and temporal anti-aliasing preventing shimmer on distant struts. |

---

## 1. Hybrid Architecture: Instanced Meshes + Analytical SDF Lighting

The original prototype (`html-page-archive/glsl-grid.html`) loaded Three.js to draw a single fullscreen quad that raymarched up to 80 steps per pixel every frame — running at ~28 ms (under 40 fps) on an M1 with plain tubes, plain spheres, no shadows, and crawling aliasing on distant pillars.

This WebGL2 rewrite splits geometry and lighting into two complementary representations:

1. **Detailed Geometry via Frustum-Culled Multi-LOD Instancing (`visible.ts`, `meshes.ts`)**: Struts, hubs, stays, and gyroscope-ringed balls are modeled procedurally at startup and drawn in instanced batches, skipping off-screen cells and swapping to progressively simpler meshes with distance.
2. **Cheap Analytical Lattice SDF for Lighting Only (`lattice.glsl`)**: Soft shadows, contact ambient occlusion, and self-reflections march through a minimal `plainLattice(p)` distance field folded onto 1/48th of a cubic cell (`fold(p)`).
3. **Sub-Resolution Temporal Accumulation (`resolve.frag.glsl`)**: Solids rasterize at `1 / 1.6` resolution with a 16-frame Halton `(2, 3)` sub-pixel jitter and resolve into a full-resolution `RGBA16F` history buffer — cutting shading cost while temporally anti-aliasing thin far-off struts and stays.

---

## 2. Frustum Culling, 4-Tier LOD & Breathing Geometry (`src/visible.ts`, `src/meshes.ts`, `src/shaders/solid.vert.glsl`)

The infinite cubic lattice repeats every `CELL = 2` units, with machined hubs on odd coordinates and floating balls on even coordinates.

- **Zero-Allocation Frustum Culling (`Sight`, `Copies`)**: Every frame, `VisibleParts.collect()` walks the lattice cells within `SIGHT = 22` of the camera, testing bounding spheres against the four frustum planes without allocating temporary arrays. Surviving instances are written into reusable `Float32Array` pools (`Copies`) ordered nearest-first (`GROUPS`) to maximize early-Z depth rejection:
  - **4 LOD Tiers**: `CLOSE_UP (< 2.4)` $\to$ `NEARBY (< 5)` $\to$ `MIDDLE (< 14)` $\to$ `FAR (<= 22)`, stepping strut tessellation from `36` down to `6` sides and ball tessellation from `64` down to `8` segments. Hubs cull beyond `14` units and stays beyond `11` units.
- **Breathing Parametrized Vertices (`aFixed + aScaled * size()`)**: Rather than rebuilding meshes as pillars and balls breathe (`uPillar = 0.08 + 0.04 sin(0.27t + 1)`, `uBall = 0.22 + 0.08 sin(0.17t + 2)`), every vertex stores a fixed offset plus a scaled offset multiplied by `uPillar`, `uBall`, or distance-adapted `stayWidth()`.
- **Per-Ball Tumbling Gyroscopes (`tumbled()`)**: Each ball's `OUTER_RING` and `INNER_RING` rotate independently in the vertex shader (`angle` and `-1.7 * angle`, seeded by `hash(aInstance.xyz)`).

---

## 3. Procedural Surface Shading & Analytical SDF Lighting (`src/shaders/surface.glsl`, `src/shaders/lattice.glsl`)

All 9 material IDs (`TUBE`, `SLEEVE`, `FITTING`, `CABLE`, `HUB`, `SHELL`, `OUTER_RING`, `INNER_RING`, `STAY`) are shaded in a single unified pass outputting a two-channel signal `(ordinaryLight, energy)`:

- **Distance-Filtered Micro-Detail (`seam()`)**: Panel seams, plate-to-plate sheen variations, sleeve ribs, hub indicator lamps, and scattered lit windows compute their exact world-space pixel footprint (`pixel`) and fade smoothly to their average before becoming thinner than a pixel — eliminating high-frequency shimmer at distance.
- **Cutaway Ball Shells (`SHELL`)**: Three great-circle grooves and six circular ports cut into each sphere's shell, exposing a pulsing inner mesh core (`ballBeat()`) that also illuminates nearby struts.
- **Energy Pulses (`pulse()`, `STAY`)**: Travelling energy bursts race along clamped pillar cables (`CABLE`), while bright beads slide along hair-thin tension stays (`STAY`).
- **48-Fold Symmetry SDF (`fold(p)`, `plainLattice(p)`)**: Folds any world point into one 1/48th octant of a cell (`a.x >= a.y >= a.z`) to evaluate soft shadows, contact occlusion, and reflections against simple tubes, chamfered hubs (`sdHub`), and spheres at minimal raymarch cost.

---

## 4. Five-Pass Half-Float Render Pipeline (`src/renderer.ts`, `src/gl.ts`)

```mermaid
flowchart LR
  CPU["CPU Frustum Cull + 4-Tier LOD<br/>Zero-Alloc Copies Pools + 40-Float Frame UBO"] --> Solid
  Solid["1. Solid Pass (1/1.6 Res RGBA16F + D24)<br/>10 Instanced LOD Groups + Analytical SDF Shadows/Reflections"] --> Resolve
  Resolve["2. Temporal Resolve (Full-Res RGBA16F Ping-Pong)<br/>5-Tap Catmull-Rom + 1.6-Sigma Clamp + Disocclusion Detection"] --> Dust
  Resolve --> Dust["3. Copy + Additive Dust (RG16F)<br/>7,000 Depth-Tested Volumetric Dust Motes"]
  Dust --> Bloom["4. 6-Level Bloom Pyramid (RG16F)<br/>Threshold 0.45 -> Downsample -> Additive Upsample"]
  Dust --> Present["5. CRT Present (Native Display Res)<br/>Unsharp Mask, Green-to-White-Cyan Tube, Rolling Scanlines, Flicker"]
  Bloom --> Present
```

- **Disocclusion-Aware Temporal Resolve (`resolve.frag.glsl`)**: Reprojects the previous frame's full-res `RGBA16F` history using the nearest depth in the `3 × 3` neighborhood (`front = min(front, light.z)`), samples with a 5-tap Catmull-Rom filter (`sharpSample`), clamps to `mean ± 1.6σ`, and detects newly uncovered background (`uncovered`) so fast-moving foreground pillars never leave trailing smears.
- **CRT Presentation (`present.frag.glsl`)**: Applies a 4-neighbor unsharp mask (`SHARPEN = 0.45`), blends `0.30×` 6-level bloom, and maps `(light, energy)` to phosphor green with white-cyan hot energy (`tube()`), rolling 3-CSS-pixel beam-spread scanlines, 24-step CRT flicker, rounded bezel vignette, and animated grain.
- **Unified Pointer Camera (`camera.ts`)**: Supports smooth auto-drift, single-pointer drag with frame-rate-independent inertia (`SPIN_KEPT = 0.92`), mouse-wheel zoom, and two-finger pinch zoom (`NEAREST = 2.5` to `FARTHEST = 20`).

---

## 5. Memory Budget & Adaptive Quality (`src/quality.ts`)

- **Pixel Caps**: Display backing resolution is capped at `MAX_DISPLAY_PIXELS = 6,000,000` (`MAX_PIXEL_RATIO = 2`) and the scene pass at `MAX_SCENE_PIXELS = 2,000,000`, keeping picture buffer VRAM at **~53 MB** even on 4K/5K displays.
- **Adaptive Resolution Scaler**: `Quality` monitors 60-frame rolling averages and steps `sceneScale` through `[1.0, 0.85, 0.70, 0.55, 0.42]` whenever sustained frame times exceed `21 ms` (dropping to **6–7.5 ms** at the lowest tier), recovering after 8 smooth windows.

### Measured Performance (8 GB M1, 1440×900 Retina / 2880×1800)

Median GPU frame times against the original raymarched prototype (`html-page-archive/glsl-grid.html`):

| Moment | Original Raymarched Prototype | Hybrid WebGL2 (`glsl-grid`) |
| --- | --- | --- |
| 3 s | 24.3 ms | **12.3 ms** |
| 8 s | 28.2 ms | **13.1 ms** |
| 16 s | 24.4 ms | **12.4 ms** |
| 30 s | 27.2 ms | **12.5 ms** |
| 47 s | 33.3 ms | **12.1 ms** |

---

## 6. Codebase Structure

```text
glsl-grid/
├── index.html                   # Fullscreen #canvas host
├── package.json                 # Zero-runtime-dependency Vite + TypeScript config
├── tsconfig.json                # Strict ES2022 bundler config
├── screenshots/                 # Captured WebGL2 frames
└── src/
    ├── main.ts                  # WebGL2 boot, resize, rAF loop & context-loss recovery
    ├── constants.ts             # Shared material IDs, CELL, FIELD, SIGHT & BALL_COPY
    ├── camera.ts                # Auto-drift, pointer drag/inertia, wheel & pinch zoom
    ├── meshes.ts                # Procedural strut, hub, stay & gyroscope-ball LOD meshes
    ├── visible.ts               # Zero-allocation frustum culling & 4-tier LOD collector
    ├── gl.ts                    # WebGL2 + EXT_color_buffer_float, constant injection & buffers
    ├── renderer.ts              # 5-pass pipeline (solid -> resolve -> dust -> bloom -> present)
    ├── quality.ts               # Pixel caps and adaptive resolution scaler
    ├── style.css                # Fullscreen canvas & error notice layout
    └── shaders/
        ├── common.glsl          # Shared Frame UBO, projection, hash & squeeze helpers
        ├── lattice.glsl         # 48-fold cubic symmetry & plainLattice() SDF for lighting
        ├── surface.glsl         # 9 procedural materials, SDF shadows/AO/reflections & pulses
        ├── solid.{vert,frag}.glsl # Breathing instanced placement, tumbling rings & shading
        ├── resolve.frag.glsl    # Depth reprojection, 5-tap Catmull-Rom & disocclusion resolve
        ├── copy.frag.glsl       # Copies resolved RG signal into scene target
        ├── dust.{vert,frag}.glsl# 7,000 depth-tested additive volume dust motes
        ├── fullscreen.vert.glsl # Vertex-less fullscreen triangle
        ├── bloom.frag.glsl      # 6-level thresholded tent downsample & additive upsample
        └── present.frag.glsl    # Unsharp mask, green-to-white-cyan CRT, scanlines & grain
```

---

## 7. Running Locally

Requires **Node.js 18+** and a browser with **WebGL2** and **`EXT_color_buffer_float`** support.

```bash
cd glsl-grid
npm install
npm run dev
```

- **Drag** to orbit with inertia; **scroll** or **pinch** to zoom between `2.5` and `20` units.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server with HMR |
| `npm run typecheck` | Run strict TypeScript type checking (`tsc --noEmit`) |
| `npm run build` | Type-check and build a static production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
