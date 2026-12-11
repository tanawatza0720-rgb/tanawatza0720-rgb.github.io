// =============================================================
//  Farm City - งานวาดส่วนเมือง (บ้าน ศาลาว่าการ ตลาด ชาวเมือง)
// =============================================================
(function () {
  const D = FC.D, R = FC.R, TC = D.town;
  const { P, iso, poly, fillPoly, line, dia, circle, ell, rrect, hash, lerp } = R;
  const TAU = Math.PI * 2;

  const shade = R.shade;
  // ผนังแบบเรียบ (ใช้กับของชิ้นเล็ก)
  function walls(ctx, x0, y0, x1, y1, h0, h1, cl, cr) {
    fillPoly(ctx, [P(x0, y1, h0), P(x1, y1, h0), P(x1, y1, h1), P(x0, y1, h1)], cl);
    fillPoly(ctx, [P(x1, y1, h0), P(x1, y0, h0), P(x1, y0, h1), P(x1, y1, h1)], cr);
  }
  function text(ctx, s, x, y, font, col, maxW) {
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = col;
    R.ctext(ctx, s, x, y, maxW);
  }
  // หลังคาจั่ว (สันขนานแกน x หน้าจั่วอยู่ด้านขวา) มีไล่เฉดและลายกระเบื้อง
  function gableRoof(c, x0, y0, x1, y1, wallH, rh, ov, rc, trim) {
    const ym = (y0 + y1) / 2, eh = wallH - 2;
    const R1 = P(x0 - ov, ym, wallH + rh), R2 = P(x1 + ov, ym, wallH + rh);
    const e1 = P(x0 - ov, y1 + ov, eh), e2 = P(x1 + ov, y1 + ov, eh);
    fillPoly(c, [e1, e2, [e2[0], e2[1] + 3], [e1[0], e1[1] + 3]], shade(rc, 0.55));
    c.fillStyle = R.lg(c, 0, R1[1], 0, e1[1], [[0, shade(rc, 1.14)], [1, shade(rc, 0.84)]]);
    poly(c, [e1, e2, R2, R1]); c.fill();
    c.strokeStyle = shade(rc, 0.72); c.lineWidth = 1;
    const rows = 5;
    for (let k = 1; k < rows; k++) {
      const a = lerp(e1, R1, k / rows), b = lerp(e2, R2, k / rows);
      line(c, a, b);
      const n = 9;
      for (let j = 0; j < n; j++) {
        const q = lerp(a, b, (j + (k % 2) * 0.5) / n), q2 = lerp(lerp(e1, R1, (k - 1) / rows), lerp(e2, R2, (k - 1) / rows), (j + (k % 2) * 0.5) / n);
        line(c, q, [q[0] + (q2[0] - q[0]) * 0.9, q[1] + (q2[1] - q[1]) * 0.9]);
      }
    }
    c.strokeStyle = shade(rc, 0.6); c.lineWidth = 3; line(c, R1, R2);
    c.strokeStyle = trim || 'rgba(255,255,255,.7)'; c.lineWidth = 1.8;
    line(c, e1, e2); line(c, e2, R2); line(c, R2, P(x1 + ov, y0 - ov, eh));
    return { R1, R2, e1, e2, ym };
  }

  // ---------------------------------------------------------
  //  บ้านชาวเมือง (เลเวล 1-3, กำลังสร้าง, บ้านร้าง)
  // ---------------------------------------------------------
  const WALLS = ['#fff1d6', '#ffe1e8', '#e2efff', '#e4f6d4', '#fff3b3', '#f1e3ff'];
  const ROOFS = ['#e2574c', '#4f86d6', '#4fa34f', '#ef8a37', '#9568d0', '#d9608f'];
  const houseGeo = (lvl) => {
    const ins = lvl === 1 ? 0.17 : 0.11;
    return { x0: ins, y0: ins, x1: 1 - ins, y1: 1 - ins, wallH: lvl === 3 ? 44 : lvl === 2 ? 29 : 24, rh: lvl === 1 ? 18 : 21 };
  };
  function houseArt(c, v, lvl, doorX, ab) {
    const { x0, y0, x1, y1, wallH, rh } = houseGeo(lvl);
    const wc = ab ? '#cfc9bf' : WALLS[v % WALLS.length];
    const rc = ab ? '#8f887d' : ROOFS[(v * 7 + 3) % ROOFS.length];
    const ov = 0.1, ym = (y0 + y1) / 2;
    R.softPoly(c, [P(x0, y0), P(x1 + 0.45, y0 + 0.05), P(x1 + 0.45, y1 + 0.12), P(x0, y1)], 0.32);
    // ทางเดินหินหน้าประตู
    for (let k = 0; k < 2; k++) {
      const p = doorX ? P(x1 + 0.1 + k * 0.08, 0.5) : P(0.5, y1 + 0.1 + k * 0.08);
      ell(c, p[0], p[1], 4.5, 2.3, 0, '#d8d1c3');
    }
    const R1 = P(x0 - ov, ym, wallH + rh), R2 = P(x1 + ov, ym, wallH + rh);
    fillPoly(c, [P(x0 - ov, y0 - ov, wallH - 2), P(x1 + ov, y0 - ov, wallH - 2), R2, R1], shade(rc, 0.6));
    R.walls(c, x0, y0, x1, y1, 0, 4, '#b8a891', '#9f8f78', true);
    R.walls(c, x0, y0, x1, y1, 4, wallH, wc, shade(wc, 0.9));
    const gab = [P(x1, y1, wallH), P(x1, y0, wallH), P(x1, ym, wallH + rh)];
    c.fillStyle = R.vgrad(c, gab, shade(wc, 0.98), shade(wc, 0.85)); poly(c, gab); c.fill();
    const FL = (u, h) => P(x0 + (x1 - x0) * u, y1, h);
    const FR = (u, h) => P(x1, y1 - (y1 - y0) * u, h);
    c.strokeStyle = 'rgba(80,50,20,.07)'; c.lineWidth = 1;
    for (let h = 8; h < wallH; h += 4) { line(c, FL(0, h), FL(1, h)); line(c, FR(0, h), FR(1, h)); }
    if (lvl === 3) {
      c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 2.4;
      line(c, FL(0, 23), FL(1, 23)); line(c, FR(0, 23), FR(1, 23));
    }
    const DF = doorX ? FR : FL, WF = doorX ? FL : FR;
    const accent = ab ? '#8a8378' : shade(rc, 0.95);
    // ประตู
    const door = [DF(0.36, 4), DF(0.64, 4), DF(0.64, 19), DF(0.36, 19)];
    c.fillStyle = R.vgrad(c, door, ab ? '#857a6c' : '#b8743f', ab ? '#655c50' : '#8c5126'); poly(c, door); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; poly(c, door); c.stroke();
    const kn = DF(0.58, 11); circle(c, kn[0], kn[1], 1, '#ffd84a');
    fillPoly(c, [DF(0.3, 19), DF(0.7, 19), DF(0.7, 22), DF(0.3, 22)], accent);
    // หน้าต่าง + บานเกล็ด
    const win = (F, u0, u1, h0, h1) => {
      const du = (u1 - u0) * 0.32;
      if (!ab) {
        fillPoly(c, [F(u0 - du, h0), F(u0, h0), F(u0, h1), F(u0 - du, h1)], accent);
        fillPoly(c, [F(u1, h0), F(u1 + du, h0), F(u1 + du, h1), F(u1, h1)], accent);
      }
      const w = [F(u0, h0), F(u1, h0), F(u1, h1), F(u0, h1)];
      c.fillStyle = ab ? '#5e584f' : R.vgrad(c, w, '#d8f2ff', '#8fcdef'); poly(c, w); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 1.6; poly(c, w); c.stroke();
      if (ab) {
        c.strokeStyle = '#8b6a45'; c.lineWidth = 2;
        line(c, F(u0 - 0.04, h0 + 1), F(u1 + 0.04, h1 - 1)); line(c, F(u0 - 0.04, h1 - 1), F(u1 + 0.04, h0 + 1));
      } else {
        c.lineWidth = 1; line(c, F((u0 + u1) / 2, h0), F((u0 + u1) / 2, h1)); line(c, F(u0, (h0 + h1) / 2), F(u1, (h0 + h1) / 2));
      }
    };
    win(WF, 0.33, 0.67, 9, 18);
    if (lvl >= 2) win(DF, 0.78, 0.92, 9, 16);
    if (lvl === 3) { win(WF, 0.33, 0.67, 29, 38); win(DF, 0.33, 0.67, 29, 38); }
    if (!ab) {
      const a = WF(0.28, 8), b = WF(0.72, 8);
      c.strokeStyle = '#7a4a24'; c.lineWidth = 3.4; line(c, a, b);
      for (let k = 0; k < 5; k++) {
        const p = lerp(a, b, (k + 0.5) / 5);
        ell(c, p[0], p[1] - 2, 2.2, 1.6, 0, '#4fa832');
        circle(c, p[0] + 0.5, p[1] - 3, 1.4, ['#ff6fa8', '#ffd23f', '#ffffff'][k % 3]);
      }
    }
    // หลังคา
    gableRoof(c, x0, y0, x1, y1, wallH, rh, ov, rc, ab ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.75)');
    // ปล่องไฟ
    if (lvl >= 2) {
      const cx = x0 + (x1 - x0) * 0.28, cy = ym + 0.08, hb = wallH + rh * 0.55;
      R.walls(c, cx - 0.06, cy - 0.06, cx + 0.06, cy + 0.06, hb, hb + 13, ab ? '#8a8174' : '#c4634a', ab ? '#6f685d' : '#9d4a36', true);
      R.top(c, cx - 0.07, cy - 0.07, cx + 0.07, cy + 0.07, hb + 13, ab ? '#5f584d' : '#5a2f22');
    }
    if (ab) {
      const p = iso(0.5, 0.5);
      c.save(); c.translate(p[0] + 14, p[1] - 6); c.rotate(0.15);
      rrect(c, -10, -6, 20, 11, 2); c.fillStyle = '#efe4cf'; c.fill();
      c.strokeStyle = '#8b6a45'; c.lineWidth = 1; c.stroke();
      text(c, 'ร้าง', 0, 0, '600 7px Mitr, sans-serif', '#8b5a2b');
      c.restore();
    }
  }
  // (0.43) บ้าน 3D 6 แบบ × 2 ชุดสี เลือกจาก o.v (แบบ = v % 6 · ชุดสี = floor(v / 6) % 2)
  //   0 เรือนไทยใต้ถุนสูง · 1 ปั้นหยา · 2 หลังคาจั่วมีปล่องไฟ (มีควัน) · 3 โมเดิร์น · 4 ครึ่งปูนครึ่งไม้ · 5 มะนิลา
  R.houseKey = (o, lvl, doorX) => { const v = o.v || 0; return 'house|' + (v % 6) + '|' + (Math.floor(v / 6) % 2) + '|' + lvl + '|' + (doorX ? 1 : 0); };
  R.houseStyle = (o) => (o.v || 0) % 6;
  // ภาพมืดลงของบ้านหลังนั้น (บ้านร้าง 'ab' · ไฟไหม้ 'burnt') ทำครั้งเดียวแล้วเก็บไว้
  const HDARK = new Map();
  R.houseDark = function (key, kind) {
    const a = R.asset(key);
    if (!a || !a.cv || !(a.cv.naturalWidth || a.cv.width)) return null;
    const ck = key + '|' + kind + (R.snowy ? '|s' : '');
    if (HDARK.has(ck)) return HDARK.get(ck);
    const w = a.cv.naturalWidth || a.cv.width, h = a.cv.naturalHeight || a.cv.height;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    c.drawImage(a.cv, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = kind === 'burnt' ? 'rgba(38,24,16,0.66)' : 'rgba(70,60,50,0.5)';
    c.fillRect(0, 0, w, h);
    const e = { cv, x0: a.x0, y0: a.y0, w: a.w, h: a.h, mk: a.mk };
    HDARK.set(ck, e);
    return e;
  };
  R.draw.house = function (ctx, o, t) {
    if (o.b) return drawConstruction(ctx, o, t);
    const G = FC.G;
    const v = o.v || 0, lvl = o.lvl || 1, ab = !!o.abandoned;
    const doorX = G.isPath(o.x + 1, o.y) && !G.isPath(o.x, o.y + 1);
    const hk = R.houseKey(o, lvl, doorX);
    const a3 = ab ? R.houseDark(hk, 'ab') : R.asset(hk);
    if (a3) {
      const a = iso(o.x, o.y);
      R.blit(ctx, a3, a[0], a[1]);
      if (ab) {
        const p = iso(o.x + 0.5, o.y + 0.5);
        ctx.save(); ctx.translate(p[0] + 14, p[1] - 6); ctx.rotate(0.15);
        rrect(ctx, -10, -6, 20, 11, 2); ctx.fillStyle = '#efe4cf'; ctx.fill();
        ctx.strokeStyle = '#8b6a45'; ctx.lineWidth = 1; ctx.stroke();
        text(ctx, 'ร้าง', 0, 0, '600 7px Mitr, sans-serif', '#8b5a2b', 17);
        ctx.restore();
      } else if (lvl >= 2 && R.houseStyle(o) === 2) {
        // ควันปล่องไฟ: เฉพาะแบบที่ 2 (บ้านหลังคาจั่วมีปล่องไฟ)
        const { x0, y0, x1, y1, wallH, rh } = houseGeo(lvl);
        const cp = P(o.x + x0 + (x1 - x0) * 0.28, o.y + (y0 + y1) / 2 + 0.08, wallH + rh + 16);
        for (let k = 0; k < 3; k++) {
          const ph = (t * 0.45 + k / 3 + hash(o.id, 4)) % 1;
          ctx.globalAlpha = 0.5 * (1 - ph);
          circle(ctx, cp[0] + Math.sin(ph * 6 + k) * 2.5, cp[1] - ph * 20, 2.6 + ph * 3.4, '#ffffff');
        }
        ctx.globalAlpha = 1;
      }
      return;
    }
    const e = R.sprite('house|' + (v % 36) + '|' + lvl + '|' + (doorX ? 1 : 0) + '|' + (ab ? 1 : 0), [-62, -112, 74, 58], (c) => houseArt(c, v, lvl, doorX, ab));
    const a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
    if (lvl >= 2 && !ab) {
      const { x0, y0, x1, y1, wallH, rh } = houseGeo(lvl);
      const ym = (y0 + y1) / 2;
      const cp = P(o.x + x0 + (x1 - x0) * 0.28, o.y + ym + 0.08, wallH + rh * 0.55 + 14);
      for (let k = 0; k < 3; k++) {
        const ph = (t * 0.45 + k / 3 + hash(o.id, 4)) % 1;
        ctx.globalAlpha = 0.5 * (1 - ph);
        circle(ctx, cp[0] + Math.sin(ph * 6 + k) * 2.5, cp[1] - ph * 20, 2.6 + ph * 3.4, '#ffffff');
      }
      ctx.globalAlpha = 1;
    }
  };
  R.boundsFor.house = (o) => {
    const [cx, cy] = iso(o.x + 0.5, o.y + 0.5);
    let top = cy - (o.lvl === 3 ? 90 : 70);
    // (0.43) บ้านบางแบบสูงกว่า (เรือนไทย บ้านสองชั้น): ใช้ขอบบนของภาพจริง
    if (!o.b && FC.G && R.houseKey) {
      const a = R.asset(R.houseKey(o, o.lvl || 1, FC.G.isPath(o.x + 1, o.y) && !FC.G.isPath(o.x, o.y + 1)));
      if (a) top = Math.min(top, iso(o.x, o.y)[1] + a.y0 + 8);
    }
    return [cx - 42, top, cx + 42, cy + 22];
  };

  function drawConstruction(ctx, o, t) {
    const town = FC.G.S.town;
    const total = (o.lvl > 1 ? TC.upgradeDays : TC.buildDays) * D.DAY_LEN;
    const p = Math.max(0, Math.min(1, 1 - (o.b - town.clock) / total));
    const x0 = o.x + 0.14, y0 = o.y + 0.14, x1 = o.x + 0.86, y1 = o.y + 0.86;
    fillPoly(ctx, dia(o.x, o.y, 1, 1, 0.08), '#cfac78');
    const h = 8 + 26 * Math.min(1, p * 1.4);
    if (p > 0.45) {
      const wh = Math.min(26, (p - 0.45) * 2 * 26);
      walls(ctx, x0, y0, x1, y1, 0, wh, '#f3e2c0', '#dcc7a0');
    }
    ctx.strokeStyle = '#a8703f'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].forEach(([x, y]) => line(ctx, P(x, y), P(x, y, h)));
    ctx.lineWidth = 2;
    poly(ctx, [P(x0, y0, h), P(x1, y0, h), P(x1, y1, h), P(x0, y1, h)]); ctx.stroke();
    line(ctx, P(x0, y1, 2), P(x1, y1, h)); line(ctx, P(x1, y1, 2), P(x1, y0, h));
    const c = iso(o.x + 0.8, o.y + 0.84);
    for (let k = 0; k < 3; k++) { rrect(ctx, c[0] - 9, c[1] - 3 - k * 3, 18, 3, 1); ctx.fillStyle = k % 2 ? '#c98a4b' : '#b8793e'; ctx.fill(); }
    const ph = (t * 1.6 + hash(o.id, 2)) % 1;
    if (ph < 0.5) {
      const q = P(x1, y1 - (y1 - y0) * 0.5, h);
      ctx.globalAlpha = 1 - ph * 2;
      for (let k = 0; k < 3; k++) circle(ctx, q[0] + (k - 1) * 4 * (1 + ph), q[1] - 2 - ph * 8, 1.6, '#ffffff');
      ctx.globalAlpha = 1;
    }
    const b = P(o.x + 0.5, o.y + 0.5, h + 22);
    rrect(ctx, b[0] - 19, b[1] - 4, 38, 8, 4); ctx.fillStyle = '#fff6e2'; ctx.fill();
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 1.5; ctx.stroke();
    rrect(ctx, b[0] - 17, b[1] - 2, 34 * p, 4, 2); ctx.fillStyle = '#74c936'; ctx.fill();
  }

  // ---------------------------------------------------------
  //  ที่ดินว่างสำหรับสร้างบ้าน
  // ---------------------------------------------------------
  function lotArt(c) {
    const pts = dia(0, 0, 1, 1, 0.12);
    fillPoly(c, pts, 'rgba(120,170,50,.4)');
    c.setLineDash([4, 4]); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.5;
    poly(c, pts); c.stroke(); c.setLineDash([]);
    pts.forEach((p) => {
      c.fillStyle = R.lg(c, p[0] - 1.5, 0, p[0] + 1.5, 0, [[0, '#b07a45'], [1, '#7a4f26']]);
      rrect(c, p[0] - 1.6, p[1] - 10, 3.2, 11, 1); c.fill();
      circle(c, p[0], p[1] - 10, 2, '#e8504a');
    });
    const [cx, cy] = iso(0.5, 0.42);
    rrect(c, cx - 1.2, cy - 16, 2.4, 16, 1); c.fillStyle = '#8b5a2b'; c.fill();
    rrect(c, cx - 13, cy - 27, 26, 13, 2.5); c.fillStyle = '#fff8e8'; c.fill();
    c.strokeStyle = '#a0703f'; c.lineWidth = 1.3; c.stroke();
    text(c, 'ว่าง', cx, cy - 20.5, '600 8.5px Mitr, sans-serif', '#8b5a2b');
  }
  R.draw.lot = function (ctx, o) {
    const e = R.sprite('lot', [-52, -34, 52, 52], lotArt);
    const a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
    if (e.asset) { const s = iso(o.x + 0.5, o.y + 0.42); text(ctx, 'ว่าง', s[0], s[1] - 21, '600 8.5px Mitr, sans-serif', '#8b5a2b', 22); }
  };

  // ---------------------------------------------------------
  //  ศาลาว่าการ (2×2)
  // ---------------------------------------------------------
  const HALL = { x0: 0.08, y0: 0.08, x1: 1.92, y1: 1.92, wallH: 48, rh: 32 };
  function hallArt(c) {
    const { x0, y0, x1, y1, wallH, rh } = HALL, ov = 0.1;
    R.softPoly(c, [P(0.1, 0.1), P(2.7, 0.2), P(2.7, 2.1), P(0.1, 2)], 0.34);
    R.walls(c, 0.02, 0.02, 1.98, 1.98, 0, 6, '#ddd5c5', '#c3b9a6', true);
    R.top(c, 0.02, 0.02, 1.98, 1.98, 6, '#ebe5d8');
    R.walls(c, x0, y0, x1, y1, 6, wallH, '#fff4de', '#eedab6');
    const FL = (u, h) => P(x0 + (x1 - x0) * u, y1, h);
    const FR = (u, h) => P(x1, y1 - (y1 - y0) * u, h);
    [0.12, 0.42, 0.72].forEach((u) => {
      const w = [FL(u, 16), FL(u + 0.16, 16), FL(u + 0.16, 33), FL(u, 33)];
      c.fillStyle = R.vgrad(c, w, '#d8f2ff', '#8fcdef'); poly(c, w); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 2; poly(c, w); c.stroke();
      const top = FL(u + 0.08, 35); c.beginPath(); c.ellipse(top[0], top[1], 7, 4, -0.45, Math.PI, 0); c.fillStyle = '#ffffff'; c.fill();
      fillPoly(c, [FL(u - 0.02, 14), FL(u + 0.18, 14), FL(u + 0.18, 16), FL(u - 0.02, 16)], '#e8d8bb');
    });
    // บันได + ประตู + เสา
    for (let k = 0; k < 3; k++) {
      const d = 0.08 * (3 - k);
      R.walls(c, x1, 0.62, x1 + d, 1.38, k * 2, k * 2 + 2.5, '#e6e0d4', '#cfc6b6', true);
      R.top(c, x1, 0.62, x1 + d, 1.38, k * 2 + 2.5, '#f2eee6');
    }
    const door = [FR(0.4, 6), FR(0.6, 6), FR(0.6, 31), FR(0.4, 31)];
    c.fillStyle = R.vgrad(c, door, '#9c5a30', '#6f3c1c'); poly(c, door); c.fill();
    c.strokeStyle = '#ffe7a3'; c.lineWidth = 1.5; poly(c, door); c.stroke();
    line(c, FR(0.5, 6), FR(0.5, 31));
    [0.1, 0.3, 0.7, 0.9].forEach((u) => {
      const col = [FR(u - 0.035, 6), FR(u + 0.035, 6), FR(u + 0.035, wallH - 5), FR(u - 0.035, wallH - 5)];
      c.fillStyle = R.lg(c, col[0][0], 0, col[1][0], 0, [[0, '#ffffff'], [1, '#d9cfbd']]); poly(c, col); c.fill();
    });
    R.walls(c, x0, y0, x1, y1, wallH - 6, wallH, '#f8e6c0', '#e2cba0', true);
    // หลังคาทรงปั้นหยา
    const A = P(x0 - ov, y0 - ov, wallH), B = P(x1 + ov, y0 - ov, wallH), C = P(x1 + ov, y1 + ov, wallH), Dd = P(x0 - ov, y1 + ov, wallH);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const apex = P(cx, cy, wallH + rh);
    fillPoly(c, [A, B, apex], '#33599c');
    c.fillStyle = R.lg(c, 0, apex[1], 0, Dd[1], [[0, '#6a9ee6'], [1, '#3f73c4']]); poly(c, [Dd, C, apex]); c.fill();
    c.fillStyle = R.lg(c, 0, apex[1], 0, C[1], [[0, '#4f84d0'], [1, '#2f5ea8']]); poly(c, [C, B, apex]); c.fill();
    c.strokeStyle = 'rgba(20,40,90,.25)'; c.lineWidth = 1;
    for (let k = 1; k < 6; k++) { line(c, lerp(Dd, apex, k / 6), lerp(C, apex, k / 6)); line(c, lerp(C, apex, k / 6), lerp(B, apex, k / 6)); }
    c.strokeStyle = '#ffffff'; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(...Dd); c.lineTo(...C); c.lineTo(...B); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.6; line(c, C, apex);
    // หอนาฬิกา
    const tb = wallH + rh * 0.45, tt = wallH + rh + 18, s = 0.22;
    R.walls(c, cx - s, cy - s, cx + s, cy + s, tb, tt, '#fff4de', '#eedab6', true);
    const clk = P(cx, cy + s, tt - 11);
    circle(c, clk[0], clk[1], 7.4, '#8b5a2b');
    circle(c, clk[0], clk[1], 6.3, '#ffffff');
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; circle(c, clk[0] + Math.cos(a) * 5, clk[1] + Math.sin(a) * 5, 0.5, '#8b5a2b'); }
    const tD = P(cx - s - 0.05, cy + s + 0.05, tt), tC = P(cx + s + 0.05, cy + s + 0.05, tt), tB = P(cx + s + 0.05, cy - s - 0.05, tt);
    const tap = P(cx, cy, tt + 17);
    c.fillStyle = R.lg(c, 0, tap[1], 0, tD[1], [[0, '#f06a5c'], [1, '#c4453b']]); poly(c, [tD, tC, tap]); c.fill();
    fillPoly(c, [tC, tB, tap], '#a8392f');
    c.strokeStyle = '#8b6a45'; c.lineWidth = 1.5; line(c, tap, [tap[0], tap[1] - 18]);
  }
  R.draw.hall = function (ctx, o, t) {
    const e = R.sprite('hall', [-110, -170, 150, 110], hallArt);
    const a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
    // (0.30.1) ภาพ 3D ศาลาว่าการแบบไทยจาก Tripo: นาฬิกาวาดอยู่ในภาพแล้ว เหลือธงโบกบนเสายอดหอ (เสาสูงถึง 116px ที่ x 1.011 y 0.992)
    if (e.asset) { flagWave(ctx, P(o.x + 1.011, o.y + 0.992, 98.5), t); return; }
    const { x0, y0, x1, y1, wallH, rh } = HALL;
    const cx = o.x + (x0 + x1) / 2, cy = o.y + (y0 + y1) / 2, s = 0.22, tt = wallH + rh + 18;
    const clk = P(cx, cy + s, tt - 11);
    const dayP = FC.G && FC.G.S ? FC.G.S.town.time / D.DAY_LEN : 0;
    const ah = dayP * TAU * 2 - Math.PI / 2, am = dayP * TAU * 24 - Math.PI / 2;
    ctx.strokeStyle = '#3d2a18'; ctx.lineCap = 'round';
    ctx.lineWidth = 1.6; line(ctx, clk, [clk[0] + Math.cos(ah) * 3.4, clk[1] + Math.sin(ah) * 3.4]);
    ctx.lineWidth = 1; line(ctx, clk, [clk[0] + Math.cos(am) * 5, clk[1] + Math.sin(am) * 5]);
    flagWave(ctx, P(cx, cy, tt + 17), t);
  };
  // ธงเหลืองโบกบนยอดเสา (tap = จุดอ้างอิงใต้ธง 18px)
  function flagWave(ctx, tap, t) {
    ctx.beginPath();
    ctx.moveTo(tap[0], tap[1] - 18);
    for (let i = 0; i <= 6; i++) ctx.lineTo(tap[0] + i * 2.5, tap[1] - 18 + Math.sin(t * 5 - i * 0.8) * 1.4);
    for (let i = 6; i >= 0; i--) ctx.lineTo(tap[0] + i * 2.5, tap[1] - 11 + Math.sin(t * 5 - i * 0.8) * 1.4);
    ctx.closePath(); ctx.fillStyle = '#ffd23f'; ctx.fill();
  }
  R.boundsFor.hall = (o) => {
    const l = P(o.x, o.y + 2)[0], r = P(o.x + 2, o.y)[0];
    const top = P(o.x + 1, o.y + 1, 48 + 32 + 18 + 40)[1];
    return [l, top, r, P(o.x + 2, o.y + 2)[1]];
  };

  // ---------------------------------------------------------
  //  ตลาดชุมชน (2×2)
  // ---------------------------------------------------------
  // แบ่งของในตลาดลงลัง 6 ใบ (ลังละไม่เกิน 6 ชิ้น)
  function crateSlots(stock) {
    const ids = Object.keys(stock).filter((k) => stock[k] > 0).sort((a, b) => stock[b] - stock[a]);
    const out = [];
    let round = 0;
    while (out.length < 6 && round < 6) {
      let added = false;
      ids.forEach((id) => {
        const left = stock[id] - round * 6;
        if (left > 0 && out.length < 6) { out.push([id, Math.min(3, Math.ceil(Math.min(6, left) / 2))]); added = true; }
      });
      if (!added) break;
      round++;
    }
    return out;
  }
  // ของในลัง (วาดสด ใช้คู่กับภาพตลาด 3D)
  function drawMarketGoods(ctx, o, stock) {
    const slots = crateSlots(stock);
    // (0.32) วางบนแผงของตลาดแบบใหม่ (โมเดลจาก Tripo: แผง 4 กลุ่ม สูงราว 18 พิกเซล) แถวหน้า 4 ช่อง + ด้านขวา 2 ช่อง
    const crates = [[0.4, 1.68, 0], [0.74, 1.68, 1], [1.26, 1.68, 2], [1.6, 1.68, 3], [1.68, 1.2, 4], [1.68, 0.62, 5]];
    crates.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
    crates.forEach(([gx, gy, slot]) => {
      const fill = slots[slot];
      if (!fill) return;
      const tp = P(o.x + gx, o.y + gy, 18);
      const n = fill[1];
      for (let k = 0; k < n; k++) {
        ctx.save(); ctx.translate(tp[0] - 8 + (k - (n - 1) / 2) * 4, tp[1] - 13 - (k % 2) * 2); R.drawIcon(ctx, fill[0], 16); ctx.restore();
      }
    });
  }
  function marketArt(c, ids, stock) {
    const slots = crateSlots(stock);
    const x0 = 0.08, y0 = 0.08, x1 = 1.92, y1 = 1.92;
    R.softPoly(c, [P(0.1, 0.1), P(2.6, 0.2), P(2.6, 2.1), P(0.1, 2)], 0.3);
    R.walls(c, x0, y0, x1, y1, 0, 5, '#c48a52', '#a8733f', true);
    R.top(c, x0, y0, x1, y1, 5, '#e6c38f');
    c.strokeStyle = 'rgba(139,90,43,.25)'; c.lineWidth = 1;
    for (let k = 1; k < 7; k++) line(c, P(x0 + (x1 - x0) * k / 7, y0, 5), P(x0 + (x1 - x0) * k / 7, y1, 5));
    const H = 50;
    const post = (x, y) => {
      const a = P(x, y, 5), b = P(x, y, H);
      c.fillStyle = R.lg(c, a[0] - 2, 0, a[0] + 2, 0, [[0, '#a06a37'], [1, '#5c381a']]);
      rrect(c, a[0] - 2, b[1], 4, a[1] - b[1], 1); c.fill();
    };
    post(x0 + 0.08, y0 + 0.08); post(x1 - 0.08, y0 + 0.08); post(x0 + 0.08, y1 - 0.08);
    // ชั้นวางด้านหลัง
    R.walls(c, x0 + 0.2, y0 + 0.15, x1 - 0.2, y0 + 0.5, 5, 19, '#cf8f4f', '#ad7340', true);
    R.top(c, x0 + 0.2, y0 + 0.15, x1 - 0.2, y0 + 0.5, 19, '#e2b57d');
    // ลังผลผลิตด้านหน้า (มองเห็นของที่วางขาย)
    const crates = [];
    for (let i = 0; i < 4; i++) crates.push([x0 + 0.33 + i * 0.38, y1 - 0.16, i]);
    for (let j = 0; j < 2; j++) crates.push([x1 - 0.16, y1 - 0.62 - j * 0.4, 4 + j]);
    crates.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
    crates.forEach(([gx, gy, slot]) => {
      R.walls(c, gx - 0.11, gy - 0.11, gx + 0.11, gy + 0.11, 5, 14, '#c4874a', '#9c6533', true);
      R.top(c, gx - 0.11, gy - 0.11, gx + 0.11, gy + 0.11, 14, '#5e3a1b');
      const fill = slots[slot];
      if (!fill) return;
      const id = fill[0];
      const tp = P(gx, gy, 14);
      const n = fill[1];
      for (let k = 0; k < n; k++) {
        c.save(); c.translate(tp[0] - 8 + (k - (n - 1) / 2) * 4, tp[1] - 13 - (k % 2) * 2); R.drawIcon(c, id, 16); c.restore();
      }
    });
    post(x1 - 0.08, y1 - 0.08);
    const ym = (y0 + y1) / 2, ov = 0.12, rh = 18;
    const R1 = P(x0 - ov, ym, H + rh), R2 = P(x1 + ov, ym, H + rh);
    const e1 = P(x0 - ov, y1 + ov, H - 2), e2 = P(x1 + ov, y1 + ov, H - 2);
    fillPoly(c, [P(x0 - ov, y0 - ov, H - 2), P(x1 + ov, y0 - ov, H - 2), R2, R1], '#a83b32');
    const gab = [P(x1, y1, H - 2), P(x1, y0, H - 2), P(x1, ym, H + rh)];
    c.fillStyle = R.vgrad(c, gab, '#fff8ec', '#ecdcc4'); poly(c, gab); c.fill();
    for (let k = 0; k < 8; k++) {
      const q = [lerp(e1, e2, k / 8), lerp(e1, e2, (k + 1) / 8), lerp(R1, R2, (k + 1) / 8), lerp(R1, R2, k / 8)];
      c.fillStyle = R.lg(c, 0, q[3][1], 0, q[0][1], k % 2 ? [[0, '#ffffff'], [1, '#ecdfcc']] : [[0, '#f8675a'], [1, '#d4433a']]);
      poly(c, q); c.fill();
      const m = lerp(e1, e2, (k + 0.5) / 8);
      c.beginPath(); c.arc(m[0], m[1], 6.2, 0, Math.PI); c.fillStyle = k % 2 ? '#f3e8d6' : '#d4433a'; c.fill();
    }
    c.strokeStyle = '#a83a30'; c.lineWidth = 2.5; line(c, R1, R2);
    const sg = P(x1 + 0.02, ym, H + 7);
    text(c, 'ตลาด', sg[0], sg[1], '600 9px Mitr, sans-serif', '#c4453b');
  }
  R.draw.market = function (ctx, o, t) {
    const stock = FC.G && FC.G.S && FC.G.goods ? FC.G.goods(true) : {}; // ของรัฐ + ของชาวนา (+ ฝ้าย เสื้อผ้าของโรงทอผ้า)
    const food = FC.G && FC.G.S && FC.G.goods ? FC.G.goods() : {}; // "ของหมด!" ดูเฉพาะอาหาร
    const ids = Object.keys(food).filter((k) => food[k] > 0);
    const sig = crateSlots(stock).map((f) => f[0] + f[1]).join(',');
    const a = iso(o.x, o.y);
    const a3 = R.asset('market'), top3 = R.asset('market|top');
    if (a3 && top3) {
      R.blit(ctx, a3, a[0], a[1]);
      drawMarketGoods(ctx, o, stock);
      R.blit(ctx, top3, a[0], a[1]);
      // (0.32) ป้ายขาวหน้าจั่ว (โมเดลจาก Tripo) เขียนเอียงตามผนังด้าน +y
      const sg = P(o.x + 1.0, o.y + 1.845, 53.5);
      ctx.save(); ctx.translate(sg[0], sg[1]); ctx.transform(1, 0.5, 0, 1, 0, 0);
      text(ctx, 'ตลาด', 0, 0, '600 7px Mitr, sans-serif', '#c4453b', 30);
      ctx.restore();
    } else {
      const e = R.sprite('market|' + sig, [-110, -110, 150, 110], (c) => marketArt(c, Object.keys(stock), stock));
      R.blit(ctx, e, a[0], a[1]);
    }
    if (!ids.length) {
      const c = P(o.x + 0.8, o.y + 1, 104);
      const bob = Math.sin(t * 3) * 2;
      rrect(ctx, c[0] - 30, c[1] - 10 + bob, 60, 19, 9); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.strokeStyle = '#e8504a'; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, 'ของหมด!', c[0], c[1] + bob, '600 10.5px Mitr, sans-serif', '#d9483c', 52);
    }
  };
  R.boundsFor.market = (o) => {
    const l = P(o.x, o.y + 2)[0], r = P(o.x + 2, o.y)[0];
    return [l, P(o.x + 1, o.y + 1, 50 + 18 + 30)[1], r, P(o.x + 2, o.y + 2)[1]];
  };

  // ---------------------------------------------------------
  //  บ่อน้ำ / ม้านั่ง
  // ---------------------------------------------------------
  function wellArt(c) {
    const cx = 0, cy = 2;
    R.softEll(c, 5, 4, 26, 10, 0.32);
    c.fillStyle = R.lg(c, cx - 16, 0, cx + 16, 0, [[0, '#cfc9be'], [0.5, '#aaa398'], [1, '#7e786e']]);
    c.beginPath(); c.ellipse(cx, cy, 16, 7, 0, 0, Math.PI); c.lineTo(cx - 16, cy - 13); c.ellipse(cx, cy - 13, 16, 7, 0, Math.PI, 0, true); c.closePath(); c.fill();
    for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) {
      const x = cx - 13 + k * 5.2 + (r % 2) * 2.6;
      ell(c, x, cy - 3 - r * 6 + Math.sin(k) * 0.8, 2.4, 1.5, 0, 'rgba(90,84,74,.35)');
    }
    ell(c, cx, cy - 13, 16, 7, 0, '#ddd7cc');
    ell(c, cx, cy - 13, 12, 5, 0, '#2f86c5');
    ell(c, cx - 3, cy - 14, 4, 1.4, 0, 'rgba(255,255,255,.6)');
    c.fillStyle = R.lg(c, cx - 16, 0, cx - 12, 0, [[0, '#a06a37'], [1, '#5c381a']]);
    rrect(c, cx - 16, cy - 44, 3.6, 32, 1); c.fill();
    c.fillStyle = R.lg(c, cx + 12, 0, cx + 16, 0, [[0, '#a06a37'], [1, '#5c381a']]);
    rrect(c, cx + 12.4, cy - 44, 3.6, 32, 1); c.fill();
    c.strokeStyle = '#6f4520'; c.lineWidth = 2.2; line(c, [cx - 15, cy - 37], [cx + 15, cy - 37]);
    c.strokeStyle = '#c9b48a'; c.lineWidth = 1; line(c, [cx + 2, cy - 37], [cx + 2, cy - 25]);
    rrect(c, cx - 1, cy - 26, 6, 6, 1); c.fillStyle = '#a8733f'; c.fill();
    c.fillStyle = R.lg(c, 0, cy - 58, 0, cy - 38, [[0, '#f06a5c'], [1, '#c4453b']]);
    poly(c, [[cx - 23, cy - 38], [cx, cy - 58], [cx, cy - 52], [cx - 16, cy - 38]]); c.fill();
    fillPoly(c, [[cx, cy - 58], [cx + 23, cy - 38], [cx + 16, cy - 38], [cx, cy - 52]], '#a8392f');
  }
  R.draw.well = function (ctx, o) {
    const e = R.sprite('well', [-30, -64, 34, 16], wellArt);
    const a = iso(o.x + 0.5, o.y + 0.55);
    R.blit(ctx, e, a[0], a[1]);
  };
  R.boundsFor.well = (o) => { const [cx, cy] = iso(o.x + 0.5, o.y + 0.55); return [cx - 24, cy - 58, cx + 24, cy + 10]; };

  function benchArt(c) {
    R.softEll(c, 3, 2, 22, 8, 0.3);
    c.save(); c.transform(1, 0.5, 0, 1, 0, 0);
    c.fillStyle = '#5e3a1b';
    [-13, 11].forEach((x) => { rrect(c, x, -10, 3, 10, 1); c.fill(); });
    rrect(c, -16, -13, 32, 5, 2); c.fillStyle = R.lg(c, 0, -13, 0, -8, [[0, '#dca066'], [1, '#b47a40']]); c.fill();
    rrect(c, -16, -24, 32, 4, 2); c.fillStyle = '#d6995b'; c.fill();
    rrect(c, -16, -19, 32, 3, 1.5); c.fillStyle = '#c4894c'; c.fill();
    c.fillStyle = '#5e3a1b';
    [-15, 12].forEach((x) => { rrect(c, x, -25, 2.5, 13, 1); c.fill(); });
    c.restore();
  }
  R.draw.bench = function (ctx, o) {
    const e = R.sprite('bench', [-26, -30, 30, 24], benchArt);
    const a = iso(o.x + 0.5, o.y + 0.5);
    R.blit(ctx, e, a[0], a[1]);
  };

  // ---------------------------------------------------------
  //  ชาวเมือง
  // ---------------------------------------------------------
  // (0.21) ชุดตามอาชีพ: ดูออกว่าใครเป็นหมอ พยาบาล ตำรวจ ครู ... (คนมีงานเท่านั้น · เด็กที่ได้ไปโรงเรียนใส่ชุดนักเรียน)
  //   shirt = สีเสื้อ (ไม่มี = เสื้อเดิมของคนนั้น) · pants = สีกางเกง · hat = หมวก · coat/apron/vest/book = ของเพิ่ม
  const OUTFIT = {
    doctor: { shirt: '#f6f8fa', coat: true, pants: '#4a5a6e' },
    nurse: { shirt: '#ffffff', hat: 'nurse', pants: '#e9eef2' },
    police: { shirt: '#8d6b3f', hat: 'police', pants: '#5e4528', badge: true },
    fire: { shirt: '#f0782a', hat: 'fire', pants: '#3b3b46' },
    teacher: { shirt: '#e8eef8', book: true, pants: '#3e4a66' },
    officer: { shirt: '#b39b63', pants: '#6e5a33' },
    vendor: { apron: '#f29a9a' },
    shop: { apron: '#7cc0e6' },
    worker: { shirt: '#4f7fb8', hat: 'hard', pants: '#34495e' },
    power: { shirt: '#ef8f2a', hat: 'hard', pants: '#34495e' },
    sanit: { vest: true, hat: 'cap', pants: '#3e5a3a' },
    student: { shirt: '#ffffff', pants: '#2f4a8a' },
    fisher: { shirt: '#3d7fb6', hat: 'bucket', pants: '#2e3b4e' }, // (0.25) ชาวประมง
    dock: { shirt: '#f28c28', hat: 'hard', pants: '#34495e' },       // (0.25) คนงานท่าเรือ
    road: { shirt: '#f6f2e8', vest: true, hat: 'hard', pants: '#3a3f4a' }, // (0.33) คนงานกรมทางหลวง เสื้อกั๊กสะท้อนแสง
    elec: { shirt: '#6b3fa0', hat: 'hard', pants: '#34495e', badge: true }, // (0.35) ช่างการไฟฟ้า เสื้อสีม่วง
    rail: { shirt: '#24306e', hat: 'cap', pants: '#2f3b52', tie: '#f2c230' }, // (0.36) พนักงานรถไฟฟ้า
    ship: { shirt: '#ffffff', hat: 'cap', pants: '#24306e', badge: true }, // (0.36) พนักงานท่าเรือสำราญ
    mall: { shirt: '#e2473a', pants: '#3a3f4a' },                      // (0.27) พนักงานห้าง
    sport: { shirt: '#3f7fc2', hat: 'cap', pants: '#2f4a8a' },         // (0.27) สนามกีฬา
    fun: { shirt: '#f2c230', hat: 'cap', pants: '#3e4a66' },           // (0.27) สวนสนุก
    pilot: { shirt: '#ffffff', pants: '#24306e', tie: '#24306e' },     // (0.27) สนามบิน
    guide: { shirt: '#3e9a57', hat: 'cap', pants: '#3a3f4a' },         // (0.27) ไกด์หอคอย
    office: { shirt: '#f4f7fb', pants: '#2f3b52', tie: '#2f5fa8', bag: true }, // (0.26) พนักงานออฟฟิศ: เสื้อเชิ้ตขาว เนกไท กระเป๋าเอกสาร
  };
  const JOB_LOOK = {
    clinic: 'nurse', policebox: 'police', police: 'police', firestation: 'fire', school: 'teacher', college: 'teacher',
    hall: 'officer', coop: 'officer', market: 'vendor', shop: 'shop', mill: 'worker', textile: 'worker', waterplant: 'worker',
    gasplant: 'power', hydro: 'power', trashbank: 'sanit', recycle: 'sanit', fishery: 'fisher', port: 'dock', office: 'office',
    mall: 'mall', stadium: 'sport', amusement: 'fun', university: 'teacher', airport: 'pilot', citytower: 'guide', // (0.27)
    weather: 'officer', reservoir: 'worker', agrilab: 'officer', // (0.28) รับมือภัย
    highway: 'road', // (0.33)
    electric: 'elec', // (0.35)
    station: 'rail', cruise: 'ship', // (0.36)
  };
  // ชุดของคนนี้ (null = ชุดลำลองเดิม) · โรงพยาบาลมีทั้งหมอและพยาบาล สลับตามคน
  R.lookOf = function (c) {
    if (!c) return null;
    if (c.kid) return c.school ? 'student' : null;
    if (!c.work || !c.job) return null;
    if (c.job === 'hospital') return c.id % 2 ? 'nurse' : 'doctor';
    return JOB_LOOK[c.job] || null;
  };
  R.OUTFIT = OUTFIT;
  function drawHat(ctx, kind, hx, hy, s) {
    if (kind === 'nurse') {
      fillPoly(ctx, [[hx - 5 * s, hy - 5.5 * s], [hx + 5 * s, hy - 5.5 * s], [hx + 3.6 * s, hy - 10 * s], [hx - 3.6 * s, hy - 10 * s]], '#ffffff');
      ctx.strokeStyle = 'rgba(120,140,160,.6)'; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.fillStyle = '#e0453a';
      ctx.fillRect(hx - 0.6 * s, hy - 9.2 * s, 1.2 * s, 3 * s); ctx.fillRect(hx - 1.5 * s, hy - 8.3 * s, 3 * s, 1.2 * s);
    } else if (kind === 'police') {
      ell(ctx, hx, hy - 6.2 * s, 8 * s, 3.4 * s, 0, '#6b4d2a');
      fillPoly(ctx, [[hx - 6.5 * s, hy - 6 * s], [hx + 6.5 * s, hy - 6 * s], [hx + 5.5 * s, hy - 10.5 * s], [hx - 5.5 * s, hy - 10.5 * s]], '#7d5c34');
      ell(ctx, hx + 1.5 * s, hy - 4.8 * s, 5 * s, 1.6 * s, 0, '#2b2018');
      circle(ctx, hx, hy - 8.4 * s, 1.3 * s, '#f2c94c');
    } else if (kind === 'fire' || kind === 'hard') {
      const col = kind === 'fire' ? '#d8342b' : '#ffcf2e', dk = kind === 'fire' ? '#a8231c' : '#d9a514';
      ell(ctx, hx, hy - 4.8 * s, 9.2 * s, 2.6 * s, 0, dk);
      ctx.beginPath(); ctx.arc(hx, hy - 4.8 * s, 7.4 * s, Math.PI, TAU); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = dk; ctx.lineWidth = 1 * s; line(ctx, [hx, hy - 12 * s], [hx, hy - 5 * s]);
      if (kind === 'fire') circle(ctx, hx, hy - 8.5 * s, 1.5 * s, '#ffd84a');
    } else if (kind === 'bucket') { // (0.25) หมวกปีกรอบของชาวประมง
      ell(ctx, hx, hy - 5 * s, 9 * s, 2.8 * s, 0, '#c9b27a');
      fillPoly(ctx, [[hx - 5.6 * s, hy - 5.4 * s], [hx + 5.6 * s, hy - 5.4 * s], [hx + 4.4 * s, hy - 10.5 * s], [hx - 4.4 * s, hy - 10.5 * s]], '#e0cb8f');
      ctx.fillStyle = '#3f7fc2'; ctx.fillRect(hx - 5.4 * s, hy - 7 * s, 10.8 * s, 1.6 * s);
    } else if (kind === 'cap') {
      ctx.beginPath(); ctx.arc(hx, hy - 4.6 * s, 7.2 * s, Math.PI, TAU); ctx.closePath(); ctx.fillStyle = '#3f8a4a'; ctx.fill();
      ell(ctx, hx + 5 * s, hy - 4.6 * s, 4 * s, 1.4 * s, 0, '#2f6b38');
    }
  }

  R.drawVillager = function (ctx, v, t) {
    const [px, py] = iso(v.gx, v.gy);
    const f = R.FACES[v.face] || R.FACES[0];
    const s = v.kid ? 0.78 : 1;
    const ph = t * 10 + v.seed * 20;
    const step = v.moving ? Math.sin(ph) : 0;
    const hop = v.state === 'protest' ? Math.abs(Math.sin(t * 5 + v.seed * 7)) * 4 : v.moving ? Math.abs(Math.cos(ph)) * 1.5 : 0;
    const farmer = v.c && (v.c.job === 'farmer' || v.c.job === 'rancher');
    const rancher = v.c && v.c.job === 'rancher';
    const look = v.sign ? null : R.lookOf(v.c), O = look ? OUTFIT[look] : null; // (0.21) ชุดตามอาชีพ (ประท้วงถือป้าย = ชุดลำลอง)
    const sw = v.working ? Math.sin(t * 4.2 + v.seed * 6) : 0; // จังหวะเงื้อจอบ
    ell(ctx, px, py, 7 * s, 3 * s, 0, 'rgba(30,50,20,.25)');
    const by = py - hop;
    ctx.fillStyle = (O && O.pants) || '#5b4636';
    rrect(ctx, px - 4 * s, by - 7 * s + step * 1.3 * s, 3 * s, 7 * s, 1.4 * s); ctx.fill();
    rrect(ctx, px + 1 * s, by - 7 * s - step * 1.3 * s, 3 * s, 7 * s, 1.4 * s); ctx.fill();
    // (0.29) รองเท้า · แสงเงาบนเสื้อ · คอเสื้อ
    ell(ctx, px - 2.4 * s, by + step * 1.3 * s - 0.2 * s, 2.1 * s, 1.1 * s, 0, '#3b2a20');
    ell(ctx, px + 2.6 * s, by - step * 1.3 * s - 0.2 * s, 2.1 * s, 1.1 * s, 0, '#3b2a20');
    rrect(ctx, px - 5.5 * s, by - 17 * s, 11 * s, 11.5 * s, 4.5 * s); ctx.fillStyle = (O && O.shirt) || v.shirt; ctx.fill();
    rrect(ctx, px + 1.6 * s, by - 16.4 * s, 3.4 * s, 10.3 * s, 3 * s); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fill();
    rrect(ctx, px - 4.9 * s, by - 16.2 * s, 2.1 * s, 7.5 * s, 1.6 * s); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fill();
    ell(ctx, px, by - 16.7 * s, 2.6 * s, 1.1 * s, 0, 'rgba(255,255,255,.32)');
    if (O) {
      if (O.coat) { // เสื้อกาวน์เปิดหน้า เห็นเสื้อฟ้าข้างใน + หูฟังคล้องคอ
        ctx.fillStyle = '#9cc4ea'; ctx.fillRect(px - 1.3 * s, by - 16.5 * s, 2.6 * s, 9 * s);
        ctx.strokeStyle = '#3d4a5c'; ctx.lineWidth = 0.9 * s;
        ctx.beginPath(); ctx.moveTo(px - 3.5 * s, by - 16.5 * s); ctx.quadraticCurveTo(px - 3.8 * s, by - 10 * s, px - 1 * s, by - 9.5 * s); ctx.stroke();
        circle(ctx, px - 1 * s, by - 9.2 * s, 1.3 * s, '#9aa7b4');
      }
      if (O.badge) circle(ctx, px - 2.6 * s, by - 14 * s, 1.1 * s, '#f2c94c'); // ตราตำรวจ
      if (O.tie) fillPoly(ctx, [[px - 1 * s, by - 16.6 * s], [px + 1 * s, by - 16.6 * s], [px + 1.4 * s, by - 10.4 * s], [px, by - 8.8 * s], [px - 1.4 * s, by - 10.4 * s]], O.tie); // เนกไท
      if (O.apron) { rrect(ctx, px - 4.3 * s, by - 14.5 * s, 8.6 * s, 9.5 * s, 2 * s); ctx.fillStyle = O.apron; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 0.7; ctx.stroke(); }
      if (O.vest) { // เสื้อกั๊กสะท้อนแสง
        rrect(ctx, px - 5 * s, by - 16 * s, 10 * s, 10 * s, 3 * s); ctx.fillStyle = '#ff8a1f'; ctx.fill();
        ctx.fillStyle = '#f6f3c2'; ctx.fillRect(px - 5 * s, by - 12.5 * s, 10 * s, 1.3 * s); ctx.fillRect(px - 5 * s, by - 9.5 * s, 10 * s, 1.3 * s);
      }
    }
    if (v.sign) {
      ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 1.5 * s;
      line(ctx, [px + 6 * s, by - 13 * s], [px + 7 * s, by - 38 * s]);
      circle(ctx, px + 6 * s, by - 14 * s, 2.2 * s, f.skin);
      circle(ctx, px - 6 * s, by - 11 * s, 2.2 * s, f.skin);
    } else if (v.working && rancher) {
      // (0.15) คนเลี้ยงสัตว์: ถือถังอาหารสัตว์ แกว่งโปรยอาหาร
      const k = (sw + 1) / 2;
      const bx = px + 8 * s, bb = by - 6 * s - k * 3 * s;
      fillPoly(ctx, [[bx - 3.6 * s, bb - 6 * s], [bx + 3.6 * s, bb - 6 * s], [bx + 2.6 * s, bb], [bx - 2.6 * s, bb]], '#9aa7b4');
      ell(ctx, bx, bb - 6 * s, 3.6 * s, 1.2 * s, 0, '#c7d0d9');
      ctx.strokeStyle = '#6d7784'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(bx, bb - 6 * s, 3.6 * s, Math.PI, TAU); ctx.stroke();
      circle(ctx, bx - 3 * s, bb - 7 * s, 2.2 * s, f.skin);
      circle(ctx, px - 6 * s, by - 13 * s + k * 1.5, 2.2 * s, f.skin);
      if (k > 0.6) for (let i = 0; i < 3; i++) circle(ctx, bx + (4 + i * 2.2) * s, bb - (7 - i * 2.5 * k) * s, 0.9 * s, '#f2d27a'); // เม็ดอาหาร
    } else if (v.working) {
      // จอบ: ด้ามจากมือลงไปที่ดิน เงื้อขึ้นลงเป็นจังหวะ
      const k = (sw + 1) / 2;
      const hand = [px + 6 * s, by - 13 * s + k * 2];
      const tip = [px + 15 * s - k * 4, by + 2 * s - k * 22 * s];
      ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 1.8 * s; ctx.lineCap = 'round';
      line(ctx, [hand[0] - (tip[0] - hand[0]) * 0.25, hand[1] - (tip[1] - hand[1]) * 0.25], tip);
      fillPoly(ctx, [[tip[0] - 1, tip[1] - 1], [tip[0] + 4 * s, tip[1] + 1], [tip[0] + 1, tip[1] + 3 * s]], '#9aa3ac');
      circle(ctx, hand[0], hand[1], 2.2 * s, f.skin);
      circle(ctx, px - 5 * s, by - 12 * s + k * 1.5, 2.2 * s, f.skin);
    } else {
      circle(ctx, px - 6 * s, by - 11 * s + step * 1.2, 2.2 * s, f.skin);
      if (O && O.bag) { rrect(ctx, px + 4.4 * s, by - 9.6 * s - step * 1.2, 6 * s, 4.6 * s, 1 * s); ctx.fillStyle = '#5a3a22'; ctx.fill(); ctx.fillStyle = '#c9a25e'; ctx.fillRect(px + 7 * s, by - 8.4 * s - step * 1.2, 0.9 * s, 0.9 * s); } // กระเป๋าเอกสาร
      if (O && O.book) { ctx.fillStyle = '#c0392b'; ctx.fillRect(px + 5 * s, by - 15 * s - step * 1.2, 4 * s, 5 * s); ctx.fillStyle = '#fff4e0'; ctx.fillRect(px + 5.6 * s, by - 14.4 * s - step * 1.2, 0.8 * s, 3.8 * s); }
      circle(ctx, px + 6 * s, by - 11 * s - step * 1.2, 2.2 * s, f.skin);
    }
    const hx = px + (v.dir || 0) * 0.6, hy = by - 24 * s + (v.working ? (sw + 1) * 0.6 : 0);
    if (f.style === 'long') { rrect(ctx, hx - 7.6 * s, hy - 4 * s, 15.2 * s, 12 * s, 5 * s); ctx.fillStyle = f.hair; ctx.fill(); }
    if (f.style === 'bun') circle(ctx, hx, hy - 8.5 * s, 3.3 * s, f.hair);
    circle(ctx, hx, hy, 7 * s, f.skin);
    ctx.beginPath(); ctx.arc(hx, hy - 0.3, 7.4 * s, Math.PI * 1.04, Math.PI * 1.96); ctx.closePath(); ctx.fillStyle = f.hair; ctx.fill();
    ell(ctx, hx - 2.6 * s, hy - 5.2 * s, 2.4 * s, 0.9 * s, -0.35, 'rgba(255,255,255,.22)'); // (0.29) ผมเงา
    if (f.style === 'spiky') for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(hx + k * 3.5 * s - 2.5 * s, hy - 5 * s); ctx.lineTo(hx + k * 3.5 * s, hy - 9.5 * s); ctx.lineTo(hx + k * 3.5 * s + 2.5 * s, hy - 5 * s); ctx.fill(); }
    if (f.clip) circle(ctx, hx + 5 * s, hy - 4 * s, 1.6 * s, f.clip);
    const ex = (v.dir || 0) * 0.8;
    circle(ctx, hx - 2.4 * s + ex, hy + 0.9 * s, 1 * s, '#3a2a20');
    circle(ctx, hx + 2.4 * s + ex, hy + 0.9 * s, 1 * s, '#3a2a20');
    circle(ctx, hx - 2.1 * s + ex, hy + 0.5 * s, 0.36 * s, '#ffffff'); // (0.29) ประกายตา
    circle(ctx, hx + 2.7 * s + ex, hy + 0.5 * s, 0.36 * s, '#ffffff');
    ell(ctx, hx - 4.2 * s + ex, hy + 3 * s, 1.5 * s, 0.9 * s, 0, 'rgba(255,110,110,.5)');
    ell(ctx, hx + 4.2 * s + ex, hy + 3 * s, 1.5 * s, 0.9 * s, 0, 'rgba(255,110,110,.5)');
    if (f.glasses) {
      ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(hx - 2.4 * s + ex, hy + 0.9 * s, 2.2 * s, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(hx + 2.4 * s + ex, hy + 0.9 * s, 2.2 * s, 0, TAU); ctx.stroke();
    }
    if (v.state === 'protest' || v.mood === 'sad') {
      ctx.strokeStyle = '#7a3a2a'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(hx + ex, hy + 5 * s, 1.8 * s, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    } else { // (0.29) ยิ้มเล็ก ๆ
      ctx.strokeStyle = '#8a4a3a'; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.arc(hx + ex, hy + 2.6 * s, 1.3 * s, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
    }
    if (O && O.hat) drawHat(ctx, O.hat, hx, hy, s);
    if (farmer) {
      // งอบสานของชาวนา
      ell(ctx, hx, hy - 5.5 * s, 11 * s, 3.6 * s, 0, '#d9b45a');
      ctx.fillStyle = '#ecc96e';
      ctx.beginPath(); ctx.moveTo(hx - 9 * s, hy - 6 * s); ctx.quadraticCurveTo(hx, hy - 15 * s, hx + 9 * s, hy - 6 * s); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(150,105,40,.55)'; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.ellipse(hx, hy - 5.5 * s, 11 * s, 3.6 * s, 0, 0, Math.PI); ctx.stroke();
      line(ctx, [hx - 4 * s, hy - 8 * s], [hx + 4 * s, hy - 8 * s]);
    }
    if (v.sign) {
      const sx = px + 7 * s, sy = by - 42 * s;
      rrect(ctx, sx - 15, sy - 7, 30, 13, 2.5); ctx.fillStyle = '#fffaf0'; ctx.fill();
      ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 1.2; ctx.stroke();
      text(ctx, v.sign, sx, sy, '600 7.5px Mitr, sans-serif', '#d9483c', 27);
    }
  };
  R.villagerBounds = function (v) {
    const [px, py] = iso(v.gx, v.gy);
    return [px - 10, py - (v.sign ? 52 : 34), px + 10, py + 4];
  };

  // ลูกโป่งคำพูด (วาดในพิกัดจอ ให้อ่านง่ายทุกระดับซูม)
  //   ข้อความยาวจะตัดเป็นหลายบรรทัด (ตัดตามคำภาษาไทย) และลูกโป่งจะไม่ล้นขอบจอ
  const SPEECH_FONT = '500 12px Mitr, sans-serif', LINE_H = 15;
  let segmenter = null;
  try { segmenter = new Intl.Segmenter('th', { granularity: 'word' }); } catch (e) { segmenter = null; }
  function wrapText(ctx, s, maxW) {
    if (ctx.measureText(s).width <= maxW) return [s];
    const words = segmenter ? [...segmenter.segment(s)].map((x) => x.segment) : s.split(/(\s+)/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      if (cur && ctx.measureText(cur + w).width > maxW) { lines.push(cur.trim()); cur = w.replace(/^\s+/, ''); }
      else cur += w;
    }
    if (cur.trim()) lines.push(cur.trim());
    if (lines.length > 3) { lines.length = 3; lines[2] += '…'; }
    return lines;
  }
  R.speechLayout = function (ctx, sx, sy, s, screenW) {
    ctx.font = SPEECH_FONT;
    const maxW = Math.max(120, Math.min(230, screenW - 40));
    const lines = wrapText(ctx, s, maxW);
    const tw = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width)));
    const w = tw + 20, h = 10 + lines.length * LINE_H;
    const x = Math.max(6, Math.min(screenW - 6 - w, sx - w / 2));
    return { x, y: sy - 9 - h, w, h, lines, tw };
  };
  R.drawSpeech = function (ctx, L, sx, sy, a, warn) {
    ctx.font = SPEECH_FONT;
    ctx.globalAlpha = a;
    const bg = warn ? '#fff0ec' : '#ffffff';
    rrect(ctx, L.x, L.y, L.w, L.h, 11);
    ctx.fillStyle = bg; ctx.fill();
    ctx.strokeStyle = warn ? '#ef5b4c' : 'rgba(139,90,43,.45)'; ctx.lineWidth = 1.5; ctx.stroke();
    const tx = Math.max(L.x + 12, Math.min(L.x + L.w - 12, sx));
    ctx.beginPath(); ctx.moveTo(tx - 5, sy - 10); ctx.lineTo(tx + 5, sy - 10); ctx.lineTo(sx, sy - 3); ctx.closePath();
    ctx.fillStyle = bg; ctx.fill();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = warn ? '#c0392b' : '#5b3410';
    L.lines.forEach((ln, i) => R.ctext(ctx, ln, L.x + L.w / 2, L.y + 5 + LINE_H * (i + 0.5) + 1, L.tw));
    ctx.globalAlpha = 1;
  };

  R.heart = function (ctx, x, y, s, col) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.5, y - s * 1.1, x, y - s * 0.5);
    ctx.bezierCurveTo(x + s * 0.5, y - s * 1.1, x + s, y - s * 0.4, x, y + s * 0.35);
    ctx.fillStyle = col; ctx.fill();
  };

  // ---------------------------------------------------------
  //  ไอคอนส่วนเมือง (กรอบ 64×64)
  // ---------------------------------------------------------
  const I = R.ICONS;
  I.hall = (c) => {
    rrect(c, 8, 30, 48, 26, 2); c.fillStyle = '#fff3dc'; c.fill();
    c.fillStyle = '#4f86d6'; c.beginPath(); c.moveTo(4, 32); c.lineTo(32, 16); c.lineTo(60, 32); c.closePath(); c.fill();
    rrect(c, 26, 6, 12, 14, 1); c.fillStyle = '#fff3dc'; c.fill();
    c.fillStyle = '#e2574c'; c.beginPath(); c.moveTo(24, 7); c.lineTo(32, 0); c.lineTo(40, 7); c.closePath(); c.fill();
    circle(c, 32, 13, 3.5, '#ffffff'); c.strokeStyle = '#8b5a2b'; c.lineWidth = 1; c.beginPath(); c.arc(32, 13, 3.5, 0, TAU); c.stroke();
    [14, 24, 40, 50].forEach((x) => { c.fillStyle = '#ffffff'; c.fillRect(x - 2, 34, 4, 22); });
    rrect(c, 28, 40, 8, 16, 1); c.fillStyle = '#8b4f2b'; c.fill();
  };
  I.market = (c) => {
    rrect(c, 8, 36, 48, 20, 3); c.fillStyle = '#c98a4b'; c.fill();
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? '#fff4e0' : '#e8504a';
      c.fillRect(6 + i * 8.66, 12, 8.8, 14);
      circle(c, 10.33 + i * 8.66, 26, 4.33, i % 2 ? '#fff4e0' : '#e8504a');
    }
    circle(c, 18, 36, 6, '#ffd23f'); circle(c, 30, 35, 6, '#f68a1f'); circle(c, 42, 36, 6, '#7cc94a');
    c.fillStyle = '#8b5a2b'; c.fillRect(8, 26, 3, 30); c.fillRect(53, 26, 3, 30);
  };
  I.house = (c) => {
    rrect(c, 14, 30, 36, 26, 2); c.fillStyle = '#fff1d6'; c.fill();
    c.fillStyle = '#e2574c'; c.beginPath(); c.moveTo(8, 32); c.lineTo(32, 10); c.lineTo(56, 32); c.closePath(); c.fill();
    rrect(c, 27, 40, 10, 16, 1); c.fillStyle = '#a8673b'; c.fill();
    rrect(c, 18, 36, 7, 7, 1); c.fillStyle = '#bfe6ff'; c.fill();
    rrect(c, 40, 36, 7, 7, 1); c.fill();
    rrect(c, 42, 14, 6, 12, 1); c.fillStyle = '#b4573f'; c.fill();
  };
  I.lot = (c) => {
    const d = [[32, 18], [58, 32], [32, 46], [6, 32]];
    fillPoly(c, d, '#a6d86e');
    c.setLineDash([4, 3]); c.strokeStyle = '#ffffff'; c.lineWidth = 2; poly(c, d); c.stroke(); c.setLineDash([]);
    d.forEach((p) => { c.fillStyle = '#a0703f'; c.fillRect(p[0] - 1.5, p[1] - 10, 3, 10); circle(c, p[0], p[1] - 10, 2, '#e8504a'); });
    rrect(c, 22, 14, 20, 11, 2); c.fillStyle = '#fff6e2'; c.fill(); c.strokeStyle = '#a0703f'; c.lineWidth = 1.5; c.stroke();
  };
  I.well = (c) => {
    c.fillStyle = '#a8a197'; c.fillRect(14, 34, 36, 18); ell(c, 32, 52, 18, 6, 0, '#a8a197');
    ell(c, 32, 34, 18, 7, 0, '#cfc8bd'); ell(c, 32, 34, 13, 4.5, 0, '#3f93cf');
    c.fillStyle = '#8b5a2b'; c.fillRect(14, 10, 4, 26); c.fillRect(46, 10, 4, 26);
    fillPoly(c, [[8, 14], [32, 2], [56, 14]], '#d0533f');
  };
  I.bench = (c) => {
    c.fillStyle = '#6f4520'; c.fillRect(12, 36, 4, 16); c.fillRect(48, 36, 4, 16);
    rrect(c, 8, 32, 48, 7, 3); c.fillStyle = '#c98a4b'; c.fill();
    rrect(c, 8, 16, 48, 6, 3); c.fillStyle = '#d29757'; c.fill();
    rrect(c, 8, 24, 48, 5, 2); c.fillStyle = '#c98a4b'; c.fill();
    c.fillStyle = '#6f4520'; c.fillRect(10, 14, 4, 22); c.fillRect(50, 14, 4, 22);
  };
  I.road = (c) => {
    const d = [[32, 16], [60, 32], [32, 48], [4, 32]];
    fillPoly(c, d.map((p) => [p[0], p[1] + 4]), '#c9a66b');
    fillPoly(c, d, '#e8cb92');
    [[24, 30, 3], [36, 26, 2.5], [40, 36, 3], [28, 38, 2]].forEach(([x, y, r]) => ell(c, x, y, r, r * 0.6, 0, '#d3b277'));
  };
  // รื้อถนน (0.14): ถนน + กากบาทสีแดง
  I.unroad = (c) => {
    I.road(c);
    c.lineCap = 'round';
    c.strokeStyle = '#ffffff'; c.lineWidth = 9;
    line(c, [20, 18], [44, 44]); line(c, [44, 18], [20, 44]);
    c.strokeStyle = '#e5483b'; c.lineWidth = 5.5;
    line(c, [20, 18], [44, 44]); line(c, [44, 18], [20, 44]);
  };
  I.people = (c) => {
    circle(c, 22, 22, 9, '#f6d1b0'); rrect(c, 11, 32, 22, 22, 9); c.fillStyle = '#4f9be0'; c.fill();
    circle(c, 42, 24, 9, '#e8b98f'); rrect(c, 31, 34, 22, 20, 9); c.fillStyle = '#7cc94a'; c.fill();
    c.beginPath(); c.arc(22, 21, 9.5, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fillStyle = '#5a3a2a'; c.fill();
    c.beginPath(); c.arc(42, 23, 9.5, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fillStyle = '#2a1d18'; c.fill();
  };
  const moodFace = (bg, edge, mouth) => (c) => {
    circle(c, 32, 34, 26, edge); circle(c, 32, 32, 26, bg);
    circle(c, 23, 27, 3.5, '#5b3410'); circle(c, 41, 27, 3.5, '#5b3410');
    ell(c, 17, 37, 4.5, 2.8, 0, 'rgba(255,110,110,.45)'); ell(c, 47, 37, 4.5, 2.8, 0, 'rgba(255,110,110,.45)');
    c.strokeStyle = '#5b3410'; c.lineWidth = 3.5; c.lineCap = 'round';
    c.beginPath(); mouth(c); c.stroke();
  };
  I.happy = moodFace('#ffd84a', '#e0a91c', (c) => c.arc(32, 36, 10, 0.15 * Math.PI, 0.85 * Math.PI));
  I.okay = moodFace('#ffe28a', '#e0b44a', (c) => { c.moveTo(23, 43); c.lineTo(41, 43); });
  I.sad = moodFace('#ffc6a0', '#e3936a', (c) => c.arc(32, 50, 10, 1.2 * Math.PI, 1.8 * Math.PI));
  I.angry = (c) => {
    I.sad(c);
    c.strokeStyle = '#5b3410'; c.lineWidth = 3;
    line(c, [17, 18], [27, 22]); line(c, [47, 18], [37, 22]);
  };
  I.hedge = (c) => {
    const d = (h) => [[8, 34 - h], [40, 20 - h], [58, 30 - h], [26, 44 - h]];
    fillPoly(c, [[8, 34], [26, 44], [26, 26], [8, 16]].map(([x, y]) => [x, y + 4]), '#2e7d22');
    fillPoly(c, [[26, 44], [58, 30], [58, 12], [26, 26]].map(([x, y]) => [x, y + 4]), '#256a1c');
    fillPoly(c, d(14), '#6cc443');
    for (let k = 0; k < 9; k++) circle(c, 16 + k * 4.5, 22 - (k % 3) * 2 + (k > 4 ? -4 : 0), 2.2, 'rgba(190,245,130,.7)');
    circle(c, 22, 32, 1.8, '#ffe066'); circle(c, 40, 28, 1.8, '#ffe066');
  };
  I.rock = (c) => {
    ell(c, 32, 50, 22, 7, 0, 'rgba(0,0,0,.15)');
    c.beginPath(); c.moveTo(10, 48); c.lineTo(14, 30); c.lineTo(26, 20); c.lineTo(42, 22); c.lineTo(54, 34); c.lineTo(56, 48); c.closePath();
    c.fillStyle = R.lg(c, 10, 20, 54, 50, [[0, '#e7e3db'], [1, '#8a8478']]); c.fill();
    ell(c, 26, 28, 8, 4, -0.3, 'rgba(255,255,255,.4)');
  };
  I.sun = (c) => {
    c.strokeStyle = '#f2b33d'; c.lineWidth = 4; c.lineCap = 'round';
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; line(c, [32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20], [32 + Math.cos(a) * 28, 32 + Math.sin(a) * 28]); }
    circle(c, 32, 32, 15, '#ffd23f');
  };
})();
