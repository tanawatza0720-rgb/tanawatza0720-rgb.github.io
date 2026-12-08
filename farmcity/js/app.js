// =============================================================
//  Farm City - เล่นแบบแอปบนมือถือ (ใหม่ใน 0.17)
//  · บังคับแนวนอนบนโทรศัพท์: ถ้าจับมือถือแนวตั้ง (หรือไอโฟนล็อกการหมุนจอไว้) จะหมุนทั้งเกม 90° ให้เอง
//    ใส่ class "rot" ที่ <html> แล้ว CSS หมุน <body> ตามเข็มนาฬิกา (css/style.css หัวข้อ 0.17)
//    พิกัดนิ้ว/เมาส์ต้องแปลงด้วย APP.px(e) APP.py(e) · ขนาดจอเกมใช้ APP.w APP.h · กรอบปุ่ม APP.rect(el)
//  · Android: ตอนแตะ "เริ่มเล่น" ขอเต็มจอแล้วล็อกแนวนอนจริง (ถ้าเบราว์เซอร์ยอม) · ไอโฟนทำไม่ได้ จึงใช้การหมุนด้วย CSS
//  · ติดตั้งแอป (PWA): manifest.json + sw.js · ปุ่มติดตั้งอยู่หน้าแรก (js/title.js)
//  ไฟล์นี้โหลดใน <head> ก่อนทุกอย่าง หน้าโหลดจึงหมุนถูกตั้งแต่แรก
//  ทดสอบอัตโนมัติ (navigator.webdriver) จะไม่หมุนจอ เว้นแต่ใส่ ?rot=auto (ตรวจแบบใช้งานจริง) หรือ ?rot=1 (บังคับหมุน) · ?rot=0 ปิดการหมุนเสมอ
// =============================================================
(function () {
  const FC = (window.FC = window.FC || {});
  const APP = (FC.APP = { rot: false, w: 0, h: 0, vw: 0, vh: 0, prompt: null, installed: false });
  const html = document.documentElement;
  const q = location.search;
  const rq = (q.match(/[?&]rot=(\w+)/) || [])[1] || '';
  const force = rq === '1', off = rq === '0', auto = rq === 'auto'; // auto = ตรวจแบบใช้งานจริง (ใช้ตอนทดสอบ)
  APP.test = !!navigator.webdriver;
  const mm = (s) => { try { return window.matchMedia(s).matches; } catch (e) { return false; } };
  const ua = navigator.userAgent || '';
  APP.ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  APP.android = /Android/i.test(ua);
  // เบราว์เซอร์ในแอปแชต (ติดตั้งแอปไม่ได้ ต้องเปิดในเบราว์เซอร์จริงก่อน)
  APP.inApp = /\bLine\//i.test(ua) ? 'line' : /FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|Messenger/i.test(ua) ? 'social' : '';

  // โทรศัพท์ = จอสัมผัสที่ด้านสั้นไม่เกิน 540px (แท็บเล็ตไม่บังคับหมุน)
  APP.phone = function () {
    const a = screen.width || innerWidth, b = screen.height || innerHeight;
    return Math.min(a, b) <= 540 && (mm('(pointer: coarse)') || 'ontouchstart' in window);
  };
  APP.standalone = () => mm('(display-mode: standalone)') || mm('(display-mode: fullscreen)') || navigator.standalone === true;

  APP.update = function () {
    const vw = window.innerWidth;
    let vh = window.innerHeight, sbar = 0;
    const rot = !off && (force || ((!APP.test || auto) && APP.phone())) && vh > vw;
    // (0.17.1) แอปบนไอโฟน (เปิดจากหน้าจอโฮม): หน้าเกมเริ่มใต้แถบสถานะ แต่ innerHeight ไม่นับแถบสถานะ
    // → เกมสั้นกว่าจอ เหลือแถบว่างด้านล่าง · ใช้ความสูงจอเต็ม และเว้นที่ให้แถบสถานะ (ด้านซ้ายของจอเกม)
    if (rot && APP.ios && APP.standalone()) {
      const full = Math.max(screen.width || 0, screen.height || 0);
      if (full > vh && full - vh <= 80) { sbar = full - vh; vh = full; }
    }
    APP.rot = rot; APP.vw = vw; APP.vh = vh; APP.sbar = sbar;
    APP.w = rot ? vh : vw;
    APP.h = rot ? vw : vh;
    html.classList.toggle('rot', rot);
    const st = html.style;
    st.setProperty('--appW', APP.w + 'px');
    st.setProperty('--appH', APP.h + 'px');
    st.setProperty('--vpW', vw + 'px');
    st.setProperty('--sbar', sbar + 'px');
  };
  // จุดบนจอจริง (clientX/Y) → จุดบนจอเกม (หมุนแล้ว: ซ้ายบนของเกมอยู่มุมขวาบนของจอจริง)
  APP.px = (e) => (APP.rot ? e.clientY : e.clientX);
  APP.py = (e) => (APP.rot ? APP.vw - e.clientX : e.clientY);
  APP.pt = (x, y) => (APP.rot ? [y, APP.vw - x] : [x, y]);
  APP.rect = function (el) {
    const r = el.getBoundingClientRect();
    if (!APP.rot) return r;
    const left = r.top, top = APP.vw - r.right, width = r.height, height = r.width;
    return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top };
  };
  APP.update();
  window.addEventListener('resize', APP.update); // ลงทะเบียนก่อน main.js จึงทำงานก่อนตัวปรับขนาดแคนวาส
  window.addEventListener('orientationchange', () => {
    setTimeout(() => window.dispatchEvent(new Event('resize')), 150); // iOS บางรุ่นบอกขนาดใหม่ช้า
  });

  // ตอนแตะเริ่มเล่น (ต้องมาจากการแตะของผู้เล่น): Android ขอเต็มจอ + ล็อกแนวนอนจริง
  APP.goLandscape = function () {
    if (!APP.phone() || (APP.test && !force && !auto)) return;
    const so = screen.orientation;
    const lock = () => { try { if (so && so.lock) so.lock('landscape').catch(() => {}); } catch (e) { /* ไม่รองรับ */ } };
    if (APP.standalone()) { lock(); return; } // แอปที่ติดตั้งแล้วเต็มจออยู่แล้ว
    if (APP.ios) return; // ไอโฟนไม่มีเต็มจอสำหรับหน้าเว็บ ใช้หมุนด้วย CSS แทน
    const el = document.documentElement;
    const rf = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!rf || document.fullscreenElement || document.webkitFullscreenElement) { lock(); return; }
    try {
      const p = rf.call(el, { navigationUI: 'hide' });
      if (p && p.then) p.then(lock, () => {});
      else lock();
    } catch (e) { /* ไม่ยอมเต็มจอ ก็ใช้หมุนด้วย CSS */ }
  };

  // ---------- ติดตั้งแอป ----------
  const subs = [];
  APP.on = (f) => subs.push(f);
  const emit = () => subs.forEach((f) => { try { f(); } catch (e) { /* */ } });
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // ไม่ให้เบราว์เซอร์ขึ้นแถบติดตั้งเอง ใช้ปุ่มของเกมแทน
    APP.prompt = e;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    APP.prompt = null;
    APP.installed = true;
    emit();
  });
  APP.canInstall = () => !APP.standalone() && !APP.installed;
  // ใช้หน้าติดตั้งของเบราว์เซอร์ (Chrome/Edge/Samsung) · คืนค่า 'accepted' / 'dismissed' / null (ไม่มี)
  APP.install = async function () {
    const p = APP.prompt;
    if (!p) return null;
    APP.prompt = null;
    try {
      await p.prompt();
      const r = await p.userChoice;
      emit();
      return (r && r.outcome) || 'dismissed';
    } catch (e) { emit(); return 'dismissed'; }
  };
  // ลิงก์เปิดหน้านี้ในเบราว์เซอร์จริงจากแอป LINE
  APP.externalURL = () => location.origin + location.pathname + (location.search ? location.search + '&' : '?') + 'openExternalBrowser=1';

  // Service worker: ให้ติดตั้งเป็นแอปได้ และเปิดเล่นได้ตอนเน็ตหลุด (ดึงของใหม่จากเว็บก่อนเสมอ)
  const swOK = /^https:/.test(location.protocol) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if ('serviceWorker' in navigator && swOK && (!APP.test || /[?&]sw=1(&|$)/.test(q))) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }
})();
