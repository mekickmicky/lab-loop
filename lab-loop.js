// Lab Loop: วนลงดัน Clone Laboratory
// อ่านสถานะจากข้อความที่เกมได้รับอยู่แล้ว (อ่านอย่างเดียว) แล้วสั่งงานผ่านปุ่ม คีย์บอร์ด และมินิแมพของเกม
// ยกเว้น Auto Dash ที่ส่งคำสั่ง dash (และคำสั่งเดินเดิมซ้ำหลัง dash) และการเปลี่ยนอาชีพกับสกิล Grand Light และ Strike ของ Templar ผ่าน WebSocket ของเกมโดยตรง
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
    tankTickMs: 50, // Templar: เช็คถี่เท่านี้
    tankNear: 200, // มอนที่เป็นเป้าอยู่ใกล้กว่านี้ (พิกเซล) และเลือดลดแล้ว จึงนับว่าเดินมาถึง
    tankDelayMs: 300, // เดินมาถึงแล้วหน่วงก่อนเริ่มเดินซ้ายขวา
    tankWalkMs: 1500, // เดินข้างละเท่านี้ ไม่หยุด
    tankSquareGoMs: [800, 1000, 1200], // เดินสี่เหลี่ยม: ขาไป (ซ้าย ขึ้น) เดินด้านละเท่านี้ เลือกในแผง ค่าเริ่มต้นคือตัวสุดท้าย
    tankSquareMs: 2500, // เดินสี่เหลี่ยม: ขากลับ (ขวา ลง) เดินจนถึงแนวจุดเริ่ม ไม่นานเกินเท่านี้
    tankSquareRoom: 480, // เดินสี่เหลี่ยมไม่ให้ห่างกลางห้องเกินเท่านี้ (พิกเซล) จะได้ไม่ออกทางประตู
    tankSquareSpan: 350, // เผื่อที่ให้ด้านหนึ่งของสี่เหลี่ยมเท่านี้ เริ่มใกล้กำแพงจะขยับวงเข้าหากลางห้อง
    tankDashPx: 130, // dash ไป 120 พิกเซล เหลือทางน้อยกว่านี้ไม่ dash จะได้ไม่เลยมุม
    tankDashAt: 150, // เริ่มเดินแล้วนานเท่านี้จึง dash
    grandRetryMs: 300, // ส่ง Grand Light แล้วยังไม่ออก ส่งซ้ำห่างกันเท่านี้
    grandReach: 150, // รัศมีของ Grand Light ไม่มีมอนในวงไม่ใช้
    grandMinHp: 0.45, // Grand Light ใช้ HP 35% เลือดต่ำกว่านี้ไม่ใช้
    strikeEveryMs: 5000, // ใช้ Strike ห่างกันเท่านี้ (คูลดาวน์จริง 2 วินาที)
    strikeReach: 170, // รัศมีของ Shield Sacrificial Strike
    strikeMinHp: 0.5, // Strike ใช้ HP 3% เลือดต่ำกว่านี้ไม่ใช้ เก็บไว้ให้ Grand Light
    strikeMinSp: 50, // Strike ใช้ SP 10 เหลือให้ Grand Light 40
    strikeHoldMs: 500, // Grand Light จะพร้อมในเท่านี้ ให้ Strike รอก่อน
    strikeYieldMs: 1500, // Grand Light พร้อมแล้วยังไม่ออกนานเท่านี้ Strike ไม่ต้องรอแล้ว
    tankDashEveryMs: 2050, // คูลดาวน์ dash ของเกมคือ 2 วินาที ยังไม่หมดให้รอแล้ว dash ในข้างนั้นเมื่อพร้อม
    tankStuckMs: 800, // กดเดินแล้วพิกัดไม่ขยับนานเท่านี้ (ติดกำแพง) เปลี่ยนข้างเลย
    tankCountAfterMs: 10000, // เริ่มเดินซ้ายขวานานเท่านี้ก่อน จึงเริ่มนับมอนเพื่อสลับอาชีพ
    tankFewer: 3, // เหลือเท่านี้หรือน้อยกว่าจึงสลับอาชีพ: ค่าเริ่มต้นของช่องในแผง
    tankFewerMax: 6, // ตั้งได้มากสุดเท่านี้
    tankStand: 6, // เหลือเท่านี้หรือน้อยกว่าเลิกเดินซ้ายขวาและ dash ให้ Auto ตี
    tankHealStand: 10, // ยังมีตัวฮีล (Cleric, Nekobaku) เหลือเท่านี้หรือน้อยกว่าก็เลิกเดิน แล้วตีตัวฮีลก่อน
    tankStallMs: 21000, // เดินนานเท่านี้ (Grand Light 3 รอบ) แล้วมอนไม่ลดเลย หยุดยืนตี เริ่มตอน Grand Light พร้อม
    tankStallWaitMs: 28000, // Grand Light ยังไม่พร้อม รอได้ถึงเท่านี้แล้วหยุดเลย
    tankStallStandMs: 8000, // หยุดนานเท่านี้ให้ Grand Light ออก 2 รอบ แล้วเดินต่อ
    tankStallMaxMs: 10000, // รอบที่ 2 ยังไม่ออก รอต่อได้ถึงเท่านี้
    tankManyMs: 1000, // หยุดเดินแล้วมอนกลับมามากกว่านั้นนานเท่านี้ จึงเดินต่อ
    tankFewMs: 300, // จำนวนต้องต่ำต่อเนื่องนานเท่านี้
    tankClearMs: 600, // ไม่มีมอนในจอต่อเนื่องนานเท่านี้ จึงนับว่าหมด
    tankNoTargetMs: 1500, // อยู่อาชีพที่เลือกแล้วไม่มีเป้าหมายขึ้นนานเท่านี้ ก็นับว่าหมด
    tankUpMs: 300, // กลับเป็น Templar แล้วเดิน W นานเท่านี้
    swapRetryMs: 1500, // ส่งคำสั่งเปลี่ยนอาชีพแล้วยังไม่เปลี่ยน ส่งซ้ำห่างกันเท่านี้
    swapCooldownMs: 3100, // คูลดาวน์เปลี่ยนอาชีพของเกมคือ 3 วินาที เผื่อเวลาเน็ตแกว่ง
    swapGiveUpMs: 8000, // เปลี่ยนไปอาชีพที่เลือกไม่สำเร็จนานเท่านี้ เดินซ้ายขวาต่อจนหมดห้อง
    leavingMs: 10000, // กดออกแล้วถือว่ากำลังออกนานเท่านี้ ช่วงนี้ไม่เปิด Auto
    backToTownMs: 5000, // ออกจากห้องกลับมา Neon แล้วรอก่อนกด Space เริ่มรอบใหม่
    enterRetryMs: 5000, // หัวหน้ากดปุ่มพาเข้าซ้ำห่างกันเท่าไร
    selfReviveRetryMs: 3000, // กดเกิดจุดเดิมแล้วยังไม่ฟื้น กดซ้ำห่างกันเท่าไร
    reviveDelayMs: 2500, // รอก่อนชุบเพื่อน ให้เวลาตัวที่เกิดจุดเดิมเองลุกก่อน จะได้ไม่เสียสิทธิ์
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
  const HEALERS = ['acolyte', 'nekobaku']; // ฮีลมอนตัวอื่นได้
  const BASE_JOBS = 6; // ที่เหลือคืออาชีพขั้นสูง
  const jobName = (job) => JOBS.find(([id]) => id === job)?.[1] || job;
  const mobJobs = new Map(); // เลขมอน -> อาชีพของโคลน
  const mobLeads = new Set(); // เลขมอนที่เป็น Leader เกมดูจากชื่อที่ขึ้นต้นว่า Leader เหมือนกัน
  const mobsAt = new Map(); // เลขมอน -> { x, y, hp, alive }
  let mobArea = '';
  let killAt = 0; // เวลาที่มอนในแล็บตายล่าสุด
  const readMobs = (msg) => {
    if (msg.v !== undefined) mobsAt.clear();
    if (self.area !== mobArea) { mobArea = self.area; mobJobs.clear(); mobLeads.clear(); mobsAt.clear(); }
    for (const mob of Array.isArray(msg.mobInfo) ? msg.mobInfo : []) {
      const job = /^clone-([a-z]+)/.exec(mob?.key || '')?.[1];
      if (job) mobJobs.set(mob.id, job); else mobJobs.delete(mob?.id);
      if (/^Leader /.test(mob?.name || '')) mobLeads.add(mob.id); else mobLeads.delete(mob?.id);
    }
    for (const id of Array.isArray(msg.mg) ? msg.mg : []) mobsAt.delete(id);
    for (const row of Array.isArray(msg.mobs) ? msg.mobs : []) {
      if (!Array.isArray(row)) continue;
      const [id, x, y, hp, alive, , to] = row;
      if (!alive && mobJobs.has(id) && mobsAt.get(id)?.alive) killAt = Date.now();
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
  // คูลดาวน์ของ Grand Light เกมส่งเวลาที่จะพร้อมมา (ตามนาฬิกาของเซิร์ฟเวอร์) ทุกครั้งที่สกิลออก รวมส่วนที่ลดคูลดาวน์แล้ว
  const GRAND = 'lightdevastation';
  const STRIKE = 'sacrificestrike';
  const grand = { readyAt: 0, clock: 0, casts: 0 };
  let strikeAt = 0; // เวลาที่ Strike จะพร้อม
  let struckAt = 0; // เวลาที่ Strike ออกล่าสุด
  const readGrand = (msg) => {
    if (Number.isFinite(msg.time)) grand.clock = msg.time - Date.now();
    const rows = msg.cdRows;
    if (!rows) return;
    if (rows.reset || rows.del?.includes(GRAND)) grand.readyAt = 0;
    if (rows.reset || rows.del?.includes(STRIKE)) strikeAt = 0;
    if (Number.isFinite(rows.set?.[STRIKE])) {
      if (!rows.reset && rows.set[STRIKE] > strikeAt) struckAt = Date.now();
      strikeAt = rows.set[STRIKE];
    }
    const at = rows.set?.[GRAND];
    if (!Number.isFinite(at)) return;
    if (!rows.reset && at > grand.readyAt) grand.casts += 1;
    grand.readyAt = at;
  };
  const grandWait = () => Math.max(0, grand.readyAt - Date.now() - grand.clock);
  let jobAt = 0; // เวลาที่เกมบอกว่าอาชีพเปลี่ยนล่าสุด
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
    if (!hasSelf && !Array.isArray(msg.unset) && !msg.cdRows && !msg.mobs && !msg.mobInfo && !msg.mg) return;
    // ย้ายแมพ เกมจะเปิด socket ใหม่และส่งข้อมูลเต็ม (มี id) มาอีกครั้ง ข้อความที่ค้างมาจาก socket เก่าต้องทิ้งเหมือนที่เกมทำ
    // ไม่อย่างนั้นข้อมูลตัวละครจะหายทั้งชุด แล้วบอทหยุดนิ่งจนกว่าจะรีเฟรช
    if (ws !== socket) { if (!hasSelf || msg.self.id === undefined) return; socket = ws; self = {}; steps.length = 0; setTimeout(tick, 0); } // เช็คทันที ถ้าถูกพาออกจากแล็บจะได้ปิด Auto ก่อนไปตีมอน
    readGrand(msg);
    if (hasSelf && self.classId && msg.self.classId && msg.self.classId !== self.classId) jobAt = Date.now();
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
  const keyCode = (action, fallback) => {
    try { return JSON.parse(localStorage.getItem('pixelrpg.keybinds.v1'))?.key?.[action] || fallback; } catch { return fallback; }
  };
  const fireKey = (type, code) => {
    const key = code === 'Space' ? ' ' : /^Control/.test(code) ? 'Control' : /^Shift/.test(code) ? 'Shift' : code.replace(/^Key/, '').toLowerCase();
    document.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
  };
  const press = (action, fallback, holdMs = 60) => {
    const code = keyCode(action, fallback);
    fireKey('keydown', code);
    setTimeout(() => fireKey('keyup', code), holdMs);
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
  const SWITCHES = ['priest', 'wipeLeave', 'dash', 'follow', 'tank', 'square', 'stallStand', 'lateLead'];
  const settings = () => {
    const saved = (self.id && readAll()[self.id]) || {};
    // role: 'leader' | 'member' | '' (ปิด) ค่าจากเวอร์ชันก่อนเก็บเป็น on + leader
    const role = saved.role ?? (saved.on ? (saved.leader ? 'leader' : 'member') : '');
    const opt = { role, wipeLimit: saved.wipeLimit ?? CFG.wipeLimit, followDist: saved.followDist ?? CFG.followDist };
    for (const name of SWITCHES) opt[name] = saved[name] === true;
    // ชั้นที่หัวหน้าพาเข้า ค่าเดิมก่อนเกมแยกดัน: เปิด "ลงแค่ชั้น 1" คือชั้น 1 ปิดไว้คือลงถึงชั้น 2
    opt.floor = saved.floor ?? (saved.role && saved.floorOne === false ? 2 : 1);
    opt.hunt = Array.isArray(saved.hunt) ? saved.hunt.filter((job) => JOBS.some(([id]) => id === job)) : [];
    opt.squareMs = CFG.tankSquareGoMs.includes(saved.squareMs) ? saved.squareMs : CFG.tankSquareGoMs.at(-1);
    opt.swapFew = Math.max(1, Math.min(CFG.tankFewerMax, Math.round(Number(saved.swapFew)) || CFG.tankFewer));
    opt.swapJob = typeof saved.swapJob === 'string' && saved.swapJob !== 'templar' ? saved.swapJob : ''; // '' = ไม่สลับอาชีพ
    opt.payRevive = !!role; // หัวหน้าและลูกทีม: ตายหมดตี้แล้วจ่าย Silver เกิดเองเสมอ
    // ยังไม่เคยตั้ง: เปิดไว้เมื่อใช้ toggle อื่นอยู่ ปิดทุกอย่างไว้ก็ไม่ไปยุ่งกับ Auto
    opt.checkAuto = saved.checkAuto ?? (!!role || SWITCHES.some((name) => !['dash', 'follow', 'tank', 'square', 'stallStand', 'lateLead'].includes(name) && opt[name]));
    return opt;
  };
  const save = (patch) => {
    if (!self.id) return;
    const all = readAll();
    all[self.id] = { ...settings(), checkAuto: all[self.id]?.checkAuto, ...patch };
    try { localStorage.setItem(STORE, JSON.stringify(all)); } catch {}
  };

  // ---- รอบที่เหลือของสัปดาห์ แยกตามชั้น ----
  // เป็นของตัวละครนี้คนเดียว เกมนับใหม่วันจันทร์ เที่ยงคืนเวลาไทย ครบแล้วเกมยังให้เข้าและใช้ตั๋ว แต่เปิดหีบบอสไม่ได้
  // อ่านไม่ได้ให้เป็น null ห้ามเดาว่าเป็น 0
  const RUNS_MAX = 70;
  const weekNow = () => Math.floor((Date.now() + 7 * 3600e3 - 4 * 86400e3) / (7 * 86400e3));
  const runsLeft = (floor) => {
    // หน้าต่างดันเปิดอยู่ ใช้เลขที่เกมแสดง
    const row = document.querySelector(`#dungeon-floors .dungeon-floor[data-floor="${floor}"] .dungeon-floor-runs b`);
    const seen = shown(document.getElementById('dungeon-window')) && shown(row) ? /^\s*(\d+)\s*\/\s*\d+\s*$/.exec(row.textContent) : null;
    if (seen) return Number(seen[1]);
    const lab = self.labWeek;
    if (!lab || !Number.isFinite(lab.week)) return null;
    if (lab.week < weekNow()) return RUNS_MAX; // ข้อมูลของสัปดาห์ก่อน สัปดาห์นี้ยังไม่ได้ลง
    const used = (floor === 2 ? lab.runs2 : lab.runs) ?? lab.clears;
    return Number.isFinite(used) ? Math.max(0, RUNS_MAX - used) : null;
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
    if (runsLeft(opt.floor) === 0) return `⚠️ ชั้น ${opt.floor} ครบ ${RUNS_MAX} รอบของสัปดาห์นี้แล้ว หยุดไม่พาเข้า (นับใหม่วันจันทร์ เที่ยงคืน)`;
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

  // กดเกิดจุดเดิม เสีย Silver ของตัวเองทุกครั้ง เปิด toggle เกิดจุดเดิมไว้กดทุกครั้งที่ตาย ไม่ได้เปิดกดเมื่อตายหมดทั้งตี้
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
    return selfRevives > 3 ? '⚠️ กดเกิดจุดเดิมแล้วไม่ฟื้น Silver อาจไม่พอ' : (opt.priest ? 'ตาย กดเกิดจุดเดิม' : 'ตายหมดทั้งตี้ กดเกิดด้วยเงินตัวเอง');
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
    const tag = frame.querySelector('.tf-tag');
    const leader = shown(tag) && tag.classList.contains('boss'); // เกมตัดคำว่า Leader ออกจากชื่อแล้วมาแสดงเป็น tag
    return { job, name, leader, hp: hp || 0, max: max || 0 };
  };
  // เลือดลดลงไม่มากคือตัวเดิมที่กำลังโดนตี ยังไม่นับว่าเปลี่ยนเป้า
  const sameTarget = (a, b) => !!a && !!b && a.job === b.job && !!a.leader === !!b.leader && a.name === b.name && a.max === b.max && a.hp <= b.hp && a.hp > b.hp - b.max * 0.1;
  const mobsOnScreen = () => {
    const me = position();
    const rect = gameCanvas()?.getBoundingClientRect();
    if (!me || !rect) return [];
    const scale = cameraScale();
    const seen = [];
    for (const [id, mob] of mobsAt) {
      if (!mob.alive || !mobJobs.has(id)) continue;
      if (Math.abs(mob.x - me.x) <= rect.width / scale / 2 && Math.abs(mob.y - me.y) <= rect.height / scale / 2) seen.push({ id, job: mobJobs.get(id), leader: mobLeads.has(id), ...mob });
    }
    return seen;
  };
  const LATE = 1000;
  const huntStep = () => {
    const now = Date.now();
    if (!self.id) return;
    const opt = settings();
    let list = opt.hunt;
    // Templar ยืนตีอยู่และมีตัวฮีล ตีตัวฮีลก่อนเสมอ ไม่แตะรายการที่ตั้งไว้
    if (tank.phase === 'stand' && mobsOnScreen().some((mob) => HEALERS.includes(mob.job))) list = [...new Set([...list.filter((job) => HEALERS.includes(job)), ...HEALERS, ...list])];
    const idle = (text) => { hunt.settled = null; hunt.presses = 0; hunt.text = text; };
    if (!list.length && !opt.lateLead) { hunt.text = ''; return; }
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
    if (tank.phase && tank.phase !== 'stand') { idle('Templar กำลังเดินซ้ายขวา ไม่เลือกมอน'); return; }
    if (now - hunt.pressAt < CFG.huntPressMs) return;
    const target = targetNow();
    // แถบเป้าหมายอาจเปลี่ยนช้ากว่าที่กด อ่านตอนนั้นจะได้ชื่อตัวเก่า รอให้เปลี่ยนก่อนค่อยตัดสินใจ
    if (hunt.presses && now - hunt.pressAt < CFG.huntSlowMs && sameTarget(target, hunt.before)) return;
    const rank = (job) => { const at = list.indexOf(job); return at < 0 ? list.length : at; };
    // ตี Leader ทีหลัง: Leader ทุกตัวอยู่หลังตัวธรรมดาทุกตัว แล้วจึงเรียงตามรายการ
    const order = (mob) => rank(mob.job) + (opt.lateLead && mob.leader ? LATE : 0);
    const seen = mobsOnScreen();
    const old = hunt.settled;
    if (old && (!target || target.job !== old.job || !!target.leader !== !!old.leader || target.max !== old.max || target.hp > old.hp + old.max * 0.2)) {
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
    const label = `${target.leader ? 'Leader ' : ''}${target.job ? jobName(target.job) : target.name}${rank(target.job) < list.length ? ` (ลำดับ ${rank(target.job) + 1})` : list.length ? ' (นอกรายการ)' : ''}`;
    const best = Math.min(Infinity, ...seen.filter((mob) => (hunt.skip.get(mob.id) ?? 0) <= now).map(order)); // ไม่มีตัวไหนให้เลือกเลย ก็ตีตัวนี้ต่อ
    // ตัวที่เลือกแล้วตีจนล้มเสมอ ยกเว้นตี Leader อยู่แล้วมีตัวธรรมดาเข้ามาในจอ
    if (hunt.settled && opt.lateLead && target.leader && best < LATE && now >= hunt.pausedUntil) { hunt.settled = null; hunt.presses = 0; }
    if (hunt.settled) { hunt.settled.hp = target.hp; hunt.text = `กำลังตี ${label}`; return; }
    const settle = () => {
      const same = seen.filter((mob) => mob.job === target.job && mob.leader === !!target.leader).sort((a, b) => Math.abs(a.hp - target.hp) - Math.abs(b.hp - target.hp))[0];
      hunt.settled = { ...target, at: now, id: same?.id, chosen: hunt.presses > 0 };
      hunt.presses = 0;
      hunt.text = `กำลังตี ${label}`;
    };
    if (best >= order(target) || now < hunt.pausedUntil) { settle(); return; }
    // เกมวนทีละตัวจากใกล้ไปไกล ให้วนได้ไม่เกินสองรอบของที่เห็น
    if (hunt.presses >= Math.min(40, seen.length * 2 + 2)) { hunt.pausedUntil = now + CFG.huntPauseMs; settle(); return; }
    hunt.presses += 1; hunt.pressAt = now; hunt.before = target;
    const want = list[best % LATE];
    hunt.text = want ? `หา ${jobName(want)} (ลำดับ ${(best % LATE) + 1})` : 'หาตัวที่ไม่ใช่ Leader';
    press('cycleTarget', 'ControlLeft', 30);
  };

  // ---- Templar ----
  // เดินมาถึงมอนแล้ว (เป้าเลือดลดและอยู่ใกล้) เดินซ้ายขวาข้างละ 1.5 วินาทีพร้อม dash จนมอนในจอหมด
  // กดปุ่มเดินของเกม Auto ไม่ดับ แต่เกมไม่ให้ Auto ตีหรือใช้สกิลระหว่างกดเดิน จะตีได้ช่วงที่หยุด
  // เหลือ 6 ตัวหรือน้อยกว่า (10 ตัวถ้ามีตัวฮีล) เลิกเดินและ dash ให้ Auto ตี
  // เปิด toggle หยุดยืนไว้: มอนไม่ลดเลย 21 วินาที หยุดราว 8 วินาทีให้ใช้ Grand Light 2 รอบ แล้วเดินต่อ
  // เลือกอาชีพไว้: เหลือเท่าที่ตั้ง (1-6 ตัว) หรือน้อยกว่าสลับไปอาชีพนั้น มอนหมดแล้วกลับเป็น Templar และเดินขึ้นเล็กน้อย
  const TANK = 'templar';
  const tank = { phase: '', side: 'left', home: null, until: 0, startedAt: 0, legAt: 0, dashed: false, held: '', at: null, movedAt: 0, fewAt: 0, low: 0, lowAt: 0, stallAt: 0, stallCasts: 0, standAt: 0, manyAt: 0, clearAt: 0, targetAt: 0, swapAt: 0, stay: false, up: false, upUntil: 0, text: '' };
  const WALK_KEYS = { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS' };
  const SIDE_NAMES = { left: 'ซ้าย', right: 'ขวา', up: 'ขึ้น', down: 'ลง' };
  // เกมปล่อยปุ่มเองเมื่อหน้าต่างเสียโฟกัสหรือคลิกช่องพิมพ์ กดซ้ำทุกครั้งได้ ปุ่มที่ค้างอยู่แล้วเกมไม่นับซ้ำ
  const holdKey = (side) => {
    const code = keyCode(side, WALK_KEYS[side]);
    if (tank.held && tank.held !== code) releaseKey();
    tank.held = code;
    fireKey('keydown', code);
  };
  const releaseKey = () => { if (tank.held) fireKey('keyup', tank.held); tank.held = ''; };
  const stopTank = (text) => { releaseKey(); tank.phase = ''; tank.fewAt = tank.standAt = tank.manyAt = 0; tank.upUntil = 0; tank.text = text; };
  // ส่งคำสั่งเปลี่ยนอาชีพแบบเดียวกับที่ปุ่มในหน้าต่างเกมส่ง คำสั่งนี้ซื้ออาชีพไม่ได้ (การปลดล็อกเป็นอีกคำสั่ง) และส่งเฉพาะอาชีพที่ปลดล็อกแล้ว
  // เปลี่ยนสำเร็จหรือไม่ดูจากอาชีพในข้อมูลตัวละคร ยังไม่เปลี่ยนก็ส่งใหม่
  const changeJob = (job) => {
    if (self.deadUntil || self.classId === job || Date.now() - jobAt < CFG.swapCooldownMs) return;
    if (job !== TANK && !swapJobs().some(([id]) => id === job)) return;
    if (!socket || socket.readyState !== NativeWebSocket.OPEN || !due('swap', CFG.swapRetryMs)) return;
    socket.send(JSON.stringify({ type: 'changeClass', classId: job }));
  };
  // อาชีพที่ตัวนี้เปลี่ยนไปได้
  const swapJobs = () => {
    const open = self.classUnlocks || [];
    const extra = open.filter((job) => !JOBS.some(([id]) => id === job)).map((job) => [job, $(`#job-menu .job-opt[data-id="${job}"]`)?.getAttribute('aria-label') || job]);
    return [...JOBS.filter(([id], i) => i < BASE_JOBS || open.includes(id)), ...extra].filter(([id]) => id !== TANK);
  };
  const hpRate = () => {
    const [hp, max] = (document.getElementById('hp-text')?.textContent || '').split(/[/+]/).map((part) => parseInt(part.replace(/[^0-9]/g, ''), 10));
    return max > 0 ? hp / max : 1;
  };
  // ใช้ Grand Light ทันทีที่คูลดาวน์หมด ส่งคำสั่งแบบเดียวกับปุ่มสกิลของเกม เป็นสกิลรอบตัว ไม่มีเวลาร่าย ไม่ต้องมีเป้า จึงใช้ระหว่างเดินได้
  const useGrand = (seen) => {
    if (self.skillLevels && !(self.skillLevels[GRAND] > 0)) return 'ยังไม่ได้เรียน Grand Light';
    const wait = grandWait();
    if (wait > 0) return `Grand Light อีก ${Math.ceil(wait / 1000)} วิ`;
    if (hpRate() < CFG.grandMinHp) return 'เลือดน้อย ไม่ใช้ Grand Light';
    const me = position();
    if (!seen.some((mob) => dist(mob, me) <= CFG.grandReach)) return 'Grand Light พร้อม รอมอนในวง';
    if (socket?.readyState === NativeWebSocket.OPEN && due('grand', CFG.grandRetryMs)) socket.send(JSON.stringify({ type: 'skill', skill: GRAND }));
    return 'ใช้ Grand Light';
  };
  // Shield Sacrificial Strike เป็นสกิลรอบตัวเหมือนกัน ใช้ทุก 5 วินาที แต่ไม่แย่งจังหวะ เลือด และ SP ของ Grand Light
  const useStrike = (seen) => {
    if (self.skillLevels && !(self.skillLevels[STRIKE] > 0)) return '';
    const clock = Date.now() + grand.clock;
    if (hpRate() < CFG.strikeMinHp) return ' · เลือดน้อย ไม่ใช้ Strike';
    if (strikeAt > clock || Date.now() - struckAt < CFG.strikeEveryMs || self.sp < CFG.strikeMinSp) return '';
    const grandIn = grand.readyAt - clock;
    if (grandIn < CFG.strikeHoldMs && grandIn > -CFG.strikeYieldMs) return '';
    const me = position();
    if (!seen.some((mob) => dist(mob, me) <= CFG.strikeReach)) return '';
    if (socket?.readyState === NativeWebSocket.OPEN && due('strike', CFG.grandRetryMs)) socket.send(JSON.stringify({ type: 'skill', skill: STRIKE }));
    return ' · ใช้ Strike';
  };
  // เดินสี่เหลี่ยม: ซ้าย ขึ้น ขวา ลง ขาไปเดินตามเวลา ขากลับเดินจนถึงแนวจุดเริ่ม
  // dash ออกไม่เท่ากันทุกด้าน ถ้าจับเวลาอย่างเดียววงจะค่อยๆ เลื่อนออกจากที่เดิม
  // ห้องในแล็บเป็นตาราง 4x4 ช่องละ 1536 พิกเซล มีประตูได้ทั้งสี่ด้าน
  const ROOM = 1536;
  const roomMid = (value) => Math.floor(value / ROOM) * ROOM + ROOM / 2;
  const squareHome = (me) => {
    const fit = (value) => Math.min(roomMid(value) + CFG.tankSquareRoom, Math.max(roomMid(value) - CFG.tankSquareRoom + CFG.tankSquareSpan, value));
    return { x: fit(me.x), y: fit(me.y), midX: roomMid(me.x), midY: roomMid(me.y) };
  };
  // เหลือทางในด้านนี้อีกกี่พิกเซล
  const squareRoom = (side, me) => ({
    left: me.x - (tank.home.midX - CFG.tankSquareRoom), up: me.y - (tank.home.midY - CFG.tankSquareRoom),
    right: tank.home.x - me.x, down: tank.home.y - me.y,
  })[side];
  const nextSide = (side, square) => (square ? { left: 'up', up: 'right', right: 'down' }[side] || 'left' : side === 'left' ? 'right' : 'left');
  const tankStep = () => {
    if (!self.id) return;
    const now = Date.now();
    const opt = settings();
    if (!opt.tank) { if (tank.phase || tank.held || tank.text) stopTank(''); return; }
    const inLab = area() === LAB && self.area === LAB;
    if (!inLab || run.ended || labEnded() || now - run.leavingAt < CFG.leavingMs) {
      // มอนตัวสุดท้ายตายแล้วเกมนับว่าจบดันทันที กลับเป็น Templar ก่อนไปหีบ แต่ห้ามแตะอะไรตอนกำลังเปิดหีบ
      const back = inLab && opt.swapJob && self.classId === opt.swapJob && !self.deadUntil && !run.openClickedAt && !self.depths?.opening;
      stopTank(back ? 'จบดันแล้ว กลับเป็น Templar' : 'ใช้ตอนตีในห้องแล็บ');
      tank.stay = tank.up = false; tank.clearAt = tank.swapAt = 0;
      if (back) changeJob(TANK);
      return;
    }
    if (self.deadUntil) { stopTank('ตายอยู่ รอเกิด'); return; }
    if (followOn(opt)) { stopTank('ตัวนี้เดินตามหัวตี้ จึงไม่เดินซ้ายขวา'); return; }
    if (run.reviving) { stopTank('ชุบเพื่อนก่อน'); return; }
    // นับจากข้อมูลมอนที่เกมส่งมา (เลขประจำตัว ตำแหน่ง ตายหรือยัง) ได้ครบทุกตัวในจอโดยไม่ต้องไล่เปลี่ยนเป้า
    const seen = mobsOnScreen();
    if (seen.length) tank.clearAt = 0; else tank.clearAt ||= now;
    const clear = !!tank.clearAt && now - tank.clearAt >= CFG.tankClearMs;

    if (opt.swapJob && self.classId === opt.swapJob) {
      tank.swapAt = 0;
      if (targetNow() || !isAuto() || !tank.targetAt) tank.targetAt = now;
      if (clear || (hunt.saw && now - tank.targetAt >= CFG.tankNoTargetMs)) tank.up = true;
      // หมดแล้วครั้งหนึ่งต้องกลับเป็น Templar แม้มอนห้องถัดไปโผล่มาก่อนหมดคูลดาวน์
      stopTank(tank.up ? 'มอนหมดแล้ว กลับเป็น Templar' : `เก็บที่เหลือ ${seen.length} ตัวด้วย ${jobName(opt.swapJob)}`);
      if (tank.up) changeJob(TANK);
      return;
    }
    tank.targetAt = 0;
    if (self.classId !== TANK) { stopTank(self.classId ? 'ใช้ตอนเล่นอาชีพ Templar' : 'รอข้อมูลอาชีพ'); return; }

    if (clear) {
      if (tank.phase) { stopTank(''); if (opt.swapJob) tank.up = true; }
      tank.stay = false; tank.swapAt = 0;
    }
    if (tank.up && !tank.upUntil) { tank.up = false; if (clear) tank.upUntil = now + CFG.tankUpMs; } // เจอมอนแล้วไม่ต้องเดินขึ้น
    if (tank.upUntil) {
      if (now < tank.upUntil) { holdKey('up'); tank.text = 'มอนหมดแล้ว เดินขึ้น'; return; }
      tank.upUntil = 0; releaseKey();
    }
    if (clear) { tank.text = 'รอเจอมอน'; return; }
    if (!isAuto()) { stopTank('รอ Auto เปิด'); return; }

    if (!tank.phase) {
      const target = targetNow();
      const me = position();
      if (target) hunt.saw = true;
      const near = !!target && seen.some((mob) => (!target.job || mob.job === target.job) && dist(mob, me) <= CFG.tankNear);
      if (!near || !(target.hp < target.max)) {
        tank.text = !target && seen.length && !hunt.saw ? 'รอเป้าหมาย (ต้องเปิดแถบเลือดเป้าหมาย Focus ในตั้งค่าเกม)' : 'รอเดินถึงมอน';
        return;
      }
      tank.phase = 'delay'; tank.low = seen.length; tank.lowAt = now; tank.stallAt = 0; tank.side = 'left'; tank.home = null; tank.until = now + CFG.tankDelayMs; tank.startedAt = now;
    }

    if (opt.swapJob && !tank.stay && now - tank.startedAt >= CFG.tankCountAfterMs) {
      if (seen.length && seen.length <= opt.swapFew) tank.fewAt ||= now; else { tank.fewAt = 0; tank.swapAt = 0; }
      if (tank.fewAt && now - tank.fewAt >= CFG.tankFewMs) {
        tank.swapAt ||= now;
        if (now - tank.swapAt < CFG.swapGiveUpMs) {
          releaseKey(); tank.phase = 'swap';
          tank.text = `เหลือ ${seen.length} ตัว เปลี่ยนเป็น ${jobName(opt.swapJob)}`;
          changeJob(opt.swapJob);
          return;
        }
        tank.stay = true; // เปลี่ยนไม่ได้ อย่ายืนรอ เดินซ้ายขวาต่อจนหมดห้อง
      }
    }
    if (tank.phase === 'swap') { tank.home = null; tank.phase = 'rest'; tank.until = now; } // มอนเพิ่มมาใหม่หรือเปลี่ยนไม่สำเร็จ

    const count = `${tank.stay ? `⚠️ เปลี่ยนเป็น ${jobName(opt.swapJob)} ไม่ได้ · ` : ''}มอนในจอ ${seen.length} ตัว`;
    // เหลือน้อยแล้วไม่ต้องเดินและ dash ให้ Auto ตีเต็มที่ มีตัวฮีลอยู่ให้เลิกเดินเร็วขึ้น ไม่อย่างนั้นฮีลกลับจนไม่ตาย
    const heal = seen.some((mob) => HEALERS.includes(mob.job));
    // มอนลดหรือยัง: มีตัวตาย หรือจำนวนในจอต่ำกว่าที่เคยเห็น
    if (seen.length < tank.low) { tank.low = seen.length; tank.lowAt = now; }
    if (killAt > tank.lowAt) { tank.low = seen.length; tank.lowAt = killAt; }
    if (!opt.stallStand) { tank.stallAt = 0; tank.lowAt = now; } // ปิดไว้ไม่หยุด เปิดเมื่อไรค่อยเริ่มนับ
    const noDrop = now - tank.lowAt;
    if (!tank.stallAt && tank.phase === 'walk' && noDrop >= CFG.tankStallMs && (grandWait() <= 0 || noDrop >= CFG.tankStallWaitMs)) { tank.stallAt = now; tank.stallCasts = grand.casts; }
    const stall = !!tank.stallAt && now - tank.stallAt < (grand.casts - tank.stallCasts < 2 ? CFG.tankStallMaxMs : CFG.tankStallStandMs);
    if (tank.stallAt && !stall) { tank.stallAt = 0; tank.low = seen.length; tank.lowAt = now; } // ครบแล้วเดินต่อ เริ่มนับใหม่แม้ยังไม่มีตัวตาย
    const few = now - tank.startedAt >= CFG.tankCountAfterMs && seen.length <= (heal ? CFG.tankHealStand : CFG.tankStand);
    if (few) { tank.standAt ||= now; tank.manyAt = 0; } else { tank.standAt = 0; tank.manyAt ||= now; }
    if (stall) {
      releaseKey(); tank.phase = 'stand'; tank.manyAt = now - CFG.tankManyMs;
      tank.text = `มอนไม่ลด หยุดใช้สกิล · ${useGrand(seen)} · ${count}`;
      return;
    }
    if (tank.phase === 'stand' ? few || now - tank.manyAt < CFG.tankManyMs : few && now - tank.standAt >= CFG.tankFewMs) {
      releaseKey(); tank.phase = 'stand';
      tank.text = `${heal ? 'ยืนตีตัวฮีลก่อน' : 'เหลือน้อย ไม่เดินแล้ว ให้ Auto ตี'} · ${count}`;
      return;
    }
    if (tank.phase === 'stand') { tank.home = null; tank.phase = 'rest'; tank.until = now; tank.low = seen.length; tank.lowAt = now; }
    const skill = useGrand(seen) + useStrike(seen);
    if (tank.phase === 'walk') {
      const me = position();
      if (!tank.at || me.x !== tank.at.x || me.y !== tank.at.y) { tank.at = me; tank.movedAt = now; }
      const room = opt.square && tank.home ? squareRoom(tank.side, me) : Infinity;
      if (now < tank.until && room > 0 && now - tank.movedAt < CFG.tankStuckMs) {
        holdKey(tank.side);
        if (!tank.dashed && room >= CFG.tankDashPx && now - tank.legAt >= CFG.tankDashAt && now - sent.dashAt >= CFG.tankDashEveryMs) { tank.dashed = true; press('dash', 'ShiftLeft'); }
        tank.text = `เดิน${SIDE_NAMES[tank.side]} · ${skill} · ${count}`;
        return;
      }
      tank.side = nextSide(tank.side, opt.square); // จบด้านแล้วไปด้านต่อไปเลย ไม่หยุด
      tank.until = now;
    }
    tank.text = `ถึงมอนแล้ว · ${skill} · ${count}`;
    if (now < tank.until) return;
    // เริ่มวงใหม่ (เพิ่งถึงมอน หรือยืนตีมาแล้วขยับที่) ใช้ที่ยืนอยู่เป็นมุมเริ่ม
    if (!opt.square) { tank.home = null; if (tank.side !== 'right') tank.side = 'left'; }
    else if (!tank.home) { tank.side = 'left'; tank.home = squareHome(position()); }
    const back = opt.square && (tank.side === 'right' || tank.side === 'down');
    tank.phase = 'walk'; tank.legAt = now; tank.until = now + (back ? CFG.tankSquareMs : opt.square ? opt.squareMs : CFG.tankWalkMs); tank.dashed = false; tank.at = null; tank.movedAt = now;
    holdKey(tank.side);
  };
  // ปิดหรือรีเฟรชหน้ากลางคัน อย่าทิ้งปุ่มเดินค้างไว้
  window.addEventListener('pagehide', releaseKey);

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
    if (!self.id || area() !== LAB || self.area !== LAB || !settings().dash || tank.phase || tank.held) { targetAt = now; return; } // Templar dash เองระหว่างเดินซ้ายขวา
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
      const accept = document.getElementById('revive-accept'); // เพื่อนชุบมา แต่ตั้งเกมให้ถามก่อน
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
      #wipeLimit,#followDist,#swapFew{width:36px}
      .swap{display:flex;align-items:center;gap:6px;white-space:nowrap} .hunt .swap select{flex:1;min-width:0;margin:0}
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
      <div class="last" id="runs" title="ของตัวละครนี้ตัวเดียว นับใหม่วันจันทร์ เที่ยงคืน ชั้นที่เลือกเหลือ 0 หัวหน้าจะไม่พาเข้า"></div>
      <div class="note" id="payNote">💰 ตายหมดตี้จะกดเกิดจุดเดิมเอง เสีย Silver ของตัวนี้</div>
      <label title="เปิด Auto เฉพาะตอนตีในห้องแล็บ บอสตายแล้วปิด Auto ไว้จนกว่าจะเข้าแล็บรอบใหม่ อยากใช้ Auto ที่แมพอื่นให้ปิด toggle นี้ก่อน">เช็ค Auto<input type="checkbox" id="checkAuto"></label>
      <label title="ตายในห้องแล็บ กดเกิดจุดเดิมให้ทุกครั้ง เสีย Silver ของตัวนี้">เกิดจุดเดิมเอง<input type="checkbox" id="priest"></label>
      <label for="wipeLeave"><span class="grow">ตายหมดตี้ครบ <input type="number" id="wipeLimit" min="1" max="99" aria-label="ตายหมดตี้กี่ครั้งจึงออก"> ครั้ง ออก</span><b class="count" id="wipeCount" title="จำนวนครั้งที่ตายหมดตี้ในรอบนี้"></b><input type="checkbox" id="wipeLeave"></label>
      <label title="ในห้องแล็บ ตอนเดินและไม่มีเป้าหมายขึ้น จะ dash ไปทางที่กำลังเดินทุกครั้งที่คูลดาวน์หมด ส่งคำสั่งไปที่เกมโดยตรง">💨 Auto Dash<input type="checkbox" id="dash"></label>
      <label title="ใช้ในห้องแล็บตอนเล่นอาชีพ Templar ถึงมอนแล้วเดินซ้าย 1.5 วินาที ขวา 1.5 วินาที ไม่หยุด พร้อม dash ใช้ Grand Light ทันทีที่คูลดาวน์หมด และ Shield Sacrificial Strike ทุก 5 วินาที สลับไปจนเหลือ 6 ตัวหรือน้อยกว่า (มี Cleric หรือ Nekobaku อยู่: 10 ตัว และตีสองตัวนี้ก่อน) แล้วเลิกเดินให้ Auto ตี ระหว่างกดเดินเกมไม่ให้ Auto ตีหรือใช้สกิลอื่น">🛡️ Templar เดินซ้ายขวา<input type="checkbox" id="tank"></label>
      <label id="squareRow" title="เปิด: เดินเป็นสี่เหลี่ยม ซ้าย ขึ้น ขวา ลง ด้านละตามวินาทีที่เลือก กลับมาที่มุมเริ่มทุกรอบ ปิด: เดินซ้ายขวาแบบเดิม อย่างอื่นเหมือนกันหมด">◻️ เดินเป็นสี่เหลี่ยม<input type="checkbox" id="square"></label>
      <div class="tabs" id="sides" role="group" aria-label="เดินสี่เหลี่ยมด้านละกี่วินาที" title="เดินด้านละกี่วินาที ด้านขวาและลงเดินจนกลับถึงมุมเริ่ม จึงอาจนานกว่านี้เล็กน้อย">${CFG.tankSquareGoMs.map((ms) => `<button type="button" data-ms="${ms}">${ms / 1000} วิ</button>`).join('')}</div>
      <label id="stallRow" title="เปิด: เดินไป 21 วินาที (Grand Light 3 รอบ) แล้วมอนไม่ลดเลย หยุดยืนราว 8 วินาทีให้ใช้ Grand Light อีก 2 รอบ แล้วเดินต่อ ใช้ได้ทั้งเดินซ้ายขวาและสี่เหลี่ยม ปิด: เดินต่อไม่หยุด">⏸️ มอนไม่ลด 21 วิ หยุดยืน<input type="checkbox" id="stallStand"></label>
      <div class="hunt" id="tankBox" title="มอนในจอเหลือเท่านี้หรือน้อยกว่า (1-6 ตัว) เปลี่ยนเป็นอาชีพที่เลือก เริ่มนับหลังเดินซ้ายขวาไปแล้ว 10 วินาที มอนหมดแล้วกลับเป็น Templar และเดินขึ้นเล็กน้อย"><div class="swap">เหลือ <input type="number" id="swapFew" min="1" max="6" aria-label="มอนเหลือกี่ตัวจึงเปลี่ยนอาชีพ"> ตัว เป็น
        <select id="swapJob" aria-label="อาชีพที่จะเปลี่ยนไปเมื่อมอนเหลือน้อย"></select></div><small id="tankText"></small></div>
      <label for="follow" id="followRow" title="ใช้ในห้องแล็บ สำหรับตัวที่ไม่ตีมอน ไกลกว่าที่ตั้งจะเปิด Auto เดินตาม ถึงระยะแล้วปิด Auto ยืนรอ หัวตี้เข้ามาใกล้กว่านั้นจะถอยออก หีบขึ้นแล้วเดินไปเปิดตามปกติ"><span class="grow">👣 ตามหัวตี้ ห่าง <input type="number" id="followDist" min="3" max="60" aria-label="ทิ้งระยะห่างจากหัวตี้กี่พิกัด"> พิกัด</span><input type="checkbox" id="follow"></label>
      <div class="last" id="followText"></div>
      <label title="ใช้ตอนตีในห้องแล็บขณะ Auto เปิด ทุกอาชีพ เป้าเป็น Leader และยังมีตัวธรรมดาในจอ จะกด Ctrl เปลี่ยนไปตัวธรรมดา เหลือแต่ Leader แล้วจึงตี มาก่อนลำดับตีมอน">👑 ตี Leader ทีหลัง<input type="checkbox" id="lateLead"></label>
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
    get('swapJob').onchange = (e) => { save({ swapJob: e.target.value }); tank.stay = false; tank.swapAt = 0; e.target.blur(); render(); };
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
    for (const tab of root.querySelectorAll('#sides button')) tab.onclick = () => { save({ squareMs: Number(tab.dataset.ms) }); tab.blur(); render(); };
    get('swapFew').onchange = (e) => { save({ swapFew: Math.max(1, Math.min(CFG.tankFewerMax, Math.round(Number(e.target.value)) || CFG.tankFewer)) }); tank.stay = false; tank.swapAt = 0; e.target.blur(); render(); };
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
    const jobs = opt.tank ? swapJobs() : [];
    if (opt.swapJob && !jobs.some(([id]) => id === opt.swapJob)) jobs.push([opt.swapJob, jobName(opt.swapJob)]);
    const jobsDrawn = `${self.id}|${jobs.join()}`;
    if (get('swapJob').dataset.drawn !== jobsDrawn) {
      get('swapJob').dataset.drawn = jobsDrawn;
      get('swapJob').replaceChildren(new Option('ไม่เปลี่ยนอาชีพ', ''), ...jobs.map(([id, label]) => new Option(label, id)));
    }
    get('sides').style.display = opt.tank && opt.square ? '' : 'none';
    for (const tab of root.querySelectorAll('#sides button')) { tab.setAttribute('aria-pressed', String(Number(tab.dataset.ms) === opt.squareMs)); tab.disabled = !self.id; }
    if (root.activeElement !== get('swapFew')) get('swapFew').value = opt.swapFew;
    if (root.activeElement !== get('swapJob')) get('swapJob').value = opt.swapJob;
    get('tankBox').style.display = get('squareRow').style.display = get('stallRow').style.display = opt.tank ? '' : 'none';
    if (get('tankText').textContent !== tank.text) get('tankText').textContent = tank.text;
    get('huntAdd').disabled = !self.id;
    if (get('huntText').textContent !== hunt.text) get('huntText').textContent = hunt.text;
    get('wipeCount').textContent = String(wipes.count);
    // ลูกทีมไปตามชั้นที่หัวหน้าเลือก ไม่ต้องตั้ง
    get('floors').style.display = opt.role === 'member' ? 'none' : '';
    for (const tab of root.querySelectorAll('#floors button')) { tab.setAttribute('aria-pressed', String(Number(tab.dataset.floor) === opt.floor)); tab.disabled = !self.id; }
    const left = [1, 2].map((floor) => `ชั้น ${floor}: ${runsLeft(floor) ?? '?'}/${RUNS_MAX}`);
    const runsText = self.id ? `รอบที่เหลือสัปดาห์นี้ ${left.join(' · ')}` : '';
    if (get('runs').textContent !== runsText) get('runs').textContent = runsText;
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
  setInterval(() => { if (panel) try { tankStep(); } catch (error) { releaseKey(); console.error('[Lab Loop]', error); } }, CFG.tankTickMs);
  setInterval(() => { if (panel) try { dashStep(); } catch (error) { console.error('[Lab Loop]', error); } }, CFG.dashTickMs);

  window.__labLoop = { state: () => ({ self: { id: self.id, area: self.area, depths: self.depths }, run, walk, position: position() }) };
})();
