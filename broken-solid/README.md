# Broken Solid

A real-time WebGL2 + Three.js study of a deliberately malformed truncated tetrahedron rendered as shattered, parallax-occluded armor plating mounted on a trussed structural frame, with its intact geometric counterpart glowing inside — all presented through a single-pass green-to-cyan phosphor CRT shader.

![Broken Solid Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Stress Fracture & Truss Frame**<br>![Stress Fracture and Truss Frame](screenshots/stress-fracture.png) | Voronoi impact-shattered shards lifting and tilting as travelling stress waves pass through, exposing beveled laminate edges and a hot molten-vein membrane beneath, framed by three-rail cross-braced truss girders and 1,400 orbiting debris splinters. |
| **Interior Ghost & Etched Panes**<br>![Interior Ghost and Etched Panes](screenshots/interior-ghost.png) | Looking through the one-sided faces (rendered from behind as translucent etched-grid panes) into the hollow cavity where a smaller, geometrically intact truncated tetrahedron counter-rotates and casts radial point light outward onto the broken shell. |

---

## 1. Intentional Topology & The Intact Ghost (`src/solid.ts`)

The geometry preserves an intentionally flawed truncated tetrahedron:

- **Broken Shell (`CORNERS`, `FACES`)**: 12 vertices in odd multiples of `UNIT = 0.6` and 20 one-sided triangular faces. Two corners (`8` and `11`) are displaced from their canonical positions and most faces bridge non-adjacent corners, creating intersecting and open cavities. All unique edges are extracted via `brokenEdges()` to drive the truss girder frame.
- **Intact Ghost (`intactSolid()`)**: Generates the mathematically valid truncated tetrahedron — all permutations of $(\pm 3, \pm 1, \pm 1) \cdot 0.6$ with an even number of minus signs, connected at edge length $\sqrt{8} \cdot 0.6$. Scaled to `0.36×` and counter-rotated at `(-1.7 * TURN_X, 0, -0.9 * TURN_Y)`, it glows at the origin and acts as an internal point-light source in `lighting.glsl`.

---

## 2. Voronoi Impact Shattering & Animated Shards (`src/shards.ts`, `src/shaders/shard.vert.glsl`)

Each of the 20 triangular faces is flattened into a local 2D tangent frame (`layFlat`) with a seeded random UV rotation and offset (`SEED = 1974` so the fracture pattern is deterministic across visits), then shattered into convex shards:

1. **Impact-Biased Voronoi Partitioning (`shatter`)**: A random impact point is sampled inside the triangle; seed points (`SHARDS_PER_UNIT_AREA = 17`, minimum 8 per face) are distributed radially with distance $\propto r^{0.8}$ so small splinters cluster near the impact while larger armor plates survive farther out.
2. **Half-Plane Clipping**: Each cell is clipped against an inset triangle boundary (`EDGE_MARGIN = 0.014` to clear the truss girders) and against every pairwise Voronoi bisector pulled back by `HALF_CRACK = 0.0045` to carve physical fracture gaps.
3. **3D Extrusion (`ShardMesh`)**: Every surviving shard is extruded into a flat top face, a sloped bevel rim (`BEVEL_WIDTH = 0.011`, `BEVEL_DROP = 0.008`), and vertical broken laminate sides (`THICKNESS = 0.055`), packed into a **single merged `BufferGeometry`** so all 20 shattered faces draw in one call.
4. **Vertex-Shader Stress Animation (`shard.vert.glsl`)**: Each vertex carries its shard's rest centroid and seed (`aShard`), face normal (`aFaceNormal`), tangent (`aTangent`), and plating UV / depth / crack distance (`aSurface`). Every frame, `stress(aShard.xyz, uTime)` evaluates a travelling stress wave that lifts each shard along its face normal and tilts it around a seeded in-plane axis using Rodrigues' rotation formula.

### Dual-Sided Sub-Membrane (`membraneGeometry`, `membrane.frag.glsl`)

Positioned `0.05` units behind each shattered face is a single triangle rendered twice:

- **Front Side**: An emissive molten-vein layer modulated by `stress()` and cooled near the frame edges via exact barycentric distance to each triangle side (`aFromSides`), visible through the cracks between lifted shards.
- **Back Side (`#define PANE`, additive blending)**: Honors the original prototype's one-sided face transparency by drawing a faint anti-aliased etched grid and Fresnel rim when viewed from inside the solid, keeping the interior ghost visible.

---

## 3. Baked Procedural Plating & Parallax Occlusion (`src/plating.ts`, `src/shaders/shard.frag.glsl`)

Rather than evaluating complex procedural panel geometry per pixel every frame, `bakePlating()` renders `plating.frag.glsl` **once at startup** into two repeating `2048 × 2048` mipmapped textures (with up to 8× anisotropic filtering):

| Texture | Format | Channels |
| --- | --- | --- |
| `relief` | `RGBA8` | `RG`: tangent-space normal XY · `B`: surface height · `A`: emissive lamp/circuit glow |
| `finish` | `RG8` | `R`: surface albedo · `G`: glossiness |

In `shard.frag.glsl`, top-surface fragments with mip `lod < 4.0` run a **9-step Parallax Occlusion Mapping** raymarch (`meetRelief`, `RELIEF_DEPTH = 0.012`) with linear secant refinement between the straddling height samples. This gives vents, recessed panel seams, rivets, and circuit channels genuine perspective depth and self-occlusion at negligible per-frame cost. Near shard boundaries (`fromCrack`), surfaces pick up heat-modulated scorching and lip-spill glow; broken side walls shade as layered laminate that glows hottest toward the inner membrane.

---

## 4. Structural Frame, Hubs, Debris & Dust (`src/parts.ts`, `src/stage.ts`)

All mechanical hardware is built procedurally and merged into instanced meshes with a per-vertex `aFinish` attribute (`metal`, `dark`, `lamp`, `filament`, `ghost`):

- **Three-Rail Truss Girders (`girderGeometry`)**: Edges from `brokenEdges()` are grouped by exact length so matching edges share a single `InstancedMesh`. Each girder combines a glowing central filament rod, three perimeter rails, triangular cross-bracing bays (`BAY_LENGTH = 0.075`), mirrored lathe-turned end collars with recessed lamp rings, and evenly spaced intermediate clamps.
- **Ringed Ball-Joint Hubs (`hubGeometry`)**: 12 instanced corner hubs combining a central sphere, equatorial and axial lathe-turned collars with lit grooves, twin concentric torus rings (`metal` + `filament`), and 12 radial bolts.
- **Orbiting Debris & Volume Dust**: `1,400` instanced octahedron splinters (`debris.*`) spawned from shard centroids drift outward along face normals, accompanied by `1,800` additive volume dust motes (`dust.*`) rendered as `gl.POINTS`.

---

## 5. Five-Pass WebGL2 Render Pipeline (`src/pipeline.ts`, `src/shaders/lighting.glsl`)

All intermediate color targets use a **two-channel `RG16F` signal format** (`R = phosphor signal`, `G = emissive glow`), falling back to `RG8` if `EXT_color_buffer_float` is unavailable — cutting framebuffer memory and bandwidth in half compared to `RGBA16F`.

```mermaid
flowchart LR
  Shadow["1. Shadow Pass (2048x2048 D16)<br/>Orthographic Key Light + Hardware PCF"] --> Scene
  Plating["Startup Bake (2048x2048)<br/>Relief RGBA8 + Finish RG8"] --> Scene
  Scene["2. Scene Pass (4x MSAA RG16F)<br/>Shards, Trusses, Hubs, Membrane, Ghost, Debris, Dust"] --> Trail["3. Phosphor Trail (Half-Res Ping-Pong)<br/>max(scene, blur(prev) * decay)"]
  Scene --> Bloom["4. Bloom Pyramid (6 Mip Levels)<br/>Extract Glow + Highlights -> Downsample -> Additive Upsample"]
  Scene --> Present["5. CRT Present (Native Display Res)<br/>Green-to-Cyan Phosphor, Rolling Scanlines, Flicker, Bezel Mask"]
  Trail --> Present
  Bloom --> Present
```

### Key Pipeline Details

- **Hardware-Filtered Shadow Map (`createShadowTarget`)**: Renders shadow casters (shards, girders, hubs) using a minimal depth-only shader (`SHADOW_ONLY`) into a `2048 × 2048` 16-bit `DepthTexture`. Because Three.js r128 does not expose hardware shadow comparison, `pipeline.ts` configures `GL_TEXTURE_COMPARE_MODE = GL_COMPARE_REF_TO_TEXTURE` (`LEQUAL`) directly on the underlying WebGL2 texture, enabling 4-tap hardware PCF via `sampler2DShadow` in `lighting.glsl`.
- **Unified Lighting (`lighting.glsl`)**: Combines shadowed key light, Blinn-Phong highlights, inverse-square point illumination from the central ghost (`toGhost = -world`), a procedural studio reflection environment (`studio()`), Fresnel grazing boost, cavity occlusion, and exponential depth fog. Signal output is capped near `1.8` before resolve so 4× MSAA can cleanly anti-alias specular edges.
- **CRT Presentation (`present.frag.glsl`)**: Replaces the original prototype's multi-layer CSS filters with a single full-resolution fragment pass featuring a green-to-cyan overdriven phosphor curve (`phosphor()`), rolling 3-CSS-pixel scanlines with dynamic beam spread, subtle 24-step CRT flicker, rounded bezel vignette, and animated grain.

---

## 6. Memory Budget & Adaptive Quality (`src/quality.ts`)

- **Hard Pixel Caps**: Display backing resolution is capped at `MAX_DISPLAY_PIXELS = 6,000,000` (`MAX_PIXEL_RATIO = 2`), while the 3D scene target is capped at `MAX_SCENE_PIXELS = 2,000,000` — keeping total allocated GPU memory around **~120 MB** even on 4K/5K displays.
- **Adaptive Resolution Scaler**: `Quality` tracks 60-frame rolling averages (ignoring gaps > 250 ms). Sustained frame times above `21 ms` (~48 fps) step `sceneScale` down through `[1.0, 0.85, 0.70, 0.55, 0.42]`, cautiously recovering after 8 smooth windows (up to 3 retries) or restoring full resolution if pixel reduction yields less than 8% speedup (e.g., on a 30 Hz / battery-capped display).

### Measured Performance (8 GB M1, 1440×900 Retina)

Measured against the original prototype (`html-page-archive/broken-solid.html`):

| Metric | Original Prototype | Upgraded WebGL2 (`broken-solid`) |
| --- | --- | --- |
| Frame time | 4.4 ms (excluding CSS filter layers) | **9.5 ms** typical (12 ms p95) |
| 3D scene resolution | 1.3M pixels (stretched) | **2.0M pixels**, 4× MSAA |
| Output canvas | 1440×900 stretched | **2880×1800** native |
| Allocated GPU memory | — | **~120 MB** (capped at any window size) |

---

## 7. Codebase Structure

```text
broken-solid/
├── index.html                   # Fullscreen stage container
├── package.json                 # Three.js r128 + Vite + TypeScript scripts
├── tsconfig.json                # Strict ES2022 bundler config
├── screenshots/                 # Captured WebGL2 frames
└── src/
    ├── main.ts                  # WebGL2 boot, resize, rAF loop, context-loss recovery
    ├── solid.ts                 # 12 broken corners, 20 faces, broken edges & intact ghost
    ├── shards.ts                # Voronoi impact shattering, beveled shards & sub-membrane
    ├── parts.ts                 # Procedural three-rail truss girders, hubs, filaments & nodes
    ├── plating.ts               # Startup 2048x2048 procedural plating texture baker
    ├── stage.ts                 # Scene assembly, instancing, shadow casters & animation
    ├── pipeline.ts              # 5-pass WebGL2 pipeline (shadow -> scene -> trail -> bloom -> present)
    ├── materials.ts             # GLSL3 ShaderMaterial builder with shared common/lighting includes
    ├── fullscreen.ts            # Vertex-less fullscreen triangle helper
    ├── quality.ts               # Pixel caps and adaptive resolution scaler
    ├── style.css                # Full-bleed black viewport styling
    └── shaders/
        ├── common.glsl          # Shared hash, noise & travelling 3D stress wave
        ├── lighting.glsl        # Hardware PCF shadows, ghost light, studio reflections & fog
        ├── plating.frag.glsl    # Procedural armor panels, vents, rivets, circuits & lamps
        ├── shard.vert.glsl      # Stress-wave shard lifting & Rodrigues tilt
        ├── shard.frag.glsl      # 9-step Parallax Occlusion Mapping, scorching & laminate sides
        ├── membrane.vert.glsl   # Sub-plate membrane projection
        ├── membrane.frag.glsl   # Molten crack veins (front) & etched glass grid (back PANE)
        ├── part.vert.glsl       # Instanced girder, hub & ghost transform
        ├── part.frag.glsl       # Brushed metal, dark struts, pulsing lamps & ghost glow
        ├── debris.vert.glsl     # Orbiting splinter kinematics
        ├── debris.frag.glsl     # Lit splinter shading
        ├── dust.vert.glsl       # Drifting volume dust positions & point sizing
        ├── dust.frag.glsl       # Soft circular dust sprite
        ├── fullscreen.vert.glsl # Fullscreen triangle vertex shader
        ├── trail.frag.glsl      # Phosphor persistence feedback
        ├── bloom.frag.glsl      # 6-level tent downsample/extract & additive upsample
        └── present.frag.glsl    # Green-to-cyan CRT phosphor, rolling scanlines, flicker & bezel
```

---

## 8. Running Locally

Requires **Node.js 18+** and a browser with **WebGL2** support.

```bash
cd broken-solid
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
