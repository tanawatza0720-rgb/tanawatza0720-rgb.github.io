// =============================================================
//  Farm City - งานวาดอาคารบริการของรัฐ (0.10 ขึ้นไป)
//  รพ.สต. โรงพยาบาล · วงระยะดูแลตอนวาง/แตะ · ป้ายคนป่วยบนบ้าน · ไอคอน
//  ภาพหลักมาจากสตูดิโอ 3D (assets/sprites) ไฟล์นี้วาดแบบ 2D สำรองไว้ถ้าโหลดภาพไม่ได้
// =============================================================
(function () {
  const D = FC.D, R = FC.R;
  const { P, iso, fillPoly, circle, ell, rrect, line } = R;
  const TAU = Math.PI * 2;
  const I = R.ICONS;

  function text(ctx, s, x, y, font, col, maxW) {
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = col;
    R.ctext(ctx, s, x, y, maxW);
  }
  // ตัวหนังสือบนผนังด้านหน้าซ้าย (ด้าน +y) เอียงตามผนัง
  function wallText(ctx, gx, gy, h, s, size, col, maxW) {
    const p = P(gx, gy, h);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.transform(1, 0.5, 0, 1, 0, 0);
    text(ctx, s, 0, 0, `600 ${size}px Mitr, sans-serif`, col, maxW);
    ctx.restore();
  }
  R.wallText = wallText;

  // กล่องอาคารแบบง่าย (ใช้วาด 2D สำรอง): ฐาน ผนัง หลังคาเรียบ
  function box2d(c, x0, y0, x1, y1, h, wallL, wallR, roof) {
    R.softPoly(c, [P(x0 - 0.05, y0), P(x1 + 0.3, y0 + 0.1), P(x1 + 0.3, y1 + 0.2), P(x0 - 0.05, y1)], 0.28);
    R.walls(c, x0, y0, x1, y1, 0, h, wallL, wallR);
    R.top(c, x0, y0, x1, y1, h, roof);
  }
  R.box2d = box2d; // (0.36) draw-mega.js ใช้วาดภาพสำรอง
  function cross(c, x, y, s, col) {
    c.fillStyle = col;
    c.fillRect(x - s * 0.32, y - s, s * 0.64, s * 2);
    c.fillRect(x - s, y - s * 0.32, s * 2, s * 0.64);
  }

  // ---------------------------------------------------------
  //  รพ.สต. (1×1)
  // ---------------------------------------------------------
  function clinicArt(c) {
    box2d(c, -0.36, -0.3, 0.36, 0.3, 34, '#fbfaf6', '#dcd8cf', '#43a862');
    const s = P(0, 0.33, 27);
    rrect(c, s[0] - 12, s[1] - 3, 24, 6, 2); c.fillStyle = '#ffffff'; c.fill();
    const k = P(0, 0, 50);
    rrect(c, k[0] - 8, k[1] - 8, 16, 16, 3); c.fillStyle = '#fff'; c.fill();
    cross(c, k[0], k[1], 5, '#22a052');
  }
  R.draw.clinic = function (ctx, o) {
    const e = R.sprite('clinic', [-56, -72, 72, 36], clinicArt);
    const a = iso(o.x + 0.5, o.y + 0.5);
    R.blit(ctx, e, a[0], a[1]);
    const sg = R.govSignAt('clinic', e, [0.5, 0.825, 27, 'รพ.สต.', 6.2, '#2f7a49', 20]);
    wallText(ctx, o.x + sg[0], o.y + sg[1], sg[2], sg[3], sg[4], sg[5], sg[6]);
  };
  R.boundsFor.clinic = (o) => { const [cx, cy] = iso(o.x + 0.5, o.y + 0.5); return [cx - 46, cy - 64, cx + 46, cy + 26]; };

  // ---------------------------------------------------------
  //  โรงพยาบาล (2×2)
  // ---------------------------------------------------------
  function hospitalArt(c) {
    box2d(c, 0.15, 0.15, 1.6, 1.15, 80, '#f5f3ee', '#dcd8cf', '#d9d5cc');
    R.walls(c, 0.6, 1.15, 1.14, 1.42, 0, 29, '#f5f3ee', '#dcd8cf');
    R.top(c, 0.48, 1.08, 1.26, 1.88, 32, '#4aa9bf');
    const k = P(1.12, 1.07, 95);
    rrect(c, k[0] - 9, k[1] - 9, 18, 18, 2); c.fillStyle = '#fff'; c.fill();
    cross(c, k[0], k[1], 6, '#22a052');
  }
  R.draw.hospital = function (ctx, o) {
    const e = R.sprite('hospital', [-104, -112, 146, 108], hospitalArt);
    const a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
    const sg = R.govSignAt('hospital', e, [0.87, 1.9, 35.3, 'โรงพยาบาล', 6.5, '#2f7f93', 36]);
    wallText(ctx, o.x + sg[0], o.y + sg[1], sg[2], sg[3], sg[4], sg[5], sg[6]);
  };
  R.boundsFor.hospital = (o) => {
    const l = P(o.x, o.y + 2)[0], r = P(o.x + 2, o.y)[0];
    return [l, P(o.x + 0.15, o.y + 0.15, 106)[1], r + 10, P(o.x + 2, o.y + 2)[1]];
  };

  // ---------------------------------------------------------
  //  วงระยะดูแลของอาคารบริการ (ตอนกำลังวาง และตอนแตะดู)
  // ---------------------------------------------------------
  R.coverRing = function (ctx, type, x, y, t, bad) {
    const sv = D.services[type];
    if (!sv || sv.radius >= 99) return;
    const n = FC.G.size(type);
    const c = iso(x + n / 2, y + n / 2);
    const rx = sv.radius * 48 * Math.SQRT2, ry = sv.radius * 24 * Math.SQRT2;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(c[0], c[1], rx, ry, 0, 0, TAU);
    ctx.fillStyle = bad ? 'rgba(220,80,60,0.08)' : 'rgba(70,190,110,0.12)';
    ctx.fill();
    ctx.setLineDash([12, 9]);
    ctx.lineDashOffset = -t * 18;
    ctx.strokeStyle = bad ? 'rgba(200,70,50,0.8)' : 'rgba(30,140,75,0.9)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  };
  // บ้านในวงระยะดูแล: จุดเขียวเล็ก ๆ บนหลังคา
  R.coverMarks = function (ctx, type, x, y, t) {
    const G = FC.G, sv = D.services[type];
    if (!sv || sv.radius >= 99) return;
    const fake = { type, x, y };
    G.S.objects.forEach((h) => {
      if (h.type !== 'house' || h.abandoned || !G.covers(fake, h.x, h.y)) return;
      const p = P(h.x + 0.5, h.y + 0.5, 40 + Math.sin(t * 3 + h.id) * 2);
      circle(ctx, p[0], p[1], 5, 'rgba(255,255,255,.9)');
      circle(ctx, p[0], p[1], 3.4, '#2fa85a');
    });
  };

  // ---------------------------------------------------------
  //  ป้ายคนป่วยลอยเหนือบ้าน (ปรอทวัดไข้)
  // ---------------------------------------------------------
  R.sickBadge = function (ctx, o, t, n) {
    const h = o.lvl === 3 ? 82 : o.lvl === 2 ? 70 : 60;
    const p = P(o.x + 0.62, o.y + 0.5, h);
    const y = p[1] + Math.sin(t * 2.2 + o.id) * 2.2;
    const x = p[0];
    rrect(ctx, x - 10, y - 11, 20, 20, 7);
    ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.fill();
    ctx.strokeStyle = 'rgba(200,70,60,.55)'; ctx.lineWidth = 1.2; ctx.stroke();
    fillPoly(ctx, [[x - 3, y + 9], [x + 3, y + 9], [x, y + 13]], 'rgba(255,255,255,.96)');
    rrect(ctx, x - 1.8, y - 7.5, 3.6, 10, 1.8); ctx.fillStyle = '#e8e2dc'; ctx.fill();
    ctx.fillStyle = '#e0473c'; ctx.fillRect(x - 0.9, y - 3, 1.8, 6);
    circle(ctx, x, y + 3.6, 2.6, '#e0473c');
    if (n > 1) {
      circle(ctx, x + 9, y - 9, 5.5, '#e0473c');
      text(ctx, String(n), x + 9, y - 9, '600 7px Mitr, sans-serif', '#fff', 10);
    }
  };
  // วาดต่อจากตัวบ้านเสมอ (ไม่ต้องแก้โค้ดวาดบ้านเดิม): บ้านไฟไหม้ ป้ายคนป่วย เปลวไฟ
  const baseHouse = R.draw.house;
  R.draw.house = function (ctx, o, t, opt) {
    if (o.burnt && o.abandoned && !o.b && burntHouse(ctx, o, t)) { /* วาดซากบ้านแล้ว */ }
    else baseHouse(ctx, o, t, opt);
    const G = FC.G;
    if (!o.abandoned && G && G.houseSick) {
      const n = G.houseSick(o);
      if (n && !o.fire) R.sickBadge(ctx, o, t, n);
    }
    if (o.fire) R.drawFire(ctx, o, t);
  };
  const roofH = (o) => (o.lvl === 3 ? 74 : o.lvl === 2 ? 62 : 52);

  // ---------------------------------------------------------
  //  ไฟไหม้ · ซากบ้าน · น้ำดับไฟ
  // ---------------------------------------------------------
  // ภาพบ้านร้างแบบไหม้เกรียม (ทำครั้งเดียวแล้วเก็บไว้)
  const DARK = new Map();
  function darkOf(key) {
    if (DARK.has(key)) return DARK.get(key);
    const a = R.asset(key);
    if (!a || !a.cv || !(a.cv.naturalWidth || a.cv.width)) return null;
    const w = a.cv.naturalWidth || a.cv.width, h = a.cv.naturalHeight || a.cv.height;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    c.drawImage(a.cv, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(38,24,16,0.66)';
    c.fillRect(0, 0, w, h);
    const e = { cv, x0: a.x0, y0: a.y0, w: a.w, h: a.h, mk: a.mk };
    DARK.set(key, e);
    return e;
  }
  function burntHouse(ctx, o, t) {
    const G = FC.G, lvl = o.lvl || 1;
    const doorX = G.isPath(o.x + 1, o.y) && !G.isPath(o.x, o.y + 1);
    const e = darkOf('house|a|' + lvl + '|' + (doorX ? 1 : 0) + '|1');
    if (!e) return false;
    const a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
    // ควันจาง ๆ ลอยขึ้นจากซาก
    const p = P(o.x + 0.5, o.y + 0.5, roofH(o) - 18);
    for (let k = 0; k < 3; k++) {
      const ph = (t * 0.25 + k / 3 + (o.id % 7) * 0.13) % 1;
      ctx.globalAlpha = 0.32 * (1 - ph);
      circle(ctx, p[0] + Math.sin(ph * 5 + k) * 4, p[1] - ph * 28, 4 + ph * 7, '#6d6a66');
    }
    ctx.globalAlpha = 1;
    const q = P(o.x + 0.5, o.y + 0.5);
    ctx.save(); ctx.translate(q[0] + 14, q[1] - 6); ctx.rotate(0.15);
    rrect(ctx, -13, -6, 26, 11, 2); ctx.fillStyle = '#efe4cf'; ctx.fill();
    ctx.strokeStyle = '#8b3a2b'; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, 'ไฟไหม้', 0, 0, '600 7px Mitr, sans-serif', '#a8322a', 22);
    ctx.restore();
    return true;
  }
  // เปลวไฟบนบ้าน (ยิ่งไหม้นานยิ่งแรง) + ควันดำ + แสงส้มบนพื้น + ป้ายเตือนลอยเหนือควัน
  R.drawFire = function (ctx, o, t) {
    const G = FC.G, clock = G.S.town.clock, f = o.fire;
    const k = Math.max(0.6, Math.min(1, 0.6 + (clock - f.at) / 25));
    const out = f.out ? Math.max(0, Math.min(1, (f.out - clock) / 3)) : 1; // กำลังดับ เปลวเล็กลง
    const s = k * (0.3 + 0.7 * out);
    const g = P(o.x + 0.5, o.y + 0.5);
    ctx.save();
    const rg = ctx.createRadialGradient(g[0], g[1] - 10, 4, g[0], g[1] - 10, 70);
    rg.addColorStop(0, 'rgba(255,140,40,' + 0.45 * s + ')');
    rg.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.ellipse(g[0], g[1] - 10, 70, 40, 0, 0, TAU); ctx.fill();
    ctx.restore();
    // ควันดำลอยสูง
    const top = P(o.x + 0.5, o.y + 0.5, roofH(o) - 4);
    for (let i = 0; i < 9; i++) {
      const ph = (t * 0.38 + i / 9 + (o.id % 5) * 0.2) % 1;
      ctx.globalAlpha = (0.62 - 0.3 * (1 - out)) * (1 - ph) * Math.min(1, s + 0.2);
      circle(ctx, top[0] + Math.sin(ph * 4 + i * 1.7) * 9 + ph * 16, top[1] - 12 - ph * 110 * (0.6 + 0.4 * s), 7 + ph * 22, i % 3 ? '#4f4a47' : '#6f6965');
    }
    ctx.globalAlpha = 1;
    // เปลวไฟหลายลิ้นทั่วหลังคา
    const tongues = [[-22, 0.7], [-12, 0.95], [-3, 1.1], [7, 1], [16, 0.85], [24, 0.6], [2, 0.7]];
    tongues.forEach(([dx, hh], i) => {
      const fl = 0.78 + 0.22 * Math.sin(t * 13 + i * 2.1) + 0.12 * Math.sin(t * 23 + i);
      const H = 46 * hh * fl * s, W = 10 * (0.8 + 0.3 * hh) * (0.6 + 0.4 * s);
      const x = top[0] + dx * (0.75 + 0.25 * s), y = top[1] + 8 + Math.abs(dx) * 0.25;
      [['#e23b24', 1], ['#ff8a2a', 0.74], ['#ffe066', 0.44]].forEach(([c, m]) => {
        ctx.beginPath();
        ctx.moveTo(x - W * m, y);
        ctx.quadraticCurveTo(x - W * m * 1.15, y - H * m * 0.55, x + Math.sin(t * 9 + i) * 4 * m, y - H * m);
        ctx.quadraticCurveTo(x + W * m * 1.15, y - H * m * 0.55, x + W * m, y);
        ctx.closePath();
        ctx.fillStyle = c;
        ctx.globalAlpha = 0.94;
        ctx.fill();
      });
    });
    ctx.globalAlpha = 1;
    // ประกายไฟ
    for (let i = 0; i < 7; i++) {
      const ph = (t * 0.9 + i / 7) % 1;
      ctx.globalAlpha = (1 - ph) * s;
      circle(ctx, top[0] + Math.sin(i * 3.1 + ph * 6) * 24, top[1] - 10 - ph * 64, 1.6, '#ffd54a');
    }
    ctx.globalAlpha = 1;
    // ชาวบ้าน/อปพร. สาดน้ำ ช่วงก่อนไฟดับ
    if (f.out && (f.by === 'player' || f.by === 'apor') && clock > f.out - 4) R.drawSplash(ctx, o, t, top);
  };
  // ป้ายเตือนเปลวไฟลอยเหนือบ้านที่ไฟไหม้ วาดทับทุกอย่าง (เห็นได้แม้บ้านโดนอาคารอื่นบัง)
  R.drawFireAlert = function (ctx, o, t) {
    const f = o.fire, clock = FC.G.S.town.clock;
    if (!f || (f.out && clock > f.out - 2)) return;
    const top = P(o.x + 0.5, o.y + 0.5, roofH(o));
    const by = top[1] - 76 + Math.sin(t * 4) * 3, pulse = 1 + 0.08 * Math.sin(t * 8);
    ctx.save();
    ctx.translate(top[0], by);
    ctx.scale(pulse, pulse);
    rrect(ctx, -13, -13, 26, 26, 9); ctx.fillStyle = '#e8462e'; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    fillPoly(ctx, [[-4, 12], [4, 12], [0, 18]], '#e8462e');
    ctx.scale(20 / 64, 20 / 64);
    ctx.translate(-32, -33);
    ctx.beginPath(); ctx.moveTo(32, 4); ctx.bezierCurveTo(46, 20, 54, 30, 50, 44); ctx.arc(32, 44, 18, 0, Math.PI); ctx.bezierCurveTo(10, 30, 22, 22, 26, 12); ctx.bezierCurveTo(28, 22, 34, 22, 32, 4); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(32, 24); ctx.bezierCurveTo(42, 34, 44, 40, 42, 46); ctx.arc(32, 46, 10, 0, Math.PI); ctx.bezierCurveTo(20, 38, 28, 32, 32, 24); ctx.closePath();
    ctx.fillStyle = '#ffd54a'; ctx.fill();
    ctx.restore();
  };
  // น้ำสาดเป็นละอองฟ้าใส่บ้าน
  R.drawSplash = function (ctx, o, t, top) {
    top = top || P(o.x + 0.5, o.y + 0.5, roofH(o));
    for (let side = -1; side <= 1; side += 2) {
      const sx = top[0] + side * 46, sy = top[1] + 40;
      for (let i = 0; i < 7; i++) {
        const ph = (t * 1.6 + i / 7) % 1;
        const x = sx + (top[0] - sx) * ph, y = sy + (top[1] - sy) * ph - Math.sin(ph * Math.PI) * 26;
        ctx.globalAlpha = 0.85;
        circle(ctx, x, y, 2.2 + ph * 1.5, i % 2 ? '#8fd3f7' : '#d8f2ff');
      }
    }
    ctx.globalAlpha = 1;
  };

  // ---------------------------------------------------------
  //  รถดับเพลิง: วิ่งตามถนน แล้วฉีดน้ำ (ข้อมูลรถอยู่ใน FC.T.cars())
  // ---------------------------------------------------------
  function truckArt(c) {
    R.walls(c, -0.36, -0.15, 0.36, 0.15, 6, 22, '#d8463a', '#b23a30');
    R.top(c, -0.36, -0.15, 0.36, 0.15, 22, '#e85a4c');
  }
  // (0.26) รถบรรทุกขนของจากโกดังไปท่าเรือ: ห้องคนขับสีฟ้า กระบะไม้ ขาไปมีลังผลผลิต ขากลับรถว่าง (ภาพ 3D cargo|ทิศ|มีของ)
  function cargoArt(c, back, full) {
    const sg = back ? -1 : 1, bx = [-0.36 * sg, 0.12 * sg], cx = [0.14 * sg, 0.36 * sg];
    R.walls(c, Math.min(...bx), -0.14, Math.max(...bx), 0.14, 6, 15, '#c98d52', '#a8743f');
    R.top(c, Math.min(...bx), -0.14, Math.max(...bx), 0.14, 15, full ? '#e8b440' : '#8a5a2e');
    R.walls(c, Math.min(...cx), -0.14, Math.max(...cx), 0.14, 6, 21, '#2f7fd0', '#2668ad');
    R.top(c, Math.min(...cx), -0.14, Math.max(...cx), 0.14, 21, '#4b95df');
  }
  function drawCargo(ctx, car, t) {
    const [dx, dy] = car.dir || [1, 0];
    const back = dx < 0 || dy < 0, flip = dy !== 0, full = car.state !== 'back';
    const e = R.sprite('cargo|' + (back ? 1 : 0) + '|' + (full ? 1 : 0), [-40, -46, 48, 26], (c) => cargoArt(c, back, full));
    const a = iso(car.gx, car.gy);
    const bob = car.state === 'go' || car.state === 'back' ? Math.sin(t * 26 + (car.ship || 0)) * 0.4 : 0;
    ctx.save();
    ctx.translate(a[0], a[1] + bob);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(e.cv, e.x0, e.y0, e.w, e.h);
    ctx.restore();
  }
  R.drawTruck = function (ctx, car, t) {
    if (car.kind === 'cargo') return drawCargo(ctx, car, t);
    const [dx, dy] = car.dir || [1, 0];
    const back = dx < 0 || dy < 0, flip = dy !== 0;
    const e = R.sprite('firetruck|' + (back ? 1 : 0), [-40, -46, 48, 26], truckArt);
    const a = iso(car.gx, car.gy);
    const bob = car.state === 'go' || car.state === 'back' ? Math.sin(t * 30) * 0.4 : 0;
    ctx.save();
    ctx.translate(a[0], a[1] + bob);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(e.cv, e.x0, e.y0, e.w, e.h);
    ctx.restore();
    // ไฟไซเรนกะพริบ
    const on = Math.floor(t * 6) % 2;
    const l = P(car.gx, car.gy, 25);
    ctx.globalAlpha = 0.85;
    circle(ctx, l[0] - 3, l[1], on ? 4.5 : 2.5, on ? 'rgba(255,80,60,.9)' : 'rgba(255,80,60,.5)');
    circle(ctx, l[0] + 3, l[1], on ? 2.5 : 4.5, on ? 'rgba(255,215,74,.5)' : 'rgba(255,215,74,.9)');
    ctx.globalAlpha = 1;
  };
  R.truckBounds = (car) => { const a = iso(car.gx, car.gy); return [a[0] - 34, a[1] - 40, a[0] + 34, a[1] + 16]; };
  // สายน้ำจากรถถึงหลังคา
  R.drawSpray = function (ctx, car, h, t) {
    const a = P(car.gx, car.gy, 26), b = P(h.x + 0.5, h.y + 0.5, roofH(h) - 6);
    const mx = (a[0] + b[0]) / 2, my = Math.min(a[1], b[1]) - 34;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(160,220,255,.75)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -t * 60;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(mx, my, b[0], b[1]); ctx.stroke();
    ctx.restore();
    for (let i = 0; i < 6; i++) {
      const ph = (t * 2 + i / 6) % 1;
      ctx.globalAlpha = 1 - ph;
      circle(ctx, b[0] + Math.cos(i * 1.9) * ph * 16, b[1] + Math.sin(i * 1.9) * ph * 8 - ph * 6, 2.2, '#d8f2ff');
    }
    ctx.globalAlpha = 1;
  };

  // ---------------------------------------------------------
  //  อาคารบริการใหม่ (0.11): ภาพ 3D + ป้ายชื่อ · ภาพ 2D สำรอง
  //    sign: [x, y, สูง, ข้อความ, ขนาดตัวอักษร, สี, กว้างสุด] (พิกัดช่องจากมุมอาคาร)
  // ---------------------------------------------------------
  // (0.31) อาคารราชการจาก Tripo: ชื่อหน่วยงานเขียนบนป้ายหน้าอาคาร (studio govSign) แทนผนัง
  //  2×2 ป้ายกว้าง x 0.12–0.84 ที่ z 1.88 สูง 6–15px · 1×1 ป้าย x −0.38–0.02 ที่ z 0.40 สูง 4–11px (จุดกลางช่อง = 0)
  const GOV3 = new Set(['watertower', 'waterplant', 'policebox', 'police', 'trashbank', 'recycle', 'college', 'university', 'pump', 'weather', 'reservoir', 'agrilab', 'gasplant', 'hydro', 'clinic', 'hospital', 'mall', 'stadium', 'amusement', 'airport', 'highway', 'electric']); // (0.31.1) clinic hospital · (0.32) ห้าง สนามกีฬา สวนสนุก สนามบิน
  // (0.32) ของที่ผู้เล่นสร้างเองที่เป็นโมเดลจาก Tripo: ย้ายป้ายไปตามรูปใหม่ (ใช้ตอนโหลดภาพ 3D ได้เท่านั้น)
  const SIGN3 = { temple: [1.42, 1.955, 4.6, 'วัด', 6.4, '#a8322a', 16] };
  R.govSignAt = function (type, e, sign) {
    if (!sign) return null;
    if (e && e.asset && SIGN3[type]) return SIGN3[type];
    if (!e || !e.asset || !GOV3.has(type)) return sign;
    const n = FC.G.size(type), [, , , str, size, col] = sign;
    return n === 1 ? [0.32, 0.913, 7.5, str, Math.min(size, 5.2), col, 17] : [0.48, 1.893, 10.5, str, Math.min(size, 5.6), col, 31];
  };
  const SVC = {
    watertower: { n: 1, box: [-56, -112, 92, 32], walls: ['#e9f3f7', '#c9dbe3', '#3f8fc0', 70], sign: [0.26, 0.965, 16.5, 'ประปา', 5.6, '#1f6fa8', 14], mark: ['drop', 86] },
    waterplant: { n: 2, box: [-104, -60, 106, 106], walls: ['#f6f5f1', '#d8dbdc', '#2f7fb5', 40], sign: [0.55, 0.945, 28.2, 'การประปา', 6.4, '#1f6fa8', 30] },
    policebox: { n: 1, box: [-54, -60, 62, 32], walls: ['#f3ead9', '#d8cdb8', '#7a3b2e', 32], sign: [0.48, 0.745, 25.2, 'ตำรวจ', 5.6, '#6d3426', 18] },
    police: { n: 2, box: [-104, -76, 130, 106], walls: ['#f3ead9', '#d8cdb8', '#8a3e2e', 56], sign: [0.9, 1.36, 33.3, 'สถานีตำรวจ', 6.2, '#6d3426', 38] },
    firestation: { n: 2, box: [-104, -60, 130, 106], walls: ['#d8463a', '#b23a30', '#fbf6ef', 46], sign: [1.04, 1.19, 28, 'สถานีดับเพลิง', 5.4, '#fff6e8', 46] }, // (0.30.1) ตัวหนังสือสีขาวบนผนังแดงเหนือประตูโรงรถ (ตึกจาก Tripo)
    trashbank: { n: 1, box: [-54, -70, 76, 36], walls: ['#e8e2d4', '#cfc8b8', '#4aa565', 34], sign: [0.5, 0.855, 26.5, 'ธนาคารขยะ', 5.4, '#2f7a49', 27] },
    recycle: { n: 2, box: [-104, -60, 106, 106], walls: ['#e9ede6', '#cfd6cc', '#3f9a5a', 50], sign: [0.75, 1.125, 29.7, 'โรงคัดแยกขยะ', 6.2, '#2f7a49', 42] },
    // 0.12 ครอบครัวและชุมชน
    school: { n: 2, box: [-104, -70, 142, 106], walls: ['#f7e9c4', '#dccfae', '#d86a3a', 50], sign: [0.6, 1.89, 18, 'โรงเรียน', 6.2, '#2f6fb5', 30] },
    college: { n: 2, box: [-104, -96, 144, 106], walls: ['#f8f6f1', '#d8dbdc', '#b9543a', 76], sign: [0.92, 1.325, 30, 'วิทยาลัย', 6.2, '#9a3f2c', 30] },
    temple: { n: 2, box: [-104, -72, 124, 106], walls: ['#fbf7ee', '#e0d9c8', '#e0742a', 40], sign: [1.84, 1.6, 11.5, 'วัด', 6, '#a8322a', 14] },
    park: { n: 2, box: [-104, -12, 104, 106], walls: ['#7fc84f', '#6cb840', '#93d65e', 2], sign: null },
    playground: { n: 1, box: [-56, -68, 56, 32], walls: ['#f6e2a8', '#e9cf8e', '#ef5b4c', 10], sign: null },
    football: { n: 2, box: [-104, -12, 104, 106], walls: ['#6cc848', '#5fb83c', '#6cc848', 2], sign: null },
    // 0.27 เมืองใหญ่ เลเวล 12–20 (ไอคอน เครื่องบิน ไฟกลางคืน อยู่ใน draw-bigcity.js)
    mall: { n: 2, box: [-104, -66, 134, 106], walls: ['#f6efe2', '#ddd5c6', '#e2473a', 56], sign: [0.95, 1.366, 48, 'ห้างสรรพสินค้า', 6.2, '#c0392b', 44] },
    stadium: { n: 2, box: [-104, -64, 128, 106], walls: ['#eef1f3', '#d4d9dd', '#5fb83c', 28], sign: [1.0, 1.956, 16, 'สนามกีฬา', 5.6, '#2f5fa8', 25] },
    amusement: { n: 2, box: [-104, -72, 106, 106], walls: ['#f3e8d3', '#e2d5bc', '#ff8fb8', 30], sign: [0.6, 1.896, 27, 'สวนสนุก', 6, '#c0392b', 27] },
    university: { n: 2, box: [-104, -100, 146, 106], walls: ['#f7efdc', '#dcd3bf', '#3f8a7a', 54], sign: [1.0, 1.466, 46.5, 'มหาวิทยาลัย', 5.6, '#9a3f2c', 38] },
    airport: { n: 2, box: [-104, -46, 114, 106], walls: ['#eef2f6', '#d6dce2', '#9ec8e4', 34], sign: [0.76, 1.468, 31, 'สนามบิน', 6, '#2f5fa8', 27] },
    citytower: { n: 2, box: [-104, -206, 188, 106], walls: ['#f6f3ec', '#ddd8cc', '#5fb0e0', 200], sign: null },
    // 0.28 รับมือภัยธรรมชาติ (ไอคอน ภาพภัย ไฟ อยู่ใน draw-disaster.js)
    pump: { n: 1, box: [-54, -38, 66, 58], walls: ['#f6f8f9', '#e4e8ea', '#4f93cc', 30], sign: [0.5, 0.762, 25, 'สูบน้ำ', 5.4, '#1f6fa8', 20] },
    weather: { n: 1, box: [-54, -80, 76, 58], walls: ['#fbfcfd', '#e9edf0', '#2f5fa8', 28], sign: [0.42, 0.72, 21, 'อุตุฯ', 5.6, '#2f5fa8', 20] },
    reservoir: { n: 2, box: [-104, -18, 106, 108], walls: ['#d9d4c9', '#bdb6aa', '#4a9cc8', 12], sign: [1.56, 1.916, 24, 'อ่างเก็บน้ำ', 5.6, '#1f6fa8', 23] },
    agrilab: { n: 2, box: [-104, -52, 108, 107], walls: ['#fbfcfd', '#e9edf0', '#3f9a5a', 42], sign: [0.6, 1.0, 34, 'ศูนย์วิจัยการเกษตร', 5.8, '#2f7a49', 37] },
    highway: { n: 2, box: [-104, -60, 106, 106], walls: ['#f6f3ec', '#dcd6ca', '#e07a1f', 40], sign: [0.55, 0.945, 28.2, 'กรมทางหลวง', 6.2, '#b65a12', 30] }, // (0.33)
    electric: { n: 2, box: [-104, -60, 106, 106], walls: ['#f4f1f8', '#d9d3e3', '#6b3fa0', 40], sign: [0.55, 0.945, 28.2, 'การไฟฟ้า', 6.4, '#5a2d8c', 30] }, // (0.35)
  };
  Object.keys(SVC).forEach((type) => {
    const sv = SVC[type];
    const art = (c) => {
      const [wl, wr, roof, h] = sv.walls;
      if (sv.n === 1) box2d(c, -0.34, -0.3, 0.34, 0.3, h, wl, wr, roof);
      else box2d(c, 0.15, 0.15, 1.6, 1.15, h, wl, wr, roof);
    };
    R.draw[type] = function (ctx, o) {
      const e = R.sprite(type, sv.box, art);
      const a = sv.n === 1 ? iso(o.x + 0.5, o.y + 0.5) : iso(o.x, o.y);
      R.blit(ctx, e, a[0], a[1]);
      const sg = R.govSignAt(type, e, sv.sign);
      if (!sg) return;
      const [gx, gy, h, str, size, col, maxW] = sg;
      wallText(ctx, o.x + gx, o.y + gy, h, str, size, col, maxW);
    };
    R.boundsFor[type] = (o) => {
      const e = R.asset(type);
      const b = e ? [e.x0, e.y0, e.x0 + e.w, e.y0 + e.h] : sv.box;
      const a = sv.n === 1 ? iso(o.x + 0.5, o.y + 0.5) : iso(o.x, o.y);
      const right = sv.n === 1 ? a[0] + 48 : P(o.x + 2, o.y)[0];
      return [a[0] + b[0] + 4, a[1] + b[1] + 4, Math.min(a[0] + b[2], right + 4), a[1] + b[3] - 4];
    };
  });

  // ---------------------------------------------------------
  //  งานวัด (0.12): ธงทิวหลากสีรอบลานวัด โคมไฟแดงแกว่ง ๆ ป้าย "งานวัด" (วาดเฉพาะวันที่มีงาน)
  // ---------------------------------------------------------
  const FLAG = ['#e8463a', '#f2c230', '#3a8fe0', '#3fa34d', '#ff8fb8', '#ff8a2a'];
  function bunting(ctx, a, b, t, seed) {
    // เชือกหย่อนเป็นโค้ง + ธงสามเหลี่ยมเล็ก ๆ ไหวตามลม
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 9];
    ctx.strokeStyle = 'rgba(90,60,40,.75)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(mid[0], mid[1], b[0], b[1]); ctx.stroke();
    const n = 9;
    for (let i = 1; i < n; i++) {
      const u = i / n, x = (1 - u) * (1 - u) * a[0] + 2 * u * (1 - u) * mid[0] + u * u * b[0], y = (1 - u) * (1 - u) * a[1] + 2 * u * (1 - u) * mid[1] + u * u * b[1];
      const sw = Math.sin(t * 4 + i * 1.3 + seed) * 1.4;
      fillPoly(ctx, [[x - 2.6, y], [x + 2.6, y], [x + sw, y + 6.5]], FLAG[(i + seed) % FLAG.length]);
    }
  }
  function lantern(ctx, x, y, t, k) {
    const sw = Math.sin(t * 2.2 + k) * 2;
    ctx.strokeStyle = 'rgba(90,60,40,.7)'; ctx.lineWidth = 0.8;
    line(ctx, [x, y], [x + sw * 0.4, y + 5]);
    const g = ctx.createRadialGradient(x + sw * 0.4, y + 9, 1, x + sw * 0.4, y + 9, 9);
    g.addColorStop(0, 'rgba(255,200,90,.55)'); g.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + sw * 0.4, y + 9, 9, 0, TAU); ctx.fill();
    ell(ctx, x + sw * 0.4, y + 9, 4, 4.8, 0, '#e0392b');
    ctx.fillStyle = '#f2c230'; ctx.fillRect(x + sw * 0.4 - 2.2, y + 4, 4.4, 1.4); ctx.fillRect(x + sw * 0.4 - 2.2, y + 13, 4.4, 1.4);
  }
  R.festivalDeco = function (ctx, o, t) {
    // เสาไม้ 3 มุมหน้าลาน (มุมหลังโดนโบสถ์บัง) ขึงธงทิวตามขอบลานด้านหน้า 2 ด้าน
    const H = 34, c = [[1.92, 0.1], [1.92, 1.92], [0.1, 1.92]].map(([x, y]) => [P(o.x + x, o.y + y, 0), P(o.x + x, o.y + y, H)]);
    c.forEach(([b, tp]) => { ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 1.6; line(ctx, b, tp); circle(ctx, tp[0], tp[1], 1.6, '#f2c230'); });
    bunting(ctx, c[0][1], c[1][1], t, 4);
    bunting(ctx, c[1][1], c[2][1], t, 1);
    [[0.55, 1.92], [1.05, 1.92], [1.55, 1.92], [1.92, 1.4], [1.92, 0.75]].forEach(([x, y], k) => { const p = P(o.x + x, o.y + y, H - 3); lantern(ctx, p[0], p[1], t, k); });
    // ป้ายผ้า "งานวัด" ลอยเหนือหลังคา
    const top = P(o.x + 1.05, o.y + 0.95, 104 + Math.sin(t * 2) * 2);
    rrect(ctx, top[0] - 22, top[1] - 8, 44, 16, 4); ctx.fillStyle = '#c0392b'; ctx.fill();
    ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, 'งานวัด', top[0], top[1] + 0.5, '600 8.5px Mitr, sans-serif', '#fff3c4', 40);
  };
  const baseTemple = R.draw.temple;
  R.draw.temple = function (ctx, o, t, opt) {
    baseTemple(ctx, o, t, opt);
    const G = FC.G;
    if (o.id && G && G.S && G.festivalToday && G.festivalToday()) R.festivalDeco(ctx, o, t);
  };

  // ---------------------------------------------------------
  //  โรงทอผ้า (0.13) 2×2 ในโซนอุตสาหกรรม: ภาพ 3D + ป้ายชื่อ · ตอนกำลังสร้าง = ภาพจาง + แถบความคืบหน้า
  // ---------------------------------------------------------
  function textileArt(c) {
    box2d(c, 0.14, 0.14, 1.36, 1.1, 36, '#f2ede2', '#d8d2c4', '#8d9aa8');
    for (let i = 0; i < 4; i++) {
      const za = 0.14 + i * 0.24, zb = za + 0.24;
      fillPoly(c, [P(0.14, za, 36), P(1.36, za, 36), P(1.36, zb, 51), P(0.14, zb, 51)], '#9aa6b2');
      fillPoly(c, [P(0.14, zb, 36), P(1.36, zb, 36), P(1.36, zb, 51), P(0.14, zb, 51)], '#8fd0ef');
    }
    [0, 1, 2].forEach((k) => { const q = P(1.7, 0.3 + k * 0.25, 10); rrect(c, q[0] - 9, q[1] - 8, 18, 14, 3); c.fillStyle = '#ffffff'; c.fill(); });
  }
  R.draw.textile = function (ctx, o, t) {
    const G = FC.G, clock = G.S.town.clock;
    const e = R.sprite('textile', [-104, -110, 150, 106], textileArt);
    const a = iso(o.x, o.y);
    if (o.b && o.b > clock) {
      ctx.globalAlpha = 0.45;
      R.blit(ctx, e, a[0], a[1]);
      ctx.globalAlpha = 1;
      const left = (o.b - clock) / (D.textile.buildDays * D.DAY_LEN);
      const c = P(o.x + 1, o.y + 1, 72);
      rrect(ctx, c[0] - 26, c[1] - 5, 52, 10, 5); ctx.fillStyle = 'rgba(60,40,20,.55)'; ctx.fill();
      rrect(ctx, c[0] - 24, c[1] - 3, 48 * Math.max(0.05, 1 - left), 6, 3); ctx.fillStyle = '#ffd23f'; ctx.fill();
      text(ctx, 'กำลังสร้างโรงทอผ้า', c[0], c[1] - 14, '600 8px Mitr, sans-serif', '#5b3410', 80);
      return;
    }
    R.blit(ctx, e, a[0], a[1]);
    wallText(ctx, o.x + 0.75, o.y + 1.125, 27.5, 'โรงทอผ้า', 6.4, '#3d64a8', 34);
  };
  R.boundsFor.textile = (o) => {
    const l = P(o.x, o.y + 2)[0], r = P(o.x + 2, o.y)[0];
    return [l, P(o.x + 0.3, o.y + 0.3, 80)[1], r + 6, P(o.x + 2, o.y + 2)[1]];
  };

  // กองขยะ (มีแมลงวันบินวน)
  function trashArt(c) {
    circle(c, -6, -6, 9, '#34343a'); circle(c, 7, -4, 8, '#3f7d45'); circle(c, 0, 2, 8, '#34343a');
  }
  R.draw.trash = function (ctx, o, t) {
    const e = R.sprite('trash|' + ((o.v || 0) % 3), [-30, -36, 44, 22], trashArt);
    const a = iso(o.x + 0.5, o.y + 0.5);
    R.blit(ctx, e, a[0], a[1]);
    for (let i = 0; i < 3; i++) {
      const ph = t * (2.2 + i * 0.4) + i * 2.1 + o.id;
      circle(ctx, a[0] + Math.cos(ph) * (9 + i * 3), a[1] - 22 + Math.sin(ph * 1.7) * 5, 1.3, '#2b2b2b');
    }
  };

  // ---------------------------------------------------------
  //  ไอคอน
  // ---------------------------------------------------------
  I.clinic = (c) => {
    fillPoly(c, [[8, 30], [32, 14], [56, 30]], '#4aa565');
    c.fillStyle = '#f6f3ec'; c.fillRect(12, 30, 40, 22);
    c.fillStyle = '#3f8f5a'; c.fillRect(10, 50, 44, 4);
    rrect(c, 26, 38, 12, 14, 1); c.fillStyle = '#7cc0e8'; c.fill();
    rrect(c, 20, 31, 24, 6, 1); c.fillStyle = '#fff'; c.fill();
    cross(c, 32, 22, 5, '#fff');
  };
  I.hospital = (c) => {
    c.fillStyle = '#f5f3ee'; c.fillRect(10, 12, 44, 42);
    c.fillStyle = '#4aa9bf'; c.fillRect(10, 26, 44, 3); c.fillRect(10, 40, 44, 3);
    c.fillStyle = '#9fd3ec';
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) c.fillRect(14 + k * 10, 16 + r * 14, 6, 7);
    rrect(c, 22, 2, 20, 16, 3); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#cfd8da'; c.lineWidth = 1; c.stroke();
    cross(c, 32, 10, 5, '#22a052');
    c.fillStyle = '#4aa9bf'; c.fillRect(18, 46, 28, 4);
  };
  I.sick = (c) => {
    circle(c, 32, 32, 26, '#fff1ee');
    rrect(c, 27, 8, 10, 34, 5); c.fillStyle = '#e9e4df'; c.fill(); c.strokeStyle = '#c9b9b0'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#e0473c'; c.fillRect(30, 20, 4, 22);
    circle(c, 32, 46, 8, '#e0473c');
    circle(c, 29, 44, 2.4, 'rgba(255,255,255,.6)');
  };
  I.osm = (c) => {
    circle(c, 32, 16, 9, '#f2c9a0');
    c.fillStyle = '#3a2a1e'; c.beginPath(); c.arc(32, 13, 9, Math.PI, 0); c.fill();
    rrect(c, 18, 26, 28, 26, 8); c.fillStyle = '#5ab0d6'; c.fill();
    rrect(c, 36, 34, 18, 14, 3); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#cbd5d9'; c.lineWidth = 1; c.stroke();
    cross(c, 45, 41, 4, '#22a052');
  };
  I.watertower = (c) => {
    c.fillStyle = '#cfd8dc';
    [[22, 28], [40, 28]].forEach(([x]) => c.fillRect(x, 26, 3, 32));
    c.fillRect(22, 40, 21, 2);
    rrect(c, 14, 10, 36, 18, 5); c.fillStyle = '#5fb2d8'; c.fill();
    c.fillStyle = '#ffffff'; c.fillRect(14, 15, 36, 2); c.fillRect(14, 22, 36, 2);
    fillPoly(c, [[12, 11], [32, 2], [52, 11]], '#2f7fb5');
  };
  I.water = (c) => {
    c.beginPath(); c.moveTo(32, 6); c.bezierCurveTo(46, 26, 50, 32, 50, 40); c.arc(32, 40, 18, 0, Math.PI); c.bezierCurveTo(14, 32, 18, 26, 32, 6); c.closePath();
    c.fillStyle = '#3fa0dc'; c.fill();
    circle(c, 25, 40, 4, 'rgba(255,255,255,.7)');
  };
  I.waterplant = (c) => {
    rrect(c, 8, 18, 26, 26, 2); c.fillStyle = '#f6f5f1'; c.fill();
    c.fillStyle = '#2f7fb5'; c.fillRect(6, 14, 30, 6);
    c.fillStyle = '#9fd3ec'; c.fillRect(13, 26, 6, 6); c.fillRect(23, 26, 6, 6);
    ell(c, 46, 44, 14, 8, '#a9a49a'); ell(c, 46, 43, 11, 6, '#4fa9d6');
    c.fillStyle = '#2f7fb5'; c.fillRect(30, 40, 8, 3);
  };
  I.policebox = (c) => {
    rrect(c, 14, 22, 36, 32, 3); c.fillStyle = '#f3ead9'; c.fill();
    c.fillStyle = '#7a3b2e'; c.fillRect(14, 44, 36, 10); c.fillRect(10, 16, 44, 7);
    c.fillStyle = '#8fd0ef'; c.fillRect(19, 27, 26, 13);
    c.fillStyle = '#e8463c'; c.fillRect(24, 9, 8, 7); c.fillStyle = '#3a7fe0'; c.fillRect(32, 9, 8, 7);
  };
  I.police = (c) => {
    fillPoly(c, [[32, 8], [58, 22], [6, 22]], '#8a3e2e');
    c.fillStyle = '#f3ead9'; c.fillRect(10, 22, 44, 32);
    c.fillStyle = '#9fd3ec';
    for (let k = 0; k < 4; k++) { c.fillRect(14 + k * 10, 27, 6, 7); }
    c.fillStyle = '#7a3b2e'; c.fillRect(24, 40, 16, 14);
    // โล่ตำรวจ
    c.beginPath(); c.moveTo(32, 36); c.lineTo(40, 39); c.lineTo(39, 47); c.lineTo(32, 52); c.lineTo(25, 47); c.lineTo(24, 39); c.closePath();
    c.fillStyle = '#ffd54a'; c.fill();
  };
  I.firestation = (c) => {
    c.fillStyle = '#d8463a'; c.fillRect(6, 20, 40, 34); c.fillRect(46, 8, 12, 46);
    c.fillStyle = '#fbf6ef'; c.fillRect(4, 16, 44, 5); c.fillRect(10, 30, 14, 24); c.fillRect(28, 30, 14, 24);
    c.fillStyle = '#d9dde0'; for (let k = 0; k < 5; k++) { c.fillRect(10, 33 + k * 4, 14, 1); c.fillRect(28, 33 + k * 4, 14, 1); }
    circle(c, 52, 6, 4, '#ffd54a');
  };
  I.trashbank = (c) => {
    fillPoly(c, [[6, 20], [58, 14], [58, 20], [6, 26]], '#4aa565');
    [['#3a7fd0', 8], ['#3fa34d', 20], ['#f2c230', 32], ['#e0473c', 44]].forEach(([col, x]) => { rrect(c, x, 32, 11, 22, 2); c.fillStyle = col; c.fill(); });
  };
  I.recycle = (c) => {
    c.save(); c.translate(32, 33);
    for (let k = 0; k < 3; k++) {
      c.rotate((Math.PI * 2) / 3);
      c.beginPath(); c.arc(0, 0, 18, -0.3, 1.2); c.strokeStyle = '#3f9a5a'; c.lineWidth = 7; c.stroke();
      const ex = Math.cos(1.2) * 18, ey = Math.sin(1.2) * 18;
      fillPoly(c, [[ex - 7, ey - 4], [ex + 5, ey - 6], [ex - 1, ey + 7]], '#3f9a5a');
    }
    c.restore();
  };
  I.trash = (c) => {
    circle(c, 22, 40, 14, '#34343a'); circle(c, 42, 42, 12, '#3f7d45'); circle(c, 32, 28, 12, '#45454c');
    c.fillStyle = '#c99a5e'; c.fillRect(40, 20, 14, 12);
  };
  I.fire = (c) => {
    c.beginPath(); c.moveTo(32, 4); c.bezierCurveTo(46, 20, 54, 30, 50, 44); c.arc(32, 44, 18, 0, Math.PI); c.bezierCurveTo(10, 30, 22, 22, 26, 12); c.bezierCurveTo(28, 22, 34, 22, 32, 4); c.closePath();
    c.fillStyle = '#e8462e'; c.fill();
    c.beginPath(); c.moveTo(32, 24); c.bezierCurveTo(42, 34, 44, 40, 42, 46); c.arc(32, 46, 10, 0, Math.PI); c.bezierCurveTo(20, 38, 28, 32, 32, 24); c.closePath();
    c.fillStyle = '#ffd54a'; c.fill();
  };
  I.apor = (c) => {
    circle(c, 28, 16, 9, '#f2c9a0');
    c.fillStyle = '#e8642c'; c.beginPath(); c.arc(28, 12, 10, Math.PI, 0); c.fill();
    rrect(c, 15, 26, 26, 26, 8); c.fillStyle = '#e8642c'; c.fill();
    c.fillStyle = '#ffd54a'; c.fillRect(15, 36, 26, 3);
    rrect(c, 42, 30, 10, 22, 4); c.fillStyle = '#d8463a'; c.fill();
    c.fillStyle = '#3a3a3e'; c.fillRect(44, 25, 6, 6);
  };
  I.safety = (c) => {
    c.beginPath(); c.moveTo(32, 6); c.lineTo(52, 14); c.lineTo(50, 36); c.lineTo(32, 56); c.lineTo(14, 36); c.lineTo(12, 14); c.closePath();
    c.fillStyle = '#3a6fd0'; c.fill();
    c.beginPath(); c.moveTo(32, 14); c.lineTo(45, 19); c.lineTo(44, 34); c.lineTo(32, 48); c.closePath();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fill();
  };
  I.clean = (c) => {
    c.save(); c.translate(32, 32); c.rotate(-0.5);
    c.fillStyle = '#b47a40'; c.fillRect(-3, -28, 6, 34);
    fillPoly(c, [[-12, 4], [12, 4], [16, 24], [-16, 24]], '#f2c230');
    c.restore();
    [[50, 14, 5], [12, 18, 4], [48, 46, 3]].forEach(([x, y, r]) => { c.fillStyle = '#6cc0e0'; c.fillRect(x - r, y - 1, r * 2, 2); c.fillRect(x - 1, y - r, 2, r * 2); });
  };
  I.theft = (c) => {
    circle(c, 32, 24, 14, '#3a3a40');
    c.fillStyle = '#f2c9a0'; c.fillRect(20, 20, 24, 7);
    circle(c, 27, 23.5, 2.2, '#3a3a40'); circle(c, 37, 23.5, 2.2, '#3a3a40');
    rrect(c, 18, 36, 28, 20, 9); c.fillStyle = '#3a3a40'; c.fill();
    circle(c, 46, 46, 9, '#d8c49a'); c.fillStyle = '#8b6a45'; c.fillRect(43, 36, 6, 4);
  };
  I.school = (c) => {
    fillPoly(c, [[4, 24], [32, 10], [60, 24]], '#d86a3a');
    c.fillStyle = '#f7e9c4'; c.fillRect(8, 24, 48, 28);
    c.fillStyle = '#2f6fb5'; c.fillRect(8, 36, 48, 3);
    c.fillStyle = '#9fd3ec'; for (let k = 0; k < 4; k++) { c.fillRect(12 + k * 11, 27, 6, 7); c.fillRect(12 + k * 11, 42, 6, 8); }
  };
  I.college = (c) => {
    c.fillStyle = '#f8f6f1'; c.fillRect(6, 22, 52, 34); c.fillRect(24, 10, 16, 46);
    fillPoly(c, [[22, 11], [32, 2], [42, 11]], '#b9543a');
    circle(c, 32, 18, 4, '#ffffff'); c.strokeStyle = '#333'; c.lineWidth = 1; c.beginPath(); c.arc(32, 18, 4, 0, TAU); c.stroke();
    c.fillStyle = '#9fd3ec'; for (let k = 0; k < 2; k++) for (let r = 0; r < 3; r++) { c.fillRect(9 + k * 7, 26 + r * 10, 5, 6); c.fillRect(44 + k * 7, 26 + r * 10, 5, 6); }
  };
  // (0.35) การไฟฟ้า: เสาไฟกิ่งโคมส้ม + สายฟ้าสีม่วง
  I.electric = (c) => {
    c.fillStyle = '#f4f1f8'; c.fillRect(6, 30, 30, 26); c.fillStyle = '#6b3fa0'; c.fillRect(4, 26, 34, 6);
    c.fillStyle = '#9fd3ec'; c.fillRect(10, 37, 7, 7); c.fillRect(24, 37, 7, 7);
    c.strokeStyle = '#6f797e'; c.lineWidth = 3; line(c, [50, 60], [50, 10]);
    c.beginPath(); c.moveTo(50, 10); c.quadraticCurveTo(54, 5, 60, 8); c.stroke();
    ell(c, 58, 11, 5, 2.4, 0, '#ffb347');
    fillPoly(c, [[24, 4], [14, 20], [21, 20], [17, 30], [30, 14], [23, 14], [27, 4]], '#ffc61a');
  };
  // (0.33) กรมทางหลวง: ถนนลาดยางเส้นประเหลือง + กรวยจราจร + ป้ายสีส้ม
  I.highway = (c) => {
    fillPoly(c, [[4, 50], [24, 30], [60, 30], [40, 50]], '#4c5057');
    c.strokeStyle = '#f2c230'; c.lineWidth = 2; c.setLineDash([5, 4]); line(c, [14, 40], [50, 40]); c.setLineDash([]);
    c.fillStyle = '#f6f3ec'; c.fillRect(30, 8, 26, 18); c.fillStyle = '#e07a1f'; c.fillRect(28, 5, 30, 5);
    c.fillStyle = '#9fd3ec'; c.fillRect(34, 14, 6, 6); c.fillRect(45, 14, 6, 6);
    fillPoly(c, [[8, 56], [18, 56], [13, 40]], '#ff7a1a');
    c.fillStyle = '#ffffff'; c.fillRect(10.5, 48, 5, 2.4);
    c.fillStyle = '#ff7a1a'; c.fillRect(7, 55, 12, 3);
  };
  I.temple = (c) => {
    c.fillStyle = '#fbf7ee'; c.fillRect(14, 34, 36, 20);
    fillPoly(c, [[6, 36], [32, 14], [58, 36]], '#e0742a');
    fillPoly(c, [[14, 24], [32, 8], [50, 24]], '#e8843a');
    c.fillStyle = '#2f8a4f'; c.fillRect(6, 35, 52, 3);
    c.fillStyle = '#e6b422'; c.fillRect(30, 2, 4, 8);
    c.fillStyle = '#c0392b'; c.fillRect(28, 42, 8, 12);
  };
  I.park = (c) => {
    ell(c, 32, 40, 26, 16, '#7fc84f');
    ell(c, 24, 42, 9, 5, '#5fb6e6');
    circle(c, 42, 26, 10, '#3c8f3a'); c.fillStyle = '#8b5a2b'; c.fillRect(40, 34, 4, 10);
    c.fillStyle = '#b47a40'; c.fillRect(36, 46, 14, 3);
  };
  I.playground = (c) => {
    c.fillStyle = '#3a8fe0'; c.fillRect(12, 18, 3, 34); c.fillRect(26, 18, 3, 34);
    fillPoly(c, [[10, 18], [20, 8], [31, 18]], '#ef5b4c');
    fillPoly(c, [[29, 30], [54, 52], [48, 54], [29, 36]], '#ff8a5c');
    c.fillStyle = '#ffc93a'; c.fillRect(12, 28, 17, 3);
  };
  I.football = (c) => {
    rrect(c, 6, 14, 52, 36, 4); c.fillStyle = '#6cc848'; c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(10, 18, 44, 28);
    c.beginPath(); c.moveTo(32, 18); c.lineTo(32, 46); c.stroke();
    c.beginPath(); c.arc(32, 32, 6, 0, TAU); c.stroke();
    circle(c, 40, 34, 3, '#ffffff');
  };
  // โรงทอผ้า: โรงงานหลังคาฟันเลื่อย + ม้วนด้าย
  I.textile = (c) => {
    c.fillStyle = '#f2ede2'; c.fillRect(6, 28, 42, 26);
    for (let k = 0; k < 3; k++) {
      fillPoly(c, [[6 + k * 14, 28], [20 + k * 14, 14], [20 + k * 14, 28]], '#8d9aa8');
      c.fillStyle = '#8fd0ef'; c.fillRect(17 + k * 14, 16, 3, 12);
    }
    c.fillStyle = '#4f7fc9'; c.fillRect(6, 40, 42, 3); c.fillRect(20, 44, 12, 10);
    c.fillStyle = '#9fd3ec'; c.fillRect(10, 45, 6, 6); c.fillRect(36, 45, 6, 6);
    rrect(c, 44, 34, 16, 22, 3); c.fillStyle = '#e86fa8'; c.fill();
    c.fillStyle = '#c94a88'; for (let k = 0; k < 4; k++) c.fillRect(44, 37 + k * 5, 16, 1.4);
    c.fillStyle = '#b47a40'; c.fillRect(42, 32, 20, 3); c.fillRect(42, 55, 20, 3);
  };
  // เสื้อผ้า (เสื้อยืดมีกระดุม + ป้ายราคาห้อย)
  I.cloth = (c) => {
    c.beginPath();
    c.moveTo(22, 10); c.lineTo(8, 18); c.lineTo(13, 30); c.lineTo(19, 27); c.lineTo(19, 56); c.lineTo(45, 56);
    c.lineTo(45, 27); c.lineTo(51, 30); c.lineTo(56, 18); c.lineTo(42, 10); c.quadraticCurveTo(32, 20, 22, 10); c.closePath();
    c.fillStyle = '#3a8fe0'; c.fill();
    c.strokeStyle = '#2a6fb5'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#f2c230'; c.fillRect(19, 38, 26, 4);
    [24, 31, 38].forEach((y) => circle(c, 32, y + 4, 1.6, '#ffffff'));
    ell(c, 25, 18, 4, 2, -0.6, 'rgba(255,255,255,.45)');
  };
  I.clothing = I.cloth;
  I.baby = (c) => {
    circle(c, 32, 28, 16, '#f2c9a0');
    c.fillStyle = '#3a2a1e'; c.beginPath(); c.arc(32, 22, 14, Math.PI, 0); c.fill();
    circle(c, 26, 30, 2.4, '#3a2a1e'); circle(c, 38, 30, 2.4, '#3a2a1e');
    circle(c, 22, 35, 3, 'rgba(255,120,120,.45)'); circle(c, 42, 35, 3, 'rgba(255,120,120,.45)');
    rrect(c, 18, 44, 28, 14, 7); c.fillStyle = '#ff8fb8'; c.fill();
  };
  I.health = (c) => {
    circle(c, 32, 32, 26, '#e8f6ec');
    cross(c, 32, 32, 14, '#22a052');
  };
})();
