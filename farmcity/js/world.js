// =============================================================
//  Farm City - โลกของเกาะ
//  ทะเล ชายหาด หญ้า ถนน ลานหิน บ่อน้ำ ต้นไม้ พุ่มไม้ ก้อนหิน
//  รั้วรอบแปลง ท่าเรือ เรือ ประภาคาร นกนางนวล
// =============================================================
(function () {
  const D = FC.D, R = FC.R, TW = D.TW, TH = D.TH, IS = D.island;
  const { P, iso, poly, fillPoly, line, circle, ell, rrect, hash } = R;
  const W = (FC.W = {});
  const TAU = Math.PI * 2;
  const GRID = [TW / 2, TH / 2, -TW / 2, TH / 2, 0, 0]; // พิกัดช่อง → พิกัดโลก

  W.GS = 1.5; // ความละเอียดภาพพื้น (ตั้งใหม่ตอนเริ่มเกมตามจอ)

  // ---------------------------------------------------------
  //  เส้นขอบเกาะ / บ่อน้ำ (เส้นโค้งเรียบ)
  // ---------------------------------------------------------
  function coastGrid(off, n) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const th = (i / n) * TAU;
      const r = FC.G.islandR(th) + off;
      pts.push([IS.cx + Math.cos(th) * r, IS.cy + Math.sin(th) * r]);
    }
    return pts;
  }
  // (0.36) เกาะเล็ก: เส้นขอบแบบเดียวกับเกาะใหญ่ (ทุกเส้นที่ใช้ W.coast จะมีเกาะเล็กด้วย: ทราย หญ้า น้ำตื้น ฟองคลื่น)
  function isletGrid(off, n) {
    const pts = [], ISL = D.islet;
    for (let i = 0; i < n; i++) {
      const th = (i / n) * TAU;
      const r = FC.G.isletR(th) + off;
      pts.push([ISL.cx + Math.cos(th) * r, ISL.cy + Math.sin(th) * r]);
    }
    return pts;
  }
  // (0.37) เกาะหิมะ
  function snowGrid(off, n) {
    const pts = [], SN = D.snow;
    for (let i = 0; i < n; i++) {
      const th = (i / n) * TAU;
      const r = FC.G.snowR(th) + off;
      pts.push([SN.cx + Math.cos(th) * r, SN.cy + Math.sin(th) * r]);
    }
    return pts;
  }
  function pondGrid(off, n, pd) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const th = (i / n) * TAU;
      const r = FC.G.pondR(th, pd) + off;
      pts.push([pd.cx + Math.cos(th) * r, pd.cy + Math.sin(th) * r]);
    }
    return pts;
  }
  function smooth(target, pts) {
    const n = pts.length;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m = mid(pts[n - 1], pts[0]);
    target.moveTo(m[0], m[1]);
    for (let i = 0; i < n; i++) {
      const p = pts[i], mm = mid(p, pts[(i + 1) % n]);
      target.quadraticCurveTo(p[0], p[1], mm[0], mm[1]);
    }
    target.closePath();
  }
  const pathCache = new Map();
  function worldPath(key, gridPts, dy, more) {
    let p = pathCache.get(key);
    if (!p) {
      p = new Path2D();
      smooth(p, gridPts().map((g) => { const w = iso(g[0], g[1]); return [w[0], w[1] + (dy || 0)]; }));
      if (more) more().forEach((pts) => smooth(p, pts.map((g) => { const w = iso(g[0], g[1]); return [w[0], w[1] + (dy || 0)]; }))); // (0.37) หลายเกาะ
      pathCache.set(key, p);
    }
    return p;
  }
  W.coast = (off, dy) => worldPath('c' + off.toFixed(3) + '|' + (dy || 0), () => coastGrid(off, 220), dy, () => [isletGrid(off, 80), snowGrid(off, 160)]);
  W.snowCoast = (off, dy) => worldPath('s' + off.toFixed(3) + '|' + (dy || 0), () => snowGrid(off, 160), dy); // (0.37) เฉพาะเกาะหิมะ
  W.pond = (off, i) => {
    i = i || 0;
    const pd = D.layout.ponds[i];
    return worldPath('p' + i + '|' + off.toFixed(3), () => pondGrid(off, 60 + Math.round(pd.r * 14), pd), 0);
  };
  const gridPoint = (th, off) => {
    const r = FC.G.islandR(th) + off;
    return iso(IS.cx + Math.cos(th) * r, IS.cy + Math.sin(th) * r);
  };

  function blob(c, x, y, r, rgb, a) {
    c.save();
    c.translate(x, y);
    c.scale(1, 0.5);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.restore();
  }

  // ---------------------------------------------------------
  //  ภาพพื้นเกาะ: แบ่งเป็นแผ่นย่อย วาดเฉพาะส่วนที่มองเห็น ละเอียดตามระดับซูม
  //  (เกาะใหญ่ทำภาพเดียวไม่ได้ เพราะมือถือจำกัดขนาดภาพ)
  // ---------------------------------------------------------
  const CH = 256;                 // ขนาดแผ่น (พิกเซลโลก)
  let GD = null;                  // ข้อมูลพื้นที่แบ่งตามแผ่น
  const chunks = new Map();
  let frameNo = 0, firstFrames = 0;
  W.GS_MAX = 2;                   // ความละเอียดสูงสุดของพื้น (ตั้งตามจอตอนเริ่มเกม)

  W.buildGround = function () {
    const amp = IS.waves.reduce((a, w) => a + Math.abs(w[1]), 0);
    const rg = IS.r0 + amp + 1.7;
    const c0 = iso(IS.cx, IS.cy);
    const hw = (rg * Math.SQRT2 * TW) / 2 + 30, hh = (rg * Math.SQRT2 * TH) / 2 + 40;
    // (0.36–0.37) กรอบพื้นครอบทุกเกาะ (เกาะใหญ่ เกาะเล็ก เกาะหิมะ) · hw/hh/c0 ยังเป็นของเกาะใหญ่ (ใช้ไล่สี)
    let bx0 = c0[0] - hw, by0 = c0[1] - hh, bx1 = c0[0] + hw, by1 = c0[1] + hh;
    [[D.islet.cx, D.islet.cy, D.islet.r * 1.15 + 1.7], [D.snow.cx, D.snow.cy, D.snow.r * 1.16 + 1.7]].forEach(([cx, cy, r]) => {
      const p = iso(cx, cy), ex = (r * Math.SQRT2 * TW) / 2 + 30, ey = (r * Math.SQRT2 * TH) / 2 + 40;
      bx0 = Math.min(bx0, p[0] - ex); by0 = Math.min(by0, p[1] - ey); bx1 = Math.max(bx1, p[0] + ex); by1 = Math.max(by1, p[1] + ey);
    });
    const ox = bx0, oy = by0, bw = bx1 - bx0, bh = by1 - by0;
    const nx = Math.ceil(bw / CH), ny = Math.ceil(bh / CH);
    GD = { c0, hw, hh, ox, oy, bw, bh, nx, ny, cells: [] };
    for (let i = 0; i < nx * ny; i++) GD.cells.push({ has: false, dots: [], shells: [], blobs: [], tufts: [], tiles: [], ponds: [], snow: [], spark: [] });
    const put = (kind, x, y, r, item) => {
      const i0 = Math.max(0, Math.floor((x - r - ox) / CH)), i1 = Math.min(nx - 1, Math.floor((x + r - ox) / CH));
      const j0 = Math.max(0, Math.floor((y - r - oy) / CH)), j1 = Math.min(ny - 1, Math.floor((y + r - oy) / CH));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const cl = GD.cells[j * nx + i]; if (kind) cl[kind].push(item); cl.has = true; }
    };
    const sc = IS.r0 / 12.9; // เทียบกับเกาะขนาดเดิม
    for (let i = 0, n = Math.round(1800 * sc); i < n; i++) {
      const w = gridPoint(hash(i, 11) * TAU, 0.05 + hash(i, 12) * 1.1);
      put('dots', w[0], w[1], 3, [w[0], w[1], 0.9 + hash(i, 13) * 1.1, hash(i, 15) < 0.55]);
    }
    for (let i = 0, n = Math.round(22 * sc); i < n; i++) {
      const w = gridPoint(hash(i, 41) * TAU, 0.25 + hash(i, 42) * 0.7);
      put('shells', w[0], w[1], 8, [w[0], w[1], i]);
    }
    const rd = IS.r0 + 2;
    for (let i = 0, n = Math.round(760 * sc * sc); i < n; i++) {
      const a = hash(i, 21) * TAU, d = Math.sqrt(hash(i, 22)) * rd;
      const w = iso(IS.cx + Math.cos(a) * d, IS.cy + Math.sin(a) * d);
      const k = hash(i, 24), r = 16 + hash(i, 23) * 46;
      put('blobs', w[0], w[1], r, [w[0], w[1], r, k < 0.42 ? '182,236,96' : k < 0.82 ? '108,178,36' : '150,218,64', 0.16 + hash(i, 25) * 0.16]);
    }
    for (let i = 0, n = Math.round(7000 * sc * sc); i < n; i++) {
      const a = hash(i, 51) * TAU, d = Math.sqrt(hash(i, 52)) * rd;
      const w = iso(IS.cx + Math.cos(a) * d, IS.cy + Math.sin(a) * d);
      put('tufts', w[0], w[1], 6, [w[0], w[1], (hash(i, 53) - 0.5) * 2.4, 2.2 + hash(i, 54) * 3, hash(i, 55) < 0.55]);
    }
    for (let y = 0; y < D.MAP_H; y++) for (let x = 0; x < D.MAP_W; x++) {
      const e = FC.G.edge(x + 0.5, y + 0.5);
      if (e < -2.2) continue;
      const p = iso(x + 0.5, y + 0.5);
      put(FC.G.isLand(x, y) && !FC.G.isSnow(x, y) ? 'tiles' : null, p[0], p[1], 64, [x, y]); // (0.37) บนหิมะไม่มีหญ้า
    }
    D.layout.ponds.forEach((pd, i) => { const p = iso(pd.cx, pd.cy); put('ponds', p[0], p[1], (pd.r + 1.2) * 72, i); });
    // (0.37) เกาะหิมะ: กองหิมะสีฟ้าอ่อน/ขาว + ประกายระยิบ
    const SN = D.snow;
    for (let i = 0; i < 520; i++) {
      const a = hash(i, 61) * TAU, d = Math.sqrt(hash(i, 62)) * (SN.r + 0.5);
      const w = iso(SN.cx + Math.cos(a) * d, SN.cy + Math.sin(a) * d), k = hash(i, 64), r = 14 + hash(i, 63) * 40;
      put('snow', w[0], w[1], r, [w[0], w[1], r, k < 0.5 ? '196,216,236' : k < 0.8 ? '255,255,255' : '176,200,226', 0.18 + hash(i, 65) * 0.2]);
    }
    for (let i = 0; i < 2600; i++) {
      const a = hash(i, 71) * TAU, d = Math.sqrt(hash(i, 72)) * SN.r;
      const w = iso(SN.cx + Math.cos(a) * d, SN.cy + Math.sin(a) * d);
      put('spark', w[0], w[1], 4, [w[0], w[1], 0.6 + hash(i, 73) * 1.1, hash(i, 74) < 0.3]);
    }
    chunks.clear();
    firstFrames = 40;
    // ภาพรวมความละเอียดต่ำ (ใช้ตอนซูมออกไกล และรองพื้นระหว่างวาดแผ่นละเอียด)
    const S0 = Math.min(0.5, 1800 / bw);
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(bw * S0); cv.height = Math.ceil(bh * S0);
    const c = cv.getContext('2d');
    c.setTransform(S0, 0, 0, S0, -ox * S0, -oy * S0);
    paintGround(c, GD.cells, false);
    GD.ov = cv;
    W.ground = GD;
  };

  function uniq(cells, kind) {
    if (cells.length === 1) return cells[0][kind];
    const set = new Set();
    cells.forEach((cl) => cl[kind].forEach((it) => set.add(it)));
    return [...set];
  }
  function paintGround(c, cells, detail) {
    const c0 = GD.c0, hw = GD.hw;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // ชายหาด
    c.fillStyle = '#d9b373'; c.fill(W.coast(1.26));
    c.fillStyle = '#e6c487'; c.fill(W.coast(1.16));
    const sg = c.createRadialGradient(c0[0], c0[1] - 60, 80, c0[0], c0[1], hw);
    sg.addColorStop(0, '#fcecc0');
    sg.addColorStop(1, '#f2d89b');
    c.fillStyle = sg; c.fill(W.coast(1.03));
    if (detail) {
      const dark = new Path2D(), light = new Path2D();
      uniq(cells, 'dots').forEach(([x, y, rx, dk]) => { const p = dk ? dark : light; p.moveTo(x + rx, y); p.ellipse(x, y, rx, rx * 0.6, 0, 0, TAU); });
      c.fillStyle = 'rgba(204,163,96,.5)'; c.fill(dark);
      c.fillStyle = 'rgba(255,251,230,.75)'; c.fill(light);
      uniq(cells, 'shells').forEach(([x, y, i]) => shell(c, x, y, i));
    }
    // หญ้า
    c.fillStyle = '#7b5a32'; c.fill(W.coast(0, 11));
    c.fillStyle = '#9a7442'; c.fill(W.coast(0, 8));
    c.fillStyle = '#4c8c1c'; c.fill(W.coast(0, 4));
    const gg = c.createRadialGradient(c0[0] - 180, c0[1] - 110, 60, c0[0], c0[1], hw * 0.95);
    gg.addColorStop(0, '#a0e34a');
    gg.addColorStop(0.6, '#8fd63b');
    gg.addColorStop(1, '#7fc732');
    c.fillStyle = gg; c.fill(W.coast(0));
    c.save();
    c.clip(W.coast(0));
    uniq(cells, 'blobs').forEach(([x, y, r, rgb, a]) => blob(c, x, y, r, rgb, a));
    if (detail) {
      const dk = new Path2D(), lt = new Path2D();
      uniq(cells, 'tufts').forEach(([x, y, lean, len, d]) => { const p = d ? dk : lt; p.moveTo(x, y); p.lineTo(x + lean, y - len); });
      c.lineWidth = 1;
      c.strokeStyle = 'rgba(78,146,26,.45)'; c.stroke(dk);
      c.strokeStyle = 'rgba(200,246,128,.5)'; c.stroke(lt);
    }
    c.lineWidth = 44; c.strokeStyle = 'rgba(50,104,16,.15)'; c.stroke(W.coast(0));
    c.restore();
    paintSnow(c, cells, detail);
    uniq(cells, 'ponds').sort((a, b) => a - b).forEach((i) => drawPondStatic(c, i, detail));
    if (detail) drawGrassDetails(c, uniq(cells, 'tiles'));
  }

  // (0.37) เกาะหิมะ: ชายฝั่งหินกรวดเย็น ๆ · ขอบเกาะเป็นหินสีเทาฟ้า · พื้นหิมะขาวไล่เงาฟ้า · กองหิมะ · ประกายระยิบ
  function paintSnow(c, cells, detail) {
    const p0 = iso(D.snow.cx, D.snow.cy), rw = D.snow.r * Math.SQRT2 * TW * 0.5;
    c.fillStyle = '#93a8ba'; c.fill(W.snowCoast(1.26));
    c.fillStyle = '#afc1d0'; c.fill(W.snowCoast(1.16));
    const sg = c.createRadialGradient(p0[0], p0[1] - 60, 60, p0[0], p0[1], rw * 1.1);
    sg.addColorStop(0, '#e2ebf3'); sg.addColorStop(1, '#c9d7e3');
    c.fillStyle = sg; c.fill(W.snowCoast(1.03));
    if (detail) {
      const pb = new Path2D();
      for (let i = 0; i < 160; i++) {
        const th = hash(i, 91) * TAU, r = FC.G.snowR(th) + 0.25 + hash(i, 92) * 0.75;
        const w = iso(D.snow.cx + Math.cos(th) * r, D.snow.cy + Math.sin(th) * r), rr = 1.2 + hash(i, 93) * 2.2;
        pb.moveTo(w[0] + rr, w[1]); pb.ellipse(w[0], w[1], rr, rr * 0.6, 0, 0, TAU);
      }
      c.fillStyle = 'rgba(96,116,136,.55)'; c.fill(pb);
    }
    c.fillStyle = '#5f7184'; c.fill(W.snowCoast(0, 11));
    c.fillStyle = '#7a8da0'; c.fill(W.snowCoast(0, 8));
    c.fillStyle = '#c3d2e0'; c.fill(W.snowCoast(0, 4));
    const g = c.createRadialGradient(p0[0] - 160, p0[1] - 90, 40, p0[0], p0[1], rw * 0.98);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#f3f7fb'); g.addColorStop(1, '#e2ebf4');
    c.fillStyle = g; c.fill(W.snowCoast(0));
    c.save();
    c.clip(W.snowCoast(0));
    uniq(cells, 'snow').forEach(([x, y, r, rgb, a]) => blob(c, x, y, r, rgb, a));
    if (detail) {
      const lt = new Path2D(), bl = new Path2D();
      uniq(cells, 'spark').forEach(([x, y, r, b]) => { const p = b ? bl : lt; p.moveTo(x + r, y); p.ellipse(x, y, r, r * 0.6, 0, 0, TAU); });
      c.fillStyle = 'rgba(255,255,255,.95)'; c.fill(lt);
      c.fillStyle = 'rgba(150,180,215,.55)'; c.fill(bl);
    }
    c.lineWidth = 40; c.strokeStyle = 'rgba(90,120,160,.16)'; c.stroke(W.snowCoast(0));
    c.restore();
  }

  function shell(c, x, y, i) {
    if (i % 3 === 0) {
      c.save(); c.translate(x, y); c.scale(1, 0.62); c.rotate(hash(i, 43) * TAU);
      R.star(c, 0, 0, 5.5, 2.3, 5); c.fillStyle = '#f2884e'; c.fill();
      circle(c, 0, 0, 1.2, '#ffb07a');
      c.restore();
    } else {
      c.save(); c.translate(x, y); c.scale(1, 0.7);
      c.beginPath(); c.moveTo(0, 2); c.arc(0, 2, 3.6, Math.PI * 1.08, Math.PI * 1.92); c.closePath();
      c.fillStyle = i % 2 ? '#fff6ee' : '#ffd3cb'; c.fill();
      c.strokeStyle = 'rgba(170,120,100,.6)'; c.lineWidth = 0.6;
      for (let k = -2; k <= 2; k++) line(c, [0, 2], [k * 1.3, -1]);
      c.restore();
    }
  }

  const PAD = 2; // ขอบซ้อนกันเล็กน้อย กันเส้นรอยต่อระหว่างแผ่น
  function buildChunk(i, j, lv) {
    const cv = document.createElement('canvas');
    const n = Math.round((CH + 2 * PAD) * lv);
    cv.width = n; cv.height = n;
    const c = cv.getContext('2d');
    const x0 = GD.ox + i * CH - PAD, y0 = GD.oy + j * CH - PAD;
    c.setTransform(lv, 0, 0, lv, -x0 * lv, -y0 * lv);
    paintGround(c, [GD.cells[j * GD.nx + i]], true);
    return { cv, used: frameNo, px: n * n, x0, y0, s: n / lv };
  }

  // วาดพื้น: view = กรอบที่มองเห็น (พิกเซลโลก), pxs = พิกเซลจอต่อพิกเซลโลก
  W.drawGround = function (ctx, view, pxs) {
    if (!GD) return;
    frameNo++;
    if (pxs < 0.4) { ctx.drawImage(GD.ov, GD.ox, GD.oy, GD.bw, GD.bh); return; }
    const levels = [0.5, 1, 1.5, 2].filter((l) => l <= W.GS_MAX);
    const lv = levels.find((l) => l >= pxs * 0.85) || levels[levels.length - 1];
    const i0 = Math.max(0, Math.floor((view[0] - GD.ox) / CH)), i1 = Math.min(GD.nx - 1, Math.floor((view[2] - GD.ox) / CH));
    const j0 = Math.max(0, Math.floor((view[1] - GD.oy) / CH)), j1 = Math.min(GD.ny - 1, Math.floor((view[3] - GD.oy) / CH));
    const t0 = performance.now(), budget = firstFrames > 0 ? 30 : 7;
    if (firstFrames > 0) firstFrames--;
    let built = 0, missing = false;
    const draw = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!GD.cells[j * GD.nx + i].has) continue;
      let ch = chunks.get(lv + '|' + i + '|' + j);
      if (!ch && (built === 0 || performance.now() - t0 < budget)) {
        ch = buildChunk(i, j, lv);
        chunks.set(lv + '|' + i + '|' + j, ch);
        built++;
      }
      if (!ch) for (const l of levels.slice().reverse()) { const o = chunks.get(l + '|' + i + '|' + j); if (o) { ch = o; break; } }
      if (!ch) { missing = true; continue; }
      ch.used = frameNo;
      draw.push([ch, i, j]);
    }
    // ภาพรวมรองพื้นเฉพาะตอนที่แผ่นละเอียดยังวาดไม่ครบ
    if (missing) ctx.drawImage(GD.ov, GD.ox, GD.oy, GD.bw, GD.bh);
    draw.forEach(([ch]) => ctx.drawImage(ch.cv, ch.x0, ch.y0, ch.s, ch.s));
    // คืนหน่วยความจำ: เก็บไว้ไม่เกินราว 18 ล้านพิกเซล
    let total = 0;
    chunks.forEach((ch) => { total += ch.px; });
    if (total > 18e6) {
      const old = [...chunks.entries()].filter(([, ch]) => ch.used < frameNo).sort((a, b) => a[1].used - b[1].used);
      for (const [k, ch] of old) { if (total <= 14e6) break; chunks.delete(k); total -= ch.px; }
    }
  };
  W.groundStats = () => ({ chunks: chunks.size, px: [...chunks.values()].reduce((a, c) => a + c.px, 0) });

  function stone(c, x, y, s, light) {
    ell(c, x + 1, y + 1.5, 5 * s, 3 * s, 0, 'rgba(30,40,20,.3)');
    c.save(); c.translate(x, y); c.scale(1, 0.62);
    const g = c.createRadialGradient(-2 * s, -3 * s, 0.5, 0, 0, 6 * s);
    g.addColorStop(0, light ? '#f1eee8' : '#e0dcd3'); g.addColorStop(1, light ? '#a9a398' : '#8d877c');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 5.5 * s, 0, TAU); c.fill();
    c.restore();
  }

  function drawPondStatic(c, idx, detail) {
    const pd = D.layout.ponds[idx];
    const k = pd.r / 1.85, sd = idx * 37;
    c.fillStyle = 'rgba(56,116,22,.4)'; c.fill(W.pond(0.6, idx));
    const top = iso(pd.cx - pd.r, pd.cy - pd.r)[1], bot = iso(pd.cx + pd.r, pd.cy + pd.r)[1];
    c.fillStyle = R.lg(c, 0, top, 0, bot, [[0, '#2b82c6'], [0.6, '#46a9de'], [1, '#6ccdf0']]);
    c.fill(W.pond(0, idx));
    c.save();
    c.clip(W.pond(0, idx));
    c.lineWidth = 14; c.strokeStyle = 'rgba(14,60,110,.28)'; c.stroke(W.pond(0.02, idx));
    const ctr = iso(pd.cx, pd.cy);
    ell(c, ctr[0] - 14 * k, ctr[1] - 6 * k, 28 * k, 7 * k, -0.1, 'rgba(255,255,255,.18)');
    c.restore();
    if (!detail) return;
    // ใบบัว
    for (let i = 0, n = Math.round(6 * k * k); i < n; i++) {
      const th = hash(i + sd, 71) * TAU, rr = Math.sqrt(hash(i + sd, 72)) * pd.r * 0.7;
      const w = iso(pd.cx + Math.cos(th) * rr, pd.cy + Math.sin(th) * rr);
      c.save(); c.translate(w[0], w[1]); c.scale(1, 0.55);
      const a0 = hash(i + sd, 73) * TAU;
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 7, a0 + 0.35, a0 + TAU - 0.15); c.closePath();
      c.fillStyle = '#5db53a'; c.fill();
      c.strokeStyle = '#3f8f26'; c.lineWidth = 1; c.stroke();
      c.restore();
      if (i % 2 === 0) {
        for (let q = 0; q < 5; q++) { const a = (q / 5) * TAU; ell(c, w[0] + Math.cos(a) * 2.2, w[1] - 2 + Math.sin(a) * 1.2, 1.8, 1.1, a, '#ff9ec4'); }
        circle(c, w[0], w[1] - 2, 1.2, '#ffe06a');
      }
    }
    // หินรอบบ่อ
    const stones = [];
    for (let q = 0, n = Math.round(30 * k); q < n; q++) {
      const th = (q / n) * TAU + hash(q + sd, 61) * 0.12;
      const r = FC.G.pondR(th, pd) + 0.12 + hash(q + sd, 62) * 0.1;
      stones.push([iso(pd.cx + Math.cos(th) * r, pd.cy + Math.sin(th) * r), 0.75 + hash(q + sd, 63) * 0.5, q % 3 === 0]);
    }
    stones.sort((a, b) => a[0][1] - b[0][1]).forEach(([w, s, l]) => stone(c, w[0], w[1], s, l));
    // ต้นกก
    for (let q = 0, n = Math.round(7 * k); q < n; q++) {
      const th = -Math.PI * 0.9 + q * (1.54 / n) + (idx ? 0.8 : 0);
      const r = FC.G.pondR(th, pd) - 0.05;
      const w = iso(pd.cx + Math.cos(th) * r, pd.cy + Math.sin(th) * r);
      c.strokeStyle = '#4c9a2c'; c.lineWidth = 1.4;
      for (let j = -1; j <= 1; j++) line(c, [w[0] + j * 2, w[1]], [w[0] + j * 3, w[1] - 14 - (j + 1) * 2]);
      if (q % 2) { rrect(c, w[0] - 1.6, w[1] - 20, 3.2, 7, 1.6); c.fillStyle = '#7a4a22'; c.fill(); }
    }
  }

  function drawGrassDetails(c, tiles) {
    const tufD = new Path2D(), tufL = new Path2D();
    tiles.forEach(([x, y]) => {
      const r = hash(x * 3 + 1, y * 5 + 2);
      const n = r < 0.45 ? 3 : r < 0.8 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const p = P(x + 0.12 + hash(x + k * 11, y) * 0.76, y + 0.12 + hash(x, y + k * 13) * 0.76);
        for (let j = -2; j <= 2; j++) {
          const tp = j % 2 ? tufL : tufD;
          tp.moveTo(p[0] + j * 0.8, p[1]);
          tp.lineTo(p[0] + j * 2.2, p[1] - 5 - (2 - Math.abs(j)) * 1.6);
        }
      }
      if (r > 0.86) {
        const p = P(x + 0.3 + hash(y, x) * 0.4, y + 0.3 + hash(x + 5, y) * 0.4);
        const col = ['#ffffff', '#ffe066', '#ffb3d1', '#c7a6ff'][Math.floor(hash(x, y + 3) * 4)];
        for (let k = 0; k < 4; k++) {
          const fx = p[0] + (k - 1.5) * 4.5, fy = p[1] + (k % 2) * 2.5;
          for (let q = 0; q < 4; q++) { const a = (q / 4) * TAU + 0.4; circle(c, fx + Math.cos(a) * 1.5, fy + Math.sin(a) * 1, 1.3, col); }
          circle(c, fx, fy, 0.8, '#f2a31f');
        }
      } else if (r > 0.83) {
        const p = P(x + 0.5, y + 0.5);
        stone(c, p[0], p[1], 0.55, true);
      } else if (r > 0.8) { // (0.29) เห็ดเล็ก ๆ 2–3 ดอก
        const p = P(x + 0.25 + hash(y + 2, x) * 0.5, y + 0.25 + hash(x + 9, y) * 0.5);
        const n = 2 + Math.floor(hash(x + 4, y + 4) * 2), red = hash(y, x + 7) < 0.5;
        for (let k = 0; k < n; k++) {
          const mx = p[0] + (k - (n - 1) / 2) * 5.5, my = p[1] + (k % 2) * 2, s = 1 - k * 0.18;
          c.fillStyle = '#f4ead2'; c.fillRect(mx - 0.9 * s, my - 3.6 * s, 1.8 * s, 3.6 * s);
          c.beginPath(); c.ellipse(mx, my - 3.6 * s, 3.2 * s, 2.3 * s, 0, Math.PI, TAU); c.closePath();
          c.fillStyle = red ? '#e0483c' : '#c98b4b'; c.fill();
          if (red) { circle(c, mx - 1.1 * s, my - 4.6 * s, 0.55 * s, '#fff'); circle(c, mx + 1.2 * s, my - 4.1 * s, 0.45 * s, '#fff'); }
        }
      } else if (r > 0.74) { // (0.29) กอหญ้าโคลเวอร์ใบสามแฉก
        const p = P(x + 0.2 + hash(x + 1, y + 8) * 0.6, y + 0.2 + hash(y + 3, x + 2) * 0.6);
        for (let k = 0; k < 5; k++) {
          const lx = p[0] + (hash(k, x + y) - 0.5) * 12, ly = p[1] + (hash(x + y, k) - 0.5) * 6;
          for (let q = 0; q < 3; q++) { const a = (q / 3) * TAU - Math.PI / 2; circle(c, lx + Math.cos(a) * 1.3, ly + Math.sin(a) * 0.9, 1.25, q % 2 ? '#5fae2a' : '#6cbc33'); }
        }
      } else if (r < 0.06) { // (0.29) หินก้อนเล็ก 3 ก้อน
        const p = P(x + 0.3 + hash(x, y + 1) * 0.4, y + 0.3 + hash(x + 1, y) * 0.4);
        for (let k = 0; k < 3; k++) stone(c, p[0] + (k - 1) * 5, p[1] + (k % 2) * 2.4, 0.26 + hash(k, x) * 0.12, true);
      }
    });
    c.lineWidth = 1.3;
    c.strokeStyle = '#5ea425'; c.stroke(tufD);
    c.strokeStyle = '#b6ec74'; c.stroke(tufL);
  }

  // ---------------------------------------------------------
  //  ถนนดินแดง + ลานหิน (วาดสด เพราะผู้เล่นสร้างถนนเพิ่มได้)
  // ---------------------------------------------------------
  let roads = null;
  W.invalidateRoads = () => { roads = null; };
  function addRR(p, x, y, w, h, r) {
    p.moveTo(x + r, y);
    p.arcTo(x + w, y, x + w, y + h, r);
    p.arcTo(x + w, y + h, x, y + h, r);
    p.arcTo(x, y + h, x, y, r);
    p.arcTo(x, y, x + w, y, r);
    p.closePath();
  }
  function buildRoads() {
    const S = FC.G.S;
    const tiles = S.paths.slice();
    if (S.pier && S.pier.length) tiles.push(S.pier[0]);
    if (FC.G.bridgeOpen && FC.G.bridgeOpen()) { const bt = FC.G.bridgeTiles(); if (bt.length) tiles.push(bt[0], bt[bt.length - 1]); } // (0.36) ถนนต่อเข้าหัวสะพาน
    if (FC.G.snowOpen && FC.G.snowOpen()) { const bt = FC.G.snowBridgeTiles(); if (bt.length) tiles.push(bt[0], bt[bt.length - 1]); } // (0.37) สะพานไปเกาะหิมะ
    const set = new Set(tiles.map((p) => p[0] + ',' + p[1]));
    const segs = new Path2D(), ruts = new Path2D();
    const plaza = (x, y) => FC.G.isPlaza && FC.G.isPlaza(x, y);
    tiles.forEach(([x, y]) => {
      const cx = x + 0.5, cy = y + 0.5;
      if (set.has(x + 1 + ',' + y)) {
        segs.moveTo(cx, cy); segs.lineTo(cx + 1, cy);
        // (0.29) รอยล้อเกวียน/รถสองเส้นตามถนนดิน
        if (!plaza(x, y) && !plaza(x + 1, y)) [-0.17, 0.17].forEach((d) => { ruts.moveTo(cx + 0.12, cy + d); ruts.lineTo(cx + 0.88, cy + d); });
      }
      if (set.has(x + ',' + (y + 1))) {
        segs.moveTo(cx, cy); segs.lineTo(cx, cy + 1);
        if (!plaza(x, y) && !plaza(x, y + 1)) [-0.17, 0.17].forEach((d) => { ruts.moveTo(cx + d, cy + 0.12); ruts.lineTo(cx + d, cy + 0.88); });
      }
      segs.moveTo(cx - 0.001, cy); segs.lineTo(cx, cy);
    });
    const pa = new Path2D(), pb = new Path2D();
    S.paths.forEach(([x, y]) => {
      if (FC.G.isPlaza(x, y) || (FC.G.isPaved && FC.G.isPaved(x, y))) return;
      for (let k = 0; k < 7; k++) {
        const p = P(x + 0.18 + hash(x * 9 + k, y) * 0.64, y + 0.18 + hash(x, y * 9 + k) * 0.64);
        const rx = 1.2 + hash(k, x + y) * 1.4;
        const t = k % 2 ? pa : pb;
        t.moveTo(p[0] + rx, p[1]); t.ellipse(p[0], p[1], rx, rx * 0.55, 0, 0, TAU);
      }
    });
    const mortar = new Path2D(), stonesP = [new Path2D(), new Path2D(), new Path2D()], hi = new Path2D(), sh = new Path2D();
    (S.plaza || []).forEach(([x, y]) => {
      mortar.rect(x - 0.03, y - 0.03, 1.06, 1.06);
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          const jx = (hash(x * 7 + i, y * 3 + j) - 0.5) * 0.05, jy = (hash(x * 5 + j, y * 11 + i) - 0.5) * 0.05;
          const sz = 0.26 + hash(x + i * 3, y + j * 5) * 0.035;
          const sx = x + 0.04 + i * 0.322 + jx, sy = y + 0.04 + j * 0.322 + jy;
          addRR(sh, sx + 0.025, sy + 0.025, sz, sz, 0.07);
          addRR(stonesP[Math.floor(hash(x * 3 + i, y * 7 + j) * 3)], sx, sy, sz, sz, 0.07);
          addRR(hi, sx + 0.035, sy + 0.035, sz * 0.5, sz * 0.32, 0.05);
        }
      }
    });
    // (0.33) ถนนลาดยาง: ช่องที่ลาดยางแล้ว ต่อกับช่องลาดยางข้าง ๆ เต็มเส้น ต่อกับถนนดินแค่ครึ่งช่อง · เส้นประเหลืองกลางถนน
    const asp = new Path2D(), dash = new Path2D();
    const paved = (x, y) => FC.G.isPaved && FC.G.isPaved(x, y);
    S.paths.forEach(([x, y]) => {
      if (!paved(x, y)) return;
      const cx = x + 0.5, cy = y + 0.5;
      asp.moveTo(cx - 0.001, cy); asp.lineTo(cx, cy);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        if (!set.has((x + dx) + ',' + (y + dy))) return;
        const full = paved(x + dx, y + dy);
        if (full && (dx < 0 || dy < 0)) return; // เส้นเต็มวาดครั้งเดียว
        const len = full ? 1 : 0.5;
        asp.moveTo(cx, cy); asp.lineTo(cx + dx * len, cy + dy * len);
        if (full) { dash.moveTo(cx + dx * 0.2, cy + dy * 0.2); dash.lineTo(cx + dx * 0.8, cy + dy * 0.8); }
      });
    });
    return { segs, ruts, pa, pb, mortar, stonesP, hi, sh, asp, dash };
  }
  W.drawRoads = function (ctx) {
    if (!roads) roads = buildRoads();
    ctx.save();
    ctx.transform(...GRID);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(46,92,14,.22)'; ctx.lineWidth = 1.06; ctx.stroke(roads.segs);
    ctx.strokeStyle = '#985029'; ctx.lineWidth = 0.86; ctx.stroke(roads.segs);
    ctx.strokeStyle = '#c56d3b'; ctx.lineWidth = 0.75; ctx.stroke(roads.segs);
    ctx.strokeStyle = 'rgba(222,146,95,.55)'; ctx.lineWidth = 0.36; ctx.stroke(roads.segs);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(120,52,20,.32)'; ctx.lineWidth = 0.075; ctx.stroke(roads.ruts);
    ctx.save(); ctx.translate(0.025, 0.025); ctx.strokeStyle = 'rgba(240,170,120,.35)'; ctx.lineWidth = 0.03; ctx.stroke(roads.ruts); ctx.restore();
    ctx.lineCap = 'round';
    // (0.33) ถนนลาดยาง (ทับถนนดิน ก่อนลานหิน)
    ctx.strokeStyle = '#2f3237'; ctx.lineWidth = 0.9; ctx.stroke(roads.asp);
    ctx.strokeStyle = '#4c5057'; ctx.lineWidth = 0.8; ctx.stroke(roads.asp);
    ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 0.42; ctx.stroke(roads.asp);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 0.05; ctx.stroke(roads.dash);
    ctx.lineCap = 'round';
    ctx.fillStyle = '#9d9583'; ctx.fill(roads.mortar);
    ctx.fillStyle = 'rgba(70,60,45,.35)'; ctx.fill(roads.sh);
    const cols = ['#ddd8cc', '#cfc8b9', '#e8e3d9'];
    roads.stonesP.forEach((p, i) => { ctx.fillStyle = cols[i]; ctx.fill(p); });
    ctx.fillStyle = 'rgba(255,255,255,.38)'; ctx.fill(roads.hi);
    ctx.restore();
    ctx.fillStyle = 'rgba(140,64,30,.42)'; ctx.fill(roads.pa);
    ctx.fillStyle = 'rgba(240,172,122,.45)'; ctx.fill(roads.pb);
    if (FC.G.snowOpen && FC.G.snowOpen()) {
      // (0.37) ถนนบนเกาะหิมะมีหิมะโรยบาง ๆ (ถนนดินออกน้ำตาลอ่อน ขอบถนนขาว)
      ctx.save();
      ctx.clip(W.snowCoast(0.3));
      ctx.transform(...GRID);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(242,247,252,.5)'; ctx.lineWidth = 0.86; ctx.stroke(roads.segs);
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.84; ctx.stroke(roads.asp);
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 0.12; ctx.setLineDash([0.18, 0.3]); ctx.stroke(roads.segs); ctx.setLineDash([]);
      ctx.restore();
    }
  };

  // ---------------------------------------------------------
  //  (0.33) งานลาดยาง: ช่องที่กำลังทำ ยางมะตอยค่อย ๆ ปูจนเต็ม · กรวยจราจร · คนงานกรมทางหลวง · รถบดถนน
  //  ground = วาดบนพื้นต่อจากถนน · items = ของที่ต้องเรียงลึกตื้นกับของอื่น (main.js)
  // ---------------------------------------------------------
  const RW = (FC.ROADWORK = {});
  const workHours = () => { const f = FC.G.S.town.time / FC.D.DAY_LEN, w = FC.D.road.work; return f >= w[0] && f < w[1]; };
  const along = (x, y) => (FC.G.isPath(x - 1, y) || FC.G.isPath(x + 1, y) ? 0 : 1); // ถนนช่องนี้วิ่งตามแกน x (0) หรือ y (1)
  RW.cur = () => { const ps = FC.G.S.pave; return ps && ps.cur && !ps.off ? ps.cur : null; };
  RW.lampCur = () => { const ls = FC.G.S.lamps; return ls && ls.cur && !ls.off ? ls.cur : null; }; // (0.35) ช่างกำลังตั้งเสาไฟ
  const cones = (ctx, pts) => pts.forEach(([gx, gy]) => {
    const q = P(gx, gy, 0);
    fillPoly(ctx, [[q[0] - 2.6, q[1]], [q[0] + 2.6, q[1]], [q[0], q[1] - 8]], '#ff7a1a');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(q[0] - 1.4, q[1] - 4.6, 2.8, 1.3);
  });
  RW.ground = function (ctx, t) {
    const lc = RW.lampCur();
    if (lc) { const [bx, by] = R.streetLampBase(lc.x, lc.y); cones(ctx, [[bx + 0.3, by + 0.04], [bx + 0.04, by + 0.3], [bx - 0.04, by + 0.04]]); }
    const cur = RW.cur();
    if (!cur) return;
    const p = Math.max(0.04, Math.min(1, cur.p)), x = cur.x, y = cur.y, ax = along(x, y);
    ctx.save();
    ctx.transform(...GRID);
    ctx.fillStyle = 'rgba(40,42,46,.18)';
    ctx.fillRect(x + 0.06, y + 0.06, 0.88, 0.88);
    ctx.fillStyle = '#4c5057';
    if (ax === 0) ctx.fillRect(x + 0.08, y + 0.11, 0.84 * p, 0.78); else ctx.fillRect(x + 0.11, y + 0.08, 0.78, 0.84 * p);
    ctx.restore();
    // กรวยจราจร 4 มุม
    [[0.08, 0.08], [0.92, 0.08], [0.08, 0.92], [0.92, 0.92]].forEach(([dx, dy]) => {
      const q = P(x + dx, y + dy, 0);
      fillPoly(ctx, [[q[0] - 2.6, q[1]], [q[0] + 2.6, q[1]], [q[0], q[1] - 8]], '#ff7a1a');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(q[0] - 1.4, q[1] - 4.6, 2.8, 1.3);
    });
  };
  const ROAD_MAN = { work: 1, job: 'highway', id: 2, face: 3 };
  const ELEC_MAN = { work: 1, job: 'electric', id: 4, face: 6 };
  function drawRoller(ctx, gx, gy, r, t) {
    const a3 = R.asset('roller|' + r);
    const w = P(gx, gy, 0);
    if (a3) { R.blit(ctx, a3, w[0], w[1]); return; }
    // ภาพสำรอง: ตัวรถเหลือง ห้องคนขับหลังคาส้ม ลูกกลิ้งเหล็กหน้ารถ
    const h = [[1, 0], [0, 1], [-1, 0], [0, -1]][r];
    const bx = (cx, cy, l, wd, z0, z1, cl, cr, top) => {
      const ax2 = h[0] ? l / 2 : wd / 2, ay2 = h[0] ? wd / 2 : l / 2;
      R.walls(ctx, cx - ax2, cy - ay2, cx + ax2, cy + ay2, z0, z1, cl, cr, true);
      if (top) R.top(ctx, cx - ax2, cy - ay2, cx + ax2, cy + ay2, z1, top);
    };
    ell(ctx, w[0], w[1] + 2, 16, 6, 0, 'rgba(30,40,30,.25)');
    bx(gx - h[0] * 0.08, gy - h[1] * 0.08, 0.3, 0.26, 2, 9, '#e8b21c', '#c99612', '#f2c230');
    bx(gx + h[0] * 0.17, gy + h[1] * 0.17, 0.12, 0.3, 0, 8, '#7d848c', '#5f666e', '#9aa1a8');
    bx(gx - h[0] * 0.12, gy - h[1] * 0.12, 0.14, 0.16, 9, 16, '#f6f2e8', '#ddd6c6', '#ff7a1a');
  }
  RW.items = function (t) {
    const out = [], cur = RW.cur(), lc = RW.lampCur();
    if (lc && workHours()) { // (0.35) เสาไฟค่อย ๆ ตั้งขึ้น + ช่างการไฟฟ้ายืนข้างเสา
      const rise = Math.max(0.15, Math.min(1, lc.p * 1.25)), x = lc.x, y = lc.y;
      out.push({ d: (x + y) * 10 + 1.5, gx: x + 0.1, gy: y + 0.1, sea: (ctx) => R.drawStreetLamp(ctx, x, y, t, false, rise >= 1 ? undefined : rise) });
      const [bx, by] = R.streetLampBase(x, y), wx = bx + 0.22, wy = by + 0.22;
      out.push({ d: (wx + wy - 1) * 10 + 6, gx: wx, gy: wy, sea: (ctx) => R.drawVillager(ctx, { gx: wx, gy: wy, face: 6, seed: 0.61, moving: false, working: true, c: ELEC_MAN, shirt: '#6b3fa0' }, t) });
    }
    if (!cur || !workHours()) return out;
    const x = cur.x, y = cur.y, ax = along(x, y), p = Math.max(0.1, Math.min(1, cur.p));
    // รถบดวิ่งกลับไปกลับมาบนส่วนที่ปูแล้ว
    const ph = Math.sin(t * 0.9), s = 0.18 + (0.84 * p - 0.18) * (0.5 + 0.5 * ph);
    const back = Math.cos(t * 0.9) < 0;
    const gx = ax === 0 ? x + Math.max(0.18, s) : x + 0.5, gy = ax === 0 ? y + 0.5 : y + Math.max(0.18, s);
    const r = ax === 0 ? (back ? 2 : 0) : (back ? 3 : 1);
    out.push({ d: (gx + gy - 1) * 10 + 6, gx, gy, sea: (ctx) => drawRoller(ctx, gx, gy, r, t) });
    // คนงานยืนข้างทาง (ปลายที่ยังไม่ได้ปู)
    const wx = ax === 0 ? x + Math.min(0.9, 0.84 * p + 0.12) : x + 0.16, wy = ax === 0 ? y + 0.16 : y + Math.min(0.9, 0.84 * p + 0.12);
    out.push({ d: (wx + wy - 1) * 10 + 6, gx: wx, gy: wy, sea: (ctx) => R.drawVillager(ctx, { gx: wx, gy: wy, face: 3, seed: 0.37, moving: false, c: ROAD_MAN, shirt: '#f6f2e8' }, t) });
    return out;
  };

  // ---------------------------------------------------------
  //  ทะเล (วาดสดทุกเฟรม)
  // ---------------------------------------------------------
  let seaGrad = null, seaH = 0;
  W.drawSeaScreen = function (ctx, w, h) {
    if (!seaGrad || seaH !== h) {
      seaGrad = ctx.createLinearGradient(0, 0, 0, h);
      seaGrad.addColorStop(0, '#2b88cf');
      seaGrad.addColorStop(1, '#379bd9');
      seaH = h;
    }
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 0, w, h);
  };
  const glints = [], crests = [];
  function initSea() {
    const sc = IS.r0 / 12.9;
    for (let i = 0; i < 360 * sc; i++) {
      const w = gridPoint(hash(i, 31) * TAU, 1.9 + Math.pow(hash(i, 32), 0.9) * 16);
      glints.push({ x: w[0], y: w[1], ph: hash(i, 33) * TAU, sp: 0.5 + hash(i, 34) * 0.9, len: 6 + hash(i, 35) * 11 });
    }
    for (let i = 0; i < 140 * sc; i++) {
      const w = gridPoint(hash(i, 81) * TAU, 2.6 + hash(i, 82) * 15);
      crests.push({ x: w[0], y: w[1], ph: hash(i, 83), sp: 0.04 + hash(i, 84) * 0.05, len: 14 + hash(i, 85) * 16 });
    }
  }
  W.drawSeaWorld = function (ctx, t, view) {
    if (!glints.length) initSea();
    ctx.fillStyle = 'rgba(64,164,222,.55)'; ctx.fill(W.coast(4.4));
    ctx.fillStyle = 'rgba(86,186,232,.6)'; ctx.fill(W.coast(3.1));
    ctx.fillStyle = 'rgba(116,210,240,.65)'; ctx.fill(W.coast(2.15));
    ctx.fillStyle = 'rgba(158,230,245,.72)'; ctx.fill(W.coast(1.55));
    drawIce(ctx, t, view); // (0.37) ทะเลรอบเกาะหิมะ: น้ำออกฟ้าซีด + แผ่นน้ำแข็งลอย
    const inView = (x, y) => x > view[0] - 30 && x < view[2] + 30 && y > view[1] - 20 && y < view[3] + 20;
    // คลื่นเล็ก ๆ
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath();
    crests.forEach((c) => {
      const p = (t * c.sp + c.ph) % 1;
      const x = c.x + (p - 0.5) * 60, y = c.y;
      if (!inView(x, y)) return;
      ctx.moveTo(x - c.len / 2, y);
      ctx.quadraticCurveTo(x, y - 3.5, x + c.len / 2, y);
    });
    ctx.stroke();
    // ฟองคลื่นที่ซัดเข้าฝั่ง
    for (const ph of [0, 0.5]) {
      const p = (t * 0.16 + ph) % 1;
      const off = Math.round((1.3 + p * 1.05) * 40) / 40;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.62 * (1 - p)).toFixed(3) + ')';
      ctx.lineWidth = 2.8 * (1 - p * 0.5);
      ctx.stroke(W.coast(off));
    }
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 9; ctx.stroke(W.coast(1.27));
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.8; ctx.stroke(W.coast(1.27));
    // ประกายแดดบนน้ำ
    ctx.fillStyle = '#ffffff';
    glints.forEach((g) => {
      if (!inView(g.x, g.y)) return;
      const s = Math.sin(t * g.sp + g.ph);
      if (s < 0.5) return;
      ctx.globalAlpha = ((s - 0.5) / 0.5) * 0.85;
      rrect(ctx, g.x - g.len / 2, g.y - 1, g.len, 2.2, 1.1); ctx.fill();
      rrect(ctx, g.x - g.len / 4 + 3, g.y + 3.5, g.len / 2, 1.6, 0.8); ctx.fill();
    });
    ctx.globalAlpha = 1;
  };
  W.drawPondLive = function (ctx, t) {
    D.layout.ponds.forEach((pd, j) => drawPondGlints(ctx, t, pd, j));
  };
  function drawPondGlints(ctx, t, pd, j) {
    ctx.fillStyle = '#ffffff';
    for (let i = j * 7; i < j * 7 + Math.round(5 * pd.r / 1.85); i++) {
      const s = Math.sin(t * (0.7 + i * 0.17) + i * 2.1);
      if (s < 0.4) continue;
      const th = hash(i, 91) * TAU, rr = Math.sqrt(hash(i, 92)) * pd.r * 0.75;
      const w = iso(pd.cx + Math.cos(th) * rr, pd.cy + Math.sin(th) * rr);
      ctx.globalAlpha = (s - 0.4) / 0.6 * 0.8;
      rrect(ctx, w[0] - 5, w[1] - 1, 10, 2, 1); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------
  //  (0.37) เกาะหิมะ: แผ่นน้ำแข็งลอยในทะเล · หิมะตก (วาดทับของบนเกาะ)
  // ---------------------------------------------------------
  const floes = [];
  function initIce() {
    const SN = D.snow, G = FC.G;
    for (let i = 0; i < 60 && floes.length < 30; i++) {
      const th = hash(i, 101) * TAU, d = G.snowR(th) + 2.2 + hash(i, 102) * 4.5;
      const gx = SN.cx + Math.cos(th) * d, gy = SN.cy + Math.sin(th) * d;
      if (G.mainEdge(gx, gy) > -2.5 || G.isletEdge(gx, gy) > -2 || Math.abs(gy - SN.by - 0.5) < 2.2 && gx < SN.cx) continue; // ไม่ลอยชิดเกาะอื่น/ใต้สะพาน
      const n = 5 + Math.floor(hash(i, 103) * 3), r = 0.18 + hash(i, 104) * 0.32, pts = [];
      for (let k = 0; k < n; k++) { const a = (k / n) * TAU + hash(i * 7 + k, 105) * 0.6; pts.push([Math.cos(a) * r * (0.7 + hash(i, k + 106) * 0.5), Math.sin(a) * r * (0.7 + hash(k, i + 107) * 0.5)]); }
      floes.push({ gx, gy, pts, ph: hash(i, 108) * TAU });
    }
  }
  function drawIce(ctx, t, view) {
    const c1 = iso(D.snow.cx, D.snow.cy), rx = (D.snow.r + 9) * Math.SQRT2 * TW / 2;
    if (c1[0] + rx < view[0] || c1[0] - rx > view[2] || c1[1] + rx < view[1] || c1[1] - rx > view[3]) return;
    if (!floes.length) initIce();
    ctx.fillStyle = 'rgba(214,240,252,.22)'; ctx.fill(W.snowCoast(3.1));
    ctx.fillStyle = 'rgba(230,248,255,.28)'; ctx.fill(W.snowCoast(1.7));
    floes.forEach((f) => {
      const dx = Math.sin(t * 0.05 + f.ph) * 0.25, dy = Math.cos(t * 0.04 + f.ph) * 0.18, bob = Math.sin(t * 0.9 + f.ph) * 0.6;
      const pts = f.pts.map(([x, y]) => iso(f.gx + dx + x, f.gy + dy + y));
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1] + 3 + bob) : ctx.moveTo(p[0], p[1] + 3 + bob))); ctx.closePath();
      ctx.fillStyle = 'rgba(40,110,160,.25)'; ctx.fill();
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1] + 1.5 + bob) : ctx.moveTo(p[0], p[1] + 1.5 + bob))); ctx.closePath();
      ctx.fillStyle = '#bfdcec'; ctx.fill();
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1] + bob) : ctx.moveTo(p[0], p[1] + bob))); ctx.closePath();
      ctx.fillStyle = '#f6fbff'; ctx.fill();
    });
  }
  const flakes = [];
  W.drawSnowfall = function (ctx, t, view) {
    const SN = D.snow, c1 = iso(SN.cx, SN.cy), rx = (SN.r + 2) * Math.SQRT2 * TW / 2, ry = (SN.r + 2) * Math.SQRT2 * TH / 2;
    if (c1[0] + rx < view[0] || c1[0] - rx > view[2] || c1[1] + ry < view[1] - 300 || c1[1] - ry - 300 > view[3]) return;
    if (!flakes.length) for (let i = 0; i < 420; i++) {
      const a = hash(i, 111) * TAU, d = Math.sqrt(hash(i, 112)) * (SN.r - 0.5);
      flakes.push({ w: iso(SN.cx + Math.cos(a) * d, SN.cy + Math.sin(a) * d), sp: 0.05 + hash(i, 113) * 0.05, ph: hash(i, 114), r: 1.1 + hash(i, 115) * 1.5, sw: hash(i, 116) * TAU });
    }
    const FALL = 260, lt = new Path2D();
    flakes.forEach((f) => {
      const p = (t * f.sp + f.ph) % 1, x = f.w[0] + Math.sin(t * 0.8 + f.sw) * 6 + (p - 0.5) * 14, y = f.w[1] - FALL * (1 - p);
      if (x < view[0] - 10 || x > view[2] + 10 || y < view[1] - 10 || y > view[3] + 10) return;
      lt.moveTo(x + f.r, y); lt.arc(x, y, f.r, 0, TAU);
    });
    ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fill(lt);
  };

  // ---------------------------------------------------------
  //  นกนางนวล
  // ---------------------------------------------------------
  W.drawGulls = function (ctx, t) {
    const c0 = iso(IS.cx, IS.cy);
    for (let i = 0; i < 3; i++) {
      const a = t * (0.07 + i * 0.015) * (i % 2 ? -1 : 1) + i * 2.1;
      const rr = (IS.r0 + 2 + i * 2.5) * 0.7;
      const x = c0[0] + Math.cos(a) * rr * TW * 0.7;
      const y = c0[1] + Math.sin(a) * rr * TH * 0.7 - 150 - i * 30;
      const f = Math.sin(t * 6 + i * 1.7) * 4;
      ctx.strokeStyle = 'rgba(40,60,80,.18)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 10, y + 150 + i * 30 - f * 0.3); ctx.quadraticCurveTo(x - 4, y + 145 + i * 30 - f, x, y + 150 + i * 30);
      ctx.quadraticCurveTo(x + 4, y + 145 + i * 30 - f, x + 10, y + 150 + i * 30 - f * 0.3); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x - 10, y - f * 0.3); ctx.quadraticCurveTo(x - 4, y - 5 - f, x, y);
      ctx.quadraticCurveTo(x + 4, y - 5 - f, x + 10, y - f * 0.3); ctx.stroke();
      circle(ctx, x, y + 0.5, 1.6, '#e9eef2');
    }
  };

  // ---------------------------------------------------------
  //  ต้นไม้ / พุ่มไม้ / ก้อนหิน
  // ---------------------------------------------------------
  function pineArt(c, s, v) {
    const tint = v % 3;
    const light = ['#62c052', '#56b44e', '#71c95c'][tint];
    const mid = ['#2f8a3c', '#2a7f3b', '#369243'][tint];
    const dark = ['#1b5a2a', '#175128', '#20632e'][tint];
    R.softEll(c, 9 * s, 3 * s, 24 * s, 10 * s, 0.34);
    c.fillStyle = R.lg(c, -4 * s, 0, 4 * s, 0, [[0, '#9a6434'], [1, '#5c381a']]);
    rrect(c, -3.6 * s, -16 * s, 7.2 * s, 17 * s, 2 * s); c.fill();
    const tiers = 4;
    for (let i = 0; i < tiers; i++) {
      const by = (-12 - i * 13) * s, w = (25 - i * 5) * s, h = (22 - i * 1.5) * s, top = by - h;
      c.beginPath();
      c.moveTo(-w, by);
      c.quadraticCurveTo(-w * 0.3, by - h * 0.62, 0, top);
      c.quadraticCurveTo(w * 0.3, by - h * 0.62, w, by);
      c.quadraticCurveTo(0, by + 6 * s, -w, by);
      c.closePath();
      c.fillStyle = R.lg(c, -w, top, w * 0.7, by, [[0, light], [0.48, mid], [1, dark]]);
      c.fill();
      c.strokeStyle = 'rgba(10,50,20,.3)'; c.lineWidth = 1 * s;
      for (let k = 0; k < 8; k++) {
        const px = -w * 0.78 + (k / 7) * w * 1.56, py = by - 1.5 * s - hash(i * 7 + k, v) * h * 0.45;
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + 2.2 * s, py + 4.2 * s); c.stroke();
      }
      c.strokeStyle = 'rgba(205,255,150,.38)'; c.lineWidth = 1.5 * s;
      c.beginPath(); c.moveTo(-w * 0.92, by - 1 * s); c.quadraticCurveTo(-w * 0.3, by - h * 0.62, 0, top + 1.5 * s); c.stroke();
      c.strokeStyle = 'rgba(8,40,15,.4)'; c.lineWidth = 1.6 * s;
      c.beginPath(); c.moveTo(w, by); c.quadraticCurveTo(0, by + 6 * s, -w, by); c.stroke();
    }
  }
  function leafyArt(c, s, v) {
    const fruit = v % 4; // 0 ไม่มีผล 1 แอปเปิล 2 ส้ม 3 ดอกชมพู
    const pal = [['#a8ea66', '#5ec13c', '#2f892c'], ['#b4ee72', '#68c742', '#368f2f'], ['#98dc56', '#53b535', '#2a7e27']][Math.floor(v / 4) % 3];
    R.softEll(c, 9 * s, 3 * s, 27 * s, 11 * s, 0.34);
    c.fillStyle = R.lg(c, -5 * s, 0, 5 * s, 0, [[0, '#a56d39'], [1, '#5c381a']]);
    c.beginPath(); c.moveTo(-5 * s, 2 * s); c.quadraticCurveTo(-3 * s, -14 * s, -2.5 * s, -28 * s);
    c.lineTo(2.5 * s, -28 * s); c.quadraticCurveTo(3 * s, -14 * s, 5 * s, 2 * s); c.closePath(); c.fill();
    const blobs = [[-14, -36, 15], [14, -37, 15], [0, -52, 18], [-7, -29, 13], [9, -28, 12], [-2, -41, 17], [8, -46, 13]];
    blobs.forEach(([x, y, r]) => circle(c, (x + 2) * s, (y + 3) * s, r * s, pal[2]));
    blobs.forEach(([x, y, r]) => {
      const g = c.createRadialGradient((x - r * 0.38) * s, (y - r * 0.45) * s, r * 0.1 * s, x * s, y * s, r * s);
      g.addColorStop(0, pal[0]); g.addColorStop(0.55, pal[1]); g.addColorStop(1, pal[2]);
      c.fillStyle = g; c.beginPath(); c.arc(x * s, y * s, r * s, 0, TAU); c.fill();
    });
    for (let k = 0; k < 60; k++) {
      const a = hash(k, v + 7) * TAU, d = Math.sqrt(hash(k, v + 9));
      const lx = Math.cos(a) * d * 24 * s, ly = -40 * s + Math.sin(a) * d * 20 * s;
      const lit = lx + (ly + 40 * s) * 1.1 < 0;
      ell(c, lx, ly, 2.8 * s, 1.5 * s, a, lit ? 'rgba(215,255,150,.5)' : 'rgba(20,80,20,.28)');
    }
    if (fruit) {
      const spots = [[-15, -30], [12, -27], [-4, -36], [15, -42], [-12, -47], [4, -52], [0, -25], [-20, -40]];
      spots.forEach(([x, y], i) => {
        if (fruit === 3) {
          for (let q = 0; q < 3; q++) circle(c, (x + q * 2.4 - 2.4) * s, (y + (q % 2) * 1.6) * s, 2 * s, q % 2 ? '#ffd1e3' : '#ff9cc2');
        } else {
          const col = fruit === 1 ? '#e8453a' : '#f7a32b';
          circle(c, x * s, y * s, 3 * s, col);
          circle(c, (x - 1) * s, (y - 1.2) * s, 1 * s, 'rgba(255,255,255,.7)');
          if (i % 2 === 0) ell(c, (x + 1.5) * s, (y - 3) * s, 1.6 * s, 0.8 * s, -0.5, '#4fa832');
        }
      });
    }
  }
  function bushArt(c, s, v) {
    const pal = [['#a8ea66', '#56b93a', '#2b832a'], ['#9be060', '#4fae36', '#277a26']][v % 2];
    R.softEll(c, 4 * s, 2 * s, 20 * s, 8 * s, 0.32);
    const blobs = [[-9, -8, 9], [9, -9, 9], [0, -15, 11], [-2, -6, 9]];
    blobs.forEach(([x, y, r]) => circle(c, (x + 1.5) * s, (y + 2) * s, r * s, pal[2]));
    blobs.forEach(([x, y, r]) => {
      const g = c.createRadialGradient((x - r * 0.4) * s, (y - r * 0.45) * s, 0.5, x * s, y * s, r * s);
      g.addColorStop(0, pal[0]); g.addColorStop(0.6, pal[1]); g.addColorStop(1, pal[2]);
      c.fillStyle = g; c.beginPath(); c.arc(x * s, y * s, r * s, 0, TAU); c.fill();
    });
    for (let k = 0; k < 24; k++) {
      const a = hash(k, v + 3) * TAU, d = Math.sqrt(hash(k, v + 5));
      const lx = Math.cos(a) * d * 16 * s, ly = -10 * s + Math.sin(a) * d * 9 * s;
      ell(c, lx, ly, 2.2 * s, 1.2 * s, a, lx + ly + 10 * s < 0 ? 'rgba(215,255,150,.45)' : 'rgba(20,80,20,.25)');
    }
    const kind = v % 3;
    if (kind) {
      for (let k = 0; k < 9; k++) {
        const a = hash(k, v + 11) * TAU, d = 0.4 + hash(k, v + 13) * 0.55;
        const x = Math.cos(a) * d * 15 * s, y = -10 * s + Math.sin(a) * d * 8 * s;
        if (kind === 1) { for (let q = 0; q < 4; q++) { const b = (q / 4) * TAU; circle(c, x + Math.cos(b) * 1.4, y + Math.sin(b) * 1.1, 1.3, '#ffffff'); } circle(c, x, y, 0.8, '#ffd23f'); }
        else { circle(c, x, y, 1.7, '#d8344a'); circle(c, x - 0.5, y - 0.6, 0.5, 'rgba(255,255,255,.7)'); }
      }
    }
  }
  function boulder(c, x, y, w, h, seed, mossy) {
    const pts = [];
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      const j = 0.85 + hash(i, seed) * 0.25;
      pts.push([x + Math.cos(a) * w * j, y + Math.sin(a) * h * j]);
    }
    pts.push([x + w * 0.95, y + h * 0.18], [x, y + h * 0.3], [x - w * 0.95, y + h * 0.18]);
    poly(c, pts);
    c.fillStyle = R.lg(c, x - w, y - h, x + w * 0.6, y + h * 0.3, [[0, '#e7e3db'], [0.5, '#b7b1a6'], [1, '#7f796e']]);
    c.fill();
    c.strokeStyle = 'rgba(70,64,55,.35)'; c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(x - w * 0.2, y - h * 0.7); c.lineTo(x + w * 0.05, y - h * 0.2); c.lineTo(x + w * 0.35, y - h * 0.35); c.stroke();
    ell(c, x - w * 0.35, y - h * 0.62, w * 0.28, h * 0.16, -0.3, 'rgba(255,255,255,.35)');
    if (mossy) ell(c, x + w * 0.1, y - h * 0.85, w * 0.42, h * 0.2, 0.1, 'rgba(96,170,52,.75)');
  }
  function rockArt(c, s, v, beach) {
    R.softEll(c, 4 * s, 2 * s, 18 * s, 7 * s, 0.3);
    const kind = v % 3;
    if (kind === 0) boulder(c, 0, -2 * s, 12 * s, 10 * s, v, !beach);
    else if (kind === 1) { boulder(c, -6 * s, -2 * s, 9 * s, 8 * s, v, !beach); boulder(c, 7 * s, 0, 7 * s, 6 * s, v + 3, false); }
    else { boulder(c, 2 * s, -3 * s, 10 * s, 9 * s, v, !beach); boulder(c, -8 * s, 1 * s, 6 * s, 5 * s, v + 5, false); boulder(c, 10 * s, 2 * s, 5 * s, 4 * s, v + 7, false); }
  }
  const sizeOf = (o) => [0.86, 1, 1.15][Math.floor(hash(o.x * 7 + 1, o.y * 3 + 2) * 3)];
  W.drawTree = function (ctx, o, t) {
    const kind = o.kind || 'leafy', v = o.v || 0, s = sizeOf(o);
    const a3 = R.asset(kind === 'pine' ? 'tree|pine|' + (v % 3) : 'tree|leafy|' + (v % 4) + '|' + (Math.floor(v / 4) % 3));
    if (a3) { const [ax, ay] = iso(o.x + 0.5, o.y + 0.5); R.blitScaled(ctx, a3, ax, ay, s, Math.sin(t * 1.1 + o.x * 0.7 + o.y * 1.3) * 0.022); return; }
    const key = 'tree|' + kind + '|' + s + '|' + (kind === 'pine' ? v % 3 : (v % 4) + '|' + (Math.floor(v / 4) % 3));
    const e = R.sprite(key, [-40 * s, (kind === 'pine' ? -86 : -76) * s, 42 * s, 18 * s], (c) => (kind === 'pine' ? pineArt(c, s, v) : leafyArt(c, s, v)));
    const [cx, cy] = iso(o.x + 0.5, o.y + 0.5);
    R.blitSway(ctx, e, cx, cy, Math.sin(t * 1.1 + o.x * 0.7 + o.y * 1.3) * 0.022);
  };
  W.drawBush = function (ctx, o, t) {
    const s = sizeOf(o), v = o.v || 0;
    const a3 = R.asset('bush|' + (v % 6));
    if (a3) { const [ax, ay] = iso(o.x + 0.5, o.y + 0.5); R.blitScaled(ctx, a3, ax, ay, s, Math.sin(t * 1.3 + o.x + o.y) * 0.02); return; }
    const e = R.sprite('bush|' + s + '|' + (v % 6), [-26 * s, -34 * s, 28 * s, 12 * s], (c) => bushArt(c, s, v));
    const [cx, cy] = iso(o.x + 0.5, o.y + 0.5);
    R.blitSway(ctx, e, cx, cy, Math.sin(t * 1.3 + o.x + o.y) * 0.02);
  };
  W.drawRock = function (ctx, o) {
    const s = sizeOf(o), v = o.v || 0;
    const a3 = R.asset('rock|' + (v % 3) + '|' + (o.beach ? 1 : 0));
    if (a3) { const [ax, ay] = iso(o.x + 0.5, o.y + 0.5); R.blitScaled(ctx, a3, ax, ay, s, 0); return; }
    const e = R.sprite('rock|' + s + '|' + (v % 6) + '|' + (o.beach ? 1 : 0), [-24 * s, -26 * s, 26 * s, 12 * s], (c) => rockArt(c, s, v, o.beach));
    const [cx, cy] = iso(o.x + 0.5, o.y + 0.5);
    R.blit(ctx, e, cx, cy);
  };
  R.draw.tree = W.drawTree;
  R.draw.bush = W.drawBush;
  R.draw.rock = W.drawRock;
  R.boundsFor.tree = (o) => { const [cx, cy] = iso(o.x + 0.5, o.y + 0.5); const s = sizeOf(o); return [cx - 28 * s, cy - (o.kind === 'pine' ? 80 : 70) * s, cx + 28 * s, cy + 8]; };
  R.boundsFor.bush = (o) => { const [cx, cy] = iso(o.x + 0.5, o.y + 0.5); return [cx - 22, cy - 30, cx + 22, cy + 8]; };
  R.boundsFor.rock = (o) => { const [cx, cy] = iso(o.x + 0.5, o.y + 0.5); return [cx - 20, cy - 24, cx + 20, cy + 8]; };

  // ---------------------------------------------------------
  //  พุ่มไม้ตัดแต่ง (ต่อกันเป็นแนว)
  // ---------------------------------------------------------
  function hedgeArt(c, m) {
    const x0 = m & 2 ? 0 : 0.14, x1 = m & 1 ? 1 : 0.86, y0 = m & 8 ? 0 : 0.14, y1 = m & 4 ? 1 : 0.86, h = 18;
    R.softPoly(c, [P(x0, y0), P(x1 + 0.3, y0), P(x1 + 0.3, y1 + 0.1), P(x0, y1 + 0.1)], 0.3);
    R.walls(c, x0, y0, x1, y1, 0, h, '#3f9a2c', '#2e7d22', true);
    R.top(c, x0, y0, x1, y1, h, '#6cc443');
    for (let k = 0; k < 40; k++) {
      const u = x0 + hash(k, m + 1) * (x1 - x0), v = y0 + hash(m + 2, k) * (y1 - y0);
      const p = P(u, v, h);
      ell(c, p[0], p[1], 2.6, 1.3, hash(k, 9) * 3, k % 3 ? 'rgba(170,236,110,.55)' : 'rgba(30,90,20,.3)');
    }
    for (let k = 0; k < 14; k++) {
      const left = k % 2 === 0;
      const u = hash(k, m + 4), hh = 3 + hash(m + 5, k) * (h - 6);
      const p = left ? P(x0 + (x1 - x0) * u, y1, hh) : P(x1, y1 - (y1 - y0) * u, hh);
      ell(c, p[0], p[1], 2.4, 1.4, 0.3, 'rgba(20,70,15,.35)');
    }
    // ขอบพุ่มเป็นก้อนใบไม้
    const eL = [P(x0, y1, h), P(x1, y1, h)], eR = [P(x1, y1, h), P(x1, y0, h)];
    [eL, eR].forEach(([A, B], side) => {
      const n = Math.max(4, Math.round(Math.hypot(B[0] - A[0], B[1] - A[1]) / 6));
      for (let k = 0; k <= n; k++) {
        const p = R.lerp(A, B, k / n), j = hash(k, m + side * 5) * 1.6;
        circle(c, p[0], p[1] + 1.6, 3.6 + j * 0.4, side ? '#2c7a22' : '#38922a');
        circle(c, p[0], p[1] - 0.6, 3 + j * 0.3, side ? '#5fb83e' : '#74ca4b');
      }
    });
    const cn = P(x1, y1, h);
    for (let k = 1; k < 5; k++) circle(c, cn[0], cn[1] + k * 3.6, 3.2, k % 2 ? '#3a8f2a' : '#317f24');
    for (let k = 0; k < 4; k++) {
      const p = P(x0 + (x1 - x0) * hash(k, m + 7), y1, 5 + hash(m + 8, k) * 9);
      circle(c, p[0], p[1], 1.4, '#ffe066');
    }
  }
  R.draw.hedge = function (ctx, o) {
    const G = FC.G;
    const has = (dx, dy) => { const n = G.objAt(o.x + dx, o.y + dy); return !!n && n.type === 'hedge'; };
    const m = (has(1, 0) ? 1 : 0) | (has(-1, 0) ? 2 : 0) | (has(0, 1) ? 4 : 0) | (has(0, -1) ? 8 : 0);
    const e = R.sprite('hedge|' + m, [-52, -26, 70, 54], (c) => hedgeArt(c, m));
    const a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
  };

  // ---------------------------------------------------------
  //  รั้วสีขาวรอบแปลงปลูก
  // ---------------------------------------------------------
  function picketRow(c, A, B, n) {
    c.strokeStyle = 'rgba(90,100,115,.35)'; c.lineWidth = 2.4;
    line(c, [A[0], A[1] - 3.2], [B[0], B[1] - 3.2]); line(c, [A[0], A[1] - 8.2], [B[0], B[1] - 8.2]);
    c.strokeStyle = '#eef2f6'; c.lineWidth = 1.7;
    line(c, [A[0], A[1] - 4], [B[0], B[1] - 4]); line(c, [A[0], A[1] - 9], [B[0], B[1] - 9]);
    for (let k = 0; k <= n; k++) {
      const p = R.lerp(A, B, k / n), x = p[0], y = p[1];
      const big = k === 0 || k === n;
      const w = big ? 2.2 : 1.6, ht = big ? 14 : 12;
      fillPoly(c, [[x - w, y + 1], [x + w, y + 1], [x + w, y - ht + 2.5], [x, y - ht], [x - w, y - ht + 2.5]], '#ffffff');
      fillPoly(c, [[x, y + 1], [x + w, y + 1], [x + w, y - ht + 2.5], [x, y - ht]], 'rgba(150,162,180,.45)');
    }
  }
  function fenceArt(c, edges) {
    const ins = 0.035;
    const E = {
      n: [P(ins, ins), P(1 - ins, ins)],
      w: [P(ins, ins), P(ins, 1 - ins)],
      e: [P(1 - ins, ins), P(1 - ins, 1 - ins)],
      s: [P(ins, 1 - ins), P(1 - ins, 1 - ins)],
    };
    edges.forEach((k) => picketRow(c, E[k][0], E[k][1], 6));
  }
  W.drawFence = function (ctx, f, front) {
    const G = FC.G;
    const isF = (dx, dy) => { const n = G.objAt(f.x + dx, f.y + dy); return !!n && n.type === 'field'; };
    const edges = front ? [!isF(1, 0) && 'e', !isF(0, 1) && 's'] : [!isF(0, -1) && 'n', !isF(-1, 0) && 'w'];
    const list = edges.filter(Boolean);
    if (!list.length) return;
    const e = R.sprite('fence|' + list.join(''), [-52, -18, 52, 52], (c) => fenceArt(c, list));
    const a = iso(f.x, f.y);
    R.blit(ctx, e, a[0], a[1]);
  };

  // ---------------------------------------------------------
  //  ท่าเรือ
  // ---------------------------------------------------------
  function pierArt(c, first, last) {
    const x0 = 0.2, x1 = 0.8, h = 12;
    const post = (u, v, under) => {
      const top = P(u, v, h + 5), bot = P(u, v, under ? -10 : 0);
      c.fillStyle = R.lg(c, top[0] - 2.6, 0, top[0] + 2.6, 0, [[0, '#a06a37'], [1, '#5c381a']]);
      rrect(c, top[0] - 2.6, top[1], 5.2, bot[1] - top[1], 1.5); c.fill();
      if (under) {
        const wl = P(u, v, 0);
        c.fillStyle = 'rgba(28,105,175,.5)';
        rrect(c, wl[0] - 2.7, wl[1], 5.4, bot[1] - wl[1] + 0.5, 1.5); c.fill();
      }
      ell(c, top[0], top[1], 2.6, 1.3, 0, '#d09a5e');
    };
    if (!first) { R.softPoly(c, [P(x0, 0, 0), P(x1 + 0.2, 0, 0), P(x1 + 0.2, 1, 0), P(x0, 1, 0)], 0.22); }
    post(x0 + 0.03, 0.12, !first); post(x1 - 0.03, 0.12, !first);
    fillPoly(c, [P(x1, 0, h - 4), P(x1, 1, h - 4), P(x1, 1, h), P(x1, 0, h)], '#7a4c26');
    if (last) fillPoly(c, [P(x0, 1, h - 4), P(x1, 1, h - 4), P(x1, 1, h), P(x0, 1, h)], '#8d5a2f');
    for (let k = 0; k < 6; k++) {
      const a = k / 6 + 0.008, b = (k + 1) / 6 - 0.008;
      const pts = [P(x0, a, h), P(x1, a, h), P(x1, b, h), P(x0, b, h)];
      c.fillStyle = R.vgrad(c, pts, k % 2 ? '#dfa868' : '#d49a5b', k % 2 ? '#c98f52' : '#bf8549');
      poly(c, pts); c.fill();
      c.strokeStyle = 'rgba(110,62,25,.25)'; c.lineWidth = 0.7;
      line(c, P(x0 + 0.05, (a + b) / 2, h), P(x1 - 0.1, (a + b) / 2, h));
    }
    post(x0 + 0.03, 0.88, !first); post(x1 - 0.03, 0.88, !first);
    c.strokeStyle = '#efdcb4'; c.lineWidth = 1.3;
    const r0 = P(x1 - 0.03, 0.12, h + 4), r1 = P(x1 - 0.03, 0.88, h + 4);
    c.beginPath(); c.moveTo(...r0); c.quadraticCurveTo((r0[0] + r1[0]) / 2, (r0[1] + r1[1]) / 2 + 5, ...r1); c.stroke();
    if (last) {
      const lp = P(x0 + 0.03, 0.88, h + 5);
      c.strokeStyle = '#3d3a40'; c.lineWidth = 1.8; line(c, lp, [lp[0], lp[1] - 18]);
      rrect(c, lp[0] - 3.5, lp[1] - 27, 7, 9, 1.5); c.fillStyle = '#ffe58a'; c.fill();
      c.strokeStyle = '#3d3a40'; c.lineWidth = 1.2; c.stroke();
      fillPoly(c, [[lp[0] - 4.5, lp[1] - 27], [lp[0] + 4.5, lp[1] - 27], [lp[0], lp[1] - 31]], '#3d3a40');
    }
  }
  R.draw.pier = function (ctx, o, t) {
    const key = 'pier|' + (o.i === 0 ? 'f' : o.last ? 'l' : 'm');
    const e = R.sprite(key, [-60, -40, 64, 62], (c) => pierArt(c, o.i === 0, o.last));
    if (o.i > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2;
      [[0.23, 0.12], [0.77, 0.12], [0.23, 0.88], [0.77, 0.88]].forEach(([u, v], k) => {
        const p = P(o.x + u, o.y + v);
        const r = 4.5 + ((t * 0.8 + k * 0.25 + o.i * 0.3) % 1) * 5;
        ctx.globalAlpha = 1 - ((t * 0.8 + k * 0.25 + o.i * 0.3) % 1);
        ctx.beginPath(); ctx.ellipse(p[0], p[1], r, r * 0.45, 0, 0, TAU); ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    const a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
  };

  // ---------------------------------------------------------
  //  เรือ (โคลงตามคลื่น)
  // ---------------------------------------------------------
  function boatPlan(cx, cy, k, z) {
    const pts = [], L = 0.92 * k, Wd = 0.33 * k, n = 14;
    const hw = (s) => Wd * (s > 0 ? Math.sqrt(Math.max(0, 1 - s * s)) : 1 - Math.pow(-s, 3) * 0.32);
    for (let i = 0; i <= n; i++) { const s = -1 + (2 * i) / n; pts.push(P(cx + hw(s), cy + s * L, z)); }
    for (let i = n; i >= 0; i--) { const s = -1 + (2 * i) / n; pts.push(P(cx - hw(s), cy + s * L, z)); }
    return pts;
  }
  R.draw.boat = function (ctx, o, t) {
    const cx = o.x + 0.62, cy = o.y + 0.55;
    const bob = Math.sin(t * 1.6) * 1.8;
    const a3 = R.asset('boat');
    if (!a3) fillPoly(ctx, boatPlan(cx, cy, 1.18, 0), 'rgba(15,65,120,.28)');
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.45 + Math.sin(t * 1.6) * 0.2).toFixed(2) + ')';
    ctx.lineWidth = 1.6; R.poly(ctx, boatPlan(cx, cy, 1.1, 0)); ctx.stroke();
    ctx.save();
    ctx.translate(0, -bob);
    if (a3) {
      const [bx, by] = iso(cx, cy);
      R.blit(ctx, a3, bx, by);
      // (0.32.1) เรือประมงจาก Tripo: ยอดเสาสูง 71.8 ที่ cy + 0.246 (ธงห้อยจากยอดเสา)
      const m0 = R.asset('fishboat|0') ? P(cx, cy + 0.246, 41.8) : P(cx, cy + 0.3, 12.7);
      ctx.beginPath(); ctx.moveTo(m0[0] + 1, m0[1] - 30);
      for (let i = 0; i <= 5; i++) ctx.lineTo(m0[0] + 1 + i * 2.4, m0[1] - 30 + Math.sin(t * 5 - i) * 1.2);
      for (let i = 5; i >= 0; i--) ctx.lineTo(m0[0] + 1 + i * 2.4, m0[1] - 24 + Math.sin(t * 5 - i) * 1.2);
      ctx.closePath(); ctx.fillStyle = '#ffd23f'; ctx.fill();
      ctx.restore();
    } else {
    for (let z = 0; z <= 12; z += 1.5) fillPoly(ctx, boatPlan(cx, cy, 1 + z * 0.006, z), z < 7 ? '#c93a2f' : z < 9.5 ? '#fff4e2' : '#de4a3d');
    fillPoly(ctx, boatPlan(cx, cy, 1.09, 12.5), '#7a4c26');
    const deck = boatPlan(cx, cy, 0.9, 12.7);
    ctx.fillStyle = R.vgrad(ctx, deck, '#e0aa6c', '#c98f52'); R.poly(ctx, deck); ctx.fill();
    ctx.strokeStyle = 'rgba(110,62,25,.3)'; ctx.lineWidth = 0.8;
    for (let k = -2; k <= 2; k++) line(ctx, P(cx - 0.22, cy + k * 0.2, 12.8), P(cx + 0.22, cy + k * 0.2, 12.8));
    // ห้องคนขับ
    R.walls(ctx, cx - 0.17, cy - 0.5, cx + 0.17, cy - 0.12, 12.7, 27, '#ffffff', '#dfe6ee', true);
    const win = [P(cx - 0.12, cy - 0.12, 18), P(cx + 0.12, cy - 0.12, 18), P(cx + 0.12, cy - 0.12, 24), P(cx - 0.12, cy - 0.12, 24)];
    fillPoly(ctx, win, '#8fd3f4');
    const rt = [P(cx - 0.22, cy - 0.55, 27), P(cx + 0.22, cy - 0.55, 27), P(cx + 0.22, cy - 0.07, 27), P(cx - 0.22, cy - 0.07, 27)];
    fillPoly(ctx, rt.map((p) => [p[0], p[1] + 2]), '#2f6fb3');
    fillPoly(ctx, rt, '#4a90d9');
    // เสา + ธง
    const m0 = P(cx, cy + 0.3, 12.7);
    ctx.strokeStyle = '#6b4523'; ctx.lineWidth = 2; line(ctx, m0, [m0[0], m0[1] - 30]);
    ctx.beginPath(); ctx.moveTo(m0[0], m0[1] - 30);
    for (let i = 0; i <= 5; i++) ctx.lineTo(m0[0] + i * 2.4, m0[1] - 30 + Math.sin(t * 5 - i) * 1.2);
    for (let i = 5; i >= 0; i--) ctx.lineTo(m0[0] + i * 2.4, m0[1] - 24 + Math.sin(t * 5 - i) * 1.2);
    ctx.closePath(); ctx.fillStyle = '#ffd23f'; ctx.fill();
    // ห่วงยาง
    const lr = P(cx + 0.33, cy - 0.05, 9);
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(lr[0], lr[1], 3.6, 4.2, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#e8453a'; ctx.setLineDash([2.5, 2.5]);
    ctx.beginPath(); ctx.ellipse(lr[0], lr[1], 3.6, 4.2, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    }
    // เชือกผูกเรือกับท่า
    const pp = P(o.x - 0.23, o.y + 0.88, 17), bp = P(cx - 0.25, cy + 0.3, 13 + bob);
    ctx.strokeStyle = 'rgba(235,220,180,.9)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(...pp); ctx.quadraticCurveTo((pp[0] + bp[0]) / 2, Math.max(pp[1], bp[1]) + 6, bp[0], bp[1]); ctx.stroke();
  };
  R.boundsFor.boat = (o) => { const [cx, cy] = iso(o.x + 0.62, o.y + 0.55); return [cx - 52, cy - 60, cx + 52, cy + 26]; };

  // ---------------------------------------------------------
  //  ประภาคาร
  // ---------------------------------------------------------
  function lighthouseArt(c) {
    R.softEll(c, 14, 4, 34, 13, 0.34);
    boulder(c, -12, 4, 12, 8, 3, false); boulder(c, 13, 5, 10, 7, 8, false);
    const by = -2, ty = -100, bw = 15, tw = 9;
    const body = [[-bw, by], [bw, by], [tw, ty], [-tw, ty]];
    c.save(); poly(c, body); c.clip();
    for (let i = 0; i < 6; i++) {
      const y0 = by + (ty - by) * (i / 6), y1 = by + (ty - by) * ((i + 1) / 6);
      c.fillStyle = i % 2 ? '#fff6ea' : '#e2483b';
      c.fillRect(-bw - 2, y1, bw * 2 + 4, y0 - y1 + 0.5);
    }
    c.fillStyle = R.lg(c, -bw, 0, bw, 0, [[0, 'rgba(255,255,255,.28)'], [0.45, 'rgba(255,255,255,0)'], [1, 'rgba(40,10,5,.32)']]);
    c.fillRect(-bw - 2, ty, bw * 2 + 4, by - ty);
    c.restore();
    rrect(c, -4, by - 16, 8, 14, 3); c.fillStyle = '#5a3a22'; c.fill();
    [-52, -76].forEach((y) => { rrect(c, -2.5, y, 5, 7, 1.5); c.fillStyle = '#7ec8ee'; c.fill(); });
    ell(c, 0, ty, 14, 4.5, 0, '#3e3b42');
    c.strokeStyle = '#3e3b42'; c.lineWidth = 1.2;
    for (let k = -2; k <= 2; k++) line(c, [k * 6, ty], [k * 6, ty - 6]);
    line(c, [-13, ty - 6], [13, ty - 6]);
    rrect(c, -7, ty - 18, 14, 12, 2);
    c.fillStyle = R.lg(c, -7, 0, 7, 0, [[0, '#fff7c2'], [1, '#f2c843']]); c.fill();
    c.strokeStyle = '#3e3b42'; c.lineWidth = 1; line(c, [0, ty - 18], [0, ty - 6]);
    c.beginPath(); c.moveTo(-9, ty - 18); c.quadraticCurveTo(0, ty - 33, 9, ty - 18); c.closePath();
    c.fillStyle = R.lg(c, -9, 0, 9, 0, [[0, '#ef5b4c'], [1, '#a92f25']]); c.fill();
    circle(c, 0, ty - 30, 2.2, '#3e3b42');
  }
  R.draw.lighthouse = function (ctx, o, t) {
    const e = R.sprite('lighthouse', [-46, -140, 48, 20], lighthouseArt);
    const [cx, cy] = iso(o.x + 0.5, o.y + 0.5);
    R.blit(ctx, e, cx, cy);
    const g = 0.35 + Math.sin(t * 2) * 0.15;
    ctx.save();
    const rg = ctx.createRadialGradient(cx, cy - 112, 2, cx, cy - 112, 30);
    rg.addColorStop(0, 'rgba(255,240,150,' + g + ')'); rg.addColorStop(1, 'rgba(255,240,150,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy - 112, 30, 0, TAU); ctx.fill();
    ctx.restore();
  };
  R.boundsFor.lighthouse = (o) => { const [cx, cy] = iso(o.x + 0.5, o.y + 0.5); return [cx - 26, cy - 138, cx + 26, cy + 10]; };
})();
