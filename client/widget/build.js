import { build } from 'vite';
import { existsSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const clientRoot = resolve(__dirname, '..');
const entryFile = resolve(__dirname, 'src/main.js');
const outDir = resolve(clientRoot, '..', 'server', 'public', 'widget');
const outputFile = resolve(outDir, 'velora-widget.min.js');
const maxWidgetSizeKb = 50;

if (!existsSync(entryFile)) {
  throw new Error(`Widget entry file not found: ${entryFile}`);
}

/**
 * Builds the standalone drop-in widget for clients.
 * - Targets specific vanilla JS or preact footprint natively.
 * - Output goes to server/public/widget so API embeds always serve the latest artifact.
 */
async function buildWidget() {
  await build({
    configFile: false,
    root: clientRoot,
    publicDir: false,
    build: {
      outDir,
      emptyOutDir: true,
      lib: {
        entry: entryFile,
        name: 'VeloraWidget',
        formats: ['iife'],
        fileName: () => 'velora-widget.min.js',
      },
      target: 'es2019',
      minify: 'esbuild',
      sourcemap: false,
      esbuild: {
        drop: ['console', 'debugger'],
      },
    },
  });

  if (!existsSync(outputFile)) {
    throw new Error('Widget build completed without output artifact.');
  }

  const bundleKb = statSync(outputFile).size / 1024;
  if (bundleKb > maxWidgetSizeKb) {
    throw new Error(`Widget bundle is ${bundleKb.toFixed(2)}KB, exceeds ${maxWidgetSizeKb}KB budget.`);
  }

  console.log(`Widget build complete: ${bundleKb.toFixed(2)}KB`);
}

buildWidget().catch((error) => {
  console.error('[widget/build] Failed:', error.message);
  if (typeof globalThis.process !== 'undefined') {
    globalThis.process.exitCode = 1;
  }
});
