# Icosahedron

A real-time WebGL2 + Three.js architectural geodesic dome rendered in **~1.0 million procedural triangles across 23 draw calls at 60 fps**: a 92-node / 270-edge / 180-face subdivided icosahedron built from instanced double I-beam trusses and lathe-turned hubs, skinned with iris-folding beveled mosaic tiles and etched reflective glass panes, lit from within by a caged star casting **shadow-map-free analytical icosahedral shadows** and quarter-resolution volumetric beams, reflected in an offline startup-baked courtyard cubemap, and presented through a green-to-cyan phosphor CRT shader.

![Icosahedron Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Volumetric Beams & Analytical Cage Shadows**<br>![Cage Shadows and Beams](screenshots/cage-shadows-and-beams.png) | Quarter-resolution volumetric god-rays (`beams.frag.glsl`) fanning out through the counter-rotating core icosahedron cage, while `cageLight()` projects crisp shadow-map-free shadows from all 30 cage struts and 12 hubs across the far mosaic interior. |
| **Seed Core & Iris-Folding Mosaic**<br>![Mosaic and Core](screenshots/mosaic-and-core.png) | Close framing of the counter-rotating seed icosahedron cage and pulsing star (`STAR_RADIUS = 0.40`), surrounded by recursively subdivided beveled mosaic tiles that fold open on the viewer-facing side and close on the far hemisphere, plus etched near-side glass reflections and 3,000 drifting dust motes. |

---

## 1. Geodesic Topology & Procedural Mechanical Hardware (`src/geodesic.ts`, `src/parts.ts`)

The outer shell (`SHELL_RADIUS = 4.32`, `SHELL_DETAIL = 2`) welds a detail-2 `IcosahedronGeometry` into **92 unique nodes, 270 edges, and 180 faces**, tagging every vertex and edge that lies on the underlying regular icosahedron (`original: true`):

- **Heavy vs. Standard Trusses (`trussGeometry`)**: Every edge is an instanced unit-length truss stretched to fit its span: twin parallel I-beams, 10 cross-laced diagonal bays, dark clamps, bolts, end blocks with lamp bars, and a glowing central wire carrying pulses. The **30 original icosahedron edges** use the `heavy` variant with flanking lamp strips so the parent icosahedron remains legible inside the geodesic sphere.
- **Lathe-Turned 12-Bolt Hubs (`hubGeometry`)**: Every node sits under an instanced double-sided turned disc (`19`-point revolved profile with recessed lamp rings, central beacon, and 12 perimeter bolts). The **12 original icosahedron corners** scale to `1.45×` (`ORIGINAL_HUB_SCALE`) and serve as the cyclic origins for the 8-second spherical light ripples (`stage.ts`).
- **Counter-Rotating Core Cage**: A plain icosahedron (`CAGE_RADIUS = 1.25`, `detail = 0`) built from the same heavy trusses and hubs (`0.62×` thickness) counter-rotates around a high-detail pulsing star (`IcosahedronGeometry(0.40, 12)`).

---

## 2. Iris-Folding Beveled Mosaic Skin & Etched Glass (`src/tiles.ts`, `src/shaders/tile.vert.glsl`, `src/shaders/glass.frag.glsl`)

- **Recursive Mixed-Size Mosaic (`mosaicGeometry`)**: Each of the 180 geodesic faces is recursively quarter-subdivided (minimum depth 2, up to depth 4 via `STOP_CHANCE = [1, 1, 0.3, 0.45, 1]`) with a deterministic seed (`SEED = 1974`). All resulting triangles share a single instanced beveled-prism template stretched in `tile.vert.glsl` from per-instance corner attributes (`aCornerA`, `aCornerB`, `aCornerC`).
- **View-Dependent Iris Opening (`closedness`)**: Faces turned toward the camera (`dot(-inward, cameraDir)`) fold their mosaic tiles cleanly away from the center of each face (`aTile.y` centredness) so the viewer sees straight into the starlit interior, while tiles on the far hemisphere stay recessed behind the lattice (`RECESS = 0.17`).
- **Spherical Ripples (`ripple()`)**: Every `8` seconds, a wave of elevation and brightness expands from one of the 12 original icosahedron corners (stepping by 5 modulo 12 to visit all 12 corners) across `3.9` radians, lifting mosaic tiles and illuminating etched glass seams.
- **Etched Reflective Glass Panes (`glass.frag.glsl`)**: Near-side faces keep the original prototype's black-mirror aesthetic as slightly domed, smeared, etched glass panes with anti-aliased fine triangular lattices, quarter divisions, border lines, and tick marks reflecting the baked courtyard cubemap.

---

## 3. Shadow-Map-Free Analytical Cage Shadows & Volumetric Beams (`src/shaders/common.glsl`, `src/shaders/beams.frag.glsl`)

Instead of allocating and rendering a cubemap shadow map around the central star every frame, `icosahedron` exploits the symmetry of the regular icosahedron:

- **Octant-Folded `cageLight(world)`**: Transforms the normalized world direction into the core cage's local frame via `uToCage` (the transpose of the core's rotation matrix) and mirrors it into the positive octant (`abs(d)`). Because an icosahedron looks identical across all 8 octants, testing just 3 half-edges and 3 vertices in `common.glsl` yields smooth analytical shadows from **all 30 cage struts and 12 hubs** at negligible cost.
- **Quarter-Res Volumetric God-Rays (`beams.frag.glsl`)**: Runs at `1/4` width and height (`BEAMS_LEVEL = 2`) before the scene pass. For each ray intersecting the outer shell (clamped at the inner cage sphere), it marches `22` IGN-dithered steps accumulating `cageLight(p) / (0.25 + r²)` modulated by `starPulse()`, then composites into the scene via an additive veil pass (`veil.*`) alongside `3,000` interior dust motes.
- **Offline Startup-Baked Courtyard Cubemap (`courtyard.ts`)**: Replaces the original prototype's six remote photos from `threejs.org` with a procedural `512 × 512` mipmapped `WebGLCubeRenderTarget` palace courtyard baked once at startup (`CubeCamera`). Rougher surfaces sample higher mip levels (`6.0 * (1.0 - gloss)`) in `lighting.glsl`.

