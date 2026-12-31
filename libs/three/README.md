# Three.js for the portfolio

GitHub Pages serves the checked-in browser modules directly. Their paths
preserve the existing solar system and PCB viewer imports. The MIT license
is included alongside them. The upstream editor, samples, documentation
and development tools are outside this site's dependency graph.

From this directory, run `npm ci --ignore-scripts`, `npm run verify` and
`npm audit`. The lockfile pins the published npm archive and its integrity hash.

For an upgrade, install the chosen exact version with scripts disabled,
review its license and any new module imports, update the file list if
needed, and run `npm run vendor`. Test the site from the repository root
with `node --test tests/*.test.mjs` and check the 3D navigation in a browser.
