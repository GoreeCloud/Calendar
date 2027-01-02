import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

// The licenses of everything by others that is really inside the page, in one file beside it.
const licenses = (): Plugin => ({
  name: 'licenses', apply: 'build', applyToEnvironment: (e) => e.name === 'client',
  generateBundle(_, bundle) {
    const parts = new Set<string>();
    for (const file of Object.values(bundle)) for (const id of file.type === 'chunk' ? file.moduleIds : file.originalFileNames) { const m = /^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(id); if (m) parts.add(m[1]!); }
    const text = [...parts].sort().map((folder) => {
      const about = JSON.parse(readFileSync(`${folder}/package.json`, 'utf8')) as { name: string; version: string; license: string }, file = readdirSync(folder).find((f) => /^licen[cs]e/i.test(f));
      if (!file) this.error(`${about.name} has no license file`);
      return `${about.name} ${about.version} (${about.license})\n\n${readFileSync(`${folder}/${file}`, 'utf8').trim()}\n`;
    });
    if (!text.length) this.error('no parts were found');
    this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: text.join(`\n${'='.repeat(80)}\n\n`) });
  }
});

// Nothing comes from another address, and no script runs that is not part of the build. The engine is WebAssembly.
export default defineConfig({
  plugins: [
    licenses(),
    sveltekit({
      adapter: adapter({ pages: 'build', assets: 'build' }),
      csp: {
        mode: 'hash',
        directives: {
          'default-src': ['none'], 'script-src': ['self', 'wasm-unsafe-eval'], 'style-src': ['self'],
          // The one style that SvelteKit itself writes into its page: it hides the line that tells a screen reader the title.
          'style-src-attr': ['unsafe-hashes', 'sha256-S8qMpvofolR8Mpjy4kQvEm7m1q8clzU4dfDH0AmvZjo='], 'img-src': ['self'], 'font-src': ['self'],
          'connect-src': ['self'], 'manifest-src': ['self'], 'worker-src': ['self'], 'base-uri': ['none'], 'form-action': ['none'], 'object-src': ['none']
        }
      }
    })
  ],
  build: { assetsInlineLimit: 0, target: 'es2022' },
  // The time zone file is shared with the tests of the engine.
  server: { fs: { allow: ['../..'] } }
});
