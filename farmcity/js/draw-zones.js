// =============================================================
//  Farm City - งานวาดโซนใหม่ (0.15): คอกสัตว์ (สัตว์ขยับได้) ตึกแถว คอนโด · ไอคอนของใหม่
//  ภาพอาคารหลักมาจากสตูดิโอ 3D (assets/sprites) ส่วนตัวสัตว์วาด 2D ให้เดินไปมาได้
//  ถ้าโหลดภาพ 3D ไม่ได้ จะวาดแบบ 2D ง่าย ๆ แทน
// =============================================================
(function () {
  const D = FC.D, R = FC.R;
  const { P, iso, fillPoly, circle, ell, rrect, line, poly } = R;
  const TAU = Math.PI * 2;
  const I = R.ICONS;

  function text(ctx, s, x, y, font, col, maxW) {
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = col;
    R.ctext(ctx, s, x, y, maxW);
  }
  // ตัวหนังสือบนผนังด้านหน้าขวา (ด้าน +x) เอียงตามผนัง (คู่กับ R.wallText ที่เป็นด้าน +y)
  function wallTextX(ctx, gx, gy, h, s, size, col, maxW) {
    const p = P(gx, gy, h);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.transform(1, -0.5, 0, 1, 0, 0);
    text(ctx, s, 0, 0, `600 ${size}px Mitr, sans-serif`, col, maxW);
    ctx.restore();
  }
  R.wallTextX = wallTextX;
  // แถบความคืบหน้าตอนกำลังสร้าง
  function progress(ctx, c, left, label, w) {
    w = w || 52;
    rrect(ctx, c[0] - w / 2, c[1] - 5, w, 10, 5); ctx.fillStyle = 'rgba(60,40,20,.55)'; ctx.fill();
    rrect(ctx, c[0] - w / 2 + 2, c[1] - 3, (w - 4) * Math.max(0.05, Math.min(1, 1 - left)), 6, 3); ctx.fillStyle = '#ffd23f'; ctx.fill();
    if (label) text(ctx, label, c[0], c[1] - 14, '600 8px Mitr, sans-serif', '#5b3410', 90);
  }
  // ภาพมืดลง (ตึกแถวร้าง) ทำครั้งเดียวแล้วเก็บไว้
  const DARK = new Map();
  function darkOf(e, key) {
    if (DARK.has(key)) return DARK.get(key);
    const src = e.cv, w = src.naturalWidth || src.width, h = src.naturalHeight || src.height;
    if (!w || !h) return e;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    c.drawImage(src, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(70,60,50,0.5)';
    c.fillRect(0, 0, w, h);
    const out = { cv, x0: e.x0, y0: e.y0, w: e.w, h: e.h, mk: e.mk };
    DARK.set(key, out);
    return out;
  }

  // =========================================================
  //  คอกสัตว์ (1×1) + ตัวสัตว์เดินไปมา
  // =========================================================
  const PEN_COL = { chicken: ['#e6c98a', '#c9a06a', '#e2574c'], pig: ['#d6d0c4', '#b47a40', '#9aa6b2'], fish: ['#5fb8e8', '#c9ab7a', '#d9503f'], cow: ['#9ad763', '#f4f1ea', '#d8503f'] };
  function penArt(c, kind) {
    const col = PEN_COL[kind] || PEN_COL.chicken;
    fillPoly(c, [P(0.06, 0.06), P(0.94, 0.06), P(0.94, 0.94), P(0.06, 0.94)], col[0]);
    c.strokeStyle = col[1]; c.lineWidth = 2;
    poly(c, [P(0.06, 0.06, 10), P(0.94, 0.06, 10), P(0.94, 0.94, 10), P(0.06, 0.94, 10)]); c.stroke();
    R.walls(c, 0.12, 0.12, 0.45, 0.42, 0, 20, '#f2e2c4', '#dcc8a4');
    R.top(c, 0.1, 0.1, 0.47, 0.44, 20, col[2]);
  }
  // บริเวณที่สัตว์เดินได้ในคอก (พิกัดในช่อง 0..1) [x0, z0, x1, z1]
  const AREA = {
    chicken: [[0.16, 0.54, 0.8, 0.84], [0.6, 0.2, 0.84, 0.5]],
    pig: [[0.18, 0.54, 0.82, 0.84]],
    cow: [[0.52, 0.3, 0.84, 0.84], [0.18, 0.58, 0.5, 0.84]],
    fish: [[0.2, 0.38, 0.62, 0.8], [0.3, 0.2, 0.56, 0.4]],
  };
  const COUNT = { chicken: 4, pig: 2, cow: 2, fish: 3 };
  // ตำแหน่งสัตว์ตัวที่ i ตอนเวลา t (เดินช้า ๆ วนไปมาในบริเวณของมัน)
  function animalAt(o, kind, i, t) {
    const areas = AREA[kind], A = areas[i % areas.length];
    const h1 = R.hash(o.id, i * 7 + 1), h2 = R.hash(o.id, i * 7 + 2), h3 = R.hash(o.id, i * 7 + 3);
    const sp = kind === 'chicken' ? 0.55 : kind === 'fish' ? 0.35 : 0.16;
    const ph = t * sp + h3 * TAU;
    const u = 0.5 + 0.42 * Math.sin(ph + h1 * 4) * (0.6 + 0.4 * Math.sin(ph * 0.37 + h2 * 5));
    const v = 0.5 + 0.42 * Math.cos(ph * 0.83 + h2 * 4);
    const x = A[0] + (A[2] - A[0]) * u, z = A[1] + (A[3] - A[1]) * v;
    // ทิศที่หันบนจอ: ดูจากตำแหน่งถัดไปนิดหนึ่ง
    const ph2 = ph + 0.05;
    const u2 = 0.5 + 0.42 * Math.sin(ph2 + h1 * 4) * (0.6 + 0.4 * Math.sin(ph2 * 0.37 + h2 * 5));
    const v2 = 0.5 + 0.42 * Math.cos(ph2 * 0.83 + h2 * 4);
    const vx = (A[2] - A[0]) * (u2 - u), vz = (A[3] - A[1]) * (v2 - v), dsx = vx - vz;
    // (0.39) ทิศของภาพ 3D: 0 = +x, 1 = +z, 2 = −x, 3 = −z (ตามแกนที่เดินเร็วกว่า)
    const d = Math.abs(vx) >= Math.abs(vz) ? (vx >= 0 ? 0 : 2) : (vz >= 0 ? 1 : 3);
    return { x, z, dir: dsx >= 0 ? 1 : -1, d, seed: h1 };
  }
  function chicken(ctx, x, y, dir, t, seed) {
    const peck = Math.max(0, Math.sin(t * 3 + seed * 20)) > 0.85 ? 2 : 0;
    ell(ctx, x, y + 0.6, 3.6, 1.4, 0, 'rgba(40,30,10,.22)');
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
    fillPoly(ctx, [[-3.8, -3.6], [-5.6, -6.4], [-2.4, -4.6]], seed > 0.5 ? '#f2e6d0' : '#e9d3b0');
    ell(ctx, -0.4, -3.2, 3.6, 2.8, 0, seed > 0.7 ? '#d9a35a' : '#ffffff');
    ell(ctx, -1, -3.5, 2, 1.4, 0.2, seed > 0.7 ? '#c48a42' : '#ece6dc');
    const hx = 2.6, hy = -5.6 + peck;
    circle(ctx, hx, hy, 1.9, seed > 0.7 ? '#d9a35a' : '#ffffff');
    circle(ctx, hx - 0.2, hy - 1.9, 0.9, '#e8463c');
    fillPoly(ctx, [[hx + 1.6, hy - 0.3], [hx + 3.2, hy + 0.3], [hx + 1.6, hy + 0.9]], '#ffb21e');
    circle(ctx, hx + 0.6, hy - 0.3, 0.45, '#2a1d18');
    ctx.restore();
  }
  function pig(ctx, x, y, dir, t, seed) {
    const bob = Math.sin(t * 2 + seed * 9) * 0.3;
    ell(ctx, x, y + 0.8, 7, 2.4, 0, 'rgba(40,30,10,.25)');
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
    ctx.fillStyle = '#e48f9d';
    [-4, -1.5, 2, 4].forEach((lx) => { rrect(ctx, lx - 0.9, -2, 1.8, 2.6, 0.6); ctx.fill(); });
    ell(ctx, 0, -4.6 + bob, 6.4, 3.8, 0, '#f6aab6');
    ell(ctx, -0.8, -5.6 + bob, 4.2, 1.8, 0, 'rgba(255,255,255,.28)');
    circle(ctx, 5, -5.2 + bob, 3, '#f6aab6');
    ell(ctx, 7.4, -4.8 + bob, 1.3, 1.6, 0, '#e48f9d');
    circle(ctx, 7.6, -5.2 + bob, 0.32, '#9a4a56'); circle(ctx, 7.6, -4.4 + bob, 0.32, '#9a4a56');
    fillPoly(ctx, [[3.6, -7.4 + bob], [4.4, -9.6 + bob], [5.6, -7.6 + bob]], '#e48f9d');
    circle(ctx, 5.8, -6 + bob, 0.5, '#2a1d18');
    ctx.strokeStyle = '#e48f9d'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(-6.6, -5.6 + bob, 1, 0, Math.PI * 1.6); ctx.stroke();
    ctx.restore();
  }
  function cow(ctx, x, y, dir, t, seed) {
    const graze = Math.sin(t * 0.7 + seed * 11) > 0.2; // ก้มกินหญ้า
    ell(ctx, x, y + 1, 9, 2.8, 0, 'rgba(40,30,10,.25)');
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
    ctx.fillStyle = '#5a5552';
    [-5.5, -3, 3, 5.5].forEach((lx) => { rrect(ctx, lx - 1, -3.5, 2, 4.2, 0.7); ctx.fill(); });
    rrect(ctx, -7.5, -11, 15, 8.2, 3.6); ctx.fillStyle = '#fbfbf7'; ctx.fill();
    ctx.save(); rrect(ctx, -7.5, -11, 15, 8.2, 3.6); ctx.clip();
    circle(ctx, -3.6, -9.4, 2.6, '#3a3634'); circle(ctx, 2.6, -5.4, 2.2, '#3a3634'); circle(ctx, 5.6, -10.2, 1.6, '#3a3634');
    ctx.restore();
    ctx.strokeStyle = '#5a5552'; ctx.lineWidth = 0.9;
    line(ctx, [-7.4, -9], [-8.6, -4.5]);
    const hy = graze ? -4.4 : -9.4, hx = 8.4;
    ell(ctx, hx, hy, 2.6, 2.4, 0, '#fbfbf7');
    ell(ctx, hx + 1.6, hy + 1.6, 1.8, 1.3, 0, '#f2b8b0');
    ell(ctx, hx - 2.2, hy - 1.8, 1.4, 0.7, -0.5, '#3a3634');
    fillPoly(ctx, [[hx - 0.6, hy - 2.2], [hx - 0.2, hy - 4], [hx + 0.6, hy - 2.3]], '#e6dcc4');
    circle(ctx, hx + 0.6, hy - 0.6, 0.5, '#2a1d18');
    ctx.restore();
  }
  function fish(ctx, x, y, dir, t, seed, i) {
    // ปลาว่ายใต้น้ำ (จาง ๆ) บางทีกระโดดขึ้นมา
    const ph = (t * 0.4 + seed * 7 + i * 0.37) % 6;
    const col = ['#ff8a3c', '#ffb21e', '#e8564a'][i % 3];
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
    if (ph < 0.45) {
      const k = ph / 0.45, jy = -Math.sin(k * Math.PI) * 9;
      ctx.rotate((k - 0.5) * 1.6);
      ell(ctx, 0, jy, 3.2, 1.5, 0, col);
      fillPoly(ctx, [[-2.8, jy], [-5, jy - 1.6], [-5, jy + 1.6]], col);
      ctx.restore();
      if (k > 0.85 || k < 0.15) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(x, y, 3 + k * 2, 1.3 + k, 0, 0, TAU); ctx.stroke(); }
      return;
    }
    ctx.globalAlpha = 0.55;
    const wig = Math.sin(t * 6 + seed * 10) * 0.8;
    ell(ctx, 0, 0, 3.2, 1.3, 0, col);
    fillPoly(ctx, [[-2.8, 0], [-4.8, -1.4 + wig], [-4.8, 1.4 + wig]], col);
    ctx.globalAlpha = 1;
    ctx.restore();
    if (ph > 5.6) { ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.ellipse(x + 3, y, 2.4 + (ph - 5.6) * 6, 1 + (ph - 5.6) * 3, 0, 0, TAU); ctx.stroke(); }
  }
  const ANIMAL = { chicken, pig, cow, fish };
  // (0.39) ท่าของสัตว์ 3D: 0/1 ก้าวขาสลับ · 2 ก้มจิก/ก้มดม/ก้มกินหญ้า (ปลา 0/1 สะบัดหาง)
  function aniFrame(kind, t, seed) {
    if (kind === 'chicken') return Math.max(0, Math.sin(t * 3 + seed * 20)) > 0.85 ? 2 : Math.floor(t * 6 + seed * 7) % 2;
    if (kind === 'cow') return Math.sin(t * 0.7 + seed * 11) > 0.35 ? 2 : Math.floor(t * 2.4 + seed * 7) % 2;
    if (kind === 'pig') return Math.sin(t * 0.9 + seed * 13) > 0.6 ? 2 : Math.floor(t * 3.5 + seed * 7) % 2;
    return Math.floor(t * 5 + seed * 9) % 2;
  }
  const aniVar = (kind, a) => (kind === 'fish' ? a.i % 3 : kind === 'pig' ? 0 : a.seed > 0.6 ? 1 : 0);
  function blitAni(ctx, f, x, y) { ctx.drawImage(f.img, f.sx, f.sy, f.sw, f.sh, x + f.x0, y + f.y0, f.w, f.h); }
  function fish3d(ctx, x, y, a, t, f) {
    // ปลาว่ายใต้น้ำ (จาง ๆ) บางทีกระโดดขึ้นมา · เหมือนแบบ 2D แต่ใช้ภาพ 3D
    const ph = (t * 0.4 + a.seed * 7 + a.i * 0.37) % 6;
    if (ph < 0.45) {
      const k = ph / 0.45, jy = -Math.sin(k * Math.PI) * 9;
      ctx.save(); ctx.translate(x, y + jy); ctx.rotate((k - 0.5) * 1.6 * a.dir); blitAni(ctx, f, 0, 0); ctx.restore();
      if (k > 0.85 || k < 0.15) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(x, y, 3 + k * 2, 1.3 + k, 0, 0, TAU); ctx.stroke(); }
      return;
    }
    ctx.globalAlpha = 0.6; blitAni(ctx, f, x, y + 1.2); ctx.globalAlpha = 1;
    if (ph > 5.6) { ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.ellipse(x + 3, y, 2.4 + (ph - 5.6) * 6, 1 + (ph - 5.6) * 3, 0, 0, TAU); ctx.stroke(); }
  }
  R.drawAnimals = function (ctx, o, t) {
    const kind = o.kind;
    const fn = ANIMAL[kind];
    if (!fn || !o.owner) return; // คอกว่าง: ไม่มีสัตว์
    const list = [];
    for (let i = 0; i < COUNT[kind]; i++) list.push(Object.assign(animalAt(o, kind, i, t), { i }));
    list.sort((a, b) => a.x + a.z - (b.x + b.z));
    const AS = FC.ASSETS;
    list.forEach((a) => {
      const h = kind === 'fish' ? 3.2 : kind === 'pig' ? 2.4 : 1.6;
      const p = P(o.x + a.x, o.y + a.z, h);
      const f = AS && AS.animal ? AS.animal('ani|' + kind + '|' + aniVar(kind, a) + '|' + a.d + '|' + aniFrame(kind, t, a.seed)) : null;
      if (!f) { fn(ctx, p[0], p[1], a.dir, t, a.seed, a.i); return; } // ภาพ 3D ยังไม่มา: แบบ 2D เดิม
      if (kind === 'fish') fish3d(ctx, p[0], p[1], a, t, f);
      else blitAni(ctx, f, p[0], p[1]);
    });
  };
  R.draw.pen = function (ctx, o, t) {
    const kind = D.animals[o.kind] ? o.kind : 'chicken';
    const e = R.sprite('pen|' + kind, [-52, -50, 74, 56], (c) => penArt(c, kind));
    const a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
    R.drawAnimals(ctx, o, t);
    // คอกว่าง (คนเลี้ยงเลิกไปแล้ว รอคนใหม่): ป้ายเล็ก ๆ
    if (!o.owner) {
      const p = P(o.x + 0.5, o.y + 0.75, 22);
      rrect(ctx, p[0] - 14, p[1] - 6, 28, 12, 3); ctx.fillStyle = 'rgba(255,250,240,.92)'; ctx.fill();
      ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 1; ctx.stroke();
      text(ctx, o.fresh ? 'คอกใหม่' : 'คอกว่าง', p[0], p[1] + 0.5, '600 6.5px Mitr, sans-serif', '#8b5a2b', 26);
    } else if (o.idle) {
      const p = P(o.x + 0.5, o.y + 0.5, 30);
      text(ctx, 'z z', p[0] + 10, p[1] - 4 - Math.sin(t * 2) * 2, '600 8px Mitr, sans-serif', '#7f8fa3', 20);
    }
  };
  R.boundsFor.pen = (o) => { const [cx, cy] = iso(o.x + 0.5, o.y + 0.5); return [cx - 50, cy - 44, cx + 50, cy + 26]; };

  // =========================================================
  //  ตึกแถว: บ้าน (type 'house') ที่มี o.shop
  // =========================================================
  const SHOP_COL = [['#fbe5c4', '#e8463c'], ['#d6eee4', '#3a86d8'], ['#ffe2d0', '#3fa34d']];
  function shopArt(c, pal, lvl) {
    const [w, a] = SHOP_COL[pal % 3];
    const top = 26 + (lvl === 3 ? 38 : 19);
    R.softPoly(c, [P(0.08, 0.1), P(1.0, 0.18), P(1.0, 0.96), P(0.08, 0.9)], 0.28);
    R.walls(c, 0.1, 0.12, 0.9, 0.84, 0, top, w, R.shade ? R.shade(w, 0.9) : w);
    R.top(c, 0.1, 0.12, 0.9, 0.84, top, a);
    fillPoly(c, [P(0.12, 0.84, 18), P(0.88, 0.84, 18), P(0.88, 1.0, 13), P(0.12, 1.0, 13)], a);
    fillPoly(c, [P(0.14, 0.845, 25), P(0.86, 0.845, 25), P(0.86, 0.845, 19), P(0.14, 0.845, 19)], '#ffffff');
  }
  const shopKind = (o) => (FC.G && FC.G.shopKind ? FC.G.shopKind(o) : D.shops.kinds[0]);
  function drawShopHouse(ctx, o, t, base, opt) {
    const G = FC.G, lvl = o.lvl || 1, ab = !!o.abandoned;
    if (o.b && !o.open && !ab) return base(ctx, o, t, opt); // กำลังสร้างครั้งแรก: นั่งร้านแบบบ้าน
    const doorX = G.isPath(o.x + 1, o.y) && !G.isPath(o.x, o.y + 1);
    const k = shopKind(o), pal = k.pal || 0;
    // (0.41) ภาพแยกตามชนิดร้าน · (0.44) แต่ละชนิดมี 2 แบบตึก (k.f) เลือกจาก o.v · T ใช้คีย์เดิม
    const forms = k.f || ['T'], fm = forms[(o.v || 0) % forms.length];
    const key = 'shop|' + k.id + '|' + (fm === 'T' ? '' : fm + '|') + lvl + '|' + (doorX ? 1 : 0);
    let e = R.sprite(key, [-56, -100, 100, 62], (c) => shopArt(c, pal, lvl));
    if (ab) e = darkOf(e, key + (e.asset ? '' : '|2d')); // ภาพ 3D ยังไม่มา (โหลดตอนใช้) อย่าจำภาพมืดแบบ 2D แทน
    const a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
    if (ab) {
      const p = iso(o.x + 0.5, o.y + 0.5);
      ctx.save(); ctx.translate(p[0] + 14, p[1] - 8); ctx.rotate(0.15);
      rrect(ctx, -10, -6, 20, 11, 2); ctx.fillStyle = '#efe4cf'; ctx.fill();
      ctx.strokeStyle = '#8b6a45'; ctx.lineWidth = 1; ctx.stroke();
      text(ctx, 'ร้าง', 0, 0, '600 7px Mitr, sans-serif', '#8b5a2b', 17);
      ctx.restore();
      return;
    }
    // ชื่อร้านบนป้ายขาว (ด้านเดียวกับหน้าร้าน)
    const col = k.sc || ['#b8392f', '#2f66ad', '#2f7f3b'][pal % 3];
    if (doorX) wallTextX(ctx, o.x + 0.875, o.y + 0.5, 26.3, k.sign, 6.6, col, 34);
    else R.wallText(ctx, o.x + 0.5, o.y + 0.875, 26.3, k.sign, 6.6, col, 34);
    if (o.b && o.b > G.S.town.clock) {
      const left = (o.b - G.S.town.clock) / (D.town.upgradeDays * D.DAY_LEN);
      progress(ctx, P(o.x + 0.5, o.y + 0.5, lvl === 3 ? 96 : 78), left, 'กำลังต่อเติม', 40);
    }
  }
  const prevHouse = R.draw.house;
  R.draw.house = function (ctx, o, t, opt) {
    if (!o.shop) return prevHouse(ctx, o, t, opt);
    drawShopHouse(ctx, o, t, prevHouse, opt);
    const G = FC.G;
    if (!o.abandoned && !(o.b && !o.open) && G && G.houseSick) {
      const n = G.houseSick(o);
      if (n && !o.fire && R.sickBadge) R.sickBadge(ctx, o, t, n);
    }
    if (o.fire && R.drawFire) R.drawFire(ctx, o, t);
  };
  const prevHouseBounds = R.boundsFor.house;
  R.boundsFor.house = (o) => {
    if (!o.shop) return prevHouseBounds(o);
    const [cx, cy] = iso(o.x + 0.5, o.y + 0.5);
    return [cx - 46, cy - (o.lvl === 3 ? 104 : o.lvl === 2 ? 86 : 80), cx + 46, cy + 24];
  };

  // =========================================================
  //  คอนโด (2×2)
  // =========================================================
  function condoArt(c, pal) {
    const w = pal ? '#fbeee6' : '#f6f1e7', a = pal ? '#e0705a' : '#3f9fb5';
    R.softPoly(c, [P(0.2, 0.2), P(1.9, 0.3), P(1.9, 1.8), P(0.2, 1.7)], 0.3);
    R.walls(c, 0.22, 0.22, 1.7, 1.56, 0, 100, w, '#ddd5c8');
    R.top(c, 0.22, 0.22, 1.7, 1.56, 100, '#e4ded2');
    for (let f = 0; f < 5; f++) for (let k = 0; k < 3; k++) {
      const q = P(0.45 + k * 0.5, 1.56, 12 + f * 19);
      fillPoly(c, [[q[0] - 9, q[1] - 4], [q[0] + 9, q[1] + 5], [q[0] + 9, q[1] - 5], [q[0] - 9, q[1] - 14]], a);
    }
  }
  R.draw.condo = function (ctx, o, t) {
    const G = FC.G, clock = G.S.town.clock, pal = (o.v || 0) % 2;
    const e = R.sprite('condo|' + pal, [-104, -150, 160, 106], (c) => condoArt(c, pal));
    const a = iso(o.x, o.y);
    if (o.b && o.b > clock) {
      ctx.globalAlpha = 0.45;
      R.blit(ctx, e, a[0], a[1]);
      ctx.globalAlpha = 1;
      progress(ctx, P(o.x + 1, o.y + 1, 120), (o.b - clock) / (D.condo.buildDays * D.DAY_LEN), 'กำลังสร้างคอนโด');
      return;
    }
    R.blit(ctx, e, a[0], a[1]);
    // (0.38) แบบ 1 ขาวตัดฟ้า / แบบ 2 เบจอิฐส้ม (Tripo) · ไม่ติดป้ายชื่อ
  };
  R.boundsFor.condo = (o) => {
    const l = P(o.x, o.y + 2)[0], r = P(o.x + 2, o.y)[0];
    return [l + 10, P(o.x + 0.8, o.y + 0.75, 150)[1], r - 4, P(o.x + 2, o.y + 2)[1]];
  };

  // =========================================================
  //  อาคารสำนักงาน (0.26) 2×2: ภาพ 3D office|สี · ป้าย "ออฟฟิศ" ที่ขอบกันสาดหน้าตึก
  // =========================================================
  const OFFICE_COL = [{ glass: '#5a9fd6', acc: '#2f5fa8', sign: '#2f5fa8' }, { glass: '#4fb3a6', acc: '#d9822b', sign: '#b4621c' }];
  // (0.27) เลเวล 16 ขึ้นไป ต่อเติมเป็น 11 ชั้น (officebig|สี)
  function officeArt(c, pal, big) {
    const C = OFFICE_COL[pal % 2], nF = big ? 11 : 7, top = 24 + nF * 15;
    R.softPoly(c, [P(0.2, 0.2), P(1.9, 0.3), P(1.9, 1.8), P(0.2, 1.7)], 0.3);
    R.walls(c, 0.26, 0.26, 1.6, 1.44, 0, top, '#eef2f6', '#d9dee4');
    R.top(c, 0.26, 0.26, 1.6, 1.44, top, '#c4bfb5');
    for (let f = 0; f < nF; f++) {
      const h0 = 27 + f * 15, h1 = h0 + 9.5;
      fillPoly(c, [P(0.31, 1.44, h0), P(1.55, 1.44, h0), P(1.55, 1.44, h1), P(0.31, 1.44, h1)], C.glass);
      fillPoly(c, [P(1.6, 0.31, h0), P(1.6, 1.39, h0), P(1.6, 1.39, h1), P(1.6, 0.31, h1)], R.shade ? R.shade(C.glass, 0.85) : C.glass);
    }
    fillPoly(c, [P(0.5, 1.7, 17), P(1.36, 1.7, 17), P(1.36, 1.7, 23), P(0.5, 1.7, 23)], C.acc);
  }
  R.draw.office = function (ctx, o) {
    const G = FC.G, clock = G.S.town.clock, pal = (o.v || 0) % 2, big = G.officeBig && G.officeBig(o);
    const e = big ? R.sprite('officebig|' + pal, [-104, -238, 230, 106], (c) => officeArt(c, pal, true))
      : R.sprite('office|' + pal, [-104, -178, 170, 106], (c) => officeArt(c, pal));
    const a = iso(o.x, o.y);
    if (o.b && o.b > clock) {
      ctx.globalAlpha = 0.45;
      R.blit(ctx, e, a[0], a[1]);
      ctx.globalAlpha = 1;
      progress(ctx, P(o.x + 1, o.y + 1, 140), (o.b - clock) / (D.office.buildDays * D.DAY_LEN), 'กำลังสร้างอาคารสำนักงาน', 60);
      return;
    }
    R.blit(ctx, e, a[0], a[1]);
    // (0.38) โมเดล Tripo · ไม่ติดป้ายชื่อ
  };
  R.boundsFor.office = (o) => {
    const l = P(o.x, o.y + 2)[0], r = P(o.x + 2, o.y)[0];
    return [l + 8, P(o.x + 0.9, o.y + 1.0, FC.G.officeBig && FC.G.officeBig(o) ? 205 : 170)[1], r, P(o.x + 2, o.y + 2)[1]];
  };

  // =========================================================
  //  ไอคอน (กรอบ 64×64)
  // =========================================================
  // ของจากสัตว์
  I.egg = (c) => {
    ell(c, 32, 54, 20, 6, 0, 'rgba(120,90,40,.25)');
    rrect(c, 12, 40, 40, 14, 6); c.fillStyle = '#c98d52'; c.fill();
    c.strokeStyle = '#9c6533'; c.lineWidth = 2; c.stroke();
    [[22, 34, -0.2], [42, 34, 0.2], [32, 28, 0]].forEach(([x, y, r]) => {
      ell(c, x, y, 9, 12, r, '#fff6e6');
      c.strokeStyle = '#e8d6b5'; c.lineWidth = 1.5; c.stroke();
      ell(c, x - 3, y - 4, 2.5, 4, r - 0.4, 'rgba(255,255,255,.9)');
    });
  };
  I.pork = (c) => {
    ell(c, 33, 52, 22, 7, 0, 'rgba(120,60,50,.22)');
    c.beginPath(); c.moveTo(10, 36); c.quadraticCurveTo(12, 16, 34, 16); c.quadraticCurveTo(56, 16, 54, 34); c.quadraticCurveTo(52, 50, 32, 50); c.quadraticCurveTo(10, 50, 10, 36); c.closePath();
    c.fillStyle = '#ef8f8a'; c.fill(); c.strokeStyle = '#d2645f'; c.lineWidth = 2.5; c.stroke();
    c.beginPath(); c.moveTo(18, 34); c.quadraticCurveTo(22, 24, 34, 24); c.quadraticCurveTo(46, 24, 46, 32); c.quadraticCurveTo(44, 42, 32, 42); c.quadraticCurveTo(18, 42, 18, 34); c.closePath();
    c.fillStyle = '#fbd2c8'; c.fill();
    c.strokeStyle = '#f6b3a8'; c.lineWidth = 2; line(c, [24, 33], [40, 31]);
    ell(c, 24, 22, 5, 2.5, -0.3, 'rgba(255,255,255,.6)');
  };
  I.fish = (c) => {
    c.save(); c.translate(32, 34); c.rotate(-0.15);
    fillPoly(c, [[14, 0], [27, -11], [24, 0], [27, 11]], '#f08a3c');
    ell(c, -2, 0, 20, 11, 0, '#ff9f4a');
    c.strokeStyle = '#d9692a'; c.lineWidth = 2; c.stroke();
    fillPoly(c, [[-4, -10], [6, -16], [8, -9]], '#f08a3c');
    ell(c, -6, -4, 9, 3, -0.15, 'rgba(255,255,255,.45)');
    circle(c, -13, -2, 3, '#ffffff'); circle(c, -13.6, -2, 1.7, '#2a1d18');
    c.strokeStyle = '#d9692a'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(-6, 0, 7, -0.9, 0.9); c.stroke();
    c.restore();
  };
  I.milk = (c) => {
    ell(c, 32, 58, 15, 4, 0, 'rgba(60,90,120,.22)');
    rrect(c, 20, 22, 24, 36, 5); c.fillStyle = '#ffffff'; c.fill();
    c.strokeStyle = '#c9d6e2'; c.lineWidth = 2; c.stroke();
    fillPoly(c, [[22, 23], [26, 12], [38, 12], [42, 23]], '#f4f8fb');
    rrect(c, 25, 6, 14, 7, 2); c.fillStyle = '#3a86d8'; c.fill();
    rrect(c, 20, 32, 24, 16, 2); c.fillStyle = '#3a86d8'; c.fill();
    ell(c, 32, 40, 6, 4.5, 0, '#ffffff');
    circle(c, 30, 39, 1.4, '#2a2a2a'); circle(c, 34.5, 41, 1.2, '#2a2a2a');
    ell(c, 24, 28, 2, 5, 0, 'rgba(255,255,255,.95)');
  };
  // สัตว์
  I.chicken = (c) => {
    ell(c, 32, 56, 18, 4, 0, 'rgba(60,40,10,.22)');
    c.strokeStyle = '#ffb21e'; c.lineWidth = 3; c.lineCap = 'round'; line(c, [28, 46], [27, 55]); line(c, [36, 46], [37, 55]);
    fillPoly(c, [[12, 26], [8, 14], [20, 22]], '#e9d3b0');
    ell(c, 30, 36, 18, 14, 0, '#ffffff'); c.strokeStyle = '#e4dccf'; c.lineWidth = 2; c.stroke();
    ell(c, 27, 36, 9, 6, 0.3, '#efe8dc');
    circle(c, 44, 20, 9, '#ffffff'); c.stroke();
    circle(c, 42, 10, 4, '#e8463c'); circle(c, 47, 11, 3.2, '#e8463c');
    fillPoly(c, [[52, 19], [59, 22], [52, 25]], '#ffb21e');
    ell(c, 50, 28, 2, 3.5, 0, '#e8463c');
    circle(c, 46, 18, 1.8, '#2a1d18');
  };
  I.pig = (c) => {
    ell(c, 32, 56, 22, 4, 0, 'rgba(60,40,10,.22)');
    c.fillStyle = '#e48f9d';
    [16, 24, 38, 46].forEach((x) => { rrect(c, x - 3, 44, 6, 10, 2); c.fill(); });
    ell(c, 30, 36, 22, 15, 0, '#f6aab6');
    circle(c, 48, 30, 11, '#f6aab6');
    ell(c, 56, 32, 5, 6, 0, '#e48f9d');
    circle(c, 56.5, 30, 1.2, '#9a4a56'); circle(c, 56.5, 34, 1.2, '#9a4a56');
    fillPoly(c, [[40, 22], [42, 12], [48, 20]], '#e48f9d');
    circle(c, 49, 26, 1.8, '#2a1d18');
    c.strokeStyle = '#e48f9d'; c.lineWidth = 2.5; c.beginPath(); c.arc(8, 30, 3.5, 0, Math.PI * 1.6); c.stroke();
    ell(c, 24, 28, 8, 3, -0.2, 'rgba(255,255,255,.35)');
  };
  I.cow = (c) => {
    ell(c, 32, 58, 24, 4, 0, 'rgba(60,40,10,.22)');
    c.fillStyle = '#5a5552';
    [12, 20, 40, 48].forEach((x) => { rrect(c, x - 3, 42, 6, 14, 2); c.fill(); });
    rrect(c, 6, 22, 46, 26, 11); c.fillStyle = '#fbfbf7'; c.fill();
    c.save(); rrect(c, 6, 22, 46, 26, 11); c.clip();
    circle(c, 18, 26, 8, '#3a3634'); circle(c, 38, 42, 7, '#3a3634'); circle(c, 44, 24, 4, '#3a3634');
    c.restore();
    ell(c, 52, 24, 9, 9, 0, '#fbfbf7');
    ell(c, 56, 30, 6, 4.5, 0, '#f2b8b0');
    fillPoly(c, [[46, 15], [44, 7], [50, 13]], '#e6dcc4'); fillPoly(c, [[56, 15], [60, 7], [58, 15]], '#e6dcc4');
    circle(c, 53, 21, 1.8, '#2a1d18');
    c.strokeStyle = '#5a5552'; c.lineWidth = 2; line(c, [7, 28], [3, 42]);
  };
  // คอกแต่ละแบบ (ใช้ในป๊อปอัป)
  const penIcon = (bg, deco) => (c) => {
    const d = [[32, 22], [60, 36], [32, 50], [4, 36]];
    fillPoly(c, d.map(([x, y]) => [x, y + 5]), '#8a6a44');
    fillPoly(c, d, bg);
    c.strokeStyle = '#b07a45'; c.lineWidth = 2;
    poly(c, d.map(([x, y]) => [x, y - 6])); c.stroke();
    deco(c);
  };
  I.pen_chicken = penIcon('#e6c98a', (c) => {
    rrect(c, 12, 18, 20, 16, 2); c.fillStyle = '#f6dcae'; c.fill();
    fillPoly(c, [[9, 20], [22, 9], [35, 20]], '#e2574c');
    c.save(); c.translate(42, 26); c.scale(0.45, 0.45); c.translate(-32, -32); I.chicken(c); c.restore();
  });
  I.pen_pig = penIcon('#d6d0c4', (c) => {
    fillPoly(c, [[8, 22], [36, 8], [56, 18], [28, 32]], '#c4ccd4');
    c.save(); c.translate(34, 34); c.scale(0.5, 0.5); c.translate(-32, -32); I.pig(c); c.restore();
  });
  I.pen_fish = (c) => {
    const d = [[32, 20], [60, 34], [32, 48], [4, 34]];
    fillPoly(c, d.map(([x, y]) => [x, y + 5]), '#a98b5e');
    fillPoly(c, d, '#c9ab7a');
    fillPoly(c, [[32, 25], [51, 34], [32, 43], [13, 34]], '#4aa6dc');
    ell(c, 26, 32, 6, 2.5, 0, 'rgba(255,255,255,.5)');
    c.save(); c.translate(36, 34); c.scale(0.38, 0.38); c.translate(-32, -32); I.fish(c); c.restore();
    rrect(c, 44, 14, 12, 10, 1); c.fillStyle = '#a8703a'; c.fill();
    fillPoly(c, [[42, 15], [50, 8], [58, 15]], '#d9503f');
  };
  I.pen_cow = penIcon('#9ad763', (c) => {
    rrect(c, 8, 14, 22, 18, 2); c.fillStyle = '#d8503f'; c.fill();
    fillPoly(c, [[6, 16], [19, 6], [32, 16]], '#5b6670');
    c.save(); c.translate(40, 30); c.scale(0.5, 0.5); c.translate(-32, -32); I.cow(c); c.restore();
  });
  I.pen = I.pen_chicken;
  I.rancher = (c) => {
    circle(c, 32, 30, 11, '#f6d1b0');
    ell(c, 32, 21, 20, 6, 0, '#e8c46a'); ell(c, 32, 17, 10, 7, 0, '#f2d27e');
    rrect(c, 19, 41, 26, 18, 9); c.fillStyle = '#d9503f'; c.fill();
    fillPoly(c, [[44, 40], [56, 40], [54, 54], [46, 54]], '#9aa7b4');
    ell(c, 50, 40, 6, 2, 0, '#c7d0d9');
    circle(c, 28, 31, 1.6, '#3a2a20'); circle(c, 36, 31, 1.6, '#3a2a20');
  };
  // ตึกแถว คอนโด
  I.shophouse = (c) => {
    rrect(c, 14, 10, 36, 46, 2); c.fillStyle = '#fbe5c4'; c.fill();
    c.fillStyle = '#e8463c'; c.fillRect(12, 6, 40, 6);
    [[19, 16], [35, 16], [19, 26], [35, 26]].forEach(([x, y]) => { rrect(c, x, y, 10, 7, 1); c.fillStyle = '#6fb6e4'; c.fill(); });
    c.fillStyle = '#ffffff'; c.fillRect(16, 35, 32, 5);
    for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#fff4e6' : '#e8463c'; c.beginPath(); c.moveTo(14 + k * 9, 41); c.lineTo(23 + k * 9, 41); c.lineTo(23 + k * 9, 46); c.arc(18.5 + k * 9, 46, 4.5, 0, Math.PI); c.closePath(); c.fill(); }
    rrect(c, 18, 48, 28, 8, 1); c.fillStyle = '#f1dcb6'; c.fill();
    [[21, '#3a86d8'], [27, '#ffc531'], [33, '#3fa34d'], [39, '#e86fa8']].forEach(([x, col]) => { c.fillStyle = col; c.fillRect(x, 50, 4, 4); });
  };
  I.shop = I.shophouse;
  I.condo = (c) => {
    rrect(c, 14, 6, 36, 52, 2); c.fillStyle = '#f6f1e7'; c.fill();
    c.fillStyle = '#3f9fb5'; c.fillRect(12, 4, 40, 5); c.fillRect(12, 6, 4, 52); c.fillRect(48, 6, 4, 52);
    for (let f = 0; f < 5; f++) for (let k = 0; k < 3; k++) { rrect(c, 19 + k * 10, 12 + f * 9, 7, 6, 1); c.fillStyle = f % 2 ? '#bfe6ef' : '#6fb6e4'; c.fill(); }
    rrect(c, 26, 50, 12, 8, 1); c.fillStyle = '#5aa6d6'; c.fill();
  };
  // (0.26) อาคารสำนักงาน
  I.office = (c) => {
    ell(c, 32, 59, 22, 4.5, 0, 'rgba(40,60,90,.22)');
    rrect(c, 15, 9, 34, 50, 3); c.fillStyle = '#eef2f6'; c.fill();
    c.strokeStyle = '#2f5fa8'; c.lineWidth = 2.2; c.stroke();
    for (let r = 0; r < 6; r++) { c.fillStyle = r % 3 === 1 ? '#6fa6d6' : '#a8d6f3'; c.fillRect(18.5, 13 + r * 6.6, 27, 4.4); }
    c.fillStyle = 'rgba(255,255,255,.7)'; for (let k = 1; k < 4; k++) c.fillRect(18.5 + k * 6.75 - 0.5, 13, 1, 37);
    c.fillStyle = '#2f5fa8'; c.fillRect(13, 51, 38, 7);
    c.fillStyle = '#ffffff'; c.fillRect(20, 53, 24, 3);
    c.strokeStyle = '#8a949a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(25, 9); c.lineTo(25, 2.5); c.stroke();
    circle(c, 25, 2.6, 1.9, '#ff4a3a');
  };
  // ไอคอนโซนใหม่
  const zoneIcon = (col, col2, deco) => (c) => {
    const d = [[32, 14], [60, 30], [32, 46], [4, 30]];
    fillPoly(c, d.map(([x, y]) => [x, y + 6]), col2);
    fillPoly(c, d, col);
    c.setLineDash([5, 4]); c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; poly(c, d); c.stroke(); c.setLineDash([]);
    deco(c);
  };
  I.zone_live = zoneIcon('#e2b47a', '#b07a45', (c) => {
    c.save(); c.translate(31, 22); c.scale(0.55, 0.55); c.translate(-32, -32); I.chicken(c); c.restore();
    c.strokeStyle = '#8a5a2e'; c.lineWidth = 2;
    line(c, [12, 34], [26, 41]); line(c, [38, 41], [52, 34]);
  });
  I.zone_com = zoneIcon('#f08a82', '#c0473f', (c) => {
    c.save(); c.translate(32, 22); c.scale(0.5, 0.5); c.translate(-32, -32); I.shophouse(c); c.restore();
  });
})();
