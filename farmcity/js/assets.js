// =============================================================
//  Farm City - โหลดภาพสไปรต์ 3D (assets/sprites/*.webp)
//  ถ้าโหลดไม่ได้ เกมจะกลับไปใช้ภาพวาด 2D เดิมโดยอัตโนมัติ
//  อยากเปลี่ยนภาพไหน แค่วางไฟล์ใหม่ชื่อเดิม ขนาดเดิม ทับใน assets/sprites/
// =============================================================
(function () {
  const FC = (window.FC = window.FC || {});
  const A = (FC.ASSETS = { map: new Map(), loaded: 0, total: 0 });

  A.get = (key) => A.map.get(key) || null;

  // หน้ากากความทึบ (1 บิตต่อช่อง) → ตาราง 0/1 ใช้ตอนแตะ: แตะที่โปร่งใสจะทะลุไปของข้างหลัง
  function unpackMask(b64, mg, cell) {
    try {
      const raw = atob(b64), cols = mg[0], rows = mg[1];
      const bits = new Uint8Array(cols * rows);
      for (let i = 0; i < bits.length; i++) bits[i] = (raw.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
      return { c: cell, cols, rows, bits };
    } catch (e) { return null; }
  }

  A.load = function (done) {
    const man = window.FC_SPRITES;
    if (!man || !man.items) { done(); return; }
    const keys = Object.keys(man.items);
    A.total = keys.length;
    const scr = document.getElementById('loading');
    const bar = document.getElementById('loadFill');
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (scr) { scr.classList.add('hide'); setTimeout(() => scr.remove(), 500); }
      done();
    };
    const step = () => {
      A.loaded++;
      if (bar) bar.style.width = Math.round((A.loaded / A.total) * 100) + '%';
      if (A.loaded >= A.total) finish();
    };
    // กันค้าง: ถ้าเน็ตช้ามาก ให้เริ่มเกมก่อน ภาพที่ยังไม่มาใช้แบบ 2D ไปก่อน
    setTimeout(finish, 15000);
    const base = 'assets/sprites/';
    keys.forEach((k) => {
      const it = man.items[k];
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        const b = it.b;
        const e = { cv: img, x0: b[0], y0: b[1], w: b[2] - b[0], h: b[3] - b[1], asset: true };
        if (it.m && it.mg) e.mk = unpackMask(it.m, it.mg, man.mc || 4);
        A.map.set(k, e);
        step();
      };
      img.onerror = step;
      img.src = base + it.f + '?v=' + man.v;
    });
    if (!keys.length) finish();
  };
})();
