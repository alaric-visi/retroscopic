# Retroscopic

A collection of **22 real-time WebGL2 & TypeScript generative visual experiments** — 4D polytopes, procedural mechanical domes, GPU fluid and Physarum simulations, FFT oceans, volumetric raymarching, and living swarms — all unified by a green-phosphor CRT / night-scope aesthetic and built with **zero external image or 3D model files**.

Every piece began as a compact single-file HTML prototype (preserved in [`html-page-archive/`](html-page-archive/)) and was rebuilt into a modular TypeScript + Vite + WebGL2 renderer engineered to run smoothly at **60 fps** within tight memory budgets on 8 GB machines.

---

## Visual Gallery

Click any project title or image to open its detailed technical README, architecture diagrams, and additional screenshots.

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="24-cell/README.md"><img src="24-cell/screenshots/hero-overview.png" alt="24-Cell" /></a>
      <h3><a href="24-cell/README.md">24-Cell</a></h3>
      <p>The regular 4D 24-cell and its nested self-dual rendered in ~525k instanced triangles with helical strands, machined collars, click shockwaves, and wakefulness.</p>
    </td>
    <td width="50%" valign="top">
      <a href="broken-solid/README.md"><img src="broken-solid/screenshots/hero-overview.png" alt="Broken Solid" /></a>
      <h3><a href="broken-solid/README.md">Broken Solid</a></h3>
      <p>An intentionally malformed truncated tetrahedron of Voronoi-shattered, parallax-occluded armor plates and truss girders enclosing its glowing intact ghost.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="butterfly/README.md"><img src="butterfly/screenshots/hero-overview.png" alt="Butterfly Abstraction" /></a>
      <h3><a href="butterfly/README.md">Butterfly Abstraction</a></h3>
      <p>~400k procedural triangles: startup-baked iridescent micro-scale wings, 300-barb feathered quills, raised pulsing veins, combed fur, and hex-faceted compound eyes.</p>
    </td>
    <td width="50%" valign="top">
      <a href="constraints/README.md"><img src="constraints/screenshots/hero-overview.png" alt="Constraints" /></a>
      <h3><a href="constraints/README.md">Constraints</a></h3>
      <p>A 3D golden-ratio mechanism (~750k triangles in 21 draw calls): 1,040-floret sunflower core, breathing twisted cables, vernier dials, 3-level barbed vortices, and 9,000 flow needles.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="galaxy/README.md"><img src="galaxy/screenshots/hero-overview.png" alt="Galaxy" /></a>
      <h3><a href="galaxy/README.md">Galaxy (Retroscope)</a></h3>
      <p>Volumetric 12-iteration fractal nebula accelerated by a 128³ 3D guide volume, quarter-res Halton-jittered temporal reprojection, and ~80,000 GPU-seeded stars.</p>
    </td>
    <td width="50%" valign="top">
      <a href="glsl-grid/README.md"><img src="glsl-grid/screenshots/hero-overview.png" alt="GLSL Grid" /></a>
      <h3><a href="glsl-grid/README.md">GLSL Grid</a></h3>
      <p>Endless 3D lattice combining frustum-culled 4-tier LOD instanced meshes with a 48-fold analytical SDF for soft shadows, AO, and reflections, plus temporal resolve.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="hypersphere/README.md"><img src="hypersphere/screenshots/hero-overview.png" alt="Hypersphere" /></a>
      <h3><a href="hypersphere/README.md">Hypersphere</a></h3>
      <p>4D 3-sphere (~1.4M triangles): 9,000 analytical GPU trail ribbons from a 56-matrix past-rotation UBO, 32 solid Hopf fibration rails, etched torus skins, and 1,800 lathe-turned beads.</p>
    </td>
    <td width="50%" valign="top">
      <a href="icosahedron/README.md"><img src="icosahedron/screenshots/hero-overview.png" alt="Icosahedron" /></a>
      <h3><a href="icosahedron/README.md">Icosahedron</a></h3>
      <p>~1.0M-triangle geodesic dome with double I-beam trusses, iris-folding beveled mosaic tiles, shadow-map-free analytical cage shadows, volumetric beams, and a baked courtyard cubemap.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="liquid-crystal/README.md"><img src="liquid-crystal/screenshots/hero-overview.png" alt="Liquid Crystal" /></a>
      <h3><a href="liquid-crystal/README.md">Liquid Crystal</a></h3>
      <p>Polarizing-microscope simulation: forward-mode auto-differentiated 40-step folded crystal, live active-nematic &amp; cholesteric fingerprint solver, 26k rods, and 44 Maltese-cross droplets.</p>
    </td>
    <td width="50%" valign="top">
      <a href="luma/README.md"><img src="luma/screenshots/hero-overview.png" alt="Luma" /></a>
      <h3><a href="luma/README.md">Luma</a></h3>
      <p>5,000 procedural triangular metal-and-glass lanterns (~590k triangles) in an 800-unit cube with triangle-space 3-LOD meshes, a 200×25 lamp pre-pass, 32³ wave haze, and 24k chips.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="node/README.md"><img src="node/screenshots/hero-overview.png" alt="Node" /></a>
      <h3><a href="node/README.md">Node</a></h3>
      <p>Living network of 448 procedural nerve cells in seven concentric shells joined by 650 growing/withdrawing axons, 260 travelling action-potential pulses, and 12,000 motes.</p>
    </td>
    <td width="50%" valign="top">
      <a href="ocean/README.md"><img src="ocean/screenshots/hero-overview.png" alt="Ocean" /></a>
      <h3><a href="ocean/README.md">Ocean</a></h3>
      <p>Phosphor night sea driven by three cascaded GPU FFT wave tables, a 252k-triangle bufferless sea mesh, roughness-aware moonlight path, Jacobian foam/spray, and an aurora sky.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="ocean-2/README.md"><img src="ocean-2/screenshots/hero-overview.png" alt="Ocean 2" /></a>
      <h3><a href="ocean-2/README.md">Ocean 2</a></h3>
      <p>Sunset at sea combining three cascaded GPU FFT wave tables over eight swells, raymarched volumetric clouds shared with water reflections, sun path, foam, and spindrift.</p>
    </td>
    <td width="50%" valign="top">
      <a href="oneiric-1/README.md"><img src="oneiric-1/screenshots/hero-overview.png" alt="Oneiric Sculpture 1" /></a>
      <h3><a href="oneiric-1/README.md">Oneiric Sculpture 1</a></h3>
      <p>Six-level folded lattice of jewels set in carved rose windows, lit from within by a beating heart via dynamic 3D distance-field rebuilding, volumetric air, and temporal resolve.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="oneiric-2/README.md"><img src="oneiric-2/screenshots/hero-overview.png" alt="Oneiric Sculpture 2" /></a>
      <h3><a href="oneiric-2/README.md">Oneiric Sculpture 2</a></h3>
      <p>Braided three-strand living coral knot around a glowing nerve with 1,560 responsive polyps and three orbiting flowers that melt into the sculpture as they pass.</p>
    </td>
    <td width="50%" valign="top">
      <a href="polyp/README.md"><img src="polyp/screenshots/hero-overview.png" alt="Polyp" /></a>
      <h3><a href="polyp/README.md">Polyp</a></h3>
      <p>Translucent, oozing sea creature with thin walls, internal bubbles, and 48 swaying glowing tentacles over a caustic-lit sea floor, rendered via live SDF volumes and temporal resolve.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="psycho-killer/README.md"><img src="psycho-killer/screenshots/hero-overview.png" alt="Psycho Killer" /></a>
      <h3><a href="psycho-killer/README.md">Psycho Killer</a></h3>
      <p>Turns <em>PSYCHO KILLER CHICKEN DINNER</em> into 16D vectors rendered as four turned-metal instruments with spring-wound spokes and glass bulbs across four spatial phases (~473k triangles).</p>
    </td>
    <td width="50%" valign="top">
      <a href="silky/README.md"><img src="silky/screenshots/hero-overview.png" alt="Being Silky" /></a>
      <h3><a href="silky/README.md">Being Silky</a></h3>
      <p>Live 4,225-point cloth physics simulation of embroidered damask silk (~410k triangles) sewn with 169 lit pearls and 1,152 fringe threads over a loom warp.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="slime/README.md"><img src="slime/screenshots/hero-overview.png" alt="Slime" /></a>
      <h3><a href="slime/README.md">Slime</a></h3>
      <p>Raymarched Beer-Lambert subsurface gel over a map-space domain-warped heightfield with 160,000 live Physarum mould cells, 384 jostling froth bubbles, and interactive pointer denting.</p>
    </td>
    <td width="50%" valign="top">
      <a href="swarm/README.md"><img src="swarm/screenshots/hero-overview.png" alt="Swarm" /></a>
      <h3><a href="swarm/README.md">Swarm</a></h3>
      <p>65,536 bioluminescent fireflies (~1.7M triangles) with bodies, beating wings, neighbor illumination, self-shading clusters, and emergent flash synchronization.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="torus-knot/README.md"><img src="torus-knot/screenshots/hero-overview.png" alt="Torus Knot" /></a>
      <h3><a href="torus-knot/README.md">Torus Knot</a></h3>
      <p>Woven metal knot around a luminous core turning inside a ball race and twisted cable, surrounded by plated spheres and cut glass (~1.36M triangles with shadows).</p>
    </td>
    <td width="50%" valign="top">
      <a href="unicorn/README.md"><img src="unicorn/screenshots/hero-overview.png" alt="Unicorn" /></a>
      <h3><a href="unicorn/README.md">Unicorn</a></h3>
      <p>A unicorn galloping along the shore at dusk (~2.1M triangles): sculpted skin over modeled muscle, ~11,000 simulated mane/tail strands, breaking waves, mirrored wet sand, and hoof splashes.</p>
    </td>
  </tr>
