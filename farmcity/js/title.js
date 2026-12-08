// =============================================================
//  Farm City - หน้าแรก (ใหม่ใน 0.17): เข้าสู่ระบบ / เล่นเลย / ติดตั้งแอป
//  ขึ้นทุกครั้งที่เปิดเกม หลังโหลดภาพเสร็จ ก่อนตัดสินเรื่องเซฟ (FC.C.boot) และก่อนเริ่มเกม
//  การแตะ "เริ่มเล่น" ใช้เปิดเสียง และ (Android) ขอเต็มจอ + ล็อกแนวนอน (FC.APP.goLandscape)
//  ข้ามหน้านี้: ?play ในลิงก์ · ทดสอบอัตโนมัติ (navigator.webdriver) ข้ามเอง เว้นแต่ใส่ ?title=1
// =============================================================
(function () {
  const FC = window.FC;
  const T = (FC.TITLE = {});
  const APP = FC.APP || {};
  const q = location.search;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  T.need = () => !/[?&]play(=|&|$)/.test(q) && !(APP.test && !/[?&]title=1(&|$)/.test(q));

  const SVG = {
    install: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M12 7v7M9 11l3 3 3-3M10 18.5h4"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="#2b78b8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M6 11H5v10h14V11h-1"/></svg>',
    add: '<svg viewBox="0 0 24 24" fill="none" stroke="#2f3a45" stroke-width="2.4" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
    dots: '<svg viewBox="0 0 24 24" fill="#2f3a45"><circle cx="12" cy="5" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="19" r="2.2"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="#2f3a45"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg>',
  };

  function iconURL(id) {
    if (FC.C && FC.C.iconURL) return FC.C.iconURL(id);
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      FC.R.drawIcon(c.getContext('2d'), id, 128);
      return c.toDataURL();
    } catch (e) { return ''; }
  }
  // ภาพ 3D ของเกม (ถ้าโหลดไม่ได้ใช้ไอคอน 2D แทน)
  function art(key, icon, cls) {
    const a = FC.ASSETS && FC.ASSETS.get(key);
    const src = a && a.cv && a.cv.src ? a.cv.src : iconURL(icon);
    return src ? `<img class="${cls || ''}" src="${src}" alt="">` : '';
  }
  // เมืองในเครื่องนี้ (ไว้บอกว่า "เล่นต่อ")
  function localCity() {
    try {
      const raw = localStorage.getItem((FC.D && FC.D.SAVE_KEY) || 'farmcity_save_v4');
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (FC.C && FC.C.fresh && FC.C.fresh(s)) return null;
      return FC.C && FC.C.summary ? FC.C.summary(s) : { level: s.level || 1, day: (s.town && s.town.day) || 1 };
    } catch (e) { return null; }
  }

  let el = null, go = null, gone = false, waited = false, readyDone = false;
  T.show = function (startGame) {
    go = startGame;
    el = document.createElement('div');
    el.id = 'title';
    document.body.appendChild(el);
    render();
    if (APP.on) APP.on(() => { if (el) paintInstall(); });
  };
  T.shown = () => !!el;

  function render() {
    const C = FC.C;
    const cloudOK = !!(C && !C.broken && !C.disabled);
    const acc = C && C.account ? C.account() : null;
    const me = cloudOK && acc && !C.unexpected ? acc : null;
    const wait = cloudOK && !me && !readyDone && !C.unexpected && C.hasSession && C.hasSession();
    const city = localCity();
    let card;
    if (wait) {
      // เพิ่งกลับมาจากหน้า Google (หรือเน็ตช้า): รอชื่อบัญชีแป๊บหนึ่ง แล้ววาดหน้านี้ใหม่
      card =
        `<div class="t-hello"><img src="${iconURL('cloud')}" alt=""><div><b>กำลังเข้าสู่ระบบ...</b><small>รอสักครู่ หรือกดเริ่มเล่นได้เลย</small></div></div>` +
        '<button class="btn green big" id="tPlay">เริ่มเล่น</button>';
      if (!waited) {
        waited = true;
        const again = () => { readyDone = true; if (el && !gone) render(); };
        C.ready().then(again, again);
      }
    } else if (me) {
      card =
        `<div class="t-hello"><img src="${iconURL('cloud')}" alt=""><div><b>${esc(me.name || me.email || 'บัญชี Google')}</b>` +
        `<small>${C.fromLogin ? 'เข้าสู่ระบบสำเร็จ' : 'เข้าสู่ระบบอยู่'} · เมืองของคุณเซฟบนคลาวด์</small></div></div>` +
        '<button class="btn green big" id="tPlay">เริ่มเล่น</button>' +
        '<div><button class="t-link" id="tSwitch">เปลี่ยนบัญชี Google</button></div>';
    } else if (cloudOK) {
      card =
        `<button class="btn gbtn big" id="tLogin"><img src="${iconURL('cloud')}" alt="">เข้าสู่ระบบด้วย Google</button>` +
        '<p class="t-note">เซฟเมืองขึ้นคลาวด์ เล่นต่อได้ทั้งคอมและมือถือ</p>' +
        '<div class="t-or">หรือ</div>' +
        `<button class="btn green big" id="tPlay">${city ? 'เล่นต่อในเครื่องนี้' : 'เล่นเลย ไม่ต้องเข้าสู่ระบบ'}</button>` +
        `<p class="t-note">${city ? `เมืองในเครื่องนี้ เลเวล ${city.level} · วันที่ ${city.day} · ` : ''}เข้าสู่ระบบทีหลังได้ที่ปุ่มตั้งค่า</p>`;
    } else {
      card = `<button class="btn green big" id="tPlay">${city ? 'เล่นต่อ' : 'เริ่มเล่น'}</button>`;
    }
    el.innerHTML =
      '<div class="t-cloud" style="width:150px;height:34px;left:8%;top:14%"></div>' +
      '<div class="t-cloud" style="width:110px;height:26px;right:10%;top:9%"></div>' +
      '<div class="t-cloud" style="width:90px;height:22px;right:30%;top:30%"></div>' +
      '<div class="t-hill"></div>' +
      '<div class="t-wrap">' +
      '<div class="t-brand"><div class="t-logo">Farm City</div><div class="t-sub">เมืองฟาร์มของฉัน</div>' +
      `<div class="t-scene">${art('tree_leafy_1_0', 'tree', 's')}${art('barn', 'barn')}${art('hall', 'hall')}${art('house_2_2_0_0', 'house', 's')}</div></div>` +
      `<div class="t-card" id="tCard">${card}<p class="t-note" id="tMsg" hidden></p></div>` +
      '</div>' +
      `<button class="t-install" id="tInstall" hidden>${SVG.install}<span>ติดตั้งแอป</span></button>` +
      `<div class="t-ver">เวอร์ชัน ${esc(FC.D && FC.D.VERSION)}</div>`;
    $('tPlay').onclick = play;
    const lg = $('tLogin');
    if (lg) lg.onclick = () => login(lg);
    const sw = $('tSwitch');
    if (sw) sw.onclick = () => login(sw);
    $('tInstall').onclick = install;
    // แตะ "เวอร์ชัน" 3 ครั้ง: ค่าตรวจจอ (ส่งภาพหน้าจอให้คนพัฒนาดูได้)
    let taps = 0, tapT = 0;
    el.querySelector('.t-ver').onclick = () => {
      const now = Date.now();
      taps = now - tapT < 800 ? taps + 1 : 1;
      tapT = now;
      if (taps >= 3 && APP.diag) {
        taps = 0;
        const old = el.querySelector('.t-diag');
        if (old) { old.remove(); return; }
        const d = document.createElement('pre');
        d.className = 't-diag';
        d.textContent = APP.diag();
        d.onclick = () => d.remove();
        el.appendChild(d);
      }
    };
    paintInstall();
  }

  function msg(t) {
    const m = $('tMsg');
    if (!m) return;
    m.textContent = t;
    m.hidden = !t;
  }
  function login(btn) {
    btn.disabled = true;
    msg('กำลังไปหน้าเข้าสู่ระบบ Google...');
    try { FC.A.unlock(); } catch (e) { /* */ }
    FC.C.signIn();
  }
  function play() {
    if (gone) return;
    gone = true;
    try { FC.A.unlock(); FC.A.click(); } catch (e) { /* */ }
    if (APP.goLandscape) APP.goLandscape();
    const t = el;
    el = null;
    t.classList.add('hide');
    setTimeout(() => t.remove(), 450);
    go();
  }

  // ---------------- ติดตั้งแอป ----------------
  function paintInstall() {
    const b = $('tInstall');
    if (b) b.hidden = !(APP.canInstall && APP.canInstall());
  }
  async function install() {
    try { FC.A.click(); } catch (e) { /* */ }
    if (APP.inApp) { howto(APP.inApp); return; }
    if (APP.prompt) {
      const r = await APP.install();
      if (r === 'accepted') { msg('กำลังติดตั้ง Farm City... เปิดเล่นได้จากไอคอนบนหน้าจอเลย'); paintInstall(); }
      else if (r === null) howto(APP.ios ? 'ios' : APP.android ? 'android' : 'desktop');
      return;
    }
    howto(APP.ios ? 'ios' : APP.android ? 'android' : 'desktop');
  }
  function howto(kind) {
    let h = '';
    if (kind === 'line') {
      h = '<h3>เปิดในเบราว์เซอร์ก่อนนะ</h3><p class="t-note">ในแอป LINE ติดตั้งเกมไม่ได้ กดปุ่มด้านล่างเพื่อเปิดเกมใน Safari / Chrome แล้วกด "ติดตั้งแอป" อีกครั้ง</p>' +
        `<a class="btn green big" href="${esc(APP.externalURL())}">เปิดในเบราว์เซอร์</a>`;
    } else if (kind === 'social') {
      h = '<h3>เปิดในเบราว์เซอร์ก่อนนะ</h3><ol>' +
        `<li>แตะ <span class="ico">${SVG.more}</span> หรือ <span class="ico">${SVG.dots}</span> ที่มุมจอ</li>` +
        '<li>เลือก <b>"เปิดในเบราว์เซอร์"</b> (Open in browser)</li>' +
        '<li>ที่หน้าเกม กด <b>"ติดตั้งแอป"</b> อีกครั้ง</li></ol>';
    } else if (kind === 'ios') {
      h = '<h3>ติดตั้งบนไอโฟน / ไอแพด</h3><ol>' +
        `<li>แตะปุ่ม <b>แชร์</b> <span class="ico">${SVG.share}</span> (แถบล่างของ Safari หรือข้างช่องที่อยู่)</li>` +
        `<li>เลื่อนลงแล้วเลือก <b>"เพิ่มไปยังหน้าจอโฮม"</b> <span class="ico">${SVG.add}</span></li>` +
        '<li>แตะ <b>"เพิ่ม"</b> แล้วเปิดเกมจากไอคอน Farm City บนหน้าจอโฮม</li></ol>' +
        '<p class="t-note">เล่นจากไอคอนจะเต็มจอ ไม่มีแถบเบราว์เซอร์ · ถ้าล็อกการหมุนจอไว้ เกมจะหมุนเป็นแนวนอนให้เอง</p>';
    } else if (kind === 'android') {
      h = '<h3>ติดตั้งบนมือถือ Android</h3><ol>' +
        `<li>แตะเมนู <span class="ico">${SVG.dots}</span> ของเบราว์เซอร์ (มุมขวาบน)</li>` +
        '<li>เลือก <b>"ติดตั้งแอป"</b> หรือ <b>"เพิ่มลงในหน้าจอหลัก"</b></li>' +
        '<li>เปิดเกมจากไอคอน Farm City บนหน้าจอ</li></ol>';
    } else {
      h = '<h3>ติดตั้งบนคอมพิวเตอร์</h3><ol>' +
        '<li>Chrome / Edge: กดไอคอนติดตั้ง (รูปจอมีลูกศร) ท้ายช่องที่อยู่เว็บ หรือเมนู ⋮ แล้วเลือก <b>"ติดตั้ง Farm City"</b></li>' +
        '<li>Safari บน Mac: เมนู <b>ไฟล์</b> แล้วเลือก <b>"เพิ่มไปยัง Dock"</b></li></ol>';
    }
    const box = document.createElement('div');
    box.className = 't-howto';
    box.innerHTML = `<div class="t-card">${h}<button class="btn ghost" id="tHowClose">ปิด</button></div>`;
    el.appendChild(box);
    const close = () => box.remove();
    $('tHowClose').onclick = close;
    box.onclick = (e) => { if (e.target === box) close(); };
  }
})();
