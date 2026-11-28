// Copies the MediaPipe WebAssembly runtime into public/ so the app serves it itself.
// Runs after `npm install`, which keeps the files in step with the package version.
import { copyFileSync, mkdirSync } from 'node:fs'

const source = new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url)
const target = new URL('../public/models/wasm/', import.meta.url)
// "module" files are for the hand tracking worker; the others for the fallback
// that runs on the page itself. A browser downloads only the pair it uses.
const files = [
  'vision_wasm_module_internal.js',
  'vision_wasm_module_internal.wasm',
  'vision_wasm_internal.js',
  'vision_wasm_internal.wasm',
]

mkdirSync(target, { recursive: true })
for (const file of files) {
  copyFileSync(new URL(file, source), new URL(file, target))
}
console.log(`Copied ${files.length} MediaPipe runtime files to public/models/wasm`)
