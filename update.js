import { UPDATE_URL } from './update-config.js';
import { store } from './update-store.js';

const $ = (id) => document.getElementById(id);
const current = chrome.runtime.getManifest().version;
const PROBE = 'update-check.txt';

const say = (text, kind = '') => { $('status').textContent = text; $('status').className = kind; };
class Problem extends Error {} // ข้อความที่แสดงให้ผู้ใช้อ่านได้เลย

const newer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};
const sha256 = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');

const download = async (name) => {
  let response;
  try { response = await fetch(new URL(name, UPDATE_URL), { cache: 'no-store' }); } catch { throw new Problem('ต่ออินเทอร์เน็ตหรือที่เก็บไฟล์ไม่ได้ ลองใหม่อีกครั้ง'); }
  if (!response.ok) throw new Problem(`โหลด ${name} ไม่ได้ (${response.status}) ลองใหม่อีกครั้ง`);
  return response.arrayBuffer();
};
const readLatest = async () => {
  let latest;
  try { latest = JSON.parse(new TextDecoder().decode(await download('latest.json'))); } catch (error) { if (error instanceof Problem) throw error; }
  const names = Object.keys(latest?.files || {});
  if (!/^\d+(\.\d+)*$/.test(latest?.version || '') || !names.includes('manifest.json') || !names.every((n) => /^[a-z0-9][\w-]*(\.[\w-]+)+$/i.test(n))) {
    throw new Problem('ข้อมูลเวอร์ชันล่าสุดไม่ถูกต้อง');
  }
  return latest;
};

const read = async (dir, name) => {
  try { return await (await (await dir.getFileHandle(name)).getFile()).arrayBuffer(); } catch (error) { if (error.name === 'NotFoundError') return null; throw error; }
};
const write = async (dir, name, bytes) => {
  const stream = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await stream.write(bytes);
  await stream.close();
};
// เขียนไฟล์ทดสอบแล้วอ่านผ่าน extension ถ้าอ่านเจอ แปลว่าเป็นโฟลเดอร์ที่ Chrome ใช้อยู่จริง
const isOwnFolder = async (dir) => {
  const mark = crypto.randomUUID();
  await write(dir, PROBE, mark);
  try { return (await (await fetch(chrome.runtime.getURL(PROBE), { cache: 'no-store' })).text()) === mark; } catch { return false; } finally { await dir.removeEntry(PROBE).catch(() => {}); }
};

const getFolder = async () => {
  let dir = await store.get('folder');
  if (dir && (await dir.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Problem('ยังไม่ได้อนุญาตให้แก้ไขไฟล์ กดอัปเดตอีกครั้งแล้วเลือกอนุญาต');
  if (!dir) {
    try { dir = await showDirectoryPicker({ id: 'lab-loop', mode: 'readwrite' }); } catch (error) {
      if (error.name === 'AbortError') throw new Problem('ยังไม่ได้เลือกโฟลเดอร์ หรือยังไม่ได้อนุญาตให้แก้ไขไฟล์');
      throw error;
    }
  }
  let own = false;
  try {
    // กันเขียนไฟล์ลงโฟลเดอร์อื่น: ต้องมี manifest ของ Lab Loop ก่อน
    const manifest = await read(dir, 'manifest.json');
    own = !!manifest && JSON.parse(new TextDecoder().decode(manifest)).name === chrome.runtime.getManifest().name && await isOwnFolder(dir);
  } catch (error) { if (!(error instanceof SyntaxError) && error.name !== 'NotFoundError') throw error; }
  if (!own) {
    await store.remove('folder');
    throw new Problem('โฟลเดอร์นี้ไม่ใช่โฟลเดอร์ที่ Chrome ใช้อยู่ กดอัปเดตอีกครั้งแล้วเลือกโฟลเดอร์ lab-loop ที่ใช้ตอนกด Load unpacked\n(ดูที่อยู่ได้ใน chrome://extensions > Lab Loop > Details > Source)');
  }
  await store.set('folder', dir);
  return dir;
};

const install = async (latest) => {
  const dir = await getFolder(); // ต้องมาก่อน เพราะ Chrome ให้เปิดหน้าต่างเลือกได้เฉพาะตอนเพิ่งกดปุ่ม
  say('กำลังโหลดไฟล์…');
  // manifest.json ไว้ท้ายสุด
  const names = Object.keys(latest.files).sort((a, b) => (a === 'manifest.json') - (b === 'manifest.json'));
  const files = await Promise.all(names.map(async (name) => {
    const bytes = await download(name);
    if ((await sha256(bytes)) !== latest.files[name]) throw new Problem(`ไฟล์ ${name} ยังไม่ตรงกับเวอร์ชันล่าสุด รอสัก 5 นาทีแล้วลองใหม่`);
    return { name, bytes };
  }));
  say('กำลังเขียนไฟล์…');
  const before = await Promise.all(files.map(async ({ name }) => ({ name, bytes: await read(dir, name) })));
  try {
    for (const { name, bytes } of files) await write(dir, name, bytes);
    for (const { name } of files) if ((await sha256(await read(dir, name))) !== latest.files[name]) throw new Error(`${name} เขียนไม่ครบ`);
  } catch (error) {
    // เขียนไม่ครบ คืนไฟล์เดิม
    for (const { name, bytes } of before) await (bytes ? write(dir, name, bytes) : dir.removeEntry(name)).catch(() => {});
    throw new Problem(`เขียนไฟล์ไม่สำเร็จ คืนไฟล์เวอร์ชันเดิมแล้ว (${error.message})`);
  }
  await store.set('updatedTo', latest.version);
  chrome.runtime.reload();
};

const check = async () => {
  $('versions').textContent = `เวอร์ชันที่ใช้อยู่ ${current}`;
  const updatedTo = await store.get('updatedTo');
  if (updatedTo) {
    await store.remove('updatedTo');
    if (updatedTo === current) { say(`✅ อัปเดตเป็น ${current} แล้ว\nรีเฟรชหน้าเกมทุกหน้าเพื่อใช้เวอร์ชันใหม่`, 'good'); return; }
  }
  if (!UPDATE_URL) { say('ยังไม่ได้ตั้งที่อยู่สำหรับโหลดเวอร์ชันใหม่', 'bad'); return; }
  say('กำลังเช็คเวอร์ชันล่าสุด…');
  const latest = await readLatest();
  $('versions').textContent = `เวอร์ชันที่ใช้อยู่ ${current} · ล่าสุด ${latest.version}`;
  if (!newer(latest.version, current)) { say('ใช้เวอร์ชันล่าสุดอยู่แล้ว', 'good'); return; }
  say(`มีเวอร์ชันใหม่ ${latest.version}`);
  const button = $('go');
  button.textContent = `อัปเดตเป็น ${latest.version}`;
  button.hidden = false;
  $('hint').hidden = !!(await store.get('folder'));
  button.onclick = async () => {
    button.disabled = true;
    try { await install(latest); } catch (error) { fail(error); $('hint').hidden = !!(await store.get('folder')); }
    button.disabled = false;
  };
};
const fail = (error) => { if (!(error instanceof Problem)) console.error(error); say(error instanceof Problem ? error.message : `ผิดพลาด: ${error.message}`, 'bad'); };
check().catch(fail);
