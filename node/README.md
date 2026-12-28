# Node

A real-time WebGL2 + Three.js living network of **448 procedural nerve cells** in seven concentric shells, joined by **650 axons that grow, carry signals and withdraw** (~690,000 triangles across 29 draw calls at 60 fps): **branching 3-LOD cell meshes**, **GPU-bent axon tubes with a segmented sheath**, **260 travelling pulses that make cells fire**, a fibre globe, 12,000 drifting motes, and a native-resolution green phosphor CRT shader.

![Node Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Travelling Signals**<br>![Travelling Signals](screenshots/travelling-signals.png) | Pulses bulge and light the axons they run along, with a comet tail behind them. When one arrives, the cell fires and a wave of light runs out along its branches to the tips. |
| **Firing Cells Close Up**<br>![Firing Cells Close Up](screenshots/firing-cells.png) | The nearest zoom: lumpy cell bodies with a glowing nucleus, folds and pores in the membrane, tapering forked dendrites, and knobbed spines. |

**Controls:** drag to turn, wheel to zoom, tap a cell to make it fire and let go of its links, tap empty space to cut about one link in six. Left alone, the view turns slowly by itself.

---

## 1. Branching Cells & 3-Tier LOD (`src/neuron.ts`, `src/shaders/neuron.*`)

The original prototype (`html-page-archive/node.html`) drew 448 plain balls about 3 pixels wide, each with its own draw call. Every node is now a nerve cell grown at start-up:

- **Grown Skeletons**: Seven stems leave each body and fork twice, giving 49 tapering branches. Four different skeletons are grown, then instanced with a random turn and size (`reach` 17 to 42 units).
- **Shared Skeleton, Three Meshes**: All three levels of detail are built from the same skeleton, so swapping between them is hard to spot. `Stage.chooseCells` picks one by how far the branches reach on screen:

  | Level | Reach on screen | Triangles | Contents |
  | --- | --- | --- | --- |
  | Near | `> 75 px` | 12,584 | Six-sided branches, 294 knobbed spines, fine body |
  | Middle | `> 26 px` | 1,382 | Three-sided branches, no spines |
  | Far | the rest | 432 | The last fork is left off |

- **Centre Line + Radius Vertices**: Branch vertices store their centre line and radius separately (`aPart`), so the vertex shader can swell a branch as a signal passes, and keep it at least a pixel wide in the distance. Anything widened this way is dimmed to match (`atLeastAPixel()`), so thin branches fade rather than shimmer.
- **Firing**: One number per cell, `charge`, falls from 1 to 0. `firing()` turns it into a band of light running from the body to the branch tips.

---

## 2. Living Links & Travelling Signals (`src/network.ts`, `src/shaders/axon.*`)

`Network` holds what is joined to what and where the signals are. It knows nothing about drawing.

- **Real Neighbours**: A link joins a cell to one of its nine nearest, and about one in eight reaches anywhere in the network. In the prototype the distance limit was shorter than the usual gap, so most links fell back to the next node in the list and drew long horizontal scratches.
- **Growing and Withdrawing**: Links live 2.5 to 7.5 seconds. They grow out from one cell and withdraw towards the other over 0.9 seconds. The tip glows while a link is growing.
- **Chained Signals**: Each pulse travels one link. On arrival the cell fires, and the pulse carries on down another link leading out of that cell if one is free.
- **Curves Bent on the GPU**: `axon.glsl` bends each tube along a Bézier curve that lies in a plane, so the tube never twists. The shader also adds the sheath segments, the swelling at the far end and the bulge of a passing pulse.
- **Small Uploads**: The changing state goes to the graphics card as two float textures (`448 × 3` and `650 × 2`), about 42 KB per frame.

---

## 3. Surroundings (`src/shapes.ts`, `src/shaders/fibre.*`, `mote.*`, `halo.*`)

- **Fibre Globe**: 1,100 points on a sphere, each joined to its three nearest by curved ribbons that face the eye. It replaces a faint wireframe ball.
- **Motes**: 12,000 soft specks drift through the whole volume. The nearest ones show as pale discs.
- **Tissue Glow**: A soft ball of light round every cell brightens as it fires. It is drawn at a quarter of the width and height, since it has no edges.
- **Clear Lens**: Branches and links about to touch the camera taper away (`clearOfLens()`) rather than being sliced open.

---

## 4. Four-Pass `RG16F` Render Pipeline (`src/pipeline.ts`, `src/shaders/present.frag.glsl`)

All targets use a **two-channel `RG16F` signal format** (`R = phosphor signal`, `G = emissive glow`, falling back to `RG8`):

```mermaid
flowchart LR
  Network["Network Update (CPU)<br/>Cells, Links, Pulses"] --> Tables["Two Float Textures<br/>448x3 Cells + 650x2 Links"]
  Tables --> Scene
  Tables --> Haze
  Scene["1. Scene Pass (4x MSAA RG16F)<br/>3-LOD Cells and Axons, Fibre Globe, Motes"] --> Bloom["3. 6-Level Bloom Pyramid (RG16F)<br/>Extract Glow -> Downsample -> Additive Upsample"]
  Haze["2. Haze Pass (1/4 Res RG16F)<br/>448 Soft Halos"] --> Present
  Scene --> Present["4. CRT Present (Native Display Res)<br/>Clamped Unsharp, Phosphor, Scanlines, Flicker"]
  Bloom --> Present
```

- **CRT in One Shader**: `present.frag.glsl` replaces a six-step CSS filter and four page layers with one pass: sharpening clamped to neighbouring pixels, green-to-mint phosphor, rolling scanlines, flicker, grain and dark rounded edges.
- **Tight Depth Range**: The camera's near and far planes follow the zoom, which keeps the 16-bit depth buffer accurate without paying for a larger one.
- **Reduced Motion Support (`main.ts`)**: Honors `prefers-reduced-motion: reduce` by slowing time to `0.15×` (`CALM_PACE`).

---

## 5. Memory Budget & Adaptive Quality (`src/quality.ts`)

- **Pixel Caps**: The display buffer is capped at 6,000,000 pixels and the 3D scene at 2,000,000, holding allocated GPU memory at **66 MB** even in a 5K window.
- **Resolution + LOD Scaling**: `Quality` averages 60 frames at a time and lowers both resolution and mesh detail when frames stay slower than `21 ms`, down to about **5 ms** and **22 MB** at the lowest step. It recovers when headroom returns.

### Measured Performance (8 GB M1, 1440×900 Retina)

Measured in headless Chrome across a full rotation against the original prototype (`html-page-archive/node.html`):

| Metric | Original Prototype | Upgraded WebGL2 (`node`) |
| --- | --- | --- |
| Frame time (median) | 2.2 ms (excl. CSS filters) | **10.2 ms** (about **5 ms** at min quality) |
| Frame time (slowest view) | 2.7 ms | **12.5 ms** |
| Geometry | 95,000 triangles + 6,000 lines | **~690,000 triangles** (up to 1.5 million close up) |
| Draw calls | 443 | **28 to 30** |
| 3D scene pixels | 5.2M uncapped | **≤ 2.0M**, 4× MSAA |
| Allocated GPU memory | under 1 MB | **66 MB** (22 MB at min quality) |

Memory leaves out the window's own buffers. Not yet tested on Intel or Windows machines, Safari, Firefox or a real touch screen.

---

## 6. Codebase Structure

```text
node/
├── index.html                   # Fullscreen #container host
├── package.json                 # Three.js r128 + Vite + TypeScript scripts
├── tsconfig.json                # Strict ES2022 bundler config
├── PLAN.md                      # What was planned, what changed and why
├── screenshots/                 # Captured WebGL2 frames
└── src/
    ├── main.ts                  # WebGL2 boot, taps, reduced-motion pacing, resize & rAF loop
    ├── network.ts               # Cells, links and pulses, and the two float textures
    ├── neuron.ts                # Branching cell mesh builder (near / middle / far LODs)
    ├── shapes.ts                # Axon tube, fibre globe, motes & halo quads
    ├── stage.ts                 # Frustum culling, screen-size LOD batching & tap picking
    ├── orbit.ts                 # Drag, zoom, idle turn, and telling a tap from a drag
    ├── pipeline.ts              # 4-pass pipeline (scene -> haze -> bloom -> CRT present)
    ├── materials.ts             # GLSL3 ShaderMaterial helper with shared common include
    ├── fullscreen.ts            # Shared fullscreen triangle helper
    ├── quality.ts               # Pixel caps, adaptive resolution & LOD detail scaler
    ├── random.ts                # Random directions and turns
    ├── style.css                # Full-bleed black viewport layout
    └── shaders/
        ├── common.glsl          # Hashes, distance fade, pixel-width floor & lens clearance
        ├── cell.glsl            # Cell table lookup & firing band
        ├── axon.glsl            # Link table lookup & planar Bézier curve
        ├── lighting.glsl        # Wandering lamp, key light, rim & shine
        ├── neuron.{vert,frag}.glsl  # Swaying branches, membrane texture & nucleus
        ├── axon.{vert,frag}.glsl    # Sheathed tube, travelling pulse & growing tip
        ├── fibre.{vert,frag}.glsl   # Eye-facing globe ribbons
        ├── mote.{vert,frag}.glsl    # Drifting specks
        ├── halo.{vert,frag}.glsl    # Quarter-res glow round each cell
        ├── fullscreen.vert.glsl # Fullscreen triangle
        ├── bloom.frag.glsl      # 6-level tent downsample/extract & additive upsample
        └── present.frag.glsl    # Clamped unsharp, green-to-mint CRT phosphor, scanlines & grain
```

---

## 7. Running Locally

Requires **Node.js 20.19+** (or 22.12+) and a browser with **WebGL2** support.

```bash
cd node
npm install
npm run dev
```

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server with HMR |
| `npm run typecheck` | Run strict TypeScript type checking (no files written) |
| `npm run build` | Type-check and build a static production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
