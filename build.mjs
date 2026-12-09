// Gera dist/index.html: um arquivo só, com tudo embutido (funciona offline, com dois cliques).
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const out = await build({
  entryPoints: ['src/main.js', 'src/style.css'],
  bundle: true, minify: true, write: false, outdir: 'dist', format: 'iife',
  target: ['chrome100', 'safari15.4', 'firefox100'], charset: 'utf8',
  loader: { '.png': 'dataurl', '.woff2': 'dataurl', '.webp': 'dataurl' },
});
const get = (ext) => out.outputFiles.find((f) => f.path.endsWith(ext)).text;
const js = get('.js').replaceAll('</script', '<\\/script');
const html = (await readFile('src/index.html', 'utf8'))
  .replace('/*CSS*/', () => get('.css'))
  .replace('/*JS*/', () => js);
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', html);
console.log(`dist/index.html: ${(html.length / 1024).toFixed(0)} KB`);
