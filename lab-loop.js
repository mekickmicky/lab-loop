// Lab Loop: วนลงดัน Clone Laboratory
// อ่านสถานะจากข้อความที่เกมได้รับอยู่แล้ว (อ่านอย่างเดียว) แล้วสั่งงานผ่านปุ่ม คีย์บอร์ด และมินิแมพของเกม
// ยกเว้น Auto Dash ที่ส่งคำสั่ง dash (และคำสั่งเดินเดิมซ้ำหลัง dash) ผ่าน WebSocket ของเกมโดยตรง
(() => {
  'use strict';
  if (window.__labLoop) return;

  // ---- ค่าที่ปรับได้ ----
  const CFG = {
    tickMs: 500,
    autoCheckMs: 3000, // toggle เช็ค Auto: กดเปิดห่างกันอย่างน้อยเท่านี้
    huntTickMs: 50, // ลำดับตีมอน: ดูเป้าถี่เท่านี้
    huntPressMs: 100, // กด Ctrl เปลี่ยนเป้าห่างกันอย่างน้อยเท่านี้
    huntSlowMs: 400, // แถบเป้าหมายยังไม่เปลี่ยนหลังกด รอได้นานสุดเท่านี้ก่อนกดซ้ำ
    huntHoldMs: 2500, // ตีตัวที่เลือกมานานเท่านี้แล้วเป้าหลุด จึงถือว่าเดินไปไม่ถึง
    huntPauseMs: 4000, // กดวนครบแล้วไม่เจอ พักเท่านี้ก่อนหาใหม่
    huntSkipMs: 15000, // เลือกแล้วบอทเดินไปไม่ถึง ข้ามตัวนั้นเท่านี้
    followTickMs: 200, // ตามหัวตี้: เช็คระยะถี่เท่านี้
    followDist: 10, // ค่าเริ่มต้นของระยะที่ทิ้งห่างจากหัวตี้ (พิกัดบนมินิแมพ 1 พิกัด = 32 พิกเซล)
    followGap: 2, // ไกลกว่าที่ตั้งเกินเท่านี้จึงเปิด Auto เดินต่อ จะได้ไม่เปิดปิดถี่ๆ
    followAutoMs: 800, // เปิด Auto ห่างกันอย่างน้อยเท่านี้
    followStuckMs: 6000, // เปิด Auto แล้วไม่ขยับนานเท่านี้ แตะพื้นพาเดินไปหาหัวตี้เอง
    followLostGap: 12, // เปิด Auto แล้วยิ่งห่างกว่าเดิมเกินเท่านี้ แปลว่าไปคนละทาง
    followStepMs: 1500, // ถอยแล้วไม่ขยับนานเท่านี้ ลองจุดอื่น
    dashTickMs: 100, // Auto Dash: เช็คถี่เท่านี้
    dashEveryMs: 2100, // คูลดาวน์ dash ของเกมคือ 2 วินาที เผื่อเวลาเน็ตแกว่ง
    dashClearMs: 500, // ไม่มีเป้าขึ้นต่อเนื่องนานเท่านี้ก่อน dash จะได้ไม่พุ่งออกระหว่างเปลี่ยนตัว
    dashRoom: 160, // dash ไป 120 พิกเซล จุดหมายใกล้กว่านี้ไม่ dash จะได้ไม่เลยจุด
    dashResumeMs: 250, // dash แล้วสั่งเดินไปจุดเดิมต่อ
    leavingMs: 10000, // กดออกแล้วถือว่ากำลังออกนานเท่านี้ ช่วงนี้ไม่เปิด Auto
    backToTownMs: 5000, // ออกจากห้องกลับมา Neon แล้วรอก่อนกด Space เริ่มรอบใหม่
    enterRetryMs: 5000, // หัวหน้ากดปุ่มพาเข้าซ้ำห่างกันเท่าไร
    selfReviveRetryMs: 3000, // พระ: กดเกิดจุดเดิมแล้วยังไม่ฟื้น กดซ้ำห่างกันเท่าไร
    reviveDelayMs: 2500, // รอก่อนชุบเพื่อน ให้เวลาพระลุกเอง จะได้ไม่เสียสิทธิ์
    reviveTurnMs: 3000, // คนถัดไปรอกี่ ms ก่อนชุบ กันทุกคนใช้สิทธิ์กับคนเดียวกัน
    reviveTryMs: 8000, // ให้เวลาเดินไปชุบ
    afterBossMs: 3000, // บอสตายแล้วรอก่อนเดินไปกล่อง
    walkRetryMs: 2500, // ไม่ขยับนานเท่านี้ ให้คลิกมินิแมพใหม่ (ในเมือง)
    tapMs: 1500, // ในดัน: แตะพื้นนำทางซ้ำห่างกันไม่เกินเท่านี้
    tapStuckMs: 1000, // ในดัน: แตะแล้วไม่ขยับนานเท่านี้ ให้ลองทิศอื่น
    openHoldMs: 2500, // กดเปิดหีบแล้วหยุดนิ่งรอเกมตอบ
    chestReach: 60, // ระยะห่างจากกล่อง (พิกเซลในแมพ) ที่จะกด Space
    rewardWaitMs: 8000, // กล่องเปิดแล้วนานเท่านี้ยังไม่มีหน้าต่างรับของ ให้เตือน (ไม่ออกจากห้องเอง)
    noChestWarnMs: 60000, // เกมบอกว่าเคลียร์แล้วนานเท่านี้ยังไม่มีหีบ ให้เตือน (ไม่ออกจากห้องเอง)
    claimDelayMs: 3000, // หน้าต่างรับของขึ้นแล้วรอก่อนกดรับทั้งหมด
    claimConfirmMs: 3000, // กดรับแล้วหน้าต่างต้องปิดและไม่เด้งกลับมานานเท่านี้ จึงนับว่ารับสำเร็จ
    claimSlowMs: 10000, // กดรับแล้วเด้งกลับหลายครั้ง (กระเป๋าเต็ม) เว้นระยะกดใหม่
    allDeadLeaveMs: 20000, // ตายหมดทั้งตี้ ไม่มีใครชุบได้
    allDeadReviveMs: 2000, // ตายครบทุกคนแล้วรอเท่านี้ ทุกตัวจะได้กดเกิดพร้อมกัน
    wipeLimit: 10, // toggle ออกเมื่อตายหมดตี้: ค่าเริ่มต้นของช่องจำนวนครั้งในแผง
    npcRange: 380, // เกมให้เข้าดันได้เมื่ออยู่ห่างจุดประจำของดร.เวกาไม่เกิน 420 ไม่ว่าตัวเวกาเดินไปทางไหน
    npcNear: 120, // เดินเข้าไปใกล้เท่านี้ก่อน เวกาจะหยุดเดิน
    npcTries: 4, // อยู่ในระยะแล้วแต่เข้าใกล้กว่านี้ไม่ได้ คลิกเดินครบเท่านี้ให้เริ่มเลย
  };
  const LAB = 'clonelab';
  const TOWN = 'neon';
  const NPC = { x: 1536, y: 1600 }; // ดร.เวกา
  const MAP_WIDTH = { [LAB]: 6144, [TOWN]: 3072 };
  const ZOOMS = [1, 1.5, 2, 3, 4];

  // ---- อ่านข้อมูลจาก WebSocket ----
  let self = {};
  let socket = null;
  const opened = new WeakMap(); // ลำดับที่เกมเปิด socket
  let openCount = 0;
  let heardAt = 0; // เวลาที่ได้ข้อความล่าสุดจากเกม ใช้ดูว่ายังต่อกับเซิร์ฟเวอร์อยู่
  const partyAt = new Map(); // ตำแหน่งของคนในปาร์ตี้
  // ทางที่คนในปาร์ตี้เดินผ่านมาแล้วในชั้นนี้ เดินได้แน่นอน ใช้หาทางอ้อมกำแพง (ช่องละ 64 พิกเซล)
  const trail = { floor: 0, links: new Map(), last: new Map() };
  const track = (id, x, y) => {
    const floor = self.depths ? self.depths.floor || 1 : 0;
    if (trail.floor !== floor) { trail.floor = floor; trail.links.clear(); trail.last.clear(); }
    if (!floor || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const cell = [Math.floor(x / 64), Math.floor(y / 64)];
    const key = cell.join();
    const from = trail.last.get(id);
    trail.last.set(id, key);
    if (!trail.links.has(key)) trail.links.set(key, new Set());
    if (!from || from === key) return;
    const [fx, fy] = from.split(',').map(Number);
    if (Math.max(Math.abs(fx - cell[0]), Math.abs(fy - cell[1])) > 4) return; // กระโดดไกล คือวาร์ป ไม่ใช่ทางเดิน
    trail.links.get(from)?.add(key); trail.links.get(key).add(from);
  };
  const wipes = { count: 0, down: false }; // ตายหมดทั้งตี้กี่ครั้งในรอบนี้
  // นับจากข้อความของเกมโดยตรง บางตัวกดเกิดทันที ถ้ารอเช็คเป็นรอบอาจไม่ทันเห็นว่าตายครบ
  const countWipe = () => {
    const inside = (self.depths?.members || []).filter((m) => m.here);
    if (!inside.length) return;
    const down = inside.every((m) => m.dead || m.hp === 0);
    if (down && !wipes.down) wipes.count += 1;
    wipes.down = down;
  };
  // มอนที่อยู่รอบตัว จากข้อความของเกม ใช้ดูว่ามีตัวที่อยากตีก่อนในจอไหม จะได้ไม่กดเปลี่ยนเป้าเปล่าๆ
  const JOBS = [
    ['swordman', 'Swordsman'], ['mage', 'Mage'], ['archer', 'Archer'], ['acolyte', 'Cleric'], ['merchant', 'Merchant'], ['thief', 'Thief'],
    ['nekobaku', 'Nekobaku'], ['templar', 'Templar'], ['kensei', 'Kensei'], ['ironfist', 'Iron Fist'], ['harvestknight', 'HarvestKnight'],
    ['mamushi', 'Mamushi'], ['sinister', 'Sinister'], ['necromancer', 'Necromancer'], ['king', 'The King'],
  ];
  const BASE_JOBS = 6; // ที่เหลือคืออาชีพขั้นสูง
  const jobName = (job) => JOBS.find(([id]) => id === job)?.[1] || job;
  const mobJobs = new Map(); // เลขมอน -> อาชีพของโคลน
  const mobsAt = new Map(); // เลขมอน -> { x, y, hp, alive }
  let mobArea = '';
  const readMobs = (msg) => {
    if (msg.v !== undefined) mobsAt.clear();
    if (self.area !== mobArea) { mobArea = self.area; mobJobs.clear(); mobsAt.clear(); }
    for (const mob of Array.isArray(msg.mobInfo) ? msg.mobInfo : []) {
      const job = /^clone-([a-z]+)/.exec(mob?.key || '')?.[1];
      if (job) mobJobs.set(mob.id, job); else mobJobs.delete(mob?.id);
    }
    for (const id of Array.isArray(msg.mg) ? msg.mg : []) mobsAt.delete(id);
    for (const row of Array.isArray(msg.mobs) ? msg.mobs : []) {
      if (!Array.isArray(row)) continue;
      const [id, x, y, hp, alive, , to] = row;
      // กำลังเดินอยู่ เกมบอกจุดปลายทางมาครั้งเดียว
      mobsAt.set(id, { x: Array.isArray(to) ? to[0] : x, y: Array.isArray(to) ? to[1] : y, hp, alive: !!alive });
    }
  };
  // ตำแหน่งล่าสุดของตัวเองที่เซิร์ฟเวอร์บอก ใช้ดูว่ากำลังเดินไปทางไหน
  const steps = [];
  // คำสั่งเดินล่าสุดที่เกมส่งออกไป และเวลาที่ dash ล่าสุด (รวมที่ผู้ใช้กดเอง)
  const sent = { ws: null, type: '', move: null, serial: 0, dashAt: 0 };
  const onSend = (ws, data) => {
    if (typeof data !== 'string' || !/"type":"(move|stop|attack|attackPlayer|pickup|travel|dash)"/.test(data)) return;
    let msg;
    try { msg = JSON.parse(data); } catch { return; }
    if (msg.type === 'dash') { sent.dashAt = Date.now(); return; }
    sent.ws = ws; sent.type = msg.type; sent.serial += 1;
    sent.move = msg.type === 'move' && Number.isFinite(msg.x) && Number.isFinite(msg.y) ? msg : null;
  };
  // หัวตี้คือใคร และผู้เล่นที่เห็นอยู่ตอนนี้อยู่ตรงไหน (ข้อมูลปาร์ตี้อาจมาช้ากว่าตอนที่เห็นตัวกัน จึงใช้อันที่ใหม่กว่า)
  let partyLead = '';
  const playerIds = new Map(); // เกมส่งเลขย่อแทน id หลังจากบอกครั้งแรก
  const playersAt = new Map();
  const readPlayers = (msg) => {
    if (msg.v !== undefined) { playerIds.clear(); playersAt.clear(); }
    if (msg.party === null || msg.partyRows?.reset) partyLead = '';
    if (msg.party) partyLead = msg.party.leader || '';
    if (msg.partyRows?.top?.leader !== undefined) partyLead = msg.partyRows.top.leader;
    for (const row of Array.isArray(msg.players) ? msg.players : []) {
      if (!row || typeof row !== 'object') continue;
      if (row.n !== undefined && row.id !== undefined) playerIds.set(row.n, row.id);
      const id = row.id ?? playerIds.get(row.n);
      if (id && Number.isFinite(row.x) && Number.isFinite(row.y)) playersAt.set(id, { t: Date.now(), x: row.x, y: row.y, to: Array.isArray(row.to) ? row.to : null });
    }
  };
  const memberAt = (id) => {
    const party = partyAt.get(id);
    const seen = playersAt.get(id);
    if (!seen || (party?.t ?? 0) > seen.t) return Number.isFinite(party?.x) && Number.isFinite(party?.y) ? party : null;
    if (!seen.to) return seen;
    // กำลังเดินอยู่ เกมบอกปลายทางและความเร็วมาครั้งเดียว คิดตำแหน่งตอนนี้เอง
    const [x, y, speed] = seen.to;
    const far = Math.hypot(x - seen.x, y - seen.y);
    const part = far ? Math.min(1, (speed || 0) * (Date.now() - seen.t) / 1000 / far) : 1;
    return { x: seen.x + (x - seen.x) * part, y: seen.y + (y - seen.y) * part };
  };
  const onMessage = (ws, data) => {
    if (ws === socket) heardAt = Date.now();
    else if ((opened.get(ws) ?? 0) < (opened.get(socket) ?? 0)) return; // socket เก่า
    if (typeof data !== 'string' || !/"(self|unset|cdRows|party|partyRows|players|mobs|mobInfo|mg)"/.test(data)) return;
    let msg;
    try { msg = JSON.parse(data); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    readPlayers(msg);
    if (msg.partyRows?.reset) partyAt.clear();
    for (const m of [...(msg.party?.members || []), ...(msg.partyRows?.members || [])]) {
      if (m?.id) partyAt.set(m.id, { ...partyAt.get(m.id), ...(Number.isFinite(m.x) && { x: m.x }), ...(Number.isFinite(m.y) && { y: m.y }), ...((Number.isFinite(m.x) || Number.isFinite(m.y)) && { t: Date.now() }) });
      const at = m?.id && partyAt.get(m.id);
      if (at) track(m.id, at.x, at.y);
    }
    const hasSelf = msg.self && typeof msg.self === 'object' && !Array.isArray(msg.self);
    if (!hasSelf && !Array.isArray(msg.unset) && !msg.mobs && !msg.mobInfo && !msg.mg) return;
    // ย้ายแมพ เกมจะเปิด socket ใหม่และส่งข้อมูลเต็ม (มี id) มาอีกครั้ง ข้อความที่ค้างมาจาก socket เก่าต้องทิ้งเหมือนที่เกมทำ
    // ไม่อย่างนั้นข้อมูลตัวละครจะหายทั้งชุด แล้วบอทหยุดนิ่งจนกว่าจะรีเฟรช
    if (ws !== socket) { if (!hasSelf || msg.self.id === undefined) return; socket = ws; self = {}; steps.length = 0; setTimeout(tick, 0); } // เช็คทันที ถ้าถูกพาออกจากแล็บจะได้ปิด Auto ก่อนไปตีมอน
    if (hasSelf) Object.assign(self, msg.self);
    if (hasSelf && (msg.self.x !== undefined || msg.self.y !== undefined) && Number.isFinite(self.x) && Number.isFinite(self.y)) {
      steps.push({ t: Date.now(), x: self.x, y: self.y });
      if (steps.length > 60) steps.shift();
    }
    for (const key of msg.unset || []) delete self[key];
    readMobs(msg);
    if (msg.self?.depths) countWipe();
  };
  const NativeWebSocket = window.WebSocket;
  window.WebSocket = new Proxy(NativeWebSocket, {
    construct(target, args, newTarget) {
      const ws = Reflect.construct(target, args, newTarget);
      opened.set(ws, openCount += 1);
      try { ws.addEventListener('message', (event) => onMessage(ws, event.data)); } catch {}
      const send = ws.send;
      ws.send = function (data) { try { onSend(ws, data); } catch {} return send.call(ws, data); };
      return ws;
    },
  });

  // ---- ตัวช่วย ----
  const $ = (selector) => document.querySelector(selector);
  const shown = (el) => {
    if (!el || !el.isConnected) return false;
    for (let node = el; node instanceof Element; node = node.parentElement) {
      if (node.hidden || getComputedStyle(node).display === 'none') return false;
    }
    return true;
  };
  const ready = (el) => shown(el) && !el.disabled;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const last = {};
  const due = (name, ms) => {
    const now = Date.now();
    if (now - (last[name] ?? -Infinity) < ms) return false;
    last[name] = now;
    return true;
  };
  const press = (action, fallback, holdMs = 60) => {
    let code = fallback;
    try { code = JSON.parse(localStorage.getItem('pixelrpg.keybinds.v1'))?.key?.[action] || fallback; } catch {}
    const key = code === 'Space' ? ' ' : /^Control/.test(code) ? 'Control' : code.replace(/^Key/, '').toLowerCase();
    const fire = (type) => document.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
    fire('keydown');
    setTimeout(() => fire('keyup'), holdMs);
  };
  const area = () => {
    const name = ($('.minimap-name')?.textContent || '').toLowerCase();
    if (name.includes('clone laboratory')) return LAB;
    if (name.includes('neon sprawl')) return TOWN;
    return name ? 'other' : self.area || '';
  };
  const position = () => {
    // มินิแมพบอกพิกัดเป็นช่อง ช่องละ 32 พิกเซล และอัปเดตตลอด ส่วน packet อาจไม่ส่ง x,y ของตัวเองทุกครั้ง
    const m = ($('.minimap-coords')?.textContent || '').match(/(-?\d+)\s*,\s*(-?\d+)/);
    if (m) return { x: (Number(m[1]) + 0.5) * 32, y: (Number(m[2]) + 0.5) * 32 };
    return Number.isFinite(self.x) && Number.isFinite(self.y) ? { x: self.x, y: self.y } : null;
  };

  const autoButton = () => document.getElementById('bot-run') || document.getElementById('auto-play');
  const isAuto = () => autoButton()?.getAttribute('aria-pressed') === 'true';
  const setAuto = (on) => {
    const button = autoButton();
    if (!button || button.disabled || isAuto() === on) return;
    // ล็อกบอทอยู่ เกมไม่ยอมให้ปิด Auto ปลดชั่วครู่แล้วล็อกคืน
    const locked = !on && isLocked();
    if (locked) flipLock();
    button.click();
    if (locked && !isLocked()) flipLock();
  };

  // คลิกมินิแมพ เกมจะหาทางเดินอ้อมกำแพงให้เอง
  const clickMinimap = (map, target) => {
    const canvas = document.getElementById('minimap');
    const box = canvas?.closest('section.minimap');
    if (!canvas) return false;
    if (box?.classList.contains('collapsed')) { document.getElementById('minimap-toggle')?.click(); return false; }
    const rect = canvas.getBoundingClientRect();
    const me = position();
    if (!(rect.width > 0) || !(rect.height > 0) || !me) return false;
    let zoom = 1;
    try {
      const pair = (localStorage.getItem('pixelrpg.minimap-zoom') || '0,0').split(',').map(Number);
      zoom = ZOOMS[pair[box?.classList.contains('expanded') ? 1 : 0]] || 1;
    } catch {}
    const scale = 256 / MAP_WIDTH[map]; // ทั้งสองแมพเป็นสี่เหลี่ยมจัตุรัส
    const view = 256 / zoom;
    const clamp = (value, max) => Math.max(0, Math.min(max, value));
    const left = clamp(me.x * scale - view / 2, 256 - view);
    const top = clamp(me.y * scale - view / 2, 256 - view);
    // เป้าหมายอยู่นอกมินิแมพที่ซูมไว้ ให้เดินไปขอบก่อน แล้วรอบหน้าคลิกใหม่
    const fx = Math.max(0.03, Math.min(0.97, (target.x * scale - left) / view));
    const fy = Math.max(0.03, Math.min(0.97, (target.y * scale - top) / view));
    canvas.dispatchEvent(new MouseEvent('click', {
      bubbles: true, cancelable: true, view: window,
      clientX: rect.left + fx * rect.width, clientY: rect.top + fy * rect.height,
    }));
    return true;
  };

  // แตะพื้นในจอเกมขณะ Auto เปิดอยู่: ตัวละครเดินไปจุดนั้นโดยบอทไม่หยุด แล้วบอทตีต่อเอง
  // (มินิแมพใช้ในดันไม่ได้ เพราะเกมปิด Auto ทุกครั้งที่คลิก)
  const gameCanvas = () => document.querySelector('#game canvas');
  // กี่พิกเซลบนจอต่อ 1 พิกเซลในแมพ คิดแบบเดียวกับกล้องของเกม
  const cameraScale = () => {
    const ratio = window.devicePixelRatio || 1;
    const short = Math.min(innerWidth, innerHeight) * ratio;
    let normal = Math.max(1, Math.floor(short / 320));
    if (Math.abs(short / (normal + 1) - 320) < Math.abs(short / normal - 320)) normal += 1;
    let view = NaN;
    try { view = Number(localStorage.getItem('pixelrpg.view-height')) || NaN; } catch {}
    let level = normal;
    if (view > 0) {
      for (let n = 1; n <= normal + 1; n += 1) {
        if (n > normal && short / n < 200) break;
        if (Math.abs(short / n - view) < Math.abs(short / level - view)) level = n;
      }
    }
    return level / ratio;
  };
  const lockButton = () => document.getElementById('auto-lock');
  const isLocked = () => !!lockButton()?.classList.contains('locked');
  const flipLock = () => {
    const button = lockButton();
    const before = isLocked();
    button.click();
    if (isLocked() !== before) return;
    for (const type of ['pointerdown', 'pointerup']) button.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, isPrimary: true }));
  };
  const tapGround = (dx, dy) => {
    const canvas = gameCanvas();
    const rect = canvas.getBoundingClientRect();
    const scale = cameraScale();
    const at = {
      bubbles: true, cancelable: true, view: window, button: 0, pointerType: 'mouse', isPrimary: true,
      clientX: rect.left + rect.width / 2 + dx * scale, clientY: rect.top + rect.height / 2 + dy * scale,
    };
    // ล็อกบอทอยู่ เกมไม่รับการแตะพื้น ปลดชั่วครู่แล้วล็อกคืนทันที
    const locked = isLocked();
    if (locked) flipLock();
    canvas.dispatchEvent(new PointerEvent('mousedown', { ...at, buttons: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', at));
    canvas.dispatchEvent(new PointerEvent('mouseup', at));
    if (locked && !isLocked()) flipLock();
  };
  // จุดที่ห้ามแตะ: โดนตัวเพื่อนหรือหีบ เกมจะนับว่าเลือกคนหรือเปิดหีบแทนการเดิน
  const onSomething = (x, y) => {
    for (const [id, at] of partyAt) if (id !== self.id && Math.abs(x - at.x) < 50 && y > at.y - 110 && y < at.y + 40) return true;
    return (self.depths?.chests || []).some((c) => Math.abs(x - c.x) <= 56 && y >= c.y - 104 && y <= c.y + 40);
  };
  // หาทางตามรอยเท้าของปาร์ตี้ คืนลำดับจุดจากตัวเราไปถึงเป้าหมาย
  const trailTo = (me, target) => {
    const center = (key) => { const [x, y] = key.split(',').map(Number); return { x: x * 64 + 32, y: y * 64 + 32 }; };
    const from = new Map();
    const queue = [...trail.links.keys()].filter((key) => dist(center(key), me) < 110);
    for (const key of queue) from.set(key, null);
    for (let i = 0; i < queue.length; i += 1) {
      const key = queue[i];
      if (dist(center(key), target) < 160) {
        const path = [];
        for (let k = key; k; k = from.get(k)) path.unshift(center(k));
        return path;
      }
      const [x, y] = key.split(',').map(Number);
      const near = [];
      for (let ax = -1; ax <= 1; ax += 1) for (let ay = -1; ay <= 1; ay += 1) near.push(`${x + ax},${y + ay}`);
      for (const next of [...trail.links.get(key), ...near]) if (trail.links.has(next) && !from.has(next)) { from.set(next, key); queue.push(next); }
    }
    return null;
  };
  const TURNS = [0, 40, -40, 80, -80, 125, -125];
  const tapWalk = (target, name) => {
    const now = Date.now();
    const me = position();
    if (!me || !gameCanvas()) return;
    const key = `tap:${name}`; // เป้าหมายขยับได้เล็กน้อยตามฝั่งที่เรายืน จึงจำด้วยชื่อ
    if (walk?.key !== key) walk = { key, at: 0, movedAt: now, x: me.x, y: me.y, best: Infinity, tries: 0, goal: null, trail: false };
    if (me.x !== walk.x || me.y !== walk.y) { walk.x = me.x; walk.y = me.y; walk.movedAt = now; }
    const away = dist(me, target);
    if (away < walk.best - 48) { walk.best = away; if (!walk.trail) walk.tries = 0; }
    const stuck = now - Math.max(walk.movedAt, walk.at) >= CFG.tapStuckMs;
    if (walk.goal && !stuck && now - walk.at < CFG.tapMs && dist(me, walk.goal) > 64) return;
    if (stuck && walk.goal) walk.tries += 1;
    else if (walk.tries) walk.tries = Math.max(0, walk.tries - 2); // เลี้ยวหลบมาแล้ว ค่อยๆ หันกลับไปหาเป้าหมาย
    if ($('#mm-btn-mount')?.classList.contains('active')) press('sit', 'KeyR'); // นั่งอยู่ เกมไม่ยอมให้เดิน
    // แตะได้เฉพาะพื้นที่เห็นในจอ
    const rect = gameCanvas().getBoundingClientRect();
    const scale = cameraScale();
    const halfX = rect.width / scale / 2 * 0.8;
    const halfY = rect.height / scale / 2 * 0.8;
    const inView = (point) => Math.abs(point.x - me.x) <= halfX && Math.abs(point.y - me.y) <= halfY;
    // เดินตรงไปแล้วติดกำแพง ให้ตามรอยเท้าของปาร์ตี้แทน
    let next = target;
    if (walk.tries || walk.trail) {
      const path = trailTo(me, target);
      if (path && !walk.trail) walk.tries = 0;
      walk.trail = !!path;
      const seen = (path || []).findIndex((point) => !inView(point));
      if (seen > 0) next = path[seen - 1]; // เดินทีละช่วงเท่าที่เห็นในจอ
      else if (path) next = dist(me, path.at(-1)) > 64 ? path.at(-1) : target;
    }
    const dx = next.x - me.x;
    const dy = next.y - me.y;
    const fit = Math.min(1, halfX / Math.abs(dx || 1), halfY / Math.abs(dy || 1));
    const before = isAuto();
    for (let i = 0; i < TURNS.length; i += 1) {
      const turn = TURNS[(walk.tries + i) % TURNS.length] * Math.PI / 180;
      let x = (dx * Math.cos(turn) - dy * Math.sin(turn)) * fit;
      let y = (dx * Math.sin(turn) + dy * Math.cos(turn)) * fit;
      const cut = Math.min(1, halfX / Math.abs(x || 1), halfY / Math.abs(y || 1));
      x *= cut; y *= cut;
      if (onSomething(me.x + x, me.y + y)) continue;
      tapGround(x, y);
      walk.at = now; walk.goal = { x: me.x + x, y: me.y + y };
      if (isAuto() === before) return;
      // แตะโดนของที่ไม่ใช่พื้น เกมปิด Auto รอบหน้าลองทิศอื่น ส่วน Auto ให้ toggle เช็ค Auto เปิดคืน
      walk.tries += 1;
      return;
    }
  };

  let walk = null;
  const OFFSETS = [[0, 0], [0, 48], [-48, 0], [48, 0], [0, -48]];
  const walkTo = (map, target, name) => {
    // ไปหีบใช้มินิแมพ เกมหาทางให้ทั้งเส้น ส่วนการแตะพื้นไปได้แค่จุดที่เห็นในจอ จึงหลงในมุมที่ทางออกอยู่คนละทิศกับหีบ
    if (map === LAB && name !== 'chest') { tapWalk(target, name); return; }
    const now = Date.now();
    const me = position();
    if (!me) return;
    const key = `${map}:${Math.round(target.x)}:${Math.round(target.y)}`;
    if (walk?.key !== key) walk = { key, at: 0, x: NaN, y: NaN, tries: 0 };
    if (me.x !== walk.x || me.y !== walk.y) {
      const first = walk.at === 0;
      walk.x = me.x; walk.y = me.y;
      if (!first) { walk.at = now; return; }
    }
    if (now - walk.at < CFG.walkRetryMs) return;
    if ($('#mm-btn-mount')?.classList.contains('active')) press('sit', 'KeyR'); // นั่งอยู่ เกมไม่ยอมให้เดิน
    const [dx, dy] = OFFSETS[walk.tries % OFFSETS.length]; // ติดอยู่ ลองจุดข้างๆ
    if (clickMinimap(map, { x: target.x + dx, y: target.y + dy })) { walk.at = now; walk.tries += 1; }
  };

  // ---- ค่าที่ผู้ใช้ตั้ง แยกตามตัวละคร ----
  const STORE = 'labLoop.v1';
  const readAll = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
  const SWITCHES = ['priest', 'wipeLeave', 'dash', 'follow'];
  const settings = () => {
    const saved = (self.id && readAll()[self.id]) || {};
    // role: 'leader' | 'member' | '' (ปิด) ค่าจากเวอร์ชันก่อนเก็บเป็น on + leader
    const role = saved.role ?? (saved.on ? (saved.leader ? 'leader' : 'member') : '');
    const opt = { role, wipeLimit: saved.wipeLimit ?? CFG.wipeLimit, followDist: saved.followDist ?? CFG.followDist };
    for (const name of SWITCHES) opt[name] = saved[name] === true;
    // ชั้นที่หัวหน้าพาเข้า ค่าเดิมก่อนเกมแยกดัน: เปิด "ลงแค่ชั้น 1" คือชั้น 1 ปิดไว้คือลงถึงชั้น 2
    opt.floor = saved.floor ?? (saved.role && saved.floorOne === false ? 2 : 1);
    opt.hunt = Array.isArray(saved.hunt) ? saved.hunt.filter((job) => JOBS.some(([id]) => id === job)) : [];
    opt.payRevive = !!role; // หัวหน้าและลูกทีม: ตายหมดตี้แล้วจ่าย Silver เกิดเองเสมอ
    // ยังไม่เคยตั้ง: เปิดไว้เมื่อใช้ toggle อื่นอยู่ ปิดทุกอย่างไว้ก็ไม่ไปยุ่งกับ Auto
    opt.checkAuto = saved.checkAuto ?? (!!role || SWITCHES.some((name) => !['dash', 'follow'].includes(name) && opt[name]));
    return opt;
  };
  const save = (patch) => {
    if (!self.id) return;
    const all = readAll();
    all[self.id] = { ...settings(), checkAuto: all[self.id]?.checkAuto, ...patch };
    try { localStorage.setItem(STORE, JSON.stringify(all)); } catch {}
  };

  // ---- ขั้นตอนในเมือง ----
  let lastPlace = '';
  let leftLabAt = 0;
  let atNpc = false;
  const townStep = (opt) => {
    run = newRun();
    // เชื่อหน้าต่างเกิดของเกมด้วย ถ้าไม่มีแล้วแปลว่าฟื้นแล้ว
    if (self.deadUntil && shown(document.getElementById('death-window'))) {
      // ออกจากห้องตอนล้มแล้วยังไม่ฟื้น กดกลับเมืองให้ รอบใหม่จะได้เริ่มได้
      const home = document.getElementById('revive-button');
      if (opt.wipeLeave && leftLabAt && Date.now() - leftLabAt < 60000 && home && !home.hidden && !home.disabled && due('home', 3000)) home.click();
      return 'ตายอยู่ใน Neon Sprawl กดเกิดก่อน';
    }
    if (isAuto()) setAuto(false); // กันเดินหนี NPC
    const yes = document.getElementById('lr-yes');
    if (ready(yes)) { if (due('ready', 1000)) yes.click(); return 'กดพร้อมแล้ว'; }
    if (shown(document.getElementById('lab-ready-window'))) return 'รอทุกคนกดพร้อม';
    const me = position();
    if (!me) return 'รอพิกัดตัวละคร';
    // ถึงตัวแล้วขยับนิดหน่อยไม่ต้องเดินใหม่ หลุดระยะเข้าดันเมื่อไรค่อยเดินกลับ
    const away = dist(me, NPC);
    if (away > CFG.npcRange) atNpc = false;
    if (!atNpc && (away <= CFG.npcNear || (away <= CFG.npcRange && walk?.tries >= CFG.npcTries))) { atNpc = true; walk = null; }
    if (!atNpc) { walkTo(TOWN, NPC); return 'เดินกลับไปหาดร.เวกา'; }
    if (opt.role !== 'leader') return 'รอหัวหน้าพาเข้า';
    const enter = document.getElementById('dungeon-enter');
    if (!shown(document.getElementById('dungeon-window'))) {
      const wait = CFG.backToTownMs - (Date.now() - leftLabAt);
      if (wait > 0) return `กลับมาแล้ว เริ่มรอบใหม่ใน ${Math.ceil(wait / 1000)} วิ`;
      // เปิดด้วยปุ่มเมนูของเกม ห้ามกด Space ในเมือง เพราะถ้าเกมไม่นับว่าคุยกับเวกา จะกลายเป็นไปตีมอนใกล้ๆ
      const menu = document.querySelector('[data-toggle="dungeon-window"]');
      if (!menu) return '⚠️ ไม่เจอปุ่มดันเจี้ยนของเกม เปิดหน้าต่างดันเจี้ยนเองก่อน';
      if (due('talk', 3000)) menu.click();
      return 'เปิดหน้าต่างดันเจี้ยน';
    }
    // ชั้น 1 กับชั้น 2 เป็นคนละดัน เลือกให้ตรงกับแผงก่อน ยังไม่ตรงห้ามกดเข้า
    const pressed = (el) => el.getAttribute('aria-pressed') === 'true';
    const kind = document.querySelector('#dungeon-window .dungeon-kind[data-kind="clonelab"]');
    if (kind && !pressed(kind)) { if (due('kind', 1000)) kind.click(); return 'เลือกห้องทดลองโคลนนิ่ง'; }
    const floor = document.querySelector(`#dungeon-window .dungeon-floor[data-floor="${opt.floor}"]`);
    if (!floor) return `⚠️ ไม่เจอปุ่มเลือกชั้น ${opt.floor} ในหน้าต่างดัน จึงไม่กดเข้า`;
    if (!pressed(floor)) { if (due('floor', 1000)) floor.click(); return `เลือกชั้น ${opt.floor}`; }
    const named = enter.textContent.match(/ชั้น\s*(\d)/)?.[1];
    if (named && Number(named) !== opt.floor) return `รอปุ่มเข้าเปลี่ยนเป็นชั้น ${opt.floor}`;
    // เกมบอกว่ายังอยู่ไกลเวกา ปุ่มจะเป็น "เดินไปหา" ไม่ใช่ปุ่มเข้า กดแล้วเกมพาเดินไปและเปิดหน้าต่างให้เอง
    if (enter.textContent.includes('🧭')) { if (ready(enter) && due('enter', CFG.enterRetryMs)) enter.click(); return 'ให้เกมพาเดินไปหาดร.เวกา'; }
    // มีกี่คนก็เข้าได้ เกมปิดปุ่มไว้เองจนกว่าทุกคนในตี้จะมาครบ
    // เข้าไม่ได้เพราะอะไร ใช้ข้อความของเกมเอง เช่น บัตรหมด หรือเพื่อนยังมาไม่ครบ
    if (!ready(enter)) {
      const note = document.getElementById('dungeon-note');
      const why = shown(note) ? note.textContent.trim() : '';
      return why ? `ยังเข้าไม่ได้: ${why}` : 'รอเพื่อนในตี้มาครบ';
    }
    if (due('enter', CFG.enterRetryMs)) enter.click();
    return `กดพาปาร์ตี้เข้าชั้น ${opt.floor} แล้ว`;
  };

  // ---- ขั้นตอนในดัน ----
  const newRun = () => ({ fought: false, ended: false, leavingAt: 0, phaseAt: 0, chestSeenAt: 0, openClickedAt: 0, openedAt: 0, claimedAt: 0, claims: 0, rewardSeenAt: 0, allDeadAt: 0, deadSeen: {}, reviving: null });
  let run = newRun();

  // ทั้งสองชั้นมีหีบใบเดียวในห้องสุดท้าย ทุกคนเปิดหีบของตัวเอง
  const bossChest = () => (self.depths?.chests || []).find((c) => c.tier === 'boss');
  // เคลียร์แล้วเกมอาจเปิดหีบให้เอง หน้าต่างรับของขึ้นโดยเราไม่ได้กดเปิด ก็นับเป็นของจากหีบ
  const isChestReward = () => !!(run.openClickedAt || bossChest()?.opened || self.depths?.phase === 'cleared');
  // จำการกดรับของ ไม่ว่า extension หรือคนเป็นคนกด นับเฉพาะของจากหีบท้ายห้อง
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element) || !event.target.closest('#chest-reward-claim')) return;
    if (area() !== LAB) return;
    if (!isChestReward()) return;
    run.claimedAt = Date.now(); run.claims += 1;
  }, true);

  // จบดันจริงหรือยัง ค่า phase ใช้ไม่ได้ เพราะอาจเป็น cleared ตั้งแต่เคลียร์ห้องแรก
  // หลักฐานที่ใช้: ห้องบอสเคลียร์แล้ว หรือหีบท้ายห้องเพิ่งโผล่มาหลังจากที่ยังไม่มี (เกมสร้างหีบเมื่อล้มบอสครบ)
  const bossRoom = () => (self.depths?.rooms || []).find((room) => room.kind === 'boss');
  const labEnded = () => {
    const chest = bossChest();
    return !!bossRoom()?.clear || !!(chest && !chest.locked && !chest.short && run.fought);
  };

  // บอกในแผงว่าบอทออกเพราะอะไร เผื่อออกผิดจังหวะจะได้รู้สาเหตุ
  let lastLeave = '';
  // ยังอยู่ในห้องก็กดซ้ำเรื่อยๆ
  const leave = (why) => {
    const rooms = self.depths?.rooms || [];
    lastLeave = `บอทออกล่าสุด ${new Date().toTimeString().slice(0, 5)}: ${why} · เคลียร์ ${rooms.filter((room) => room.clear).length}/${rooms.length} ห้อง`;
    const ask = document.getElementById('dungeon-leave-ask');
    if (shown(ask)) { if (due('leaveYes', 1500)) ask.querySelector('.pw-btn.blue')?.click(); return; }
    const door = [...document.querySelectorAll('.dbar-leave')].find(ready);
    if (door && due('leave', 3000)) door.click();
  };

  const reviveStep = (depths) => {
    const now = Date.now();
    const buttons = [...document.querySelectorAll('.dbar-member button[data-revive]')].filter(shown);
    const ids = new Set(buttons.map((b) => b.dataset.revive));
    for (const id of Object.keys(run.deadSeen)) if (!ids.has(id)) delete run.deadSeen[id];
    for (const id of ids) run.deadSeen[id] ??= now;
    if (run.reviving && (!ids.has(run.reviving.id) || now - run.reviving.at > CFG.reviveTryMs)) run.reviving = null;

    const alive = (depths?.members || []).filter((m) => !m.dead && m.revives !== 0 && (m.here || m.id === self.id)).map((m) => m.id).sort();
    // คิวชุบนับเฉพาะคนที่ยังมีสิทธิ์ (คนละ 1 ครั้งต่อรอบ)
    const turn = Math.max(0, alive.indexOf(self.id));
    const wait = CFG.reviveDelayMs + turn * CFG.reviveTurnMs;
    const target = run.reviving
      ? buttons.find((b) => b.dataset.revive === run.reviving.id)
      : buttons.find((b) => !b.disabled && now - run.deadSeen[b.dataset.revive] >= wait
        && now - (last[`revive:${b.dataset.revive}`] ?? -Infinity) > CFG.reviveTryMs * 2);
    if (!target || target.disabled) { run.reviving = null; return ''; }
    const id = target.dataset.revive;
    if (!run.reviving) { run.reviving = { id, at: now }; last[`revive:${id}`] = now; walk = null; }
    if (due('reviveClick', 2000)) target.click(); // เกมจำไว้ พอเข้าใกล้พอแล้วจะชุบให้เอง
    // Auto เปิดอยู่จะแย่งเดินไปหามอน จึงแตะพื้นพาเดินไปเอง
    const me = position();
    const there = partyAt.get(id);
    if (me && Number.isFinite(there?.x) && Number.isFinite(there?.y) && dist(me, there) > 80) walkTo(LAB, { x: there.x + (me.x < there.x ? -60 : 60), y: there.y }, id);
    return 'กำลังชุบเพื่อน';
  };

  // ทุกคนที่อยู่ในห้องเลือดหมดแล้ว
  const partyWiped = () => {
    if (!self.deadUntil) return false;
    if (self.depths?.members) return !self.depths.members.some((m) => m.id !== self.id && m.here && !m.dead && m.hp !== 0);
    return ![...document.querySelectorAll('#party-panel .party-member:not(.self):not(.away)')].some((row) => !row.classList.contains('dead'));
  };

  // กดเกิดจุดเดิม เสีย Silver ของตัวเองทุกครั้ง พระกดทุกครั้งที่ตาย คนอื่นกดเมื่อตายหมดทั้งตี้
  let selfRevives = 0;
  let wipedAt = 0;
  const selfReviveStep = (opt) => {
    // ตายครบแล้วจำไว้จนกว่าจะลุก ไม่งั้นพอมีคนลุกก่อน ตัวที่เหลือจะไม่กดตาม
    wipedAt = self.deadUntil && (wipedAt || partyWiped()) ? wipedAt || Date.now() : 0;
    const wiped = opt.payRevive && wipedAt && Date.now() - wipedAt >= CFG.allDeadReviveMs;
    if (self.deadUntil && !opt.priest && !wiped) return opt.payRevive && wipedAt ? 'ตายหมดทั้งตี้ รอกดเกิดพร้อมกัน' : '';
    const box = document.getElementById('death-window');
    const button = document.getElementById('revive-here-button');
    // หน้าต่างอาจถูกพับอยู่ จึงดูแค่ว่าเกมเปิดหน้าต่างและปุ่มไว้หรือไม่
    if (!shown(box) || !button || button.hidden || button.disabled) { if (!shown(box)) selfRevives = 0; return ''; }
    if (due('selfRevive', CFG.selfReviveRetryMs)) { selfRevives += 1; button.click(); }
    return selfRevives > 3 ? '⚠️ กดเกิดจุดเดิมแล้วไม่ฟื้น Silver อาจไม่พอ' : (opt.priest ? 'พระ: กดเกิดจุดเดิม' : 'ตายหมดทั้งตี้ กดเกิดด้วยเงินตัวเอง');
  };

  // toggle เช็ค Auto: ที่เดียวที่ extension กดปุ่ม Auto ในดัน ช่วงตีดับอยู่ก็เปิดคืน กดห่างกันอย่างน้อย 3 วินาที
  // บอสตายแล้วปิด Auto และไม่เปิดอีกจนกว่าจะเข้าแล็บรอบใหม่: เดินไปหีบ เปิดหีบ รับของ กดออก และอยู่ข้างนอก
  // เกมปิดเองเมื่อเปิดหน้าต่างหีบ กดเกิดจุดเดิม หรือแตะโดนของที่ไม่ใช่พื้น
  // ยกเว้นช่วงเปิดหีบที่เกมบังคับให้ยืนนิ่ง ถ้าเปิดตอนนั้นบอทอาจเดินแล้วหีบไม่เปิด
  const checkAuto = () => {
    // รีเฟรชหน้าตอนหีบโผล่แล้วจะไม่เคยเห็นช่วงตี จึงดูด้วยว่ากำลังเดินไปหีบหรือหีบเปิดแล้ว
    const chest = bossChest();
    const atChest = chest && !chest.locked && !chest.short && (chest.opened || run.openClickedAt || walk?.key.startsWith(`${LAB}:`));
    // ตอนกำลังย้ายแมพออก ข้อมูลดันหายไปก่อนที่ชื่อแมพบนจอจะเปลี่ยน ถ้าไม่จำว่าจบแล้วจะนึกว่ายังตีอยู่แล้วเปิด Auto ติดออกไป
    // จำเฉพาะรอบที่เห็นช่วงตีแล้ว และยกเลิกเมื่อเกมบอกว่าห้องบอสยังไม่เคลียร์ (ข้อมูลที่ค้างมาจากรอบก่อน)
    if (run.fought && (labEnded() || atChest)) run.ended = true;
    else if (bossRoom() && !bossRoom().clear && !chest) run.ended = false;
    const gone = self.area && self.area !== LAB;
    if (gone || run.ended || labEnded() || atChest || Date.now() - run.leavingAt < CFG.leavingMs) {
      if (isAuto()) setAuto(false);
      return;
    }
    if (followOn()) return; // ตามหัวตี้อยู่ ให้ส่วนนั้นเปิดปิด Auto เอง
    if (isAuto() || self.deadUntil || self.depths?.opening || Date.now() - (last.open ?? -Infinity) < CFG.openHoldMs) return;
    if (shown(document.getElementById('depths-chest'))) return;
    if (due('auto', CFG.autoCheckMs)) setAuto(true);
  };

  // กดยืนยันออก ไม่ว่า extension หรือคนเป็นคนกด ปิด Auto ก่อนออก จะได้ไม่ติดไปตีมอนข้างนอก
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element) || !event.target.closest('#dungeon-leave-ask .pw-btn.blue')) return;
    if (area() !== LAB || !settings().checkAuto) return;
    run.leavingAt = Date.now();
    if (isAuto()) setAuto(false);
  }, true);

  // ออกจากแล็บแล้วปิด Auto ไว้ตลอดจนกว่าจะเข้าแล็บรอบใหม่ อยากใช้ Auto ที่แมพอื่นให้ปิด toggle เช็ค Auto ก่อน
  let autoFromLab = false;
  const stopAutoOutside = (here, opt) => {
    if (here === LAB) { autoFromLab = true; return; }
    if (autoFromLab && here && opt.checkAuto && isAuto()) setAuto(false);
  };

  // ---- ตามหัวตี้แบบทิ้งระยะ ----
  // ไกลกว่าที่ตั้ง: เปิด Auto ให้เดินตามทาง ถึงระยะแล้ว: ปิด Auto ยืนรอ หัวตี้เข้ามาใกล้กว่านั้น: ถอยออกทางด้านที่เรายืนอยู่
  // ช่วงนี้ส่วนนี้คุม Auto คนเดียว ใช้จนบอสตายหรือหีบขึ้น แล้วปล่อยให้เดินไปเปิดหีบตามปกติ
  const newFollow = () => ({ active: false, goal: null, clickAt: 0, tries: 0, gaveUp: null, best: Infinity, lost: false, movedAt: 0, x: NaN, y: NaN, crumbs: [], text: '' });
  let follow = newFollow();
  const followOn = (opt = settings()) => opt.follow && opt.role === 'member' && area() === LAB && self.area === LAB
    && !run.ended && !labEnded() && !run.openClickedAt && !self.depths?.opening && Date.now() - run.leavingAt >= CFG.leavingMs;
  // จุดที่จะถอยไป: ทางที่เราเพิ่งเดินผ่านมา (เดินได้แน่นอน) ด้านเดียวกับที่ยืนอยู่ ไม่มีก็ถอยตรงออกจากหัวตี้
  const backOff = (me, lead, keep) => {
    const away = dist(me, lead) || 1;
    const side = away > 8 ? { x: (me.x - lead.x) / away, y: (me.y - lead.y) / away } : { x: -1, y: 0 };
    const goal = keep + 48;
    if (!follow.tries) {
      for (let i = follow.crumbs.length - 1; i >= 0; i -= 1) {
        const at = follow.crumbs[i];
        const far = dist(at, lead);
        if (far >= goal && far <= goal + 160 && (at.x - lead.x) * side.x + (at.y - lead.y) * side.y > 0) return at;
      }
    }
    const turn = TURNS[follow.tries % TURNS.length] * Math.PI / 180;
    return { x: lead.x + (side.x * Math.cos(turn) - side.y * Math.sin(turn)) * goal, y: lead.y + (side.x * Math.sin(turn) + side.y * Math.cos(turn)) * goal };
  };
  const followStep = () => {
    if (!self.id) return;
    const now = Date.now();
    const opt = settings();
    if (!followOn(opt)) {
      // เพิ่งจบดัน ปิด Auto ก่อนเดินไปหีบ แม้ไม่ได้เปิด toggle เช็ค Auto
      if (follow.active && area() === LAB && (run.ended || labEnded())) setAuto(false);
      if (follow.active || follow.text) { if (walk?.key === 'tap:follow') walk = null; follow = newFollow(); }
      return;
    }
    follow.active = true;
    const me = position();
    if (!me || self.deadUntil) { follow.goal = null; follow.text = ''; return; }
    if (me.x !== follow.x || me.y !== follow.y) { follow.x = me.x; follow.y = me.y; follow.movedAt = now; }
    const crumb = follow.crumbs.at(-1);
    if (!crumb || dist(crumb, me) >= 48) { follow.crumbs.push(me); if (follow.crumbs.length > 300) follow.crumbs.shift(); }
    if (run.reviving) { follow.goal = null; follow.text = 'ชุบเพื่อนก่อน'; return; }
    const wait = (text) => { setAuto(false); follow.goal = null; follow.lost = false; follow.best = Infinity; if (walk?.key === 'tap:follow') walk = null; follow.text = text; };
    if (!partyLead) { wait('⚠️ ยังไม่รู้ว่าใครเป็นหัวตี้ ยืนรอ'); return; }
    if (partyLead === self.id) { wait('⚠️ ตัวนี้เป็นหัวตี้เอง ตามใครไม่ได้'); return; }
    const member = (self.depths?.members || []).find((m) => m.id === partyLead);
    if (member && !member.here) { wait('หัวตี้ไม่อยู่ในห้อง ยืนรอ'); return; }
    if (member && (member.dead || member.hp === 0)) { wait('หัวตี้ตายอยู่ ยืนรอ'); return; }
    const lead = memberAt(partyLead);
    if (!lead) { wait('ยังไม่เห็นพิกัดหัวตี้ ยืนรอ'); return; }
    const keep = opt.followDist * 32;
    const away = dist(me, lead);
    const say = (text) => { follow.text = `${text} · ห่าง ${Math.round(away / 32)} (ตั้งไว้ ${opt.followDist})`; };
    if (away > keep + (isAuto() ? 24 : CFG.followGap * 32)) {
      follow.goal = null; follow.tries = 0; follow.gaveUp = null;
      if (!isAuto()) {
        if (due('followAuto', CFG.followAutoMs)) { setAuto(true); follow.movedAt = now; follow.best = away; }
        say('เปิด Auto เดินตาม');
        return;
      }
      follow.best = Math.min(follow.best, away);
      // Auto หยุดตีอยู่กับที่หรือพาไปคนละทาง พาเดินไปหาหัวตี้เองจนถึงระยะ
      if (now - follow.movedAt > CFG.followStuckMs || away > follow.best + CFG.followLostGap * 32) follow.lost = true;
      if (follow.lost) {
        const stop = keep / away;
        tapWalk({ x: lead.x + (me.x - lead.x) * stop, y: lead.y + (me.y - lead.y) * stop }, 'follow');
      }
      say('เดินตาม');
      return;
    }
    if (isAuto()) wait('');
    if (away >= keep - 32) { follow.goal = null; follow.tries = 0; follow.gaveUp = null; say('ถึงระยะแล้ว ยืนรอ'); return; }
    // หัวตี้ใกล้เกินไป ถอยออก ถอยไม่ได้แล้วก็ยืนรอจนหัวตี้ขยับ
    if (follow.gaveUp) {
      if (dist(follow.gaveUp, lead) < 64) { say('ใกล้เกินไปแต่ถอยไม่ได้ ยืนรอ'); return; }
      follow.gaveUp = null; follow.tries = 0; follow.goal = null;
    }
    say('หัวตี้ใกล้เกินไป ถอยออก');
    const still = now - Math.max(follow.movedAt, follow.clickAt) >= CFG.followStepMs;
    if (follow.goal && still) { follow.tries += 1; follow.goal = null; if (follow.tries >= TURNS.length) { follow.gaveUp = { x: lead.x, y: lead.y }; return; } }
    if (follow.goal && dist(follow.goal, lead) >= keep && dist(follow.goal, me) > 40) return;
    if (now - follow.clickAt < 600) return;
    if ($('#mm-btn-mount')?.classList.contains('active')) press('sit', 'KeyR'); // นั่งอยู่ เกมไม่ยอมให้เดิน
    const goal = backOff(me, lead, keep);
    if (clickMinimap(LAB, goal)) { follow.goal = goal; follow.clickAt = now; }
  };

  // ---- ลำดับตีมอน ----
  // Auto เลือกเป้าให้ก่อนหนึ่งตัว ถ้าในจอมีตัวที่ลำดับสูงกว่า ให้กดปุ่มเปลี่ยนเป้าของเกม (Ctrl) วนไปจนเจอ
  // เกมจะล็อกเป้าที่เลือกไว้จนล้มโดย Auto ไม่ดับ ตัวที่ตกลงใจแล้วจะตีจนล้มก่อน ค่อยเลือกตัวต่อไป
  const hunt = { settled: null, presses: 0, pressAt: 0, before: null, pausedUntil: 0, skip: new Map(), autoLost: 0, blindAt: 0, saw: false, text: '' };
  const targetNow = () => {
    const frame = document.getElementById('target-frame');
    if (!shown(frame)) return null; // ระหว่างห้องยังไม่มีเป้า
    const art = frame.querySelector('.tf-portrait')?.getAttribute('style') || '';
    const name = (frame.querySelector('.tf-name')?.textContent || '').trim();
    const job = /clone-([a-z]+)/.exec(art)?.[1] || JOBS.find(([, label]) => name === `${label} Clone`)?.[0] || '';
    const [hp, max] = (frame.querySelector('.tf-hp')?.textContent || '').split('/').map((part) => parseInt(part.replace(/[^0-9]/g, ''), 10));
    return { job, name, hp: hp || 0, max: max || 0 };
  };
  // เลือดลดลงไม่มากคือตัวเดิมที่กำลังโดนตี ยังไม่นับว่าเปลี่ยนเป้า
  const sameTarget = (a, b) => !!a && !!b && a.job === b.job && a.name === b.name && a.max === b.max && a.hp <= b.hp && a.hp > b.hp - b.max * 0.1;
  const mobsOnScreen = () => {
    const me = position();
    const rect = gameCanvas()?.getBoundingClientRect();
    if (!me || !rect) return [];
    const scale = cameraScale();
    const seen = [];
    for (const [id, mob] of mobsAt) {
      if (!mob.alive || !mobJobs.has(id)) continue;
      if (Math.abs(mob.x - me.x) <= rect.width / scale / 2 && Math.abs(mob.y - me.y) <= rect.height / scale / 2) seen.push({ id, job: mobJobs.get(id), ...mob });
    }
    return seen;
  };
  const huntStep = () => {
    const now = Date.now();
    if (!self.id) return;
    const list = settings().hunt;
    const idle = (text) => { hunt.settled = null; hunt.presses = 0; hunt.text = text; };
    if (!list.length) { hunt.text = ''; return; }
    if (area() !== LAB || (self.area && self.area !== LAB)) { hunt.autoLost = 0; hunt.skip.clear(); hunt.pausedUntil = 0; idle('ใช้ตอนตีในห้องแล็บ'); return; }
    if (followOn()) { idle('ตัวนี้เดินตามหัวตี้ ไม่เลือกมอน'); return; }
    if (hunt.autoLost >= 2) { idle('⚠️ กดเปลี่ยนเป้าแล้ว Auto ดับ รอบนี้จึงไม่เลือกเป้าให้ (ตั้งบอทเป็นบัฟอย่างเดียวอยู่หรือไม่)'); return; }
    if (run.ended || labEnded() || now - run.leavingAt < CFG.leavingMs || self.deadUntil) { idle(''); return; }
    if (!isAuto()) {
      // ส่วนนี้ไม่ยุ่งกับปุ่ม Auto เลย บอทโหมดบัฟอย่างเดียวเกมจะปิด Auto เองเมื่อเลือกเป้า จึงเลิกกดในรอบนี้
      if (hunt.pressAt && now - hunt.pressAt < 600) { hunt.pressAt = 0; hunt.autoLost += 1; }
      idle('รอ Auto เปิด');
      return;
    }
    if (run.reviving) { idle('ชุบเพื่อนก่อน'); return; } // ชุบมาก่อนทุกอย่าง
    if (now - hunt.pressAt < CFG.huntPressMs) return;
    const target = targetNow();
    // แถบเป้าหมายอาจเปลี่ยนช้ากว่าที่กด อ่านตอนนั้นจะได้ชื่อตัวเก่า รอให้เปลี่ยนก่อนค่อยตัดสินใจ
    if (hunt.presses && now - hunt.pressAt < CFG.huntSlowMs && sameTarget(target, hunt.before)) return;
    const rank = (job) => { const at = list.indexOf(job); return at < 0 ? list.length : at; };
    const seen = mobsOnScreen();
    const old = hunt.settled;
    if (old && (!target || target.job !== old.job || target.max !== old.max || target.hp > old.hp + old.max * 0.2)) {
      // เปลี่ยนเป้าทั้งที่ตัวที่เราเลือกยังไม่ล้ม แปลว่าบอทเดินไปไม่ถึง ข้ามตัวนั้นไปก่อน
      if (old.chosen && now - old.at > CFG.huntHoldMs && mobsAt.get(old.id)?.alive) hunt.skip.set(old.id, now + CFG.huntSkipMs);
      hunt.settled = null; hunt.presses = 0;
    }
    if (!target) {
      hunt.presses = 0;
      // มีมอนในจอแต่ไม่เห็นแถบเป้าหมายนาน ผู้ใช้อาจปิดแถบนี้ไว้ในตั้งค่าเกม
      hunt.blindAt = seen.length && !hunt.saw ? hunt.blindAt || now : 0;
      hunt.text = hunt.blindAt && now - hunt.blindAt > 10000 ? '⚠️ ไม่เห็นแถบเป้าหมาย เปิด "แสดงเลือดเป้าหมายที่กำลังตี (Focus)" ในตั้งค่าเกม' : 'รอเจอมอน';
      return;
    }
    hunt.saw = true;
    const label = `${target.job ? jobName(target.job) : target.name}${rank(target.job) < list.length ? ` (ลำดับ ${rank(target.job) + 1})` : ' (นอกรายการ)'}`;
    if (hunt.settled) { hunt.settled.hp = target.hp; hunt.text = `กำลังตี ${label}`; return; }
    const settle = () => {
      const same = seen.filter((mob) => mob.job === target.job).sort((a, b) => Math.abs(a.hp - target.hp) - Math.abs(b.hp - target.hp))[0];
      hunt.settled = { ...target, at: now, id: same?.id, chosen: hunt.presses > 0 };
      hunt.presses = 0;
      hunt.text = `กำลังตี ${label}`;
    };
    const best = Math.min(list.length, ...seen.filter((mob) => (hunt.skip.get(mob.id) ?? 0) <= now).map((mob) => rank(mob.job)));
    if (best >= rank(target.job) || now < hunt.pausedUntil) { settle(); return; }
    // เกมวนทีละตัวจากใกล้ไปไกล ให้วนได้ไม่เกินสองรอบของที่เห็น
    if (hunt.presses >= Math.min(40, seen.length * 2 + 2)) { hunt.pausedUntil = now + CFG.huntPauseMs; settle(); return; }
    hunt.presses += 1; hunt.pressAt = now; hunt.before = target;
    hunt.text = `หา ${jobName(list[best])} (ลำดับ ${best + 1})`;
    press('cycleTarget', 'ControlLeft', 30);
  };

  // ---- Auto Dash ----
  // เดินในห้องแล็บโดยไม่มีเป้าขึ้น ให้ dash ไปทางที่กำลังเดิน ส่งคำสั่งแบบเดียวกับที่ปุ่ม Dash ของเกมส่ง
  // ไม่กดปุ่ม Dash เพราะปุ่มนั้นล้างจุดหมายและทางเดินของบอท
  let targetAt = 0;
  const heading = () => {
    const now = Date.now();
    const recent = steps.filter((step) => now - step.t <= 900);
    const end = recent.at(-1);
    if (recent.length < 3 || now - end.t > 400) return null; // ยืนนิ่งอยู่ เกมไม่ส่งตำแหน่งใหม่
    const start = recent[0];
    const mid = recent[Math.floor(recent.length / 2)];
    const far = dist(start, end);
    if (far < 40 || far > 300) return null;
    const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
    const turn = Math.abs(angle(start, mid) - angle(mid, end));
    if (Math.min(turn, Math.PI * 2 - turn) > 0.35) return null; // กำลังเลี้ยว รอให้เดินตรงก่อน
    return { x: (end.x - start.x) / far, y: (end.y - start.y) / far };
  };
  const dashStep = () => {
    const now = Date.now();
    if (!self.id || area() !== LAB || self.area !== LAB || !settings().dash) { targetAt = now; return; }
    if (targetNow()) { targetAt = now; hunt.saw = true; return; }
    if (now - targetAt < CFG.dashClearMs || now - sent.dashAt < CFG.dashEveryMs) return;
    if (run.openClickedAt || bossChest()?.opened) return; // อยู่ที่หีบแล้ว ไม่ต้องไปไหนต่อ
    if (self.deadUntil || self.sitting || self.casting?.endsAt > now || self.depths?.opening || now - (last.open ?? -Infinity) < CFG.openHoldMs || now - run.leavingAt < CFG.leavingMs) return;
    if ((self.statuses || []).some?.((status) => status?.noDash && status.until > now)) return;
    // ผู้ใช้อาจปิดแถบเป้าหมายไว้ในตั้งค่าเกม มีมอนในจอแต่ไม่เคยเห็นแถบเลย จึงบอกไม่ได้ว่ากำลังตีอยู่ไหม
    if (!hunt.saw && mobsOnScreen().length) return;
    const ws = socket;
    if (!ws || ws !== sent.ws || ws.readyState !== NativeWebSocket.OPEN || !sent.move) return;
    if (dist(self, sent.move) < CFG.dashRoom) return;
    // ตามหัวตี้อยู่ dash เฉพาะตอนยังไกล จะได้ไม่พุ่งเข้าไปใกล้เกินที่ตั้ง
    if (followOn()) {
      const lead = memberAt(partyLead);
      if (!isAuto() || !lead || dist(self, lead) < settings().followDist * 32 + 200) return;
    }
    const way = heading();
    if (!way) return;
    const { move, serial } = sent;
    ws.send(JSON.stringify({ type: 'dash', x: way.x, y: way.y }));
    steps.length = 0;
    // เกมไม่รู้ว่าเรา dash จึงไม่ส่งคำสั่งเดินซ้ำให้ ถ้ายังไม่มีคำสั่งใหม่ ให้เดินไปจุดเดิมต่อ
    setTimeout(() => {
      if (sent.serial === serial && ws === socket && ws.readyState === NativeWebSocket.OPEN && !self.deadUntil) ws.send(JSON.stringify(move));
    }, CFG.dashResumeMs);
  };

  const labStep = (opt) => {
    const now = Date.now();
    const depths = self.depths;
    const claim = document.getElementById('chest-reward-claim');

    if (ready(claim)) {
      if (isChestReward()) {
        run.rewardSeenAt ||= now;
        const wait = CFG.claimDelayMs - (now - run.rewardSeenAt);
        if (wait > 0) return `หีบเปิดแล้ว กดรับใน ${Math.ceil(wait / 1000)} วิ`;
      }
      const stuck = run.claims >= 3; // กดแล้วหน้าต่างเด้งกลับมาเรื่อยๆ
      if (due('claim', stuck ? CFG.claimSlowMs : 1500)) claim.click();
      return stuck ? '⚠️ รับของไม่หมด กระเป๋าอาจเต็ม ทำที่ว่างก่อน (ยังไม่ออกจากห้อง)' : 'กดรับทั้งหมด';
    }
    // เพิ่งกดเปิดหีบ ข้อมูลอาจยังมาไม่ถึง ห้ามขยับหรือกดอะไรต่อ
    if (depths?.opening || now - (last.open ?? -Infinity) < CFG.openHoldMs) return 'กำลังเปิดหีบ ยืนนิ่ง';

    // ตายหมดตี้ครบจำนวน ออกเลยโดยไม่จ่ายเงินเกิด ยกเว้นบอสตายแล้วแต่ยังไม่ได้รับของจากหีบ
    if (opt.wipeLeave && wipes.count >= opt.wipeLimit) {
      const chest = bossChest();
      if (!chest || chest.locked || chest.spent || run.claimedAt) {
        leave(`ตายหมดตี้ครบ ${opt.wipeLimit} ครั้ง`);
        return `ตายหมดตี้ครบ ${opt.wipeLimit} ครั้ง ออกจากห้อง`;
      }
    }

    const rising = selfReviveStep(opt);
    // กดหลายครั้งแล้วไม่ฟื้น ให้ทำตามขั้นตอนของคนตายปกติต่อ (ยังกดซ้ำเรื่อยๆ)
    if (rising && selfRevives <= 3) return rising;

    if (self.deadUntil) {
      const accept = document.getElementById('revive-accept'); // พระชุบมา แต่ตั้งเกมให้ถามก่อน
      if (ready(accept)) { if (due('accept', 1500)) accept.click(); return 'เพื่อนชุบมา กดฟื้น'; }
      if (!depths || !partyWiped()) { run.allDeadAt = 0; return rising || 'ตายอยู่ รอเพื่อนชุบ'; }
      const chest = bossChest();
      if (chest && !chest.locked && !chest.spent && !run.claimedAt) return '⚠️ ตายอยู่ ยังไม่ได้รับของจากหีบ (ยังไม่ออกจากห้อง)';
      run.allDeadAt ||= now;
      if (now - run.allDeadAt < CFG.allDeadLeaveMs) return 'ไม่เหลือใครชุบแล้ว กำลังจะออก';
      leave('ไม่เหลือใครชุบแล้ว');
      return 'ไม่เหลือใครชุบแล้ว ออกจากห้อง';
    }
    run.allDeadAt = 0;

    // ชุบมาก่อนทุกอย่าง
    const reviving = reviveStep(depths);
    if (reviving) return reviving;

    const boss = bossChest();
    // ทั้งสองชั้นทำเหมือนกัน: เดินไปเปิดหีบ รับของ แล้วจึงออก ยังไม่เห็นหีบก็ยังไม่ออก
    const ended = labEnded();
    if (boss && !boss.locked && !boss.short) {
      if (boss.opened || (boss.spent && run.openClickedAt)) {
        run.openedAt ||= now;
        // ออกได้ทางเดียว: กดรับของหีบนี้แล้ว หน้าต่างปิดและไม่เด้งกลับ และเกมยังตอบอยู่หลังกด
        if (!run.claimedAt) {
          return now - run.openedAt < CFG.rewardWaitMs
            ? 'หีบเปิดแล้ว รอรับของ'
            : '⚠️ ยังยืนยันไม่ได้ว่ารับของแล้ว จึงไม่ออกเอง ถ้ารับแล้วให้กดออกเอง';
        }
        if (now - run.claimedAt < CFG.claimConfirmMs || heardAt <= run.claimedAt) return 'กดรับแล้ว กำลังยืนยัน';
        leave('รับของแล้ว');
        return 'รับของแล้ว ออกจากห้อง';
      }
      if (boss.spent) {
        if (!ended) return '⚠️ หีบครบโควตาแล้ว แต่ยังยืนยันไม่ได้ว่าจบดัน จึงไม่ออกเอง';
        leave('หีบครบโควตา');
        return 'หีบครบโควตาแล้ว ไม่มีของให้รับ ออกจากห้อง';
      }
      run.chestSeenAt ||= now;
      if (now - run.chestSeenAt >= CFG.afterBossMs) {
        const open = document.getElementById('depths-chest-open');
        if (ready(open)) { last.open = run.openClickedAt = now; run.claimedAt = 0; run.claims = 0; run.rewardSeenAt = 0; open.click(); return 'กดเปิดหีบ'; }
        const me = position();
        if (!me) return 'รอพิกัดตัวละคร';
        const away = dist(me, boss);
        if (away <= CFG.chestReach && due('space', 1500)) { press('action', 'Space'); return 'กด Space ที่หีบ'; }
        // กด Space แล้วยังไม่ขึ้นหน้าต่าง ก็ขยับเข้าใกล้ต่อ
        walkTo(LAB, { x: boss.x, y: boss.y + 44 }, 'chest'); // หน้าหีบ แตะโดนตัวหีบเกมจะไม่เดิน
        return `เดินไปหีบ (อีก ${Math.round(away / 32)} ช่อง)`;
      }
    }

    // เกมบอกว่าเคลียร์แล้วแต่ยังไม่มีหีบ ปกติคือเพิ่งเคลียร์ห้องหนึ่ง กำลังไปห้องต่อไป หรือหีบกำลังจะโผล่
    if (depths?.phase !== 'cleared' && !ended) run.phaseAt = 0;
    else run.phaseAt ||= now;
    if (run.phaseAt && now - run.phaseAt > CFG.noChestWarnMs) return '⚠️ ยังไม่เห็นหีบท้ายห้อง จึงไม่ออกเอง ถ้าจบแล้วให้กดออกเอง';
    return `กำลังตีชั้น ${depths?.floor === 2 ? 2 : 1}`;
  };

  // ---- แผงควบคุม ----
  let panel = null;
  const buildPanel = () => {
    const host = document.createElement('div');
    host.id = 'lab-loop-panel';
    const at = (() => { try { return JSON.parse(localStorage.getItem('labLoop.pos')); } catch { return null; } })();
    host.style.cssText = `position:fixed;z-index:2147483000;left:${at?.x ?? 12}px;top:${at?.y ?? 220}px`;
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      .box{font:13px/1.5 system-ui,sans-serif;color:#eef;background:#141b28ee;border:1px solid #3a4d68;border-radius:8px;padding:8px 10px;width:256px;user-select:none}
      .head{display:flex;align-items:center;font-weight:600;cursor:move;margin-bottom:4px}
      #fold{width:26px;height:22px;padding:0;font:inherit;line-height:1;color:#cfe0f5;background:#22304a;border:1px solid #3a4d68;border-radius:6px;cursor:pointer}
      #fold:hover{background:#2c3f60} #fold:focus-visible{outline:2px solid #8cf} label{display:flex;justify-content:space-between;align-items:center;padding:3px 0;cursor:pointer}
      input[type=checkbox]{width:34px;height:18px;appearance:none;background:#445;border-radius:9px;position:relative;cursor:pointer;margin:0}
      input[type=checkbox]::after{content:"";position:absolute;left:2px;top:2px;width:14px;height:14px;border-radius:50%;background:#fff;transition:left .12s}
      input[type=checkbox]:checked{background:#2a9d5c} input[type=checkbox]:checked::after{left:18px}
      input[type=checkbox]:focus-visible{outline:2px solid #8cf} input[type=number]{width:44px;background:#0c111b;color:#eef;border:1px solid #3a4d68;border-radius:4px}
      #wipeLimit,#followDist{width:36px}
      .grow{flex:1} .count{margin-right:8px;color:#ffd86b;font-variant-numeric:tabular-nums}
      .update{display:block;width:100%;margin-top:6px;padding:4px 6px;font:inherit;color:#cfe0f5;background:#22304a;border:1px solid #3a4d68;border-radius:6px;cursor:pointer}
      .update:hover{background:#2c3f60} .update:focus-visible{outline:2px solid #8cf} .update.fresh{background:#2a9d5c;color:#fff}
      .tabs{display:flex;margin:4px 0;border:1px solid #3a4d68;border-radius:6px;overflow:hidden}
      .tabs button{flex:1;padding:4px 0;font:inherit;color:#cfe0f5;background:#22304a;border:0;cursor:pointer}
      .tabs button+button{border-left:1px solid #3a4d68} .tabs button:hover{background:#2c3f60}
      .tabs button[aria-pressed=true]{background:#2a9d5c;color:#fff;font-weight:600} .tabs button:focus-visible{outline:2px solid #8cf;outline-offset:-2px}
      .hunt{margin:4px 0;padding:4px 0;border-top:1px solid #3a4d68;border-bottom:1px solid #3a4d68}
      .hunt ol{margin:2px 0;padding:0;list-style:none} .hunt li{display:flex;align-items:center;gap:4px;padding:1px 0}
      .hunt li b{width:18px;color:#ffd86b;font-variant-numeric:tabular-nums}
      .hunt li button{width:24px;height:22px;padding:0;font:inherit;line-height:1;color:#cfe0f5;background:#22304a;border:1px solid #3a4d68;border-radius:4px;cursor:pointer}
      .hunt li button:hover{background:#2c3f60} .hunt li button:disabled{opacity:.35;cursor:default}
      .hunt select{width:100%;margin-top:2px;padding:3px 4px;font:inherit;color:#eef;background:#0c111b;border:1px solid #3a4d68;border-radius:4px;cursor:pointer}
      .hunt li button:focus-visible,.hunt select:focus-visible{outline:2px solid #8cf}
      .hunt small{display:block;color:#9fb0c8;font-size:12px;line-height:1.4} .hunt small:empty{display:none}
      .note{color:#ffd86b;font-size:12px;line-height:1.4;padding:2px 0}
      .status{margin-top:4px;color:#9fd8ff;min-height:20px}
      .last{color:#9fb0c8;font-size:12px;line-height:1.4} .last:empty{display:none}
      /* ย่อแล้วเหลือหัวแผงกับบรรทัดสถานะ จะได้ยังเห็น ⚠️ */
      .small>:not(.head,.status){display:none!important}</style>
      <div class="box" id="box"><div class="head"><span class="grow">🧬 Lab Loop</span><button type="button" id="fold"></button></div>
      <label>👑 หัวหน้า<input type="checkbox" id="leader"></label>
      <label>ลูกทีม<input type="checkbox" id="member"></label>
      <div class="tabs" id="floors" role="group" aria-label="ชั้นที่หัวหน้าพาเข้า"><button type="button" data-floor="1">ชั้น 1</button><button type="button" data-floor="2">ชั้น 2</button></div>
      <div class="note" id="payNote">💰 ตายหมดตี้จะกดเกิดจุดเดิมเอง เสีย Silver ของตัวนี้</div>
      <label title="เปิด Auto เฉพาะตอนตีในห้องแล็บ บอสตายแล้วปิด Auto ไว้จนกว่าจะเข้าแล็บรอบใหม่ อยากใช้ Auto ที่แมพอื่นให้ปิด toggle นี้ก่อน">เช็ค Auto<input type="checkbox" id="checkAuto"></label>
      <label>พระ (เกิดจุดเดิม)<input type="checkbox" id="priest"></label>
      <label for="wipeLeave"><span class="grow">ตายหมดตี้ครบ <input type="number" id="wipeLimit" min="1" max="99" aria-label="ตายหมดตี้กี่ครั้งจึงออก"> ครั้ง ออก</span><b class="count" id="wipeCount" title="จำนวนครั้งที่ตายหมดตี้ในรอบนี้"></b><input type="checkbox" id="wipeLeave"></label>
      <label title="ในห้องแล็บ ตอนเดินและไม่มีเป้าหมายขึ้น จะ dash ไปทางที่กำลังเดินทุกครั้งที่คูลดาวน์หมด ส่งคำสั่งไปที่เกมโดยตรง">💨 Auto Dash<input type="checkbox" id="dash"></label>
      <label for="follow" id="followRow" title="ใช้ในห้องแล็บ สำหรับตัวที่ไม่ตีมอน ไกลกว่าที่ตั้งจะเปิด Auto เดินตาม ถึงระยะแล้วปิด Auto ยืนรอ หัวตี้เข้ามาใกล้กว่านั้นจะถอยออก หีบขึ้นแล้วเดินไปเปิดตามปกติ"><span class="grow">👣 ตามหัวตี้ ห่าง <input type="number" id="followDist" min="3" max="60" aria-label="ทิ้งระยะห่างจากหัวตี้กี่พิกัด"> พิกัด</span><input type="checkbox" id="follow"></label>
      <div class="last" id="followText"></div>
      <div class="hunt" title="ใช้ตอนตีในห้องแล็บขณะ Auto เปิด ไม่มีตัวในรายการอยู่ในจอก็ตีตามที่ Auto เลือก"><span>🎯 ลำดับตีมอน</span><ol id="huntList"></ol>
        <select id="huntAdd" aria-label="เพิ่มมอนที่จะตีก่อน"></select><small id="huntText"></small></div>
      <div class="status" id="status"></div>
      <div class="last" id="last"></div>
      <button type="button" class="update" id="update">🔄 อัปเดต</button></div>`;
    const get = (id) => root.getElementById(id);
    // ไม่ให้คลิกหรือพิมพ์ในแผงหลุดไปถึงตัวเกม
    for (const type of ['pointerdown', 'mousedown', 'click', 'keydown', 'keyup', 'wheel']) host.addEventListener(type, (e) => e.stopPropagation());
    // เปิดได้ทีละอัน เปิดอันหนึ่งอีกอันจะปิดเอง ปิดทั้งคู่คือหยุดทำงาน
    for (const role of ['leader', 'member']) {
      get(role).onchange = (e) => {
        save({ role: e.target.checked ? role : '' });
        walk = null;
        if (!e.target.checked) run = newRun();
        e.target.blur(); render();
      };
    }
    for (const name of ['checkAuto', ...SWITCHES]) get(name).onchange = (e) => { save({ [name]: e.target.checked }); e.target.blur(); render(); };
    for (const tab of root.querySelectorAll('#floors button')) tab.onclick = () => { save({ floor: Number(tab.dataset.floor) }); tab.blur(); render(); };
    get('huntAdd').onchange = (e) => {
      const list = settings().hunt;
      if (e.target.value && !list.includes(e.target.value)) save({ hunt: [...list, e.target.value] });
      hunt.settled = null; e.target.value = ''; e.target.blur(); render();
    };
    get('huntList').onclick = (e) => {
      const button = e.target.closest('button');
      if (!button) return;
      const list = settings().hunt;
      const at = list.indexOf(button.dataset.job);
      if (at < 0) return;
      const [job] = list.splice(at, 1);
      if (button.dataset.move) list.splice(at + Number(button.dataset.move), 0, job);
      save({ hunt: list }); hunt.settled = null; render();
    };
    get('wipeLimit').onchange = (e) => { save({ wipeLimit: Math.max(1, Math.min(99, Math.round(Number(e.target.value)) || CFG.wipeLimit)) }); e.target.blur(); render(); };
    get('followDist').onchange = (e) => { save({ followDist: Math.max(3, Math.min(60, Math.round(Number(e.target.value)) || CFG.followDist)) }); e.target.blur(); render(); };
    // bridge.js บอกเวอร์ชัน และบอกเมื่อ extension ถูกอัปเดตแล้วแต่หน้านี้ยังเป็นของเก่า
    let replaced = false;
    document.addEventListener('labloop:version', (e) => {
      const info = JSON.parse(e.detail);
      replaced = info.replaced;
      get('update').textContent = replaced ? 'อัปเดตแล้ว กดเพื่อรีเฟรชหน้านี้' : `🔄 อัปเดต · ใช้อยู่ v${info.version}`;
      get('update').classList.toggle('fresh', replaced);
    });
    get('update').onclick = (e) => {
      e.target.blur();
      if (replaced) location.reload();
      else document.dispatchEvent(new CustomEvent('labloop:open-update'));
    };
    document.dispatchEvent(new CustomEvent('labloop:hello'));
    // ย่อแผง ทุกอย่างยังทำงานต่อ จำไว้ให้หลังรีเฟรช
    const fold = (small) => {
      get('box').classList.toggle('small', small);
      get('fold').textContent = small ? '+' : '–';
      get('fold').title = small ? 'ขยาย' : 'ย่อ';
      get('fold').setAttribute('aria-label', get('fold').title);
      get('fold').setAttribute('aria-expanded', String(!small));
    };
    try { fold(localStorage.getItem('labLoop.small') === '1'); } catch { fold(false); }
    get('fold').onpointerdown = (e) => e.stopPropagation(); // ไม่ให้กลายเป็นการลากแผง
    get('fold').onclick = (e) => {
      const small = !get('box').classList.contains('small');
      fold(small);
      try { localStorage.setItem('labLoop.small', small ? '1' : '0'); } catch {}
      e.currentTarget.blur();
    };
    const head = root.querySelector('.head');
    head.onpointerdown = (e) => {
      const box = host.getBoundingClientRect();
      const dx = e.clientX - box.left; const dy = e.clientY - box.top;
      head.setPointerCapture(e.pointerId);
      head.onpointermove = (m) => {
        host.style.left = `${Math.max(0, Math.min(innerWidth - 60, m.clientX - dx))}px`;
        host.style.top = `${Math.max(0, Math.min(innerHeight - 30, m.clientY - dy))}px`;
      };
      head.onpointerup = () => {
        head.onpointermove = null; head.onpointerup = null;
        try { localStorage.setItem('labLoop.pos', JSON.stringify({ x: parseInt(host.style.left, 10), y: parseInt(host.style.top, 10) })); } catch {}
      };
    };
    document.body.append(host);
    return { host, get, root };
  };
  const render = (status) => {
    const opt = settings();
    const { get, root } = panel;
    for (const role of ['leader', 'member']) { get(role).checked = opt.role === role; get(role).disabled = !self.id; }
    for (const name of ['checkAuto', ...SWITCHES]) { get(name).checked = opt[name]; get(name).disabled = !self.id; }
    // วาดรายการใหม่เฉพาะตอนที่เปลี่ยน ไม่งั้นช่องเลือกที่เปิดค้างอยู่จะปิดเอง
    const drawn = `${self.id}|${opt.hunt.join()}`;
    if (get('huntList').dataset.drawn !== drawn) {
      get('huntList').dataset.drawn = drawn;
      const button = (job, text, title, move, off) => `<button type="button" data-job="${job}"${move ? ` data-move="${move}"` : ''} title="${title}" aria-label="${title} ${jobName(job)}"${off ? ' disabled' : ''}>${text}</button>`;
      get('huntList').innerHTML = opt.hunt.map((job, i) => `<li><b>${i + 1}</b><span class="grow">${jobName(job)}</span>${button(job, '↑', 'เลื่อนขึ้น', -1, i === 0)}${button(job, '↓', 'เลื่อนลง', 1, i === opt.hunt.length - 1)}${button(job, '×', 'ลบ')}</li>`).join('');
      const options = (jobs) => jobs.filter(([id]) => !opt.hunt.includes(id)).map(([id, label]) => `<option value="${id}">${label}</option>`).join('');
      get('huntAdd').innerHTML = `<option value="">+ เพิ่มมอนที่จะตีก่อน</option><optgroup label="อาชีพหลัก">${options(JOBS.slice(0, BASE_JOBS))}</optgroup><optgroup label="อาชีพขั้นสูง">${options(JOBS.slice(BASE_JOBS))}</optgroup>`;
    }
    get('huntAdd').disabled = !self.id;
    if (get('huntText').textContent !== hunt.text) get('huntText').textContent = hunt.text;
    get('wipeCount').textContent = String(wipes.count);
    // ลูกทีมไปตามชั้นที่หัวหน้าเลือก ไม่ต้องตั้ง
    get('floors').style.display = opt.role === 'member' ? 'none' : '';
    for (const tab of root.querySelectorAll('#floors button')) { tab.setAttribute('aria-pressed', String(Number(tab.dataset.floor) === opt.floor)); tab.disabled = !self.id; }
    get('payNote').style.display = opt.role ? '' : 'none';
    if (root.activeElement !== get('wipeLimit')) get('wipeLimit').value = opt.wipeLimit;
    // เฉพาะลูกทีม
    get('followRow').style.display = opt.role === 'member' ? '' : 'none';
    if (root.activeElement !== get('followDist')) get('followDist').value = opt.followDist;
    const following = opt.role === 'member' && opt.follow ? follow.text : '';
    if (get('followText').textContent !== following) get('followText').textContent = following;
    if (get('last').textContent !== lastLeave) get('last').textContent = lastLeave;
    if (status !== undefined && get('status').textContent !== status) get('status').textContent = status;
  };

  const step = () => {
    if (!self.id) return 'รอข้อมูลจากเกม (ถ้าอยู่ในเกมแล้ว ให้รีเฟรชหน้า)';
    const opt = settings();
    const here = area();
    if (here === LAB || here === TOWN) {
      if (here === TOWN && lastPlace === LAB) leftLabAt = Date.now();
      if (here === LAB && lastPlace !== LAB) { run = newRun(); atNpc = false; wipes.count = 0; wipes.down = false; }
      lastPlace = here;
    } else if (here && lastPlace === LAB) lastPlace = here; // ออกไปแมพอื่น เข้าแล็บครั้งหน้าต้องนับเป็นรอบใหม่
    if (here === LAB && self.depths && (!bossChest() || bossChest().locked)) run.fought = true;
    stopAutoOutside(here, opt);
    if (here === LAB && opt.checkAuto) checkAuto();
    // ไม่ได้เลือกหัวหน้าหรือลูกทีม จะเกิดเองหรือชุบเพื่อนให้อย่างเดียว ไม่ทำขั้นตอนอื่น
    if (here === LAB) { const me = position(); if (me) track(self.id, me.x, me.y); }
    if (!opt.role && opt.priest) {
      if (here !== LAB) return 'รอเข้าห้องแล็บ (ยังไม่เลือกหัวหน้าหรือลูกทีม)';
      const status = selfReviveStep(opt);
      if (status) return status;
      return `เฝ้าดูอยู่ในห้องแล็บ (ยังไม่เลือกหัวหน้าหรือลูกทีม)`;
    }
    if (!opt.role && opt.checkAuto) return here === LAB ? 'เช็ค Auto อยู่ในห้องแล็บ' : 'รอเข้าห้องแล็บ (เช็ค Auto อย่างเดียว)';
    if (!opt.role) return 'ปิดอยู่ เลือกหัวหน้าหรือลูกทีมเพื่อเริ่ม';
    if (here === LAB) return labStep(opt);
    if (here === TOWN) return townStep(opt);
    return 'ไปยืนที่ Neon Sprawl ข้างดร.เวกาก่อน';
  };
  const tick = () => {
    if (!document.body || !document.getElementById('hud')) return;
    if (!panel || !panel.host.isConnected) panel = buildPanel();
    let status;
    try { status = step(); } catch (error) { status = `ผิดพลาด: ${error.message}`; console.error('[Lab Loop]', error); }
    render(status);
  };
  setInterval(tick, CFG.tickMs);
  setInterval(() => { if (panel) try { huntStep(); } catch (error) { console.error('[Lab Loop]', error); } }, CFG.huntTickMs);

  setInterval(() => { if (panel) try { followStep(); } catch (error) { console.error('[Lab Loop]', error); } }, CFG.followTickMs);
  setInterval(() => { if (panel) try { dashStep(); } catch (error) { console.error('[Lab Loop]', error); } }, CFG.dashTickMs);

  window.__labLoop = { state: () => ({ self: { id: self.id, area: self.area, depths: self.depths }, run, walk, position: position() }) };
})();
