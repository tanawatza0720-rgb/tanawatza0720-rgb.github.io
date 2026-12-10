// =============================================================
//  Farm City - เมืองใหญ่ (ใหม่ใน 0.27) เลเวล 12–20
//  ไอคอน: ห้าง สนามกีฬา สวนสนุก มหาวิทยาลัย สนามบิน หอคอยประจำเมือง
//  ไฟกลางคืนของอาคารใหม่ (draw-power.js เรียก R.bigLights) · เครื่องบินขึ้นลงที่สนามบิน (main.js เรียก FC.PLANES.items)
//  ภาพอาคารมาจากสตูดิโอ 3D (studio/models.js) วาดผ่านตาราง SVC ใน draw-city.js
// =============================================================
(function () {
  const D = FC.D, R = FC.R;
  const { P, fillPoly, circle, ell, rrect, line } = R;
  const TAU = Math.PI * 2;
  const I = R.ICONS;

  // ---------------------------------------------------------
  //  ไอคอน (กรอบ 64×64)
  // ---------------------------------------------------------
  const shadow = (c, w) => ell(c, 32, 58, w || 24, 4.5, 0, 'rgba(40,60,90,.22)');
  I.mall = (c) => {
    shadow(c);
    rrect(c, 7, 20, 50, 37, 3); c.fillStyle = '#f6efe2'; c.fill();
    c.strokeStyle = '#c9bfae'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#e2473a'; c.fillRect(5, 14, 54, 9);
    c.fillStyle = '#ffffff'; c.fillRect(14, 16, 36, 5);
    for (let r = 0; r < 2; r++) { c.fillStyle = r ? '#8fc4ea' : '#a8d6f3'; c.fillRect(10, 27 + r * 11, 13, 6); c.fillRect(41, 27 + r * 11, 13, 6); }
    c.fillStyle = '#6fa6d6'; c.fillRect(25, 26, 14, 31);
    c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(31.5, 26, 1, 31);
    c.fillStyle = '#e2473a'; c.fillRect(22, 44, 20, 3.5);
    [['#f2c230', 6], ['#3f7fc2', 52]].forEach(([col, x]) => { c.fillStyle = col; c.fillRect(x, 25, 4, 18); });
  };
  I.stadium = (c) => {
    shadow(c, 27);
    ell(c, 32, 42, 27, 14, 0, '#dfe3e6');
    ell(c, 32, 38, 27, 14, 0, '#f4f6f7');
    const seat = ['#e8463a', '#3f7fc2', '#f2c230', '#3e9a57'];
    for (let q = 0; q < 4; q++) {
      c.beginPath(); c.moveTo(32, 38); c.ellipse(32, 38, 24, 12, 0, (q * TAU) / 4, ((q + 1) * TAU) / 4); c.closePath();
      c.fillStyle = seat[q]; c.fill();
    }
    ell(c, 32, 39, 15, 7.4, 0, '#c8553d');
    ell(c, 32, 39, 11.5, 5.4, 0, '#5fb83c');
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1; line(c, [32, 34], [32, 44.4]);
    [[8, 30], [56, 30]].forEach(([x, y]) => {
      c.strokeStyle = '#9aa3ac'; c.lineWidth = 2; line(c, [x, y + 10], [x, 6]);
      rrect(c, x - 5, 3, 10, 5, 1.5); c.fillStyle = '#fff6c8'; c.fill(); c.strokeStyle = '#5a6470'; c.lineWidth = 1; c.stroke();
    });
  };
  I.amusement = (c) => {
    shadow(c);
    const cx = 27, cy = 26, r = 18;
    c.strokeStyle = '#c8ced3'; c.lineWidth = 3; line(c, [cx, cy], [cx - 11, 57]); line(c, [cx, cy], [cx + 11, 57]);
    c.strokeStyle = '#dfe4e8'; c.lineWidth = 1.2;
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; line(c, [cx, cy], [cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    c.strokeStyle = '#9aa3ac'; c.lineWidth = 2.4; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke();
    const col = ['#e8463a', '#f2c230', '#3f7fc2', '#3e9a57', '#ff8fb8'];
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2; rrect(c, cx + Math.cos(a) * r - 3, cy + Math.sin(a) * r - 1, 6, 6, 1.5); c.fillStyle = col[k % 5]; c.fill(); }
    circle(c, cx, cy, 3, '#9aa3ac');
    // ม้าหมุน
    c.fillStyle = '#f3d58a'; c.fillRect(39, 44, 20, 9);
    for (let k = 0; k < 6; k++) {
      c.beginPath(); c.moveTo(49, 30); c.lineTo(37 + k * 4, 41); c.lineTo(41 + k * 4, 41); c.closePath();
      c.fillStyle = k % 2 ? '#e8463a' : '#ffffff'; c.fill();
    }
    c.strokeStyle = '#d9b46a'; c.lineWidth = 1.2; [42, 49, 56].forEach((x) => line(c, [x, 41], [x, 45]));
    circle(c, 49, 29, 1.8, '#ffd54a');
  };
  I.university = (c) => {
    shadow(c, 26);
    c.fillStyle = '#f7efdc'; c.fillRect(6, 30, 52, 26);
    c.fillStyle = '#b9543a'; c.fillRect(4, 27, 56, 4);
    // โดม
    c.fillStyle = '#f7efdc'; c.fillRect(23, 17, 18, 11);
    c.beginPath(); c.arc(32, 18, 10, Math.PI, 0); c.closePath(); c.fillStyle = '#3f8a7a'; c.fill();
    ell(c, 28.5, 13, 2.4, 3.6, 0.5, 'rgba(255,255,255,.35)');
    c.strokeStyle = '#ffffff'; c.lineWidth = 1.4; line(c, [32, 8], [32, 3]); circle(c, 32, 3, 1.8, '#ffd54a');
    // หน้าจั่ว + เสา
    fillPoly(c, [[17, 33], [32, 24], [47, 33]], '#ffffff');
    c.strokeStyle = '#d9cfb9'; c.lineWidth = 1; c.beginPath(); c.moveTo(17, 33); c.lineTo(32, 24); c.lineTo(47, 33); c.closePath(); c.stroke();
    c.fillStyle = '#ffffff'; c.fillRect(17, 33, 30, 3);
    for (let k = 0; k < 5; k++) { c.fillStyle = '#ffffff'; c.fillRect(19 + k * 6, 36, 3, 16); c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(21 + k * 6, 36, 1, 16); }
    [[9, 36], [9, 45], [49, 36], [49, 45]].forEach(([x, y]) => { c.fillStyle = '#8fc4ea'; c.fillRect(x, y, 6, 6); });
    c.fillStyle = '#e2dccd'; c.fillRect(14, 52, 36, 4);
  };
  I.airport = (c) => {
    shadow(c, 26);
    // อาคารผู้โดยสารหลังคาโค้ง
    c.fillStyle = '#a8d6f3'; c.fillRect(4, 38, 38, 18);
    c.beginPath(); c.moveTo(2, 38); c.quadraticCurveTo(23, 22, 44, 38); c.closePath(); c.fillStyle = '#d4ecf8'; c.fill();
    c.strokeStyle = '#8ab8d6'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.8)'; [12, 20, 28, 36].forEach((x) => c.fillRect(x, 40, 1, 16));
    // หอบังคับการบิน
    c.fillStyle = '#eef1f3'; c.fillRect(48, 22, 6, 34);
    rrect(c, 43, 14, 16, 9, 2); c.fillStyle = '#9fd4f2'; c.fill(); c.strokeStyle = '#2f5fa8'; c.lineWidth = 1.6; c.stroke();
    c.fillStyle = '#2f5fa8'; c.fillRect(44, 11, 14, 3.5);
    circle(c, 51, 8, 1.8, '#ff4a3a');
    // เครื่องบิน
    c.save(); c.translate(26, 14); c.rotate(-0.35);
    ell(c, 0, 0, 15, 3.4, 0, '#ffffff'); c.strokeStyle = '#9aa3ac'; c.lineWidth = 0.8; c.stroke();
    fillPoly(c, [[-2, 0], [4, 0], [-5, 11], [-9, 11]], '#e9ecef');
    fillPoly(c, [[-2, 0], [4, 0], [-5, -11], [-9, -11]], '#dfe4e8');
    fillPoly(c, [[-12, 0], [-15, -7], [-11, -7], [-8, 0]], '#e8463a');
    c.fillStyle = '#e8463a'; c.fillRect(-10, -0.6, 20, 1.4);
    c.restore();
  };
  I.citytower = (c) => {
    shadow(c, 18);
    ell(c, 32, 54, 15, 5, 0, '#4f8fc6'); c.fillStyle = '#4f8fc6'; c.fillRect(17, 48, 30, 6); ell(c, 32, 48, 15, 5, 0, '#bfe6ff');
    c.fillStyle = '#efebe2'; c.beginPath(); c.moveTo(28, 48); c.lineTo(30, 18); c.lineTo(34, 18); c.lineTo(36, 48); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(33, 18, 2, 30);
    [38, 30].forEach((y) => { c.fillStyle = '#ffd54a'; c.fillRect(28.5, y, 7, 2); });
    ell(c, 32, 19, 11, 3.6, 0, '#e3e0d8');
    c.fillStyle = '#5fb0e0'; c.fillRect(21.5, 13, 21, 6);
    ell(c, 32, 13, 10.5, 3.2, 0, '#f6f3ec');
    c.strokeStyle = '#c8ced3'; c.lineWidth = 1.6; line(c, [32, 11], [32, 2]);
    circle(c, 32, 2.5, 1.8, '#ff4a3a');
  };

  // ---------------------------------------------------------
  //  ไฟกลางคืน (draw-power.js เรียกตอนมืด) put(ชนิดไฟ, x, y, รัศมี, ความสว่าง)
  // ---------------------------------------------------------
  const blink = (t, o, sp) => 0.55 + 0.45 * Math.sin(t * (sp || 3) + o.id);
  R.bigLights = {
    mall: (o, t, put) => {
      const s = P(o.x + 0.95, o.y + 1.36, 48); put('white', s[0], s[1], 34, 0.6);
      const d = P(o.x + 0.95, o.y + 1.5, 10); put('warm', d[0], d[1], 34, 0.65);
      const g = P(o.x + 1.76, o.y + 0.7, 26); put('white', g[0], g[1], 22, 0.35);
    },
    stadium: (o, t, put) => {
      [0.25, 0.75, 1.25, 1.75].forEach((k) => { const a = Math.PI * k, q = P(o.x + 1 + Math.cos(a) * 0.99, o.y + 1 + Math.sin(a) * 0.99, 60); put('white', q[0], q[1], 22, 0.75); });
      const f = P(o.x + 1, o.y + 1, 6); put('white', f[0], f[1], 44, 0.4);
    },
    amusement: (o, t, put) => {
      // ไฟรอบชิงช้าสวรรค์กะพริบไล่กัน
      for (let k = 0; k < 10; k++) {
        const th = (k / 10) * TAU, e = 0.66 * Math.cos(th) * Math.SQRT1_2;
        const q = P(o.x + 0.72 + e, o.y + 0.72 - e, 52 + 0.66 * Math.sin(th) * 58.8);
        put(k % 2 ? 'warm' : 'red', q[0], q[1], 9, 0.5 + 0.5 * Math.sin(t * 4 - k));
      }
      const m = P(o.x + 1.42, o.y + 1.3, 20); put('warm', m[0], m[1], 28, 0.7);
      const g = P(o.x + 0.6, o.y + 1.88, 28); put('white', g[0], g[1], 22, 0.55);
    },
    university: (o, t, put) => {
      const s = P(o.x + 1.0, o.y + 1.46, 40); put('warm', s[0], s[1], 34, 0.55);
      const d = P(o.x + 1.0, o.y + 0.6, 95); put('white', d[0], d[1], 22, 0.35);
    },
    airport: (o, t, put) => {
      const tw = P(o.x + 1.66, o.y + 1.02, 73); put('blue', tw[0], tw[1], 22, 0.7);
      const tip = P(o.x + 1.66, o.y + 1.02, 96); put('red', tip[0], tip[1], 9, blink(t, o));
      const g = P(o.x + 0.76, o.y + 1.5, 14); put('white', g[0], g[1], 40, 0.55);
      for (let k = 0; k < 6; k++) { const q = P(o.x + 0.2 + k * 0.32, o.y + 0.1, 3); put(k % 2 ? 'blue' : 'white', q[0], q[1], 6, 0.6 + 0.4 * Math.sin(t * 5 - k)); }
    },
    citytower: (o, t, put) => {
      const deck = P(o.x + 1.0, o.y + 0.92, 173); put('white', deck[0], deck[1], 34, 0.65);
      const tip = P(o.x + 1.0, o.y + 0.92, 237); put('red', tip[0], tip[1], 10, blink(t, o, 2.4));
      const b = P(o.x + 1.0, o.y + 1.42, 12); put('blue', b[0], b[1], 40, 0.5);
      [60, 95, 130].forEach((h, k) => { const q = P(o.x + 1.0, o.y + 1.06, h); put('warm', q[0], q[1], 12, 0.35 + 0.2 * Math.sin(t * 2 + k)); });
    },
  };

  // (0.32) ตำแหน่งไฟสำหรับโมเดลจาก Tripo (ใช้เมื่อโหลดภาพ 3D ได้) · วัดจากจุดยอดของโมเดลด้วย tools/probe (คู่มือหัวข้อ 9 "(0.32)")
  const LIGHTS3 = {
    mall: (o, t, put) => {
      const s = P(o.x + 0.48, o.y + 1.89, 12); put('white', s[0], s[1], 26, 0.55);
      const d = P(o.x + 0.7, o.y + 1.62, 10); put('warm', d[0], d[1], 34, 0.65);
      const g = P(o.x + 0.86, o.y + 0.78, 84); put('white', g[0], g[1], 22, 0.35);
    },
    stadium: (o, t, put) => {
      [[0.31, 0.29], [0.31, 1.49], [1.73, 0.25], [1.73, 1.5]].forEach(([x, y]) => { const q = P(o.x + x, o.y + y, 49); put('white', q[0], q[1], 22, 0.85); });
      const f = P(o.x + 1, o.y + 0.9, 6); put('white', f[0], f[1], 44, 0.4);
    },
    amusement: (o, t, put) => {
      // ไฟรอบชิงช้าสวรรค์ (วงล้อตั้งตามแนวแกน x ศูนย์กลาง x 0.635 ลึก 0.42 สูง 41 รัศมี 0.36)
      for (let k = 0; k < 10; k++) {
        const th = (k / 10) * TAU, q = P(o.x + 0.635 + 0.36 * Math.cos(th), o.y + 0.42, 41 + 0.36 * 58.8 * Math.sin(th));
        put(k % 2 ? 'warm' : 'red', q[0], q[1], 9, 0.5 + 0.5 * Math.sin(t * 4 - k));
      }
      const m = P(o.x + 1.35, o.y + 0.45, 24); put('warm', m[0], m[1], 28, 0.7);
      const g = P(o.x + 0.48, o.y + 1.89, 12); put('white', g[0], g[1], 22, 0.55);
    },
    airport: (o, t, put) => {
      const tw = P(o.x + 1.35, o.y + 0.87, 40); put('blue', tw[0], tw[1], 22, 0.7);
      const tip = P(o.x + 1.31, o.y + 0.865, 50); put('red', tip[0], tip[1], 9, blink(t, o));
      const g = P(o.x + 0.9, o.y + 1.62, 10); put('white', g[0], g[1], 40, 0.55);
      for (let k = 0; k < 6; k++) { const q = P(o.x + 0.2 + k * 0.32, o.y + 0.1, 5); put(k % 2 ? 'blue' : 'white', q[0], q[1], 6, 0.6 + 0.4 * Math.sin(t * 5 - k)); }
    },
    citytower: (o, t, put) => {
      const deck = P(o.x + 0.999, o.y + 0.971, 168); put('white', deck[0], deck[1], 34, 0.65);
      const tip = P(o.x + 0.999, o.y + 0.971, 236); put('red', tip[0], tip[1], 10, blink(t, o, 2.4));
      const b = P(o.x + 1.0, o.y + 1.42, 12); put('blue', b[0], b[1], 40, 0.5);
      [60, 95, 130].forEach((h, k) => { const q = P(o.x + 0.999, o.y + 1.2, h); put('warm', q[0], q[1], 12, 0.35 + 0.2 * Math.sin(t * 2 + k)); });
    },
  };
  Object.keys(LIGHTS3).forEach((k) => {
    const old = R.bigLights[k];
    R.bigLights[k] = (o, t, put) => (R.asset(k) ? LIGHTS3[k] : old)(o, t, put);
  });

  // ---------------------------------------------------------
  //  เครื่องบิน (0.27): สนามบินมีเที่ยวบินขึ้นและลงสลับกันทุก D.bigcity.planeEvery วินาที (นาฬิกาเมือง)
  //    ขาออก: วิ่งบนทางวิ่ง (ด้านหลังของสนามบิน ไปทาง +x) แล้วไต่ระดับบินออกไป
  //    ขาเข้า: บินลดระดับเข้ามาจากทาง −x แตะพื้นแล้ววิ่งช้าลงจนจอด
  //    เงาเครื่องบินอยู่บนพื้น · บินสูงแล้ววาดทับทุกอย่าง
  // ---------------------------------------------------------
  const PL = FC.PLANES = {};
  const RUN_Y = 0.31; // แนวกลางทางวิ่ง (ช่องจากมุมสนามบิน)
  const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
  // ตำแหน่งเครื่องบินตอนนี้ของสนามบิน o: { gx, gy, z(พิกเซล), k(สเกล) } หรือ null
  PL.at = function (o, clock) {
    const T = D.bigcity.planeEvery, half = T / 2;
    const ph = (((clock + o.id * 7.3) % T) + T) % T;
    const flip = ph >= half, u = (flip ? ph - half : ph) / 14; // แต่ละเที่ยวใช้เวลา 14 วินาที
    if (u >= 1) return null;
    const gy = o.y + RUN_Y;
    if (!flip) { // ขาออก
      if (u < 0.35) { const a = u / 0.35; return { gx: o.x + 0.15 + 1.6 * a * a, gy, z: 0, dep: true }; }
      const a = (u - 0.35) / 0.65;
      return { gx: o.x + 1.75 + 14 * a * a + 2 * a, gy, z: 300 * a * a + 40 * a, dep: true };
    }
    // ขาเข้า
    if (u < 0.62) { const a = u / 0.62; return { gx: o.x - 14 + 14.2 * a, gy, z: 260 * (1 - a) * (1 - a), dep: false }; }
    const a = ease((u - 0.62) / 0.38);
    return { gx: o.x + 0.2 + 1.3 * a, gy, z: 0, dep: false };
  };
  // วาดเครื่องบินแบบเงาฉายบนพื้น iso (ลำตัวตามแกน x หัวไป +x) แล้วยกขึ้นตามความสูง
  function drawPlane(ctx, p) {
    const base = P(p.gx, p.gy, 0);
    // เงา
    const sa = Math.max(0.05, 0.28 - p.z / 1400), sk = 1 + p.z / 900;
    ctx.save();
    ctx.translate(base[0] + p.z * 0.18, base[1] + p.z * 0.06);
    ctx.transform(48 / 100 * sk, 24 / 100 * sk, -48 / 100 * sk, 24 / 100 * sk, 0, 0);
    ctx.fillStyle = `rgba(30,50,70,${sa.toFixed(2)})`;
    planeShape(ctx, true);
    ctx.restore();
    // ตัวเครื่อง
    ctx.save();
    ctx.translate(base[0], base[1] - p.z - 7);
    ctx.transform(48 / 100, 24 / 100, -48 / 100, 24 / 100, 0, 0);
    planeShape(ctx, false);
    ctx.restore();
    // หางตั้ง (ระนาบแนวตั้ง)
    const tl = P(p.gx - 0.42, p.gy, 0), tl2 = P(p.gx - 0.3, p.gy, 0);
    const y0 = -p.z - 7;
    fillPoly(ctx, [[tl[0], tl[1] + y0], [tl2[0], tl2[1] + y0], [tl[0] - 1, tl[1] + y0 - 14], [tl[0] - 6, tl[1] + y0 - 14]], '#e8463a');
    // ไฟกะพริบปลายปีก
    if (Math.sin(Date.now() / 160) > 0.6) { const w = P(p.gx + 0.02, p.gy + 0.46, 0); circle(ctx, w[0], w[1] + y0, 1.6, '#ff4a3a'); }
  }
  // รูปเครื่องบินในพิกัด (x ตามลำตัว, y ตามปีก) หน่วย 1/100 ช่อง
  function planeShape(c, flat) {
    const fill = (pts, col) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); if (!flat) c.fillStyle = col; c.fill(); };
    fill([[-6, -4], [12, -4], [-6, -48], [-16, -48]], '#dfe4e8');
    fill([[-6, 4], [12, 4], [-6, 48], [-16, 48]], '#eef1f3');
    fill([[-44, -2], [-34, -2], [-42, -16], [-48, -16]], '#dfe4e8');
    fill([[-44, 2], [-34, 2], [-42, 16], [-48, 16]], '#eef1f3');
    c.beginPath(); c.ellipse(-4, 0, 46, 6.5, 0, 0, TAU); if (!flat) c.fillStyle = '#ffffff'; c.fill();
    if (flat) return;
    c.fillStyle = '#e8463a'; c.fillRect(-44, -1.4, 80, 2.8);
    c.fillStyle = '#2d3a48'; c.fillRect(32, -3.5, 5, 7);
    c.fillStyle = '#9aa3ac'; c.fillRect(-2, -22, 10, 5); c.fillRect(-2, 17, 10, 5);
  }
  // main.js: ใส่ลงคิววาด (บนพื้น/บินต่ำเรียงลึกตื้นตามช่อง · บินสูงแล้ววาดหลังสุด)
  PL.items = function () {
    const G = FC.G, S = G && G.S;
    if (!S) return [];
    const out = [];
    S.objects.forEach((o) => {
      if (o.type !== 'airport' || (o.b && o.b > S.town.clock)) return;
      const p = PL.at(o, S.town.clock);
      if (!p) return;
      out.push({ d: p.z > 30 ? 1e9 : (p.gx + p.gy) * 10 + 6, gx: p.gx, gy: p.gy, sea: (ctx) => drawPlane(ctx, p) });
    });
    return out;
  };
})();
