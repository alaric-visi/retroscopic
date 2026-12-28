# Luma

A real-time WebGL2 + Three.js volumetric field of **5,000 procedural metal-and-glass triangular lanterns** drifting inside an 800-unit cube (~590,000 triangles across 20 draw calls at 60 fps): **triangle-space parametric 3-LOD meshes**, a **200×25 per-shard lamp pre-pass**, a **`32³` 3D volumetric wave-lit haze pass**, glowing nearest-neighbor threads, **24,000 tumbling metallic chips**, and a native-resolution green-to-mint phosphor CRT shader.

![Luma Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Near-LOD Lantern Cluster**<br>![Near-LOD Lantern Cluster](screenshots/lantern-cluster.png) | Large shards (`2×` to `6.5×` scale, ~1 in 14) rendered at full `near` LOD: beveled outer rails with grooved glowing wires, edge clamps, three telescoping inner rings that lift apart as `railWave()` passes, central glowing gems, 14-sided turned corner lamps, and double-sided etched reflective glass panes. |
| **5,000-Shard Wave Field**<br>![5,000-Shard Wave Field](screenshots/wave-field.png) | Full 800-unit rotating cube showing seamless 3-tier screen-size LOD transitions (`near` / `middle` / `far`), nearest-neighbor pulse threads, 24,000 glinting chips, quarter-resolution volumetric haze illuminating dense clusters, and distance fade. |

---

## 1. Triangle-Space Parametric Lanterns & 3-Tier LOD (`src/lantern.ts`, `src/shaders/lantern.vert.glsl`)

The original prototype (`html-page-archive/luma.html`) updated 15,000 one-pixel lines and 15,000 square dots on the CPU every frame (2.8 ms CPU, with a feedback bug that burned out the line waves shortly after load).

This WebGL2 rewrite turns every one of the 5,000 arbitrary triangles into a real solid lantern using just **three template meshes** (`near`, `middle`, `far`):

- **Abstract Triangle Coordinates (`aPlace = [edge, along, inset, layer]`)**: Instead of storing world-space vertices, `lantern.ts` encodes every vertex relative to an abstract triangle — which edge (`0..2`), how far along that edge (`0..1`), how far inset toward the inscribed-circle center (`0..1`), and which telescoping layer (`-1, 0, 1, 2`), plus a local offset scaled by the triangle's inradius (`s.unit`).
- **GPU Bending & Wave-Driven Telescoping (`lantern.vert.glsl`)**: At render time, each instance fetches its triangle's exact corners, incenter, and inradius from a packed `1000 × 25` `RGBA32F` `DataTexture` (`uShards`), bends the template smoothly onto the shard, and lifts its three inner rings alternately up and down (`aPlace.w * s.unit * (0.05 + 0.38 * open)`) as `railWave()` crests across it.
- **Screen-Size Frustum Culling & LOD (`Stage.chooseShards`)**: Every frame (`~0.7 ms` CPU), `stage.ts` frustum-culls all 5,000 shards and buckets visible indices into dynamic `InstancedBufferAttribute` batches (`Batch`) by projected inradius pixels (`pixels = inradius * pixelsPerUnit * detail / dist`):
  - **Near (`> 15 px`)**: Full beveled rail + grooved wire, 6 rail clamps, 3 telescoping inner rings, central gem, and 14-sided lathe-turned corner lamps.
  - **Middle (`> 7 px`)**: Simplified rail, 2 inner rings, and 6-sided lamps.
  - **Far (`<= 7 px`)**: Minimal distant rail and 5-sided lamp globes.

---

## 2. Pre-Evaluated `200×25` Lamp Grid & `32³` Volumetric Haze (`src/shards.ts`, `src/shaders/lamps.frag.glsl`, `src/shaders/haze.frag.glsl`)

All wave math (`railWave` and `lampWave`) runs entirely on the GPU without redundant per-vertex work:

- **Per-Shard Lamp Pre-Pass (`200 × 25`, `lamps.frag.glsl`)**: One pixel per shard (`SHARD_GRID = [200, 25]`) evaluates `lampLight()` at all three corners plus the shard's nearest neighbor once per frame and writes them into `uLamps` (`RGBA16F`). Every lantern vertex and glass fragment simply looks up its shard's precomputed lamp intensities.
- **Startup `32³` Crowd Volume (`hazeVolume`) & Quarter-Res Fog (`haze.frag.glsl`)**: At startup, `shards.ts` splats all 5,000 shards' inradii into a `32 × 32 × 32` `R8` `DataTexture3D` (`uCrowd`). Each frame, `haze.frag.glsl` runs at `1/4` width and height (`HAZE_LEVEL = 2`), intersecting each ray with the 800-unit cube and marching `16` jittered steps accumulating `lampWave(p)³ * crowd² * distanceFade(p)` — making crowded pockets of the cube glow softly as light waves pass through them.
- **Neighbor Threads & 24,000 Tumbling Chips (`stage.ts`)**: `findNeighbours()` connects each shard to its two closest neighbors via shortest corner-to-corner links (`linkNeighbours()`), rendered as additive pulsing 8-segment ribbons (`thread.*`), accompanied by `24,000` tumbling metallic splinters (`chip.*`) that catch the wave.

---

## 3. Five-Pass `RG16F` Render Pipeline (`src/pipeline.ts`, `src/shaders/present.frag.glsl`)

All scene and post-processing targets use a **two-channel `RG16F` signal format** (`R = phosphor signal`, `G = emissive glow`, falling back to `RG8`):

```mermaid
flowchart LR
  Data["Startup Pack (~0.3 s)<br/>1000x25 RGBA32F Shard Table + 32^3 R8 Crowd Volume"] --> Lamps
  Data --> Haze
  Lamps["1. Lamps Pass (200x25 RGBA16F)<br/>3 Corner Lamps + Neighbor Intensity per Shard"] --> Scene
  Haze["2. Volumetric Haze (1/4 Res RG16F)<br/>16-Step Cube Raymarch x lampWave^3 x Crowd^2"] --> Present
  Scene["3. Scene Pass (4x MSAA RG16F)<br/>3-LOD Lanterns, Etched Glass, Neighbor Threads, 24k Chips"] --> Bloom["4. 6-Level Bloom Pyramid (RG16F)<br/>Extract Glow -> Downsample -> Additive Upsample"]
  Scene --> Present["5. CRT Present (Native Display Res)<br/>Clamped Unsharp, Green-to-Mint Phosphor, Scanlines, Flicker"]
  Bloom --> Present
```

- **Halo-Free Clamped Unsharp & Green-to-Mint CRT (`present.frag.glsl`)**: Applies a 4-neighbor sharpening filter clamped to the local `[min, max]` neighborhood (`sharpened()`) so edges crispen without ringing halos, combines `scene * 1.45 + bloom * 0.6 + haze`, applies the radial vignette mask *before* phosphor tone mapping (so bright rims fade naturally to deep green rather than grey), and renders rolling 3-CSS-pixel beam-spread scanlines, 24-step CRT flicker, and animated grain.
- **Reduced Motion Support (`main.ts`)**: Honors `prefers-reduced-motion: reduce` by slowing time to `0.15×` (`CALM_PACE`).

---

## 4. Memory Budget & Adaptive Quality (`src/quality.ts`)

- **Pixel Caps**: Display backing resolution is capped at `MAX_DISPLAY_PIXELS = 6,000,000` (`MAX_PIXEL_RATIO = 2`) and the 3D scene pass at `MAX_SCENE_PIXELS = 2,000,000`, holding total allocated GPU memory at **62 MB** even in a 5K window.
- **Resolution + LOD Detail Scaling**: `Quality` monitors 60-frame rolling averages and steps down both `sceneScale` and `detail` (shifting shards smoothly to lighter LODs) when sustained frame time exceeds `21 ms` — down to **5.9 ms** and **12 MB** at the lowest tier — and recovers automatically when headroom returns.

### Measured Performance (8 GB M1, 1440×900 Retina)

Measured in headless Chrome across a full rotation against the original prototype (`html-page-archive/luma.html`):

| Metric | Original Prototype | Upgraded WebGL2 (`luma`) |
| --- | --- | --- |
| Frame time (median) | 3.9 ms (excl. CSS filters) | **11.6 ms** (**5.9 ms** at min quality) |
| CPU script time | 2.8 ms / frame | **~0.7 ms / frame** |
| Geometry | 15k 1-px lines + 15k dots | **~590,000 triangles** in **20 draw calls** |
| 3D scene pixels | 5.2M uncapped | **≤ 2.0M**, 4× MSAA |
| Allocated GPU memory | 1 MB | **62 MB** (12 MB at min quality; capped up to 5K) |

---

## 5. Codebase Structure

```text
luma/
├── index.html                   # Fullscreen #container host
├── package.json                 # Three.js r128 + Vite + TypeScript scripts
├── tsconfig.json                # Strict ES2022 bundler config
├── screenshots/                 # Captured WebGL2 frames
└── src/
    ├── main.ts                  # WebGL2 boot, reduced-motion pacing, resize & rAF loop
    ├── shards.ts                # 5,000 scattered shards, nearest neighbors, RGBA32F table & 32^3 haze volume
    ├── lantern.ts               # Triangle-space parametric lantern builder (near / middle / far LODs)
    ├── stage.ts                 # Frustum culling, screen-size LOD batching, threads & 24k chips
    ├── pipeline.ts              # 5-pass pipeline (lamps -> haze -> scene -> bloom -> CRT present)
    ├── materials.ts             # GLSL3 ShaderMaterial helpers with shared common/shard/lighting includes
    ├── fullscreen.ts            # Shared fullscreen triangle helper
    ├── quality.ts               # Pixel caps, adaptive resolution & LOD detail scaler
    ├── style.css                # Full-bleed black viewport layout
    └── shaders/
        ├── common.glsl          # Shared railWave(), lampWave(), lampLight() & distanceFade()
        ├── shard.glsl           # Packed RGBA32F shard & 200x25 lamp grid lookup helpers
        ├── shard.vert.glsl      # Shared per-instance shard cell & light forwarding
        ├── lighting.glsl        # Lantern & glass surface illumination
        ├── lamps.frag.glsl      # 200x25 per-shard corner & neighbor lamp wave pre-pass
        ├── haze.frag.glsl       # Quarter-res 16-step volumetric wave-lit cube fog
        ├── lantern.{vert,frag}.glsl # Parametric triangle bending, telescoping rings & finishes
        ├── glass.{vert,frag}.glsl   # Double-sided etched reflective triangular panes
        ├── thread.{vert,frag}.glsl  # Pulsing neighbor-to-neighbor link ribbons
        ├── chip.{vert,frag}.glsl    # 24,000 tumbling wave-glinting splinters
        ├── fullscreen.vert.glsl # Vertex-less fullscreen triangle
        ├── bloom.frag.glsl      # 6-level tent downsample/extract & additive upsample
        └── present.frag.glsl    # Clamped unsharp, green-to-mint CRT phosphor, scanlines & grain
```

---

## 6. Running Locally

Requires **Node.js 18+** and a browser with **WebGL2** support.

```bash
cd luma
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
