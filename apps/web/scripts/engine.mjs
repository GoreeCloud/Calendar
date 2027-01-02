// Builds the engine for the page: node scripts/engine.mjs. CODI names the compiler, and clang with wasm-ld has to be there.
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (path) => fileURLToPath(new URL(path, import.meta.url)), out = at('../src/lib/engine');
rmSync(out, { recursive: true, force: true });
execFileSync(process.env.CODI ?? 'codi', ['build', at('../../../engine/desk.codi'), '--library', '--target', 'web', '-o', out], { stdio: 'inherit' });
