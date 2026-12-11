// =============================================================
//  Farm City - ท่าเรือ (ใหม่ใน 0.25)
//  ท่าเรือประมง (แพปลา) · ท่าเรือสินค้า (ลานท่า ตู้สินค้า เครน) · เรือประมงออกหาปลา · เรือสินค้าเข้าเทียบท่า
//  เรือวาดสดทุกเฟรม ทิศทางเรือจับให้ตรงแกนช่อง (เหมือนอาคาร) จะได้ใช้ R.walls วาดเป็นกล่องได้
//  main.js ใส่เรือลงคิววาดด้วย FC.SEA.items(t) (เรียงลึกตื้นพร้อมของอื่น)
// =============================================================
(function () {
  const D = FC.D, R = FC.R, IS = D.island;
  const { P, iso, fillPoly, line, circle, ell, rrect } = R;
  const shade = R.shade;
  const SEA = (FC.SEA = {});

  function text(ctx, s, x, y, font, col, maxW) {
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = col;
    R.ctext(ctx, s, x, y, maxW);
  }
  // น้ำจริง (เลยชายหาดออกไป) และไม่ใช่ท่าเรือเก่า/เรือเก่า/ประภาคาร
  const blockedSet = () => {
    const S = FC.G.S, b = new Set();
    (S.pier || []).forEach(([x, y]) => b.add(x + ',' + y));
    S.objects.forEach((o) => { if (o.type === 'boat' || o.type === 'lighthouse' || o.type === 'pier') b.add(o.x + ',' + o.y); });
    return b;
  };
  let BLK = null;
  const water = (x, y) => FC.G.edge(x, y) < -1.45 && !BLK.has(Math.floor(x) + ',' + Math.floor(y));
  // ใกล้ท่าเรือเก่า/เรือเก่าไหม (เผื่อขอบ m ช่อง)
  const nearBlk = (x, y, m) => {
    const fx = Math.floor(x), fy = Math.floor(y);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const tx = fx + i, ty = fy + j;
      if (BLK.has(tx + ',' + ty) && x > tx - m && x < tx + 1 + m && y > ty - m && y < ty + 1 + m) return true;
    }
    return false;
  };
  const sea = (x, y) => { const G = FC.G; return !G.isLand(Math.floor(x), Math.floor(y)) && !G.isPond(Math.floor(x), Math.floor(y)); };

  // ---------------------------------------------------------
  //  ฝั่งทะเลของท่าเรือ: ทิศออกทะเล (แกนช่อง) · สะพานไม้/คอนกรีตข้ามหาด · จุดเทียบท่า · ระยะที่แล่นออกไปได้
  // ---------------------------------------------------------
  const GEO = new Map();
  SEA.geo = function (o) {
    const key = o.type + '|' + o.x + '|' + o.y;
    let g = GEO.get(key);
    if (g) return g;
    BLK = blockedSet();
    const cx = o.x + 1, cy = o.y + 1;
    // เลือกทิศ (ตามแกนช่อง) ที่สะพานข้ามหาดสั้นที่สุด และไม่ทับบ้าน ถนน ท่าเรือเก่า
    const G = FC.G, wide = o.type === 'port' ? 0.62 : 0.2;
    const mine = (x, y) => x >= o.x && x < o.x + 2 && y >= o.y && y < o.y + 2;
    let pick = null;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((d) => {
      let k = 1.0;
      while (k < 6.5 && !water(cx + d[0] * (k + 0.3), cy + d[1] * (k + 0.3))) k += 0.1;
      if (k >= 6.5) return;
      const n = [Math.abs(d[1]), Math.abs(d[0])];
      let ok = true;
      for (let s2 = 1.05; s2 <= k + 0.45 && ok; s2 += 0.2) for (const w of [-wide, 0, wide]) {
        const tx = Math.floor(cx + d[0] * s2 + n[0] * w), ty = Math.floor(cy + d[1] * s2 + n[1] * w);
        if (mine(tx, ty)) continue;
        if (nearBlk(cx + d[0] * s2 + n[0] * w, cy + d[1] * s2 + n[1] * w, 0.15) || (G.isLand(tx, ty) && (G.objAt(tx, ty) || G.isPath(tx, ty)))) { ok = false; break; }
      }
      const score = k + (ok ? 0 : 50);
      if (!pick || score < pick.score) pick = { d, k, score };
    });
    const dir = pick ? pick.d : (() => { const a = Math.atan2(cy - IS.cy, cx - IS.cx); return Math.abs(Math.cos(a)) >= Math.abs(Math.sin(a)) ? [Math.sign(Math.cos(a)) || 1, 0] : [0, Math.sign(Math.sin(a)) || 1]; })();
    const k = pick ? pick.k : 2;
    const end = k + 0.45;
    const dock = [cx + dir[0] * end, cy + dir[1] * end];
    // ด้านข้าง: ฝั่งที่เป็นน้ำมากกว่า (เรือจอดเรียงไปทางนั้น)
    let tan = [-dir[1], dir[0]];
    const side = (sg) => { let n = 0; for (let q = 0.5; q <= 3; q += 0.5) if (water(dock[0] + tan[0] * q * sg, dock[1] + tan[1] * q * sg)) n++; return n; };
    if (side(-1) > side(1)) tan = [-tan[0], -tan[1]];
    // แล่นออกไปได้ไกลแค่ไหน (ไม่เกิน 7 ช่อง หยุดก่อนชนเกาะ/ของ/ขอบแผนที่)
    const clear = (p, d, max) => { let r = 0.25; while (r < max && water(p[0] + d[0] * (r + 0.4), p[1] + d[1] * (r + 0.4)) && FC.G.inMap(Math.floor(p[0] + d[0] * r), Math.floor(p[1] + d[1] * r))) r += 0.25; return r; };
    const run = clear(dock, dir, 7);
    g = { dir, tan, dock, run, k0: 1.0, k1: end, cx, cy };
    if (o.type === 'port') {
      // เรือสินค้าจอดขนานฝั่งที่ปลายสะพาน: เลื่อนซ้ายขวาให้พ้นท่าเรือเก่า · เข้าจากฝั่งที่โล่ง
      const fits = (c) => { for (let a = -1.5; a <= 1.5; a += 0.25) for (let b = -0.45; b <= 0.45; b += 0.3) { const x = c[0] + tan[0] * a + dir[0] * b, y = c[1] + tan[1] * a + dir[1] * b; if (!water(x, y) || nearBlk(x, y, 0.3)) return false; } return true; };
      let ship = null;
      for (const off of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2]) {
        for (const out of [0.85, 1.3, 1.8]) {
          const c = [dock[0] + dir[0] * out + tan[0] * off, dock[1] + dir[1] * out + tan[1] * off];
          if (fits(c)) { ship = c; break; }
        }
        if (ship) break;
      }
      g.ship = ship || [dock[0] + dir[0] * 1.2, dock[1] + dir[1] * 1.2];
      const path = (sg) => { const p = [g.ship[0] + tan[0] * sg * 1.6, g.ship[1] + tan[1] * sg * 1.6]; return clear(p, [tan[0] * sg, tan[1] * sg], 8); };
      const pa = path(1), pb = path(-1);
      g.inSide = pa >= pb ? 1 : -1;            // เข้ามาจากด้านไหน (ตามแนวฝั่ง)
      g.inRun = Math.max(pa, pb) >= 5 ? 9 : 0;  // 0 = ทางตามฝั่งไม่โล่ง → แล่นเข้ามาจากทะเลตรง ๆ
    }
    GEO.set(key, g);
    return g;
  };
  SEA.reset = () => GEO.clear();
  // สะพานข้ามหาด (ไม้สำหรับท่าเรือประมง คอนกรีตกว้างสำหรับท่าเรือสินค้า)
  SEA.drawJetty = (ctx, o, g) => drawJetty(ctx, o, g); // (0.36) ท่าเรือสำราญใช้สะพานคอนกรีตแบบท่าเรือสินค้า
  function drawJetty(ctx, o, g) {
    const wide = o.type === 'port' ? 0.62 : 0.2, d = g.dir, n = [Math.abs(d[1]), Math.abs(d[0])];
    const a = [g.cx + d[0] * g.k0, g.cy + d[1] * g.k0], b = [g.cx + d[0] * g.k1, g.cy + d[1] * g.k1];
    const x0 = Math.min(a[0], b[0]) - n[0] * wide, x1 = Math.max(a[0], b[0]) + n[0] * wide;
    const y0 = Math.min(a[1], b[1]) - n[1] * wide, y1 = Math.max(a[1], b[1]) + n[1] * wide;
    if (o.type === 'port') {
      R.walls(ctx, x0, y0, x1, y1, -6, 6, '#a9afb6', '#949ba3', true);
      R.top(ctx, x0, y0, x1, y1, 6, '#cdd2d7');
      ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]);
      line(ctx, P(a[0], a[1], 6), P(b[0], b[1], 6));
      ctx.setLineDash([]);
      for (let s = 0.2; s < 1; s += 0.4) { const p = [a[0] + (b[0] - a[0]) * s + n[0] * (wide - 0.08), a[1] + (b[1] - a[1]) * s + n[1] * (wide - 0.08)]; const q = P(p[0], p[1], 6); circle(ctx, q[0], q[1] - 2, 2.4, '#3a3a44'); }
      return;
    }
    // เสาไม้
    for (let s = 0; s <= 1.0001; s += 0.34) {
      [-1, 1].forEach((sg) => {
        const p = [a[0] + (b[0] - a[0]) * s + n[0] * wide * sg, a[1] + (b[1] - a[1]) * s + n[1] * wide * sg];
        const q0 = P(p[0], p[1], -6), q1 = P(p[0], p[1], 6);
        ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 2.2; line(ctx, q0, q1);
      });
    }
    R.walls(ctx, x0, y0, x1, y1, 3, 5, '#a8794a', '#8c6238', true);
    R.top(ctx, x0, y0, x1, y1, 5, '#c99a63');
    ctx.strokeStyle = 'rgba(110,70,35,.4)'; ctx.lineWidth = 0.8;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let s = 0.18; s < len; s += 0.18) {
      const p = [a[0] + d[0] * s, a[1] + d[1] * s];
      line(ctx, P(p[0] - n[0] * wide, p[1] - n[1] * wide, 5), P(p[0] + n[0] * wide, p[1] + n[1] * wide, 5));
    }
  }

  // ---------------------------------------------------------
  //  เรือ: กล่องตามแกน (len ตามทิศ h · wid ด้านข้าง) ที่จุด (gx, gy) ลอยขึ้นลง z
  // ---------------------------------------------------------
  function box(c, gx, gy, h, len, wid, z0, z1, cl, cr, top) {
    const ax = h[0] ? len / 2 : wid / 2, ay = h[0] ? wid / 2 : len / 2;
    R.walls(c, gx - ax, gy - ay, gx + ax, gy + ay, z0, z1, cl, cr, true);
    if (top) R.top(c, gx - ax, gy - ay, gx + ax, gy + ay, z1, top);
  }
  // หัวเรือแหลม: สามเหลี่ยมบนดาดฟ้าที่ปลายด้าน h
  function bow(c, gx, gy, h, len, wid, z, col) {
    const tip = [gx + h[0] * (len / 2 + wid * 0.55), gy + h[1] * (len / 2 + wid * 0.55)];
    const n = [-h[1], h[0]];
    const a = [gx + h[0] * len / 2 + n[0] * wid / 2, gy + h[1] * len / 2 + n[1] * wid / 2];
    const b = [gx + h[0] * len / 2 - n[0] * wid / 2, gy + h[1] * len / 2 - n[1] * wid / 2];
    fillPoly(c, [P(a[0], a[1], 0), P(tip[0], tip[1], 0), P(tip[0], tip[1], z), P(a[0], a[1], z)], shade(col, 0.82));
    fillPoly(c, [P(b[0], b[1], 0), P(tip[0], tip[1], 0), P(tip[0], tip[1], z), P(b[0], b[1], z)], shade(col, 0.95));
    fillPoly(c, [P(a[0], a[1], z), P(tip[0], tip[1], z), P(b[0], b[1], z)], shade(col, 1.15));
  }
  function wake(c, gx, gy, h, len, t, k) {
    const bx = gx - h[0] * len * 0.62, by = gy - h[1] * len * 0.62;
    for (let i = 0; i < 3; i++) {
      const ph = (t * 1.6 + i / 3 + k * 0.17) % 1;
      const q = P(bx - h[0] * ph * 0.8, by - h[1] * ph * 0.8, 0);
      c.globalAlpha = (1 - ph) * 0.55;
      ell(c, q[0], q[1], 5 + ph * 9, 2 + ph * 3, 0, '#ffffff');
    }
    c.globalAlpha = 1;
  }
  const BOAT_COL = ['#d9483c', '#3f7fc2', '#3e9a57'];
  // (0.32.1) เรือจาก Tripo: ภาพละทิศ r = 0:+x 1:+y 2:−x 3:−y (studio/models.js HEAD)
  const dirIdx = (h) => (h[0] > 0.5 ? 0 : h[1] > 0.5 ? 1 : h[0] < -0.5 ? 2 : 3);
  // เรือสินค้า: ดาดฟ้าสูง (พิกเซล) · ช่วงดาดฟ้าตามแนวลำ (จากศูนย์กลาง บวก = หัวเรือ) · ตู้ต่อแถว · ยาวตู้ · ห่างข้าง · ปล่องควัน [ตามแนวลำ, สูง]
  const SHIP3 = {
    s: { deck: 19.9, a0: -0.3, a1: 1.07, n: 3, cl: 0.38, side: 0.18, fun: [-0.834, 58.5] },
    b: { deck: 22.9, a0: -0.34, a1: 1.23, n: 4, cl: 0.36, side: 0.21, fun: [-0.959, 67.3] },
  };
  function drawBoat3(ctx, a3, b, t) {
    const z = b.bob, h = b.h;
    ctx.save();
    ctx.translate(0, -z);
    const w = P(b.gx, b.gy, 0);
    ell(ctx, w[0], w[1] + z + 2, 20, 7, 0, 'rgba(15,65,120,.25)');
    if (b.moving) wake(ctx, b.gx, b.gy, h, 0.62, t, b.k);
    R.blit(ctx, a3, w[0], w[1]);
    if (b.fishing) { // ตาข่ายจากยอดเสาหย่อนลงน้ำ
      const m1 = P(b.gx + h[0] * 0.11, b.gy + h[1] * 0.11, 31), e = P(b.gx + b.n[0] * 0.45, b.gy + b.n[1] * 0.45, 0);
      ctx.strokeStyle = 'rgba(60,90,70,.7)'; ctx.lineWidth = 1; line(ctx, m1, e);
      circle(ctx, e[0], e[1], 2.2, 'rgba(255,255,255,.75)');
    }
    ctx.restore();
  }
  function drawBoat(ctx, b, t) {
    const a3 = R.asset('fishboat|' + dirIdx(b.h));
    if (a3) return drawBoat3(ctx, a3, b, t);
    const z = b.bob, h = b.h, col = BOAT_COL[b.k % 3];
    ctx.save();
    ctx.translate(0, -z);
    const w = P(b.gx, b.gy, 0);
    ell(ctx, w[0], w[1] + z + 2, 20, 7, 0, 'rgba(15,65,120,.25)');
    if (b.moving) wake(ctx, b.gx, b.gy, h, 0.62, t, b.k);
    box(ctx, b.gx, b.gy, h, 0.62, 0.3, 0, 5, col, shade(col, 0.85), '#e9d9b8');
    bow(ctx, b.gx, b.gy, h, 0.62, 0.3, 5, col);
    // ห้องคนขับท้ายเรือ + เสา
    const sx = b.gx - h[0] * 0.14, sy = b.gy - h[1] * 0.14;
    box(ctx, sx, sy, h, 0.2, 0.2, 5, 13, '#f6f2e8', '#ddd6c6', '#3f7fc2');
    const m0 = P(b.gx + h[0] * 0.12, b.gy + h[1] * 0.12, 5), m1 = P(b.gx + h[0] * 0.12, b.gy + h[1] * 0.12, 22);
    ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 1.4; line(ctx, m0, m1);
    if (b.fishing) { // ตาข่ายหย่อนลงน้ำ
      const e = P(b.gx + b.n[0] * 0.45, b.gy + b.n[1] * 0.45, 0);
      ctx.strokeStyle = 'rgba(60,90,70,.7)'; ctx.lineWidth = 1; line(ctx, m1, e);
      circle(ctx, e[0], e[1], 2.2, 'rgba(255,255,255,.75)');
    }
    ctx.restore();
  }

  const CONT = ['#d9483c', '#3f7fc2', '#3e9a57', '#f0a030', '#e8c440', '#8a5cc0'];
  // (0.27) เรือลำใหญ่ (เลเวล 14 ขึ้นไป): ยาวขึ้น กว้างขึ้น ตู้สินค้า 3 ชั้น ตัวเรือสีเขียวเข้ม
  function drawShip3(ctx, a3, s, t) {
    const big = !!s.big, z = s.bob, h = s.h, L = big ? 3.3 : 2.5, Wd = big ? 0.92 : 0.78, r = dirIdx(h), C3 = SHIP3[big ? 'b' : 's'];
    ctx.save();
    ctx.translate(0, -z);
    const w = P(s.gx, s.gy, 0);
    ell(ctx, w[0], w[1] + z + 4, big ? 92 : 70, big ? 28 : 22, 0, 'rgba(15,65,120,.25)');
    if (s.moving) wake(ctx, s.gx, s.gy, h, L, t, 0);
    R.blit(ctx, a3, w[0], w[1]);
    // ตู้สินค้าบนดาดฟ้าตามที่ส่งขึ้นเรือแล้ว (เรียงลึกตื้น)
    const n = [-h[1], h[0]], parts = [];
    const nA = C3.n, nB = 2, nL = big ? 3 : 2, step = (C3.a1 - C3.a0) / nA;
    const nC = Math.round(s.fill * nA * nB * nL);
    let i = 0;
    for (let layer = 0; layer < nL && i < nC; layer++)
      for (let a = 0; a < nA && i < nC; a++)
        for (let b = 0; b < nB && i < nC; b++, i++) {
          const along = C3.a0 + (a + 0.5) * step, side = (b - 0.5) * 2 * C3.side;
          parts.push({ gx: s.gx + h[0] * along + n[0] * side, gy: s.gy + h[1] * along + n[1] * side, z0: C3.deck + layer * 8, col: CONT[(i + s.id) % CONT.length] });
        }
    parts.sort((p, q) => (p.gx + p.gy) - (q.gx + q.gy) || p.z0 - q.z0);
    parts.forEach((p) => box(ctx, p.gx, p.gy, h, C3.cl, 0.3, p.z0, p.z0 + 8, p.col, shade(p.col, 0.82), shade(p.col, 1.12)));
    // ท้ายเรืออยู่ใกล้กล้อง (ทิศ −x, −y): วาดห้องบังคับเรือทับตู้อีกชั้น
    const br = (r === 2 || r === 3) && R.asset('cargoship|' + (big ? 'b' : 's') + '|br|' + r);
    if (br) R.blit(ctx, br, w[0], w[1]);
    // ควันจากปล่อง
    if (s.moving || s.docked) {
      const ch2 = P(s.gx + h[0] * C3.fun[0], s.gy + h[1] * C3.fun[0], C3.fun[1]);
      for (let k = 0; k < 3; k++) {
        const ph = (t * 0.4 + k / 3) % 1;
        ctx.globalAlpha = (1 - ph) * 0.4;
        circle(ctx, ch2[0] + ph * 10, ch2[1] - ph * 22, 3 + ph * 6, '#e6e3dd');
      }
      ctx.globalAlpha = 1;
    }
    // ชื่อเรือข้างลำ
    if (s.name) {
      const q = P(s.gx + n[0] * Wd / 2, s.gy + n[1] * Wd / 2, 10);
      text(ctx, s.name.replace(/^เรือ/, ''), q[0], q[1], '600 6.5px Mitr, sans-serif', '#ffffff', 60);
    }
    ctx.restore();
  }
  function drawShip(ctx, s, t) {
    const a3 = R.asset('cargoship|' + (s.big ? 'b' : 's') + '|' + dirIdx(s.h));
    if (a3) return drawShip3(ctx, a3, s, t);
    const big = !!s.big, z = s.bob, h = s.h, L = big ? 3.3 : 2.5, Wd = big ? 0.92 : 0.78;
    const HULL = big ? ['#1f5b4a', '#17463a'] : ['#24466e', '#1b3656'];
    ctx.save();
    ctx.translate(0, -z);
    const w = P(s.gx, s.gy, 0);
    ell(ctx, w[0], w[1] + z + 4, big ? 92 : 70, big ? 28 : 22, 0, 'rgba(15,65,120,.25)');
    if (s.moving) wake(ctx, s.gx, s.gy, h, L, t, 0);
    box(ctx, s.gx, s.gy, h, L, Wd, 0, 4, '#b3362c', '#932a22');
    box(ctx, s.gx, s.gy, h, L, Wd, 4, 12, HULL[0], HULL[1], '#c9c2b2');
    bow(ctx, s.gx, s.gy, h, L, Wd, 12, HULL[0]);
    // ของบนเรือ: ตู้สินค้าตามที่ส่งขึ้นเรือแล้ว + ห้องบังคับเรือท้ายเรือ (เรียงลึกตื้น)
    const n = [-h[1], h[0]], parts = [];
    const nA = big ? 4 : 3, nB = big ? 2 : 2, nL = big ? 3 : 2;
    const nC = Math.round(s.fill * nA * nB * nL);
    let i = 0;
    for (let layer = 0; layer < nL && i < nC; layer++)
      for (let a = 0; a < nA && i < nC; a++)
        for (let b = 0; b < nB && i < nC; b++, i++) {
          const along = (big ? 0.12 : 0.35) + a * 0.42, side = (b - 0.5) * (big ? 0.42 : 0.36);
          parts.push({ gx: s.gx + h[0] * along + n[0] * side, gy: s.gy + h[1] * along + n[1] * side, z0: 12 + layer * 8, col: CONT[(i + s.id) % CONT.length], c: true });
        }
    parts.push({ gx: s.gx - h[0] * (big ? 1.18 : 0.82), gy: s.gy - h[1] * (big ? 1.18 : 0.82), z0: 12, bridge: true });
    parts.sort((p, q) => (p.gx + p.gy) - (q.gx + q.gy) || p.z0 - q.z0);
    parts.forEach((p) => {
      if (p.bridge) {
        box(ctx, p.gx, p.gy, h, 0.42, 0.62, 12, 30, '#f6f4ee', '#dcd8cc', '#e9e6dc');
        box(ctx, p.gx, p.gy, h, 0.3, 0.5, 30, 36, '#f6f4ee', '#dcd8cc', '#c94a3c');
        const q = P(p.gx + h[0] * 0.21 + 0.02, p.gy + h[1] * 0.21 + 0.02, 24);
        ctx.fillStyle = '#4a6f96'; ctx.fillRect(q[0] - 6, q[1] - 2, 12, 3);
        // (0.29) หน้าต่างกลมข้างห้องบังคับเรือ · ห่วงชูชีพ · เสาเรดาร์หมุน
        for (let k = 0; k < 3; k++) { const w2 = P(p.gx + n[0] * 0.31 + h[0] * (k - 1) * 0.12, p.gy + n[1] * 0.31 + h[1] * (k - 1) * 0.12, 19); circle(ctx, w2[0], w2[1], 1.7, '#3d5f84'); circle(ctx, w2[0] - 0.5, w2[1] - 0.5, 0.6, '#cfe6ff'); }
        { const lr = P(p.gx + n[0] * 0.31 + h[0] * 0.17, p.gy + n[1] * 0.31 + h[1] * 0.17, 25); circle(ctx, lr[0], lr[1], 2.6, '#f06a2a'); circle(ctx, lr[0], lr[1], 1.2, '#f6f4ee'); }
        { const m0 = P(p.gx + h[0] * 0.08, p.gy + h[1] * 0.08, 36), m1 = P(p.gx + h[0] * 0.08, p.gy + h[1] * 0.08, 44); ctx.strokeStyle = '#6b7078'; ctx.lineWidth = 1.2; line(ctx, m0, m1); const ra = t * 2.2 + s.id; ctx.lineWidth = 1.6; line(ctx, [m1[0] - Math.cos(ra) * 4, m1[1] - Math.sin(ra) * 1.2], [m1[0] + Math.cos(ra) * 4, m1[1] + Math.sin(ra) * 1.2]); }
        const ch = P(p.gx - h[0] * 0.05, p.gy - h[1] * 0.05, 36), ch2 = P(p.gx - h[0] * 0.05, p.gy - h[1] * 0.05, 46);
        ctx.strokeStyle = '#3a3a44'; ctx.lineWidth = 5; line(ctx, ch, ch2);
        if (s.moving || s.docked) {
          for (let k = 0; k < 3; k++) {
            const ph = (t * 0.4 + k / 3) % 1;
            ctx.globalAlpha = (1 - ph) * 0.4;
            circle(ctx, ch2[0] + ph * 10, ch2[1] - ph * 22, 3 + ph * 6, '#e6e3dd');
          }
          ctx.globalAlpha = 1;
        }
      } else box(ctx, p.gx, p.gy, h, 0.38, 0.3, p.z0, p.z0 + 8, p.col, shade(p.col, 0.82), shade(p.col, 1.12));
    });
    // ชื่อเรือข้างลำ
    if (s.name) {
      const q = P(s.gx + n[0] * Wd / 2, s.gy + n[1] * Wd / 2, 8);
      text(ctx, s.name.replace(/^เรือ/, ''), q[0], q[1], '600 6.5px Mitr, sans-serif', '#ffffff', 60);
    }
    ctx.restore();
  }

  // ---------------------------------------------------------
  //  เรือที่จะวาดตอนนี้ (main.js เรียงลึกตื้นพร้อมของอื่น)
  // ---------------------------------------------------------
  const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
  const smooth01 = (v, a, b) => ease((v - a) / (b - a));
  SEA.items = function (t) {
    const G = FC.G, S = G && G.S;
    if (!S) return [];
    const out = [];
    const tw = S.town, f = tw.time / D.DAY_LEN, F = D.fishing;
    const jetty = (o, g) => { const e = [g.cx + g.dir[0] * g.k1, g.cy + g.dir[1] * g.k1], m = [g.cx + g.dir[0] * 1.2, g.cy + g.dir[1] * 1.2]; out.push({ d: (Math.min(e[0] + e[1], m[0] + m[1]) - 1.5) * 10, gx: e[0], gy: e[1], sea: (ctx) => drawJetty(ctx, o, g) }); };
    S.objects.forEach((o) => {
      if (o.type !== 'fishery') return;
      const g = SEA.geo(o);
      jetty(o, g);
      const crew = G.workersAt(o).filter((c) => !G.isSick(c)).length;
      for (let k = 0; k < D.jobs.fishery.slots; k++) {
        const home = [g.dock[0] + g.tan[0] * (0.55 + k * 0.62) - g.dir[0] * 0.15, g.dock[1] + g.tan[1] * (0.55 + k * 0.62) - g.dir[1] * 0.15];
        const far = Math.max(0, Math.min(g.run - 0.5, 2.4 + k * 0.9));
        const spot = [g.dock[0] + g.dir[0] * far + g.tan[0] * (k - 0.5) * 1.1, g.dock[1] + g.dir[1] * far + g.tan[1] * (k - 0.5) * 1.1];
        let u = 0, moving = false, h = g.dir, fishing = false;
        if (k < crew && far > 1.2) {
          if (f >= F.out && f < F.there) { u = smooth01(f, F.out, F.there); moving = true; }
          else if (f >= F.there && f < F.back) { u = 1; fishing = true; h = g.tan; }
          else if (f >= F.back && f < F.home) { u = 1 - smooth01(f, F.back, F.home); moving = true; h = [-g.dir[0], -g.dir[1]]; }
        }
        const gx = home[0] + (spot[0] - home[0]) * u, gy = home[1] + (spot[1] - home[1]) * u;
        out.push({ d: (gx + gy - 1) * 10 + 4, gx, gy, sea: (ctx) => drawBoat(ctx, { gx, gy, h, n: g.dir, k: k + o.id, moving, fishing, bob: Math.sin(t * 2.2 + k * 1.7 + o.id) * 1.3 }, t) });
      }
    });
    const port = G.portObj && G.portObj();
    const ps = S.port;
    if (port) {
      const g = SEA.geo(port);
      jetty(port, g);
      const at = g.ship, P2 = D.port, clock = tw.clock;
      const add = (gx, gy, s) => out.push({ d: (gx + gy - 1) * 10 + 3, gx, gy, sea: (ctx) => drawShip(ctx, Object.assign({ gx, gy, h: g.tan, bob: Math.sin(t * 1.3) * 1.2 }, s), t) });
      const sh = ps && ps.ship;
      // แล่นตามแนวฝั่ง (ถ้าทางโล่ง) ไม่งั้นแล่นเข้ามาจากทะเลตรง ๆ
      const far = (sg) => (g.inRun ? [at[0] + g.tan[0] * sg * 9 + g.dir[0] * 2, at[1] + g.tan[1] * sg * 9 + g.dir[1] * 2] : [at[0] + g.dir[0] * Math.max(2, g.run), at[1] + g.dir[1] * Math.max(2, g.run)]);
      const head = (sg) => (g.inRun ? [-g.tan[0] * sg, -g.tan[1] * sg] : g.tan);
      if (sh) {
        const u = smooth01(clock - sh.arrive, 0, P2.sail), from = far(g.inSide);
        const gx = from[0] + (at[0] - from[0]) * u, gy = from[1] + (at[1] - from[1]) * u;
        const tot = sh.want.reduce((a, w) => a + w.qty, 0), got = sh.want.reduce((a, w) => a + w.got, 0);
        const onTruck = FC.T && FC.T.cargoPending ? FC.T.cargoPending(sh.id) : 0; // (0.26) ของที่รถบรรทุกยังขนมาไม่ถึง ยังไม่ขึ้นตู้บนเรือ
        add(gx, gy, { id: sh.id, name: sh.name, big: sh.big, fill: tot ? Math.max(0, got - onTruck) / tot : 0, moving: u < 1, docked: u >= 1, h: head(g.inSide) });
      } else if (ps && ps.gone && clock - ps.gone.at < P2.sail) {
        const u = smooth01(clock - ps.gone.at, 0, P2.sail), to = far(-g.inSide);
        add(at[0] + (to[0] - at[0]) * u, at[1] + (to[1] - at[1]) * u, { id: 0, big: ps.gone.big, fill: ps.gone.full, moving: true, h: head(g.inSide) });
      }
    }
    return out;
  };

  // ---------------------------------------------------------
  //  ท่าเรือประมง (2×2): ลานไม้ แพปลา ลังปลา ราวตากปลา กองอวน
  // ---------------------------------------------------------
  function fisheryArt(c) {
    R.softPoly(c, [P(0.1, 0.1), P(2.3, 0.2), P(2.3, 2.1), P(0.1, 1.95)], 0.25);
    R.walls(c, 0.04, 0.04, 1.96, 1.96, 0, 4, '#a8794a', '#8c6238', true);
    R.top(c, 0.04, 0.04, 1.96, 1.96, 4, '#c99a63');
    c.strokeStyle = 'rgba(110,70,35,.35)'; c.lineWidth = 1;
    for (let i = 1; i < 8; i++) line(c, P(0.04 + i * 0.24, 0.04, 4), P(0.04 + i * 0.24, 1.96, 4));
    // แพปลา (ร้านรับซื้อปลา)
    const x0 = 0.18, y0 = 0.16, x1 = 1.08, y1 = 1.02, H = 28, rh = 16;
    R.walls(c, x0, y0, x1, y1, 4, H, '#f3efe6', '#dcd5c6');
    const ym = (y0 + y1) / 2, ov = 0.08;
    const R1 = P(x0 - ov, ym, H + rh), R2 = P(x1 + ov, ym, H + rh);
    fillPoly(c, [P(x1, y1, H), P(x1, y0, H), P(x1, ym, H + rh)], '#e7e0d0');
    fillPoly(c, [P(x0 - ov, y1 + ov, H - 2), P(x1 + ov, y1 + ov, H - 2), R2, R1], '#3f7fc2');
    c.strokeStyle = '#2d5f95'; c.lineWidth = 2.5; line(c, R1, R2);
    fillPoly(c, [P(0.42, y1, 4), P(0.78, y1, 4), P(0.78, y1, 21), P(0.42, y1, 21)], '#5a8fc4');
    // ห่วงชูชีพบนผนังด้านขวา
    const rg = P(x1, 0.45, 18);
    c.strokeStyle = '#e8463c'; c.lineWidth = 3; c.beginPath(); c.ellipse(rg[0], rg[1], 4, 5, 0, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.setLineDash([2.5, 3]); c.beginPath(); c.ellipse(rg[0], rg[1], 4, 5, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    // กองอวน
    const nt = P(1.55, 0.42, 4);
    ell(c, nt[0], nt[1] - 3, 15, 7, 0, '#3e8a5a');
    ell(c, nt[0] - 2, nt[1] - 6, 10, 5, 0, '#4fa56b');
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 0.8;
    for (let i = -2; i <= 2; i++) line(c, [nt[0] + i * 4 - 4, nt[1] - 9], [nt[0] + i * 4 + 4, nt[1]]);
    // ราวตากปลา
    const a0 = P(0.3, 1.5, 4), a1 = P(0.3, 1.5, 22), b0 = P(1.1, 1.5, 4), b1 = P(1.1, 1.5, 22);
    c.strokeStyle = '#7a5530'; c.lineWidth = 2; line(c, a0, a1); line(c, b0, b1);
    c.lineWidth = 1; line(c, a1, b1);
    for (let i = 1; i < 6; i++) {
      const q = [a1[0] + (b1[0] - a1[0]) * i / 6, a1[1] + (b1[1] - a1[1]) * i / 6];
      ell(c, q[0], q[1] + 5, 2.2, 4.5, 0, i % 2 ? '#e8a35c' : '#d78f48');
    }
    // ลังปลา
    [[1.3, 1.3], [1.6, 1.3], [1.45, 1.62]].forEach(([gx, gy], i) => {
      R.walls(c, gx, gy, gx + 0.24, gy + 0.22, 4, 11, '#4a8fd0', '#3a74ad', true);
      R.top(c, gx, gy, gx + 0.24, gy + 0.22, 11, '#9fc7ea');
      const q = P(gx + 0.12, gy + 0.11, 11);
      ell(c, q[0] - 2, q[1], 4, 1.6, 0.4, '#d9e2ea'); ell(c, q[0] + 2, q[1] + 1, 4, 1.6, -0.3, i ? '#c6d0da' : '#e86f58');
    });
  }
  R.draw.fishery = function (ctx, o) {
    const e = R.sprite('fishery', [-110, -110, 150, 110], fisheryArt);
    const a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
    // (0.32) ภาพ 3D จาก Tripo: ป้ายตั้งหน้าท่า (แบบอาคารราชการ)
    const sg = e.asset ? P(o.x + 0.48, o.y + 1.893, 10.5) : P(o.x + 0.62, o.y + 1.02, 25);
    ctx.save();
    ctx.translate(sg[0], sg[1]);
    ctx.transform(1, 0.5, 0, 1, 0, 0);
    text(ctx, 'แพปลา', 0, 0, `600 ${e.asset ? 5.6 : 7.5}px Mitr, sans-serif`, '#2d5f95', e.asset ? 31 : 30);
    ctx.restore();
  };
  R.boundsFor.fishery = (o) => {
    const l = P(o.x, o.y + 2)[0], r = P(o.x + 2, o.y)[0];
    return [l, P(o.x + 0.6, o.y + 0.6, 48)[1], r, P(o.x + 2, o.y + 2)[1]];
  };

  // ---------------------------------------------------------
  //  ท่าเรือสินค้า (2×2): ลานคอนกรีต โกดัง ตู้สินค้า เครน · มีเรือรอ = ป้ายเรือเด้งเหนือท่า
  // ---------------------------------------------------------
  function portArt(c) {
    R.softPoly(c, [P(0.1, 0.1), P(2.3, 0.2), P(2.3, 2.1), P(0.1, 1.95)], 0.25);
    R.walls(c, 0.03, 0.03, 1.97, 1.97, 0, 6, '#b9bec4', '#a2a8af', true);
    R.top(c, 0.03, 0.03, 1.97, 1.97, 6, '#d5d9dd');
    c.strokeStyle = '#f2c230'; c.lineWidth = 1.6; c.setLineDash([5, 4]);
    line(c, P(0.12, 1.88, 6), P(1.88, 1.88, 6)); line(c, P(1.88, 0.12, 6), P(1.88, 1.88, 6));
    c.setLineDash([]);
    // โกดังท่าเรือ
    R.walls(c, 0.14, 0.14, 0.92, 1.0, 6, 30, '#e7e2d6', '#cfc8b8');
    R.top(c, 0.14, 0.14, 0.92, 1.0, 30, '#8fa0b0');
    fillPoly(c, [P(0.32, 1.0, 6), P(0.74, 1.0, 6), P(0.74, 1.0, 22), P(0.32, 1.0, 22)], '#6f7e8c');
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1;
    for (let k = 1; k < 4; k++) line(c, P(0.32, 1.0, 6 + k * 4), P(0.74, 1.0, 6 + k * 4));
    // ตู้สินค้าซ้อนกัน
    const cols = ['#d9483c', '#3f7fc2', '#3e9a57', '#f0a030', '#e8c440', '#8a5cc0'];
    let i = 0;
    for (let z = 0; z < 2; z++)
      [[1.1, 0.16], [1.1, 0.5], [1.5, 0.16], [1.5, 0.5]].forEach(([gx, gy]) => {
        if (z === 1 && gx > 1.4 && gy > 0.4) return;
        const col = cols[i++ % cols.length], h0 = 6 + z * 10;
        R.walls(c, gx, gy, gx + 0.36, gy + 0.3, h0, h0 + 10, col, shade(col, 0.82), true);
        R.top(c, gx, gy, gx + 0.36, gy + 0.3, h0 + 10, shade(col, 1.12));
      });
    // เครน
    R.walls(c, 1.48, 1.42, 1.6, 1.54, 6, 78, '#f2b632', '#d99a1d');
    c.strokeStyle = 'rgba(120,80,10,.5)'; c.lineWidth = 0.8;
    for (let z = 14; z < 76; z += 8) line(c, P(1.48, 1.54, z), P(1.6, 1.54, z + 6));
    const top = P(1.54, 1.48, 80), j1 = P(1.54, 0.2, 80), j2 = P(1.54, 1.95, 80);
    c.strokeStyle = '#e0a222'; c.lineWidth = 4; line(c, j1, j2);
    c.strokeStyle = '#f2b632'; c.lineWidth = 2; line(c, [top[0], top[1] - 8], j1); line(c, [top[0], top[1] - 8], j2);
    R.walls(c, 1.42, 1.36, 1.66, 1.6, 74, 84, '#f6f2e8', '#ddd6c6');
    R.top(c, 1.42, 1.36, 1.66, 1.6, 84, '#e8463c');
    const hk = P(1.54, 0.42, 80), hb = P(1.54, 0.42, 46);
    c.strokeStyle = '#3a3a44'; c.lineWidth = 1; line(c, hk, hb);
    R.walls(c, 1.36, 0.3, 1.72, 0.56, 36, 46, '#3f7fc2', '#2f63a0', true);
    R.top(c, 1.36, 0.3, 1.72, 0.56, 46, '#6fa6dc');
  }
  R.draw.port = function (ctx, o, t) {
    const e = R.sprite('port', [-110, -150, 160, 110], portArt);
    const a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
    // (0.32.1) ภาพ 3D จาก Tripo: ป้ายตั้งหน้าท่า (แบบอาคารราชการ)
    const sg = e.asset ? P(o.x + 0.48, o.y + 1.893, 10.5) : P(o.x + 0.53, o.y + 1.0, 26);
    ctx.save();
    ctx.translate(sg[0], sg[1]);
    ctx.transform(1, 0.5, 0, 1, 0, 0);
    text(ctx, e.asset ? 'ท่าเรือสินค้า' : 'ท่าเรือ', 0, 0, `600 ${e.asset ? 5.6 : 7.5}px Mitr, sans-serif`, '#44515e', e.asset ? 31 : 30);
    ctx.restore();
    // มีเรือรอรับของ: ป้ายเรือเด้งเหนือท่า (เหมือนกระดานคำสั่งซื้อ)
    const G = FC.G, sh = o.id && G && G.S && G.S.port && G.S.port.ship;
    if (sh && !sh.done) {
      const c = P(o.x + 1, o.y + 1, 104), bob = Math.sin(t * 3) * 2.5;
      rrect(ctx, c[0] - 17, c[1] - 17 + bob, 34, 32, 11); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = '#2f7fd0'; ctx.lineWidth = 2.5; ctx.stroke();
      fillPoly(ctx, [[c[0] - 5, c[1] + 14 + bob], [c[0] + 5, c[1] + 14 + bob], [c[0], c[1] + 21 + bob]], '#ffffff');
      ctx.save(); ctx.translate(c[0] - 13, c[1] - 14 + bob); R.drawIcon(ctx, 'ship', 26); ctx.restore();
    }
  };
  R.boundsFor.port = (o) => {
    const l = P(o.x, o.y + 2)[0], r = P(o.x + 2, o.y)[0];
    return [l, P(o.x + 1.54, o.y + 1.48, 92)[1], r + 8, P(o.x + 2, o.y + 2)[1]];
  };
})();
