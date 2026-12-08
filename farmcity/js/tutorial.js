// =============================================================
//  Farm City - สอนเล่นแบบจับมือทำ (ใหม่ใน 0.18)
//  ผู้เล่นใหม่ทำตามทีละขั้น ข้ามไม่ได้: จอมืดลง สว่างเฉพาะจุดที่ต้องแตะ มีมือชี้ และป้ามาลีบอกว่าต้องทำอะไร
//  แตะได้เฉพาะจุดนั้น (กันทุกการแตะอื่นที่ window แบบ capture) จนกว่าจะทำขั้นนั้นเสร็จจริงในเกม
//  ขั้น: ปลูกข้าวสาลี → รอโต → เก็บเกี่ยว → ส่งของตามคำสั่งซื้อ → วาดโซนบ้าน → ดูความสุขที่ศาลาว่าการ → จบ รับรางวัล
//  เซฟ: S.tut = { step, f, cells, o0, z0, done } · เกมใหม่เริ่มที่ step 0 · เซฟเก่าไม่มี S.tut = ไม่ขึ้น
//  ดูซ้ำได้ที่ตั้งค่า (FC.TUT.replay) · รางวัลให้ครั้งเดียว (S.tutRewarded)
// =============================================================
(function () {
  const FC = window.FC;
  const TUT = (FC.TUT = {});
  const G = FC.G, D = FC.D;
  const $ = (id) => document.getElementById(id);
  const STEPS = ['plant', 'grow', 'harvest', 'order', 'zone', 'hall', 'done'];
  const REWARD = 50;
  const W = () => (FC.APP && FC.APP.w) || innerWidth;
  const H = () => (FC.APP && FC.APP.h) || innerHeight;
  const rectOf = (el) => (FC.APP && FC.APP.rect ? FC.APP.rect(el) : el.getBoundingClientRect());

  let root = null, spot = null, dim = null, hand = null, say = null, cur = null, started = false;

  // ---------- ใช้งานอยู่ไหม ----------
  const S = () => G.S;
  TUT.active = () => {
    const s = G.S;
    return !!(s && s.tut && !s.tut.done && s.seenIntro);
  };
  // หน้าต่างที่ขั้นปัจจุบันไม่ได้ใช้ (เลเวลอัป หน้าแนะนำ เลือกเมืองบนคลาวด์...) → หยุดสอนชั่วคราว ไม่กันการแตะ
  const OWN_PANELS = { order: ['orders'], zone: ['shop'], hall: ['hall'] };
  function paused() {
    const g = $('gate');
    if (g && !g.classList.contains('hide') && g.getClientRects().length) return true;
    const k = FC.UI && FC.UI.panelKind ? FC.UI.panelKind() : null;
    if (!k) return false;
    const own = OWN_PANELS[STEPS[S().tut.step]] || [];
    return !own.includes(k);
  }
  TUT.busy = () => TUT.active();

  // ---------- เป้าหมายบนจอ (พิกัดจอเกม) ----------
  function fieldRect(f) {
    const p = FC.M.tileToScreen(f.x + 0.5, f.y + 0.5), z = FC.M.cam.z;
    const w = 96 * z, h = 48 * z;
    return { left: p[0] - w / 2 - 6, top: p[1] - h / 2 - 22 * z, width: w + 12, height: h + 28 * z };
  }
  function cellsRect(cells) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    cells.forEach(([x, y]) => [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].forEach(([a, b]) => {
      const p = FC.M.tileToScreen(a, b);
      x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
    }));
    return { left: x0 - 8, top: y0 - 8, width: x1 - x0 + 16, height: y1 - y0 + 16 };
  }
  const elRect = (el, pad) => {
    if (!el || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') return null; // (offsetParent ใช้ไม่ได้กับของ position: fixed เช่น #town)
    const r = rectOf(el), p = pad == null ? 6 : pad;
    if (!r.width || !r.height) return null;
    return { left: r.left - p, top: r.top - p, width: r.width + p * 2, height: r.height + p * 2 };
  };
  const onScreen = (r) => r && r.left > -r.width / 2 && r.top > -r.height / 2 && r.left + r.width / 2 < W() && r.top + r.height / 2 < H();
  function look(x, y, z) {
    FC.M.centerOn(x, y);
    if (z) FC.M.cam.z = z;
  }

  // ---------- ตัวช่วยของแต่ละขั้น ----------
  function theField() {
    const s = S();
    let f = s.objects.find((o) => o.id === s.tut.f && o.type === 'field');
    if (!f) {
      const fields = s.objects.filter((o) => o.type === 'field');
      const barn = s.objects.find((o) => o.type === 'barn') || { x: 0, y: 0 };
      const near = (a, b) => Math.hypot(a.x - barn.x, a.y - barn.y) - Math.hypot(b.x - barn.x, b.y - barn.y);
      // แปลงว่างใกล้โกดัง หรือแปลงที่โตแล้ว · ไม่มีเลย (ดูซ้ำตอนทุกแปลงปลูกพืชนาน ๆ อยู่) = ข้ามขั้นฟาร์ม ไม่ให้ต้องรอโดยแตะอะไรไม่ได้
      f = fields.filter((o) => !o.crop).sort(near)[0] || fields.filter((o) => G.fieldInfo(o).state === 'ready')[0];
      if (!f) return null;
      s.tut.f = f.id;
      look(f.x + 0.5, f.y + 0.5, Math.max(FC.M.cam.z, 1.5));
    }
    return f;
  }
  const resCount = () => Object.values(S().zones || {}).filter((k) => k === 'res').length;
  // ที่ว่างติดถนนใกล้ศาลาว่าการ ไว้ให้ลากวาดโซนบ้าน: แถว 3 ช่องเลียบถนน (ทุกช่องต้องติดถนน ไม่งั้นชาวเมืองสร้างไม่ได้)
  function pickCells() {
    const s = S(), hall = s.objects.find((o) => o.type === 'hall');
    if (!hall) return null;
    const ok = (x, y) => !G.zoneAt(x, y) && G.canZone('res', x, y) && G.buildable(x, y) && G.zoneServed(x, y, 'res');
    let best = null, bd = 1e9;
    for (const [w, h] of [[3, 1], [1, 3], [2, 1], [1, 2]]) {
      for (let y = hall.y - 12; y <= hall.y + 12; y++) for (let x = hall.x - 12; x <= hall.x + 12; x++) {
        const cells = [];
        let good = true;
        for (let i = 0; i < w && good; i++) for (let j = 0; j < h && good; j++) { if (ok(x + i, y + j)) cells.push([x + i, y + j]); else good = false; }
        if (!good) continue;
        const d = Math.hypot(x + w / 2 - hall.x - 1, y + h / 2 - hall.y - 1);
        if (d < bd) { bd = d; best = cells; }
      }
      if (best) return best;
    }
    return null;
  }
  // คำสั่งซื้อที่ส่งได้ทันที (ถ้ายังไม่มี ป้ามาลีสั่งข้าวสาลี 2 ชิ้น)
  function ensureOrder() {
    const s = S();
    if (s.orders.some((o) => o && G.canFulfill(o))) return;
    const crop = G.count('wheat') >= 2 ? 'wheat' : D.cropIds.find((c) => G.count(c) >= 2);
    if (!crop) return;
    const i = Math.max(0, s.orders.findIndex((o) => !o || o.cd));
    s.orders[i] = { who: 'ป้ามาลี', face: 0, items: [{ id: crop, qty: 2 }], coins: Math.round(D.crops[crop].price * 2 * D.orders.coinBonus), xp: 2 };
    G.markDirty();
  }

  // ---------- ขั้นต่าง ๆ: คืน { say, sub, target, tap, drag, btn, next, back } ----------
  const RUN = {
    plant() {
      const f = theField();
      if (!f) return { next: true };
      const st = G.fieldInfo(f).state;
      if (st === 'growing') return { next: true };
      if (st === 'ready') { S().tut.step = STEPS.indexOf('harvest') - 1; return { next: true }; }
      const b = $('bubble');
      const seedsOpen = FC.UI.selected && FC.UI.selected() === f && b && !b.classList.contains('hidden') && b.querySelector('.seeds');
      if (seedsOpen) {
        const btn = b.querySelector('.seed[data-crop="' + D.FREE_CROP + '"]') || b.querySelector('.seed[data-crop]');
        return { say: 'เลือก "ข้าวสาลี" แล้วปลูกเลย', sub: 'ข้าวสาลีปลูกฟรี และโตเร็วที่สุด', target: elRect(btn, 4) };
      }
      return { say: 'แตะแปลงดินตรงนี้ เพื่อปลูกพืช', sub: 'นี่คือฟาร์มของท่านนายก ปลูกพืชไว้เลี้ยงชาวเมือง', target: fieldRect(f), cam: f };
    },
    grow() {
      const f = theField();
      if (!f) return { next: true };
      const inf = G.fieldInfo(f);
      if (inf.state === 'empty') return { back: true };
      if (inf.state === 'ready') return { next: true };
      return { say: 'ข้าวสาลีกำลังโต รอแป๊บเดียวนะ', sub: `อีก ${inf.left} วินาที · พืชโตเองแม้ปิดเกมไปแล้ว`, target: fieldRect(f), tap: false, cam: f, wait: true };
    },
    harvest() {
      const f = theField();
      if (!f) return { next: true };
      const st = G.fieldInfo(f).state;
      if (st === 'empty') return { next: true };
      if (st === 'growing') return { back: true };
      return { say: 'โตแล้ว! แตะแปลงเพื่อเก็บเกี่ยว', sub: 'ผลผลิตจะบินเข้าโกดังของท่าน', target: fieldRect(f), cam: f };
    },
    order() {
      const s = S(), t = s.tut, k = FC.UI.panelKind();
      if (t.o0 == null) { t.o0 = s.stats.ordersDone; FC.UI.closeBubble(); }
      if (s.stats.ordersDone > t.o0) {
        if (k === 'orders') return { say: 'เยี่ยมมาก! ได้ทั้งเงินและดาว XP', sub: 'ดาว XP ครบแล้วเลเวลอัป · ทุกเช้าได้ XP จาก GDP ของเมืองด้วย · แตะ × เพื่อปิด', target: elRect($('panelClose'), 4) };
        return { next: true };
      }
      ensureOrder();
      if (!s.orders.some((o) => o && G.canFulfill(o))) { if (k === 'orders') FC.UI.closePanel(); return { next: true }; } // ไม่มีของในโกดังพอส่ง (ดูซ้ำ) ข้ามไป
      if (k === 'orders') {
        const i = s.orders.findIndex((o) => G.canFulfill(o));
        const btn = i >= 0 ? document.querySelector('#panelBody [data-fill="' + i + '"]') : null;
        const o = s.orders[i];
        return { say: `${o ? o.who : 'ชาวเมือง'}อยากได้${o ? D.crops[o.items[0].id].name : 'ของ'} แตะ "ส่งของ"`, sub: 'ส่งของตามคำสั่งซื้อ ได้เงินมากกว่าขายในโกดัง', target: elRect(btn, 5) };
      }
      return { say: 'ชาวเมืองมาสั่งของแล้ว แตะ "คำสั่งซื้อ"', sub: 'กระดานคำสั่งซื้อมีคนมาสั่งใหม่เรื่อย ๆ', target: elRect($('btnOrders'), 5) };
    },
    zone() {
      const s = S(), t = s.tut, UI = FC.UI, k = UI.panelKind();
      if (!t.cells) {
        t.cells = pickCells();
        t.z0 = resCount();
        if (!t.cells) return { next: true }; // ไม่มีที่ว่างติดถนน (เมืองใหญ่ที่ดูซ้ำ) ข้ามไป
      }
      const painted = resCount() > t.z0;
      if (painted && !UI.zoning) { if (k === 'shop') UI.closePanel(); return { next: true }; }
      if (painted) return { say: 'วาดโซนบ้านแล้ว! แตะ "เสร็จ"', sub: 'ชาวเมืองจะมาสร้างบ้านในโซนสีเหลืองเอง เมื่อเขามีความสุข', target: elRect($('placeCancel'), 5) };
      if (UI.zoning === 'res') {
        if (!t.looked) { t.looked = true; const c = t.cells[Math.floor(t.cells.length / 2)]; look(c[0] + 0.5, c[1] + 0.5, 1.5); }
        return { say: 'ลากนิ้วบนพื้นตรงนี้ เพื่อวาดโซนบ้าน', sub: 'โซนต้องติดถนน (ชาวเมืองเดินทางได้) และวาดได้ฟรี', target: cellsRect(t.cells), drag: true };
      }
      if (UI.zoning) return { say: 'แตะ "เสร็จ" ก่อนนะ', target: elRect($('placeCancel'), 5) };
      if (k === 'shop') {
        const btn = document.querySelector('#panelBody [data-zone="res"]');
        if (btn && !t.scrolled) { t.scrolled = true; btn.scrollIntoView({ block: 'center' }); }
        return { say: 'แตะ "วาด" ที่โซนที่อยู่อาศัย (สีเหลือง)', sub: 'ท่านนายกวาดโซน ชาวเมืองเป็นคนสร้างบ้านเอง', target: elRect(btn, 5) };
      }
      t.scrolled = false; t.looked = false;
      return { say: 'อยากให้เมืองโต ต้องมีที่สร้างบ้าน แตะ "ร้านค้า"', sub: 'ร้านค้ามีโซน ถนน และของสร้างเมือง', target: elRect($('btnShop'), 5) };
    },
    hall() {
      const k = FC.UI.panelKind();
      if (k === 'hall') {
        return {
          say: 'ศาลาว่าการบอกว่าชาวเมืองพอใจเรื่องไหน', sub: 'เรื่องที่ไม่พอใจจะเป็นสีแดง ให้รีบแก้ · ยิ่งมีความสุข ครอบครัวใหม่ยิ่งย้ายมา',
          target: elRect($('panel'), 2), tap: false, pos: 'bottom',
          btn: ['เข้าใจแล้ว', () => { FC.UI.closePanel(); S().tut.hallSeen = true; }],
        };
      }
      if (S().tut.hallSeen) return { next: true };
      return { say: 'แตะหน้ายิ้มตรงนี้ ดูความสุขของชาวเมือง', sub: 'ความสุขคือหัวใจของเมือง ถ้าต่ำจะโดนประท้วง', target: elRect($('town'), 5) };
    },
    done() {
      const first = !S().tutRewarded;
      return {
        say: 'เก่งมากเลยท่านนายก! พร้อมบริหารเมืองแล้ว',
        sub: (first ? `ป้ามาลีให้รางวัล ${REWARD} เหรียญ · ` : '') + 'ลากเพื่อเลื่อนดูเมือง ใช้สองนิ้วหรือลูกกลิ้งเพื่อซูม',
        btn: [first ? 'รับรางวัล!' : 'เริ่มเล่น!', finish],
      };
    },
  };

  function finish() {
    const s = S();
    if (!s.tutRewarded) {
      s.tutRewarded = true;
      s.coins += REWARD;
      try {
        FC.A.coin();
        const r = rectOf(say.querySelector('.tut-btn'));
        for (let k = 0; k < 6; k++) FC.M.fly('coin', r.left + r.width / 2 + (k - 3) * 12, r.top, 'coins', k * 0.06);
      } catch (e) { /* */ }
    } else { try { FC.A.click(); } catch (e) { /* */ } }
    s.tut.done = true;
    G.markDirty();
    hide();
    if (FC.UI.afterTutorial) FC.UI.afterTutorial();
  }

  // ---------- หน้าจอ ----------
  const HAND = '<svg viewBox="0 0 64 64"><path d="M24 6c3 0 5 2 5 5v18l2-1c2-1 5 0 6 2l1 1 2-1c2-1 5 0 6 2l1 1c2-1 5 0 6 3l1 3v12c0 7-6 13-13 13H33c-5 0-9-3-11-7l-8-15c-1-3 0-5 2-6s5 0 6 2l2 4V11c0-3 2-5 5-5z" fill="#fff" stroke="#5a3a1a" stroke-width="3" stroke-linejoin="round"/></svg>';
  function build() {
    root = document.createElement('div');
    root.id = 'tut';
    root.innerHTML =
      '<div class="tut-dim"></div><div class="tut-spot"></div>' +
      `<div class="tut-hand">${HAND}</div>` +
      '<div class="tut-say"><img class="face" alt=""><div class="tut-body"><small class="tut-step"></small><b class="tut-text"></b><span class="tut-sub"></span>' +
      '<button class="btn green tut-btn" hidden></button></div></div>';
    document.body.appendChild(root);
    dim = root.querySelector('.tut-dim');
    spot = root.querySelector('.tut-spot');
    hand = root.querySelector('.tut-hand');
    say = root.querySelector('.tut-say');
    say.querySelector('img').src = FC.UI.icon('face0');
    say.querySelector('.tut-btn').onclick = () => { if (cur && cur.btn) cur.btn[1](); };
  }
  function hide() {
    if (root) root.classList.add('off');
    cur = null;
  }
  function render(r) {
    if (!root) build();
    root.classList.remove('off');
    cur = r;
    const t = r.target;
    const vis = t && t.width > 0;
    root.classList.toggle('nohole', !vis);
    if (vis) {
      Object.assign(spot.style, { left: t.left + 'px', top: t.top + 'px', width: t.width + 'px', height: t.height + 'px' });
      spot.classList.toggle('still', r.tap === false);
    }
    const showHand = vis && r.tap !== false;
    hand.style.display = showHand ? '' : 'none';
    if (showHand) {
      hand.classList.toggle('drag', !!r.drag);
      const hx = r.drag ? t.left + t.width * 0.25 : t.left + t.width * 0.62, hy = t.top + t.height * (r.drag ? 0.55 : 0.6);
      Object.assign(hand.style, { left: hx + 'px', top: hy + 'px' });
      hand.style.setProperty('--dx', (r.drag ? t.width * 0.5 : 0) + 'px');
    }
    const n = S().tut.step;
    say.querySelector('.tut-step').textContent = n < STEPS.length - 1 ? `สอนเล่น ${n + 1}/${STEPS.length - 1}` : 'สอนเล่นจบแล้ว';
    say.querySelector('.tut-text').textContent = r.say || '';
    say.querySelector('.tut-sub').textContent = r.sub || '';
    const b = say.querySelector('.tut-btn');
    b.hidden = !r.btn;
    if (r.btn) b.textContent = r.btn[0];
    place(vis ? t : null, r.pos);
  }
  // กล่องคำพูดไม่บังเป้าหมาย: ใต้เป้าหมายถ้าพอ → เหนือ → ข้าง ๆ (ซ้าย/ขวา) · ไม่มีเป้าหมาย = กลางจอ · pos 'bottom' = ชิดล่าง
  let ins0 = null;
  function place(t, pos) {
    const Ww = W(), Hh = H(), m = 12;
    if (!ins0) { const pr = document.createElement('div'); pr.style.cssText = 'position:fixed;visibility:hidden;padding:var(--sat) var(--sar) var(--sab) var(--sal)'; root.appendChild(pr); const cs = getComputedStyle(pr); ins0 = [parseFloat(cs.paddingTop) || 0, parseFloat(cs.paddingRight) || 0, parseFloat(cs.paddingBottom) || 0, parseFloat(cs.paddingLeft) || 0]; pr.remove(); }
    const topSafe = 52 + ins0[0], botSafe = m + ins0[2], lSafe = m + ins0[3], rSafe = m + ins0[1];
    let w = Math.min(560, Ww - lSafe - rSafe);
    say.style.width = w + 'px';
    const bh = say.offsetHeight;
    let left = (Ww - w) / 2, top;
    if (!t) top = (Hh - bh) / 2;
    else if (pos === 'bottom') top = Hh - botSafe - bh;
    else if (t.top + t.height + m + bh <= Hh - botSafe) top = t.top + t.height + m;
    else if (t.top - m - bh >= topSafe) top = t.top - m - bh;
    else {
      // ข้าง ๆ เป้าหมาย: ฝั่งที่ที่ว่างมากกว่า
      const spaceL = t.left - m - lSafe, spaceR = Ww - rSafe - (t.left + t.width) - m;
      const sw = Math.max(spaceL, spaceR);
      if (sw >= 230) {
        w = Math.min(460, sw);
        say.style.width = w + 'px';
        left = spaceR >= spaceL ? t.left + t.width + m : t.left - m - w;
        top = Math.max(topSafe, Math.min(Hh - botSafe - say.offsetHeight, t.top + t.height / 2 - say.offsetHeight / 2));
      } else top = t.top + t.height / 2 > Hh / 2 ? topSafe : Hh - botSafe - bh;
    }
    say.style.left = Math.max(lSafe, Math.min(Ww - rSafe - w, left)) + 'px';
    say.style.top = Math.max(4 + ins0[0], top) + 'px';
  }

  // ---------- ลูป ----------
  function tick() {
    requestAnimationFrame(tick);
    if (!G.S || !FC.M || !FC.M.cam) return;
    if (!TUT.active() || paused()) { hide(); return; }
    const s = S();
    if (s.tut.step >= STEPS.length) s.tut.step = STEPS.length - 1;
    let r = RUN[STEPS[s.tut.step]]();
    let guard = 0;
    while ((r.next || r.back) && guard++ < 4) {
      s.tut.step = Math.max(0, Math.min(STEPS.length - 1, s.tut.step + (r.next ? 1 : -1)));
      G.markDirty();
      if (TUT.active() && !paused()) r = RUN[STEPS[s.tut.step]](); else { hide(); return; }
    }
    if (r.next || r.back) return;
    // เป้าหมายบนแผนที่หลุดจอ (เช่นลากเลื่อนจอ) → พากล้องกลับมา
    if (r.cam && !onScreen(r.target)) { look(r.cam.x + 0.5, r.cam.y + 0.5); return; }
    render(r);
  }

  // ---------- กันการแตะที่อื่น ----------
  function inHole(x, y) {
    if (!cur || !cur.target || cur.tap === false) return false;
    const t = cur.target;
    return x >= t.left && x <= t.left + t.width && y >= t.top && y <= t.top + t.height;
  }
  function guard(e) {
    if (!cur || !root || root.classList.contains('off')) return;
    if (e.target && e.target.closest && e.target.closest('.tut-btn')) return;
    if (e.type === 'wheel' || e.type === 'contextmenu' || e.type === 'keydown') { e.preventDefault(); e.stopPropagation(); return; }
    const pt = e.touches ? e.touches[0] : e;
    if (!pt) return;
    const x = FC.APP && FC.APP.px ? FC.APP.px(pt) : pt.clientX, y = FC.APP && FC.APP.py ? FC.APP.py(pt) : pt.clientY;
    if (inHole(x, y)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'pointerdown' && say) { say.classList.remove('nudge'); void say.offsetWidth; say.classList.add('nudge'); }
  }

  TUT.start = function () {
    if (started) return;
    started = true;
    ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick', 'contextmenu', 'wheel'].forEach((t) =>
      window.addEventListener(t, guard, { capture: true, passive: false }));
    requestAnimationFrame(tick);
  };
  // ดูวิธีเล่นอีกครั้ง (ปุ่มในตั้งค่า)
  TUT.replay = function () {
    const s = S();
    s.tut = { step: 0 };
    G.markDirty();
    FC.UI.closePanel();
    FC.UI.closeBubble();
  };
  TUT.step = () => (G.S && G.S.tut ? STEPS[G.S.tut.step] : null);
})();
