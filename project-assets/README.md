# Strain gauge PCB web model

The published mechanical assembly is derived from the repository's original `project_files/Strain Gauge.step` (Git blob `13c350cbf99f9d5fcd03daaacb45167670c9099d`). No components or traces have been invented.

- KiCad 10 / Open CASCADE tessellated the STEP as a standalone footprint model exported to VRML.
- Three.js parsed the VRML; geometry was transformed to a centered Y-up coordinate system, merged by original CAD color, and deduplicated.
- The resulting GLB contains 8,514 triangles, 9,316 vertices and 9 material colors. It is roughly 282 kB.
- The static WebP fallback is rendered from the same geometry, not an illustration of another PCB.
- The source model is mechanical CAD; routing, silkscreen and other features absent from the STEP are not reconstructed.

The browser uses the repository's existing local Three.js, GLTFLoader, and OrbitControls, without Altium's external viewer.
