// =============================================================
//  Farm City - แวะดูเมืองเพื่อน (ใหม่ใน 0.24)
//  หน้าอันดับ → แตะ "ไปดู" → C.peek(code) ได้เซฟของเพื่อน (เซิร์ฟเวอร์ตัด S.ai ออกแล้ว)
//  → เซฟเมืองตัวเอง ล็อกการเซฟ เก็บเซฟเพื่อนไว้ใน sessionStorage แล้วรีเฟรชหน้า
//  → ตอนเปิดหน้า: G.init โหลดเมืองเพื่อนแทน (game.js load) · ไม่เริ่มคลาวด์/สอนเล่น/AI · เวลาในเมืองหยุด
//    (ชาวเมืองยังเดินไปมา) · แตะได้แค่ชาวเมือง เลื่อน/ซูมจอได้ · แก้อะไรไม่ได้ และไม่มีอะไรถูกเซฟ
//  → "กลับเมืองฉัน" = ลบเซฟเพื่อนออกจาก sessionStorage แล้วรีเฟรช (เมืองตัวเองอยู่ใน localStorage ไม่ถูกแตะ)
//     แล้วเปิดหน้าอันดับให้อีกครั้ง
//  ทดสอบ: tools/visit_browser_test.py · ฝั่งเซิร์ฟเวอร์: tools/visit_test.js
// =============================================================
(function () {
  const FC = window.FC;
  const V = (FC.V = {});
  const KEY = 'farmcity_visit', BACK = 'farmcity_after_visit';
  const ss = {
    get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { sessionStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Math.floor(Number(n) || 0).toLocaleString('en-US');

  let info = null;
  try { const raw = ss.get(KEY); info = raw ? JSON.parse(raw) : null; } catch (e) { info = null; }
  if (info && !(info.data && typeof info.data === 'object')) { info = null; ss.del(KEY); }
  V.on = !!info;
  V.info = () => info;
  // กลับมาจากเมืองเพื่อน: ข้ามหน้าแรก แล้วเปิดหน้าอันดับให้ (ใช้ครั้งเดียว)
  V.afterVisit = (() => { const v = ss.get(BACK); ss.del(BACK); return v; })();

  // game.js load() เรียกตอนเริ่มเกม: เซฟของเพื่อน (สำเนา) หรือ null
  V.save = function () {
    if (!V.on) return null;
    const s = info.data;
    if (!(s && s.v === 4 && Array.isArray(s.objects) && s.town && Array.isArray(s.citizens))) return null;
    return JSON.parse(JSON.stringify(s));
  };

  // เปิดไม่สำเร็จ (เซฟเสีย / เกมพัง) → กลับเมืองตัวเอง
  V.abort = function (why) {
    ss.del(KEY);
    ss.set(BACK, 'fail:' + (why || ''));
    location.reload();
  };

  let going = false;
  // จากหน้าอันดับ: row = { code, name, ... }
  V.go = async function (row) {
    const C = FC.C, UI = FC.UI, G = FC.G;
    if (going || !row || !row.code) return;
    if (!C || !C.signedIn || !C.signedIn()) { UI.toast('เข้าสู่ระบบด้วย Google ก่อน ถึงจะไปดูเมืองของคนอื่นได้', 'warn'); return; }
    going = true;
    UI.toast(`กำลังไปเมือง ${row.name || ''}...`);
    let r = null;
    try { r = await C.peek(row.code); } catch (e) { r = { ok: false, offline: true }; }
    going = false;
    if (!r || !r.ok) {
      const why = r && (r.why || (r.offline ? 'offline' : r.auth ? 'auth' : ''));
      UI.toast(why === 'gone' ? 'เมืองนี้ไม่อยู่ในอันดับแล้ว (ไม่ได้เล่นเกิน 30 วัน) ลองรีเฟรชหน้าอันดับ'
        : why === 'auth' ? 'หลุดจากระบบ เข้าสู่ระบบใหม่ที่ปุ่มตั้งค่าก่อนนะ'
        : why === 'offline' ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'
        : 'เปิดเมืองนี้ไม่ได้ ลองใหม่ภายหลัง', 'warn');
      return;
    }
    if (r.ver && C.newerVer && C.newerVer(r.ver, FC.D.VERSION)) { UI.toast('เมืองนี้เล่นบนเกมรุ่นใหม่กว่า รีเฟรชหน้าเพื่ออัปเดตเกมก่อนนะ', 'warn'); return; }
    const pack = { code: r.code || row.code, name: r.name || row.name, level: r.level, pop: r.pop, gdp7: r.gdp7, rank: row.rank,
      likes: Number(r.likes) || 0, visits: Number(r.visits) || 0, liked: !!r.liked, self: !!r.self, at: r.at, data: r.data };
    G.save();                 // เซฟเมืองตัวเองก่อนออก
    if (!ss.set(KEY, JSON.stringify(pack))) { UI.toast('เครื่องนี้เก็บข้อมูลเมืองเพื่อนไม่ได้ (ที่เก็บของเบราว์เซอร์เต็ม)', 'warn'); return; }
    G.lockSave();             // กันเกมเซฟทับระหว่างรีเฟรช
    location.reload();
  };

  V.back = function () {
    ss.del(KEY);
    ss.set(BACK, 'rank');
    location.reload();
  };

  let liking = false;
  V.like = async function () {
    if (!V.on || info.liked || info.self || liking) return;
    liking = true;
    paint();
    let r = null;
    try { r = await FC.C.like(info.code); } catch (e) { r = { ok: false, offline: true }; }
    liking = false;
    if (r && r.ok) {
      info.liked = true;
      info.likes = Number(r.likes) || info.likes + 1;
      ss.set(KEY, JSON.stringify(info));
      FC.A.coin();
      FC.UI.toast(`ถูกใจเมือง ${info.name} แล้ว`);
    } else FC.UI.toast(r && r.why === 'gone' ? 'เมืองนี้ไม่อยู่ในอันดับแล้ว' : 'กดถูกใจไม่สำเร็จ ลองใหม่อีกครั้ง', 'warn');
    paint();
  };

  function paint() {
    const bar = document.getElementById('visitBar');
    if (!bar || !info) return;
    const lb = document.getElementById('vLike');
    lb.disabled = info.liked || info.self || liking;
    lb.classList.toggle('done', !!info.liked);
    document.getElementById('vLikeText').textContent = info.self ? 'เมืองของท่าน' : info.liked ? 'ถูกใจแล้ว' : liking ? 'กำลังส่ง...' : 'ถูกใจ';
    document.getElementById('vLikeN').textContent = fmt(info.likes);
  }

  // หลัง G.init / UI.init / M.start (index.html): แถบด้านล่าง + ซ่อนปุ่มที่ใช้แก้เมือง
  V.mount = function () {
    const UI = FC.UI, D = FC.D;
    document.body.classList.add('visiting');
    // เสียง: ใช้ค่าของเมืองตัวเอง ไม่ใช่ของเพื่อน
    try { const own = JSON.parse(localStorage.getItem(D.SAVE_KEY) || 'null'); FC.A.on = own ? own.sound !== false : true; } catch (e) { FC.A.on = true; }
    const bar = document.createElement('div');
    bar.id = 'visitBar';
    const sub = [info.rank ? 'อันดับ ' + info.rank : '', 'เลเวล ' + (info.level || 1), 'ชาวเมือง ' + fmt(info.pop) + ' คน', 'GDP ' + fmt(info.gdp7)].filter(Boolean).join(' · ');
    bar.innerHTML = `<div class="vinfo"><small>กำลังดูเมืองของเพื่อน</small><b>${esc(info.name)}</b><small>${sub}</small></div>` +
      `<button class="btn yellow sm" id="vLike"><img class="mini" src="${UI.icon ? UI.icon('heart') : ''}" alt=""><span id="vLikeText">ถูกใจ</span> <span class="vn" id="vLikeN">0</span></button>` +
      `<button class="btn green sm" id="vBack">กลับเมืองฉัน</button>`;
    document.body.appendChild(bar);
    document.getElementById('vLike').onclick = () => { FC.A.click(); V.like(); };
    document.getElementById('vBack').onclick = () => { FC.A.click(); V.back(); };
    paint();
    UI.toast(`มาเที่ยว ${info.name} แล้ว · ดูได้อย่างเดียว แตะชาวเมืองดูว่าพูดอะไร`);
  };

  // กลับมาจากเมืองเพื่อน: เปิดหน้าอันดับให้อีกครั้ง (หลังเกมเริ่มและไม่มีหน้าต่างอื่นค้าง)
  V.reopen = function () {
    const a = V.afterVisit;
    if (!a) return;
    if (/^fail/.test(a)) { setTimeout(() => FC.UI.toast('เปิดเมืองเพื่อนไม่สำเร็จ กลับมาที่เมืองของท่านแล้ว', 'warn'), 600); return; }
    let n = 0;
    const tryOpen = () => {
      if (FC.UI.panelOpen && FC.UI.panelOpen()) { if (++n < 20) setTimeout(tryOpen, 500); return; }
      FC.UI.openRank();
    };
    setTimeout(tryOpen, 400);
  };
})();