</table>

---

## Shared Engineering Principles

- **100% Procedural & Offline**: No external textures, HDRIs, or 3D model files are downloaded at runtime. Reflection environments, plating maps, wave spectra, and SDF guide volumes are synthesized on the GPU at startup.
- **Two-Channel Half-Float Pipelines**: Most monochrome phosphor pieces render into `RG16F` (`R = phosphor signal`, `G = emissive glow`) instead of `RGBA16F`, halving framebuffer memory and bandwidth.
- **Safe on 8 GB Machines**: Every project enforces hard scene and display pixel caps (typically 1.7–2.0M scene pixels, 6M display pixels) and includes an adaptive `Quality` scaler that steps down resolution or detail on sustained slow frames and recovers automatically.
- **Single-Pass CRT Shaders**: Rather than stacking multi-step CSS filters and DOM overlays, scanlines, bloom, phosphor compression, vignette, flicker, and grain are computed once in a native-resolution fragment shader.
- **Archive of Originals**: [`html-page-archive/`](html-page-archive/) preserves the original standalone HTML files that each TypeScript project was rebuilt from.

---

## Running Any Project Locally

Each project is a self-contained Vite + TypeScript app. Requires **Node.js 18+** and a browser with **WebGL2** support (most pieces also use `EXT_color_buffer_float`).

```bash
cd <project-name>   # e.g. cd 24-cell
npm install
npm run dev
```

Common scripts available in every project:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server with HMR |
| `npm run typecheck` | Run strict TypeScript type checking (`tsc --noEmit`) |
| `npm run build` | Type-check and build a static production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
