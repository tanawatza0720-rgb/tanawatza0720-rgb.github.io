// =============================================================
//  Farm City - โหลดภาพสไปรต์ 3D (assets/sprites/*.webp)
//  ถ้าโหลดไม่ได้ เกมจะกลับไปใช้ภาพวาด 2D เดิมโดยอัตโนมัติ
//  อยากเปลี่ยนภาพไหน แค่วางไฟล์ใหม่ชื่อเดิม ขนาดเดิม ทับใน assets/sprites/
// =============================================================
(function () {
  const FC = (window.FC = window.FC || {});
  const A = (FC.ASSETS = { map: new Map(), loaded: 0, total: 0 });

  // (0.44) ภาพบางชุด (man.lazy เช่น ตึกแถวทุกแบบ) ไม่โหลดตอนเปิดเกม: โหลดตอนเกมขอใช้ครั้งแรก ระหว่างรอวาดแบบ 2D ไปก่อน
  let lazyKeys = null;
  const LAZYING = new Set();
  function addEntry(k, it, img, man) {
    const b = it.b;
    const e = { cv: img, x0: b[0], y0: b[1], w: b[2] - b[0], h: b[3] - b[1], asset: true };
    if (it.m && it.mg) e.mk = unpackMask(it.m, it.mg, man.mc || 4);
    A.map.set(k, e);
  }
  function lazyLoad(key) {
    const man = window.FC_SPRITES;
    if (!man || !man.lazy || LAZYING.has(key)) return;
    if (!lazyKeys) lazyKeys = new Set(man.lazy);
    if (!lazyKeys.has(key) || !man.items[key]) return;
    LAZYING.add(key);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => addEntry(key, man.items[key], img, man);
    img.src = 'assets/sprites/' + man.items[key].f + '?v=' + man.v;
  }
  A.get = (key) => A.map.get(key) || (lazyLoad(key), null);
  A.isLazy = (key) => { const man = window.FC_SPRITES; if (!man || !man.lazy) return false; if (!lazyKeys) lazyKeys = new Set(man.lazy); return lazyKeys.has(key); };
  // (0.37) ภาพแบบมีหิมะ (assets/sprites/snow/) ใช้กับของบนเกาะหิมะ · โหลดตอนใช้ครั้งแรก ระหว่างรอใช้ภาพปกติไปก่อน
  const SNOW = new Map(), SNOWING = new Set();
  let snowKeys = null;
  A.snow = function (key) {
    const e = SNOW.get(key);
    if (e) return e;
    const man = window.FC_SPRITES;
    if (!snowKeys) snowKeys = new Set((man && man.snow) || []);
    if (!snowKeys.has(key) || SNOWING.has(key)) return null;
    const base = A.map.get(key);
    if (!base) return null;
    SNOWING.add(key);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => SNOW.set(key, Object.assign({}, base, { cv: img }));
    img.src = 'assets/sprites/snow/' + man.items[key].f + '?v=' + man.v;
    return null;
  };
  A.snowCount = () => SNOW.size;
  // (0.39) สัตว์ในคอก 3D: แผ่นเดียว assets/animals.webp (โหลดคู่กับภาพอื่น ไม่ต้องรอ · ยังไม่มาก็วาดแบบ 2D เดิม)
  let aniImg = null;
  A.loadAnimals = function () {
    const man = window.FC_ANIMALS;
    if (!man || aniImg) return;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { aniImg = img; };
    img.src = 'assets/animals.webp?v=' + man.v;
  };
  // คืน { img, sx, sy, sw, sh, x0, y0, w, h } (w/h/x0/y0 เป็นพิกเซลโลก) หรือ null
  A.animal = function (key) {
    if (!aniImg) return null;
    const man = window.FC_ANIMALS, f = man.f[key];
    if (!f) return null;
    return { img: aniImg, sx: f[0], sy: f[1], sw: f[2], sh: f[3], x0: f[4], y0: f[5], w: f[2] / man.s, h: f[3] / man.s };
  };

  // (0.42) พืชในแปลง 3D: แผ่นภาพรายชนิด (assets/crops/<ชนิด>.webp) โหลดตอนต้องวาดชนิดนั้นครั้งแรก · ระหว่างรอใช้ภาพ 2D เดิม
  const cropImg = {};
  // คืน { img, sx, sy, sw, sh, x0, y0, w, h } (พิกเซลโลกจากมุมบนของช่อง · ฐานต้นที่ความสูง 0) หรือ null
  A.crop = function (crop, frame, v) {
    const man = window.FC_CROPS;
    if (!man || !man.c || !man.c[crop]) return null;
    let st = cropImg[crop];
    if (!st) {
      st = cropImg[crop] = { img: null };
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => { st.img = img; };
      img.onerror = () => { st.bad = true; };
      img.src = 'assets/crops/' + crop + '.webp?v=' + man.v;
    }
    if (!st.img) return null;
    const f = man.c[crop][frame + '|' + v];
    if (!f) return null;
    return { img: st.img, sx: f[0], sy: f[1], sw: f[2], sh: f[3], x0: f[4], y0: f[5], w: f[2] / man.s, h: f[3] / man.s };
  };

  // (0.17.5–0.18.5) ไอคอนวาดใหม่ด้วย Canva AI / Gemini (assets/icons/ui/<id>.webp) ใช้แทนไอคอนที่วาดด้วยโค้ด · ครบ 104 รูปตั้งแต่ 0.18.5 (รูปวาดด้วยโค้ดยังอยู่ ใช้ตอนโหลดรูปไม่ได้)
  // เพิ่มไอคอนใหม่: วางไฟล์ชื่อเดียวกับ id ไอคอน แล้วเติมชื่อในรายการนี้ · เปลี่ยนภาพแล้วเพิ่มเลข ICON_V
  const ICON_V = '1';
  const ICON_IDS = ('bench clinic college coop field firestation flowers football gasplant hedge hospital hydro lock park ' +
    'playground police policebox priceboard recycle road school solar temple trashbank tree turbine unroad waterplant ' +
    'watertower well zone_com zone_erase zone_farm zone_ind zone_live zone_res ' +
    // (0.17.6) ไอคอนนอกร้านค้า วาดเพิ่มทีละกลุ่ม (รายการที่ยังเหลืออยู่ในคู่มือหัวข้อ 1)
    'coin xp wheat corn carrot soybean sugarcane cotton egg pork fish milk cloth clothing ' +
    // (0.18.1) กลุ่ม C สัตว์ คอก และคน
    'chicken pig cow pen_chicken pen_pig pen_fish pen_cow pen rancher farmer ' +
    // (0.18.2–0.18.3) กลุ่ม D หน้าชาวเมือง: face0 จาก Canva · face1–7 จาก Gemini (เจ้าของเกมสั่งเอง)
    'face0 face1 face2 face3 face4 face5 face6 face7 ' +
    // (0.18.4) กลุ่ม E อารมณ์ + F บริการ/เหตุการณ์ (Gemini)
    'happy okay sad angry health sick safety clean theft fire water power baby osm apor people trash sun ' +
    // (0.18.5) กลุ่ม G ปุ่ม + H อาคาร (Gemini) → ครบทุกไอคอนในเกมแล้ว
    'barn board shop market gear sound mute cloud device hall house lot plot mill textile shophouse condo rock ' +
    // (0.45) ไอคอนของใหม่ตั้งแต่ 0.20 ที่เคยเป็นรูปวาดด้วยโค้ด (Canva · คำสั่งใน studio/canva_icons/prompts.txt)
    'trophy news seafood fishery port ship chat coffee electric highway office mall stadium amusement university airport ' +
    'citytower dis_flood dis_storm dis_drought dis_locust dis_smog ' +
    // (0.45.1) 10 รูปสุดท้าย → ไอคอนทั้งเกมเป็นรูปภาพครบแล้ว
    'heart fix shield bridge pump weather reservoir agrilab station cruise').split(' ');
  A.iconIds = ICON_IDS;
  A.icons = new Map();
  A.icon = (id) => A.icons.get(id) || null;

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
    const lz = new Set(man.lazy || []);
    const keys = Object.keys(man.items).filter((k) => !lz.has(k));
    A.total = keys.length + ICON_IDS.length;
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
    A.loadAnimals();
    // กันค้าง: ถ้าเน็ตช้ามาก ให้เริ่มเกมก่อน ภาพที่ยังไม่มาใช้แบบ 2D ไปก่อน
    setTimeout(finish, 15000);
    const base = 'assets/sprites/';
    keys.forEach((k) => {
      const it = man.items[k];
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        addEntry(k, it, img, man);
        step();
      };
      img.onerror = step;
      img.src = base + it.f + '?v=' + man.v;
    });
    ICON_IDS.forEach((id) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => { A.icons.set(id, img); step(); };
      img.onerror = step; // โหลดไม่ได้ก็ใช้ไอคอนที่วาดด้วยโค้ดแทน
      img.src = 'assets/icons/ui/' + id + '.webp?v=' + ICON_V;
    });
    if (!keys.length && !ICON_IDS.length) finish();
  };
})();
