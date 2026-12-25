// ตัวกลางระหว่างแผงในหน้าเกมกับ extension: บอกเวอร์ชัน และเปิดหน้าอัปเดต
(() => {
  'use strict';
  const { version } = chrome.runtime.getManifest();
  const tell = (type, detail) => document.dispatchEvent(new CustomEvent(type, { detail }));
  // extension ถูกโหลดซ้ำแล้ว สคริปต์ในหน้านี้เป็นของเก่า ต้องรีเฟรชหน้า
  const replaced = () => !chrome.runtime?.id;
  const report = () => tell('labloop:version', JSON.stringify({ version, replaced: replaced() }));
  document.addEventListener('labloop:hello', report);
  document.addEventListener('labloop:open-update', () => {
    if (replaced()) { report(); return; }
    chrome.runtime.sendMessage({ type: 'open-update' }).catch(() => {});
  });
  const timer = setInterval(() => { if (replaced()) { clearInterval(timer); report(); } }, 3000);
})();
