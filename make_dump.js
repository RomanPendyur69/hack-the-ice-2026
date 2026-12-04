const fs = require('fs');
const path = require('path');

const SKIP = new Set(['.git','venv','.venv','env','node_modules','__pycache__','.idea','audio','dist','build']);
const EXTS = new Set(['.py','.js','.ts','.tsx','.json','.yaml','.yml','.toml','.md','.html','.css','.txt']);
let out = '';

function walk(dir) {
  for (const name of fs.readdirSync(dir).sort()) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) { if (!SKIP.has(name)) walk(p); continue; }
    if (name === 'project_dump.txt' || name === 'package-lock.json') continue;
    const ext = path.extname(name).toLowerCase();
    if (EXTS.has(ext) && st.size < 200000) {
      out += `\n\n===== FILE: ${p} =====\n` + fs.readFileSync(p, 'utf8');
    } else if (ext === '.csv') {
      const n = name.toLowerCase().includes('log') ? 100 : 15;
      out += `\n\n===== CSV SAMPLE: ${p} =====\n` + fs.readFileSync(p, 'utf8').split('\n').slice(0, n).join('\n');
    }
  }
}

walk('.');
fs.writeFileSync('project_dump.txt', out, 'utf8');
console.log('Done: project_dump.txt');