import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

const MAX_ENTRY_GZIP_BYTES = 200 * 1024
const DIST_DIR = resolve(process.cwd(), 'dist')
const ASSETS_DIR = resolve(DIST_DIR, 'assets')

const assetFiles = readdirSync(ASSETS_DIR)
const jsFiles = assetFiles.filter((file) => file.endsWith('.js'))
const entryFile = jsFiles.find((file) => /^index-.*\.js$/.test(file))
const loginFile = jsFiles.find((file) => /^LoginPage-.*\.js$/.test(file))

if (!entryFile) {
  console.error(
    '[bundle-budget] Could not find dist/assets/index-*.js. Run `pnpm build` first.',
  )
  process.exit(1)
}

/**
 * Extracts static ES module import/re-export chunk paths (`./*.js`) from a
 * built asset while ignoring dynamic `import("./lazy.js")` calls.
 */
function extractStaticImports(source) {
  const imports = new Set()
  const staticImportPattern =
    /(?:^|[;}\n])\s*(?:import|export)\s*(?:(?:(?:\*|\{|[\w$])[\w$*,\s{}]*?)\s*from\s*)?["'](\.\/[^"']+\.js)["']/g
  let match = staticImportPattern.exec(source)
  while (match !== null) {
    imports.add(match[1].slice(2))
    match = staticImportPattern.exec(source)
  }
  return Array.from(imports)
}

/**
 * Recursively collects the full static JS import graph for a set of root chunks.
 */
function collectStaticGraph(rootFiles) {
  const visited = new Map()
  const queue = [...rootFiles]

  while (queue.length > 0) {
    const file = queue.shift()
    if (!file || visited.has(file)) continue
    const fullPath = resolve(ASSETS_DIR, file)
    if (!existsSync(fullPath)) continue

    const buffer = readFileSync(fullPath)
    const text = buffer.toString('utf8')
    const gzipBytes = gzipSync(buffer, { level: 9 }).byteLength
    visited.set(file, { file, gzipBytes, text })

    for (const importedFile of extractStaticImports(text)) {
      if (!visited.has(importedFile)) {
        queue.push(importedFile)
      }
    }
  }

  return Array.from(visited.values())
}

const roots = [entryFile, ...(loginFile ? [loginFile] : [])]
const loginGraphChunks = collectStaticGraph(roots)
const combinedGzip = loginGraphChunks.reduce(
  (sum, chunk) => sum + chunk.gzipBytes,
  0,
)

// Measure synchronous stylesheet(s) linked from dist/index.html (fallback: index-*.css).
const htmlPath = resolve(DIST_DIR, 'index.html')
const cssFiles = new Set()
if (existsSync(htmlPath)) {
  const html = readFileSync(htmlPath, 'utf8')
  const cssLinkPattern =
    /<link[^>]+rel=["']stylesheet["'][^>]+href=["']\/?assets\/([^"']+\.css)["']/g
  let match = cssLinkPattern.exec(html)
  while (match !== null) {
    cssFiles.add(match[1])
    match = cssLinkPattern.exec(html)
  }
}
if (cssFiles.size === 0) {
  for (const file of assetFiles) {
    if (/^index-.*\.css$/.test(file)) cssFiles.add(file)
  }
}

let cssGzipTotal = 0
for (const cssFile of cssFiles) {
  const fullPath = resolve(ASSETS_DIR, cssFile)
  if (existsSync(fullPath)) {
    cssGzipTotal += gzipSync(readFileSync(fullPath), { level: 9 }).byteLength
  }
}

// Check actual Firestore SDK implementation tokens across every static `/login` chunk
// (note: `@firebase/app` lists `@firebase/firestore` in its static package-name map
// even when Firestore is lazy-split).
const firestoreLeakTokens = [
  'connectFirestoreEmulator',
  'initializeFirestore',
  'FirestoreClient',
  'persistentMultipleTabManager',
]

const leaks = []
for (const chunk of loginGraphChunks) {
  const leakedToken = firestoreLeakTokens.find((token) =>
    chunk.text.includes(token),
  )
  if (leakedToken) {
    leaks.push({ file: chunk.file, token: leakedToken })
  }
}

const formatKb = (bytes) => `${(bytes / 1024).toFixed(2)} kB`
const chunkSummary = loginGraphChunks
  .map((chunk) => `${chunk.file} (${formatKb(chunk.gzipBytes)})`)
  .join(', ')

console.log(
  `[bundle-budget] /login static JS graph (${loginGraphChunks.length} chunks): ${formatKb(combinedGzip)} / ${formatKb(MAX_ENTRY_GZIP_BYTES)} gzip | sync CSS: ${formatKb(cssGzipTotal)} gzip`,
)
console.log(`[bundle-budget] chunks: ${chunkSummary}`)

if (combinedGzip >= MAX_ENTRY_GZIP_BYTES) {
  console.error(
    `[bundle-budget] FAIL: Complete /login static JS graph (${formatKb(combinedGzip)}) exceeds ${formatKb(MAX_ENTRY_GZIP_BYTES)} budget (Constitution §6).`,
  )
  process.exit(1)
}

if (leaks.length > 0) {
  for (const leak of leaks) {
    console.error(
      `[bundle-budget] FAIL: Found Firestore token "${leak.token}" in /login static chunk ${leak.file}. firebase/firestore must remain lazy-split.`,
    )
  }
  process.exit(1)
}

console.log(
  '[bundle-budget] PASS: Complete /login static JS graph budget and Firestore code-splitting verified.',
)
