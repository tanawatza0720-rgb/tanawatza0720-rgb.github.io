// =============================================================
//  Farm City - ชาวเมืองที่เดินไปมา (พฤติกรรมและคำพูด)
//  (0.22) ล็อกอินอยู่: AI เขียนคำพูดของแต่ละคน + บทสนทนาระหว่างชาวเมือง (js/ai.js) · ไม่มีบทจาก AI = ใช้ประโยคด้านล่าง
// =============================================================
(function () {
  const D = FC.D, G = FC.G, TC = D.town;
  const T = (FC.T = {});
  const vs = new Map();
  const SPEED = 0.8; // ช่องต่อวินาที (0.16 เดินช้าลง เดิม 1.5)
  const PACE = 1.6;  // (0.16) ยืนเล่น/พักบ้านนานขึ้น เมืองดูสบาย ๆ

  const LINES = {
    happy: ['เมืองเราน่าอยู่จัง', 'วันนี้อากาศดีนะ', 'ตลาดของเยอะดี!', 'ขอบคุณนายกนะ!', 'อยากชวนญาติมาอยู่ด้วย', 'ผักสดอร่อยมาก', 'บ้านใหม่สวยจัง'],
    ok: ['สวัสดีจ้า', 'วันนี้จะทำอะไรดีนะ', 'ไปตลาดก่อนนะ', 'ฟาร์มของนายกสวยดี', 'เดินเล่นสักหน่อย'],
    food: ['หิวจัง...', 'ตลาดไม่ค่อยมีของเลย', 'ของกินไม่พอแล้วนะ'],
    price: ['ผักแพงขึ้นอีกแล้ว', 'ค่าครองชีพสูงจัง', 'ของแพงแบบนี้ไม่ไหวนะ'],
    farm: ['ชาวนาขาดทุนหนักเลย', 'ราคาพืชตกแบบนี้อยู่ไม่ได้', 'ช่วยพยุงราคาพืชผลหน่อย'],
    tax: ['ภาษีแพงไปนะ', 'เงินไม่พอใช้แล้ว', 'ลดภาษีหน่อยได้ไหม'],
    beauty: ['เมืองดูโล่ง ๆ นะ', 'อยากได้สวนดอกไม้', 'อยากมีม้านั่งไว้นั่งเล่น'],
    water: ['น้ำไม่พอใช้เลย', 'บ่อน้ำคิวยาวมาก', 'ขอบ่อน้ำเพิ่มได้ไหม'],
    jobs: ['หางานทำไม่ได้เลย', 'คนว่างงานเยอะจัง', 'อยากมีงานทำบ้าง'],
    health: ['ช่วงนี้คนป่วยกันเยอะ', 'อยากมีหมอใกล้บ้าน', 'ป่วยทีต้องหยุดงานที'],
    safety: ['ช่วงนี้ขโมยชุมจัง', 'กลัวบ้านโดนงัด', 'อยากมีตำรวจมาตรวจแถวนี้', 'กลัวไฟไหม้จัง'],
    clean: ['ขยะเต็มข้างทางเลย', 'กลิ่นขยะแรงมาก', 'อยากมีที่ทิ้งขยะดี ๆ'],
    housing: ['โตแล้วยังไม่มีบ้านของตัวเองเลย', 'อยากแยกบ้านจัง', 'ไม่มีที่ว่างให้สร้างบ้านแล้ว'],
    leisure: ['อยากมีที่เดินเล่นแถวบ้าน', 'เด็ก ๆ ไม่มีที่วิ่งเล่นเลย', 'อยากมีสวนสาธารณะ'],
    edu: ['ลูกยังไม่มีโรงเรียนใกล้บ้าน', 'อยากให้ลูกได้เรียนหนังสือ', 'ขอโรงเรียนให้เด็ก ๆ หน่อย'],
    clothing: ['เสื้อผ้าเก่าจนขาดแล้ว', 'ตลาดไม่มีเสื้อผ้าขายเลย', 'อยากได้เสื้อตัวใหม่จัง', 'ไม่มีชุดใหม่ใส่ไปงานวัด'],
    power: ['บ้านไม่มีไฟฟ้าใช้เลย', 'กลางคืนมืดมาก', 'อยากเปิดพัดลมจัง ร้อน', 'ไฟฟ้าไปไม่ถึงบ้านฉัน', 'ต้องจุดเทียนอ่านหนังสือ'],
  };
  // พูดถึงการเวนคืน (0.14): จ่ายตามที่ขอ = พอเข้าใจ · กดราคา = ไม่พอใจ
  const EXPRO = ['ได้ข่าวว่ามีบ้านโดนเวนคืน', 'ไม่รู้บ้านเราจะโดนเวนคืนไหมนะ', 'เวนคืนก็จ่ายให้คุ้มหน่อยนะ', 'สงสารครอบครัวที่ต้องย้ายบ้าน'];
  const EXPRO_ANGRY = ['กดราคาค่าเวนคืนแบบนี้ไม่ไหวนะ', 'เวนคืนแล้วยังต่อราคาอีก', 'รัฐไม่เห็นใจชาวบ้านเลย'];
  // คนว่างงานบ่นเบา ๆ (บอกผู้เล่นทางอ้อมว่าเมืองต้องการงานเพิ่ม)
  const JOBLESS = ['มีงานให้ทำบ้างไหมนะ', 'ยังหางานไม่ได้เลย', 'อยากไปทำนาหรือทำงานโรงสีจัง', 'ว่างงานมาหลายวันแล้ว'];
  T.joblessLine = () => pick(JOBLESS);
  // (0.21) คำพูดตามอาชีพ (ตามที่ทำงาน · ชุดดูได้ที่ R.lookOf) · ไม่มีในนี้ = ใช้ตามชุด
  const WORK = {
    mill: ['ข้าวเปลือกมาเต็มโรงสีเลย', 'สีข้าววันนี้หลายกระสอบ', 'ใส่หมวกนิรภัยทุกครั้งนะ'],
    textile: ['ทอผ้าลายใหม่สวยมาก', 'ฝ้ายวันนี้เนื้อดีจัง', 'เสื้อผ้าล็อตใหม่เสร็จแล้ว'],
    waterplant: ['น้ำประปาสะอาดพร้อมใช้', 'เช็กท่อน้ำก่อนนะ', 'ประหยัดน้ำกันด้วยนะ'],
    coop: ['สหกรณ์ช่วยชาวนาได้เยอะ', 'วันนี้รับสมัครสมาชิกใหม่', 'ปุ๋ยราคาถูกที่สหกรณ์นะ'],
    college: ['นักศึกษาตั้งใจเรียนดีจัง', 'วันนี้สอนวิชาเกษตร', 'เรียนจบแล้วหางานง่ายขึ้นนะ'],
  };
  const LOOK = {
    doctor: ['วันนี้คนไข้เยอะจัง', 'อย่าลืมล้างมือนะ', 'พักผ่อนให้พอนะครับ', 'ตรวจคนไข้เสร็จ ขอไปกินข้าวก่อน'],
    nurse: ['วัดไข้ก่อนนะคะ', 'ดื่มน้ำเยอะ ๆ นะ', 'วันนี้ฉีดยาไปหลายคนเลย', 'ใครไม่สบายมาหาได้เลยนะ'],
    police: ['ระวังขโมยนะครับ', 'ล็อกประตูบ้านด้วยนะ', 'ตรวจตราแถวนี้อยู่ ไม่ต้องห่วง', 'ขับรถช้า ๆ นะครับ'],
    fire: ['ระวังไฟนะครับ', 'อย่าเผาขยะใกล้บ้านนะ', 'ซ้อมดับเพลิงทุกเช้าเลย', 'ปิดแก๊สก่อนออกจากบ้านนะ'],
    teacher: ['เด็ก ๆ ตั้งใจเรียนดีจัง', 'วันนี้สอนเลขสนุกมาก', 'ตรวจการบ้านอีกกองใหญ่เลย'],
    officer: ['งานเอกสารเยอะจัง', 'มีอะไรให้ช่วยบอกได้นะ', 'บ่ายนี้ประชุมกับท่านนายก'],
    vendor: ['ผักสด ๆ มาแล้วจ้า', 'ซื้อของหน่อยไหมจ๊ะ', 'วันนี้ขายดีจัง'],
    shop: ['ร้านเปิดแล้วจ้า', 'แวะมาอุดหนุนหน่อยนะ', 'ลูกค้าเยอะดีวันนี้'],
    worker: ['ทำงานกะเช้า เหนื่อยแต่สนุก', 'โรงงานงานเยอะดี', 'ใส่หมวกนิรภัยทุกครั้งนะ'],
    power: ['ไฟฟ้าพอใช้ทั้งเมือง', 'เช็กเครื่องปั่นไฟก่อนนะ', 'ระวังไฟฟ้าดูดนะ'],
    sanit: ['แยกขยะก่อนทิ้งนะ', 'เมืองสะอาดน่าอยู่', 'ขวดพลาสติกขายได้นะ'],
    student: ['ไปโรงเรียนแล้วนะ', 'ครูใจดีมาก', 'พักเที่ยงไปเล่นกันเถอะ', 'การบ้านเยอะจัง'],
  };
  T.workLine = function (c) {
    const look = FC.R.lookOf ? FC.R.lookOf(c) : null;
    if (!look) return null;
    const own = c && !c.kid && WORK[c.job];
    return pick(own && Math.random() < 0.6 ? own : LOOK[look]);
  };
  const PROTEST = {
    food: 'เราต้องการอาหาร!', tax: 'ลดภาษีเดี๋ยวนี้!', beauty: 'เมืองต้องน่าอยู่กว่านี้!', water: 'ขอน้ำสะอาด!',
    price: 'ของแพงเกินไปแล้ว!', farm: 'ช่วยชาวนาด้วย!', jobs: 'เราต้องการงาน!', health: 'ขอหมอด้วย!',
    safety: 'เราต้องการความปลอดภัย!', clean: 'เก็บขยะด้วย!', housing: 'ขอที่สร้างบ้าน!', leisure: 'ขอที่พักผ่อน!', edu: 'ขอโรงเรียน!', clothing: 'ขอเสื้อผ้าใหม่!', power: 'ขอไฟฟ้าเข้าบ้าน!', none: 'นายกช่วยด้วย!',
  };
  const SIGNS = { food: 'หิว!', tax: 'ลดภาษี!', beauty: 'ขอสวน!', water: 'ขอน้ำ!', price: 'ของแพง!', farm: 'ประกันราคา!', jobs: 'ขอมีงาน!', health: 'ขอหมอ!', safety: 'ขอตำรวจ!', clean: 'ขยะล้น!', housing: 'ขอบ้าน!', leisure: 'ขอสวน!', edu: 'ขอโรงเรียน!', clothing: 'ขอเสื้อผ้า!', power: 'ขอไฟฟ้า!', none: 'ช่วยด้วย!' };
  T.SIGNS = SIGNS;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const key = (x, y) => x + ',' + y;
  const eq = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];

  // ชาวนาเดินบนคันนา (ที่ดินทำกิน) ได้ด้วย · คนเลี้ยงสัตว์เดินเข้าคอกได้ (0.15)
  const isPlot = (x, y) => { const o = G.objAt(x, y); return !!o && (o.type === 'plot' || o.type === 'pen'); };
  function roadNbrs(x, y, farm) {
    const out = [];
    const ok = farm ? (a, b) => G.isWalk(a, b) || isPlot(a, b) : G.isWalk;
    if (ok(x + 1, y)) out.push([x + 1, y]);
    if (ok(x - 1, y)) out.push([x - 1, y]);
    if (ok(x, y + 1)) out.push([x, y + 1]);
    if (ok(x, y - 1)) out.push([x, y - 1]);
    return out;
  }
  function bfs(start, isGoal, limit, farm) {
    const q = [start];
    const prev = new Map([[key(start[0], start[1]), null]]);
    let n = 0;
    while (q.length) {
      const cur = q.shift();
      if (isGoal(cur[0], cur[1])) {
        const path = [];
        let c = cur;
        while (c) { path.unshift(c); c = prev.get(key(c[0], c[1])); }
        return path;
      }
      if (++n > (limit || 3000)) break;
      for (const nb of roadNbrs(cur[0], cur[1], farm)) {
        const k = key(nb[0], nb[1]);
        if (!prev.has(k)) { prev.set(k, cur); q.push(nb); }
      }
    }
    return null;
  }
  // ช่องถนนที่อยู่ติดอาคาร (ใช้เป็นประตู)
  function doorTile(o) {
    if (!o) return null;
    const n = G.size(o.type), c = [];
    for (let i = 0; i < n; i++) c.push([o.x + n, o.y + i], [o.x + i, o.y + n], [o.x - 1, o.y + i], [o.x + i, o.y - 1]);
    return c.find(([x, y]) => G.isPath(x, y)) || null;
  }
  T.doorTile = doorTile;
  const find = (type) => G.S.objects.find((o) => o.type === type);

  function spots() {
    const hall = find('hall');
    const d = doorTile(hall);
    if (!d) return [];
    const out = [d];
    const seen = new Set([key(d[0], d[1])]);
    let frontier = [d];
    for (let r = 0; r < 2; r++) {
      const nx = [];
      frontier.forEach(([x, y]) => roadNbrs(x, y).forEach((p) => {
        const k = key(p[0], p[1]);
        if (!seen.has(k)) { seen.add(k); out.push(p); nx.push(p); }
      }));
      frontier = nx;
    }
    return out;
  }

  // ---------------- สร้าง/ลบตัวละครตามข้อมูลชาวเมือง ----------------
  function sync() {
    const alive = new Set();
    G.S.citizens.forEach((c) => {
      if (!G.homeReady(c)) return;
      alive.add(c.id);
      if (vs.has(c.id)) { const v = vs.get(c.id); v.c = c; v.kid = c.kid; return; }
      const home = G.byId(c.home);
      const d = doorTile(home) || (G.S.paths[0] || [0, 0]);
      vs.set(c.id, {
        id: c.id, c, face: c.face, kid: c.kid, shirt: c.shirt,
        tile: d.slice(), path: null, seg: 0, prog: 0,
        ox: (Math.random() - 0.5) * 0.34, oy: (Math.random() - 0.5) * 0.34,
        gx: d[0] + 0.5, gy: d[1] + 0.5, dir: 0, moving: false,
        seed: Math.random(), state: 'idle', wait: Math.random() * 3,
        bubble: null, nextTalk: 3 + Math.random() * 10, sign: null,
      });
    });
    for (const id of [...vs.keys()]) if (!alive.has(id)) vs.delete(id);
  }
  T.sync = sync;

  function goTo(v, target) {
    if (!target || eq(v.tile, target)) return false;
    const farm = v.c && (v.c.job === 'farmer' || v.c.job === 'rancher') || isPlot(v.tile[0], v.tile[1]);
    const p = bfs(v.tile, (x, y) => x === target[0] && y === target[1], 3000, farm);
    if (!p || p.length < 2) return false;
    v.path = p; v.seg = 0; v.prog = 0; v.moving = true;
    return true;
  }
  // ที่พักผ่อนใกล้บ้าน (สนามเด็กเล่นสำหรับเด็ก สวน สนามฟุตบอล วัด)
  function funNear(v) {
    const home = v.c && G.byId(v.c.home);
    if (!home) return null;
    const list = G.S.objects.filter((o) => D.leisure.includes(o.type) && (!v.kid || o.type !== 'football') && (v.kid || o.type !== 'playground') && G.covers(o, home.x, home.y));
    return list.length ? doorTile(pick(list)) : null;
  }
  function wander(v) {
    const near = G.S.paths.concat(G.S.pier || []).filter(([x, y]) => Math.abs(x - v.tile[0]) + Math.abs(y - v.tile[1]) <= 9);
    if (near.length) goTo(v, pick(near));
  }

  T.say = function (id, s, dur, warn) {
    const v = vs.get(id);
    if (!v) return;
    v.bubble = { s, t0: T.t || 0, dur: dur || 3.2, warn: !!warn };
  };
  function lineFor(mood, worst) {
    const ex = G.exproRecent ? G.exproRecent() : [];
    if (ex.length && mood !== 'happy' && Math.random() < 0.4) return pick(ex.some((e) => e.k !== 'fair') ? EXPRO_ANGRY : EXPRO);
    if (mood === 'happy') return pick(LINES.happy);
    if ((mood === 'complain' || mood === 'protest') && worst) return pick(LINES[worst]);
    return pick(LINES.ok);
  }
  T.thought = function (cid) {
    const mood = G.mood(), worst = G.worstFactor();
    if (mood === 'protest') return worst === 'housing' && G.exproRecent && G.exproRecent().length ? 'หยุดเวนคืน!' : PROTEST[worst || 'none'];
    const v = vs.get(cid), ai = FC.AI && v && Math.random() < 0.6 ? FC.AI.lineFor(v.c) : null; // (0.22)
    return ai || lineFor(mood, worst);
  };

  // ---------------- (0.22) บทสนทนาจาก AI: คนหนึ่งยืนรอ อีกคนเดินมาหา แล้วคุยสลับกัน ----------------
  let talk = null, talkWait = 10;
  const free = (v) => v && v.c && !v.talk && v.state !== 'home' && v.state !== 'atwork' && v.state !== 'hospital' && v.state !== 'protest' && !v.working && !G.isSick(v.c);
  const near = (a, b) => Math.hypot(a.gx - b.gx, a.gy - b.gy);
  function endTalk() {
    if (!talk) return;
    [talk.va, talk.vb].forEach((v) => { if (v) { v.talk = null; v.wait = 1 + Math.random() * 2; v.nextTalk = Math.max(v.nextTalk, 8); } });
    talk = null;
  }
  T.talking = () => talk;
  T.talkSoon = () => { talkWait = 0; }; // ใช้ในชุดทดสอบ
  T.endTalk = endTalk;
  function updateTalk(dt, t, mood, bedNow) {
    if (talk) {
      const { va, vb } = talk;
      const gone = !vs.has(va.id) || !vs.has(vb.id) || mood === 'protest' || bedNow || G.isSick(va.c) || G.isSick(vb.c)
        || ['home', 'atwork', 'hospital'].includes(va.state) || ['home', 'atwork', 'hospital'].includes(vb.state);
      if (gone) { endTalk(); return; }
      talk.t += dt;
      if (talk.phase === 'meet') {
        // คนแรกเดินช่องที่ค้างอยู่ให้จบแล้วหยุดรอ → อีกคนเดินมาที่ช่องข้าง ๆ
        if (!va.path && !talk.spot) talk.spot = roadNbrs(va.tile[0], va.tile[1]).find((p) => !eq(p, va.tile)) || va.tile.slice();
        if (talk.spot && !va.path && !vb.path && near(va, vb) <= 1.6) { talk.phase = 'chat'; talk.t = 0; talk.i = -1; talk.next = 0; }
        else if (talk.spot && !vb.path && !goTo(vb, talk.spot)) { endTalk(); return; }
        else if (talk.t > 30) { endTalk(); return; }
      }
      if (talk.phase === 'chat') {
        // หันหน้าเข้าหากัน
        va.dir = Math.sign((vb.gx - va.gx) - (vb.gy - va.gy)) || 1; vb.dir = -va.dir;
        talk.next -= dt;
        if (talk.next <= 0) {
          talk.i++;
          const L = talk.tk.lines[talk.i];
          if (!L) { endTalk(); return; }
          const who = L.who === 'a' ? va : vb;
          const dur = Math.min(4.6, 2.2 + L.text.length * 0.05);
          T.say(who.id, L.text, dur);
          talk.next = dur + 0.25;
        }
      }
      return;
    }
    talkWait -= dt;
    if (talkWait > 0 || !FC.AI || mood === 'protest' || bedNow) return;
    talkWait = 14 + Math.random() * 12;
    const tk = FC.AI.nextTalk((q) => {
      const a = vs.get(q.a), b = vs.get(q.b);
      return free(a) && free(b) && near(a, b) < 9; // สองคนอยู่นอกบ้าน ไม่ได้ทำงาน และอยู่ใกล้กัน (เดินมาหาไม่เกินราว 10 วินาที)
    });
    if (!tk) return;
    const va = vs.get(tk.a), vb = vs.get(tk.b);
    talk = { tk, va, vb, spot: null, phase: 'meet', t: 0 };
    va.talk = vb.talk = talk;
    va.wait = 99;
    // กำลังเดินอยู่: เดินช่องที่ค้างให้จบแล้วหยุด (ไม่วาร์ป) · ยกเลิกการกลับบ้าน (คุยเสร็จค่อยไปต่อ)
    [va, vb].forEach((v) => { if (v.path) v.path = v.path.slice(0, Math.min(v.path.length, v.seg + 2)); v.goingHome = false; });
    FC.AI.talkDone(tk);
  }

  // ชาวนาไปทำงานที่แปลงช่วงเช้าถึงบ่าย (สลับไปดูอีกแปลงตอนสาย)
  let plotsBy = new Map(), pensBy = new Map();
  function workPlot(v, town) {
    if (!v.c || (v.c.job !== 'farmer' && v.c.job !== 'rancher')) return null;
    const p = town.time / D.DAY_LEN;
    if (p < 0.04 || p > 0.62) return null;
    if (v.c.job === 'rancher') { const pen = pensBy.get(v.id); return pen && !pen.idle ? pen : null; } // (0.15) ไปดูแลสัตว์ที่คอก
    const list = (plotsBy.get(v.id) || []).filter((o) => o.crop);
    if (!list.length) return null;
    return list[Math.floor(p * 4) % list.length];
  }
  T.workPlot = (v) => workPlot(v, G.S.town);
  // คนมีงาน (ศาลาว่าการ ตลาด สหกรณ์ โรงสี): เดินไปทำงานช่วงเช้าถึงบ่าย แล้วเข้าไปในอาคาร
  function workShift(v, town) {
    if (v.kid && v.c && v.c.school && v.workFail !== town.day) {
      // เด็กไปโรงเรียนช่วงสายถึงบ่าย (0.12)
      const p = town.time / D.DAY_LEN, s0 = 0.08 + v.seed * 0.06;
      if (p < s0 || p > s0 + 0.36) return null;
      const sc = G.byId(v.c.school);
      return sc && sc.type === 'school' ? sc : null;
    }
    if (!v.c || !v.c.work || v.kid || v.workFail === town.day) return null;
    const p = town.time / D.DAY_LEN;
    const s0 = 0.05 + v.seed * 0.1;
    if (p < s0 || p > s0 + 0.42) return null;
    const o = G.byId(v.c.work);
    if (!o || (o.b && o.b > town.clock)) return null;
    return o;
  }
  function sayPlan(v, town) {
    if (v.saidDay === town.day) return;
    v.saidDay = town.day;
    const e = G.S.econ, s = e && e.says ? e.says.find((q) => q.cid === v.id) : null;
    if (s) T.say(v.id, s.text, 4.2);
  }

  // ---------------- ทุกเฟรม ----------------
  T.update = function (dt, t) {
    T.t = t;
    sync();
    T.updateCars(dt);
    const town = G.S.town;
    plotsBy = new Map(); pensBy = new Map();
    G.S.objects.forEach((o) => {
      if (o.type === 'pen' && o.owner) pensBy.set(o.owner, o);
      if (o.type !== 'plot' || !o.owner) return;
      if (!plotsBy.has(o.owner)) plotsBy.set(o.owner, []);
      plotsBy.get(o.owner).push(o);
    });
    const mood = G.mood();
    const worst = mood === 'protest' || mood === 'complain' ? G.worstFactor() : null;
    const marketDoor = doorTile(find('market'));
    const festDoor = G.festivalToday && G.festivalToday() ? doorTile(find('temple')) : null;
    const plaza = mood === 'protest' ? spots() : null;
    const bedNow = G.bedtime ? G.bedtime() : false;
    updateTalk(dt, t, mood, bedNow); // (0.22)
    let idx = 0;
    vs.forEach((v) => {
      const myIdx = idx++;
      const buy = town.buys.find((b) => b.cid === v.id && !b.done);
      const cbuy = (town.cbuys || []).find((b) => b.cid === v.id && !b.done); // ไปซื้อเสื้อผ้า (0.13)
      // ป่วย (0.10): ไม่ไปทำงาน ไม่ไปตลาด ไม่ไปประท้วง พักที่บ้าน หรือไปนอนโรงพยาบาล
      const sick = !!(v.c && G.isSick(v.c));
      const hosp = sick && v.c.care === 'hospital' ? find('hospital') : null;
      const wantMarket = !sick && ((!!buy && buy.t - town.time < 26) || (!!cbuy && cbuy.t - town.time < 26)); // เดินช้าลง ออกจากบ้านเร็วขึ้น
      const job = mood === 'protest' || sick ? null : workPlot(v, town);
      const shift = mood === 'protest' || sick ? null : workShift(v, town);
      v.mood = sick ? 'sick' : mood === 'protest' || mood === 'complain' ? 'sad' : 'ok';
      const bed = bedNow && !(sick && hosp) && !wantMarket; // (0.16) ดึกแล้ว นอนที่บ้าน

      if (v.state === 'home') {
        v.wait -= dt;
        if (sick && !hosp) { v.rest = true; return; } // นอนพักอยู่บ้าน
        if (bed) { v.rest = false; v.wait = Math.max(v.wait, 1 + Math.random() * 4); return; } // (0.16) หลับอยู่ ตื่นตอนเช้า
        if (v.rest) { v.rest = false; v.wait = Math.min(v.wait, 1 + Math.random() * 3); } // หายแล้ว ออกมาได้
        if (!sick && v.wait > 0 && !wantMarket && mood !== 'protest' && !job && !shift) return;
        v.state = 'idle';
        v.wait = 0;
      }
      if (v.state === 'hospital') {
        if (sick) return; // นอนโรงพยาบาลอยู่
        v.state = 'idle';
        v.wait = 0.5;
      }
      if (v.state === 'atwork') {
        if (shift && !wantMarket) return; // ทำงานอยู่ในอาคาร
        v.state = 'idle';
        v.wait = 0.3;
      }

      if (v.path) {
        v.prog += dt * SPEED;
        while (v.path && v.prog >= 1) {
          v.prog -= 1;
          v.seg++;
          v.tile = v.path[v.seg].slice();
          if (v.seg >= v.path.length - 1) {
            v.path = null; v.moving = false; v.prog = 0;
            if (v.goingHome) { v.goingHome = false; v.state = 'home'; v.wait = (6 + Math.random() * 8) * PACE; }
          }
        }
      }
      if (v.path) {
        const a = v.path[v.seg], b = v.path[v.seg + 1];
        const dx = b[0] - a[0], dy = b[1] - a[1];
        v.gx = a[0] + dx * v.prog + 0.5 + v.ox;
        v.gy = a[1] + dy * v.prog + 0.5 + v.oy;
        v.dir = Math.sign(dx - dy);
      } else {
        v.moving = false;
        v.gx = v.tile[0] + 0.5 + v.ox;
        v.gy = v.tile[1] + 0.5 + v.oy;
        v.working = false;
        if (sick) {
          // ป่วย: ไปโรงพยาบาล (ถ้ามี) หรือกลับบ้านไปนอนพัก
          v.sign = null;
          const dest = hosp ? doorTile(hosp) : doorTile(G.byId(v.c.home));
          if (dest && eq(v.tile, dest)) { v.state = hosp ? 'hospital' : 'home'; v.rest = true; v.wait = 3; v.bubble = null; }
          else if (dest && !v.path) { if (goTo(v, dest) && !hosp) v.goingHome = true; }
          else if (!dest) { v.state = 'home'; v.rest = true; v.wait = 3; }
        } else if (bed) {
          // (0.16) ดึกแล้ว กลับบ้านนอน (ประท้วง/เดินเล่นต่อพรุ่งนี้)
          v.sign = null;
          const home = doorTile(G.byId(v.c.home));
          if (home && eq(v.tile, home)) { v.state = 'home'; v.wait = 3; v.bubble = null; }
          else if (home && !v.path) { if (goTo(v, home)) v.goingHome = true; else v.state = 'home'; }
          else if (!home) v.state = 'home';
        } else if (mood === 'protest' && plaza && plaza.length) {
          const spot = plaza[myIdx % plaza.length];
          v.sign = SIGNS[worst || 'none'];
          if (!goTo(v, spot)) v.state = 'protest';
          else v.state = 'idle';
        } else {
          v.sign = null;
          if (v.state === 'protest') { v.state = 'idle'; v.wait = Math.random() * 2; }
          v.wait -= dt;
          if (v.talk) {
            // (0.22) กำลังคุยกับเพื่อนบ้าน ยืนรอ/ยืนคุย (คนที่เดินมาหา ตัวจัดการบทสนทนาสั่งเดินเอง)
          } else if (wantMarket && marketDoor && !eq(v.tile, marketDoor)) {
            goTo(v, marketDoor);
          } else if (shift) {
            const d = doorTile(shift);
            if (d && eq(v.tile, d)) { v.state = 'atwork'; v.bubble = null; }
            else if (!d || !goTo(v, d)) v.workFail = town.day; // ไปไม่ถึง วันนี้เดินเล่นแทน
          } else if (job) {
            // ทำนา: ยืนในแปลง ก้ม ๆ เงย ๆ ใช้จอบ
            if (eq(v.tile, [job.x, job.y])) {
              v.working = true;
              v.dir = 1;
              sayPlan(v, town);
            } else goTo(v, [job.x, job.y]);
            v.wait = 0.5 + Math.random();
          } else if (isPlot(v.tile[0], v.tile[1])) {
            // เลิกงานแล้ว เดินออกจากแปลงไปถนน
            const out = bfs(v.tile, (x, y) => G.isWalk(x, y), 400, true);
            if (out && out.length > 1) { v.path = out; v.seg = 0; v.prog = 0; v.moving = true; }
          } else if (v.wait <= 0) {
            const r = Math.random();
            const fest = festDoor && town.time / D.DAY_LEN > 0.5 ? festDoor : null;
            const fun = r < 0.3 ? funNear(v) : null;
            if (fest && Math.random() < 0.7) { if (!eq(v.tile, fest)) goTo(v, fest); }
            else if (fun) goTo(v, fun);
            else if (r < 0.55) wander(v);
            else if (r < 0.72) goTo(v, pick([marketDoor, doorTile(find('hall'))].filter(Boolean)));
            else if (r < 0.86) {
              const home = doorTile(G.byId(v.c.home));
              if (home && eq(v.tile, home)) { v.state = 'home'; v.wait = (6 + Math.random() * 8) * PACE; }
              else if (home && goTo(v, home)) v.goingHome = true;
            }
            v.wait = (1.5 + Math.random() * 3.5) * PACE;
          }
        }
      }

      // พูดเป็นระยะ
      v.nextTalk -= dt;
      if (v.nextTalk <= 0 && v.state !== 'home' && v.state !== 'atwork' && v.state !== 'hospital' && !v.talk) {
        v.nextTalk = (mood === 'protest' ? 6 : 14) + Math.random() * 18;
        const ai = mood !== 'protest' && FC.AI && Math.random() < 0.55 ? FC.AI.lineFor(v.c) : null; // (0.22) คำพูดจาก AI
        if (mood === 'protest') T.say(v.id, PROTEST[worst || 'none'], 3, true);
        else if (ai) T.say(v.id, ai, Math.min(4.6, 2.4 + ai.length * 0.05));
        else if (v.working && job && Math.random() < 0.6) T.say(v.id, farmLine(job), 3);
        else if (!v.kid && v.c && !G.hasJob(v.c) && mood !== 'happy' && Math.random() < 0.45) T.say(v.id, pick(JOBLESS), 3);
        else if (mood !== 'complain' && Math.random() < 0.45 && T.workLine(v.c)) T.say(v.id, T.workLine(v.c), 3); // (0.21) คุยเรื่องงานของตัวเอง
        else T.say(v.id, lineFor(mood, worst), 3, mood === 'complain');
      }
    });
  };
  // ชาวนาบ่น/ดีใจเรื่องราคาพืชที่ตัวเองปลูก
  function farmLine(plot) {
    if (plot.type === 'pen') return penLine(plot);
    const c = plot.crop, n = D.crops[c].name;
    const m = G.price(c) / (D.crops[c].price * D.town.marketMult);
    if (m >= 1.4) return pick([`${n}ราคาดีจัง ขอให้ราคาดีถึงพรุ่งนี้`, `ปลูก${n}รอบนี้รวยแน่!`]);
    if (m <= 0.65) return pick([`${n}ราคาตก กลัวขาดทุนจัง`, `ทำไม${n}ล้นตลาดอีกแล้วนะ`]);
    return pick([`${n}โตดีนะเนี่ย`, 'เย็นนี้เก็บเกี่ยวได้แล้ว', 'ทำนาเหนื่อยแต่สนุก']);
  }

  // (0.15) คนเลี้ยงสัตว์คุยเรื่องสัตว์และราคาของ
  function penLine(pen) {
    const A = D.animals[pen.kind];
    if (!A) return 'ให้อาหารสัตว์ก่อนนะ';
    const g = A.good, n = D.crops[g].name, m = G.price(g) / (D.crops[g].price * D.town.marketMult);
    if (m >= 1.4) return pick([`${n}ขาดตลาด ขายได้ราคาดีเลย`, `เลี้ยง${A.name}รอบนี้คุ้มมาก!`]);
    if (m <= 0.65) return pick([`${n}ล้นตลาด ราคาตกอีกแล้ว`, `ช่วงนี้${n}ขายยากจัง`]);
    const LINES = { chicken: ['ไก่ออกไข่ทุกเช้าเลย', 'กุ๊ก ๆ มากินข้าวเร็ว'], pig: ['หมูอ้วนท้วนดีนะ', 'อาบน้ำให้หมูหน่อย'], fish: ['ปลาโตเร็วจัง', 'ให้อาหารปลาก่อนนะ'], cow: ['วัวให้นมเยอะเลย', 'มอ ๆ กินหญ้าเยอะ ๆ'] };
    return pick(LINES[pen.kind] || ['ให้อาหารสัตว์ก่อนนะ']);
  }

  T.list = () => [...vs.values()].filter((v) => v.state !== 'home' && v.state !== 'atwork' && v.state !== 'hospital');
  T.all = () => [...vs.values()]; // (0.16) รวมคนที่อยู่ในบ้าน/ที่ทำงาน ใช้ในชุดทดสอบ

  // ---------------- รถดับเพลิง (0.11): วิ่งตามถนนไปบ้านที่ไฟไหม้ ฉีดน้ำ แล้วกลับสถานี ----------------
  const cars = [];
  T.cars = () => cars;
  function dispatch(h) {
    const st = h.fire && G.byId(h.fire.from);
    const a = doorTile(st), b = doorTile(h);
    if (!a || !b) return;
    const path = bfs(a, (x, y) => x === b[0] && y === b[1], 6000);
    if (!path) return;
    const budget = Math.max(1, (h.fire.out - 3) - G.S.town.clock);
    cars.push({ h: h.id, path, seg: 0, prog: 0, gx: a[0] + 0.5, gy: a[1] + 0.5, dir: [1, 0], state: 'go', speed: Math.max(3, (path.length - 1) / budget) });
  }
  G.on('fire', (d) => { if (d.by === 'truck') dispatch(d.o); });
  G.on('reset', () => { cars.length = 0; });
  function driveCar(c, dt) {
    if (c.state === 'spray') {
      const h = G.byId(c.h);
      if (!h || !h.fire) { c.state = 'back'; c.path = c.path.slice().reverse(); c.seg = 0; c.prog = 0; c.speed = 4; }
      return;
    }
    if (c.seg >= c.path.length - 1) {
      if (c.state === 'go') { c.state = 'spray'; return; }
      c.done = true;
      return;
    }
    const p0 = c.path[c.seg], p1 = c.path[c.seg + 1];
    c.dir = [p1[0] - p0[0], p1[1] - p0[1]];
    c.prog += dt * c.speed;
    while (c.prog >= 1 && c.seg < c.path.length - 1) { c.prog -= 1; c.seg++; }
    const q0 = c.path[Math.min(c.seg, c.path.length - 1)], q1 = c.path[Math.min(c.seg + 1, c.path.length - 1)];
    const k = c.seg >= c.path.length - 1 ? 0 : c.prog;
    c.gx = q0[0] + 0.5 + (q1[0] - q0[0]) * k;
    c.gy = q0[1] + 0.5 + (q1[1] - q0[1]) * k;
  }
  T.updateCars = function (dt) {
    for (let i = cars.length - 1; i >= 0; i--) {
      driveCar(cars[i], dt);
      if (cars[i].done) cars.splice(i, 1);
    }
  };
  T.get = (id) => vs.get(id);
  T.clear = () => { vs.clear(); talk = null; };
})();
