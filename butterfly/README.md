# Butterfly Abstraction

A real-time WebGL2 + Three.js study of an abstracted butterfly rendered with ~400,000 procedural triangles: startup-baked iridescent wing membranes, instanced 300-barb feathered quills, raised pulsing veins, combed fringe and body fur, hex-faceted compound eyes, shed airborne scales, and a single-pass green-to-pale-cyan phosphor CRT display.

![Butterfly Abstraction Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Head-On Flight Profile**<br>![Head-On Flight Profile](screenshots/flight-profile.png) | Arched forewing and hindwing camber, combed thorax and head fur, glowing hex-faceted compound eyes, sweeping feathered quill blades, and a cloud of 1,100 shed loose scales and 1,500 volume dust motes drifting beneath the wings. |
| **Feathered Quills & Venation**<br>![Feathered Quills and Venation](screenshots/quill-detail.png) | Close look at the instanced feathered quills (central shaft, 300 individual barbs per feather, cross-banding, and overdriven pale-cyan phosphor pulses) alongside raised vein cords, hindwing spots, and marginal fringe hairs. |

---

## 1. Wing Architecture & Preserved Abstraction (`src/wings.ts`, `src/wing-shape.ts`)

In the original single-file prototype (`html-page-archive/butterfly.html`), an accidental axis scale stretched every wing spot into a two-unit blade, turning a literal butterfly into a striking geometric abstraction; meanwhile, the modeled wing fields, veins, and spots sat buried beneath the base sheet. This WebGL2 rewrite preserves the exact wing outlines, blade positions, and beaded body while bringing the buried anatomy to life:

- **Declarative Wing Tables (`FOREWING`, `HINDWING`)**: Both wings are defined as normalized cubic Bezier outlines (`outline`, `field`, optional `highlight`), quadratic Bezier `veins` and `crossVeins`, `SpotRow` tables, and a hindwing `eyespot`. Because the forewing's field was originally drawn beside its outline (`fieldShows: true`), it is preserved as a second flat panel (`FIELD_HEIGHT = 0.012`) alongside the arched primary wing.
- **Arched Camber (`wingPanels`, `onPanel`, `panelNormal`)**: Both wings arch upward smoothly over the forewing span (`ARCH_SPAN = 2.2`) via $y(x) = \tfrac{1}{2}\text{bow}\sin(\pi \cdot \text{clamp}(x / 2.2, 0, 1))$, with analytical surface normals derived by central finite differences.
- **Clipped Venation (`spanInside`)**: Each Bezier vein is tested against the wing outline via ray-casting (`isInside`) so raised vein cords trim cleanly at the wing margin instead of protruding off the edge.
- **Subtle Wing Breathing (`stage.ts`)**: Forewings and hindwings hinge on mirrored pivots with a slight phase-delayed oscillation (`flex = 0.045` / `0.035` rad, `delay = 0` / `0.7` s) while the body bobs gently and rotates at `0.24 rad/s`.

---

## 2. Startup GPU Texture Baking & Iridescent Scales (`src/bake.ts`, `src/shaders/wing.frag.glsl`)

Instead of rasterizing Bezier curves or simulating thousands of scales in the fragment loop every frame, `bake.ts` synthesizes all wing art **once at startup** on the GPU:

1. **Curve Packing (`pathTexture`)**: Samples the wing's `outline`, `field`, `highlight`, `veins`, and `crossVeins` (64 points per curve) into a `Float32` `RGBA` `DataTexture`.
2. **Signed Distance Field (`bake-field.frag.glsl`)**: Evaluates smooth distances to every packed curve into a half-resolution `RG16F` / `RGBA16F` field target (`FIELD_SCALE = 0.5`).
3. **Per-Wing Relief & Pattern (`bake-wing.frag.glsl`)**: Renders two mipmapped, up to 8× anisotropic textures per wing at `TEXELS_PER_UNIT = 560`:
   - `relief` (`RGBA8`): tangent-space normal XY, height, and emissive glow (spots, eyespot rings, cell walls).
   - `pattern` (`RGBA8`): brightness, gloss, translucency (`through`), and scale strength.
4. **Seamless Micro-Scale Tile (`bake-scales.frag.glsl`)**: Bakes a single `1024 × 1024` repeating tile of overlapping wing scales (`normal XY, brightness, height`).

### Thin-Film Optical Interference (`wing.frag.glsl`)

At render time, `uScales` is rotated `~45°` across the wing span (`mat2(0.8, 0.6, -0.6, 0.8) * vPlan * 1.55`) so scale rows align anatomically. Each scale tilts the surface normal independently and modulates a thin-film interference term:

$$\text{film} = \tfrac{1}{2} + \tfrac{1}{2}\cos\!\Big(2\pi\big(2.2(\mathbf{n}\cdot\mathbf{v}) + 0.55\,p_x + 0.30\,p_y + 0.25\,s_b\big)\Big)$$

As the butterfly turns, shimmering bands of brightness and gloss sweep organically across individual scales, while `s.through` lets the key light shine through the translucent double-sided membrane from behind.

---

## 3. Procedural Instanced Anatomy (`src/parts.ts`, `src/body.ts`)

Every repeated structural element is built once as a template mesh and rendered with `InstancedBufferGeometry`:

- **Feathered Quills (`quillGeometry`, `quill.vert.glsl`, `quill.frag.glsl`)**: Every spot in `plan.rows` (plus the hindwing eyespot) spawns an instanced feather built from a central shaft (`40` segments) and **300 individual swept barbs** (`QUILL_BARBS = 150` per side). In the vertex shader, barbs dish away from the shaft, sway gently with time, and randomly shorten (`ragged > 0.93`) for natural broken tips; the fragment shader adds flight-feather cross-banding and travelling light pulses.
- **Wing Membranes & Raised Veins (`sheetGeometry`, `veinGeometry`, `cordGeometry`)**: Each wing panel is tessellated into a `160 × 48` arched grid (`sheetGeometry`). Veins, antennae, the dorsal spine, and the coiled proboscis are extruded as tapered 8-sided Frenet-frame tubes (`cordGeometry`) carrying optional raised segmentation rings and travelling light pulses (`cord.frag.glsl`).
- **Beaded Body & Hex-Faceted Compound Eyes (`body.ts`, `ball.frag.glsl`)**: The head, thorax, 8 tapered abdomen segments with dorsal stripes, and 5-bead antenna clubs are all instanced deformed spheres (`SphereGeometry(1, 32, 20)`). `ball.frag.glsl` branches on `aLook.y`:
  - `eye`: maps polar coordinates into a hexagonal lattice (`hexOffset`) so each ommatidium renders as an individual glossy micro-dome with a faint view-aligned glint.
  - `plate`: adds circumferential chitin ridges and pitted noise.
  - `stripe`: adds subtle dorsal emissive accents.
- **Combed Fringe & Body Fur (`wingHairs`, `fur`, `hairGeometry`)**: `1,500` marginal fringe hairs (grouped in alternating light/dark patches) and `700` root hairs per wing, plus thousands of tail-combed body hairs (`900` head, `3,200` thorax, plus per-bead abdomen coats), all rendered as instanced 4-segment tapered ribbons.
- **Airborne Scales & Dust (`flakeGeometry`, `addDust`)**: `275` loose 7-sided scales per wing (`1,100` total) shed from random vein positions and drift through the air alongside `1,500` additive dust motes.

---

## 4. Four-Pass WebGL2 Render Pipeline (`src/pipeline.ts`, `src/shaders/lighting.glsl`)

All intermediate framebuffers use a **two-channel `RG16F` signal format** (`R = phosphor signal`, `G = emissive glow`, falling back to `RG8`), halving VRAM bandwidth and memory footprint compared to `RGBA16F`.

```mermaid
flowchart LR
  Bake["Startup GPU Bake<br/>SDF -> Wing Relief & Pattern + 1024x1024 Scale Tile"] --> Scene
  Scene["1. Scene Pass (4x MSAA RG16F)<br/>Wings, Veins, Quills, Body, Fur, Flakes, Dust"] --> Trail["2. Phosphor Trail (Half-Res Ping-Pong)<br/>max(scene, blur(prev) * decay)"]
  Scene --> Bloom["3. Bloom Pyramid (6 Mip Levels)<br/>Extract Glow + Highlights -> Downsample -> Additive Upsample"]
  Scene --> Present["4. CRT Present (Native Display Res)<br/>Green-to-Cyan Phosphor, Rolling Scanlines, Flicker, Bezel Mask"]
  Trail --> Present
  Bloom --> Present
```

- **Three-Point Lighting + Translucency (`lighting.glsl`)**: Restores the original prototype's three directional lights (`KEY`, `FILL`, `RIM`), adds key-light back-translucency (`s.through`), Blinn-Phong highlights, a procedural studio reflection environment (`studio()`), Fresnel grazing boost, cavity occlusion, and exponential depth fog.
- **CRT Presentation (`present.frag.glsl`)**: Replaces the original six-step CSS filter and four animated overlay layers (plus its hidden 20,000-rectangle background repaint) with a single native-resolution fragment shader featuring green-to-pale-cyan phosphor tone mapping, rolling 3-CSS-pixel scanlines with dynamic beam spread, 24-step CRT flicker, rounded bezel vignette, and animated grain.

---

## 5. Memory Budget & Adaptive Quality (`src/quality.ts`)

- **Pixel Caps**: Display resolution is capped at `MAX_DISPLAY_PIXELS = 6,000,000` (`MAX_PIXEL_RATIO = 2`) and the 3D scene pass at `MAX_SCENE_PIXELS = 2,000,000`, keeping total allocated GPU memory around **~107 MB** regardless of display size.
- **Adaptive Resolution Scaler**: `Quality` tracks 60-frame rolling averages (ignoring gaps > 250 ms). Sustained frame times above `21 ms` step `sceneScale` down through `[1.0, 0.85, 0.70, 0.55, 0.42]`, recovering cautiously after 8 smooth windows or restoring full resolution if pixel reduction yields less than 8% speedup.

### Measured Performance (8 GB M1, 1440×900 Retina)

Measured on battery across a full rotation against the original prototype (`html-page-archive/butterfly.html`):

| Metric | Original Prototype | Upgraded WebGL2 (`butterfly`) |
| --- | --- | --- |
| Frame time | 16.7 ms avg, 22.8 ms p95 (excl. CSS filter) | **8.5–11.2 ms** avg, **10.9–13.7 ms** p95 |
| Geometry | Flat unlit shapes + hidden 20k-rect CPU loop | **~400,000 triangles**, 4× MSAA |
| Allocated GPU memory | — | **~107 MB** (scene buffers capped) |

---

## 6. Codebase Structure

```text
butterfly/
├── index.html                   # Fullscreen stage container
├── package.json                 # Three.js r128 + Vite + TypeScript scripts
├── tsconfig.json                # Strict ES2022 bundler config
├── screenshots/                 # Captured WebGL2 frames
└── src/
    ├── main.ts                  # WebGL2 boot, resize, rAF loop, context-loss recovery
    ├── wings.ts                 # Forewing & hindwing Bezier outlines, veins, spots & eyespot
    ├── wing-shape.ts            # Arched camber panels, curve sampling, outline clipping & bounds
    ├── parts.ts                 # Wing sheets, Frenet cords, 300-barb quills, hairs & flakes
    ├── body.ts                  # Instanced head, thorax, abdomen, compound eyes, antennae & fur
    ├── bake.ts                  # Startup GPU SDF, wing relief/pattern & repeating scale baker
    ├── stage.ts                 # Scene assembly, mirrored wing pivots & rotation/breathing loop
    ├── pipeline.ts              # 4-pass WebGL2 pipeline (scene -> trail -> bloom -> present)
    ├── materials.ts             # GLSL3 ShaderMaterial builder with shared common/lighting
    ├── fullscreen.ts            # Vertex-less fullscreen triangle helper
    ├── quality.ts               # Pixel caps and adaptive resolution scaler
    ├── random.ts                # Deterministic seeded PRNG
    ├── style.css                # Full-bleed black viewport styling
    └── shaders/
        ├── common.glsl          # Shared hash, noise & travelling pulse helpers
        ├── lighting.glsl        # 3-point lighting, wing translucency, studio reflections & fog
        ├── bake-field.frag.glsl # Half-res curve signed distance field baker
        ├── bake-wing.frag.glsl  # Wing relief (normal/height/glow) & pattern baker
        ├── bake-scales.frag.glsl# Seamless 1024x1024 overlapping micro-scale tile baker
        ├── wing.{vert,frag}.glsl# Thin-film iridescent micro-scale membrane shading
        ├── quill.{vert,frag}.glsl# 300-barb feathered blade sway, cross-banding & pulses
        ├── cord.{vert,frag}.glsl# Raised veins, antennae, spine & coiled proboscis
        ├── ball.{vert,frag}.glsl# Hex-faceted compound eyes, ridged chitin plates & stripes
        ├── hair.{vert,frag}.glsl# Instanced marginal fringe & combed body fur
        ├── flake.{vert,frag}.glsl# Drifting shed wing scales
        ├── dust.{vert,frag}.glsl# Additive atmospheric dust motes
        ├── fullscreen.vert.glsl # Fullscreen triangle vertex shader
        ├── trail.frag.glsl      # Phosphor persistence feedback
        ├── bloom.frag.glsl      # 6-level tent downsample/extract & additive upsample
        └── present.frag.glsl    # Green-to-pale-cyan CRT phosphor, rolling scanlines & bezel
```

---

## 7. Running Locally

Requires **Node.js 18+** and a browser with **WebGL2** support.

```bash
cd butterfly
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
