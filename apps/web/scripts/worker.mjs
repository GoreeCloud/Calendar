// Writes the service worker after the build: a fixed list of the app's own files, each with its checksum. The worker itself
// follows the one of GoreeCloud Memos.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const build = fileURLToPath(new URL('../build/', import.meta.url));
const files = readdirSync(build, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => relative(build, join(f.parentPath, f.name)).split(sep).join('/')).filter((f) => f !== 'service-worker.js').sort();
const list = files.map((f) => [f === 'index.html' ? './' : `./${f}`, `sha256-${createHash('sha256').update(readFileSync(join(build, f))).digest('base64')}`]);
const version = createHash('sha256').update(JSON.stringify(list)).digest('hex').slice(0, 16);
writeFileSync(join(build, 'service-worker.js'), `const VERSION=${JSON.stringify(version)},FILES=${JSON.stringify(list)};\n${readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8')}`);
console.log(`service worker ${version}: ${list.length} files`);
