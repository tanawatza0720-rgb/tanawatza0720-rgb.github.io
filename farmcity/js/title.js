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

  T.need = () => !/[?&]play(=|&|$)/.test(q) && !(APP.test && !/[?&]title=1(&|$)/.test(q)) && !(FC.V && (FC.V.on || FC.V.afterVisit)); // (0.24) ไป/กลับเมืองเพื่อนไม่ต้องผ่านหน้าแรก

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
  // ---------------- (0.17.8) วางภาพพื้นหลังและกล่องเข้าเกม ----------------
  // ภาพ bg.webp ขนาดจริง 2576×1449 · ตำแหน่งในภาพเป็นสัดส่วน 0–1: โลโก้ และที่ของกล่องเข้าเกม (ในภาพทาสีทับไว้แล้ว)
  const BG_V = '1';
  // ภาพต้นฉบับ 2576×1449 + เติมฟ้าด้านบน 260 (studio/make_title_bg.py) = 2576×1709
  const SKY = 260, IH = 1449 + SKY;
  const IMG = { w: 2576, h: IH, logo: [0.066, (275 + SKY) / IH, 0.508, (638 + SKY) / IH], card: [1425 / 2576, (828 + SKY) / IH, 2452 / 2576, (1392 + SKY) / IH] };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  let probe = null;
  function insets() {
    // ขอบจอปลอดภัย (คิดจาก --sat/--sar/--sab/--sal ที่สลับด้านตอนหมุนจอแล้ว)
    if (!probe) { probe = document.createElement('div'); probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:var(--sat) var(--sar) var(--sab) var(--sal)'; }
    if (!probe.parentNode && el) el.appendChild(probe);
    const cs = getComputedStyle(probe);
    return { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
  }
  function layout() {
    if (!el) return;
    const bg = $('tBg'), card = $('tCard'), brand = $('tBrand');
    if (!bg || !card) return;
    const W = APP.w || innerWidth, H = APP.h || innerHeight, ins = insets();
    // ภาพเต็มจอ (ไม่มีขอบว่าง) เลื่อนให้เห็นทั้งโลโก้และที่ของกล่องเข้าเกมมากที่สุด ถ้าไม่พอให้โลโก้มาก่อน
    const k = Math.max(W / IMG.w, H / IMG.h), iw = IMG.w * k, ih = IMG.h * k;
    let ox = clamp(W / 2 - iw * (IMG.logo[0] + IMG.card[2]) / 2, W - iw, 0);
    if (iw * IMG.logo[0] + ox < 8 + ins.l) ox = clamp(8 + ins.l - iw * IMG.logo[0], W - iw, 0);
    // โลโก้ต้องอยู่ใต้ปุ่มติดตั้งแอป (ถ้ามีปุ่ม) · จอกว้างมากจะเห็นฟ้าที่เติมไว้ด้านบนแทน
    const inst = $('tInstall');
    const below = inst && !inst.hidden && inst.offsetHeight ? inst.offsetTop + inst.offsetHeight + 6 : 6 + ins.t;
    let oy = clamp(H / 2 - ih * (IMG.logo[1] + IMG.card[3]) / 2, H - ih, 0);
    if (ih * IMG.logo[1] + oy < below) oy = clamp(below - ih * IMG.logo[1], H - ih, 0);
    Object.assign(bg.style, { width: iw + 'px', height: ih + 'px', left: ox + 'px', top: oy + 'px' });
    const X = (f) => ox + iw * f, Y = (f) => oy + ih * f;
    Object.assign(brand.style, { left: X(IMG.logo[0]) + 'px', top: Y(IMG.logo[1]) + 'px', width: (X(IMG.logo[2]) - X(IMG.logo[0])) + 'px', height: (Y(IMG.logo[3]) - Y(IMG.logo[1])) + 'px' });
    // กล่องเข้าเกม: ทับที่เดิมในภาพ (ภาพตรงนั้นทาสีไว้แล้ว) แต่ไม่ล้นจอ · จอแนวตั้งวางกลางล่าง
    const m = 12, minW = 300;
    let left, right, top, bottom;
    if (W < H * 1.05) {
      const w = Math.min(420, W - 2 * m - ins.l - ins.r);
      left = (W - w) / 2; right = left + w; bottom = H - m - ins.b; top = bottom;
    } else {
      right = Math.min(X(IMG.card[2]), W - m - ins.r);
      left = Math.max(X(IMG.card[0]), m + ins.l);
      if (right - left < minW) left = Math.max(m + ins.l, right - minW);
      bottom = Math.min(Y(IMG.card[3]), H - m - ins.b);
      top = Math.max(Y(IMG.card[1]), m + ins.t);
    }
    const w = right - left;
    Object.assign(card.style, { left: left + 'px', width: w + 'px', bottom: (H - bottom) + 'px', minHeight: Math.max(0, bottom - top) + 'px', maxHeight: (bottom - m - ins.t) + 'px' });
    card.style.fontSize = clamp(w / 31, 11.5, 17) + 'px'; // ตัวหนังสือในกล่องโตตามกล่อง (กล่องกว้าง 510 = 16px)
  }
  addEventListener('resize', () => requestAnimationFrame(layout));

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
        '<button class="btn green big t-play" id="tPlay">เริ่มเล่น</button>';
      if (!waited) {
        waited = true;
        const again = () => { readyDone = true; if (el && !gone) render(); };
        C.ready().then(again, again);
      }
    } else if (me) {
      card =
        `<div class="t-hello"><img src="${iconURL('cloud')}" alt=""><div><b>${esc(me.name || me.email || 'บัญชี Google')}</b>` +
        `<small>${C.fromLogin ? 'เข้าสู่ระบบสำเร็จ' : 'เข้าสู่ระบบอยู่'} · เมืองของคุณเซฟบนคลาวด์</small></div></div>` +
        '<button class="btn green big t-play" id="tPlay">เริ่มเล่น</button>' +
        '<div><button class="t-link" id="tSwitch">เปลี่ยนบัญชี Google</button></div>';
    } else if (cloudOK) {
      card =
        `<button class="btn gbtn big" id="tLogin"><img src="${iconURL('cloud')}" alt="">เข้าสู่ระบบด้วย Google</button>` +
        '<p class="t-note">เซฟเมืองขึ้นคลาวด์ เล่นต่อได้ทั้งคอมและมือถือ</p>' +
        '<div class="t-or">หรือ</div>' +
        `<button class="btn green big t-play" id="tPlay">${city ? 'เล่นต่อในเครื่องนี้' : 'เล่นเลย ไม่ต้องเข้าสู่ระบบ'}</button>` +
        `<p class="t-note">${city ? `เมืองในเครื่องนี้ เลเวล ${city.level} · วันที่ ${city.day} · ` : ''}เข้าสู่ระบบทีหลังได้ที่ปุ่มตั้งค่า</p>`;
    } else {
      card = `<button class="btn green big t-play" id="tPlay">${city ? 'เล่นต่อ' : 'เริ่มเล่น'}</button>`;
    }
    el.innerHTML =
      // (0.17.8) ภาพฉากฟาร์มเต็มจอตามแบบของเจ้าของเกม (โลโก้ "Farm City เมืองฟาร์มของฉัน" อยู่ในภาพ)
      `<img class="t-bg" id="tBg" src="assets/title/bg.webp?v=${BG_V}" alt="" draggable="false">` +
      '<div class="t-brand" id="tBrand"><h1 class="t-logo">Farm City</h1><div class="t-sub">เมืองฟาร์มของฉัน</div></div>' +
      `<div class="t-card" id="tCard">${card}<p class="t-note" id="tMsg" hidden></p></div>` +
      `<button class="t-install" id="tInstall" hidden>${SVG.install}<span>ติดตั้งแอป</span></button>` +
      `<div class="t-ver">เวอร์ชัน ${esc(FC.D && FC.D.VERSION)}</div>`;
    const bg = $('tBg');
    const shown = () => { bg.classList.add('on'); layout(); };
    if (bg.complete && bg.naturalWidth) shown(); else { bg.onload = shown; bg.onerror = layout; }
    layout();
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
    layout(); // ปุ่มติดตั้งขึ้น/หาย → ขยับโลโก้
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
