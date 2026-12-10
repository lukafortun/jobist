// Writes a .gz next to every compressible file of the build, for nginx's gzip_static (see nginx.conf): files are
// compressed once, at the strongest level, instead of on every request. Run after `vite build` (in the Dockerfile),
// with Node's built-in TypeScript support: `node scripts/precompress.ts dist`.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const dir = process.argv[2] ?? 'dist';
// woff2, png… are already compressed: gzip would not shrink them.
const COMPRESSIBLE = /\.(?:js|mjs|css|html|svg|json|txt|xml|webmanifest)$/;
// Below this, the gzip header outweighs the gain.
const MIN_SIZE = 1024;

let count = 0;
for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !COMPRESSIBLE.test(entry.name)) continue;
  const path = join(entry.parentPath, entry.name);
  const content = await readFile(path);
  if (content.length < MIN_SIZE) continue;
  const gzipped = gzipSync(content, { level: 9 });
  if (gzipped.length >= content.length) continue;
  await writeFile(`${path}.gz`, gzipped);
  count += 1;
}
console.log(`precompress: ${String(count)} files gzipped in ${dir}`);
