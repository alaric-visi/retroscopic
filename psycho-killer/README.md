# Psycho Killer

A real-time, zero-dependency WebGL2 + TypeScript piece that turns the words **PSYCHO KILLER CHICKEN DINNER** into vectors of 16 numbers, and shows each one as a **turned metal instrument** with spring-wound spokes and glass bulbs. The four instruments stand in a **3D space that each of four phases reshapes**, among **14,000 drifting points** and **2,600 compass needles**. It draws about **473,000 triangles in 19 draw calls**, from **57 KB** of script with no image or model files, behind a green CRT shader at display resolution.

![Psycho Killer Overview](screenshots/hero-overview.png)

## Visual Highlights

| View | What It Demonstrates |
| --- | --- |
| **An Instrument**<br>![An Instrument](screenshots/instrument.png) | Native-pixel crop: a stepped bezel with a lit groove, a tilting outer ring, and 16 spokes on a graduated dial. Longer spokes and larger bulbs are larger values; white-hot bulbs are negative ones. |
| **Cables & Axes**<br>![Cables and Axes](screenshots/cables-and-axes.png) | Native-pixel crop: braided cables carry packets of light between similar words, over the axes of embedding space. |
| **Click Burst**<br>![Click Burst](screenshots/click-burst.png) | 420 sparks, and a shock wave that lights the grid, needles and dials as it passes. |

**Controls:** click or tap to throw out a burst. Everything else runs by itself.

### The Four Phases

Each lasts 6 seconds and blends into the next.

| | |
| --- | --- |
| **1. Vectorization**<br>![Vectorization](screenshots/vectorization.png)<br>The words in a row, with their 16 values written out below. The needles show the pull between them. | **2. Embedding Space**<br>![Embedding Space](screenshots/hero-overview.png)<br>The grid sinks into a well under each word. Cables join the words that are alike, marked with their similarity. |
| **3. Semantic Clustering**<br>![Semantic Clustering](screenshots/semantic-clustering.png)<br>The points gather into three glass spheres, and the grid rises into contoured hills beneath them. | **4. Vector Transformation**<br>![Vector Transformation](screenshots/vector-transformation.png)<br>A changing matrix turns, stretches and shears the grid. The values morph, and the points form a spiral. |

### Before & After

The second phase, embedding space, in the same 1440×900 window:

| Original | Upgraded |
| --- | --- |
| ![Original version](screenshots/original-version.png) | ![Upgraded version](screenshots/hero-overview.png) |

[PLAN.md](PLAN.md) has the full list of what changed and why.

---

## 1. Words as Vectors (`src/word.ts`)

- **Embedding:** `embed()` makes 16 values from a word's first letter and its length, plus a little chance. They are made afresh each time the phases come round, and the spokes ease over to them.
- **Similarity:** the numbers on the cables are cosine similarity, worked out live: 1 for the same direction, 0 for unrelated, -1 for opposite.
- **Sum:** the arrow on each dial is the sum of its 16 spokes, drawn 5 times longer so that it can be seen.

These are toy vectors, not the output of a language model.

---

## 2. Motion and Phases (`src/show.ts`, `src/phases.ts`)

- **`Show`** holds everything that changes over time, and knows nothing about drawing.
- **`PHASES`** is a table: a title, a camera tilt, a word size, and a function that places each word.
- **Phases cross over smoothly.** Each has a weight, and the four always add up to one. The shaders mix their shapes by the same weights.
- **Speed is the same on any screen,** because motion follows time and not frames.
- **Tall windows** get a tall stage, with the words in a column for the first phase. The written-out values are hidden there, as there is no room.

---

## 3. What Is Drawn (`src/meshes.ts`, `src/shaders/`)

| Element | Count | How |
| --- | --- | --- |
| Bezels, hubs, rods, bulb cups, arrows | 8, 4, 64, 64, 16 | Profiles turned as if on a lathe by `turnedMesh()` |
| Springs | 64 | One strand, wound round its rod in `coil.vert.glsl` |
| Cables | 10 | A core with four strands wound round it, bowed towards the eye |
| Bulbs | 64 | `bulb.frag.glsl` bends the view through the glass to find a caged filament |
| Rivets, orbiting beads, trail beads | 128, 192, 104 | Small spheres |
| Dials | 4 | A square each; the graduations and the closed shape are worked out per pixel |
| Grid | 1 | One sheet, bent by `onSheet()` in `warp.glsl` |
| Needles, points, echoes, sparks | 2,600, 14,000, 104, 2,520 | Placed in their vertex shaders, with no vertex buffers |
| Cluster spheres | 3 | A see-through lattice, brightest at the edge |
| Lettering | up to 1,200 letters | Six stacked slices each, for depth. The only shapes uploaded every frame |

