// =============================================================
//  Farm City - งานวาดส่วนชาวนา (ที่ดินทำกิน กระดานราคากลาง สหกรณ์)
// =============================================================
(function () {
  const D = FC.D, R = FC.R;
  const { P, iso, poly, fillPoly, line, circle, ell, rrect } = R;
  const TAU = Math.PI * 2;
  const shade = R.shade;

  function text(ctx, s, x, y, font, col, maxW) {
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = col;
    R.ctext(ctx, s, x, y, maxW);
  }

  // ---------------------------------------------------------
  //  ที่ดินทำกิน: ดินแบบแปลงปลูก + คันนารอบนอก + ธงสีเสื้อเจ้าของ
  // ---------------------------------------------------------
  // พืชของชาวนาโตตลอดวัน (ปลูกตอนเช้า เก็บเกี่ยวตอนจบวัน)
  R.plotInfo = function (o) {
    if (!o.crop) return { state: 'empty', p: 0 };
    const t = FC.G.S.town;
    const p = Math.max(0, Math.min(0.999, (t.time / D.DAY_LEN - 0.03) / 0.9));
    return { state: 'growing', p };
  };

  function dikeArt(c, edges) {
    const w = 0.075, h = 9;
    const top = '#8cbf55', topHi = '#a8d46a', side = '#7b512b', sideD = '#5f3d1f';
    const strip = {
      n: [0, 0, 1, w], s: [0, 1 - w, 1, 1], w: [0, 0, w, 1], e: [1 - w, 0, 1, 1],
    };
    edges.forEach((k) => {
      const [x0, y0, x1, y1] = strip[k];
      // ด้านข้างที่หันเข้ากล้อง (+x และ +y)
      fillPoly(c, [P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, h), P(x0, y1, h)], side);
      fillPoly(c, [P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, h), P(x1, y0, h)], sideD);
      const tp = [P(x0, y0, h), P(x1, y0, h), P(x1, y1, h), P(x0, y1, h)];
      c.fillStyle = R.vgrad(c, tp, topHi, top);
      poly(c, tp); c.fill();
      // หญ้าเล็ก ๆ บนคันนา
      for (let i = 0; i < 7; i++) {
        const u = (i + 0.5) / 7;
        const q = k === 'n' || k === 's' ? P(u, (y0 + y1) / 2, h) : P((x0 + x1) / 2, u, h);
        const hh = 2.5 + R.hash(i, k.charCodeAt(0)) * 2.5;
        c.strokeStyle = i % 2 ? '#5fa83a' : '#74bd45'; c.lineWidth = 1.1;
        line(c, q, [q[0] - 1, q[1] - hh]); line(c, q, [q[0] + 1.2, q[1] - hh * 0.8]);
      }
    });
  }
  R.drawDike = function (ctx, o, front) {
    const G = FC.G;
    const isP = (dx, dy) => { const n = G.objAt(o.x + dx, o.y + dy); return !!n && n.type === 'plot'; };
    const edges = (front ? [!isP(1, 0) && 'e', !isP(0, 1) && 's'] : [!isP(0, -1) && 'n', !isP(-1, 0) && 'w']).filter(Boolean);
    if (!edges.length) return;
    const e = R.sprite('dike|' + edges.join(''), [-52, -16, 52, 56], (c) => dikeArt(c, edges));
    const a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
  };

  // วัชพืชในแปลงที่พักดิน / ยังไม่มีเจ้าของ
  function weedsArt(c) {
    for (let i = 0; i < 9; i++) {
      const p = P(0.18 + R.hash(i, 3) * 0.64, 0.18 + R.hash(7, i) * 0.64, 6);
      const s = 0.7 + R.hash(i, 9) * 0.6;
      c.strokeStyle = i % 3 ? '#6aa83a' : '#8fbf4a'; c.lineWidth = 1.3;
      for (let k = -1; k <= 1; k++) line(c, p, [p[0] + k * 3 * s, p[1] - (5 + (k === 0 ? 2 : 0)) * s]);
    }
  }

  R.drawPlotFront = function (ctx, o, t, pop) {
    const info = R.plotInfo(o);
    if (o.crop) R.drawCrops(ctx, o, info, t, pop || 0);
    else {
      const e = R.sprite('plotweeds', [-40, -14, 40, 40], weedsArt);
      const a = iso(o.x, o.y);
      R.blit(ctx, e, a[0], a[1]);
    }
    // หลักไม้ + ธงสีเสื้อเจ้าของแปลง (ไม่มีเจ้าของ = ป้ายว่าง)
    const G = FC.G;
    const owner = o.owner ? G.S.citizens.find((c) => c.id === o.owner) : null;
    const isP = (dx, dy) => { const n = G.objAt(o.x + dx, o.y + dy); return !!n && n.type === 'plot' && n.owner === o.owner; };
    if (owner && (isP(1, 0) || isP(0, 1))) return; // แปลงติดกันของคนเดียวกัน ปักธงแปลงหน้าสุดแปลงเดียวพอ
    const b = P(o.x + 0.14, o.y + 0.86, 4);
    ctx.strokeStyle = '#6f4520'; ctx.lineWidth = 2;
    line(ctx, b, [b[0], b[1] - 24]);
    const wave = Math.sin(t * 3 + o.id) * 1.5;
    if (owner) {
      ctx.fillStyle = owner.shirt;
      ctx.beginPath(); ctx.moveTo(b[0] + 1, b[1] - 24); ctx.quadraticCurveTo(b[0] + 8, b[1] - 22 + wave, b[0] + 14, b[1] - 20 + wave);
      ctx.lineTo(b[0] + 1, b[1] - 14); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 0.8; ctx.stroke();
    } else {
      rrect(ctx, b[0] - 11, b[1] - 30, 22, 11, 2); ctx.fillStyle = '#fff8e8'; ctx.fill();
      ctx.strokeStyle = '#a0703f'; ctx.lineWidth = 1; ctx.stroke();
      text(ctx, 'ว่าง', b[0], b[1] - 24.5, '600 7.5px Mitr, sans-serif', '#4f9a3a', 20);
    }
  };

  // ---------------------------------------------------------
  //  กระดานราคากลาง (หันหน้าเข้าหากล้อง แสดงราคาจริงแบบสด)
  // ---------------------------------------------------------
  const PB = { w: 46, y0: 20, y1: 58 }; // ขนาดกระดาน (พิกเซลโลก) ต้องตรงกับโมเดล 3D
  function priceboardArt(c) {
    R.softEll(c, 2, 3, 30, 10, 0.3);
    const x0 = -PB.w / 2, x1 = PB.w / 2;
    c.fillStyle = R.lg(c, 0, 0, 4, 0, [[0, '#9b6534'], [1, '#6f4520']]);
    rrect(c, x0 - 4, -PB.y1 - 8, 4, PB.y1 + 8, 1); c.fill();
    rrect(c, x1, -PB.y1 - 8, 4, PB.y1 + 8, 1); c.fill();
    rrect(c, x0 - 2, -PB.y1 - 2, PB.w + 4, PB.y1 - PB.y0 + 4, 3); c.fillStyle = '#c98d52'; c.fill();
    rrect(c, x0, -PB.y1, PB.w, PB.y1 - PB.y0, 2); c.fillStyle = '#2f5d47'; c.fill();
    fillPoly(c, [[x0 - 9, -PB.y1 - 4], [0, -PB.y1 - 16], [x1 + 9, -PB.y1 - 4]], '#d9493b');
  }
  R.draw.priceboard = function (ctx, o, t) {
    const e = R.sprite('priceboard', [-40, -84, 40, 18], priceboardArt);
    const a = iso(o.x + 0.5, o.y + 0.5);
    R.blit(ctx, e, a[0], a[1]);
    // ราคาสดบนกระดาน: ไอคอนพืช ราคา ลูกศรขึ้นลง
    const G = FC.G, E = FC.E, S = G.S;
    if (!S.econ) return;
    const crops = E.cropsOf(S, D).slice(-4).reverse();
    const top = a[1] - PB.y1, hgt = PB.y1 - PB.y0;
    const rowH = Math.min(9.5, (hgt - 4) / Math.max(1, crops.length));
    crops.forEach((c, i) => {
      const y = top + 3 + rowH * (i + 0.5);
      const h = S.econ.hist[c] || [], p = S.econ.price[c], prev = h.length ? h[h.length - 1] : p;
      ctx.save(); ctx.translate(a[0] - PB.w / 2 + 2, y - 4); R.drawIcon(ctx, c, 8); ctx.restore();
      text(ctx, String(E.unit(p)), a[0] + 2, y + 0.3, '600 7px Mitr, sans-serif', '#fffdf2', 18);
      const up = p > prev * 1.05, down = p < prev * 0.95;
      const ax = a[0] + PB.w / 2 - 6;
      if (up || down) {
        ctx.fillStyle = up ? '#8dec6a' : '#ff8a7a';
        ctx.beginPath();
        if (up) { ctx.moveTo(ax - 3, y + 2); ctx.lineTo(ax + 3, y + 2); ctx.lineTo(ax, y - 2.5); }
        else { ctx.moveTo(ax - 3, y - 2); ctx.lineTo(ax + 3, y - 2); ctx.lineTo(ax, y + 2.5); }
        ctx.closePath(); ctx.fill();
      } else { ctx.fillStyle = '#e8e2c8'; ctx.fillRect(ax - 2.5, y - 0.6, 5, 1.4); }
    });
    text(ctx, 'ราคากลาง', a[0], top - 8, '600 6.5px Mitr, sans-serif', '#fff8e8', PB.w * 0.8);
  };
  R.boundsFor.priceboard = (o) => { const [cx, cy] = iso(o.x + 0.5, o.y + 0.5); return [cx - 30, cy - 80, cx + 30, cy + 8]; };

  // ---------------------------------------------------------
  //  สหกรณ์การเกษตร (2×2)
  // ---------------------------------------------------------
  const COOP = { x0: 0.2, y0: 0.2, x1: 1.5, y1: 1.45, wallH: 40, rh: 26 };
  function coopArt(c) {
    const { x0, y0, x1, y1, wallH, rh } = COOP;
    R.softPoly(c, [P(0.1, 0.1), P(2.4, 0.2), P(2.4, 2.1), P(0.1, 1.95)], 0.3);
    R.walls(c, 0.06, 0.06, 1.94, 1.94, 0, 5, '#d9d2c4', '#c4bcad');
    R.top(c, 0.06, 0.06, 1.94, 1.94, 5, '#e8e2d6');
    R.walls(c, x0, y0, x1, y1, 5, wallH, '#f0cf93', '#d9b277');
    const ym = (y0 + y1) / 2, ov = 0.1;
    const R1 = P(x0 - ov, ym, wallH + rh), R2 = P(x1 + ov, ym, wallH + rh);
    fillPoly(c, [P(x1, y1, wallH), P(x1, y0, wallH), P(x1, ym, wallH + rh)], '#e8c48a');
    fillPoly(c, [P(x0 - ov, y1 + ov, wallH - 2), P(x1 + ov, y1 + ov, wallH - 2), R2, R1], '#47a565');
    c.strokeStyle = '#2f7a49'; c.lineWidth = 2.5; line(c, R1, R2);
    const d0 = P(0.62, y1, 5), d1 = P(1.12, y1, 32);
    fillPoly(c, [P(0.62, y1, 5), P(1.12, y1, 5), P(1.12, y1, 32), P(0.62, y1, 32)], '#2f6b45');
    void d0; void d1;
    for (let k = 0; k < 3; k++) {
      const p = P(1.7, 0.5 + k * 0.38, 5);
      ell(c, p[0], p[1] - 6, 9, 7, 0, '#efe2c4');
      ell(c, p[0], p[1] - 14, 8, 6, 0, '#f6ecd4');
    }
  }
  R.draw.coop = function (ctx, o) {
    const e = R.sprite('coop', [-110, -120, 150, 110], coopArt);
    const a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
    // ป้ายชื่อเหนือประตู (เขียนเอียงตามผนังด้าน +y)
    // (0.32) ภาพ 3D จาก Tripo: ป้ายตั้งหน้าอาคาร (แบบอาคารราชการ)
    const sg = e.asset ? P(o.x + 0.48, o.y + 1.893, 10.5) : P(o.x + 0.86, o.y + COOP.y1 + 0.035, 38.5);
    ctx.save();
    ctx.translate(sg[0], sg[1]);
    ctx.transform(1, 0.5, 0, 1, 0, 0);
    text(ctx, 'สหกรณ์', 0, 0, `600 ${e.asset ? 5.6 : 7.5}px Mitr, sans-serif`, '#2f7a49', e.asset ? 31 : 28);
    ctx.restore();
  };
  R.boundsFor.coop = (o) => {
    const l = P(o.x, o.y + 2)[0], r = P(o.x + 2, o.y)[0];
    return [l, P(o.x + 1, o.y + 1, 90)[1], r, P(o.x + 2, o.y + 2)[1]];
  };

  // ---------------------------------------------------------
  //  โรงสี (2×2) ในโซนอุตสาหกรรม: ควันจากปล่อง ป้ายชื่อ และตอนกำลังสร้าง
  // ---------------------------------------------------------
  function millArt(c) {
    R.softPoly(c, [P(0.1, 0.1), P(2.4, 0.2), P(2.4, 2.1), P(0.1, 1.95)], 0.3);
    R.walls(c, 0.05, 0.05, 1.95, 1.95, 0, 5, '#cfc8bb', '#b9b2a6');
    R.top(c, 0.05, 0.05, 1.95, 1.95, 5, '#e2dccf');
    R.walls(c, 0.15, 0.22, 1.4, 1.5, 5, 44, '#b5533c', '#94412e');
    fillPoly(c, [P(0.07, 1.58, 42), P(1.48, 1.58, 42), P(1.48, 0.86, 66), P(0.07, 0.86, 66)], '#8d9aa8');
    fillPoly(c, [P(1.4, 1.5, 44), P(1.4, 0.22, 44), P(1.4, 0.86, 66)], '#a8493a');
    const b = P(1.72, 0.42, 0), tp = P(1.72, 0.42, 110);
    c.fillStyle = '#9c4433'; c.fillRect(b[0] - 5, tp[1], 10, b[1] - tp[1]);
    c.fillStyle = '#4b3a34'; c.fillRect(b[0] - 5.5, tp[1], 11, 7);
    const sl = P(1.66, 1.25, 0);
    c.fillStyle = '#c9d0d6'; c.fillRect(sl[0] - 9, sl[1] - 56, 18, 46);
    fillPoly(c, [[sl[0] - 10, sl[1] - 56], [sl[0], sl[1] - 70], [sl[0] + 10, sl[1] - 56]], '#aeb6be');
  }
  R.draw.mill = function (ctx, o, t) {
    const G = FC.G, clock = G.S.town.clock;
    const e = R.sprite('mill', [-110, -130, 160, 110], millArt);
    const a = iso(o.x, o.y);
    const busy = o.b && o.b > clock;
    if (busy) {
      // กำลังสร้าง: โครงจาง ๆ + แถบความคืบหน้า
      ctx.globalAlpha = 0.45;
      R.blit(ctx, e, a[0], a[1]);
      ctx.globalAlpha = 1;
      const left = (o.b - clock) / (D.mill.buildDays * D.DAY_LEN);
      const c = P(o.x + 1, o.y + 1, 78);
      rrect(ctx, c[0] - 26, c[1] - 5, 52, 10, 5); ctx.fillStyle = 'rgba(60,40,20,.55)'; ctx.fill();
      rrect(ctx, c[0] - 24, c[1] - 3, 48 * Math.max(0.05, 1 - left), 6, 3); ctx.fillStyle = '#ffd23f'; ctx.fill();
      text(ctx, 'กำลังสร้างโรงสี', c[0], c[1] - 14, '600 8px Mitr, sans-serif', '#5b3410', 70);
      return;
    }
    R.blit(ctx, e, a[0], a[1]);
    // ป้ายชื่อเหนือประตู (เอียงตามผนังด้าน +y)
    const sg = P(o.x + 0.75, o.y + 1.53, 38);
    ctx.save();
    ctx.translate(sg[0], sg[1]);
    ctx.transform(1, 0.5, 0, 1, 0, 0);
    text(ctx, 'โรงสี', 0, 0, '600 7.5px Mitr, sans-serif', '#8f3f2c', 30);
    ctx.restore();
    // ควันจากปล่อง
    const top = P(o.x + 1.72, o.y + 0.42, 112);
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.32 + i / 5 + (o.id % 7) * 0.13) % 1;
      const x = top[0] + ph * 22 + Math.sin(t * 1.3 + i * 2) * 3, y = top[1] - ph * 44;
      ctx.globalAlpha = (1 - ph) * 0.5;
      circle(ctx, x, y, 4 + ph * 9, ph < 0.3 ? '#d8d4cc' : '#ece9e3');
    }
    ctx.globalAlpha = 1;
  };
  R.boundsFor.mill = (o) => {
    const l = P(o.x, o.y + 2)[0], r = P(o.x + 2, o.y)[0];
    return [l, P(o.x + 1.7, o.y + 0.4, 116)[1], r + 10, P(o.x + 2, o.y + 2)[1]];
  };

  // ---------------------------------------------------------
  //  ผังเมือง: สีโซนบนพื้น (จาง ๆ ตอนเล่นปกติ ชัดขึ้นตอนวาดโซน)
  // ---------------------------------------------------------
  const ZC = { res: [242, 184, 51], farm: [95, 174, 58], ind: [155, 106, 214], live: [192, 138, 76], com: [224, 82, 74] };
  R.ZC = ZC;
  function noRoadSign(ctx, x, y, s) {
    const [cx, cy] = iso(x + 0.5, y + 0.5);
    ctx.strokeStyle = '#8a8478'; ctx.lineWidth = 1.6 * s;
    line(ctx, [cx, cy + 2], [cx, cy - 12 * s]);
    circle(ctx, cx, cy - 17 * s, 7.2 * s, '#ffffff');
    circle(ctx, cx, cy - 17 * s, 6 * s, '#e8504a');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 3.8 * s, cy - 18.2 * s, 7.6 * s, 2.4 * s);
  }
  // ลายบนพื้นโซน: เกษตร = เส้นทแยงสีขาว · อุตสาหกรรม = แถบทแยงสีม่วง (สีม่วงทาบหญ้าเขียวแล้วกลายเป็นเทา เลยใช้แถบแทน)
  const pats = {};
  function zonePattern(ctx, kind) {
    let e = pats[kind];
    if (!e) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 12;
      const c = cv.getContext('2d');
      c.beginPath();
      if (kind === 'farm') {
        c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2;
        c.moveTo(-3, 15); c.lineTo(15, -3); c.moveTo(-3, 3); c.lineTo(3, -3); c.moveTo(9, 15); c.lineTo(15, 9);
      } else if (kind === 'live') {
        // (0.15) ปศุสัตว์: จุดขาวเหมือนรอยเท้าสัตว์
        c.fillStyle = 'rgba(255,255,255,.95)';
        c.arc(3, 3, 1.7, 0, Math.PI * 2); c.moveTo(10.7, 9); c.arc(9, 9, 1.7, 0, Math.PI * 2); c.fill();
      } else if (kind === 'com') {
        // (0.15) พาณิชย์: ตารางสีขาวเหมือนแผนผังร้านค้า
        c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.6;
        c.moveTo(0, 6); c.lineTo(12, 6); c.moveTo(6, 0); c.lineTo(6, 12);
      } else {
        c.strokeStyle = 'rgba(150,88,232,.95)'; c.lineWidth = 3.2;
        c.moveTo(-3, -3); c.lineTo(15, 15); c.moveTo(9, -3); c.lineTo(15, 3); c.moveTo(-3, 9); c.lineTo(3, 15);
      }
      if (kind !== 'live') c.stroke();
      e = pats[kind] = { cv, pat: null, ctx: null };
    }
    if (e.ctx !== ctx) {
      e.ctx = ctx;
      try { e.pat = ctx.createPattern(e.cv, 'repeat'); } catch (_) { e.pat = null; }
    }
    return e.pat;
  }
  const zfill = (k, a) => `rgba(${ZC[k][0]},${ZC[k][1]},${ZC[k][2]},${a})`;
  //  opt = { strong: bool, preview: { kind, cells: [[x,y,ok]] } }
  R.drawZones = function (ctx, view, opt) {
    const G = FC.G, list = G.zoneList();
    const strong = opt && opt.strong;
    const inView = (x, y) => {
      const c = iso(x + 0.5, y + 0.5);
      return c[0] > view[0] - 60 && c[0] < view[2] + 60 && c[1] > view[1] - 40 && c[1] < view[3] + 60;
    };
    list.forEach(([x, y, k]) => {
      if (!inView(x, y)) return;
      const o = G.objAt(x, y), built = o && !G.isWild(o);
      const a = strong ? (built ? 0.22 : 0.4) : built ? 0 : 0.17;
      if (a <= 0) return;
      const d = R.dia(x, y, 1, 1, 0.04);
      // ถนนยังไปไม่ถึง: สีจาง ๆ เทา ๆ (ยังพัฒนาไม่ได้)
      const ok = built || G.zoneServed(x, y, k);
      R.fillPoly(ctx, d, ok ? zfill(k, k === 'farm' || k === 'live' ? a * 0.8 : k === 'ind' || k === 'com' ? a * 0.7 : a) : `rgba(150,150,140,${(a * 0.9).toFixed(2)})`);
      // โซนเกษตร/อุตสาหกรรม: ลายทแยงแบบผังเมืองจริง (สีเขียว/ม่วงบนหญ้ามองยาก)
      const pat = k !== 'res' ? zonePattern(ctx, k) : null;
      if (pat) {
        ctx.globalAlpha = (strong ? 0.75 : k === 'ind' ? 0.5 : 0.45) * (ok ? 1 : 0.6);
        ctx.fillStyle = pat;
        R.poly(ctx, d); ctx.fill();
        ctx.globalAlpha = 1;
      }
    });
    // เส้นขอบโซน (เส้นประตามขอบที่ช่องข้าง ๆ ไม่ใช่โซนเดียวกัน)
    ctx.save();
    ctx.lineWidth = strong ? 2.2 : 1.5;
    ctx.setLineDash(strong ? [] : [5, 4]);
    list.forEach(([x, y, k]) => {
      if (!inView(x, y)) return;
      const same = (dx, dy) => G.zoneAt(x + dx, y + dy) === k;
      ctx.strokeStyle = zfill(k, strong ? 0.95 : 0.7);
      ctx.beginPath();
      if (!same(0, -1)) { ctx.moveTo(...P(x, y)); ctx.lineTo(...P(x + 1, y)); }
      if (!same(1, 0)) { ctx.moveTo(...P(x + 1, y)); ctx.lineTo(...P(x + 1, y + 1)); }
      if (!same(0, 1)) { ctx.moveTo(...P(x + 1, y + 1)); ctx.lineTo(...P(x, y + 1)); }
      if (!same(-1, 0)) { ctx.moveTo(...P(x, y + 1)); ctx.lineTo(...P(x, y)); }
      ctx.stroke();
    });
    ctx.restore();
    // ป้ายห้ามเข้า = ถนนยังไม่ถึง (ตอนวาดโซนแสดงทุกช่อง ตอนเล่นปกติแสดงกลุ่มละป้าย)
    G.noRoadAreas().forEach((r) => {
      if (strong) r.cells.forEach(([x, y]) => { if (inView(x, y)) noRoadSign(ctx, x, y, 0.75); });
      else if (inView(r.at[0], r.at[1])) noRoadSign(ctx, r.at[0], r.at[1], 1);
    });
    // ตัวอย่างตอนลากวาดโซน
    const pv = opt && opt.preview;
    if (pv) {
      pv.cells.forEach(([x, y, ok]) => {
        if (pv.kind === 'unroad') { // รื้อถนน: ช่องที่เป็นถนนสีแดงสด + กากบาทขาว
          if (!ok) return;
          R.fillPoly(ctx, R.dia(x, y, 1, 1, 0.06), 'rgba(235,60,45,.72)');
          ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
          R.line(ctx, P(x + 0.3, y + 0.3), P(x + 0.7, y + 0.7)); R.line(ctx, P(x + 0.7, y + 0.3), P(x + 0.3, y + 0.7));
          ctx.restore();
          return;
        }
        const col = !ok ? 'rgba(255,80,70,.28)' : pv.kind === 'erase' ? 'rgba(255,255,255,.45)' : zfill(pv.kind, 0.55);
        R.fillPoly(ctx, R.dia(x, y, 1, 1, 0.06), col);
      });
      if (pv.rect) {
        const [x0, y0, x1, y1] = pv.rect;
        poly(ctx, [P(x0, y0), P(x1 + 1, y0), P(x1 + 1, y1 + 1), P(x0, y1 + 1)]);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
      }
    }
  };

  // ---------------------------------------------------------
  //  ไอคอน (กรอบ 64×64)
  // ---------------------------------------------------------
  const I = R.ICONS;
  I.plot = (c) => {
    const d = [[32, 18], [58, 32], [32, 46], [6, 32]];
    fillPoly(c, d.map(([x, y]) => [x, y + 5]), '#6e4426');
    fillPoly(c, d, '#8a5a32');
    c.strokeStyle = '#6a3f20'; c.lineWidth = 2;
    for (let k = 1; k < 4; k++) line(c, R.lerp(d[0], d[3], k / 4), R.lerp(d[1], d[2], k / 4));
    c.strokeStyle = '#8cbf55'; c.lineWidth = 4; poly(c, d); c.stroke();
    for (let k = 0; k < 5; k++) {
      const p = R.lerp(R.lerp(d[0], d[3], 0.3), R.lerp(d[1], d[2], 0.3), (k + 0.5) / 5);
      c.strokeStyle = '#5cb53a'; c.lineWidth = 2; line(c, p, [p[0] - 2, p[1] - 7]); line(c, p, [p[0] + 2, p[1] - 6]);
    }
    c.strokeStyle = '#6f4520'; c.lineWidth = 2.5; line(c, [14, 34], [14, 10]);
    fillPoly(c, [[15, 10], [28, 14], [15, 19]], '#ef6b5b');
  };
  I.priceboard = (c) => {
    c.fillStyle = '#6f4520'; c.fillRect(10, 14, 5, 44); c.fillRect(49, 14, 5, 44);
    rrect(c, 7, 12, 50, 36, 3); c.fillStyle = '#c98d52'; c.fill();
    rrect(c, 10, 15, 44, 30, 2); c.fillStyle = '#2f5d47'; c.fill();
    fillPoly(c, [[4, 13], [32, 2], [60, 13]], '#d9493b');
    [[21, '#8dec6a', 1], [30, '#ff8a7a', -1], [39, '#8dec6a', 1]].forEach(([y, col, up]) => {
      circle(c, 17, y, 3, '#ffd23f');
      c.fillStyle = '#fffdf2'; c.fillRect(23, y - 1.5, 16, 3);
      c.fillStyle = col; c.beginPath();
      c.moveTo(43, y + 3 * up); c.lineTo(50, y + 3 * up); c.lineTo(46.5, y - 3 * up); c.closePath(); c.fill();
    });
  };
  I.coop = (c) => {
    rrect(c, 10, 30, 44, 26, 2); c.fillStyle = '#f0cf93'; c.fill();
    c.fillStyle = '#47a565'; c.beginPath(); c.moveTo(4, 32); c.lineTo(32, 12); c.lineTo(60, 32); c.closePath(); c.fill();
    rrect(c, 24, 38, 16, 18, 1); c.fillStyle = '#2f6b45'; c.fill();
    rrect(c, 20, 31, 24, 6, 1.5); c.fillStyle = '#fff8e8'; c.fill();
    ell(c, 50, 52, 7, 5, 0, '#efe2c4'); ell(c, 50, 46, 6, 4.5, 0, '#f6ecd4');
    ell(c, 13, 52, 6, 4.5, 0, '#efe2c4');
  };
  const zoneIcon = (col, col2, deco) => (c) => {
    const d = [[32, 14], [60, 30], [32, 46], [4, 30]];
    fillPoly(c, d.map(([x, y]) => [x, y + 6]), col2);
    fillPoly(c, d, col);
    c.setLineDash([5, 4]); c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; poly(c, d); c.stroke(); c.setLineDash([]);
    deco(c);
  };
  I.zone_res = zoneIcon('#ffd76a', '#d9a531', (c) => {
    rrect(c, 22, 18, 20, 16, 2); c.fillStyle = '#fff4dc'; c.fill();
    fillPoly(c, [[18, 20], [32, 8], [46, 20]], '#e2574c');
    rrect(c, 29, 25, 6, 9, 1); c.fillStyle = '#a8673b'; c.fill();
  });
  I.zone_farm = zoneIcon('#9fd86a', '#5fae3a', (c) => {
    c.strokeStyle = '#6a3f20'; c.lineWidth = 2;
    for (let k = 0; k < 3; k++) line(c, [16 + k * 9, 30 + k * 4.5], [32 + k * 9, 22 + k * 4.5]);
    [[26, 22], [34, 26], [42, 30], [22, 30], [30, 34]].forEach(([x, y]) => { c.strokeStyle = '#3f8f2a'; c.lineWidth = 2; line(c, [x, y], [x - 2, y - 8]); line(c, [x, y], [x + 2, y - 7]); });
  });
  I.zone_ind = zoneIcon('#c9a8ef', '#8f63c4', (c) => {
    c.fillStyle = '#b5533c'; c.fillRect(20, 20, 18, 12);
    fillPoly(c, [[18, 21], [29, 14], [40, 21]], '#76838f');
    c.fillStyle = '#9c4433'; c.fillRect(41, 8, 5, 24);
    circle(c, 46, 6, 3.5, 'rgba(255,255,255,.85)'); circle(c, 51, 3, 2.5, 'rgba(255,255,255,.7)');
  });
  I.mill = (c) => {
    c.fillStyle = '#cfc8bb'; c.fillRect(6, 50, 52, 6);
    rrect(c, 8, 26, 34, 26, 2); c.fillStyle = '#b5533c'; c.fill();
    fillPoly(c, [[4, 28], [25, 12], [46, 28]], '#76838f');
    rrect(c, 18, 36, 14, 16, 1); c.fillStyle = '#5a6470'; c.fill();
    c.fillStyle = '#9c4433'; c.fillRect(46, 10, 8, 42);
    c.fillStyle = '#4b3a34'; c.fillRect(45, 8, 10, 4);
    circle(c, 52, 4, 4, 'rgba(230,226,218,.95)');
    rrect(c, 34, 32, 10, 20, 3); c.fillStyle = '#c9d0d6'; c.fill();
  };
  I.zone_erase = zoneIcon('#eceae4', '#bdb8ad', (c) => {
    c.strokeStyle = '#e8504a'; c.lineWidth = 5; c.lineCap = 'round';
    line(c, [22, 20], [42, 40]); line(c, [42, 20], [22, 40]);
  });
  I.farmer = (c) => {
    circle(c, 32, 30, 11, '#f6d1b0');
    ell(c, 32, 21, 20, 6, 0, '#e8c46a'); ell(c, 32, 17, 10, 7, 0, '#f2d27e');
    rrect(c, 19, 41, 26, 18, 9); c.fillStyle = '#4f9be0'; c.fill();
    c.strokeStyle = '#8b5a2b'; c.lineWidth = 3; line(c, [50, 22], [44, 58]);
    fillPoly(c, [[46, 20], [58, 22], [54, 28]], '#9aa3ac');
    circle(c, 28, 31, 1.6, '#3a2a20'); circle(c, 36, 31, 1.6, '#3a2a20');
  };
})();
