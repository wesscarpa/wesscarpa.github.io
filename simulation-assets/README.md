# Portfolio simulation assets

The homepage uses shared sphere geometry with optimized WebP color maps derived from the existing planet artwork in this repository. The original models and textures are retained. No new external planetary imagery is required.

| WebP | Original repository asset |
| --- | --- |
| sun | `models/sun/textures/material_baseColor.jpeg` |
| mercury | `models/mercury/textures/Planet_baseColor.jpeg` |
| venus | `models/venus/textures/Clouds_baseColor.jpeg` |
| earth | `models/earth/textures/Planet_baseColor.png` |
| mars | `models/mars/textures/Planet_baseColor.jpeg` |
| jupiter | `models/jupiter/textures/Planet_baseColor.jpeg` |
| saturn | `models/saturn/textures/Material_50_baseColor.jpeg` |
| uranus | `models/uranus/textures/material_baseColor.jpeg` |
| neptune | `models/neptune/textures/Planet_baseColor.jpeg` |

All color maps were resized to fit within 1024 × 512 pixels (Uranus is 512 × 512) and encoded in WebP at quality 80. A deterministic star layer replaces the original six cube-map images on the homepage. Saturn's rings and the Sun's halo are lightweight geometry and a generated radial sprite. The scene remains a physically informed Keplerian orbital visualization: sizes and orbital distances are visually compressed, while orbital and rotational periods use approximate relative values. It is not an astronomical ephemeris or N-body simulation.

The home page uses the Three.js r175 build already present in the repository and a small, fixed-step 2D solver for the skills marbles. Both use a visibility-aware, single-pending-frame scheduler. Run `node --test tests/simulation-core.test.mjs` from the repository root for numerical and lifecycle regression tests.
