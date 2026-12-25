// Lab Loop: วนลงดัน Clone Laboratory
// อ่านสถานะจากข้อความที่เกมได้รับอยู่แล้ว (อ่านอย่างเดียว) แล้วสั่งงานผ่านปุ่ม คีย์บอร์ด และมินิแมพของเกม ไม่ส่ง packet เอง
(() => {
  'use strict';
  if (window.__labLoop) return;

  // ---- ค่าที่ปรับได้ ----
  const CFG = {
    tickMs: 500,
    autoCheckMs: 3000, // เช็คปุ่ม Auto ทุกกี่ ms
    backToTownMs: 5000, // ออกจากห้องกลับมา Neon แล้วรอก่อนกด Space เริ่มรอบใหม่
    enterRetryMs: 5000, // หัวหน้ากดปุ่มพาเข้าซ้ำห่างกันเท่าไร
    descendRetryMs: 6000,
    selfReviveRetryMs: 3000, // พระ: กดเกิดจุดเดิมแล้วยังไม่ฟื้น กดซ้ำห่างกันเท่าไร
    reviveDelayMs: 2500, // รอก่อนชุบเพื่อน ให้เวลาพระลุกเอง จะได้ไม่เสียสิทธิ์
    reviveTurnMs: 3000, // คนถัดไปรอกี่ ms ก่อนชุบ กันทุกคนใช้สิทธิ์กับคนเดียวกัน
    reviveTryMs: 8000, // ให้เวลาเดินไปชุบ
    afterBossMs: 3000, // บอสตายแล้วรอก่อนเดินไปกล่อง
    walkRetryMs: 2500, // ไม่ขยับนานเท่านี้ ให้คลิกมินิแมพใหม่
    openHoldMs: 2500, // กดเปิดหีบแล้วหยุดนิ่งรอเกมตอบ
    chestReach: 60, // ระยะห่างจากกล่อง (พิกเซลในแมพ) ที่จะกด Space
    rewardWaitMs: 8000, // กล่องเปิดแล้วนานเท่านี้ยังไม่มีหน้าต่างรับของ ให้เตือน (ไม่ออกจากห้องเอง)
    claimDelayMs: 3000, // หีบชั้น 2: หน้าต่างรับของขึ้นแล้วรอก่อนกดรับทั้งหมด
    floorOneLeaveMs: 3000, // โหมดลงแค่ชั้น 1: รับของแล้วรอก่อนกดออก
    floorOneNoRewardMs: 15000, // โหมดลงแค่ชั้น 1: ไม่มีหน้าต่างรับของเลย ให้ออก (ของที่ยังไม่รับเกมส่งเข้าเมล)
    claimConfirmMs: 3000, // กดรับแล้วหน้าต่างต้องปิดและไม่เด้งกลับมานานเท่านี้ จึงนับว่ารับสำเร็จ
    claimSlowMs: 10000, // กดรับแล้วเด้งกลับหลายครั้ง (กระเป๋าเต็ม) เว้นระยะกดใหม่
    allDeadLeaveMs: 20000, // ตายหมดทั้งตี้ ไม่มีใครชุบได้
    allDeadReviveMs: 2000, // ตายครบทุกคนแล้วรอเท่านี้ ทุกตัวจะได้กดเกิดพร้อมกัน
    skillRange: 185, // Sanctity of Life ใช้ได้ในระยะ 200
    skillRetryMs: 1000, // กดสกิลชุบซ้ำ คูลดาวน์ให้เกมคุมเอง
    skillGiveUpMs: 20000, // กดต่อเนื่องนานเท่านี้ยังไม่ติด (นานกว่าคูลดาวน์ของเกม) แปลว่าติดอย่างอื่น
    skillStuckMs: 12000, // เดินไปชุบแต่ไม่ใกล้ขึ้นเลยนานเท่านี้ ถือว่าไปไม่ถึง
    skillPauseMs: 10000, // ชุบคนไหนไม่ติดหรือเดินไปไม่ถึง ข้ามคนนั้นนานเท่านี้
    npcRange: 380, // เกมให้คุยกับดร.เวกาได้ในระยะ 420
  };
  const LAB = 'clonelab';
  const TOWN = 'neon';
  const NPC = { x: 1536, y: 1600 }; // ดร.เวกา
  const MAP_WIDTH = { [LAB]: 6144, [TOWN]: 3072 };
  const ZOOMS = [1, 1.5, 2, 3, 4];

  // ---- อ่านข้อมูลจาก WebSocket ----
  let self = {};
  let socket = null;
  let heardAt = 0; // เวลาที่ได้ข้อความล่าสุดจากเกม ใช้ดูว่ายังต่อกับเซิร์ฟเวอร์อยู่
  const partyAt = new Map(); // ตำแหน่งของคนในปาร์ตี้
  const heal = { count: 0, revives: null }; // จำนวนที่ตัวนี้ชุบในรอบนี้
  const onMessage = (ws, data) => {
    if (ws === socket) heardAt = Date.now();
    if (typeof data !== 'string' || !/"(self|unset|cdRows|party|partyRows)"/.test(data)) return;
    let msg;
    try { msg = JSON.parse(data); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    if (msg.partyRows?.reset) partyAt.clear();
    for (const m of [...(msg.party?.members || []), ...(msg.partyRows?.members || [])]) {
      if (m?.id) partyAt.set(m.id, { ...partyAt.get(m.id), ...(Number.isFinite(m.x) && { x: m.x }), ...(Number.isFinite(m.y) && { y: m.y }) });
    }
    // เกมเริ่มคูลดาวน์สกิลชุบเมื่อร่ายสำเร็จเท่านั้น
    if (msg.cdRows?.set?.divineprotection) heal.count += 1;
    const hasSelf = msg.self && typeof msg.self === 'object' && !Array.isArray(msg.self);
    if (!hasSelf && !Array.isArray(msg.unset)) return;
    // ย้ายแมพ เกมจะเปิด socket ใหม่และส่งข้อมูลเต็มมาอีกครั้ง
    if (ws !== socket) { if (!hasSelf) return; socket = ws; self = {}; }
    if (hasSelf) Object.assign(self, msg.self);
    // ปุ่มชุบของดัน สิทธิ์ลดลงคือชุบสำเร็จ
    const left = self.depths?.revives;
    if (Number.isFinite(left)) { if (heal.revives !== null && left < heal.revives) heal.count += heal.revives - left; heal.revives = left; }
    for (const key of msg.unset || []) delete self[key];
  };
  const NativeWebSocket = window.WebSocket;
  window.WebSocket = new Proxy(NativeWebSocket, {
    construct(target, args, newTarget) {
      const ws = Reflect.construct(target, args, newTarget);
      try { ws.addEventListener('message', (event) => onMessage(ws, event.data)); } catch {}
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
  const press = (action, fallback) => {
    let code = fallback;
    try { code = JSON.parse(localStorage.getItem('pixelrpg.keybinds.v1'))?.key?.[action] || fallback; } catch {}
    const key = code === 'Space' ? ' ' : code.replace(/^Key/, '').toLowerCase();
    const fire = (type) => document.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
    fire('keydown');
    setTimeout(() => fire('keyup'), 60);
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
    if (button && !button.disabled && isAuto() !== on) button.click();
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

  let walk = null;
  const OFFSETS = [[0, 0], [0, 48], [-48, 0], [48, 0], [0, -48]];
  const walkTo = (map, target) => {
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
  const SWITCHES = ['priest', 'healer', 'payRevive', 'floorOne'];
  const settings = () => {
    const saved = (self.id && readAll()[self.id]) || {};
    // role: 'leader' | 'member' | '' (ปิด) ค่าจากเวอร์ชันก่อนเก็บเป็น on + leader
    const role = saved.role ?? (saved.on ? (saved.leader ? 'leader' : 'member') : '');
    const opt = { role, size: saved.size ?? 6 };
    for (const name of SWITCHES) opt[name] = saved[name] === true;
    return opt;
  };
  const save = (patch) => {
    if (!self.id) return;
    const all = readAll();
    all[self.id] = { ...settings(), ...patch };
    try { localStorage.setItem(STORE, JSON.stringify(all)); } catch {}
  };

  // ---- ขั้นตอนในเมือง ----
  let lastPlace = '';
  let leftLabAt = 0;
  const townStep = (opt) => {
    run = newRun();
    if (self.deadUntil) return 'ตายอยู่ใน Neon Sprawl กดเกิดเองก่อน';
    if (isAuto()) setAuto(false); // กันเดินหนี NPC
    const yes = document.getElementById('lr-yes');
    if (ready(yes)) { if (due('ready', 1000)) yes.click(); return 'กดพร้อมแล้ว'; }
    if (shown(document.getElementById('lab-ready-window'))) return 'รอทุกคนกดพร้อม';
    const me = position();
    if (!me) return 'รอพิกัดตัวละคร';
    if (dist(me, NPC) > CFG.npcRange) { walkTo(TOWN, NPC); return 'เดินกลับไปหาดร.เวกา'; }
    if (opt.role !== 'leader') return 'รอหัวหน้าพาเข้า';
    const enter = document.getElementById('dungeon-enter');
    if (!shown(document.getElementById('dungeon-window'))) {
      const wait = CFG.backToTownMs - (Date.now() - leftLabAt);
      if (wait > 0) return `กลับมาแล้ว เริ่มรอบใหม่ใน ${Math.ceil(wait / 1000)} วิ`;
      if (due('talk', 3000)) press('action', 'Space');
      return 'กด Space คุยกับดร.เวกา';
    }
    if (!ready(enter)) return 'รอเพื่อนกลับมาครบ';
    // "พาปาร์ตี้ 6 คนเข้า… · Lv.165" เลขก่อนจุดคือจำนวนคน ถ้าไม่มีเลขคือเข้าคนเดียว
    const count = Number(enter.textContent.split('·')[0].match(/\d+/)?.[0] || 1);
    if (count < opt.size) return `ปาร์ตี้มี ${count} คน ตั้งไว้ ${opt.size} คน`;
    if (due('enter', CFG.enterRetryMs)) enter.click();
    return 'กดพาปาร์ตี้เข้าแล้ว';
  };

  // ---- ขั้นตอนในดัน ----
  const newRun = () => ({ chestSeenAt: 0, openClickedAt: 0, openedAt: 0, claimedAt: 0, claims: 0, rewardSeenAt: 0, floorTwoAt: 0, floorOneClaimedAt: 0, allDeadAt: 0, deadSeen: {}, reviving: null, fallen: {}, skill: null, skipped: {} });
  let run = newRun();

  const bossChest = () => (self.depths?.floor === 2 ? (self.depths.chests || []).find((c) => c.tier === 'boss') : null);
  const isFloorTwoReward = () => !!(run.openClickedAt || bossChest()?.opened);
  // จำการกดรับของ ไม่ว่า extension หรือคนเป็นคนกด แยกหีบชั้น 1 กับชั้น 2
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element) || !event.target.closest('#chest-reward-claim')) return;
    if (area() !== LAB) return;
    if (!isFloorTwoReward()) { run.floorOneClaimedAt = Date.now(); return; }
    run.claimedAt = Date.now(); run.claims += 1;
  }, true);

  const leave = () => {
    const ask = document.getElementById('dungeon-leave-ask');
    if (shown(ask)) { if (due('leaveYes', 1500)) ask.querySelector('.pw-btn.blue')?.click(); return; }
    const door = [...document.querySelectorAll('.dbar-leave')].find(ready);
    if (door && due('leave', 3000)) door.click();
  };

  // ลำดับชุบของพระ: Plague Doctor, Swordsman, Wicked Necromancer แล้วค่อยอาชีพอื่น
  const jobOf = (id) => {
    const row = [...document.querySelectorAll('#party-panel .party-member')]
      .find((el) => el.dataset.pick === id || [...el.querySelectorAll('[data-revive]')].some((b) => b.dataset.revive === id));
    return row ? `${row.querySelector('.party-job')?.textContent || ''} ${row.querySelector('.party-face')?.getAttribute('style') || ''}`.toLowerCase() : '';
  };
  const isCleric = (id) => /cleric|acolyte/.test(jobOf(id));
  const reviveRank = (id) => {
    const at = [/plague/, /sword/, /necromancer/].findIndex((re) => re.test(jobOf(id)));
    return at < 0 ? 3 : at;
  };

  // พระชุบ: เฝ้าดูคนในปาร์ตี้ ใครล้มก็เดินไปหาแล้วกดปุ่ม ✚ ในรายชื่อปาร์ตี้ (เลือกคนนั้นและร่าย Sanctity of Life)
  let healStoppedAuto = false;
  const healStep = () => {
    const now = Date.now();
    const row = (id) => [...document.querySelectorAll('#party-panel .party-member[data-pick]')].find((el) => el.dataset.pick === id);
    const members = new Map((self.depths?.members || []).map((m) => [m.id, m]));
    const ids = [...document.querySelectorAll('#party-panel .party-member[data-pick]')]
      .filter((el) => el.classList.contains('dead') || members.get(el.dataset.pick)?.dead || members.get(el.dataset.pick)?.hp === 0)
      .map((el) => el.dataset.pick);
    for (const id of Object.keys(run.fallen)) if (!ids.includes(id)) delete run.fallen[id];
    for (const id of ids) run.fallen[id] ??= now;
    if (run.skill && !ids.includes(run.skill.id)) { run.skill = null; walk = null; }
    // พระอีกคนอาจกำลังลุกเอง รอดูก่อน
    const id = ids.filter((each) => now - (run.skipped[each] ?? -Infinity) >= CFG.skillPauseMs && (!isCleric(each) || now - run.fallen[each] >= CFG.reviveDelayMs)).sort((a, b) => reviveRank(a) - reviveRank(b))[0];
    if (!id) { run.skill = null; return ''; }
    if (run.skill?.id !== id) { run.skill = { id, at: now, best: Infinity, casts: 0, castAt: 0, firstAt: 0 }; walk = null; }
    const pause = () => { run.skipped[id] = now; run.skill = null; walk = null; return ''; };
    const name = members.get(id)?.name || 'เพื่อน';
    // เลือกคนนี้ค้างไว้ในรายชื่อปาร์ตี้
    if (!row(id)?.classList.contains('picked') && due('pick', 1000)) row(id)?.click();
    const me = position();
    const there = partyAt.get(id);
    if (me && Number.isFinite(there?.x) && Number.isFinite(there?.y) && dist(me, there) > CFG.skillRange) {
      const away = dist(me, there);
      if (away < run.skill.best - 32) { run.skill.best = away; run.skill.at = now; }
      if (now - run.skill.at > CFG.skillStuckMs) return pause();
      if (isAuto()) { setAuto(false); healStoppedAuto = true; }
      walkTo(LAB, there);
      return `พระชุบ: เดินไปหา ${name}`;
    }
    run.skill.at = now;
    if (isAuto()) { setAuto(false); healStoppedAuto = true; } // ไม่ให้ Auto พาเดินออกไป
    run.skill.firstAt ||= now;
    if (now - run.skill.firstAt > CFG.skillGiveUpMs) return pause();
    if (now - run.skill.castAt >= CFG.skillRetryMs) {
      const button = row(id)?.querySelector('button[data-revive]');
      if (!button) return '';
      run.skill.casts += 1; run.skill.castAt = now;
      button.click();
    }
    return `พระชุบ: กำลังชุบ ${name}`;
  };
  const healWarning = () => (Object.values(run.skipped).some((at) => Date.now() - at < CFG.skillPauseMs) ? ' · ⚠️ ชุบไม่ติด เช็ค Sacred Feather, SP หรือระยะ' : '');

  const reviveStep = (depths, opt) => {
    const now = Date.now();
    const buttons = [...document.querySelectorAll('.dbar-member button[data-revive]')].filter(shown);
    if (opt.healer) buttons.sort((a, b) => reviveRank(a.dataset.revive) - reviveRank(b.dataset.revive));
    const ids = new Set(buttons.map((b) => b.dataset.revive));
    for (const id of Object.keys(run.deadSeen)) if (!ids.has(id)) delete run.deadSeen[id];
    for (const id of ids) run.deadSeen[id] ??= now;
    if (run.reviving && (!ids.has(run.reviving.id) || now - run.reviving.at > CFG.reviveTryMs)) run.reviving = null;

    const alive = (depths?.members || []).filter((m) => !m.dead && m.revives !== 0 && (m.here || m.id === self.id)).map((m) => m.id).sort();
    // คิวชุบนับเฉพาะคนที่ยังมีสิทธิ์ (คนละ 1 ครั้งต่อรอบ)
    const turn = Math.max(0, alive.indexOf(self.id));
    const waitFor = (id) => (opt.healer && !isCleric(id) ? 0 : CFG.reviveDelayMs + turn * CFG.reviveTurnMs);
    const target = run.reviving
      ? buttons.find((b) => b.dataset.revive === run.reviving.id)
      : buttons.find((b) => !b.disabled && now - run.deadSeen[b.dataset.revive] >= waitFor(b.dataset.revive)
        && now - (last[`revive:${b.dataset.revive}`] ?? -Infinity) > CFG.reviveTryMs * 2);
    if (!target || target.disabled) { run.reviving = null; return ''; }
    const id = target.dataset.revive;
    if (!run.reviving) { run.reviving = { id, at: now }; last[`revive:${id}`] = now; walk = null; }
    if (isAuto()) setAuto(false); // Auto จะแย่งเดินไปหามอนแทน
    if (due('reviveClick', 2000)) target.click(); // อยู่ไกล เกมจะเดินไปหาแล้วชุบเอง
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

  const labStep = (opt) => {
    const now = Date.now();
    const depths = self.depths;

    const claim = document.getElementById('chest-reward-claim');
    if (ready(claim)) {
      if (isFloorTwoReward()) {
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

    // ลงชั้น 2 คือการเปิดหีบชั้น 1 โหมดนี้จึงรับของแล้วออกเลย ไม่ตีต่อ
    const upstairs = bossChest();
    if (opt.floorOne && depths?.floor === 2 && (!upstairs || upstairs.locked)) {
      run.floorTwoAt ||= now;
      if (isAuto()) setAuto(false);
      if (!run.floorOneClaimedAt && now - run.floorTwoAt < CFG.floorOneNoRewardMs) return 'ลงแค่ชั้น 1: รอรับของ';
      const wait = run.floorOneClaimedAt ? CFG.floorOneLeaveMs - (now - run.floorOneClaimedAt) : 0;
      if (wait > 0) return `ลงแค่ชั้น 1: ออกใน ${Math.ceil(wait / 1000)} วิ`;
      leave();
      return 'ลงแค่ชั้น 1: ออกจากห้อง';
    }

    const rising = selfReviveStep(opt);
    // กดหลายครั้งแล้วไม่ฟื้น ให้ทำตามขั้นตอนของคนตายปกติต่อ (ยังกดซ้ำเรื่อยๆ)
    if (rising && selfRevives <= 3) return rising;

    if (self.deadUntil) {
      const accept = document.getElementById('revive-accept'); // พระชุบมา แต่ตั้งเกมให้ถามก่อน
      if (ready(accept)) { if (due('accept', 1500)) accept.click(); return 'เพื่อนชุบมา กดฟื้น'; }
      if (!depths || !partyWiped()) { run.allDeadAt = 0; return rising || 'ตายอยู่ รอเพื่อนชุบ'; }
      const chest = bossChest();
      if (chest && !chest.locked && !chest.spent && !run.claimedAt) return '⚠️ ตายอยู่ ยังไม่ได้รับของหีบชั้น 2 (ยังไม่ออกจากห้อง)';
      run.allDeadAt ||= now;
      if (now - run.allDeadAt < CFG.allDeadLeaveMs) return 'ไม่เหลือใครชุบแล้ว กำลังจะออก';
      leave();
      return 'ไม่เหลือใครชุบแล้ว ออกจากห้อง';
    }
    run.allDeadAt = 0;

    // ชุบมาก่อนทุกอย่าง: สกิลก่อน กดแล้วยังไม่ติดให้ใช้ปุ่มชุบของดันด้วย
    const healing = opt.healer && !run.reviving && ((run.skill?.casts >= 3 && reviveStep(depths, opt)) || healStep());
    if (healing) return healing;
    const reviving = reviveStep(depths, opt);
    if (reviving) return reviving;

    const floor = depths?.floor === 2 ? 2 : 1;
    if (floor === 1 && opt.role === 'leader') {
      const down = [...document.querySelectorAll('.dbar-action')].find(ready);
      if (down) { if (due('descend', CFG.descendRetryMs)) down.click(); return 'กดลงชั้น 2'; }
    }

    const boss = bossChest();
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
        leave();
        return 'รับของแล้ว ออกจากห้อง';
      }
      if (boss.spent) { leave(); return 'หีบครบโควตาแล้ว ไม่มีของให้รับ ออกจากห้อง'; }
      run.chestSeenAt ||= now;
      if (now - run.chestSeenAt >= CFG.afterBossMs) {
        const open = document.getElementById('depths-chest-open');
        if (ready(open)) { last.open = run.openClickedAt = now; open.click(); return 'กดเปิดหีบ'; }
        if (isAuto()) setAuto(false);
        const me = position();
        if (!me) return 'รอพิกัดตัวละคร';
        const away = dist(me, boss);
        if (away <= CFG.chestReach && due('space', 1500)) press('action', 'Space');
        // กด Space แล้วยังไม่ขึ้นหน้าต่าง ก็ขยับเข้าใกล้ต่อ
        walkTo(LAB, boss);
        return `เดินไปหีบชั้น 2 (อีก ${Math.round(away / 32)} ช่อง)`;
      }
    }

    if (due('auto', CFG.autoCheckMs) && !isAuto()) setAuto(true);
    return `กำลังตีชั้น ${floor}${opt.healer ? healWarning() : ''}`;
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
      .box{font:13px/1.5 system-ui,sans-serif;color:#eef;background:#141b28ee;border:1px solid #3a4d68;border-radius:8px;padding:8px 10px;width:230px;user-select:none}
      .head{font-weight:600;cursor:move;margin-bottom:4px} label{display:flex;justify-content:space-between;align-items:center;padding:3px 0;cursor:pointer}
      input[type=checkbox]{width:34px;height:18px;appearance:none;background:#445;border-radius:9px;position:relative;cursor:pointer;margin:0}
      input[type=checkbox]::after{content:"";position:absolute;left:2px;top:2px;width:14px;height:14px;border-radius:50%;background:#fff;transition:left .12s}
      input[type=checkbox]:checked{background:#2a9d5c} input[type=checkbox]:checked::after{left:18px}
      input[type=checkbox]:focus-visible{outline:2px solid #8cf} input[type=number]{width:44px;background:#0c111b;color:#eef;border:1px solid #3a4d68;border-radius:4px}
      .grow{flex:1} .count{margin-right:8px;color:#ffd86b;font-variant-numeric:tabular-nums}
      .update{display:block;width:100%;margin-top:6px;padding:4px 6px;font:inherit;color:#cfe0f5;background:#22304a;border:1px solid #3a4d68;border-radius:6px;cursor:pointer}
      .update:hover{background:#2c3f60} .update:focus-visible{outline:2px solid #8cf} .update.fresh{background:#2a9d5c;color:#fff}
      .status{margin-top:4px;color:#9fd8ff;min-height:20px}</style>
      <div class="box"><div class="head">🧬 Lab Loop</div>
      <label>👑 หัวหน้า<input type="checkbox" id="leader"></label>
      <label>ลูกทีม<input type="checkbox" id="member"></label>
      <label>พระ (เกิดจุดเดิม)<input type="checkbox" id="priest"></label>
      <label title="จำนวนครั้งที่ชุบสำเร็จในรอบนี้"><span class="grow">พระชุบ</span><b class="count" id="healCount"></b><input type="checkbox" id="healer"></label>
      <label>ตายหมดตี้ จ่ายเงินเกิดเอง<input type="checkbox" id="payRevive"></label>
      <label>ลงแค่ชั้น 1<input type="checkbox" id="floorOne"></label>
      <label id="sizeRow">เข้าเมื่อครบ (คน)<input type="number" id="size" min="1" max="6"></label>
      <div class="status" id="status"></div>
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
    for (const name of SWITCHES) get(name).onchange = (e) => { save({ [name]: e.target.checked }); e.target.blur(); render(); };
    get('size').onchange = (e) => { save({ size: Math.max(1, Math.min(6, Math.round(Number(e.target.value)) || 6)) }); e.target.blur(); render(); };
    // bridge.js บอกเวอร์ชัน และบอกเมื่อ extension ถูกอัปเดตแล้วแต่หน้านี้ยังเป็นของเก่า
    let replaced = false;
    document.addEventListener('labloop:version', (e) => {
      const info = JSON.parse(e.detail);
      replaced = info.replaced;
      get('update').textContent = replaced ? 'อัปเดตแล้ว กดเพื่อรีเฟรชหน้านี้' : `🔄 อัปเดต · v${info.version}`;
      get('update').classList.toggle('fresh', replaced);
    });
    get('update').onclick = (e) => {
      e.target.blur();
      if (replaced) location.reload();
      else document.dispatchEvent(new CustomEvent('labloop:open-update'));
    };
    document.dispatchEvent(new CustomEvent('labloop:hello'));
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
    for (const name of SWITCHES) { get(name).checked = opt[name]; get(name).disabled = !self.id; }
    get('healCount').textContent = String(heal.count);
    get('sizeRow').style.display = opt.role === 'leader' ? '' : 'none';
    if (root.activeElement !== get('size')) get('size').value = opt.size;
    if (status !== undefined && get('status').textContent !== status) get('status').textContent = status;
  };

  const step = () => {
    if (!self.id) return 'รอข้อมูลจากเกม (ถ้าอยู่ในเกมแล้ว ให้รีเฟรชหน้า)';
    const opt = settings();
    const here = area();
    if (here === LAB || here === TOWN) {
      if (here === TOWN && lastPlace === LAB) leftLabAt = Date.now();
      if (here === LAB && lastPlace !== LAB) { run = newRun(); heal.count = 0; heal.revives = self.depths?.revives ?? null; }
      lastPlace = here;
    }
    // ไม่ได้เลือกหัวหน้าหรือลูกทีม จะเกิดเองหรือชุบเพื่อนให้อย่างเดียว ไม่ทำขั้นตอนอื่น
    if (!opt.role && (opt.priest || opt.payRevive || opt.healer)) {
      if (here !== LAB) return 'รอเข้าห้องแล็บ (ยังไม่เลือกหัวหน้าหรือลูกทีม)';
      const status = selfReviveStep(opt) || (opt.healer && !self.deadUntil && healStep());
      if (status) return status;
      if (healStoppedAuto && !self.deadUntil) { healStoppedAuto = false; setAuto(true); } // ชุบเสร็จ เปิด Auto คืน
      return `เฝ้าดูอยู่ในห้องแล็บ (ยังไม่เลือกหัวหน้าหรือลูกทีม)${opt.healer ? healWarning() : ''}`;
    }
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

  window.__labLoop = { state: () => ({ self: { id: self.id, area: self.area, depths: self.depths }, run, walk, position: position() }) };
})();
