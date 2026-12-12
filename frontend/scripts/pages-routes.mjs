// GitHub Pages has no SPA rewrite: a deep link is only a 200 if a matching file exists.
// Copies the built index.html to <route>.html for every route in src/main.jsx and every demo dog and shelter; 404.html covers the rest.
// Usage (after `npm run build:demo`): node scripts/pages-routes.mjs
import { copyFile, mkdir, readFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { runnerImport } from 'vite'
import { staticRoutes } from './app-routes.mjs'

const OUT = 'dist-demo'
const { module } = await runnerImport('/src/services/demoBackend.js')
const { DOGS, SHELTERS } = module.DEMO_DATA

const routes = [
  ...staticRoutes(await readFile('src/main.jsx', 'utf8')),
  ...DOGS.map(d => `dogs/${d.dog_id}`),
  ...SHELTERS.map(s => `shelters/${s.shelter_id}`),
]

for (const route of [...routes, '404']) {
  const file = `${OUT}/${route}.html`
  await mkdir(dirname(file), { recursive: true })
  await copyFile(`${OUT}/index.html`, file)
}
console.log(`Wrote ${routes.length} route pages and 404.html to ${OUT}/`)
