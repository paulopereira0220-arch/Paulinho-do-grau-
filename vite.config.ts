import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
// No GitHub, cada publicação ganha um número novo. Assim dá para saber se o link abriu a versão certa.
const build = process.env.GITHUB_RUN_NUMBER ?? 'local';

/** Preenche o service worker com a versão e a lista de arquivos do jogo, para funcionar sem internet. */
function serviceWorkerManifest(): Plugin {
  let outDir = 'dist';
  const listFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? listFiles(path) : [path];
    });
  return {
    name: 'service-worker-manifest',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const files = listFiles(outDir)
        .map((path) => relative(outDir, path).replaceAll('\\', '/'))
        // Os filmes só baixam na hora da luta (public/sw.js os guarda depois disso).
        .filter((path) => path !== 'sw.js' && !/\.(md|txt|mp4|webm)$/.test(path));
      const target = join(outDir, 'sw.js');
      const source = readFileSync(target, 'utf8')
        .replace('__CACHE_VERSION__', `${pkg.version}-${build}-${Date.now()}`)
        .replace("['__FILES__']", JSON.stringify(['./', ...files]));
      writeFileSync(target, source);
    },
  };
}

export default defineConfig({
  // Caminhos relativos: o jogo funciona em qualquer pasta do GitHub Pages.
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_BUILD__: JSON.stringify(build),
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
  plugins: [serviceWorkerManifest()],
  test: { include: ['tests/**/*.test.ts'] },
});
