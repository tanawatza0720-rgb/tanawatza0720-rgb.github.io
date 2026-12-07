// =============================================================
//  Farm City - หน้าจอและเมนู (HUD, ป๊อปอัป, โกดัง, คำสั่งซื้อ, ร้านค้า)
// =============================================================
(function () {
  const D = FC.D, G = FC.G, R = FC.R;
  const UI = (FC.UI = {});
  const $ = (id) => document.getElementById(id);
  const ICON = {};
  const icon = (id) => ICON[id] || '';
  const fmt = (n) => Math.floor(n).toLocaleString('en-US');
  const fmtTime = (s) => {
    s = Math.max(0, Math.ceil(s));
    const m = Math.floor(s / 60);
    return m + ':' + String(s % 60).padStart(2, '0');
  };

  let bubble = null;   // ป๊อปอัปลอยเหนือแปลง
  let farmIntroPending = false;
  let panel = null;    // หน้าต่างกลางจอ
  const levelQueue = [];
  UI.placing = null;

  // ---------------- เริ่มต้น ----------------
  UI.init = function () {
    R.iconIds().forEach((id) => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      R.drawIcon(c.getContext('2d'), id, 128);
      ICON[id] = c.toDataURL();
    });
    $('favicon').href = icon('barn');
    $('coinImg').src = icon('coin');
    $('lvlStar').style.backgroundImage = 'url(' + icon('xp') + ')';
    $('btnOrders').querySelector('img').src = icon('board');
    $('btnBarn').querySelector('img').src = icon('barn');
    $('btnShop').querySelector('img').src = icon('shop');
    $('btnMarket').querySelector('img').src = icon('market');
    $('moodImg').src = icon('happy');
    $('popImg').src = icon('people');
    $('btnMarket').onclick = () => { UI.closeBubble(); UI.openMarket(); };
    $('town').onclick = () => { UI.closeBubble(); UI.openHall(); };
    $('btnSettings').querySelector('img').src = icon('gear');

    $('btnOrders').onclick = () => { UI.closeBubble(); UI.openOrders(); };
    $('btnBarn').onclick = () => { UI.closeBubble(); UI.openBarn(); };
    $('btnShop').onclick = () => { UI.closeBubble(); UI.openShop(); };
    $('btnSettings').onclick = () => { UI.closeBubble(); UI.openSettings(); };
    $('panelClose').onclick = () => UI.closePanel();
    $('overlay').addEventListener('pointerdown', (e) => { if (e.target.id === 'overlay') UI.closePanel(); });
    $('placeCancel').onclick = () => { if (UI.zoning) UI.stopZoning(); else UI.stopPlacing(); };
    $('placePan').onclick = () => { UI.zonePan = !UI.zonePan; zoneBarText(); };

    FC.A.on = G.S.sound !== false;

    G.on('change', () => {
      if (panel && panel.live) panel.render($('panelBody'));
    });
    G.on('levelup', (d) => {
      levelQueue.push(d);
      FC.A.level();
      if (!panel || panel.kind !== 'levelup') showNextLevel();
    });
    G.on('day', (r) => {
      const tax = r.protest ? 'ไม่ได้ภาษี (ประท้วงอยู่)' : r.tax > 0 ? 'ภาษี ' + r.tax + ' เหรียญ จากคนทำงาน ' + r.workers + ' คน' + (r.sick ? ' (ป่วยหยุดงาน ' + r.sick + ' คน)' : '') + ' แตะเก็บที่ศาลาว่าการ' : 'ไม่มีภาษี';
      UI.toastQ(`เริ่มวันที่ ${r.day + 1} · เมื่อวานขายได้ ${r.sold}/${r.demand} · ${tax}`);
      if (r.econ && r.econ.upkeep) UI.toastQ(`ค่าดูแลกระดานราคากลาง/สหกรณ์ -${r.econ.upkeep} เหรียญ`);
      if (r.svc) UI.toastQ(`ค่าดูแลอาคารบริการของรัฐ -${r.svc} เหรียญ`);
      r.events.forEach((ev) => UI.toastQ(ev.text, ev.k === 'leave' ? 'warn' : ''));
      if (r.protest) UI.toastQ('ชาวเมืองประท้วงหน้าศาลาว่าการ! แตะศาลาว่าการเพื่อดูว่าเขาไม่พอใจเรื่องอะไร', 'warn');
      if (r.cloth && r.cloth.want - r.cloth.sold >= 2) UI.toastQ(`เมื่อวานมีคนไปซื้อเสื้อผ้า ${r.cloth.want} คน ได้แค่ ${r.cloth.sold} คน`, 'warn');
      if (r.protest) FC.A.err(); else FC.A.coin();
      nextLevelIntro();
    });
    G.on('sick', (d) => {
      const CARE = { none: 'ไม่มีหมอใกล้บ้าน หายใน 3 วัน', osm: 'อสม. ช่วยดูแล หายใน 2 วัน', clinic: 'รพ.สต. ดูแล หายใน 1 วัน', hospital: 'ไปนอนโรงพยาบาล หายในครึ่งวัน' };
      const L = d.list;
      if (L.length === 1) UI.toastQ(`${L[0].name}ไม่สบาย (${L[0].ill}) ต้องหยุดพัก · ${CARE[L[0].care] || ''}`, L[0].care === 'none' ? 'warn' : '');
      else UI.toastQ(`วันนี้ป่วย ${L.length} คน (${L.slice(0, 3).map((c) => c.name).join(' ')}${L.length > 3 ? ' ...' : ''}) ต้องหยุดงานพักก่อน`, 'warn');
      queueIntro('health');
    });
    G.on('theft', (d) => {
      if (d.names.length) UI.toastQ(`มีขโมยขึ้นบ้านของ${d.names.join(' และ')}! ชาวเมืองเริ่มไม่ปลอดภัย`, 'warn');
      if (d.market) UI.toastQ(`ขโมยเข้าตลาด! ของที่คุณวางขายหายไป ${d.market} ชิ้น · สร้างป้อมตำรวจใกล้ตลาด`, 'warn');
      queueIntro('safety');
    });
    G.on('fire', (d) => {
      const c = G.S.citizens.find((q) => q.home === d.o.id);
      const who = c ? 'บ้านของ' + c.name : 'บ้านหลังหนึ่ง';
      UI.toast(d.by === 'truck' ? `ไฟไหม้${who}! รถดับเพลิงกำลังออกไป` : d.by === 'apor' ? `ไฟไหม้${who}! อปพร. กำลังวิ่งไปช่วยดับ` : `ไฟไหม้${who}! แตะบ้านเพื่อเรียกชาวบ้านช่วยกันดับไฟ`, 'warn');
      FC.A.err();
      queueIntro('safety');
    });
    G.on('fireout', (d) => {
      UI.toastQ(d.by === 'truck' ? 'รถดับเพลิงดับไฟได้แล้ว ไม่มีใครบาดเจ็บ' : d.by === 'apor' ? 'อปพร. ดับไฟได้แล้ว ไม่มีใครบาดเจ็บ' : 'ชาวบ้านช่วยกันดับไฟได้แล้ว ไม่มีใครบาดเจ็บ');
      FC.A.coin();
    });
    G.on('burnt', (d) => {
      UI.toastQ(`บ้าน${d.names.length ? 'ของ' + d.names[0] : ''}ไหม้หมดแล้ว ครอบครัวไปอยู่กับญาติต่างเมือง (ไม่มีใครบาดเจ็บ) · สร้างสถานีดับเพลิงหรือเปิด อปพร. กันไว้`, 'warn');
    });
    G.on('trash', (d) => {
      if (d.coins) UI.toastQ(`ขายของรีไซเคิลจากธนาคารขยะได้ ${d.coins} เหรียญ`);
      if (d.made.length) {
        UI.toastQ(`มีกองขยะใหม่ ${d.made.length} กอง ยังไม่มีใครมาเก็บ`, 'warn');
        queueIntro('clean');
      }
    });
    G.on('family', (d) => {
      d.born.forEach((b) => UI.toastQ(`บ้านของ${b.parent ? b.parent.name : 'ชาวเมือง'}มีสมาชิกใหม่! ยินดีต้อนรับ${b.c.name}`));
      d.grown.forEach((g) => UI.toastQ(`${g.old}โตเป็นผู้ใหญ่แล้ว${g.c.name !== g.old ? ' ตอนนี้คือ' + g.c.name : ''}${g.c.edu ? ' (เรียนจบมีความรู้)' : ''} · เริ่มหางานทำ${g.c.wantHome ? ' และอยากมีบ้านของตัวเอง' : ''}`));
      d.moved.forEach((m) => UI.toastQ(`${m.c.name}${m.partner ? 'แต่งงานกับ' + m.partner.name + ' แล้ว' : ''}แยกบ้าน${m.repair ? 'ไปซ่อมบ้านร้าง' : 'ไปสร้างบ้านของตัวเอง'}`));
      if (d.festival) { UI.toastQ('วันนี้มีงานวัด! ชาวเมืองไปทำบุญ เที่ยวงาน มีความสุขเพิ่มขึ้น'); FC.A.drum && FC.A.drum(); }
      if (d.born.length) queueIntro('family');
      if (d.grown.length) queueIntro('edu');
    });
    // หน้าแนะนำของระบบที่ปลดล็อกตามเลเวล (0.12–0.13)
    G.on('levelup', (d) => {
      if (d.level >= D.shop.find((it) => it.id === 'playground').level) queueIntro('leisure');
      if (d.level >= G.shopItem('school').level) queueIntro('edu');
      if (d.level >= D.cloth.level) queueIntro('cloth');
    });
    G.on('clothbuy', (d) => { FC.T.say(d.cid, pick(['ได้เสื้อตัวใหม่แล้ว สวยไหม', 'ชุดใหม่ใส่สบายจัง', 'ได้เสื้อผ้าใหม่แล้ว!']), 2.8); });
    let lastNoCloth = -1;
    G.on('noclothes', (d) => {
      FC.T.say(d.cid, 'ตลาดไม่มีเสื้อผ้าขายเลย', 3, true);
      if (lastNoCloth !== G.S.town.day) {
        lastNoCloth = G.S.town.day;
        UI.toastQ(G.textiles(true).length ? 'เสื้อผ้าในตลาดหมด! โรงทอผ้าต้องการฝ้ายเพิ่ม ปลูกฝ้ายแล้วเอาไปวางที่ตลาด หรือรอชาวนาปลูก' : 'ชาวเมืองหาซื้อเสื้อผ้าไม่ได้ ยังไม่มีโรงทอผ้า วาดโซนอุตสาหกรรม (สีม่วง) ติดถนน นักลงทุนจะมาสร้างเอง', 'warn');
        queueIntro('cloth');
      }
    });
    G.on('econ', (r) => {
      r.news.forEach((n) => UI.toastQ(n.text, n.warn ? 'warn' : ''));
      maybeJobsIntro();
    });
    G.on('farmgrant', () => {
      farmIntroPending = true;
      if (!panel) UI.openFarmIntro();
    });
    G.on('built', (d) => {
      if (d.o.type === 'mill') { UI.toast(`โรงสีสร้างเสร็จแล้ว! จ้างคนงาน ${G.workersAt(d.o).length} คน`); return; }
      if (d.o.type === 'textile') { UI.toast(`โรงทอผ้าสร้างเสร็จแล้ว! จ้างช่างทอผ้า ${G.workersAt(d.o).length} คน พรุ่งนี้เช้าเริ่มรับซื้อฝ้าย`); return; }
      UI.toast(d.o.lvl > 1 ? 'ต่อเติมบ้านเสร็จแล้ว!' : 'บ้านใหม่สร้างเสร็จแล้ว! ยินดีต้อนรับเพื่อนบ้านใหม่');
    });
    G.on('reset', () => {
      UI.closeBubble();
      UI.stopPlacing();
      UI.closePanel();
      FC.A.on = true;
      UI.openIntro();
    });

    if (G.S.farmGranted && !G.S.seenFarm) farmIntroPending = true;
    if (!G.S.seenIntro) UI.openIntro();
    else if (farmIntroPending) UI.openFarmIntro();
    else if (G.S.migratedZones && !G.S.seenZones) UI.openZoneIntro();
    else maybeJobsIntro();
  };

  // ---------------- หน้าแนะนำความต้องการใหม่ (0.10 ขึ้นไป) ต่อคิวกัน ไม่เด้งทับกัน ----------------
  const introQ = [];
  const INTRO = {};
  const irow = (ic, t, d) => `<div class="card row"><img class="big" src="${icon(ic)}" alt=""><div class="grow1"><b>${t}</b><small>${d}</small></div></div>`;
  function queueIntro(key) {
    const S = G.S;
    S.seenNeeds = S.seenNeeds || {};
    if (S.seenNeeds[key] || !S.seenIntro || introQ.includes(key) || !INTRO[key]) return;
    introQ.push(key);
    if (!panel) openIntro(introQ.shift());
  }
  UI.queueIntro = queueIntro;
  function openIntro(key) {
    const it = INTRO[key];
    G.S.seenNeeds = G.S.seenNeeds || {};
    G.S.seenNeeds[key] = true;
    G.markDirty();
    openPanel('intro-' + key, it.title, (body) => {
      body.innerHTML = it.body() + `<div class="center"><button class="btn green big" id="niGo">${it.go[0]}</button></div>`;
      $('niGo').onclick = () => { UI.closePanel(); it.go[1](); };
    }, false);
  }
  UI.openNeedIntro = (key) => { if (INTRO[key]) openIntro(key); };
  INTRO.health = {
    title: 'ชาวเมืองป่วยได้แล้ว',
    body: () => {
      const H = D.health;
      return `<p class="hint boxed">ตอนนี้ป่วยอยู่ ${G.sickList().length} คน · ไม่มีใครตาย พักแล้วหายเอง</p>` +
        irow('sick', 'ป่วยแล้วทำงานไม่ได้', `ต้องหยุดพักที่บ้าน วันนั้นไม่ได้ภาษีจากคนนั้น ถ้าเป็นชาวนา ที่นาวันนั้นจะว่าง · ไม่มีหมอหายเองใน ${H.days.none} วัน`) +
        irow('carrot', 'ป่วยเพราะอะไร', 'อาหารไม่พอ น้ำสะอาดไม่พอ บ้านโดนควันโรงสี และติดกันในบ้านหรือที่ทำงาน') +
        irow('clinic', 'สร้าง รพ.สต. ติดถนนใกล้บ้าน', `บ้านในวงสีเขียวป่วยน้อยลง หายใน ${H.days.clinic} วัน · ร้านค้า > บริการรัฐ`) +
        irow('osm', 'เปิด อสม. ที่ศาลาว่าการ', `อาสาสมัครดูแลทั้งเมือง ป่วยน้อยลง หายใน ${H.days.osm} วัน · วันละ ${H.osmCost} เหรียญ · โรงพยาบาลมาที่เลเวล 5`);
    },
    go: ['ไปร้านค้า', () => UI.openShop()],
  };

  INTRO.safety = {
    title: 'ความปลอดภัยของเมือง',
    body: () => {
      const SC = D.safety;
      return `<p class="hint boxed">เมืองใหญ่ขึ้นก็มีขโมยและไฟไหม้ได้ · ไม่มีใครบาดเจ็บ แต่ชาวเมืองจะไม่สบายใจ</p>` +
        irow('theft', 'ขโมยขึ้นบ้าน', 'คนว่างงานเยอะหรือชาวเมืองไม่มีความสุข ขโมยจะเยอะ · ตลาดที่ไม่มีตำรวจดูแล ของที่คุณวางขายอาจหาย') +
        irow('policebox', 'ป้อมตำรวจ (เลเวล 3)', `ติดถนนใกล้บ้านและตลาด ขโมยลดลงมากในวงสีเขียว · สถานีตำรวจ (เลเวล 6) ดูแลทั้งเมือง`) +
        irow('fire', 'ไฟไหม้', `ถ้าเห็นบ้านไฟไหม้ แตะบ้านเพื่อเรียกชาวบ้านช่วยดับ · ถ้าไม่มีใครดับภายใน ${SC.burnSec} วินาที บ้านจะไหม้หมดและครอบครัวย้ายไปอยู่กับญาติ`) +
        irow('apor', 'อปพร. และสถานีดับเพลิง', `เปิด อปพร. ที่ศาลาว่าการ (วันละ ${SC.aporCost} เหรียญ) ไปช่วยดับเอง · สถานีดับเพลิง (เลเวล 5) ส่งรถไปดับได้ทั้งเมือง`);
    },
    go: ['ไปร้านค้า', () => UI.openShop()],
  };
  INTRO.clean = {
    title: 'ขยะเริ่มล้นเมือง',
    body: () => `<p class="hint boxed">ชาวเมืองทิ้งขยะทุกวัน ถ้าไม่มีใครเก็บจะกลายเป็นกองขยะข้างบ้าน</p>` +
      irow('trash', 'กองขยะ', 'เมืองสกปรก ชาวเมืองไม่พอใจ และป่วยง่ายขึ้น · แตะกองขยะเพื่อจ้างคนเก็บ (' + D.removeCost.trash + ' เหรียญ)') +
      irow('trashbank', 'ธนาคารขยะ (เลเวล 4)', 'บ้านในวงสีเขียวเอาขยะมาทิ้งและขายของรีไซเคิลที่นี่ ไม่มีกองขยะ กองขยะเก่าในวงถูกเก็บทุกเช้า และได้เงินขายของรีไซเคิลด้วย') +
      irow('recycle', 'โรงคัดแยกขยะ (เลเวล 7)', 'รถขยะเก็บได้ทั้งเมือง ไม่มีกองขยะอีกเลย'),
    go: ['ไปร้านค้า', () => UI.openShop()],
  };

  INTRO.family = {
    title: 'ครอบครัวในเมืองเรา',
    body: () => {
      const F = D.family, kids = G.residents().filter((c) => c.kid).length;
      return `<p class="hint boxed">ตอนนี้มีเด็ก ${kids} คน · ไม่มีใครตาย ทุกคนอยู่กันพร้อมหน้า</p>` +
        irow('baby', 'เด็กเกิดใหม่', `บ้านที่มีพ่อแม่และยังมีห้องว่างมีลูกได้ บ้านเลเวล 1 อยู่ได้ ${G.houseCap({ lvl: 1 })} คน (พ่อแม่ + ลูก) ต่อเติมบ้านแล้วมีห้องเพิ่ม · ชาวเมืองไม่มีความสุขจะมีลูกน้อยลง`) +
        irow('people', `โตเป็นผู้ใหญ่ใน ${F.growDays} วัน`, 'ชื่อเปลี่ยนจาก "น้อง..." เป็น "พี่..." แล้วเริ่มหางานทำ เมืองต้องมีงานรองรับ (คนว่างงานเยอะ ขโมยเยอะ)') +
        irow('zone_res', 'ลูกที่โตแล้วอยากแยกบ้าน', 'ซ่อมบ้านร้างก่อน ไม่มีก็สร้างบ้านใหม่ในโซนที่อยู่อาศัยที่ถนนถึง · ไม่มีที่ = คะแนน "ที่อยู่อาศัย" ลด วาดโซนสีเหลืองเผื่อไว้') +
        irow('house', 'แตะบ้านเพื่อดูครอบครัว', 'ดูได้ว่าใครเป็นเด็ก ใครอยากแยกบ้าน และใครกำลังย้ายไปบ้านใหม่');
    },
    go: ['ไปวาดโซนบ้าน', () => UI.openShop()],
  };
  INTRO.edu = {
    title: 'โรงเรียนและการศึกษา',
    body: () => {
      const F = D.family, sc = G.shopItem('school'), co = G.shopItem('college');
      return `<p class="hint boxed">เด็กที่ได้เรียนหนังสือ โตขึ้นได้งานดี จ่ายภาษีมากขึ้น</p>` +
        irow('school', `โรงเรียน (เลเวล ${sc.level})`, `สร้างติดถนนใกล้บ้านที่มีเด็ก บ้านในวงสีเขียวได้ไปโรงเรียน (+การศึกษา) · ครู ${D.jobs.school.slots} คน · ค่าดูแล ${D.services.school.upkeep}/วัน`) +
        irow('baby', 'เด็กเดินไปเรียนทุกวัน', `ได้ไปโรงเรียนครึ่งหนึ่งของวัยเด็ก (${Math.ceil(F.growDays * F.eduShare)} วัน) ขึ้นไป โตขึ้นนับว่ามีความรู้`) +
        irow('coin', `คนมีความรู้จ่ายภาษี ${F.eduTax} เท่า`, 'คนทำงานที่มีความรู้จ่ายภาษีมากกว่า เมืองมีรายได้เพิ่ม') +
        irow('college', `วิทยาลัย (เลเวล ${co.level})`, 'ผู้ใหญ่ทั้งเมืองได้เรียนต่อ ทุกคนนับว่ามีความรู้');
    },
    go: ['ไปร้านค้า', () => UI.openShop()],
  };
  INTRO.leisure = {
    title: 'ที่พักผ่อนของชาวเมือง',
    body: () => `<p class="hint boxed">ชาวเมืองอยากมีที่เดินเล่นใกล้บ้าน · หัวข้อใหม่ "ที่พักผ่อน" ในศาลาว่าการ</p>` +
      irow('playground', 'สนามเด็กเล่น (เลเวล 3)', 'บ้านในวงสีเขียวมีที่ให้เด็ก ๆ วิ่งเล่น ราคาถูก ไม่มีค่าดูแล') +
      irow('park', 'สวนสาธารณะ และวัด (เลเวล 5)', `สวนช่วยให้เมืองสวยด้วย · วัดมีงานวัดทุก ${D.community.festivalEvery} วัน ชาวเมืองไปเที่ยวงาน ความสุข +${D.community.festivalBonus}`) +
      irow('football', 'สนามฟุตบอล (เลเวล 6)', 'ผู้ใหญ่ไปเตะบอลตอนเย็น วงกว้าง ดูแลได้หลายบ้าน') +
      irow('house', 'บ้านต้องอยู่ในวงสีเขียว', 'คะแนนพักผ่อน = บ้านที่มีที่พักผ่อนใกล้ ๆ ÷ บ้านทั้งหมด'),
    go: ['ไปร้านค้า', () => UI.openShop()],
  };
  INTRO.cloth = {
    title: 'เครื่องนุ่งห่ม: ปัจจัย 4 ข้อสุดท้าย',
    body: () => {
      const CL = D.cloth;
      return `<p class="hint boxed">ชาวเมืองอยากได้เสื้อผ้าใหม่ทุก ${CL.every} วัน · เสื้อผ้าเก่ามากไม่มีใครเดือดร้อนถึงขั้นย้ายออก แต่จะไม่พอใจ</p>` +
        irow('cotton', 'ฝ้าย พืชใหม่ (เลเวล ' + D.crops.cotton.level + ')', `ไม่ใช่อาหาร ชาวเมืองไม่กิน · ขายให้โรงทอผ้า ส่งคำสั่งซื้อ หรือขายในโกดังได้ (${D.crops.cotton.price} เหรียญ)`) +
        irow('textile', 'โรงทอผ้า (นักลงทุนสร้างเอง)', `วาดโซนอุตสาหกรรม (สีม่วง) ติดถนน ที่ว่าง 2×2 นักลงทุนจะมาสร้างเอง จ้างช่างทอผ้า ${D.jobs.textile.slots} คน`) +
        irow('farmer', 'ชาวนาปลูกฝ้ายขายโรงทอผ้า', `ฝ้าย 1 ชิ้นทอได้ ${CL.perCotton} ชุด · ฝ้ายไม่พอ? ปลูกเองแล้วเอาไปวางที่ตลาด โรงทอผ้าจะมาซื้อ (เงินเข้าลิ้นชักตลาด)`) +
        irow('cloth', 'ชาวเมืองซื้อเสื้อผ้าที่ตลาด', `ชุดละ ${CL.price} เหรียญ รัฐได้ค่าแผง 10% · ดูคะแนน "เครื่องนุ่งห่ม" ที่ศาลาว่าการ`);
    },
    go: ['ดูศาลาว่าการ', () => UI.openHall()],
  };
  // ทยอยแนะนำระบบที่ปลดล็อกแล้ว (เซฟเก่าที่เลเวลถึงแล้ว) วันละเรื่อง
  function nextLevelIntro() {
    const S = G.S, seen = S.seenNeeds || {};
    const list = [['family', G.familyOn()], ['leisure', G.factorOn('leisure')], ['edu', G.factorOn('edu')], ['cloth', G.clothOn()]];
    const k = list.find(([key, on]) => on && !seen[key]);
    if (k) queueIntro(k[0]);
  }
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // ---------------- ป๊อปอัปอาคารบริการของรัฐ ----------------
  UI.openServiceTip = function (o) {
    const n = G.size(o.type), c = R.iso(o.x + n / 2, o.y + n / 2);
    const it = G.shopItem(o.type), sv = D.services[o.type];
    const homes = G.S.objects.filter((h) => h.type === 'house' && !h.abandoned);
    const cov = sv.radius >= 99 ? homes.length : homes.filter((h) => G.covers(o, h.x, h.y)).length;
    const VERB = { watertower: 'ส่งน้ำประปาให้บ้าน', waterplant: 'ส่งน้ำประปาให้บ้าน', policebox: 'ตำรวจดูแลบ้าน', police: 'ตำรวจดูแลบ้าน', firestation: 'รถดับเพลิงไปได้ทุกบ้าน', trashbank: 'รับขยะจากบ้าน', recycle: 'รถขยะเก็บจากบ้าน' };
    let lines = `${VERB[o.type] || 'ดูแลบ้าน'} ${cov}/${homes.length} หลัง${sv.radius >= 99 ? ' (ทั้งเมือง)' : ' ในวงสีเขียว'}`;
    if (o.type === 'policebox') {
      const mk = G.S.objects.find((q) => q.type === 'market');
      if (mk && G.covers(o, mk.x + 0.5, mk.y + 0.5)) lines += ' · ดูแลตลาดด้วย';
    }
    if (o.type === 'trashbank' || o.type === 'recycle') {
      const served = G.residents().filter((c) => { const h = G.byId(c.home); return h && G.trashLeft(h) < 1; }).length;
      lines += ` · ขายของรีไซเคิลได้ราววันละ ${Math.floor(served * D.clean.sell)} เหรียญ`;
    }
    if (o.type === 'firestation') lines += ` · ไฟไหม้น้อยลงครึ่งหนึ่ง`;
    if (o.type === 'school') lines += ` · เด็กในวงได้ไปโรงเรียน ${G.residents().filter((q) => q.kid && q.school === o.id).length} คน`;
    if (o.type === 'temple') { const E = D.community.festivalEvery, d = G.S.town.day; lines += G.festivalToday() ? ' · วันนี้มีงานวัด!' : ` · งานวัดครั้งถัดไป วันที่ ${Math.ceil((d + 1) / E) * E}`; }
    if (o.type === 'clinic' || o.type === 'hospital') {
      const care = G.sickList().filter((p) => p.care === o.type && (o.type === 'hospital' || (G.byId(p.home) && G.covers(o, G.byId(p.home).x, G.byId(p.home).y)))).length;
      lines += ` · ดูแลคนป่วยอยู่ ${care} คน`;
    }
    if (D.jobs[o.type]) lines += `<br>${D.jobs[o.type].name} ${G.workersAt(o).length}/${D.jobs[o.type].slots} คน`;
    lines += ` · ค่าดูแล ${sv.upkeep} เหรียญ/วัน`;
    const bb = R.bounds(o);
    showBubble({ kind: 'obj', o, ax: c[0], ay: bb ? bb[1] + 8 : c[1] - (n > 1 ? 118 : 70) },
      `<div class="tip"><img src="${icon(o.type)}" alt=""><div class="tipbody"><b>${it ? it.name : o.type}</b><small>${lines}</small><button class="btn ghost sm" id="rmSvc">รื้อ</button></div></div>`);
    const rm = $('rmSvc');
    let armed = false;
    rm.onclick = () => {
      if (!armed) { armed = true; rm.textContent = 'แตะอีกครั้งเพื่อรื้อ' + (D.jobs[o.type] ? ' (คนทำงานจะตกงาน)' : ''); return; }
      const r = G.removeObj(o);
      if (r.ok) { FC.A.pop(); FC.M.poof(o, ['#ffffff', '#cfc8bb', '#9fd3ec']); UI.closeBubble(); UI.toast('รื้อ' + (it ? it.name : '') + 'แล้ว'); }
      else UI.toast(r.msg || 'รื้อไม่ได้', 'warn');
    };
  };

  // ---------------- แนะนำระบบงาน (อัปเดต 0.8) โชว์ครั้งแรกที่มีคนว่างงาน ----------------
  let jobsIntroPending = false;
  function maybeJobsIntro() {
    const S = G.S;
    if (S.seenJobs || !S.seenIntro || G.jobStats().jobless <= 0) return;
    jobsIntroPending = true;
    if (!panel) UI.openJobsIntro();
  }
  UI.openJobsIntro = function () {
    jobsIntroPending = false;
    G.S.seenJobs = true;
    G.markDirty();
    openPanel('jobsintro', 'ชาวเมืองอยากมีงานทำ', (body) => {
      const row = (ic, t, d) => `<div class="card row"><img class="big" src="${icon(ic)}" alt=""><div class="grow1"><b>${t}</b><small>${d}</small></div></div>`;
      const js = G.jobStats();
      body.innerHTML =
        `<p class="hint boxed">ตอนนี้มีคนว่างงาน ${js.jobless} คน จากวัยทำงาน ${js.adults} คน</p>` +
        row('coin', 'คนมีงานทำถึงจะจ่ายภาษี', 'ภาษีเก็บจากคนที่มีงานทำ ยิ่งมีงานมาก เมืองยิ่งมีรายได้') +
        row('sad', 'คนว่างงานไม่มีความสุข', 'ความสุขมีหัวข้อใหม่ "งาน" ถ้าคนว่างงานเยอะ ความสุขจะลดลง') +
        row('hall', 'ที่ทำงานในเมือง', `ศาลาว่าการ ${D.jobs.hall.slots} คน · ตลาด ${D.jobs.market.slots} คน · สหกรณ์ ${D.jobs.coop.slots} คน · ที่นาในโซนเกษตร (เป็นชาวนา)`) +
        row('zone_ind', `โซนอุตสาหกรรม (เลเวล ${D.zones.ind.level})`, `วาดโซนสีม่วงติดถนน ห่างบ้านหน่อยเพราะมีควัน นักลงทุนจะมาสร้างโรงสีเอง จ้างงาน ${D.jobs.mill.slots} คน และรับซื้อผลผลิตที่ล้นตลาดจากชาวนา`) +
        '<div class="center"><button class="btn green big" id="jiGo">ดูที่ศาลาว่าการ</button></div>';
      $('jiGo').onclick = () => { UI.closePanel(); UI.openHall(); };
    }, false);
  };

  // ---------------- แนะนำผังเมือง (อัปเดต 0.7) ----------------
  UI.openZoneIntro = function () {
    G.S.seenZones = true;
    G.markDirty();
    openPanel('zoneintro', 'ผังเมืองมาแล้ว!', (body) => {
      const row = (ic, t, d) => `<div class="card row"><img class="big" src="${icon(ic)}" alt=""><div class="grow1"><b>${t}</b><small>${d}</small></div></div>`;
      body.innerHTML =
        row('zone_res', 'โซนที่อยู่อาศัย (สีเหลือง)', 'ที่ดินสร้างบ้านเดิมกลายเป็นโซนสีเหลืองแล้ว ครอบครัวใหม่จะมาสร้างบ้านเองในโซนนี้ (ต้องติดถนน)') +
        row('zone_farm', 'โซนเกษตรกรรม (เขียวลายขาว)', 'ที่นาเดิมอยู่ในโซนเขียว คนว่างงานจะมาบุกเบิกที่นาเองในโซนนี้เมื่อทำนาแล้วคุ้ม') +
        row('plot', 'แปลงใหญ่ ได้ผลผลิตเพิ่ม', 'ที่นาติดกัน 4 แปลงขึ้นไป +10% · 8 แปลงขึ้นไป +20% วาดโซนเกษตรให้เป็นผืนเดียวกันนะ') +
        row('shop', 'คุณแค่วาดโซน ไม่เสียเงิน', 'ร้านค้า > ผังเมือง แล้วลากนิ้วบนพื้นเป็นสี่เหลี่ยม ใช้สองนิ้วเลื่อนจอ') +
        row('road', 'แต่รัฐต้องสร้างถนนไปให้ถึง', 'โซนจะพัฒนาได้ต้องมีถนนที่ต่อกับในเมืองไปถึง ช่องที่ถนนยังไม่ถึงจะเป็นสีเทาพร้อมป้ายห้ามเข้า') +
        '<div class="center"><button class="btn green big" id="ziGo">ไปวาดโซน</button></div>';
      $('ziGo').onclick = () => { UI.closePanel(); UI.openShop(); };
    }, false);
  };

  // ---------------- HUD ----------------
  const shown = {};
  function setText(id, v) { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } }
  function refreshHud() {
    const S = G.S;
    setText('coinText', fmt(S.coins));
    setText('lvlNum', String(S.level));
    const a = D.levelXp[S.level], b = D.levelXp[S.level + 1];
    if (b === undefined) {
      setText('xpText', 'MAX');
      $('xpFill').style.width = '100%';
    } else {
      const cur = Math.max(0, S.xp - a);
      setText('xpText', fmt(cur) + ' / ' + fmt(b - a));
      $('xpFill').style.width = Math.min(100, (cur / (b - a)) * 100).toFixed(1) + '%';
    }
    const town = S.town, H = town.H, mood = G.mood();
    setText('moodText', String(H));
    if (shown.mood !== mood) {
      shown.mood = mood;
      $('moodImg').src = icon(mood === 'happy' ? 'happy' : mood === 'ok' ? 'okay' : mood === 'complain' ? 'sad' : 'angry');
      $('town').className = 'pill m-' + mood;
    }
    setText('popText', String(G.pop()));
    setText('dayText', 'วันที่ ' + town.day);
    $('dayFill').style.width = Math.min(100, (town.time / D.DAY_LEN) * 100).toFixed(1) + '%';
    const n = G.readyOrders();
    const badge = $('ordBadge');
    setText('ordBadge', n ? String(n) : '');
    badge.style.display = n ? 'flex' : 'none';
  }

  UI.targetPos = function (name) {
    const el = name === 'barn' ? $('btnBarn') : name === 'xp' ? $('lvlStar') : name === 'market' ? $('btnMarket') : $('coinImg');
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  UI.bump = function (name) {
    const el = name === 'barn' ? $('btnBarn') : name === 'xp' ? $('lvl') : name === 'market' ? $('btnMarket') : $('coins');
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  };

  let toastTimer = 0;
  UI.toast = function (msg, kind, dur) {
    const el = $('toast');
    el.textContent = msg;
    el.className = 'show ' + (kind || '') + (panel ? ' top' : ''); // เปิดหน้าต่างอยู่ → แสดงด้านบนจอ ไม่บังปุ่ม
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = ''; }, dur || 2200);
  };
  // ข้อความต่อคิว (ข่าวหลายเรื่องตอนเริ่มวันใหม่ ไม่ทับกัน)
  const tq = [];
  let tqBusy = false;
  UI.toastQ = function (msg, kind) {
    if (tq.length > 6) tq.shift();
    tq.push([msg, kind]);
    if (!tqBusy) nextToast();
  };
  function nextToast() {
    const m = tq.shift();
    if (!m) { tqBusy = false; return; }
    tqBusy = true;
    const dur = Math.min(4200, 1800 + m[0].length * 28);
    UI.toast(m[0], m[1], dur);
    setTimeout(nextToast, dur + 250);
  }

  // ---------------- ป๊อปอัปลอยเหนือวัตถุ ----------------
  function showBubble(b, html) {
    bubble = b;
    const el = $('bubble');
    el.innerHTML = html;
    el.className = 'b-' + b.kind;
    positionBubble();
  }
  function positionBubble() {
    if (!bubble) return;
    if (bubble.follow) {
      const p = R.iso(bubble.follow.gx, bubble.follow.gy);
      bubble.ax = p[0]; bubble.ay = p[1] - 40;
    }
    const [sx, sy] = FC.M.worldToScreen(bubble.ax, bubble.ay);
    const el = $('bubble');
    const w = el.offsetWidth, h = el.offsetHeight;
    const x = Math.max(8 + w / 2, Math.min(window.innerWidth - 8 - w / 2, sx));
    const y = Math.max(h + 70, sy);
    el.style.left = x + 'px';
    el.style.top = y + 'px';
  }
  UI.closeBubble = function () {
    bubble = null;
    $('bubble').className = 'hidden';
  };
  UI.selected = () => (bubble ? bubble.f || bubble.o || null : null);
  UI.panelOpen = () => !!panel;
  UI.panelKind = () => (panel ? panel.kind : null);
  UI.paused = () => !!panel && (panel.kind === 'intro');
  UI.icon = icon;

  UI.openSeeds = function (f) {
    const c = R.iso(f.x + 0.5, f.y + 0.5);
    let html = '<div class="seeds">';
    let shownLocked = false;
    D.cropIds.forEach((id) => {
      const cr = D.crops[id];
      if (!G.unlocked(id)) {
        if (shownLocked) return;
        shownLocked = true;
        html += `<div class="seed locked"><img src="${icon('lock')}" alt=""><span class="lv">Lv.${cr.level}</span></div>`;
        return;
      }
      const n = G.count(id);
      const tag = n > 0
        ? `<span class="cnt">${n}</span>`
        : id === D.FREE_CROP
          ? '<span class="cnt free">ฟรี</span>'
          : `<span class="cnt buy"><img src="${icon('coin')}" alt="">${cr.price}</span>`;
      html += `<button class="seed" data-crop="${id}" title="${cr.name}"><img src="${icon(id)}" alt="${cr.name}">${tag}<span class="sname">${cr.name}</span></button>`;
    });
    html += '</div><div class="bub-hint">แตะเพื่อปลูก หรือกดค้างแล้วลากผ่านแปลงอื่น</div>';
    showBubble({ kind: 'seeds', f, ax: c[0], ay: c[1] - 14 }, html);
    $('bubble').querySelectorAll('.seed[data-crop]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        FC.A.unlock();
        if (!bubble || !bubble.f) return;
        const crop = btn.dataset.crop;
        const r = FC.M.doPlant(bubble.f, crop, true);
        if (!r.ok) {
          FC.A.err();
          if (r.msg) UI.toast(r.msg, 'warn');
          return;
        }
        FC.M.startPlantDrag(crop);
        $('bubble').classList.add('dragging');
      });
    });
  };

  UI.openGrowTip = function (f) {
    const c = R.iso(f.x + 0.5, f.y + 0.5);
    const cr = D.crops[f.crop];
    showBubble({ kind: 'grow', f, ax: c[0], ay: c[1] - 30 },
      `<div class="tip"><img src="${icon(f.crop)}" alt=""><div class="tipbody"><b>${cr.name}</b>` +
      '<div class="bar"><div class="fill" id="tipFill"></div></div><span id="tipTime"></span></div></div>');
    updateGrowTip();
  };
  function updateGrowTip() {
    const info = G.fieldInfo(bubble.f);
    if (info.state !== 'growing') { UI.closeBubble(); return; }
    $('tipFill').style.width = (info.p * 100).toFixed(1) + '%';
    $('tipTime').textContent = 'เหลืออีก ' + fmtTime(info.left);
  }

  UI.openObjTip = function (o) {
    const c = R.iso(o.x + 0.5, o.y + 0.5);
    const info = {
      tree: [o.kind === 'pine' ? 'ต้นสน' : 'ต้นไม้', o.wild ? 'ต้นไม้ป่าบนเกาะ' : 'ช่วยให้เมืองสวยขึ้น', o.kind === 'pine' ? 76 : 66],
      bush: ['พุ่มไม้', 'พุ่มไม้ป่า', 30],
      rock: ['ก้อนหิน', 'ใช้เหรียญเก็บออกได้ ได้ XP ด้วย', 26],
      flowers: ['แปลงดอกไม้', 'ช่วยให้เมืองสวยขึ้นมาก', 24],
      bench: ['ม้านั่ง', 'ชาวเมืองชอบมานั่งพัก', 30],
      hedge: ['พุ่มไม้ตัดแต่ง', 'ช่วยให้เมืองสวยขึ้น', 24],
      well: ['บ่อน้ำ', 'น้ำสะอาดพอใช้ ' + D.town.wellServes + ' คน', 58],
      silo: ['ไซโล', 'ที่เก็บเมล็ดพันธุ์ของฟาร์ม', 112],
      lighthouse: ['ประภาคาร', 'นำทางเรือเข้าเกาะ', 134],
      pier: ['ท่าเรือ', 'ชาวเมืองชอบมาเดินเล่นที่นี่', 20],
      boat: ['เรือสินค้า', 'เร็ว ๆ นี้ เรือจะรับสินค้าไปขายต่างเมือง', 50],
      trash: ['กองขยะ', 'ยังไม่มีใครมาเก็บ ทำให้เมืองสกปรกและป่วยง่าย · สร้างธนาคารขยะใกล้ ๆ หรือจ้างคนเก็บ', 36],
    }[o.type] || [o.type, '', 30];
    const cost = D.removeCost[o.type];
    let btn = '';
    if (cost !== undefined && !(o.type === 'tree' && !o.wild && false)) {
      btn = cost > 0
        ? `<button class="btn yellow sm" id="rmObj">เก็บออก <img class="mini" src="${icon('coin')}" alt="">${cost}</button>`
        : '<button class="btn yellow sm" id="rmObj">เก็บออก</button>';
    }
    const ico = ICON[o.type] ? icon(o.type) : icon(o.type === 'bush' ? 'tree' : 'lot');
    showBubble({ kind: 'obj', o, ax: c[0], ay: c[1] - info[2] },
      `<div class="tip"><img src="${ico}" alt=""><div class="tipbody"><b>${info[0]}</b><small>${info[1]}</small>${btn}</div></div>`);
    if (!btn) return;
    $('rmObj').onclick = () => {
      const r = G.removeObj(o);
      if (r.ok) {
        FC.A.pop();
        FC.M.poof(o, ['#5fc24d', '#8b5a2b', '#ffffff']);
        UI.closeBubble();
      } else if (r.msg) {
        FC.A.err();
        UI.toast(r.msg, 'warn');
      }
    };
  };

  const faceImg = (c, cls) => `<img class="face ${cls || ''}" src="${icon('face' + c.face)}" alt="">`;

  UI.openHouseTip = function (o) {
    const c = R.iso(o.x + 0.5, o.y + 0.5);
    const people = G.S.citizens.filter((p) => p.home === o.id);
    let status;
    if (o.abandoned && o.burnt) status = 'บ้านไฟไหม้ · ครอบครัวไปอยู่กับญาติแล้ว จะมีคนมาซ่อมเมื่อเมืองน่าอยู่ขึ้น';
    else if (o.abandoned) status = 'บ้านร้าง · จะมีคนมาอยู่เมื่อเมืองน่าอยู่ขึ้น';
    else if (o.fire) status = o.fire.by === 'truck' ? 'ไฟไหม้! รถดับเพลิงกำลังมา' : o.fire.by === 'apor' ? 'ไฟไหม้! อปพร. กำลังช่วยดับ' : o.fire.by === 'player' ? 'ชาวบ้านช่วยกันสาดน้ำ ไฟกำลังจะดับ' : 'ไฟไหม้! แตะบ้านเพื่อเรียกชาวบ้านช่วยกันดับไฟ';
    else if (o.b) status = (o.lvl > 1 ? 'กำลังต่อเติม' : 'กำลังสร้าง') + ' · อีก ' + fmtTime((o.b - G.S.town.clock));
    else {
      const cap = G.houseCap(o);
      status = 'บ้านเลเวล ' + o.lvl + ' · อยู่ ' + people.length + '/' + cap + ' คน';
      if (G.familyOn() && people.length < cap && people.filter((p) => !p.kid).length >= 2) status += ' · มีห้องว่างรอลูก';
    }
    // ครอบครัว (0.12): ใครเป็นเด็ก ใครอยากแยกบ้าน ใครกำลังย้ายไปบ้านใหม่ / ใครกำลังจะย้ายมาบ้านนี้
    const tag = (p) => {
      if (G.isSick(p)) return 'ป่วย';
      if (p.moveTo) return 'กำลังย้ายไปบ้านใหม่';
      if (p.wantHome) return 'อยากแยกบ้าน';
      if (p.kid) return 'เด็ก' + (p.school ? ' ไปโรงเรียน' : '');
      return '';
    };
    const who = people.map((p) => { const tg = tag(p); return `<span class="who-chip${G.isSick(p) ? ' sick' : ''}${p.kid ? ' kid' : ''}">${faceImg(p, 'sm')}${p.name}${tg ? ` <em>(${tg})</em>` : ''}</span>`; }).join('');
    const coming = G.S.citizens.filter((p) => p.moveTo === o.id && p.home !== o.id);
    if (coming.length) status += ' · ' + coming.map((p) => p.name).join(' ') + 'กำลังจะย้ายมาอยู่';
    const wants = people.filter((p) => p.wantHome && !p.moveTo);
    if (wants.length && !o.abandoned) {
      const room = G.zoneStats().resFree > 0 || G.houses().some((h) => h.abandoned && !h.b);
      status += ' · ' + wants.map((p) => p.name).join(' ') + (room ? 'อยากแยกบ้าน รอย้ายไปบ้านใหม่เร็ว ๆ นี้' : 'อยากแยกบ้าน แต่ยังไม่มีที่ (วาดโซนบ้านเพิ่ม)');
    }
    const ill = people.filter(G.isSick);
    if (ill.length && !o.abandoned) status += ' · ' + ill.map((p) => `${p.name}${p.care === 'hospital' ? 'อยู่โรงพยาบาล' : 'พักอยู่บ้าน'} หายในอีก ${fmtTime(p.sick - G.S.town.clock)}`).join(' · ');
    showBubble({ kind: 'house', o, ax: c[0], ay: c[1] - (o.lvl === 3 ? 74 : 56) },
      `<div class="tip col"><b>${o.abandoned ? (o.burnt ? 'ซากบ้านไฟไหม้' : 'บ้านร้าง') : 'บ้านของ' + (people[0] ? people[0].name : 'ชาวเมือง')}</b><small id="houseStatus"${o.fire ? ' class="sicktxt"' : ''}>${status}</small>${who ? '<div class="chips">' + who + '</div>' : ''}</div>`);
  };

  UI.openLotTip = function (o) {
    const c = R.iso(o.x + 0.5, o.y + 0.5);
    showBubble({ kind: 'lot', o, ax: c[0], ay: c[1] - 26 },
      `<div class="tip"><img src="${icon('lot')}" alt=""><div class="tipbody"><b>ที่ดินว่าง</b><small>ถ้าความสุขถึง ${D.town.growAt} ขึ้นไป<br>ครอบครัวใหม่จะย้ายมาสร้างบ้านตรงนี้</small></div></div>`);
  };

  UI.openVillagerTip = function (v) {
    let thought = FC.T.thought(v.id);
    const home = G.byId(v.c.home);
    let sub = home ? 'บ้านเลเวล ' + home.lvl : '';
    if (G.isSick(v.c)) {
      showBubble({ kind: 'villager', v, ax: 0, ay: 0, follow: v },
        `<div class="tip">${faceImg(v.c, 'md')}<div class="tipbody"><b>${v.c.name}</b><small class="sicktxt">ป่วย (${v.c.ill || 'ไข้หวัด'}) · หายในอีก ${fmtTime(v.c.sick - G.S.town.clock)}</small><span class="quote">“ไม่ค่อยสบาย ขอไปพักก่อนนะ”</span></div></div>`);
      return;
    }
    if (v.c.kid) sub = 'เด็ก · ' + (G.factorOn('edu') ? (G.inSchool(v.c) ? 'ไปโรงเรียน · ' : 'ยังไม่มีโรงเรียนใกล้บ้าน · ') : '') + sub;
    if (G.clothOn() && G.clothAge(v.c) >= D.cloth.every && G.mood() !== 'protest') {
      sub = 'เสื้อผ้าใส่มา ' + G.clothAge(v.c) + ' วันแล้ว · ' + sub;
      if (v.c.clothMiss === G.S.town.day || Math.random() < 0.5) thought = v.c.clothMiss === G.S.town.day ? 'ไปตลาดแล้ว ไม่มีเสื้อผ้าขายเลย' : 'อยากได้เสื้อตัวใหม่จัง';
    }
    else if (G.educated(v.c)) sub = 'มีความรู้ · ' + sub;
    else if (v.c.work && D.jobs[v.c.job]) {
      const wp = G.byId(v.c.work);
      sub = D.jobs[v.c.job].name + (wp && wp.b && wp.b > G.S.town.clock ? ' (รอโรงสีสร้างเสร็จ)' : '') + ' · ' + sub;
    } else if (v.c.job !== 'farmer') {
      sub = 'ว่างงาน กำลังหางาน · ' + sub;
      if (G.mood() !== 'protest' && Math.random() < 0.6) thought = FC.T.joblessLine();
    }
    if (v.c.job === 'farmer') {
      // ชาวนา: บอกนิสัย กำไรเมื่อวาน และเหตุผลที่เลือกปลูกวันนี้
      const EE = FC.E, e = G.S.econ, say = e && e.says ? e.says.find((q) => q.cid === v.id) : null;
      sub = 'ชาวนา · นิสัย' + EE.TRAIT_NAME[v.c.trait] + (v.c.lastProfit !== undefined ? ' · กำไรเมื่อวาน ' + (v.c.lastProfit >= 0 ? '+' : '') + v.c.lastProfit : '');
      if (say && G.mood() !== 'protest') thought = say.text;
    }
    showBubble({ kind: 'villager', v, ax: 0, ay: 0, follow: v },
      `<div class="tip">${faceImg(v.c, 'md')}<div class="tipbody"><b>${v.c.name}</b><small>${sub}</small><span class="quote">“${thought}”</span></div></div>`);
    FC.T.say(v.id, thought, 3, G.mood() === 'protest' || G.mood() === 'complain');
  };

  // ---------------- วางของที่ซื้อ ----------------
  UI.startPlacing = function (id) {
    UI.placing = id;
    $('placeCancel').textContent = 'ยกเลิก';
    $('placeText').textContent = id === 'lot' ? 'แตะพื้นหญ้าที่ติดถนน เพื่อวางที่ดินสร้างบ้าน'
      : id === 'waterplant' ? 'แตะพื้นหญ้าที่ติดถนนและใกล้บึงน้ำ เพื่อวางโรงผลิตน้ำประปา'
      : D.services[id] ? 'แตะพื้นหญ้าที่ติดถนน เพื่อวาง' + G.shopItem(id).name + (D.services[id].radius < 99 ? ' · บ้านในวงสีเขียวจะได้รับการดูแล' : ' · ดูแลได้ทั้งเมือง')
      : 'แตะพื้นหญ้าว่าง ๆ เพื่อวาง' + G.shopItem(id).name;
    $('placeBar').className = '';
    $('dock').classList.add('hidden');
  };
  UI.stopPlacing = function () {
    UI.placing = null;
    $('placeBar').className = 'hidden';
    $('dock').classList.remove('hidden');
  };
  // ---------------- วาดผังเมือง ----------------
  UI.zoning = null;
  UI.zonePan = false;
  function zoneBarText() {
    const k = UI.zoning;
    if (!k) return;
    const what = k === 'erase' ? 'ลบโซน' : 'วาด' + D.zones[k].name;
    $('placeText').textContent = UI.zonePan ? 'ลากเพื่อเลื่อนจอ · กด "' + what + '" เพื่อวาดต่อ' : 'ลากบนพื้นเพื่อ' + what + ' (ลากเป็นสี่เหลี่ยม) · สองนิ้วเลื่อนจอ';
    $('placePan').textContent = UI.zonePan ? what : 'เลื่อนจอ';
  }
  UI.startZoning = function (kind) {
    UI.stopPlacing();
    UI.closeBubble();
    UI.zoning = kind;
    UI.zonePan = false;
    $('placeCancel').textContent = 'เสร็จ';
    $('placePan').classList.remove('hidden');
    $('placeBar').className = 'zone';
    $('dock').classList.add('hidden');
    zoneBarText();
  };
  UI.stopZoning = function () {
    UI.zoning = null;
    UI.zonePan = false;
    $('placePan').classList.add('hidden');
    $('placeBar').className = 'hidden';
    $('dock').classList.remove('hidden');
  };
  UI.applyZone = function (cells) {
    const k = UI.zoning;
    if (!k) return;
    const n = G.paintZone(k, cells);
    if (n) {
      FC.A.plant();
      const lost = k === 'erase' ? 0 : cells.filter(([x, y]) => G.zoneAt(x, y) === k && G.buildable(x, y) && !G.zoneServed(x, y, k)).length;
      if (lost) UI.toast(`วาด${D.zones[k].name}แล้ว ${n} ช่อง แต่ถนนยังไปไม่ถึง ${lost} ช่อง สร้างถนนต่อจากในเมืองไปให้ถึงก่อน ${k === 'ind' ? 'นักลงทุน' : 'ชาวเมือง'}ถึงจะมาสร้าง`, 'warn', 3800);
      else UI.toast(k === 'erase' ? `ลบโซนแล้ว ${n} ช่อง` : `วาด${D.zones[k].name}แล้ว ${n} ช่อง`);
    } else {
      FC.A.err();
      UI.toast(k === 'erase' ? 'ไม่มีโซนว่างให้ลบตรงนี้' : 'วาดตรงนี้ไม่ได้ (ถนน น้ำ มีสิ่งก่อสร้าง หรือเป็นโซนนี้อยู่แล้ว)', 'warn');
    }
  };
  // แตะช่องว่างในโซน: บอกว่าจะมีอะไรเกิดขึ้นที่นี่
  UI.openZoneTip = function (x, y, kind) {
    const c = R.iso(x + 0.5, y + 0.5), Z = D.zones[kind];
    let status;
    const served = G.zoneServed(x, y, kind);
    if (!served) status = G.nextToRoad(x, y)
      ? 'ถนนตรงนี้ยังไม่ต่อกับถนนในเมือง ต่อถนนให้ถึงก่อน ชาวเมืองถึงจะมาสร้าง'
      : kind === 'res' ? 'ถนนยังไปไม่ถึง รัฐต้องสร้างถนนจากในเมืองมาติดช่องนี้ก่อน ถึงจะมีคนมาสร้างบ้าน'
      : kind === 'ind' ? 'ถนนยังไปไม่ถึง สร้างถนนจากในเมืองมาติดโซนนี้ก่อน นักลงทุนถึงจะมาสร้างโรงสี'
      : 'ถนนยังไปไม่ถึง สร้างถนนมาติดโซนนี้ หรือรอให้ที่นาข้าง ๆ ขยายมาถึง';
    else if (kind === 'res') status = `ถนนถึงแล้ว ครอบครัวใหม่จะมาสร้างบ้านที่นี่ เมื่อความสุขถึง ${D.town.growAt}`;
    else if (kind === 'ind') status = `ถนนถึงแล้ว นักลงทุนจะมาสร้างโรงสี (ใช้ที่ 2×2) เมื่อมีคนว่างงาน ${D.mill.minJobless} คนขึ้นไป` + (G.clothOn() ? ' · หรือโรงทอผ้าเมื่อเมืองต้องการเสื้อผ้า' : '');
    else status = 'ถนนถึงแล้ว คนว่างงานจะมาบุกเบิกเป็นที่นา เมื่อทำนาแล้วคุ้ม';
    showBubble({ kind: 'zone', o: { x, y, type: 'zone' }, ax: c[0], ay: c[1] - 10 },
      `<div class="tip"><img src="${icon('zone_' + kind)}" alt=""><div class="tipbody"><b>${Z.name} (ว่าง)</b><small>${status}</small><button class="btn ghost sm" id="zoneRm">ลบโซนช่องนี้</button></div></div>`);
    $('zoneRm').onclick = () => { G.paintZone('erase', [[x, y]]); FC.A.pop(); UI.closeBubble(); };
  };

  UI.tryPlaceAt = function ([x, y]) {
    if (!UI.placing) return;
    const id = UI.placing;
    if (FC.M.hiddenSpot && FC.M.hiddenSpot(id, x, y)) {
      FC.A.err();
      UI.toast('ตรงนี้อยู่หลังอาคาร มองไม่เห็นและแตะไม่ถึง วางที่อื่นนะ', 'warn');
      return;
    }
    const r = G.buyAndPlace(id, x, y);
    if (r.ok) {
      FC.A.pop();
      FC.M.poof(r.o, ['#ffffff', '#8fd14f', '#ffd84a']);
      FC.M.pop(r.o);
      if (id === 'road' && G.S.coins >= G.shopPrice('road')) {
        $('placeText').textContent = 'วางถนนต่อได้เลย · กดเสร็จเมื่อพอแล้ว';
        $('placeCancel').textContent = 'เสร็จ';
        return;
      }
      UI.toast('วาง' + G.shopItem(id).name + 'แล้ว!');
      UI.stopPlacing();
    } else {
      FC.A.err();
      UI.toast(r.msg, 'warn');
    }
  };

  // ---------------- หน้าต่างกลางจอ ----------------
  function openPanel(kind, title, render, live) {
    panel = { kind, render, live };
    $('panelTitle').textContent = title;
    $('overlay').className = 'k-' + kind;
    render($('panelBody'));
    $('panelBody').scrollTop = 0;
  }
  UI.openPanel = openPanel; // ให้ cloud.js เปิดหน้าเลือกเมืองได้
  UI.closePanel = function () {
    const was = panel && panel.kind;
    panel = null;
    $('overlay').className = 'hidden';
    if (was === 'levelup' && levelQueue.length) showNextLevel();
    else if (farmIntroPending && was !== 'farmintro') UI.openFarmIntro();
    else if (was === 'farmintro' && G.S.migratedZones && !G.S.seenZones) UI.openZoneIntro();
    else if (jobsIntroPending && was !== 'jobsintro') UI.openJobsIntro();
    else if (introQ.length) openIntro(introQ.shift());
  };

  UI.openBarn = function () { FC.A.click(); openPanel('barn', 'โกดัง', renderBarn, true); };
  function renderBarn(body) {
    const S = G.S, used = G.barnUsed();
    const pct = Math.min(100, (used / S.barnCap) * 100);
    let h = `<div class="cap"><span>ความจุ</span><div class="capbar"><div class="${pct >= 90 ? 'full' : ''}" style="width:${pct}%"></div></div><b>${used} / ${S.barnCap}</b></div>`;
    const ids = D.cropIds.filter((id) => G.count(id) > 0);
    if (!ids.length) {
      h += '<p class="empty">โกดังยังว่างอยู่เลย ลองปลูกอะไรสักอย่างสิ!</p>';
    } else {
      h += '<div class="grid">';
      ids.forEach((id) => {
        const c = D.crops[id], n = G.count(id);
        h += `<div class="card item"><img class="big" src="${icon(id)}" alt=""><div class="iname">${c.name}</div><div class="icount">×${n}</div>` +
          `<div class="sellrow"><button class="btn yellow sm" data-sell="${id}" data-q="1">ขาย <img class="mini" src="${icon('coin')}" alt="">${c.price}</button>` +
          (n >= 5 ? `<button class="btn yellow sm" data-sell="${id}" data-q="5">×5</button>` : '') + '</div></div>';
      });
      h += '</div>';
    }
    const up = G.barnUpgradePrice();
    h += `<div class="card row"><img class="big" src="${icon('barn')}" alt=""><div class="grow1"><b>ขยายโกดัง</b><small>เพิ่มที่เก็บอีก ${D.barn.step} ช่อง</small></div>` +
      `<button class="btn green" id="upBarn" ${S.coins < up ? 'disabled' : ''}><img class="mini" src="${icon('coin')}" alt="">${fmt(up)}</button></div>`;
    h += '<p class="hint">ส่งของตามคำสั่งซื้อที่กระดาน ได้เงินมากกว่าขายตรงนี้ 50%</p>';
    body.innerHTML = h;
    body.querySelectorAll('[data-sell]').forEach((b) => {
      b.onclick = () => {
        const r = b.getBoundingClientRect();
        const gain = G.sell(b.dataset.sell, +b.dataset.q);
        if (gain) {
          FC.A.coin();
          FC.M.fly('coin', r.left + r.width / 2, r.top, 'coins', 0);
          FC.M.floatText(r.left + r.width / 2, r.top - 6, '+' + gain, '#ffd84a');
        }
      };
    });
    $('upBarn').onclick = () => {
      if (G.upgradeBarn()) { FC.A.level(); UI.toast('ขยายโกดังแล้ว! ความจุ ' + G.S.barnCap + ' ช่อง'); }
    };
  }

  UI.openOrders = function () { FC.A.click(); openPanel('orders', 'คำสั่งซื้อจากชาวเมือง', renderOrders, true); };
  function renderOrders(body) {
    let h = '<div class="orders">';
    G.S.orders.forEach((o, i) => {
      if (!o || o.cd) {
        h += `<div class="card order wait"><div class="dots"><i></i><i></i><i></i></div><div>มีคนกำลังเดินมาสั่งของ<br><b data-cd="${o ? o.cd : 0}"></b></div></div>`;
        return;
      }
      const can = G.canFulfill(o);
      h += `<div class="card order ${can ? 'can' : ''}">` +
        `<div class="who"><img class="face" src="${icon('face' + o.face)}" alt=""><div><b>${o.who}</b><small>อยากได้</small></div></div>` +
        '<div class="needs">' + o.items.map((it) => {
          const have = G.count(it.id);
          return `<div class="need ${have >= it.qty ? 'ok' : ''}"><img src="${icon(it.id)}" alt="${D.crops[it.id].name}"><span>${Math.min(have, it.qty)}/${it.qty}</span></div>`;
        }).join('') + '</div>' +
        `<div class="reward"><span><img class="mini" src="${icon('coin')}" alt="">${o.coins}</span><span><img class="mini" src="${icon('xp')}" alt="">${o.xp}</span></div>` +
        `<div class="oact"><button class="btn green" data-fill="${i}" ${can ? '' : 'disabled'}>ส่งของ</button><button class="btn ghost sm" data-trash="${i}">ทิ้ง</button></div>` +
        '</div>';
    });
    h += `</div><p class="hint">ส่งแล้วหรือทิ้งไป จะมีคนมาสั่งใหม่ใน ${D.orders.refillSec} วินาที</p>`;
    body.innerHTML = h;
    updateCountdowns();
    body.querySelectorAll('[data-fill]').forEach((b) => {
      b.onclick = () => {
        const r = b.getBoundingClientRect();
        const bx = r.left + r.width / 2, by = r.top + r.height / 2;
        const o = G.fulfill(+b.dataset.fill);
        if (!o) return;
        FC.A.coin();
        for (let k = 0; k < 5; k++) FC.M.fly('coin', bx + (k - 2) * 10, by, 'coins', k * 0.07);
        FC.M.fly('xp', bx, by, 'xp', 0.3);
        FC.M.floatText(bx, by - 20, '+' + o.coins, '#ffd84a');
        UI.toast(o.who + ' ขอบคุณมากเลย!');
      };
    });
    body.querySelectorAll('[data-trash]').forEach((b) => {
      b.onclick = () => { FC.A.click(); G.discard(+b.dataset.trash); };
    });
  }
  function updateCountdowns() {
    document.querySelectorAll('[data-cd]').forEach((el) => {
      const cd = +el.dataset.cd;
      el.textContent = cd ? 'อีก ' + fmtTime((cd - Date.now()) / 1000) : '';
    });
  }

  UI.openShop = function () { FC.A.click(); openPanel('shop', 'ร้านค้า', renderShop, true); };
  function renderShop(body) {
    const S = G.S;
    // ผังเมือง: วาดโซนแล้วชาวเมืองสร้างเอง (ไม่เสียเงิน)
    let h = '<div class="sub">ผังเมือง <small class="soft">วาดโซน แล้วชาวเมืองมาสร้างเอง (ไม่เสียเงิน)</small></div><div class="list">';
    [['res', D.zones.res.name, D.zones.res.desc], ['farm', D.zones.farm.name, D.zones.farm.desc], ['ind', D.zones.ind.name, D.zones.ind.desc], ['erase', 'ลบโซน', 'ยกเลิกโซนในช่องที่ยังไม่มีใครสร้าง']].forEach(([k, name, desc]) => {
      const locked = !G.zoneUnlocked(k);
      h += `<div class="card row ${locked ? 'locked' : ''}"><img class="big" src="${icon('zone_' + k)}" alt=""><div class="grow1"><b>${name}</b><small>${desc}</small></div>` +
        (locked ? `<span class="lvtag">Lv.${D.zones[k].level}</span>` : `<button class="btn ${k === 'erase' ? 'ghost' : 'green'}" data-zone="${k}">${k === 'erase' ? 'ลบ' : 'วาด'}</button>`) + '</div>';
    });
    h += '</div>';
    ['ฟาร์ม', 'เมือง', 'บริการรัฐ', 'ชุมชน', 'ตกแต่ง'].forEach((cat) => {
      h += `<div class="sub">${cat}</div><div class="list">`;
      D.shop.filter((it) => it.cat === cat).forEach((it) => {
        const locked = S.level < it.level;
        const price = G.shopPrice(it.id);
        const done = G.soldOut(it.id);
        h += `<div class="card row ${locked ? 'locked' : ''}"><img class="big" src="${icon(it.id)}" alt=""><div class="grow1"><b>${it.name}</b><small>${it.desc}</small></div>` +
          (locked
            ? `<span class="lvtag">Lv.${it.level}</span>`
            : done ? '<span class="lvtag ok">มีแล้ว</span>'
            : `<button class="btn green" data-buy="${it.id}" ${S.coins < price ? 'disabled' : ''}><img class="mini" src="${icon('coin')}" alt="">${fmt(price)}</button>`) +
          '</div>';
      });
      h += '</div>';
    });
    h += '<div class="sub">เร็ว ๆ นี้</div><div class="list">';
    D.comingSoon.forEach((c) => {
      h += `<div class="card row locked"><img class="big" src="${icon('lock')}" alt=""><div class="grow1"><b>${c.name}</b><small>มาในอัปเดตถัดไป</small></div><span class="lvtag">Lv.${c.level}</span></div>`;
    });
    h += '</div>';
    body.innerHTML = h;
    body.querySelectorAll('[data-buy]').forEach((b) => {
      b.onclick = () => { FC.A.click(); UI.closePanel(); UI.startPlacing(b.dataset.buy); };
    });
    body.querySelectorAll('[data-zone]').forEach((b) => {
      b.onclick = () => { FC.A.click(); UI.closePanel(); UI.startZoning(b.dataset.zone); };
    });
  }

  // ---------------- ศาลาว่าการ ----------------
  UI.openHall = function () { FC.A.click(); openPanel('hall', 'ศาลาว่าการ', renderHall, true); };
  const FACT = {
    food: ['อาหาร', 'คนที่มาซื้อวันนี้ได้อาหารครบไหม', 'ของชาวนายังไม่พอ เอาผลผลิตจากโกดังไปวางขายที่ตลาด หรือวาดโซนเกษตร (สีเขียว) เพิ่ม ให้ชาวนาบุกเบิกที่นา (คนละ 1 ชิ้นต่อวัน ขาย 3 ชนิดขึ้นไปได้โบนัส)'],
    tax: ['ภาษี', 'ภาษียิ่งสูงชาวเมืองยิ่งไม่พอใจ', 'ลดภาษีลงถ้าชาวเมืองเริ่มบ่น'],
    beauty: ['ความสวย', 'ดอกไม้ ม้านั่ง ต้นไม้ที่ปลูก', 'ซื้อของตกแต่งจากร้านค้า ยิ่งคนเยอะยิ่งต้องแต่งเยอะ'],
    water: ['น้ำสะอาด', 'บ่อน้ำ 1 บ่อพอสำหรับ ' + D.town.wellServes + ' คน · บ้านในวงหอถังประปาใช้น้ำประปา', 'สร้างบ่อน้ำเพิ่ม หรือสร้างหอถังประปา (เลเวล 3) ใกล้บ้าน · โรงผลิตน้ำประปา (เลเวล 6) ส่งน้ำได้ทั้งเมือง'],
    safety: ['ความปลอดภัย', 'มีขโมยขึ้นบ้านหรือไฟไหม้บ้างไหม', 'สร้างป้อมตำรวจใกล้บ้านและตลาด เปิด อปพร. ด้านล่าง และลดคนว่างงาน (ว่างงานเยอะ ขโมยเยอะ)'],
    clean: ['ความสะอาด', 'มีกองขยะทิ้งไว้ในเมืองไหม', 'สร้างธนาคารขยะใกล้บ้าน (กองขยะในวงถูกเก็บทุกเช้า) หรือแตะกองขยะเพื่อจ้างคนเก็บ'],
    price: ['ค่าครองชีพ', 'ราคาอาหารในตลาดแพงกว่าปกติไหม', 'เอาของจากโกดังไปวางขายตอนของขาดตลาด ราคาจะลดลงไม่เกินราคาปกติ'],
    farm: ['รายได้ชาวนา', 'ชาวนาขายผลผลิตแล้วได้กำไรไหม', 'สร้างกระดานราคากลาง/สหกรณ์ หรือเปิดรับซื้อผลผลิตส่วนเกินที่ตลาด'],
    jobs: ['งาน', 'คนวัยทำงานมีงานทำไหม', 'สร้างงานเพิ่ม: วาดโซนเกษตรให้คนมาทำนา สร้างสหกรณ์ หรือวาดโซนอุตสาหกรรมให้นักลงทุนมาสร้างโรงสี'],
    housing: ['ที่อยู่อาศัย', 'ลูกที่โตแล้วมีบ้านของตัวเองไหม', 'วาดโซนที่อยู่อาศัย (สีเหลือง) ติดถนนเพิ่ม ลูกที่โตแล้วจะแยกไปสร้างบ้านเอง หรือซ่อมบ้านร้างก่อน'],
    leisure: ['ที่พักผ่อน', 'บ้านอยู่ใกล้สวน สนามเด็กเล่น วัด หรือสนามฟุตบอลไหม', 'สร้างสนามเด็กเล่น (เลเวล 3) สวนสาธารณะและวัด (เลเวล 5) สนามฟุตบอล (เลเวล 6) ใกล้บ้าน'],
    edu: ['การศึกษา', 'เด็ก ๆ ได้ไปโรงเรียนไหม', 'สร้างโรงเรียนให้บ้านที่มีเด็กอยู่ในวงสีเขียว เด็กที่ได้เรียนโตขึ้นจะจ่ายภาษีมากขึ้น'],
    clothing: ['เครื่องนุ่งห่ม', 'ชาวเมืองมีเสื้อผ้าใหม่ใส่ไหม', 'ต้องมีโรงทอผ้า: วาดโซนอุตสาหกรรม (สีม่วง) ติดถนน นักลงทุนจะมาสร้างเอง · ฝ้ายไม่พอ ปลูกฝ้ายแล้วเอาไปวางที่ตลาด หรือวาดโซนเกษตรเพิ่มให้ชาวนาปลูก'],
    health: ['สุขภาพ', 'ชาวเมืองป่วยกันมากไหม', 'สร้าง รพ.สต. ติดถนนใกล้บ้าน เปิด อสม. ด้านล่าง ให้อาหารและน้ำพอ และอย่าให้บ้านอยู่ใกล้โรงสี'],
  };
  // หมวดความพอใจในศาลาว่าการ (หัวข้อที่ยังไม่ปลดล็อกจะยังไม่โชว์)
  const FGROUPS = [
    ['ปัจจัย 4', 'ของจำเป็นที่ทุกคนต้องมี', ['food', 'clothing', 'housing', 'health']],
    ['บริการรัฐ', 'สิ่งที่เมืองต้องจัดให้', ['water', 'safety', 'clean']],
    ['เศรษฐกิจ', 'งาน รายได้ และค่าครองชีพ', ['jobs', 'tax', 'price', 'farm']],
    ['ชีวิตดี', 'ทำให้เมืองน่าอยู่', ['beauty', 'leisure', 'edu']],
  ];
  // น้ำ / ความปลอดภัย / ความสะอาด: ตัวเลขจริงตอนนี้
  const liveHomes = () => G.houses().filter((o) => !o.abandoned);
  function waterLine() {
    const homes = liveHomes(), wells = G.S.objects.filter((o) => o.type === 'well').length;
    const piped = homes.filter(G.tapWater).length;
    return `<small class="flive">บ่อน้ำ ${wells} บ่อ (พอ ${wells * D.town.wellServes} คน)${piped ? ` · บ้านใช้น้ำประปา ${piped}/${homes.length} หลัง` : ''} · ชาวเมือง ${G.pop()} คน</small>`;
  }
  function safetyLine() {
    const t = G.S.town, SC = D.safety;
    const crimes = (t.crimes || []).filter((c) => c.day > t.day - SC.days).length;
    const burns = (t.burns || []).filter((c) => c.day > t.day - SC.burntDays).length;
    const homes = liveHomes();
    const guarded = homes.filter((h) => G.policeGuard(h.x, h.y) < 1).length;
    const vol = [];
    if (G.services('firestation').length) vol.push('มีสถานีดับเพลิง');
    else if (t.apor) vol.push('มี อปพร. ช่วยดับไฟ');
    return `<small class="flive">${SC.days} วันที่ผ่านมา ขโมยขึ้น ${crimes} ครั้ง${burns ? ` · บ้านไฟไหม้ ${burns} หลัง` : ''} · ตำรวจดูแลบ้าน ${guarded}/${homes.length} หลัง${vol.length ? ' · ' + vol.join(' ') : ''}</small>`;
  }
  function cleanLine() {
    const piles = G.S.objects.filter((o) => o.type === 'trash').length;
    const homes = liveHomes();
    const served = homes.filter((h) => G.trashLeft(h) < 1).length;
    return `<small class="flive">กองขยะในเมือง ${piles} กอง · บ้านที่มีคนเก็บขยะ ${served}/${homes.length} หลัง</small>`;
  }
  // เครื่องนุ่งห่ม: ใครมีเสื้อผ้าใหม่ เสื้อผ้าในตลาด โรงทอผ้า
  function clothLine() {
    const res = G.residents(), CL = D.cloth, t = G.S.town;
    const fresh = res.filter((c) => G.clothAge(c) < CL.every).length;
    const tx = G.textiles(true), ready = G.textiles();
    const cb = t.cbuys || [];
    let s = `มีเสื้อผ้าใหม่ ${fresh}/${res.length} คน · เสื้อผ้าในตลาด ${G.clothStock()} ชุด`;
    if (cb.length) s += ` · วันนี้มีคนจะไปซื้อ ${cb.length} คน (ได้แล้ว ${t.clothSold || 0})`;
    s += !tx.length ? ' · ยังไม่มีโรงทอผ้า' : ready.length < tx.length ? ' · โรงทอผ้ากำลังสร้าง' : ` · โรงทอผ้า ${tx.length} แห่ง`;
    return `<small class="flive">${s}</small>`;
  }
  // สุขภาพ: ป่วยกี่คน ใครดูแล และค่าดูแลบริการ
  function healthLine() {
    const L = G.sickList(), homes = G.houses().filter((o) => !o.abandoned);
    const hosp = L.filter((c) => c.care === 'hospital').length;
    let s = L.length ? `วันนี้ป่วย ${L.length} คน${hosp ? ' (อยู่โรงพยาบาล ' + hosp + ')' : ''} หยุดงานอยู่` : 'วันนี้ไม่มีใครป่วย';
    if (G.services('hospital').length) s += ' · โรงพยาบาลดูแลทั้งเมือง';
    else if (homes.length) s += ` · บ้านที่ รพ.สต. ดูแล ${homes.filter((h) => G.coveredBy('clinic', h.x, h.y)).length}/${homes.length} หลัง`;
    return `<small class="flive">${s}</small>`;
  }
  // งาน: มีงาน/ว่างงาน และที่ทำงานแต่ละแห่ง (ตำแหน่งที่มีคน/ทั้งหมด)
  function jobsLine() {
    const js = G.jobStats();
    const by = {};
    js.places.forEach((p) => {
      const b = by[p.type] || (by[p.type] = { n: 0, slots: 0 });
      b.n += p.filled; b.slots += p.slots;
    });
    const chips = Object.keys(by).map((k) => `${D.jobs[k].place} ${by[k].n}/${by[k].slots}`);
    if (js.farmers) chips.push(`ชาวนา ${js.farmers}`);
    return `<small class="flive">มีงานทำ ${js.workers} คน · ว่างงาน ${js.jobless} คน<br>${chips.join(' · ')}</small>`;
  }
  function renderHall(body) {
    const S = G.S, t = S.town, f = G.factors(), mood = G.mood(), TCc = D.town;
    const moodIcon = mood === 'happy' ? 'happy' : mood === 'ok' ? 'okay' : mood === 'complain' ? 'sad' : 'angry';
    const status = {
      happy: 'เศรษฐกิจดี ชาวเมืองมีความสุข ครอบครัวใหม่อยากย้ายมาสร้างบ้าน',
      ok: `เมืองสงบดี ถ้าความสุขถึง ${TCc.growAt} จะมีคนย้ายมาเพิ่ม`,
      complain: 'ชาวเมืองเริ่มบ่น ถ้าต่ำกว่า ' + TCc.protestAt + ' จะออกมาประท้วง',
      protest: 'ชาวเมืองกำลังประท้วง! ไม่จ่ายภาษี ถ้ายังแย่ต่อไปจะย้ายออก',
    }[mood];
    const trend = f.target > t.H + 2 ? '<span class="up">กำลังดีขึ้น</span>' : f.target < t.H - 2 ? '<span class="down">กำลังแย่ลง</span>' : '<span>ทรงตัว</span>';
    const houses = G.houses();
    const zst = G.zoneStats();
    let h = `<div class="mood m-${mood}"><img src="${icon(moodIcon)}" alt=""><div class="grow1"><div class="moodnum">${t.H}<small>/100</small></div><div>${status}</div><small>แนวโน้มวันนี้: ${f.target} · ${trend}</small></div></div>`;
    h += '<div class="stats">' +
      `<div><img src="${icon('people')}" alt=""><b>${G.pop()}</b><small>ชาวเมือง</small></div>` +
      `<div><img src="${icon('house')}" alt=""><b>${houses.filter((o) => !o.abandoned).length}</b><small>บ้าน</small></div>` +
      `<div><img src="${icon('zone_res')}" alt=""><b>${zst.resFree}</b><small>ที่ว่างโซนบ้าน</small></div>` +
      `<div><img src="${icon('sun')}" alt=""><b>${t.day}</b><small>วันที่</small></div></div>`;
    h += `<p class="flowline">โซนบ้าน ${zst.res} ช่อง (ว่างพร้อมสร้าง ${zst.resFree}${zst.resNoRoad ? ' · ถนนยังไม่ถึง ' + zst.resNoRoad : ''}) · โซนเกษตร ${zst.farm} ช่อง${zst.ind ? ' · โซนอุตสาหกรรม ' + zst.ind + ' ช่อง' : ''}</p>`;
    if (!zst.resFree) h += `<p class="hint warnline">${zst.resNoRoad ? 'โซนที่อยู่อาศัยที่ถนนไปถึงเต็มแล้ว สร้างถนนไปถึงโซนที่วาดไว้ หรือวาดโซนสีเหลืองติดถนนเพิ่ม' : 'โซนที่อยู่อาศัยเต็มแล้ว ครอบครัวใหม่จะย้ายมาไม่ได้ วาดโซนสีเหลืองติดถนนเพิ่มที่ร้านค้า > ผังเมือง'}</p>`;
    h += '<div class="sub">ชาวเมืองพอใจแค่ไหน</div>';
    FGROUPS.forEach(([gname, gsub, keys]) => {
     keys = keys.filter((k) => G.factorOn(k));
     if (!keys.length) return;
     h += `<div class="fgroup"><b>${gname}</b><small>${gsub}</small></div><div class="factors">`;
     keys.forEach((k) => {
      const v = f[k];
      const cls = v >= 70 ? 'good' : v >= 40 ? 'mid' : 'bad';
      // อาหาร: บอกตัวเลขจริงของวันนี้ ให้เห็นว่าทำไมคะแนนขยับเองระหว่างวัน
      let live = '';
      if (k === 'food') {
        const done = t.buys.filter((q) => q.done).length;
        live = done
          ? `<small class="flive">วันนี้มาซื้อแล้ว ${done} คน ได้อาหาร ${t.sold} คน${t.kinds.length >= 3 ? ' · ของหลากหลาย +10' : ''} · คะแนนขยับทุกครั้งที่มีคนมาซื้อ</small>`
          : `<small class="flive">ยังไม่มีใครมาซื้อ · ตอนนี้ตลาดมีของ ${G.goodsCount()} ชิ้น สำหรับ ${G.pop()} คน</small>`;
      }
      if (k === 'jobs') live = jobsLine();
      if (k === 'health') live = healthLine();
      if (k === 'water') live = waterLine();
      if (k === 'safety') live = safetyLine();
      if (k === 'clean') live = cleanLine();
      if (k === 'housing') { const w = G.waitingHome().length, fr = G.zoneStats().resFree; live = `<small class="flive">${w ? `ลูกที่โตแล้วรอบ้านของตัวเอง ${w} คน` : 'ทุกคนมีบ้านแล้ว'} · ที่ว่างในโซนบ้าน ${fr} ช่อง</small>`; }
      if (k === 'leisure') { const hs = G.houses().filter((o) => !o.abandoned); live = `<small class="flive">บ้านที่มีที่พักผ่อนใกล้ ๆ ${hs.filter(G.leisureOf).length}/${hs.length} หลัง${G.festivalToday() ? ' · วันนี้มีงานวัด!' : ''}</small>`; }
      if (k === 'clothing') live = clothLine();
      if (k === 'edu') { const kids = G.residents().filter((c) => c.kid); live = `<small class="flive">เด็ก ${kids.length} คน ได้ไปโรงเรียน ${kids.filter(G.inSchool).length} คน${G.services('college').length ? ' · มีวิทยาลัย ทุกคนมีความรู้' : ''}</small>`; }
      if (k === 'beauty') {
        const sm = G.smokyHouses().length;
        if (sm) live = `<small class="flive">บ้าน ${sm} หลังอยู่ใกล้โรงสี โดนควัน ความสวยลดลง</small>`;
      }
      h += `<div class="fac"><div class="fhead"><b>${FACT[k][0]}</b><small>${FACT[k][1]}</small><span class="fval ${cls}">${v}</span></div>` +
        `<div class="fbar"><div class="${cls}" style="width:${v}%"></div></div>` + live + (v < 60 ? `<small class="ftip">${FACT[k][2]}</small>` : '') + '</div>';
     });
     h += '</div>';
    });
    if (S.level >= D.health.osmLevel) {
      // อาสาสมัคร: เปิด/ปิดได้ จ่ายค่าตอบแทนรายวัน
      const VOL = [
        ['osm', 'อสม.', 'อาสาสมัครสาธารณสุข', D.health.osmLevel, D.health.osmCost, !!t.osm,
          `เดินดูแลทุกบ้านทั้งเมือง ป่วยน้อยลง หายใน ${D.health.days.osm} วัน (ไม่มีใครดูแลหายใน ${D.health.days.none} วัน)`],
        ['apor', 'อปพร.', 'อาสาสมัครป้องกันภัยฝ่ายพลเรือน', D.safety.aporLevel, D.safety.aporCost, !!t.apor,
          `เกิดไฟไหม้ อปพร. วิ่งไปช่วยดับภายใน ${D.safety.aporSec} วินาที ไม่ต้องรอให้คุณแตะ`],
      ];
      h += '<div class="sub">อาสาสมัคร <small class="soft">จ่ายค่าตอบแทนรายวัน</small></div><div class="list">';
      VOL.forEach(([k, name, full, lv, cost, on, desc]) => {
        const locked = S.level < lv;
        h += `<div class="card row ${locked ? 'locked' : ''}"><img class="big" src="${icon(k)}" alt=""><div class="grow1"><b>${name} <small class="soft">${full}</small></b><small>${desc} · วันละ ${cost} เหรียญ</small></div>` +
          (locked ? `<span class="lvtag">Lv.${lv}</span>` : `<button class="btn ${on ? 'green' : 'ghost'} sm" data-vol="${k}">${on ? 'เปิดอยู่' : 'ปิดอยู่'}</button>`) + '</div>';
      });
      h += '</div>';
    }
    h += '<div class="sub">อัตราภาษี (เก็บตอนจบวัน)</div><div class="taxrow">';
    TCc.taxLevels.forEach((lv, i) => {
      h += `<button class="tax ${t.tax === i ? 'on' : ''}" data-tax="${i}"><b>${lv.name}</b><small>${lv.coins}/คนทำงาน/วัน</small></button>`;
    });
    const jst = G.jobStats(), wk = G.taxUnits();
    const svc = G.serviceUpkeep();
    h += `</div><p class="hint">เก็บจากคนที่ทำงานอยู่ ${jst.working} คน${jst.sick ? ' (ป่วยหยุดงาน ' + jst.sick + ' คน)' : ''} · รายได้ภาษีต่อวันตอนนี้ ≈ ${G.protesting() ? 0 : Math.round(wk * TCc.taxLevels[t.tax].coins)} เหรียญ${svc ? ' · ค่าดูแลบริการรัฐ ' + svc + '/วัน' : ''}</p>`;
    if (t.report) {
      const r = t.report;
      const ec = r.econ;
      const econLine = ec ? ` · ค่าครองชีพ ${Math.round(ec.cpi * 100)}% ของปกติ` + (ec.farmers ? ` · ชาวนากำไรเฉลี่ย ${ec.avgProfit >= 0 ? '+' : ''}${Math.round(ec.avgProfit)}` : '') + (ec.upkeep ? ` · ค่าดูแล -${ec.upkeep}` : '') : '';
      h += `<div class="sub">สรุปเมื่อวาน (วันที่ ${r.day})</div><div class="card report">ขายอาหารได้ ${r.sold}/${r.demand} ชิ้น${r.cloth ? ` · เสื้อผ้า ${r.cloth.sold}/${r.cloth.want} ชุด` : ''} · ภาษี ${r.protest ? 'ไม่ได้ (ประท้วง)' : '+' + r.tax}${econLine}${r.sick ? ' · ป่วยหยุดงาน ' + r.sick + ' คน' : ''}${r.svc ? ' · ค่าดูแลบริการรัฐ -' + r.svc : ''}` +
        (r.events.length ? '<ul>' + r.events.map((e) => `<li>${e.text}</li>`).join('') + '</ul>' : '') + '</div>';
    }
    body.innerHTML = h;
    body.querySelectorAll('[data-tax]').forEach((b) => {
      b.onclick = () => { FC.A.click(); G.setTax(+b.dataset.tax); };
    });
    body.querySelectorAll('[data-vol]').forEach((b) => {
      b.onclick = () => {
        FC.A.click();
        const k = b.dataset.vol, on = !G.S.town[k];
        if (k === 'osm') G.setOsm(on); else G.setApor(on);
        UI.toast(k === 'osm' ? (on ? 'เปิด อสม. แล้ว ชาวเมืองป่วยน้อยลง หายเร็วขึ้น' : 'ปิด อสม. แล้ว')
          : (on ? 'เปิด อปพร. แล้ว ถ้าไฟไหม้จะมีคนไปช่วยดับเอง' : 'ปิด อปพร. แล้ว'));
        G.markDirty();
      };
    });
  }

  // ---------------- ตลาดชุมชน (ราคาลอยตัว ชาวนา นโยบายรัฐ) ----------------
  let mkTab = 'prices';
  UI.openMarket = function (tab) {
    FC.A.click();
    if (typeof tab === 'string') mkTab = tab;
    openPanel('market', 'ตลาดชุมชน', renderMarket, true);
  };
  const E = () => FC.E;
  const pct = (x) => (x >= 0 ? '+' : '') + Math.round(x * 100) + '%';
  function spark(h, now, p0) {
    const a = h.concat([now]).slice(-10);
    if (a.length < 2) return '<svg class="spark" viewBox="0 0 60 22"></svg>';
    const mx = Math.max(p0 * 1.6, ...a), mn = Math.min(p0 * 0.4, ...a);
    const X = (i) => ((i / (a.length - 1)) * 58 + 1).toFixed(1), Y = (v) => (21 - ((v - mn) / (mx - mn)) * 20).toFixed(1);
    const pts = a.map((v, i) => X(i) + ',' + Y(v)).join(' ');
    return `<svg class="spark" viewBox="0 0 60 22"><line x1="0" x2="60" y1="${Y(p0)}" y2="${Y(p0)}" class="norm"/><polyline points="${pts}"/><circle cx="${X(a.length - 1)}" cy="${Y(now)}" r="2.4"/></svg>`;
  }
  function renderMarket(body) {
    const S = G.S, t = S.town, pop = G.pop(), e = S.econ;
    const due = t.buys.filter((b) => !b.done).length;
    const f = G.factors();
    // ของในตลาดมาจาก 2 ทาง: ชาวนาเอาผลผลิตมาขายเองทุกเช้า + ของที่คุณเอามาวางจากโกดัง
    const EE = E(), hasFarm = S.objects.some((o) => o.type === 'plot');
    const fS = EE.foodOf(S, D).reduce((a, c) => a + EE.farmerStock(S, c), 0), mS = G.marketStock();
    const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
    const arrow = (flip) => `<svg class="arr" viewBox="0 0 20 20"><path d="${flip ? 'M18 10H5M10 4l-6 6 6 6' : 'M2 10h13M10 4l6 6-6 6'}"/></svg>`;
    let h = '<div class="flow">' +
      `<div class="src farm"><img src="${icon('farmer')}" alt=""><b>${hasFarm ? fS : '–'}</b><small>ของชาวนา</small><em>${hasFarm ? 'ปลูกแล้วเอามาขายเอง' : 'มีชาวนาตอนเลเวล ' + D.farm.unlockLevel}</em></div>` +
      arrow(false) +
      `<div class="mid"><img src="${icon('market')}" alt=""><b>${pop}</b><small>ต้องการ/วัน</small><em>ซื้อของชาวนาก่อน</em></div>` +
      arrow(true) +
      `<div class="src mine"><img src="${icon('barn')}" alt=""><b>${mS}</b><small>ของคุณ</small><em>ขายเมื่อของชาวนาไม่พอ</em></div>` +
      '</div>';
    h += `<p class="flowline">วันนี้ขายแล้ว: ของชาวนา ${sum(e.soldF)} · ของคุณ ${sum(e.soldS)} · ยังไม่มาซื้อ ${due} คน · ` +
      (sum(e.milled) ? `โรงสีรับซื้อของล้นตลาด ${sum(e.milled)} ชิ้น · ` : '') +
      `ค่าครองชีพ <b class="${f.cpi > 1.25 ? 'down' : f.cpi < 0.8 ? 'up' : ''}">${Math.round(f.cpi * 100)}%</b> ของปกติ</p>`;
    const tabs = [['prices', 'ราคาวันนี้'], ['farmers', 'ชาวนา'], ['policy', 'นโยบายรัฐ'], ['stock', 'ของคุณ']];
    h += '<div class="tabs">' + tabs.map(([k, n]) => `<button class="tab ${mkTab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('') + '</div>';
    if (mkTab === 'prices') h += pricesTab(S, e);
    else if (mkTab === 'farmers') h += farmersTab(S, e);
    else if (mkTab === 'policy') h += policyTab(S, e);
    else h += stockTab(S);
    body.innerHTML = h;
    body.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { FC.A.click(); mkTab = b.dataset.tab; renderMarket(body); body.scrollTop = 0; }; });
    body.querySelectorAll('[data-st]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.st;
        const q = G.stockMarket(id, +b.dataset.q);
        if (!q) { FC.A.err(); UI.toast('ชั้นวางเต็มแล้ว', 'warn'); return; }
        FC.A.plant();
        // บอกให้ชัดว่าทำไมของอาจยังไม่ขาย
        if (!E().isFood(D, id)) UI.toast(G.textiles().length ? `วาง${D.crops[id].name}แล้ว โรงทอผ้าจะมารับซื้อตอนเช้าถ้าของชาวนาไม่พอ` : `วาง${D.crops[id].name}แล้ว แต่ยังไม่มีโรงทอผ้ามารับซื้อ (ชาวเมืองไม่กินฝ้าย)`);
        else if (E().farmerStock(G.S, id) > 0) UI.toast(`ชาวนามี${D.crops[id].name}ขายอยู่ ของคุณจะขายเมื่อของชาวนาหมด`);
      };
    });
    body.querySelectorAll('[data-floor]').forEach((b) => { b.onclick = () => { FC.A.click(); G.setFloor(+b.dataset.floor); }; });
    body.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { FC.A.click(); UI.closePanel(); UI.openShop(); }; });
  }

  function pricesTab(S, e) {
    const EE = E(), crops = EE.cropsOf(S, D), board = G.has('priceboard');
    const fc = board ? EE.forecast(S, D, G.has('coop'), G.pop()) : null;
    let h = '<div class="ptable">';
    crops.forEach((c) => {
      const p0 = EE.P0(D, c), p = e.price[c], hist = e.hist[c] || [];
      const prev = hist.length ? hist[hist.length - 1] : p;
      const ch = prev ? (p - prev) / prev : 0;
      const m = p / p0;
      const cls = m >= 1.3 ? 'hot' : m <= 0.75 ? 'cool' : '';
      const fS = EE.farmerStock(S, c), sS = EE.stateStock(S, c), plan = e.plan[c] || 0;
      const fiber = !EE.isFood(D, c);
      h += `<div class="prow"><img src="${icon(c)}" alt=""><div class="pname"><b>${D.crops[c].name}</b><small>${fiber ? 'ขายโรงทอผ้า · ' : ''}ปกติ ${EE.unit(p0)}</small></div>` +
        `<div class="pnow ${cls}"><b>${EE.unit(p)}</b><small class="${ch > 0.04 ? 'up' : ch < -0.04 ? 'down' : ''}">${Math.abs(ch) > 0.04 ? (ch > 0 ? '▲ ' : '▼ ') + pct(ch) : 'คงที่'}</small></div>` +
        spark(hist, p, p0) +
        `<div class="pinfo"><span class="farm">ของชาวนา ${fS}</span><span class="mine">ของคุณ ${sS}</span><span>ปลูกวันนี้ ${plan} แปลง</span>` +
        (fc ? `<span class="fc">พรุ่งนี้ ~${EE.unit(fc[c])}</span>` : '') + '</div></div>';
    });
    // เสื้อผ้าจากโรงทอผ้า (ราคาคงที่) (0.13)
    if (G.clothOn()) {
      const tx = G.textiles().length, cb = S.town.cbuys || [];
      h += `<div class="prow"><img src="${icon('cloth')}" alt=""><div class="pname"><b>เสื้อผ้า</b><small>ของโรงทอผ้า</small></div>` +
        `<div class="pnow"><b>${D.cloth.price}</b><small>ราคาคงที่</small></div><svg class="spark" viewBox="0 0 60 22"></svg>` +
        `<div class="pinfo"><span class="farm">ในตลาด ${G.clothStock()} ชุด</span><span>วันนี้ขาย ${S.town.clothSold || 0}/${cb.length}</span>` +
        `<span>${tx ? 'ทอวันนี้ ' + (e.wove || 0) + ' ชุด' : 'ยังไม่มีโรงทอผ้า'}</span></div></div>`;
    }
    h += '</div>';
    const farming = S.objects.some((o) => o.type === 'plot');
    h += !farming
      ? '<p class="hint">ราคาขึ้นลงตามของที่มี ของขาดตลาด ราคาขึ้น · ของล้นตลาด ราคาลง</p>'
      : board
      ? '<p class="hint">มีกระดานราคากลางแล้ว: ชาวนาเห็นแผนการปลูกของกันและกัน เลยไม่แห่ปลูกพืชเดียวกันหมด ราคาจึงนิ่งขึ้น</p>'
      : '<p class="hint">ของล้นตลาด ราคาตก · ของขาดตลาด ราคาพุ่ง ชาวนามักแห่ปลูกพืชที่ราคาดีเมื่อวาน แล้วพรุ่งนี้ก็ล้นตลาด (วัฏจักรใยแมงมุม เหมือนชีวิตจริง)<br><button class="btn yellow sm" data-go="shop">สร้างกระดานราคากลาง</button> เพื่อดูราคาคาดการณ์และลดการแห่ปลูก</p>';
    return h;
  }

  function farmersTab(S, e) {
    const EE = E();
    const plots = S.objects.filter((o) => o.type === 'plot');
    if (!plots.length) {
      return S.level < D.farm.unlockLevel
        ? `<p class="empty">ถึงเลเวล ${D.farm.unlockLevel} รัฐจะแบ่งที่ดินทำกินให้ชาวเมืองมาทำนาเอง</p>`
        : '<p class="empty">ยังไม่มีที่นา วาดโซนเกษตร (สีเขียว) ที่ร้านค้า > ผังเมือง แล้วคนว่างงานจะมาบุกเบิกเอง<br><button class="btn yellow sm" data-go="shop">ไปวาดโซน</button></p>';
    }
    const fs = EE.farmers(S);
    const vacant = plots.filter((p) => !p.owner).length;
    const coop = G.has('coop');
    let food = 0;
    EE.foodOf(S, D).forEach((c) => { food += (e.plan[c] || 0) * EE.yieldOf(D, c, coop); });
    const pop = G.pop(), need = EE.plotsNeeded(S, D, pop, coop);
    let h = `<div class="mkhead three"><div><b>${fs.length}</b><small>ชาวนา</small></div><div><b>${plots.length}<small> / ~${Math.ceil(need)}</small></b><small>ที่ดินทำกิน / ที่พอเลี้ยงเมือง${vacant ? ' · ว่าง ' + vacant : ''}</small></div>` +
      `<div><b>~${Math.round(food)}<small> / ${pop}</small></b><small>ผลผลิตพรุ่งนี้ / ต้องการ (ชิ้น)</small></div></div>`;
    const zs = G.zoneStats();
    h += `<p class="flowline">โซนเกษตร ${zs.farm} ช่อง · ยังว่างให้บุกเบิก ${zs.farmFree} ช่อง${zs.farmNoRoad ? ` · ถนนยังไม่ถึง ${zs.farmNoRoad} ช่อง` : ''} · คนว่างงาน ${zs.jobless} คน</p>`;
    if (plots.length < need * 0.8) h += `<p class="hint warnline">ที่นายังน้อย ผลผลิตชาวนาไม่พอเลี้ยงเมือง เอาของจากโกดังไปวางขายช่วย${zs.farmFree < 2 ? ' และวาดโซนเกษตรเพิ่ม (ตอนนี้โซนเต็มแล้ว)' : ' ชาวนาจะบุกเบิกเพิ่มเองเมื่อทำนาแล้วคุ้ม'}</p>`;
    else if (plots.length > need * 1.4) h += '<p class="hint warnline">ที่ดินทำกินเยอะเกินความต้องการ ผลผลิตจะล้นตลาด ราคาตก ชาวนาขาดทุน</p>';
    if (!fs.length) h += '<p class="empty">ยังไม่มีใครมาทำนา คนว่างงานจะมารับที่ดินตอนเช้า</p>';
    fs.forEach((f) => {
      const ps = EE.plotsOf(S, f.id);
      const crops = ps.map((p) => (p.crop ? `<img class="mini2" src="${icon(p.crop)}" alt="${D.crops[p.crop].name}">` : '<span class="fallow">พักดิน</span>')).join('');
      const pr = f.lastProfit;
      const prTxt = pr === undefined ? '<small>เพิ่งเริ่ม</small>' : `<b class="${pr >= 0 ? 'up' : 'down'}">${pr >= 0 ? '+' : ''}${pr}</b><small>กำไรเมื่อวาน</small>`;
      const say = e.says ? e.says.find((q) => q.cid === f.id) : null;
      h += `<div class="card frow"><img class="face md" src="${icon('face' + f.face)}" alt=""><div class="grow1"><b>${f.name} <small class="trait t-${f.trait}">${EE.TRAIT_NAME[f.trait]}</small></b>` +
        `<small>${EE.TRAIT_DESC[f.trait]}${f.lossDays ? ' · ขาดทุนติดกัน ' + f.lossDays + ' วัน' : ''}</small>${say ? `<span class="quote">“${say.text}”</span>` : ''}</div>` +
        `<div class="fcrops">${crops}</div><div class="fprofit">${prTxt}</div></div>`;
    });
    const big = plots.filter((p) => p.mul > 1);
    if (big.length) h += `<p class="hint left boxed">แปลงใหญ่: ที่นาติดกัน ${Math.max(...big.map((p) => p.cl))} แปลง ได้ผลผลิตเพิ่ม +${Math.round((Math.max(...big.map((p) => p.mul)) - 1) * 100)}% (ที่นาติดกัน 4 แปลงขึ้นไปได้ +10% · 8 แปลงขึ้นไป +20%)</p>`;
    h += '<p class="hint">ชาวนาแต่ละคนมีนิสัยต่างกัน ตัดสินใจจากราคาที่เห็นเองทุกเช้า ถ้าขาดทุนหลายวันจนเงินเก็บหมดจะเลิกทำนา · วาดโซนเกษตรให้เป็นผืนเดียวกัน ที่นาจะต่อกันเป็นแปลงใหญ่</p>';
    return h;
  }

  function policyTab(S, e) {
    const EE = E(), C = EE.CFG;
    const board = G.has('priceboard'), coop = G.has('coop');
    let h = '<div class="sub">รับซื้อผลผลิตส่วนเกิน (ประกันราคา)</div>';
    h += '<div class="taxrow three">' + C.floors.map((fl, i) => `<button class="tax ${e.floor === i ? 'on' : ''}" data-floor="${i}"><b>${i ? 'ที่ ' + Math.round(fl * 100) + '%' : 'ปิด'}</b><small>${i ? 'ของราคาปกติ' : 'ปล่อยตามตลาด'}</small></button>`).join('') + '</div>';
    const bought = Object.keys(e.bought || {});
    h += '<p class="hint left">ถ้าราคาตกต่ำกว่าที่ประกันไว้ รัฐจะซื้อของจากชาวนาเข้าโกดังทุกเช้า (ใช้เงินคลัง + ที่ในโกดัง) ชาวนาไม่ขาดทุน แต่ถ้าประกันสูงไป ชาวนาจะปลูกเกินจนรัฐต้องซื้อเยอะ (เหมือนโครงการจำนำข้าว) ของที่ซื้อมาเอาไปส่งคำสั่งซื้อหรือวางขายตอนของขาดได้</p>';
    if (bought.length) h += '<div class="card report">เช้านี้รัฐรับซื้อ: ' + bought.map((c) => `<img class="mini" src="${icon(c)}" alt=""> ${e.bought[c]}`).join(' · ') + '</div>';
    h += '<div class="sub">อาคารของรัฐ</div>';
    h += `<div class="card row ${board ? '' : 'locked'}"><img class="big" src="${icon('priceboard')}" alt=""><div class="grow1"><b>กระดานราคากลาง</b><small>ชาวนาเห็นแผนการปลูกของทุกคน ไม่แห่ปลูกตามกัน · ดูราคาพรุ่งนี้ได้ · ค่าดูแล ${C.upkeep.priceboard}/วัน</small></div>${board ? '<span class="lvtag ok">ใช้งานอยู่</span>' : `<span class="lvtag">${S.level >= 3 ? 'ยังไม่มี' : 'Lv.3'}</span>`}</div>`;
    h += `<div class="card row ${coop ? '' : 'locked'}"><img class="big" src="${icon('coop')}" alt=""><div class="grow1"><b>สหกรณ์การเกษตร</b><small>ผลผลิตชาวนา +${Math.round((C.coopYield - 1) * 100)}% ค่าเมล็ดถูกลงครึ่งหนึ่ง · ค่าดูแล ${C.upkeep.coop}/วัน</small></div>${coop ? '<span class="lvtag ok">ใช้งานอยู่</span>' : `<span class="lvtag">${S.level >= 4 ? 'ยังไม่มี' : 'Lv.4'}</span>`}</div>`;
    h += '<div class="card row"><img class="big" src="' + icon('market') + '" alt=""><div class="grow1"><b>ของสำรองในตลาด (ของคุณ)</b><small>ชาวเมืองซื้อของชาวนาก่อน ของคุณขายเฉพาะตอนของชาวนาไม่พอ และช่วยกดราคาไม่ให้แพงเกินราคาปกติ</small></div></div>';
    if (!board || !coop) h += '<p class="hint"><button class="btn yellow sm" data-go="shop">ไปร้านค้า</button></p>';
    return h;
  }

  function stockTab(S) {
    const t = S.town, stock = G.marketStock();
    let h = '<p class="hint left boxed">ของที่คุณเอามาวางเป็น<b>ของสำรองของเมือง</b> ชาวเมืองซื้อของชาวนาก่อน ถ้าของชาวนาหมดหรือไม่พอ จึงซื้อของคุณ ช่วยให้อาหารไม่ขาดและราคาไม่แพงเกินปกติ · เงินขายรออยู่ที่ตลาดให้แตะเก็บ</p>';
    h += `<div class="cap"><span>ชั้นวางของคุณ</span><div class="capbar"><div class="${stock >= D.town.marketCap ? 'full' : ''}" style="width:${(stock / D.town.marketCap) * 100}%"></div></div><b>${stock} / ${D.town.marketCap}</b></div>`;
    const onShelf = D.cropIds.filter((id) => t.market[id] > 0);
    h += onShelf.length ? '<div class="shelf">' + onShelf.map((id) => `<div class="need ok"><img src="${icon(id)}" alt=""><span>${t.market[id]}</span></div>`).join('') + '</div>' : '';
    h += '<div class="sub">เอาของจากโกดังมาวางขาย</div>';
    const ids = D.cropIds.filter((id) => G.count(id) > 0);
    if (!ids.length) h += '<p class="empty">โกดังว่าง ไปเก็บเกี่ยวผลผลิตก่อนนะ</p>';
    else {
      h += '<div class="grid">';
      ids.forEach((id) => {
        const c = D.crops[id], n = G.count(id), each = G.price(id);
        h += `<div class="card item"><img class="big" src="${icon(id)}" alt=""><div class="iname">${c.name} <small>×${n}</small></div><small class="soft">ราคาวันนี้ ${each} <img class="mini" src="${icon('coin')}" alt="">/ชิ้น</small>` +
          `<div class="sellrow"><button class="btn green sm" data-st="${id}" data-q="1">+1</button><button class="btn green sm" data-st="${id}" data-q="5" ${n < 5 ? 'disabled' : ''}>+5</button><button class="btn green sm" data-st="${id}" data-q="999">ทั้งหมด</button></div></div>`;
      });
      h += '</div>';
    }
    h += '<p class="hint">เคล็ดลับ: วางของตอนของขาดตลาด (ราคาสีแดงในแท็บราคา) ขายได้ไวและราคาจะลดลงทันที' + (G.clothOn() ? ' · ฝ้ายที่วางไว้ โรงทอผ้าจะรับซื้อตอนเช้า' : '') + '</p>';
    return h;
  }

  // ---------------- ป๊อปอัปที่ดินทำกิน / สหกรณ์ ----------------
  UI.openPlotTip = function (o) {
    const c = R.iso(o.x + 0.5, o.y + 0.5);
    const S = G.S, EE = E();
    const f = o.owner ? S.citizens.find((q) => q.id === o.owner) : null;
    let html;
    if (!f) {
      html = `<div class="tip"><img src="${icon('plot')}" alt=""><div class="tipbody"><b>ที่ดินทำกินว่าง</b><small>คนว่างงานจะมารับไปทำตอนเช้า<br>ถ้าชาวนาทำแล้วได้กำไร หรืออาหารในเมืองไม่พอ</small><button class="btn yellow sm" id="rmObj">เก็บออก</button></div></div>`;
    } else {
      const coop = G.has('coop');
      const what = o.crop
        ? `ปลูก${D.crops[o.crop].name} · คาดว่าได้ ~${EE.yieldOf(D, o.crop, coop).toFixed(1)} ชิ้น<br>ราคาวันนี้ ${G.price(o.crop)} · ${EE.reason(D, o.crop, o.why)}`
        : 'วันนี้พักหน้าดิน (ราคาไม่คุ้มค่าเมล็ด)';
      html = `<div class="tip"><img class="face md" src="${icon('face' + f.face)}" alt=""><div class="tipbody"><b>ที่นาของ${f.name}</b><small>นิสัย${EE.TRAIT_NAME[f.trait]} · ${what}</small></div>${o.crop ? `<img src="${icon(o.crop)}" alt="">` : ''}</div>`;
    }
    showBubble({ kind: 'plot', o, ax: c[0], ay: c[1] - 30 }, html);
    const rm = $('rmObj');
    if (rm) rm.onclick = () => {
      const r = G.removeObj(o);
      if (r.ok) { FC.A.pop(); FC.M.poof(o, ['#5fc24d', '#8b5a2b', '#ffffff']); UI.closeBubble(); }
    };
  };
  UI.openCoopTip = function (o) {
    const c = R.iso(o.x + 1, o.y + 1);
    const C = E().CFG;
    showBubble({ kind: 'obj', o, ax: c[0], ay: c[1] - 80 },
      `<div class="tip"><img src="${icon('coop')}" alt=""><div class="tipbody"><b>สหกรณ์การเกษตร</b><small>ชาวนา ${E().farmers(G.S).length} คนเป็นสมาชิก<br>ผลผลิต +${Math.round((C.coopYield - 1) * 100)}% · ค่าเมล็ดถูกลงครึ่งหนึ่ง · ค่าดูแล ${C.upkeep.coop}/วัน</small><button class="btn ghost sm" id="mkGo">ดูตลาด</button></div></div>`);
    $('mkGo').onclick = () => { UI.closeBubble(); UI.openMarket('farmers'); };
  };

  UI.openMillTip = function (o) {
    const c = R.iso(o.x + 1, o.y + 1), clock = G.S.town.clock;
    let body;
    if (o.b && o.b > clock) {
      body = `<b>โรงสี (กำลังสร้าง)</b><small>นักลงทุนกำลังสร้าง อีก ${fmtTime(o.b - clock)}<br>เสร็จแล้วจะจ้างคนงาน ${D.jobs.mill.slots} คน</small>`;
    } else {
      const milled = (G.S.econ && G.S.econ.milled) || {};
      const got = Object.keys(milled).map((k) => D.crops[k].name + ' ' + milled[k] + ' ชิ้น').join(' · ');
      const sm = G.smokyHouses().length;
      body = `<b>โรงสี</b><small>คนงาน ${G.workersAt(o).length}/${D.jobs.mill.slots} คน (จ่ายภาษีทุกคน)<br>` +
        `รับซื้อ${D.mill.crops.map((k) => D.crops[k].name).join('/')}ที่ล้นตลาดจากชาวนา วันละไม่เกิน ${D.mill.buy} ชิ้น` +
        (got ? `<br>วันนี้รับซื้อ: ${got}` : '') + (sm ? `<br>ควันโรงสีโดนบ้าน ${sm} หลัง` : '') + '</small>' +
        '<button class="btn ghost sm" id="rmMill">รื้อโรงสี</button>';
    }
    showBubble({ kind: 'obj', o, ax: c[0], ay: c[1] - 96 },
      `<div class="tip"><img src="${icon('mill')}" alt=""><div class="tipbody">${body}</div></div>`);
    const rm = $('rmMill');
    if (!rm) return;
    let armed = false;
    rm.onclick = () => {
      if (!armed) { armed = true; rm.textContent = 'แตะอีกครั้ง: คนงานจะตกงาน และลบโซนตรงนี้'; return; }
      const r = G.removeObj(o);
      if (r.ok) { FC.A.pop(); FC.M.poof(o, ['#ffffff', '#b5533c', '#cfc8bb']); UI.closeBubble(); UI.toast('รื้อโรงสีแล้ว คนงานกลับไปหางานใหม่'); }
    };
  };

  // ---------------- โรงทอผ้า (0.13) ----------------
  UI.openTextileTip = function (o) {
    const c = R.iso(o.x + 1, o.y + 1), clock = G.S.town.clock, e = G.S.econ || {};
    let body;
    if (o.b && o.b > clock) {
      body = `<b>โรงทอผ้า (กำลังสร้าง)</b><small>นักลงทุนกำลังสร้าง อีก ${fmtTime(o.b - clock)}<br>เสร็จแล้วจะรับซื้อฝ้ายจากชาวนา และจ้างช่างทอผ้า ${D.jobs.textile.slots} คน</small>`;
    } else {
      const plan = G.clothPlan();
      body = `<b>โรงทอผ้า</b><small>ช่างทอผ้า ${G.workersAt(o).length}/${D.jobs.textile.slots} คน (จ่ายภาษีทุกคน)<br>` +
        `รับซื้อฝ้ายวันละไม่เกิน ${D.textile.buy} ชิ้น · ฝ้าย 1 ชิ้นทอได้ ${D.cloth.perCotton} ชุด` +
        `<br>เช้านี้รับซื้อฝ้าย ${e.cottonIn || 0} ชิ้น ทอได้ ${e.wove || 0} ชุด · ราคาฝ้ายวันนี้ ${G.price('cotton')}` +
        `<br>เสื้อผ้าในตลาด ${G.clothStock()} ชุด${plan.cottonWant ? ' · ยังต้องการฝ้ายอีก ~' + plan.cottonWant + ' ชิ้น' : ''}</small>` +
        '<button class="btn ghost sm" id="rmTex">รื้อโรงทอผ้า</button>';
    }
    showBubble({ kind: 'obj', o, ax: c[0], ay: c[1] - 96 },
      `<div class="tip"><img src="${icon('textile')}" alt=""><div class="tipbody">${body}</div></div>`);
    const rm = $('rmTex');
    if (!rm) return;
    let armed = false;
    rm.onclick = () => {
      if (!armed) { armed = true; rm.textContent = 'แตะอีกครั้ง: ช่างทอผ้าจะตกงาน และลบโซนตรงนี้'; return; }
      const r = G.removeObj(o);
      if (r.ok) { FC.A.pop(); FC.M.poof(o, ['#ffffff', '#6a8fd6', '#f2efe6']); UI.closeBubble(); UI.toast('รื้อโรงทอผ้าแล้ว ช่างทอผ้ากลับไปหางานใหม่'); }
    };
  };

  // ---------------- แนะนำระบบชาวนา (อัปเดต 0.6) ----------------
  UI.openFarmIntro = function () {
    farmIntroPending = false;
    G.S.seenFarm = true;
    G.markDirty();
    openPanel('farmintro', 'ชาวเมืองปลูกผักเองแล้ว!', (body) => {
      const row = (ic, t, d) => `<div class="card row"><img class="big" src="${icon(ic)}" alt=""><div class="grow1"><b>${t}</b><small>${d}</small></div></div>`;
      body.innerHTML =
        row('farmer', 'ชาวนา AI ตัดสินใจเอง', 'ชาวเมืองที่ว่างงานมาบุกเบิกที่นาในโซนเกษตร (สีเขียว) ทุกเช้าดูราคาแล้วเลือกเองว่าจะปลูกอะไร แต่ละคนนิสัยไม่เหมือนกัน') +
        row('zone_farm', 'คุณแค่วาดโซน', 'ร้านค้า > ผังเมือง: วาดโซนเกษตรให้เป็นผืนเดียวกัน ที่นาจะต่อกันเป็นแปลงใหญ่ ได้ผลผลิตเพิ่ม') +
        row('market', 'ราคาตลาดขึ้นลงได้', 'ของล้นตลาด ราคาตก · ของขาดตลาด ราคาพุ่ง ชาวนาชอบแห่ปลูกพืชที่ราคาดีเมื่อวาน แล้วก็ล้นตลาดกันอีก เหมือนชีวิตจริง!') +
        row('priceboard', 'เครื่องมือของรัฐ (คุณ)', 'กระดานราคากลาง · สหกรณ์การเกษตร · รับซื้อผลผลิตส่วนเกิน · และของในโกดังที่เอาไปวางขายตอนของขาดตลาด') +
        row('happy', 'ความสุขเพิ่ม 2 เรื่อง', 'ค่าครองชีพ (อาหารแพงไหม) และรายได้ชาวนา (ขายแล้วได้กำไรไหม)') +
        '<div class="center"><button class="btn green big" id="fiGo">ไปดูตลาด</button></div>';
      $('fiGo').onclick = () => { UI.closePanel(); UI.openMarket('farmers'); };
    }, false);
  };

  UI.openSettings = function () {
    FC.A.click();
    let armed = false;
    openPanel('settings', 'ตั้งค่า', (body) => {
      const on = FC.A.on;
      const cloud = !!(FC.C && FC.C.signedIn());
      body.innerHTML =
        '<div id="acctBox"></div>' +
        `<div class="card row"><img class="big" src="${icon(on ? 'sound' : 'mute')}" alt=""><div class="grow1"><b>เสียง</b><small>${on ? 'เปิดอยู่' : 'ปิดอยู่'}</small></div><button class="btn yellow" id="sndBtn">${on ? 'ปิดเสียง' : 'เปิดเสียง'}</button></div>` +
        `<div class="card row"><img class="big" src="${icon('field')}" alt=""><div class="grow1"><b>เริ่มเกมใหม่</b><small>${cloud ? 'ลบความคืบหน้าทั้งหมด รวมเซฟบนคลาวด์ของบัญชีนี้' : 'ลบความคืบหน้าทั้งหมด'}</small></div><button class="btn red" id="resetBtn">เริ่มใหม่</button></div>` +
        `<p class="hint">Farm City เวอร์ชันต้นแบบ ${D.VERSION} · ${cloud ? 'เกมบันทึกอัตโนมัติในเบราว์เซอร์นี้ และขึ้นคลาวด์ทุก 1 นาที' : 'เกมบันทึกอัตโนมัติในเบราว์เซอร์นี้'}<br>เก็บเกี่ยวไปแล้ว ${G.S.stats.harvested} ครั้ง · ส่งของแล้ว ${G.S.stats.ordersDone} ครั้ง</p>`;
      if (FC.C) FC.C.renderAccount($('acctBox'));
      $('sndBtn').onclick = () => {
        FC.A.on = !FC.A.on;
        G.S.sound = FC.A.on;
        G.markDirty();
        panel.render(body);
        FC.A.click();
      };
      $('resetBtn').onclick = () => {
        if (!armed) {
          armed = true;
          $('resetBtn').textContent = 'กดอีกครั้งเพื่อยืนยัน';
          return;
        }
        if (FC.C) FC.C.backupLocal('reset'); // เก็บเมืองเดิมสำรองไว้ 1 ชุดในเครื่อง
        G.reset();
      };
    }, false);
  };

  UI.openIntro = function () {
    openPanel('intro', 'ยินดีต้อนรับ ท่านนายก!', (body) => {
      body.innerHTML =
        `<div class="intro"><div class="speech"><img class="face big" src="${icon('face0')}" alt=""><p>สวัสดีจ้าท่านนายก! ป้ามาลีเอง เมืองเล็ก ๆ ของเราฝากด้วยนะ ถ้าชาวเมืองอิ่มท้องและมีความสุข เขาจะชวนครอบครัวมาสร้างบ้านเพิ่มเอง แต่ถ้าดูแลไม่ดี ระวังโดนประท้วงนะ!</p></div>` +
        '<ol><li><b>ปลูกพืช</b> แตะแปลงดินแล้วเลือกเมล็ด พอโตแล้วแตะหรือลากผ่านเพื่อเก็บ</li>' +
        '<li><b>เลี้ยงชาวเมือง</b> เอาผลผลิตไปวางขายที่ <b>ตลาด</b> ชาวเมืองซื้อกินวันละคนละชิ้น</li>' +
        '<li><b>ดูแลความสุข</b> ที่ <b>ศาลาว่าการ</b> ดูได้ว่าชาวเมืองพอใจเรื่องไหน ปรับภาษีได้ (คนมีงานทำถึงจะจ่ายภาษี)</li>' +
        '<li><b>ขยายเมือง</b> วาดโซนให้ชาวเมืองมาสร้างเอง สร้างถนนไปให้ถึง ซื้อบ่อน้ำและของแต่งจากร้านค้า</li>' +
        '<li>ลากเพื่อเลื่อนดู หมุนลูกกลิ้งหรือใช้สองนิ้วเพื่อซูม แตะชาวเมืองเพื่อคุยด้วย</li></ol>' +
        '<button class="btn green big" id="introGo">เริ่มบริหารเมือง!</button></div>';
      $('introGo').onclick = () => {
        G.S.seenIntro = true;
        G.markDirty();
        FC.A.unlock();
        FC.A.click();
        UI.closePanel();
      };
    }, false);
  };

  function showNextLevel() {
    const d = levelQueue.shift();
    if (!d) return;
    openPanel('levelup', 'เลเวลอัป!', (body) => {
      let h = `<div class="lvup"><div class="bigstar" style="background-image:url(${icon('xp')})"><span>${d.level}</span></div><p>เก่งมาก! ฟาร์มของคุณเติบโตขึ้นแล้ว</p>`;
      if (d.crops.length) {
        h += '<div class="sub">ปลดล็อกพืชใหม่</div><div class="unlocks">' + d.crops.map((id) =>
          `<div class="unl"><img src="${icon(id)}" alt=""><b>${D.crops[id].name}</b><small>แถมเมล็ด ×${D.levelGiftSeeds}</small></div>`).join('') + '</div>';
      }
      if (d.shop.length) {
        h += '<div class="sub">ร้านค้ามีของใหม่</div><div class="unlocks">' + d.shop.map((s) =>
          `<div class="unl"><img src="${icon(s.id)}" alt=""><b>${s.name}</b></div>`).join('') + '</div>';
      }
      if (d.level === D.cloth.level) {
        h += '<div class="sub">ของใหม่ในเมือง</div><div class="unlocks">' +
          `<div class="unl"><img src="${icon('textile')}" alt=""><b>โรงทอผ้า</b><small>นักลงทุนสร้างเอง</small></div>` +
          `<div class="unl"><img src="${icon('cloth')}" alt=""><b>เครื่องนุ่งห่ม</b><small>ปัจจัย 4 ข้อใหม่</small></div></div>`;
      }
      if (d.zones && d.zones.length) {
        h += '<div class="sub">ผังเมืองมีโซนใหม่</div><div class="unlocks">' + d.zones.map((k) =>
          `<div class="unl"><img src="${icon('zone_' + k)}" alt=""><b>${D.zones[k].name}</b></div>`).join('') + '</div>';
      }
      h += '<button class="btn green big" id="lvGo">เยี่ยมเลย!</button></div>';
      body.innerHTML = h;
      $('lvGo').onclick = () => UI.closePanel();
    }, false);
  }

  UI.escape = function () {
    if (UI.zoning) UI.stopZoning();
    else if (UI.placing) UI.stopPlacing();
    else if (panel) UI.closePanel();
    else UI.closeBubble();
  };

  // ---------------- ทุกเฟรม ----------------
  let lastSlow = 0;
  UI.tick = function (t) {
    refreshHud();
    if (bubble && bubble.kind === 'villager' && (bubble.v.state === 'home' || bubble.v.state === 'atwork' || bubble.v.state === 'hospital')) UI.closeBubble();
    if (bubble) {
      positionBubble();
      if (bubble.kind === 'grow') updateGrowTip();
      if (bubble.kind === 'house' && bubble.o.b && $('houseStatus')) $('houseStatus').textContent = (bubble.o.lvl > 1 ? 'กำลังต่อเติม' : 'กำลังสร้าง') + ' · อีก ' + fmtTime(bubble.o.b - G.S.town.clock);
    }
    if (t - lastSlow > 0.25) {
      lastSlow = t;
      if (panel && panel.kind === 'orders') updateCountdowns();
    }
  };
})();
