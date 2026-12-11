// =============================================================
//  Farm City - ตรรกะเกม (ฟาร์ม + เมือง)
//  ไฟล์นี้ไม่วาดอะไรเลย ทำแค่ตัวเลขกับกฎ
// =============================================================
(function () {
  const D = FC.D, TC = D.town, E = FC.E;
  const G = (FC.G = {});
  let S = null;
  let occ = [];
  let pathSet = new Set(), pavedSet = new Set(), lampSet = new Set(); // (0.33) pavedSet = ช่องถนนที่ลาดยางแล้ว · (0.35) lampSet = ช่องที่มีเสาไฟถนน
  let dirty = false;
  let lastSave = 0;
  const listeners = {};

  G.on = function (ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); };
  function emit(ev, data) {
    (listeners[ev] || []).forEach((fn) => fn(data));
    if (ev !== 'change') (listeners.change || []).forEach((fn) => fn(ev));
    dirty = true;
  }

  const now = () => Date.now();
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const SIZES = { station: 2, cruise: 2, electric: 2, highway: 2, barn: 2, hall: 2, market: 2, coop: 2, mill: 2, hospital: 2, waterplant: 2, police: 2, firestation: 2, recycle: 2, school: 2, college: 2, park: 2, temple: 2, football: 2, textile: 2, condo: 2, solar: 2, gasplant: 2, hydro: 2, fishery: 2, port: 2, office: 2, mall: 2, stadium: 2, amusement: 2, university: 2, airport: 2, citytower: 2, reservoir: 2, agrilab: 2 };
  G.size = (type) => SIZES[type] || 1;
  G.isPath = (x, y) => pathSet.has(x + ',' + y);
  G.inMap = (x, y) => x >= 0 && y >= 0 && x < D.MAP_W && y < D.MAP_H;
  let plazaSet = new Set(), pierSet = new Set(), bridgeSet = new Set();
  G.isPlaza = (x, y) => plazaSet.has(x + ',' + y);
  G.isPier = (x, y) => pierSet.has(x + ',' + y);
  G.isWalk = (x, y) => G.isPath(x, y) || G.isPier(x, y);

  // ---------------- รูปร่างเกาะ ----------------
  const IS = D.island;
  G.islandR = function (th) {
    let r = IS.r0;
    for (const [f, a, ph] of IS.waves) r += a * Math.sin(f * th + ph);
    return r;
  };
  // ระยะจากจุดถึงขอบเกาะ (บวก = อยู่บนเกาะ)
  G.edge = function (gx, gy) {
    const dx = gx - IS.cx, dy = gy - IS.cy;
    return Math.max(G.islandR(Math.atan2(dy, dx)) - Math.hypot(dx, dy), G.isletEdge(gx, gy), G.snowEdge(gx, gy)); // (0.36) รวมเกาะเล็ก · (0.37) เกาะหิมะ
  };
  G.pondR = function (th, pd) {
    pd = pd || D.layout.ponds[0];
    const k = pd.seed || 0;
    return pd.r * (1 + 0.12 * Math.sin(2 * th + 1 + k) + 0.07 * Math.sin(3 * th + 2 - k));
  };
  G.isPond = function (x, y) {
    for (const pd of D.layout.ponds) {
      const dx = x + 0.5 - pd.cx, dy = y + 0.5 - pd.cy;
      if (Math.hypot(dx, dy) < G.pondR(Math.atan2(dy, dx), pd) + 0.45) return true;
    }
    return false;
  };
  // (0.36) เกาะเล็กมุมขวาบน: เป็นพื้นดินให้เห็นเสมอ แต่ "สร้างของได้" (isLand) หลังสะพานเสร็จ
  const ISL = D.islet;
  G.isletR = (th) => ISL.r * (1 + 0.08 * Math.sin(3 * th + 1) + 0.05 * Math.sin(5 * th + 2.2));
  G.isletEdge = (gx, gy) => { const dx = gx - ISL.cx, dy = gy - ISL.cy; return G.isletR(Math.atan2(dy, dx)) - Math.hypot(dx, dy); };
  G.mainEdge = (gx, gy) => { const dx = gx - IS.cx, dy = gy - IS.cy; return G.islandR(Math.atan2(dy, dx)) - Math.hypot(dx, dy); };
  G.isIslet = (x, y) => G.isletEdge(x + 0.5, y + 0.5) > 0.55 && G.mainEdge(x + 0.5, y + 0.5) <= 0.55;
  G.bridgeOpen = () => !!(S && S.mega && S.mega.bridge && S.mega.bridge.k >= D.mega.bridge.stages);
  // (0.37) เกาะหิมะทางขวา: เห็นตั้งแต่แรก สร้างของได้หลังสะพานไปเกาะหิมะเสร็จ
  const SNW = D.snow;
  G.snowR = (th) => { let r = 1; for (const [f, a, ph] of SNW.waves) r += a * Math.sin(f * th + ph); return SNW.r * r; };
  G.snowEdge = (gx, gy) => { const dx = gx - SNW.cx, dy = gy - SNW.cy; return G.snowR(Math.atan2(dy, dx)) - Math.hypot(dx, dy); };
  G.isSnow = (x, y) => G.snowEdge(x + 0.5, y + 0.5) > 0.55;
  G.nearSnow = (x, y) => G.snowEdge(x + 0.5, y + 0.5) > -1.6; // บนเกาะหิมะหรือชายฝั่ง (ใช้กับภาพ)
  G.snowOpen = () => !!(S && S.mega && S.mega.snowbridge && S.mega.snowbridge.k >= D.mega.snowbridge.stages);
  G.isLand = (x, y) => G.inMap(x, y) && G.edge(x + 0.5, y + 0.5) > 0.55 && !G.isPond(x, y) && (!G.isIslet(x, y) || G.bridgeOpen()) && (!G.isSnow(x, y) || G.snowOpen());
  G.isBeach = (x, y) => { const e = G.edge(x + 0.5, y + 0.5); return e <= 0.55 && e > -0.85; };
  const hsh = (a, b) => {
    let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };

  // ---------------- สร้างเกมใหม่ ----------------
  function newState() {
    const L = D.layout;
    const s = {
      v: 4,
      coins: D.start.coins,
      xp: 0,
      level: 1,
      xp27: 1, // (0.27) เมืองใหม่ไม่ต้องตัด XP
      items: Object.assign({}, D.start.items),
      barnCap: D.barn.startCap,
      barnUps: 0,
      bought: {},
      objects: [],
      orders: [],
      paths: L.path.map((p) => p.slice()),
      citizens: [],
      usedNames: [],
      nextId: 1,
      sound: true,
      seenIntro: false,
      tut: { step: 0 }, // (0.18) สอนเล่นแบบจับมือทำ (js/tutorial.js) · เซฟเก่าไม่มี = ไม่ขึ้น
      stats: { harvested: 0, ordersDone: 0, sold: 0 },
      town: {
        day: 1, time: 0, clock: 0,
        H: TC.startHappiness,
        tax: TC.startTax,
        market: Object.assign({}, D.start.market),
        buys: [], sold: 0, kinds: [],
        protestDays: 0,
        factors: null,
        report: null,
      },
      created: now(),
    };
    const add = (type, x, y, extra) => {
      const o = Object.assign({ id: s.nextId++, type, x, y }, extra || {});
      s.objects.push(o);
      return o;
    };
    const land = (x, y) => G.isLand(x, y);
    // ถนน ลานหิน (เฉพาะบนเกาะ)
    s.plaza = L.plaza.filter(([x, y]) => land(x, y)).map((p) => p.slice());
    const seen = new Set();
    s.paths = [];
    L.path.concat(s.plaza).forEach(([x, y]) => {
      const k = x + ',' + y;
      if (land(x, y) && !seen.has(k)) { seen.add(k); s.paths.push([x, y]); }
    });

    add('barn', L.barn[0], L.barn[1]);
    add('silo', L.silo[0], L.silo[1]);
    add('board', L.board[0], L.board[1]);
    add('hall', L.hall[0], L.hall[1]);
    add('market', L.market[0], L.market[1]);
    L.fields.forEach(([x, y]) => add('field', x, y, { crop: null, at: 0 }));
    L.houses.forEach((h, i) => {
      const o = add('house', h.at[0], h.at[1], { lvl: 1, b: 0, v: i * 2 + 1 });
      h.people.forEach((pi) => addCitizen(s, D.people[pi], o.id));
    });
    // ผังเมืองเริ่มต้น: โซนที่อยู่อาศัยรอบบ้านชุดแรก (ชาวเมืองมาสร้างบ้านเอง)
    s.zones = {};
    L.lots.concat(L.houses.map((h) => h.at)).forEach(([x, y]) => { if (land(x, y)) s.zones[x + ',' + y] = 'res'; });
    L.wells.forEach(([x, y]) => add('well', x, y));
    L.benches.forEach(([x, y]) => add('bench', x, y));
    L.hedges.forEach(([x, y]) => add('hedge', x, y));
    L.trees.forEach(([x, y], i) => add('tree', x, y, { kind: 'leafy', v: 1 + i }));
    L.flowers.forEach(([x, y], i) => add('flowers', x, y, { v: i }));
    placeCoast(s, add);
    genNature(s, add);
    s.nat37 = 1; // (0.37) ป่าบนเกาะหิมะมีแล้ว
    const v0 = D.people[0];
    s.orders = [{ who: v0.name, face: v0.face, items: [{ id: 'wheat', qty: 3 }], coins: 15, xp: 5 }, null, null];
    return s;
  }

  // ท่าเรือต่อจากปลายถนนหลัก + เรือ + ประภาคารบนแหลมด้านขวาของเกาะ
  function placeCoast(s, add) {
    const L = D.layout, px = L.pierX;
    const py = Math.max(...s.paths.filter((p) => p[0] === px).map((p) => p[1]));
    s.pier = [];
    for (let i = 1; i <= D.pierLen; i++) s.pier.push([px, py + i]);
    s.pier.forEach(([x, y], i) => add('pier', x, y, { i, last: i === s.pier.length - 1 }));
    add('boat', px + 1, py + D.pierLen - 1);
    const th = L.lighthouseAngle;
    let best = null;
    for (let d = 4; d < IS.r0 + 6; d += 0.25) {
      const x = Math.floor(IS.cx + Math.cos(th) * d), y = Math.floor(IS.cy + Math.sin(th) * d);
      if (G.mainEdge(x + 0.5, y + 0.5) > 0.9 && !G.isPath(x, y) && !s.paths.some((q) => q[0] === x && q[1] === y)) best = [x, y]; // (0.37) เกาะใหญ่เท่านั้น
    }
    if (best) add('lighthouse', best[0], best[1]);
  }

  // นอยส์ความถี่ต่ำ (กำหนดว่าตรงไหนเป็นป่าทึบ ตรงไหนเป็นทุ่งโล่ง)
  function fieldNoise(x, y, cell, seed) {
    const gx = x / cell, gy = y / cell, ix = Math.floor(gx), iy = Math.floor(gy);
    let fx = gx - ix, fy = gy - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const v = (a, b) => hsh(ix + a + seed * 31, iy + b + seed * 57);
    return (v(0, 0) * (1 - fx) + v(1, 0) * fx) * (1 - fy) + (v(0, 1) * (1 - fx) + v(1, 1) * fx) * fy;
  }

  // ป่า ต้นไม้ พุ่มไม้ ก้อนหิน รอบ ๆ เกาะ (สุ่มแบบคงที่ เหมือนเดิมทุกครั้ง)
  //   skip(x, y) = ช่องที่ไม่ต้องสร้าง (ใช้ตอนย้ายเซฟเก่า ไม่ให้ทับของเดิม)
  function genNature(s, add, skip) {
    const taken = new Set();
    const mark = (x, y) => taken.add(x + ',' + y);
    s.objects.forEach((o) => { const n = G.size(o.type); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) mark(o.x + i, o.y + j); });
    s.paths.forEach(([x, y]) => mark(x, y));
    // เว้นที่ว่างหน้ากระดานคำสั่งซื้อ ให้มองเห็นและแตะได้ง่าย
    s.objects.filter((o) => o.type === 'board').forEach((o) => [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]].forEach(([dx, dy]) => mark(o.x + dx, o.y + dy)));
    const busy = new Set(taken);
    const near = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => busy.has((x + dx) + ',' + (y + dy)));
    const O = D.SHIFT;
    for (let y = 0; y < D.MAP_H; y++) {
      for (let x = 0; x < D.MAP_W; x++) {
        if (taken.has(x + ',' + y) || (skip && skip(x, y))) continue;
        const e = G.edge(x + 0.5, y + 0.5);
        const r1 = hsh(x * 13 + 7, y * 17 + 3), r2 = hsh(x * 5 + 1, y * 9 + 11), r3 = hsh(x * 3 + 2, y * 7 + 5);
        if (!(e > 0.55) || G.isPond(x, y)) {
          // ก้อนหินบนชายหาด
          if (e > -0.5 && e <= 0.55 && r1 < 0.07 && !G.isPond(x, y)) { add('rock', x, y, { v: Math.floor(r3 * 6), beach: true }); mark(x, y); }
          continue;
        }
        if (G.isSnow(x, y)) {
          // (0.37) เกาะหิมะ: ป่าสนเป็นหย่อม ๆ หินโผล่จากหิมะ พุ่มไม้นิดหน่อย (ไม่มีไม้ผล)
          const fs = fieldNoise(x, y, 6, 7) * 0.7 + fieldNoise(x, y, 3, 8) * 0.3;
          let ps = G.snowEdge(x + 0.5, y + 0.5) < 2.2 ? 0.34 : fs > 0.54 ? 0.34 + (fs - 0.54) * 1.6 : 0.035 + fs * 0.1;
          if (near(x, y)) ps *= 0.18;
          if (r1 >= ps) continue;
          const v = Math.floor(r3 * 12);
          if (r2 < 0.7) add('tree', x, y, { kind: 'pine', v, wild: true });
          else if (r2 < 0.9) add('rock', x, y, { v });
          else add('bush', x, y, { v });
          mark(x, y);
          continue;
        }
        // เมืองเดิมกลางเกาะ: โล่ง / ป่าด้านหลังเมือง / นอกเมือง: ป่าทึบสลับทุ่งหญ้าตามนอยส์
        const ox = x - O, oy = y - O;
        const back = ox + oy < 22 && ox + oy > 2 && ox > -4 && oy > -4 && ox < 30 && oy < 30;
        const core = !back && ox >= 8 && ox <= 25 && oy >= 9 && oy <= 25;
        const town = ox >= 3 && ox <= 30 && oy >= 3 && oy <= 30;
        const fz = fieldNoise(x, y, 7, 1) * 0.7 + fieldNoise(x, y, 3, 2) * 0.3;
        const forest = !town && fz > 0.55;
        let p;
        if (e < 2.2) p = 0.5;
        else if (back) p = 0.62;
        else if (core) p = 0.05;
        else if (town) p = 0.26;
        else p = forest ? 0.3 + (fz - 0.55) * 1.5 : 0.03 + fz * 0.15;
        if (near(x, y)) p *= 0.18;
        if (r1 >= p) continue;
        const v = Math.floor(r3 * 12);
        if (back || e < 2.2 || forest) {
          if (r2 < 0.55) add('tree', x, y, { kind: 'pine', v, wild: true });
          else if (r2 < 0.8) add('tree', x, y, { kind: 'leafy', v: v % 4 === 1 ? 0 : v, wild: true });
          else if (r2 < 0.93) add('bush', x, y, { v });
          else add('rock', x, y, { v });
        } else {
          if (r2 < 0.3) add('tree', x, y, { kind: 'pine', v, wild: true });
          else if (r2 < 0.66) add('tree', x, y, { kind: 'leafy', v, wild: true });
          else if (r2 < 0.86) add('bush', x, y, { v });
          else add('rock', x, y, { v });
        }
        mark(x, y);
      }
    }
  }

  function addCitizen(s, p, home) {
    if (!p) {
      const free = D.people.filter((q) => !s.usedNames.includes(q.name));
      p = free.length ? pick(free) : newPerson(s, false);
    }
    s.usedNames.push(p.name);
    const c = { id: s.nextId++, name: p.name, face: p.face, kid: !!p.kid, shirt: pick(D.shirts), home };
    if (s.town && s.level >= D.cloth.level) c.cloth = s.town.day; // คนมาใหม่/เด็กเกิดใหม่มีเสื้อผ้าใหม่ติดตัวมา (0.13)
    s.citizens.push(c);
    return c;
  }

  // ชื่อใหม่ที่ยังไม่ซ้ำ (เด็กเกิดใหม่ / คู่แต่งงาน / ชื่อหลักใช้หมดแล้ว)
  function newPerson(s, kid) {
    const used = new Set(s.usedNames);
    const pool = kid ? D.babyNames : D.adultNames.concat(D.people.filter((q) => !q.kid).map((q) => q.name));
    let name = shuffle(pool.slice()).find((n) => !used.has(n));
    if (!name) {
      const base = pick(pool);
      let k = 2;
      while (used.has(base + ' ' + k)) k++;
      name = base + ' ' + k;
    }
    return { name, face: pick(kid ? [2, 3] : [0, 1, 4, 5, 6, 7]), kid: !!kid };
  }
  G.newPerson = (kid) => newPerson(S, kid);

  let zoneArr = [];
  function rebuild() {
    S.zones = S.zones || {};
    zoneArr = Object.keys(S.zones).map((k) => { const [x, y] = k.split(',').map(Number); return [x, y, S.zones[k]]; });
    pathSet = new Set(S.paths.map(([x, y]) => x + ',' + y));
    bridgeSet = new Set(G.bridgeOpen() ? G.bridgeTiles().map(([x, y]) => x + ',' + y) : []); // (0.36) สะพานไปเกาะเล็ก = ถนน
    if (G.snowOpen()) G.snowBridgeTiles().forEach(([x, y]) => bridgeSet.add(x + ',' + y)); // (0.37) สะพานไปเกาะหิมะ
    bridgeSet.forEach((k) => pathSet.add(k));
    plazaSet = new Set((S.plaza || []).map(([x, y]) => x + ',' + y));
    pierSet = new Set((S.pier || []).map(([x, y]) => x + ',' + y));
    // (0.33) ถนนลาดยาง: เก็บเฉพาะช่องที่ยังเป็นถนนอยู่ (รื้อถนน/ลานหินแล้ว ยางหายไปด้วย)
    if (S.pave) S.pave.tiles = S.pave.tiles.filter(([x, y]) => pathSet.has(x + ',' + y) && !plazaSet.has(x + ',' + y));
    pavedSet = new Set(((S.pave && S.pave.tiles) || []).map(([x, y]) => x + ',' + y));
    // (0.35) ไฟถนนอยู่ได้เฉพาะบนถนนลาดยาง (ถนนชำรุด/รื้อ = เสาไฟหายไปด้วย)
    if (S.lamps) S.lamps.tiles = S.lamps.tiles.filter(([x, y]) => pavedSet.has(x + ',' + y));
    lampSet = new Set(((S.lamps && S.lamps.tiles) || []).map(([x, y]) => x + ',' + y));
    occ = new Array(D.MAP_W * D.MAP_H).fill(null);
    S.objects.forEach((o) => {
      const n = G.size(o.type);
      for (let dx = 0; dx < n; dx++)
        for (let dy = 0; dy < n; dy++) occ[(o.y + dy) * D.MAP_W + (o.x + dx)] = o;
    });
    computeService();
  }

  // ---------------- ถนนของรัฐ: โซนจะพัฒนาได้ต้องมีถนนเชื่อมกับในเมืองไปถึง ----------------
  //   netSet = ถนนที่ต่อถึงศาลาว่าการ/ตลาด · farmNet = ที่นาที่เดินต่อจากถนนนั้นได้
  //   noRoad = กลุ่มช่องว่างในโซนที่ยังไม่มีถนนไปถึง (ไว้วาดป้ายเตือน)
  let netSet = new Set(), farmNet = new Set(), penNet = new Set(), noRoad = [];
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  // ถนนที่ต่อกันถึงช่องรอบศาลาว่าการ/ตลาด (pset = ชุดถนนที่จะคิด ใช้จำลองตอนรื้อถนนได้)
  function netFrom(pset) {
    const net = new Set();
    const q = [];
    S.objects.forEach((o) => {
      if (o.type !== 'hall' && o.type !== 'market') return;
      const n = G.size(o.type);
      for (let i = -1; i <= n; i++)
        for (let j = -1; j <= n; j++) {
          const x = o.x + i, y = o.y + j, k = x + ',' + y;
          if (pset.has(k) && !net.has(k)) { net.add(k); q.push([x, y]); }
        }
    });
    while (q.length) {
      const [x, y] = q.pop();
      N4.forEach(([dx, dy]) => {
        const k = (x + dx) + ',' + (y + dy);
        if (pset.has(k) && !net.has(k)) { net.add(k); q.push([x + dx, y + dy]); }
      });
    }
    return net;
  }
  // ที่นา/คอกสัตว์ที่ติดถนน แล้วต่อกันเป็นผืน (เดินทะลุกันไปได้)
  function chainNet(type) {
    const net = new Set(), fq = [];
    S.objects.forEach((o) => { if (o.type === type && roadOK(o.x, o.y)) { net.add(o.x + ',' + o.y); fq.push(o); } });
    while (fq.length) {
      const p = fq.pop();
      N4.forEach(([dx, dy]) => {
        const nb = G.objAt(p.x + dx, p.y + dy);
        if (nb && nb.type === type && !net.has(nb.x + ',' + nb.y)) { net.add(nb.x + ',' + nb.y); fq.push(nb); }
      });
    }
    return net;
  }
  function computeService() {
    netSet = netFrom(pathSet);
    farmNet = chainNet('plot');
    penNet = chainNet('pen'); // (0.15) คอกสัตว์ต่อกันถึงถนนก็ได้ เหมือนที่นา
    // กลุ่มช่องว่างในโซนที่ถนนยังไปไม่ถึง
    const lost = new Map();
    zoneArr.forEach(([x, y, k]) => { if (buildable(x, y) && !G.zoneServed(x, y, k)) lost.set(x + ',' + y, [x, y, k]); });
    const seen = new Set();
    noRoad = [];
    lost.forEach((c, key) => {
      if (seen.has(key)) return;
      const g = [], st = [c];
      seen.add(key);
      while (st.length) {
        const cur = st.pop();
        g.push(cur);
        N4.forEach(([dx, dy]) => {
          const kk = (cur[0] + dx) + ',' + (cur[1] + dy), nb = lost.get(kk);
          if (nb && nb[2] === c[2] && !seen.has(kk)) { seen.add(kk); st.push(nb); }
        });
      }
      g.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
      noRoad.push({ kind: c[2], cells: g, at: g[Math.floor(g.length / 2)] });
    });
  }
  const roadOK = (x, y) => N4.some(([dx, dy]) => netSet.has((x + dx) + ',' + (y + dy)));
  G.roadOK = roadOK;
  G.onNet = (x, y) => netSet.has(x + ',' + y);
  // ช่องในโซนนี้มีทางเข้าถึงไหม: บ้านต้องติดถนนที่ต่อถึงในเมือง · ที่นาติดถนนนั้น หรือติดที่นาที่ต่อถึงแล้ว
  G.zoneServed = function (x, y, kind) {
    if (roadOK(x, y)) return true;
    // โรงสีใช้ที่ 2×2 ขอแค่ช่องใดช่องหนึ่งติดถนน: แถวหลังที่ติดช่องโซนเดียวกันที่ติดถนนก็นับว่าถึง
    if (kind === 'ind') return N4.some(([dx, dy]) => G.zoneAt(x + dx, y + dy) === 'ind' && roadOK(x + dx, y + dy));
    if (kind === 'live') return N4.some(([dx, dy]) => penNet.has((x + dx) + ',' + (y + dy)));
    return kind === 'farm' && N4.some(([dx, dy]) => farmNet.has((x + dx) + ',' + (y + dy)));
  };
  G.noRoadAreas = () => noRoad;

  function fillOrders() {
    for (let i = 0; i < D.orders.slots; i++) if (!S.orders[i]) S.orders[i] = makeOrder();
  }

  G.init = function () {
    if (!(FC.V && FC.V.on)) claimOwner();
    S = load() || newState();
    G.S = S;
    fillOrders();
    rebuild();
    E.ensure(S, D);
    if (S.zoneFarmPending) {
      delete S.zoneFarmPending;
      G.paintZone('farm', D.layout.farmZone.filter(([x, y]) => G.objAt(x, y) ? G.objAt(x, y).type !== 'plot' : true));
    }
    G.grantFarmland();
    nature37();
    if (!(FC.V && FC.V.on)) { xpCarry(); pave33(); }
    clothInit();
    if (!S.town.buys.length && S.town.time === 0) scheduleBuys();
    econStart();
    assignJobs();
    dirty = true;
    if (S.migrated) { delete S.migrated; G.save(); }
  };

  // (0.27) เลเวลต่อถึง 20: เซฟที่ตันเลเวล 12 สะสม XP ไว้เกิน ให้เก็บได้เกือบถึงเลเวล 13 (ไม่กระโดดข้ามหลายเลเวล) · ทำครั้งเดียวต่อเซฟ
  function xpCarry() {
    if (S.xp27) return;
    S.xp27 = 1;
    const cap = D.levelXp[13] - D.xpCarry;
    if (S.level <= 12 && S.xp > cap) { S.xp = Math.max(D.levelXp[S.level], cap); S.level = Math.min(S.level, 12); }
    dirty = true;
  }
  G.xpCarry = xpCarry; // ใช้ทดสอบ
  // (0.33) ออฟฟิศที่ต่อเติมสูงแล้วก่อนมีถนนลาดยาง ยังสูงอยู่ (คนงานไม่ตกงาน) · หลังนี้ไปออฟฟิศใหม่ต้องติดถนนลาดยาง
  function pave33() {
    if (S.pave33) return;
    S.pave33 = 1;
    if (S.level >= D.office.bigLevel) S.objects.forEach((o) => { if (o.type === 'office') o.bigOk = 1; });
    dirty = true;
  }
  G.pave33 = pave33;
  // (0.37) เซฟก่อน 0.37 ไม่มีต้นไม้บนเกาะหิมะ (และเกาะเล็กของ 0.36) → ปลูกป่าให้ครั้งเดียว ไม่ทับของเดิม
  function nature37() {
    if (S.nat37) return;
    S.nat37 = 1;
    const isle = !G.bridgeOpen();
    const add = (type, x, y, extra) => { const o = Object.assign({ id: S.nextId++, type, x, y }, extra || {}); S.objects.push(o); return o; };
    genNature(S, add, (x, y) => !(G.snowEdge(x + 0.5, y + 0.5) > -0.6 || (isle && G.isletEdge(x + 0.5, y + 0.5) > -0.6 && G.mainEdge(x + 0.5, y + 0.5) <= -0.6)));
    rebuild();
    dirty = true;
  }
  G.nature37 = nature37;

  G.reset = function () {
    if ((FC.V && FC.V.on) || G.isStale()) return; // (0.24) ระหว่างดูเมืองเพื่อน · (0.25.1) หน้าเก่าที่ถูกหน้าใหม่แทนแล้ว
    try { localStorage.removeItem(D.SAVE_KEY); } catch (e) { /* ignore */ }
    S = newState();
    G.S = S;
    fillOrders();
    rebuild();
    E.ensure(S, D);
    scheduleBuys();
    econStart();
    assignJobs();
    emit('reset');
  };

  // ---------------- เซฟ / โหลด ----------------
  function load() {
    // (0.24) แวะดูเมืองเพื่อน: โหลดเมืองเพื่อนแทน และห้ามเซฟ (เมืองตัวเองใน localStorage ไม่ถูกแตะ)
    if (FC.V && FC.V.on) {
      saveLocked = true;
      const v = FC.V.save();
      if (v) { if (!v.zones) migrateZones(v); return v; }
      FC.V.abort('bad');
      return null;
    }
    try {
      const raw = localStorage.getItem(D.SAVE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (!(s && s.v === 4 && Array.isArray(s.objects) && s.town)) return null;
        if (!s.zones) migrateZones(s);
        return s;
      }
      const old = localStorage.getItem(D.OLD_SAVE_KEY);
      if (!old) return null;
      const s = JSON.parse(old);
      if (!s || s.v !== 3 || !Array.isArray(s.objects) || !s.town) return null;
      return migrate3(s);
    } catch (e) {
      return null;
    }
  }

  // เซฟก่อน 0.7: ที่ดินสร้างบ้าน → โซนที่อยู่อาศัย, บ้าน → โซนที่อยู่อาศัย, ที่ดินทำกิน → โซนเกษตร
  function migrateZones(s) {
    s.zones = {};
    s.objects.forEach((o) => {
      if (o.type === 'lot' || o.type === 'house') s.zones[o.x + ',' + o.y] = 'res';
      if (o.type === 'plot') s.zones[o.x + ',' + o.y] = 'farm';
    });
    s.objects = s.objects.filter((o) => o.type !== 'lot');
    if (s.farmGranted) s.zoneFarmPending = true; // ขยายโซนเกษตรรอบที่นาเดิมหลังโหลดเสร็จ
    s.migratedZones = true;
  }

  // ย้ายเซฟเกาะเล็ก (0.4) มาไว้กลางเกาะใหญ่: เลื่อนทุกอย่าง ต่อถนนไปท่าเรือใหม่ แล้วสร้างธรรมชาติรอบนอก
  function migrate3(s) {
    const d = D.SHIFT;
    const drop = (o) => o.type === 'pier' || o.type === 'boat' || o.type === 'lighthouse' || (o.type === 'rock' && o.beach);
    s.objects = s.objects.filter((o) => !drop(o));
    s.objects.forEach((o) => { o.x += d; o.y += d; });
    const mv = (arr) => (arr || []).map(([x, y]) => [x + d, y + d]);
    s.paths = mv(s.paths);
    s.plaza = mv(s.plaza);
    const used = new Set();
    s.objects.forEach((o) => { const n = G.size(o.type); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) used.add((o.x + i) + ',' + (o.y + j)); });
    const px = D.layout.pierX;
    const col = s.paths.filter((p) => p[0] === px).map((p) => p[1]);
    let y = col.length ? Math.max(...col) + 1 : Math.floor(IS.cy);
    while (y < D.MAP_H && G.isLand(px, y) && !used.has(px + ',' + y)) { s.paths.push([px, y]); y++; }
    const add = (type, x, yy, extra) => { const o = Object.assign({ id: s.nextId++, type, x, y: yy }, extra || {}); s.objects.push(o); return o; };
    placeCoast(s, add);
    const OI = D.oldIsland;
    const oldEdge = (gx, gy) => {
      const dx = gx - OI.cx, dy = gy - OI.cy, th = Math.atan2(dy, dx);
      let r = OI.r0;
      for (const [f, a, ph] of OI.waves) r += a * Math.sin(f * th + ph);
      return r - Math.hypot(dx, dy);
    };
    genNature(s, add, (x, yy) => oldEdge(x + 0.5, yy + 0.5) > -1.3);
    s.nat37 = 1;
    s.v = 4;
    s.migrated = true;
    migrateZones(s);
    return s;
  }
  let saveLocked = false;
  G.lockSave = () => { saveLocked = true; }; // ใช้ตอนสลับไปเซฟจากคลาวด์แล้วกำลังรีเฟรชหน้า (cloud.js) กันเกมเซฟทับ

  // (0.25.1) เปิดเกมได้ทีละหน้าต่าง: หน้าที่เปิดทีหลังเป็นเจ้าของเซฟ
  // หน้าเก่าที่ค้างไว้ (เช่น แท็บเมื่อคืน หรือแอปบนหน้าจอโฮมคู่กับแท็บ Chrome) ใช้ localStorage ร่วมกัน
  // ถ้าปล่อยให้เซฟ จะเอาเมืองรุ่นเก่าในหน่วยความจำทับเมืองล่าสุด ทั้งในเครื่องและบนคลาวด์ → หน้าเก่าหยุดเซฟ แล้วให้กดโหลดใหม่
  const OWNER_KEY = 'farmcity_owner';
  const myId = (() => { // ไม่ใช้ Math.random (ไม่ไปเลื่อนลำดับสุ่มของเกม/บททดสอบ)
    let r = '';
    try { const a = new Uint32Array(2); crypto.getRandomValues(a); r = a[0].toString(36) + a[1].toString(36); } catch (e) { r = String(Math.floor((typeof performance !== 'undefined' ? performance.now() : 0) * 1000)); }
    return r + now().toString(36);
  })();
  let stale = false;
  function claimOwner() { try { localStorage.setItem(OWNER_KEY, myId); } catch (e) { /* ignore */ } }
  G.isStale = function () {
    if (stale) return true;
    if (FC.V && FC.V.on) return false;
    let o = null;
    try { o = localStorage.getItem(OWNER_KEY); } catch (e) { return false; }
    if (!o || o === myId) return false;
    stale = true;
    saveLocked = true;
    emit('stale');
    return true;
  };
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', (e) => { if (e.key === OWNER_KEY && e.newValue && e.newValue !== myId && S) G.isStale(); });
  }

  G.save = function () {
    if (saveLocked || !S || (FC.V && FC.V.on) || G.isStale()) return;
    try {
      S.savedAt = now();
      localStorage.setItem(D.SAVE_KEY, JSON.stringify(S));
      dirty = false;
      lastSave = now();
    } catch (e) { /* ที่เก็บของเบราว์เซอร์ใช้ไม่ได้ เล่นต่อได้แต่ไม่เซฟ */ }
  };

  // ---------------- ตัวช่วย ----------------
  G.objAt = (x, y) => (G.inMap(x, y) ? occ[y * D.MAP_W + x] : null);
  G.byId = (id) => S.objects.find((o) => o.id === id);
  G.barnUsed = () => Object.values(S.items).reduce((a, b) => a + b, 0);
  G.count = (id) => S.items[id] || 0;
  G.unlocked = (cropId) => S.level >= D.crops[cropId].level;
  G.nextToRoad = (x, y) => G.isPath(x + 1, y) || G.isPath(x - 1, y) || G.isPath(x, y + 1) || G.isPath(x, y - 1);

  G.canPlace = function (type, x, y) {
    const n = G.size(type);
    for (let dx = 0; dx < n; dx++)
      for (let dy = 0; dy < n; dy++) {
        const tx = x + dx, ty = y + dy;
        if (!G.isLand(tx, ty) || G.objAt(tx, ty) || G.isPath(tx, ty)) return false;
      }
    if (type === 'lot' && !G.nextToRoad(x, y)) return false;
    if (type === 'plot' && !G.nextToRoad(x, y) && !G.nextToPlot(x, y)) return false;
    if (D.services[type] && !G.touchesRoad(type, x, y)) return false; // อาคารบริการต้องมีถนนเข้าถึง
    if (type === 'waterplant' && !G.nearPond(x, y, n, D.water.plantNear)) return false; // ต้องสูบน้ำจากบึง
    if (siteWhy(type, x, y)) return false; // (0.16) โรงไฟฟ้าพลังน้ำใกล้บึง กังหันลมใกล้ทะเล
    return true;
  };
  // (0.16) ที่ตั้งเฉพาะของโรงไฟฟ้า · คืนเหตุผลภาษาไทยถ้าไม่ได้
  function siteWhy(type, x, y) {
    const n = G.size(type), PWc = D.power;
    if (type === 'hydro' && !G.nearPond(x, y, n, PWc.pondNear)) return 'โรงไฟฟ้าพลังน้ำต้องอยู่ใกล้บึงน้ำ (ห่างไม่เกิน ' + PWc.pondNear + ' ช่อง) จะได้ใช้น้ำหมุนกังหัน';
    if (type === 'turbine' && !G.nearSea(x, y, n, PWc.coast)) return 'กังหันลมต้องอยู่ใกล้ทะเล (ห่างไม่เกิน ' + PWc.coast + ' ช่อง) ริมทะเลลมแรง';
    // (0.25) ท่าเรือต้องติดทะเล เรือจะได้เข้าเทียบท่า
    if (type === 'cruise' && !G.nearSea(x, y, n, D.port.coast)) return 'ท่าเรือสำราญต้องอยู่ริมทะเล (ห่างทะเลไม่เกิน ' + D.port.coast + ' ช่อง) เรือจะได้เข้าเทียบท่า'; // (0.36)
    if ((type === 'fishery' || type === 'port') && !G.nearSea(x, y, n, D.port.coast)) return (type === 'port' ? 'ท่าเรือสินค้า' : 'ท่าเรือประมง') + 'ต้องอยู่ริมทะเล (ห่างทะเลไม่เกิน ' + D.port.coast + ' ช่อง) เรือจะได้เข้าเทียบท่า';
    return null;
  }
  G.siteWhy = siteWhy;
  // มีทะเล/ชายหาดอยู่ห่างอาคาร n×n ที่ (x, y) ไม่เกิน r ช่องไหม (บึงน้ำไม่นับ)
  G.nearSea = function (x, y, n, r) {
    for (let i = x - r; i < x + n + r; i++) for (let j = y - r; j < y + n + r; j++) if (!G.inMap(i, j) || (G.edge(i + 0.5, j + 0.5) <= 0.55 && !G.isPond(i, j))) return true;
    return false;
  };
  // มีบึงน้ำอยู่ห่างอาคาร n×n ที่ (x, y) ไม่เกิน r ช่องไหม
  G.nearPond = function (x, y, n, r) {
    for (let i = x - r; i < x + n + r; i++) for (let j = y - r; j < y + n + r; j++) if (G.isPond(i, j)) return true;
    return false;
  };
  // อาคารขนาด n×n ที่ (x, y) มีถนนติดอย่างน้อยหนึ่งด้านไหม
  G.touchesRoad = function (type, x, y) {
    const n = G.size(type);
    for (let i = 0; i < n; i++)
      if (G.isPath(x + i, y - 1) || G.isPath(x + i, y + n) || G.isPath(x - 1, y + i) || G.isPath(x + n, y + i)) return true;
    return false;
  };
  G.nextToPlot = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const o = G.objAt(x + dx, y + dy); return !!o && o.type === 'plot'; });
  G.has = (type) => S.objects.some((o) => o.type === type);
  G.soldOut = (id) => { const it = G.shopItem(id); return !!(it && it.max && S.objects.filter((o) => o.type === id).length >= it.max); };

  // =============================================================
  //  ผังเมือง: ผู้เล่นวาดโซน ชาวเมืองมาสร้างเอง
  // =============================================================
  const wild = (o) => (o.type === 'tree' && o.wild) || o.type === 'bush' || (o.type === 'rock' && !o.beach);
  G.isWild = wild;
  G.zoneAt = (x, y) => (S.zones && S.zones[x + ',' + y]) || null;
  G.zoneList = () => zoneArr;
  // ช่องนี้ชาวเมืองสร้างของลงไปได้ไหม (ว่าง หรือมีแค่ต้นไม้/พุ่มไม้/หินป่า ที่ถางได้)
  const buildable = (x, y) => {
    if (!G.isLand(x, y) || G.isPath(x, y) || G.isPier(x, y)) return false;
    const o = G.objAt(x, y);
    return !o || wild(o);
  };
  G.buildable = buildable;
  // วาดโซนลงช่องนี้ได้ไหม (kind = res / farm / erase)
  G.canZone = function (kind, x, y) {
    if (!G.isLand(x, y) || G.isPath(x, y) || G.isPier(x, y)) return false;
    const o = G.objAt(x, y), z = G.zoneAt(x, y);
    if (kind === 'erase') return !!z && (!o || wild(o));
    if (z === kind) return false;
    if (!o || wild(o)) return true;
    return (kind === 'res' && ((o.type === 'house' && !o.shop) || o.type === 'condo')) || (kind === 'com' && ((o.type === 'house' && !!o.shop) || o.type === 'office'))
      || (kind === 'farm' && o.type === 'plot') || (kind === 'live' && o.type === 'pen') || (kind === 'ind' && (o.type === 'mill' || o.type === 'textile'));
  };
  G.zoneUnlocked = (kind) => kind === 'erase' || S.level >= D.zones[kind].level;
  G.paintZone = function (kind, cells) {
    if (!G.zoneUnlocked(kind)) return 0;
    let n = 0;
    cells.forEach(([x, y]) => {
      if (!G.canZone(kind, x, y)) return;
      if (kind === 'erase') delete S.zones[x + ',' + y];
      else S.zones[x + ',' + y] = kind;
      n++;
    });
    if (n) { rebuild(); emit('zone', { kind, n }); }
    return n;
  };
  // ช่องว่างในโซนที่อยู่อาศัยที่สร้างบ้านได้ (ต้องติดถนน)
  G.homeSpots = () => zoneArr.filter(([x, y, k]) => k === 'res' && buildable(x, y) && roadOK(x, y));
  // ช่องว่างในโซนเกษตร (นับเฉพาะที่ชาวนาเดินไปถึงได้: ติดถนนหรือติดที่นา หรือต่อกันเป็นผืน)
  G.farmSpots = () => zoneArr.filter(([x, y, k]) => k === 'farm' && buildable(x, y));
  // (0.15) ช่องว่างในโซนปศุสัตว์ (คอกติดถนน หรือติดคอกที่ต่อถึงถนน) · โซนพาณิชย์ (ตึกแถวต้องติดถนน)
  G.liveSpots = () => zoneArr.filter(([x, y, k]) => k === 'live' && buildable(x, y));
  G.shopSpots = () => zoneArr.filter(([x, y, k]) => k === 'com' && buildable(x, y) && roadOK(x, y));
  G.zoneStats = function () {
    const farmFree = G.farmSpots();
    const out = { res: 0, farm: 0, resFree: G.homeSpots().length, farmFree: farmFree.filter(([x, y]) => G.zoneServed(x, y, 'farm')).length };
    out.resNoRoad = zoneArr.filter(([x, y, k]) => k === 'res' && buildable(x, y) && !roadOK(x, y)).length;
    out.farmNoRoad = farmFree.length - out.farmFree;
    const liveFree = G.liveSpots();
    out.liveFree = liveFree.filter(([x, y]) => G.zoneServed(x, y, 'live')).length;
    out.liveNoRoad = liveFree.length - out.liveFree;
    out.comFree = G.shopSpots().length;
    out.comNoRoad = zoneArr.filter(([x, y, k]) => k === 'com' && buildable(x, y) && !roadOK(x, y)).length;
    out.shops = G.shopHouses().length;
    out.pens = S.objects.filter((o) => o.type === 'pen').length;
    out.ind = out.ind || 0;
    zoneArr.forEach(([, , k]) => { out[k] = (out[k] || 0) + 1; });
    const adults = G.residents().filter((c) => !c.kid);
    out.adults = adults.length;
    out.farmers = adults.filter((c) => c.job === 'farmer').length;
    out.ranchers = adults.filter((c) => c.job === 'rancher').length;
    out.jobless = adults.filter((c) => !G.hasJob(c)).length;
    return out;
  };
  function clearWild(x, y) {
    const o = G.objAt(x, y);
    if (o && wild(o)) S.objects = S.objects.filter((q) => q !== o);
  }

  G.fieldInfo = function (f) {
    if (!f.crop) return { state: 'empty', p: 0, left: 0 };
    const total = D.crops[f.crop].time * 1000;
    const el = now() - f.at;
    if (el >= total) return { state: 'ready', p: 1, left: 0 };
    return { state: 'growing', p: Math.max(0, el / total), left: Math.ceil((total - el) / 1000) };
  };

  // ---------------- ปลูก / เก็บ ----------------
  G.plant = function (f, crop, allowBuy) {
    if (!f || f.type !== 'field' || f.crop) return { ok: false };
    if (!G.unlocked(crop)) return { ok: false, msg: 'ยังไม่ปลดล็อก' };
    let paid = 0;
    if (G.count(crop) > 0) {
      S.items[crop]--;
      if (!S.items[crop]) delete S.items[crop];
    } else if (crop === D.FREE_CROP) {
      // ฟรีเสมอ
    } else if (allowBuy && S.coins >= D.crops[crop].price) {
      paid = D.crops[crop].price;
      S.coins -= paid;
    } else {
      return { ok: false, msg: allowBuy ? 'เหรียญไม่พอซื้อเมล็ด' : null };
    }
    f.crop = crop;
    f.at = now();
    emit('plant', { f, crop, paid });
    return { ok: true, paid };
  };

  G.harvest = function (f) {
    if (G.fieldInfo(f).state !== 'ready') return { ok: false };
    if (G.barnUsed() + D.YIELD > S.barnCap) return { ok: false, msg: 'โกดังเต็มแล้ว! เอาของไปวางขายที่ตลาด หรือขยายโกดังก่อนนะ' };
    const crop = f.crop, qty = Math.max(1, Math.round(D.YIELD * G.disYield())); // (0.28) ภัยแล้ง ผลผลิตน้อยลง
    S.items[crop] = G.count(crop) + qty;
    f.crop = null;
    f.at = 0;
    S.stats.harvested++;
    gdpAdd('farm', qty * E.P0(D, crop), true); // (0.19) นับเข้า GDP · เก็บเกี่ยวไม่ได้ XP แล้ว (XP มาจาก GDP ทุกเช้า)
    emit('harvest', { f, crop, qty, xp: 0 });
    return { ok: true, crop, qty, xp: 0 };
  };

  // ---------------- ของที่เก็บได้ (ป๊อบอัพให้แตะเก็บ) ----------------
  // แปลงที่สุกพร้อมกันและอยู่ติดกัน (พืชชนิดเดียวกัน) รวมเป็นกลุ่มเดียว
  G.readyGroups = function () {
    const ready = S.objects.filter((o) => o.type === 'field' && o.crop && G.fieldInfo(o).state === 'ready');
    const at = new Map(ready.map((f) => [f.x + ',' + f.y, f]));
    const seen = new Set(), groups = [];
    ready.forEach((f) => {
      if (seen.has(f)) return;
      const g = [], q = [f];
      seen.add(f);
      while (q.length) {
        const c = q.pop();
        g.push(c);
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
          const n = at.get((c.x + dx) + ',' + (c.y + dy));
          if (n && !seen.has(n) && n.crop === f.crop) { seen.add(n); q.push(n); }
        });
      }
      g.sort((a, b) => a.id - b.id);
      groups.push({ crop: f.crop, fields: g, key: g[0].id });
    });
    return groups;
  };
  function takeCoins(field) {
    const t = T(), n = t[field] || 0;
    if (n <= 0) return 0;
    t[field] = 0;
    S.coins += n;
    emit('coins', { gain: n });
    dirty = true;
    return n;
  }
  G.collectTill = () => takeCoins('till');
  G.collectTax = () => takeCoins('taxDue');

  // ---------------- โกดัง / ร้านค้า ----------------
  // (0.19) ราคาขายเข้าโกดัง = ราคาตลาดวันนี้ ÷ marketMult (ราคาขายส่ง) × q/(q + จำนวนที่ขายชนิดนี้ไปแล้ววันนี้)
  //   ของล้นตลาดราคาตก · ขายทีละมาก ๆ ราคาก็ลดลงเรื่อย ๆ (พ่อค้าคนกลางรับซื้อได้จำกัด) · พรุ่งนี้เริ่มใหม่
  const BS = D.barnSell;
  G.wholesale = (id) => (S.econ && S.econ.price[id] !== undefined ? S.econ.price[id] : E.P0(D, id)) / D.town.marketMult;
  G.soldToday = (id) => { const t = T(); return t.barnSold && t.barnSold.d === t.day ? t.barnSold[id] || 0 : 0; };
  G.sellQuote = function (id, qty) {
    const w = G.wholesale(id), n0 = G.soldToday(id);
    let sum = 0;
    for (let k = 0; k < qty; k++) sum += Math.max(BS.min, Math.round(w * BS.q / (BS.q + n0 + k)));
    return sum;
  };
  G.sell = function (id, qty) {
    qty = Math.min(qty, G.count(id));
    if (qty <= 0) return 0;
    const gain = G.sellQuote(id, qty);
    S.items[id] -= qty;
    if (!S.items[id]) delete S.items[id];
    const t = T();
    if (!t.barnSold || t.barnSold.d !== t.day) t.barnSold = { d: t.day };
    t.barnSold[id] = (t.barnSold[id] || 0) + qty;
    S.coins += gain;
    emit('coins', { gain });
    return gain;
  };

  G.barnUpgradePrice = () => D.priceOf(D.barn.basePrice, D.barn.growth, S.barnUps);
  G.upgradeBarn = function () {
    const price = G.barnUpgradePrice();
    if (S.coins < price) return false;
    S.coins -= price;
    S.barnCap += D.barn.step;
    S.barnUps++;
    emit('barn');
    return true;
  };

  G.shopItem = (id) => D.shop.find((s) => s.id === id);
  G.shopPrice = function (id) {
    const it = G.shopItem(id);
    return D.priceOf(it.basePrice, it.growth, S.bought[id] || 0);
  };
  G.buyAndPlace = function (id, x, y) {
    if (!G.shopItem(id)) return { ok: false, msg: 'ร้านค้าไม่มีของชิ้นนี้แล้ว' };
    const price = G.shopPrice(id);
    if (S.coins < price) return { ok: false, msg: 'เหรียญไม่พอ' };
    if (G.soldOut(id)) { const it = G.shopItem(id); return { ok: false, msg: it.max > 1 ? `${it.name}มีได้สูงสุด ${it.max} ${it.unit || 'แห่ง'}แล้ว` : 'มีได้แห่งเดียวในเมือง' }; }
    if (!G.canPlace(id, x, y)) {
      const free = G.isLand(x, y) && !G.objAt(x, y) && !G.isPath(x, y);
      const n = G.size(id);
      let roomy = true;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!G.isLand(x + i, y + j) || G.objAt(x + i, y + j) || G.isPath(x + i, y + j)) roomy = false;
      if (id === 'waterplant' && roomy && G.touchesRoad(id, x, y)) return { ok: false, msg: 'โรงผลิตน้ำประปาต้องอยู่ใกล้บึงน้ำ (ห่างไม่เกิน ' + D.water.plantNear + ' ช่อง) จะได้สูบน้ำมาทำประปา' };
      if (roomy && siteWhy(id, x, y)) return { ok: false, msg: siteWhy(id, x, y) };
      if (D.services[id] && roomy) return { ok: false, msg: G.shopItem(id).name + 'ต้องอยู่ติดถนน คนจะได้เดินทางไปได้' };
      const why = id === 'lot' && free ? 'ที่ดินสร้างบ้านต้องติดถนน'
        : id === 'plot' && free ? 'ที่ดินทำกินต้องติดถนน หรือติดที่ดินทำกินแปลงอื่น'
        : G.isIslet(x, y) && !G.bridgeOpen() ? 'เกาะเล็กยังข้ามไปไม่ได้ ต้องสร้างสะพานก่อน (โครงการใหญ่ ที่ศาลาว่าการ)' // (0.36)
        : G.inMap(x, y) && G.isSnow(x, y) && !G.snowOpen() ? 'เกาะหิมะยังข้ามไปไม่ได้ ต้องสร้างสะพานไปเกาะหิมะก่อน (โครงการใหญ่ เลเวล ' + D.mega.snowbridge.level + ')' // (0.37)
        : !G.isLand(x, y) ? 'ต้องวางบนพื้นดินของเกาะ' : 'วางตรงนี้ไม่ได้ มีของวางอยู่แล้ว';
      return { ok: false, msg: why };
    }
    S.coins -= price;
    S.bought[id] = (S.bought[id] || 0) + 1;
    if (id === 'road') {
      S.paths.push([x, y]);
      rebuild();
      emit('road', { x, y, price });
      return { ok: true, o: { id: -1, type: 'road', x, y } };
    }
    const o = { id: S.nextId++, type: id, x, y };
    if (id === 'field') Object.assign(o, { crop: null, at: 0 });
    else if (id === 'plot') Object.assign(o, { owner: null, crop: null });
    else o.v = S.nextId;
    if (id === 'tree') { o.kind = 'leafy'; o.v = 1 + (S.nextId % 3); }
    S.objects.push(o);
    rebuild();
    if (D.jobs[id]) assignJobs();
    if (D.services[id]) refreshCare();
    emit('place', { o, price });
    return { ok: true, o };
  };

  G.removeObj = function (o) {
    if (G.privateOwned(o)) return { ok: false, msg: 'เป็นของประชาชน ต้องเวนคืนและจ่ายค่าทดแทนก่อน' };
    if (D.fixedState.includes(o.type)) return { ok: false, msg: 'อันนี้รื้อไม่ได้ ย้ายได้อย่างเดียว' };
    const cost = o.type === 'tree' && !o.wild ? 0 : D.removeCost[o.type]; // (0.14) ต้นไม้ที่รัฐปลูกเองรื้อฟรี
    if (cost === undefined) return { ok: false };
    if (S.coins < cost) return { ok: false, msg: 'เหรียญไม่พอ' };
    S.coins -= cost;
    removeInternal(o);
    if (D.treeRemoveXp && ((o.type === 'tree' && o.wild) || o.type === 'rock')) G.addXp(D.treeRemoveXp); // ถางป่าได้ XP (0.19 ปิดแล้ว)
    return { ok: true };
  };
  function removeInternal(o) {
    S.objects = S.objects.filter((x) => x !== o);
    if (o.type === 'plot' && o.owner) {
      const f = S.citizens.find((c) => c.id === o.owner);
      if (f && !E.plotsOf(S, f.id).length) f.job = null; // ไม่เหลือที่ดินแล้ว
    }
    if (o.type === 'pen' && o.owner) {
      const f = S.citizens.find((c) => c.id === o.owner);
      if (f && f.job === 'rancher') f.job = null; // (0.15) ไม่มีคอกแล้ว ไปหางานใหม่
    }
    if (o.type === 'port' && S.port) { S.port.ship = null; S.port.next = 0; }
    if (o.type === 'cruise' && S.mega && S.mega.cruise) delete S.mega.cruise; // (0.36) รื้อท่าเรือสำราญ: งวดที่จ่ายแล้วหายไปด้วย // (0.25) รื้อท่าเรือสินค้า: เรือที่จอดอยู่ออกไป
    if (o.type === 'mill' || o.type === 'textile' || o.type === 'office') {
      // รื้อโรงสี/โรงทอผ้า/อาคารสำนักงาน (0.26): ลบโซนตรงนั้นด้วย นักลงทุนจะได้ไม่มาสร้างซ้ำ · คนงานกลับไปว่างงาน
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) delete S.zones[(o.x + i) + ',' + (o.y + j)];
    }
    rebuild();
    if (D.jobs[o.type] || o.shop) assignJobs();
    emit('remove', { o });
  }

  // =============================================================
  //  ย้าย รื้อ เวนคืน (0.14)
  //  ของรัฐ ย้าย/รื้อได้ทันทีไม่เสียเงิน · ของประชาชน (บ้าน ที่นาที่มีเจ้าของ โรงสี โรงทอผ้า) ต้องเวนคืน จ่ายค่าทดแทน
  // =============================================================
  const MOVABLE = new Set(['field', 'barn', 'silo', 'board', 'hall', 'market', 'well', 'bench', 'hedge', 'flowers', 'priceboard', 'coop']);
  G.privateOwned = (o) => !!o && ((o.type === 'house' && !o.abandoned) || (o.type === 'plot' && !!o.owner) || (o.type === 'pen' && !!o.owner)
    || o.type === 'mill' || o.type === 'textile' || o.type === 'condo' || o.type === 'office');
  G.movable = (o) => !!o && (MOVABLE.has(o.type) || !!D.services[o.type] || (o.type === 'tree' && !o.wild));
  G.demolishable = (o) => G.movable(o) && !D.fixedState.includes(o.type);
  // ย้ายของไปที่ (x, y) ได้ไหม (ไม่นับตัวมันเอง) · คืนเหตุผลถ้าไม่ได้
  G.moveCheck = function (o, x, y) {
    if (!G.movable(o)) return 'ย้ายอันนี้ไม่ได้';
    if (o.x === x && o.y === y) return 'อยู่ตรงนี้อยู่แล้ว';
    const n = G.size(o.type);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const tx = x + i, ty = y + j, q = G.objAt(tx, ty);
      if (!G.isLand(tx, ty)) return 'ต้องวางบนพื้นดินของเกาะ';
      if (G.isPath(tx, ty)) return 'วางทับถนนไม่ได้';
      if (q && q !== o) return 'วางตรงนี้ไม่ได้ มีของวางอยู่แล้ว';
    }
    if ((o.type === 'hall' || o.type === 'market')) {
      // ศาลาว่าการ/ตลาดเป็นจุดเริ่มของถนนในเมือง ต้องติดถนนที่ต่อกับในเมืองอยู่แล้ว
      let ok = false;
      for (let i = -1; i <= n && !ok; i++) for (let j = -1; j <= n && !ok; j++) if ((i < 0 || i >= n || j < 0 || j >= n) && netSet.has((x + i) + ',' + (y + j)) && (i === -1 || i === n) !== (j === -1 || j === n)) ok = true;
      if (!ok) return (o.type === 'hall' ? 'ศาลาว่าการ' : 'ตลาด') + 'ต้องติดถนนที่ต่อกับในเมือง';
    }
    if (D.services[o.type] && !G.touchesRoad(o.type, x, y)) return (G.shopItem(o.type) ? G.shopItem(o.type).name : 'อาคารบริการ') + 'ต้องอยู่ติดถนน คนจะได้เดินทางไปได้';
    if (o.type === 'waterplant' && !G.nearPond(x, y, n, D.water.plantNear)) return 'โรงผลิตน้ำประปาต้องอยู่ใกล้บึงน้ำ (ห่างไม่เกิน ' + D.water.plantNear + ' ช่อง)';
    if (siteWhy(o.type, x, y)) return siteWhy(o.type, x, y);
    return null;
  };
  G.canMove = (o, x, y) => !G.moveCheck(o, x, y);
  G.moveObj = function (o, x, y) {
    const why = G.moveCheck(o, x, y);
    if (why) return { ok: false, msg: why };
    const from = [o.x, o.y];
    o.x = x; o.y = y;
    rebuild();
    if (D.services[o.type]) refreshCare();
    emit('move', { o, from });
    return { ok: true, o };
  };

  // ---------- ถนน: รื้อได้ทันที (ไม่ได้เงินคืน) ----------
  // รื้อถนนช่องเหล่านี้แล้วอะไรจะไม่มีถนนต่อถึงในเมือง (ใช้เตือนก่อนรื้อ)
  G.roadImpact = function (cells) {
    const del = cells.filter(([x, y]) => pathSet.has(x + ',' + y)).map(([x, y]) => x + ',' + y);
    const after = new Set([...pathSet].filter((k) => !del.includes(k)));
    const net2 = netFrom(after);
    const touch = (net, o) => {
      const n = G.size(o.type);
      for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) {
        if ((i === -1 || i === n) === (j === -1 || j === n)) continue; // เฉพาะช่องที่ติดด้านข้าง ไม่นับมุม
        if (net.has((o.x + i) + ',' + (o.y + j))) return true;
      }
      return false;
    };
    const houses = [], places = [];
    // ช่องว่างในโซนที่จะไม่มีถนนต่อถึงแล้ว (ชาวเมือง/นักลงทุนจะยังมาสร้างไม่ได้ จนกว่าจะต่อถนนใหม่)
    const near = (net, x, y) => N4.some(([dx, dy]) => net.has((x + dx) + ',' + (y + dy)));
    const zcells = zoneArr.filter(([x, y]) => buildable(x, y) && !del.includes(x + ',' + y) && near(netSet, x, y) && !near(net2, x, y)).length;
    S.objects.forEach((o) => {
      const isHome = (o.type === 'house' && !o.abandoned) || o.type === 'condo';
      const isPlace = D.jobs[o.type] || D.services[o.type];
      if (!isHome && !isPlace) return;
      if (!touch(netSet, o) || touch(net2, o)) return;
      if (isHome) houses.push(o); else places.push(o);
    });
    return { n: del.length, houses, places, zcells };
  };
  G.removeRoads = function (cells) {
    const imp = G.roadImpact(cells);
    if (!imp.n) return imp;
    const del = new Set(cells.map(([x, y]) => x + ',' + y));
    S.paths = S.paths.filter(([x, y]) => !del.has(x + ',' + y));
    S.plaza = (S.plaza || []).filter(([x, y]) => !del.has(x + ',' + y));
    rebuild();
    emit('road', { removed: imp.n });
    return imp;
  };

  // ---------- เวนคืน: ค่าทดแทนตามที่เจ้าของขอ ----------
  const XP = D.expro;
  const r5 = (v) => Math.max(20, Math.round(v / 5) * 5);
  const ownerOf = (o) => {
    if (o.type === 'plot' || o.type === 'pen') return S.citizens.find((c) => c.id === o.owner) || null;
    if (o.type === 'house') {
      let fam = S.citizens.filter((c) => c.home === o.id);
      if (!fam.length) fam = S.citizens.filter((c) => c.moveTo === o.id); // บ้านใหม่ที่กำลังสร้างรอย้ายเข้า
      return fam.find((c) => !c.kid) || fam[0] || null;
    }
    return null; // โรงงานเป็นของนักลงทุน (ไม่ใช่ชาวเมือง)
  };
  G.exproOwner = ownerOf;
  // ราคาที่เจ้าของขอ + เหตุผล (ไม่สุ่ม เปิดดูกี่ครั้งก็ได้ราคาเดิม จนกว่าสภาพจะเปลี่ยน)
  G.exproQuote = function (o) {
    if (!G.privateOwned(o)) return null;
    const t = T(), owner = ownerOf(o), why = [];
    let base = 0, mul = 1;
    const pct = (m) => (m >= 1 ? '+' : '−') + Math.round(Math.abs(m - 1) * 100) + '%';
    if (o.type === 'house') {
      const fam = S.citizens.filter((c) => c.home === o.id);
      base = XP.house[o.lvl || 1] + XP.perPerson * fam.length;
      why.push(`บ้านเลเวล ${o.lvl || 1} อยู่ ${fam.length} คน ${base}`);
      const d = Math.max(0, t.day - (o.day || 1));
      const stay = Math.min(XP.stayMax, d * XP.stayDay);
      if (stay >= 0.05) { mul *= 1 + stay; why.push(`อยู่มา ${d} วัน ผูกพันกับบ้าน ${pct(1 + stay)}`); }
      if (o.b && o.b > t.clock) { mul *= XP.building; why.push(`บ้านยังสร้างไม่เสร็จ ${pct(XP.building)}`); }
      if (o.shop) { mul *= D.shops.expro; why.push(`ตึกแถว มี${G.shopName(o)}อยู่ชั้นล่าง ต้องปิดร้าน ${pct(D.shops.expro)}`); }
    } else if (o.type === 'pen') {
      const A = D.animals[o.kind];
      base = XP.pen;
      why.push(`${A ? A.pen : 'คอกสัตว์'} 1 คอก ${base}`);
      if (owner && owner.lossDays > 0) { mul *= XP.loss; why.push(`กำลังขาดทุน อยากเลิกอยู่แล้ว ${pct(XP.loss)}`); }
      const d = owner && owner.since !== undefined ? Math.max(0, t.day - owner.since) : 0;
      const stay = Math.min(XP.stayMax, d * XP.stayDay);
      if (stay >= 0.05) { mul *= 1 + stay; why.push(`เลี้ยงมา ${d} วัน ${pct(1 + stay)}`); }
    } else if (o.type === 'condo') {
      const n = S.citizens.filter((c) => c.home === o.id || c.moveTo === o.id).length;
      base = D.condo.price + D.condo.perPerson * n;
      why.push(`นักลงทุนสร้างคอนโดไปแล้ว ${D.condo.price}`);
      if (n) why.push(`มีคนอยู่ ${n} คน ต้องช่วยหาที่อยู่ใหม่ +${D.condo.perPerson * n}`);
      if (o.b && o.b > t.clock) { mul *= XP.building * 0.85; why.push(`ยังสร้างไม่เสร็จ ${pct(XP.building * 0.85)}`); }
    } else if (o.type === 'plot') {
      base = XP.plot;
      why.push(`ที่นา 1 แปลง ${base}`);
      if (o.crop) {
        const v = Math.round(E.P0(D, o.crop) * E.yieldOf(D, o.crop, G.has('coop')) * (o.mul || 1));
        base += v;
        why.push(`มี${D.crops[o.crop].name}ปลูกอยู่ +${v}`);
      }
      if (o.mul > 1) { mul *= XP.big; why.push(`แปลงใหญ่ ได้ผลผลิตดี ${pct(XP.big)}`); }
      if (owner && owner.lossDays > 0) { mul *= XP.loss; why.push(`กำลังขาดทุน อยากเลิกอยู่แล้ว ${pct(XP.loss)}`); }
      const d = owner && owner.since !== undefined ? Math.max(0, t.day - owner.since) : 0;
      const stay = Math.min(XP.stayMax, d * XP.stayDay);
      if (stay >= 0.05) { mul *= 1 + stay; why.push(`ทำนามา ${d} วัน ${pct(1 + stay)}`); }
    } else {
      base = XP[o.type];
      const w = S.citizens.filter((c) => c.work === o.id).length;
      why.push(`นักลงทุนลงทุนสร้าง${{ mill: 'โรงสี', textile: 'โรงทอผ้า', office: 'อาคารสำนักงาน' }[o.type] || 'โรงงาน'}ไปแล้ว ${base}`);
      if (o.b && o.b > t.clock) { mul *= XP.building * 0.85; why.push(`ยังสร้างไม่เสร็จ ${pct(XP.building * 0.85)}`); }
      if (w) why.push(`คนงาน ${w} คนจะตกงาน`);
    }
    if (owner && owner.trait && XP.trait[owner.trait] && XP.trait[owner.trait] !== 1) {
      mul *= XP.trait[owner.trait];
      why.push(`นิสัย${E.TRAIT_NAME[owner.trait]} ${pct(XP.trait[owner.trait])}`);
    }
    if (t.H < TC.complainAt) { mul *= XP.unhappy; why.push(`ชาวเมืองไม่พอใจรัฐอยู่ ขอแพงขึ้น ${pct(XP.unhappy)}`); }
    mul *= 0.93 + hsh(o.id, 77) * 0.14; // ใจคนไม่เท่ากัน ±7%
    if (o.haggle === 'ok') { mul *= 1 - XP.haggleCut; why.push(`ต่อรองแล้ว ยอมลดให้ ${pct(1 - XP.haggleCut)}`); }
    return { price: r5(base * mul), why, owner, who: owner ? owner.name : o.type === 'house' ? 'เจ้าของบ้าน' : 'นักลงทุน', haggle: o.haggle || null };
  };
  // ครอบครัวที่โดนเวนคืนบ้านจะไปไหน (ใช้บอกผู้เล่นก่อนกดยืนยัน): ซ่อมบ้านร้าง / สร้างบ้านใหม่ในโซนบ้าน / ย้ายออกจากเมือง
  function relocSpot(skip) {
    const ruin = S.objects.find((o) => o.type === 'house' && o.abandoned && !o.b && o !== skip && !S.citizens.some((c) => c.moveTo === o.id));
    if (ruin) return { ruin };
    const hall = S.objects.find((o) => o.type === 'hall');
    const spots = G.homeSpots().filter(([x, y]) => !skip || x !== skip.x || y !== skip.y)
      .map(([x, y]) => [x, y, hall ? Math.hypot(x - hall.x - 1, y - hall.y - 1) : 0]).sort((a, b) => a[2] - b[2]);
    if (spots.length) return { at: spots[0] };
    const room = skip && skip.type === 'house' ? condoRoom(S.citizens.filter((c) => c.home === skip.id).length) : null;
    return room ? { condo: room } : null; // (0.15) ไม่มีที่สร้างบ้าน: ย้ายเข้าคอนโดที่มีห้องว่าง
  }
  G.exproPlan = function (o) {
    const out = { people: [], workers: [], reloc: null, plotsLeft: null };
    if (o.type === 'house') {
      out.people = S.citizens.filter((c) => c.home === o.id);
      const r = relocSpot(o);
      out.reloc = !r ? 'leave' : r.ruin ? 'ruin' : r.condo ? 'condo' : 'build';
      if (o.shop) out.workers = S.citizens.filter((c) => c.work === o.id);
    } else if (o.type === 'plot') {
      const f = ownerOf(o);
      if (f) out.plotsLeft = E.plotsOf(S, f.id).length - 1;
    } else if (o.type === 'pen') {
      out.rancher = ownerOf(o);
    } else if (o.type === 'condo') {
      out.people = S.citizens.filter((c) => c.home === o.id || c.moveTo === o.id);
      out.rehome = rehomePlan(out.people.length, o);
    } else out.workers = S.citizens.filter((c) => c.work === o.id);
    return out;
  };
  const exproLog = (k, o) => { const t = T(); t.expro = (t.expro || []).filter((e) => e.day > t.day - XP.days).concat([{ day: t.day, k, type: o.type }]); };
  G.exproRecent = () => { const t = T(); return (t.expro || []).filter((e) => e.day > t.day - XP.days); };
  // ต่อรองราคา ได้ครั้งเดียวต่อที่ · ยอมไหมขึ้นกับนิสัย · ไม่ยอม = ไม่พอใจที่โดนกดราคา
  G.haggle = function (o) {
    if (!G.privateOwned(o) || o.haggle) return { ok: false, done: true };
    const owner = ownerOf(o);
    const chance = owner ? XP.haggleOk[owner.trait] || 0.4 : XP.haggleOk.investor;
    const yes = Math.random() < chance;
    o.haggle = yes ? 'ok' : 'no';
    if (!yes) exproLog('angry', o);
    emit('haggle', { o, ok: yes, who: owner ? owner.name : 'นักลงทุน', owner });
    return { ok: yes };
  };
  G.expropriate = function (o) {
    if (!G.privateOwned(o)) return { ok: false, msg: 'ไม่ต้องเวนคืน' };
    if (o.fire) return { ok: false, msg: 'บ้านกำลังไฟไหม้ ดับไฟก่อนนะ' };
    const q = G.exproQuote(o);
    if (S.coins < q.price) return { ok: false, msg: `เหรียญไม่พอ ต้องจ่ายค่าทดแทน ${q.price} เหรียญ` };
    const t = T(), owner = q.owner;
    S.coins -= q.price;
    if (owner) owner.wallet = (owner.wallet || 0) + q.price;
    const res = { ok: true, price: q.price, who: q.who, type: o.type };
    if (o.type === 'house') {
      const fam = S.citizens.filter((c) => c.home === o.id);
      S.citizens.forEach((c) => { if (c.moveTo === o.id) { delete c.moveTo; c.wantHome = true; } }); // คนที่รอย้ายเข้าบ้านนี้ กลับไปรอบ้านใหม่
      delete S.zones[o.x + ',' + o.y];
      S.objects = S.objects.filter((x) => x !== o);
      rebuild();
      const r = fam.length ? relocSpot(null) || (condoRoom(fam.length) ? { condo: condoRoom(fam.length) } : null) : null;
      if (r && r.condo) {
        fam.forEach((c) => { c.home = r.condo.id; });
        res.reloc = 'condo';
        res.h = r.condo;
      } else if (r) {
        let h;
        if (r.ruin) {
          h = r.ruin;
          h.abandoned = false; delete h.burnt;
          h.lvl = Math.max(1, o.lvl || 1);
          h.b = t.clock + TC.upgradeDays * D.DAY_LEN;
        } else {
          const [x, y] = r.at;
          clearWild(x, y);
          h = { id: S.nextId++, type: 'house', x, y, lvl: Math.max(1, o.lvl || 1), v: o.v || rnd(0, 99), b: t.clock + TC.buildDays * D.DAY_LEN };
          S.objects.push(h);
          rebuild();
        }
        h.day = t.day;
        fam.forEach((c) => { c.home = h.id; });
        res.reloc = r.ruin ? 'ruin' : 'build';
        res.h = h;
      } else if (fam.length) {
        // ไม่มีที่ว่าง: ครอบครัวย้ายไปอยู่กับญาติต่างเมือง (ไม่มีใครเจ็บ)
        S.citizens = S.citizens.filter((c) => !fam.includes(c));
        S.usedNames = S.usedNames.filter((n) => !fam.some((g) => g.name === n));
        forgetCitizens(fam);
        assignJobs();
        res.reloc = 'leave';
      }
      res.people = fam.map((c) => c.name);
      if (o.shop) { res.workers = S.citizens.filter((c) => c.work === o.id).length; assignJobs(); } // ร้านปิด คนขายของไปหางานใหม่
    } else if (o.type === 'pen') {
      delete S.zones[o.x + ',' + o.y];
      removeInternal(o);
      if (owner) { owner.job = null; owner.lossDays = 0; delete owner.lastProfit; assignJobs(); }
    } else if (o.type === 'condo') {
      const people = S.citizens.filter((c) => c.home === o.id || c.moveTo === o.id);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) delete S.zones[(o.x + i) + ',' + (o.y + j)];
      S.objects = S.objects.filter((x) => x !== o);
      rebuild();
      res.rehome = rehome(people);
      res.people = people.map((c) => c.name);
    } else if (o.type === 'plot') {
      delete S.zones[o.x + ',' + o.y];
      removeInternal(o);
      if (owner) {
        res.plotsLeft = E.plotsOf(S, owner.id).length;
        if (!res.plotsLeft) { owner.job = null; owner.lossDays = 0; delete owner.lastProfit; assignJobs(); } // ไม่มีที่นาแล้ว ไปหางานใหม่
      }
    } else {
      res.workers = S.citizens.filter((c) => c.work === o.id).length;
      removeInternal(o); // ลบโซนอุตสาหกรรม 2×2 ตรงนั้นด้วย + คนงานไปหางานใหม่
    }
    exproLog(o.haggle === 'ok' ? 'haggle' : 'fair', o);
    emit('expro', res);
    return res;
  };

  // ---------------- คำสั่งซื้อ ----------------
  function makeOrder() {
    const L = S.level;
    const unlocked = D.cropIds.filter((c) => D.crops[c].level <= L);
    let nTypes = 1;
    if (unlocked.length > 1 && Math.random() < 0.55) nTypes++;
    if (unlocked.length > 2 && L >= 5 && Math.random() < 0.35) nTypes++;
    const pool = unlocked.slice();
    const chosen = [];
    while (chosen.length < nTypes && pool.length) {
      const weights = pool.map((c, i) => 1 + i * 0.6);
      let r = Math.random() * weights.reduce((a, b) => a + b, 0);
      let idx = 0;
      while (r > weights[idx]) { r -= weights[idx]; idx++; }
      chosen.push(pool.splice(idx, 1)[0]);
    }
    const items = chosen.map((id) => {
      const c = D.crops[id];
      const maxQ = Math.max(2, Math.round((3 + L * 0.7) * (8 / (c.price + 5))));
      return { id, qty: rnd(Math.min(2, maxQ), maxQ) };
    });
    const value = items.reduce((a, it) => a + G.wholesale(it.id) * it.qty, 0); // (0.19) ราคาตลาดตอนที่สั่ง (เดิมราคาคงที่)
    const xpv = items.reduce((a, it) => a + D.crops[it.id].xp * it.qty, 0);
    const who = S.citizens.length ? pick(S.citizens) : D.people[0];
    return {
      who: who.name,
      face: who.face,
      items,
      coins: Math.round(value * D.orders.coinBonus),
      xp: Math.max(1, Math.round(xpv * D.orders.xpBonus)), // (0.19) XP ส่วนใหญ่มาจาก GDP แล้ว คำสั่งซื้อให้นิดหน่อย
    };
  }
  // (0.23.1) เวลาที่คนใหม่จะมาสั่ง: สุ่มระหว่าง refillMin–refillMax วินาที
  G.orderCooldown = () => { const O = D.orders; return now() + Math.round((O.refillMin + Math.random() * (O.refillMax - O.refillMin)) * 1000); };
  G.canFulfill = (o) => !!o && !o.cd && o.items.every((it) => G.count(it.id) >= it.qty);
  G.readyOrders = () => S.orders.filter(G.canFulfill).length;

  G.fulfill = function (i) {
    const o = S.orders[i];
    if (!G.canFulfill(o)) return null;
    o.items.forEach((it) => {
      S.items[it.id] -= it.qty;
      if (!S.items[it.id]) delete S.items[it.id];
    });
    S.coins += o.coins;
    S.stats.ordersDone++;
    S.orders[i] = { cd: G.orderCooldown() };
    emit('order', { o });
    G.addXp(o.xp);
    return o;
  };
  G.discard = function (i) {
    if (!S.orders[i] || S.orders[i].cd) return;
    S.orders[i] = { cd: G.orderCooldown() };
    emit('discard', { i });
  };

  // ---------------- XP / เลเวล ----------------
  G.addXp = function (n) {
    S.xp += n;
    emit('xp', { n });
    while (S.level < D.MAX_LEVEL && S.xp >= D.levelXp[S.level + 1]) {
      S.level++;
      const newCrops = D.cropIds.filter((c) => D.crops[c].level === S.level);
      newCrops.forEach((c) => { S.items[c] = G.count(c) + D.levelGiftSeeds; });
      const newShop = D.shop.filter((s) => s.level === S.level);
      const newZones = Object.keys(D.zones).filter((k) => D.zones[k].level === S.level);
      const newAnimals = (D.animalIds || []).filter((a) => D.animals[a].level === S.level && D.animals[a].level > D.zones.live.level);
      emit('levelup', { level: S.level, crops: newCrops, shop: newShop, zones: newZones, animals: newAnimals, condo: S.level === D.condo.level, office: S.level === D.office.level, bigship: S.level === D.port.big.level, bigoffice: S.level === D.office.bigLevel, welfare: S.level === D.welfare.level, mega: MKEYS.filter((k) => D.mega[k].level === S.level) });
      if (S.level >= D.farm.unlockLevel) G.grantFarmland();
    }
  };

  // =============================================================
  //  เมือง
  // =============================================================
  const T = () => S.town;
  G.houses = () => S.objects.filter((o) => o.type === 'house');
  G.homeReady = (c) => { const h = G.byId(c.home); return !!h && ((h.type === 'house' && !h.abandoned) || h.type === 'condo') && !h.b; };
  G.isHome = (o) => !!o && ((o.type === 'house' && !o.abandoned) || o.type === 'condo'); // (0.15) บ้าน ตึกแถว คอนโด
  G.residents = () => S.citizens.filter(G.homeReady);
  G.pop = () => G.residents().length;
  G.marketStock = () => Object.values(T().market).reduce((a, b) => a + b, 0);
  G.mood = () => {
    const H = T().H;
    if (H < TC.protestAt) return 'protest';
    if (H < TC.complainAt) return 'complain';
    if (H >= TC.growAt) return 'happy';
    return 'ok';
  };
  G.protesting = () => T().H < TC.protestAt;

  // ชาวเมืองแต่ละคนซื้ออาหารวันละ 1 ชิ้น ในเวลาสุ่ม
  function scheduleBuys() {
    const t = T();
    t.buys = G.residents().map((c) => ({ cid: c.id, t: Math.round(D.DAY_LEN * (0.08 + Math.random() * (D.dayNight.shopEnd - 0.08))), done: false })); // (0.16) ตลาดปิดตอนค่ำ
    t.buys.sort((a, b) => a.t - b.t);
    t.sold = 0;
    t.kinds = [];
    // เสื้อผ้า (0.13): คนที่เสื้อผ้าเก่าครบรอบแล้วไปซื้อใหม่ที่ตลาด (เวลาไม่ชนกับตอนไปซื้ออาหาร)
    clothInit();
    t.cbuys = !G.clothOn() ? [] : G.residents().filter((c) => G.clothAge(c) >= CL.every).map((c) => {
      const fb = t.buys.find((q) => q.cid === c.id);
      let at = Math.round(D.DAY_LEN * (0.1 + Math.random() * (D.dayNight.shopEnd - 0.14)));
      if (fb && Math.abs(fb.t - at) < 20) at = fb.t + (fb.t < D.DAY_LEN * 0.5 ? 25 : -25);
      return { cid: c.id, t: at, done: false };
    }).sort((a, b) => a.t - b.t);
    t.clothSold = 0;
    t.clothMiss = 0;
  }

  // ชาวเมืองซื้ออาหาร: ราคาลอยตัวตามของที่มี ซื้อของชาวนาก่อน ของรัฐเติมส่วนที่ขาด (ดู econ.js)
  function doBuy(b) {
    const t = T();
    const r = E.buy(S, D);
    const who = S.citizens.find((c) => c.id === b.cid);
    if (!r) { if (who) who.hungry = t.day; emit('nobuy', { cid: b.cid }); return; }
    t.till = (t.till || 0) + r.toTill; // เงินขายของรัฐ + ค่าแผงจากชาวนา รออยู่ที่ตลาด ให้ผู้เล่นแตะเก็บ
    t.sold++;
    S.stats.sold++;
    if (!t.kinds.includes(r.item)) t.kinds.push(r.item);
    emit('buy', { cid: b.cid, item: r.item, coins: r.toTill, price: r.price, seller: r.seller });
  }
  // อาหารในตลาด (ของรัฐ + ของชาวนา) · all = รวมฝ้ายและเสื้อผ้าของโรงทอผ้าด้วย (ใช้วาดของในตลาด)
  G.goods = function (all) {
    const out = {};
    (all ? D.cropIds : D.foodIds).concat(D.goodIds || [], D.seaIds || []).forEach((c) => {
      const n = (T().market[c] || 0) + (S.econ && S.econ.stock[c] ? E.farmerStock(S, c) : 0);
      if (n > 0) out[c] = n;
    });
    if (all && S.econ && S.econ.cloth >= 1) out.cloth = Math.floor(S.econ.cloth);
    return out;
  };
  G.goodsCount = () => Object.values(G.goods()).reduce((a, b) => a + b, 0);
  G.price = (c) => E.unit(S.econ && S.econ.price[c] !== undefined ? S.econ.price[c] : E.P0(D, c));

  // ---------------- ชาวนา / ที่ดินทำกิน ----------------
  function econCtx() {
    const res = G.residents();
    return {
      pop: res.length,
      adults: res.filter((c) => !c.kid),
      coop: G.has('coop'),
      board: G.has('priceboard'),
      barnRoom: () => S.barnCap - G.barnUsed(),
      plots: S.objects.filter((o) => o.type === 'plot'),
      pens: S.objects.filter((o) => o.type === 'pen'),
      mills: S.objects.filter((o) => o.type === 'mill' && !o.b).length,
      millBuy: D.mill.buy * G.factoryPower('mill'), // (0.16) โรงสีที่ไม่มีไฟรับซื้อได้น้อยลง
      millCrops: D.mill.crops,
      sick: new Set(res.filter(G.isSick).map((c) => c.id)), // ชาวนาที่ป่วยวันนี้ทำนาไม่ได้
      ...clothPlan(res.length), // ฝ้ายที่โรงทอผ้าต้องใช้ (0.13)
    };
  }
  function econStart() {
    if (S.econ && S.econ.day !== T().day) {
      // คนว่างงานบุกเบิกที่นาใหม่ในโซนเกษตร ถ้าทำนาน่าจะคุ้ม และยังไม่มีที่นาว่างรออยู่
      const plots = S.objects.filter((o) => o.type === 'plot');
      let jobless = G.residents().filter((c) => !c.kid && !c.job).length;
      if (S.level >= D.farm.unlockLevel && jobless && !plots.some((p) => !p.owner) && E.wantsFarmers(S, D)) {
        const made = G.breakGround(E.CFG.plotsPerFarmer);
        if (made.length) { emit('plotnew', { cells: made }); jobless--; }
      }
      // (0.15) คนว่างงานมาทำคอกสัตว์ในโซนปศุสัตว์ ถ้ามีสัตว์ที่ยังไม่มีใครเลี้ยง หรือของจากสัตว์ขาดตลาด
      if (S.level >= D.zones.live.level && jobless > 0 && !S.objects.some((o) => o.type === 'pen' && !o.owner)) {
        const want = E.wantsRancher(S, D, G.pop());
        const pen = want ? G.breakPen(want) : null;
        if (pen) emit('pennew', { o: pen });
      }
      updateClusters();
      trashMorning();  // เก็บขยะ/กองขยะใหม่ (ก่อนดูว่าใครป่วย เมืองสกปรกป่วยง่าย)
      disasterMorning(); // (0.28) ภัยธรรมชาติ ทรุดโทรม (ก่อนดูว่าใครป่วย ฝุ่น PM2.5 ป่วยง่าย)
      healthMorning(); // ใครป่วยวันนี้ (ก่อนชาวนาตัดสินใจปลูก)
      safetyMorning(); // ขโมย + ไฟไหม้ของวันนี้
      familyMorning(); // เด็กเกิด เด็กโต ไปโรงเรียน แยกบ้าน งานวัด
    }
    const r = E.startDay(S, D, econCtx());
    if (r) disPlots(); // (0.28) แปลงชาวนาที่เพิ่งปลูกโดนน้ำท่วม/ตั๊กแตน
    if (r) {
      assignJobs(); // คนที่ยังว่างงานไปสมัครงานที่ยังมีตำแหน่งว่าง
      // โรงทอผ้าก่อน (ชาวเมืองต้องมีเสื้อผ้า) แล้วค่อยโรงสี ไม่ให้โรงสีจองที่ในโซนอุตสาหกรรมไปหมด
      const tx = G.buildTextile();
      if (tx && tx.o) r.news.unshift({ k: 'textile', text: 'นักลงทุนเห็นว่าชาวเมืองต้องใช้เสื้อผ้า เลยมาสร้างโรงทอผ้าในโซนอุตสาหกรรม จะรับซื้อฝ้ายจากชาวนา และจ้างช่างทอผ้า ' + D.jobs.textile.slots + ' คน' });
      else if (tx && tx.nospace) r.news.push({ k: 'textilespace', warn: true, text: 'นักลงทุนอยากสร้างโรงทอผ้า แต่ไม่มีที่ว่าง 2×2 ในโซนอุตสาหกรรมที่ถนนไปถึง วาดโซนสีม่วงติดถนนเพิ่ม (ห่างบ้านหน่อย)' });
      const m = G.buildMill();
      if (m) r.news.unshift({ k: 'mill', text: 'นักลงทุนเห็นว่ามีคนว่างงาน เลยมาสร้างโรงสีในโซนอุตสาหกรรม จะจ้างคนงาน ' + D.jobs.mill.slots + ' คน' });
      // (0.26) อาคารสำนักงาน
      const ofc = G.buildOffice();
      if (ofc && ofc.o) r.news.unshift({ k: 'office', text: 'นักลงทุนเห็นว่าเมืองโตแล้วแต่ยังมีคนว่างงาน เลยมาสร้างอาคารสำนักงานในโซนพาณิชย์ จะจ้างพนักงาน ' + D.jobs.office.slots + ' คน' });
      else if (ofc && ofc.nospace) r.news.push({ k: 'officespace', warn: true, text: 'นักลงทุนอยากสร้างอาคารสำนักงาน แต่ไม่มีที่ว่าง 2×2 ในโซนพาณิชย์ที่ถนนไปถึง วาดโซนสีแดงติดถนนเพิ่ม' });
      emit('econ', r);
    }
    return r;
  }

  // =============================================================
  //  งาน: ที่ทำงานมีตำแหน่งจำกัด ทุกเช้าคนว่างงานไปสมัครเอง · คนมีงานจ่ายภาษี
  // =============================================================
  const building = (o) => !!o.b && o.b > T().clock;
  // (0.15) ตำแหน่งงานของที่นี่: อาคารตาม D.jobs · ตึกแถวที่เปิดร้านอยู่ = งานขายของ (D.jobs.shop)
  G.shopOpen = (o) => !!o && o.type === 'house' && !!o.shop && !o.abandoned && (!building(o) || !!o.open);
  // (0.27) เลเวล 16 ขึ้นไป อาคารสำนักงานต่อเติมสูงขึ้น จ้างได้มากขึ้น
  let bigOffice = null;
  // (0.27) เลเวล 16 ขึ้นไปออฟฟิศต่อเติมสูง จ้างได้มากขึ้น · (0.33) หลังที่ส่งมาต้องติดถนนลาดยางด้วย (ไม่ส่ง = ดูแค่เลเวล)
  G.officeBig = function (o) {
    if (S.level < D.office.bigLevel) return false;
    if (!o || o.bigOk) return true;
    if (o.x !== undefined && G.nextToPaved(o)) { if (o.id) o.bigOk = 1; return true; } // ต่อเติมแล้วสูงตลอด (รื้อถนนทีหลังก็ไม่ลดคนงาน)
    return false;
  };
  G.officeSlots = (o) => (G.officeBig(o) ? D.office.bigSlots : D.jobs.office.slots);
  G.jobOf = (o) => {
    if (o.type === 'house') return G.shopOpen(o) ? D.jobs.shop : null;
    if (o.type === 'office' && G.officeBig(o)) return bigOffice || (bigOffice = Object.assign({}, D.jobs.office, { slots: D.office.bigSlots }));
    return D.jobs[o.type] || null;
  };
  G.jobKey = (o) => (o.type === 'house' ? 'shop' : o.type);
  G.workplaces = () => S.objects.filter((o) => G.jobOf(o) && (o.type === 'house' || !building(o)));
  G.workersAt = (o) => S.citizens.filter((c) => c.work === o.id);
  G.hasJob = (c) => c.job === 'farmer' || c.job === 'rancher' || !!c.work;
  function assignJobs() {
    const places = G.workplaces();
    const ids = new Set(places.map((o) => o.id));
    S.citizens.forEach((c) => { if (c.work && !ids.has(c.work)) { c.work = null; c.job = null; } });
    const jobless = shuffle(G.residents().filter((c) => !c.kid && !G.hasJob(c)));
    places.forEach((o) => {
      let have = G.workersAt(o).length;
      while (have < G.jobOf(o).slots && jobless.length) {
        let i = jobless.length - 1;
        if (o.type === 'office') { const k = jobless.findIndex((q) => !!q.edu); if (k >= 0) i = k; } // (0.26) อาคารสำนักงานรับคนเรียนจบก่อน
        const c = jobless.splice(i, 1)[0];
        c.work = o.id; c.job = G.jobKey(o);
        have++;
      }
    });
  }
  G.assignJobs = assignJobs;
  // (0.15) ชาวเมืองย้ายออกจากเมือง/บ้านไหม้: ที่นาและคอกของเขากลายเป็นที่ว่างทันที ของที่ยังขายไม่หมดหายไปด้วย
  function forgetCitizens(gone) {
    if (!gone.length) return;
    const ids = new Set(gone.map((c) => c.id));
    S.objects.forEach((p) => { if ((p.type === 'plot' || p.type === 'pen') && p.owner && ids.has(p.owner)) { p.owner = null; if (p.type === 'plot') p.crop = null; } });
    if (S.econ) Object.values(S.econ.stock).forEach((st) => ids.forEach((id) => { delete st[id]; }));
  }
  G.jobStats = function () {
    const adults = G.residents().filter((c) => !c.kid);
    const employed = adults.filter(G.hasJob);
    const workers = employed.length;
    const sick = employed.filter(G.isSick).length;
    const places = G.workplaces().map((o) => ({ o, type: G.jobKey(o), slots: G.jobOf(o).slots, filled: G.workersAt(o).length }));
    return { adults: adults.length, workers, working: workers - sick, sick, jobless: adults.length - workers, farmers: adults.filter((c) => c.job === 'farmer').length, ranchers: adults.filter((c) => c.job === 'rancher').length, places };
  };
  // =============================================================
  //  สุขภาพ (0.10): ป่วยแล้วทำงานไม่ได้ (ไม่ได้ภาษี ชาวนาไม่ได้ทำนา) · หายเองได้ · ไม่มีใครตาย
  //  c.sick = เวลานาฬิกาเมืองที่จะหาย · c.ill = ชื่ออาการ · c.care = ใครดูแล (hospital/clinic/osm/none)
  // =============================================================
  const HC = D.health;
  G.isSick = (c) => !!c.sick && c.sick > T().clock;
  G.sickList = () => G.residents().filter(G.isSick);
  G.houseSick = (h) => S.citizens.filter((c) => c.home === h.id && G.isSick(c)).length;
  G.healthOn = () => S.level >= HC.level;
  // หัวข้อความพอใจที่ปลดล็อกแล้ว (หัวข้อที่ยังล็อกนับเป็น 100 และไม่โชว์)
  G.factorOn = (k) => (k === 'health' ? G.healthOn() : k === 'safety' ? G.safetyOn() : k === 'clean' ? G.cleanOn()
    : k === 'housing' ? G.familyOn() || G.exproRecent().length > 0 : k === 'leisure' ? S.level >= G.shopItem('playground').level : k === 'edu' ? S.level >= G.shopItem('school').level
    : k === 'clothing' ? G.clothOn() : k === 'power' ? G.powerOn() : true);
  // อาคารบริการที่สร้างเสร็จแล้ว และระยะดูแลบ้าน/ช่องที่ (x, y)
  const center = (o) => { const n = G.size(o.type); return [o.x + n / 2, o.y + n / 2]; };
  G.services = (type) => S.objects.filter((o) => o.type === type && !building(o) && !o.dmg); // (0.28) เสียหายจากภัย = ไม่ทำงานจนกว่าจะซ่อม
  G.covers = function (o, x, y) {
    let r = D.services[o.type].radius;
    if (r >= 99) return true;
    if ((o.wear || 0) >= 100) r *= D.disaster.wear.radius; // (0.28) ทรุดโทรม วงดูแลแคบลง
    const [cx, cy] = center(o);
    return Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r;
  };
  G.coveredBy = (type, x, y) => G.services(type).some((o) => G.covers(o, x, y));
  // ใครดูแลคนนี้เวลาป่วย (ดีสุดก่อน)
  G.careOf = function (c) {
    if (G.services('hospital').length) return 'hospital';
    const h = G.byId(c.home);
    if (h && G.coveredBy('clinic', h.x, h.y)) return 'clinic';
    return T().osm ? 'osm' : 'none';
  };
  G.healthScore = function () {
    if (!G.healthOn()) return 100;
    const res = G.residents();
    if (!res.length) return 100;
    const share = G.sickList().length / res.length;
    return Math.max(0, Math.min(100, Math.round(100 - 200 * share))); // ป่วย 10% = 80 คะแนน · 25% = 50
  };
  G.serviceUpkeep = function () {
    let n = 0;
    Object.keys(D.services).forEach((k) => { G.services(k).forEach((o) => { n += D.services[k].upkeep * ((o.wear || 0) >= 100 ? D.disaster.wear.upkeep : 1); }); }); // (0.28) ทรุดโทรม ค่าดูแลเพิ่ม
    if (T().osm) n += HC.osmCost;
    if (T().apor) n += D.safety.aporCost;
    return n;
  };
  // =============================================================
  //  สวัสดิการรัฐ (0.34): ไฟฟ้าฟรี · น้ำประปาฟรี · รักษาฟรี (เลเวล D.welfare.level · เปิด/ปิดทีละเรื่อง · ปิด = เหมือนเดิมทุกอย่าง)
  //  S.welfare = { power, water, med: เปิดอยู่ไหม, spent: จ่ายไปทั้งหมด, med$: ค่ารักษาที่จ่ายตั้งแต่จบวันล่าสุด, cases: จำนวนคนป่วยที่รักษาฟรี }
  //  ไฟ/น้ำ จ่ายตอนจบวัน (พร้อมคิดความสุข) · รักษา จ่ายทีละคนตอนป่วย (ได้หายเร็วขึ้นทันที)
  //  จ่ายจากเงินในคลังก่อน ไม่พอหักภาษีที่รอเก็บที่ศาลาว่าการ ยังไม่พอ = ปิดนโยบายนั้นเอง
  // =============================================================
  const WF = D.welfare, WKEYS = ['power', 'water', 'med'];
  const WNAME = { power: 'ไฟฟ้าฟรี', water: 'น้ำประปาฟรี', med: 'รักษาฟรี' };
  G.welfareName = (k) => WNAME[k];
  const wfS = () => S.welfare || (S.welfare = { power: false, water: false, med: false, spent: 0, med$: 0, cases: 0 });
  G.welfareOn = () => S.level >= WF.level;
  G.welfare = (k) => !!(S.welfare && S.welfare[k] && S.level >= WF.level);
  G.setWelfare = function (k, on) {
    if (!WF[k] || (on && !G.welfareOn())) return false;
    wfS()[k] = !!on;
    if (k === 'med' && on) { // คนที่ป่วยอยู่และมีคนรักษา หายเร็วขึ้นทันที (ยังไม่คิดเงินจนกว่าจะมีคนป่วยใหม่)
      const clock = T().clock;
      G.sickList().forEach((c) => { if (c.care && c.care !== 'none' && c.sick > clock && !c.free) { c.sick = clock + (c.sick - clock) * WF.med.speed; c.free = 1; } });
    }
    dirty = true;
    emit('policy', { welfare: k, on: !!on });
    return true;
  };
  // จ่ายเงิน: คลังก่อน แล้วภาษีที่รอเก็บ (คืน false = ไม่พอ ไม่หักอะไรเลย)
  function wfPay(c) {
    const t = T();
    if (c <= 0) return true;
    if (S.coins + (t.taxDue || 0) < c) return false;
    const a = Math.min(S.coins, c);
    S.coins -= a;
    if (c > a) t.taxDue -= c - a;
    return true;
  }
  // ค่าใช้จ่ายต่อวันตอนนี้ (ไฟ/น้ำ = ที่จะจ่ายตอนจบวัน · รักษา = ประมาณจากคนป่วยที่มีคนรักษาวันละราว ๆ)
  G.welfareCost = function (k) {
    if (k === 'power') {
      if (!G.powerOn()) return 0;
      const g = powerGrid(), lived = new Set(G.residents().map((c) => c.home));
      let u = 0;
      g.users.forEach((o) => { if ((o.type === 'house' || o.type === 'condo') && g.on.has(o.id)) u += useOf(o, lived); });
      return u * WF.power.perUnit;
    }
    if (k === 'water') return liveHouses().filter(G.tapWater).length * WF.water.perHome;
    if (k === 'med') {
      const r = T().report && T().report.welfare;
      if (r && r.cases) return r.cases * WF.med.perCase;
      return Math.round(G.residents().length * 0.03) * WF.med.perCase; // ยังไม่เคยเปิด: ประมาณ 3% ของชาวเมืองต่อวัน
    }
    return 0;
  };
  // ส่วนของเมืองที่ได้ประโยชน์ (0–1): ไฟ = บ้านที่มีไฟ · น้ำ = บ้านที่ใช้น้ำประปา · รักษา = ชาวเมืองที่มีหมอดูแล (ไม่มีให้จ่ายก็ไม่ได้โบนัส)
  G.welfareShare = function (k) {
    if (k === 'med') { const res = G.residents(); return res.length ? res.filter((c) => G.careOf(c) !== 'none').length / res.length : 0; }
    const hs = liveHouses();
    if (!hs.length) return 0;
    if (k === 'water') return hs.filter(G.tapWater).length / hs.length;
    if (k === 'power') { if (!G.powerOn()) return 0; const g = powerGrid(); return hs.filter((h) => g.on.has(h.id)).length / hs.length; }
    return 0;
  };
  // โบนัสความสุข + คะแนนค่าครองชีพ จากนโยบายที่เปิดอยู่ (ตามส่วนของเมืองที่ได้ประโยชน์)
  G.welfareBonus = function () {
    const out = { happy: 0, price: 0, by: {} };
    WKEYS.forEach((k) => {
      if (!G.welfare(k)) return;
      const sh = G.welfareShare(k), hp = Math.round(WF[k].happy * sh);
      out.happy += hp; out.price += Math.round((WF[k].price || 0) * sh); out.by[k] = hp;
    });
    return out;
  };
  // ค่ารักษาฟรี 1 คน (เรียกตอนป่วย) · คืน true = รัฐจ่ายแล้ว
  function wfMed(c) {
    if (!G.welfare('med') || !c.care || c.care === 'none') return false;
    if (!wfPay(WF.med.perCase)) { S.welfare.med = false; wfOff.push('med'); return false; }
    const w = wfS();
    w.med$ = (w.med$ || 0) + WF.med.perCase;
    w.cases = (w.cases || 0) + 1;
    w.spent = (w.spent || 0) + WF.med.perCase;
    return true;
  }
  let wfOff = [];
  // จบวัน: จ่ายค่าไฟ ค่าน้ำ · สรุปค่ารักษาที่จ่ายไปตั้งแต่เมื่อวาน → รายงาน
  function welfareEndDay() {
    if (!S.welfare) { wfOff = []; return null; }
    const w = S.welfare, out = { power: 0, water: 0, med: w.med$ || 0, cases: w.cases || 0, total: 0, off: wfOff.slice() };
    wfOff = [];
    ['power', 'water'].forEach((k) => {
      if (!G.welfare(k)) return;
      const c = Math.round(G.welfareCost(k));
      if (!wfPay(c)) { w[k] = false; out.off.push(k); return; }
      out[k] = c;
      w.spent = (w.spent || 0) + c;
    });
    out.total = out.power + out.water + out.med;
    w.med$ = 0; w.cases = 0;
    return out.total || out.off.length ? out : null;
  }
  G.welfareEndDay = welfareEndDay; // ใช้ทดสอบ
  // =============================================================
  //  ไฟฟ้า (0.16): โรงไฟฟ้าส่งไฟไปตามถนนได้ทั้งเมือง แต่ไฟพอแค่ตามกำลังผลิต (1 หน่วย = บ้าน 1 หลัง)
  //  ไฟไม่พอ → ที่ที่อยู่ใกล้โรงไฟฟ้าได้ไฟก่อน
  // =============================================================
  const PW = D.power;
  G.powerOn = () => S.level >= PW.level;
  G.plants = (all) => S.objects.filter((o) => PW.out[o.type] && (all || (!building(o) && !o.dmg))); // (0.28) โรงไฟฟ้าที่เสียหายไม่ผลิต
  G.plantOut = (o) => PW.out[o.type] * ((o.wear || 0) >= 100 ? D.disaster.wear.power : 1); // (0.28) ทรุดโทรม ผลิตครึ่งเดียว
  function useOf(o, lived) {
    if (o.type === 'house') return lived.has(o.id) ? (o.shop ? PW.use.shop : PW.use.house) : 0;
    if (o.type === 'condo') return lived.has(o.id) ? PW.use.condo : 0;
    if (o.type === 'mill' || o.type === 'textile' || o.type === 'office') return building(o) ? 0 : PW.use[o.type];
    return 0;
  }
  let pwCache = null, pwKey = '';
  function powerGrid() {
    const key = S.objects.length + ':' + S.nextId + ':' + S.citizens.length + ':' + Math.floor(T().clock / 3) + ':' + (S.lamps ? S.lamps.tiles.length + (S.lamps.unpaid ? 'u' : '') : 0);
    if (pwCache && pwKey === key && pwCache.S === S) return pwCache;
    pwKey = key;
    const plants = G.plants(), made = plants.reduce((a, o) => a + G.plantOut(o), 0);
    const lived = new Set(G.residents().map((c) => c.home));
    const pc = plants.map(center);
    const users = [];
    S.objects.forEach((o) => {
      const u = useOf(o, lived);
      if (!u) return;
      const c = center(o);
      let d = 1e9;
      pc.forEach(([x, y]) => { d = Math.min(d, Math.hypot(c[0] - x, c[1] - y)); });
      users.push([o, u, d]);
    });
    users.sort((a, b) => a[2] - b[2] || a[0].id - b[0].id);
    let left = made, need = 0;
    const on = new Set();
    users.forEach(([o, u]) => { need += u; if (u <= left) { left -= u; on.add(o.id); } });
    // (0.35) ไฟถนน: ใช้ไฟหลังบ้าน/โรงงาน (ไฟไม่พอ ไฟถนนดับก่อน · ต้นที่ติดก่อนสว่างก่อน) · ค้างค่าไฟ = ดับทั้งเมือง
    const nl = S.lamps ? S.lamps.tiles.length : 0;
    let lampsOn = 0;
    if (nl && G.powerOn()) {
      need += Math.ceil(nl / D.lights.perUnit);
      if (!S.lamps.unpaid) { lampsOn = Math.min(nl, Math.floor(left + 1e-9) * D.lights.perUnit); left -= Math.ceil(lampsOn / D.lights.perUnit); }
    }
    pwCache = { S, made, need, left, on, users: users.map((q) => q[0]), lampsOn, litSet: null };
    return pwCache;
  }
  G.powerGrid = powerGrid;
  G.powerReset = () => { pwCache = null; };
  G.hasPower = (o) => !!o && powerGrid().on.has(o.id);
  G.usesPower = (o) => !!o && powerGrid().users.includes(o);
  // คะแนนไฟฟ้า = ชาวเมืองที่บ้านมีไฟ ÷ ชาวเมืองทั้งหมด
  G.powerScore = function () {
    if (!G.powerOn()) return 100;
    const res = G.residents();
    if (!res.length) return 100;
    const g = powerGrid();
    return Math.round((res.filter((c) => g.on.has(c.home)).length / res.length) * 100);
  };
  // โรงสี/โรงทอผ้าทำงานได้กี่เท่า (เฉลี่ยทุกโรง) ไม่มีไฟ = ครึ่งเดียว · ยังไม่ถึงเลเวลไฟฟ้า = เต็มที่
  G.factoryPower = function (type) {
    if (!G.powerOn()) return 1;
    const fs = S.objects.filter((o) => o.type === type && !building(o));
    if (!fs.length) return 1;
    const g = powerGrid();
    return fs.reduce((a, o) => a + (g.on.has(o.id) ? 1 : PW.factory), 0) / fs.length;
  };
  G.powerStats = function () {
    const g = powerGrid();
    const homes = g.users.filter((o) => o.type === 'house' || o.type === 'condo');
    const fac = g.users.filter((o) => o.type === 'mill' || o.type === 'textile');
    const off = g.users.filter((o) => o.type === 'office'); // (0.26)
    return { made: g.made, need: g.need, plants: G.plants().length, homes: homes.length, litHomes: homes.filter((o) => g.on.has(o.id)).length,
      factories: fac.length, litFactories: fac.filter((o) => g.on.has(o.id)).length, offices: off.length, litOffices: off.filter((o) => g.on.has(o.id)).length,
      building: G.plants(true).length - G.plants().length,
      lamps: S.lamps ? S.lamps.tiles.length : 0, litLamps: g.lampsOn || 0, lampUnits: S.lamps ? Math.ceil(S.lamps.tiles.length / D.lights.perUnit) : 0 }; // (0.35) ไฟถนน
  };

  // =============================================================
  //  กลางวัน/กลางคืน (0.16): 0 = 6 โมงเช้า (เริ่มวัน) · มืดช่วง D.dayNight.night–dawn · ชาวเมืองนอนตอนดึก
  // =============================================================
  const DN = D.dayNight;
  G.dayFrac = () => Math.max(0, Math.min(1, T().time / D.DAY_LEN));
  // ความมืด 0 (กลางวัน) – 1 (มืดสุด)
  G.darkness = function (p) {
    if (p === undefined) p = G.dayFrac();
    if (p < DN.dusk) return 0;
    if (p < DN.night) return (p - DN.dusk) / (DN.night - DN.dusk);
    if (p < DN.dawn) return 1;
    return Math.max(0, 1 - (p - DN.dawn) / (1 - DN.dawn));
  };
  G.isNight = (p) => G.darkness(p) >= 0.5;
  // ดึกแล้ว ชาวเมืองกลับบ้านนอน (คืนงานวัดอยู่เที่ยวได้นานกว่า)
  G.bedtime = function (p) {
    if (p === undefined) p = G.dayFrac();
    return p >= (G.festivalToday && G.festivalToday() ? DN.festEnd : DN.sleep + (lampSet.size ? D.lights.late * G.lightScore() / 100 : 0)); // (0.35) ถนนสว่าง เที่ยวได้ดึกขึ้น
  };
  // เวลาบนนาฬิกา เช่น "07:30"
  G.clockHour = function (p) {
    if (p === undefined) p = G.dayFrac();
    const k = DN.clock;
    for (let i = 1; i < k.length; i++) if (p <= k[i][0]) { const [a, ha] = k[i - 1], [b, hb] = k[i]; return (ha + (hb - ha) * (p - a) / (b - a)) % 24; }
    return 6;
  };
  G.clockText = function (p) {
    const h = G.clockHour(p), hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 10) * 10;
    return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  };
  G.dayPart = function (p) {
    const h = G.clockHour(p);
    return h >= 5 && h < 11 ? 'เช้า' : h >= 11 && h < 13 ? 'เที่ยง' : h >= 13 && h < 17 ? 'บ่าย' : h >= 17 && h < 19 ? 'เย็น' : 'กลางคืน';
  };

  G.setOsm = function (on) {
    if (on && S.level < HC.osmLevel) return;
    T().osm = !!on;
    refreshCare();
    emit('policy', { osm: T().osm });
  };
  // เช้าวันใหม่: สุ่มว่าใครป่วย ตามปัจจัยเสี่ยง
  function healthMorning() {
    const t = T();
    if (t.healthDay === t.day) return;
    t.healthDay = t.day;
    if (!G.healthOn()) return;
    const res = G.residents();
    const water = G.waterScore(res.length);
    const smoky = new Set(G.smokyHouses().map((h) => h.id));
    const sickNow = res.filter(G.isSick);
    const dirt = D.clean.dirty * (1 - G.cleanScore() / 100); // เมืองสกปรก ป่วยง่าย
    const smog = !!(G.disNow() && G.disNow().k === 'smog');
    const newly = [];
    res.forEach((c) => {
      if (G.isSick(c)) return;
      let p = HC.base;
      if (c.hungry === t.day - 1) p += HC.hungry;
      p += HC.water * (1 - water / 100);
      if (smoky.has(c.home)) p += HC.smoke;
      p += dirt;
      if (smog) p += G.disSick(G.byId(c.home)); // (0.28) ฝุ่น PM2.5
      const near = sickNow.filter((o) => o.home === c.home || (c.work && o.work === c.work)).length;
      p += HC.contagion * Math.min(2, near);
      const care = G.careOf(c);
      p *= HC.guard[care] || 1;
      if (Math.random() >= p) return;
      c.ill = pick(HC.ills);
      c.care = care;
      c.free = wfMed(c) ? 1 : 0; // (0.34) รักษาฟรี: รัฐจ่าย หายเร็วขึ้น
      c.sick = t.clock + HC.days[care] * D.DAY_LEN * (c.free ? WF.med.speed : 1);
      newly.push(c);
    });
    if (newly.length) emit('sick', { list: newly });
  }
  // มีที่รักษาใหม่ (สร้าง รพ.สต./โรงพยาบาล หรือเปิด อสม.) → คนที่ป่วยอยู่หายเร็วขึ้นทันที
  function refreshCare() {
    const t = T();
    G.sickList().forEach((c) => {
      const care = G.careOf(c);
      const end = t.clock + HC.days[care] * D.DAY_LEN * 0.5 * (c.free ? WF.med.speed : 1);
      if (care !== c.care && end < c.sick) { c.sick = end; c.care = care; }
    });
  }
  G.refreshCare = refreshCare;
  let healAcc = 0;
  function healthTick() {
    healAcc++;
    if (healAcc % 20) return; // ไม่ต้องเช็กทุกเฟรม
    const clock = T().clock;
    S.citizens.forEach((c) => {
      if (c.sick && c.sick <= clock) {
        c.sick = 0;
        delete c.free;
        emit('recover', { c });
      }
    });
  }

  // =============================================================
  //  บริการรัฐ (0.11): น้ำประปา · ตำรวจ (ขโมย) · ดับเพลิง (ไฟไหม้ ไม่มีใครบาดเจ็บ) · ขยะ
  //  เหตุการณ์ในเมืองเก็บไว้ใน S.town: crimes / burns (จำกี่วัน) · fireAt (ไฟจะไหม้เมื่อไร) · trash (เศษขยะ)
  // =============================================================
  const SC = D.safety, CC = D.clean;
  G.safetyOn = () => S.level >= SC.level;
  G.cleanOn = () => S.level >= CC.level;
  const liveHouses = () => S.objects.filter((o) => G.isHome(o) && !o.b); // รวมตึกแถวและคอนโด (0.15)
  G.tapWater = (h) => G.coveredBy('waterplant', h.x, h.y) || G.coveredBy('watertower', h.x, h.y);
  // ตำรวจดูแลช่องนี้ไหม (คืนตัวคูณโอกาสโดนขโมย 1 = ไม่มีใครดูแล)
  G.policeGuard = function (x, y) {
    if (G.services('police').length) return SC.guard.police;
    return G.coveredBy('policebox', x, y) ? SC.guard.policebox : 1;
  };
  G.safetyScore = function () {
    if (!G.safetyOn()) return 100;
    const t = T();
    const n = Math.max(5, S.objects.filter(G.isHome).length);
    const crimes = (t.crimes || []).filter((c) => c.day > t.day - SC.days).length;
    const burns = (t.burns || []).filter((c) => c.day > t.day - SC.burntDays).length;
    return Math.max(0, Math.min(100, Math.round(100 - (200 * crimes) / n - 25 * burns)));
  };
  G.cleanScore = function () {
    if (!G.cleanOn()) return 100;
    return Math.max(0, 100 - CC.pileScore * S.objects.filter((o) => o.type === 'trash').length);
  };
  G.setApor = function (on) {
    if (on && S.level < SC.aporLevel) return;
    T().apor = !!on;
    emit('policy', { apor: T().apor });
  };

  // ---------- ขโมย ----------
  G._safetyMorning = () => safetyMorning(); // ใช้ในชุดทดสอบ
  function safetyMorning() {
    const t = T();
    if (t.safeDay === t.day) return;
    t.safeDay = t.day;
    t.crimes = (t.crimes || []).filter((c) => c.day > t.day - SC.days);
    t.burns = (t.burns || []).filter((c) => c.day > t.day - SC.burntDays);
    if (!G.safetyOn()) return;
    const js = G.jobStats();
    const share = js.adults ? js.jobless / js.adults : 0;
    const p0 = SC.theft + SC.jobless * share + (t.H < TC.complainAt ? SC.unhappy : 0);
    const robbed = shuffle(liveHouses().filter((h) => Math.random() < p0 * G.policeGuard(h.x, h.y) * (G.powerOn() && G.hasPower(h) ? D.power.theft : 1) * (G.nearLight(h) ? D.lights.theft : 1))).slice(0, 2); // (0.35) ถนนหน้าบ้านสว่าง ขโมยน้อยลง
    robbed.forEach((h) => t.crimes.push({ day: t.day, h: h.id }));
    // ขโมยเข้าตลาด: ของที่ผู้เล่นวางขายหายไปนิดหน่อย
    let stolen = 0;
    const mk = S.objects.find((o) => o.type === 'market');
    if (mk && G.policeGuard(mk.x + 0.5, mk.y + 0.5) === 1 && Math.random() < SC.market) {
      for (let i = 0; i < 3; i++) {
        const ks = Object.keys(t.market).filter((k) => t.market[k] > 0);
        if (!ks.length) break;
        const k = pick(ks);
        t.market[k]--;
        if (!t.market[k]) delete t.market[k];
        stolen++;
      }
      if (stolen) t.crimes.push({ day: t.day, h: mk.id });
    }
    if (robbed.length || stolen) {
      emit('theft', { houses: robbed, names: robbed.map((h) => { const c = S.citizens.find((q) => q.home === h.id); return c ? c.name : 'ชาวบ้าน'; }), market: stolen });
    }
    // ไฟไหม้: สุ่มว่าวันนี้จะมีบ้านไหนไฟไหม้ไหม และไหม้ตอนไหน (ทีละหลัง)
    if (!t.fireAt && !S.objects.some((o) => o.fire)) {
      const smoky = new Set(G.smokyHouses().map((h) => h.id));
      const guard = G.services('firestation').length ? SC.fireGuard : 1;
      const h = shuffle(liveHouses().filter((o) => o.type === 'house')).find((o) => Math.random() < (SC.fire + (smoky.has(o.id) ? SC.fireSmoke : 0)) * guard);
      if (h) t.fireAt = { h: h.id, at: t.clock + (0.15 + Math.random() * 0.6) * D.DAY_LEN };
    }
  }

  // ---------- ไฟไหม้ ----------
  function startFire(h) {
    const t = T();
    const f = { at: t.clock, end: t.clock + SC.burnSec };
    const st = G.services('firestation')[0];
    if (st) {
      // รถดับเพลิงวิ่งตามถนนมาถึงตามระยะทาง แล้วฉีดน้ำอีกครู่หนึ่ง
      const d = Math.abs(st.x + 1 - h.x) + Math.abs(st.y + 1 - h.y);
      f.by = 'truck';
      f.out = t.clock + Math.min(SC.burnSec - 5, 3 + d / SC.truckSpeed + 3);
      f.from = st.id;
    }
    if (t.apor && (!f.out || t.clock + SC.aporSec < f.out)) { f.by = 'apor'; f.out = t.clock + SC.aporSec; delete f.from; }
    h.fire = f;
    emit('fire', { o: h, by: f.by || null });
  }
  G.startFire = startFire; // ใช้ทดสอบ
  // ผู้เล่นแตะบ้านที่ไฟไหม้: ชาวบ้านช่วยกันเอาน้ำมาสาด ดับได้ในไม่กี่วินาที
  G.douse = function (h) {
    const t = T();
    if (!h || !h.fire) return false;
    const end = t.clock + 3;
    if (h.fire.out && h.fire.out <= end) return false;
    h.fire.out = end;
    h.fire.by = 'player';
    delete h.fire.from;
    emit('douse', { o: h });
    return true;
  };
  function putOut(h) {
    const by = h.fire.by || 'player';
    delete h.fire;
    emit('fireout', { o: h, by });
  }
  function burnDown(h) {
    const t = T();
    delete h.fire;
    const gone = S.citizens.filter((c) => c.home === h.id);
    S.citizens = S.citizens.filter((c) => c.home !== h.id);
    S.usedNames = S.usedNames.filter((n) => !gone.some((g) => g.name === n));
    forgetCitizens(gone);
    h.abandoned = true;
    h.burnt = true;
    t.burns = (t.burns || []).concat([{ day: t.day, h: h.id }]);
    if (gone.some((c) => c.work) || h.shop) assignJobs();
    emit('burnt', { o: h, names: gone.map((c) => c.name) });
  }
  let fireAcc = 0;
  function fireTick() {
    if (++fireAcc % 6) return;
    const t = T();
    if (t.fireAt && t.clock >= t.fireAt.at) {
      const h = G.byId(t.fireAt.h);
      delete t.fireAt;
      if (h && h.type === 'house' && !h.abandoned && !h.b && !h.fire) startFire(h);
    }
    S.objects.forEach((h) => {
      if (!h.fire) return;
      if (h.fire.out && t.clock >= h.fire.out) putOut(h);
      else if (t.clock >= h.fire.end) burnDown(h);
    });
  }
  G.burning = () => S.objects.filter((o) => o.fire);

  // ---------- ขยะ ----------
  // บ้านหลังนี้ยังทิ้งขยะเป็นกองไหม (1 = ไม่มีใครมาเก็บ · 0 = เอาไปทิ้งที่ธนาคารขยะ หรือรถขยะมาเก็บ)
  G.trashLeft = function (h) {
    if (G.services('recycle').length) return 0;
    return G.coveredBy('trashbank', h.x, h.y) ? 0 : 1;
  };
  // ช่องว่างข้างบ้านที่จะมีกองขยะ (ติดถนนก่อน)
  function pileSpot(h) {
    const out = [];
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
      const x = h.x + dx, y = h.y + dy;
      if (!dx && !dy) continue;
      if (!G.isLand(x, y) || G.objAt(x, y) || G.isPath(x, y)) continue;
      out.push([x, y, (G.nextToRoad(x, y) ? 0 : 3) + Math.abs(dx) + Math.abs(dy) + Math.random()]);
    }
    out.sort((a, b) => a[2] - b[2]);
    return out[0] || null;
  }
  function trashMorning() {
    const t = T();
    if (t.trashDay === t.day) return;
    t.trashDay = t.day;
    if (!G.cleanOn()) return;
    const plant = G.services('recycle').length > 0;
    // เก็บกองขยะเก่า: โรงคัดแยกขยะเก็บทั้งเมือง ธนาคารขยะเก็บในวงรอบ
    const piles = S.objects.filter((o) => o.type === 'trash');
    const picked = piles.filter((p) => plant || G.coveredBy('trashbank', p.x, p.y));
    if (picked.length) { S.objects = S.objects.filter((o) => !picked.includes(o)); rebuild(); }
    // ขายของรีไซเคิล
    const res = G.residents();
    const homes = new Map(S.objects.filter((o) => o.type === 'house' || o.type === 'condo').map((o) => [o.id, o]));
    const served = res.filter((c) => { const h = homes.get(c.home); return h && G.trashLeft(h) < 1; }).length;
    const coins = Math.floor(served * CC.sell);
    if (coins) S.coins += coins;
    // ขยะใหม่จากบ้านที่ยังไม่มีใครเก็บ
    let amt = t.trash || 0;
    const from = [];
    res.forEach((c) => {
      const h = homes.get(c.home);
      if (!h) return;
      const k = G.trashLeft(h);
      amt += CC.perCitizen * k;
      if (k > 0) from.push(h);
    });
    const made = [];
    let left = S.objects.filter((o) => o.type === 'trash').length;
    while (amt >= 1 && from.length && left < CC.maxPiles) {
      const h = pick(from);
      const at = pileSpot(h);
      amt -= 1;
      if (!at) continue;
      const o = { id: S.nextId++, type: 'trash', x: at[0], y: at[1], v: rnd(0, 2), from: h.id };
      S.objects.push(o);
      rebuild();
      made.push(o);
      left++;
    }
    t.trash = Math.min(1, amt);
    if (picked.length || coins || made.length) emit('trash', { picked: picked.length, coins, made });
  }

  // =============================================================
  //  ครอบครัวและชุมชน (0.12): เด็กเกิด เด็กโต ไปโรงเรียน ลูกแยกบ้าน · ที่พักผ่อน · งานวัด
  //  c.born = วันเกิด · c.schoolDays = วันที่ได้ไปโรงเรียน · c.edu = มีความรู้ · c.wantHome = อยากมีบ้านของตัวเอง
  //  c.moveTo = บ้านใหม่ที่กำลังสร้าง (ย้ายเข้าเมื่อสร้างเสร็จ)
  // =============================================================
  const FA = D.family;
  G.familyOn = () => S.level >= FA.level;
  // บ้านหลังนี้อยู่ได้กี่คน (ตั้งแต่มีครอบครัว มีห้องเผื่อลูกเพิ่ม)
  G.houseCap = (h) => (h.type === 'condo' ? D.condo.cap : TC.houseCap[h.lvl || 1] + (G.familyOn() ? FA.kidRoom || 0 : 0));
  G.waitingHome = () => S.citizens.filter((c) => c.wantHome && !c.moveTo);
  G.housingScore = function () {
    if (!G.factorOn('housing')) return 100;
    const expro = G.exproRecent().reduce((a, e) => a + (D.expro.penalty[e.k] || 0), 0); // (0.14) โดนเวนคืน/ถูกกดราคา ไม่สบายใจ
    const homes = S.objects.filter((o) => G.isHome(o) && !o.b), hurt = homes.filter((o) => o.dmg).length; // (0.28) บ้านเสียหายจากภัย
    const dis = homes.length ? Math.min(60, Math.round((100 * D.disaster.homeScore * hurt) / homes.length)) : 0;
    return Math.max(0, 100 - (G.familyOn() ? FA.waitScore * G.waitingHome().length : 0) - expro - dis);
  };
  G.leisureOf = (h) => D.leisure.some((k) => G.coveredBy(k, h.x, h.y));
  G.leisureScore = function () {
    if (!G.factorOn('leisure')) return 100;
    const hs = liveHouses();
    if (!hs.length) return 100;
    return Math.round((100 * hs.filter(G.leisureOf).length) / hs.length);
  };
  G.inSchool = (c) => { const h = G.byId(c.home); return !!h && G.coveredBy('school', h.x, h.y); };
  G.eduScore = function () {
    if (!G.factorOn('edu')) return 100;
    const kids = G.residents().filter((c) => c.kid);
    if (!kids.length) return 100;
    return Math.round((100 * kids.filter(G.inSchool).length) / kids.length);
  };
  G.educated = (c) => !c.kid && (!!c.edu || G.services('college').length > 0);
  // หน่วยภาษี: คนทำงานที่ไม่ป่วย (คนมีความรู้นับ eduTax เท่า)
  G.taxUnits = function () {
    return G.residents().filter((c) => !c.kid && G.hasJob(c) && !G.isSick(c)).reduce((a, c) => a + (G.educated(c) ? FA.eduTax : 1), 0);
  };
  G.festivalToday = () => T().festival === T().day && G.services('temple').length > 0;

  function grow(c) {
    const t = T();
    c.kid = false;
    c.grownDay = t.day;
    const old = c.name;
    if (/^น้อง/.test(old)) {
      const nn = old.replace(/^น้อง/, 'พี่');
      if (!S.usedNames.includes(nn)) {
        S.usedNames = S.usedNames.filter((n) => n !== old).concat([nn]);
        c.name = nn;
      }
    }
    c.edu = (c.schoolDays || 0) >= FA.growDays * FA.eduShare;
    delete c.school;
    // ยังอยู่บ้านเดียวกับพ่อแม่ → อยากมีบ้านของตัวเอง (อยู่คอนโดมีห้องของตัวเองอยู่แล้ว ไม่ต้องย้าย)
    const home = G.byId(c.home);
    if ((!home || home.type !== 'condo') && S.citizens.some((q) => q !== c && q.home === c.home && !q.kid)) c.wantHome = true;
    return old;
  }
  G.growUp = grow; // ใช้ทดสอบ
  // ที่สำหรับบ้านใหม่ของลูกที่แยกบ้าน: ซ่อมบ้านร้างก่อน ไม่มีก็สร้างในโซนที่อยู่อาศัย
  function moveOutHome() {
    const t = T();
    const ruin = S.objects.find((o) => o.type === 'house' && o.abandoned && !o.b && !S.citizens.some((c) => c.moveTo === o.id));
    if (ruin) {
      ruin.abandoned = false;
      delete ruin.burnt;
      ruin.lvl = 1;
      ruin.b = t.clock + TC.upgradeDays * D.DAY_LEN;
      ruin.day = t.day;
      return { h: ruin, repair: true };
    }
    const hall = S.objects.find((o) => o.type === 'hall');
    const spots = G.homeSpots().map(([x, y]) => [x, y, hall ? Math.hypot(x - hall.x - 1, y - hall.y - 1) : 0]).sort((a, b) => a[2] - b[2]);
    if (!spots.length) {
      const room = condoRoom(2); // (0.15) ไม่มีที่สร้างบ้าน: ย้ายเข้าห้องว่างในคอนโด
      return room ? { h: room, condo: true } : null;
    }
    const [x, y] = spots[Math.floor(Math.random() * Math.min(3, spots.length))];
    clearWild(x, y);
    const h = { id: S.nextId++, type: 'house', x, y, lvl: 1, v: rnd(0, 99), b: t.clock + TC.buildDays * D.DAY_LEN, day: t.day };
    S.objects.push(h);
    rebuild();
    return { h, repair: false };
  }
  function familyMorning() {
    const t = T();
    if (t.famDay === t.day) return;
    t.famDay = t.day;
    if (!G.familyOn()) return;
    const ev = { born: [], grown: [], moved: [], festival: false };
    // เด็กที่มีอยู่ก่อนแล้ว (ยังไม่มีวันเกิด): ให้อายุต่างกันไป จะได้ไม่โตพร้อมกันหมด
    S.citizens.forEach((c) => { if (c.kid && c.born === undefined) c.born = t.day - rnd(0, FA.growDays - 1); });
    const res = G.residents();
    // ไปโรงเรียน (บ้านอยู่ในวงโรงเรียน)
    res.forEach((c) => {
      if (!c.kid) return;
      const h = G.byId(c.home);
      const sc = h && G.services('school').find((o) => G.covers(o, h.x, h.y));
      c.school = sc ? sc.id : null;
      if (sc) c.schoolDays = (c.schoolDays || 0) + 1;
    });
    // โตเป็นผู้ใหญ่
    res.forEach((c) => {
      if (!c.kid || t.day - c.born < FA.growDays) return;
      const old = grow(c);
      ev.grown.push({ c, old });
    });
    if (ev.grown.length) assignJobs();
    // เด็กเกิดใหม่: บ้านที่มีผู้ใหญ่ 2 คนขึ้นไปและยังมีที่ว่าง (วันละไม่เกิน 2 คน)
    const mult = t.H >= TC.complainAt ? 1 : 0.3;
    for (const h of shuffle(liveHouses())) {
      if (ev.born.length >= 2) break;
      const fam = S.citizens.filter((c) => c.home === h.id);
      if (fam.length >= G.houseCap(h) || fam.filter((c) => !c.kid).length < 2) continue;
      if (Math.random() >= FA.birth * mult) continue;
      const c = addCitizen(S, newPerson(S, true), h.id);
      c.born = t.day;
      ev.born.push({ c, parent: fam.find((q) => !q.kid) });
    }
    // ลูกที่โตแล้วแยกบ้าน (บางทีแต่งงานแล้วคู่ย้ายมาด้วย)
    for (const c of shuffle(G.waitingHome())) {
      if (ev.moved.length >= FA.moveOut) break;
      const r = moveOutHome();
      if (!r) break;
      c.wantHome = false;
      if (r.condo) c.home = r.h.id; // คอนโดสร้างเสร็จแล้ว ย้ายเข้าได้เลย
      else c.moveTo = r.h.id;
      let partner = null;
      if (Math.random() < FA.marry) {
        partner = addCitizen(S, newPerson(S, false), r.h.id);
      }
      ev.moved.push({ c, partner, h: r.h, repair: r.repair });
    }
    // งานวัด
    if (G.services('temple').length && t.day % D.community.festivalEvery === 0) {
      t.festival = t.day;
      ev.festival = true;
    }
    if (ev.born.length || ev.grown.length || ev.moved.length || ev.festival) emit('family', ev);
  }

  // =============================================================
  //  ตึกแถว (0.15): ครอบครัวใหม่สร้างเองในโซนพาณิชย์ ชั้นล่างเปิดร้าน (จ้าง 2 คน) ชั้นบนอยู่อาศัย
  //  ตึกแถว = บ้าน (type 'house') ที่มี o.shop · บ้านที่อยู่ใกล้ร้านที่เปิดอยู่ ชาวเมืองพอใจขึ้นนิดหน่อย (โบนัส ไม่มีร้านก็ไม่ลด)
  // =============================================================
  const SH = D.shops;
  G.shopHouses = () => S.objects.filter((o) => o.type === 'house' && o.shop && !o.abandoned);
  G.shopKind = (o) => SH.kinds.find((k) => k.id === (o && o.shop)) || SH.kinds[0];
  G.shopName = (o) => G.shopKind(o).name;
  G.nearShop = (h) => G.shopHouses().some((o) => G.shopOpen(o) && Math.hypot(o.x - h.x, o.y - h.y) <= SH.radius);
  G.shopsOn = () => S.level >= SH.level && G.shopHouses().some(G.shopOpen);
  // บ้านที่มีร้านใกล้ ๆ กี่ % (ใช้โชว์) และโบนัสความสุข
  G.shopsScore = function () {
    const hs = liveHouses();
    if (!hs.length || !G.shopsOn()) return 0;
    return Math.round((100 * hs.filter(G.nearShop).length) / hs.length);
  };
  G.shopsBonus = () => (G.shopsOn() ? Math.round((SH.bonus * G.shopsScore()) / 100) : 0);
  // ครอบครัวใหม่อยากเปิดร้านไหม: มีที่ว่างในโซนพาณิชย์ และร้านยังน้อย (หรือโซนบ้านเต็มแล้ว)
  // (0.26) ที่ว่างในโซนพาณิชย์ที่ตึกแถวใช้ได้: เว้นที่ 2×2 ที่นักลงทุนกำลังจะมาสร้างอาคารสำนักงาน (ตอนมีคนว่างงานรออยู่)
  function shopSpotsFree() {
    const sp = G.shopSpots();
    const keep = G.officeWanted() ? G.officeSpot() : null;
    return keep ? sp.filter(([x, y]) => !(x >= keep[0] && x <= keep[0] + 1 && y >= keep[1] && y <= keep[1] + 1)) : sp;
  }
  function shopWanted(resSpots) {
    if (S.level < SH.level || !shopSpotsFree().length) return false;
    const homes = S.objects.filter(G.isHome).length;
    return G.shopHouses().length < 1 + Math.floor(homes / SH.perHomes) || !resSpots;
  }
  // ร้านแบบไหนดี: ร้านที่ในเมืองยังมีน้อยที่สุด (ร้านหลากหลาย)
  function pickShopKind() {
    const n = (id) => G.shopHouses().filter((o) => o.shop === id).length;
    const min = Math.min(...SH.kinds.map((k) => n(k.id)));
    return pick(SH.kinds.filter((k) => n(k.id) === min)).id;
  }
  function buildShopHouse(t) {
    const hall = S.objects.find((o) => o.type === 'hall');
    const spots = shopSpotsFree().map(([x, y]) => [x, y, hall ? Math.hypot(x - hall.x - 1, y - hall.y - 1) : 0]).sort((a, b) => a[2] - b[2]);
    if (!spots.length) return null;
    const [x, y] = spots[Math.floor(Math.random() * Math.min(3, spots.length))];
    clearWild(x, y);
    const h = { id: S.nextId++, type: 'house', x, y, lvl: 1, v: rnd(0, 99), shop: pickShopKind(), b: t.clock + TC.buildDays * D.DAY_LEN, day: t.day };
    S.objects.push(h);
    rebuild();
    return h;
  }
  G.buildShopHouse = () => buildShopHouse(T()); // ใช้ทดสอบ

  // =============================================================
  //  คอนโด (0.15): นักลงทุนสร้างในโซนที่อยู่อาศัย (ที่ว่าง 2×2 ติดถนน) ตอนเลเวลสูงและที่อยู่ไม่พอ
  //  อยู่ได้ D.condo.cap คน · คนที่รอบ้าน (ลูกที่อยากแยกบ้าน ครอบครัวใหม่) ย้ายเข้าห้องว่างได้เลย
  // =============================================================
  const CD = D.condo;
  G.condos = (all) => S.objects.filter((o) => o.type === 'condo' && (all || !building(o)));
  G.condoPeople = (o) => S.citizens.filter((c) => c.home === o.id || c.moveTo === o.id).length;
  G.condoFree = (o) => Math.max(0, CD.cap - G.condoPeople(o));
  // คอนโดที่สร้างเสร็จแล้วและมีห้องว่างพอ n คน
  function condoRoom(n, skip) {
    if (!n) return null;
    return G.condos().filter((o) => o !== skip && G.condoFree(o) >= n).sort((a, b) => G.condoFree(b) - G.condoFree(a))[0] || null;
  }
  // ที่ 2×2 ในโซนที่อยู่อาศัย: ว่างทั้ง 4 ช่อง ติดถนนอย่างน้อย 1 ช่อง (ใกล้ศาลาว่าการก่อน)
  G.condoSpot = function () {
    const hall = S.objects.find((o) => o.type === 'hall');
    let best = null, bd = Infinity;
    for (const [x, y, k] of zoneArr) {
      if (k !== 'res') continue;
      let ok = true, road = false, pv = false;
      for (let i = 0; i < 2 && ok; i++)
        for (let j = 0; j < 2 && ok; j++) {
          if (G.zoneAt(x + i, y + j) !== 'res' || !buildable(x + i, y + j)) ok = false;
          else {
            if (roadOK(x + i, y + j)) road = true;
            if (N4.some(([dx, dy]) => pavedSet.has((x + i + dx) + ',' + (y + j + dy)))) pv = true; // (0.33) คอนโดต้องติดถนนลาดยาง
          }
        }
      if (!ok || !road || !pv) continue;
      const d = hall ? Math.hypot(x - hall.x, y - hall.y) : 0;
      if (d < bd) { bd = d; best = [x, y]; }
    }
    return best;
  };
  // นักลงทุนมาสร้างคอนโด: เลเวลถึง + มีคนรอที่อยู่ + คอนโดเดิมห้องเต็ม + ไม่ได้เพิ่งสร้าง
  G.buildCondo = function (pressure) {
    const t = T();
    if (S.level < CD.level || !(pressure > 0)) return null;
    if (G.homeSpots().length >= 3 && pressure < 3) return null; // ยังมีที่สร้างบ้านพอ ไม่ต้องมีคอนโด
    const all = G.condos(true);
    if (all.some(building) || all.some((o) => G.condoFree(o) >= 2)) return null;
    if (t.condoDay !== undefined && t.day - t.condoDay < CD.gap) return null;
    const at = G.condoSpot();
    if (!at) return null;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) clearWild(at[0] + i, at[1] + j);
    const o = { id: S.nextId++, type: 'condo', x: at[0], y: at[1], v: rnd(0, 99), b: t.clock + CD.buildDays * D.DAY_LEN, day: t.day };
    S.objects.push(o);
    rebuild();
    t.condoDay = t.day;
    emit('condonew', { o });
    return o;
  };
  // คอนโดสร้างเสร็จ: คนที่รอแยกบ้านอยู่ ย้ายเข้าเลย
  function condoOpen(o) {
    const moved = [];
    for (const c of G.waitingHome()) {
      if (G.condoFree(o) <= 0) break;
      c.home = o.id; c.wantHome = false;
      moved.push(c.name);
    }
    return moved;
  }
  // คนจากคอนโดที่โดนเวนคืนไปอยู่ไหน: คอนโดอื่นที่ว่าง → บ้านร้าง/บ้านใหม่ในโซนบ้าน (หลังละ 3 คน) → ย้ายไปอยู่กับญาติต่างเมือง
  const PER_HOME = 3;
  function rehomePlan(n, skip) {
    const out = { condo: 0, house: 0, homes: 0, leave: 0 };
    let left = n;
    G.condos().forEach((o) => { if (o === skip) return; const k = Math.min(left, G.condoFree(o)); out.condo += k; left -= k; });
    const ruins = S.objects.filter((o) => o.type === 'house' && o.abandoned && !o.b && !S.citizens.some((c) => c.moveTo === o.id)).length;
    out.homes = Math.min(ruins + G.homeSpots().length, Math.ceil(left / PER_HOME));
    out.house = Math.min(left, out.homes * PER_HOME);
    left -= out.house;
    out.leave = left;
    return out;
  }
  G.rehomePlan = rehomePlan;
  function rehome(people) {
    const t = T(), out = { condo: 0, house: 0, homes: 0, leave: 0 };
    const rest = people.slice();
    rest.forEach((c) => { delete c.moveTo; });
    G.condos().forEach((o) => { while (rest.length && G.condoFree(o) > 0) { rest.shift().home = o.id; out.condo++; } });
    while (rest.length) {
      const r = relocSpot(null);
      if (!r || !(r.ruin || r.at)) break;
      let h;
      if (r.ruin) {
        h = r.ruin;
        h.abandoned = false; delete h.burnt;
        h.lvl = Math.max(2, h.lvl || 1);
        h.b = t.clock + TC.upgradeDays * D.DAY_LEN;
      } else {
        const [x, y] = r.at;
        clearWild(x, y);
        h = { id: S.nextId++, type: 'house', x, y, lvl: 2, v: rnd(0, 99), b: t.clock + TC.buildDays * D.DAY_LEN };
        S.objects.push(h);
        rebuild();
      }
      h.day = t.day;
      const grp = rest.splice(0, PER_HOME);
      grp.forEach((c) => { c.home = h.id; });
      out.house += grp.length; out.homes++;
    }
    if (rest.length) {
      S.citizens = S.citizens.filter((c) => !rest.includes(c));
      S.usedNames = S.usedNames.filter((n) => !rest.some((g) => g.name === n));
      forgetCitizens(rest);
      out.leave = rest.length;
    }
    assignJobs();
    return out;
  }

  // =============================================================
  //  เครื่องนุ่งห่ม (0.13): ชาวนาปลูกฝ้าย → โรงทอผ้า (นักลงทุนสร้างเอง) ทอเป็นเสื้อผ้า → ชาวเมืองซื้อที่ตลาด
  //  c.cloth = วันที่ได้เสื้อผ้าใหม่ครั้งล่าสุด · S.econ.cloth = เสื้อผ้าที่วางขายในตลาด (ของโรงทอผ้า)
  //  t.cbuys = นัดซื้อเสื้อผ้าของวันนี้ · ไม่มีใครเดือดร้อนจนอยู่ไม่ได้ แค่ไม่พอใจถ้าเสื้อผ้าเก่าเกินไป
  // =============================================================
  const CL = D.cloth;
  G.clothOn = () => S.level >= CL.level;
  G.clothAge = (c) => (c.cloth === undefined ? 0 : T().day - c.cloth);
  // คะแนนเสื้อผ้าของคนหนึ่งคน: ใหม่ = 1 · เก่ากว่า every วันเริ่มลดลง · เก่าถึง wear วัน = 0
  const clothFresh = (c) => Math.max(0, Math.min(1, (CL.wear - G.clothAge(c)) / Math.max(1, CL.wear - CL.every)));
  G.clothingScore = function () {
    if (!G.clothOn()) return 100;
    const res = G.residents();
    if (!res.length) return 100;
    return Math.round((100 * res.reduce((a, c) => a + clothFresh(c), 0)) / res.length);
  };
  G.textiles = (all) => S.objects.filter((o) => o.type === 'textile' && (all || !building(o)));
  G.clothStock = () => Math.floor((S.econ && S.econ.cloth) || 0);
  // ชาวเมืองที่เพิ่งมีเสื้อผ้าเมื่อเลเวลถึง: ให้อายุเสื้อผ้าต่างกันไป จะได้ไม่อยากซื้อพร้อมกันหมด
  function clothInit() {
    if (!G.clothOn()) return;
    const day = T().day;
    S.citizens.forEach((c) => { if (c.cloth === undefined) c.cloth = day - rnd(0, CL.every - 1); });
  }
  G.clothInit = clothInit;
  // ฝ้ายที่โรงทอผ้าต้องใช้ (ส่งให้ econ.js): ต้องการต่อวัน (ใช้ตั้งราคา) และจะรับซื้อวันนี้กี่ชิ้น
  function clothPlan(pop) {
    const mills = G.clothOn() ? G.textiles().length : 0;
    if (!mills) return { cottonDem: 0, cottonWant: 0, perCotton: CL.perCotton };
    const need = pop / CL.every; // เสื้อผ้าที่ชาวเมืองซื้อต่อวัน
    const lack = Math.max(0, need * CL.stockDays - ((S.econ && S.econ.cloth) || 0));
    return { cottonDem: need / CL.perCotton, cottonWant: Math.min(Math.floor(mills * D.textile.buy * G.factoryPower('textile')), Math.ceil(lack / CL.perCotton)), perCotton: CL.perCotton };
  }
  G.clothPlan = () => clothPlan(G.pop());
  // ชาวเมืองซื้อเสื้อผ้า 1 ชุด (เงินเป็นของโรงทอผ้า รัฐได้ค่าแผง)
  function doClothBuy(b) {
    const t = T(), c = S.citizens.find((q) => q.id === b.cid);
    if (!c) return;
    if (G.clothStock() < 1) {
      c.clothMiss = t.day;
      t.clothMiss = (t.clothMiss || 0) + 1;
      emit('noclothes', { cid: c.id });
      return;
    }
    S.econ.cloth -= 1;
    c.cloth = t.day;
    delete c.clothMiss;
    const fee = Math.round(CL.price * E.CFG.fee);
    t.till = (t.till || 0) + fee;
    t.clothSold = (t.clothSold || 0) + 1;
    emit('clothbuy', { cid: c.id, coins: fee });
  }
  // นักลงทุนมาสร้างโรงทอผ้า: ถึงเลเวลแล้ว + ยังไม่มีโรงทอผ้า (หรือมีแล้วแต่ทอไม่ทันชาวเมือง) + มีที่ 2×2 ในโซนอุตสาหกรรม
  //   คืน { o } เมื่อสร้าง · { nospace } เมื่ออยากสร้างแต่ไม่มีที่ (บอกผู้เล่นไม่เกินทุก 3 วัน) · null ถ้าไม่ต้องสร้าง
  G.buildTextile = function () {
    if (!G.clothOn()) return null;
    const all = G.textiles(true);
    if (all.some(building)) return null;
    const need = G.pop() / CL.every;
    if (all.length && all.length * D.textile.buy * CL.perCotton >= need) return null;
    const at = G.millSpot();
    if (!at) {
      const t = T();
      if (t.textileAsk && t.day - t.textileAsk < 3) return null;
      t.textileAsk = t.day;
      return { nospace: true };
    }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) clearWild(at[0] + i, at[1] + j);
    const o = { id: S.nextId++, type: 'textile', x: at[0], y: at[1], b: T().clock + D.textile.buildDays * D.DAY_LEN };
    S.objects.push(o);
    rebuild();
    emit('textilenew', { o });
    return { o };
  };

  // นักลงทุนมาสร้างโรงสี: มีคนว่างงานพอ + มีที่ 2×2 ในโซนอุตสาหกรรมที่ถนนถึง + โรงสีเดิมคนเต็มแล้ว
  G.millSpot = function () {
    const r = D.mill.smoke;
    const homes = S.objects.filter((h) => h.type === 'house' && !h.abandoned);
    let best = null, bestN = Infinity;
    for (const [x, y, k] of zoneArr) {
      if (k !== 'ind') continue;
      let ok = true, road = false;
      for (let i = 0; i < 2 && ok; i++)
        for (let j = 0; j < 2 && ok; j++) {
          if (G.zoneAt(x + i, y + j) !== 'ind' || !buildable(x + i, y + j)) ok = false;
          else if (roadOK(x + i, y + j)) road = true;
        }
      if (!ok || !road) continue;
      // เลือกที่ที่มีบ้านโดนควันน้อยที่สุด
      const n = homes.filter((h) => h.x >= x - r && h.x <= x + 1 + r && h.y >= y - r && h.y <= y + 1 + r).length;
      if (n < bestN) { best = [x, y]; bestN = n; }
    }
    return best;
  };
  G.buildMill = function () {
    if (S.level < D.zones.ind.level) return null;
    const mills = S.objects.filter((o) => o.type === 'mill');
    if (mills.some(building)) return null;
    if (mills.some((o) => G.workersAt(o).length < D.jobs.mill.slots)) return null;
    if (G.jobStats().jobless < D.mill.minJobless) return null;
    const at = G.millSpot();
    if (!at) return null;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) clearWild(at[0] + i, at[1] + j);
    const o = { id: S.nextId++, type: 'mill', x: at[0], y: at[1], b: T().clock + D.mill.buildDays * D.DAY_LEN };
    S.objects.push(o);
    rebuild();
    emit('millnew', { o });
    return o;
  };
  // =============================================================
  //  อาคารสำนักงาน (0.26): นักลงทุนสร้างในโซนพาณิชย์ (ที่ว่าง 2×2 ติดถนน ใกล้ศาลาว่าการก่อน)
  //  เมื่อถึงเลเวล + มีคนว่างงานพอ + ออฟฟิศเดิมคนเต็มแล้ว + ไม่ได้เพิ่งสร้าง · จ้างพนักงาน (คนเรียนจบก่อน) · ใช้ไฟ
  // =============================================================
  const OF = D.office;
  G.offices = (all) => S.objects.filter((o) => o.type === 'office' && (all || !building(o)));
  G.officeOn = () => S.level >= OF.level;
  // ทำงานได้กี่เท่า: มีไฟ (หรือยังไม่ถึงเลเวลไฟฟ้า) = เต็มที่ · ไม่มีไฟ = ครึ่งเดียว
  G.officePower = (o) => (!G.powerOn() || powerGrid().on.has(o.id) ? 1 : PW.factory);
  G.officeSpot = function () {
    const hall = S.objects.find((o) => o.type === 'hall');
    let best = null, bd = Infinity;
    for (const [x, y, k] of zoneArr) {
      if (k !== 'com') continue;
      let ok = true, road = false;
      for (let i = 0; i < 2 && ok; i++)
        for (let j = 0; j < 2 && ok; j++) {
          if (G.zoneAt(x + i, y + j) !== 'com' || !buildable(x + i, y + j)) ok = false;
          else if (roadOK(x + i, y + j)) road = true;
        }
      if (!ok || !road) continue;
      const d = hall ? Math.hypot(x - hall.x, y - hall.y) : 0;
      if (d < bd) { bd = d; best = [x, y]; }
    }
    return best;
  };
  // คนว่างงานที่ยังไม่มีที่ไหนรอรับ (หักตำแหน่งของที่ทำงานที่กำลังสร้างอยู่)
  G.freeJobless = function () {
    const wait = S.objects.filter((o) => building(o) && o.type !== 'house' && D.jobs[o.type]).reduce((a, o) => a + D.jobs[o.type].slots, 0);
    return G.jobStats().jobless - wait;
  };
  // นักลงทุนอยากสร้างไหม: ถึงเลเวล + ไม่มีหลังที่กำลังสร้าง + หลังเดิมคนเต็ม + มีคนว่างงานพอ
  G.officeWanted = function () {
    if (!G.officeOn()) return false;
    const all = G.offices(true);
    return !all.some(building) && !all.some((o) => G.workersAt(o).length < G.officeSlots(o)) && G.freeJobless() >= OF.minJobless;
  };
  //   คืน { o } เมื่อสร้าง · { nospace } เมื่ออยากสร้างแต่ไม่มีที่ (บอกผู้เล่นไม่เกินทุก D.office.askEvery วัน) · null ถ้าไม่ต้องสร้าง
  G.buildOffice = function () {
    if (!G.officeWanted()) return null;
    const t = T();
    if (t.officeDay !== undefined && t.day - t.officeDay < OF.gap) return null;
    const at = G.officeSpot();
    if (!at) {
      if (t.officeAsk !== undefined && t.day - t.officeAsk < OF.askEvery) return null;
      t.officeAsk = t.day;
      return { nospace: true };
    }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) clearWild(at[0] + i, at[1] + j);
    const o = { id: S.nextId++, type: 'office', x: at[0], y: at[1], v: rnd(0, 99), b: t.clock + OF.buildDays * D.DAY_LEN, day: t.day };
    S.objects.push(o);
    rebuild();
    t.officeDay = t.day;
    emit('officenew', { o });
    return { o };
  };

  // บ้านที่โดนควันโรงสี
  G.smokyHouses = function () {
    const mills = S.objects.filter((o) => (o.type === 'mill' || o.type === 'gasplant') && !building(o)); // (0.16) โรงไฟฟ้าก๊าซก็มีควัน
    if (!mills.length) return [];
    const rOf = (m) => (m.type === 'gasplant' ? D.power.smoke : D.mill.smoke);
    return S.objects.filter((h) => h.type === 'house' && !h.abandoned && mills.some((m) => { const r = rOf(m); return h.x >= m.x - r && h.x <= m.x + 1 + r && h.y >= m.y - r && h.y <= m.y + 1 + r; }));
  };
  // บุกเบิกที่นา n แปลงในโซนเกษตร: ต้องเดินไปถึงได้ (ติดถนนหรือติดที่นา) และชอบอยู่ติดที่นาเดิม (แปลงใหญ่)
  G.breakGround = function (n) {
    const plots = S.objects.filter((o) => o.type === 'plot');
    const cx = plots.length ? plots.reduce((a, p) => a + p.x, 0) / plots.length : 0;
    const cy = plots.length ? plots.reduce((a, p) => a + p.y, 0) / plots.length : 0;
    const made = [];
    for (let i = 0; i < n; i++) {
      const cand = G.farmSpots().filter(([x, y]) => G.zoneServed(x, y, 'farm'));
      if (!cand.length) break;
      const last = made[made.length - 1];
      const score = ([x, y]) => {
        let sc = 0;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const o = G.objAt(x + dx, y + dy); if (o && o.type === 'plot') sc += 10; });
        if (last && Math.abs(last[0] - x) + Math.abs(last[1] - y) === 1) sc += 6;
        if (plots.length) sc -= Math.hypot(x - cx, y - cy) * 0.5;
        return sc + (G.nextToRoad(x, y) ? 1 : 0);
      };
      cand.sort((a, b) => score(b) - score(a));
      const [x, y] = cand[0];
      clearWild(x, y);
      S.objects.push({ id: S.nextId++, type: 'plot', x, y, owner: null, crop: null, fresh: true });
      rebuild();
      made.push([x, y]);
    }
    return made;
  };
  // (0.15) ทำคอกสัตว์ใหม่ 1 คอกในโซนปศุสัตว์ (ต้องเดินไปถึง: ติดถนน หรือติดคอกที่ต่อถึงถนน) ชอบอยู่ติดคอกเดิม
  G.breakPen = function (kind) {
    const cand = G.liveSpots().filter(([x, y]) => G.zoneServed(x, y, 'live'));
    if (!cand.length) return null;
    const pens = S.objects.filter((o) => o.type === 'pen');
    const score = ([x, y]) => {
      let sc = 0;
      N4.forEach(([dx, dy]) => { const o = G.objAt(x + dx, y + dy); if (o && o.type === 'pen') sc += 4; });
      if (roadOK(x, y)) sc += 2;
      if (pens.length) sc -= Math.min(...pens.map((q) => Math.abs(q.x - x) + Math.abs(q.y - y))) * 0.3;
      return sc;
    };
    cand.sort((a, b) => score(b) - score(a) || a[1] - b[1] || a[0] - b[0]);
    const [x, y] = cand[0];
    clearWild(x, y);
    const o = { id: S.nextId++, type: 'pen', x, y, kind, owner: null, fresh: true };
    S.objects.push(o);
    rebuild();
    return o;
  };
  G.pens = () => S.objects.filter((o) => o.type === 'pen');

  // แปลงใหญ่: ที่นาที่ติดกันเป็นผืนเดียวได้ผลผลิตเพิ่ม
  function updateClusters() {
    const plots = S.objects.filter((o) => o.type === 'plot');
    const at = new Map(plots.map((p) => [p.x + ',' + p.y, p]));
    const seen = new Set();
    plots.forEach((p) => {
      if (seen.has(p)) return;
      const g = [], q = [p];
      seen.add(p);
      while (q.length) {
        const c = q.pop();
        g.push(c);
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
          const nb = at.get((c.x + dx) + ',' + (c.y + dy));
          if (nb && !seen.has(nb)) { seen.add(nb); q.push(nb); }
        });
      }
      const tier = D.farm.big.find((b) => g.length >= b.n);
      g.forEach((c) => { c.cl = g.length; c.mul = 1 + (tier ? tier.bonus : 0); });
    });
  }
  G.updateClusters = updateClusters;
  G.econCtx = econCtx;
  G.setFloor = function (i) {
    S.econ.floor = i;
    emit('policy', { floor: i });
  };
  // ที่ว่างขนาด w×h (ต้นไม้ป่า พุ่มไม้ ก้อนหิน เคลียร์ให้ได้) ที่มีถนนติดอย่างน้อยหนึ่งช่อง
  const wildThing = (o) => (o.type === 'tree' && o.wild) || o.type === 'bush' || (o.type === 'rock' && !o.beach);
  function blockFree(x0, y0, w, h) {
    for (let dx = 0; dx < w; dx++)
      for (let dy = 0; dy < h; dy++) {
        const x = x0 + dx, y = y0 + dy;
        if (!G.isLand(x, y) || G.isPath(x, y)) return false;
        const o = G.objAt(x, y);
        if (o && !wildThing(o)) return false;
      }
    for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < h; dy++) if (G.nextToRoad(x0 + dx, y0 + dy)) return true;
    return false;
  }
  G.grantFarmland = function () {
    if (S.farmGranted || S.level < D.farm.unlockLevel) return false;
    S.farmGranted = true;
    const need = E.plotsNeeded(S, D, G.pop(), false) * D.farm.startShare;
    const n = Math.max(D.farm.minPlots, Math.min(D.farm.maxPlots, 2 * Math.round(need / 2)));
    const L = D.layout.plots.slice(0, n);
    const x0 = Math.min(...L.map((p) => p[0])), y0 = Math.min(...L.map((p) => p[1]));
    const w = Math.max(...L.map((p) => p[0])) - x0 + 1, h = Math.max(...L.map((p) => p[1])) - y0 + 1;
    let at = blockFree(x0, y0, w, h) ? [x0, y0] : null;
    for (let r = 1; r <= 12 && !at; r++) {
      for (let dy = -r; dy <= r && !at; dy++)
        for (let dx = -r; dx <= r && !at; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          if (blockFree(x0 + dx, y0 + dy, w, h)) at = [x0 + dx, y0 + dy];
        }
    }
    if (!at) return false;
    const cells = L.map(([x, y]) => [x - x0 + at[0], y - y0 + at[1]]);
    const clear = new Set(cells.map(([x, y]) => G.objAt(x, y)).filter(Boolean));
    S.objects = S.objects.filter((o) => !clear.has(o));
    cells.forEach(([x, y]) => S.objects.push({ id: S.nextId++, type: 'plot', x, y, owner: null, crop: null }));
    rebuild();
    // วาดโซนเกษตรรอบที่นาชุดแรกให้ด้วย ชาวนารุ่นต่อไปจะได้บุกเบิกต่อ
    const dx = at[0] - x0, dy = at[1] - y0;
    G.paintZone('farm', cells.concat(D.layout.farmZone.map(([x, y]) => [x + dx, y + dy])));
    E.ensure(S, D);
    const plots = S.objects.filter((o) => o.type === 'plot' && !o.owner);
    const adults = G.residents().filter((c) => !c.kid && !c.job);
    for (let i = 0; i < Math.ceil(n / E.CFG.plotsPerFarmer) && adults.length; i++) {
      const f = adults.splice(Math.floor(Math.random() * adults.length), 1)[0];
      f.job = 'farmer';
      f.since = T().day;
      plots.filter((p) => !p.owner).slice(0, E.CFG.plotsPerFarmer).forEach((p) => { p.owner = f.id; });
    }
    // ชาวนาชุดแรกลงมือปลูกได้เลยวันนี้
    if (S.econ.day === T().day) S.econ.day = -1;
    econStart();
    emit('farmgrant', { cells, farmers: E.farmers(S).map((f) => f.id) });
    return true;
  };

  G.stockMarket = function (id, qty) {
    const room = TC.marketCap - G.marketStock();
    qty = Math.min(qty, G.count(id), room);
    if (qty <= 0) return 0;
    S.items[id] -= qty;
    if (!S.items[id]) delete S.items[id];
    T().market[id] = (T().market[id] || 0) + qty;
    E.inject(S, D, id, qty); // ของขาดตลาดอยู่ → ราคาวันนี้ลดลงทันที
    emit('stock', { id, qty });
    return qty;
  };

  G.setTax = function (i) {
    T().tax = i;
    emit('tax', { i });
  };

  G.beautyScore = function (pop) {
    let pts = 0;
    S.objects.forEach((o) => {
      if (o.type === 'tree' && o.wild) return;
      pts += TC.beautyPoints[o.type] || 0;
    });
    if (lampSet.size) pts += (powerGrid().lampsOn || 0) * D.lights.beauty; // (0.35) ไฟถนนสว่าง เมืองสวยขึ้น
    const base = Math.min(100, Math.round((pts / Math.max(1, pop) / TC.beautyPerCitizen) * 100));
    // ควันโรงสีทำให้บ้านใกล้ ๆ ไม่น่าอยู่
    const houses = S.objects.filter((o) => o.type === 'house' && !o.abandoned).length;
    const smoky = G.smokyHouses().length;
    return Math.round(base * (1 - (0.6 * smoky) / Math.max(1, houses)));
  };
  // น้ำสะอาด: บ้านที่หอถังประปา/โรงผลิตน้ำประปาดูแลใช้น้ำประปา คนที่เหลือใช้บ่อน้ำ (บ่อละ wellServes คน)
  G.waterScore = function (pop) {
    const res = G.residents();
    pop = Math.max(pop || 0, res.length);
    const homes = new Map(S.objects.filter((o) => o.type === 'house' || o.type === 'condo').map((o) => [o.id, o]));
    const piped = res.filter((c) => { const h = homes.get(c.home); return h && G.tapWater(h); }).length;
    const wells = S.objects.filter((o) => o.type === 'well').length;
    const served = piped + Math.min(Math.max(0, pop - piped), wells * TC.wellServes);
    return Math.min(100, Math.round((served / Math.max(1, pop)) * 100 * G.disWater())); // (0.28) ภัยแล้ง น้ำไม่พอ
  };
  // ค่าความสุขที่กำลังจะเป็น (ดูสดได้ระหว่างวัน)
  G.factors = function () {
    const t = T(), pop = G.pop();
    const due = t.buys.filter((b) => b.done).length;
    let food;
    const have = G.goodsCount();
    if (due > 0) food = (t.sold / due) * 100;
    else food = have >= Math.max(1, pop) ? 100 : Math.round((have / Math.max(1, pop)) * 100);
    if (t.kinds.length >= 3) food = Math.min(100, food + 10);
    food = Math.round(food);
    const tax = TC.taxLevels[t.tax].score;
    const beauty = G.beautyScore(pop);
    const water = G.waterScore(pop);
    const ec = E.scores(S, D);
    const w = TC.weights;
    const js = G.jobStats();
    const jobs = js.adults ? Math.round((js.workers / js.adults) * 100) : 100;
    const health = G.healthScore(), safety = G.safetyScore(), clean = G.cleanScore();
    const v = { food, tax, beauty, water, price: ec.price, farm: ec.farm, jobs, health, safety, clean, housing: G.housingScore(), leisure: G.leisureScore(), edu: G.eduScore(), clothing: G.clothingScore(), power: G.powerScore() };
    const wfb = G.welfareBonus(); // (0.34) ไฟ/น้ำฟรี ค่าครองชีพลดลง
    if (wfb.price) v.price = Math.min(100, v.price + wfb.price);
    // นับเฉพาะเรื่องที่ปลดล็อกแล้ว แล้วคิดตามสัดส่วนน้ำหนัก
    let sw = 0, sv = 0;
    Object.keys(w).forEach((k) => { if (v[k] === undefined || !G.factorOn(k)) return; sw += w[k]; sv += w[k] * v[k]; });
    let target = Math.round(sv / Math.max(1e-6, sw));
    if (G.festivalToday()) target = Math.min(100, target + D.community.festivalBonus); // งานวัด ชาวเมืองมีความสุข
    const shopsBonus = G.shopsBonus(); // (0.15) มีร้านในตึกแถวใกล้บ้าน
    if (shopsBonus) target = Math.min(100, target + shopsBonus);
    const towerBonus = G.towerBonus(); // (0.27) หอคอยประจำเมือง ชาวเมืองภูมิใจ
    if (towerBonus) target = Math.min(100, target + towerBonus);
    const pavedBonus = G.pavedBonus(); // (0.33) บ้านติดถนนลาดยาง
    if (pavedBonus) target = Math.min(100, target + pavedBonus);
    if (wfb.happy) target = Math.min(100, target + wfb.happy); // (0.34) สวัสดิการรัฐ
    const lightBonus = G.lightBonus(); // (0.35) ถนนสว่างตอนกลางคืน
    if (lightBonus) target = Math.min(100, target + lightBonus);
    const trainBonus = G.trainBonus(); // (0.36) บ้านใกล้สถานีรถไฟฟ้า
    if (trainBonus) target = Math.min(100, target + trainBonus);
    return Object.assign(v, { cpi: ec.cpi, target, shops: G.shopsScore(), shopsBonus, towerBonus, paved: G.pavedScore(), pavedBonus, welfare: wfb, light: G.lightScore(), lightBonus, train: Math.round(G.trainShare() * 100), trainBonus });
  };
  // เรื่องที่ชาวเมืองไม่พอใจที่สุด
  G.worstFactor = function (f) {
    f = f || G.factors();
    const list = Object.keys(TC.weights).filter((k) => f[k] !== undefined && G.factorOn(k)).map((k) => [k, f[k]]);
    list.sort((a, b) => a[1] - b[1]);
    return list[0][1] < 70 ? list[0][0] : null;
  };

  function freeName() { return D.people.find((q) => !S.usedNames.includes(q.name)) || newPerson(S, false); }

  // =============================================================
  //  GDP (0.19): มูลค่าของและบริการที่เมืองผลิตได้ต่อวัน คิดที่ราคาฐาน (GDP ที่แท้จริง ราคาตลาดขึ้นลงไม่ทำให้ GDP เหวี่ยง)
  //  S.gdp = { cur: {farm, live, ind, svc} ของวันนี้, mine: ส่วนที่มาจากฟาร์มของรัฐ (ไม่เก็บภาษีตัวเอง), hist: [{d, v, farm, live, ind, svc, g, xp}] }
  // =============================================================
  const GD = D.gdp;
  const GKEYS = ['farm', 'live', 'ind', 'svc'];
  function gdpS() {
    if (!S.gdp) S.gdp = { cur: { farm: 0, live: 0, ind: 0, svc: 0 }, mine: 0, hist: [] };
    return S.gdp;
  }
  function gdpAdd(k, v, mine) {
    if (!(v > 0)) return;
    const g = gdpS();
    g.cur[k] = (g.cur[k] || 0) + v;
    if (mine) g.mine += v;
  }
  // คนทำงาน (ไม่ป่วย) วันนี้: บริการ / โรงไฟฟ้า (โรงสี โรงทอผ้า คิดจากมูลค่าเพิ่มแทน · ชาวนา คนเลี้ยงสัตว์ คิดจากผลผลิต)
  function gdpWorkers() {
    let svc = 0, power = 0;
    const byId = new Map(S.objects.map((o) => [o.id, o]));
    G.residents().forEach((c) => {
      if (!c.work || c.kid || G.isSick(c)) return;
      const o = byId.get(c.work);
      const k = o && G.jobKey(o);
      if (!k || k === 'mill' || k === 'textile' || k === 'fishery') return; // (0.25) ชาวประมงคิดจากของที่จับได้
      if (k === 'gasplant' || k === 'hydro') power++;
      else svc += k === 'office' ? (GD.office / GD.svc) * G.officePower(o) : 1; // (0.26) พนักงานออฟฟิศผลิตได้มากกว่า (ไม่มีไฟได้ครึ่งเดียว)
    });
    return { svc: svc * GD.svc, power: power * GD.power };
  }
  // ผลผลิตตอนจบวัน: ชาวนา คอกสัตว์ โรงสี โรงทอผ้า คนทำงาน
  function gdpEndDay(er) {
    (er.harvest || []).forEach((h) => { if (h.n > 0) gdpAdd(E.isGood(D, h.crop) ? 'live' : 'farm', h.n * E.P0(D, h.crop)); });
    const e = S.econ || {};
    Object.keys(e.milled || {}).forEach((c) => gdpAdd('ind', e.milled[c] * E.P0(D, c) * GD.millVA));
    if (e.wove) gdpAdd('ind', e.wove * CL.price - (e.cottonIn || 0) * E.P0(D, 'cotton'));
    const w = gdpWorkers();
    gdpAdd('svc', w.svc);
    gdpAdd('ind', w.power);
    if (er.tour) gdpAdd('svc', er.tour); // (0.27) นักท่องเที่ยว
    // (0.27) มหาวิทยาลัย: คนทำงานเก่งขึ้น GDP ทั้งเมือง +10%
    const um = G.uniMult() * G.trainMult(); // (0.36) รถไฟฟ้า: คนเดินทางสะดวก GDP เพิ่ม
    if (um > 1) { const g = gdpS(); GKEYS.forEach((k) => { g.cur[k] = (g.cur[k] || 0) * um; }); g.mine *= um; }
  }
  // (0.27) เมืองใหญ่ เลเวล 12–20
  const BC = D.bigcity;
  // ทำงานได้เต็มที่เมื่อมีพนักงานครบ (ไม่มีพนักงานเลยได้ครึ่งเดียว)
  function staffed(o) {
    const j = G.jobOf(o);
    if (!j || !j.slots) return 1;
    return 0.5 + 0.5 * Math.min(1, G.workersAt(o).filter((c) => !G.isSick(c)).length / j.slots);
  }
  G.staffed = staffed;
  G.uniMult = () => { const u = G.services('university')[0]; return u ? 1 + BC.uniBoost * staffed(u) : 1; };
  // นักท่องเที่ยว (เหรียญต่อวัน): สวนสนุก + สนามบิน ยิ่งเมืองใหญ่ ยิ่งชาวเมืองมีความสุข ยิ่งมาเยอะ
  G.tourism = function () {
    const ps = ['amusement', 'airport'].map((k) => G.services(k)[0]).filter(Boolean);
    const H = Math.max(0, Math.min(100, T().H || 0));
    const isle = G.bridgeOpen() ? Math.round((MG.bridge.tour * H) / 100) : 0; // (0.36) นักท่องเที่ยวข้ามสะพานไปเที่ยวเกาะเล็ก
    if (!ps.length) return isle;
    return Math.round((H / 100) * (BC.tourBase + BC.tourPerPop * G.pop()) * ps.reduce((a, o) => a + staffed(o), 0)) + isle;
  };
  G.towerBonus = () => (G.services('citytower').length ? BC.towerBonus : 0);

  // =============================================================
  //  ภัยธรรมชาติ + ซ่อมบำรุง + ประกันภัย (0.28) — เลเวล 12 ขึ้นไป (D.disaster)
  //  S.dis = { next: วันที่ภัยครั้งหน้ามา, kind: ภัยที่จะมา, warned: เตือนแล้ว, prep: เตรียมรับมือแล้ว,
  //            act: { k, day, until, sev } ภัยที่กำลังเกิด | null, ins: ซื้อประกัน, last: ภัยครั้งก่อน, hist: [...], wearDay, wearInit }
  //  ของเสียหาย: o.dmg = { k, day, cost } (บ้าน คอนโด อาคารรัฐ) → อาคารรัฐที่เสียหายไม่ทำงานจนกว่าจะซ่อม · พืชในแปลงที่เสียหายหายทันที
  //  ทรุดโทรม: o.wear (อาคารรัฐ) เพิ่มวันละ D.disaster.wear.perDay · ≥ 100 = ทรุดโทรม · ไม่มีใครตาย
  // =============================================================
  const DZ = D.disaster, DK = DZ.kinds;
  function disS() {
    if (!S.dis) S.dis = { next: 0, kind: null, warned: false, prep: false, act: null, ins: false, last: null, hist: [] };
    return S.dis;
  }
  G.disOn = () => S.level >= DZ.level;
  G.disState = () => disS();
  G.disNow = () => { const d = disS(); return d.act && T().day <= d.act.until ? d.act : null; };
  G.disComing = () => { const d = disS(); return d.warned && d.kind && T().day < d.next ? { k: d.kind, day: d.next, left: d.next - T().day, prep: d.prep } : null; };
  G.disWarnDays = () => (G.services('weather').length ? DZ.warnWeather : DZ.warn);
  G.disName = (k) => (DK[k] ? DK[k].name : '');
  const nearGreen = (h) => G.coveredBy('park', h.x, h.y) || S.objects.some((o) => o.type === 'tree' && Math.abs(o.x - h.x) <= 2 && Math.abs(o.y - h.y) <= 2);
  // ช่องที่น้ำท่วมถึง (ใกล้บึง/ทะเล และไม่อยู่ในวงสถานีสูบน้ำ) · คิดใหม่วันละครั้ง
  let fzCache = null, fzKey = '';
  G.floodZone = function () {
    const key = T().day + ':' + S.objects.length + ':' + S.nextId;
    if (fzCache && fzKey === key && fzCache.S === S) return fzCache.set;
    const K = DK.flood, set = new Set(), pumps = G.services('pump');
    for (let y = 0; y < D.MAP_H; y++) for (let x = 0; x < D.MAP_W; x++) {
      if (!G.isLand(x, y) || G.isPond(x, y)) continue;
      if (!G.nearPond(x, y, 1, K.pond) && !G.nearSea(x, y, 1, K.sea)) continue;
      if (pumps.some((o) => G.covers(o, x, y))) continue;
      set.add(x + ',' + y);
    }
    fzCache = { S, set }; fzKey = key;
    return set;
  };
  const inZone = (o, zone) => { const n = G.size(o.type); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (zone.has((o.x + i) + ',' + (o.y + j))) return true; return false; };
  // ค่าซ่อม
  function dmgCost(o, ins) {
    const R = DZ.repair;
    let c;
    if (o.type === 'condo') c = R.condo;
    else if (o.type === 'house') c = (o.shop ? R.shop : R.house) + R.perLvl * (o.lvl || 1);
    else { const it = G.shopItem(o.type); c = (it ? it.basePrice : 200) * R.plant; }
    return Math.max(5, Math.round(c * (ins ? DZ.insure.cut : 1)));
  }
  function wearCost(o) {
    if (!(o.wear > 0) || !D.services[o.type]) return 0;
    const it = G.shopItem(o.type);
    return Math.max(5, Math.round((it ? it.basePrice : 200) * DZ.wear.cost * Math.min(100, o.wear) / 100));
  }
  G.worn = (o) => !!o && (o.wear || 0) >= 100;
  G.wearOf = (o) => Math.min(100, Math.round(o && o.wear || 0));
  G.fixCost = (o) => (o && o.dmg ? o.dmg.cost : 0) + (o ? wearCost(o) : 0);
  G.needsFix = (o) => !!o && (!!o.dmg || (D.services[o.type] && (o.wear || 0) >= DZ.wear.warnAt));
  G.damaged = () => S.objects.filter((o) => o.dmg);
  G.wornList = (warn) => S.objects.filter((o) => D.services[o.type] && !building(o) && (o.wear || 0) >= (warn ? DZ.wear.warnAt : 100));
  // ซ่อม (ความเสียหายจากภัย + ซ่อมบำรุงในครั้งเดียว)
  G.repair = function (o) {
    const cost = G.fixCost(o);
    if (!cost) return { ok: false, msg: 'ยังไม่ต้องซ่อม' };
    if (S.coins < cost) return { ok: false, msg: 'เหรียญไม่พอ ค่าซ่อม ' + cost + ' เหรียญ' };
    S.coins -= cost;
    disS().spent = (disS().spent || 0) + cost; // เงินที่ใช้รับมือภัย/ซ่อมบำรุงทั้งหมด (ดูในหน้ารับมือภัย)
    const was = o.dmg ? o.dmg.k : null;
    delete o.dmg;
    if (D.services[o.type]) o.wear = 0;
    S.stats.repairs = (S.stats.repairs || 0) + 1;
    G.powerReset();
    dirty = true;
    emit('repair', { o, cost, k: was });
    return { ok: true, cost };
  };
  // ซ่อมทั้งหมดเท่าที่เงินพอ: what = 'dmg' (เสียหายจากภัย) | 'wear' (ทรุดโทรม ตั้งแต่ warnAt) | 'all'
  G.repairAll = function (what) {
    const list = S.objects.filter((o) => (what !== 'wear' && o.dmg) || (what !== 'dmg' && D.services[o.type] && !building(o) && (o.wear || 0) >= DZ.wear.warnAt));
    list.sort((a, b) => (D.services[b.type] ? 1 : 0) - (D.services[a.type] ? 1 : 0) || G.fixCost(a) - G.fixCost(b)); // อาคารรัฐก่อน (ไม่ซ่อมเอง) ถูกก่อน
    let n = 0, cost = 0, left = 0;
    list.forEach((o) => { const c = G.fixCost(o); if (c && S.coins >= c && G.repair(o).ok) { n++; cost += c; } else if (c) left++; });
    return { n, cost, left, total: list.length };
  };
  G.repairAllCost = (what) => S.objects.reduce((a, o) => a + ((what !== 'wear' && o.dmg) || (what !== 'dmg' && D.services[o.type] && !building(o) && (o.wear || 0) >= DZ.wear.warnAt) ? G.fixCost(o) : 0), 0);
  // ประกันภัยเมือง
  G.insPremium = function () {
    const I = DZ.insure;
    const homes = S.objects.filter((o) => G.isHome(o) && !o.b).length;
    const svc = S.objects.filter((o) => D.services[o.type] && !building(o)).length;
    return Math.round(I.base + I.perHome * homes + I.perSvc * svc);
  };
  G.setInsurance = function (on) {
    if (!G.disOn()) return false;
    disS().ins = !!on;
    dirty = true;
    emit('policy', { ins: !!on });
    return true;
  };
  // ผลของภัยที่กำลังเกิด
  G.disYield = function () { // ผลผลิตเหลือกี่เท่า (ภัยแล้ง)
    const a = G.disNow();
    if (!a || a.k !== 'drought') return 1;
    const y = G.services('reservoir').length ? DK.drought.resYield : DK.drought.yield;
    return 1 - (1 - y) * (a.sev || 1);
  };
  G.disWater = function () { // น้ำใช้เหลือกี่เท่า (ภัยแล้ง)
    const a = G.disNow();
    if (!a || a.k !== 'drought') return 1;
    const w = G.services('reservoir').length ? DK.drought.resWater : DK.drought.water;
    return 1 - (1 - w) * (a.sev || 1);
  };
  G.disSick = function (h) { // โอกาสป่วยเพิ่ม (ฝุ่น PM2.5)
    const a = G.disNow();
    if (!a || a.k !== 'smog') return 0;
    return DK.smog.sick * (a.sev || 1) * (h && nearGreen(h) ? DK.smog.green : 1) * (h && G.nextToPaved(h) ? D.road.smog : 1); // (0.33) ถนนลาดยาง ฝุ่นน้อยลง
  };
  // เตรียมรับมือ (จ่ายตอนได้รับคำเตือน)
  G.disPrepCost = function (k) {
    k = k || disS().kind;
    const P = DZ.prep[k];
    if (!P) return 0;
    let n = 0;
    if (k === 'flood') { const z = G.floodZone(); n = S.objects.filter((o) => G.isHome(o) && !o.b && inZone(o, z)).length; }
    else if (k === 'storm') n = S.objects.filter((o) => G.isHome(o) && !o.b).length;
    else if (k === 'locust') n = S.objects.filter((o) => o.type === 'field' || o.type === 'plot').length;
    else n = G.pop();
    return Math.round(P[0] + P[1] * n);
  };
  G.disPrep = function () {
    const c = G.disComing();
    if (!c) return { ok: false, msg: 'ยังไม่มีภัยที่จะมา' };
    if (c.prep) return { ok: false, msg: 'เตรียมรับมือไว้แล้ว' };
    const cost = G.disPrepCost(c.k);
    if (S.coins < cost) return { ok: false, msg: 'เหรียญไม่พอ ต้องใช้ ' + cost + ' เหรียญ' };
    S.coins -= cost;
    disS().prep = true;
    disS().spent = (disS().spent || 0) + cost;
    dirty = true;
    emit('disprep', { k: c.k, cost });
    return { ok: true, cost };
  };
  // ภัยครั้งถัดไป: สุ่มตามน้ำหนัก ไม่ซ้ำครั้งก่อน
  function pickKind(last) {
    const homes = S.objects.filter((o) => G.isHome(o) && !o.b);
    const z = G.floodZone();
    const w = {
      flood: homes.some((o) => inZone(o, z)) ? 1 : 0.25,
      storm: 1,
      drought: 1,
      locust: S.objects.some((o) => o.type === 'field' || o.type === 'plot') ? 1 : 0,
      smog: 0.6 + (S.objects.some((o) => o.type === 'mill' || o.type === 'gasplant' || o.type === 'textile') ? 0.4 : 0),
    };
    if (last && w[last]) w[last] *= 0.15;
    const ks = Object.keys(w).filter((k) => w[k] > 0);
    let r = Math.random() * ks.reduce((a, k) => a + w[k], 0);
    for (const k of ks) { r -= w[k]; if (r <= 0) return k; }
    return ks[ks.length - 1];
  }
  const gapDays = () => DZ.gap[0] + Math.floor(Math.random() * (DZ.gap[1] - DZ.gap[0] + 1));
  // ภัยมาถึง: ทำความเสียหายตามชนิด
  function strike(k) {
    const d = disS(), K = DK[k], day = T().day, sev = d.prep ? DZ.prepCut : 1, ins = d.ins;
    const r = { k, day, prep: d.prep, ins, houses: 0, svc: 0, plants: 0, fields: 0, plots: 0 };
    let plotP = 0;
    const hit = (o) => { o.dmg = { k, day, cost: dmgCost(o, ins) }; };
    const okHome = (o) => G.isHome(o) && !o.b && !o.dmg && !o.fire;
    const okSvc = (o) => D.services[o.type] && !building(o) && !o.dmg;
    if (k === 'flood') {
      const z = G.floodZone();
      S.objects.forEach((o) => {
        if (!inZone(o, z)) return;
        if (okHome(o)) { if (Math.random() < K.house * sev) { hit(o); r.houses++; } }
        else if (o.type === 'field' && o.crop) { if (Math.random() < K.field * sev) { o.crop = null; o.at = 0; r.fields++; } }
        else if (okSvc(o) && !DZ.noFlood.includes(o.type)) { if (Math.random() < K.svc * sev) { hit(o); r.svc++; } }
      });
      plotP = K.field * sev; // แปลงของชาวนา: ปลูกทีหลัง (E.startDay) ค่อยเสียหาย → disPlots
    } else if (k === 'storm') {
      const cut = G.services('weather').length ? K.cut : 1;
      S.objects.forEach((o) => {
        if (okHome(o)) { if (Math.random() < K.house * sev * cut) { hit(o); r.houses++; } }
        else if ((o.type === 'turbine' || o.type === 'solar') && okSvc(o)) { if (Math.random() < K.power * sev * cut) { hit(o); r.plants++; } }
      });
      // เรือสินค้าเข้าท่าไม่ได้ 1 วัน (เรือที่จอดอยู่รอนานขึ้น)
      const ps = S.port;
      if (ps) {
        if (ps.ship && !ps.ship.done) ps.ship.until += D.DAY_LEN;
        else if (ps.next) ps.next = Math.max(ps.next, T().clock + D.DAY_LEN);
      }
    } else if (k === 'locust') {
      const cut = G.services('agrilab').length ? K.cut : 1;
      S.objects.forEach((o) => {
        if (o.type === 'field' && o.crop) { if (Math.random() < K.field * sev * cut) { o.crop = null; o.at = 0; r.fields++; } }
      });
      plotP = K.field * sev * cut;
    }
    // ภัยแล้ง ฝุ่น: มีผลระหว่างวันที่เกิด (G.disYield G.disWater G.disSick)
    d.act = { k, day, until: day + K.days - 1, sev };
    if (plotP) d.act.plotP = plotP;
    d.last = k;
    r.cost = S.objects.reduce((a, o) => a + (o.dmg && o.dmg.day === day ? o.dmg.cost : 0), 0);
    d.hist.push({ k, day, houses: r.houses, svc: r.svc + r.plants, crops: r.fields + r.plots, prep: d.prep ? 1 : 0, ins: ins ? 1 : 0 });
    if (d.hist.length > 12) d.hist.splice(0, d.hist.length - 12);
    d.prep = false;
    d.warned = false;
    G.powerReset();
    assignJobs();
    emit('disaster', r);
    return r;
  }
  G.disStrikeNow = (k) => strike(k || disS().kind || 'storm'); // ใช้ทดสอบ
  // แปลงของชาวนาที่ปลูกเช้านี้ (หลัง E.startDay) เสียหายจากน้ำท่วม/ตั๊กแตน · ครั้งเดียวต่อภัย
  function disPlots() {
    const a = G.disNow();
    if (!a || !a.plotP || a.plotsDone) return 0;
    a.plotsDone = 1;
    const z = a.k === 'flood' ? G.floodZone() : null;
    let n = 0;
    S.objects.forEach((o) => {
      if (o.type !== 'plot' || !o.crop || (z && !inZone(o, z))) return;
      if (Math.random() < a.plotP) { o.crop = null; o.lost = a.day; n++; }
    });
    const h = disS().hist[disS().hist.length - 1];
    if (h && h.day === a.day) h.crops += n;
    if (n) emit('displots', { k: a.k, n });
    return n;
  }
  G.disPlots = disPlots;
  // ทุกเช้า (econStart ก่อนดูว่าใครป่วย): ทรุดโทรม · ชาวบ้านซ่อมบ้านเอง · เตือนภัย · ภัยมาถึง
  function disasterMorning() {
    if (!G.disOn()) return;
    const d = disS(), day = T().day;
    if (d.day === day) return;
    d.day = day;
    // ทรุดโทรม (ครั้งแรกสุ่มความเก่าของอาคารเดิม ไม่ให้พังพร้อมกันหมด · อาคารที่สร้างทีหลังเริ่มที่ 0)
    S.objects.forEach((o) => {
      if (!D.services[o.type] || building(o)) return;
      if (o.wear === undefined) o.wear = d.wearInit ? 0 : Math.floor(Math.random() * DZ.wear.start);
      else o.wear = Math.min(DZ.wear.max, o.wear + DZ.wear.perDay);
    });
    d.wearInit = 1;
    // บ้านที่ไม่ได้ซ่อม ชาวบ้านซ่อมเองเสร็จ
    let self = 0;
    S.objects.forEach((o) => { if (o.dmg && G.isHome(o) && day - o.dmg.day >= DZ.selfFix) { delete o.dmg; self++; } });
    if (self) emit('selffix', { n: self });
    // ภัยที่จบแล้ว
    if (d.act && day > d.act.until) { const k = d.act.k; d.act = null; emit('disend', { k }); }
    if (!d.next) { d.next = day + DZ.first; d.kind = pickKind(d.last); }
    if (day >= d.next) {
      strike(d.kind || pickKind(d.last));
      d.next = day + gapDays();
      d.kind = pickKind(d.last);
      return;
    }
    if (!d.warned && day >= d.next - G.disWarnDays()) {
      d.warned = true;
      emit('diswarn', { k: d.kind, left: d.next - day, cost: G.disPrepCost(d.kind) });
    }
  }
  G.disasterMorning = disasterMorning;

  function gdpXp(v, g) {
    if (!(v > 0)) return 0;
    const mult = Math.max(GD.minMult, Math.min(GD.maxMult, 1 + GD.growthK * g));
    return Math.max(1, Math.round(GD.xpK * Math.pow(v, GD.xpPow) * mult));
  }
  function gdpClose() {
    const g = gdpS(), c = g.cur;
    const v = Math.round(GKEYS.reduce((a, k) => a + (c[k] || 0), 0));
    const prev = g.hist.slice(-3);
    const base = prev.length ? prev.reduce((a, h) => a + h.v, 0) / prev.length : 0;
    const gr = base > 0 ? (v - base) / base : 0;
    const rec = { d: T().day, v, g: Math.round(gr * 1000) / 1000, xp: gdpXp(v, gr), mine: Math.round(g.mine) };
    GKEYS.forEach((k) => { rec[k] = Math.round(c[k] || 0); });
    g.hist.push(rec);
    if (g.hist.length > GD.keep) g.hist.splice(0, g.hist.length - GD.keep);
    g.cur = { farm: 0, live: 0, ind: 0, svc: 0 };
    g.mine = 0;
    return rec;
  }
  // สำหรับหน้าจอ: GDP วันนี้จนถึงตอนนี้ (รวมบริการของคนที่ทำงานอยู่ตอนนี้ · ชาวนาเก็บเกี่ยวตอนจบวัน) + ประวัติ
  G.gdpInfo = function () {
    const g = gdpS(), w = gdpWorkers();
    const now = { farm: g.cur.farm || 0, live: g.cur.live || 0, ind: (g.cur.ind || 0) + w.power, svc: (g.cur.svc || 0) + w.svc };
    const last = g.hist[g.hist.length - 1] || null;
    return { now, nowV: Math.round(GKEYS.reduce((a, k) => a + now[k], 0)), last, hist: g.hist.slice() };
  };
  G.gdpXp = gdpXp;
  // (0.20) GDP เฉลี่ย 7 วันล่าสุด ใช้จัดอันดับ (เซิร์ฟเวอร์คิดเองจากเซฟ farmcity_gdp7 + เพดานตามขนาดเมือง)
  G.gdp7 = function () {
    const h = gdpS().hist.slice(-7);
    return h.length ? Math.round(h.reduce((a, r) => a + Math.max(0, r.v), 0) / h.length) : 0;
  };
  // (0.20) ชื่อเมืองในอันดับ: ตัดอักขระควบคุม < > ยาวไม่เกิน 20 ตัว (เซิร์ฟเวอร์ตัดซ้ำอีกรอบ) · ว่าง = ไม่ตั้ง
  G.setTownName = function (name) {
    const v = Array.from(String(name || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim()).slice(0, 20).join('').trim();
    if (v) S.townName = v; else delete S.townName;
    G.markDirty();
    return v;
  };
  // ภาษีที่จะได้จาก GDP (ไม่นับฟาร์มของรัฐ)
  G.taxFrom = (v, mine) => Math.round(Math.max(0, v - (mine || 0)) * (TC.taxLevels[T().tax].rate || 0));

  function endDay() {
    const t = T();
    const count = (type) => S.objects.filter((o) => o.type === type).length;
    const fishers = G.residents().filter((c) => c.job === 'fishery' && c.work && !G.isSick(c)).map((c) => ({ cid: c.id, at: c.work })); // (0.25)
    const er = E.endDay(S, D, { coop: G.has('coop'), upkeep: { priceboard: count('priceboard'), coop: count('coop') }, fishers, yieldMult: G.disYield() }); // (0.28) ภัยแล้ง
    if (er.harvest.length) emit('farmharvest', er.harvest);
    er.tour = G.tourism(); // (0.27) นักท่องเที่ยวจ่ายค่าเที่ยว เงินเข้าเมืองทันที
    if (er.tour) S.coins += er.tour;
    gdpEndDay(er);
    const gdp = gdpClose();
    const f = G.factors();
    const pop = G.pop();
    t.H = Math.max(0, Math.min(100, Math.round(t.H + (f.target - t.H) * 0.5)));
    t.factors = f;
    const protest = t.H < TC.protestAt;
    const js = G.jobStats();
    const workers = js.working; // คนมีงานที่ไม่ได้ป่วยจ่ายภาษี (ป่วยแล้วทำงานไม่ได้)
    const tax = protest ? 0 : G.taxFrom(gdp.v, gdp.mine); // (0.19) ภาษี = สัดส่วนของ GDP (เดิมต่อหัวคนทำงาน)
    const svc = G.serviceUpkeep();
    if (svc) S.coins = Math.max(0, S.coins - svc); // ค่าดูแลอาคารบริการของรัฐ + อสม.
    const ins = G.disOn() && disS().ins ? G.insPremium() : 0; // (0.28) เบี้ยประกันภัยเมือง
    if (ins) { S.coins = Math.max(0, S.coins - ins); disS().spent = (disS().spent || 0) + ins; }
    t.taxDue = (t.taxDue || 0) + tax; // ภาษีรออยู่ที่ศาลาว่าการ ให้ผู้เล่นแตะเก็บ
    const roads = roadsEndDay(); // (0.35) ค่าซ่อมถนนลาดยาง + ค่าไฟไฟถนน
    const cruise = cruiseDay(); // (0.36) เรือสำราญ
    const welfare = welfareEndDay(); // (0.34) สวัสดิการรัฐ
    const events = [];
    if (roads && roads.decayed) events.push({ k: 'roaddecay', text: `งบซ่อมถนนไม่พอ ถนนลาดยางชำรุดกลับเป็นถนนดิน ${roads.decayed} ช่อง (ค่าซ่อมวันละ ${roads.tiles * RD.upkeep} เหรียญ)` });
    if (roads && roads.dark) events.push({ k: 'lampdark', text: 'เงินไม่พอจ่ายค่าไฟไฟถนน การไฟฟ้าตัดไฟถนนไว้ 1 วัน' });
    if (cruise && cruise.k === 'arrive') events.push({ k: 'cruise', text: `เรือสำราญ "${cruise.name}" เข้าเทียบท่า นักท่องเที่ยวขึ้นฝั่งจ่ายเงินให้เมือง +${cruise.pay.toLocaleString('en-US')} เหรียญ` });
    if (welfare && welfare.off.length) events.push({ k: 'welfareoff', text: `เงินในคลังไม่พอจ่ายสวัสดิการ หยุด${welfare.off.map((k) => WNAME[k]).join(' ')}ไว้ก่อน เปิดใหม่ได้ที่ศาลาว่าการ` });

    // เศรษฐกิจดี: ชาวเมืองสร้างบ้านเอง (0.15: บางครอบครัวสร้างตึกแถวเปิดร้านในโซนพาณิชย์ · ไม่มีที่ก็เข้าคอนโด)
    let nospace = false;
    if (t.H >= TC.growAt) {
      const ruins = S.objects.filter((o) => o.type === 'house' && o.abandoned);
      // ที่ว่างในโซนที่อยู่อาศัย: ใกล้ศาลาว่าการ/บ้านเดิมก่อน สุ่มจาก 3 ที่ที่ดีที่สุด
      const hall = S.objects.find((o) => o.type === 'hall');
      const spots = G.homeSpots().map(([x, y]) => [x, y, hall ? Math.hypot(x - hall.x - 1, y - hall.y - 1) : 0]).sort((a, b) => a[2] - b[2]);
      if (ruins.length) {
        const h = ruins[0];
        h.abandoned = false;
        delete h.burnt;
        h.lvl = 1;
        h.b = t.clock + TC.upgradeDays * D.DAY_LEN;
        h.day = t.day;
        const a = addCitizen(S, freeName(), h.id), b = addCitizen(S, freeName(), h.id);
        events.push({ k: 'move', text: `ครอบครัวของ${a.name}ย้ายเข้ามาซ่อมบ้านร้าง`, o: h.id });
      } else if (shopWanted(spots.length)) {
        const h = buildShopHouse(t);
        const a = addCitizen(S, freeName(), h.id);
        addCitizen(S, freeName(), h.id);
        events.push({ k: 'move', text: `ครอบครัวของ${a.name}ย้ายมาสร้างตึกแถว จะเปิด${G.shopName(h)}ที่ชั้นล่าง!`, o: h.id });
      } else if (spots.length) {
        const [x, y] = spots[Math.floor(Math.random() * Math.min(3, spots.length))];
        clearWild(x, y);
        const h = { id: S.nextId++, type: 'house', x, y, lvl: 1, v: rnd(0, 99), b: t.clock + TC.buildDays * D.DAY_LEN, day: t.day };
        S.objects.push(h);
        rebuild();
        const a = addCitizen(S, freeName(), h.id);
        addCitizen(S, freeName(), h.id);
        events.push({ k: 'move', text: `ครอบครัวของ${a.name}ย้ายมาอยู่ กำลังสร้างบ้านใหม่!`, o: h.id });
      } else if (condoRoom(2)) {
        const h = condoRoom(2);
        const a = addCitizen(S, freeName(), h.id);
        addCitizen(S, freeName(), h.id);
        events.push({ k: 'move', text: `ครอบครัวของ${a.name}ย้ายเข้ามาอยู่คอนโด`, o: h.id });
      } else {
        nospace = true;
        events.push({ k: 'nospace', text: 'มีครอบครัวอยากย้ายมา แต่ไม่มีที่ว่างในโซนที่อยู่อาศัยที่ถนนไปถึง วาดโซนสีเหลืองเพิ่ม หรือสร้างถนนไปถึงโซนที่วาดไว้'
          + (S.level >= CD.level ? ' (ถ้ามีที่ว่าง 2×2 ติดถนนลาดยาง นักลงทุนจะมาสร้างคอนโด)' : '') });
      }
    }
    if (t.H >= TC.upgradeAt && Math.random() < 0.6) {
      // (0.33) ตึกแถวต่อเติมเป็นชั้น 3 ได้ต้องติดถนนลาดยาง
      const cand = S.objects.filter((o) => o.type === 'house' && !o.b && !o.abandoned && !o.dmg && o.lvl < 3 && !(o.shop && o.lvl >= 2 && !G.nextToPaved(o)));
      if (cand.length) {
        const h = pick(cand);
        h.lvl++;
        h.b = t.clock + TC.upgradeDays * D.DAY_LEN;
        if (G.familyOn()) {
          const c = S.citizens.find((q) => q.home === h.id);
          events.push({ k: 'upgrade', text: `บ้านของ${c ? c.name : 'ชาวบ้าน'}ต่อเติมเป็นเลเวล ${h.lvl} มีห้องว่างไว้รอลูกคนใหม่`, o: h.id });
        } else {
          const c = addCitizen(S, freeName(), h.id);
          events.push({ k: 'upgrade', text: `ชาวบ้านต่อเติมบ้านเป็นเลเวล ${h.lvl} และมี${c.name}มาอยู่ด้วย`, o: h.id });
        }
      }
    }
    // เศรษฐกิจแย่: ครอบครัวย้ายออก
    if (t.H < TC.leaveAt) {
      t.protestDays++;
      if (t.protestDays >= TC.leaveDays) {
        const cand = S.objects.filter((o) => o.type === 'house' && !o.abandoned && !o.b);
        if (cand.length) {
          const h = pick(cand);
          const gone = S.citizens.filter((c) => c.home === h.id);
          S.citizens = S.citizens.filter((c) => c.home !== h.id);
          S.usedNames = S.usedNames.filter((n) => !gone.some((g) => g.name === n));
          forgetCitizens(gone);
          h.abandoned = true;
          if (h.shop || gone.some((c) => c.work)) assignJobs(); // ตึกแถวร้าง ร้านปิด
          events.push({ k: 'leave', text: `ครอบครัวของ${gone[0] ? gone[0].name : 'ชาวบ้าน'}ทนไม่ไหว ย้ายออกจากเมืองไปแล้ว`, o: h.id });
        } else {
          // (0.15) เหลือแต่คอนโด: คนในคอนโดย้ายออกบางส่วน
          const cs = G.condos().filter((o) => S.citizens.some((c) => c.home === o.id));
          if (cs.length) {
            const h = pick(cs);
            const gone = S.citizens.filter((c) => c.home === h.id).slice(0, 3);
            S.citizens = S.citizens.filter((c) => !gone.includes(c));
            S.usedNames = S.usedNames.filter((n) => !gone.some((g) => g.name === n));
            forgetCitizens(gone);
            assignJobs();
            events.push({ k: 'leave', text: `${gone[0].name}กับเพื่อนบ้านในคอนโดทนไม่ไหว ย้ายออกจากเมืองไปแล้ว`, o: h.id });
          }
        }
        t.protestDays = 0;
      }
    } else t.protestDays = 0;

    // (0.15) คอนโด: มีคนรอที่อยู่ (ลูกที่อยากแยกบ้าน / ครอบครัวที่หาที่ไม่ได้) นักลงทุนมาสร้างให้
    const cd = G.buildCondo(G.waitingHome().length + (nospace ? 2 : 0));
    if (cd) events.push({ k: 'condo', text: `นักลงทุนเห็นว่าที่อยู่ไม่พอ เลยมาสร้างคอนโดในโซนที่อยู่อาศัย อยู่ได้ ${CD.cap} คน`, o: cd.id });

    t.report = { day: t.day, sold: t.sold, demand: t.buys.length, tax, workers, sick: js.sick, svc, H: t.H, protest, events, f, econ: er, gdp, tour: er.tour || 0, ins };
    if (welfare) t.report.welfare = welfare;
    if (roads) t.report.roads = roads;
    if (cruise && cruise.k === 'arrive') t.report.cruise = cruise.pay;
    if (G.clothOn()) t.report.cloth = { sold: t.clothSold || 0, want: (t.cbuys || []).length, stock: G.clothStock() };
    t.day++;
    t.time = 0;
    scheduleBuys();
    emit('day', t.report);
    econStart();
    if (gdp.xp) G.addXp(gdp.xp); // (0.19) เลเวลขึ้นตาม GDP: XP ทุกเช้าจาก GDP เมื่อวาน (หลังเริ่มวันใหม่ หน้าเลเวลอัปจะได้ขึ้นหลังสรุปวัน)
  }
  G.endDayNow = endDay; // ใช้ทดสอบ

  G.tickTown = function (dt) {
    const t = T();
    t.time += dt;
    t.clock += dt;
    for (const b of t.buys) {
      if (b.done || t.time < b.t) continue;
      b.done = true;
      if (S.citizens.some((c) => c.id === b.cid)) doBuy(b);
    }
    for (const b of t.cbuys || []) {
      if (b.done || t.time < b.t) continue;
      b.done = true;
      doClothBuy(b);
    }
    healthTick();
    fireTick();
    portTick(); // (0.25) เรือสินค้า
    paveTick(dt); // (0.33) กรมทางหลวงลาดยางถนน
    lampTick(dt); // (0.35) การไฟฟ้าติดไฟถนน
    megaTick(); // (0.36) โครงการใหญ่
    S.objects.forEach((o) => {
      if ((o.type === 'house' || o.type === 'mill' || o.type === 'textile' || o.type === 'condo' || o.type === 'office') && o.b && t.clock >= o.b) {
        if (o.type === 'condo') { o.b = 0; emit('built', { o, moved: condoOpen(o) }); return; }
        if (o.type !== 'house') { o.b = 0; assignJobs(); emit('built', { o }); return; }
        o.b = 0;
        if (o.shop && !o.open) { o.open = true; assignJobs(); } // (0.15) ร้านในตึกแถวเปิดวันแรก รับคนขายของ
        if (o.type === 'house') S.citizens.forEach((c) => { if (c.moveTo === o.id) { c.home = o.id; delete c.moveTo; } });
        emit('built', { o });
      }
    });
    if (t.time >= D.DAY_LEN) endDay();
  };

  // =============================================================
  //  โครงการใหญ่ของเมือง (0.36): สะพานไปเกาะเล็ก · รถไฟฟ้ารอบเมือง · ท่าเรือสำราญ
  //  S.mega = { bridge|skytrain|cruise: { k: งวดที่สร้างเสร็จ, at: นาฬิกาเมืองที่งวดที่กำลังสร้างจะเสร็จ (0 = ไม่ได้สร้าง), spent } }
  //  จ่ายงวด (G.megaPay) → ช่างสร้าง D.mega.days วัน → งวดเสร็จ → จ่ายงวดถัดไปได้ · ครบทุกงวด = โครงการเสร็จ
  //  เกาะเล็ก: พื้นดินที่เห็นตั้งแต่เริ่ม (G.isletEdge) สร้างของได้หลังสะพานเสร็จ · สะพาน = ถนนข้ามทะเล (bridgeSet ใน pathSet)
  //  รถไฟฟ้า: สถานี (type station) 2–6 แห่ง · รางยกระดับเชื่อมเป็นวงแบบมุมฉาก (G.trainLoop) · เสร็จแล้วบ้านในวงสถานีได้ประโยชน์
  //  ท่าเรือสำราญ: อาคาร type cruise ริมทะเล · เสร็จแล้วเรือแวะทุก every วัน (จอด 1 วัน) นักท่องเที่ยวจ่ายเงินตอนเรือมา
  // =============================================================
  const MG = D.mega, MKEYS = ['bridge', 'skytrain', 'cruise', 'snowbridge'];
  const megaS = (id) => { if (!S.mega) S.mega = {}; return S.mega[id] || (S.mega[id] = { k: 0, at: 0, spent: 0 }); };
  G.megaDone = (id) => !!(S.mega && S.mega[id] && S.mega[id].k >= MG[id].stages);
  G.megaStage = (id) => (S.mega && S.mega[id] ? S.mega[id].k : 0);
  G.megaInfo = function (id) {
    const c = MG[id], m = (S.mega && S.mega[id]) || { k: 0, at: 0 }, clock = T().clock;
    let why = null;
    if (S.level < c.level) why = 'ปลดล็อกเลเวล ' + c.level;
    else if (id === 'skytrain' && G.services('station').length < c.minSt) why = `วางสถานีรถไฟฟ้าอย่างน้อย ${c.minSt} สถานีก่อน (ตอนนี้ ${G.services('station').length})`;
    else if (id === 'cruise' && !G.services('cruise').length) why = 'วางท่าเรือสำราญริมทะเลก่อน (ร้านค้า หมวดโครงการใหญ่)';
    const done = m.k >= c.stages, building = !!m.at && !done;
    return { id, name: c.name, n: c.stages, k: m.k, cost: c.cost, lock: S.level < c.level, why, done, building, left: building ? Math.max(0, m.at - clock) : 0,
      p: building ? Math.min(1, 1 - (m.at - clock) / (MG.days * D.DAY_LEN)) : 0, spent: m.spent || 0, can: !why && !done && !building && S.coins >= c.cost };
  };
  G.megaPay = function (id) {
    const inf = G.megaInfo(id);
    if (inf.done) return { ok: false, msg: 'โครงการนี้เสร็จแล้ว' };
    if (inf.building) return { ok: false, msg: 'ช่างยังสร้างงวดนี้อยู่' };
    if (inf.why) return { ok: false, msg: inf.why };
    if (S.coins < inf.cost) return { ok: false, msg: `เงินไม่พอ (งวดละ ${inf.cost.toLocaleString('en-US')} เหรียญ)` };
    S.coins -= inf.cost;
    const m = megaS(id);
    m.at = T().clock + MG.days * D.DAY_LEN;
    m.spent = (m.spent || 0) + inf.cost;
    dirty = true;
    emit('mega', { id, k: 'pay', stage: m.k + 1 });
    return { ok: true };
  };
  function megaTick() {
    if (!S.mega) return;
    const clock = T().clock;
    MKEYS.forEach((id) => {
      const m = S.mega[id];
      if (!m || !m.at || clock < m.at) return;
      if (id === 'cruise' && !G.services('cruise').length) { m.at = 0; return; }
      m.at = 0;
      m.k++;
      dirty = true;
      const done = m.k >= MG[id].stages;
      if (done) megaFinish(id);
      emit('mega', { id, k: done ? 'done' : 'stage', stage: m.k });
    });
  }
  function megaFinish(id) {
    if (id === 'bridge') {
      // ต่อถนนที่หัวสะพานทั้งสองฝั่งให้ (ถ้าว่าง) แล้วสร้างเครือข่ายถนนใหม่
      const bt = G.bridgeTiles();
      if (bt.length) {
        const x = bt[0][0], ends = [[x, bt[0][1] - 1], [x, bt[bt.length - 1][1] + 1]];
        rebuild();
        ends.forEach(([ex, ey]) => { if (G.isLand(ex, ey) && !G.isPath(ex, ey) && !G.objAt(ex, ey)) S.paths.push([ex, ey]); });
      }
      rebuild();
      emit('road', { bridge: 1 });
    }
    if (id === 'cruise') megaS('cruise').next = T().day + 1;
    if (id === 'snowbridge') {
      // (0.37) ต่อถนนหัวสะพานสองฝั่ง (เกาะใหญ่ทางซ้าย เกาะหิมะทางขวา)
      const bt = G.snowBridgeTiles();
      if (bt.length) {
        const y = bt[0][1], ends = [[bt[0][0] - 1, y], [bt[bt.length - 1][0] + 1, y]];
        rebuild();
        ends.forEach(([ex, ey]) => { if (G.isLand(ex, ey) && !G.isPath(ex, ey) && !G.objAt(ex, ey)) S.paths.push([ex, ey]); });
      }
      rebuild();
      emit('road', { bridge: 2 });
    }
  }
  G.megaFinishNow = function (id) { const m = megaS(id); m.k = MG[id].stages; m.at = 0; megaFinish(id); emit('mega', { id, k: 'done', stage: m.k }); }; // ทดสอบ
  // ---------- สะพาน + เกาะเล็ก ----------
  let bridgeCache = null;
  // ช่องทะเลตามแนว x = bx ระหว่างเกาะเล็กกับเกาะใหญ่ (เรียงจากฝั่งเกาะเล็ก)
  G.bridgeTiles = function () {
    if (bridgeCache) return bridgeCache;
    const x = ISL.bx, out = [];
    let y = Math.floor(ISL.cy);
    while (y < D.MAP_H && G.isletEdge(x + 0.5, y + 0.5) > 0.55) y++;
    while (y < D.MAP_H && G.mainEdge(x + 0.5, y + 0.5) <= 0.55) { out.push([x, y]); y++; }
    return (bridgeCache = out);
  };
  G.isBridge = (x, y) => bridgeSet.has(x + ',' + y);
  // (0.37) สะพานไปเกาะหิมะ: ช่องทะเลแถว y = D.snow.by จากเกาะใหญ่ไปเกาะหิมะ (เรียงซ้าย → ขวา)
  let snowBridgeCache = null;
  G.snowBridgeTiles = function () {
    if (snowBridgeCache) return snowBridgeCache;
    const y = SNW.by, out = [];
    let x = Math.floor(SNW.cx);
    while (x > 0 && G.isSnow(x, y)) x--;
    while (x > 0 && G.mainEdge(x + 0.5, y + 0.5) <= 0.55 && !G.isSnow(x, y)) { out.unshift([x, y]); x--; }
    return (snowBridgeCache = out);
  };
  G.snowTiles = function () {
    const out = [];
    for (let x = 0; x < D.MAP_W; x++) for (let y = 0; y < D.MAP_H; y++) if (G.isSnow(x, y)) out.push([x, y]);
    return out;
  };
  G.isletTiles = function () {
    const out = [];
    for (let x = 0; x < D.MAP_W; x++) for (let y = 0; y < D.MAP_H; y++) if (G.isIslet(x, y) && !G.isPond(x, y)) out.push([x, y]);
    return out;
  };
  // ---------- รถไฟฟ้า ----------
  const ctr = (o) => [o.x + 1, o.y + 1];
  // วงรางรถไฟฟ้า: สถานีเรียงตามมุมรอบจุดกลาง · ระหว่างสถานีเดินแนว x แล้วแนว y (มุมฉาก) · คืน { pts, len, st }
  G.trainLoop = function () {
    const st = G.services('station');
    if (st.length < 2) return null;
    const cx = st.reduce((a, o) => a + o.x + 1, 0) / st.length, cy = st.reduce((a, o) => a + o.y + 1, 0) / st.length;
    const ord = st.slice().sort((a, b) => Math.atan2(a.y + 1 - cy, a.x + 1 - cx) - Math.atan2(b.y + 1 - cy, b.x + 1 - cx) || a.id - b.id);
    const pts = [];
    ord.forEach((o, i) => {
      const [ax, ay] = ctr(o), [bx, by] = ctr(ord[(i + 1) % ord.length]);
      pts.push([ax, ay]);
      if (ax !== bx && ay !== by) pts.push([bx, ay]);
    });
    pts.push(pts[0].slice());
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.abs(pts[i][0] - pts[i - 1][0]) + Math.abs(pts[i][1] - pts[i - 1][1]);
    return { pts, len, st: ord };
  };
  G.trainOn = () => G.megaDone('skytrain') && G.services('station').length >= MG.skytrain.minSt;
  G.trainShare = function () {
    if (!G.trainOn()) return 0;
    const hs = liveHouses(), st = G.services('station');
    if (!hs.length) return 0;
    return hs.filter((h) => st.some((o) => G.covers(o, h.x, h.y))).length / hs.length;
  };
  G.trainBonus = () => Math.round(MG.skytrain.happy * G.trainShare());
  G.trainMult = () => 1 + MG.skytrain.gdp * G.trainShare();
  // ---------- ท่าเรือสำราญ ----------
  // จบวัน: เรือที่จอดวันนี้ออก · ถึงรอบ = เรือลำใหม่มาพรุ่งนี้เช้า นักท่องเที่ยวจ่ายเงินทันที
  function cruiseDay() {
    if (!G.megaDone('cruise')) return null;
    const o = G.services('cruise')[0], m = megaS('cruise'), t = T();
    if (!o) return null;
    if (m.here) { m.here = 0; m.next = t.day + MG.cruise.every; return { k: 'leave' }; }
    if (t.day + 1 < (m.next || 0)) return null;
    const C = MG.cruise, H = Math.max(0, Math.min(100, t.H || 0));
    const pay = Math.round((C.pay + C.perPop * G.pop()) * (0.5 + H / 200) * staffed(o));
    S.coins += pay;
    m.here = t.day + 1;
    m.visits = (m.visits || 0) + 1;
    m.earned = (m.earned || 0) + pay;
    m.name = D.port.names[(m.visits - 1) % D.port.names.length];
    return { k: 'arrive', pay, name: m.name };
  }
  G.cruiseDayNow = () => cruiseDay(); // ทดสอบ
  G.cruiseHere = () => !!(S.mega && S.mega.cruise && S.mega.cruise.here === T().day && G.services('cruise').length);

  // =============================================================
  //  ถนนลาดยาง (0.33): กรมทางหลวงส่งคนงานลาดยางถนนดินทีละช่อง เริ่มจากถนนใกล้ศาลาว่าการ ไล่ตามถนนออกไป (ใกล้ก่อน)
  //  S.pave = { tiles: [[x, y]] ช่องที่ลาดยางแล้ว, cur: { x, y, p } ช่องที่กำลังทำ (p 0→1), off: หยุดไว้, n: ทำไปกี่ช่อง, spent: ใช้เงินไปเท่าไร, broke: เงินไม่พอ }
  //  หักเงิน D.road.cost ตอนเริ่มแต่ละช่อง · ทำเฉพาะเวลางาน (D.road.work) · เร็วตามจำนวนคนงานที่ไม่ป่วย · ลานหิน/สะพานท่าเรือไม่ลาดยาง
  // =============================================================
  const RD = D.road;
  function paveS() { if (!S.pave) S.pave = { tiles: [], cur: null, off: false, n: 0, spent: 0 }; return S.pave; }
  G.isPaved = (x, y) => pavedSet.has(x + ',' + y);
  G.pavedCount = () => pavedSet.size;
  // ติดถนนลาดยางไหม (ช่องข้าง ๆ รอบอาคาร ไม่นับมุม)
  G.nextToPaved = function (o) {
    if (!pavedSet.size || !o || o.x === undefined) return false;
    const n = G.size(o.type);
    for (let i = -1; i <= n; i++)
      for (let j = -1; j <= n; j++) {
        if ((i < 0 || i >= n) === (j < 0 || j >= n)) continue;
        if (pavedSet.has((o.x + i) + ',' + (o.y + j))) return true;
      }
    return false;
  };
  G.paveable = (x, y) => pathSet.has(x + ',' + y) && !plazaSet.has(x + ',' + y) && !pierSet.has(x + ',' + y) && !bridgeSet.has(x + ',' + y);
  G.paveCrew = () => { const o = G.services('highway')[0]; return o ? G.workersAt(o).filter((c) => !G.isSick(c)).length : 0; };
  // ช่องถนนทั้งหมดที่ลาดยางได้ เรียงจากใกล้ศาลาว่าการตามถนน (ถนนที่ไม่ต่อกับศาลาว่าการอยู่ท้ายสุด)
  function paveOrder() {
    const hall = S.objects.find((o) => o.type === 'hall');
    const seen = new Set(), q = [], out = [];
    const push = (x, y) => { const k = x + ',' + y; if (!pathSet.has(k) || seen.has(k)) return; seen.add(k); q.push([x, y]); };
    if (hall) { const n = G.size('hall'); for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) push(hall.x + i, hall.y + j); }
    for (let h = 0; ; h++) {
      if (h >= q.length) {
        const rest = S.paths.find(([x, y]) => !seen.has(x + ',' + y));
        if (!rest) break;
        push(rest[0], rest[1]);
        if (h >= q.length) break;
      }
      const [x, y] = q[h];
      if (G.paveable(x, y)) out.push([x, y]);
      N4.forEach(([dx, dy]) => push(x + dx, y + dy));
    }
    return out;
  }
  G.paveOrder = paveOrder;
  // ทดสอบ/เครื่องมือ: ลาดยางช่องเหล่านี้ทันที (ไม่หักเงิน)
  G.pavedNow = function (cells) {
    const ps = paveS();
    cells.forEach(([x, y]) => { if (G.paveable(x, y) && !pavedSet.has(x + ',' + y)) ps.tiles.push([x, y]); });
    rebuild();
    emit('road', { paved: cells.length });
  };
  G.paveStat = function () {
    const ps = paveS(), all = paveOrder();
    return { done: all.filter(([x, y]) => pavedSet.has(x + ',' + y)).length, total: all.length, cur: ps.cur, off: !!ps.off, broke: !!ps.broke, n: ps.n || 0, spent: ps.spent || 0, crew: G.paveCrew() };
  };
  G.setPaving = function (on) { paveS().off = !on; emit('pave', { k: on ? 'on' : 'off' }); };
  function paveTick(dt) {
    if (!S.pave && !G.services('highway').length) return;
    const ps = paveS();
    if (ps.cur && !G.paveable(ps.cur.x, ps.cur.y)) ps.cur = null; // ถนนช่องนั้นโดนรื้อ (เงินที่จ่ายไปแล้วไม่คืน)
    if (ps.off) return;
    const crew = G.paveCrew();
    const f = T().time / D.DAY_LEN;
    if (!crew || f < RD.work[0] || f >= RD.work[1]) return;
    if (!ps.cur) {
      const nx = paveOrder().find(([x, y]) => !pavedSet.has(x + ',' + y));
      if (!nx) return;
      if (S.coins < RD.cost) { ps.broke = true; return; }
      S.coins -= RD.cost;
      ps.spent = (ps.spent || 0) + RD.cost;
      ps.broke = false;
      ps.cur = { x: nx[0], y: nx[1], p: 0 };
      dirty = true;
      emit('pave', { k: 'start', x: nx[0], y: nx[1] });
    }
    ps.cur.p += (dt * crew * RD.perWorker) / (D.DAY_LEN * (RD.work[1] - RD.work[0]));
    if (ps.cur.p >= 1) {
      const c = ps.cur;
      ps.tiles.push([c.x, c.y]);
      pavedSet.add(c.x + ',' + c.y);
      ps.cur = null;
      ps.n = (ps.n || 0) + 1;
      dirty = true;
      emit('road', { paved: 1 });
      emit('pave', { k: 'done', x: c.x, y: c.y });
    }
  }
  // ความสุข: บ้านที่ติดถนนลาดยางกี่ % (ใช้โชว์) และโบนัส
  G.pavedScore = function () {
    if (!pavedSet.size) return 0;
    const hs = liveHouses();
    return hs.length ? Math.round((100 * hs.filter(G.nextToPaved).length) / hs.length) : 0;
  };
  G.pavedBonus = () => Math.round((RD.bonus * G.pavedScore()) / 100);

  // =============================================================
  //  ไฟถนน (0.35): การไฟฟ้าส่งช่างติดเสาไฟกิ่งสีส้มบนถนนลาดยางทีละต้น เรียงตามถนนจากศาลาว่าการ (ห่างเสาอื่นอย่างน้อย 3 ช่อง)
  //  S.lamps = { tiles: [[x, y]] ต้นที่ติดแล้ว (เรียงตามที่ติด), cur: { x, y, p }, off, broke, n, spent, unpaid: ค้างค่าไฟ (ดับทั้งเมือง 1 วัน) }
  //  ไฟถนนใช้ไฟจากโรงไฟฟ้า (powerGrid → lampsOn) · รัฐจ่ายค่าไฟต้นที่สว่างตอนจบวัน
  // =============================================================
  const LT = D.lights;
  function lampS() { if (!S.lamps) S.lamps = { tiles: [], cur: null, off: false, n: 0, spent: 0 }; return S.lamps; }
  G.isLamp = (x, y) => lampSet.has(x + ',' + y);
  G.lampCount = () => lampSet.size;
  G.lampCrew = () => { const o = G.services('electric')[0]; return o ? G.workersAt(o).filter((c) => !G.isSick(c)).length : 0; };
  // ห่างเสาอื่นอย่างน้อย 3 ช่อง (บนถนนตรง = ทุก 3 ช่อง)
  const lampRoom = (x, y) => { if (!pavedSet.has(x + ',' + y)) return false; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (lampSet.has((x + i) + ',' + (y + j))) return false; return true; };
  G.lampOrder = () => paveOrder().filter(([x, y]) => pavedSet.has(x + ',' + y));
  // ต้นที่สว่างอยู่ (ไฟจากโรงไฟฟ้าพอ + ไม่ค้างค่าไฟ)
  G.litLamps = function () {
    if (!S.lamps || !S.lamps.tiles.length) return [];
    return S.lamps.tiles.slice(0, powerGrid().lampsOn || 0);
  };
  function litSet() {
    const g = powerGrid();
    if (!g.litSet) g.litSet = new Set(G.litLamps().map(([x, y]) => x + ',' + y));
    return g.litSet;
  }
  // ถนนหน้าบ้านสว่างไหม (มีไฟถนนที่สว่างห่างจากตัวบ้านไม่เกิน LT.radius ช่อง)
  G.nearLight = function (o) {
    if (!o || o.x === undefined || !lampSet.size) return false;
    const ls = litSet();
    if (!ls.size) return false;
    const n = G.size(o.type), r = LT.radius;
    for (let x = o.x - r; x < o.x + n + r; x++) for (let y = o.y - r; y < o.y + n + r; y++) if (ls.has(x + ',' + y)) return true;
    return false;
  };
  G.lightScore = function () {
    if (!lampSet.size) return 0;
    const g = powerGrid();
    if (g.lightScore !== undefined) return g.lightScore;
    const hs = liveHouses();
    return (g.lightScore = hs.length ? Math.round((100 * hs.filter(G.nearLight).length) / hs.length) : 0);
  };
  G.lightBonus = () => Math.round((LT.bonus * G.lightScore()) / 100);
  G.lampStat = function () {
    const ls = lampS(), room = G.lampOrder().filter(([x, y]) => lampRoom(x, y)).length;
    return { n: ls.tiles.length, lit: (powerGrid().lampsOn || 0), room, cur: ls.cur, off: !!ls.off, broke: !!ls.broke, unpaid: !!ls.unpaid, spent: ls.spent || 0, crew: G.lampCrew(), bill: (powerGrid().lampsOn || 0) * LT.bill };
  };
  G.setLamping = function (on) { lampS().off = !on; emit('lamp', { k: on ? 'on' : 'off' }); };
  function lampTick(dt) {
    if (!S.lamps && !G.services('electric').length) return;
    const ls = lampS();
    if (ls.cur && !pavedSet.has(ls.cur.x + ',' + ls.cur.y)) ls.cur = null; // ถนนตรงนั้นชำรุด/โดนรื้อ
    if (ls.off) return;
    const crew = G.lampCrew();
    const f = T().time / D.DAY_LEN;
    if (!crew || f < RD.work[0] || f >= RD.work[1]) return;
    if (!ls.cur) {
      const nx = G.lampOrder().find(([x, y]) => lampRoom(x, y));
      if (!nx) return;
      if (S.coins < LT.cost) { ls.broke = true; return; }
      S.coins -= LT.cost;
      ls.spent = (ls.spent || 0) + LT.cost;
      ls.broke = false;
      ls.cur = { x: nx[0], y: nx[1], p: 0 };
      dirty = true;
      emit('lamp', { k: 'start', x: nx[0], y: nx[1] });
    }
    ls.cur.p += (dt * crew * LT.perWorker) / (D.DAY_LEN * (RD.work[1] - RD.work[0]));
    if (ls.cur.p >= 1) {
      const c = ls.cur;
      ls.cur = null;
      if (lampRoom(c.x, c.y)) { ls.tiles.push([c.x, c.y]); lampSet.add(c.x + ',' + c.y); ls.n = (ls.n || 0) + 1; }
      dirty = true;
      emit('lamp', { k: 'done', x: c.x, y: c.y });
    }
  }
  G.lampsNow = function (cells) { // ทดสอบ: ติดไฟทันที (ไม่หักเงิน)
    const ls = lampS();
    cells.forEach(([x, y]) => { if (lampRoom(x, y)) { ls.tiles.push([x, y]); lampSet.add(x + ',' + y); } });
    pwCache = null;
    emit('lamp', { k: 'done' });
  };
  // จบวัน (0.35): ค่าซ่อมถนนลาดยาง + ค่าไฟไฟถนน · จ่ายไม่ครบ = ถนนชำรุดบางช่อง / ไฟถนนดับ 1 วัน
  function roadsEndDay() {
    const np = pavedSet.size, nl = S.lamps ? S.lamps.tiles.length : 0;
    if (!np && !nl) return null;
    const t = T(), out = { tiles: np, upkeep: 0, decayed: 0, lit: 0, bill: 0, dark: false };
    if (np) {
      const want = np * RD.upkeep, have = S.coins + (t.taxDue || 0);
      const paidTiles = Math.min(np, Math.floor(have / RD.upkeep));
      wfPay(paidTiles * RD.upkeep);
      out.upkeep = paidTiles * RD.upkeep;
      const unpaid = np - paidTiles;
      if (unpaid > 0) {
        const k = Math.max(1, Math.round(unpaid * RD.decay));
        S.pave.tiles.splice(Math.max(0, S.pave.tiles.length - k), k); // ช่องที่ลาดยางทีหลังชำรุดก่อน
        out.decayed = Math.min(k, np);
        rebuild();
        emit('road', { decayed: out.decayed });
      }
      if (want > out.upkeep) out.short = want - out.upkeep;
    }
    if (S.lamps) {
      const lit = powerGrid().lampsOn || 0;
      out.lit = lit;
      if (S.lamps.unpaid) S.lamps.unpaid = false; // ดับมาแล้ว 1 วัน (ไม่มีค่าไฟ) → พรุ่งนี้ลองใหม่
      else if (lit) {
        if (wfPay(lit * LT.bill)) out.bill = lit * LT.bill;
        else { S.lamps.unpaid = true; out.dark = true; }
      }
      pwCache = null;
    }
    return out;
  }
  G.roadsEndDay = roadsEndDay; // ใช้ทดสอบ

  // =============================================================
  //  ท่าเรือ (0.25)
  //  ท่าเรือประมง: ชาวประมงจับอาหารทะเลขายในตลาดเอง (econ.js) · เรือออกตอนเช้า กลับตอนบ่าย (ภาพ draw-sea.js)
  //  ท่าเรือสินค้า: เรือแวะมาทุก ๆ D.port.gap วัน จอดรอ D.port.stay วัน ขอซื้อผลผลิตจากโกดังของรัฐ
  //    ส่งทีละน้อยได้ ได้เงินทันทีในราคาส่งออก (คงที่) · ส่งครบได้โบนัสเหรียญ + XP แล้วเรือออก
  //  S.port = { next: นาฬิกาเมืองที่เรือลำถัดไปมาถึง, ship: เรือที่จอดอยู่ | null, n: เรือที่มาแล้ว, done: ส่งครบแล้วกี่ลำ, gone: { at, full } เรือที่เพิ่งออก (ภาพ) }
  // =============================================================
  const PT = D.port;
  G.fisheries = () => S.objects.filter((o) => o.type === 'fishery');
  G.portObj = () => S.objects.find((o) => o.type === 'port') || null;
  function portS() {
    if (!S.port) S.port = { next: 0, ship: null, n: 0, done: 0 };
    return S.port;
  }
  G.portState = () => portS();
  G.exportPrice = (id) => Math.max(1, Math.round(D.crops[id].price * PT.priceMult));
  // สัญญาของเรือลำใหม่: 2-3 อย่างจากพืชที่ปลดล็อกแล้ว (ชอบของราคาดี) มูลค่ารวมตามเลเวล
  function makeShip() {
    const ps = portS(), t = T();
    const crops = D.cropIds.filter((c) => G.unlocked(c));
    const big = S.level >= PT.big.level; // (0.27) เรือลำใหญ่
    const nLines = Math.min(crops.length, crops.length >= 4 && (big || Math.random() < 0.55) ? 3 : 2);
    const pool = crops.slice(), chosen = [];
    while (chosen.length < nLines && pool.length) {
      const w = pool.map((c) => (1 + Math.sqrt(D.crops[c].price)) * (c === 'coffee' ? 1.6 : 1)); // (0.27) เรือชอบกาแฟ
      let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
      while (r > w[i]) { r -= w[i]; i++; }
      chosen.push(pool.splice(Math.min(i, pool.length - 1), 1)[0]);
    }
    const V = (PT.value0 + PT.perLevel * S.level) * (big ? PT.big.value : 1);
    const cap = Math.max(PT.minQty, Math.round((S.barnCap || D.barn.startCap) * PT.barnShare));
    const want = chosen.map((id) => ({ id, qty: Math.max(PT.minQty, Math.min(cap, Math.round(V / chosen.length / D.crops[id].price))), got: 0 }));
    const value = want.reduce((a, w) => a + w.qty * G.exportPrice(w.id), 0);
    const base = want.reduce((a, w) => a + w.qty * D.crops[w.id].price, 0);
    return {
      id: ps.n + 1, name: 'เรือ' + pick(PT.names), from: pick(PT.from),
      arrive: t.clock, until: t.clock + PT.stay * D.DAY_LEN,
      want, paid: 0, bonus: Math.round(value * PT.bonus * (big ? PT.big.bonus : 1)), xp: Math.max(5, Math.round(base * PT.xpPer)), done: false, big: big || undefined,
    };
  }
  function shipGone(sh, full) {
    const ps = portS(), t = T();
    ps.gone = { at: t.clock, full: full ? 1 : sh.want.reduce((a, w) => a + w.got, 0) / Math.max(1, sh.want.reduce((a, w) => a + w.qty, 0)), big: sh.big ? 1 : 0 };
    ps.ship = null;
    ps.next = t.clock + PT.gap * D.DAY_LEN;
  }
  function portTick() {
    const p = G.portObj();
    if (!p) return;
    const ps = portS(), t = T(), sh = ps.ship;
    if (sh) {
      if (sh.done && t.clock >= sh.leave) { shipGone(sh, true); emit('ship', { k: 'leave', ship: sh }); }
      else if (!sh.done && t.clock >= sh.until) { shipGone(sh, false); emit('ship', { k: 'leave', ship: sh, short: true }); }
      return;
    }
    if (!ps.next) { ps.next = t.clock + PT.first * D.DAY_LEN; return; }
    if (t.clock >= ps.next) {
      ps.ship = makeShip();
      ps.n++;
      emit('ship', { k: 'arrive', ship: ps.ship });
    }
  }
  G.portTick = portTick;
  // เรือที่จอดอยู่ + ตัวเลขช่วยวาดหน้าจอ
  G.shipInfo = function () {
    const sh = S.port && S.port.ship;
    if (!sh) return null;
    const lines = sh.want.map((w) => ({ id: w.id, qty: w.qty, got: w.got, left: Math.max(0, w.qty - w.got), have: G.count(w.id), price: G.exportPrice(w.id) }));
    return { ship: sh, lines, left: Math.max(0, (sh.done ? sh.leave : sh.until) - T().clock), canLoad: !sh.done && lines.some((l) => l.left > 0 && l.have > 0) };
  };
  // ส่งของขึ้นเรือ: id = อย่างเดียว (ไม่ใส่ = ทุกอย่างที่มี) · ได้เงินทันที · ครบทุกอย่าง = โบนัส + XP แล้วเรือออก
  G.shipLoad = function (id) {
    const sh = portS().ship;
    if (!sh || sh.done) return { ok: false, msg: 'ตอนนี้ไม่มีเรือรอรับของ' };
    let n = 0, coins = 0;
    sh.want.forEach((w) => {
      if (id && w.id !== id) return;
      const k = Math.min(G.count(w.id), w.qty - w.got);
      if (k <= 0) return;
      S.items[w.id] -= k;
      if (!S.items[w.id]) delete S.items[w.id];
      w.got += k;
      n += k;
      coins += k * G.exportPrice(w.id);
    });
    if (!n) return { ok: false, msg: 'ยังไม่มีของที่เรือต้องการในโกดัง ลองปลูกเพิ่มก่อน' };
    S.coins += coins;
    sh.paid += coins;
    let done = false;
    if (sh.want.every((w) => w.got >= w.qty)) {
      done = sh.done = true;
      sh.leave = T().clock + PT.leaveAfter;
      S.coins += sh.bonus;
      portS().done++;
      S.stats.ships = (S.stats.ships || 0) + 1;
    }
    emit('shipload', { n, coins, done, ship: sh });
    if (done) G.addXp(sh.xp);
    return { ok: true, n, coins, done, bonus: done ? sh.bonus : 0, xp: done ? sh.xp : 0 };
  };
  // ท่าเรือประมง: ชาวประมงที่ทำงานได้ และอาหารทะเลที่จับได้ต่อวันโดยประมาณ
  G.fisheryInfo = function (o) {
    const ws = G.workersAt(o), ok = ws.filter((c) => !G.isSick(c));
    return { workers: ws, working: ok.length, perDay: Math.round(ok.length * E.penYield(D, 'seafood')), stock: S.econ && S.econ.stock.seafood ? ws.reduce((a, c) => a + (S.econ.stock.seafood[c.id] || 0), 0) : 0 };
  };

  // ---------------- ทุกเฟรม ----------------
  G.tick = function () {
    const t = now();
    for (let i = 0; i < S.orders.length; i++) {
      const o = S.orders[i];
      if (o && o.cd && t >= o.cd) {
        S.orders[i] = makeOrder();
        emit('neworder', { i });
      }
    }
    if (dirty && t - lastSave > 3000) G.save();
  };
  G.markDirty = () => { dirty = true; };
})();
