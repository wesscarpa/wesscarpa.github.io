import { copyFileSync, readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';

// Keep the URLs used by cached copies of the portfolio and PCB viewer.
const files = [
  'LICENSE',
  'build/three.core.min.js',
  'build/three.module.min.js',
  'examples/jsm/controls/OrbitControls.js',
  'examples/jsm/loaders/GLTFLoader.js',
  'examples/jsm/utils/BufferGeometryUtils.js',
];
for (const file of files) {
  const installed = new URL('./node_modules/three/' + file, import.meta.url);
  const published = new URL('./three.js-master/three.js-master/' + file, import.meta.url);
  if (process.argv.includes('--write')) copyFileSync(installed, published);
  assert.ok(readFileSync(installed).equals(readFileSync(published)), 'Unexpected contents in ' + file);
}
console.log('Verified the Three.js license and all five runtime modules.');
