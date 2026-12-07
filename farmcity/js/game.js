// =============================================================
//  Farm City - ตรรกะเกม (ฟาร์ม + เมือง)
//  ไฟล์นี้ไม่วาดอะไรเลย ทำแค่ตัวเลขกับกฎ
// =============================================================
(function () {
  const D = FC.D, TC = D.town, E = FC.E;
  const G = (FC.G = {});
  let S = null;
  let occ = [];
  let pathSet = new Set();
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

  const SIZES = { barn: 2, hall: 2, market: 2, coop: 2, mill: 2 };
  G.size = (type) => SIZES[type] || 1;
  G.isPath = (x, y) => pathSet.has(x + ',' + y);
  G.inMap = (x, y) => x >= 0 && y >= 0 && x < D.MAP_W && y < D.MAP_H;
  let plazaSet = new Set(), pierSet = new Set();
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
    return G.islandR(Math.atan2(dy, dx)) - Math.hypot(dx, dy);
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
  G.isLand = (x, y) => G.inMap(x, y) && G.edge(x + 0.5, y + 0.5) > 0.55 && !G.isPond(x, y);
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
      if (G.edge(x + 0.5, y + 0.5) > 0.9 && !G.isPath(x, y) && !s.paths.some((q) => q[0] === x && q[1] === y)) best = [x, y];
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
      p = free.length ? pick(free) : pick(D.people);
    }
    s.usedNames.push(p.name);
    const c = { id: s.nextId++, name: p.name, face: p.face, kid: !!p.kid, shirt: pick(D.shirts), home };
    s.citizens.push(c);
    return c;
  }

  let zoneArr = [];
  function rebuild() {
    S.zones = S.zones || {};
    zoneArr = Object.keys(S.zones).map((k) => { const [x, y] = k.split(',').map(Number); return [x, y, S.zones[k]]; });
    pathSet = new Set(S.paths.map(([x, y]) => x + ',' + y));
    plazaSet = new Set((S.plaza || []).map(([x, y]) => x + ',' + y));
    pierSet = new Set((S.pier || []).map(([x, y]) => x + ',' + y));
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
  let netSet = new Set(), farmNet = new Set(), noRoad = [];
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function computeService() {
    netSet = new Set();
    const q = [];
    S.objects.forEach((o) => {
      if (o.type !== 'hall' && o.type !== 'market') return;
      const n = G.size(o.type);
      for (let i = -1; i <= n; i++)
        for (let j = -1; j <= n; j++) {
          const x = o.x + i, y = o.y + j, k = x + ',' + y;
          if (pathSet.has(k) && !netSet.has(k)) { netSet.add(k); q.push([x, y]); }
        }
    });
    while (q.length) {
      const [x, y] = q.pop();
      N4.forEach(([dx, dy]) => {
        const k = (x + dx) + ',' + (y + dy);
        if (pathSet.has(k) && !netSet.has(k)) { netSet.add(k); q.push([x + dx, y + dy]); }
      });
    }
    farmNet = new Set();
    const fq = [];
    S.objects.forEach((o) => { if (o.type === 'plot' && roadOK(o.x, o.y)) { farmNet.add(o.x + ',' + o.y); fq.push(o); } });
    while (fq.length) {
      const p = fq.pop();
      N4.forEach(([dx, dy]) => {
        const nb = occ[(p.y + dy) * D.MAP_W + (p.x + dx)];
        if (nb && nb.type === 'plot' && !farmNet.has(nb.x + ',' + nb.y)) { farmNet.add(nb.x + ',' + nb.y); fq.push(nb); }
      });
    }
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
    return kind === 'farm' && N4.some(([dx, dy]) => farmNet.has((x + dx) + ',' + (y + dy)));
  };
  G.noRoadAreas = () => noRoad;

  function fillOrders() {
    for (let i = 0; i < D.orders.slots; i++) if (!S.orders[i]) S.orders[i] = makeOrder();
  }

  G.init = function () {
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
    if (!S.town.buys.length && S.town.time === 0) scheduleBuys();
    econStart();
    assignJobs();
    dirty = true;
    if (S.migrated) { delete S.migrated; G.save(); }
  };

  G.reset = function () {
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
    s.v = 4;
    s.migrated = true;
    migrateZones(s);
    return s;
  }
  let saveLocked = false;
  G.lockSave = () => { saveLocked = true; }; // ใช้ตอนสลับไปเซฟจากคลาวด์แล้วกำลังรีเฟรชหน้า (cloud.js) กันเกมเซฟทับ
  G.save = function () {
    if (saveLocked || !S) return;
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
    return true;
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
    return (kind === 'res' && o.type === 'house') || (kind === 'farm' && o.type === 'plot') || (kind === 'ind' && o.type === 'mill');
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
  G.zoneStats = function () {
    const farmFree = G.farmSpots();
    const out = { res: 0, farm: 0, resFree: G.homeSpots().length, farmFree: farmFree.filter(([x, y]) => G.zoneServed(x, y, 'farm')).length };
    out.resNoRoad = zoneArr.filter(([x, y, k]) => k === 'res' && buildable(x, y) && !roadOK(x, y)).length;
    out.farmNoRoad = farmFree.length - out.farmFree;
    out.ind = out.ind || 0;
    zoneArr.forEach(([, , k]) => { out[k] = (out[k] || 0) + 1; });
    const adults = G.residents().filter((c) => !c.kid);
    out.adults = adults.length;
    out.farmers = adults.filter((c) => c.job === 'farmer').length;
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
    const crop = f.crop;
    S.items[crop] = G.count(crop) + D.YIELD;
    f.crop = null;
    f.at = 0;
    S.stats.harvested++;
    const xp = D.crops[crop].xp;
    emit('harvest', { f, crop, qty: D.YIELD, xp });
    G.addXp(xp);
    return { ok: true, crop, qty: D.YIELD, xp };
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
  G.sell = function (id, qty) {
    qty = Math.min(qty, G.count(id));
    if (qty <= 0) return 0;
    S.items[id] -= qty;
    if (!S.items[id]) delete S.items[id];
    const gain = D.crops[id].price * qty;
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
    if (G.soldOut(id)) return { ok: false, msg: 'มีได้แห่งเดียวในเมือง' };
    if (!G.canPlace(id, x, y)) {
      const free = G.isLand(x, y) && !G.objAt(x, y) && !G.isPath(x, y);
      const why = id === 'lot' && free ? 'ที่ดินสร้างบ้านต้องติดถนน'
        : id === 'plot' && free ? 'ที่ดินทำกินต้องติดถนน หรือติดที่ดินทำกินแปลงอื่น'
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
    emit('place', { o, price });
    return { ok: true, o };
  };

  G.removeObj = function (o) {
    const cost = D.removeCost[o.type];
    if (cost === undefined) return { ok: false };
    if (S.coins < cost) return { ok: false, msg: 'เหรียญไม่พอ' };
    S.coins -= cost;
    S.objects = S.objects.filter((x) => x !== o);
    if (o.type === 'plot' && o.owner) {
      const f = S.citizens.find((c) => c.id === o.owner);
      if (f && !E.plotsOf(S, f.id).length) f.job = null; // ไม่เหลือที่ดินแล้ว
    }
    if (o.type === 'mill') {
      // รื้อโรงสี: ลบโซนอุตสาหกรรมตรงนั้นด้วย นักลงทุนจะได้ไม่มาสร้างซ้ำ · คนงานกลับไปว่างงาน
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) delete S.zones[(o.x + i) + ',' + (o.y + j)];
    }
    rebuild();
    if (D.jobs[o.type]) assignJobs();
    emit('remove', { o });
    if (o.type === 'tree' || o.type === 'rock') G.addXp(D.treeRemoveXp);
    return { ok: true };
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
    const value = items.reduce((a, it) => a + D.crops[it.id].price * it.qty, 0);
    const xpv = items.reduce((a, it) => a + D.crops[it.id].xp * it.qty, 0);
    const who = S.citizens.length ? pick(S.citizens) : D.people[0];
    return {
      who: who.name,
      face: who.face,
      items,
      coins: Math.round(value * D.orders.coinBonus),
      xp: Math.max(2, Math.round(xpv * D.orders.xpBonus)),
    };
  }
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
    S.orders[i] = { cd: now() + D.orders.refillSec * 1000 };
    emit('order', { o });
    G.addXp(o.xp);
    return o;
  };
  G.discard = function (i) {
    if (!S.orders[i] || S.orders[i].cd) return;
    S.orders[i] = { cd: now() + D.orders.refillSec * 1000 };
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
      emit('levelup', { level: S.level, crops: newCrops, shop: newShop, zones: newZones });
      if (S.level >= D.farm.unlockLevel) G.grantFarmland();
    }
  };

  // =============================================================
  //  เมือง
  // =============================================================
  const T = () => S.town;
  G.houses = () => S.objects.filter((o) => o.type === 'house');
  G.homeReady = (c) => { const h = G.byId(c.home); return !!h && h.type === 'house' && !h.b && !h.abandoned; };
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
    t.buys = G.residents().map((c) => ({ cid: c.id, t: Math.round(D.DAY_LEN * (0.12 + Math.random() * 0.76)), done: false }));
    t.buys.sort((a, b) => a.t - b.t);
    t.sold = 0;
    t.kinds = [];
  }

  // ชาวเมืองซื้ออาหาร: ราคาลอยตัวตามของที่มี ซื้อของชาวนาก่อน ของรัฐเติมส่วนที่ขาด (ดู econ.js)
  function doBuy(b) {
    const t = T();
    const r = E.buy(S, D);
    if (!r) { emit('nobuy', { cid: b.cid }); return; }
    t.till = (t.till || 0) + r.toTill; // เงินขายของรัฐ + ค่าแผงจากชาวนา รออยู่ที่ตลาด ให้ผู้เล่นแตะเก็บ
    t.sold++;
    S.stats.sold++;
    if (!t.kinds.includes(r.item)) t.kinds.push(r.item);
    emit('buy', { cid: b.cid, item: r.item, coins: r.toTill, price: r.price, seller: r.seller });
  }
  // ของในตลาดทั้งหมด (ของรัฐ + ของชาวนา)
  G.goods = function () {
    const out = {};
    D.cropIds.forEach((c) => {
      const n = (T().market[c] || 0) + (S.econ ? E.farmerStock(S, c) : 0);
      if (n > 0) out[c] = n;
    });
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
      mills: S.objects.filter((o) => o.type === 'mill' && !o.b).length,
      millBuy: D.mill.buy,
      millCrops: D.mill.crops,
    };
  }
  function econStart() {
    if (S.econ && S.econ.day !== T().day) {
      // คนว่างงานบุกเบิกที่นาใหม่ในโซนเกษตร ถ้าทำนาน่าจะคุ้ม และยังไม่มีที่นาว่างรออยู่
      const plots = S.objects.filter((o) => o.type === 'plot');
      const jobless = G.residents().some((c) => !c.kid && !c.job);
      if (S.level >= D.farm.unlockLevel && jobless && !plots.some((p) => !p.owner) && E.wantsFarmers(S, D)) {
        const made = G.breakGround(E.CFG.plotsPerFarmer);
        if (made.length) emit('plotnew', { cells: made });
      }
      updateClusters();
    }
    const r = E.startDay(S, D, econCtx());
    if (r) {
      assignJobs(); // คนที่ยังว่างงานไปสมัครงานที่ยังมีตำแหน่งว่าง
      const m = G.buildMill();
      if (m) r.news.unshift({ k: 'mill', text: 'นักลงทุนเห็นว่ามีคนว่างงาน เลยมาสร้างโรงสีในโซนอุตสาหกรรม จะจ้างคนงาน ' + D.jobs.mill.slots + ' คน' });
      emit('econ', r);
    }
    return r;
  }

  // =============================================================
  //  งาน: ที่ทำงานมีตำแหน่งจำกัด ทุกเช้าคนว่างงานไปสมัครเอง · คนมีงานจ่ายภาษี
  // =============================================================
  const building = (o) => !!o.b && o.b > T().clock;
  G.workplaces = () => S.objects.filter((o) => D.jobs[o.type] && !building(o));
  G.workersAt = (o) => S.citizens.filter((c) => c.work === o.id);
  G.hasJob = (c) => c.job === 'farmer' || !!c.work;
  function assignJobs() {
    const places = G.workplaces();
    const ids = new Set(places.map((o) => o.id));
    S.citizens.forEach((c) => { if (c.work && !ids.has(c.work)) { c.work = null; c.job = null; } });
    const jobless = shuffle(G.residents().filter((c) => !c.kid && !G.hasJob(c)));
    places.forEach((o) => {
      let have = G.workersAt(o).length;
      while (have < D.jobs[o.type].slots && jobless.length) {
        const c = jobless.pop();
        c.work = o.id; c.job = o.type;
        have++;
      }
    });
  }
  G.assignJobs = assignJobs;
  G.jobStats = function () {
    const adults = G.residents().filter((c) => !c.kid);
    const workers = adults.filter(G.hasJob).length;
    const places = G.workplaces().map((o) => ({ o, type: o.type, slots: D.jobs[o.type].slots, filled: G.workersAt(o).length }));
    return { adults: adults.length, workers, jobless: adults.length - workers, farmers: adults.filter((c) => c.job === 'farmer').length, places };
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
  // บ้านที่โดนควันโรงสี
  G.smokyHouses = function () {
    const mills = S.objects.filter((o) => o.type === 'mill' && !building(o));
    if (!mills.length) return [];
    const r = D.mill.smoke;
    return S.objects.filter((h) => h.type === 'house' && !h.abandoned && mills.some((m) => h.x >= m.x - r && h.x <= m.x + 1 + r && h.y >= m.y - r && h.y <= m.y + 1 + r));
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
    const base = Math.min(100, Math.round((pts / Math.max(1, pop) / TC.beautyPerCitizen) * 100));
    // ควันโรงสีทำให้บ้านใกล้ ๆ ไม่น่าอยู่
    const houses = S.objects.filter((o) => o.type === 'house' && !o.abandoned).length;
    const smoky = G.smokyHouses().length;
    return Math.round(base * (1 - (0.6 * smoky) / Math.max(1, houses)));
  };
  G.waterScore = function (pop) {
    const wells = S.objects.filter((o) => o.type === 'well').length;
    return Math.min(100, Math.round(((wells * TC.wellServes) / Math.max(1, pop)) * 100));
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
    const target = Math.round(food * w.food + tax * w.tax + beauty * w.beauty + water * w.water + ec.price * w.price + ec.farm * w.farm + jobs * w.jobs);
    return { food, tax, beauty, water, price: ec.price, farm: ec.farm, jobs, cpi: ec.cpi, target };
  };
  // เรื่องที่ชาวเมืองไม่พอใจที่สุด
  G.worstFactor = function (f) {
    f = f || G.factors();
    const list = [['food', f.food], ['tax', f.tax], ['beauty', f.beauty], ['water', f.water], ['price', f.price], ['farm', f.farm], ['jobs', f.jobs]];
    list.sort((a, b) => a[1] - b[1]);
    return list[0][1] < 70 ? list[0][0] : null;
  };

  function freeName() { return D.people.find((q) => !S.usedNames.includes(q.name)); }

  function endDay() {
    const t = T();
    const count = (type) => S.objects.filter((o) => o.type === type).length;
    const er = E.endDay(S, D, { coop: G.has('coop'), upkeep: { priceboard: count('priceboard'), coop: count('coop') } });
    if (er.harvest.length) emit('farmharvest', er.harvest);
    const f = G.factors();
    const pop = G.pop();
    t.H = Math.max(0, Math.min(100, Math.round(t.H + (f.target - t.H) * 0.5)));
    t.factors = f;
    const protest = t.H < TC.protestAt;
    const workers = G.jobStats().workers;
    const tax = protest ? 0 : workers * TC.taxLevels[t.tax].coins; // คนมีงานจ่ายภาษี
    t.taxDue = (t.taxDue || 0) + tax; // ภาษีรออยู่ที่ศาลาว่าการ ให้ผู้เล่นแตะเก็บ
    const events = [];

    // เศรษฐกิจดี: ชาวเมืองสร้างบ้านเอง
    if (t.H >= TC.growAt) {
      const ruins = S.objects.filter((o) => o.type === 'house' && o.abandoned);
      // ที่ว่างในโซนที่อยู่อาศัย: ใกล้ศาลาว่าการ/บ้านเดิมก่อน สุ่มจาก 3 ที่ที่ดีที่สุด
      const hall = S.objects.find((o) => o.type === 'hall');
      const spots = G.homeSpots().map(([x, y]) => [x, y, hall ? Math.hypot(x - hall.x - 1, y - hall.y - 1) : 0]).sort((a, b) => a[2] - b[2]);
      if (ruins.length) {
        const h = ruins[0];
        h.abandoned = false;
        h.lvl = 1;
        h.b = t.clock + TC.upgradeDays * D.DAY_LEN;
        const a = addCitizen(S, freeName(), h.id), b = addCitizen(S, freeName(), h.id);
        events.push({ k: 'move', text: `ครอบครัวของ${a.name}ย้ายเข้ามาซ่อมบ้านร้าง`, o: h.id });
      } else if (spots.length) {
        const [x, y] = spots[Math.floor(Math.random() * Math.min(3, spots.length))];
        clearWild(x, y);
        const h = { id: S.nextId++, type: 'house', x, y, lvl: 1, v: rnd(0, 99), b: t.clock + TC.buildDays * D.DAY_LEN };
        S.objects.push(h);
        rebuild();
        const a = addCitizen(S, freeName(), h.id);
        addCitizen(S, freeName(), h.id);
        events.push({ k: 'move', text: `ครอบครัวของ${a.name}ย้ายมาอยู่ กำลังสร้างบ้านใหม่!`, o: h.id });
      } else {
        events.push({ k: 'nospace', text: 'มีครอบครัวอยากย้ายมา แต่ไม่มีที่ว่างในโซนที่อยู่อาศัยที่ถนนไปถึง วาดโซนสีเหลืองเพิ่ม หรือสร้างถนนไปถึงโซนที่วาดไว้' });
      }
    }
    if (t.H >= TC.upgradeAt && Math.random() < 0.6) {
      const cand = S.objects.filter((o) => o.type === 'house' && !o.b && !o.abandoned && o.lvl < 3);
      if (cand.length) {
        const h = pick(cand);
        h.lvl++;
        h.b = t.clock + TC.upgradeDays * D.DAY_LEN;
        const c = addCitizen(S, freeName(), h.id);
        events.push({ k: 'upgrade', text: `ชาวบ้านต่อเติมบ้านเป็นเลเวล ${h.lvl} และมี${c.name}มาอยู่ด้วย`, o: h.id });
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
          h.abandoned = true;
          events.push({ k: 'leave', text: `ครอบครัวของ${gone[0] ? gone[0].name : 'ชาวบ้าน'}ทนไม่ไหว ย้ายออกจากเมืองไปแล้ว`, o: h.id });
        }
        t.protestDays = 0;
      }
    } else t.protestDays = 0;

    t.report = { day: t.day, sold: t.sold, demand: t.buys.length, tax, workers, H: t.H, protest, events, f, econ: er };
    t.day++;
    t.time = 0;
    scheduleBuys();
    emit('day', t.report);
    econStart();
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
    S.objects.forEach((o) => {
      if ((o.type === 'house' || o.type === 'mill') && o.b && t.clock >= o.b) {
        if (o.type === 'mill') { o.b = 0; assignJobs(); emit('built', { o }); return; }
        o.b = 0;
        emit('built', { o });
      }
    });
    if (t.time >= D.DAY_LEN) endDay();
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
