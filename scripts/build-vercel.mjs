// Turns the built website and the API into what Vercel deploys:
// https://vercel.com/docs/build-output-api
import { cp, mkdir, rm, writeFile } from 'node:fs/promises'

import { build } from 'vite'

const out = '.vercel/output'
const fn = `${out}/functions/api.func`
const json = (path, value) => writeFile(path, JSON.stringify(value, null, 2))

await build()
await rm(out, { recursive: true, force: true })
await mkdir(fn, { recursive: true })
await cp('dist', `${out}/static`, { recursive: true })

await build({
  configFile: false,
  publicDir: false,
  ssr: { noExternal: true },
  build: {
    ssr: 'server/vercel.ts',
    outDir: fn,
    emptyOutDir: false,
    rollupOptions: { output: { entryFileNames: 'index.mjs' } },
  },
})

await json(`${fn}/package.json`, { type: 'module' })
await json(`${fn}/.vc-config.json`, {
  runtime: `nodejs${process.versions.node.split('.')[0]}.x`,
  handler: 'index.mjs',
  launcherType: 'Nodejs',
  shouldAddHelpers: false,
  maxDuration: 60,
  // Cleveland, next to the Neon database (AWS us-east-2).
  regions: ['cle1'],
})

const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: https://cdn.magicpatterns.com",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

await json(`${out}/config.json`, {
  version: 3,
  routes: [
    {
      src: '/(.*)',
      headers: {
        'Content-Security-Policy': csp,
        'X-Frame-Options': 'DENY',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'same-origin',
      },
      continue: true,
    },
    { src: '/assets/(.*)', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '/api/(.*)', dest: '/api' },
    { src: '/(?:dispatch|reset-password)/?', headers: { 'X-Robots-Tag': 'noindex' }, dest: '/index.html' },
    // The other pages in `PAGES` in src/App.tsx.
    { src: '/(?:cargo|partners|privacy)/?', dest: '/index.html' },
    { handle: 'filesystem' },
  ],
  // Sends any alert that failed earlier. Once a day is the most the free plan allows.
  crons: [{ path: '/api/cron/alerts', schedule: '0 4 * * *' }],
})
console.log(`Ready for Vercel in ${out}`)
