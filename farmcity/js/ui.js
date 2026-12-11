// =============================================================
//  Farm City - หน้าจอและเมนู (HUD, ป๊อปอัป, โกดัง, คำสั่งซื้อ, ร้านค้า)
// =============================================================
(function () {
  const D = FC.D, G = FC.G, R = FC.R;
  const UI = (FC.UI = {});
  const $ = (id) => document.getElementById(id);
  const ICON = {};
  const icon = (id) => ICON[id] || '';
  // (0.34) แยกค่าสวัสดิการ: "ไฟฟ้า 240 · น้ำ 120 · รักษา 5 คน 200"
  // (0.36) โครงการใหญ่: การ์ดสถานะ + ปุ่มจ่ายงวด (ใช้ทั้งในศาลาว่าการและป๊อปอัปอาคาร)
  const MEGA_ICON = { bridge: 'bridge', skytrain: 'station', cruise: 'cruise', snowbridge: 'bridge' };
  const MEGA_DONE = {
    bridge: () => `เกาะเล็กสร้างของได้แล้ว · นักท่องเที่ยวข้ามสะพานไปเที่ยว วันละราว ${fmt(Math.round(D.mega.bridge.tour * (G.S.town.H || 0) / 100))} เหรียญ`,
    skytrain: () => G.trainOn() ? `รถไฟฟ้าวิ่งแล้ว · บ้านใกล้สถานี ${Math.round(G.trainShare() * 100)}% (ความสุข +${G.trainBonus()} · GDP +${Math.round((G.trainMult() - 1) * 100)}%)` : 'รางเสร็จแล้ว ต้องมีสถานีอย่างน้อย 2 สถานีรถไฟฟ้าถึงจะวิ่ง',
    snowbridge: () => `เกาะหิมะสร้างของได้แล้ว · ต่อถนนข้ามสะพานไปได้เลย (${fmt(G.snowTiles().length)} ช่อง)`, // (0.37)
    cruise: () => { const m = G.S.mega.cruise || {}; return G.cruiseHere() ? `เรือ "${m.name}" จอดอยู่วันนี้ · มาแล้ว ${m.visits || 0} เที่ยว ได้เงิน ${fmt(m.earned || 0)}` : `เรือแวะทุก ${D.mega.cruise.every} วัน · ลำถัดไปวันที่ ${(m.next || 0) + 1} · มาแล้ว ${m.visits || 0} เที่ยว ได้เงิน ${fmt(m.earned || 0)}`; },
  };
  const megaCard = (id) => {
    const inf = G.megaInfo(id), c = D.mega[id], pct = Math.round(((inf.k + (inf.building ? inf.p : 0)) / inf.n) * 100);
    const status = inf.done ? MEGA_DONE[id]()
      : inf.building ? `ช่างกำลังสร้างงวดที่ ${inf.k + 1}/${inf.n} · อีก ${fmtTime(inf.left)}`
      : inf.why ? inf.why
      : `สร้างแล้ว ${inf.k}/${inf.n} งวด · งวดละ ${fmt(inf.cost)} เหรียญ (สร้างงวดละ ${D.mega.days} วัน)`;
    const btn = inf.done || inf.lock ? '' : `<button class="btn ${inf.can ? 'green' : 'ghost'} sm" data-mega="${id}" ${inf.can ? '' : 'disabled'}>${inf.building ? 'กำลังสร้าง…' : `จ่ายงวดที่ ${inf.k + 1} · ${fmt(inf.cost)}`}</button>`;
    return `<div class="card row ${inf.lock ? 'locked' : ''}"><img class="big" src="${icon(MEGA_ICON[id])}" alt=""><div class="grow1"><b>${c.name}</b><small>${status}</small>` +
      (inf.lock ? '' : `<div class="fbar"><div class="good" style="width:${pct}%"></div></div>`) + `</div>` + (inf.lock ? `<span class="lvtag">Lv.${c.level}</span>` : btn) + '</div>';
  };
  function megaSection() {
    if (G.S.level < D.mega.bridge.level - 2) return '';
    return `<div class="sub">โครงการใหญ่ของเมือง <small class="soft">จ่ายเป็นงวด แต่ละงวดช่างสร้าง ${D.mega.days} วัน · หยุดกลางทางได้</small></div><div class="list">` + ['bridge', 'skytrain', 'cruise', 'snowbridge'].map(megaCard).join('') + '</div>';
  }
  function wireMega(root, after) {
    root.querySelectorAll('[data-mega]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.mega, r = G.megaPay(id);
        if (r.ok) { FC.A.coin(); UI.toast(`จ่ายงวดที่ ${G.megaStage(id) + 1} ของ${D.mega[id].name}แล้ว ช่างเริ่มสร้าง ${D.mega.days} วัน`); G.markDirty(); }
        else { FC.A.err(); UI.toast(r.msg, 'warn'); }
        if (after) after();
      };
    });
  }
  UI.megaCard = megaCard;
  const welfareParts = (w) => [w.power ? 'ไฟฟ้า ' + fmt(w.power) : '', w.water ? 'น้ำประปา ' + fmt(w.water) : '', w.med ? `รักษา ${w.cases} คน ${fmt(w.med)}` : ''].filter(Boolean).join(' · ');
  // 0.17 กรอบปุ่มบนจอเกม (ตอนหมุนจอ getBoundingClientRect ให้พิกัดจอจริง ต้องแปลง)
  const rectOf = (el) => (FC.APP ? FC.APP.rect(el) : el.getBoundingClientRect());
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
      const im = FC.ASSETS && FC.ASSETS.icon ? FC.ASSETS.icon(id) : null;
      if (im) { ICON[id] = im.src; return; } // (0.17.5) ไฟล์ไอคอนจาก Canva ใช้ตรง ๆ คมกว่าวาดลงแคนวาส
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      R.drawIcon(c.getContext('2d'), id, 128);
      ICON[id] = c.toDataURL();
    });
    // (0.17.7) ไอคอนแท็บเบราว์เซอร์ใช้ไอคอนแอป (index.html) ไม่เปลี่ยนเป็นโรงนาแล้ว
    $('coinImg').src = icon('coin');
    $('panelCoinImg').src = icon('coin'); // (0.18.6) เหรียญบนมุมหน้าต่าง (มือถือแนวนอน แถบเหรียญขวาบนซ่อนตอนเปิดหน้าต่าง)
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
    $('btnRank').querySelector('img').src = icon('trophy'); // (0.20) อันดับ GDP
    $('btnNews').querySelector('img').src = icon('news'); // (0.22) หนังสือพิมพ์ AI

    $('btnOrders').onclick = () => { UI.closeBubble(); UI.openOrders(); };
    $('btnBarn').onclick = () => { UI.closeBubble(); UI.openBarn(); };
    $('btnShop').onclick = () => { UI.closeBubble(); UI.openShop(); };
    $('btnSettings').onclick = () => { UI.closeBubble(); UI.openSettings(); };
    $('btnRank').onclick = () => { UI.closeBubble(); UI.openRank(); };
    $('btnNews').onclick = () => { UI.closeBubble(); UI.openNews(); };
    if ($('disPill')) $('disPill').onclick = () => { UI.closeBubble(); UI.openDisaster(); }; // (0.28) ป้ายเตือนภัย
    UI.aiChanged();
    $('panelClose').onclick = () => UI.closePanel();
    $('overlay').addEventListener('pointerdown', (e) => { if (e.target.id === 'overlay') UI.closePanel(); });
    $('placeCancel').onclick = () => { if (UI.zoning) UI.stopZoning(); else if (UI.moving) UI.stopMoving(); else UI.stopPlacing(); };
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
      const tax = r.protest ? 'ไม่ได้ภาษี (ประท้วงอยู่)' : r.tax > 0 ? 'ภาษี ' + r.tax + ' เหรียญ แตะเก็บที่ศาลาว่าการ' : 'ไม่มีภาษี';
      const g = r.gdp; // (0.19) GDP เมื่อวาน + XP ที่ได้เช้านี้
      UI.toastQ(g ? `เริ่มวันที่ ${r.day + 1} · GDP เมื่อวาน ${fmt(g.v)} (${gdpPct(g.g)}) ได้ +${g.xp} XP · ${tax}` : `เริ่มวันที่ ${r.day + 1} · ${tax}`);
      if (r.econ && r.econ.upkeep) UI.toastQ(`ค่าดูแลกระดานราคากลาง/สหกรณ์ -${r.econ.upkeep} เหรียญ`);
      if (r.svc) UI.toastQ(`ค่าดูแลอาคารบริการของรัฐ -${r.svc} เหรียญ`);
      if (r.tour) UI.toastQ(`นักท่องเที่ยวมาเที่ยวเมืองเรา จ่ายค่าเที่ยว +${fmt(r.tour)} เหรียญ`); // (0.27)
      if (r.ins) UI.toastQ(`เบี้ยประกันภัยเมือง -${fmt(r.ins)} เหรียญ`); // (0.28)
      if (r.welfare && r.welfare.total) UI.toastQ(`สวัสดิการรัฐเมื่อวาน -${fmt(r.welfare.total)} เหรียญ (${welfareParts(r.welfare)})`); // (0.34)
      if (r.cruise) FC.A.coin(); // (0.36) เรือสำราญ (ข้อความอยู่ใน events)
      if (r.roads && (r.roads.upkeep || r.roads.bill)) UI.toastQ([r.roads.upkeep ? `ค่าซ่อมถนนลาดยาง -${fmt(r.roads.upkeep)}` : '', r.roads.bill ? `ค่าไฟไฟถนน -${fmt(r.roads.bill)}` : ''].filter(Boolean).join(' · ') + ' เหรียญ'); // (0.35)
      r.events.forEach((ev) => UI.toastQ(ev.text, ev.k === 'leave' || ev.k === 'welfareoff' || ev.k === 'roaddecay' || ev.k === 'lampdark' ? 'warn' : ''));
      if (r.protest) UI.toastQ('ชาวเมืองประท้วงหน้าศาลาว่าการ! แตะศาลาว่าการเพื่อดูว่าเขาไม่พอใจเรื่องอะไร', 'warn');
      if (r.cloth && r.cloth.want - r.cloth.sold >= 2) UI.toastQ(`เมื่อวานมีคนไปซื้อเสื้อผ้า ${r.cloth.want} คน ได้แค่ ${r.cloth.sold} คน`, 'warn');
      if (r.protest) FC.A.err(); else FC.A.coin();
      nextLevelIntro();
    });
    G.on('mega', (d) => { // (0.36) งวดเสร็จ / โครงการเสร็จ
      const c = D.mega[d.id];
      if (d.k === 'stage') UI.toastQ(`${c.name}: สร้างงวดที่ ${d.stage}/${c.stages} เสร็จแล้ว จ่ายงวดถัดไปได้ที่ศาลาว่าการ`);
      if (d.k === 'done') { UI.toastQ(`🎉 ${c.name}เสร็จสมบูรณ์แล้ว! ` + (d.id === 'bridge' ? 'เกาะเล็กสร้างของได้แล้ว ต่อถนนข้ามสะพานไปได้เลย' : d.id === 'snowbridge' ? 'ข้ามไปสร้างเมืองบนเกาะหิมะได้แล้ว ต่อถนนข้ามสะพานไปได้เลย' : d.id === 'skytrain' ? 'รถไฟฟ้าเริ่มวิ่งแล้ว' : 'เรือสำราญลำแรกจะมาพรุ่งนี้')); FC.A.level(); }
    });
    G.on('sick', (d) => {
      const CARE = { none: 'ไม่มีหมอใกล้บ้าน หายใน 3 วัน', osm: 'อสม. ช่วยดูแล หายใน 2 วัน', clinic: 'รพ.สต. ดูแล หายใน 1 วัน', hospital: 'ไปนอนโรงพยาบาล หายในครึ่งวัน' };
      const L = d.list;
      if (L.length === 1) UI.toastQ(`${L[0].name}ไม่สบาย (${L[0].ill}) ต้องหยุดพัก · ${L[0].free ? 'รักษาฟรี หายเร็วขึ้นเท่าตัว' : CARE[L[0].care] || ''}`, L[0].care === 'none' ? 'warn' : ''); // (0.34)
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
      if (d.level >= D.zones.live.level) queueIntro('live');
      if (d.level >= D.zones.com.level) queueIntro('com');
      if (d.level >= D.condo.level) queueIntro('condo');
      if (d.level >= D.power.level) queueIntro('power');
      if (d.level >= D.office.level) queueIntro('office');
      if (d.level >= BIG_LV) queueIntro('bigcity'); // (0.27)
      if (d.level >= D.disaster.level) queueIntro('disaster'); // (0.28)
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
    // (0.25.1) เปิดเกมหน้าใหม่แล้ว หน้านี้ (เก่า) หยุดเซฟ → บังจอ ให้กดโหลดเมืองล่าสุด
    G.on('stale', () => UI.showStale());
    // (0.25) เรือสินค้า
    G.on('ship', (d) => {
      const sh = d.ship, nm = (w) => fmt(w.qty) + ' ' + D.crops[w.id].name;
      if (d.k === 'arrive') { FC.A.level(); UI.toastQ(`${sh.name}เข้าเทียบท่าแล้ว! ขอซื้อ ${sh.want.map(nm).join(' · ')} · แตะท่าเรือเพื่อส่งของ`); }
      else if (d.short) {
        const got = sh.want.reduce((a, w) => a + w.got, 0), tot = sh.want.reduce((a, w) => a + w.qty, 0);
        UI.toastQ(`${sh.name}ออกเรือแล้ว ได้ของ ${fmt(got)}/${fmt(tot)} ชิ้น ไม่ได้โบนัส · ลำถัดไปมาอีกราว ${D.port.gap} วัน`, 'warn');
      } else UI.toastQ(`${sh.name}ออกเรือแล้ว ขอบคุณที่ส่งของครบ! ลำถัดไปมาอีกราว ${D.port.gap} วัน`);
    });
    G.on('farmgrant', () => {
      farmIntroPending = true;
      if (!panel && !(FC.TUT && FC.TUT.busy())) UI.openFarmIntro();
    });
    G.on('built', (d) => {
      if (d.o.type === 'mill') { UI.toast(`โรงสีสร้างเสร็จแล้ว! จ้างคนงาน ${G.workersAt(d.o).length} คน`); return; }
      if (d.o.type === 'textile') { UI.toast(`โรงทอผ้าสร้างเสร็จแล้ว! จ้างช่างทอผ้า ${G.workersAt(d.o).length} คน พรุ่งนี้เช้าเริ่มรับซื้อฝ้าย`); return; }
      if (d.o.type === 'office') { UI.toast(`อาคารสำนักงานสร้างเสร็จแล้ว! จ้างพนักงาน ${G.workersAt(d.o).length} คน`); queueIntro('office'); return; }
      if (d.o.type === 'condo') { UI.toast(`คอนโดสร้างเสร็จแล้ว! อยู่ได้ ${D.condo.cap} คน${d.moved && d.moved.length ? ' · ' + d.moved.slice(0, 3).join(' ') + (d.moved.length > 3 ? ' และคนอื่น ๆ' : '') + ' ย้ายเข้าแล้ว' : ''}`); queueIntro('condo'); return; }
      if (d.o.shop) { UI.toast(d.o.lvl > 1 ? 'ต่อเติมตึกแถวเสร็จแล้ว!' : `ตึกแถวสร้างเสร็จแล้ว! ${G.shopName(d.o)}เปิดร้าน จ้างคนขายของ ${G.workersAt(d.o).length} คน`); return; }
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

  // (0.18) สอนเล่นจบแล้ว: หน้าแนะนำที่รอไว้ค่อยขึ้น
  UI.afterTutorial = function () {
    if (panel) return;
    if (farmIntroPending) UI.openFarmIntro();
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
    if (FC.TUT && FC.TUT.busy()) return; // (0.18) ระหว่างสอนเล่นไม่เด้งหน้าแนะนำอื่น (ขึ้นวันหลังเองผ่าน nextLevelIntro)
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
  // ---------- 0.15 โซนใหม่ ----------
  INTRO.live = {
    title: 'โซนปศุสัตว์',
    body: () => {
      const A = D.animals, lv = (k) => A[k].level;
      return `<p class="hint boxed">วาดโซนสีน้ำตาล คนว่างงานจะมาทำคอกเลี้ยงสัตว์เอง (คนละ 1 คอก) แล้วเอาของไปขายที่ตลาด</p>` +
        irow('pen_chicken', `ไก่ → ${D.crops.egg.name} (เลเวล ${lv('chicken')})`, 'สัตว์ตัวแรก ไข่ราคาถูก ชาวเมืองชอบกิน') +
        irow('pen_pig', `หมู → ${D.crops.pork.name} (เลเวล ${lv('pig')})`, 'ราคาสูงกว่า ได้วันละไม่กี่ชิ้น') +
        irow('pen_fish', `ปลา → ${D.crops.fish.name} (เลเวล ${lv('fish')}) · วัว → ${D.crops.milk.name} (เลเวล ${lv('cow')})`, 'ปลดล็อกสัตว์ใหม่ตามเลเวล') +
        irow('rancher', 'คนเลี้ยงสัตว์คิดเองเหมือนชาวนา', 'ของขาดตลาด ราคาดี มีคนมาเลี้ยงเพิ่ม · ขาดทุนหลายวันก็เลิก · ป่วยวันไหน วันนั้นไม่ได้ผลผลิต') +
        irow('egg', 'อาหารหลากหลายขึ้น', 'ชาวเมืองซื้อกินแทนพืชได้ ตลาดมีของหลายอย่าง ความสุขเรื่องอาหารดีขึ้น · ของจากสัตว์ไม่เข้าโกดังของคุณ');
    },
    go: ['ไปวาดโซน', () => UI.openShop()],
  };
  INTRO.com = {
    title: 'โซนพาณิชยกรรม และตึกแถว',
    body: () => {
      const SH = D.shops;
      return `<p class="hint boxed">วาดโซนสีแดงติดถนน ครอบครัวใหม่บางครอบครัวจะสร้างตึกแถวแทนบ้าน ชั้นล่างเปิดร้าน ชั้นบนอยู่อาศัย</p>` +
        irow('shophouse', 'ร้านในตึกแถว', `ร้านข้าวแกง ร้านชำ ร้านกาแฟ ร้านตัดผม ร้านขายยา ร้านซ่อมรถ · จ้างคนขายของร้านละ ${D.jobs.shop.slots} คน (ได้ภาษีเพิ่ม)`) +
        irow('house', 'บ้านใกล้ร้าน ชาวเมืองพอใจ', `บ้านที่อยู่ห่างร้านไม่เกิน ${SH.radius} ช่อง นับว่ามีร้านใกล้บ้าน · ทุกบ้านมีร้านใกล้ ความสุข +${SH.bonus} (ไม่มีร้านก็ไม่ลด)`) +
        irow('zone_com', 'ต้องติดถนน', 'ตึกแถวเหมือนบ้าน: ต้องติดถนน ความสุขถึงจึงมีคนมาสร้าง ต่อเติมได้ถึง 3 ชั้น · เวนคืนแพงกว่าบ้านเพราะต้องปิดร้าน');
    },
    go: ['ไปวาดโซน', () => UI.openShop()],
  };
  INTRO.condo = {
    title: 'คอนโดในเมืองใหญ่',
    body: () => {
      const CD = D.condo;
      return `<p class="hint boxed">เมืองใหญ่ที่ดินเริ่มไม่พอ นักลงทุนจะมาสร้างคอนโดในโซนที่อยู่อาศัยให้เอง</p>` +
        irow('condo', `คอนโดอยู่ได้ ${CD.cap} คน`, 'ลูกที่อยากแยกบ้าน และครอบครัวใหม่ที่หาที่สร้างบ้านไม่ได้ ย้ายเข้าห้องว่างได้เลย') +
        irow('zone_res', 'ต้องมีที่ว่าง 2×2 ในโซนบ้าน', 'วาดโซนสีเหลืองเป็นผืนใหญ่ติดถนน นักลงทุนจะมาสร้างเมื่อมีคนรอที่อยู่และคอนโดเดิมเต็ม') +
        irow('coin', 'ของนักลงทุน', 'อยากได้ที่คืนต้องเวนคืน คนในคอนโดจะย้ายไปคอนโดอื่น สร้างบ้านใหม่ หรือย้ายไปอยู่กับญาติ');
    },
    go: ['เข้าใจแล้ว', () => {}],
  };
  // ---------- 0.26 อาคารสำนักงาน ----------
  INTRO.office = {
    title: 'อาคารสำนักงานในเมืองใหญ่',
    body: () => {
      const OF = D.office, J = D.jobs.office;
      return `<p class="hint boxed">เมืองโตแล้ว นักลงทุนอยากมาเปิดออฟฟิศ · ผู้เล่นสร้างเองไม่ได้ นักลงทุนจะสร้างให้</p>` +
        irow('office', `จ้างพนักงาน ${J.slots} คน`, `มีคนว่างงานตั้งแต่ ${OF.minJobless} คน นักลงทุนจะมาสร้าง · คนที่เรียนจบได้งานก่อน`) +
        irow('zone_com', 'ต้องมีที่ว่าง 2×2 ในโซนพาณิชย์', 'วาดโซนสีแดงเป็นผืนติดถนน นักลงทุนชอบที่ใกล้ศาลาว่าการ') +
        irow('power', `ใช้ไฟ ${D.power.use.office} หน่วย`, 'ไม่มีไฟทำงานได้ครึ่งเดียว') +
        irow('coin', 'GDP และภาษีเพิ่ม', `พนักงานออฟฟิศสร้าง GDP คนละ ${D.gdp.office} ต่อวัน (งานบริการทั่วไป ${D.gdp.svc}) · อยากได้ที่คืนต้องเวนคืน`);
    },
    go: ['ไปวาดโซน', () => UI.openShop()],
  };
  // ---------- 0.27 เมืองใหญ่: ของใหม่ทุกเลเวลจนถึงเลเวล 20 ----------
  const BIG_LV = 12;
  UI.bigRoad = function () {
    const it = (id) => G.shopItem(id);
    return [
      [it('mall').level, 'mall', 'ห้างสรรพสินค้า', `ที่เที่ยวของบ้านรอบ ๆ · จ้าง ${D.jobs.mall.slots} คน`],
      [D.crops.coffee.level, 'coffee', 'กาแฟ', 'พืชใหม่ราคาดี เรือสินค้าชอบ', 1],
      [D.port.big.level, 'port', 'เรือสินค้าลำใหญ่', 'สั่งของเยอะขึ้น โบนัสมากขึ้น', 1],
      [it('stadium').level, 'stadium', 'สนามกีฬา', `ที่เที่ยววงกว้าง · จ้าง ${D.jobs.stadium.slots} คน`],
      [D.office.bigLevel, 'office', 'ออฟฟิศต่อเติมสูงขึ้น', `จ้างได้ ${D.office.bigSlots} คน`, 1],
      [it('amusement').level, 'amusement', 'สวนสนุก', 'ทั้งเมืองได้เที่ยว นักท่องเที่ยวจ่ายเงินทุกวัน'],
      [it('university').level, 'university', 'มหาวิทยาลัย', `GDP ทั้งเมือง +${Math.round(D.bigcity.uniBoost * 100)}%`],
      [it('airport').level, 'airport', 'สนามบิน', 'นักท่องเที่ยวบินมาเที่ยว ได้เงินเพิ่ม'],
      [it('citytower').level, 'citytower', 'หอคอยประจำเมือง', `แลนด์มาร์ก ความสุขทั้งเมือง +${D.bigcity.towerBonus}`],
    ];
  };
  INTRO.bigcity = {
    title: 'เมืองใหญ่: ของใหม่ทุกเลเวลถึงเลเวล ' + D.MAX_LEVEL,
    body: () => `<p class="hint boxed">เมืองโตเป็นเมืองใหญ่แล้ว! ต่อจากนี้ขึ้นเลเวลทีไรได้ของใหม่ทุกครั้ง จนถึงเลเวล ${D.MAX_LEVEL}</p>` +
      UI.bigRoad().map(([lv, ic, t, d]) => irow(ic, `${t} (เลเวล ${lv})${G.S.level >= lv ? ' ✓' : ''}`, d)).join(''),
    go: ['ไปร้านค้า', () => UI.openShop()],
  };
  // ---------- 0.28 ภัยธรรมชาติ ซ่อมบำรุง ประกันภัย ----------
  const DIS = {
    flood: { what: 'บ้าน แปลง และอาคารที่อยู่ใกล้บึง/ทะเลเสียหาย', prep: 'วางกระสอบทรายกันน้ำ', fix: 'pump' },
    storm: { what: 'หลังคาบ้านปลิว กังหันลม/โซลาร์ฟาร์มพัง เรือสินค้าเข้าท่าไม่ได้ 1 วัน', prep: 'เสริมหลังคาบ้านทุกหลัง', fix: 'weather' },
    drought: { what: '3 วัน ผลผลิตเหลือครึ่งเดียว น้ำประปาไม่พอใช้', prep: 'ขุดบ่อ ส่งรถแจกน้ำ', fix: 'reservoir' },
    locust: { what: 'ตั๊กแตนกินพืชในแปลงเกือบครึ่ง ทั้งแปลงของรัฐและชาวนา', prep: 'ฉีดยาไล่ตั๊กแตน', fix: 'agrilab' },
    smog: { what: '2 วัน ชาวเมืองป่วยง่าย (บ้านใกล้สวน/ต้นไม้ป่วยน้อยกว่า)', prep: 'แจกหน้ากากอนามัย', fix: 'park' },
  };
  UI.disInfo = DIS;
  const disWhen = (left) => (left <= 1 ? 'พรุ่งนี้' : 'อีก ' + left + ' วัน');
  INTRO.disaster = {
    title: 'ภัยธรรมชาติ',
    body: () => `<p class="hint boxed">เมืองใหญ่แล้ว ต้องรับมือภัยธรรมชาติ · มาราวทุก ${D.disaster.gap[0]}–${D.disaster.gap[1]} วัน เตือนล่วงหน้า · ไม่มีใครเสียชีวิต แต่ของเสียหายต้องจ่ายค่าซ่อม</p>` +
      Object.keys(DIS).map((k) => irow('dis_' + k, D.disaster.kinds[k].name, DIS[k].what + ' · กันได้ด้วย' + (k === 'smog' ? 'สวนและต้นไม้' : G.shopItem(DIS[k].fix).name))).join('') +
      irow('fix', 'อาคารรัฐทรุดโทรม', `ใช้ไปนาน ๆ ต้องซ่อมบำรุง ไม่ซ่อมค่าดูแลเพิ่ม ${D.disaster.wear.upkeep} เท่าและทำงานแย่ลง`) +
      irow('shield', 'ประกันภัยเมือง', 'จ่ายเบี้ยทุกวัน เกิดภัยแล้วค่าซ่อมลดครึ่งหนึ่ง') +
      '<p class="hint">ได้รับคำเตือนแล้วแตะป้ายเตือนภัยมุมซ้ายบน จ่ายเงินเตรียมรับมือได้ ความเสียหายลดลงมาก</p>',
    go: ['ดูการรับมือภัย', () => UI.openDisaster()],
  };
  // ป้ายเตือนภัยใต้แถบเมือง: ภัยที่กำลังเกิด / จะมา / ของที่ต้องซ่อม
  let pillKey = '';
  UI.disPill = function () {
    const el = $('disPill');
    if (!el) return;
    const S = G.S;
    let k = '', txt = '', cls = '';
    if (G.disOn() && !(FC.V && FC.V.on)) {
      const now = G.disNow(), come = G.disComing();
      if (now) { k = 'dis_' + now.k; txt = G.disName(now.k) + '!'; cls = 'now'; }
      else if (come) { k = 'dis_' + come.k; txt = G.disName(come.k) + ' ' + disWhen(come.left); cls = 'soon'; }
      else {
        const n = S.objects.filter((o) => o.dmg).length + G.wornList().length;
        if (n) { k = 'fix'; txt = 'ซ่อม ' + n; cls = 'fix'; }
      }
    }
    const key = k + '|' + txt + '|' + cls;
    if (key === pillKey) return;
    pillKey = key;
    el.className = 'pill' + (k ? ' ' + cls : ' hidden');
    if (k) { el.querySelector('img').src = icon(k); el.querySelector('span').textContent = txt; }
  };
  UI.openDisaster = function () { FC.A.click(); openPanel('disaster', 'รับมือภัยธรรมชาติ', renderDisaster, true); };
  function renderDisaster(body) {
    const S = G.S, DZ = D.disaster;
    if (!G.disOn()) { body.innerHTML = `<p class="hint boxed">ภัยธรรมชาติเริ่มที่เลเวล ${DZ.level}</p>`; return; }
    const now = G.disNow(), come = G.disComing(), ds = G.disState();
    let h = '';
    if (now) h += irow('dis_' + now.k, G.disName(now.k) + ' กำลังเกิด!', DIS[now.k].what + (now.until > S.town.day ? ` · ถึงวันที่ ${now.until}` : ' · วันนี้วันเดียว'));
    else if (come) {
      const cost = G.disPrepCost(come.k);
      h += irow('dis_' + come.k, `${disWhen(come.left)} ${G.disName(come.k)}จะมา`, DIS[come.k].what);
      h += come.prep ? `<p class="hint boxed">เตรียมรับมือแล้ว (${DIS[come.k].prep}) ความเสียหายเหลือราว ${Math.round(DZ.prepCut * 100)}%</p>`
        : `<div class="center"><button class="btn green big" id="disPrep" ${S.coins < cost ? 'disabled' : ''}>${DIS[come.k].prep} · ${fmt(cost)} เหรียญ</button><p class="hint">จ่ายตอนนี้ ความเสียหายเหลือราว ${Math.round(DZ.prepCut * 100)}%</p></div>`;
    } else h += `<p class="hint boxed">ตอนนี้ฟ้าใส ยังไม่มีภัย · ภัยธรรมชาติมาราวทุก ${DZ.gap[0]}–${DZ.gap[1]} วัน จะเตือนล่วงหน้า ${G.disWarnDays()} วัน${G.services('weather').length ? '' : ' (มีสถานีอุตุนิยมวิทยา เตือนล่วงหน้า ' + DZ.warnWeather + ' วัน)'}</p>`;
    // ของเสียหาย
    const dm = G.damaged(), homes = dm.filter((o) => o.type === 'house' || o.type === 'condo').length, svc = dm.length - homes, dc = G.repairAllCost('dmg');
    h += '<div class="sub">ซ่อมของที่เสียหาย</div>';
    h += dm.length ? `<div class="card row"><img class="big" src="${icon('fix')}" alt=""><div class="grow1"><b>${[homes ? 'บ้าน ' + homes + ' หลัง' : '', svc ? 'อาคารรัฐ ' + svc + ' แห่ง' : ''].filter(Boolean).join(' · ')} เสียหาย</b><small>อาคารรัฐที่เสียหายไม่ทำงานจนกว่าจะซ่อม · บ้านที่ไม่ซ่อม ชาวบ้านซ่อมเองใน ${DZ.selfFix} วัน แต่ระหว่างนั้นไม่มีความสุข</small></div><button class="btn green" id="disFixDmg" ${S.coins < Math.min(...dm.map(G.fixCost)) ? 'disabled' : ''}>ซ่อมหมด ${fmt(dc)}</button></div>`
      : '<p class="hint">ไม่มีของเสียหาย</p>';
    // ทรุดโทรม
    const wl = G.wornList(true), worn = wl.filter(G.worn).length, wc = G.repairAllCost('wear');
    h += '<div class="sub">ซ่อมบำรุงอาคารรัฐ</div>';
    h += wl.length ? `<div class="card row"><img class="big" src="${icon('fix')}" alt=""><div class="grow1"><b>${worn ? 'ทรุดโทรม ' + worn + ' แห่ง' : ''}${worn && wl.length > worn ? ' · ' : ''}${wl.length > worn ? 'ใกล้ทรุดโทรม ' + (wl.length - worn) + ' แห่ง' : ''}</b><small>ทรุดโทรมแล้วค่าดูแลเพิ่ม ${DZ.wear.upkeep} เท่า วงดูแลแคบลง โรงไฟฟ้าผลิตได้ครึ่งเดียว · แตะอาคารเพื่อซ่อมทีละหลังได้</small></div><button class="btn green" id="disFixWear" ${S.coins < Math.min(...wl.map(G.fixCost)) ? 'disabled' : ''}>ซ่อมหมด ${fmt(wc)}</button></div>`
      : `<p class="hint">อาคารรัฐยังอยู่ในสภาพดี (สึกหรอวันละ ${DZ.wear.perDay}% ถึง 100% = ทรุดโทรม)</p>`;
    // ประกัน
    h += '<div class="sub">ประกันภัยเมือง</div>' +
      `<div class="card row"><img class="big" src="${icon('shield')}" alt=""><div class="grow1"><b>${ds.ins ? 'มีประกันแล้ว' : 'ยังไม่มีประกัน'}</b><small>เบี้ยวันละ ${fmt(G.insPremium())} เหรียญ (ตามขนาดเมือง) · เกิดภัยแล้วค่าซ่อมลดครึ่งหนึ่ง (ไม่รวมซ่อมบำรุง)</small></div><button class="btn ${ds.ins ? 'ghost' : 'yellow'}" id="disIns">${ds.ins ? 'ยกเลิก' : 'ซื้อประกัน'}</button></div>`;
    // อาคารป้องกัน
    h += '<div class="sub">สร้างไว้ป้องกันภัย (ร้านค้า → รับมือภัย)</div>' + ['pump', 'weather', 'reservoir', 'agrilab'].map((id) => {
      const it = G.shopItem(id), n = G.S.objects.filter((o) => o.type === id).length;
      return irow(id, it.name + (n ? ' ✓' + (n > 1 ? ' ' + n + ' แห่ง' : '') : ''), it.desc.split(' · ')[0]);
    }).join('') + irow('park', 'สวนสาธารณะ ต้นไม้ใกล้บ้าน', 'ฝุ่น PM2.5 คนป่วยน้อยลง');
    // ภัยที่ผ่านมา + เงินที่ใช้ไปทั้งหมด (เตรียมรับมือ ซ่อม ซ่อมบำรุง เบี้ยประกัน)
    if (ds.spent) h += `<p class="hint boxed" id="disSpent">ใช้เงินรับมือภัยไปแล้วทั้งหมด <b>${fmt(ds.spent)}</b> เหรียญ (เตรียมรับมือ ซ่อม ซ่อมบำรุง เบี้ยประกัน)</p>`;
    if (ds.hist.length) h += '<div class="sub">ภัยที่ผ่านมา</div><div class="card"><small>' + ds.hist.slice(-5).reverse().map((e) => {
      const bits = [e.houses ? 'บ้านเสียหาย ' + e.houses : '', e.svc ? 'อาคาร ' + e.svc : '', e.crops ? 'แปลง ' + e.crops : ''].filter(Boolean).join(' · ');
      return `วันที่ ${e.day} ${G.disName(e.k)}${bits ? ' · ' + bits : ''}${e.prep ? ' (เตรียมรับมือ)' : ''}`;
    }).join('<br>') + '</small></div>';
    body.innerHTML = h;
    const on = (id, fn) => { const b = $(id); if (b) b.onclick = fn; };
    on('disPrep', () => { const r = G.disPrep(); if (r.ok) { FC.A.coin(); UI.toast(`เตรียมรับมือแล้ว -${fmt(r.cost)} เหรียญ`); } else { FC.A.err(); UI.toast(r.msg, 'warn'); } renderDisaster(body); });
    const fixAll = (what) => { const r = G.repairAll(what); if (r.n) { FC.A.coin(); UI.toast(`ซ่อมแล้ว ${r.n} แห่ง -${fmt(r.cost)} เหรียญ${r.left ? ' · เหรียญไม่พอซ่อมอีก ' + r.left + ' แห่ง' : ''}`); } else { FC.A.err(); UI.toast('เหรียญไม่พอ', 'warn'); } renderDisaster(body); };
    on('disFixDmg', () => fixAll('dmg'));
    on('disFixWear', () => fixAll('wear'));
    on('disIns', () => { FC.A.click(); G.setInsurance(!ds.ins); UI.toast(G.disState().ins ? `ซื้อประกันภัยเมืองแล้ว จ่ายเบี้ยทุกวันตอนจบวัน` : 'ยกเลิกประกันแล้ว'); renderDisaster(body); });
  }
  // แจ้งเตือน
  G.on('diswarn', (d) => {
    UI.toastQ(`ประกาศเตือนภัย: ${disWhen(d.left)}${G.disName(d.k)}จะมา! ${DIS[d.k].what} · แตะป้ายเตือนภัยมุมซ้ายบน เตรียมรับมือได้`, 'warn');
    queueIntro('disaster');
    UI.disPill();
  });
  G.on('disaster', (r) => {
    const parts = [];
    if (r.houses) parts.push('บ้านเสียหาย ' + r.houses + ' หลัง');
    if (r.svc) parts.push('อาคารรัฐเสียหาย ' + r.svc + ' แห่ง');
    if (r.plants) parts.push('กังหันลม/โซลาร์พัง ' + r.plants + ' แห่ง');
    if (r.fields) parts.push('แปลงของรัฐเสียหาย ' + r.fields + ' แปลง');
    let msg = G.disName(r.k) + 'มาแล้ว! ' + (parts.length ? parts.join(' · ') : r.k === 'drought' ? 'ผลผลิตน้อยลง น้ำไม่พอใช้ 3 วัน' : r.k === 'smog' ? 'ระวังป่วยกัน 2 วัน' : 'โชคดี ไม่มีอะไรเสียหายมาก');
    if (r.prep) msg += ' (เตรียมรับมือไว้ เสียหายน้อยลง)';
    if (r.ins && r.cost) msg += ' · ประกันช่วยจ่ายค่าซ่อมครึ่งหนึ่ง';
    if (r.cost) msg += ' · แตะป้ายมุมซ้ายบนเพื่อซ่อม';
    UI.toastQ(msg, parts.length ? 'warn' : '');
    if (FC.A.err && parts.length) FC.A.err();
    UI.disPill();
  });
  G.on('displots', (d) => UI.toastQ(`${G.disName(d.k)}ทำแปลงของชาวนาเสียหาย ${d.n} แปลง`, 'warn'));
  G.on('disend', (d) => UI.toastQ(`${G.disName(d.k)}ผ่านไปแล้ว`));
  G.on('selffix', (d) => UI.toastQ(`ชาวบ้านซ่อมบ้านที่เสียหายเองเสร็จแล้ว ${d.n} หลัง`));
  // ---------- 0.25 ท่าเรือ ----------
  INTRO.fishery = {
    title: 'ท่าเรือประมง',
    body: () => `<p class="hint boxed">เกาะของเรามีทะเลล้อมรอบ สร้างท่าเรือประมงริมทะเลได้แล้ว</p>` +
      irow('fishery', 'สร้างริมทะเลและติดถนน', 'ร้านค้า หมวด "ท่าเรือ" · ห่างทะเลไม่เกิน ' + D.port.coast + ' ช่อง มีได้ ' + G.shopItem('fishery').max + ' แห่ง') +
      irow('seafood', 'ได้อาหารทะเลไปขายในตลาด', 'ชาวประมง ' + D.jobs.fishery.slots + ' คนออกเรือทุกเช้า ชาวเมืองมีอาหารหลากหลายขึ้น มีงานทำ และ GDP เพิ่ม') +
      irow('port', 'เลเวล ' + G.shopItem('port').level + ' มีท่าเรือสินค้า', 'เรือจากต่างเมืองจะมาขอซื้อผลผลิตล็อตใหญ่'),
    go: ['ไปร้านค้า', () => UI.openShop()],
  };
  INTRO.port = {
    title: 'ท่าเรือสินค้า',
    body: () => `<p class="hint boxed">เรือสินค้าจากต่างเมืองอยากซื้อผลผลิตของเกาะเรา สร้างท่าเรือสินค้าริมทะเลได้แล้ว</p>` +
      irow('ship', 'เรือแวะมาเรื่อย ๆ', 'จอดรอ ' + D.port.stay + ' วัน ขอซื้อผลผลิต 2–3 อย่างจากโกดัง ส่งทีละน้อยได้') +
      irow('coin', 'ได้เงินทันทีตามที่ส่ง', 'ราคาส่งออกคงที่ ' + D.port.priceMult + ' เท่าของราคาปกติ ไม่ตกตามราคาตลาดในเมือง') +
      irow('xp', 'ส่งครบได้โบนัส', 'เหรียญเพิ่มอีก ' + Math.round(D.port.bonus * 100) + '% และ XP · แตะท่าเรือเพื่อดูว่าเรือขออะไร'),
    go: ['ไปร้านค้า', () => UI.openShop()],
  };
  // ---------- 0.16 ไฟฟ้า ----------
  // (0.19) เลเวลขึ้นตาม GDP
  const gdpPct = (g) => (g >= 0 ? '+' : '−') + Math.abs(Math.round(g * 100)) + '%';
  UI.gdpPct = gdpPct;
  INTRO.gdp = {
    title: 'GDP ของเมือง',
    body: () => {
      const gi = G.gdpInfo(), L = gi.last, rate = D.town.taxLevels[G.S.town.tax].rate;
      return `<p class="hint boxed">GDP คือมูลค่าของและบริการทั้งหมดที่เมืองผลิตได้ในวันหนึ่ง${L ? ` · เมื่อวาน ${fmt(L.v)} เหรียญ ได้ +${L.xp} XP` : ''}</p>` +
        irow('xp', 'เลเวลขึ้นตาม GDP', 'ทุกเช้าได้ XP จาก GDP เมื่อวาน ยิ่งเมืองผลิตได้มาก ยิ่งได้ XP มาก') +
        irow('sun', 'เศรษฐกิจโต ได้ XP เพิ่ม', `เทียบกับค่าเฉลี่ย 3 วันก่อน · โตมากได้สูงสุด ×${D.gdp.maxMult} · หดตัวได้น้อยลง (ต่ำสุดครึ่งเดียว) แต่ไม่หยุด`) +
        irow('wheat', 'ผลผลิตของท่านนับเป็น GDP เกษตร', 'เก็บเกี่ยวไม่ได้ XP โดยตรงแล้ว · ส่งคำสั่งซื้อยังได้ XP นิดหน่อย') +
        irow('people', 'ชาวนา คนเลี้ยงสัตว์ โรงงาน คนทำงาน', 'ผลผลิตของชาวเมือง มูลค่าที่โรงสี/โรงทอผ้าแปรรูปเพิ่ม และงานบริการ นับรวมทั้งหมด') +
        irow('coin', `ภาษี = ${Math.round(rate * 100)}% ของ GDP`, 'เศรษฐกิจดี รัฐได้ภาษีมาก (ไม่นับผลผลิตจากฟาร์มของท่านเอง) · ปรับอัตราได้ที่ศาลาว่าการ') +
        irow('barn', 'ขายเข้าโกดังได้ราคาตามตลาด', 'ของล้นตลาดราคาตก · ขายชนิดเดียวกันมาก ๆ ในวันเดียว ราคาจะลดลงเรื่อย ๆ (วันใหม่กลับมาเต็ม)');
    },
    go: ['ดู GDP ที่ศาลาว่าการ', () => UI.openHall()],
  };
  INTRO.power = {
    title: 'ไฟฟ้าเข้าเมือง',
    body: () => {
      const PW = D.power;
      return `<p class="hint boxed">ชาวเมืองอยากมีไฟฟ้าใช้แล้ว · ไฟวิ่งไปตามถนนได้ทั้งเมือง แต่พอแค่ตามกำลังผลิต (1 หน่วย = บ้าน 1 หลัง ตึกแถว ${PW.use.shop} คอนโด ${PW.use.condo} โรงงาน ${PW.use.mill}${G.S.level >= D.office.level ? ' ออฟฟิศ ' + PW.use.office : ''})</p>` +
        irow('turbine', `กังหันลม ${PW.out.turbine} หน่วย · โซลาร์ฟาร์ม ${PW.out.solar} หน่วย`, 'สะอาด ไม่มีควัน · กังหันลมต้องอยู่ริมทะเล') +
        irow('gasplant', `โรงไฟฟ้าก๊าซ ${PW.out.gasplant} หน่วย`, 'ไฟเยอะสุด คุ้มสุด แต่มีควันเหมือนโรงสี อย่าสร้างใกล้บ้าน') +
        irow('hydro', `โรงไฟฟ้าพลังน้ำ ${PW.out.hydro} หน่วย (เลเวล ${G.shopItem('hydro').level})`, 'ไม่มีควัน ต้องอยู่ใกล้บึงน้ำ') +
        irow('power', 'มีไฟแล้วดีอย่างไร', `ชาวเมืองพอใจ (เรื่องใหม่ "ไฟฟ้า") · กลางคืนมีไฟถนน ขโมยน้อยลง · โรงสี/โรงทอผ้าไม่มีไฟทำงานได้แค่ครึ่งเดียว`);
    },
    go: ['ไปร้านค้า', () => UI.openShop()],
  };
  INTRO.build = {
    title: 'ย้าย รื้อ และเวนคืนได้แล้ว',
    body: () => {
      const XP = D.expro;
      return '<p class="hint boxed">กดค้างที่ของชิ้นไหนก็ได้ หรือแตะแล้วกดปุ่มในป๊อปอัป</p>' +
        irow('hall', 'ของรัฐ: ย้าย/รื้อได้ทันที', 'อาคารบริการ แปลงปลูก ของตกแต่ง ย้ายฟรี พืชไม่เสีย · รื้อได้ แต่ไม่ได้เงินคืน · ศาลาว่าการ ตลาด โกดัง ย้ายได้แต่รื้อไม่ได้') +
        irow('unroad', 'รื้อถนน', 'ร้านค้า > เมือง > รื้อถนน แล้วลากบนถนน · ถ้ามีที่ไหนจะขาดถนน จะเตือนก่อน') +
        irow('house', 'ของประชาชน: ต้องเวนคืน', 'บ้าน ที่นาที่มีเจ้าของ โรงสี โรงทอผ้า ย้ายไม่ได้ ต้องจ่ายค่าทดแทน · แต่ละคนขอไม่เท่ากัน ตามบ้าน คนในบ้าน อยู่มานานแค่ไหน และนิสัย') +
        irow('coin', 'ต่อรองได้ครั้งเดียว', `ขอลด ${Math.round(XP.haggleCut * 100)}% บางคนยอม บางคนไม่ยอมแล้วไม่พอใจ · เวนคืนบ่อย ๆ ชาวเมืองจะไม่สบายใจเรื่องที่อยู่อาศัย`);
    },
    go: ['เข้าใจแล้ว', () => {}],
  };
  // ทยอยแนะนำระบบที่ปลดล็อกแล้ว (เซฟเก่าที่เลเวลถึงแล้ว) วันละเรื่อง
  function nextLevelIntro() {
    const S = G.S, seen = S.seenNeeds || {};
    const list = [['gdp', !!(S.gdp && S.gdp.hist.length)], ['build', S.level >= 3 && S.objects.some((o) => o.type === 'house')], ['family', G.familyOn()], ['leisure', G.factorOn('leisure')], ['edu', G.factorOn('edu')], ['cloth', G.clothOn()],
      ['live', S.level >= D.zones.live.level], ['com', S.level >= D.zones.com.level], ['condo', S.level >= D.condo.level], ['power', S.level >= D.power.level],
      ['fishery', S.level >= G.shopItem('fishery').level], ['port', S.level >= G.shopItem('port').level], // (0.25) ท่าเรือ
      ['office', S.level >= D.office.level], // (0.26) อาคารสำนักงาน
      ['bigcity', S.level >= BIG_LV], // (0.27) เมืองใหญ่ เลเวล 12–20
      ['disaster', S.level >= D.disaster.level]]; // (0.28) ภัยธรรมชาติ
    const k = list.find(([key, on]) => on && !seen[key]);
    if (k) queueIntro(k[0]);
  }
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // ---------------- 0.25 ท่าเรือประมง / ท่าเรือสินค้า ----------------
  UI.openFisheryTip = function (o) {
    const c = R.iso(o.x + 1, o.y + 1), EE = FC.E, S = G.S;
    const fi = G.fisheryInfo(o), p0 = EE.P0(D, 'seafood');
    const p = EE.seaOn(S) && S.econ && S.econ.price.seafood ? S.econ.price.seafood : p0;
    let lines = `ชาวประมง ${fi.workers.length}/${D.jobs.fishery.slots} คน` + (fi.workers.length ? ' (' + fi.workers.map((q) => q.name).join(' ') + ')' : ' · รอคนว่างงานมาทำ');
    if (fi.working < fi.workers.length) lines += ` · ป่วย ${fi.workers.length - fi.working} คน`;
    lines += `<br>จับอาหารทะเลได้ราววันละ ${fi.perDay} ชิ้น ขายในตลาดชิ้นละ ${EE.unit(p)} (ปกติ ${EE.unit(p0)})`;
    lines += `<br>เรือออกหาปลาตอนเช้า กลับตอนบ่าย · ค่าดูแล ${D.services.fishery.upkeep} เหรียญ/วัน`;
    const bb = R.bounds(o);
    showBubble({ kind: 'obj', o, ax: c[0], ay: bb ? bb[1] + 8 : c[1] - 60 },
      `<div class="tip"><img src="${icon('fishery')}" alt=""><div class="tipbody"><b>ท่าเรือประมง</b><small>${lines}</small>${actsHtml(o)}</div></div>`);
    wireActs(o, ' (ชาวประมงจะตกงาน ไม่ได้เงินคืน)');
  };
  UI.openPort = function () { FC.A.click(); openPanel('port', 'ท่าเรือสินค้า', renderPort, true); };
  let roadHinted = false;
  function renderPort(body) {
    const S = G.S, o = G.portObj(), PT = D.port;
    if (!o) { body.innerHTML = '<p class="hint">ยังไม่มีท่าเรือสินค้า</p>'; return; }
    const ps = G.portState(), si = G.shipInfo();
    let h = '';
    if (si && !si.ship.done) {
      const sh = si.ship;
      h += `<div class="card row shiphead"><img class="big" src="${icon('ship')}" alt=""><div class="grow1"><b>${escH(sh.name)}จาก${escH(sh.from)}</b>` +
        `<small>มาขอซื้อผลผลิต · ออกเรือในอีก <b data-pcd="${sh.until}">${fmtTime(si.left)}</b></small></div></div><div class="list">`;
      si.lines.forEach((l) => {
        const full = l.left <= 0, n = Math.min(l.have, l.left);
        h += `<div class="card row shipline${full ? ' ok' : ''}"><img class="big" src="${icon(l.id)}" alt=""><div class="grow1"><b>${D.crops[l.id].name} ${fmt(l.got)}/${fmt(l.qty)}</b>` +
          `<small>ในโกดัง ${fmt(l.have)} · ราคาส่งออกชิ้นละ ${l.price}</small><div class="sbar"><i style="width:${Math.round((100 * l.got) / l.qty)}%"></i></div></div>` +
          (full ? '<span class="lvtag ok">ครบแล้ว</span>' : `<button class="btn green" data-load="${l.id}" ${n ? '' : 'disabled'}>${n ? 'ส่ง ' + fmt(n) : 'ยังไม่มี'}</button>`) + '</div>';
      });
      h += `</div><button class="btn yellow wide" id="loadAll" ${si.canLoad ? '' : 'disabled'}>ส่งทุกอย่างที่มีขึ้นเรือ</button>`;
      h += `<p class="hint">ส่งทีละน้อยได้ ได้เงินทันทีตามที่ส่ง (ได้แล้ว ${fmt(sh.paid)} เหรียญ) · ส่งครบทุกอย่างได้โบนัส <b>+${fmt(sh.bonus)}</b> เหรียญ และ <b>+${sh.xp} XP</b> · ราคาส่งออกคงที่ ไม่ตกตามราคาตลาดในเมือง</p>`;
    } else if (si) {
      h += `<div class="card row"><img class="big" src="${icon('ship')}" alt=""><div class="grow1"><b>ส่งครบแล้ว!</b><small>${escH(si.ship.name)}ได้ของครบ กำลังออกจากท่า · ได้เงินทั้งหมด ${fmt(si.ship.paid + si.ship.bonus)} เหรียญ และ ${si.ship.xp} XP</small></div></div>`;
    } else {
      const left = Math.max(0, (ps.next || 0) - S.town.clock);
      h += `<div class="card row"><img class="big" src="${icon('ship')}" alt=""><div class="grow1"><b>ยังไม่มีเรือจอด</b><small>` +
        (ps.next ? `เรือลำถัดไปจะมาถึงในอีก <b data-pcd="${ps.next}">${fmtTime(left)}</b>` : 'เรือลำแรกกำลังมา') + ' · เตรียมผลผลิตไว้ในโกดังได้เลย</small></div></div>';
    }
    h += `<p class="hint">เรือแวะมาราวทุก ${PT.stay + PT.gap} วัน จอดรอ ${PT.stay} วัน (เวลาเดินเฉพาะตอนเปิดเกม) · ส่งครบไปแล้ว ${fmt(ps.done || 0)} ลำ · คนงานท่าเรือ ${G.workersAt(o).length}/${D.jobs.port.slots} คน · ค่าดูแล ${D.services.port.upkeep} เหรียญ/วัน</p>`;
    h += '<div class="moverow"><button class="btn ghost sm" data-pmv="1">ย้ายท่าเรือ</button><button class="btn ghost sm" data-prm="1">รื้อ</button><small>กดค้างที่ท่าเรือก็ย้ายได้</small></div>';
    body.innerHTML = h;
    const load = (id) => {
      const r = G.shipLoad(id);
      if (!r.ok) { FC.A.err(); UI.toast(r.msg, 'warn'); return; }
      FC.A.coin();
      // (0.26) รถบรรทุกขนของจากโกดังไปท่าเรือ (ภาพ) · ไม่มีถนนต่อกัน บอกครั้งเดียว
      const tk = FC.T && FC.T.cargoLast;
      let more = '';
      if (tk && tk.trucks) more = ` · รถขนของ ${tk.trucks} คันกำลังวิ่งไปท่าเรือ`;
      else if (tk && tk.noRoad && !roadHinted) { roadHinted = true; more = ' · ต่อถนนจากโกดังถึงท่าเรือ จะเห็นรถขนของวิ่งไปส่ง'; }
      UI.toast((r.done ? `ส่งครบแล้ว! ได้ ${fmt(r.coins)} เหรียญ + โบนัส ${fmt(r.bonus)} เหรียญ + ${r.xp} XP` : `ส่งขึ้นเรือ ${fmt(r.n)} ชิ้น ได้ ${fmt(r.coins)} เหรียญ`) + more);
    };
    body.querySelectorAll('[data-load]').forEach((b) => { b.onclick = () => load(b.dataset.load); });
    if ($('loadAll')) $('loadAll').onclick = () => load(null);
    body.querySelector('[data-pmv]').onclick = () => { FC.A.click(); UI.closePanel(); UI.startMoving(o); };
    let armed = false;
    const rm = body.querySelector('[data-prm]');
    rm.onclick = () => {
      if (!armed) { armed = true; rm.textContent = 'แตะอีกครั้งเพื่อรื้อ (ไม่ได้เงินคืน)'; return; }
      UI.closePanel();
      demolish(o);
    };
  }
  function updatePortCountdown() {
    document.querySelectorAll('[data-pcd]').forEach((el) => { el.textContent = fmtTime(+el.dataset.pcd - G.S.town.clock); });
  }

  // ---------------- ป๊อปอัปอาคารบริการของรัฐ ----------------
  UI.openServiceTip = function (o) {
    let megaTip = null;
    const n = G.size(o.type), c = R.iso(o.x + n / 2, o.y + n / 2);
    const it = G.shopItem(o.type), sv = D.services[o.type];
    const homes = G.S.objects.filter((h) => h.type === 'house' && !h.abandoned);
    const cov = sv.radius >= 99 ? homes.length : homes.filter((h) => G.covers(o, h.x, h.y)).length;
    const VERB = { mall: 'ที่เที่ยวของบ้าน', stadium: 'ที่เที่ยวของบ้าน', amusement: 'ที่เที่ยวของบ้าน', university: 'คนทำงานเก่งขึ้น บ้าน', airport: 'นักท่องเที่ยวแวะเที่ยว บ้าน', citytower: 'ชาวเมืองภูมิใจ บ้าน', watertower: 'ส่งน้ำประปาให้บ้าน', waterplant: 'ส่งน้ำประปาให้บ้าน', policebox: 'ตำรวจดูแลบ้าน', police: 'ตำรวจดูแลบ้าน', firestation: 'รถดับเพลิงไปได้ทุกบ้าน', trashbank: 'รับขยะจากบ้าน', recycle: 'รถขยะเก็บจากบ้าน' };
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
    // (0.27) เมืองใหญ่
    if (o.type === 'amusement' || o.type === 'airport') {
      const r = G.S.town.report;
      lines += `<br>นักท่องเที่ยวจ่ายราววันละ ${fmt(G.tourism())} เหรียญ${r && r.tour ? ' (เมื่อวาน ' + fmt(r.tour) + ')' : ''} · ยิ่งชาวเมืองเยอะและมีความสุข ยิ่งมาเยอะ${o.type === 'airport' && !G.services('amusement').length ? ' · มีสวนสนุกด้วยได้สองเท่า' : ''}`;
    }
    if (o.type === 'university') lines += `<br>GDP ทั้งเมือง +${Math.round((G.uniMult() - 1) * 100)}%${G.uniMult() - 1 < D.bigcity.uniBoost - 0.001 ? ' (อาจารย์ไม่ครบ ได้ไม่เต็มที่)' : ''}`;
    if (o.type === 'citytower') lines += `<br>ความสุขทั้งเมือง +${D.bigcity.towerBonus}`;
    if (o.type === 'highway') { // (0.33) ถนนลาดยาง
      const st = G.paveStat();
      lines = `ลาดยางแล้ว ${st.done}/${st.total} ช่อง · ช่องละ ${D.road.cost} เหรียญ` +
        (st.done >= st.total && st.total ? '<br><b>ถนนลาดยางครบทั้งเมืองแล้ว</b> (สร้างถนนใหม่ คนงานจะไปลาดยางให้)'
          : st.off ? '<br><b>หยุดลาดยางอยู่</b>'
          : st.broke ? '<br><b class="sicktxt">เงินไม่พอ</b> รอเงินครบ ' + D.road.cost + ' เหรียญ'
          : !st.crew ? '<br>ยังไม่มีคนงาน (รอคนมาสมัคร)'
          : st.cur ? `<br>กำลังลาดยาง ${Math.floor(st.cur.p * 100)}% · ทำงาน 7 โมงเช้า ถึง 5 โมงเย็นครึ่ง`
          : '<br>คนงานพักอยู่ ทำงาน 7 โมงเช้า ถึง 5 โมงเย็นครึ่ง') +
        `<br>ใช้ไปแล้ว ${fmt(st.spent)} เหรียญ · บ้านติดถนนลาดยาง ${G.pavedScore()}% (ความสุข +${G.pavedBonus()})` +
        (G.pavedCount() ? `<br>ค่าซ่อมถนนลาดยางวันละ ${fmt(G.pavedCount() * D.road.upkeep)} เหรียญ (ช่องละ ${D.road.upkeep}) · เงินไม่พอ ถนนจะชำรุดกลับเป็นถนนดิน` : ''); // (0.35)
    }
    if (o.type === 'station' || o.type === 'cruise') { // (0.36) โครงการใหญ่
      const id = o.type === 'station' ? 'skytrain' : 'cruise';
      lines = o.type === 'station' ? `สถานีรถไฟฟ้า ${G.services('station').length}/6 สถานี · บ้านในวงสีเขียวได้ประโยชน์เมื่อรถไฟฟ้าวิ่ง` : 'ท่าเรือสำราญ · เรือสำราญพานักท่องเที่ยวมาจ่ายเงินให้เมือง';
      megaTip = id;
    }
    if (o.type === 'electric') { // (0.35) ไฟถนน
      const st = G.lampStat(), LT = D.lights;
      lines = `ติดไฟถนนแล้ว ${st.n} ต้น (สว่าง ${st.lit}) · ต้นละ ${LT.cost} เหรียญ` +
        (!G.pavedCount() ? '<br><b>ยังไม่มีถนนลาดยาง</b> ต้องสร้างกรมทางหลวงลาดยางถนนก่อน'
          : st.off ? '<br><b>หยุดติดไฟอยู่</b>'
          : st.broke ? '<br><b class="sicktxt">เงินไม่พอ</b> รอเงินครบ ' + LT.cost + ' เหรียญ'
          : !st.crew ? '<br>ยังไม่มีช่าง (รอคนมาสมัคร)'
          : st.cur ? `<br>กำลังตั้งเสาไฟ ${Math.floor(st.cur.p * 100)}% · ทำงาน 7 โมงเช้า ถึง 5 โมงเย็นครึ่ง`
          : !st.room ? '<br><b>ติดครบทุกถนนลาดยางแล้ว</b> (ลาดยางถนนเพิ่ม ช่างจะไปติดให้)'
          : '<br>ช่างพักอยู่ ทำงาน 7 โมงเช้า ถึง 5 โมงเย็นครึ่ง') +
        (st.unpaid ? '<br><b class="sicktxt">ค้างค่าไฟ</b> ไฟถนนดับ 1 วัน' : st.n > st.lit ? `<br><b class="sicktxt">ไฟจากโรงไฟฟ้าไม่พอ</b> ไฟถนนดับ ${st.n - st.lit} ต้น (10 ต้นใช้ 1 หน่วย)` : '') +
        `<br>ค่าไฟไฟถนนวันละ ${fmt(st.bill)} เหรียญ · บ้านที่ถนนหน้าบ้านสว่าง ${G.lightScore()}% (ความสุข +${G.lightBonus()} · ขโมยน้อยลง · เที่ยวดึกขึ้น)`;
    }
    if (D.power.out[o.type]) {
      // (0.16) โรงไฟฟ้า: บอกกำลังผลิตของโรงนี้ และไฟทั้งเมือง
      const st = G.powerStats();
      lines = `ผลิตไฟ ${D.power.out[o.type]} หน่วย (พอสำหรับบ้าน ${D.power.out[o.type]} หลัง)${o.type === 'solar' ? ' · มีแบตเตอรี่ใช้กลางคืน' : o.type === 'gasplant' ? ' · มีควัน บ้านใกล้ ๆ ไม่ชอบ' : ''}` +
        `<br>ทั้งเมือง: ผลิต ${st.made} ใช้ ${st.need} หน่วย${st.made < st.need ? ' <b>ไฟไม่พอ</b>' : ''} · บ้านมีไฟ ${st.litHomes}/${st.homes} หลัง${st.lamps ? ` · ไฟถนน ${st.litLamps}/${st.lamps} ต้น` : ''}`;
      if (!G.powerOn()) lines += `<br>ความสุขเรื่องไฟฟ้าเริ่มนับที่เลเวล ${D.power.level}`;
    }
    if (o.type === 'school') lines += ` · เด็กในวงได้ไปโรงเรียน ${G.residents().filter((q) => q.kid && q.school === o.id).length} คน`;
    if (o.type === 'temple') { const E = D.community.festivalEvery, d = G.S.town.day; lines += G.festivalToday() ? ' · วันนี้มีงานวัด!' : ` · งานวัดครั้งถัดไป วันที่ ${Math.ceil((d + 1) / E) * E}`; }
    if (o.type === 'clinic' || o.type === 'hospital') {
      const care = G.sickList().filter((p) => p.care === o.type && (o.type === 'hospital' || (G.byId(p.home) && G.covers(o, G.byId(p.home).x, G.byId(p.home).y)))).length;
      lines += ` · ดูแลคนป่วยอยู่ ${care} คน`;
    }
    if (D.jobs[o.type]) lines += `<br>${D.jobs[o.type].name} ${G.workersAt(o).length}/${D.jobs[o.type].slots} คน`;
    lines += sv.upkeep ? ` · ค่าดูแล ${sv.upkeep * (G.worn(o) ? D.disaster.wear.upkeep : 1)} เหรียญ/วัน` : ' · ไม่มีค่าดูแล';
    // (0.28) เสียหายจากภัย · ทรุดโทรม
    if (o.dmg) lines = `<b class="sicktxt">เสียหายจาก${G.disName(o.dmg.k)} ไม่ทำงานจนกว่าจะซ่อม</b><br>` + lines;
    if (G.disOn()) lines += G.worn(o) ? `<br><b class="sicktxt">ทรุดโทรมแล้ว</b> ค่าดูแล ${D.disaster.wear.upkeep} เท่า${sv.radius < 99 ? ' วงดูแลแคบลง' : ''}${D.power.out[o.type] ? ' ผลิตไฟได้ครึ่งเดียว' : ''} · ซ่อมบำรุงได้`
      : `<br>สึกหรอ ${G.wearOf(o)}%${G.wearOf(o) >= D.disaster.wear.warnAt ? ' ใกล้ทรุดโทรม ซ่อมบำรุงได้' : ''}`;
    const bb = R.bounds(o);
    // (0.33) กรมทางหลวง: ปุ่มหยุด/ลาดยางต่อ
    const pv = o.type === 'highway' && G.paveStat().total ? `<button class="btn ${G.paveStat().off ? 'green' : 'ghost'} sm" data-pave="1">${G.paveStat().off ? 'ลาดยางต่อ' : 'หยุดลาดยาง'}</button>`
      : o.type === 'electric' && G.pavedCount() ? `<button class="btn ${G.lampStat().off ? 'green' : 'ghost'} sm" data-lamp="1">${G.lampStat().off ? 'ติดไฟต่อ' : 'หยุดติดไฟ'}</button>` : ''; // (0.35)
    let acts = actsHtml(o);
    if (pv) acts = acts ? acts.replace('<div class="acts">', '<div class="acts">' + pv) : `<div class="acts">${pv}</div>`;
    const mg = megaTip ? `<div class="list megatip">${megaCard(megaTip)}</div>` : ''; // (0.36)
    showBubble({ kind: 'obj', o, ax: c[0], ay: bb ? bb[1] + 8 : c[1] - (n > 1 ? 118 : 70) },
      `<div class="tip"><img src="${icon(o.type)}" alt=""><div class="tipbody"><b>${it ? it.name : o.type}</b><small>${lines}</small>${mg}${acts}</div></div>`);
    if (megaTip) wireMega($('bubble'), () => UI.openServiceTip(o));
    wireActs(o, o.type === 'cruise' && G.megaStage('cruise') ? ' (งวดที่จ่ายแล้วหายไปด้วย)' : D.jobs[o.type] ? ' (คนทำงานจะตกงาน ไม่ได้เงินคืน)' : null);
    const pb = $('bubble').querySelector('[data-pave]');
    if (pb) pb.onclick = () => { FC.A.click(); G.setPaving(G.paveStat().off); UI.openServiceTip(o); };
    const lb = $('bubble').querySelector('[data-lamp]');
    if (lb) lb.onclick = () => { FC.A.click(); G.setLamping(G.lampStat().off); UI.openServiceTip(o); };
  };

  // =============================================================
  //  ย้าย รื้อ เวนคืน (0.14)
  //  ของรัฐ: ย้าย/รื้อได้ทันที ไม่เสียเงิน (รื้อไม่ได้เงินคืน) · ของประชาชน: ต้องเวนคืน จ่ายค่าทดแทนตามที่เจ้าของขอ
  // =============================================================
  const NAMES = { barn: 'โกดัง', silo: 'ไซโล', board: 'กระดานคำสั่งซื้อ', hall: 'ศาลาว่าการ', market: 'ตลาด', field: 'แปลงปลูก', house: 'บ้าน', plot: 'ที่นา', mill: 'โรงสี', textile: 'โรงทอผ้า', tree: 'ต้นไม้', pen: 'คอกสัตว์', condo: 'คอนโด', office: 'อาคารสำนักงาน' };
  const nameOf = (o) => (o.type === 'house' && o.shop ? 'ตึกแถว' : o.type === 'pen' && D.animals[o.kind] ? D.animals[o.kind].pen : NAMES[o.type] || (G.shopItem(o.type) ? G.shopItem(o.type).name : o.type));
  UI.nameOf = nameOf;
  function actsHtml(o) {
    let h = '';
    if (G.needsFix && G.needsFix(o) && G.fixCost(o)) h += `<button class="btn green sm" data-act="fix">ซ่อม ${fmt(G.fixCost(o))}</button>`; // (0.28)
    if (G.movable(o)) h += '<button class="btn ghost sm" data-act="move">ย้าย</button>';
    if (G.demolishable(o)) h += '<button class="btn ghost sm" data-act="rm">รื้อ</button>';
    if (o.type === 'house' && o.abandoned && !o.b) h += '<button class="btn ghost sm" data-act="rm">รื้อทิ้ง</button>';
    if (G.privateOwned(o)) h += '<button class="btn yellow sm" data-act="expro">เวนคืน</button>';
    return h ? `<div class="acts">${h}</div>` : '';
  }
  function wireActs(o, rmWarn) {
    $('bubble').querySelectorAll('[data-act]').forEach((b) => {
      const a = b.dataset.act;
      let armed = false;
      b.onclick = () => {
        if (a === 'move') { FC.A.click(); UI.startMoving(o); }
        else if (a === 'fix') { fixOne(o); } // (0.28) ซ่อม
        else if (a === 'expro') { FC.A.click(); UI.closeBubble(); UI.openExpro(o); }
        else if (!armed) { armed = true; b.textContent = 'แตะอีกครั้งเพื่อรื้อ' + (rmWarn || ' (ไม่ได้เงินคืน)'); }
        else demolish(o);
      };
    });
  }
  function fixOne(o) {
    const r = G.repair(o);
    if (r.ok) { FC.A.coin(); FC.M.poof(o, ['#ffffff', '#ffd84a', '#9fd3ec']); UI.closeBubble(); UI.toast(`ซ่อม${o.type === 'house' || o.type === 'condo' ? 'บ้าน' : nameOf(o)}เสร็จแล้ว -${fmt(r.cost)} เหรียญ`); }
    else { FC.A.err(); UI.toast(r.msg || 'ซ่อมไม่ได้', 'warn'); }
  }
  function demolish(o) {
    const nm = o.type === 'house' ? 'ซากบ้าน' : nameOf(o);
    const r = G.removeObj(o);
    if (r.ok) { FC.A.pop(); FC.M.poof(o, ['#ffffff', '#cfc8bb', '#9fd3ec']); UI.closeBubble(); UI.toast('รื้อ' + nm + 'แล้ว'); }
    else { FC.A.err(); UI.toast(r.msg || 'รื้อไม่ได้', 'warn'); }
  }

  // ---------- ย้าย: แตะ "ย้าย" (หรือกดค้างที่ของ) แล้วแตะที่ใหม่ ----------
  UI.moving = null;
  UI.startMoving = function (o) {
    if (!G.movable(o)) return;
    UI.closeBubble();
    if (UI.zoning) UI.stopZoning();
    UI.placing = null;
    UI.moving = o;
    $('placeCancel').textContent = 'ยกเลิก';
    $('placeText').textContent = 'แตะที่ใหม่เพื่อย้าย' + nameOf(o) + ' · ย้ายฟรี' + (o.type === 'field' && o.crop ? ' พืชไม่เสีย' : D.jobs[o.type] ? ' คนทำงานตามไปด้วย' : '');
    $('placeBar').className = '';
    $('dock').classList.add('hidden');
  };
  UI.stopMoving = function () {
    UI.moving = null;
    $('placeBar').className = 'hidden';
    $('dock').classList.remove('hidden');
  };
  UI.tryMoveTo = function ([x, y]) {
    const o = UI.moving;
    if (!o) return;
    if (!G.S.objects.includes(o)) { UI.stopMoving(); return; }
    if (FC.M.hiddenSpot && FC.M.hiddenSpot(o.type, x, y)) {
      FC.A.err();
      UI.toast('ตรงนี้อยู่หลังอาคาร มองไม่เห็นและแตะไม่ถึง ย้ายไปที่อื่นนะ', 'warn');
      return;
    }
    const r = G.moveObj(o, x, y);
    if (r.ok) {
      FC.A.pop();
      FC.M.poof(o, ['#ffffff', '#8fd14f', '#ffd84a']);
      FC.M.pop(o);
      UI.toast('ย้าย' + nameOf(o) + 'แล้ว');
      UI.stopMoving();
    } else {
      FC.A.err();
      UI.toast(r.msg || 'ย้ายมาตรงนี้ไม่ได้', 'warn');
    }
  };

  // ---------- รื้อถนน: ลากเป็นสี่เหลี่ยมบนถนน ----------
  function unroad(cells) {
    const imp = G.roadImpact(cells);
    if (!imp.n) { FC.A.err(); UI.toast('ตรงนี้ไม่มีถนน ลากบนถนนที่จะรื้อนะ', 'warn'); return; }
    const go = () => {
      G.removeRoads(cells);
      FC.A.pop();
      UI.toast(`รื้อถนนแล้ว ${imp.n} ช่อง (ไม่ได้เงินคืน)`);
    };
    if (!imp.houses.length && !imp.places.length && !imp.zcells) { go(); return; }
    const what = [];
    if (imp.houses.length) what.push(`บ้าน ${imp.houses.length} หลัง`);
    if (imp.places.length) what.push([...new Set(imp.places.map(nameOf))].join(' '));
    if (imp.zcells) what.push(`ที่ว่างในโซน ${imp.zcells} ช่อง`);
    openPanel('unroad', 'รื้อถนนตรงนี้ไหม', (body) => {
      body.innerHTML = `<p class="hint boxed">รื้อถนน ${imp.n} ช่องนี้แล้ว ${what.join(' · ')} จะไม่มีถนนต่อถึงในเมือง</p>` +
        irow('road', 'จะเกิดอะไรขึ้น', 'ของที่สร้างไว้แล้วยังอยู่ แต่ที่ว่างแถวนั้นจะไม่มีใครมาสร้างเพิ่ม จนกว่าจะต่อถนนใหม่ให้ถึง · รื้อแล้วไม่ได้เงินคืน') +
        '<div class="center btns"><button class="btn red big" id="urGo">รื้อเลย</button><button class="btn ghost" id="urNo">ไม่รื้อ</button></div>';
      $('urGo').onclick = () => { UI.closePanel(); go(); };
      $('urNo').onclick = () => { FC.A.click(); UI.closePanel(); };
    }, false);
  }

  // ---------- เวนคืน: เจ้าของขอค่าทดแทน ต่อรองได้ครั้งเดียว ----------
  UI.openExpro = function (o, note) {
    if (!G.privateOwned(o)) return;
    openPanel('expro', 'เวนคืน' + nameOf(o), (body) => renderExpro(body, o, note), false);
  };
  function renderExpro(body, o, note) {
    const S = G.S, q = G.exproQuote(o), plan = G.exproPlan(o), XP = D.expro, day = S.town.day;
    const nm = nameOf(o), who = q.who, owner = q.owner;
    const lived = o.type === 'house' ? Math.max(0, day - (o.day || 1)) : owner && owner.since !== undefined ? Math.max(0, day - owner.since) : 0;
    const said = o.type === 'house'
      ? (S.citizens.some((c) => c.home === o.id) ? `ครอบครัวเราอยู่บ้านหลังนี้มา ${lived} วันแล้ว` : 'บ้านกำลังสร้างอยู่เลย เตรียมย้ายเข้าแล้วด้วย') + ` ขอค่าทดแทน ${fmt(q.price)} เหรียญนะ`
      : o.type === 'plot' ? `ที่นาแปลงนี้ทำมาหากินมา ${lived} วัน${o.crop ? ' มีพืชปลูกอยู่ด้วย' : ''} ขอ ${fmt(q.price)} เหรียญ`
      : o.type === 'pen' ? `เลี้ยง${D.animals[o.kind] ? D.animals[o.kind].name : 'สัตว์'}ที่นี่มา ${lived} วันแล้ว ต้องย้ายสัตว์ไปขายด้วย ขอ ${fmt(q.price)} เหรียญ`
      : o.type === 'condo' ? `ลงทุนสร้างคอนโดไปเยอะ ยังต้องช่วยลูกบ้านหาที่อยู่ใหม่ด้วย ต้องได้ ${fmt(q.price)} เหรียญ`
      : `ลงทุนสร้าง${nm}ไปเยอะแล้ว ต้องได้ ${fmt(q.price)} เหรียญ`;
    const said2 = o.type === 'house' && o.shop ? ` ร้าน${G.shopName(o).replace(/^ร้าน/, '')}ชั้นล่างก็ต้องปิดด้วย` : '';
    const face = owner ? `<img class="face md" src="${icon('face' + owner.face)}" alt="">` : `<img class="big" src="${icon(o.type)}" alt="">`;
    let after;
    if (o.type === 'house') {
      const n = plan.people.length;
      after = !n ? 'ยังไม่มีใครอยู่ คนที่รอย้ายเข้าจะกลับไปรอบ้านใหม่'
        : plan.reloc === 'build' ? `ครอบครัว ${n} คนจะเอาเงินไปสร้างบ้านใหม่ในโซนที่อยู่อาศัย`
        : plan.reloc === 'ruin' ? `ครอบครัว ${n} คนจะเอาเงินไปซ่อมบ้านร้างอยู่แทน`
        : plan.reloc === 'condo' ? `ไม่มีที่สร้างบ้าน ครอบครัว ${n} คนจะย้ายเข้าห้องว่างในคอนโด`
        : `ไม่มีที่ว่างในโซนที่อยู่อาศัย ครอบครัว ${n} คนจะย้ายไปอยู่กับญาติต่างเมือง (คนในเมืองลดลง)`;
      if (o.shop) after += ` · ${G.shopName(o)}ปิด${plan.workers.length ? ' คนขายของ ' + plan.workers.length + ' คนตกงาน' : ''} บ้านแถวนี้จะไม่มีร้านใกล้ ๆ`;
    } else if (o.type === 'pen') {
      after = plan.rancher ? `${plan.rancher.name}จะไม่มีคอกแล้ว ต้องไปหางานใหม่` : 'คอกว่างอยู่';
    } else if (o.type === 'condo') {
      const n = plan.people.length, r = plan.rehome;
      const parts = [];
      if (r.condo) parts.push(`${r.condo} คนย้ายไปคอนโดอื่น`);
      if (r.house) parts.push(`${r.house} คนสร้างบ้านใหม่ ${r.homes} หลัง`);
      if (r.leave) parts.push(`${r.leave} คนย้ายไปอยู่กับญาติต่างเมือง (คนในเมืองลดลง)`);
      after = !n ? 'ยังไม่มีใครอยู่' : `คนในคอนโด ${n} คน: ${parts.join(' · ')}`;
      after += ' · ลบโซนที่อยู่อาศัยตรงนี้ 2×2 ช่องด้วย';
    } else if (o.type === 'plot') {
      after = plan.plotsLeft > 0 ? `${who}ยังเหลือที่นาอีก ${plan.plotsLeft} แปลง` : `${who}จะไม่มีที่นาแล้ว ต้องไปหางานใหม่`;
    } else {
      after = (plan.workers.length ? `${o.type === 'office' ? 'พนักงาน' : 'คนงาน'} ${plan.workers.length} คนจะตกงาน ไปหางานใหม่` : 'ยังไม่มีคนงาน') + (o.type === 'office' ? ' · ลบโซนพาณิชย์ตรงนี้ 2×2 ช่องด้วย' : ' · ลบโซนอุตสาหกรรมตรงนี้ด้วย');
    }
    after += ` · ช่องนี้จะถูกลบโซน จะได้ไม่มีใครมาสร้างซ้ำ · ชาวเมืองจะไม่สบายใจเรื่องที่อยู่อาศัย ${XP.days} วัน${o.haggle === 'ok' ? ' (กดราคาแล้ว ไม่พอใจมากกว่าปกติ)' : ''}`;
    const can = S.coins >= q.price;
    body.innerHTML =
      (note ? `<p class="hint boxed${note.warn ? ' warn' : ''}">${note.text}</p>` : '') +
      `<div class="card row">${face}<div class="grow1"><b>${o.type === 'house' || o.type === 'plot' || (o.type === 'pen' && owner) ? who : 'นักลงทุนเจ้าของ' + nm}</b><small class="quote">“${said}${said2}”</small></div></div>` +
      `<div class="exprice"><span>ค่าทดแทน</span><b><img src="${icon('coin')}" alt="">${fmt(q.price)}</b><small>เหรียญ · มีอยู่ ${fmt(S.coins)}</small></div>` +
      `<div class="sub">ทำไมขอเท่านี้</div><ul class="why">${q.why.map((w) => `<li>${w}</li>`).join('')}</ul>` +
      `<div class="sub">ถ้าเวนคืนแล้ว</div><p class="hint">${after}</p>` +
      '<div class="center btns">' +
      `<button class="btn green big" id="exPay" ${can ? '' : 'disabled'}>${can ? 'จ่าย ' + fmt(q.price) + ' เวนคืน' : 'เหรียญไม่พอ'}</button>` +
      (o.haggle ? '' : `<button class="btn yellow" id="exHag">ต่อรองขอลด ${Math.round(XP.haggleCut * 100)}%</button>`) +
      '<button class="btn ghost" id="exNo">ไม่เวนคืน</button></div>';
    let armed = false;
    $('exPay').onclick = () => {
      if (!armed) { armed = true; $('exPay').textContent = 'แตะอีกครั้งเพื่อยืนยัน จ่าย ' + fmt(q.price); return; }
      const r = G.expropriate(o);
      if (!r.ok) { FC.A.err(); UI.toast(r.msg || 'เวนคืนไม่ได้', 'warn'); return; }
      UI.closePanel();
      FC.A.coin();
      FC.M.poof(o, ['#ffffff', '#cfc8bb', '#ffd84a']);
      const msg = o.type === 'house'
        ? `เวนคืน${o.shop ? 'ตึกแถว' : 'บ้าน'}ของ${r.who}แล้ว จ่าย ${fmt(r.price)} เหรียญ` + (r.reloc === 'build' ? ' · ครอบครัวกำลังสร้างบ้านใหม่' : r.reloc === 'ruin' ? ' · ครอบครัวไปซ่อมบ้านร้างอยู่แทน' : r.reloc === 'condo' ? ' · ครอบครัวย้ายเข้าคอนโด' : r.reloc === 'leave' ? ' · ครอบครัวย้ายไปอยู่กับญาติต่างเมือง' : '')
        : o.type === 'plot' ? `เวนคืนที่นาของ${r.who}แล้ว จ่าย ${fmt(r.price)} เหรียญ` + (r.plotsLeft ? '' : ` · ${r.who}ไปหางานใหม่`)
        : o.type === 'pen' ? `เวนคืน${nm}ของ${r.who}แล้ว จ่าย ${fmt(r.price)} เหรียญ · ${r.who}ไปหางานใหม่`
        : o.type === 'condo' ? `เวนคืนคอนโดแล้ว จ่ายนักลงทุน ${fmt(r.price)} เหรียญ` + (r.rehome ? [r.rehome.condo ? ` · ย้ายไปคอนโดอื่น ${r.rehome.condo} คน` : '', r.rehome.house ? ` · สร้างบ้านใหม่ ${r.rehome.homes} หลัง` : '', r.rehome.leave ? ` · ย้ายออกจากเมือง ${r.rehome.leave} คน` : ''].join('') : '')
        : `เวนคืน${nm}แล้ว จ่ายนักลงทุน ${fmt(r.price)} เหรียญ` + (r.workers ? ` · คนงาน ${r.workers} คนไปหางานใหม่` : '');
      UI.toast(msg, r.reloc === 'leave' || (r.rehome && r.rehome.leave) ? 'warn' : undefined, 3600);
    };
    const hb = $('exHag');
    if (hb) hb.onclick = () => {
      const r = G.haggle(o);
      if (r.done) return;
      if (r.ok) FC.A.pop(); else FC.A.err();
      const nn = r.ok
        ? { text: `${who}ยอมลดให้: “ก็ได้ ๆ เห็นแก่ส่วนรวม”` }
        : { text: `${who}ไม่ยอมลด: “ให้แค่นี้อยู่ไม่ได้หรอก!” · ชาวเมืองไม่พอใจที่รัฐกดราคา`, warn: true };
      renderExpro(body, o, nn);
    };
    $('exNo').onclick = () => { FC.A.click(); UI.closePanel(); };
  }

  // ---------------- แนะนำระบบงาน (อัปเดต 0.8) โชว์ครั้งแรกที่มีคนว่างงาน ----------------
  let jobsIntroPending = false;
  function maybeJobsIntro() {
    const S = G.S;
    if (S.seenJobs || !S.seenIntro || G.jobStats().jobless <= 0) return;
    if (FC.TUT && FC.TUT.busy()) return; // (0.18) รอให้สอนเล่นจบก่อน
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
    setText('panelCoinText', fmt(S.coins));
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
    setText('dayText', 'วันที่ ' + town.day + ' · ' + G.clockText());
    const night = G.isNight();
    if (shown.night !== night) { shown.night = night; $('dayIcon').className = night ? 'moon' : 'sun'; $('dayBox').classList.toggle('night', night); }
    // (0.16) ค่ำครั้งแรก บอกว่าชาวเมืองกลับบ้านนอน
    if (night && S.seenIntro && !(S.seenNeeds && S.seenNeeds.night)) {
      S.seenNeeds = S.seenNeeds || {};
      S.seenNeeds.night = true;
      G.markDirty();
      UI.toastQ(G.powerOn() ? 'ค่ำแล้ว บ้านที่มีไฟฟ้าเปิดไฟสว่าง ชาวเมืองทยอยกลับบ้านนอน เช้าค่อยออกมาใหม่' : 'ค่ำแล้ว ชาวเมืองจุดตะเกียงแล้วทยอยกลับบ้านนอน ตลาดปิด เช้าค่อยออกมาใหม่');
    }
    $('dayFill').style.width = Math.min(100, (town.time / D.DAY_LEN) * 100).toFixed(1) + '%';
    const n = G.readyOrders();
    const badge = $('ordBadge');
    setText('ordBadge', n ? String(n) : '');
    badge.style.display = n ? 'flex' : 'none';
  }

  // (0.18.6) มือถือแนวนอนเปิดหน้าต่างอยู่: แถบเหรียญขวาบนซ่อน เหรียญบินไปที่เหรียญบนมุมหน้าต่างแทน
  const panelCoinsOn = () => !$('overlay').classList.contains('hidden') && getComputedStyle($('panelCoins')).display !== 'none';
  UI.targetPos = function (name) {
    const el = name === 'barn' ? $('btnBarn') : name === 'xp' ? $('lvlStar') : name === 'market' ? $('btnMarket') : panelCoinsOn() ? $('panelCoinImg') : $('coinImg');
    const r = rectOf(el);
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  UI.bump = function (name) {
    const el = name === 'barn' ? $('btnBarn') : name === 'xp' ? $('lvl') : name === 'market' ? $('btnMarket') : panelCoinsOn() ? $('panelCoins') : $('coins');
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  };

  // (0.25.1) หน้านี้ถูกหน้าต่างเกมที่เปิดทีหลังแทนแล้ว: บังจอ หยุดเซฟ ให้กดโหลดเมืองล่าสุด (รีเฟรช = เปิดเป็นหน้าหลักแทน)
  UI.showStale = function () {
    if (document.getElementById('staleGate')) return;
    const g = document.createElement('div');
    g.id = 'staleGate';
    g.innerHTML = '<div class="gate-card"><div class="ribbon">เปิดเกมไว้หลายหน้าต่าง</div>' +
      '<p class="hint boxed">เมืองล่าสุดอยู่ในหน้าต่างเกมที่เปิดทีหลัง<br>หน้านี้จึง <b>หยุดเซฟแล้ว</b> กันเมืองเก่าทับเมืองใหม่</p>' +
      '<div class="center gate-btns"><button class="btn green big" id="staleGo">โหลดเมืองล่าสุด แล้วเล่นที่นี่</button></div>' +
      '<p class="hint">เล่นทีละหน้าต่างนะ หน้าต่างอื่นจะหยุดเซฟเองเหมือนกัน</p></div>';
    document.body.appendChild(g);
    $('staleGo').onclick = () => { $('staleGo').disabled = true; location.reload(); };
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
    const x = Math.max(8 + w / 2, Math.min((FC.APP ? FC.APP.w : window.innerWidth) - 8 - w / 2, sx));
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
      rock: ['ก้อนหิน', 'ใช้เหรียญเก็บออกได้', 26],
      flowers: ['แปลงดอกไม้', 'ช่วยให้เมืองสวยขึ้นมาก', 24],
      bench: ['ม้านั่ง', 'ชาวเมืองชอบมานั่งพัก', 30],
      hedge: ['พุ่มไม้ตัดแต่ง', 'ช่วยให้เมืองสวยขึ้น', 24],
      well: ['บ่อน้ำ', 'น้ำสะอาดพอใช้ ' + D.town.wellServes + ' คน', 58],
      silo: ['ไซโล', 'ที่เก็บเมล็ดพันธุ์ของฟาร์ม', 112],
      lighthouse: ['ประภาคาร', 'นำทางเรือเข้าเกาะ', 134],
      pier: ['ท่าเรือ', 'ชาวเมืองชอบมาเดินเล่นที่นี่', 20],
      boat: ['เรือของชาวเมือง', 'จอดอยู่ที่ท่าเรือเก่า · อยากค้าขายทางเรือ สร้างท่าเรือสินค้าริมทะเลได้ตั้งแต่เลเวล ' + G.shopItem('port').level + ' (ร้านค้า หมวดท่าเรือ)', 50], // (0.25)
      trash: ['กองขยะ', 'ยังไม่มีใครมาเก็บ ทำให้เมืองสกปรกและป่วยง่าย · สร้างธนาคารขยะใกล้ ๆ หรือจ้างคนเก็บ', 36],
    }[o.type] || [o.type, '', 30];
    const cost = D.removeCost[o.type];
    let btn = '';
    if (G.movable(o)) btn = actsHtml(o);
    else if (cost !== undefined) {
      btn = cost > 0
        ? `<button class="btn yellow sm" id="rmObj">เก็บออก <img class="mini" src="${icon('coin')}" alt="">${cost}</button>`
        : '<button class="btn yellow sm" id="rmObj">เก็บออก</button>';
    }
    const ico = ICON[o.type] ? icon(o.type) : icon(o.type === 'bush' ? 'tree' : 'lot');
    showBubble({ kind: 'obj', o, ax: c[0], ay: c[1] - info[2] },
      `<div class="tip"><img src="${ico}" alt=""><div class="tipbody"><b>${info[0]}</b><small>${info[1]}</small>${btn}</div></div>`);
    if (G.movable(o)) { wireActs(o); return; }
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
      status = (o.shop ? 'ตึกแถวเลเวล ' : 'บ้านเลเวล ') + o.lvl + ' · อยู่ ' + people.length + '/' + cap + ' คน';
      if (G.familyOn() && people.length < cap && people.filter((p) => !p.kid).length >= 2) status += ' · มีห้องว่างรอลูก';
    }
    // ครอบครัว (0.12): ใครเป็นเด็ก ใครอยากแยกบ้าน ใครกำลังย้ายไปบ้านใหม่ / ใครกำลังจะย้ายมาบ้านนี้
    // บอกได้หลายอย่างพร้อมกัน เช่น "เด็ก · ป่วย" (เดิมเด็กที่ป่วยขึ้นแค่ "ป่วย")
    const tag = (p) => {
      const sick = G.isSick(p), t = [];
      if (p.kid) t.push('เด็ก' + (p.school && !sick ? ' ไปโรงเรียน' : ''));
      if (sick) t.push('ป่วย');
      if (p.moveTo) t.push('กำลังย้ายไปบ้านใหม่');
      else if (p.wantHome) t.push('อยากแยกบ้าน');
      return t.join(' · ');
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
    // (0.15) ตึกแถว: ร้านชั้นล่าง คนขายของ บ้านรอบ ๆ ที่ได้ประโยชน์
    if (o.shop && !o.abandoned && !o.fire) {
      const ws = G.workersAt(o);
      const near = G.S.objects.filter((h) => G.isHome(h) && !h.b && Math.hypot(h.x - o.x, h.y - o.y) <= D.shops.radius).length;
      status = (G.shopOpen(o) ? `${G.shopName(o)}เปิดอยู่ · คนขายของ ${ws.length}/${D.jobs.shop.slots} คน${ws.length ? ' (' + ws.map((p) => p.name).join(' ') + ')' : ''} · บ้านใกล้ร้าน ${near} หลังพอใจ` : `จะเปิด${G.shopName(o)}เมื่อสร้างเสร็จ`) + '<br>' + status;
    }
    if (o.dmg) status = `<b class="sicktxt">เสียหายจาก${G.disName(o.dmg.k)}</b> ค่าซ่อม ${fmt(o.dmg.cost)} เหรียญ · ไม่ซ่อม ชาวบ้านซ่อมเองในอีก ${Math.max(1, D.disaster.selfFix - (G.S.town.day - o.dmg.day))} วัน (ระหว่างนั้นไม่มีความสุข)<br>` + status; // (0.28)
    const title = o.shop ? (o.abandoned ? (o.burnt ? 'ซากตึกแถวไฟไหม้' : 'ตึกแถวร้าง') : 'ตึกแถว · ' + G.shopName(o))
      : o.abandoned ? (o.burnt ? 'ซากบ้านไฟไหม้' : 'บ้านร้าง') : 'บ้านของ' + (people[0] ? people[0].name : 'ชาวเมือง');
    showBubble({ kind: 'house', o, ax: c[0], ay: c[1] - (o.shop ? (o.lvl === 3 ? 92 : 74) : o.lvl === 3 ? 74 : 56) },
      `<div class="tip col"><b>${title}</b><small id="houseStatus"${o.fire ? ' class="sicktxt"' : ''}>${status}</small>${who ? '<div class="chips">' + who + '</div>' : ''}${o.fire ? '' : actsHtml(o)}</div>`);
    wireActs(o, ' (ไม่เสียเงิน)');
  };

  // ---------------- 0.15: คอกสัตว์ คอนโด ----------------
  UI.openPenTip = function (o) {
    const c = R.iso(o.x + 0.5, o.y + 0.5), EE = FC.E, A = D.animals[o.kind];
    const owner = G.S.citizens.find((p) => p.id === o.owner);
    let lines;
    if (!A) lines = 'คอกสัตว์';
    else if (!owner) lines = `${o.fresh ? 'คอกใหม่' : 'คอกว่าง'} · รอคนว่างงานมาเลี้ยง${A.name} (มีคนมาเมื่อ${D.crops[A.good].name}ขาดตลาด หรือยังไม่มีใครเลี้ยง)`;
    else {
      const g = A.good, y = EE.penYield(D, g), pr = G.price(g);
      lines = `${owner.name}เลี้ยง${A.name}อยู่ · ได้${D.crops[g].name}วันละราว ${Math.round(y * 10) / 10} ${A.unit} · ตลาดวันนี้ ${pr} เหรียญ`;
      if (owner.lastProfit !== undefined) lines += ` · กำไรเมื่อวาน ${owner.lastProfit >= 0 ? '+' : ''}${owner.lastProfit}`;
      lines += ` · ค่าอาหารสัตว์วันละ ${Math.round(EE.feedCost(D, g))}`;
      if (G.isSick(owner)) lines += '<br><span class="sicktxt">' + owner.name + 'ป่วย วันนี้ดูแลสัตว์ไม่ได้</span>';
      else if (owner.lossDays) lines += `<br>ขาดทุนติดกัน ${owner.lossDays} วัน (ขาดทุน ${EE.CFG.quitDays} วันติดจะเลิกเลี้ยง)`;
    }
    const bb = R.bounds(o);
    showBubble({ kind: 'obj', o, ax: c[0], ay: bb ? bb[1] + 8 : c[1] - 40 },
      `<div class="tip"><img src="${icon('pen_' + (A ? o.kind : 'chicken'))}" alt=""><div class="tipbody"><b>${A ? A.pen : 'คอกสัตว์'}</b><small>${lines}</small>${owner ? actsHtml(o) : '<button class="btn yellow sm" id="rmObj">เก็บออก</button>'}</div></div>`);
    wireActs(o, ' (ไม่เสียเงิน)');
    const rm = $('rmObj');
    if (rm) rm.onclick = () => {
      const r = G.removeObj(o);
      if (r.ok) { FC.A.pop(); FC.M.poof(o, ['#c08a4c', '#8b5a2b', '#ffffff']); UI.closeBubble(); }
    };
  };
  UI.openCondoTip = function (o) {
    const c = R.iso(o.x + 1, o.y + 1), CD = D.condo;
    const people = G.S.citizens.filter((p) => p.home === o.id);
    let lines;
    if (o.b && o.b > G.S.town.clock) lines = `นักลงทุนกำลังสร้าง · อีก ${fmtTime(o.b - G.S.town.clock)} · อยู่ได้ ${CD.cap} คน`;
    else {
      lines = `อยู่ ${people.length}/${CD.cap} คน${G.condoFree(o) ? ' · ห้องว่าง ' + G.condoFree(o) + ' คน' : ' · เต็มแล้ว'}`;
      const ill = people.filter(G.isSick).length;
      if (ill) lines += ` · ป่วย ${ill} คน`;
    }
    const who = people.slice(0, 8).map((p) => `<span class="who-chip${G.isSick(p) ? ' sick' : ''}${p.kid ? ' kid' : ''}">${faceImg(p, 'sm')}${p.name}</span>`).join('') + (people.length > 8 ? `<span class="who-chip">อีก ${people.length - 8} คน</span>` : '');
    const bb = R.bounds(o);
    showBubble({ kind: 'obj', o, ax: c[0], ay: bb ? bb[1] + 10 : c[1] - 120 },
      `<div class="tip col"><b>คอนโด (ของนักลงทุน)</b><small>${lines}</small>${who ? '<div class="chips">' + who + '</div>' : ''}${actsHtml(o)}</div>`);
    wireActs(o, null);
  };

  // (0.26) อาคารสำนักงาน (ของนักลงทุน)
  UI.openOfficeTip = function (o) {
    const c = R.iso(o.x + 1, o.y + 1), clock = G.S.town.clock, J = { slots: G.officeSlots(o) }; // (0.27) เลเวล 16 ขึ้นไปจ้างได้มากขึ้น
    let body;
    if (o.b && o.b > clock) {
      body = `<b>อาคารสำนักงาน (กำลังสร้าง)</b><small>นักลงทุนกำลังสร้าง อีก ${fmtTime(o.b - clock)}<br>เสร็จแล้วจะจ้างพนักงาน ${J.slots} คน (คนเรียนจบได้ก่อน)</small>`;
    } else {
      const ws = G.workersAt(o), ill = ws.filter(G.isSick).length;
      const pw = G.powerOn() ? (G.hasPower(o) ? ' · มีไฟใช้' : ' · ไม่มีไฟ ทำงานได้ครึ่งเดียว') : '';
      body = `<b>อาคารสำนักงาน (ของนักลงทุน)</b><small>พนักงาน ${ws.length}/${J.slots} คน (จ่ายภาษีทุกคน)${ill ? ` · ป่วย ${ill} คน` : ''}` +
        (G.S.level >= D.office.bigLevel && !G.officeBig(o) ? `<br>ต่อเติมสูงได้ (จ้าง ${D.office.bigSlots} คน) เมื่อติดถนนลาดยาง` : '') + // (0.33)
        `<br>GDP บริการคนละ ${Math.round(D.gdp.office * G.officePower(o))} ต่อวัน${pw}</small>` +
        (ws.length ? '<div class="chips">' + ws.slice(0, 6).map((p) => `<span class="who-chip${G.isSick(p) ? ' sick' : ''}">${faceImg(p, 'sm')}${p.name}</span>`).join('') + '</div>' : '');
    }
    const bb = R.bounds(o);
    showBubble({ kind: 'obj', o, ax: c[0], ay: bb ? bb[1] + 10 : c[1] - 140 },
      `<div class="tip"><img src="${icon('office')}" alt=""><div class="tipbody">${body}${actsHtml(o)}</div></div>`);
    wireActs(o);
  };

  UI.openLotTip = function (o) {
    const c = R.iso(o.x + 0.5, o.y + 0.5);
    showBubble({ kind: 'lot', o, ax: c[0], ay: c[1] - 26 },
      `<div class="tip"><img src="${icon('lot')}" alt=""><div class="tipbody"><b>ที่ดินว่าง</b><small>ถ้าความสุขถึง ${D.town.growAt} ขึ้นไป<br>ครอบครัวใหม่จะย้ายมาสร้างบ้านตรงนี้</small></div></div>`);
  };

  UI.openVillagerTip = function (v) {
    let thought = FC.T.thought(v.id);
    const home = G.byId(v.c.home);
    let sub = home ? (home.type === 'condo' ? 'อยู่คอนโด' : home.shop ? 'อยู่ตึกแถว' : 'บ้านเลเวล ' + home.lvl) : '';
    if (G.isSick(v.c)) {
      showBubble({ kind: 'villager', v, ax: 0, ay: 0, follow: v },
        `<div class="tip">${faceImg(v.c, 'md')}<div class="tipbody"><b>${v.c.name}</b><small class="sicktxt">ป่วย (${v.c.ill || 'ไข้หวัด'}) · หายในอีก ${fmtTime(v.c.sick - G.S.town.clock)}</small><span class="quote">“ไม่ค่อยสบาย ขอไปพักก่อนนะ”</span></div></div>`);
      return;
    }
    if (v.c.kid) sub = 'เด็ก · ' + (G.factorOn('edu') ? (G.inSchool(v.c) ? 'ไปโรงเรียน · ' : 'ยังไม่มีโรงเรียนใกล้บ้าน · ') : '') + sub;
    if (v.c.kid && v.c.school && G.mood() !== 'protest' && Math.random() < 0.5) thought = FC.T.workLine(v.c) || thought; // (0.21) นักเรียนเล่าเรื่องโรงเรียน
    if (G.clothOn() && G.clothAge(v.c) >= D.cloth.every && G.mood() !== 'protest') {
      sub = 'เสื้อผ้าใส่มา ' + G.clothAge(v.c) + ' วันแล้ว · ' + sub;
      if (v.c.clothMiss === G.S.town.day || Math.random() < 0.5) thought = v.c.clothMiss === G.S.town.day ? 'ไปตลาดแล้ว ไม่มีเสื้อผ้าขายเลย' : 'อยากได้เสื้อตัวใหม่จัง';
    }
    else if (v.c.work && D.jobs[v.c.job]) {
      // (0.21) บอกอาชีพ + ที่ทำงาน (โรงพยาบาลแยกหมอ/พยาบาลตามชุด) · มีความรู้ต่อท้าย · บางครั้งคุยเรื่องงาน
      const wp = G.byId(v.c.work), look = R.lookOf(v.c);
      const title = v.c.job === 'shop' && wp ? 'คนขายของที่' + G.shopName(wp) : v.c.job === 'hospital' ? (look === 'nurse' ? 'พยาบาล' : 'หมอ') + 'ที่โรงพยาบาล' : D.jobs[v.c.job].name;
      sub = title + (wp && wp.type !== 'house' && wp.b && wp.b > G.S.town.clock ? ' (รอ' + nameOf(wp) + 'สร้างเสร็จ)' : '') + (G.educated(v.c) ? ' · มีความรู้' : '') + ' · ' + sub;
      if (G.mood() !== 'protest' && Math.random() < 0.55) thought = FC.T.workLine(v.c) || thought;
    } else if (G.educated(v.c)) sub = 'มีความรู้ · ' + sub;
    else if (v.c.job !== 'farmer' && v.c.job !== 'rancher') {
      sub = 'ว่างงาน กำลังหางาน · ' + sub;
      if (G.mood() !== 'protest' && Math.random() < 0.6) thought = FC.T.joblessLine();
    }
    if (v.c.job === 'rancher') {
      // (0.15) คนเลี้ยงสัตว์: เลี้ยงอะไร กำไรเมื่อวาน
      const e = G.S.econ, say = e && e.says ? e.says.find((q) => q.cid === v.id) : null;
      const pen = G.S.objects.find((o) => o.type === 'pen' && o.owner === v.id), A = pen && D.animals[pen.kind];
      sub = (A ? A.job : 'คนเลี้ยงสัตว์') + (v.c.lastProfit !== undefined ? ' · กำไรเมื่อวาน ' + (v.c.lastProfit >= 0 ? '+' : '') + v.c.lastProfit : '');
      if (say && G.mood() !== 'protest') thought = say.text;
    }
    if (v.c.job === 'farmer') {
      // ชาวนา: บอกนิสัย กำไรเมื่อวาน และเหตุผลที่เลือกปลูกวันนี้
      const EE = FC.E, e = G.S.econ, say = e && e.says ? e.says.find((q) => q.cid === v.id) : null;
      sub = 'ชาวนา · นิสัย' + EE.TRAIT_NAME[v.c.trait] + (v.c.lastProfit !== undefined ? ' · กำไรเมื่อวาน ' + (v.c.lastProfit >= 0 ? '+' : '') + v.c.lastProfit : '');
      if (say && G.mood() !== 'protest') thought = say.text;
    }
    showBubble({ kind: 'villager', v, ax: 0, ay: 0, follow: v },
      `<div class="tip">${faceImg(v.c, 'md')}<div class="tipbody"><b>${v.c.name}</b><small>${sub}</small><span class="quote">“${escH(thought)}”</span>` +
      (FC.AI && !(FC.V && FC.V.on) ? `<button class="btn green sm tipchat" id="tipChat"><img class="mini" src="${icon('chat')}" alt="">คุยด้วย</button>` : '') + '</div></div>');
    if ($('tipChat')) $('tipChat').onclick = (e) => { e.stopPropagation(); FC.A.click(); UI.closeBubble(); UI.openChat(v.id); }; // (0.22)
    FC.T.say(v.id, thought, 3, G.mood() === 'protest' || G.mood() === 'complain', true); // ผู้เล่นแตะ: ขึ้นเสมอ
  };

  // ---------------- (0.22) ชาวเมือง AI: หนังสือพิมพ์ แชท ตั้งค่า ----------------
  const AIWHY = {
    nologin: 'ต้องเข้าสู่ระบบด้วย Google ก่อน ชาวเมือง AI ถึงจะคุยได้',
    off: 'ปิดชาวเมือง AI อยู่ (เปิดได้ที่ ตั้งค่า)',
    limit: 'วันนี้คุยครบโควตาแล้ว พรุ่งนี้บ่ายสามโมง (เวลาไทย) คุยได้ใหม่',
    global: 'วันนี้ทั้งเกมใช้ AI ครบโควตาแล้ว พรุ่งนี้บ่ายสามโมง (เวลาไทย) กลับมาใหม่',
    setup: 'ระบบ AI ยังไม่เปิดบนเซิร์ฟเวอร์ ลองใหม่ภายหลัง',
    nokey: 'ระบบ AI ยังไม่ได้ใส่คีย์บนเซิร์ฟเวอร์ ลองใหม่ภายหลัง',
    blocked: 'ชาวเมืองไม่ตอบเรื่องนี้ ลองถามเรื่องอื่นในเมืองดูนะ',
    fail: 'เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่',
    busy: 'รอสักครู่ กำลังคิดคำตอบอยู่',
  };
  // (0.23.2) การ์ดกู้เมืองสำรองในเครื่องนี้ (เผลอกดเริ่มใหม่)
  function restoreCard() {
    const bk = FC.C && FC.C.backupInfo ? FC.C.backupInfo() : null;
    if (!bk) return '';
    const why = /reset/.test(bk.from) ? 'ก่อนกดเริ่มใหม่' : bk.from === 'local-swap' ? 'ก่อนกู้คืนครั้งล่าสุด' : 'ก่อนสลับเมือง';
    let when = '';
    try { when = bk.at ? new Date(bk.at).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; } catch (e) { when = ''; }
    return `<div class="card row"><img class="big" src="${icon('cloud')}" alt=""><div class="grow1"><b>กู้เมืองเดิมคืน</b>` +
      `<small>${bk.name ? escH(bk.name) + ' · ' : ''}เลเวล ${bk.sum.level} · วันที่ ${bk.sum.day} · ${fmt(bk.sum.coins)} เหรียญ · ชาวเมือง ${bk.sum.pop} คน · สำรองไว้${why}${when ? ' (' + when + ')' : ''}` +
      `<br><span class="soft">เมืองตอนนี้จะถูกเก็บสำรองแทน กดกู้อีกครั้งเพื่อสลับกลับได้</span></small></div><button class="btn yellow" id="restoreBtn">กู้คืน</button></div>`;
  }
  function aiCard() {
    if (!FC.AI) return '';
    const AI = FC.AI, on = AI.isOn(), signed = AI.signed(), u = AI.state().use;
    const bad = on && signed && AIWHY[AI.status] && !['busy', 'ok', 'idle'].includes(AI.status);
    return `<div class="card row"><img class="big" src="${icon('chat')}" alt=""><div class="grow1"><b>ชาวเมือง AI</b>` +
      `<small>${signed ? 'ชาวเมืองคิดคำพูดเอง บอกว่าต้องการอะไร ขาดอะไร ตรงไหน คุยกันเอง และคุยกับท่านได้' : 'เข้าสู่ระบบด้วย Google แล้วชาวเมืองจะคิดคำพูดเอง คุยกันเอง และคุยกับท่านได้'}` +
      `${u && u.calls ? ' · ใช้ไปแล้ว ' + u.calls + ' ครั้ง' : ''}` +
      (bad ? `<br><span class="down">${AIWHY[AI.status]}</span>${AI.lastErr ? '<br><span class="soft">รายละเอียด: ' + escH(AI.lastErr) + '</span>' : ''}` : '') +
      `<br><span class="soft">ใช้ Gemini ของ Google เขียนคำพูด · ข้อความที่ท่านพิมพ์คุยจะส่งไปให้ Google ด้วย อย่าพิมพ์ข้อมูลส่วนตัว</span></small></div></div>`;
  }
  // (0.22.2) กระดานประกาศ: อัปเดตเกม/กิจกรรมจาก D.board (ไม่ใช้ AI) · จุดแดง = มีประกาศใหม่ที่ยังไม่ได้เปิดดู
  const boardNew = () => !!(D.board && D.board.length && G.S.boardSeen !== D.board[0].id);
  UI.aiChanged = function () {
    if ($('btnNews')) $('btnNews').classList.toggle('dot', boardNew());
    if (panel && (panel.kind === 'chat' || panel.kind === 'settings')) panel.render($('panelBody'));
  };
  UI.openNews = function () {
    FC.A.click();
    openPanel('news', 'กระดานประกาศ', renderNews, false);
    if (D.board && D.board.length && G.S.boardSeen !== D.board[0].id) { G.S.boardSeen = D.board[0].id; G.markDirty(); }
    UI.aiChanged();
  };
  function renderNews(body) {
    const list = D.board || [];
    body.innerHTML = list.length
      ? list.map((n) => `<div class="paper"><div class="pdate">${escH(n.date || '')}</div><h3>${escH(n.title)}</h3>${String(n.body || '').split('\n').map((x) => `<p>${escH(x)}</p>`).join('')}</div>`).join('')
      : `<div class="board-empty"><img class="big" src="${icon('news')}" alt=""><b>ยังไม่มีประกาศ</b><small>อัปเดตเกมและกิจกรรมจะแปะไว้ที่นี่</small></div>`;
  }
  let chatWho = null, chatErr = '';
  const ASK = ['สบายดีไหม', 'งานเป็นยังไงบ้าง', 'อยากให้เมืองมีอะไรเพิ่ม', 'ช่วงนี้มีเรื่องอะไรบ้าง'];
  UI.openChat = function (cid) {
    const c = G.S.citizens.find((q) => q.id === cid);
    if (!c) return;
    chatWho = cid; chatErr = '';
    openPanel('chat', 'คุยกับ' + c.name, renderChat, false);
  };
  function renderChat(body) {
    const AI = FC.AI, c = G.S.citizens.find((q) => q.id === chatWho);
    if (!AI || !c) { body.innerHTML = '<p class="empty">คนนี้ไม่อยู่ในเมืองแล้ว</p>'; return; }
    const hist = AI.history(c.id), busyNow = AI.chatBusy();
    let h = `<div class="card row chathead">${faceImg(c, 'md')}<div class="grow1"><b>${escH(c.name)}</b><small>${escH(AI.jobTitle(c))}</small></div></div>`;
    if (!AI.usable()) {
      h += `<p class="empty">${AIWHY[AI.isOn() ? 'nologin' : 'off']}</p>`;
      h += AI.isOn() ? '<div class="center"><button class="btn green" id="chLogin">เข้าสู่ระบบด้วย Google</button></div>' : '<div class="center"><button class="btn green" id="chOn">เปิดชาวเมือง AI</button></div>';
      body.innerHTML = h;
      if ($('chLogin')) $('chLogin').onclick = () => { FC.A.click(); FC.C.signIn(); };
      if ($('chOn')) $('chOn').onclick = () => { FC.A.click(); AI.setOn(true); renderChat(body); UI.aiChanged(); };
      return;
    }
    h += '<div class="chatlog" id="chatLog">' + (hist.length ? '' : `<div class="msg them">${escH(FC.T.thought(c.id))}</div>`) +
      hist.map((m) => `<div class="msg ${m.me ? 'me' : 'them'}">${escH(m.t)}</div>`).join('') +
      (busyNow ? '<div class="msg them typing">กำลังคิด...</div>' : '') + '</div>';
    if (chatErr) h += `<p class="hint boxed">${escH(chatErr)}${AI.lastErr ? '<br><small class="soft">รายละเอียด: ' + escH(AI.lastErr) + '</small>' : ''}</p>`;
    h += '<div class="chips">' + ASK.map((q, i) => `<button class="btn ghost sm" data-ask="${i}"${busyNow ? ' disabled' : ''}>${q}</button>`).join('') +
      `<button class="btn green sm" id="chType"${busyNow ? ' disabled' : ''}>พิมพ์เอง...</button></div>`;
    h += `<p class="hint">${AI.left != null ? 'วันนี้คุยได้อีก ' + AI.left + ' ข้อความ · ' : ''}ชาวเมืองจำเรื่องที่ท่านคุยได้ · ข้อความส่งไปให้ AI ของ Google ช่วยตอบ อย่าพิมพ์ข้อมูลส่วนตัว</p>`;
    body.innerHTML = h;
    const log = $('chatLog');
    if (log) log.scrollTop = log.scrollHeight;
    const send = (msg) => {
      chatErr = '';
      const p = AI.chat(c.id, msg);
      renderChat(body);
      p.then((r) => {
        if (r.ok) FC.T.say(c.id, r.reply.length > 60 ? r.reply.slice(0, 58) + '…' : r.reply, 4, false, true);
        else chatErr = AIWHY[r.why] || AIWHY.fail;
        if (panel && panel.kind === 'chat' && chatWho === c.id) renderChat($('panelBody'));
      });
    };
    body.querySelectorAll('[data-ask]').forEach((b) => { b.onclick = () => { FC.A.click(); send(ASK[+b.dataset.ask]); }; });
    $('chType').onclick = () => {
      FC.A.click();
      let v = null;
      try { v = window.prompt('พิมพ์คุยกับ' + c.name + ' (ไม่เกิน 160 ตัวอักษร)', ''); } catch (e) { v = null; }
      if (v && v.trim()) send(v.trim().slice(0, 160));
    };
  }

  // ---------------- วางของที่ซื้อ ----------------
  UI.startPlacing = function (id) {
    UI.moving = null;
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
    const what = k === 'erase' ? 'ลบโซน' : k === 'unroad' ? 'รื้อถนน' : 'วาด' + D.zones[k].name;
    $('placeText').textContent = UI.zonePan ? 'ลากเพื่อเลื่อนจอ · กด "' + what + '" เพื่อ' + (k === 'unroad' ? 'รื้อ' : 'วาด') + 'ต่อ'
      : k === 'unroad' ? 'ลากบนถนนเพื่อรื้อ (ลากเป็นสี่เหลี่ยม) · รื้อได้ทันที ไม่ได้เงินคืน' : 'ลากบนพื้นเพื่อ' + what + ' (ลากเป็นสี่เหลี่ยม) · สองนิ้วเลื่อนจอ';
    $('placePan').textContent = UI.zonePan ? what : 'เลื่อนจอ';
  }
  UI.startZoning = function (kind) {
    UI.stopPlacing();
    UI.moving = null;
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
    if (k === 'unroad') { unroad(cells); return; }
    const n = G.paintZone(k, cells);
    if (n) {
      FC.A.plant();
      const lost = k === 'erase' ? 0 : cells.filter(([x, y]) => G.zoneAt(x, y) === k && G.buildable(x, y) && !G.zoneServed(x, y, k)).length;
      if (lost) UI.toast(`วาด${D.zones[k].name}แล้ว ${n} ช่อง แต่ถนนยังไปไม่ถึง ${lost} ช่อง สร้างถนนต่อจากในเมืองไปให้ถึงก่อน ${k === 'ind' ? 'นักลงทุน' : 'ชาวเมือง'}ถึงจะมาสร้าง`, 'warn', 3800);
      else if (k === 'live') { UI.toast(`วาด${D.zones[k].name}แล้ว ${n} ช่อง คนว่างงานจะมาทำคอกเลี้ยงสัตว์เอง`); queueIntro('live'); }
      else if (k === 'com') { UI.toast(`วาด${D.zones[k].name}แล้ว ${n} ช่อง ครอบครัวใหม่จะมาสร้างตึกแถวเปิดร้าน`); queueIntro('com'); }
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
      : kind === 'com' ? 'ตึกแถวต้องติดถนน สร้างถนนจากในเมืองมาติดช่องนี้ก่อน ถึงจะมีคนมาเปิดร้าน'
      : kind === 'live' ? 'ถนนยังไปไม่ถึง สร้างถนนมาติดโซนนี้ หรือรอให้คอกข้าง ๆ ขยายมาถึง'
      : 'ถนนยังไปไม่ถึง สร้างถนนมาติดโซนนี้ หรือรอให้ที่นาข้าง ๆ ขยายมาถึง';
    else if (kind === 'res') status = `ถนนถึงแล้ว ครอบครัวใหม่จะมาสร้างบ้านที่นี่ เมื่อความสุขถึง ${D.town.growAt}`;
    else if (kind === 'ind') status = `ถนนถึงแล้ว นักลงทุนจะมาสร้างโรงสี (ใช้ที่ 2×2) เมื่อมีคนว่างงาน ${D.mill.minJobless} คนขึ้นไป` + (G.clothOn() ? ' · หรือโรงทอผ้าเมื่อเมืองต้องการเสื้อผ้า' : '');
    else if (kind === 'live') {
      const want = FC.E.wantsRancher(G.S, D, G.pop());
      status = want ? `ถนนถึงแล้ว คนว่างงานจะมาทำ${D.animals[want].pen}ที่นี่ (เลี้ยง${D.animals[want].name} เอา${D.crops[D.animals[want].good].name}ไปขาย)`
        : FC.E.pens(G.S).some((p) => p.owner) ? 'ถนนถึงแล้ว ตอนนี้ของจากสัตว์ในตลาดพอแล้ว ถ้าขาดตลาดจะมีคนมาเลี้ยงเพิ่ม'
        : 'ถนนถึงแล้ว แต่เมืองยังเล็ก คอกเดียวผลิตเยอะเกินกว่าที่ชาวเมืองกิน เมืองโตอีกนิดจะมีคนมาเลี้ยง';
    } else if (kind === 'com') status = `ถนนถึงแล้ว ครอบครัวใหม่จะมาสร้างตึกแถว เปิดร้านชั้นล่าง (เมื่อความสุขถึง ${D.town.growAt})`;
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
  // ปุ่ม "ย้าย" ท้ายหน้าต่างของอาคารที่แตะแล้วเปิดหน้าต่าง (ไม่มีป๊อปอัปให้ใส่ปุ่ม) ชนิดหน้าต่าง → ชนิดอาคาร
  const MOVE_PANEL = { hall: 'hall', market: 'market', barn: 'barn', orders: 'board' };
  function addMoveRow(kind, body) {
    const o = G.S.objects.find((q) => q.type === MOVE_PANEL[kind]);
    if (!o || !G.movable(o)) return;
    const row = document.createElement('div');
    row.className = 'moverow';
    row.innerHTML = `<button class="btn ghost sm" data-mv="1">ย้าย${nameOf(o)}</button><small>ย้ายฟรี แต่รื้อไม่ได้ · กดค้างที่อาคารก็ย้ายได้เหมือนกัน</small>`;
    row.querySelector('[data-mv]').onclick = () => {
      FC.A.click();
      UI.closePanel();
      UI.startMoving(o);
    };
    body.appendChild(row);
  }
  function openPanel(kind, title, render, live) {
    if (MOVE_PANEL[kind]) { const draw = render; render = (b) => { draw(b); addMoveRow(kind, b); }; }
    panel = { kind, render, live };
    const tst = $('toast');
    if (tst.classList.contains('show')) tst.classList.add('top'); // ข้อความที่ค้างอยู่ ย้ายขึ้นบน จะได้ไม่บังปุ่มในหน้าต่าง
    $('panelTitle').textContent = title;
    $('overlay').className = 'k-' + kind;
    $('panelBody').onscroll = null; // (0.17.4) แถบหมวดของร้านค้าตั้งไว้ ห้ามติดไปหน้าต่างอื่น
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
          `<div class="sellrow"><button class="btn yellow sm" data-sell="${id}" data-q="1">ขาย <img class="mini" src="${icon('coin')}" alt="">${G.sellQuote(id, 1)}</button>` +
          (n >= 5 ? `<button class="btn yellow sm" data-sell="${id}" data-q="5">×5</button>` : '') + '</div></div>';
      });
      h += '</div>';
    }
    const up = G.barnUpgradePrice();
    h += `<div class="card row"><img class="big" src="${icon('barn')}" alt=""><div class="grow1"><b>ขยายโกดัง</b><small>เพิ่มที่เก็บอีก ${D.barn.step} ช่อง</small></div>` +
      `<button class="btn green" id="upBarn" ${S.coins < up ? 'disabled' : ''}><img class="mini" src="${icon('coin')}" alt="">${fmt(up)}</button></div>`;
    h += '<p class="hint">พ่อค้ารับซื้อตามราคาตลาดวันนี้ ของล้นตลาดราคาตก · ขายชนิดเดียวกันมาก ๆ ราคาจะลดลงเรื่อย ๆ (วันใหม่กลับมาเต็ม) · ส่งของตามคำสั่งซื้อที่กระดานได้เงินมากกว่า</p>';
    body.innerHTML = h;
    body.querySelectorAll('[data-sell]').forEach((b) => {
      b.onclick = () => {
        const r = rectOf(b);
        const gain = G.sell(b.dataset.sell, +b.dataset.q);
        if (gain) {
          FC.A.coin();
          FC.M.fly('coin', r.left + r.width / 2, r.top, 'coins', 0);
          FC.M.floatText(r.left + r.width / 2, r.top - 6, '+' + gain, '#ffd84a');
          renderBarn(body); // ราคาชิ้นต่อไปลดลง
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
    h += `</div><p class="hint">ส่งแล้วหรือทิ้งไป จะมีคนมาสั่งใหม่ในราว ${Math.round(D.orders.refillMin / 60)}–${Math.round(D.orders.refillMax / 60)} นาที</p>`;
    body.innerHTML = h;
    updateCountdowns();
    body.querySelectorAll('[data-fill]').forEach((b) => {
      b.onclick = () => {
        const r = rectOf(b);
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
    // (0.17.4) แถบหมวดด้านบน แตะแล้วเลื่อนไปหมวดนั้นทันที ไม่ต้องเลื่อนหาไกล
    const cats = ['ฟาร์ม', 'เมือง', 'ท่าเรือ', 'บริการรัฐ', 'โครงการใหญ่', 'รับมือภัย', 'ชุมชน', 'ตกแต่ง'].filter((c) => D.shop.some((it) => it.cat === c)); // (0.25) +ท่าเรือ
    let h = '<div class="jump">' + ['ผังเมือง'].concat(cats, ['เร็ว ๆ นี้']).map((c, i) => `<button class="${i ? '' : 'on'}" data-jump="${i}">${c}</button>`).join('') + '</div>';
    h += '<div class="sub" data-sec="0">ผังเมือง <small class="soft">วาดโซน แล้วชาวเมืองมาสร้างเอง (ไม่เสียเงิน)</small></div><div class="list">';
    // (0.26) บอกตั้งแต่ก่อนถึงเลเวลว่าคอนโด/อาคารสำนักงาน นักลงทุนสร้างให้เอง (ผู้เล่นซื้อเองไม่ได้)
    const zoneHint = (k) => k === 'res'
      ? (S.level >= D.condo.level ? ' · ถ้าที่อยู่ไม่พอ นักลงทุนจะมาสร้างคอนโดให้เอง (เว้นที่ว่าง 2×2 ติดถนนลาดยางไว้ · ผู้เล่นสร้างเองไม่ได้)' : ` · เลเวล ${D.condo.level} นักลงทุนจะมาสร้างคอนโดให้เองเมื่อที่อยู่ไม่พอ (ผู้เล่นสร้างเองไม่ได้)`)
      : k === 'com'
        ? (S.level >= D.office.level ? ` · ถ้ามีคนว่างงาน นักลงทุนจะมาสร้างอาคารสำนักงานให้เอง จ้าง ${D.jobs.office.slots} คน (เว้นที่ว่าง 2×2 ติดถนนไว้)` : ` · เลเวล ${D.office.level} นักลงทุนจะมาสร้างอาคารสำนักงานให้เอง (ผู้เล่นสร้างเองไม่ได้)`)
        : '';
    ['res', 'farm', 'live', 'com', 'ind'].map((k) => [k, D.zones[k].name, D.zones[k].desc + zoneHint(k)])
      .concat([['erase', 'ลบโซน', 'ยกเลิกโซนในช่องที่ยังไม่มีใครสร้าง']]).forEach(([k, name, desc]) => {
      const locked = !G.zoneUnlocked(k);
      h += `<div class="card row ${locked ? 'locked' : ''}"><img class="big" src="${icon('zone_' + k)}" alt=""><div class="grow1"><b>${name}</b><small>${desc}</small></div>` +
        (locked ? `<span class="lvtag">Lv.${D.zones[k].level}</span>` : `<button class="btn ${k === 'erase' ? 'ghost' : 'green'}" data-zone="${k}">${k === 'erase' ? 'ลบ' : 'วาด'}</button>`) + '</div>';
    });
    h += '</div>';
    cats.forEach((cat, ci) => {
      h += `<div class="sub" data-sec="${ci + 1}">${cat}</div><div class="list">`;
      D.shop.filter((it) => it.cat === cat).forEach((it) => {
        const locked = S.level < it.level;
        const price = G.shopPrice(it.id);
        const done = G.soldOut(it.id);
        const have = it.max > 1 ? S.objects.filter((o) => o.type === it.id).length : 0; // (0.23) ของที่มีได้หลายชิ้นแต่มีเพดาน เช่น แปลงปลูก 12
        h += `<div class="card row ${locked ? 'locked' : ''}"><img class="big" src="${icon(it.id)}" alt=""><div class="grow1"><b>${it.name}</b><small>${it.desc}${it.max > 1 ? ` · มีแล้ว ${Math.min(have, 999)}/${it.max} ${it.unit || 'แห่ง'}` : ''}</small></div>` +
          (locked
            ? `<span class="lvtag">Lv.${it.level}</span>`
            : done ? `<span class="lvtag ok">${it.max > 1 ? 'ครบ ' + it.max + ' ' + (it.unit || 'แห่ง') : 'มีแล้ว'}</span>`
            : `<button class="btn green" data-buy="${it.id}" ${S.coins < price ? 'disabled' : ''}><img class="mini" src="${icon('coin')}" alt="">${fmt(price)}</button>`) +
          '</div>';
        if (it.id === 'road') h += `<div class="card row"><img class="big" src="${icon('unroad')}" alt=""><div class="grow1"><b>รื้อถนน</b><small>ลากบนถนนที่ไม่ใช้แล้ว รื้อได้ทันที (ไม่ได้เงินคืน)</small></div><button class="btn ghost" data-zone="unroad">รื้อ</button></div>`;
      });
      h += '</div>';
    });
    h += '<p class="hint">ย้ายหรือรื้อของรัฐ: กดค้างที่ของชิ้นนั้น หรือแตะแล้วกด "ย้าย" · บ้าน ที่นา โรงงานของประชาชน ต้องเวนคืน</p>';
    h += `<div class="sub" data-sec="${cats.length + 1}">เร็ว ๆ นี้</div><div class="list">`;
    D.comingSoon.forEach((c) => {
      h += `<div class="card row locked"><img class="big" src="${icon('lock')}" alt=""><div class="grow1"><b>${c.name}</b><small>มาในอัปเดตถัดไป</small></div><span class="lvtag">Lv.${c.level}</span></div>`;
    });
    // (0.27) ของใหม่ที่ไม่ได้ซื้อในร้าน (พืช เรือใหญ่ ออฟฟิศสูง) บอกล่วงหน้าว่าได้ที่เลเวลไหน
    const soon = UI.bigRoad().filter((r) => r[4] && r[0] > S.level);
    soon.forEach(([lv, ic, t, d]) => {
      h += `<div class="card row locked"><img class="big" src="${icon(ic)}" alt=""><div class="grow1"><b>${t}</b><small>${d}</small></div><span class="lvtag">Lv.${lv}</span></div>`;
    });
    if (!soon.length && !D.comingSoon.length) h += `<p class="hint">ปลดล็อกครบทุกอย่างถึงเลเวล ${D.MAX_LEVEL} แล้ว</p>`;
    h += '</div>';
    body.innerHTML = h;
    body.querySelectorAll('[data-buy]').forEach((b) => {
      b.onclick = () => { FC.A.click(); UI.closePanel(); UI.startPlacing(b.dataset.buy); };
    });
    body.querySelectorAll('[data-zone]').forEach((b) => {
      b.onclick = () => { FC.A.click(); UI.closePanel(); UI.startZoning(b.dataset.zone); };
    });
    // แถบหมวด: แตะแล้วเลื่อนไปหัวข้อนั้น · เลื่อนเองแล้วแถบบอกว่าอยู่หมวดไหน
    const secs = [...body.querySelectorAll('.sub[data-sec]')];
    const tabs = [...body.querySelectorAll('[data-jump]')];
    const bar = body.querySelector('.jump');
    const mark = (i) => tabs.forEach((t, k) => t.classList.toggle('on', k === i));
    tabs.forEach((t) => {
      t.onclick = () => {
        FC.A.click();
        const sec = secs[+t.dataset.jump];
        if (sec) body.scrollTop = Math.max(0, sec.offsetTop - bar.offsetHeight - 4);
        mark(+t.dataset.jump);
      };
    });
    body.onscroll = () => {
      const y = body.scrollTop + bar.offsetHeight + 12;
      let cur = 0;
      secs.forEach((sec, i) => { if (sec.offsetTop <= y) cur = i; });
      if (body.scrollTop > 0 && body.scrollTop + body.clientHeight >= body.scrollHeight - 4) cur = secs.length - 1;
      mark(cur);
    };
    body.onscroll(); // วาดใหม่ระหว่างเปิดอยู่ (หน้าต่างสด) ให้แถบบอกหมวดเดิม
    // จอเตี้ย (มือถือแนวนอน) คำอธิบายย่อเหลือ 2 บรรทัด แตะการ์ดเพื่ออ่านเต็ม
    body.querySelectorAll('.list > .card').forEach((c) => {
      c.addEventListener('click', (e) => { if (!e.target.closest('button')) c.classList.toggle('open'); });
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
    farm: ['รายได้เกษตรกร', 'ชาวนาและคนเลี้ยงสัตว์ขายของแล้วได้กำไรไหม', 'สร้างกระดานราคากลาง/สหกรณ์ หรือเปิดรับซื้อผลผลิตส่วนเกินที่ตลาด · ของจากสัตว์ล้นตลาด คนเลี้ยงจะขาดทุนแล้วเลิกไปเอง'],
    jobs: ['งาน', 'คนวัยทำงานมีงานทำไหม', 'สร้างงานเพิ่ม: วาดโซนเกษตรให้คนมาทำนา สร้างสหกรณ์ หรือวาดโซนอุตสาหกรรมให้นักลงทุนมาสร้างโรงสี'],
    housing: ['ที่อยู่อาศัย', 'ลูกที่โตแล้วมีบ้านของตัวเองไหม · ช่วงนี้มีการเวนคืนไหม', 'วาดโซนที่อยู่อาศัย (สีเหลือง) ติดถนนเพิ่ม ลูกที่โตแล้วจะแยกไปสร้างบ้านเอง หรือซ่อมบ้านร้างก่อน · เวนคืนให้น้อยลง และจ่ายตามที่เจ้าของขอ ชาวเมืองจะไม่ค่อยว่า'],
    leisure: ['ที่พักผ่อน', 'บ้านอยู่ใกล้สวน สนามเด็กเล่น วัด หรือสนามฟุตบอลไหม', 'สร้างสนามเด็กเล่น (เลเวล 3) สวนสาธารณะและวัด (เลเวล 5) สนามฟุตบอล (เลเวล 6) ใกล้บ้าน'],
    edu: ['การศึกษา', 'เด็ก ๆ ได้ไปโรงเรียนไหม', 'สร้างโรงเรียนให้บ้านที่มีเด็กอยู่ในวงสีเขียว เด็กที่ได้เรียนโตขึ้นจะจ่ายภาษีมากขึ้น'],
    clothing: ['เครื่องนุ่งห่ม', 'ชาวเมืองมีเสื้อผ้าใหม่ใส่ไหม', 'ต้องมีโรงทอผ้า: วาดโซนอุตสาหกรรม (สีม่วง) ติดถนน นักลงทุนจะมาสร้างเอง · ฝ้ายไม่พอ ปลูกฝ้ายแล้วเอาไปวางที่ตลาด หรือวาดโซนเกษตรเพิ่มให้ชาวนาปลูก'],
    power: ['ไฟฟ้า', 'บ้านมีไฟฟ้าใช้ไหม (ไฟไปตามถนน ไฟพอแค่ตามกำลังผลิต)', 'สร้างโรงไฟฟ้าเพิ่ม: กังหันลมริมทะเล โซลาร์ฟาร์ม โรงไฟฟ้าก๊าซ (ไฟเยอะแต่มีควัน) หรือพลังน้ำใกล้บึง (เลเวล 7) · ไฟไม่พอ บ้านที่อยู่ใกล้โรงไฟฟ้าได้ก่อน'],
    health: ['สุขภาพ', 'ชาวเมืองป่วยกันมากไหม', 'สร้าง รพ.สต. ติดถนนใกล้บ้าน เปิด อสม. ด้านล่าง ให้อาหารและน้ำพอ และอย่าให้บ้านอยู่ใกล้โรงสี'],
  };
  UI.factName = (k) => (FACT[k] ? FACT[k][0] : k); // (0.22) ให้ ai.js ใช้ชื่อไทยของเรื่องความพอใจ
  // หมวดความพอใจในศาลาว่าการ (หัวข้อที่ยังไม่ปลดล็อกจะยังไม่โชว์)
  const FGROUPS = [
    ['ปัจจัย 4', 'ของจำเป็นที่ทุกคนต้องมี', ['food', 'clothing', 'housing', 'health']],
    ['บริการรัฐ', 'สิ่งที่เมืองต้องจัดให้', ['water', 'power', 'safety', 'clean']],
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
  // (0.16) ไฟฟ้า: กำลังผลิต ใช้ไป บ้านมีไฟ โรงงานมีไฟ
  function powerLine() {
    const st = G.powerStats();
    if (!st.plants) return `<small class="flive">ยังไม่มีโรงไฟฟ้า บ้าน ${st.homes} หลังไม่มีไฟใช้ · ร้านค้า > บริการรัฐ</small>`;
    return `<small class="flive">ผลิตไฟ ${st.made} หน่วย ใช้ ${st.need} หน่วย${st.made < st.need ? ' (ไม่พอ!)' : ''} · บ้านมีไฟ ${st.litHomes}/${st.homes} หลัง${st.factories ? ` · โรงงานมีไฟ ${st.litFactories}/${st.factories} แห่ง` : ''}${st.offices ? ` · ออฟฟิศมีไฟ ${st.litOffices}/${st.offices} แห่ง` : ''}${st.lamps ? ` · ไฟถนนสว่าง ${st.litLamps}/${st.lamps} ต้น (ใช้ ${st.lampUnits} หน่วย)` : ''}</small>`;
  }
  UI.powerLine = powerLine;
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
    if (js.ranchers) chips.push(`คนเลี้ยงสัตว์ ${js.ranchers}`);
    return `<small class="flive">มีงานทำ ${js.workers} คน · ว่างงาน ${js.jobless} คน<br>${chips.join(' · ')}</small>`;
  }
  // (0.19) การ์ด GDP: เมื่อวาน + โตกี่ % + XP เช้านี้ · กราฟ 7 วัน · แยกภาค · วันนี้ถึงตอนนี้
  function gdpCard() {
    const gi = G.gdpInfo(), L = gi.last, H = gi.hist.slice(-7);
    const parts = (o) => [['เกษตร', o.farm], [G.fisheries().length ? 'ปศุสัตว์และประมง' : 'ปศุสัตว์', o.live], ['อุตสาหกรรม', o.ind], ['บริการ', o.svc]].filter(([, v]) => v > 0).map(([n, v]) => `<span>${n} ${fmt(Math.round(v))}</span>`).join('');
    let h = '<div class="card gdp">';
    if (!L) {
      h += `<div class="ghead"><b>GDP ของเมือง</b><span class="gval">${fmt(gi.nowV)}</span><small>วันนี้ถึงตอนนี้ · สรุปตอนจบวัน แล้วพรุ่งนี้เช้าได้ XP ตาม GDP</small></div>`;
    } else {
      const max = Math.max(1, ...H.map((r) => r.v));
      h += `<div class="ghead"><b>GDP เมื่อวาน</b><span class="gval">${fmt(L.v)}</span><span class="gg ${L.g >= 0 ? 'up' : 'down'}">${L.g >= 0 ? '▲' : '▼'} ${gdpPct(L.g)}</span><small>เช้านี้ได้ +${L.xp} XP</small></div>` +
        '<div class="gbars">' + H.map((r) => `<div class="${r.g >= 0 ? 'up' : 'down'}" style="height:${Math.max(6, Math.round((r.v / max) * 100))}%" title="วันที่ ${r.d}: ${fmt(r.v)}"><small>${r.d}</small></div>`).join('') + '</div>' +
        `<div class="gparts">${parts(L)}</div>`;
    }
    h += `<small class="flive">วันนี้ถึงตอนนี้ ${fmt(gi.nowV)} · ชาวนาและคอกสัตว์ส่งผลผลิตตอนจบวัน · เทียบค่าเฉลี่ย 3 วันก่อน โตได้ XP มาก หดตัวได้น้อยลง</small>` +
      `<div class="grank"><span>GDP เฉลี่ย 7 วัน ${fmt(G.gdp7())}</span><button class="btn yellow sm" data-rank="1"><img class="mini" src="${icon('trophy')}" alt="">ดูอันดับ GDP</button></div></div>`;
    return h;
  }
  // ---------------- (0.20) อันดับ GDP: แข่งกับผู้เล่นคนอื่นบนเซิร์ฟเวอร์ (GDP เฉลี่ย 7 วัน) ----------------
  const escH = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let rankRes = null, rankLoading = false;
  UI.openRank = function () {
    FC.A.click();
    rankRes = null;
    openPanel('rank', 'อันดับ GDP', renderRank, false);
    loadRank();
  };
  function loadRank() {
    if (rankLoading || !FC.C || !FC.C.ranking) return;
    rankLoading = true;
    FC.C.ranking(20).then((r) => { rankRes = r; }).catch(() => { rankRes = { ok: false, offline: true }; }).finally(() => {
      rankLoading = false;
      if (panel && panel.kind === 'rank') renderRank($('panelBody'));
    });
  }
  function renderRank(body) {
    const S = G.S, C = FC.C, signed = !!(C && C.signedIn && C.signedIn()), my = G.gdp7();
    const rows = rankRes && rankRes.ok ? rankRes.rows : null;
    const me = rows ? rows.find((r) => r.me) : null;
    const total = rows && rows.length ? Number(rows[0].total) : 0;
    const where = !signed ? 'ยังไม่ได้ลงอันดับ ต้องเข้าสู่ระบบด้วย Google ก่อน'
      : me ? `อันดับที่ ${me.rank} จาก ${fmt(total)} เมือง`
      : !my ? 'จะขึ้นอันดับหลังจบวันแรก (มี GDP แล้ว) และเกมเซฟขึ้นคลาวด์'
      : rows ? 'กำลังรอเกมเซฟขึ้นคลาวด์ (ทุก 1 นาทีที่เล่น)' : '';
    let h = '<p class="hint boxed">แข่งกันว่าเมืองไหน <b>GDP เฉลี่ย 7 วัน</b> สูงสุด · นับเฉพาะเมืองที่เข้าสู่ระบบด้วย Google และเล่นภายใน 30 วัน</p>';
    const fans = me && me.code ? `<small class="rkfans"><img class="mini" src="${icon('heart')}" alt="">ถูกใจ ${fmt(me.likes)} · มีคนแวะมาดู ${fmt(me.visits)} ครั้ง</small>` : ''; // (0.24)
    h += `<div class="card row rkmy"><img class="big" src="${icon('trophy')}" alt=""><div class="grow1"><b>${S.townName ? escH(S.townName) : 'เมืองของท่าน (ยังไม่ได้ตั้งชื่อ)'}</b>` +
      `<small>GDP เฉลี่ย 7 วัน ${fmt(my)}${where ? ' · ' + where : ''}</small>${fans}</div><button class="btn yellow sm" id="rkName">${S.townName ? 'เปลี่ยนชื่อ' : 'ตั้งชื่อเมือง'}</button></div>`;
    if (!signed) h += `<div class="card row"><img class="big" src="${icon('cloud')}" alt=""><div class="grow1"><b>เข้าสู่ระบบเพื่อลงอันดับ</b><small>เมืองจะเซฟขึ้นคลาวด์ด้วย เล่นต่อได้ทุกเครื่อง</small></div><button class="btn green sm" id="rkLogin">เข้าสู่ระบบด้วย Google</button></div>`;
    h += '<div class="sub">20 อันดับแรก</div>';
    if (!rankRes) h += '<p class="empty">กำลังโหลดอันดับ...</p>';
    else if (!rankRes.ok) {
      h += `<p class="empty">${rankRes.setup ? 'ระบบอันดับยังไม่เปิดบนเซิร์ฟเวอร์ ลองใหม่ภายหลัง' : 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'}</p>` +
        '<div class="center"><button class="btn ghost sm" id="rkRetry">ลองใหม่</button></div>';
    } else if (!rows.length) h += '<p class="empty">ยังไม่มีเมืองในอันดับ เป็นเมืองแรกเลย!</p>';
    else {
      // (0.24) แถวของคนอื่นมีปุ่ม "ไปดู" (แวะดูเมือง) · มีหัวใจบอกจำนวนถูกใจ
      const row = (r) => `<div class="rkrow${r.me ? ' me' : ''}"><span class="rkn${Number(r.rank) <= 3 ? ' t' + r.rank : ''}">${r.rank}</span>` +
        `<div class="grow1"><b>${escH(r.name)}${r.me ? ' <small class="soft">(ท่าน)</small>' : ''}</b><small>เลเวล ${r.level} · ชาวเมือง ${fmt(r.pop || 0)} คน${Number(r.likes) ? ` · <span class="rkheart"><img class="mini" src="${icon('heart')}" alt="ถูกใจ">${fmt(r.likes)}</span>` : ''}</small></div>` +
        `<span class="rkg">${fmt(Number(r.gdp7))}</span>${r.code && !r.me ? `<button class="btn yellow sm rkgo" data-visit="${escH(r.code)}">ไปดู</button>` : ''}</div>`;
      const top = rows.filter((r) => Number(r.rank) <= 20), extra = rows.filter((r) => Number(r.rank) > 20);
      h += '<div class="rklist">' + top.map(row).join('') + (extra.length ? '<div class="rkgap">⋯</div>' + extra.map(row).join('') : '') + '</div>';
      h += '<p class="hint">ตัวเลขคือ GDP เฉลี่ย 7 วันล่าสุดตอนที่เกมเซฟขึ้นคลาวด์ครั้งล่าสุด · เพิ่ม GDP ได้ด้วยการปลูก ส่งของ ให้ชาวเมืองมีงานทำ และให้เมืองโต' +
        (rows.some((r) => r.code && !r.me) ? ' · แตะ <b>ไปดู</b> เพื่อแวะชมเมืองของคนอื่น (ดูได้อย่างเดียว) และกดถูกใจได้วันละครั้ง' : '') + '</p>';
    }
    body.innerHTML = h;
    $('rkName').onclick = () => {
      FC.A.click();
      let v = null;
      try { v = window.prompt('ตั้งชื่อเมืองของท่าน (ไม่เกิน 20 ตัวอักษร · ทุกคนในอันดับจะเห็นชื่อนี้)', S.townName || ''); } catch (e) { v = null; }
      if (v === null) return;
      const nm = G.setTownName(v);
      UI.toast(nm ? `ตั้งชื่อเมืองเป็น "${nm}" แล้ว` + (signed ? ' · อันดับจะเปลี่ยนชื่อหลังเซฟขึ้นคลาวด์' : '') : 'ลบชื่อเมืองแล้ว');
      renderRank(body);
      if (signed && C.syncNow) C.syncNow().then(() => { rankRes = null; loadRank(); }).catch(() => {});
    };
    if ($('rkLogin')) $('rkLogin').onclick = () => { FC.A.click(); C.signIn(); };
    if ($('rkRetry')) $('rkRetry').onclick = () => { FC.A.click(); rankRes = null; renderRank(body); loadRank(); };
    body.querySelectorAll('[data-visit]').forEach((b) => {
      b.onclick = () => { FC.A.click(); const r = rows.find((x) => x.code === b.dataset.visit); if (r && FC.V) FC.V.go(r); };
    });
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
    h += gdpCard();
    const condos = G.condos(true);
    h += `<p class="flowline">โซนบ้าน ${zst.res} ช่อง (ว่างพร้อมสร้าง ${zst.resFree}${zst.resNoRoad ? ' · ถนนยังไม่ถึง ' + zst.resNoRoad : ''}) · โซนเกษตร ${zst.farm} ช่อง` +
      `${zst.live ? ' · โซนปศุสัตว์ ' + zst.live + ' ช่อง (' + zst.pens + ' คอก)' : ''}${zst.com ? ' · โซนพาณิชย์ ' + zst.com + ' ช่อง (ตึกแถว ' + zst.shops + ' หลัง' + (zst.comFree ? ' · ว่าง ' + zst.comFree : '') + ')' : ''}` +
      `${zst.ind ? ' · โซนอุตสาหกรรม ' + zst.ind + ' ช่อง' : ''}${condos.length ? ' · คอนโด ' + condos.length + ' หลัง (ห้องว่าง ' + condos.reduce((a, o) => a + (o.b ? 0 : G.condoFree(o)), 0) + ' คน)' : ''}</p>`;
    if (!zst.resFree && !zst.comFree && !condos.some((o) => !o.b && G.condoFree(o) >= 2)) h += `<p class="hint warnline">${zst.resNoRoad ? 'โซนที่อยู่อาศัยที่ถนนไปถึงเต็มแล้ว สร้างถนนไปถึงโซนที่วาดไว้ หรือวาดโซนสีเหลืองติดถนนเพิ่ม' : 'โซนที่อยู่อาศัยเต็มแล้ว ครอบครัวใหม่จะย้ายมาไม่ได้ วาดโซนสีเหลืองติดถนนเพิ่มที่ร้านค้า > ผังเมือง'}</p>`;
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
      if (k === 'power') live = powerLine();
      if (k === 'edu') { const kids = G.residents().filter((c) => c.kid); live = `<small class="flive">เด็ก ${kids.length} คน ได้ไปโรงเรียน ${kids.filter(G.inSchool).length} คน${G.services('college').length ? ' · มีวิทยาลัย ทุกคนมีความรู้' : ''}</small>`; }
      if (k === 'beauty') {
        const sm = G.smokyHouses().length;
        if (sm) live = `<small class="flive">บ้าน ${sm} หลังอยู่ใกล้โรงสี โดนควัน ความสวยลดลง</small>`;
      }
      h += `<div class="fac"><div class="fhead"><b>${FACT[k][0]}</b><small>${FACT[k][1]}</small><span class="fval ${cls}">${v}</span></div>` +
        `<div class="fbar"><div class="${cls}" style="width:${v}%"></div></div>` + live + (v < 60 ? `<small class="ftip">${FACT[k][2]}</small>` : '') + '</div>';
     });
     // (0.34) สวัสดิการรัฐ: โบนัสความสุขของแต่ละนโยบาย
     if (gname === 'บริการรัฐ' && G.welfareOn()) {
       [['power', 'ไฟฟ้าฟรี', 'รัฐจ่ายค่าไฟ · ค่าครองชีพดีขึ้น'], ['water', 'น้ำประปาฟรี', 'รัฐจ่ายค่าน้ำ · ค่าครองชีพดีขึ้น'], ['med', 'รักษาฟรี', 'รัฐจ่ายค่ารักษา · หายเร็วขึ้น']].forEach(([k, name, sub]) => {
         const on = G.welfare(k), b = on && f.welfare ? f.welfare.by[k] || 0 : 0, sh = Math.round(G.welfareShare(k) * 100);
         const who = k === 'med' ? `ชาวเมืองที่มีหมอดูแล ${sh}%` : k === 'water' ? `บ้านที่ใช้น้ำประปา ${sh}%` : `บ้านที่มีไฟ ${sh}%`;
         h += `<div class="fac"><div class="fhead"><b>${name}</b><small>สวัสดิการ: ${sub}</small><span class="fval ${b ? 'good' : 'mid'}">+${b}</span></div>` +
           `<div class="fbar"><div class="good" style="width:${on ? sh : 0}%"></div></div><small class="flive">${on ? `เปิดอยู่ · ${who} · ราววันละ ${fmt(Math.round(G.welfareCost(k)))} เหรียญ` : `ปิดอยู่ · เปิดได้ที่ "สวัสดิการรัฐ" ด้านล่าง (ความสุขสูงสุด +${D.welfare[k].happy} · ${who})`}</small></div>`;
       });
     }
     // (0.15) ร้านในตึกแถวใกล้บ้าน: โบนัสความสุข (ไม่มีร้านก็ไม่ลด)
     if (gname === 'ชีวิตดี' && S.level >= D.shops.level) {
       const sv = f.shops || 0, on = G.shopsOn();
       h += `<div class="fac"><div class="fhead"><b>ร้านค้าใกล้บ้าน</b><small>โบนัส: บ้านที่มีร้านในตึกแถวอยู่ใกล้ ๆ</small><span class="fval ${on ? 'good' : 'mid'}">+${f.shopsBonus || 0}</span></div>` +
         `<div class="fbar"><div class="good" style="width:${sv}%"></div></div><small class="flive">${on ? `บ้านใกล้ร้าน ${sv}% · ร้าน ${G.shopHouses().filter(G.shopOpen).length} ร้าน · ทุกบ้านมีร้านใกล้ได้ +${D.shops.bonus}` : 'ยังไม่มีร้าน วาดโซนพาณิชย์ (สีแดง) ติดถนน ครอบครัวใหม่จะมาสร้างตึกแถวเปิดร้าน'}</small></div>`;
     }
     // (0.33) ถนนลาดยางหน้าบ้าน
     if (gname === 'ชีวิตดี' && G.services('highway').length) {
       const sv = f.paved || 0;
       h += `<div class="fac"><div class="fhead"><b>ถนนลาดยางหน้าบ้าน</b><small>โบนัส: บ้านที่ติดถนนลาดยาง</small><span class="fval ${sv ? 'good' : 'mid'}">+${f.pavedBonus || 0}</span></div>` +
         `<div class="fbar"><div class="good" style="width:${sv}%"></div></div><small class="flive">บ้านติดถนนลาดยาง ${sv}% · ฝุ่นน้อยลง ป่วยน้อยลง · ค่าซ่อมวันละ ${fmt(G.pavedCount() * D.road.upkeep)}</small></div>`;
     }
     // (0.36) รถไฟฟ้า: บ้านใกล้สถานี
     if (gname === 'ชีวิตดี' && G.trainOn()) {
       const sv = f.train || 0;
       h += `<div class="fac"><div class="fhead"><b>ใกล้สถานีรถไฟฟ้า</b><small>โบนัส: บ้านในวงของสถานีรถไฟฟ้า</small><span class="fval ${sv ? 'good' : 'mid'}">+${f.trainBonus || 0}</span></div>` +
         `<div class="fbar"><div class="good" style="width:${sv}%"></div></div><small class="flive">บ้านใกล้สถานี ${sv}% · เดินทางสะดวก GDP +${Math.round((G.trainMult() - 1) * 100)}%</small></div>`;
     }
     // (0.35) ไฟถนนสว่างตอนกลางคืน
     if (gname === 'ชีวิตดี' && G.services('electric').length) {
       const sv = f.light || 0, ls = G.lampStat();
       h += `<div class="fac"><div class="fhead"><b>ไฟถนนสว่าง</b><small>โบนัส: ถนนหน้าบ้านมีไฟกิ่งที่สว่าง</small><span class="fval ${sv ? 'good' : 'mid'}">+${f.lightBonus || 0}</span></div>` +
         `<div class="fbar"><div class="good" style="width:${sv}%"></div></div><small class="flive">บ้านที่ถนนสว่าง ${sv}% · ไฟถนน ${ls.lit}/${ls.n} ต้น · ขโมยน้อยลง เที่ยวดึกขึ้น เมืองสวยขึ้น</small></div>`;
     }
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
    // (0.36) โครงการใหญ่ของเมือง: จ่ายเป็นงวด
    h += megaSection();
    // (0.34) สวัสดิการรัฐ: รัฐจ่ายแทนชาวเมือง เปิด/ปิดทีละเรื่อง
    {
      const WF = D.welfare, lockedW = S.level < WF.level;
      const WL = [
        ['power', 'power', 'ไฟฟ้าฟรี', `รัฐจ่ายค่าไฟให้ทุกบ้านที่มีไฟ (คิดตามไฟที่ใช้ หน่วยละ ${WF.power.perUnit}) · ความสุข +${WF.power.happy} · ค่าครองชีพดีขึ้น`],
        ['water', 'water', 'น้ำประปาฟรี', `รัฐจ่ายค่าน้ำให้บ้านที่ใช้น้ำประปา (หลังละ ${WF.water.perHome}) · ความสุข +${WF.water.happy} · ค่าครองชีพดีขึ้น`],
        ['med', 'health', 'รักษาฟรี', `รัฐจ่ายค่ารักษาคนป่วยที่มีหมอดูแล (คนละ ${WF.med.perCase}) · ความสุข +${WF.med.happy} · หายเร็วขึ้นเท่าตัว`],
      ];
      h += `<div class="sub">สวัสดิการรัฐ <small class="soft">${lockedW ? 'ปลดล็อกเลเวล ' + WF.level : 'รัฐจ่ายแทนชาวเมืองทุกวัน · เงินไม่พอจะหยุดเอง'}</small></div><div class="list">`;
      WL.forEach(([k, ic, name, desc]) => {
        const on = G.welfare(k), est = lockedW ? 0 : G.welfareCost(k);
        h += `<div class="card row ${lockedW ? 'locked' : ''}"><img class="big" src="${icon(ic)}" alt=""><div class="grow1"><b>${name}</b><small>${desc}${lockedW ? '' : ` · ตอนนี้ราววันละ ${fmt(Math.round(est))} เหรียญ`}</small></div>` +
          (lockedW ? `<span class="lvtag">Lv.${WF.level}</span>` : `<button class="btn ${on ? 'green' : 'ghost'} sm" data-wf="${k}">${on ? 'เปิดอยู่' : 'ปิดอยู่'}</button>`) + '</div>';
      });
      h += '</div>';
      if (!lockedW && S.welfare && S.welfare.spent) h += `<p class="hint">จ่ายสวัสดิการไปแล้วทั้งหมด ${fmt(S.welfare.spent)} เหรียญ</p>`;
    }
    h += '<div class="sub">อัตราภาษี (เก็บตอนจบวัน)</div><div class="taxrow">';
    TCc.taxLevels.forEach((lv, i) => {
      h += `<button class="tax ${t.tax === i ? 'on' : ''}" data-tax="${i}"><b>${lv.name}</b><small>${Math.round(lv.rate * 100)}% ของ GDP</small></button>`;
    });
    const svc = G.serviceUpkeep(), gl = G.gdpInfo().last;
    const est = G.protesting() ? 0 : gl ? G.taxFrom(gl.v, gl.mine) : 0;
    h += `</div><p class="hint">เก็บจาก GDP ของเมือง ไม่นับผลผลิตจากฟาร์มของท่านเอง${gl ? ` · ถ้า GDP เท่าเมื่อวาน ได้ภาษีวันละ ≈ ${est} เหรียญ` : ''}${G.protesting() ? ' · ตอนนี้ประท้วงอยู่ ไม่ได้ภาษี' : ''}${svc ? ' · ค่าดูแลบริการรัฐ ' + svc + '/วัน' : ''}</p>`;
    if (t.report) {
      const r = t.report;
      const ec = r.econ;
      const econLine = ec ? ` · ค่าครองชีพ ${Math.round(ec.cpi * 100)}% ของปกติ` + (ec.farmers ? ` · ชาวนากำไรเฉลี่ย ${ec.avgProfit >= 0 ? '+' : ''}${Math.round(ec.avgProfit)}` : '') + (ec.upkeep ? ` · ค่าดูแล -${ec.upkeep}` : '') : '';
      h += `<div class="sub">สรุปเมื่อวาน (วันที่ ${r.day})</div><div class="card report">${r.gdp ? `GDP ${fmt(r.gdp.v)} (${gdpPct(r.gdp.g)}) +${r.gdp.xp} XP · ` : ''}ขายอาหารได้ ${r.sold}/${r.demand} ชิ้น${r.cloth ? ` · เสื้อผ้า ${r.cloth.sold}/${r.cloth.want} ชุด` : ''} · ภาษี ${r.protest ? 'ไม่ได้ (ประท้วง)' : '+' + r.tax}${econLine}${r.sick ? ' · ป่วยหยุดงาน ' + r.sick + ' คน' : ''}${r.svc ? ' · ค่าดูแลบริการรัฐ -' + r.svc : ''}${r.welfare && r.welfare.total ? ' · สวัสดิการรัฐ -' + fmt(r.welfare.total) + ' (' + welfareParts(r.welfare) + ')' : ''}${r.roads && r.roads.upkeep ? ' · ค่าซ่อมถนน -' + fmt(r.roads.upkeep) : ''}${r.roads && r.roads.bill ? ' · ค่าไฟไฟถนน -' + fmt(r.roads.bill) : ''}` +
        (r.events.length ? '<ul>' + r.events.map((e) => `<li>${e.text}</li>`).join('') + '</ul>' : '') + '</div>';
    }
    body.innerHTML = h;
    body.querySelectorAll('[data-rank]').forEach((b) => { b.onclick = () => UI.openRank(); });
    body.querySelectorAll('[data-tax]').forEach((b) => {
      b.onclick = () => { FC.A.click(); G.setTax(+b.dataset.tax); };
    });
    wireMega(body);
    body.querySelectorAll('[data-wf]').forEach((b) => { // (0.34)
      b.onclick = () => {
        FC.A.click();
        const k = b.dataset.wf, on = !G.welfare(k);
        G.setWelfare(k, on);
        UI.toast(on ? `เปิด${G.welfareName(k)}แล้ว รัฐจ่ายให้ทุกวัน ชาวเมืองมีความสุขขึ้น` : `ปิด${G.welfareName(k)}แล้ว`);
        G.markDirty();
      };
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
    const tabs = [['prices', 'ราคาวันนี้'], ['farmers', 'ชาวนา']].concat(S.level >= D.zones.live.level ? [['ranch', 'ปศุสัตว์']] : []).concat([['policy', 'นโยบายรัฐ'], ['stock', 'ของคุณ']]);
    if (mkTab === 'ranch' && S.level < D.zones.live.level) mkTab = 'prices';
    h += '<div class="tabs">' + tabs.map(([k, n]) => `<button class="tab ${mkTab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('') + '</div>';
    if (mkTab === 'prices') h += pricesTab(S, e);
    else if (mkTab === 'farmers') h += farmersTab(S, e);
    else if (mkTab === 'ranch') h += ranchTab(S, e);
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
    // ของจากสัตว์ (0.15): คนเลี้ยงเอามาขายเอง ไม่มีของรัฐ
    (D.goodIds || []).filter((g) => S.level >= D.crops[g].level).forEach((g) => {
      const p0 = EE.P0(D, g), raising = EE.pens(S).filter((q) => q.owner && EE.goodOfPen(D, q) === g).length;
      const p = raising && e.price[g] ? e.price[g] : p0, hist = raising ? e.hist[g] || [] : [];
      const prev = hist.length ? hist[hist.length - 1] : p, ch = prev ? (p - prev) / prev : 0, m = p / p0;
      const cls = !raising ? '' : m >= 1.3 ? 'hot' : m <= 0.75 ? 'cool' : '';
      h += `<div class="prow"><img src="${icon(g)}" alt=""><div class="pname"><b>${D.crops[g].name}</b><small>จาก${D.animals[D.crops[g].animal].pen} · ปกติ ${EE.unit(p0)}</small></div>` +
        `<div class="pnow ${cls}"><b>${raising ? EE.unit(p) : '–'}</b><small class="${ch > 0.04 ? 'up' : ch < -0.04 ? 'down' : ''}">${!raising ? 'ยังไม่มีขาย' : Math.abs(ch) > 0.04 ? (ch > 0 ? '▲ ' : '▼ ') + pct(ch) : 'คงที่'}</small></div>` +
        spark(hist, p, p0) +
        `<div class="pinfo"><span class="farm">ของคนเลี้ยง ${EE.farmerStock(S, g)}</span><span>${raising ? 'เลี้ยงอยู่ ' + raising + ' คอก' : 'วาดโซนปศุสัตว์ แล้วจะมีคนมาเลี้ยง'}</span></div></div>`;
    });
    // (0.25) อาหารทะเลจากท่าเรือประมง (ชาวประมงเอามาขายเอง)
    (D.seaIds || []).filter((g) => S.level >= D.crops[g].level).forEach((g) => {
      const p0 = EE.P0(D, g), on = EE.seaOn(S), nf = G.fisheries().length;
      const p = on && e.price[g] ? e.price[g] : p0, hist = on ? e.hist[g] || [] : [];
      const prev = hist.length ? hist[hist.length - 1] : p, ch = prev ? (p - prev) / prev : 0, m = p / p0;
      const cls = !on ? '' : m >= 1.3 ? 'hot' : m <= 0.75 ? 'cool' : '';
      h += `<div class="prow"><img src="${icon(g)}" alt=""><div class="pname"><b>${D.crops[g].name}</b><small>จากท่าเรือประมง · ปกติ ${EE.unit(p0)}</small></div>` +
        `<div class="pnow ${cls}"><b>${on ? EE.unit(p) : '–'}</b><small class="${ch > 0.04 ? 'up' : ch < -0.04 ? 'down' : ''}">${!on ? 'ยังไม่มีขาย' : Math.abs(ch) > 0.04 ? (ch > 0 ? '▲ ' : '▼ ') + pct(ch) : 'คงที่'}</small></div>` +
        spark(hist, p, p0) +
        `<div class="pinfo"><span class="farm">ของชาวประมง ${EE.farmerStock(S, g)}</span><span>${nf ? 'ท่าเรือประมง ' + nf + ' แห่ง' : 'สร้างท่าเรือประมงริมทะเล แล้วจะมีขาย'}</span></div></div>`;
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

  // (0.15) คนเลี้ยงสัตว์ในโซนปศุสัตว์
  function ranchTab(S, e) {
    const EE = E(), pens = EE.pens(S), rs = EE.ranchers(S), zs = G.zoneStats();
    if (!pens.length) return '<p class="empty">ยังไม่มีคอกสัตว์ วาดโซนปศุสัตว์ (สีน้ำตาล) ติดถนน ที่ร้านค้า > ผังเมือง แล้วคนว่างงานจะมาทำคอกเลี้ยงเอง<br><button class="btn yellow sm" data-go="shop">ไปวาดโซน</button></p>';
    const vacant = pens.filter((q) => !q.owner).length;
    const goods = EE.goodsOf(S, D), stock = goods.reduce((a, g) => a + EE.farmerStock(S, g), 0);
    let h = `<div class="mkhead three"><div><b>${rs.length}</b><small>คนเลี้ยงสัตว์</small></div><div><b>${pens.length}</b><small>คอกสัตว์${vacant ? ' · ว่าง ' + vacant : ''}</small></div>` +
      `<div><b>${stock}</b><small>ของจากสัตว์ในตลาด (ชิ้น)</small></div></div>`;
    h += `<p class="flowline">โซนปศุสัตว์ ${zs.live || 0} ช่อง · ยังว่าง ${zs.liveFree} ช่อง${zs.liveNoRoad ? ` · ถนนยังไม่ถึง ${zs.liveNoRoad} ช่อง` : ''} · คนว่างงาน ${zs.jobless} คน</p>`;
    if (!zs.liveFree && EE.wantsRancher(S, D, G.pop())) h += '<p class="hint warnline">ของจากสัตว์ขาดตลาด แต่โซนปศุสัตว์เต็มแล้ว วาดโซนเพิ่มติดถนน</p>';
    rs.forEach((f) => {
      const pen = EE.penOf(S, f.id), A = pen && D.animals[pen.kind];
      if (!A) return;
      const pr = f.lastProfit;
      const prTxt = pr === undefined ? '<small>เพิ่งเริ่ม</small>' : `<b class="${pr >= 0 ? 'up' : 'down'}">${pr >= 0 ? '+' : ''}${pr}</b><small>กำไรเมื่อวาน</small>`;
      const say = e.says ? e.says.find((q) => q.cid === f.id) : null;
      h += `<div class="card frow"><img class="face md" src="${icon('face' + f.face)}" alt=""><div class="grow1"><b>${f.name} <small class="trait t-ranch">${A.job}</small></b>` +
        `<small>ได้${D.crops[A.good].name}วันละ ~${Math.round(EE.penYield(D, A.good) * 10) / 10} ${A.unit}${G.isSick(f) ? ' · ป่วย วันนี้หยุด' : ''}${f.lossDays ? ' · ขาดทุนติดกัน ' + f.lossDays + ' วัน' : ''}</small>${say ? `<span class="quote">“${say.text}”</span>` : ''}</div>` +
        `<div class="fcrops"><img class="mini2" src="${icon(A.good)}" alt=""></div><div class="fprofit">${prTxt}</div></div>`;
    });
    h += '<p class="hint">ของขาดตลาด ราคาดี จะมีคนว่างงานมาทำคอกเพิ่ม (วันละ 1 คอก) · ขาดทุนหลายวันจนเงินเก็บหมดจะเลิกเลี้ยง · สัตว์ใหม่ปลดล็อกตามเลเวล: หมู (5) ปลา (6) วัว (7)</p>';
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
      html = `<div class="tip"><img class="face md" src="${icon('face' + f.face)}" alt=""><div class="tipbody"><b>ที่นาของ${f.name}</b><small>นิสัย${EE.TRAIT_NAME[f.trait]} · ${what}</small>${actsHtml(o)}</div>${o.crop ? `<img src="${icon(o.crop)}" alt="">` : ''}</div>`;
    }
    showBubble({ kind: 'plot', o, ax: c[0], ay: c[1] - 30 }, html);
    if (f) wireActs(o);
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
      `<div class="tip"><img src="${icon('coop')}" alt=""><div class="tipbody"><b>สหกรณ์การเกษตร</b><small>ชาวนา ${E().farmers(G.S).length} คนเป็นสมาชิก<br>ผลผลิต +${Math.round((C.coopYield - 1) * 100)}% · ค่าเมล็ดถูกลงครึ่งหนึ่ง · ค่าดูแล ${C.upkeep.coop}/วัน</small><div class="acts"><button class="btn ghost sm" id="mkGo">ดูตลาด</button></div>${actsHtml(o)}</div></div>`);
    $('mkGo').onclick = () => { UI.closeBubble(); UI.openMarket('farmers'); };
    wireActs(o);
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
        (got ? `<br>วันนี้รับซื้อ: ${got}` : '') + (sm ? `<br>ควันโรงสีโดนบ้าน ${sm} หลัง` : '') + '</small>';
    }
    showBubble({ kind: 'obj', o, ax: c[0], ay: c[1] - 96 },
      `<div class="tip"><img src="${icon('mill')}" alt=""><div class="tipbody">${body}${actsHtml(o)}</div></div>`);
    wireActs(o);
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
        `<br>เสื้อผ้าในตลาด ${G.clothStock()} ชุด${plan.cottonWant ? ' · ยังต้องการฝ้ายอีก ~' + plan.cottonWant + ' ชิ้น' : ''}</small>`;
    }
    showBubble({ kind: 'obj', o, ax: c[0], ay: c[1] - 96 },
      `<div class="tip"><img src="${icon('textile')}" alt=""><div class="tipbody">${body}${actsHtml(o)}</div></div>`);
    wireActs(o);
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
        aiCard() +
        `<div class="card row"><img class="big" src="${icon('face0')}" alt=""><div class="grow1"><b>ดูวิธีเล่นอีกครั้ง</b><small>ป้ามาลีพาทำทีละขั้น: ปลูก เก็บเกี่ยว ส่งของ วาดโซน ดูความสุข</small></div><button class="btn green" id="tutBtn">ดูเลย</button></div>` +
        restoreCard() +
        `<div class="card row"><img class="big" src="${icon('field')}" alt=""><div class="grow1"><b>เริ่มเกมใหม่</b><small>${cloud ? 'ลบความคืบหน้าทั้งหมด รวมเซฟบนคลาวด์ของบัญชีนี้' : 'ลบความคืบหน้าทั้งหมด'} · เมืองเดิมจะสำรองไว้ในเครื่องนี้ 1 ชุด กู้คืนได้ที่หน้านี้</small></div><button class="btn red" id="resetBtn">เริ่มใหม่</button></div>` +
        `<p class="hint">Farm City เวอร์ชันต้นแบบ ${D.VERSION} · ${cloud ? 'เกมบันทึกอัตโนมัติในเบราว์เซอร์นี้ และขึ้นคลาวด์ทุก 1 นาที' : 'เกมบันทึกอัตโนมัติในเบราว์เซอร์นี้'}<br>เก็บเกี่ยวไปแล้ว ${G.S.stats.harvested} ครั้ง · ส่งของแล้ว ${G.S.stats.ordersDone} ครั้ง</p>`;
      if (FC.C) FC.C.renderAccount($('acctBox'));
      $('tutBtn').onclick = () => { FC.A.click(); if (FC.TUT) FC.TUT.replay(); };
      let rArmed = false;
      if ($('restoreBtn')) $('restoreBtn').onclick = () => {
        FC.A.click();
        if (!rArmed) { rArmed = true; $('restoreBtn').textContent = 'กดอีกครั้งเพื่อยืนยัน'; return; }
        if (!FC.C.restoreBackup()) UI.toast('ไม่พบเมืองสำรองแล้ว', 'warn');
      };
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
        `<div class="intro"><div class="speech"><img class="face big" src="${icon('face0')}" alt=""><p>สวัสดีจ้าท่านนายก! ป้ามาลีเอง เมืองเล็ก ๆ ของเราฝากด้วยนะ ถ้าชาวเมืองอิ่มท้องและมีความสุข เขาจะชวนครอบครัวมาสร้างบ้านเพิ่มเอง</p></div>` +
        (G.S.tut && !G.S.tut.done
          ? '<p class="hint boxed">ป้าจะพาทำทีละขั้น ทำตามมือที่ชี้ได้เลย ใช้เวลาแค่ 2–3 นาที</p><button class="btn green big" id="introGo">ไปกันเลย!</button></div>'
          : '<ol><li><b>ปลูกพืช</b> แตะแปลงดินแล้วเลือกเมล็ด พอโตแล้วแตะหรือลากผ่านเพื่อเก็บ</li>' +
            '<li><b>เลี้ยงชาวเมือง</b> เอาผลผลิตไปวางขายที่ <b>ตลาด</b> ชาวเมืองซื้อกินวันละคนละชิ้น</li>' +
            '<li><b>ดูแลความสุข</b> ที่ <b>ศาลาว่าการ</b> ดูได้ว่าชาวเมืองพอใจเรื่องไหน</li>' +
            '<li><b>ขยายเมือง</b> วาดโซนให้ชาวเมืองมาสร้างเอง สร้างถนนไปให้ถึง</li></ol>' +
            '<button class="btn green big" id="introGo">เริ่มบริหารเมือง!</button></div>');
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
      let h = `<div class="lvup"><div class="bigstar" style="background-image:url(${icon('xp')})"><span>${d.level}</span></div><p>เก่งมาก! เศรษฐกิจของเมืองเติบโตขึ้นแล้ว</p>`;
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
      if (d.level === D.power.level) {
        h += '<div class="sub">ของใหม่ในเมือง</div><div class="unlocks">' +
          `<div class="unl"><img src="${icon('power')}" alt=""><b>ไฟฟ้า</b><small>ชาวเมืองอยากมีไฟใช้</small></div></div>`;
      }
      if (d.zones && d.zones.length) {
        h += '<div class="sub">ผังเมืองมีโซนใหม่</div><div class="unlocks">' + d.zones.map((k) =>
          `<div class="unl"><img src="${icon('zone_' + k)}" alt=""><b>${D.zones[k].name}</b>${k === 'live' ? '<small>เลี้ยงไก่ได้ไข่</small>' : k === 'com' ? '<small>ตึกแถวเปิดร้าน</small>' : ''}</div>`).join('') + '</div>';
      }
      if (d.bigship || d.bigoffice || d.welfare || (d.mega && d.mega.length)) { // (0.27) · (0.34) สวัสดิการรัฐ · (0.36) โครงการใหญ่
        h += '<div class="sub">เมืองโตขึ้น</div><div class="unlocks">' +
          (d.mega || []).map((k) => `<div class="unl"><img src="${icon(MEGA_ICON[k] || 'bridge')}" alt=""><b>${D.mega[k].name}</b><small>โครงการใหญ่ (ศาลาว่าการ)</small></div>`).join('') +
          (d.welfare ? `<div class="unl"><img src="${icon('health')}" alt=""><b>สวัสดิการรัฐ</b><small>ไฟ น้ำ รักษาฟรี (ตั้งที่ศาลาว่าการ)</small></div>` : '') +
          (d.bigship ? `<div class="unl"><img src="${icon('port')}" alt=""><b>เรือลำใหญ่</b><small>สั่งเยอะ โบนัสมากขึ้น</small></div>` : '') +
          (d.bigoffice ? `<div class="unl"><img src="${icon('office')}" alt=""><b>ออฟฟิศสูงขึ้น</b><small>จ้างได้ ${D.office.bigSlots} คน (ติดถนนลาดยาง)</small></div>` : '') + '</div>';
      }
      if ((d.animals && d.animals.length) || d.condo || d.office) {
        h += '<div class="sub">ของใหม่ในเมือง</div><div class="unlocks">' + (d.animals || []).map((a) =>
          `<div class="unl"><img src="${icon('pen_' + a)}" alt=""><b>${D.animals[a].pen}</b><small>ได้${D.crops[D.animals[a].good].name}</small></div>`).join('') +
          (d.condo ? `<div class="unl"><img src="${icon('condo')}" alt=""><b>คอนโด</b><small>นักลงทุนสร้างเอง</small></div>` : '') +
          (d.office ? `<div class="unl"><img src="${icon('office')}" alt=""><b>อาคารสำนักงาน</b><small>นักลงทุนสร้างเอง</small></div>` : '') + '</div>';
      }
      if (d.level >= D.MAX_LEVEL) h += `<p class="hint boxed">ถึงเลเวลสูงสุด ${D.MAX_LEVEL} แล้ว สุดยอด! เมืองยังโตต่อได้ แข่งอันดับ GDP กับเมืองอื่นได้เลย</p>`; // (0.27)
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
      if (panel && panel.kind === 'port') updatePortCountdown(); // (0.25)
      UI.disPill(); // (0.28)
    }
  };
})();