---

## 4. Four-Pass `RG16F` Render Pipeline (`src/pipeline.ts`, `src/shaders/present.frag.glsl`)

All intermediate render targets use a **two-channel `RG16F` signal format** (`R = phosphor signal`, `G = emissive glow`, falling back to `RG8`), halving framebuffer VRAM compared to `RGBA16F`:

```mermaid
flowchart LR
  Bake["Startup Bake (Once)<br/>512x512 Mipmapped Courtyard Cubemap"] --> Scene
  Beams["1. Volumetric Beams (1/4 Res RG16F)<br/>22 IGN-Dithered Steps x Analytical cageLight()"] --> Scene
  Scene["2. Scene Pass (4x MSAA RG16F)<br/>Trusses, Hubs, Mosaic Tiles, Core Star -> Veil, 3k Dust, Etched Glass"] --> Bloom["3. 6-Level Bloom Pyramid (RG16F)<br/>Extract Glow + Highlights -> Downsample -> Additive Upsample"]
  Scene --> Present["4. CRT Present (Native Display Res)<br/>Green-to-Cyan Phosphor, Rolling 3-px Scanlines, Flicker, Bezel"]
  Bloom --> Present
```

- **CRT Presentation (`present.frag.glsl`)**: Replaces the original CSS filters and animated DOM layers with one native-resolution shader featuring green-to-cyan overdriven phosphor tone mapping, rolling 3-CSS-pixel beam-spread scanlines, 24-step CRT flicker, rounded bezel vignette, and animated grain.
- **Reduced Motion Support (`main.ts`)**: Honors `prefers-reduced-motion: reduce` by slowing time to `0.15×` (`CALM_PACE`).

---

## 5. Memory Budget & Adaptive Quality (`src/quality.ts`)

