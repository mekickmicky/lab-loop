// ถามหน้าเกมในโปรแกรมที่เปิดด้วย --remote-debugging-port ว่าแผง Lab Loop ขึ้นและเป็นเวอร์ชันไหน
const [port, expected] = process.argv.slice(2);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let last = 'ยังต่อไม่ได้';
for (let i = 0; i < 40; i += 1, await wait(1500)) {
  try {
    const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const page = pages.find((p) => p.type === 'page' && p.url.startsWith('https://lumivaraonline.com'));
    if (!page) { last = `ไม่มีหน้าเกม: ${pages.map((p) => p.url)}`; continue; }
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    const answer = new Promise((resolve) => { socket.onmessage = (e) => resolve(JSON.parse(e.data)); });
    socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: "document.title + ' | ' + (document.querySelector('#lab-loop-panel')?.shadowRoot.getElementById('update').textContent || 'no panel')" } }));
    last = (await answer).result?.result?.value;
    socket.close();
    if (last?.includes(`v${expected}`)) { console.log('OK', last); process.exit(0); }
  } catch (error) { last = String(error); }
}
console.error('FAIL', last);
process.exit(1);
