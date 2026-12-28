// ใส่ lab-loop.js ลงในหน้าเกมก่อนโค้ดของเกมเริ่ม และเป็นตัวกลางของปุ่มอัปเดตในแผง (แทน bridge.js ของ extension)
const { ipcRenderer, webFrame } = require('electron');

const isGame = location.protocol === 'https:' && (location.hostname === 'lumivaraonline.com' || location.hostname.endsWith('.lumivaraonline.com'));
if (isGame && process.isMainFrame) {
  const { source, version } = ipcRenderer.sendSync('labloop:source');
  document.addEventListener('labloop:hello', () => {
    document.dispatchEvent(new CustomEvent('labloop:version', { detail: JSON.stringify({ version, replaced: false }) }));
  });
  document.addEventListener('labloop:open-update', () => ipcRenderer.send('labloop:update'));
  webFrame.executeJavaScript(`${source}\n;undefined`).catch((error) => console.error('[Lab Loop]', error));
}
