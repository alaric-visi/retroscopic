# 24-Cell

A real-time WebGL2 4D polytope visualizer that renders the regular **24-cell** (*icositetrachoron*) and its nested self-dual inside an interactive green-phosphor CRT display. Built in TypeScript with zero runtime dependencies, custom procedural instanced geometry (~525,000 triangles), and a multi-pass `RG16F` signal pipeline.

![24-Cell Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Orbital Detail**<br>![Orbital Detail](screenshots/orbital-detail.png) | Close-up of the lathe-turned end collars with fluted grip bands, segmented lamp slits, three helical strands wound around circuit-etched cores, faceted vertex hubs with gyroscope rings, and subtle etched-glass triangular faces. |
| **Interactive Shockwave & Wakefulness**<br>![Interactive Shockwave and Wakefulness](screenshots/shockwave-wake.png) | High-wakefulness state after pointer movement and clicks: struts bend under the fixed-point shockwave displacement field, energy pulses surge along the primal struts and dual filaments, phosphor trails smear behind fast-moving edges, and overdriven highlights roll off from emerald green into pale mint. |

---

## 1. 4D Geometry & Self-Duality (`src/cell24.ts`)

The 24-cell is unique among regular convex 4-polytopes in having no 3D analogue and being **self-dual**: connecting the centers of its 24 octahedral cells yields a second 24-cell nested concentrically inside the first.

- **Primal 24-cell**: 24 vertices formed by all permutations of $(\pm 1, \pm 1, 0, 0)$. Connecting pairs at squared Euclidean distance $d^2 = 2$ yields **96 struts** and **96 triangular faces**, with **24 vertex hubs**.
- **Dual 24-cell**: 24 vertices at the centers of the octahedral cells — the 8 axis permutations $(\pm 1, 0, 0, 0)$ plus the 16 half-integer vertices $(\pm\tfrac{1}{2}, \pm\tfrac{1}{2}, \pm\tfrac{1}{2}, \pm\tfrac{1}{2})$. Connecting pairs at $d^2 = 1$ yields **96 glowing filaments** and **24 nodes**.
- **Orientation Reference (`Link`)**: Each edge and vertex link stores `(a, b, ref)`, where `ref` is a shared adjacent vertex. In the vertex shader, `ref` provides a continuous, twist-free local reference frame (`axis`, `side`, `up`) for orienting collars, clamps, and helical strands without gimbal lock.

### 4D Rotation & Perspective Projection

Once per frame on the CPU, `projectVertices()` scales all 48 vertices by `CELL_SIZE` and applies four simultaneous plane rotations:

| Rotation Plane | Angular Velocity |
| --- | --- |
| $XW$ | `0.22 * t` |
| $YW$ | `0.15 * t + 0.5 * wake` |
| $ZW$ | `0.11 * t` |
| $XY$ | `0.06 * t` |

Each rotated 4D point $(x, y, z, w)$ is then projected to 3D from a 4D viewpoint at $w_{\text{eye}} = 2.6$ (clamped by $w_{\text{near}} = 0.6$):

$$\text{scale} = \frac{w_{\text{eye}}}{\max(w_{\text{eye}} - w,\; w_{\text{near}})} \cdot \text{breathe}$$

The result is packed into `uVerts[48]` inside the shared `Frame` uniform buffer as `(x, y, z, nearness)`, where `nearness` $\in [0, 1]$ encodes normalized $w$-depth so fragments closer along the fourth dimension shade brighter (`0.62 + 0.62 * nearness`).

---

## 2. Procedural Instanced Geometry (`src/meshes.ts`, `src/shaders/solid.vert.glsl`)

Instead of raymarching all 96 edges per pixel, every structural element is generated procedurally at startup as a `Mesh` (`Float32Array` vertices + `Uint16Array` indices) and drawn with `gl.drawElementsInstanced`.

### Link-Space Parameterization

All solid parts share a single 9-float vertex layout (`PART_LAYOUT = [4, 3, 2]`):

| Attribute | Components | Meaning |
| --- | --- | --- |
| `location = 0` (`aPlace`) | `t, axial, x, y` | Normalized position `t` $\in [0, 1]$ along link $a \to b$, axial offset in strut radii, and radial cross-section `(x, y)` in strut radii |
| `location = 1` (`aNormal`) | `nAxial, nx, ny` | Surface normal in link-local cylindrical frame |
| `location = 2` (`aSurface`) | `material, angle` | Material ID (`0..4`) and circumferential UV `[0, 1]` |
| `location = 3` (`aLink`, divisor 1) | `a, b, ref, instance` | Per-instance `uvec4` vertex indices and instance seed |

Because offsets other than `t` are expressed in **strut radii**, machined fittings keep their physical proportions when 4D perspective stretches a strut. When 4D rotation foreshortens a strut drastically, `fit = min(1.0, len / (uRadius * 20.0))` smoothly scales the axial offsets so end collars never invert through each other. Parts also slim down near the camera (`smoothstep(0.2, 1.8, dist)`) to avoid filling the viewport during close passes.

### Instanced Assemblies

- **Struts (96 instances)**: Etched core cylinder (`core`), three 7-turn helical strands (`strand`), mirrored lathe-turned end collars with recessed lamp slits (`collar` / `slit`), central coupling with lit slit, and two intermediate clamps.
- **Hubs (24 instances)**: Faceted sphere, equatorial collar with lit groove, and twin concentric gyroscope tori.
- **Dual Filaments (96 instances)** & **Dual Nodes (24 instances)**: Fine glowing runners and ringed spherical nodes marking the self-dual 24-cell.
- **Etched-Glass Faces (96 instances)**: Unit triangle subdivided `12 × 12` (`faceMesh()`) in barycentric coordinates so each glass pane bends smoothly alongside its surrounding deformed struts.

---

## 3. Interaction, Deformation & Wakefulness (`src/interaction.ts`, `src/shaders/frame.glsl`)

- **Critically Damped Pointer Spring**: Pointer coordinates in NDC drive a critically damped spring (`SPRING_STIFFNESS = 38`, damping $= 2\sqrt{38}$) that gently steers the orbital camera (`orbitCamera`) and warps nearby geometry. All decay rates are expressed at 60 fps and rescaled by `dt * 60` so 120 Hz displays behave identically.
- **Click Shockwaves**: Up to `MAX_CLICKS = 8` concurrent clicks are uploaded to `uClicks[8]` as `(x, y, age, energy)`. Each click radiates a damped sinusoidal radial displacement wave and an expanding Gaussian flash ring (`clickGlow()`).
- **Fixed-Point Deformation**: `deform(p)` and `deformAlong(p, dir, bentDir)` evaluate two fixed-point displacement steps with a soft saturation limiter (`shock / (1.0 + 1.5 * length(shock))`) so overlapping clicks bend struts organically without folding them through themselves. Finite-differencing along `dir` computes the tangent `bentDir` so cross-sections and normals stay aligned to the curved strut.
- **Wakefulness (`wake`)**: Continuous pointer motion and clicks build an activity score that smoothly raises `wake` from `0.05` toward `1.0` (and slowly decays at rest). Higher wakefulness accelerates $YW$ 4D rotation, thickens struts, amplifies travelling energy pulses, and brightens face lattices and Fresnel rims.

---

## 4. Multi-Pass WebGL2 Render Pipeline (`src/renderer.ts`, `src/gl.ts`)

Because the entire piece is a monochrome green phosphor signal, intermediate render targets use a **two-channel format** (`RG16F` when `EXT_color_buffer_float` is available, falling back to `RG8`), halving VRAM bandwidth and footprint compared to `RGBA16F`:

- **`R` channel**: Total phosphor signal (lit surface + emissive contribution + fog)
- **`G` channel**: Emissive glow mask (slits, circuit etching, filaments, energy pulses, click flashes)

```mermaid
flowchart LR
  UBO["Frame UBO (std140)<br/>Camera, Clicks, 48 Projected 4D Verts"] --> Scene
  Scene["1. Scene Pass (4x MSAA RG16F + D24)<br/>Backdrop -> Solids -> Glass Faces -> 2,600 Dust"] --> Resolve["Blit Resolve + Invalidate MSAA"]
  Resolve --> Trail["2. Phosphor Trail Pass (Half-Res Ping-Pong)<br/>max(scene, blurredPrev * decay)"]
  Resolve --> Bloom["3. Bloom Pyramid (6 Mip Levels)<br/>Extract Glow + Highlights -> Downsample -> Additive Upsample"]
  Resolve --> Present["4. CRT Present Pass (Full Display Res)<br/>Phosphor Tone Map, Beam-Spread Scanlines, Sweep, Grain"]
  Trail --> Present
  Bloom --> Present
```

### Pass Breakdown

1. **Scene Pass (`multisampled` $\to$ `scene`)**:
   - **Backdrop (`backdrop.frag.glsl`)**: Renders a spherical latitude/longitude graticule using dual-offset `atan` derivatives to eliminate the $\pm\pi$ longitude seam, plus horizon haze.
   - **Solids (`solid.vert.glsl`, `solid.frag.glsl`)**: Depth-tested, back-face-culled instanced draw of all 4 solid assemblies. Uses analytical `fwidth`-filtered procedural patterns (`gridLine`) for circuit traces, helical strand weave, fluted collar grip normals, brushed metal bands, and segmented lamp slits, lit by a moving key light, subtle eye fill, Fresnel rim, and a procedural studio reflection environment.
   - **Etched Glass & Dust (`face.*`, `dust.*`)**: Depth-tested with depth writes disabled and additive blending (`ONE, ONE`). Faces render anti-aliased barycentric lattice lines, concentric contours, and sweeping scan waves; `2,600` procedural dust particles drift through the volume as `gl.POINTS`.
   - **Resolve**: `blitFramebuffer` resolves 4× MSAA into `scene`, followed by `invalidateFramebuffer` on the multisampled color and depth attachments so tile-based GPUs (such as Apple Silicon) avoid writing transient MSAA buffers back to RAM.
2. **Phosphor Trail (`trail.frag.glsl`)**: Half-resolution ping-pong feedback buffer computing `max(scene, boxBlur4(previous) * decay)`. Taking `max` guarantees energy monotonicity (no runaway feedback) while the small 4-tap blur simulates phosphor bloom spread and melts discrete ghost steps on fast-moving edges.
3. **6-Level Bloom Pyramid (`bloom.frag.glsl`)**: Downsamples through 6 half-size mip targets using a 9-tap tent kernel (`uExtract = 1` on level 0 extracts `G + max(R - 0.75, 0) * 0.6`), then additively upsamples back up with `0.72` gain per level.
4. **CRT Present (`present.frag.glsl`)**: Runs at full display resolution, combining `scene.r + afterglow + bloom`, radial vignette, beam-spread scanlines (brighter beams widen to fill dark inter-scanline gaps), a slow vertical refresh sweep, animated hash grain, and a custom phosphor response curve that rolls overdriven highlights from deep emerald green into pale mint instead of clipping flat.

---

## 5. Memory Budget & Adaptive Quality (`src/quality.ts`)

`24-cell` is engineered to stay smooth and within **~75 MB** of GPU buffer memory regardless of display resolution:

- **Pixel Caps**: Display backing resolution is capped at `MAX_DISPLAY_PIXELS = 6,000,000` (and `MAX_PIXEL_RATIO = 2`), while the 3D scene pass is capped at `MAX_SCENE_PIXELS = 2,000,000`. The final CRT present pass always renders at full display resolution so scanlines and grain remain sharp.
- **Adaptive Scaling**: `Quality` monitors real frame times in 60-frame windows (ignoring gaps > 250 ms from backgrounded tabs). If the rolling average exceeds `21 ms` (~48 fps), `sceneScale` steps down through `[1.0, 0.85, 0.70, 0.55, 0.42]`. After 8 consecutive smooth windows, it cautiously recovers (up to 3 retries). If shedding pixels at the lowest tier fails to improve frame time by at least 8% (e.g., on a 30 Hz or battery-capped display), it restores full detail automatically.
- **Zero-Leak Resizing**: All framebuffers, textures, and multisampled renderbuffers are destroyed as a unit (`freeTargets()`) before reallocation whenever resolution or quality tier changes.

### Measured Performance (8 GB M1, 1440×900 Retina)

Measured against the original single-file raymarched prototype (`html-page-archive/24-cell.html`):

| Metric | Raymarched Prototype | Instanced WebGL2 (`24-cell`) |
| --- | --- | --- |
| Frame time | 26–39 ms (< 40 fps) | **12 ms** (13 ms with 8 active clicks) |
| 3D scene resolution | 604×378 (no AA) | **1789×1118**, 4× MSAA |
| Geometry | 96 plain SDF tubes | **~525,000 triangles** |
| Graphics buffers | 3.5 MB | **≤ 75 MB** (capped at any window size) |

---

## 6. Codebase Structure

```text
24-cell/
├── index.html                   # Fullscreen canvas host
├── package.json                 # Vite + TypeScript scripts
├── tsconfig.json                # Strict ES2022 bundler config
├── screenshots/                 # Captured WebGL2 frames
└── src/
    ├── main.ts                  # Entry point, rAF loop, context-loss recovery
    ├── gl.ts                    # WebGL2 context, shader compilation, RG16F & MSAA targets
    ├── cell24.ts                # Primal & dual 24-cell topology, 4D rotation & projection
    ├── camera.ts                # Orbital camera, view-projection matrix, ray basis
    ├── meshes.ts                # Procedural struts, hubs, filaments, nodes, subdivided faces
    ├── interaction.ts           # Critically damped pointer spring, click ring buffer, wakefulness
    ├── quality.ts               # Pixel-count caps and adaptive resolution scaler
    ├── renderer.ts              # Multi-pass WebGL2 pipeline and Frame UBO packing
    ├── style.css                # Full-bleed viewport layout
    └── shaders/
        ├── frame.glsl           # Shared std140 Frame UBO, deformation, shockwave & gridLine helpers
        ├── fullscreen.vert.glsl # Vertex-less fullscreen triangle
        ├── backdrop.frag.glsl   # Spherical graticule and horizon haze
        ├── solid.vert.glsl      # Link-space instanced deformation and normal frame
        ├── solid.frag.glsl      # Procedural etching, fluted collars, slits, pulses, studio reflections
        ├── face.vert.glsl       # Deformed barycentric face projection
        ├── face.frag.glsl       # Etched-glass lattice, contour & scanline shading
        ├── dust.vert.glsl       # Procedural drifting volume dust
        ├── dust.frag.glsl       # Soft circular dust sprite
        ├── trail.frag.glsl      # Phosphor persistence feedback
        ├── bloom.frag.glsl      # 9-tap tent downsample/extract & additive upsample
        └── present.frag.glsl    # CRT tone mapping, beam-spread scanlines, sweep & grain
```

---

## 7. Running Locally

Requires **Node.js 18+** and a browser with **WebGL2** support.

```bash
cd 24-cell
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
