// สร้าง latest.json: เวอร์ชันล่าสุดและ sha256 ของทุกไฟล์ที่ปุ่มอัปเดตต้องโหลด
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const files = {};
for (const name of readdirSync(root).sort()) {
  if (!/^[a-z0-9].*\.(js|html|json|md)$/i.test(name) || name === 'latest.json') continue;
  files[name] = createHash('sha256').update(readFileSync(new URL(name, root))).digest('hex');
}
const { version } = JSON.parse(readFileSync(new URL('manifest.json', root), 'utf8'));
writeFileSync(new URL('latest.json', root), `${JSON.stringify({ version, files }, null, 2)}\n`);
console.log(`latest.json: ${version}, ${Object.keys(files).length} files`);
