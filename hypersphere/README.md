# Hypersphere

A real-time, zero-dependency WebGL2 + TypeScript visualization of the 4D 3-sphere ($S^3$) rendered in **~1.4 million procedural triangles at 60 fps**: **9,000 analytical GPU trail ribbons** driven by a 56-matrix past-rotation UBO, **32 solid depth-tested Hopf fibration jointed rails**, **3 etched Clifford torus membranes**, **1,800 lathe-turned ray-cast head beads**, **600 curved 4D geodesic chords**, **26,000 Hopf-ring dust motes**, and an eye-adapted green-to-white-cyan phosphor CRT shader.

![Hypersphere Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **Hopf Fibration Rails & Comets**<br>![Hopf Fibration Rails](screenshots/hopf-rails.png) | Solid depth-tested jointed rails (cable-wrapped conduits, machined collars, and recessed lamp bands) winding around three nested Clifford tori and occluding the glowing strands behind them, alongside white-hot comets and braided 3-thread ribbons. |
| **Eye-Adapted Filamentary Core**<br>![Filamentary Core](screenshots/filamentary-core.png) | Local-surround bloom adaptation (`uSurround`) keeping the dense center white-hot while preserving individual crisp strands inside it instead of clipping to a flat blob, framed by curved 4D chords and 26,000 drifting motes. |

---

## 1. Analytical Past-Rotation Trails (`src/motion.ts`, `src/shaders/strand.vert.glsl`)

In the original prototype (`html-page-archive/hypersphere.html`), trails were faked by never fully clearing the 2D canvas — leaving jagged frame-rate-dependent corners and permanent ghostly stains.

Because the 6-plane 4D rotation (`XY`, `ZW`, `XZ`, `YW`, `XW`, `YZ`, each with its own steady speed and sinusoidal wobble, plus exponentially smoothed pointer tilt on the first two planes) is a pure function of time:

- **56-Matrix Rotation Table (`Motion.turnsAt`)**: Every frame, the CPU computes `TURNS = TRAIL_STEPS + 2` (`56`) 4×4 rotation matrices at non-uniform past timestamps:
  $$\text{age}(i) = 1.4 \cdot \left(\frac{i}{54}\right)^{1.25}\text{ s}$$
  concentrating higher vertex density near the leading head of every ribbon (`TRAIL_CROWDING = 1.25`). All 56 matrices are packed into a single reused `Float32Array` UBO (`0.2 ms` CPU time per frame).
- **Vertex-Less GPU Trail Ribbons (`strand.vert.glsl`, `strand.frag.glsl`)**: Every point on $S^3$ (`1,800` main points including `108` hot comets, each flanked by `4` Gaussian-offset companion strands = **`9,000` strands**) is transformed through `uTurn[step]` and `uTurn[step + 1]`, projected from 4D to 3D via stereographic-style perspective (`flatten4(q) = q.xyz * 3.8 / (1.6 - q.w)`), and extruded into a smooth screen-aligned ribbon. When a strand approaches the lens (`halfWidth > 1.8 px`), `strand.frag.glsl` resolves its single bright core into **three helically wound threads**.

---

## 2. Hopf Fibration Rails, Membranes & Curved Chords (`src/hypersphere.ts`, `src/shaders/rail.vert.glsl`)

Points on $S^3$ naturally organize into linked great circles (the **Hopf fibration**) lying on nested Clifford tori parameterized by:

$$\text{onRing}(\theta, \phi, t) = \big(\cos\theta\cos(t + \phi),\; \cos\theta\sin(t + \phi),\; \sin\theta\cos(t - \phi),\; \sin\theta\sin(t - \phi)\big)$$

- **32 Solid Jointed Rails (`rail.vert.glsl`, `rail.frag.glsl`)**: Three nested tori ($\theta \in \{\pi/8, \pi/4, 3\pi/8\}$) carry `8 + 16 + 8 = 32` depth-tested solid rings. Each ring is generated procedurally from `gl_VertexID` (zero mesh vertex buffers) as `10` longitudinal strips × `24` periodic lathe-profiled sections (`CONDUIT`, `COLLAR`, `LAMP`), using analytical 4D push-forward derivatives (`flattenStep`) to construct an exact tangent/normal frame along the projected curve.
- **3 Etched Clifford Torus Membranes (`skin.vert.glsl`, `skin.frag.glsl`)**: Translucent procedural shells (`216 × 120` strips per torus) etched with fine surface markings and brightest at grazing silhouettes.
- **600 Curved Geodesic Chords (`chord.vert.glsl`, `chord.frag.glsl`)**: Connect pairs of points (`i % 3 === 0`) along 64-step arcs on $S^3$ with travelling light pulses.

---

## 3. Lathe-Turned Head Beads, Motes & Sky (`src/shaders/bead.frag.glsl`, `src/renderer.ts`)

- **1,800 Ray-Cast Impostor Beads (`bead.vert.glsl`, `bead.frag.glsl`)**: Every main strand is led by a 4-vertex billboard quad that ray-casts an exact sphere normal per pixel, aligns its lathe axis to the point's instantaneous 3D flight direction (`vAxis`), and carves anti-aliased latitude/longitude grooves plus a rotating equatorial band of glowing windows (`window`) that fades in smoothly when close (`smoothstep(3.0, 8.0, radiusPx)`).
- **26,000 Hopf-Ring Motes & 2,600 Sky Stars (`mote.vert.glsl`, `star.vert.glsl`, `dot.frag.glsl`)**: Procedural point sprites generated solely from `gl_VertexID`, with mote and companion-strand counts scaled smoothly by `quality.detail` on slower hardware.
- **Reduced Motion Support (`main.ts`)**: Honors `prefers-reduced-motion: reduce` by slowing time to `0.15×` (`CALM_PACE`) rather than stripping visual detail.

---

## 4. Multi-Pass Half-Float Pipeline & Local-Surround CRT (`src/renderer.ts`, `src/shaders/present.frag.glsl`)

```mermaid
flowchart LR
  UBO["Frame UBO (900 floats)<br/>56 Past 4D Rotation Matrices + Focal/Zoom/Time"] --> Scene
  Scene["1. Scene Pass (4x MSAA RG16F + D24)<br/>32 Solid Rails -> Stars, 3 Skins, 600 Chords, 9k Strands, 26k Motes, 1.8k Beads"] --> Resolve["Blit Resolve"]
  Resolve --> Bloom["2. 6-Level Bloom Pyramid (RG16F)<br/>Downsample -> Additive Upsample (uGlow = L0, uSurround = L3)"]
  Resolve --> Present["3. CRT Present (Native Display Res)<br/>Surround-Adapted Filamentary Core, Green-to-White-Cyan Tube, Scanlines, Flicker"]
  Bloom --> Present
```

- **Premultiplied Hybrid Blending**: After drawing the 32 opaque depth-tested rails, the remaining layers render with `depthMask(false)` and `gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)` — allowing additive light layers (`alpha = 0`) and opaque/anti-aliased bead impostors (`alpha = cover`) to share a single pass while still being occluded by the solid Hopf rails.
- **Eye-Adapted Local-Surround Tone Mapping (`present.frag.glsl`)**: Reads both short-range `uGlow` (`bloom[0]`) and wide-range `uSurround` (`bloom[3]`). Dividing `(light + glow * 0.25)` by `(1.0 + surround * 0.5)` while boosting heat (`signal.y += signal.x * smoothstep(0.7, 2.3, surround)`) keeps the dense center blazing white-cyan while preserving crisp individual filaments inside it, followed by 3-CSS-pixel rolling beam-spread scanlines, 24-step CRT flicker, rounded bezel vignette, and animated grain.

---

## 5. Memory Budget & Adaptive Quality (`src/quality.ts`)

- **Pixel Caps**: Display backing resolution is capped at `MAX_DISPLAY_PIXELS = 6,000,000` (`MAX_PIXEL_RATIO = 2`) and the 3D scene pass at `MAX_SCENE_PIXELS = 2,000,000`, keeping picture buffer VRAM around **~75 MB** even on 4K/5K displays.
- **Resolution + Detail Scaling**: `Quality` monitors 60-frame rolling averages and steps down both `sceneScale` and `detail` (thinning companion strands and dust motes) if sustained frame time exceeds `21 ms` — down to **~4.5 ms** per frame at the lowest tier — and recovers automatically when headroom returns.

### Measured Performance (8 GB M1, 1440×900 Retina / 2880×1800)

Measured on mains power against the original 2D canvas prototype (`html-page-archive/hypersphere.html`):

| Metric | Original 2D Prototype | Upgraded WebGL2 (`hypersphere`) |
| --- | --- | --- |
| Frame rate | 60 fps | **60 fps** (9–12 ms full GPU frame time; 4.5 ms min tier) |
| CPU script time | 3–5 ms / frame | **0.2 ms / frame** |
| Strands | 1,800 kinked lines | **9,000 smooth ribbons** (~1.4M triangles total) |
| Solid geometry | None | **32 jointed Hopf rails** + **1,800 beads** (depth-tested) |
| Picture buffer VRAM | — | **~75 MB** (capped up to 5K) |

---

## 6. Codebase Structure

```text
hypersphere/
├── index.html                   # Fullscreen #canvas host
├── package.json                 # Zero-runtime-dependency Vite + TypeScript config
├── tsconfig.json                # Strict ES2022 bundler config
├── screenshots/                 # Captured WebGL2 frames
└── src/
    ├── main.ts                  # WebGL2 boot, reduced-motion pacing, rAF loop & recovery
    ├── constants.ts             # Shared trail/chord/rail/skin counts & trailAge()
    ├── hypersphere.ts           # Deterministic S^3 points, comets, companions, chords & tori
    ├── motion.ts                # 6-plane 4D rotation table (56 past matrices), tilt & zoom
    ├── gl.ts                    # WebGL2 + EXT_color_buffer_float, 4x MSAA RG16F & helpers
    ├── renderer.ts              # 3-pass pipeline (scene -> 6-level bloom -> CRT present)
    ├── quality.ts               # Pixel caps, adaptive resolution & detail scaler
    ├── style.css                # Fullscreen canvas & error notice layout
    └── shaders/
        ├── common.glsl          # Frame UBO, 4D->3D flatten4/flattenStep & Hopf onRing()
        ├── ribbon.glsl          # Screen-space ribbon extrusion helper
        ├── detail.glsl          # Shared lighting & anti-aliased surface markings
        ├── rail.{vert,frag}.glsl# 32 solid jointed Hopf fibration rails
        ├── skin.{vert,frag}.glsl# 3 etched Clifford torus membranes
        ├── strand.{vert,frag}.glsl # 9,000 analytical trail ribbons & 3-thread close-up weave
        ├── chord.{vert,frag}.glsl  # 600 curved 4D geodesic chords with pulses
        ├── bead.{vert,frag}.glsl   # 1,800 ray-cast lathe-turned head bead impostors
        ├── mote.vert.glsl       # 26,000 Hopf-ring dust motes
        ├── star.vert.glsl       # 2,600 background sky stars
        ├── dot.frag.glsl        # Soft circular point sprite
        ├── fullscreen.vert.glsl # Vertex-less fullscreen triangle
        ├── bloom.frag.glsl      # 6-level tent downsample & additive upsample
        └── present.frag.glsl    # Surround-adapted filamentary core, CRT scanlines & grain
```

---

## 7. Running Locally

Requires **Node.js 18+** and a browser with **WebGL2** and **`EXT_color_buffer_float`** support.

```bash
cd hypersphere
npm install
npm run dev
```

- Move the **pointer** across the viewport to tilt the 4D rotation planes smoothly.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server with HMR |
| `npm run typecheck` | Run strict TypeScript type checking (`tsc --noEmit`) |
| `npm run build` | Type-check and build a static production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
