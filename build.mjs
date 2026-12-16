// Inline Chart.js and src/*.js into src/index.html (works offline).
//   node build.mjs      → dist/index.html, static app reading CSV files
//   node build.mjs gas  → apps-script/build/, Apps Script web app reading the bound sheet (paste into the editor)
import fs from 'node:fs';
import path from 'node:path';

const targets = {
  static: { host: 'src/host-static.js', out: 'dist', page: 'index.html', copy: [] },
  gas: { host: 'src/host-gas.js', out: 'apps-script/build', page: 'Index.html', copy: ['apps-script/Code.js', 'apps-script/appsscript.json'] },
};
const name = process.argv[2] || 'static';
const target = targets[name];
if (!target) throw new Error(`Unknown target "${name}" (have: ${Object.keys(targets).join(', ')})`);

const read = p => fs.readFileSync(p, 'utf8');
const sources = {
  'chart.js': 'node_modules/chart.js/dist/chart.umd.min.js',
  'ledger.js': 'src/ledger.js',
  'host.js': target.host,
  'app.js': 'src/app.js',
};

let html = read('src/index.html');
for (const [name, file] of Object.entries(sources)) {
  const tag = `<script src="${name}"></script>`;
  if (!html.includes(tag)) throw new Error(`src/index.html is missing ${tag}`);
  // Escape "</script" so inlined code can't close the tag early; replace via function to avoid $-patterns.
  const code = read(file).replace(/<\/script/gi, '<\\/script');
  html = html.replace(tag, () => `<script>/* ${name} */\n${code}\n</script>`);
}

fs.mkdirSync(target.out, { recursive: true });
fs.writeFileSync(path.join(target.out, target.page), html);
for (const file of target.copy) fs.copyFileSync(file, path.join(target.out, path.basename(file)));
console.log(`wrote ${target.out}/ (${(html.length / 1024).toFixed(0)} KB page${target.copy.length ? `, ${target.copy.length} more files` : ''})`);