---

## 4. Render Pipeline (`src/renderer.ts`)

```mermaid
flowchart LR
  show["Show<br>words, links, phases"] --> frame["Frame block<br>+ letters"]
  frame --> scene["Scene<br>4x MSAA"]
  scene --> resolve["Resolve"]
  resolve --> trail["Afterglow<br>half size"]
  resolve --> bloom["Bloom<br>5 levels"]
  resolve --> present["Present<br>CRT, display size"]
  trail --> present
  bloom --> present
```

- **Light is two numbers**, ordinary light and heat. `present.frag.glsl` turns the pair into phosphor green, rising to pale cyan. This halves the memory of a four-channel picture.
- **Solid parts are drawn first**, then everything made of light is added on top.
- **One uniform block** (`Frame` in `common.glsl`) carries what changes per frame. Its order must match `writeFrameBlock()`.
- **One pass makes the tube**: scanlines, flicker, grain and dark corners. It replaces a page filter and four animated page layers.

---

## 5. Memory Budget & Adaptive Quality (`src/quality.ts`)

The scene is capped at 2 million pixels and the canvas at 6 million. In a 1440×900 Retina window:

| Texture | Memory |
| --- | --- |
| Scene while drawing (1789 × 1118, 4 samples, light and depth) | 64.0 MB |
| Finished scene (`RG16F`) | 8.0 MB |
| Afterglow, now and one frame ago | 4.0 MB |
| Bloom and lettering | 3.1 MB |
| **Total** | **about 79 MB** |

The total was counted as the piece ran, from the sizes it asks for, and is the same in a 2560×1440 Retina window. Vertex data adds about 1 MB. The browser's own canvas buffers are extra.

If frames average more than 21 ms over 60 frames, the scene drops a step, down to 42% of its width and height. It cautiously steps back up after a smooth spell. The lowest step needs about 14 MB of textures.

### Measured Performance (8 GB M1, 1440×900 Retina)

Live playback in headless Chrome on Metal, on battery:

| | Original | Upgraded | Upgraded, four clicks a second |
| --- | --- | --- | --- |
| Median frame | 42.9 ms | 16.7 ms | 16.7 ms |
| 95th percentile | 63.6 ms | 17.6 ms | 17.3 ms |
| Frames over 20 ms | 594 of 595 | 0 of 1,195 | 5 of 995 |

16.7 ms is 60 frames a second, the limit of the screen. Timed on its own, the graphics work takes about 7 to 9 ms a frame in all four phases, and 4 to 5 ms at the lowest quality step.

Not yet tested on Intel or Windows machines, in Safari or Firefox, or on a real phone.

---

## 6. Settings Worth Changing

| Constant | File | Effect |
| --- | --- | --- |
| `COUNTS` | `counts.ts` | How many needles, points, sparks and echoes there are. The shaders pick up the same numbers |
| `PHASE_SECONDS` | `show.ts` | How long each phase lasts |
| `FRAMES_PER_SECOND` | `show.ts` | Overall pace of the motion |
| `PHASES` | `phases.ts` | Title, camera tilt, and size and place of the words in each phase |
| `LINK_THRESHOLD` | `show.ts` | How alike two words must be to get a cable in embedding space |
| `MAX_SCENE_PIXELS`, `SLOW_FRAME_MS` | `quality.ts` | Limits on detail and memory, and how soon quality drops |
| `BLOOM_SPREAD`, `TRAIL_DECAY_PER_FRAME` | `renderer.ts` | Width of the glow, and how long the afterglow lasts |

---

## 7. Running Locally

Requires **Node.js 20.19+** (or 22.12+) and a browser with **WebGL2** support.

```bash
cd psycho-killer
npm install
npm run dev
```

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run typecheck` | Run strict TypeScript type checking |
| `npm run build` | Type-check and build into `dist/` |
| `npm run preview` | Preview the production build locally |
