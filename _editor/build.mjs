import { build } from 'esbuild';
import { readFile, readdir, writeFile } from 'node:fs/promises';

const output = '../assets/editor';
const result = await build({
  entryPoints: ['editor.js', 'math.js'],
  metafile: true,
  outdir: output,
  bundle: true,
  minify: true,
  legalComments: 'eof',
  target: 'es2020'
});

await build({
  entryPoints: ['reader.js'],
  outdir: '.admin/assets/editor',
  bundle: true,
  minify: true,
  target: 'es2020'
});

// Embed the WOFF2 files so formulas also render in the offline preview.
const dir = 'node_modules/katex/dist/';
let css = await readFile(dir + 'katex.min.css', 'utf8');
for (const [source, file] of css.matchAll(/src:url\((fonts\/[^)]+\.woff2)\)[^}]+/g)) {
  const data = await readFile(dir + file, 'base64');
  css = css.replace(source, 'src:url(data:font/woff2;base64,' + data + ') format("woff2")');
}
await writeFile(output + '/math.css', css);

const libraries = new Set(Object.keys(result.metafile.inputs)
  .map(file => file.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1]).filter(Boolean));
const notices = [];
for (const library of [...libraries].sort()) {
  const dir = 'node_modules/' + library;
  const license = (await readdir(dir)).find(name => /^(licen[sc]e|copying)/i.test(name));
  if (!license) throw new Error('Missing license for ' + library);
  notices.push(library + '\n' + (await readFile(dir + '/' + license, 'utf8')).trim());
}
await writeFile(output + '/licenses.txt', notices.join('\n\n').replace(/[ \t]+$/gm, '') + '\n');
