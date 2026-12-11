// =============================================================
//  Farm City - งานวาดทั้งหมด (วาดด้วยโค้ด ไม่ต้องใช้ไฟล์รูป)
//  พิกัดโลก: iso(gx, gy) = มุมบนของช่อง (gx, gy)
// =============================================================
(function () {
  const D = FC.D, TW = D.TW, TH = D.TH;
  const R = (FC.R = {});
  const TAU = Math.PI * 2;

  const iso = (R.iso = (gx, gy) => [((gx - gy) * TW) / 2, ((gx + gy) * TH) / 2]);
  const P = (R.P = (gx, gy, h) => {
    const p = iso(gx, gy);
    return [p[0], p[1] - (h || 0)];
  });
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  function poly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }
  function fillPoly(ctx, pts, col) { poly(ctx, pts); ctx.fillStyle = col; ctx.fill(); }
  function line(ctx, a, b) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  function dia(x, y, w, h, ins) {
    ins = ins || 0;
    return [P(x + ins, y + ins), P(x + w - ins, y + ins), P(x + w - ins, y + h - ins), P(x + ins, y + h - ins)];
  }
  function circle(ctx, x, y, r, col) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); ctx.fillStyle = col; ctx.fill(); }
  function ell(ctx, x, y, rx, ry, rot, col) {
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU);
    ctx.fillStyle = col; ctx.fill();
  }
  function rrect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function hash(a, b) {
    let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function star(ctx, cx, cy, ro, ri, n) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? ri : ro;
      const a = -Math.PI / 2 + (i * Math.PI) / n;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
  }
  R.poly = poly; R.dia = dia; R.hash = hash; R.rrect = rrect; R.circle = circle; R.ell = ell; R.star = star;
  R.fillPoly = fillPoly; R.line = line; R.lerp = lerp; R.leaf = (...a) => leaf(...a);
  R.draw = {};      // ตัววาดวัตถุแต่ละชนิด (ไฟล์อื่นเพิ่มเข้ามาได้)
  R.boundsFor = {}; // กรอบแตะของวัตถุแต่ละชนิด

  // ---------------------------------------------------------
  //  สไปรต์: ของที่ไม่ขยับ วาดครั้งเดียวเก็บเป็นภาพ แล้วแปะซ้ำทุกเฟรม
  // ---------------------------------------------------------
  const SPR = new Map();
  R.SS = 2;
  // ภาพ 3D ที่เรนเดอร์ไว้ (ถ้ามี) จะถูกใช้ก่อนภาพวาด 2D
  // (0.37) R.snowy = กำลังวาดของที่อยู่บนเกาะหิมะ (main.js ตั้งให้ก่อนวาดแต่ละชิ้น) → ใช้ภาพแบบมีหิมะถ้ามี
  R.snowy = false;
  R.asset = (key) => (FC.ASSETS ? (R.snowy && FC.ASSETS.snow && FC.ASSETS.snow(key)) || FC.ASSETS.get(key) : null);
  R.sprite = function (key, box, fn) {
    const a = R.asset(key);
    if (a) return a;
    let e = SPR.get(key);
    if (!e) {
      const s = R.SS, w = box[2] - box[0], h = box[3] - box[1];
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.ceil(w * s));
      cv.height = Math.max(1, Math.ceil(h * s));
      const c = cv.getContext('2d');
      c.setTransform(s, 0, 0, s, -box[0] * s, -box[1] * s);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      fn(c);
      e = { cv, x0: box[0], y0: box[1], w, h };
      SPR.set(key, e);
    }
    return e;
  };
  // ---------------------------------------------------------
  //  จดว่าแต่ละวัตถุวาดภาพอะไรไว้ตรงไหน (ใช้ตอนแตะ ให้แตะโดนเฉพาะส่วนที่ทึบจริง)
  // ---------------------------------------------------------
  R.rec = null;
  const note = (e, ax, ay, s, sk) => { if (R.rec) R.rec.push({ e, ax, ay, s: s || 1, sk: sk || 0 }); };
  // หน้ากากของภาพวาด 2D: อ่านความทึบจากแคนวาสครั้งเดียวแล้วเก็บไว้
  const CELL = 4;
  function canvasMask(e) {
    if (e.mk !== undefined) return e.mk;
    e.mk = null;
    try {
      const cv = e.cv, sc = cv.width / e.w;
      if (!cv.getContext) return null;
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      const cols = Math.ceil(e.w / CELL), rows = Math.ceil(e.h / CELL), bits = new Uint8Array(cols * rows);
      const step = Math.max(1, Math.floor(sc * CELL / 3));
      for (let cy = 0; cy < rows; cy++)
        for (let cx = 0; cx < cols; cx++) {
          let n = 0, hit = 0;
          const x0 = Math.floor(cx * CELL * sc), y0 = Math.floor(cy * CELL * sc);
          const x1 = Math.min(cv.width, Math.floor((cx + 1) * CELL * sc)), y1 = Math.min(cv.height, Math.floor((cy + 1) * CELL * sc));
          for (let y = y0; y < y1; y += step)
            for (let x = x0; x < x1; x += step) { n++; if (d[(y * cv.width + x) * 4 + 3] > 128) hit++; }
          bits[cy * cols + cx] = n && hit / n >= 0.25 ? 1 : 0;
        }
      e.mk = { c: CELL, cols, rows, bits };
    } catch (err) { e.mk = null; } // อ่านไม่ได้ (เช่น เปิดจากไฟล์ในเครื่อง) → ใช้กรอบสี่เหลี่ยมแบบเดิม
    return e.mk;
  }
  // จุด (wx, wy) อยู่บนส่วนทึบของภาพที่จดไว้ไหม: true / false / null (ไม่รู้)
  R.solidAt = function (r, wx, wy) {
    const e = r.e;
    const ly = wy - r.ay, lx = wx - r.ax - r.sk * ly;
    const u = lx / r.s - e.x0, v = ly / r.s - e.y0;
    if (u < 0 || v < 0 || u >= e.w || v >= e.h) return false;
    const mk = e.mk !== undefined ? e.mk : canvasMask(e);
    if (!mk) return null;
    const cx = Math.floor(u / mk.c), cy = Math.floor(v / mk.c);
    // เผื่อนิ้วแตะคลาดนิดหน่อย: นับช่องรอบ ๆ ด้วย
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x >= 0 && y >= 0 && x < mk.cols && y < mk.rows && mk.bits[y * mk.cols + x]) return true;
      }
    return false;
  };

  R.blit = (ctx, e, ax, ay) => { note(e, ax, ay); ctx.drawImage(e.cv, ax + e.x0, ay + e.y0, e.w, e.h); };
  R.blitSway = function (ctx, e, ax, ay, sk) {
    if (!sk) { R.blit(ctx, e, ax, ay); return; }
    note(e, ax, ay, 1, sk);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.transform(1, 0, sk, 1, 0, 0);
    ctx.drawImage(e.cv, e.x0, e.y0, e.w, e.h);
    ctx.restore();
  };
  // เขียนข้อความกึ่งกลางเอง (Safari บน iPhone จัดกึ่งกลางภาษาไทยในแคนวาสเพี้ยน)
  //   maxW = ความกว้างสูงสุด ถ้ายาวเกินจะบีบให้พอดี ไม่ล้นกรอบ
  R.ctext = function (ctx, s, x, y, maxW, stroke) {
    const m = ctx.measureText(s).width;
    const w = maxW ? Math.min(m, maxW) : m;
    ctx.textAlign = 'left';
    const x0 = x - w / 2;
    if (stroke) { if (maxW) ctx.strokeText(s, x0, y, maxW); else ctx.strokeText(s, x0, y); }
    if (maxW) ctx.fillText(s, x0, y, maxW); else ctx.fillText(s, x0, y);
  };

  // แปะภาพแบบย่อ/ขยายรอบจุดยึด (+ เอียงตามลม)
  R.blitScaled = function (ctx, e, ax, ay, s, sk) {
    note(e, ax, ay, s, sk);
    ctx.save();
    ctx.translate(ax, ay);
    if (sk) ctx.transform(1, 0, sk, 1, 0, 0);
    ctx.drawImage(e.cv, e.x0 * s, e.y0 * s, e.w * s, e.h * s);
    ctx.restore();
  };
  R.spriteCount = () => SPR.size;

  // ---------------------------------------------------------
  //  แสงเงา (แสงมาจากซ้ายบน เงาตกไปทางขวาล่าง)
  // ---------------------------------------------------------
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.round(((n >> 16) & 255) * f), g = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
    return '#' + ((1 << 24) | (Math.min(255, r) << 16) | (Math.min(255, g) << 8) | Math.min(255, b)).toString(16).slice(1);
  }
  R.shade = shade;
  R.lg = function (c, x0, y0, x1, y1, stops) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([o, col]) => g.addColorStop(o, col));
    return g;
  };
  R.vgrad = function (c, pts, top, bottom) {
    let a = Infinity, b = -Infinity;
    pts.forEach((p) => { a = Math.min(a, p[1]); b = Math.max(b, p[1]); });
    return R.lg(c, 0, a, 0, b + 0.01, [[0, top], [1, bottom]]);
  };
  R.softEll = function (c, x, y, rx, ry, a) {
    c.save();
    c.translate(x, y);
    c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, 'rgba(25,55,10,' + a + ')');
    g.addColorStop(0.55, 'rgba(25,55,10,' + a * 0.65 + ')');
    g.addColorStop(1, 'rgba(25,55,10,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill();
    c.restore();
  };
  R.softPoly = function (c, pts, a) {
    let cx = 0, cy = 0;
    pts.forEach((p) => { cx += p[0]; cy += p[1]; });
    cx /= pts.length; cy /= pts.length;
    c.save();
    for (let k = 0; k < 6; k++) {
      const sc = 1.14 - k * 0.045;
      c.globalAlpha = a / 4;
      fillPoly(c, pts.map((p) => [cx + (p[0] - cx) * sc, cy + (p[1] - cy) * sc]), 'rgb(25,55,10)');
    }
    c.restore();
  };
  // ผนังสองด้านที่มองเห็น ไล่เฉดบนลงล่าง + เงาที่โคนผนัง
  R.walls = function (c, x0, y0, x1, y1, h0, h1, cl, cr, noAO) {
    const fl = [P(x0, y1, h0), P(x1, y1, h0), P(x1, y1, h1), P(x0, y1, h1)];
    const fr = [P(x1, y1, h0), P(x1, y0, h0), P(x1, y0, h1), P(x1, y1, h1)];
    c.fillStyle = R.vgrad(c, fl, shade(cl, 1.06), shade(cl, 0.9)); poly(c, fl); c.fill();
    c.fillStyle = R.vgrad(c, fr, shade(cr, 1.02), shade(cr, 0.8)); poly(c, fr); c.fill();
    if (!noAO) {
      const k = Math.min(10, (h1 - h0) * 0.4);
      [fl, fr].forEach((f) => {
        const strip = [f[0], f[1], [f[1][0], f[1][1] - k], [f[0][0], f[0][1] - k]];
        const top = Math.min(f[0][1], f[1][1]) - k, bot = Math.max(f[0][1], f[1][1]);
        c.fillStyle = R.lg(c, 0, top, 0, bot, [[0, 'rgba(40,20,5,0)'], [1, 'rgba(40,20,5,.3)']]);
        poly(c, strip); c.fill();
      });
    }
    c.strokeStyle = 'rgba(255,255,255,.28)';
    c.lineWidth = 1.2;
    line(c, P(x1, y1, h0 + 1), P(x1, y1, h1 - 1));
    return { fl, fr };
  };
  R.top = function (c, x0, y0, x1, y1, h, col) {
    const pts = [P(x0, y0, h), P(x1, y0, h), P(x1, y1, h), P(x0, y1, h)];
    c.fillStyle = R.vgrad(c, pts, shade(col, 1.06), shade(col, 0.95));
    poly(c, pts); c.fill();
  };

  // ---------------------------------------------------------
  //  แปลงปลูก (ดินยกร่อง)
  // ---------------------------------------------------------
  function soilArt(c, empty) {
    const pts = dia(0, 0, 1, 1, 0.05);
    fillPoly(c, pts.map((p) => [p[0], p[1] + 5]), '#5a3317');
    c.fillStyle = R.vgrad(c, pts, empty ? '#9c6339' : '#7f4d29', empty ? '#83502b' : '#6a3e1f');
    poly(c, pts); c.fill();
    for (const k of [0.2, 0.4, 0.6, 0.8]) {
      const a = P(0.13, k), b = P(0.87, k);
      c.strokeStyle = 'rgba(45,22,6,.35)'; c.lineWidth = 5.6; line(c, [a[0], a[1] + 1.6], [b[0], b[1] + 1.6]);
      c.strokeStyle = empty ? '#ab6f40' : '#915b34'; c.lineWidth = 5; line(c, a, b);
      c.strokeStyle = empty ? 'rgba(255,210,155,.35)' : 'rgba(255,210,155,.2)'; c.lineWidth = 1.6;
      line(c, [a[0], a[1] - 1.7], [b[0], b[1] - 1.7]);
    }
    for (let i = 0; i < 16; i++) {
      const p = P(0.1 + hash(i, 5) * 0.8, 0.1 + hash(5, i) * 0.8);
      circle(c, p[0], p[1], 0.8 + hash(i, 9) * 0.7, 'rgba(55,28,8,.35)');
    }
    c.strokeStyle = 'rgba(255,225,170,.3)'; c.lineWidth = 1.2;
    line(c, pts[3], pts[0]); line(c, pts[0], pts[1]);
  }
  R.drawFieldSoil = function (ctx, f, info, hl) {
    const st = info.state === 'empty' ? 'e' : 'p';
    const e = R.sprite('soil|' + st, [-52, -4, 52, 56], (c) => soilArt(c, st === 'e'));
    const a = iso(f.x, f.y);
    R.blit(ctx, e, a[0], a[1]);
    if (hl) {
      poly(ctx, dia(f.x, f.y, 1, 1, 0.05));
      ctx.strokeStyle = 'rgba(255,255,255,.95)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  };

  // ---------------- ต้นพืชแต่ละชนิด ----------------
  function sprout(ctx, x, y, s) {
    s = 0.55 + 0.45 * Math.max(0, Math.min(1, s));
    ctx.strokeStyle = '#4a9a2a'; ctx.lineWidth = 1.5;
    line(ctx, [x, y], [x, y - 4.5 * s]);
    ell(ctx, x - 2.6 * s, y - 5 * s, 2.8 * s, 1.5 * s, -0.5, '#7fd04a');
    ell(ctx, x + 2.6 * s, y - 5 * s, 2.8 * s, 1.5 * s, 0.5, '#7fd04a');
  }

  function leaf(ctx, sx, sy, dx, dy, col) {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + dx * 0.5, sy + dy * 0.5 - 4, sx + dx, sy + dy);
    ctx.quadraticCurveTo(sx + dx * 0.5, sy + dy * 0.5 + 1.5, sx, sy);
    ctx.fillStyle = col;
    ctx.fill();
  }

  const PLANTS = {
    wheat(ctx, x, y, g, ready, t, sd) {
      const h = 10 + 18 * g;
      const sw = Math.sin(t * 2.2 + sd * TAU) * (ready ? 1.8 : 0.7);
      ctx.lineCap = 'round';
      ctx.strokeStyle = ready ? '#b98a2a' : '#4d9a2b'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 3, y - 3, x - 5.5, y - 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 3, y - 3, x + 5.5, y - 5); ctx.stroke();
      for (let i = -1; i <= 1; i++) {
        const bx = x + i * 2.8, tx = bx + sw + i * 1.5, ty = y - h + Math.abs(i) * 2.5;
        ctx.strokeStyle = ready ? '#e0a82a' : '#5aa832';
        ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.moveTo(bx, y); ctx.quadraticCurveTo(bx, (y + ty) / 2, tx, ty); ctx.stroke();
        if (g > 0.4) {
          const hs = Math.min(1, (g - 0.4) / 0.4);
          ell(ctx, tx, ty - 3.5 * hs, 2.4 * hs + 0.6, 5.2 * hs + 0.8, sw * 0.08 + i * 0.15, ready ? '#ffd43b' : '#9bd35a');
          if (ready) ell(ctx, tx - 0.8, ty - 5, 0.9, 2.6, i * 0.15, 'rgba(255,248,190,.8)');
          if (ready) {
            ctx.strokeStyle = '#e2ae38'; ctx.lineWidth = 0.9;
            line(ctx, [tx, ty - 7.5], [tx + i * 1.6 + sw * 0.3, ty - 11.5]);
          }
        }
      }
    },
    corn(ctx, x, y, g, ready, t, sd) {
      const h = 12 + 26 * g;
      const s = 0.6 + 0.4 * g;
      const sw = Math.sin(t * 1.7 + sd * TAU) * (ready ? 1.6 : 0.6);
      ctx.strokeStyle = '#4b9a2a'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x, y - h * 0.5, x + sw, y - h); ctx.stroke();
      leaf(ctx, x + sw * 0.2, y - h * 0.25, -10 * s, 3, '#5db53a');
      leaf(ctx, x + sw * 0.45, y - h * 0.5, 10 * s, 2, '#6cc246');
      leaf(ctx, x + sw * 0.7, y - h * 0.72, -8 * s, 1, '#6cc246');
      if (g > 0.6) {
        ctx.strokeStyle = '#d9b860'; ctx.lineWidth = 1.2;
        for (let i = -1; i <= 1; i++) line(ctx, [x + sw, y - h], [x + sw + i * 2.5, y - h - 4]);
      }
      if (ready) {
        const cx = x + 3.2 + sw * 0.5, cy = y - h * 0.48;
        ell(ctx, cx, cy, 3, 6.5, 0.28, '#ffd23f');
        ctx.fillStyle = '#efb51c';
        for (let k = -2; k <= 2; k++) circle(ctx, cx + k * 0.35, cy + k * 2.2, 0.8, '#efb51c');
        leaf(ctx, cx - 2, cy + 5, -1, -11, '#7cc94a');
      }
    },
    carrot(ctx, x, y, g, ready, t, sd) {
      const h = 7 + 11 * g;
      const sw = Math.sin(t * 2 + sd * TAU) * (ready ? 1.4 : 0.6);
      if (ready) {
        ctx.beginPath();
        ctx.moveTo(x - 3.8, y - 2); ctx.quadraticCurveTo(x, y - 5.5, x + 3.8, y - 2);
        ctx.lineTo(x, y + 3.5); ctx.closePath();
        ctx.fillStyle = '#f68a1f'; ctx.fill();
        ctx.strokeStyle = '#d66c0e'; ctx.lineWidth = 0.8; ctx.stroke();
      }
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        const tx = x + i * 4 + sw, ty = y - h + Math.abs(i) * 3;
        ctx.strokeStyle = '#3d962b'; ctx.lineWidth = 1.3;
        line(ctx, [x, y - 2.5], [tx, ty]);
        ell(ctx, (x + tx) / 2 + i, (y - 2.5 + ty) / 2, 1.9, 2.6, i * 0.4, '#4fb033');
        ell(ctx, tx, ty, 2.5, 3.3, i * 0.4, '#5cc23a');
      }
    },
    soybean(ctx, x, y, g, ready, t, sd) {
      const r = 3 + 4.5 * g;
      const sw = Math.sin(t * 1.8 + sd * TAU) * (ready ? 1.2 : 0.5);
      ell(ctx, x, y, r + 1, r * 0.45, 0, 'rgba(60,30,10,.18)');
      circle(ctx, x - r * 0.55 + sw * 0.3, y - r * 0.9, r * 0.8, '#4e9f2f');
      circle(ctx, x + r * 0.55 + sw * 0.3, y - r * 0.9, r * 0.8, '#479529');
      circle(ctx, x + sw, y - r * 1.5, r * 0.85, '#62b83c');
      circle(ctx, x + sw - r * 0.3, y - r * 1.8, r * 0.35, '#86d35c');
      if (ready) {
        for (let k = 0; k < 3; k++) {
          const px = x + (k - 1) * r * 0.65 + sw, py = y - r * (0.75 + 0.45 * (k % 2));
          ell(ctx, px, py, 1.7, 3.4, 0.45 * (k - 1), '#eed784');
          ctx.strokeStyle = '#b99f45'; ctx.lineWidth = 0.7; ctx.stroke();
        }
      }
    },
    sugarcane(ctx, x, y, g, ready, t, sd) {
      const h = 14 + 32 * g;
      const sw = Math.sin(t * 1.5 + sd * TAU) * (ready ? 2 : 0.8);
      const stalk = ready ? '#c9b84a' : '#6db33b';
      const band = ready ? '#8b7d28' : '#4a8a2a';
      ctx.lineCap = 'round';
      for (const o of [-2.3, 2.3]) {
        const hh = h * (o < 0 ? 1 : 0.86), bx = x + o, tx = bx + sw;
        ctx.strokeStyle = stalk; ctx.lineWidth = 2.7;
        line(ctx, [bx, y], [tx, y - hh]);
        ctx.strokeStyle = band; ctx.lineWidth = 1;
        for (let k = 6; k < hh - 4; k += 6) {
          const px = bx + (tx - bx) * (k / hh);
          line(ctx, [px - 1.5, y - k], [px + 1.5, y - k]);
        }
        ctx.strokeStyle = '#3f9a2a'; ctx.lineWidth = 1.6;
        const top = [tx, y - hh];
        ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.quadraticCurveTo(top[0] - 5, top[1] - 4, top[0] - 9, top[1] + 5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.quadraticCurveTo(top[0] + 5, top[1] - 4, top[0] + 9, top[1] + 4); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.quadraticCurveTo(top[0] + 1, top[1] - 5, top[0] + 3, top[1] - 8); ctx.stroke();
      }
    },
    // ฝ้าย (0.13): พุ่มใบเขียว ปลายกิ่งมีสมอฝ้ายเขียว พอสุกแตกเป็นปุยขาวฟู ใบเริ่มเหลือง
    cotton(ctx, x, y, g, ready, t, sd) {
      const h = 9 + 17 * g;
      const sw = Math.sin(t * 1.6 + sd * TAU) * (ready ? 1.2 : 0.6);
      const br = [[-1, 0.42], [1, 0.58], [-1, 0.76], [1, 0.9]];
      ctx.lineCap = 'round';
      ctx.strokeStyle = ready ? '#8a6a3a' : '#5a8f2c'; ctx.lineWidth = 1.7;
      line(ctx, [x, y], [x + sw, y - h]);
      ctx.lineWidth = 1.1;
      br.forEach(([d, k]) => { const bx = x + sw * k, by = y - h * k; line(ctx, [bx, by], [bx + d * 5.5 * (0.6 + 0.4 * g), by - 3]); });
      br.forEach(([d, k], i) => {
        const col = ready ? (i % 2 ? '#a7b85a' : '#c2c062') : i % 2 ? '#4fa332' : '#5cb83c';
        ell(ctx, x + sw * k + d * 3.2, y - h * k + 0.5, 3.4 * (0.5 + 0.5 * g), 2.1, d * 0.5, col);
      });
      ell(ctx, x + sw, y - h - 0.5, 3.4 * (0.5 + 0.5 * g), 2.4, 0, ready ? '#b3bd5e' : '#62bd40');
      if (g <= 0.45) return;
      const k = Math.min(1, (g - 0.45) / 0.4);
      const bolls = br.map(([d, kk]) => [x + sw * kk + d * 5.5 * (0.6 + 0.4 * g), y - h * kk - 3.5]).concat([[x + sw, y - h - 3.5]]);
      bolls.forEach(([bx, by]) => {
        if (ready) {
          ctx.fillStyle = '#7a5530';
          ctx.beginPath(); ctx.moveTo(bx - 2.6, by + 1.6); ctx.lineTo(bx, by + 3.4); ctx.lineTo(bx + 2.6, by + 1.6); ctx.closePath(); ctx.fill();
          circle(ctx, bx - 1.5, by + 0.4, 2.1, '#efebe2');
          circle(ctx, bx + 1.5, by + 0.4, 2.1, '#f3efe7');
          circle(ctx, bx, by - 0.8, 2.7, '#ffffff');
          circle(ctx, bx - 0.7, by - 1.6, 0.9, 'rgba(255,255,255,.95)');
        } else {
          ell(ctx, bx, by + 0.5, 1.5 * k + 0.5, 2 * k + 0.5, 0, '#7cc24a');
          ctx.strokeStyle = '#4f8f2a'; ctx.lineWidth = 0.6; ctx.stroke();
        }
      });
    },
    // กาแฟ (0.27): ต้นพุ่มใบเขียวเข้มมันวาว กิ่งแตกเป็นชั้น · ผลอ่อนสีเขียว พอสุกเป็นเชอร์รีสีแดงเกาะตามกิ่ง
    coffee(ctx, x, y, g, ready, t, sd) {
      const h = 12 + 24 * g;
      const sw = Math.sin(t * 1.4 + sd * TAU) * (ready ? 1.1 : 0.5);
      ell(ctx, x, y, 6, 2.4, 0, 'rgba(60,30,10,.18)');
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 1.8;
      line(ctx, [x, y], [x + sw, y - h]);
      const tiers = g < 0.35 ? [0.55, 0.9] : [0.35, 0.58, 0.8, 0.97];
      tiers.forEach((k, i) => {
        const bx = x + sw * k, by = y - h * k, w = (1.15 - k) * 11 * (0.55 + 0.45 * g) + 2;
        ctx.strokeStyle = '#7a5634'; ctx.lineWidth = 0.9;
        line(ctx, [bx - w, by + 2], [bx + w, by + 2]);
        for (const d of [-1, 1]) {
          ell(ctx, bx + d * w * 0.55, by + 0.5, w * 0.48 + 1, 2.1, d * 0.25, i % 2 ? '#2f7d33' : '#3a8f3c');
          ell(ctx, bx + d * w * 0.5 - 0.6, by - 0.2, w * 0.2 + 0.4, 0.7, d * 0.25, 'rgba(210,255,200,.45)');
          if (g > 0.5 && k < 0.95) {
            const n = Math.round(1 + w / 5);
            for (let m = 0; m < n; m++) {
              const cx = bx + d * (2 + m * 2.4), cy = by + 2.8 + (m % 2) * 0.8;
              circle(ctx, cx, cy, ready ? 1.5 : 1.1, ready ? (m % 2 ? '#c8292b' : '#e0393a') : '#8fc24f');
              if (ready) circle(ctx, cx - 0.5, cy - 0.5, 0.45, 'rgba(255,220,210,.8)');
            }
          }
        }
      });
      ell(ctx, x + sw, y - h - 1.5, 3.2 * (0.5 + 0.5 * g), 2.4, 0, '#48a046');
    },
  };

  const spotsFor = (n) => {
    const out = [];
    const vals = n === 4 ? [0.2, 0.4, 0.6, 0.8] : [0.25, 0.5, 0.75];
    for (const v of vals) for (const u of vals) out.push([u + (n === 4 ? 0.02 : 0), v]);
    return out.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
  };
  const DENSE = { wheat: 4, carrot: 4, soybean: 4, corn: 3, sugarcane: 3, cotton: 3, coffee: 3 };
  function cropArt(c, crop, g, ready, variant) {
    const fn = PLANTS[crop];
    spotsFor(DENSE[crop] || 3).forEach(([u, v], i) => {
      const p = P(u, v);
      const sd = hash(variant * 31 + i, 3);
      c.save();
      c.translate(p[0], p[1]);
      if (DENSE[crop] === 4) c.scale(0.9, 0.9);
      if (!ready && g < 0.12) sprout(c, 0, 0, g / 0.12);
      else fn(c, 0, 0, g, ready, sd * 6, sd);
      c.restore();
    });
  }
  const CROP_FRAME = [0, 1, 2, 3, 4, 4]; // ช่วงโต 6 ช่วง → ภาพ 3D 5 ภาพ
  R.drawCrops = function (ctx, f, info, t, pop) {
    if (!f.crop) return;
    const ready = info.state === 'ready';
    const bucket = ready ? 6 : Math.min(5, Math.floor(info.p * 6));
    const g = ready ? 1 : (bucket + 0.6) / 6;
    const variant = f.id % 3;
    // (0.42) ภาพ 3D: 6 ภาพต่อชนิด (0–4 กำลังโต · 5 พร้อมเก็บ) × 2 แบบ · ฐานต้นยกขึ้น 6 px ให้ตรงสันร่องดิน
    const e3 = FC.ASSETS && FC.ASSETS.crop ? FC.ASSETS.crop(f.crop, ready ? 5 : CROP_FRAME[bucket], f.id % 2) : null;
    const e = e3 ? null : R.sprite('crop|' + f.crop + '|' + bucket + '|' + variant, [-56, -78, 56, 56], (c) => cropArt(c, f.crop, g, ready, variant));
    const a = iso(f.x, f.y);
    const sw = Math.sin(t * 1.9 + f.id * 1.7) * (ready ? 0.05 : 0.025) * (e3 ? 0.6 : 1);
    ctx.save();
    ctx.translate(a[0], a[1] + TH / 2);
    if (pop > 0) { const k = 1 + Math.sin(pop * Math.PI) * 0.22; ctx.scale(k, k); }
    ctx.transform(1, 0, sw, 1, 0, 0);
    if (e3) ctx.drawImage(e3.img, e3.sx, e3.sy, e3.sw, e3.sh, e3.x0, e3.y0 - TH / 2 - 6, e3.w, e3.h);
    else ctx.drawImage(e.cv, e.x0, e.y0 - TH / 2, e.w, e.h);
    ctx.restore();
    if (ready) {
      const ph = (t * 0.6 + hash(f.id, 11)) % 1;
      if (ph < 0.4) {
        const al = Math.sin((ph / 0.4) * Math.PI);
        const cyc = Math.floor(t * 0.6 + hash(f.id, 11));
        const p = P(f.x + 0.25 + hash(f.id, cyc) * 0.5, f.y + 0.25 + hash(cyc, f.id) * 0.5);
        R.sparkle(ctx, p[0], p[1] - 24, 6.5 * al, 'rgba(255,255,255,' + al.toFixed(2) + ')');
      }
    }
  };

  R.sparkle = function (ctx, x, y, r, col) {
    if (r <= 0.2) return;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fillStyle = col;
    ctx.fill();
  };

  // ---------------------------------------------------------
  //  โกดังแดงหลังคาโค้งสองชั้น (2×2)
  // ---------------------------------------------------------
  const BARN_WALL = 52;
  function barnArt(c) {
    const x0 = 0.1, y0 = 0.12, x1 = 1.9, y1 = 1.88, ym = (y0 + y1) / 2;
    const wallH = BARN_WALL, ov = 0.12;
    const yb1 = y1 - (y1 - y0) * 0.19, yb0 = y0 + (y1 - y0) * 0.19;
    const hB = wallH + 24, hR = wallH + 38;
    const TRIM = '#fff8ee';
    R.softPoly(c, [P(x0 + 0.1, y0), P(x1 + 0.75, y0 + 0.15), P(x1 + 0.75, y1 + 0.2), P(x0 + 0.1, y1)], 0.34);
    // หลังคาด้านหลัง
    fillPoly(c, [P(x0 - ov, y0 - ov, wallH - 3), P(x1 + ov, y0 - ov, wallH - 3), P(x1 + ov, yb0, hB), P(x0 - ov, yb0, hB)], '#2b2930');
    fillPoly(c, [P(x0 - ov, yb0, hB), P(x1 + ov, yb0, hB), P(x1 + ov, ym, hR), P(x0 - ov, ym, hR)], '#38353d');
    // ฐานหิน + ผนัง
    R.walls(c, x0, y0, x1, y1, 0, 8, '#b9ae9e', '#9d9282');
    c.strokeStyle = 'rgba(80,70,60,.35)'; c.lineWidth = 0.8;
    for (let k = 1; k < 8; k++) line(c, P(x0 + (x1 - x0) * k / 8, y1, 0), P(x0 + (x1 - x0) * k / 8, y1, 8));
    R.walls(c, x0, y0, x1, y1, 8, wallH, '#de4b3e', '#bd372d');
    const gab = [P(x1, y1, wallH), P(x1, yb1, hB), P(x1, ym, hR), P(x1, yb0, hB), P(x1, y0, wallH)];
    c.fillStyle = R.vgrad(c, gab, '#d2473b', '#bd372d'); poly(c, gab); c.fill();
    // ลายไม้แนวตั้ง
    c.strokeStyle = 'rgba(70,10,5,.18)'; c.lineWidth = 1;
    const FL = (u, h) => P(x0 + (x1 - x0) * u, y1, h);
    const FR = (u, h) => P(x1, y1 - (y1 - y0) * u, h);
    const gh = (u) => { const yy = y1 - (y1 - y0) * u; const d = Math.abs(yy - ym) / (ym - y0); return d > 0.62 ? wallH + (hB - wallH) * (1 - d) / 0.38 : hB + (hR - hB) * (0.62 - d) / 0.62; };
    for (let k = 1; k < 12; k++) {
      const u = k / 12;
      line(c, FL(u, 9), FL(u, wallH - 1));
      line(c, FR(u, 9), FR(u, gh(u) - 1));
    }
    // ขอบขาว
    c.strokeStyle = TRIM; c.lineWidth = 3.2;
    line(c, P(x0, y1, 8), P(x0, y1, wallH)); line(c, P(x1, y1, 8), P(x1, y1, wallH)); line(c, P(x1, y0, 8), P(x1, y0, wallH));
    line(c, P(x0, y1, wallH - 1), P(x1, y1, wallH - 1)); line(c, P(x0, y1, 9), P(x1, y1, 9)); line(c, P(x1, y1, 9), P(x1, y0, 9));
    // ประตูใหญ่ด้านหน้าจั่ว
    const door = [FR(0.27, 8), FR(0.73, 8), FR(0.73, 40), FR(0.27, 40)];
    c.fillStyle = R.vgrad(c, door, '#a5352b', '#7d241d'); poly(c, door); c.fill();
    c.strokeStyle = TRIM; c.lineWidth = 2.6; poly(c, door); c.stroke();
    line(c, FR(0.27, 8), FR(0.5, 40)); line(c, FR(0.5, 8), FR(0.27, 40));
    line(c, FR(0.5, 8), FR(0.73, 40)); line(c, FR(0.73, 8), FR(0.5, 40)); line(c, FR(0.5, 8), FR(0.5, 40));
    // ช่องฟาง
    const loft = [FR(0.39, wallH + 8), FR(0.61, wallH + 8), FR(0.61, wallH + 26), FR(0.39, wallH + 26)];
    fillPoly(c, loft, '#4a1e14');
    fillPoly(c, [FR(0.39, wallH + 8), FR(0.61, wallH + 8), FR(0.61, wallH + 14), FR(0.5, wallH + 17), FR(0.39, wallH + 13)], '#f5cc4a');
    c.lineWidth = 2.2; poly(c, loft); c.stroke();
    // หน้าต่าง
    [0.2, 0.62].forEach((u) => {
      const w = [FL(u, 22), FL(u + 0.16, 22), FL(u + 0.16, 38), FL(u, 38)];
      fillPoly(c, w, '#fff3c4');
      c.strokeStyle = TRIM; c.lineWidth = 2.4; poly(c, w); c.stroke();
      c.lineWidth = 1.4; line(c, FL(u + 0.08, 22), FL(u + 0.08, 38)); line(c, FL(u, 30), FL(u + 0.16, 30));
    });
    // หลังคาด้านหน้า (โค้งสองชั้น)
    const e1 = P(x0 - ov, y1 + ov, wallH - 3), e2 = P(x1 + ov, y1 + ov, wallH - 3);
    const b1 = P(x0 - ov, yb1, hB), b2 = P(x1 + ov, yb1, hB), r1 = P(x0 - ov, ym, hR), r2 = P(x1 + ov, ym, hR);
    c.fillStyle = R.lg(c, 0, b1[1], 0, e1[1], [[0, '#55515a'], [1, '#3b3840']]); poly(c, [e1, e2, b2, b1]); c.fill();
    c.fillStyle = R.lg(c, 0, r1[1], 0, b1[1], [[0, '#6a6670'], [1, '#4f4b54']]); poly(c, [b1, b2, r2, r1]); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 1;
    for (let k = 1; k < 5; k++) line(c, lerp(e1, b1, k / 5), lerp(e2, b2, k / 5));
    for (let k = 1; k < 3; k++) line(c, lerp(b1, r1, k / 3), lerp(b2, r2, k / 3));
    c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 1.2; line(c, b1, b2);
    c.strokeStyle = TRIM; c.lineWidth = 3;
    c.beginPath(); c.moveTo(...e2); c.lineTo(...b2); c.lineTo(...r2); c.lineTo(...P(x1 + ov, yb0, hB)); c.lineTo(...P(x1 + ov, y0 - ov, wallH - 3)); c.stroke();
    line(c, e1, e2);
    c.strokeStyle = '#2a282e'; c.lineWidth = 4; line(c, r1, r2);
    // หอระบายอากาศบนสันหลังคา
    const cx = (x0 + x1) / 2;
    R.walls(c, cx - 0.14, ym - 0.14, cx + 0.14, ym + 0.14, hR - 4, hR + 12, '#fff3e3', '#e8d6c0', true);
    const ap = P(cx, ym, hR + 24);
    fillPoly(c, [P(cx - 0.2, ym + 0.2, hR + 12), P(cx + 0.2, ym + 0.2, hR + 12), ap], '#d9483c');
    fillPoly(c, [P(cx + 0.2, ym + 0.2, hR + 12), P(cx + 0.2, ym - 0.2, hR + 12), ap], '#b5382e');
    c.strokeStyle = '#6b6f75'; c.lineWidth = 1.4; line(c, ap, [ap[0], ap[1] - 10]);
    fillPoly(c, [[ap[0], ap[1] - 10], [ap[0] + 7, ap[1] - 8], [ap[0], ap[1] - 6]], '#6b6f75');
  }
  R.drawBarn = function (ctx, o) {
    const e = R.sprite('barn', [-110, -150, 150, 110], barnArt);
    const a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
  };

  // ---------------------------------------------------------
  //  ไซโล
  // ---------------------------------------------------------
  function siloArt(c) {
    const cx = 0, by = 2, top = -92, rw = 15;
    R.softEll(c, 12, 4, 30, 12, 0.32);
    const body = R.lg(c, -rw, 0, rw, 0, [[0, '#f0675a'], [0.35, '#d8473b'], [1, '#8e2a22']]);
    c.fillStyle = body;
    c.beginPath(); c.ellipse(cx, by, rw, rw * 0.45, 0, 0, Math.PI); c.lineTo(cx - rw, top); c.lineTo(cx + rw, top); c.closePath(); c.fill();
    c.fillRect(cx - rw, top, rw * 2, by - top);
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.4;
    [-20, -52, -84].forEach((h) => { c.beginPath(); c.ellipse(cx, by + h, rw, rw * 0.45, 0, 0.05, Math.PI - 0.05); c.stroke(); });
    c.strokeStyle = 'rgba(60,10,5,.2)'; c.lineWidth = 1;
    for (let k = -2; k <= 2; k++) line(c, [cx + k * 5, by + 6 - Math.abs(k)], [cx + k * 5, top + 6 - Math.abs(k)]);
    const dome = R.lg(c, -rw, 0, rw, 0, [[0, '#d7dce2'], [0.4, '#aeb5bd'], [1, '#6e757d']]);
    c.fillStyle = dome;
    c.beginPath(); c.ellipse(cx, top, rw + 1.5, (rw + 1.5) * 0.45, 0, 0, Math.PI); c.ellipse(cx, top, rw + 1.5, rw * 1.05, 0, Math.PI, 0); c.fill();
    c.strokeStyle = 'rgba(70,75,80,.5)'; c.lineWidth = 1;
    for (let k = 1; k < 4; k++) { c.beginPath(); c.ellipse(cx, top, rw * k / 4, rw * 1.05 * k / 4 + 2, 0, Math.PI, 0); c.stroke(); }
    circle(c, cx, top - rw * 1.05, 2.4, '#7b828a');
    c.strokeStyle = '#8b6a45'; c.lineWidth = 1.4;
    line(c, [cx + 8, by + 2], [cx + 8, top + 4]); line(c, [cx + 12, by + 1], [cx + 12, top + 4]);
    for (let y = by - 4; y > top + 6; y -= 7) line(c, [cx + 8, y], [cx + 12, y]);
    rrect(c, cx - 6, by - 18, 9, 16, 2); c.fillStyle = '#7d241d'; c.fill();
    c.strokeStyle = '#fff3e3'; c.lineWidth = 1.5; c.stroke();
  }
  R.draw.silo = function (ctx, o) {
    const e = R.sprite('silo', [-30, -125, 50, 22], siloArt);
    const a = iso(o.x + 0.5, o.y + 0.5);
    R.blit(ctx, e, a[0], a[1]);
  };
  R.boundsFor.silo = (o) => { const [cx, cy] = iso(o.x + 0.5, o.y + 0.5); return [cx - 20, cy - 118, cx + 20, cy + 8]; };

  // ---------------------------------------------------------
  //  กระดานคำสั่งซื้อ
  // ---------------------------------------------------------
  function boardArt(c) {
    R.softEll(c, 6, 3, 30, 11, 0.3);
    c.fillStyle = R.lg(c, -22, 0, -15, 0, [[0, '#a36b38'], [1, '#6f4520']]);
    rrect(c, -21, -40, 6, 42, 2); c.fill();
    c.fillStyle = R.lg(c, 15, 0, 22, 0, [[0, '#a36b38'], [1, '#6f4520']]);
    rrect(c, 15, -40, 6, 42, 2); c.fill();
    rrect(c, -29, -61, 58, 33, 5);
    c.fillStyle = R.lg(c, 0, -61, 0, -28, [[0, '#e0a666'], [1, '#c4864a']]); c.fill();
    c.strokeStyle = '#7a4a22'; c.lineWidth = 2.6; c.stroke();
    c.strokeStyle = 'rgba(122,74,34,.35)'; c.lineWidth = 1.2;
    line(c, [-27, -50], [27, -50]); line(c, [-27, -39], [27, -39]);
    rrect(c, -33, -68, 66, 9, 3); c.fillStyle = R.lg(c, 0, -68, 0, -59, [[0, '#b77a42'], [1, '#86542a']]); c.fill();
    for (let i = 0; i < 3; i++) {
      const nx = -23 + i * 16, ny = -56 + (i % 2) * 2;
      c.save(); c.translate(nx + 6, ny + 8); c.rotate((i - 1) * 0.06);
      rrect(c, -6, -8, 12, 17, 1.5); c.fillStyle = '#fffbf2'; c.fill();
      c.strokeStyle = '#d9c9a8'; c.lineWidth = 1;
      line(c, [-3.5, -1], [3.5, -1]); line(c, [-3.5, 2.5], [3.5, 2.5]); line(c, [-3.5, 6], [1.5, 6]);
      circle(c, 0, -6, 2, '#e8483c');
      c.restore();
    }
  }
  R.drawBoard = function (ctx, o, t, alert) {
    const e = R.sprite('board', [-40, -74, 44, 16], boardArt);
    const [cx, cy] = iso(o.x + 0.5, o.y + 0.5);
    R.blit(ctx, e, cx, cy);
    if (alert) {
      const by = cy - 90 + Math.sin(t * 4) * 2.5;
      ctx.beginPath(); ctx.moveTo(cx - 5, by + 9); ctx.lineTo(cx + 5, by + 9); ctx.lineTo(cx, by + 17); ctx.closePath();
      ctx.fillStyle = '#ffffff'; ctx.fill();
      circle(ctx, cx, by, 13, '#ffffff');
      circle(ctx, cx, by, 10.5, '#5cbf32');
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 15px Mitr, sans-serif';
      ctx.textBaseline = 'middle';
      R.ctext(ctx, '!', cx, by + 1);
    }
  };

  // ---------------------------------------------------------
  //  แปลงดอกไม้ (4 แบบ: ดอกไม้รวม ลาเวนเดอร์ ทานตะวัน ทิวลิป)
  // ---------------------------------------------------------
  const MIX = ['#ff6fa8', '#ffd23f', '#ffffff', '#b98cff', '#ff8a5c', '#5ec8ff'];
  function flowerBedArt(c, kind) {
    const pts = dia(0, 0, 1, 1, 0.08);
    fillPoly(c, pts.map((p) => [p[0], p[1] + 4]), '#563519');
    c.fillStyle = R.vgrad(c, pts, '#7b4f2b', '#5f3d1f'); poly(c, pts); c.fill();
    const n = kind === 2 ? 3 : 4;
    const vals = n === 4 ? [0.2, 0.4, 0.6, 0.8] : [0.27, 0.5, 0.73];
    const spots = [];
    vals.forEach((v) => vals.forEach((u) => spots.push([u, v])));
    spots.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
    spots.forEach(([u, v], i) => {
      const p = P(u, v), x = p[0], y = p[1];
      ell(c, x, y, 5.5, 2.6, 0, 'rgba(30,70,15,.35)');
      if (kind === 1) {
        // ลาเวนเดอร์
        for (let k = -1; k <= 1; k++) {
          c.strokeStyle = '#4f8f2f'; c.lineWidth = 1.2; line(c, [x + k * 2.2, y], [x + k * 3, y - 13]);
          for (let j = 0; j < 5; j++) ell(c, x + k * 3 - k * j * 0.15, y - 8 - j * 2.2, 1.7, 1.3, 0, j % 2 ? '#9b6be0' : '#b892f2');
        }
      } else if (kind === 2) {
        // ทานตะวัน
        c.strokeStyle = '#3f8a2a'; c.lineWidth = 2; line(c, [x, y], [x, y - 22]);
        ell(c, x - 4, y - 10, 4, 1.8, -0.5, '#4fa832'); ell(c, x + 4, y - 14, 4, 1.8, 0.5, '#4fa832');
        for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; ell(c, x + Math.cos(a) * 5.5, y - 24 + Math.sin(a) * 5.5, 3, 1.6, a, '#ffc21f'); }
        circle(c, x, y - 24, 3.8, '#7a4a1c'); circle(c, x - 1, y - 25, 1.4, '#9b6630');
      } else if (kind === 3) {
        // ทิวลิป
        const col = ['#ff4f6d', '#ff8fb5', '#ffd23f'][i % 3];
        for (let k = -1; k <= 1; k += 2) {
          c.strokeStyle = '#3f8a2a'; c.lineWidth = 1.3; line(c, [x + k * 2.5, y], [x + k * 2.5, y - 11]);
          c.beginPath(); c.moveTo(x + k * 2.5 - 2.6, y - 15); c.lineTo(x + k * 2.5 - 2.6, y - 11); c.quadraticCurveTo(x + k * 2.5, y - 8.5, x + k * 2.5 + 2.6, y - 11);
          c.lineTo(x + k * 2.5 + 2.6, y - 15); c.lineTo(x + k * 2.5 + 1.2, y - 13); c.lineTo(x + k * 2.5, y - 15.5); c.lineTo(x + k * 2.5 - 1.2, y - 13); c.closePath();
          c.fillStyle = col; c.fill();
        }
      } else {
        // ดอกไม้รวม
        const col = MIX[(i * 7) % MIX.length];
        ell(c, x - 3, y - 3, 3.4, 1.6, -0.4, '#4fa832'); ell(c, x + 3, y - 3, 3.4, 1.6, 0.4, '#4fa832');
        c.strokeStyle = '#3f8a2a'; c.lineWidth = 1.2; line(c, [x, y], [x, y - 9]);
        for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; circle(c, x + Math.cos(a) * 2.6, y - 11 + Math.sin(a) * 2.4, 2.2, col); }
        circle(c, x, y - 11, 1.6, col === '#ffd23f' ? '#e8811a' : '#ffd23f');
      }
    });
  }
  R.drawFlowers = function (ctx, o) {
    const kind = (o.v || 0) % 4;
    const e = R.sprite('flowers|' + kind, [-52, -40, 52, 54], (c) => flowerBedArt(c, kind));
    const a = iso(o.x, o.y);
    R.blit(ctx, e, a[0], a[1]);
  };

  R.draw.barn = (ctx, o, t) => R.drawBarn(ctx, o, t);
  R.draw.board = (ctx, o, t, extra) => R.drawBoard(ctx, o, t, extra && extra.alert);
  R.draw.flowers = (ctx, o, t) => R.drawFlowers(ctx, o, t);
  R.drawObject = function (ctx, o, t, extra) {
    const fn = R.draw[o.type];
    if (fn) fn(ctx, o, t, extra);
  };

  // กรอบสำหรับแตะเลือกวัตถุที่สูง (พิกัดโลก)
  R.boundsFor.board = (o) => { const [cx, cy] = iso(o.x + 0.5, o.y + 0.5); return [cx - 34, cy - 72, cx + 34, cy + 8]; };
  R.boundsFor.barn = (o) => {
    const l = P(o.x, o.y + 2)[0], r = P(o.x + 2, o.y)[0];
    const top = P(o.x + 1, o.y + 1, BARN_WALL + 62)[1];
    return [l - 8, top, r + 14, P(o.x + 2, o.y + 2)[1]];
  };
  R.bounds = function (o) {
    const fn = R.boundsFor[o.type];
    return fn ? fn(o) : null;
  };

  R.drawTileHL = function (ctx, x, y, n, fill, stroke) {
    const pts = dia(x, y, n, n);
    if (fill) fillPoly(ctx, pts, fill);
    if (stroke) { poly(ctx, pts); ctx.strokeStyle = stroke; ctx.lineWidth = 2.5; ctx.stroke(); }
  };

  // ---------------------------------------------------------
  //  ไอคอน (ใช้ทั้งในฉากและในเมนู) วาดในกรอบ 64×64
  // ---------------------------------------------------------
  const FACES = [
    { skin: '#f6d1b0', hair: '#5a3a2a', style: 'bun' },
    { skin: '#e8b98f', hair: '#a3a3a3', style: 'short', mus: true },
    { skin: '#f8d8bd', hair: '#2e2420', style: 'long', clip: '#ff7eb6' },
    { skin: '#d9a47a', hair: '#2a1d18', style: 'spiky' },
    { skin: '#f2cfae', hair: '#dedede', style: 'bun', glasses: true },
    { skin: '#f4cba7', hair: '#3a2620', style: 'long', glasses: true },
    { skin: '#e9bf98', hair: '#1f1a17', style: 'short', glasses: true },
    { skin: '#d39a6e', hair: '#4a3426', style: 'short' },
  ];

  const ICONS = {
    // (0.20) ถ้วยรางวัล: ปุ่มอันดับ GDP
    trophy(c) {
      c.lineCap = 'round'; c.lineWidth = 5; c.strokeStyle = '#d98f10';
      c.beginPath(); c.arc(17, 22, 8, Math.PI * 0.5, Math.PI * 1.5); c.stroke();
      c.beginPath(); c.arc(47, 22, 8, -Math.PI * 0.5, Math.PI * 0.5); c.stroke();
      c.beginPath(); c.moveTo(14, 10); c.lineTo(50, 10); c.quadraticCurveTo(50, 40, 32, 43); c.quadraticCurveTo(14, 40, 14, 10); c.closePath();
      c.fillStyle = '#ffcf3a'; c.fill(); c.lineWidth = 2.5; c.stroke();
      c.fillStyle = '#e6a91d'; c.fillRect(28, 42, 8, 7);
      c.fillStyle = '#a0612a'; c.beginPath(); c.moveTo(19, 49); c.lineTo(45, 49); c.lineTo(48, 58); c.lineTo(16, 58); c.closePath(); c.fill();
      star(c, 32, 24, 9, 4, 5); c.fillStyle = '#fff3b0'; c.fill();
      ell(c, 21, 16, 3, 6, -0.3, 'rgba(255,255,255,.6)');
    },
    // (0.22) หนังสือพิมพ์ (ปุ่มข่าว) และกล่องคำพูด (คุยกับชาวเมือง)
    news(c) {
      c.fillStyle = '#c9b98f'; rrect(c, 9, 13, 48, 42, 5); c.fill();
      c.fillStyle = '#fffaf0'; rrect(c, 7, 9, 48, 42, 5); c.fill();
      c.strokeStyle = '#b9a77a'; c.lineWidth = 2; rrect(c, 7, 9, 48, 42, 5); c.stroke();
      c.fillStyle = '#3d4a5c'; c.fillRect(13, 15, 36, 6);
      c.fillStyle = '#e8453c'; c.fillRect(13, 25, 15, 14);
      c.fillStyle = '#9aa7b4';
      [26, 31, 36].forEach((y) => c.fillRect(31, y, 18, 2.6));
      [43, 47].forEach((y) => c.fillRect(13, y, 36, 2.6));
    },
    // (0.25) อาหารทะเล: กุ้ง + ปลา
    seafood(c) {
      c.fillStyle = '#4f9fd8'; c.beginPath(); c.ellipse(26, 38, 19, 10, -0.15, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(42, 36); c.lineTo(54, 27); c.lineTo(53, 47); c.closePath(); c.fill();
      c.fillStyle = '#8cc4ec'; c.beginPath(); c.ellipse(24, 41, 13, 5, -0.15, 0, Math.PI * 2); c.fill();
      circle(c, 16, 35, 2.6, '#ffffff'); circle(c, 16, 35, 1.3, '#1d2f45');
      c.strokeStyle = '#f07a4a'; c.lineWidth = 7; c.lineCap = 'round';
      c.beginPath(); c.arc(40, 22, 11, Math.PI * 1.1, Math.PI * 2.15); c.stroke();
      c.strokeStyle = '#ffb08a'; c.lineWidth = 2.5; c.beginPath(); c.arc(40, 22, 11, Math.PI * 1.25, Math.PI * 1.9); c.stroke();
      c.strokeStyle = '#d65a32'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(30, 17); c.quadraticCurveTo(20, 6, 12, 10); c.stroke();
      c.fillStyle = '#f07a4a'; c.beginPath(); c.moveTo(51, 25); c.lineTo(58, 30); c.lineTo(52, 32); c.closePath(); c.fill();
    },
    // (0.25) ท่าเรือประมง: เรือประมงลำเล็ก
    fishery(c) {
      c.fillStyle = '#7cc4ec'; c.fillRect(4, 44, 56, 14);
      c.fillStyle = '#d9483c'; c.beginPath(); c.moveTo(8, 40); c.lineTo(58, 40); c.lineTo(50, 52); c.lineTo(14, 52); c.closePath(); c.fill();
      c.fillStyle = '#ffffff'; c.fillRect(12, 42, 42, 3);
      c.fillStyle = '#f6f2e8'; c.fillRect(16, 26, 16, 14); c.fillStyle = '#3f7fc2'; c.fillRect(14, 23, 20, 5);
      c.fillStyle = '#4a6f96'; c.fillRect(20, 30, 8, 5);
      c.strokeStyle = '#6b4a2b'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(44, 40); c.lineTo(44, 10); c.stroke();
      c.strokeStyle = '#3e8a5a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(44, 12); c.lineTo(58, 44); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(6, 56); c.quadraticCurveTo(14, 52, 22, 56); c.quadraticCurveTo(30, 60, 38, 56); c.stroke();
    },
    // (0.25) ท่าเรือสินค้า: เครน + ตู้สินค้า
    port(c) {
      c.fillStyle = '#b9bec4'; c.fillRect(4, 48, 56, 10);
      c.fillStyle = '#f2b632'; c.fillRect(40, 10, 6, 40);
      c.fillRect(14, 8, 46, 5);
      c.strokeStyle = '#3a3a44'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(20, 13); c.lineTo(20, 26); c.stroke();
      c.fillStyle = '#3f7fc2'; c.fillRect(13, 26, 16, 9);
      [['#d9483c', 6, 38], ['#3e9a57', 22, 38], ['#f0a030', 14, 29]].forEach(([col, x, y]) => { c.fillStyle = col; c.fillRect(x, y, 15, 10); c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(x + 4, y + 2, 1.5, 6); c.fillRect(x + 9, y + 2, 1.5, 6); });
    },
    // (0.25) เรือสินค้า
    ship(c) {
      c.fillStyle = '#7cc4ec'; c.fillRect(2, 48, 60, 12);
      c.fillStyle = '#24466e'; c.beginPath(); c.moveTo(4, 36); c.lineTo(60, 36); c.lineTo(54, 52); c.lineTo(10, 52); c.closePath(); c.fill();
      c.fillStyle = '#b3362c'; c.fillRect(9, 48, 46, 4);
      [['#d9483c', 26], ['#3e9a57', 37], ['#f0a030', 48]].forEach(([col, x]) => { c.fillStyle = col; c.fillRect(x, 26, 10, 10); });
      c.fillStyle = '#3f7fc2'; c.fillRect(31, 17, 10, 9);
      c.fillStyle = '#f6f4ee'; c.fillRect(8, 18, 14, 18); c.fillStyle = '#4a6f96'; c.fillRect(10, 22, 10, 4);
      c.fillStyle = '#3a3a44'; c.fillRect(12, 8, 5, 10);
      c.fillStyle = 'rgba(230,227,221,.8)'; c.beginPath(); c.arc(18, 6, 4, 0, Math.PI * 2); c.fill();
    },
    // (0.24) หัวใจ: ปุ่มถูกใจเมืองเพื่อน
    heart(c) {
      const h = (dy) => { c.beginPath(); c.moveTo(32, 54 + dy); c.bezierCurveTo(8, 38 + dy, 4, 22 + dy, 16, 13 + dy); c.bezierCurveTo(24, 7 + dy, 31, 11 + dy, 32, 18 + dy);
        c.bezierCurveTo(33, 11 + dy, 40, 7 + dy, 48, 13 + dy); c.bezierCurveTo(60, 22 + dy, 56, 38 + dy, 32, 54 + dy); c.closePath(); };
      h(3); c.fillStyle = '#c23a4a'; c.fill();
      h(0); c.fillStyle = '#f2566a'; c.fill();
      ell(c, 21, 21, 4, 6.5, -0.6, 'rgba(255,255,255,.65)');
    },
    chat(c) {
      c.fillStyle = '#5fa83a'; rrect(c, 6, 10, 46, 32, 12); c.fill();
      c.beginPath(); c.moveTo(16, 38); c.lineTo(12, 52); c.lineTo(28, 40); c.closePath(); c.fill();
      c.fillStyle = '#7dcf4f'; rrect(c, 6, 7, 46, 32, 12); c.fill();
      c.beginPath(); c.moveTo(16, 35); c.lineTo(12, 49); c.lineTo(28, 37); c.closePath(); c.fill();
      c.fillStyle = '#fff'; [18, 29, 40].forEach((x) => circle(c, x, 23, 3.6, '#fff'));
      c.fillStyle = '#ffcf3a'; rrect(c, 34, 30, 24, 20, 8); c.fill();
      c.beginPath(); c.moveTo(50, 46); c.lineTo(56, 56); c.lineTo(44, 48); c.closePath(); c.fill();
      circle(c, 46, 40, 2.4, '#a0612a');
    },
    coin(c) {
      circle(c, 32, 35, 25, '#d4900c');
      circle(c, 32, 32, 25, '#ffcf3a');
      c.strokeStyle = '#f0a91a'; c.lineWidth = 3.5;
      c.beginPath(); c.arc(32, 32, 17, 0, TAU); c.stroke();
      star(c, 32, 32, 9, 4, 5); c.fillStyle = '#f0a91a'; c.fill();
      ell(c, 22, 20, 7, 3.5, -0.7, 'rgba(255,255,255,.75)');
    },
    xp(c) {
      star(c, 32, 35, 28, 12.5, 5); c.fillStyle = '#d98f10'; c.fill();
      star(c, 32, 32, 28, 12.5, 5); c.fillStyle = '#ffd84a'; c.fill();
      star(c, 32, 33, 17, 7.5, 5); c.fillStyle = '#ffe98a'; c.fill();
      ell(c, 25, 22, 4, 2, -0.6, 'rgba(255,255,255,.8)');
    },
    wheat(c) {
      c.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        c.strokeStyle = '#c99a2e'; c.lineWidth = 3;
        const tx = 32 + i * 7, ty = 16 + Math.abs(i) * 3;
        line(c, [32 + i * 1.5, 58], [tx, ty]);
        ell(c, tx, ty - 2, 4.5, 9, i * 0.25, '#f5c84a');
        c.strokeStyle = '#d6a32e'; c.lineWidth = 1.5; c.stroke();
        c.lineWidth = 1.2; line(c, [tx + i * 0.5, ty - 10], [tx + i * 2, ty - 16]);
      }
      rrect(c, 23, 39, 18, 8, 3); c.fillStyle = '#b5651d'; c.fill();
    },
    corn(c) {
      leaf(c, 31, 58, -17, -30, '#58b236');
      ell(c, 33, 30, 11, 21, 0.12, '#ffd23f');
      c.strokeStyle = '#e5a90f'; c.lineWidth = 2; c.stroke();
      for (let r = 0; r < 6; r++) for (let k = -1; k <= 1; k++) circle(c, 33 + k * 5 + r * 0.5, 15 + r * 6, 1.8, '#f0b81f');
      leaf(c, 33, 58, 16, -24, '#6cc13f');
      leaf(c, 31, 58, -10, -18, '#7cd24d');
    },
    carrot(c) {
      ell(c, 25, 13, 4, 10, -0.5, '#4fb033');
      ell(c, 33, 10, 4, 11, 0, '#5cc23a');
      ell(c, 41, 13, 4, 10, 0.5, '#4fb033');
      c.beginPath();
      c.moveTo(18, 22); c.quadraticCurveTo(32, 15, 46, 22);
      c.lineTo(34, 60); c.quadraticCurveTo(32, 62, 30, 60); c.closePath();
      c.fillStyle = '#f68a1f'; c.fill();
      c.strokeStyle = '#d66c0e'; c.lineWidth = 2; c.stroke();
      c.lineWidth = 1.8;
      line(c, [24, 30], [30, 30]); line(c, [35, 38], [40, 38]); line(c, [27, 46], [32, 46]);
      ell(c, 25, 26, 3, 1.8, -0.3, 'rgba(255,255,255,.5)');
    },
    soybean(c) {
      c.save(); c.translate(32, 33); c.rotate(-0.55);
      rrect(c, -24, -10, 48, 20, 10); c.fillStyle = '#93c752'; c.fill();
      c.strokeStyle = '#5f9a2c'; c.lineWidth = 2.5; c.stroke();
      for (const x of [-12, 0, 12]) { circle(c, x, 0, 6.5, '#b8de7c'); circle(c, x - 2, -2, 2, 'rgba(255,255,255,.55)'); }
      c.restore();
    },
    sugarcane(c) {
      c.lineCap = 'round';
      for (const [x, rot] of [[24, -0.18], [38, 0.12]]) {
        c.save(); c.translate(x, 34); c.rotate(rot);
        rrect(c, -5, -26, 10, 52, 4); c.fillStyle = '#a9cf4a'; c.fill();
        c.strokeStyle = '#6f9a2a'; c.lineWidth = 2; c.stroke();
        for (let y = -16; y < 26; y += 11) line(c, [-5, y], [5, y]);
        c.strokeStyle = '#3f9a2a'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(0, -26); c.quadraticCurveTo(-8, -32, -12, -24); c.stroke();
        c.beginPath(); c.moveTo(0, -26); c.quadraticCurveTo(8, -32, 12, -23); c.stroke();
        c.restore();
      }
    },
    // ฝ้าย (0.13): ปุยฝ้ายขาวบนกลีบเลี้ยงสีน้ำตาล
    cotton(c) {
      leaf(c, 30, 56, -18, -10, '#5cb83c');
      leaf(c, 34, 56, 17, -12, '#4fa332');
      c.fillStyle = '#7a5530';
      c.beginPath(); c.moveTo(16, 40); c.lineTo(32, 54); c.lineTo(48, 40); c.lineTo(40, 44); c.lineTo(32, 38); c.lineTo(24, 44); c.closePath(); c.fill();
      c.strokeStyle = '#6a8a2a'; c.lineWidth = 3; c.lineCap = 'round'; line(c, [32, 54], [32, 62]);
      circle(c, 20, 34, 11, '#e9e4da'); circle(c, 44, 34, 11, '#ece7dd');
      circle(c, 26, 22, 12, '#f6f3ee'); circle(c, 39, 21, 12, '#f8f6f2');
      circle(c, 32, 31, 13, '#ffffff');
      ell(c, 26, 18, 5, 3, -0.5, 'rgba(255,255,255,.95)');
      c.strokeStyle = 'rgba(160,150,135,.45)'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(32, 20); c.quadraticCurveTo(30, 30, 32, 42); c.stroke();
    },
    // กาแฟ (0.27): เชอร์รีกาแฟสีแดงบนกิ่ง ใบเขียวเข้ม + เมล็ดกาแฟคั่วสีน้ำตาล
    coffee(c) {
      leaf(c, 30, 30, -20, -12, '#2f7d33');
      leaf(c, 34, 30, 20, -14, '#3a8f3c');
      c.strokeStyle = '#6b4a2b'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(8, 26); c.quadraticCurveTo(32, 34, 56, 24); c.stroke();
      [[18, 34, '#c8292b'], [27, 38, '#e0393a'], [37, 37, '#d23031'], [46, 33, '#e8453f'], [32, 30, '#b92326']].forEach(([x, y, col]) => {
        circle(c, x, y, 6, col); circle(c, x - 2, y - 2, 1.8, 'rgba(255,230,220,.85)');
      });
      [[20, 52, -0.5], [36, 54, 0.4]].forEach(([x, y, r]) => {
        ell(c, x, y, 7.5, 5.2, r, '#6b3f22');
        c.strokeStyle = '#3d2212'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(x - Math.cos(r) * 5, y - Math.sin(r) * 5); c.quadraticCurveTo(x + 1, y, x + Math.cos(r) * 5, y + Math.sin(r) * 5); c.stroke();
        ell(c, x - 2, y - 2, 2.2, 1, r, 'rgba(255,220,190,.4)');
      });
    },
    barn(c) {
      rrect(c, 12, 28, 40, 30, 2); c.fillStyle = '#e04c3f'; c.fill();
      c.beginPath(); c.moveTo(6, 31); c.lineTo(32, 9); c.lineTo(58, 31); c.closePath();
      c.fillStyle = '#7f4b36'; c.fill();
      c.strokeStyle = '#fff4e0'; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke();
      rrect(c, 23, 38, 18, 20, 1); c.fillStyle = '#8c2b22'; c.fill();
      c.lineWidth = 2.5; c.stroke();
      line(c, [23, 38], [41, 58]); line(c, [41, 38], [23, 58]);
    },
    board(c) {
      c.fillStyle = '#8b5a2b';
      rrect(c, 14, 30, 6, 30, 2); c.fill();
      rrect(c, 44, 30, 6, 30, 2); c.fill();
      rrect(c, 7, 12, 50, 30, 5); c.fillStyle = '#d29757'; c.fill();
      c.strokeStyle = '#8b5a2b'; c.lineWidth = 3; c.stroke();
      for (let i = 0; i < 3; i++) {
        rrect(c, 13 + i * 14, 17 + (i % 2) * 2, 11, 16, 1.5); c.fillStyle = '#fffaf0'; c.fill();
        circle(c, 18.5 + i * 14, 19 + (i % 2) * 2, 2, '#e8483c');
      }
    },
    shop(c) {
      rrect(c, 12, 26, 4, 30, 1); c.fillStyle = '#8b5a2b'; c.fill();
      rrect(c, 48, 26, 4, 30, 1); c.fill();
      rrect(c, 8, 38, 48, 20, 4); c.fillStyle = '#d29757'; c.fill();
      c.strokeStyle = '#8b5a2b'; c.lineWidth = 2.5; c.stroke();
      for (let i = 0; i < 6; i++) {
        c.fillStyle = i % 2 ? '#fff4e0' : '#e8504a';
        c.fillRect(6 + i * 8.66, 12, 8.8, 14);
        circle(c, 10.33 + i * 8.66, 26, 4.33, i % 2 ? '#fff4e0' : '#e8504a');
      }
      circle(c, 22, 36, 5, '#ff5a4a'); circle(c, 33, 35, 5, '#ffd23f'); circle(c, 43, 36, 5, '#7cc94a');
    },
    gear(c) {
      c.save(); c.translate(32, 32);
      c.fillStyle = '#8b6a4a';
      for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); rrect(c, -5, -27, 10, 12, 2); c.fill(); }
      c.restore();
      circle(c, 32, 32, 19, '#8b6a4a');
      circle(c, 32, 32, 8, '#fff4dc');
    },
    lock(c) {
      c.strokeStyle = '#8f8270'; c.lineWidth = 6;
      c.beginPath(); c.arc(32, 28, 11, Math.PI, 0); c.lineTo(43, 34); c.moveTo(21, 34); c.lineTo(21, 28); c.stroke();
      rrect(c, 14, 30, 36, 26, 5); c.fillStyle = '#b8ab98'; c.fill();
      circle(c, 32, 41, 4, '#6f6455'); rrect(c, 30, 42, 4, 8, 1); c.fill();
    },
    tree(c) {
      rrect(c, 28, 36, 8, 22, 3); c.fillStyle = '#8b5a2b'; c.fill();
      circle(c, 20, 32, 13, '#3f9a38'); circle(c, 44, 32, 13, '#378f32');
      circle(c, 32, 20, 16, '#48a83e'); circle(c, 26, 30, 10, '#56b847'); circle(c, 34, 16, 9, '#5fc24d');
      circle(c, 22, 28, 2.6, '#ea4a3c'); circle(c, 40, 22, 2.6, '#ea4a3c'); circle(c, 33, 31, 2.6, '#ea4a3c');
    },
    flowers(c) {
      ell(c, 32, 50, 24, 9, 0, '#6db43c');
      [[18, 36, '#ff7eb6'], [32, 28, '#ffd23f'], [46, 36, '#b98cff'], [25, 44, '#ffffff'], [40, 45, '#ff8a5c']].forEach(([x, y, col]) => {
        c.strokeStyle = '#3f8f2a'; c.lineWidth = 2; line(c, [x, y], [x, y + 10]);
        for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; circle(c, x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4.4, col); }
        circle(c, x, y, 3.4, col === '#ffd23f' ? '#e8811a' : '#ffcf3a');
      });
    },
    field(c) {
      const d = [[32, 16], [60, 32], [32, 48], [4, 32]];
      fillPoly(c, d.map((p) => [p[0], p[1] + 5]), '#7a4a28');
      fillPoly(c, d, '#8d5930');
      c.strokeStyle = 'rgba(75,40,15,.35)'; c.lineWidth = 3; c.lineCap = 'round';
      line(c, [20, 28], [40, 40]); line(c, [26, 24], [46, 36]); line(c, [14, 32], [34, 44]);
      c.strokeStyle = '#4a9a2a'; c.lineWidth = 2.5; line(c, [32, 32], [32, 22]);
      ell(c, 27, 20, 5, 2.6, -0.5, '#7fd04a'); ell(c, 37, 20, 5, 2.6, 0.5, '#7fd04a');
    },
    sound(c) {
      c.fillStyle = '#8b6a4a';
      c.beginPath(); c.moveTo(10, 24); c.lineTo(22, 24); c.lineTo(36, 12); c.lineTo(36, 52); c.lineTo(22, 40); c.lineTo(10, 40); c.closePath(); c.fill();
      c.strokeStyle = '#8b6a4a'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.arc(36, 32, 10, -0.8, 0.8); c.stroke();
      c.beginPath(); c.arc(36, 32, 19, -0.8, 0.8); c.stroke();
    },
    mute(c) {
      c.fillStyle = '#8b6a4a';
      c.beginPath(); c.moveTo(10, 24); c.lineTo(22, 24); c.lineTo(36, 12); c.lineTo(36, 52); c.lineTo(22, 40); c.lineTo(10, 40); c.closePath(); c.fill();
      c.strokeStyle = '#d9483c'; c.lineWidth = 5; c.lineCap = 'round';
      line(c, [42, 24], [56, 40]); line(c, [56, 24], [42, 40]);
    },
    // เซฟบนคลาวด์ (0.9): เมฆมีลูกศรขึ้น
    cloud(c) {
      const puff = (dy, col) => {
        circle(c, 21, 37 + dy, 12, col); circle(c, 34, 28 + dy, 16, col); circle(c, 47, 38 + dy, 11, col);
        rrect(c, 10, 36 + dy, 46, 15, 7.5); c.fillStyle = col; c.fill();
      };
      puff(4, '#5f9fd4');
      puff(0, '#f2f9ff');
      ell(c, 27, 21, 6.5, 3, -0.5, 'rgba(255,255,255,.95)');
      c.strokeStyle = '#2f86d1'; c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round';
      line(c, [34, 46], [34, 31]);
      c.beginPath(); c.moveTo(27, 37); c.lineTo(34, 30); c.lineTo(41, 37); c.stroke();
    },
    // เซฟในเครื่องนี้ (0.9): มือถือที่มีเกาะเล็ก ๆ บนจอ
    device(c) {
      rrect(c, 17, 7, 30, 52, 7); c.fillStyle = '#6b4a31'; c.fill();
      rrect(c, 20, 13, 24, 38, 3); c.fillStyle = '#9fd8f5'; c.fill();
      ell(c, 32, 38, 10, 5.5, 0, '#e8d08a');
      ell(c, 32, 36.5, 8.5, 4.5, 0, '#78c24a');
      rrect(c, 28, 28, 8, 7, 1); c.fillStyle = '#ffffff'; c.fill();
      fillPoly(c, [[26.5, 29], [32, 24], [37.5, 29]], '#e8504a');
      circle(c, 32, 55, 1.8, '#c9a67f');
    },
  };
  FACES.forEach((f, i) => {
    ICONS['face' + i] = function (c) {
      circle(c, 32, 33, 29, '#ffe8c2');
      if (f.style === 'long') { rrect(c, 11, 20, 42, 34, 14); c.fillStyle = f.hair; c.fill(); }
      if (f.style === 'bun') circle(c, 32, 9, 8, f.hair);
      circle(c, 32, 35, 19, f.skin);
      c.beginPath(); c.arc(32, 34, 20.5, Math.PI * 1.03, Math.PI * 1.97); c.closePath(); c.fillStyle = f.hair; c.fill();
      if (f.style === 'spiky') for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(32 + k * 7 - 5, 20); c.lineTo(32 + k * 7, 10); c.lineTo(32 + k * 7 + 5, 20); c.fill(); }
      if (f.clip) circle(c, 45, 22, 3.5, f.clip);
      circle(c, 25, 37, 2.6, '#3a2a20'); circle(c, 39, 37, 2.6, '#3a2a20');
      circle(c, 25.8, 36.2, 0.9, '#fff'); circle(c, 39.8, 36.2, 0.9, '#fff');
      ell(c, 20.5, 43, 4, 2.4, 0, 'rgba(255,110,110,.45)'); ell(c, 43.5, 43, 4, 2.4, 0, 'rgba(255,110,110,.45)');
      c.strokeStyle = '#7a3a2a'; c.lineWidth = 2; c.lineCap = 'round';
      c.beginPath(); c.arc(32, 42, 5.5, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke();
      if (f.mus) { c.strokeStyle = f.hair; c.lineWidth = 3; c.beginPath(); c.moveTo(26, 47); c.quadraticCurveTo(32, 44, 38, 47); c.stroke(); }
      if (f.glasses) {
        c.strokeStyle = '#5a4030'; c.lineWidth = 1.8;
        c.beginPath(); c.arc(25, 37, 5.5, 0, TAU); c.stroke();
        c.beginPath(); c.arc(39, 37, 5.5, 0, TAU); c.stroke();
        line(c, [30.5, 37], [33.5, 37]);
      }
    };
  });

  R.FACES = FACES;
  R.ICONS = ICONS;
  R.drawIcon = function (ctx, id, size) {
    const im = FC.ASSETS && FC.ASSETS.icon ? FC.ASSETS.icon(id) : null; // (0.17.5) ไอคอนจาก Canva
    if (im) { ctx.drawImage(im, 0, 0, size, size); return; }
    const fn = ICONS[id];
    if (!fn) return;
    ctx.save();
    ctx.scale(size / 64, size / 64);
    fn(ctx);
    ctx.restore();
  };
  R.iconIds = () => Object.keys(ICONS);
})();
