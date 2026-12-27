import fs from 'node:fs';
import path from 'node:path';

import { COUNTRIES } from '../src/lib/play/geo';

const srcDir = path.join(process.cwd(), 'node_modules/country-flag-icons/3x2');
const outDir = path.join(process.cwd(), 'public/flags');

fs.mkdirSync(outDir, { recursive: true });

let copied = 0;
const missing: string[] = [];

for (const c of COUNTRIES) {
  const src = path.join(srcDir, `${c.code}.svg`);
  const dst = path.join(outDir, `${c.code.toLowerCase()}.svg`);
  if (!fs.existsSync(src)) {
    missing.push(c.code);
    continue;
  }
  const content = fs.readFileSync(src, 'utf8');
  if (!content.trimStart().startsWith('<svg')) {
    throw new Error(`Invalid SVG for ${c.code}`);
  }
  fs.writeFileSync(dst, content, 'utf8');
  copied++;
}

if (missing.length > 0) {
  console.error('Missing flag SVGs for:', missing.join(', '));
  process.exit(1);
}

console.log(`Synced ${copied} flag SVGs to public/flags/`);
