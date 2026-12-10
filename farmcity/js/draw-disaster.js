// =============================================================
//  Farm City - ภัยธรรมชาติ (ใหม่ใน 0.28)
//  ไอคอน: ภัย 5 แบบ · ซ่อม · ประกัน · อาคารรับมือภัย 4 แบบ
//  ภาพบนพื้น (ก่อนวาดอาคาร): น้ำท่วม · ดินแห้งแตกตอนภัยแล้ง          R.drawDisasterGround (main.js)
//  ภาพบนจอ (หลังวาดอาคาร ก่อนกลางคืน): ฝน พายุ ฟ้าผ่า ฝุ่น แดดแรง ตั๊กแตน  R.drawWeather (main.js)
//  ป้ายซ่อมบนของที่เสียหาย/ทรุดโทรม (หลังกลางคืน)                         R.drawDamageMarks (main.js)
//  ภาพอาคารมาจากสตูดิโอ 3D (studio/models.js) วาดผ่านตาราง SVC ใน draw-city.js
// =============================================================
(function () {
  const D = FC.D, R = FC.R;
  const { P, iso, fillPoly, circle, ell, rrect, line } = R;
  const TAU = Math.PI * 2;
  const I = R.ICONS;

  // ---------------------------------------------------------
  //  ไอคอน (กรอบ 64×64)
  // ---------------------------------------------------------
  const cloud = (c, x, y, s, col) => { [[0, 0, 11], [-10, 4, 8], [10, 4, 8], [4, -6, 8]].forEach(([dx, dy, r]) => circle(c, x + dx * s, y + dy * s, r * s, col)); c.fillStyle = col; c.fillRect(x - 17 * s, y + 2 * s, 34 * s, 10 * s); };
  I.dis_flood = (c) => {
    cloud(c, 32, 16, 1, '#8a9bb0');
    c.strokeStyle = '#4a9be0'; c.lineWidth = 2.4; c.lineCap = 'round';
    [[20, 30], [30, 32], [40, 30], [46, 34]].forEach(([x, y]) => line(c, [x, y], [x - 3, y + 7]));
    fillPoly(c, [[8, 44], [22, 38], [24, 30], [32, 24], [40, 30], [42, 38], [56, 44], [56, 58], [8, 58]], '#e4dccb');
    fillPoly(c, [[22, 38], [32, 28], [42, 38]], '#d8463a');
    c.fillStyle = '#3f8fd0';
    c.beginPath(); c.moveTo(4, 48);
    for (let x = 4; x <= 60; x += 4) c.quadraticCurveTo(x + 2, 44 + (x % 8 ? 0 : 3), x + 4, 48);
    c.lineTo(60, 60); c.lineTo(4, 60); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.6; line(c, [12, 53], [22, 53]); line(c, [36, 55], [48, 55]);
  };
  I.dis_storm = (c) => {
    cloud(c, 32, 22, 1.25, '#5f6b7d');
    fillPoly(c, [[34, 30], [26, 44], [32, 44], [27, 58], [42, 39], [35, 39], [40, 30]], '#ffd84a');
    c.strokeStyle = '#4a9be0'; c.lineWidth = 2.2; c.lineCap = 'round';
    [[14, 40], [20, 46], [48, 40], [52, 48]].forEach(([x, y]) => line(c, [x, y], [x - 4, y + 7]));
  };
  I.dis_drought = (c) => {
    circle(c, 44, 16, 9, '#ffb52e');
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; c.strokeStyle = '#ffb52e'; c.lineWidth = 2.4; line(c, [44 + Math.cos(a) * 12, 16 + Math.sin(a) * 12], [44 + Math.cos(a) * 16, 16 + Math.sin(a) * 16]); }
    fillPoly(c, [[4, 40], [60, 40], [60, 58], [4, 58]], '#c9925a');
    c.strokeStyle = '#7a5130'; c.lineWidth = 1.6;
    [[[10, 42], [16, 48], [12, 56]], [[24, 40], [28, 49], [36, 52], [34, 58]], [[44, 41], [48, 47], [56, 50]], [[16, 48], [24, 50]]].forEach((pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); });
    c.strokeStyle = '#8a7a3a'; c.lineWidth = 2; line(c, [18, 40], [16, 30]); line(c, [16, 30], [11, 27]); line(c, [16, 33], [21, 30]);
  };
  I.dis_locust = (c) => {
    const bug = (x, y, s, r) => {
      c.save(); c.translate(x, y); c.rotate(r); c.scale(s, s);
      ell(c, 0, 0, 10, 3.6, 0, '#6f8f2a');
      ell(c, -2, -4, 8, 3, -0.3, 'rgba(220,235,200,.85)');
      circle(c, 9, -1, 3, '#5a7a22'); circle(c, 10, -2, 1, '#222');
      c.strokeStyle = '#4a6a1a'; c.lineWidth = 1.4; line(c, [-2, 2], [-7, 8]); line(c, [-7, 8], [-2, 9]); line(c, [11, -3], [16, -9]);
      c.restore();
    };
    bug(30, 24, 1.4, -0.2); bug(14, 44, 0.9, 0.3); bug(48, 46, 0.8, -0.5); bug(46, 12, 0.6, 0.2);
    c.fillStyle = '#5fb83c'; c.fillRect(6, 56, 52, 4);
  };
  I.dis_smog = (c) => {
    c.fillStyle = '#b9ad98'; c.fillRect(6, 10, 52, 46);
    [[14, 22], [36, 18], [24, 36], [46, 34], [16, 48], [40, 50]].forEach(([x, y], k) => ell(c, x, y, 12, 6, 0, k % 2 ? 'rgba(140,128,110,.75)' : 'rgba(170,160,140,.8)'));
    fillPoly(c, [[20, 54], [26, 30], [30, 30], [34, 54]], 'rgba(90,85,80,.7)');
    rrect(c, 34, 38, 22, 14, 5); c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = '#7d8890'; c.lineWidth = 1.4; c.stroke();
    c.strokeStyle = '#9aa3ac'; c.lineWidth = 1; [42, 45, 48].forEach((y) => line(c, [37, y], [53, y]));
  };
  I.fix = (c) => {
    c.save(); c.translate(32, 32); c.rotate(-0.78);
    rrect(c, -4.5, -4, 9, 30, 3); c.fillStyle = '#7d8890'; c.fill();
    c.beginPath(); c.arc(0, -12, 12, 0, TAU); c.fillStyle = '#9aa3ac'; c.fill();
    c.fillStyle = '#000'; c.globalCompositeOperation = 'destination-out';
    c.fillRect(-4.5, -26, 9, 12);
    c.globalCompositeOperation = 'source-over';
    c.strokeStyle = '#5a646c'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, -12, 12, -1.2, 4.35); c.stroke();
    c.restore();
    c.save(); c.translate(32, 32); c.rotate(0.78);
    rrect(c, -3.5, -24, 7, 22, 2); c.fillStyle = '#e8b04a'; c.fill();
    rrect(c, -5, -2, 10, 26, 3); c.fillStyle = '#d8463a'; c.fill();
    c.restore();
  };
  I.shield = (c) => {
    c.beginPath(); c.moveTo(32, 6); c.lineTo(54, 14); c.quadraticCurveTo(54, 44, 32, 58); c.quadraticCurveTo(10, 44, 10, 14); c.closePath();
    c.fillStyle = '#3f7fc2'; c.fill(); c.strokeStyle = '#2a5a8e'; c.lineWidth = 2.5; c.stroke();
    c.beginPath(); c.moveTo(32, 12); c.lineTo(48, 18); c.quadraticCurveTo(48, 40, 32, 51); c.closePath(); c.fillStyle = 'rgba(255,255,255,.18)'; c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(22, 32); c.lineTo(29, 39); c.lineTo(43, 24); c.stroke();
  };
  I.pump = (c) => {
    ell(c, 32, 58, 22, 4.5, 0, 'rgba(40,60,90,.22)');
    c.fillStyle = '#f2f4f6'; c.fillRect(10, 26, 30, 30); c.strokeStyle = '#c9cfd4'; c.lineWidth = 1.5; c.strokeRect(10, 26, 30, 30);
    fillPoly(c, [[6, 28], [25, 12], [44, 28]], '#3f88c8');
    c.fillStyle = '#5f6870'; c.fillRect(18, 38, 12, 18);
    c.strokeStyle = '#2f6fa8'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(38, 40); c.lineTo(52, 40); c.quadraticCurveTo(56, 40, 56, 46); c.lineTo(56, 56); c.stroke();
    c.strokeStyle = '#d8463a'; c.lineWidth = 2.5; c.beginPath(); c.arc(47, 32, 5, 0, TAU); c.stroke();
    ell(c, 56, 58, 6, 2.5, 0, '#4a9be0');
  };
  I.weather = (c) => {
    ell(c, 32, 58, 20, 4.5, 0, 'rgba(40,60,90,.22)');
    c.fillStyle = '#f2f4f6'; c.fillRect(12, 38, 34, 18); c.fillStyle = '#2f5fa8'; c.fillRect(10, 35, 38, 4);
    c.strokeStyle = '#9aa3ac'; c.lineWidth = 2; line(c, [24, 35], [27, 16]); line(c, [34, 35], [31, 16]); line(c, [25, 26], [33, 26]);
    circle(c, 29, 12, 9, '#ffffff'); c.strokeStyle = '#c9cfd4'; c.lineWidth = 1.5; c.beginPath(); c.arc(29, 12, 9, 0, TAU); c.stroke();
    c.strokeStyle = '#7d8890'; c.lineWidth = 1.5; line(c, [52, 56], [52, 24]);
    [[0], [2.1], [4.2]].forEach(([a]) => circle(c, 52 + Math.cos(a) * 5, 24 + Math.sin(a) * 2, 2.2, '#d8463a'));
  };
  I.reservoir = (c) => {
    fillPoly(c, [[32, 12], [60, 28], [32, 44], [4, 28]], '#cfc9bd');
    fillPoly(c, [[32, 17], [53, 28], [32, 39], [11, 28]], '#2f86c4');
    ell(c, 30, 26, 8, 2.5, 0, 'rgba(255,255,255,.45)');
    fillPoly(c, [[4, 28], [32, 44], [32, 52], [4, 36]], '#a9a297');
    fillPoly(c, [[32, 44], [60, 28], [60, 36], [32, 52]], '#bdb6aa');
    c.fillStyle = '#5f86a8'; c.fillRect(14, 36, 6, 6); c.fillRect(24, 41, 6, 6);
    c.strokeStyle = '#4a9be0'; c.lineWidth = 2.5; line(c, [17, 42], [17, 56]); line(c, [27, 47], [27, 60]);
  };
  I.agrilab = (c) => {
    ell(c, 32, 58, 24, 4.5, 0, 'rgba(40,60,90,.22)');
    c.fillStyle = '#f6f8f9'; c.fillRect(6, 22, 26, 34); c.fillStyle = '#3f9a5a'; c.fillRect(4, 19, 30, 5); c.fillRect(6, 38, 26, 2.5);
    c.fillStyle = '#8fc4ea'; [[10, 28], [21, 28], [10, 44], [21, 44]].forEach(([x, y]) => c.fillRect(x, y, 7, 6));
    fillPoly(c, [[34, 38], [47, 28], [60, 38], [60, 56], [34, 56]], 'rgba(170,220,208,.9)');
    c.strokeStyle = '#ffffff'; c.lineWidth = 1.4; [40, 47, 54].forEach((x) => line(c, [x, 38], [x, 56])); line(c, [34, 38], [60, 38]); line(c, [47, 28], [47, 38]);
    [[40, 51], [47, 50], [54, 51]].forEach(([x, y]) => circle(c, x, y, 3.4, '#5fb83c'));
  };

  // ---------------------------------------------------------
  //  บนพื้น: น้ำท่วม (ช่องใน G.floodZone) · ภัยแล้ง (ดินในแปลงแห้งแตก)
  // ---------------------------------------------------------
  R.drawDisasterGround = function (ctx, t, view) {
    const G = FC.G;
    if (!G || !G.disNow) return;
    const a = G.disNow();
    if (!a) return;
    const vis = (x, y, m) => x > view[0] - m && x < view[2] + m && y > view[1] - m && y < view[3] + m;
    if (a.k === 'flood') {
      const z = G.floodZone(), S = G.S;
      const k = Math.min(1, ((S.town.time / D.DAY_LEN) || 0) * 6); // น้ำค่อย ๆ ขึ้นตอนเช้า
      ctx.save();
      z.forEach((key) => {
        const i = key.indexOf(','), x = +key.slice(0, i), y = +key.slice(i + 1);
        const c = iso(x + 0.5, y + 0.5);
        if (!vis(c[0], c[1], 60)) return;
        fillPoly(ctx, R.dia(x, y, 1, 1, -0.02), `rgba(58,130,200,${(0.55 * k).toFixed(3)})`);
        const ph = (t * 0.5 + R.hash(x, y)) % 1;
        if (ph < 0.6) {
          ctx.globalAlpha = (1 - ph / 0.6) * 0.5 * k;
          ell(ctx, c[0] + (R.hash(y, x) - 0.5) * 30, c[1] + (R.hash(x + 3, y) - 0.5) * 12, 4 + ph * 14, 2 + ph * 6, 0, 'rgba(230,245,255,.9)');
          ctx.globalAlpha = 1;
        }
      });
      ctx.restore();
    } else if (a.k === 'drought') {
      ctx.save();
      G.S.objects.forEach((o) => {
        if (o.type !== 'field' && o.type !== 'plot') return;
        const c = iso(o.x + 0.5, o.y + 0.5);
        if (!vis(c[0], c[1], 60)) return;
        fillPoly(ctx, R.dia(o.x, o.y, 1, 1, 0.06), 'rgba(196,150,90,.45)');
        ctx.strokeStyle = 'rgba(110,70,40,.55)'; ctx.lineWidth = 0.8;
        for (let k = 0; k < 3; k++) {
          const h1 = R.hash(o.id, k), h2 = R.hash(k, o.id);
          const p0 = P(o.x + 0.2 + h1 * 0.6, o.y + 0.2 + h2 * 0.3), p1 = P(o.x + 0.25 + h2 * 0.5, o.y + 0.5 + h1 * 0.3);
          line(ctx, p0, p1);
        }
      });
      ctx.restore();
    }
  };

  // ---------------------------------------------------------
  //  บนจอ: ฝน (น้ำท่วม/พายุ) ฟ้าผ่า ลม (พายุ) แดดแรง (ภัยแล้ง) ฝุ่น (PM2.5) · ตั๊กแตน (พิกัดโลก)
  // ---------------------------------------------------------
  function screen(ctx, fn) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    fn(ctx.canvas.width, ctx.canvas.height, ctx.canvas.width / Math.max(1, ctx.canvas.clientWidth || ctx.canvas.width));
    ctx.restore();
  }
  function rain(ctx, t, heavy) {
    screen(ctx, (W, H, s) => {
      ctx.fillStyle = heavy ? 'rgba(30,40,60,.34)' : 'rgba(50,70,100,.18)';
      ctx.fillRect(0, 0, W, H);
      const n = heavy ? 180 : 110, slant = heavy ? 0.45 : 0.18, len = (heavy ? 22 : 16) * s;
      ctx.strokeStyle = 'rgba(210,228,255,.55)'; ctx.lineWidth = 1.2 * s; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const sp = 0.7 + R.hash(i, 7) * 0.6;
        const x = ((R.hash(i, 1) * W + t * 120 * slant * s * sp) % (W + 100 * s)) - 50 * s;
        const y = ((R.hash(i, 2) * H + t * 620 * s * sp) % (H + 60 * s)) - 30 * s;
        ctx.moveTo(x, y); ctx.lineTo(x - len * slant, y + len);
      }
      ctx.stroke();
    });
  }
  function locusts(ctx, t, view) {
    const G = FC.G, S = G.S;
    const fields = S.objects.filter((o) => o.type === 'field' || o.type === 'plot');
    if (!fields.length) return;
    // ฝูงละ 40 ตัว วนเหนือแปลง (ย้ายแปลงทุก ~9 วินาที) · เมืองใหญ่มีหลายฝูง
    const flocks = Math.min(8, Math.max(2, Math.ceil(fields.length / 4)));
    for (let f = 0; f < flocks; f++) {
      const cyc = Math.floor(t / 9 + f * 0.37);
      const o = fields[Math.floor(R.hash(cyc, f) * fields.length) % fields.length];
      const c = iso(o.x + 0.5, o.y + 0.5);
      if (c[0] < view[0] - 120 || c[0] > view[2] + 120 || c[1] < view[1] - 160 || c[1] > view[3] + 120) continue;
      ell(ctx, c[0], c[1] + 2, 34, 12, 0, 'rgba(40,50,10,.12)');
      for (let i = 0; i < 40; i++) {
        const a = t * (1.3 + R.hash(i, f) * 1.4) + i * 2.4, r = 6 + R.hash(f, i) * 32;
        const x = c[0] + Math.cos(a) * r, y = c[1] - 14 + Math.sin(a * 1.3) * r * 0.45 - Math.abs(Math.sin(t * 3 + i)) * 12;
        ell(ctx, x, y, 3.2, 1.4, Math.cos(a) * 0.6, i % 3 ? '#4f6a1a' : '#6a5a1a');
        if ((Math.floor(t * 18) + i) % 2) ell(ctx, x - 0.6, y - 1.8, 3, 1, 0.3, 'rgba(235,245,215,.85)');
      }
    }
  }
  R.drawWeather = function (ctx, t, view) {
    const G = FC.G;
    if (!G || !G.disNow) return;
    const a = G.disNow();
    if (!a) return;
    if (a.k === 'flood') rain(ctx, t, false);
    else if (a.k === 'storm') {
      rain(ctx, t, true);
      // ฟ้าผ่าเป็นระยะ
      const ph = t % 7.3;
      if (ph < 0.22) screen(ctx, (W, H) => { ctx.fillStyle = `rgba(255,255,240,${(0.35 * (1 - ph / 0.22)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); });
      // ใบไม้ปลิว
      screen(ctx, (W, H, s) => {
        for (let i = 0; i < 14; i++) {
          const x = ((R.hash(i, 4) * W + t * 260 * s) % (W + 80 * s)) - 40 * s, y = (R.hash(i, 5) * H + Math.sin(t * 3 + i) * 20 * s);
          ell(ctx, x, y, 3.5 * s, 1.6 * s, t * 4 + i, i % 2 ? '#6aa63a' : '#b9a04a');
        }
      });
    } else if (a.k === 'drought') {
      screen(ctx, (W, H) => {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, 'rgba(255,190,90,.22)'); g.addColorStop(1, 'rgba(255,215,140,.10)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      });
    } else if (a.k === 'smog') {
      screen(ctx, (W, H) => {
        ctx.fillStyle = 'rgba(150,138,118,.34)'; ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 6; i++) {
          const x = ((R.hash(i, 9) * W + t * 14 * (i % 2 ? 1 : -1)) % (W + 400)) - 200, y = R.hash(9, i) * H;
          const g = ctx.createRadialGradient(x, y, 10, x, y, 260);
          g.addColorStop(0, 'rgba(170,158,138,.30)'); g.addColorStop(1, 'rgba(170,158,138,0)');
          ctx.fillStyle = g; ctx.fillRect(x - 260, y - 260, 520, 520);
        }
      });
    } else if (a.k === 'locust') locusts(ctx, t, view);
  };

  // ---------------------------------------------------------
  //  ป้ายซ่อม: ของที่เสียหายจากภัย (แดง) · อาคารรัฐที่ทรุดโทรม (ส้ม)
  // ---------------------------------------------------------
  function badge(ctx, x, y, col, t, k) {
    const bob = Math.sin(t * 3 + k) * 1.5;
    ctx.save();
    ctx.translate(x, y + bob);
    ell(ctx, 0, 14, 7, 2.2, 0, 'rgba(0,0,0,.18)');
    circle(ctx, 0, 0, 9, '#ffffff');
    circle(ctx, 0, 0, 7.4, col);
    ctx.rotate(-0.78);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1.2, -1, 2.4, 7);
    ctx.beginPath(); ctx.arc(0, -2.6, 3, 0, TAU); ctx.fill();
    ctx.fillStyle = col; ctx.fillRect(-0.9, -6, 1.8, 3.4);
    ctx.restore();
  }
  R.drawDamageMarks = function (ctx, t, view) {
    const G = FC.G;
    if (!G || !G.disOn || !G.disOn()) return;
    G.S.objects.forEach((o) => {
      const dmg = !!o.dmg, worn = !dmg && G.worn(o);
      if (!dmg && !worn) return;
      const n = G.size(o.type), c = iso(o.x + n / 2, o.y + n / 2);
      if (c[0] < view[0] - 80 || c[0] > view[2] + 80 || c[1] < view[1] - 160 || c[1] > view[3] + 80) return;
      const b = R.bounds(o);
      const y = b ? b[1] + 4 : c[1] - (n > 1 ? 80 : 50);
      badge(ctx, c[0], y, dmg ? '#e8453c' : '#e88a2a', t, o.id);
    });
  };

  // ---------------------------------------------------------
  //  ไฟกลางคืนของอาคารรับมือภัย (draw-power.js เรียก R.bigLights)
  // ---------------------------------------------------------
  R.bigLights = R.bigLights || {};
  R.bigLights.pump = (o, t, put) => { const c = P(o.x + 0.5, o.y + 0.8, 14); put('white', c[0], c[1], 22, 0.5); };
  R.bigLights.weather = (o, t, put) => {
    const w = P(o.x + 0.75, o.y + 0.45, 16); put('warm', w[0], w[1], 18, 0.5);
    const d = R.asset('weather') ? P(o.x + 0.48, o.y + 0.4, 80) : P(o.x + 0.36, o.y + 0.42, 76); // (0.31) ยอดเสาวัดลมของสถานีอุตุฯ จาก Tripo
    put('red', d[0], d[1], 8, 0.55 + 0.45 * Math.sin(t * 2.6 + o.id));
  };
  R.bigLights.reservoir = (o, t, put) => {
    const c = P(o.x + 1.56, o.y + 1.92, 14); put('white', c[0], c[1], 26, 0.55);
    for (let k = 0; k < 4; k++) { const q = P(o.x + 0.3 + k * 0.45, o.y + 1.56, 22); put('warm', q[0], q[1], 9, 0.5); }
  };
  R.bigLights.agrilab = (o, t, put) => {
    const c = P(o.x + 0.6, o.y + 1.0, 24); put('warm', c[0], c[1], 30, 0.55);
    const g = P(o.x + 1.5, o.y + 0.6, 14); put('white', g[0], g[1], 30, 0.45);
  };
})();
