// =============================================================
//  Farm City - ลูปหลัก, กล้อง, การแตะ/ลาก, เอฟเฟกต์, เสียง
// =============================================================
(function () {
  const D = FC.D, G = FC.G, R = FC.R;
  const M = (FC.M = {});
  const TW = D.TW, TH = D.TH;

  const cv = document.getElementById('game');
  const ctx = cv.getContext('2d');
  const fxc = document.getElementById('fx');   // ชั้นเอฟเฟกต์ อยู่บนสุดเหนือเมนู
  const fctx = fxc.getContext('2d');
  let W = 0, H = 0, dpr = 1, t = 0, lastMs = 0;
  const cam = (M.cam = { x: 0, y: 0, z: 1 });
  let hover = null;
  const pops = new Map();
  // 0.17 จอหมุน (มือถือจับแนวตั้ง): แปลงจุดที่แตะบนจอจริงเป็นจุดบนจอเกม (js/app.js)
  const APP = FC.APP || null;
  const px = (e) => (APP ? APP.px(e) : px(e));
  const py = (e) => (APP ? APP.py(e) : py(e));

  // ---------------- เสียง (สร้างจากโค้ด ไม่ต้องใช้ไฟล์) ----------------
  const A = (FC.A = {
    ctx: null,
    on: true,
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) try { this.ctx = new AC(); } catch (e) { /* ไม่มีเสียงก็เล่นได้ */ }
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },
    tone(f, dur, type, vol, slide, delay) {
      if (!this.on || !this.ctx) return;
      const c = this.ctx, t0 = c.currentTime + (delay || 0);
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f, t0);
      if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.03);
    },
    pop() { this.tone(520, 0.1, 'sine', 0.16, 1.9); },
    plant() { this.tone(260, 0.09, 'triangle', 0.13, 1.5); },
    coin() { this.tone(1320, 0.07, 'square', 0.04); this.tone(1760, 0.14, 'square', 0.04, 1, 0.07); },
    click() { this.tone(680, 0.05, 'sine', 0.08); },
    level() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.14, 1, i * 0.11)); },
    err() { this.tone(170, 0.16, 'sawtooth', 0.05, 0.8); },
    // กลองยาวงานวัด (0.13): ตุ้ม ตุ้ม ตะ-ตุ้ม
    drum() { [0, 0.28, 0.5, 0.62, 0.9].forEach((d, i) => this.tone(i % 3 === 2 ? 150 : 95, 0.22, 'sine', 0.2, 0.55, d)); },
  });

  // ---------------- กล้อง ----------------
  M.screenToWorld = (sx, sy) => [(sx - W / 2) / cam.z + cam.x, (sy - H / 2) / cam.z + cam.y];
  M.worldToScreen = (wx, wy) => [(wx - cam.x) * cam.z + W / 2, (wy - cam.y) * cam.z + H / 2];
  M.tileToScreen = (gx, gy) => M.worldToScreen(...R.iso(gx, gy));
  function worldToTile(wx, wy) {
    const a = wx / (TW / 2), b = wy / (TH / 2);
    return [Math.floor((a + b) / 2), Math.floor((b - a) / 2)];
  }
  const tileAt = (sx, sy) => worldToTile(...M.screenToWorld(sx, sy));

  M.ZMIN = 0.2; // ซูมออกได้ไกลสุด (เกาะใหญ่)
  function clampCam() {
    cam.z = Math.max(M.ZMIN, Math.min(2.2, cam.z));
    const c0 = R.iso(D.island.cx, D.island.cy);
    const rx = (D.island.r0 + 1) * Math.SQRT2 * TW / 2, ry = (D.island.r0 + 1) * Math.SQRT2 * TH / 2;
    // (0.37) เลื่อนกล้องไปดูเกาะหิมะทางขวาได้ด้วย
    const c1 = R.iso(D.snow.cx, D.snow.cy), sx = (D.snow.r + 1) * Math.SQRT2 * TW / 2, sy = (D.snow.r + 1) * Math.SQRT2 * TH / 2;
    cam.x = Math.max(Math.min(c0[0] - rx * 0.92, c1[0] - sx * 0.9), Math.min(Math.max(c0[0] + rx * 0.92, c1[0] + sx * 0.9), cam.x));
    cam.y = Math.max(Math.min(c0[1] - ry * 1.05, c1[1] - sy * 1.05), Math.min(Math.max(c0[1] + ry * 1.1, c1[1] + sy * 1.1), cam.y));
  }
  function zoomAt(sx, sy, k) {
    const before = M.screenToWorld(sx, sy);
    cam.z = Math.max(M.ZMIN, Math.min(2.2, cam.z * k));
    const after = M.screenToWorld(sx, sy);
    cam.x += before[0] - after[0];
    cam.y += before[1] - after[1];
    clampCam();
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = APP ? APP.w : window.innerWidth; H = APP ? APP.h : window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    fxc.width = cv.width; fxc.height = cv.height;
    fxc.style.width = W + 'px'; fxc.style.height = H + 'px';
  }
  function fitCamera() {
    const c = R.iso(15 + D.SHIFT, 13.5 + D.SHIFT);
    cam.x = c[0]; cam.y = c[1];
    cam.z = Math.min(W / 760, H / 620);
    cam.z = Math.max(0.55, Math.min(1.15, cam.z));
    clampCam();
  }
  let camTarget = null;
  M.centerSoft = function (gx, gy) { camTarget = R.iso(gx, gy); };
  M.centerOn = function (gx, gy) {
    const c = R.iso(gx, gy);
    cam.x = c[0]; cam.y = c[1]; clampCam();
  };

  // ---------------- เอฟเฟกต์ ----------------
  const fxScreen = [];
  const fxWorld = [];
  M.floatText = function (sx, sy, text, col, delay) {
    fxScreen.push({ k: 'text', x: sx, y: sy, text, col: col || '#ffffff', t0: t + (delay || 0), dur: 1 });
  };
  M.fly = function (icon, sx, sy, target, delay, onArrive) {
    const to = FC.UI.targetPos(target);
    fxScreen.push({ k: 'fly', icon, x: sx, y: sy, to, target, t0: t + (delay || 0), dur: 0.75, onArrive });
  };
  M.poof = function (o, cols) {
    const c = R.iso(o.x + 0.5, o.y + 0.5);
    cols = cols || ['#a8703f', '#c58a52', '#8fd14f'];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      fxWorld.push({ x: c[0], y: c[1], vx: Math.cos(a) * (30 + Math.random() * 25), vy: Math.sin(a) * 14 - 22 - Math.random() * 15, r: 2.5 + Math.random() * 2.5, col: cols[i % cols.length], t0: t, dur: 0.55 });
    }
  };
  M.pop = (o) => pops.set(o.id, t);

  function drawFx() {
    // ในโลก
    for (let i = fxWorld.length - 1; i >= 0; i--) {
      const p = fxWorld[i], e = (t - p.t0) / p.dur;
      if (e >= 1) { fxWorld.splice(i, 1); continue; }
      ctx.globalAlpha = 1 - e;
      R.circle(ctx, p.x + p.vx * e, p.y + p.vy * e + 40 * e * e, p.r * (1 - e * 0.5), p.col);
    }
    ctx.globalAlpha = 1;
  }
  function drawScreenFx() {
    for (let i = fxScreen.length - 1; i >= 0; i--) {
      const f = fxScreen[i];
      const e = (t - f.t0) / f.dur;
      if (e < 0) continue;
      if (e >= 1) {
        fxScreen.splice(i, 1);
        if (f.k === 'fly') { FC.UI.bump(f.target); if (f.onArrive) f.onArrive(); }
        continue;
      }
      if (f.k === 'text') {
        const y = f.y - 46 * e;
        fctx.globalAlpha = e < 0.7 ? 1 : 1 - (e - 0.7) / 0.3;
        fctx.font = '600 22px Mitr, sans-serif';
        fctx.textBaseline = 'middle';
        fctx.lineWidth = 5; fctx.strokeStyle = 'rgba(80,45,15,.85)'; fctx.lineJoin = 'round';
        fctx.fillStyle = f.col;
        R.ctext(fctx, f.text, f.x, y, 0, true);
        fctx.globalAlpha = 1;
      } else if (f.k === 'fly') {
        const ee = e < 0.5 ? 2 * e * e : 1 - Math.pow(-2 * e + 2, 2) / 2;
        const cx = (f.x + f.to[0]) / 2, cy = Math.min(f.y, f.to[1]) - 90;
        const x = (1 - ee) * (1 - ee) * f.x + 2 * (1 - ee) * ee * cx + ee * ee * f.to[0];
        const y = (1 - ee) * (1 - ee) * f.y + 2 * (1 - ee) * ee * cy + ee * ee * f.to[1];
        const s = 34 * (e < 0.15 ? 0.6 + e * 2.6 : 1 - (e - 0.15) * 0.35);
        fctx.save(); fctx.translate(x - s / 2, y - s / 2); R.drawIcon(fctx, f.icon, s); fctx.restore();
      }
    }
  }

  // ---------------- วาดฉาก ----------------
  function depth(o) {
    const n = G.size(o.type);
    return (o.x + n - 1 + o.y + n - 1) * 10 + (n > 1 ? 0 : 5);
  }
  const vDepth = (v) => (v.gx + v.gy - 1) * 10 + 6;
  const hearts = [];
  let nextHeart = 0;

  // (0.16) ช่องถนนที่ตั้งเสาไฟ: ถนนหน้าบ้าน/ตึกแถว/คอนโดที่มีไฟฟ้า (ไม่ตั้งชิดกันเกินไป)
  let lampCache = null, lampGrid = null;
  function lampTiles() {
    if (!G.powerGrid || !G.powerOn()) return [];
    const grid = G.powerGrid();
    if (lampGrid === grid && lampCache) return lampCache;
    lampGrid = grid;
    const out = [], taken = new Set();
    const near = (x, y) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (taken.has((x + i) + ',' + (y + j))) return true; return false; };
    G.S.objects.forEach((o) => {
      if ((o.type !== 'house' && o.type !== 'condo') || !grid.on.has(o.id)) return;
      const n = G.size(o.type);
      const cand = [];
      for (let i = 0; i < n; i++) cand.push([o.x + i, o.y + n], [o.x + n, o.y + i], [o.x + i, o.y - 1], [o.x - 1, o.y + i]);
      const q = cand.find(([x, y]) => G.isPath(x, y) && !near(x, y) && !(G.isLamp && [-2, -1, 0, 1, 2].some((i) => [-2, -1, 0, 1, 2].some((j) => G.isLamp(x + i, y + j))))); // (0.35) ถนนที่มีไฟกิ่งแล้วไม่ต้องมีเสาไฟหน้าบ้าน
      if (q) { taken.add(q[0] + ',' + q[1]); out.push(q); }
    });
    lampCache = out;
    return out;
  }

  M.lampTiles = () => lampTiles(); // ใช้ในชุดทดสอบ

  function render(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    FC.W.drawSeaScreen(ctx, W, H);

    const z = cam.z;
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cam.x * z), dpr * (H / 2 - cam.y * z));
    const v0 = M.screenToWorld(0, 0), v1 = M.screenToWorld(W, H);
    const view = [v0[0], v0[1], v1[0], v1[1]];
    FC.W.drawSeaWorld(ctx, t, view);
    FC.W.drawGround(ctx, view, z * dpr);
    FC.W.drawPondLive(ctx, t);
    FC.W.drawRoads(ctx);
    if (FC.ROADWORK) FC.ROADWORK.ground(ctx, t); // (0.33) ช่องที่กำลังลาดยาง
    R.drawZones(ctx, view, { strong: !!FC.UI.zoning && FC.UI.zoning !== 'unroad', preview: zonePreview() });

    const S = G.S;
    const infos = new Map();
    const sel = FC.UI.selected();
    const vis = (x, y, m) => x > view[0] - m && x < view[2] + m && y > view[1] - m && y < view[3] + m * 1.6;
    S.objects.forEach((o) => {
      if (o.type !== 'field' && o.type !== 'plot') return;
      const info = o.type === 'plot' ? R.plotInfo(o) : G.fieldInfo(o);
      infos.set(o, info);
      const c = R.iso(o.x + 0.5, o.y + 0.5);
      if (!vis(c[0], c[1], 80)) return;
      R.drawFieldSoil(ctx, o, info, sel === o);
    });
    if (sel && sel.type !== 'field' && sel.type !== 'plot' && sel.x !== undefined && !sel.c) {
      R.drawTileHL(ctx, sel.x, sel.y, G.size(sel.type), 'rgba(255,255,255,.25)', 'rgba(255,255,255,.9)');
    }

    const placing = FC.UI.placing, moving = FC.UI.moving;
    if (placing && hover) {
      const ok = G.canPlace(placing, hover[0], hover[1]) && !hiddenSpot(placing, hover[0], hover[1]);
      R.drawTileHL(ctx, hover[0], hover[1], G.size(placing), ok ? 'rgba(255,255,255,.35)' : 'rgba(255,80,80,.38)', ok ? '#ffffff' : '#ff5a4a');
    }
    // ย้ายของ (0.14): กรอบที่เดิม (เส้นประ) + กรอบที่ใหม่
    const moveOk = moving && hover ? G.canMove(moving, hover[0], hover[1]) && !hiddenSpot(moving.type, hover[0], hover[1]) : false;
    if (moving) {
      R.drawTileHL(ctx, moving.x, moving.y, G.size(moving.type), 'rgba(255,216,74,.22)', '#ffd84a');
      if (hover && (hover[0] !== moving.x || hover[1] !== moving.y)) R.drawTileHL(ctx, hover[0], hover[1], G.size(moving.type), moveOk ? 'rgba(255,255,255,.35)' : 'rgba(255,80,80,.38)', moveOk ? '#ffffff' : '#ff5a4a');
    }
    // วงระยะดูแลของอาคารบริการ (ตอนกำลังวาง/ย้าย และตอนแตะดู) วาดบนพื้นก่อนตัวอาคาร
    const ringOf = placing && hover && D.services[placing] ? { type: placing, x: hover[0], y: hover[1], bad: !G.canPlace(placing, hover[0], hover[1]) }
      : moving && hover && D.services[moving.type] ? { type: moving.type, x: hover[0], y: hover[1], bad: !moveOk }
      : sel && D.services[sel.type] && sel.x !== undefined ? { type: sel.type, x: sel.x, y: sel.y, bad: false } : null;
    if (ringOf) R.coverRing(ctx, ringOf.type, ringOf.x, ringOf.y, t, ringOf.bad);
    if (R.drawDisasterGround) R.drawDisasterGround(ctx, t, view); // (0.28) น้ำท่วม ดินแห้งแตก

    const alert = G.readyOrders() > 0;
    const list = [];
    S.objects.forEach((o) => {
      const n = G.size(o.type);
      const c = R.iso(o.x + n / 2, o.y + n / 2);
      if (!vis(c[0], c[1], 90 * n)) return;
      const d = depth(o);
      list.push({ d, o });
      if (o.type === 'field') { list.push({ d: d - 2, fb: o }); list.push({ d: d + 3, ff: o }); }
      if (o.type === 'plot') { list.push({ d: d - 2, pb: o }); list.push({ d: d + 3, pf: o }); }
    });
    const villagers = FC.T.list();
    villagers.forEach((v) => list.push({ d: vDepth(v), v }));
    const cars = FC.T.cars ? FC.T.cars() : [];
    cars.forEach((car) => list.push({ d: (car.gx + car.gy - 1) * 10 + 7, car }));
    // (0.25) เรือประมง / เรือสินค้า (วาดสด เรียงลึกตื้นพร้อมของอื่น)
    if (FC.SEA) FC.SEA.items(t).forEach((b) => { const c = R.iso(b.gx, b.gy); if (vis(c[0], c[1], 160)) list.push(b); });
    if (FC.ROADWORK) FC.ROADWORK.items(t).forEach((b) => list.push(b)); // (0.33) รถบดถนน คนงานลาดยาง
    if (FC.MEGA) FC.MEGA.items(t).forEach((b) => { const c = R.iso(b.gx, b.gy); if (vis(c[0], c[1], 260)) list.push(b); }); // (0.36) โครงการใหญ่
    if (FC.PLANES) FC.PLANES.items().forEach((b) => { const c = R.iso(b.gx, b.gy); if (vis(c[0], c[1], 420)) list.push(b); }); // (0.27) เครื่องบินที่สนามบิน
    // (0.16) เสาไฟถนนหน้าบ้านที่มีไฟฟ้า
    const lamps = lampTiles();
    const lampOn = G.darkness() > 0.3;
    lamps.forEach((q) => { const c = R.iso(q[0] + 0.5, q[1] + 0.5); if (vis(c[0], c[1], 60)) list.push({ d: (q[0] + q[1]) * 10 + 2, lamp: q }); });
    // (0.35) ไฟกิ่งของการไฟฟ้า (บนถนนลาดยาง)
    if (S.lamps && S.lamps.tiles.length) {
      const lit = new Set(G.litLamps().map(([x, y]) => x + ',' + y));
      S.lamps.tiles.forEach((q) => { const c = R.iso(q[0] + 0.5, q[1] + 0.5); if (vis(c[0], c[1], 80)) list.push({ d: (q[0] + q[1]) * 10 + 1.5, slamp: q, lit: lit.has(q[0] + ',' + q[1]) }); });
    }
    list.sort((a, b) => a.d - b.d);
    drawn = new Map();
    list.forEach((it) => {
      R.snowy = !!(it.o && G.nearSnow(it.o.x, it.o.y)); // (0.37) ของบนเกาะหิมะใช้ภาพแบบมีหิมะ
      if (it.v) { R.drawVillager(ctx, it.v, t); return; }
      if (it.car) { R.drawTruck(ctx, it.car, t); return; }
      if (it.sea) { it.sea(ctx); return; }
      if (it.lamp) { R.drawLamp(ctx, it.lamp[0], it.lamp[1], t, lampOn); return; }
      if (it.slamp) { R.drawStreetLamp(ctx, it.slamp[0], it.slamp[1], t, it.lit && lampOn); return; }
      if (it.fb) { FC.W.drawFence(ctx, it.fb, false); return; }
      if (it.ff) { FC.W.drawFence(ctx, it.ff, true); return; }
      if (it.pb) { R.drawDike(ctx, it.pb, false); return; }
      if (it.pf) { R.drawDike(ctx, it.pf, true); return; }
      const o = it.o;
      if (R.bounds(o)) {
        // วัตถุสูง: จดภาพที่วาดไว้ ใช้ตอนแตะ (แตะที่โปร่งใสจะทะลุไปถึงของข้างหลัง)
        R.rec = [];
        R.drawObject(ctx, o, t, { alert });
        drawn.set(o, R.rec);
        R.rec = null;
        return;
      }
      if (o.type === 'plot') {
        let pp = 0;
        if (pops.has(o.id)) {
          pp = (t - pops.get(o.id)) / 0.35;
          if (pp >= 1) { pops.delete(o.id); pp = 0; }
        }
        R.drawPlotFront(ctx, o, t, pp);
      } else if (o.type === 'field') {
        let pp = 0;
        if (pops.has(o.id)) {
          pp = (t - pops.get(o.id)) / 0.35;
          if (pp >= 1) { pops.delete(o.id); pp = 0; }
        }
        R.drawCrops(ctx, o, infos.get(o), t, pp);
      } else {
        R.drawObject(ctx, o, t, { alert });
      }
    });

    R.snowy = false;
    if (placing && hover && G.canPlace(placing, hover[0], hover[1]) && !hiddenSpot(placing, hover[0], hover[1])) {
      ctx.globalAlpha = 0.7;
      R.snowy = G.nearSnow(hover[0], hover[1]);
      const ghost = { id: 0, x: hover[0], y: hover[1], v: 1, type: placing };
      if (placing === 'field' || placing === 'plot') R.drawFieldSoil(ctx, ghost, { state: 'empty' }, false);
      else if (placing === 'road') R.fillPoly(ctx, R.dia(hover[0], hover[1], 1, 1, 0.12), '#c56d3b');
      else R.drawObject(ctx, ghost, t);
      ctx.globalAlpha = 1;
    }
    if (moving && hover && moveOk) {
      ctx.globalAlpha = 0.7;
      R.snowy = G.nearSnow(hover[0], hover[1]);
      const ghost = Object.assign({}, moving, { id: 0, x: hover[0], y: hover[1] });
      if (moving.type === 'field') R.drawFieldSoil(ctx, ghost, { state: 'empty' }, false);
      else R.drawObject(ctx, ghost, t);
      ctx.globalAlpha = 1;
    }

    R.snowy = false;
    if (ringOf && !ringOf.bad) R.coverMarks(ctx, ringOf.type, ringOf.x, ringOf.y, t);
    // รถดับเพลิงฉีดน้ำใส่บ้านที่ไฟไหม้ (วาดทับทุกอย่าง)
    cars.forEach((car) => { if (car.state === 'spray') { const h = G.byId(car.h); if (h && h.fire) R.drawSpray(ctx, car, h, t); } });
    // (0.16) กลางคืน: ฟ้ามืดลง แล้วเปิดไฟบ้าน ไฟถนน ไฟโรงไฟฟ้า (ลูกโป่งคำพูด/ป้ายไฟไหม้วาดทีหลังจึงยังสว่าง)
    FC.W.drawSnowfall(ctx, t, view); // (0.37) หิมะตกบนเกาะหิมะ
    if (R.drawWeather) R.drawWeather(ctx, t, view); // (0.28) ฝน พายุ ฝุ่น แดดแรง ตั๊กแตน
    if (R.drawNight) R.drawNight(ctx, t, view, lamps);
    G.burning().forEach((h) => R.drawFireAlert(ctx, h, t));
    if (R.drawDamageMarks) R.drawDamageMarks(ctx, t, view); // (0.28) ป้ายซ่อม

    // หัวใจลอยเหนือบ้านเมื่อชาวเมืองมีความสุข
    if (t > nextHeart) {
      nextHeart = t + 1.6 + Math.random() * 1.6;
      if (G.mood() === 'happy') {
        const hs = S.objects.filter((o) => o.type === 'house' && !o.b && !o.abandoned);
        if (hs.length) {
          const h = hs[Math.floor(Math.random() * hs.length)];
          const c = R.iso(h.x + 0.5, h.y + 0.5);
          hearts.push({ x: c[0] + (Math.random() - 0.5) * 20, y: c[1] - 50, t0: t });
        }
      }
    }
    for (let i = hearts.length - 1; i >= 0; i--) {
      const h = hearts[i], e = (t - h.t0) / 2;
      if (e >= 1) { hearts.splice(i, 1); continue; }
      ctx.globalAlpha = e < 0.2 ? e * 5 : 1 - (e - 0.2) / 0.8;
      R.heart(ctx, h.x + Math.sin(e * 8) * 3, h.y - e * 30, 5 + e * 2, '#ff6f91');
      ctx.globalAlpha = 1;
    }

    FC.W.drawGulls(ctx, t);
    drawFx();

    // ลูกโป่งคำพูด (พิกัดจอ)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const placed = [];
    villagers.slice().sort((a, b) => (b.bubble ? b.bubble.t0 : 0) - (a.bubble ? a.bubble.t0 : 0)).forEach((v) => {
      const b = v.bubble;
      if (!b) return;
      const e = (t - b.t0) / b.dur;
      if (e >= 1) { v.bubble = null; return; }
      const [wx, wy] = R.iso(v.gx, v.gy);
      const [sx, sy] = M.worldToScreen(wx, wy - (v.sign ? 50 : 34) * (v.kid ? 0.8 : 1));
      if (sx < -10 || sx > W + 10 || sy < -10 || sy > H + 60) return;
      // กันลูกโป่งซ้อนกัน: อันใหม่กว่าได้แสดงก่อน
      const L = R.speechLayout(ctx, sx, sy, b.s, W);
      if (placed.some((q) => L.x < q.x + q.w + 4 && q.x < L.x + L.w + 4 && L.y < q.y + q.h + 4 && q.y < L.y + L.h + 4)) return;
      placed.push(L);
      const a = e < 0.1 ? e * 10 : e > 0.85 ? (1 - e) / 0.15 : 1;
      R.drawSpeech(ctx, L, sx, sy, a, b.warn);
    });

    // ป๊อบอัพของที่เก็บได้ (อยู่บนสุด แตะแล้วเก็บทันที)
    drawCollect(ctx);

    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fctx.clearRect(0, 0, W, H);
    drawScreenFx();
  }

  // ---------------- ป๊อบอัพของที่เก็บได้ (แบบ Hay Day) ----------------
  //   แปลงที่สุกแล้ว / เงินขายของที่ตลาด / ภาษีที่ศาลาว่าการ → ลูกโป่งไอคอนเด้ง ๆ แตะแล้วเก็บเลย
  const cbSeen = new Map();
  let cbList = [];
  function collectables() {
    const out = [];
    G.readyGroups().forEach((g) => {
      // วางเหนือแปลงที่อยู่กลางกลุ่ม
      const mx = g.fields.reduce((a, f) => a + f.x, 0) / g.fields.length, my = g.fields.reduce((a, f) => a + f.y, 0) / g.fields.length;
      const f = g.fields.slice().sort((a, b) => Math.hypot(a.x - mx, a.y - my) - Math.hypot(b.x - mx, b.y - my))[0];
      const [wx, wy] = R.iso(f.x + 0.5, f.y + 0.5);
      out.push({ key: 'f' + g.key + g.crop, kind: 'crop', g, icon: g.crop, n: g.fields.length, wx, wy: wy - 44 });
    });
    const T = G.S.town;
    const m = T.till > 0 && G.S.objects.find((o) => o.type === 'market');
    if (m) { const [wx, wy] = R.iso(m.x + 1.7, m.y + 0.7); out.push({ key: 'till', kind: 'till', icon: 'coin', label: '+' + T.till, wx, wy: wy - 84 }); }
    const h = T.taxDue > 0 && G.S.objects.find((o) => o.type === 'hall');
    if (h) { const [wx, wy] = R.iso(h.x + 1.55, h.y + 1.25); out.push({ key: 'tax', kind: 'tax', icon: 'coin', label: '+' + T.taxDue, wx, wy: wy - 104 }); }
    return out;
  }
  function drawCollect(ctx) {
    const list = collectables();
    const keep = new Set();
    cbList = [];
    const k = Math.max(0.78, Math.min(1.12, 0.62 + cam.z * 0.4));
    list.forEach((b, i) => {
      keep.add(b.key);
      if (!cbSeen.has(b.key)) cbSeen.set(b.key, t);
      const age = t - cbSeen.get(b.key);
      const p = Math.min(1, age / 0.4);
      const s = p < 1 ? 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2) : 1; // เด้งตอนโผล่
      const [sx, sy0] = M.worldToScreen(b.wx, b.wy);
      const sy = sy0 + Math.sin(t * 2.4 + i * 1.7) * 3;
      const r = 21 * k * s;
      if (sx < -40 || sx > W + 40 || sy < -40 || sy > H + 60 || r < 1) return;
      ctx.save();
      // เงา + หาง
      ctx.fillStyle = 'rgba(60,40,10,.22)';
      ctx.beginPath(); ctx.ellipse(sx + 2, sy + 3, r, r, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(sx - 7 * k, sy + r * 0.78); ctx.lineTo(sx + 7 * k, sy + r * 0.78); ctx.lineTo(sx, sy + r + 9 * k * s); ctx.closePath();
      ctx.fillStyle = '#ffffff'; ctx.fill();
      const gr = ctx.createLinearGradient(0, sy - r, 0, sy + r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#eef3e6');
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fillStyle = gr; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = b.kind === 'crop' ? '#7cc443' : '#f2b72e'; ctx.stroke();
      // ไอคอน
      const is = r * 1.45;
      ctx.save(); ctx.translate(sx - is / 2, sy - is / 2 - 1); R.drawIcon(ctx, b.icon, is); ctx.restore();
      // ป้ายจำนวน
      const tag = b.label || (b.n > 1 ? '×' + b.n : '');
      if (tag) {
        ctx.font = '700 ' + Math.round(11 * k) + 'px Mitr, sans-serif';
        const tw = ctx.measureText(tag).width + 10 * k, th = 15 * k;
        const bx = sx + r * 0.35, by = sy + r * 0.38;
        R.rrect ? R.rrect(ctx, bx - tw / 2, by - th / 2, tw, th, th / 2) : ctx.rect(bx - tw / 2, by - th / 2, tw, th);
        ctx.fillStyle = b.kind === 'crop' ? '#4fae2a' : '#e8962c'; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle';
        R.ctext(ctx, tag, bx, by + 0.5);
      }
      ctx.restore();
      cbList.push({ b, x: sx, y: sy, r: r + 10 });
    });
    for (const key of [...cbSeen.keys()]) if (!keep.has(key)) cbSeen.delete(key);
  }
  function bubbleAt(x, y) {
    let best = null, bd = Infinity;
    cbList.forEach((q) => { const d = Math.hypot(q.x - x, q.y - y); if (d <= q.r && d < bd) { best = q; bd = d; } });
    return best;
  }
  function collect(q) {
    const b = q.b;
    cbSeen.delete(b.key);
    if (b.kind === 'crop') {
      const st = { warned: false };
      b.g.fields.forEach((f, i) => setTimeout(() => { if (G.fieldInfo(f).state === 'ready') doHarvest(f, st); }, i * 70));
      return;
    }
    const n = b.kind === 'till' ? G.collectTill() : G.collectTax();
    if (!n) return;
    A.coin();
    M.floatText(q.x, q.y - 26, '+' + n, '#ffd84a');
    const c = Math.min(8, 2 + Math.floor(n / 25));
    for (let i = 0; i < c; i++) M.fly('coin', q.x + (Math.random() - 0.5) * 26, q.y + (Math.random() - 0.5) * 16, 'coins', i * 0.06);
  }
  M.collectables = () => cbList.map((q) => ({ kind: q.b.kind, x: q.x, y: q.y, n: q.b.n || 0, label: q.b.label || '' }));

  // ---------------- วาดผังเมือง ----------------
  // ช่องทั้งหมดในสี่เหลี่ยมจาก a ถึง b (จำกัดไม่เกิน 20×20 ช่องต่อครั้ง)
  function zoneRect(a, b) {
    const x0 = Math.min(a[0], b[0]), x1 = Math.min(Math.max(a[0], b[0]), x0 + 19);
    const y0 = Math.min(a[1], b[1]), y1 = Math.min(Math.max(a[1], b[1]), y0 + 19);
    const out = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([x, y]);
    return out;
  }
  function zonePreview() {
    if (!drag || drag.mode !== 'zone' || !FC.UI.zoning) return null;
    const k = FC.UI.zoning, cells = zoneRect(drag.a, drag.b);
    const x0 = Math.min(...cells.map((c) => c[0])), x1 = Math.max(...cells.map((c) => c[0]));
    const y0 = Math.min(...cells.map((c) => c[1])), y1 = Math.max(...cells.map((c) => c[1]));
    return { kind: k, rect: [x0, y0, x1, y1], cells: cells.map(([x, y]) => [x, y, k === 'unroad' ? G.isPath(x, y) : G.canZone(k, x, y)]) };
  }

  // ---------------- การแตะ ----------------
  let drawn = new Map(); // วัตถุสูง → ภาพที่วาดในเฟรมล่าสุด
  // แตะโดนวัตถุสูงไหม: ต้องอยู่ในกรอบ และโดนส่วนที่ทึบจริงของภาพ (หรือแตะที่ฐานของมันเอง)
  function hitTall(o, b, wx, wy, tx, ty) {
    if (wx < b[0] || wx > b[2] || wy < b[1] || wy > b[3]) return false;
    const n = G.size(o.type);
    if (tx >= o.x && tx < o.x + n && ty >= o.y && ty < o.y + n) return true;
    const rec = drawn.get(o);
    if (!rec || !rec.length) return true;
    let unknown = false;
    for (const r of rec) {
      const s = R.solidAt(r, wx, wy);
      if (s === true) return true;
      if (s === null) unknown = true;
    }
    return unknown;
  }
  M.hitTall = hitTall;
  M.pickAt = (sx, sy) => pick(sx, sy); // ใช้ทดสอบ
  // ช่องนี้ถูกอาคารสูงข้างหน้าบังจนแทบมองไม่เห็นไหม (ใช้กันวางแปลงผักไว้หลังอาคาร)
  //   สุ่มดู 5×5 จุดในช่อง ถ้าโดนบังตั้งแต่ 80% ขึ้นไปถือว่ามองไม่เห็น
  M.occluded = function (x, y) {
    const d0 = (x + y) * 10 + 5;
    const front = [];
    for (const [o, rec] of drawn) if (depth(o) > d0) front.push(rec);
    if (!front.length) return false;
    let covered = 0;
    for (let i = 0; i < 25; i++) {
      const [wx, wy] = R.iso(x + 0.1 + 0.2 * (i % 5), y + 0.1 + 0.2 * Math.floor(i / 5));
      if (front.some((rec) => rec.some((r) => R.solidAt(r, wx, wy) === true))) covered++;
      if (covered + (24 - i) < 20) return false; // ที่เหลือโดนบังหมดก็ไม่ถึง 80% แล้ว
    }
    return covered >= 20;
  };
  const hiddenSpot = (id, x, y) => (id === 'field' || id === 'plot') && M.occluded(x, y);
  M.hiddenSpot = hiddenSpot;
  function pick(sx, sy) {
    const [wx, wy] = M.screenToWorld(sx, sy);
    const [tx, ty] = worldToTile(wx, wy);
    const vl = FC.T.list().sort((a, b) => vDepth(b) - vDepth(a));
    for (const v of vl) {
      const b = R.villagerBounds(v);
      if (wx >= b[0] && wx <= b[2] && wy >= b[1] && wy <= b[3]) return { villager: v };
    }
    const sorted = G.S.objects.slice().sort((a, b) => depth(b) - depth(a));
    for (const o of sorted) {
      const b = R.bounds(o);
      if (b) {
        if (hitTall(o, b, wx, wy, tx, ty)) {
          // แปลงผักที่ถูกอาคารบังจนมองไม่เห็น (วางไว้ก่อนเวอร์ชันนี้) แตะทะลุอาคารไปถึงแปลงได้
          const g = G.objAt(tx, ty);
          if (g && g !== o && (g.type === 'field' || g.type === 'plot') && M.occluded(g.x, g.y)) return g;
          return o;
        }
      } else {
        const n = G.size(o.type);
        if (tx >= o.x && tx < o.x + n && ty >= o.y && ty < o.y + n) return o;
      }
    }
    return null;
  }

  function doHarvest(f, dragState) {
    const r = G.harvest(f);
    if (r.ok) {
      const c = R.iso(f.x + 0.5, f.y + 0.5);
      const [sx, sy] = M.worldToScreen(c[0], c[1] - 10);
      A.pop();
      M.poof(f, ['#f7cb4d', '#8fd14f', '#ffffff']);
      M.floatText(sx, sy - 10, '+' + r.qty, '#ffffff');
      M.fly(r.crop, sx - 8, sy, 'barn', 0);
      M.fly(r.crop, sx + 8, sy, 'barn', 0.08);
      if (r.xp) M.fly('xp', sx, sy, 'xp', 0.16); // (0.19) เก็บเกี่ยวไม่ได้ XP แล้ว
    } else if (r.msg && dragState && !dragState.warned) {
      dragState.warned = true;
      A.err();
      FC.UI.toast(r.msg, 'warn');
    }
  }
  function doPlant(f, crop, allowBuy) {
    const r = G.plant(f, crop, allowBuy);
    if (r.ok) {
      M.pop(f);
      M.poof(f);
      A.plant();
      if (r.paid) {
        const c = R.iso(f.x + 0.5, f.y + 0.5);
        const [sx, sy] = M.worldToScreen(c[0], c[1]);
        M.floatText(sx, sy - 20, '-' + r.paid, '#ffd84a');
      }
    }
    return r;
  }
  M.doPlant = doPlant;

  function handleTap(o) {
    const UI = FC.UI;
    if (!o) { UI.closeBubble(); return; }
    A.click();
    if (o.villager) { UI.openVillagerTip(o.villager); return; }
    if (o.type === 'field') {
      const st = G.fieldInfo(o).state;
      if (st === 'empty') UI.openSeeds(o);
      else if (st === 'growing') UI.openGrowTip(o);
    } else if (o.type === 'barn') { UI.closeBubble(); UI.openBarn(); }
    else if (o.type === 'board') { UI.closeBubble(); UI.openOrders(); }
    else if (o.type === 'hall') { UI.closeBubble(); UI.openHall(); }
    else if (o.type === 'market') { UI.closeBubble(); UI.openMarket(); }
    else if (o.type === 'house') {
      // บ้านไฟไหม้: แตะแล้วชาวบ้านช่วยกันสาดน้ำดับไฟทันที
      if (o.fire && G.douse(o)) { FC.A.pop(); UI.toast('ชาวบ้านช่วยกันเอาน้ำมาสาด ไฟกำลังจะดับแล้ว!'); }
      UI.openHouseTip(o);
    }
    else if (o.type === 'lot') UI.openLotTip(o);
    else if (o.type === 'plot') UI.openPlotTip(o);
    else if (o.type === 'pen') UI.openPenTip(o);
    else if (o.type === 'condo') UI.openCondoTip(o);
    else if (o.type === 'office') UI.openOfficeTip(o); // (0.26)
    else if (o.type === 'priceboard') { UI.closeBubble(); UI.openMarket('prices'); }
    else if (o.type === 'coop') UI.openCoopTip(o);
    else if (o.type === 'mill') UI.openMillTip(o);
    else if (o.type === 'textile') UI.openTextileTip(o);
    else if (o.type === 'fishery') UI.openFisheryTip(o); // (0.25)
    else if (o.type === 'port') { UI.closeBubble(); UI.openPort(); }
    else if (D.services[o.type]) UI.openServiceTip(o);
    else UI.openObjTip(o);
  }

  const ptrs = new Map();
  let drag = null;
  M.startPlantDrag = function (crop) { drag = { mode: 'plant', crop }; };

  cv.addEventListener('pointerdown', (e) => {
    A.unlock();
    ptrs.set(e.pointerId, { x: px(e), y: py(e) });
    try { cv.setPointerCapture(e.pointerId); } catch (_) { /* */ }
    if (ptrs.size === 2) {
      // สองนิ้ว: ซูม + เลื่อนจอพร้อมกัน (จุดโลกใต้กึ่งกลางนิ้วตามนิ้วไป)
      const [a, b] = [...ptrs.values()];
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      drag = { mode: 'pinch', d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), z0: cam.z, w0: M.screenToWorld(mx, my) };
      FC.UI.closeBubble();
      return;
    }
    if (ptrs.size > 2) return;
    if (FC.V && FC.V.on) { // (0.24) ดูเมืองเพื่อน: เลื่อนจอได้ แตะได้แค่ชาวเมือง
      const o = pick(px(e), py(e));
      drag = { mode: 'pan', sx: px(e), sy: py(e), cx: cam.x, cy: cam.y, moved: false, visit: true, target: o && o.villager ? o : null };
      return;
    }
    hover = tileAt(px(e), py(e));
    if (FC.UI.zoning && !FC.UI.zonePan) {
      const tt = tileAt(px(e), py(e));
      drag = { mode: 'zone', a: tt, b: tt };
      return;
    }
    if (FC.UI.zoning) {
      drag = { mode: 'pan', sx: px(e), sy: py(e), cx: cam.x, cy: cam.y, moved: false, zonePan: true };
      return;
    }
    if (FC.UI.placing || FC.UI.moving) {
      drag = { mode: 'pan', sx: px(e), sy: py(e), cx: cam.x, cy: cam.y, moved: false, place: true };
      return;
    }
    const cb = bubbleAt(px(e), py(e));
    if (cb) {
      drag = { mode: 'pan', sx: px(e), sy: py(e), cx: cam.x, cy: cam.y, moved: false, bubble: cb };
      return;
    }
    const o = pick(px(e), py(e));
    if (o && !o.villager && o.type === 'field' && G.fieldInfo(o).state === 'ready') {
      FC.UI.closeBubble();
      drag = { mode: 'harvest', warned: false };
      doHarvest(o, drag);
      return;
    }
    drag = { mode: 'pan', sx: px(e), sy: py(e), cx: cam.x, cy: cam.y, moved: false, target: o, tile: tileAt(px(e), py(e)) };
    // กดค้าง (0.14): ของรัฐ = เริ่มย้าย · ของประชาชน = เปิดหน้าเวนคืน
    if (o && !o.villager && (G.movable(o) || G.privateOwned(o))) {
      const d = drag;
      d.lp = setTimeout(() => {
        if (drag !== d || d.moved || ptrs.size !== 1) return;
        d.lpDone = true;
        A.pop();
        try { if (navigator.vibrate) navigator.vibrate(25); } catch (_) { /* */ }
        if (G.movable(o)) FC.UI.startMoving(o);
        else { FC.UI.closeBubble(); FC.UI.openExpro(o); }
      }, 550);
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: px(e), y: py(e) });
    if (e.pointerType === 'mouse' || FC.UI.placing || FC.UI.moving) hover = tileAt(px(e), py(e));
    if (!drag) return;
    if (drag.mode === 'pinch') {
      if (ptrs.size >= 2) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        cam.z = Math.max(M.ZMIN, Math.min(2.2, (drag.z0 * d) / drag.d0));
        cam.x = drag.w0[0] - (mx - W / 2) / cam.z;
        cam.y = drag.w0[1] - (my - H / 2) / cam.z;
        clampCam();
      }
      return;
    }
    if (drag.mode === 'zone') {
      const tt = tileAt(px(e), py(e));
      if (tt[0] !== drag.b[0] || tt[1] !== drag.b[1]) drag.b = tt;
      return;
    }
    if (drag.mode === 'pan') {
      const dx = px(e) - drag.sx, dy = py(e) - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) > 7) { drag.moved = true; clearTimeout(drag.lp); FC.UI.closeBubble(); }
      if (drag.moved) {
        cam.x = drag.cx - dx / cam.z;
        cam.y = drag.cy - dy / cam.z;
        clampCam();
      }
      return;
    }
    const [tx, ty] = tileAt(px(e), py(e));
    const o = G.objAt(tx, ty);
    if (!o || o.type !== 'field') return;
    if (drag.mode === 'harvest' && G.fieldInfo(o).state === 'ready') doHarvest(o, drag);
    if (drag.mode === 'plant' && !o.crop) doPlant(o, drag.crop, false);
  });

  function endPtr(e) {
    const had = ptrs.delete(e.pointerId);
    if (!drag) return;
    clearTimeout(drag.lp);
    if (drag.lpDone) { drag = null; return; } // กดค้างไปแล้ว ไม่นับเป็นการแตะ
    if (drag.mode === 'pinch') { if (ptrs.size === 0) drag = null; return; }
    if (drag.mode === 'zone') {
      if (had && e.type === 'pointerup') FC.UI.applyZone(zoneRect(drag.a, drag.b));
      drag = null;
      return;
    }
    if (drag.mode === 'pan' && !drag.moved && had && e.type === 'pointerup') {
      if (drag.visit) handleTap(drag.target);
      else if (drag.zonePan) { /* โหมดเลื่อนจอระหว่างวาดโซน */ }
      else if (drag.place) { if (FC.UI.moving) FC.UI.tryMoveTo(tileAt(px(e), py(e))); else FC.UI.tryPlaceAt(tileAt(px(e), py(e))); }
      else if (drag.bubble) { FC.UI.closeBubble(); collect(drag.bubble); }
      else if (!drag.target && drag.tile && G.zoneAt(drag.tile[0], drag.tile[1])) { A.click(); FC.UI.openZoneTip(drag.tile[0], drag.tile[1], G.zoneAt(drag.tile[0], drag.tile[1])); }
      else handleTap(drag.target);
    }
    if (drag.mode === 'plant') FC.UI.closeBubble();
    drag = null;
  }
  window.addEventListener('pointerup', endPtr);
  window.addEventListener('pointercancel', endPtr);

  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    FC.UI.closeBubble();
    zoomAt(px(e), py(e), Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('resize', () => { resize(); clampCam(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) G.save(); });
  window.addEventListener('pagehide', () => G.save());
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') FC.UI.escape(); });

  // ---------------- ลูปหลัก ----------------
  function frame(ms) {
    const dt = Math.min(0.1, (ms - lastMs) / 1000 || 0);
    lastMs = ms;
    t = ms / 1000;
    M.t = t;
    if (camTarget) {
      if (drag) camTarget = null;
      else {
        cam.x += (camTarget[0] - cam.x) * Math.min(1, dt * 4);
        cam.y += (camTarget[1] - cam.y) * Math.min(1, dt * 4);
        clampCam();
        if (Math.hypot(camTarget[0] - cam.x, camTarget[1] - cam.y) < 2) camTarget = null;
      }
    }
    if (!(FC.V && FC.V.on)) { // (0.24) ดูเมืองเพื่อน: เวลาในเมืองหยุด (ชาวเมืองยังเดิน)
      G.tick();
      if (!document.hidden && !FC.UI.paused()) G.tickTown(Math.min(dt, 0.25));
    }
    FC.T.update(Math.min(dt, 0.1), t);
    render(dt);
    FC.UI.tick(t);
    requestAnimationFrame(frame);
  }

  let lastNoBuyToast = -99;
  function marketScreen() {
    const m = G.S.objects.find((o) => o.type === 'market');
    if (!m) return null;
    const c = R.iso(m.x + 1, m.y + 1);
    return M.worldToScreen(c[0], c[1] - 60);
  }
  G.on('buy', (d) => {
    FC.T.say(d.cid, 'ได้' + D.crops[d.item].name + 'แล้ว อิ่มจัง', 2.6);
    const p = marketScreen();
    if (p && d.coins > 0 && !FC.UI.panelOpen()) M.floatText(p[0] + (Math.random() - 0.5) * 30, p[1], '+' + d.coins, '#fff3c4');
    A.tone(1500, 0.06, 'sine', 0.035);
  });
  G.on('nobuy', (d) => {
    FC.T.say(d.cid, 'ตลาดไม่มีของขายเลย!', 3, true);
    if (t - lastNoBuyToast > 25) {
      lastNoBuyToast = t;
      FC.UI.toast('ตลาดของหมด! ชาวเมืองซื้ออาหารไม่ได้ แตะที่ตลาดเพื่อวางของขาย', 'warn');
    }
  });
  // ชาวนาเก็บเกี่ยวตอนจบวัน: ไอคอนผลผลิตลอยขึ้นจากแปลง แล้วบินไปตลาด
  G.on('farmharvest', (list) => {
    list.forEach((h, i) => {
      const o = G.byId(h.id);
      if (!o) return;
      M.poof(o, ['#f7cb4d', '#8fd14f', '#ffffff']);
      M.pop(o);
      if (!h.n || FC.UI.panelOpen()) return;
      const c = R.iso(o.x + 0.5, o.y + 0.5);
      const [sx, sy] = M.worldToScreen(c[0], c[1] - 16);
      if (sx < -40 || sy < -40 || sx > W + 40 || sy > H + 40) return;
      M.floatText(sx, sy - 6, '+' + h.n, '#ffffff', i * 0.05);
      M.fly(h.crop, sx, sy, 'market', 0.15 + i * 0.05);
    });
  });
  G.on('plotnew', (d) => {
    d.cells.forEach(([x, y]) => { M.poof({ x, y }, ['#ffffff', '#8fd14f', '#a8703f']); M.pop({ id: G.objAt(x, y) ? G.objAt(x, y).id : -1 }); });
  });
  G.on('farmgrant', (d) => {
    d.cells.forEach(([x, y]) => M.poof({ x, y }, ['#ffffff', '#8fd14f', '#a8703f']));
  });
  // (0.15) คอกสัตว์ใหม่ / นักลงทุนเริ่มสร้างคอนโด
  G.on('pennew', (d) => { M.poof(d.o, ['#ffffff', '#e2b47a', '#8fd14f']); M.pop(d.o); });
  G.on('condonew', (d) => { M.poof(d.o, ['#ffffff', '#bfe6ef', '#ffd84a']); });
  G.on('officenew', (d) => { M.poof(d.o, ['#ffffff', '#a8d6f3', '#ffd84a']); }); // (0.26) นักลงทุนเริ่มสร้างอาคารสำนักงาน
  G.on('built', (d) => {
    M.poof(d.o, ['#ffffff', '#ffd84a', '#ff9fb8']);
    M.pop(d.o);
    A.pop();
  });
  G.on('road', () => FC.W.invalidateRoads());
  G.on('reset', () => { FC.T.clear(); FC.W.invalidateRoads(); FC.W.buildGround(); fitCamera(); });

  M.start = function () {
    resize();
    const d = window.devicePixelRatio || 1;
    R.SS = Math.max(1.5, Math.min(2.5, d * 1.25));
    FC.W.GS_MAX = 2;
    FC.W.buildGround();
    fitCamera();
    requestAnimationFrame((ms) => { lastMs = ms; frame(ms); });
  };
  M.rebuildGround = () => { FC.W.invalidateRoads(); };
})();
