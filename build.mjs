// Builds the live site into dist/: the Homeward app, at the top. `npm install`, then `npm run build`.
// The other projects in this repo (kokeshi/, portfolio/, site/, models/) are kept as source but not deployed.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, 'dist');
const vite = path.join(here, 'node_modules/vite/bin/vite.js');
execSync(`node "${vite}" build --config homeward/vite.config.mjs --outDir "${dist}" --emptyOutDir`, { cwd: here, stdio: 'inherit' });
fs.cpSync(path.join(here, 'LICENSE'), path.join(dist, 'LICENSE.txt'));
let bytes = 0;
const walk = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else bytes += fs.statSync(p).size; } };
walk(dist);
console.log(`dist: ${(bytes / 1048576).toFixed(1)} MB`);
