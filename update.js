// หน้าอัปเดต เป็นสคริปต์ธรรมดาไม่ใช่ module เพื่อให้ยังทำงานและบอกสาเหตุได้ แม้ไฟล์อื่นในโฟลเดอร์จะไม่ครบ
(() => {
'use strict';

// ที่อยู่โฟลเดอร์ของเวอร์ชันล่าสุด (มี latest.json และไฟล์ของ extension) ลงท้ายด้วย /
const UPDATE_URL = 'https://raw.githubusercontent.com/mekickmicky/lab-loop/main/';
// เลข commit ล่าสุด ใช้โหลดไฟล์ของ commit นั้นตรงๆ เพราะที่อยู่ข้างบนอาจให้ไฟล์เก่าได้ถึง 5 นาทีหลังปล่อย
const COMMIT_URL = 'https://api.github.com/repos/mekickmicky/lab-loop/commits/main';
const COMMIT_FILES = 'https://raw.githubusercontent.com/mekickmicky/lab-loop/';

const $ = (id) => document.getElementById(id);
const current = globalThis.chrome?.runtime?.getManifest?.().version;
const PROBE = 'update-check.txt';
const WAIT_MS = 15000; // เน็ตค้าง รอไม่เกินเท่านี้แล้วให้ลองใหม่

const say = (text, kind = '') => { $('status').textContent = text; $('status').className = kind; };
// จำโฟลเดอร์ที่เลือกไว้ ไม่มีไฟล์นี้ก็ยังอัปเดตได้ แค่ต้องเลือกโฟลเดอร์ใหม่
let store = { get: async () => null, set: async () => {}, remove: async () => {} };
class Problem extends Error {} // ข้อความที่แสดงให้ผู้ใช้อ่านได้เลย

const newer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};
const sha256 = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');

const NO_NETWORK = 'ต่อ GitHub ไม่ได้ เช็คอินเทอร์เน็ตแล้วลองใหม่ ถ้ายังไม่ได้ให้ลงเองตามวิธีด้านล่าง';
const get = (url, headers) => fetch(url, { cache: 'no-store', headers, signal: AbortSignal.timeout(WAIT_MS) });
const download = async (name, base) => {
  let response;
  try {
    response = await get(new URL(name, base));
    if (response.ok) return await response.arrayBuffer();
  } catch { throw new Problem(NO_NETWORK); }
  if (response.status === 429) throw new Problem('GitHub จำกัดการโหลดจากเน็ตนี้ชั่วคราว (429) รอสักครู่แล้วลองใหม่ หรือลงเองตามวิธีด้านล่าง');
  throw new Problem(`โหลด ${name} ไม่ได้ (${response.status}) ลองใหม่อีกครั้ง หรือลงเองตามวิธีด้านล่าง`);
};
// ที่อยู่ของ commit ล่าสุด ถามไม่ได้ก็ใช้ที่อยู่ปกติ
const findBase = async () => {
  try {
    const response = await get(COMMIT_URL, { Accept: 'application/vnd.github.sha' });
    const commit = response.ok ? (await response.text()).trim() : '';
    if (/^[0-9a-f]{40}$/.test(commit)) return `${COMMIT_FILES}${commit}/`;
    console.error('ถามเลข commit ล่าสุดไม่ได้ ใช้ที่อยู่ปกติแทน', response.status);
  } catch (error) { console.error('ถามเลข commit ล่าสุดไม่ได้ ใช้ที่อยู่ปกติแทน', error); }
  return UPDATE_URL;
};
const readLatest = async () => {
  const base = await findBase();
  let latest;
  try { latest = JSON.parse(new TextDecoder().decode(await download('latest.json', base))); } catch (error) { if (error instanceof Problem) throw error; }
  const names = Object.keys(latest?.files || {});
  if (!/^\d+(\.\d+)*$/.test(latest?.version || '') || !names.includes('manifest.json') || !names.every((n) => /^[a-z0-9][\w-]*(\.[\w-]+)+$/i.test(n))) {
    throw new Problem('ข้อมูลเวอร์ชันล่าสุดไม่ถูกต้อง');
  }
  return { ...latest, base };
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
    const bytes = await download(name, latest.base);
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

const button = $('go');
const fail = (error) => {
  if (!(error instanceof Problem)) console.error(error);
  say(error instanceof Problem ? error.message : `ผิดพลาด: ${error.message}`, 'bad');
  $('manual').open = true;
};
// ปุ่มอยู่บนหน้าเสมอ: มีของใหม่คือปุ่มอัปเดต นอกนั้นคือปุ่มเช็คอีกครั้ง
const offer = (text, action) => {
  button.textContent = text;
  button.disabled = false;
  button.onclick = async () => {
    button.disabled = true;
    try { await action(); } catch (error) { fail(error); }
    button.disabled = false;
  };
};
const rememberFolder = () => store.get('folder').catch(() => null); // อ่านไม่ได้ก็แค่ให้เลือกโฟลเดอร์ใหม่

const check = async () => {
  $('versions').textContent = `เวอร์ชันที่ใช้อยู่ ${current}`;
  $('hint').hidden = true;
  offer('เช็คอีกครั้ง', check);
  button.disabled = true;
  say('กำลังเช็คเวอร์ชันล่าสุด…');
  const latest = await readLatest();
  $('versions').textContent = `เวอร์ชันที่ใช้อยู่ ${current} · ล่าสุด ${latest.version}`;
  if (!newer(latest.version, current)) { say('ใช้เวอร์ชันล่าสุดอยู่แล้ว ถ้าเพิ่งมีเวอร์ชันใหม่ รอสัก 5 นาทีแล้วเช็คอีกครั้ง', 'good'); return; }
  say(`มีเวอร์ชันใหม่ ${latest.version}`);
  $('hint').hidden = !!(await rememberFolder());
  offer(`อัปเดตเป็น ${latest.version}`, async () => {
    try { await install(latest); } finally { $('hint').hidden = !!(await rememberFolder()); }
  });
};
const start = async () => {
  if (!current) throw new Problem('หน้านี้ถูกเปิดเป็นไฟล์ตรงๆ จึงอัปเดตให้ไม่ได้\nให้เปิดจากปุ่ม 🔄 อัปเดต ในแผง Lab Loop หรือลงเองตามวิธีด้านล่าง');
  try { ({ store } = await import('./update-store.js')); } catch (error) { console.error(error); }
  const updatedTo = await store.get('updatedTo').catch(() => null);
  if (updatedTo) await store.remove('updatedTo').catch(() => {});
  if (updatedTo !== current) { await check(); return; }
  $('versions').textContent = `เวอร์ชันที่ใช้อยู่ ${current}`;
  say(`✅ อัปเดตเป็น ${current} แล้ว\nรีเฟรชหน้าเกมทุกหน้าเพื่อใช้เวอร์ชันใหม่`, 'good');
  offer('เช็คอีกครั้ง', check);
};
button.onclick = () => location.reload();
start().catch(fail).finally(() => { button.disabled = false; });
})();
