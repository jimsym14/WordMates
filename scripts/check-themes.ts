/* Audits every theme in src/lib/themes.ts for contrast and tile distinction.
   Run: npm run themes:check */
import { auditThemes } from '../src/lib/themes';

const rows = auditThemes();
const failed = rows.filter((r) => !r.ok);
for (const r of failed) console.log(`✗ ${r.theme}/${r.mode}  ${r.check}: ${r.ratio} (needs ${r.min})`);
console.log(`${rows.length - failed.length}/${rows.length} checks pass`);
process.exit(failed.length ? 1 : 0);
