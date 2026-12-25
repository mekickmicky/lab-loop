import { store } from './update-store.js';

const openUpdate = async (query = '') => { await chrome.tabs.create({ url: chrome.runtime.getURL(`update.html${query}`) }); };
chrome.action.onClicked.addListener(() => openUpdate());
chrome.runtime.onMessage.addListener((message) => { if (message?.type === 'open-update') openUpdate(); });
// โหลดซ้ำหลังอัปเดต หน้าอัปเดตเดิมถูกปิดไป จึงเปิดใหม่เพื่อบอกผล
chrome.runtime.onInstalled.addListener(async () => {
  if (!(await store.get('updatedTo'))) return;
  await openUpdate('?done');
});
