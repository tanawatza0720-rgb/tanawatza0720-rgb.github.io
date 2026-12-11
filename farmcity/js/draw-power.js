// =============================================================
//  Farm City - ไฟฟ้าและกลางวัน/กลางคืน (0.16)
//  โรงไฟฟ้า 4 แบบ (ภาพ 3D จากสตูดิโอ + ใบพัดกังหันลมหมุน ควันโรงไฟฟ้าก๊าซ) · เสาไฟถนน
//  กลางคืน: ฟ้ามืดลง (multiply ทั้งจอ) แล้วเปิดไฟหน้าต่าง ไฟถนน ไฟโรงไฟฟ้า ไฟไหม้ แบบเรืองแสง (lighter)
//  ถ้าโหลดภาพ 3D ไม่ได้ จะวาดแบบ 2D ง่าย ๆ แทน
// =============================================================
(function () {
  const D = FC.D, R = FC.R;
  const { P, iso, fillPoly, circle, ell, rrect, line } = R;
  const TAU = Math.PI * 2;
  const I = R.ICONS;

  // ---------------------------------------------------------
  //  โรงไฟฟ้า: ภาพ 3D + ภาพ 2D สำรอง
  // ---------------------------------------------------------
  const HUB = 121; // ความสูงดุมใบพัดกังหันลม (px) ตรงกับ studio M.turbine
  const BLADE = 40;
  const ART = {
    turbine: { n: 1, box: [-40, -135, 40, 30], art: (c) => {
      R.softPoly(c, [P(-0.3, -0.3), P(0.3, -0.3), P(0.3, 0.3), P(-0.3, 0.3)], 0.25);
      fillPoly(c, [P(-0.3, -0.3, 3), P(0.3, -0.3, 3), P(0.3, 0.3, 3), P(-0.3, 0.3, 3)], '#d9d4c8');
      const b = P(0, 0, 3), t = P(0, 0, 116);
      fillPoly(c, [[b[0] - 5, b[1]], [b[0] + 5, b[1]], [t[0] + 2.5, t[1]], [t[0] - 2.5, t[1]]], '#eef1f2');
      rrect(c, t[0] - 7, t[1] - 6, 13, 8, 3); c.fillStyle = '#f6f7f7'; c.fill();
    } },
    solar: { n: 2, box: [-104, -26, 104, 104], art: (c) => {
      fillPoly(c, [P(0.04, 0.04, 2), P(1.96, 0.04, 2), P(1.96, 1.96, 2), P(0.04, 1.96, 2)], '#ddd7ca');
      for (let k = 0; k < 3; k++) {
        const zf = 0.5 + k * 0.5, zb = zf - 0.32, x1 = k === 2 ? 1.4 : 1.84;
        fillPoly(c, [P(0.16, zf, 10), P(x1, zf, 10), P(x1, zb, 21), P(0.16, zb, 21)], '#2b5a92');
      }
      R.walls(c, 1.52, 1.5, 1.9, 1.88, 2, 22, '#dfe5e8', '#c9d1d5');
      R.top(c, 1.52, 1.5, 1.9, 1.88, 22, '#3a8fd0');
    } },
    gasplant: { n: 2, box: [-104, -96, 110, 106], art: (c) => {
      fillPoly(c, [P(0.04, 0.04, 4), P(1.96, 0.04, 4), P(1.96, 1.96, 4), P(0.04, 1.96, 4)], '#d9d4c8');
      [[1.25, 0.3], [1.8, 0.35]].forEach(([x, z]) => {
        const b = P(x, z, 4), t = P(x, z, 118);
        c.fillStyle = '#d9483b'; c.fillRect(b[0] - 4, t[1], 8, b[1] - t[1]);
        c.fillStyle = '#f4f2ee'; for (let k = 1; k < 6; k += 2) { const y = P(x, z, 14 + k * 17)[1]; c.fillRect(b[0] - 4, y - 8, 8, 8); }
      });
      R.walls(c, 0.12, 0.8, 1.2, 1.82, 4, 42, '#eceae4', '#d3d1cb');
      R.top(c, 0.12, 0.8, 1.2, 1.82, 42, '#a7b0b5');
      R.walls(c, 1.38, 1.42, 1.86, 1.84, 4, 18, '#a8b6bc', '#7f8f96');
    } },
    hydro: { n: 2, box: [-104, -40, 120, 106], art: (c) => {
      R.walls(c, 0.08, 0.08, 1.92, 0.74, 4, 32, '#d7d2c6', '#bdb8ac');
      R.top(c, 0.08, 0.08, 1.92, 0.74, 32, '#4fa9d6');
      fillPoly(c, [P(1.24, 0.74, 31), P(1.8, 0.74, 31), P(1.8, 1.3, 7), P(1.24, 1.3, 7)], '#bfe8fa');
      R.walls(c, 0.14, 0.86, 1.02, 1.8, 4, 34, '#f6f1e4', '#ddd8cb');
      R.top(c, 0.14, 0.86, 1.02, 1.8, 34, '#2f7fb5');
    } },
  };
  const SIGN = {
    gasplant: [0.67, 1.845, 27, 'โรงไฟฟ้า', 6.4, '#2f6fb0', 30],
    hydro: [0.58, 1.825, 25, 'พลังน้ำ', 6.2, '#1f6fa8', 24],
  };
  Object.keys(ART).forEach((type) => {
    const a0 = ART[type];
    const anchor = (o) => (a0.n === 1 ? iso(o.x + 0.5, o.y + 0.5) : iso(o.x, o.y));
    R.draw[type] = function (ctx, o, t) {
      const e = R.sprite(type, a0.box, a0.art);
      const a = anchor(o);
      R.blit(ctx, e, a[0], a[1]);
      const sg = SIGN[type] && R.govSignAt ? R.govSignAt(type, e, SIGN[type]) : SIGN[type];
      if (sg) { const [gx, gy, h, s, size, col, maxW] = sg; R.wallText(ctx, o.x + gx, o.y + gy, h, s, size, col, maxW); }
      if (type === 'turbine') blades(ctx, o, t);
      if (type === 'gasplant' && o.id) smoke(ctx, o, t);
      if (type === 'hydro' && o.id && !e.asset) spill(ctx, o, t); // (0.31) เขื่อนจาก Tripo มีทางน้ำล้นในภาพแล้ว
    };
    R.boundsFor[type] = (o) => {
      const e = R.asset(type), b = e ? [e.x0, e.y0, e.x0 + e.w, e.y0 + e.h] : a0.box;
      const a = anchor(o);
      if (type === 'turbine') return [a[0] - BLADE - 2, a[1] - HUB - BLADE, a[0] + BLADE + 2, a[1] + 26];
      const right = P(o.x + 2, o.y)[0];
      return [a[0] + b[0] + 4, a[1] + b[1] + 4, Math.min(a[0] + b[2], right + 4), a[1] + b[3] - 4];
    };
  });
  // ใบพัด 3 ใบหันหน้าเข้าหาผู้เล่น หมุนช้า ๆ (แต่ละต้นไม่พร้อมกัน)
  function blades(ctx, o, t) {
    const h = P(o.x + 0.568, o.y + 0.568, HUB);
    const ang = t * 1.6 + (o.id || 0) * 1.7;
    for (let k = 0; k < 3; k++) {
      const a = ang + (k * TAU) / 3, ca = Math.cos(a), sa = Math.sin(a);
      const px = -sa, py = ca; // ตั้งฉากกับใบ
      const tip = [h[0] + ca * BLADE, h[1] + sa * BLADE];
      const r0 = [h[0] + ca * 4 + px * 3.2, h[1] + sa * 4 + py * 3.2];
      const r1 = [h[0] + ca * 4 - px * 1.6, h[1] + sa * 4 - py * 1.6];
      const m = [h[0] + ca * BLADE * 0.35 + px * 2.6, h[1] + sa * BLADE * 0.35 + py * 2.6];
      ctx.beginPath(); ctx.moveTo(r0[0], r0[1]); ctx.lineTo(m[0], m[1]); ctx.lineTo(tip[0], tip[1]); ctx.lineTo(r1[0], r1[1]); ctx.closePath();
      ctx.fillStyle = '#fbfcfc'; ctx.fill();
      ctx.strokeStyle = 'rgba(120,135,145,.55)'; ctx.lineWidth = 0.7; ctx.stroke();
    }
    circle(ctx, h[0], h[1], 3.6, '#ffffff');
    circle(ctx, h[0], h[1], 1.6, '#c9d2d6');
  }
  // ควันขาวจากปล่องทั้งสอง
  const STACKS = [[1.25, 0.3], [1.8, 0.35]];
  // (0.31) โรงไฟฟ้าก๊าซจาก Tripo: ปล่องสองต้นอยู่ที่ (0.77, 1.13) สูง 94px และ (1.17, 1.15) สูง 87px
  const STACKS3 = [[0.767, 1.132, 94], [1.165, 1.15, 87]];
  const stacks = () => (R.asset('gasplant') ? STACKS3 : STACKS.map(([x, z]) => [x, z, 118]));
  function smoke(ctx, o, t) {
    stacks().forEach(([x, z, sh], s) => {
      const top = P(o.x + x, o.y + z, sh + 2);
      for (let i = 0; i < 5; i++) {
        const ph = (t * 0.3 + i / 5 + s * 0.37 + (o.id % 5) * 0.11) % 1;
        ctx.globalAlpha = (1 - ph) * 0.45;
        circle(ctx, top[0] + ph * 24 + Math.sin(t * 1.2 + i * 2 + s) * 3, top[1] - ph * 46, 4 + ph * 9, '#eef0f1');
      }
    });
    ctx.globalAlpha = 1;
  }
  // น้ำไหลบนทางน้ำล้น
  function spill(ctx, o, t) {
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.1;
    for (let i = 0; i < 6; i++) {
      const u = (t * 0.7 + i / 6) % 1, x = 1.3 + (i % 3) * 0.2 + ((i * 7) % 3) * 0.03;
      const a = P(o.x + x, o.y + 0.74 + u * 0.5, 31 - u * 23), b = P(o.x + x, o.y + 0.74 + Math.min(1, u + 0.12) * 0.5, 31 - Math.min(1, u + 0.12) * 23);
      ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9;
      line(ctx, a, b);
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------
  //  เสาไฟถนน (ตั้งที่ขอบถนนหน้าบ้านที่มีไฟ) · lit = เปิดไฟอยู่
  // ---------------------------------------------------------
  const LAMP_H = 30;
  R.lampSpot = (x, y) => [x + 0.2, y + 0.2]; // มุมหลังของช่องถนน ไม่บังคนเดิน
  R.drawLamp = function (ctx, x, y, t, lit) {
    const [gx, gy] = R.lampSpot(x, y);
    const b = P(gx, gy, 0), tp = P(gx, gy, LAMP_H);
    ell(ctx, b[0], b[1], 3, 1.4, 0, 'rgba(0,0,0,.18)');
    ctx.strokeStyle = '#5c666c'; ctx.lineWidth = 1.6; line(ctx, b, tp);
    ctx.lineWidth = 1.2; line(ctx, tp, [tp[0] + 5, tp[1] + 1]);
    rrect(ctx, tp[0] + 2.5, tp[1], 6, 2.6, 1.2); ctx.fillStyle = '#4b555b'; ctx.fill();
    circle(ctx, tp[0] + 5.5, tp[1] + 3, 1.7, lit ? '#fff3c0' : '#d9dfe2');
  };
  R.lampHead = (x, y) => { const [gx, gy] = R.lampSpot(x, y); const tp = P(gx, gy, LAMP_H); return [tp[0] + 5.5, tp[1] + 4]; };
  // (0.35) ไฟกิ่งสีส้มของการไฟฟ้า (บนถนนลาดยาง): เสาสูงที่มุมหลังของช่อง กิ่งโค้งยื่นเข้ากลางถนน โคมโซเดียม
  //   rise = 0–1 ตอนช่างกำลังตั้งเสา (ยังไม่มีกิ่ง/โคม)
  const SL_H = 46;
  // เสาตั้งที่ขอบถนนด้านหลัง กิ่งยื่นตั้งฉากกับแนวถนนเข้าไปกลางถนน (ถนนแนว x → เสาที่ขอบ −y · ถนนแนว y → เสาที่ขอบ −x)
  const slAxis = (x, y) => (FC.G.isPath(x - 1, y) || FC.G.isPath(x + 1, y) || !(FC.G.isPath(x, y - 1) || FC.G.isPath(x, y + 1)) ? 0 : 1);
  const slBase = (x, y) => (slAxis(x, y) ? [x + 0.06, y + 0.5] : [x + 0.5, y + 0.06]);
  const slTip = (x, y) => (slAxis(x, y) ? [x + 0.46, y + 0.5] : [x + 0.5, y + 0.46]);
  R.streetLampHead = (x, y) => { const [gx, gy] = slTip(x, y); return P(gx, gy, SL_H - 4); };
  R.streetLampBase = slBase;
  R.drawStreetLamp = function (ctx, x, y, t, lit, rise) {
    const [gx, gy] = slBase(x, y), h = SL_H * (rise === undefined ? 1 : Math.max(0.15, rise));
    const b = P(gx, gy, 0), tp = P(gx, gy, h);
    ell(ctx, b[0], b[1], 3.6, 1.6, 0, 'rgba(0,0,0,.2)');
    ctx.fillStyle = '#9aa3a8'; ctx.fillRect(b[0] - 2.2, b[1] - 3, 4.4, 3); // ฐานคอนกรีต
    ctx.strokeStyle = '#6f797e'; ctx.lineWidth = 2.4; line(ctx, b, tp);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.7; line(ctx, [b[0] - 0.7, b[1]], [tp[0] - 0.7, tp[1]]);
    if (rise !== undefined && rise < 1) return;
    const [tx, ty] = slTip(x, y), a = P(tx, ty, SL_H - 2);
    ctx.strokeStyle = '#6f797e'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(tp[0], tp[1]); ctx.quadraticCurveTo(tp[0] + (a[0] - tp[0]) * 0.35, tp[1] - 7, a[0], a[1]); ctx.stroke();
    // โคม: ฝาครอบเทาเข้ม + หน้าโคมสีส้ม (กลางวันสีครีม)
    rrect(ctx, a[0] - 5, a[1] - 1.5, 10, 3.6, 1.8); ctx.fillStyle = '#4b555b'; ctx.fill();
    ell(ctx, a[0], a[1] + 2.6, 4, 1.5, 0, lit ? '#ffb347' : '#efe6d2');
  };


  // ---------------------------------------------------------
  //  กลางคืน
  // ---------------------------------------------------------
  // แสงเรือง (ทำครั้งเดียว): สีอุ่นสำหรับหน้าต่าง ขาวสำหรับไฟถนน ส้มสำหรับไฟไหม้ แดงสำหรับไฟเตือนบนยอดกังหัน
  const GLOW = {};
  function glow(key, rgb) {
    if (GLOW[key]) return GLOW[key];
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.35, `rgba(${rgb},.45)`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    return (GLOW[key] = cv);
  }
  const lerp = (a, b, k) => a + (b - a) * k;
  // สีที่คูณทั้งจอ: กลางวันขาว (ไม่เปลี่ยน) → ตอนเย็นส้ม → กลางคืนน้ำเงินเข้ม
  R.nightTint = function (k, p) {
    const DN = D.dayNight, dark = DN.dark;
    const night = [Math.round(255 * (1 - dark) * 0.78), Math.round(255 * (1 - dark) * 0.86), Math.round(255 * (1 - dark) * 1.25)];
    const dusk = p > 0.5 && k < 1 ? Math.sin(k * Math.PI) : 0; // ส้มเฉพาะช่วงพลบค่ำ
    let r = lerp(255, night[0], k), g = lerp(255, night[1], k), b = lerp(255, Math.min(255, night[2]), k);
    r = lerp(r, 255, dusk * 0.25); g = lerp(g, 200, dusk * 0.35); b = lerp(b, 160, dusk * 0.45);
    return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
  };
  // วาดความมืด + แสงไฟทั้งหมด (เรียกจาก main.js หลังวาดวัตถุ ก่อนลูกโป่งคำพูด)
  //   lamps = [[x, y], ...] ช่องถนนที่มีเสาไฟ
  R.drawNight = function (ctx, t, view, lamps) {
    const G = FC.G, S = G.S;
    const p = G.dayFrac(), k = G.darkness(p);
    if (k <= 0.003) return;
    const vis = (x, y, m) => x > view[0] - m && x < view[2] + m && y > view[1] - m && y < view[3] + m;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = R.nightTint(k, p);
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
    const lights = Math.max(0, (k - 0.25) / 0.75); // เปิดไฟตอนเริ่มมืด
    if (lights <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const warm = glow('warm', '255,196,110'), white = glow('white', '255,240,200'), fire = glow('fire', '255,120,40'), red = glow('red', '255,60,50'), blue = glow('blue', '150,210,255');
    const put = (img, x, y, r, a) => { if (a <= 0 || !vis(x, y, r)) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(img, x - r, y - r, r * 2, r * 2); };
    const on = G.powerOn(), grid = G.powerGrid();
    const lived = new Set(G.residents().map((c) => c.home));
    S.objects.forEach((o) => {
      if (o.type === 'house' || o.type === 'condo') {
        if (!lived.has(o.id) || o.abandoned) return;
        const lit = grid.on.has(o.id);
        // ยังไม่ถึงเลเวลไฟฟ้า = ตะเกียง/ไฟดวงเล็ก · มีไฟฟ้าแล้วแต่บ้านนี้ไฟไม่ถึง = มืดเกือบสนิท
        const a = lit ? 0.85 : on ? 0.12 : 0.4;
        if (o.type === 'condo') {
          const c = P(o.x + 1, o.y + 1, 60);
          put(warm, c[0], c[1], lit ? 70 : 40, a * lights);
          if (lit) for (let f = 0; f < 4; f++) { const w = P(o.x + 1.6, o.y + 1.95, 18 + f * 20); put(warm, w[0], w[1], 14, 0.55 * lights); }
          return;
        }
        const c = P(o.x + 0.5, o.y + 0.5, 22 + (o.lvl || 1) * 6);
        put(warm, c[0], c[1], lit ? 36 : 22, a * lights);
        if (lit) { const w = P(o.x + 0.55, o.y + 0.96, 14); put(warm, w[0], w[1], 12, 0.7 * lights); }
      } else if (o.type === 'hall' || o.type === 'market') {
        const c = P(o.x + 1, o.y + 1.9, 20);
        put(on && grid.made > 0 ? white : warm, c[0], c[1], 46, 0.55 * lights);
      } else if (D.power.out[o.type]) {
        if (o.type === 'turbine') {
          const h = P(o.x + 0.5, o.y + 0.5, HUB + 6);
          put(red, h[0], h[1], 10, (0.5 + 0.5 * Math.sin(t * 3 + o.id)) * lights);
        } else if (o.type === 'gasplant') {
          stacks().forEach(([x, z, sh]) => { const h = P(o.x + x, o.y + z, sh); put(red, h[0], h[1], 9, (0.6 + 0.4 * Math.sin(t * 2.4 + x * 5)) * lights); });
          const c = P(o.x + 0.66, o.y + 1.85, 16); put(white, c[0], c[1], 40, 0.6 * lights);
        } else if (o.type === 'hydro') {
          const c = P(o.x + 0.58, o.y + 1.82, 16); put(white, c[0], c[1], 34, 0.55 * lights);
          const w = P(o.x + 1.5, o.y + 1.6, 9); put(blue, w[0], w[1], 30, 0.35 * lights);
        } else if (o.type === 'solar') {
          const c = P(o.x + 1.7, o.y + 1.9, 14); put(blue, c[0], c[1], 14, 0.6 * lights);
        }
      } else if (o.type === 'office') {
        // (0.26) อาคารสำนักงาน: ไฟห้องทำงานบางชั้นยังเปิด + ไฟแดงบนเสาอากาศ
        if (o.b) return;
        const lit = grid.on.has(o.id) || !on;
        const nF = G.officeBig && G.officeBig(o) ? 11 : 7; // (0.27) ออฟฟิศต่อเติม
        for (let f = 0; f < nF; f++) {
          if ((f + o.id) % 3 === 1) continue;
          const w = P(o.x + 0.95, o.y + 1.5, 32 + f * 15); put(white, w[0], w[1], 18, (lit ? 0.42 : 0.08) * lights);
          const v = P(o.x + 1.66, o.y + 0.85, 32 + f * 15); put(white, v[0], v[1], 14, (lit ? 0.32 : 0.06) * lights);
        }
        const tip = P(o.x + 0.6, o.y + 0.58, nF > 7 ? 232 : 172); put(red, tip[0], tip[1], 9, (0.55 + 0.45 * Math.sin(t * 3 + o.id)) * lights);
        const c = P(o.x + 0.93, o.y + 1.75, 12); put(warm, c[0], c[1], 30, (lit ? 0.6 : 0.2) * lights);
      } else if (R.bigLights && R.bigLights[o.type]) {
        R.bigLights[o.type](o, t, (kind, x, y, r, a) => put({ warm, white, red, blue }[kind], x, y, r, a * lights)); // (0.27) draw-bigcity.js
      } else if (o.type === 'mill' || o.type === 'textile') {
        if (o.b) return;
        const c = P(o.x + 0.8, o.y + 1.6, 18);
        put(warm, c[0], c[1], 34, (grid.on.has(o.id) || !on ? 0.6 : 0.15) * lights);
      } else if (o.type === 'temple' && G.festivalToday && G.festivalToday()) {
        [[0.55, 1.92], [1.05, 1.92], [1.55, 1.92], [1.92, 1.4], [1.92, 0.75]].forEach(([x, y]) => { const q = P(o.x + x, o.y + y, 40); put(fire, q[0], q[1], 16, 0.7 * lights); });
      }
      if (o.fire) { const c = P(o.x + 0.5, o.y + 0.5, 30); put(fire, c[0], c[1], 70, 0.9 * lights + 0.3); }
    });
    // (0.26) ไฟหน้ารถ (รถดับเพลิง รถบรรทุกขนของ)
    (FC.T && FC.T.cars ? FC.T.cars() : []).forEach((car) => {
      const [dx, dy] = car.dir || [1, 0];
      const f = P(car.gx + dx * 0.42, car.gy + dy * 0.42, 9);
      put(white, f[0], f[1], 16, 0.75 * lights);
    });
    // (0.35) ไฟกิ่งสีส้มของการไฟฟ้า
    if (G.litLamps) {
      const sodium = glow('sodium', '255,150,45');
      G.litLamps().forEach(([x, y]) => {
        const h = R.streetLampHead(x, y);
        put(sodium, h[0], h[1], 26, 0.9 * lights);
        const g = P(x + 0.5, y + 0.5, 0);
        put(sodium, g[0], g[1], 50, 0.42 * lights);
      });
    }
    (lamps || []).forEach(([x, y]) => {
      const h = R.lampHead(x, y);
      put(white, h[0], h[1], 34, 0.75 * lights);
      const g = P(x + 0.5, y + 0.5, 0);
      put(warm, g[0], g[1], 30, 0.28 * lights);
    });
    ctx.restore();
  };

  // ---------------------------------------------------------
  //  ไอคอน (กรอบ 64×64)
  // ---------------------------------------------------------
  I.power = (c) => {
    fillPoly(c, [[36, 4], [14, 36], [30, 36], [24, 60], [50, 24], [34, 24], [42, 4]], '#ffc61a');
    c.strokeStyle = '#d18a00'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(36, 4); c.lineTo(14, 36); c.lineTo(30, 36); c.lineTo(24, 60); c.lineTo(50, 24); c.lineTo(34, 24); c.lineTo(42, 4); c.closePath(); c.stroke();
  };
  I.turbine = (c) => {
    circle(c, 32, 30, 27, '#dff1fb');
    fillPoly(c, [[29, 60], [35, 60], [33.6, 25], [30.4, 25]], '#ffffff');
    c.strokeStyle = '#8fa3ac'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(29, 60); c.lineTo(30.4, 25); c.moveTo(35, 60); c.lineTo(33.6, 25); c.stroke();
    const hx = 32, hy = 23;
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + (k * TAU) / 3 + 0.35;
      const pts = [[hx + Math.cos(a + 1.5) * 3.2, hy + Math.sin(a + 1.5) * 3.2], [hx + Math.cos(a + 0.12) * 14, hy + Math.sin(a + 0.12) * 14], [hx + Math.cos(a) * 24, hy + Math.sin(a) * 24], [hx + Math.cos(a - 1.5) * 2.2, hy + Math.sin(a - 1.5) * 2.2]];
      fillPoly(c, pts, '#ffffff');
      c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath(); c.stroke();
    }
    circle(c, hx, hy, 3.8, '#ffffff'); c.beginPath(); c.arc(hx, hy, 3.8, 0, TAU); c.stroke();
    rrect(c, 22, 57, 20, 5, 2); c.fillStyle = '#b9b2a6'; c.fill();
  };
  I.solar = (c) => {
    fillPoly(c, [[6, 44], [34, 26], [58, 34], [30, 54]], '#cfc8bb');
    fillPoly(c, [[10, 38], [34, 22], [54, 28], [30, 44]], '#2b5a92');
    c.strokeStyle = '#9cc0e6'; c.lineWidth = 1;
    [[18, 33, 38, 39], [26, 28, 46, 34]].forEach(([a, b, d, e]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); });
    fillPoly(c, [[27, 48], [33, 30], [37, 31], [31, 49]], 'rgba(255,255,255,.25)');
    rrect(c, 44, 40, 12, 12, 2); c.fillStyle = '#e6ebee'; c.fill();
    fillPoly(c, [[50, 42], [47, 47], [50, 47], [49, 51], [53, 45], [50, 45], [51, 42]], '#f2c230');
  };
  I.gasplant = (c) => {
    c.fillStyle = '#d9483b'; c.fillRect(40, 6, 7, 40); c.fillRect(50, 12, 6, 34);
    c.fillStyle = '#f4f2ee'; c.fillRect(40, 14, 7, 5); c.fillRect(40, 26, 7, 5); c.fillRect(50, 20, 6, 5); c.fillRect(50, 31, 6, 5);
    rrect(c, 6, 26, 36, 30, 3); c.fillStyle = '#eceae4'; c.fill();
    c.fillStyle = '#2f6fb0'; c.fillRect(6, 30, 36, 4);
    c.fillStyle = '#9fd3ec'; c.fillRect(12, 40, 8, 7); c.fillRect(26, 40, 8, 7);
    circle(c, 46, 4, 5, 'rgba(230,234,236,.9)'); circle(c, 54, 2, 4, 'rgba(230,234,236,.8)');
  };
  I.hydro = (c) => {
    fillPoly(c, [[4, 30], [40, 12], [60, 22], [24, 40]], '#cfc8bb');
    fillPoly(c, [[8, 29], [40, 14], [56, 22], [24, 37]], '#4fa9d6');
    fillPoly(c, [[36, 34], [52, 26], [58, 44], [42, 52]], '#bfe8fa');
    rrect(c, 8, 34, 26, 22, 2); c.fillStyle = '#f6f1e4'; c.fill();
    c.fillStyle = '#2f7fb5'; c.fillRect(6, 31, 30, 5);
    fillPoly(c, [[20, 40], [16, 47], [20, 47], [18, 54], [25, 45], [21, 45], [23, 40]], '#f2c230');
  };
})();
