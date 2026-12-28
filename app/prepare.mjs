// ใช้ lab-loop.js ตัวเดียวกับ extension และเลขเวอร์ชันต้องตรงกัน
import { copyFileSync, readFileSync } from 'node:fs';
const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const app = read('package.json').version;
const extension = read('../manifest.json').version;
if (app !== extension) throw new Error(`เวอร์ชันไม่ตรงกัน: app ${app}, extension ${extension}`);
copyFileSync(new URL('../lab-loop.js', import.meta.url), new URL('lab-loop.js', import.meta.url));
