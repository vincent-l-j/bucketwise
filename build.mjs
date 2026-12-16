// Inline Chart.js and src/*.js into src/index.html → dist/index.html (works offline).
import fs from 'node:fs';
import path from 'node:path';

const read = p => fs.readFileSync(p, 'utf8');
const sources = {
  'chart.js': 'node_modules/chart.js/dist/chart.umd.min.js',
  'ledger.js': 'src/ledger.js',
  'host.js': 'src/host-static.js',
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

fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync(path.join('dist', 'index.html'), html);
console.log(`wrote dist/index.html (${(html.length / 1024).toFixed(0)} KB)`);
