// =============================================================
//  Farm City - ชาวเมือง AI (0.22)
//  · ทุก 3 วันในเกม ขอ "บทของทั้งเมือง" จาก Gemini ครั้งเดียว (ผ่าน Supabase Edge Function farmcity-ai ที่ถือคีย์ไว้)
//    ได้: คำพูดของแต่ละคน (เน้นว่าต้องการอะไร ขาดอะไร ตรงไหน จากข้อมูลจริงของบ้านแต่ละหลัง) · บทสนทนาระหว่างชาวเมือง · ความจำใหม่
//    (0.22.2 เลิกทำหนังสือพิมพ์ ตามที่เจ้าของเกมขอ ปุ่มเดิมกลายเป็นกระดานประกาศ D.board)
//  · ผู้เล่นแตะชาวเมือง → "คุยด้วย" → แชทได้ (นับโควตาต่อวัน)
//  · ใช้ได้เฉพาะตอนล็อกอิน ออนไลน์ และเปิดหน้าเกมอยู่ · อย่างอื่นทั้งหมด (ไม่ล็อกอิน เน็ตหลุด โควตาหมด) = ประโยคที่เขียนไว้แบบเดิม
//  · AI แค่ "พูด" ไม่เปลี่ยนตัวเลขในเกม · เก็บในเซฟ: S.ai = { on, mem, log, script, chat, use }
// =============================================================
(function () {
  const D = FC.D, G = FC.G;
  const AI = (FC.AI = {});
  const CFG = (AI.CFG = {
    days: 3,          // บทหนึ่งชุดใช้กี่วันในเกม (1 วัน = 4 นาที → ขอราว 5 ครั้งต่อชั่วโมงเล่น)
    people: 30,       // ส่งชาวเมืองไปให้ AI เขียนบทไม่เกินเท่านี้คน
    gap: 40,          // วินาที: เว้นระหว่างการขอบทแต่ละครั้งอย่างน้อย
    failGap: 180,     // วินาที: ขอไม่สำเร็จ (เน็ต/เซิร์ฟเวอร์) รอเท่านี้ก่อนลองใหม่
    limitGap: 1800,   // วินาที: โควตาหมด / ยังไม่ติดตั้ง รอนานหน่อย
    chatKeep: 8,      // จำบทสนทนาล่าสุดกับแต่ละคนไว้กี่ข้อความ
    memKeep: 4,       // ความจำต่อคน
  });
  let busy = false, chatBusy = false, nextTry = 0;
  AI.status = 'idle'; // idle | busy | ok | off | nologin | limit | global | fail | setup | nokey
  AI.left = null;     // แชทเหลือกี่ข้อความวันนี้ (จากเซิร์ฟเวอร์ครั้งล่าสุด)

  const st = () => {
    const S = G.S;
    if (!S.ai || typeof S.ai !== 'object') S.ai = {};
    const a = S.ai;
    if (a.on === undefined) a.on = true;
    a.mem = a.mem || {}; a.log = a.log || []; a.chat = a.chat || {}; a.use = a.use || { calls: 0, tin: 0, tout: 0 };
    return a;
  };
  AI.state = st;
  AI.isOn = () => !(FC.V && FC.V.on); // (0.24) ดูเมืองเพื่อน: ไม่ใช้ AI // (0.22.3) เจ้าของเกม: ไม่ต้องให้เลือก เปิดตลอด (เซฟเก่าที่เคยปิดไว้ก็กลับมาเปิด) · ใช้ได้เมื่อล็อกอิน
  AI.signed = () => !!(FC.C && FC.C.signedIn && FC.C.signedIn());
  AI.usable = () => AI.isOn() && AI.signed() && !(FC.C && FC.C.disabled);
  AI.setOn = function () { st().on = true; G.markDirty(); nextTry = 0; }; // เหลือไว้ให้โค้ดเก่าเรียกได้ ไม่มีปุ่มปิดแล้ว

  // ---------------- บันทึกเหตุการณ์ (ให้ AI เขียนข่าวและความจำจากเรื่องจริง) ----------------
  function log(text) {
    if (!text) return;
    const a = st();
    a.log.push({ d: G.S.town.day, t: String(text).slice(0, 120) });
    if (a.log.length > 24) a.log.splice(0, a.log.length - 24);
  }
  AI.log = log;
  const nm = (c) => (c && c.name) || 'ชาวบ้าน';
  G.on('day', (r) => {
    if (!r) return;
    (r.events || []).forEach((e) => { if (e && e.k !== 'nospace' && e.text) log(e.text); });
    if (r.protest) log('ชาวเมืองออกมาประท้วงที่หน้าศาลาว่าการ');
    if (r.sick) log(`มีคนป่วย ${r.sick} คน`);
    if (r.gdp && r.gdp.v) log(`GDP ของเมือง ${r.gdp.v} (${r.gdp.g >= 0 ? 'เพิ่มขึ้น' : 'ลดลง'} ${Math.abs(Math.round((r.gdp.g || 0) * 100))}%)`);
  });
  G.on('family', (ev) => {
    (ev.born || []).forEach((b) => log(`${nm(b.c)} เกิดแล้ว${b.parent ? ' เป็นลูกของ' + nm(b.parent) : ''}`));
    (ev.grown || []).forEach((g) => log(`${nm(g.c)} โตเป็นผู้ใหญ่แล้ว`));
    (ev.moved || []).forEach((m) => log(`${nm(m.c)}${m.partner ? ' แต่งงานกับ' + nm(m.partner) + ' แล้ว' : ''} แยกไปอยู่บ้านของตัวเอง`));
    if (ev.festival) log('มีงานวัดประจำเมือง');
  });
  G.on('theft', (d) => { if (d && d.names && d.names.length) log(`มีขโมยขึ้นบ้านของ${d.names.slice(0, 3).join(' ')}`); else if (d && d.market) log('มีขโมยในตลาด'); });
  G.on('fire', (d) => { const c = d && d.o && G.S.citizens.find((q) => q.home === d.o.id); log(`ไฟไหม้บ้าน${c ? 'ของ' + c.name : ''}`); });
  G.on('fireout', (d) => { if (d && d.by) log('ดับไฟได้ทันเวลา ไม่มีใครเป็นอะไร'); });
  G.on('burnt', (d) => log(`บ้าน${d && d.names && d.names[0] ? 'ของ' + d.names[0] : ''}ถูกไฟไหม้จนพัง ครอบครัวต้องไปอยู่ที่อื่น`));
  G.on('levelup', (d) => log(`เมืองขึ้นเลเวล ${d.level}`));
  G.on('built', (d) => { const o = d && d.o; if (o && o.type !== 'house' && FC.UI && FC.UI.nameOf) log(`${FC.UI.nameOf(o)}สร้างเสร็จแล้ว`); });
  G.on('expro', (r) => { if (r && r.people && r.people.length) log(`เทศบาลเวนคืนบ้านของ${r.people[0]}`); });
  // (0.25) ท่าเรือ: สร้างเสร็จ / เรือสินค้ามา-ส่งครบ (ให้ชาวเมืองพูดถึงได้)
  G.on('place', (d) => { const o = d && d.o; if (o && (o.type === 'fishery' || o.type === 'port') && FC.UI && FC.UI.nameOf) log(`ท่านนายกสร้าง${FC.UI.nameOf(o)}ริมทะเล`); });
  G.on('ship', (d) => { if (d && d.k === 'arrive') log(`${d.ship.name}จาก${d.ship.from}มาจอดที่ท่าเรือ ขอซื้อผลผลิตของเมือง`); else if (d && !d.short) log(`ส่งผลผลิตขึ้น${d.ship.name}ครบ เรือออกไปแล้ว`); });
  G.on('tax', (d) => { const L = D.town.taxLevels[d.i]; if (L) log(`ท่านนายกปรับภาษีเป็นระดับ "${L.name}"`); });

  // ---------------- ข้อมูลเมืองที่ส่งให้ AI ----------------
  AI.jobTitle = function (c) {
    if (!c) return '';
    if (c.kid) return c.school ? 'นักเรียน' : 'เด็ก';
    if (c.job === 'farmer') return 'ชาวนา';
    if (c.job === 'rancher') {
      const pen = G.S.objects.find((o) => o.type === 'pen' && o.owner === c.id), A = pen && D.animals[pen.kind];
      return A ? A.job : 'คนเลี้ยงสัตว์';
    }
    if (c.work && D.jobs[c.job]) {
      if (c.job === 'hospital') return (FC.R.lookOf && FC.R.lookOf(c) === 'nurse' ? 'พยาบาล' : 'หมอ') + 'ที่โรงพยาบาล';
      if (c.job === 'shop') { const wp = G.byId(c.work); return wp && G.shopName ? 'คนขายของที่' + G.shopName(wp) : 'คนขายของ'; }
      return D.jobs[c.job].name;
    }
    return 'ว่างงาน กำลังหางาน';
  };
  function person(c) {
    const a = st(), h = G.byId(c.home);
    const fam = h && h.type !== 'condo' ? G.S.citizens.filter((q) => q.home === c.home && q.id !== c.id).slice(0, 3).map((q) => q.name + (q.kid ? ' (ลูก/เด็ก)' : '')) : [];
    return {
      id: c.id, name: c.name, kid: !!c.kid, job: AI.jobTitle(c),
      trait: c.job === 'farmer' && FC.E && FC.E.TRAIT_NAME ? FC.E.TRAIT_NAME[c.trait] || '' : '',
      home: h ? (h.type === 'condo' ? 'คอนโด' : h.shop ? 'ตึกแถว' : 'บ้านเลเวล ' + (h.lvl || 1)) : '',
      sick: !!(G.isSick && G.isSick(c)), edu: !!(G.educated && G.educated(c)), family: fam, mem: (a.mem[c.id] || []).slice(-CFG.memKeep),
      near: AI.nearOf(c), need: AI.needs(c, person.waterLow),
    };
  }
  AI.person = person;
  // (0.22.2) สิ่งที่คนนี้ขาดจริง ๆ ที่บ้านของตัวเอง (ให้ AI พูดว่าต้องการอะไร ตรงไหน) · เฉพาะเรื่องที่ปลดล็อกแล้ว
  AI.needs = function (c, waterLow) {
    const out = [], h = c && G.byId(c.home);
    if (!h) return out;
    const on = (k) => !G.factorOn || G.factorOn(k);
    const cov = (...types) => types.some((t) => D.services[t] && G.coveredBy(t, h.x, h.y));
    if (h.dmg && G.disName) out.push('บ้านเสียหายจาก' + G.disName(h.dmg.k) + ' รอซ่อมอยู่'); // (0.28)
    if (G.isSick && G.isSick(c)) out.push('กำลังป่วย');
    if (c.kid) { if (on('edu') && !cov('school')) out.push('ไม่มีโรงเรียนใกล้บ้าน'); }
    else if (G.hasJob && !G.hasJob(c)) out.push('ยังไม่มีงานทำ');
    if (on('health') && !cov('clinic', 'hospital')) out.push('ไม่มีคลินิกหรือโรงพยาบาลใกล้บ้าน');
    if (on('safety') && !cov('policebox', 'police')) out.push('ไม่มีตำรวจดูแลแถวบ้าน');
    if (on('power') && G.hasPower && !G.hasPower(h)) out.push('บ้านยังไม่มีไฟฟ้าใช้');
    if (on('leisure') && !(D.leisure || []).some((t) => cov(t))) out.push('ไม่มีสวนหรือที่เล่นใกล้บ้าน');
    if (waterLow && !(G.tapWater && G.tapWater(h))) out.push('น้ำไม่พอใช้ ต้องรอคิวบ่อน้ำ');
    if (G.clothOn && G.clothOn() && G.clothAge && D.cloth && G.clothAge(c) >= D.cloth.every) out.push('เสื้อผ้าเก่าแล้ว อยากได้ตัวใหม่');
    if (c.wantHome) out.push('อยากมีบ้านของตัวเอง');
    return out.slice(0, 4);
  };
  // สถานที่ใกล้บ้าน (ให้ AI พูดว่า "แถวไหน")
  const LANDMARK = ['market', 'hall', 'well', 'school', 'clinic', 'hospital', 'temple', 'park', 'playground', 'football', 'policebox', 'police', 'firestation', 'mill', 'textile', 'coop', 'college', 'waterplant', 'watertower', 'office', 'mall', 'stadium', 'amusement', 'university', 'airport', 'citytower'];
  AI.nearOf = function (c) {
    const h = c && G.byId(c.home);
    if (!h || !FC.UI || !FC.UI.nameOf) return '';
    let best = null, bd = 1e9;
    G.S.objects.forEach((o) => { if (!LANDMARK.includes(o.type)) return; const d = Math.abs(o.x - h.x) + Math.abs(o.y - h.y); if (d < bd) { bd = d; best = o; } });
    return best ? (bd <= 6 ? 'แถว' : 'ไกลจาก') + FC.UI.nameOf(best) : '';
  };
  AI.townCtx = function () {
    const S = G.S, t = S.town, a = st(), f = G.factors();
    const fname = (k) => (FC.UI && FC.UI.factName ? FC.UI.factName(k) : k);
    const ks = Object.keys(D.town.weights).filter((k) => f[k] !== undefined && G.factorOn(k)).map((k) => [k, f[k]]).sort((x, y) => x[1] - y[1]);
    const h = (S.gdp && S.gdp.hist) || [], last = h[h.length - 1];
    const L = D.town.taxLevels[t.tax];
    return {
      name: S.townName || '', day: t.day, level: S.level, pop: G.pop(), happy: t.H,
      mood: { happy: 'มีความสุข', ok: 'เฉย ๆ', complain: 'เริ่มบ่น', protest: 'กำลังประท้วง' }[G.mood()] || '',
      worst: ks.filter((x) => x[1] < 70).slice(0, 3).map(([k, v]) => `${fname(k)} ${v}/100`),
      good: ks.slice().reverse().filter((x) => x[1] >= 85).slice(0, 2).map(([k, v]) => `${fname(k)} ${v}/100`),
      gdp: last ? `GDP เมื่อวาน ${last.v} (${last.g >= 0 ? '+' : ''}${Math.round((last.g || 0) * 100)}%)` : 'ยังไม่มีข้อมูล GDP',
      tax: L ? 'ภาษี' + L.name : '', festival: !!(G.festivalToday && G.festivalToday()),
      events: a.log.slice(-12).map((e) => `วันที่ ${e.d}: ${e.t}`),
    };
  };
  function pickPeople() {
    person.waterLow = G.factors().water < 70; // คิดครั้งเดียวต่อรอบ
    const a = st(), res = G.residents();
    if (res.length <= CFG.people) return res;
    const withMem = res.filter((c) => (a.mem[c.id] || []).length), rest = res.filter((c) => !(a.mem[c.id] || []).length);
    rest.sort(() => Math.random() - 0.5);
    return withMem.slice(0, CFG.people).concat(rest).slice(0, CFG.people);
  }

  // ---------------- ขอบทของทั้งเมือง ----------------
  const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
  const arr = (v) => (Array.isArray(v) ? v : []);
  function addMem(id, text) {
    const a = st(), t = clip(text, 80);
    if (!t) return;
    const L = a.mem[id] || (a.mem[id] = []);
    if (L.includes(t)) return;
    L.push(t);
    if (L.length > CFG.memKeep) L.splice(0, L.length - CFG.memKeep);
  }
  function useAdd(u) { const a = st(); a.use.calls++; if (u) { a.use.tin += u.in || 0; a.use.tout += u.out || 0; } }
  AI.applyScript = function (j, day, days) {
    const a = st(), ids = new Set(G.S.citizens.map((c) => c.id));
    Object.keys(a.mem).forEach((k) => { if (!ids.has(+k)) delete a.mem[k]; });
    Object.keys(a.chat).forEach((k) => { if (!ids.has(+k)) delete a.chat[k]; });
    const lines = {};
    arr(j && j.people).forEach((p) => {
      if (!p || !ids.has(p.id)) return;
      const L = arr(p.lines).map((x) => clip(x, 70)).filter(Boolean).slice(0, 4);
      if (L.length) lines[p.id] = L;
    });
    const talks = arr(j && j.talks).map((tk) => ({
      a: tk && tk.a, b: tk && tk.b,
      lines: arr(tk && tk.lines).filter((l) => l && (l.who === 'a' || l.who === 'b')).map((l) => ({ who: l.who, text: clip(l.text, 80) })).filter((l) => l.text).slice(0, 6),
    })).filter((tk) => ids.has(tk.a) && ids.has(tk.b) && tk.a !== tk.b && tk.lines.length >= 2).slice(0, 8);
    a.script = { from: day, to: day + days, lines, talks, ti: 0, li: {} };
    delete a.paper; // (0.22.2) เลิกทำหนังสือพิมพ์
    arr(j && j.mem).slice(0, 8).forEach((m) => { if (m && ids.has(m.id)) addMem(m.id, m.text); });
    G.markDirty();
    if (FC.UI && FC.UI.aiChanged) FC.UI.aiChanged();
    return a.script;
  };
  function wantScript() {
    const a = st(), s = a.script, day = G.S.town.day;
    return !s || day >= s.to || day < s.from;
  }
  async function requestScript() {
    if (busy) return;
    busy = true; AI.status = 'busy';
    if (FC.UI && FC.UI.aiChanged) FC.UI.aiChanged();
    const day = G.S.town.day, days = CFG.days;
    let r = null;
    try {
      r = await FC.C.ai({ kind: 'script', days, town: AI.townCtx(), people: pickPeople().map(person) }, 70000);
    } catch (e) { r = { ok: false, offline: true }; }
    busy = false;
    handle(r, 'script');
    if (r && r.ok && r.json) {
      useAdd(r.usage);
      AI.applyScript(r.json, G.S.town.day >= day ? G.S.town.day : day, days);
      AI.status = 'ok'; nextTry = Date.now() + CFG.gap * 1000;
    } else if (r && r.ok) { AI.status = 'fail'; AI.lastErr = 'empty'; nextTry = Date.now() + CFG.failGap * 1000; }
    if (FC.UI && FC.UI.aiChanged) FC.UI.aiChanged(); // หน้าข่าวที่เปิดค้างอยู่ เปลี่ยนจาก "กำลังพิมพ์" เป็นผลจริง
  }
  // แปลงผลที่ไม่สำเร็จเป็นสถานะ + เวลารอก่อนลองใหม่
  AI.lastErr = ''; // รายละเอียดสั้น ๆ ของครั้งล่าสุดที่ไม่สำเร็จ (แสดงตัวเล็กในหน้าข่าว/แชท ใช้แจ้งผู้ดูแล)
  function handle(r, kind) {
    if (r && r.ok) { if (r.left != null && kind === 'chat') AI.left = r.left; AI.lastErr = ''; return; }
    AI.lastErr = !r ? 'no-response' : r.offline ? 'offline' : [r.why, r.status, r.model, r.err].filter((x) => x !== undefined && x !== null && x !== '').join(' · ').slice(0, 180) || 'unknown';
    const why = !r ? 'fail' : r.offline ? 'fail' : r.auth ? 'nologin' : r.why === 'user' || r.quota ? 'limit' : r.why === 'global' ? 'global' : r.why === 'setup' || r.setup ? 'setup' : r.why === 'nokey' ? 'nokey' : 'fail';
    if (kind === 'chat') { if (why === 'limit') AI.left = 0; return why; }
    AI.status = why;
    nextTry = Date.now() + (why === 'fail' ? CFG.failGap : CFG.limitGap) * 1000;
    return why;
  }
  AI.check = function () {
    if (!G.S || !G.S.town) return;
    if (!AI.isOn()) { AI.status = 'off'; return; }
    if (!AI.signed()) { AI.status = 'nologin'; return; }
    if (busy || Date.now() < nextTry) return;
    if (G.S.tut && !G.S.tut.done) return; // ระหว่างสอนเล่นไม่ใช้ AI
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (!G.residents().length || !wantScript()) return;
    requestScript();
  };
  AI.kick = () => { nextTry = 0; AI.check(); }; // ใช้ทดสอบ / ปุ่มลองใหม่
  setInterval(() => { try { AI.check(); } catch (e) { /* ไม่ให้ AI ทำเกมพัง */ } }, 3000);

  // ---------------- ให้ town.js เอาบทไปเล่น ----------------
  const live = () => { const s = st().script, d = G.S.town.day; return s && d >= s.from && d < s.to + 1 ? s : null; }; // ใช้ต่อได้อีก 1 วันระหว่างรอบทใหม่
  AI.lineFor = function (c) {
    const s = AI.isOn() && c ? live() : null, L = s && s.lines[c.id];
    if (!L || !L.length) return null;
    const i = (s.li[c.id] || 0) % L.length;
    s.li[c.id] = i + 1;
    return L[i];
  };
  AI.nextTalk = function (ok) {
    const s = AI.isOn() ? live() : null;
    if (!s || !s.talks.length) return null;
    for (let k = 0; k < s.talks.length; k++) {
      const i = (s.ti + k) % s.talks.length, tk = s.talks[i];
      if (tk.done || !ok(tk)) continue;
      s.ti = i + 1;
      return tk;
    }
    return null;
  };
  AI.talkDone = (tk) => { tk.done = true; };

  // ---------------- แชทกับชาวเมือง ----------------
  AI.history = (cid) => st().chat[cid] || [];
  AI.chatBusy = () => chatBusy;
  AI.chat = async function (cid, msg) {
    const a = st(), c = G.byIdCitizen ? G.byIdCitizen(cid) : G.S.citizens.find((q) => q.id === cid);
    msg = clip(msg, 160);
    if (!c || !msg || chatBusy) return { ok: false, why: 'busy' };
    if (!AI.usable()) return { ok: false, why: AI.isOn() ? 'nologin' : 'off' };
    const h = a.chat[cid] || (a.chat[cid] = []);
    const history = h.slice(-6);
    h.push({ me: true, t: msg });
    chatBusy = true;
    if (FC.UI && FC.UI.aiChanged) FC.UI.aiChanged();
    let r = null;
    person.waterLow = G.factors().water < 70;
    try { r = await FC.C.ai({ kind: 'chat', town: AI.townCtx(), person: person(c), history, msg }, 40000); } catch (e) { r = { ok: false, offline: true }; }
    chatBusy = false;
    const why = handle(r, 'chat');
    let reply = r && r.ok && r.json ? clip(r.json.reply, 220) : '';
    if (r && r.ok) useAdd(r.usage);
    if (reply) {
      h.push({ me: false, t: reply });
      if (r.json.mem) addMem(cid, r.json.mem);
    } else {
      h.pop(); // ส่งไม่สำเร็จ เอาข้อความออก ให้ลองใหม่ได้
    }
    if (h.length > CFG.chatKeep) h.splice(0, h.length - CFG.chatKeep);
    G.markDirty();
    if (FC.UI && FC.UI.aiChanged) FC.UI.aiChanged();
    return reply ? { ok: true, reply, left: AI.left } : { ok: false, why: why || (r && r.blocked ? 'blocked' : 'fail'), msg };
  };
})();