- **Pixel Caps**: Display backing resolution is capped at `MAX_DISPLAY_PIXELS = 6,000,000` (`MAX_PIXEL_RATIO = 2`) and the 3D scene pass at `MAX_SCENE_PIXELS = 2,000,000`, keeping total allocated GPU memory at **73 MB** even in a 5K window (with zero network downloads).
- **Adaptive Resolution Scaler**: `Quality` tracks 60-frame rolling averages and steps `sceneScale` through `[1.0, 0.85, 0.70, 0.55, 0.42]` whenever sustained frame time exceeds `21 ms` (down to **3.9 ms** at the lowest tier), recovering automatically after 8 smooth windows.

### Measured Performance (8 GB M1, 1440×900 Retina)

Measured in headless Chrome against the original prototype (`html-page-archive/icosahedron.html`):

| Metric | Original Prototype | Upgraded WebGL2 (`icosahedron`) |
| --- | --- | --- |
| Frame time | 4.5 ms (excluding CSS filters) | **8.7 ms** (3.9 ms at min quality) |
| Geometry | ~180 triangles + hairlines & dots | **~1.0 million triangles** in **23 draw calls** |
| 3D scene pixels | 5.2M uncapped | **≤ 2.0M**, 4× MSAA |
| Allocated GPU memory | — | **73 MB** (capped up to 5K) |
| Runtime network fetches | 6 cubemap photos | **None** (baked at startup) |

---

## 6. Codebase Structure

```text
icosahedron/
├── index.html                   # Fullscreen stage container & caption
├── package.json                 # Three.js r128 + Vite + TypeScript scripts
├── tsconfig.json                # Strict ES2022 bundler config
├── screenshots/                 # Captured WebGL2 frames
└── src/
    ├── main.ts                  # WebGL2 boot, reduced-motion pacing, resize & rAF loop
    ├── geodesic.ts              # Welded detail-2 icosahedron (92 nodes, 270 edges, 180 faces)
    ├── tiles.ts                 # Recursive mixed-size triangular mosaic & beveled prism template
    ├── parts.ts                 # Procedural double I-beam trusses & lathe-turned 12-bolt hubs
    ├── courtyard.ts             # Startup 512x512 mipmapped reflection cubemap baker
    ├── stage.ts                 # Shell/core assembly, ripple scheduler & orbital camera
    ├── pipeline.ts              # 4-pass RG16F pipeline (beams -> scene -> bloom -> present)
    ├── materials.ts             # GLSL3 ShaderMaterial helper with common/detail/lighting includes
    ├── fullscreen.ts            # Shared fullscreen triangle helper
    ├── quality.ts               # Pixel caps and adaptive resolution scaler
    ├── style.css                # Full-bleed black stage & caption styling
    └── shaders/
        ├── common.glsl          # Shared ripple(), octant-folded cageLight() & noise helpers
        ├── detail.glsl          # Shared anti-aliased line() helper
        ├── lighting.glsl        # Analytical star/cage lighting, moon light & courtyard cubemap
        ├── courtyard.{vert,frag}.glsl # Procedural palace courtyard reflection environment
        ├── beams.frag.glsl      # Quarter-res 22-step volumetric starlight god-ray marcher
        ├── veil.{vert,frag}.glsl# Composites volumetric beams into the scene
        ├── part.{vert,frag}.glsl# Trusses, hubs, wire pulses & brushed/lamp finishes
        ├── tile.{vert,frag}.glsl# Iris-folding beveled mosaic prism deformation & shading
        ├── glass.{vert,frag}.glsl # Etched, smeared, domed near-side reflective glass panes
        ├── star.{vert,frag}.glsl# Pulsing central star shader
        ├── dust.{vert,frag}.glsl# 3,000 additive interior dust motes
        ├── fullscreen.vert.glsl # Vertex-less fullscreen triangle
        ├── bloom.frag.glsl      # 6-level tent downsample/extract & additive upsample
        └── present.frag.glsl    # Green-to-cyan CRT phosphor, rolling scanlines & bezel
```

---

## 7. Running Locally

Requires **Node.js 18+** and a browser with **WebGL2** support.

```bash
cd icosahedron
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
