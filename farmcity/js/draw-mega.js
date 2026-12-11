// Farm City · ภาพโครงการใหญ่ของเมือง (0.36): ท่าเรือสำราญ + เรือสำราญ · สถานีรถไฟฟ้า + รางยกระดับ + ขบวนรถ · สะพานไปเกาะเล็ก
//   ระหว่างก่อสร้าง: ภาพค่อย ๆ ขึ้นตามงวดที่จ่าย (ตัดภาพจากล่างขึ้นบน / สะพานงอกจากฝั่งเกาะใหญ่) + นั่งร้าน + เครน
//   FC.MEGA.items(t) = ของที่ต้องเรียงลึกตื้นกับของอื่น (main.js) · R.draw.station / R.draw.cruise = อาคาร
(function () {
  const R = FC.R, D = FC.D, TAU = Math.PI * 2;
  const { P, iso, fillPoly, line, circle, ell, rrect } = R;
  const MEGA = (FC.MEGA = {});
  const G = () => FC.G;
  const frac = (id) => { const inf = G().megaInfo(id); return inf.done ? 1 : (inf.k + (inf.building ? inf.p : 0)) / inf.n; };
  MEGA.frac = frac;
  // ภาพที่ยังสร้างไม่เสร็จ: เห็นจากล่างขึ้นบนตามสัดส่วน (ฐานเห็นตั้งแต่เริ่ม)
  function blitPartial(ctx, e, ax, ay, f) {
    if (f >= 1) { R.blit(ctx, e, ax, ay); return; }
    const top = ay + e.y0, h = e.h, cut = top + h * (1 - (0.2 + 0.8 * f));
    ctx.save();
    ctx.beginPath(); ctx.rect(ax + e.x0 - 2, cut, e.w + 4, top + h - cut + 4); ctx.clip();
    R.blit(ctx, e, ax, ay);
    ctx.restore();
    // ขอบที่กำลังก่อ: เส้นปูนจาง ๆ
    ctx.fillStyle = 'rgba(210,200,180,.55)'; ctx.fillRect(ax + e.x0 + e.w * 0.18, cut - 1, e.w * 0.64, 2);
  }
  MEGA.blitPartial = blitPartial;
  // นั่งร้านไม้ไผ่ + เครนหมุนช้า ๆ (ระหว่างช่างกำลังสร้างงวดนี้)
  function crane(ctx, gx, gy, hPx, t, seed) {
    const b = P(gx, gy, 0), tp = P(gx, gy, hPx);
    ctx.strokeStyle = '#e0a020'; ctx.lineWidth = 2.4; line(ctx, b, tp);
    ctx.lineWidth = 0.8; for (let k = 0; k < hPx; k += 8) line(ctx, [b[0] - 2.5, b[1] - k], [b[0] + 2.5, b[1] - k - 8]);
    const a = Math.sin(t * 0.35 + (seed || 0)) * 0.9, L = 34;
    const e = [tp[0] + Math.cos(a) * L, tp[1] - 2 + Math.sin(a) * L * 0.5], e2 = [tp[0] - Math.cos(a) * 12, tp[1] - 2 - Math.sin(a) * 6];
    ctx.lineWidth = 2; line(ctx, e2, e);
    ctx.fillStyle = '#5c666c'; ctx.fillRect(e2[0] - 3, e2[1] - 2, 6, 5);
    const hk = [e[0] - Math.cos(a) * 8, e[1] - Math.sin(a) * 4];
    ctx.strokeStyle = 'rgba(40,40,40,.7)'; ctx.lineWidth = 0.7; line(ctx, hk, [hk[0], hk[1] + 18 + Math.sin(t * 1.3) * 4]);
    ctx.fillStyle = '#8a6a42'; ctx.fillRect(hk[0] - 3, hk[1] + 18 + Math.sin(t * 1.3) * 4, 6, 3);
  }
  function scaffold(ctx, x0, y0, x1, y1, hPx) {
    ctx.strokeStyle = 'rgba(176,130,70,.85)'; ctx.lineWidth = 1.1;
    const pts = [[x0, y1], [x1, y1], [x1, y0]];
    pts.forEach(([x, y]) => line(ctx, P(x, y, 0), P(x, y, hPx)));
    for (let h = 8; h <= hPx; h += 9) { line(ctx, P(x0, y1, h), P(x1, y1, h)); line(ctx, P(x1, y1, h), P(x1, y0, h)); }
    ctx.strokeStyle = 'rgba(80,140,200,.35)'; ctx.lineWidth = 6; line(ctx, P(x0 + 0.1, y1, hPx * 0.5), P(x1 - 0.1, y1, hPx * 0.5)); // ผ้าใบกันฝุ่น
  }
  MEGA.crane = crane;

  // ---------------------------------------------------------
  //  ท่าเรือสำราญ (2×2 ริมทะเล): หันทางเดินขึ้นเรือออกทะเล (cruise|r: r 0 = +x · 1 = −y · 2 = −x · 3 = +y)
  // ---------------------------------------------------------
  const CR_ROT = (d) => (d[0] > 0 ? 0 : d[1] < 0 ? 1 : d[0] < 0 ? 2 : 3);
  const geoOf = (o) => FC.SEA.geo({ type: 'port', x: o.x, y: o.y }); // ใช้ทิศทะเล/จุดจอดแบบท่าเรือสินค้า
  function cruiseArt(c) { R.box2d(c, 0.15, 0.15, 1.6, 1.15, 34, '#f4f6f8', '#d6dce2', '#9ec8e4'); }
  R.draw.cruise = function (ctx, o, t) {
    const g = geoOf(o), r = CR_ROT(g.dir);
    const e = R.asset('cruise|' + r) || R.sprite('cruise|fb', [-104, -50, 106, 106], cruiseArt);
    const a = iso(o.x, o.y), f = frac('cruise');
    blitPartial(ctx, e, a[0], a[1], f);
    if (G().megaInfo('cruise').building) { scaffold(ctx, o.x + 0.15, o.y + 0.15, o.x + 1.85, o.y + 1.75, 26 + 30 * f); crane(ctx, o.x + 1.7, o.y + 0.3, 70, t, o.id); }
    if (f >= 1) R.wallText(ctx, o.x + 0.48, o.y + 1.893, 10.5, 'ท่าเรือสำราญ', 5.4, '#1f6fa8', 31);
  };
  R.boundsFor.cruise = (o) => { const a = iso(o.x, o.y); return [a[0] - 100, a[1] - 60, a[0] + 100, a[1] + 104]; };

  // ---------------------------------------------------------
  //  สถานีรถไฟฟ้า (2×2): สร้างเสร็จทันที (ค่าก่อสร้างรางจ่ายเป็นงวดแยก)
  // ---------------------------------------------------------
  function stationArt(c) { R.box2d(c, 0.2, 0.2, 1.6, 1.4, 40, '#f4f6f8', '#d6dce2', '#5fa8d8'); }
  R.draw.station = function (ctx, o) {
    const e = R.sprite('station', [-104, -70, 106, 106], stationArt), a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
  };
  R.boundsFor.station = (o) => { const a = iso(o.x, o.y); return [a[0] - 100, a[1] - 66, a[0] + 100, a[1] + 104]; };

  // ---------------------------------------------------------
  //  รางยกระดับ + ขบวนรถไฟฟ้า
  // ---------------------------------------------------------
  const TH = 30; // ความสูงราง (พิกเซล) ให้ตรงชานชาลาของโมเดลสถานี
  MEGA.TRACK_H = TH;
  const inStation = (x, y, st) => st.some((o) => x > o.x + 0.15 && x < o.x + 1.85 && y > o.y + 0.15 && y < o.y + 1.85);
  function beam(ctx, ax, ay, bx, by) {
    const w = 0.17, x0 = Math.min(ax, bx) - (ax === bx ? w : 0), x1 = Math.max(ax, bx) + (ax === bx ? w : 0);
    const y0 = Math.min(ay, by) - (ay === by ? w : 0), y1 = Math.max(ay, by) + (ay === by ? w : 0);
    R.walls(ctx, x0, y0, x1, y1, TH - 6, TH, '#c9ced2', '#aeb5ba', true);
    R.top(ctx, x0, y0, x1, y1, TH, '#e2e5e8');
    ctx.strokeStyle = 'rgba(90,96,104,.6)'; ctx.lineWidth = 0.8; // รางเหล็กสองเส้น
    const n = [ay === by ? 0 : 1, ay === by ? 1 : 0];
    [-0.07, 0.07].forEach((k) => line(ctx, P(ax + n[1] * 0 + (ax === bx ? k : 0), ay + (ay === by ? k : 0), TH + 0.5), P(bx + (ax === bx ? k : 0), by + (ay === by ? k : 0), TH + 0.5)));
  }
  function pillar(ctx, x, y) {
    R.walls(ctx, x - 0.07, y - 0.07, x + 0.07, y + 0.07, 0, TH - 6, '#d5d9dc', '#b3babf', true);
    R.top(ctx, x - 0.13, y - 0.13, x + 0.13, y + 0.13, TH - 6, '#c3c9cd');
  }
  function trainArt(c) { R.box2d(c, -0.7, -0.17, 0.7, 0.17, 18, '#f4f6f8', '#d6dce2', '#ffffff'); }
  // จุดบนวงรางที่ระยะ s (ตามแนวราง) → [x, y, ทิศ]
  function along(loop, s) {
    s = ((s % loop.len) + loop.len) % loop.len;
    for (let i = 1; i < loop.pts.length; i++) {
      const a = loop.pts[i - 1], b = loop.pts[i], L = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      if (s <= L || i === loop.pts.length - 1) {
        const u = L ? Math.min(1, s / L) : 0, d = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, d];
      }
      s -= L;
    }
    return [loop.pts[0][0], loop.pts[0][1], [1, 0]];
  }
  const dirIdx = (h) => (h[0] > 0.5 ? 0 : h[1] > 0.5 ? 1 : h[0] < -0.5 ? 2 : 3);
  function trackItems(out, t) {
    const g = G(), inf = g.megaInfo('skytrain');
    if (!(inf.k || inf.building)) return;
    const loop = g.trainLoop();
    if (!loop) return;
    const built = frac('skytrain') * loop.len, st = loop.st;
    let s0 = 0;
    for (let i = 1; i < loop.pts.length && s0 < built; i++) {
      const a = loop.pts[i - 1], b = loop.pts[i], L = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      const d = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
      for (let u = 0; u < L && s0 + u < built; u += 0.5) {
        const v = Math.min(L, u + 0.5, built - s0);
        const p0 = [a[0] + d[0] * u, a[1] + d[1] * u], p1 = [a[0] + d[0] * v, a[1] + d[1] * v], m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
        if (inStation(m[0], m[1], st)) continue; // ในสถานีมีรางของโมเดลอยู่แล้ว
        const pil = Math.abs((u / 1.5) - Math.round(u / 1.5)) < 0.01;
        out.push({ d: (m[0] + m[1]) * 10 + 8, gx: m[0], gy: m[1], sea: (ctx) => { if (pil) pillar(ctx, p0[0], p0[1]); beam(ctx, p0[0], p0[1], p1[0], p1[1]); } });
      }
      s0 += L;
    }
    if (inf.building) { const e = along(loop, built); out.push({ d: (e[0] + e[1]) * 10 + 9, gx: e[0], gy: e[1], sea: (ctx) => crane(ctx, e[0] + 0.4, e[1] + 0.4, TH + 34, t, 3) }); }
    if (!g.trainOn()) return;
    const C = D.mega.skytrain, n = loop.len > 28 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const [x, y, h] = along(loop, t * C.speed + (k * loop.len) / n);
      out.push({ d: (x + y) * 10 + 9.5, gx: x, gy: y, sea: (ctx) => {
        const e = R.asset('skytrain|' + dirIdx(h)) || R.sprite('skytrain|fb', [-60, -40, 60, 40], trainArt), w = P(x, y, TH);
        R.blit(ctx, e, w[0], w[1]);
      } });
    }
  }

  // ---------------------------------------------------------
  //  สะพานไปเกาะเล็ก: งอกจากฝั่งเกาะใหญ่ไปหาเกาะเล็กตามงวด · ก่อนเริ่ม = ป้ายโครงการริมฝั่ง
  // ---------------------------------------------------------
  function bridgeItems(out, t) {
    const g = G(), bt = g.bridgeTiles();
    if (!bt.length || g.S.level < D.mega.bridge.level - 2) return;
    const x = bt[0][0], y0 = bt[0][1], y1 = bt[bt.length - 1][1] + 1, inf = g.megaInfo('bridge'), f = frac('bridge');
    if (!inf.k && !inf.building) {
      // ป้ายโครงการริมฝั่ง
      const sx = x + 0.75, sy = y1 + 0.35;
      out.push({ d: (sx + sy) * 10, gx: sx, gy: sy, sea: (ctx) => {
        const b = P(sx, sy, 0), tp = P(sx, sy, 22);
        ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 1.6; line(ctx, b, tp); line(ctx, [b[0] + 12, b[1] - 6], [tp[0] + 12, tp[1] - 6]);
        fillPoly(ctx, [[tp[0] - 3, tp[1] - 2], [tp[0] + 15, tp[1] - 11], [tp[0] + 15, tp[1] - 1], [tp[0] - 3, tp[1] + 8]], '#fff6dc');
        ctx.fillStyle = '#c0392b'; ctx.font = '600 4.6px Mitr, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('สะพาน', tp[0] + 6, tp[1] - 0.5);
      } });
      return;
    }
    const yCut = y1 + 0.25 - f * (y1 - y0 + 0.5); // ส่วนที่สร้างแล้ว: จาก yCut ถึงฝั่งเกาะใหญ่
    out.push({ d: (x + 0.5 + (y0 + y1) / 2) * 10, gx: x + 0.5, gy: (y0 + y1) / 2, sea: (ctx) => {
      const e = R.asset('bridge');
      const a = iso(x, y0);
      if (e) {
        ctx.save();
        if (f < 1) { const q = [P(x - 2, yCut, -40), P(x + 3, yCut, -40), P(x + 3, y1 + 2, -40), P(x - 2, y1 + 2, -40)]; ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1] - 400); ctx.lineTo(q[1][0], q[1][1] - 400); ctx.lineTo(q[2][0], q[2][1] + 200); ctx.lineTo(q[3][0], q[3][1] + 200); ctx.closePath(); ctx.clip(); }
        R.blit(ctx, e, a[0], a[1]);
        ctx.restore();
      } else {
        R.walls(ctx, x - 0.1, Math.max(y0 - 0.2, yCut), x + 1.1, y1 + 0.2, 0, 7, '#c9ced2', '#aeb5ba', true);
        R.top(ctx, x - 0.1, Math.max(y0 - 0.2, yCut), x + 1.1, y1 + 0.2, 7, '#7d8288');
      }
      if (inf.building) crane(ctx, x + 1.2, Math.max(y0, yCut) + 0.2, 64, t, 7);
    } });
  }

  // ---------------------------------------------------------
  //  (0.37) สะพานไปเกาะหิมะ: แนว +x งอกจากเกาะใหญ่ (ซ้าย) ไปเกาะหิมะ (ขวา) ตามงวด · ก่อนเริ่ม = ป้ายโครงการริมฝั่ง
  // ---------------------------------------------------------
  function snowBridgeItems(out, t) {
    const g = G(), bt = g.snowBridgeTiles ? g.snowBridgeTiles() : [];
    if (!bt.length || g.S.level < D.mega.snowbridge.level - 2) return;
    const x0 = bt[0][0], x1 = bt[bt.length - 1][0] + 1, y = bt[0][1], inf = g.megaInfo('snowbridge'), f = frac('snowbridge');
    if (!inf.k && !inf.building) {
      const sx = x0 - 0.3, sy = y + 0.8;
      out.push({ d: (sx + sy) * 10, gx: sx, gy: sy, sea: (ctx) => {
        const b = P(sx, sy, 0), tp = P(sx, sy, 22);
        ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 1.6; line(ctx, b, tp); line(ctx, [b[0] + 12, b[1] + 6], [tp[0] + 12, tp[1] + 6]);
        fillPoly(ctx, [[tp[0] - 3, tp[1] - 8], [tp[0] + 15, tp[1] + 1], [tp[0] + 15, tp[1] + 11], [tp[0] - 3, tp[1] + 2]], '#eef6ff');
        ctx.fillStyle = '#1f6fa8'; ctx.font = '600 4.2px Mitr, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('เกาะหิมะ', tp[0] + 6, tp[1] + 2.5);
      } });
      return;
    }
    const xCut = x0 - 0.25 + f * (x1 - x0 + 0.5); // ส่วนที่สร้างแล้ว: จากฝั่งเกาะใหญ่ถึง xCut
    out.push({ d: ((x0 + x1) / 2 + y + 0.5) * 10, gx: (x0 + x1) / 2, gy: y + 0.5, sea: (ctx) => {
      const e = R.asset('bridge|x');
      const a = iso(x0, y);
      if (e) {
        ctx.save();
        if (f < 1) { const q = [P(x0 - 4, y - 23, 0), P(xCut, y - 23, 0), P(xCut, y + 4, 0), P(x0 - 4, y + 4, 0)]; ctx.beginPath(); q.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.clip(); }
        R.blit(ctx, e, a[0], a[1]);
        ctx.restore();
      } else {
        R.walls(ctx, x0 - 0.2, y - 0.1, Math.min(x1 + 0.2, xCut), y + 1.1, 0, 7, '#c9ced2', '#aeb5ba', true);
        R.top(ctx, x0 - 0.2, y - 0.1, Math.min(x1 + 0.2, xCut), y + 1.1, 7, '#7d8288');
      }
      if (inf.building) crane(ctx, Math.min(x1, xCut) + 0.2, y + 1.2, 64, t, 7);
    } });
  }

  // ---------------------------------------------------------
  //  เรือสำราญ: จอดทั้งวันที่มา · แล่นเข้า 14 วินาทีแรกของวัน · แล่นออก 14 วินาทีสุดท้าย
  // ---------------------------------------------------------
  function cruiseShipItems(out, t) {
    const g = G();
    if (!g.cruiseHere()) return;
    const o = g.services('cruise')[0], geo = geoOf(o), tw = g.S.town, SAIL = 14;
    let off = 0;
    if (tw.time < SAIL) off = (SAIL - tw.time) / SAIL;
    else if (tw.time > D.DAY_LEN - SAIL) off = (tw.time - (D.DAY_LEN - SAIL)) / SAIL;
    const sg = geo.inSide || 1, h = [geo.tan[0] * -sg, geo.tan[1] * -sg];
    const x = geo.ship[0] + geo.tan[0] * sg * off * 9 + geo.dir[0] * 0.15, y = geo.ship[1] + geo.tan[1] * sg * off * 9 + geo.dir[1] * 0.15;
    const bob = Math.sin(t * 1.2) * 0.8;
    out.push({ d: (x + y) * 10 + 4, gx: x, gy: y, sea: (ctx) => {
      const e = R.asset('cruiseship|' + dirIdx(h)), w = P(x, y, 0);
      ell(ctx, w[0], w[1] + 3, 70, 22, 0, 'rgba(15,65,120,.22)');
      if (e) R.blit(ctx, e, w[0], w[1] - bob);
      else { R.walls(ctx, x - 1.4, y - 0.4, x + 1.4, y + 0.4, 0, 30, '#ffffff', '#dfe4e8'); R.top(ctx, x - 1.4, y - 0.4, x + 1.4, y + 0.4, 30, '#f4f6f8'); }
    } });
    out.push({ d: (geo.dock[0] + geo.dock[1] - 1.5) * 10, gx: geo.dock[0], gy: geo.dock[1], sea: (ctx) => FC.SEA.drawJetty(ctx, { type: 'port', x: o.x, y: o.y }, geo) });
  }

  MEGA.items = function (t) {
    const out = [], g = G();
    if (!g || !g.S || !g.megaInfo) return out;
    try { bridgeItems(out, t); snowBridgeItems(out, t); trackItems(out, t); cruiseShipItems(out, t); } catch (err) { if (!MEGA.err) { MEGA.err = 1; console.warn('mega draw', err); } }
    // ท่าเรือสำราญเสร็จแล้ว: สะพานคอนกรีตข้ามหาดไปจุดจอดเสมอ (ไม่ต้องรอเรือ)
    if (g.megaDone('cruise') && !g.cruiseHere()) g.services('cruise').forEach((o) => { const geo = geoOf(o); out.push({ d: (geo.dock[0] + geo.dock[1] - 1.5) * 10, gx: geo.dock[0], gy: geo.dock[1], sea: (ctx) => FC.SEA.drawJetty(ctx, { type: 'port', x: o.x, y: o.y }, geo) }); });
    return out;
  };

  // ---------------------------------------------------------
  //  ไอคอน (กรอบ 64×64)
  // ---------------------------------------------------------
  const I = R.ICONS;
  I.station = (c) => {
    c.fillStyle = '#c9ced2'; c.fillRect(2, 30, 60, 6);
    [12, 52].forEach((x) => { c.fillStyle = '#d5d9dc'; c.fillRect(x - 3, 36, 6, 22); });
    c.fillStyle = '#f4f6f8'; c.fillRect(16, 14, 32, 16);
    c.beginPath(); c.moveTo(12, 16); c.quadraticCurveTo(32, 2, 52, 16); c.closePath(); c.fillStyle = '#5fa8d8'; c.fill();
    rrect(c, 6, 20, 26, 10, 4); c.fillStyle = '#ffffff'; c.fill(); c.fillStyle = '#5fa8d8'; c.fillRect(6, 25, 26, 2);
  };
  I.cruise = (c) => {
    fillPoly(c, [[4, 40], [60, 40], [54, 54], [10, 54]], '#ffffff');
    c.fillStyle = '#24306e'; c.fillRect(9, 50, 46, 3);
    c.fillStyle = '#f4f6f8'; c.fillRect(14, 28, 36, 12); c.fillRect(20, 20, 22, 8);
    c.fillStyle = '#9fd3ec'; for (let k = 0; k < 6; k++) c.fillRect(16 + k * 5.5, 32, 3.5, 3);
    c.fillStyle = '#e0453a'; c.fillRect(40, 10, 7, 10); c.fillStyle = '#24306e'; c.fillRect(40, 10, 7, 3);
  };
  I.bridge = (c) => {
    c.fillStyle = '#7d8288'; c.fillRect(2, 40, 60, 6);
    [18, 46].forEach((x) => { c.fillStyle = '#e8e4dc'; c.fillRect(x - 2.5, 10, 5, 36); c.strokeStyle = '#5f8fb5'; c.lineWidth = 1; for (let k = 0; k < 4; k++) { line(c, [x, 14 + k * 4], [x - 14 + k * 3, 40]); line(c, [x, 14 + k * 4], [x + 14 - k * 3, 40]); } });
    c.fillStyle = '#4a9cc8'; c.fillRect(0, 50, 64, 10);
  };
})();
