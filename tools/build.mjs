// Bundles src/ into docs/, the folder GitHub Pages serves.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile, cp } from 'node:fs/promises';

const SITE = process.env.SITE ?? 'https://krsjakb.github.io/boldog-uj-evet/';
const FONTS = 'node_modules/@fontsource-variable';
const fonts = {
  'bodoni-latin': `${FONTS}/bodoni-moda/files/bodoni-moda-latin-wght-italic.woff2`,
  'bodoni-ext': `${FONTS}/bodoni-moda/files/bodoni-moda-latin-ext-wght-italic.woff2`,
  'figtree-latin': `${FONTS}/figtree/files/figtree-latin-wght-normal.woff2`,
  'figtree-ext': `${FONTS}/figtree/files/figtree-latin-ext-wght-normal.woff2`,
};
await mkdir('docs/fonts', { recursive: true });
await cp('public', 'docs', { recursive: true });
await Promise.all(Object.entries(fonts).map(([name, from]) => copyFile(from, `docs/fonts/${name}.woff2`)));
const result = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', target: ['es2022', 'safari15.4'], outfile: 'docs/app.js', legalComments: 'eof', metafile: true });
const css = await build({ entryPoints: ['src/style.css'], minify: true, outfile: 'docs/style.css', external: ['fonts/*'], bundle: true });
const version = createHash('sha256').update(await readFile('docs/app.js')).update(await readFile('docs/style.css')).digest('hex').slice(0, 8);
const html = (await readFile('src/index.html', 'utf8')).replaceAll('%SITE%', SITE).replaceAll('%V%', version);
await writeFile('docs/index.html', html);
await writeFile('docs/.nojekyll', '');
console.log(version, Object.entries(result.metafile.outputs).map(([k, v]) => `${k} ${Math.round(v.bytes / 1024)} KB`).join(', '), css.warnings.length ? css.warnings : '');
