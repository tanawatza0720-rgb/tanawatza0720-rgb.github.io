// =============================================================
//  Farm City - บัญชีผู้เล่นและเซฟบนคลาวด์ (ใหม่ใน 0.9)
//  · ไม่ล็อกอิน = เล่นได้ทันที เซฟอยู่ในเบราว์เซอร์นี้เหมือนเดิม
//  · ล็อกอินด้วย Google = เซฟขึ้นคลาวด์ (Supabase) เล่นต่อได้ทุกเครื่อง
//  ใช้ Supabase โปรเจกต์เดียวกับเกมอื่นบน amberlegend.com (บัญชีชุดเดียวกัน)
//  ตารางและสิทธิ์: supabase/farmcity_saves.sql (แต่ละคนอ่าน/เขียนได้เฉพาะเซฟของตัวเอง)
//  กุญแจด้านล่างเป็น publishable key ใส่ในหน้าเว็บได้ · ห้ามใส่ secret / service_role key ในไฟล์นี้เด็ดขาด
//
//  หลักการ: เซฟในเครื่อง (localStorage) ยังเป็นตัวหลักขณะเล่น ไฟล์นี้คอยอัปโหลดขึ้นคลาวด์
//  ทุกแถวบนคลาวด์มีเลขรุ่น rev: อัปโหลดได้เฉพาะเมื่อ rev บนคลาวด์ยังเท่ากับที่เครื่องนี้รู้
//  ถ้าอีกเครื่องเซฟแทรกมาก่อน จะไม่เขียนทับ แต่ถามผู้เล่นว่าจะเล่นเมืองไหนต่อ (อีกเมืองเก็บสำรองไว้ในเครื่อง)
//  ส่วนที่คิดล้วน (hash / fresh / summary / decide) ทดสอบบน Node ได้: node tools/cloud_test.js
// =============================================================
(function (root, factory) {
  const C = factory();
  if (typeof module === 'object' && module.exports) module.exports = C;
  else {
    (root.FC = root.FC || {}).C = C;
    try { C.init(); } catch (e) { C.broken = true; }
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const C = {};
  const CFG = (C.CFG = {
    url: 'https://spkzkwksjweszytkgokx.supabase.co',
    key: 'sb_publishable_FsTybeBpKC_v3gHQ4gnUHA_xhYmbBIt',
    table: 'farmcity_saves',
    every: 60,      // วินาที: ระหว่างเล่น อัปโหลดขึ้นคลาวด์ทุกเท่านี้ (เฉพาะเมื่อเซฟเปลี่ยน)
    bootWait: 6,    // วินาที: ตอนเปิดเกม รอเซฟจากคลาวด์ไม่เกินเท่านี้ แล้วเริ่มด้วยเซฟในเครื่องไปก่อน
    saveV: 4,       // รูปแบบเซฟ (S.v) ที่เกมรุ่นนี้อ่านได้
  });
  const KEY = { auth: 'farmcity_auth_v1', link: 'farmcity_cloud_v1', backup: 'farmcity_save_backup', pending: 'farmcity_login_pending', staleNote: 'farmcity_stale_note' };
  C.KEY = KEY;

  // ---------------- ส่วนคิดล้วน ----------------
  // ลายนิ้วมือของเซฟ (FNV-1a) ไม่นับเวลาเซฟ เพราะเกมเขียน savedAt ใหม่ทุกครั้งแม้ไม่มีอะไรเปลี่ยน
  C.hash = function (str) {
    const s = String(str || '').replace(/"savedAt":\d+/g, '"savedAt":0');
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(16).padStart(8, '0') + s.length.toString(36);
  };
  // ลายนิ้วมือ "สิ่งที่ผู้เล่นทำ" (0.9.2): เงิน XP ของ แปลงที่ปลูก สิ่งก่อสร้าง ถนน โซน ภาษี นโยบาย
  // ไม่นับสิ่งที่เดินเองตามเวลา (นาฬิกาเมือง ของในตลาด ลิ้นชักตลาด คำสั่งซื้อใหม่ ราคา ชาวเมือง
  // และ stats เพราะ stats.sold นับเพิ่มเองทุกครั้งที่ชาวเมืองซื้ออาหาร)
  // ใช้ตัดสินว่าตอนซ่อนหน้าควรอัปโหลดทันทีไหม และตอนเปิดเกมว่าเซฟในเครื่องมีอะไรที่ผู้เล่นทำค้างอยู่ไหม
  C.core = function (s) {
    if (!s || typeof s !== 'object') return '';
    const objs = (Array.isArray(s.objects) ? s.objects : []).map((o) =>
      o && o.type === 'field' ? ['f', o.x, o.y, o.crop || '', o.at || 0] : o ? [o.type, o.x, o.y, o.lvl || 0] : 0);
    const t = s.town || {};
    return C.hash(JSON.stringify([s.coins, s.xp, s.level, s.items, s.barnCap, s.barnUps, s.bought, objs,
      s.paths || null, s.zones || null, t.tax, (s.econ && s.econ.floor) || 0]));
  };
  // เกมใหม่ที่ยังแทบไม่ได้เล่น (ทิ้งได้ไม่เสียดาย)
  C.fresh = function (s) {
    if (!s || typeof s !== 'object') return true;
    const st = s.stats || {}, day = (s.town && s.town.day) || 1;
    return (s.level || 1) <= 1 && !(s.xp > 0) && !(st.harvested > 0) && !(st.ordersDone > 0) && !(st.sold > 0) && day <= 2;
  };
  C.summary = function (s) {
    s = s || {};
    return {
      level: s.level | 0 || 1,
      coins: Math.max(0, Math.floor(s.coins || 0)),
      day: (s.town && s.town.day) | 0 || 1,
      pop: Array.isArray(s.citizens) ? s.citizens.length : 0,
      at: s.savedAt || s.created || 0,
    };
  };
  // a ใหม่กว่า b ไหม ('0.10' > '0.9')
  C.newerVer = function (a, b) {
    const pa = String(a || '0').split('.').map(Number), pb = String(b || '0').split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const x = pa[i] || 0, y = pb[i] || 0;
      if (x !== y) return x > y;
    }
    return false;
  };
  // ตัดสินตอนเปิดเกม (ล็อกอินอยู่): ใช้เซฟไหน
  //   o = { uid, link: {uid, rev, h}, localStr, local, cloud: แถวบนคลาวด์หรือ null, cloudSave, ver }
  //   ผล: insync (ตรงกันแล้ว) · upload {base} (ส่งของในเครื่องขึ้น) · adopt (ใช้ของบนคลาวด์) · ask (ให้ผู้เล่นเลือก) · newer (คลาวด์มาจากเกมรุ่นใหม่กว่า)
  C.decide = function (o) {
    const cloud = o.cloud;
    if (!cloud) return { kind: 'upload', base: 0 };
    if ((cloud.ver && C.newerVer(cloud.ver, o.ver)) || (o.cloudSave && o.cloudSave.v > CFG.saveV)) return { kind: 'newer' };
    const h = o.localStr ? C.hash(o.localStr) : null;
    if (h && cloud.hash === h) return { kind: 'insync' };
    // เซฟในเครื่องคือรุ่นเก่าที่เคยขึ้นคลาวด์แล้ว (อีกเครื่องเล่นต่อจากนั้น) → ใช้ของบนคลาวด์ ไม่มีอะไรหาย
    if (h && Array.isArray(cloud.hist) && cloud.hist.indexOf(h) >= 0) return o.cloudSave ? { kind: 'adopt' } : { kind: 'insync' };
    if (!o.localStr || C.fresh(o.local)) return o.cloudSave ? { kind: 'adopt' } : { kind: 'upload', base: cloud.rev };
    if (!o.cloudSave || C.fresh(o.cloudSave)) return { kind: 'upload', base: cloud.rev };
    const link = o.link && o.link.uid === o.uid ? o.link : null;
    if (link) {
      const pending = h !== link.h; // เซฟในเครื่องเปลี่ยนไปหลังเซฟขึ้นคลาวด์ครั้งล่าสุดไหม
      if (link.rev === cloud.rev) return pending ? { kind: 'upload', base: cloud.rev } : { kind: 'insync' };
      // เปลี่ยนแค่เวลาในเมืองที่เดินเอง (ผู้เล่นไม่ได้ทำอะไรเพิ่ม) ไม่นับว่าค้าง → ใช้ของอีกเครื่องได้เลย ไม่ต้องถาม
      const acted = pending && !(link.c && C.core(o.local) === link.c);
      if (link.rev < cloud.rev && !acted) return { kind: 'adopt' };
    }
    return { kind: 'ask' };
  };

  if (typeof document === 'undefined') return C;

  // ---------------- ส่วนเบราว์เซอร์ ----------------
  const $ = (id) => document.getElementById(id);
  const nowSec = () => Math.floor(Date.now() / 1000);
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };
  const jget = (k) => { try { return JSON.parse(ls.get(k)); } catch (e) { return null; } };
  const SAVE = () => (window.FC && FC.D && FC.D.SAVE_KEY) || 'farmcity_save_v4';
  const OLD = () => (window.FC && FC.D && FC.D.OLD_SAVE_KEY) || 'farmcity_save_v3';
  const VER = () => (window.FC && FC.D && FC.D.VERSION) || '';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Math.floor(n || 0).toLocaleString('en-US');

  let sess = null;        // { at, rt, exp, uid, email, name }
  let state = 'guest';    // guest | boot | ok | saving | error | setup | conflict | newer | reload
  let bootP = null, plan = null, lateRes = null, started = false, late = false;
  let busy = false, lastOk = 0, fails = 0, nextAt = 0, conflictRow = null, acctBox = null, rejectWhy = '';
  let lastCore = null;    // ลายนิ้วมือ "สิ่งที่ผู้เล่นทำ" ของเซฟที่อยู่บนคลาวด์ตอนนี้ (null = ไม่รู้)
  const sent = [];        // ลายนิ้วมือที่เพิ่งส่งขึ้นไป (เผื่อส่งสำเร็จแต่คำตอบหาย)
  const flash = [];       // ข้อความรอแสดงหลังเกมเริ่ม
  C.disabled = location.protocol === 'file:'; // เปิดจากไฟล์ในเครื่อง ล็อกอินไม่ได้ (Google ส่งกลับมาที่ file:// ไม่ได้)

  // ---------------- เริ่มต้น (ทำทันทีตอนโหลดหน้า ระหว่างที่ภาพยังโหลด) ----------------
  C.init = function () {
    if (C.disabled) { bootP = Promise.resolve({ kind: 'guest' }); return; }
    const cb = readCallback();
    let expected = false;
    try { expected = !!sessionStorage.getItem(KEY.pending); sessionStorage.removeItem(KEY.pending); } catch (e) { /* ignore */ }
    if (cb && cb.error) note('เข้าสู่ระบบไม่สำเร็จ ลองกดเข้าสู่ระบบอีกครั้งนะ (' + cb.error + ')', 'warn');
    if (cb && cb.at) {
      saveSess({ at: cb.at, rt: cb.rt, exp: cb.exp });
      C.fromLogin = true;
      C.unexpected = !expected; // token มากับลิงก์ที่ไม่ได้กดเข้าสู่ระบบจากหน้านี้ → ถามยืนยันก่อนใช้
    } else sess = loadSess();
    bootP = sess ? bootCloud().catch(() => ({ kind: 'offline' })) : Promise.resolve({ kind: 'guest' });
  };

  // Google → Supabase ส่งกลับมาที่หน้านี้พร้อม #access_token=...&refresh_token=... (หรือ error)
  function readCallback() {
    const hp = new URLSearchParams(location.hash.replace(/^#/, ''));
    const qp = new URLSearchParams(location.search.replace(/^\?/, ''));
    const has = (p) => p.has('access_token') || p.has('error') || p.has('error_description');
    if (!has(hp) && !has(qp)) return null;
    const p = has(hp) ? hp : qp;
    ['error', 'error_code', 'error_description', 'code', 'state'].forEach((k) => qp.delete(k));
    const rest = qp.toString();
    try { history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '')); } catch (e) { /* ignore */ } // ลบ token ออกจากแถบที่อยู่ทันที
    if (p.get('error') || p.get('error_description')) return { error: (p.get('error_description') || p.get('error')).slice(0, 120) };
    const at = p.get('access_token'), rt = p.get('refresh_token');
    if (!at || !rt) return null;
    return { at, rt, exp: +p.get('expires_at') || nowSec() + (+p.get('expires_in') || 3600) };
  }

  function loadSess() { const s = jget(KEY.auth); return s && s.rt ? s : null; }
  function saveSess(s) { sess = s; if (s) ls.set(KEY.auth, JSON.stringify(s)); else ls.del(KEY.auth); }
  const getLink = () => { const l = jget(KEY.link); return l && sess && l.uid === sess.uid ? l : null; };
  const coreOf = (str) => { try { return C.core(JSON.parse(str)); } catch (e) { return null; } };
  const setLink = (rev, h, str) => {
    const c = str ? coreOf(str) : null;
    if (c) lastCore = c;
    ls.set(KEY.link, JSON.stringify(c ? { uid: sess.uid, rev, h, c } : { uid: sess.uid, rev, h }));
  };
  function backup(from, str) {
    if (str) ls.set(KEY.backup, JSON.stringify({ at: Date.now(), from, uid: sess ? sess.uid : null, data: str }));
  }
  C.backupLocal = (why) => backup('local-' + (why || 'manual'), ls.get(SAVE()));
  // (0.23.2) กู้เมืองสำรองในเครื่องนี้ (เช่น เผลอกด "เริ่มใหม่") · แสดงเฉพาะเมืองที่เล่นไปแล้วจริง และไม่ใช่เมืองเดียวกับตอนนี้
  C.backupInfo = function () {
    const b = jget(KEY.backup);
    if (!b || typeof b.data !== 'string') return null;
    let s = null;
    try { s = JSON.parse(b.data); } catch (e) { return null; }
    if (!s || typeof s !== 'object' || C.fresh(s) || (s.v | 0) > CFG.saveV) return null;
    if (b.uid && sess && sess.uid && b.uid !== sess.uid) return null; // สำรองของบัญชีอื่นในเครื่องเดียวกัน ไม่แสดง
    const cur = ls.get(SAVE()), now = window.FC && FC.G && FC.G.S;
    if (cur && C.hash(cur) === C.hash(b.data)) return null;
    if (now && s.created && now.created === s.created) return null; // เมืองเดียวกับที่เล่นอยู่ (แค่รุ่นเก่ากว่า) ไม่ต้องกู้
    return { at: b.at || 0, from: b.from || '', sum: C.summary(s), name: s.townName || '' };
  };
  // สลับ: เมืองสำรองกลับมาเล่น · เมืองตอนนี้ไปอยู่ในช่องสำรองแทน (กู้อีกครั้งเพื่อสลับกลับได้) · ล็อกอินอยู่ = เซฟขึ้นคลาวด์เองหลังรีเฟรช
  C.restoreBackup = function () {
    const b = jget(KEY.backup);
    if (!b || typeof b.data !== 'string' || !C.backupInfo() || FC.G.isStale()) return false;
    try { FC.G.save(); } catch (e) { /* ignore */ } // เมืองตอนนี้อาจยังไม่เคยเซฟลงเครื่อง (เพิ่งกดเริ่มใหม่) เซฟก่อนสลับ
    const cur = ls.get(SAVE());
    setState('reload');
    FC.G.lockSave(); // กันเกมเซฟเมืองตอนนี้ทับก่อนรีเฟรช
    if (cur) ls.set(KEY.backup, JSON.stringify({ at: Date.now(), from: 'local-swap', uid: sess ? sess.uid : null, data: cur }));
    ls.set(SAVE(), b.data);
    try { location.reload(); } catch (e) { /* ignore */ }
    return true;
  };
  C.signedIn = () => !!(sess && sess.uid);
  C.account = () => (sess && sess.uid ? { name: sess.name || '', email: sess.email || '' } : null); // (0.17) ใช้ที่หน้าแรก
  C.hasSession = () => !!sess; // (0.17) เพิ่งกลับจากหน้า Google: มี token แล้วแต่ยังไม่รู้ชื่อ
  C.ready = () => bootP || Promise.resolve(); // (0.17) หน้าแรกรอผลนี้แล้ววาดใหม่ (ชื่อบัญชี)
  C.state = () => state;

  // ---------------- คุยกับ Supabase ----------------
  async function call(method, path, opt) {
    opt = opt || {};
    const headers = { apikey: CFG.key };
    if (opt.at) headers.Authorization = 'Bearer ' + opt.at;
    if (opt.body != null) headers['Content-Type'] = 'application/json';
    if (opt.prefer) headers.Prefer = opt.prefer;
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tm = ctl ? setTimeout(() => ctl.abort(), opt.timeout || 15000) : 0;
    try {
      const res = await fetch(CFG.url + path, {
        method, headers, body: opt.body == null ? undefined : opt.body, keepalive: !!opt.keepalive,
        signal: ctl ? ctl.signal : undefined, cache: 'no-store', credentials: 'omit',
      });
      const txt = await res.text();
      let data = null;
      try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
      return { ok: res.ok, status: res.status, data };
    } catch (e) {
      // เบราว์เซอร์บางรุ่นส่งแบบ keepalive ที่ต้องถามสิทธิ์ข้ามโดเมนก่อนไม่ได้ → ส่งแบบปกติแทน
      if (opt.keepalive && !opt.retried) return call(method, path, Object.assign({}, opt, { keepalive: false, retried: true }));
      return { ok: false, status: 0, data: null }; // เน็ตหลุด / หมดเวลา
    } finally { if (tm) clearTimeout(tm); }
  }
  function fail(r) {
    const code = (r.data && r.data.code) || '';
    const rej = /farmcity_rejected:(\w+)/.exec((r.data && r.data.message) || '');
    if (rej) return { ok: false, rejected: rej[1] };                                                          // เซิร์ฟเวอร์ตรวจแล้วไม่ผ่าน (กันโกง)
    if (r.status === 404 || /PGRST205|42P01/.test(code)) return { ok: false, setup: true };                 // ยังไม่ได้สร้างตาราง
    if (r.status === 403 && /42501/.test(code)) return { ok: false, setup: true };                         // ยังไม่ได้ตั้งสิทธิ์ตาราง
    if (r.status === 401 || /PGRST30[13]/.test(code)) return { ok: false, auth: true };                    // token หมดอายุ
    return { ok: false, status: r.status };
  }

  // access token ที่ยังไม่หมดอายุ (ต่ออายุเองเมื่อใกล้หมด) · null = หลุดจากระบบ · throw = เน็ตหลุด
  let refreshing = null;
  async function token() {
    if (!sess) return null;
    const disk = loadSess(); // แท็บอื่นอาจต่ออายุไปแล้ว
    if (disk && disk.rt && (!sess.uid || disk.uid === sess.uid) && disk.exp > sess.exp) sess = Object.assign({}, sess, disk);
    if (sess.exp - nowSec() > 90) return sess.at;
    if (!refreshing) refreshing = refresh().finally(() => { refreshing = null; });
    return refreshing;
  }
  async function refresh() {
    const r = await call('POST', '/auth/v1/token?grant_type=refresh_token', { body: JSON.stringify({ refresh_token: sess.rt }), timeout: 10000 });
    if (r.ok && r.data && r.data.access_token) {
      const d = r.data;
      saveSess(Object.assign({}, sess, { at: d.access_token, rt: d.refresh_token || sess.rt, exp: d.expires_at || nowSec() + (d.expires_in || 3600) }));
      return sess.at;
    }
    if (r.status >= 400 && r.status < 500) {
      const disk = loadSess();
      if (disk && disk.rt !== sess.rt && disk.exp - nowSec() > 30) { sess = disk; return sess.at; }
      lost();
      return null;
    }
    const e = new Error('offline');
    e.offline = true;
    throw e;
  }
  // แบบไม่โยน error: string = ใช้ได้ · null = หลุดจากระบบ · undefined = เน็ตหลุด
  async function tokenSafe() { try { return await token(); } catch (e) { return undefined; } }
  function lost() {
    saveSess(null);
    setState('guest');
    note('หลุดจากระบบแล้ว เกมยังเซฟในเครื่องนี้ตามปกติ · เข้าสู่ระบบใหม่ได้ที่ปุ่มตั้งค่า', 'warn');
  }

  async function getRow(full) {
    let at = await tokenSafe();
    if (at === null) return { ok: false, auth: true };
    if (!at) return { ok: false, status: 0 };
    const cols = 'rev,hash,hist,ver,level,coins,day,pop,updated_at' + (full ? ',data' : '');
    const path = '/rest/v1/' + CFG.table + '?select=' + cols + '&user_id=eq.' + encodeURIComponent(sess.uid);
    let r = await call('GET', path, { at, timeout: 12000 });
    if (r.status === 401 && sess) { sess.exp = 0; at = await tokenSafe(); if (at) r = await call('GET', path, { at, timeout: 12000 }); }
    if (r.ok) return { ok: true, row: Array.isArray(r.data) && r.data[0] ? r.data[0] : null };
    return fail(r);
  }

  // ส่งเซฟขึ้น: base 0 = สร้างแถวใหม่ · base N = แก้ได้เฉพาะเมื่อแถวบนคลาวด์ยังเป็นรุ่น N
  async function put(str, base, keepalive, baseHash) {
    const at = await tokenSafe();
    if (at === null) return { ok: false, auth: true };
    if (!at) return { ok: false, status: 0 };
    const h = C.hash(str);
    let s = null;
    try { s = JSON.parse(str); } catch (e) { s = null; }
    const sum = C.summary(s);
    const fields = { hash: h, ver: VER(), level: sum.level, coins: sum.coins, day: sum.day, pop: sum.pop, data: str };
    sent.push(h);
    if (sent.length > 4) sent.shift();
    const isNew = base === 0;
    if (!isNew && baseHash) fields.base_hash = baseHash; // เครื่องนี้เล่นต่อจากรุ่นไหน (เซิร์ฟเวอร์ใช้เทียบตอนตรวจ)
    const body = JSON.stringify(Object.assign(isNew ? { user_id: sess.uid, rev: 1 } : { rev: base + 1 }, fields));
    const ka = !!keepalive && typeof TextEncoder !== 'undefined' && new TextEncoder().encode(body).length < 63000; // ส่งต่อได้แม้ปิดหน้า (จำกัด 64 KB)
    const path = '/rest/v1/' + CFG.table + (isNew ? '?select=rev,updated_at' : '?user_id=eq.' + encodeURIComponent(sess.uid) + '&rev=eq.' + base + '&select=rev,updated_at');
    const r = await call(isNew ? 'POST' : 'PATCH', path, { at, body, prefer: 'return=representation', keepalive: ka });
    if (isNew && r.status === 409) return { ok: false, conflict: true };                    // มีแถวอยู่แล้ว (เครื่องอื่นสร้างไว้)
    if (r.ok && Array.isArray(r.data) && !r.data.length) return { ok: false, conflict: true }; // รุ่นบนคลาวด์ไม่ใช่ N แล้ว
    if (r.ok && Array.isArray(r.data) && r.data[0]) return { ok: true, rev: r.data[0].rev, h, at: Date.parse(r.data[0].updated_at) || Date.now() };
    return fail(r);
  }

  // ---------------- ตอนเปิดเกม: เทียบเซฟในเครื่องกับบนคลาวด์ ----------------
  async function bootCloud() {
    const at = await token();
    if (!at) return { kind: 'guest' };
    if (C.fromLogin || !sess.uid) {
      const u = await call('GET', '/auth/v1/user', { at, timeout: 8000 });
      if (!u.ok || !u.data || !u.data.id) {
        if (u.status === 401 || u.status === 403) { lost(); return { kind: 'guest' }; }
        return { kind: 'offline' };
      }
      const m = u.data.user_metadata || {};
      saveSess(Object.assign({}, sess, { uid: u.data.id, email: u.data.email || m.email || '', name: m.full_name || m.name || '' }));
    }
    const g = await getRow(true);
    if (g.setup) return { kind: 'setup' };
    if (g.auth && !sess) return { kind: 'guest' };
    if (!g.ok) return { kind: 'offline' };
    const localStr = ls.get(SAVE()) || ls.get(OLD());
    let local = null, cloudSave = null;
    try { local = localStr ? JSON.parse(localStr) : null; } catch (e) { local = null; }
    if (g.row) { try { cloudSave = JSON.parse(g.row.data); } catch (e) { cloudSave = null; } }
    const d = C.decide({ uid: sess.uid, link: getLink(), localStr, local, cloud: g.row, cloudSave, ver: VER() });
    return Object.assign(d, { row: g.row, localStr, local, cloudSave });
  }

  // เรียกจาก index.html หลังโหลดภาพเสร็จ: ตัดสินเรื่องเซฟให้จบก่อน แล้วค่อยเริ่มเกม
  C.boot = function (startGame) {
    let went = false, settled = false;
    const go = () => {
      if (went) return;
      went = true;
      hideGate();
      startGame();
    };
    if (C.broken || !bootP) { go(); return; }
    const skip = () => { late = true; go(); };
    const timer = setTimeout(() => { if (!settled) skip(); }, CFG.bootWait * 1000);
    const waitGate = setTimeout(() => { if (!settled && !went) showWaiting(skip); }, 350);
    bootP.then((res) => {
      settled = true;
      clearTimeout(timer);
      clearTimeout(waitGate);
      if (went) { lateRes = res; if (started) handleLate(); return; } // เกมเริ่มไปก่อนแล้ว (เน็ตช้า) → จัดการในเกม
      plan = res;
      if (C.unexpected && sess && sess.uid && res.kind !== 'guest') showConfirm(res, go);
      else apply(res, go);
    }, () => { settled = true; plan = { kind: 'offline' }; go(); });
  };

  function apply(res, go) {
    if (res.kind === 'adopt') { adopt(res.row, res.localStr, res.local); go(); return; }
    if (res.kind === 'ask') { showChoice(res, go); return; }
    go();
  }
  // ใช้เซฟบนคลาวด์: เก็บของในเครื่องสำรองไว้ก่อน แล้วเขียนทับเซฟในเครื่อง (เกมจะโหลดอันนี้)
  function adopt(row, localStr, local) {
    if (localStr && !C.fresh(local) && C.hash(localStr) !== row.hash) backup('local', localStr);
    ls.set(SAVE(), row.data);
    setLink(row.rev, C.hash(row.data), row.data);
    lastOk = Date.parse(row.updated_at) || Date.now();
    plan = { kind: 'adopted', row };
  }

  // ---------------- หลังเกมเริ่ม ----------------
  C.start = function () {
    started = true;
    window.addEventListener('pagehide', () => { sync({ keepalive: true }); }); // ปิดหน้า/ออกจากหน้า: ส่งรอบสุดท้ายเสมอ
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) onHide();
      else if (sess && Date.now() >= nextAt) sync();
    });
    setInterval(() => { if (sess && !document.hidden && Date.now() >= nextAt) sync(); }, 5000);
    flash.splice(0).forEach(([m, k]) => FC.UI.toastQ(m, k));
    if (lateRes) handleLate();
    else afterStart(plan || { kind: sess ? 'offline' : 'guest' });
    try {
      if (sessionStorage.getItem(KEY.staleNote)) {
        sessionStorage.removeItem(KEY.staleNote);
        note('โหลดเมืองล่าสุดจากคลาวด์แล้ว (เมืองในหน้าต่างนี้เป็นรุ่นเก่ากว่า) · เล่นทีละหน้าต่างนะ', 'warn');
      }
    } catch (e) { /* ignore */ }
    const S = FC.G.S;
    if (!S.seenCloud && (sess || (S.seenIntro && !C.disabled))) {
      if (!sess) FC.UI.toastQ('ใหม่! เข้าสู่ระบบด้วย Google ที่ปุ่มตั้งค่า (มุมล่างซ้าย) แล้วเล่นเมืองนี้ต่อได้ทุกเครื่อง');
      S.seenCloud = true;
      FC.G.markDirty();
    }
    paint();
  };

  const who = () => (sess && (sess.name || sess.email)) || 'บัญชี Google';
  function afterStart(p) {
    const k = p.kind;
    if (k === 'guest') { setState('guest'); return; }
    if (k === 'setup') { setState('setup'); note('ยังเซฟขึ้นคลาวด์ไม่ได้: ระบบเซฟออนไลน์ยังตั้งค่าไม่เสร็จ เกมยังเซฟในเครื่องนี้ตามปกติ', 'warn'); return; }
    if (k === 'newer') { setState('newer'); note('บัญชีนี้มีเซฟจากเกมรุ่นใหม่กว่า รีเฟรชหน้าเพื่ออัปเดตเกมก่อนนะ (ระหว่างนี้ยังไม่เซฟขึ้นคลาวด์)', 'warn'); return; }
    if (k === 'offline') { setState('error'); nextAt = Date.now() + 20000; return; }
    if (k === 'adopted') {
      setState('ok');
      note('โหลดเมืองของคุณจากคลาวด์แล้ว · ' + who());
      nextAt = Date.now() + CFG.every * 1000; // เพิ่งได้เมืองจากคลาวด์มา ไม่ต้องรีบส่งกลับ รอรอบปกติ
      return;
    }
    if (k === 'insync') {
      const str = p.localStr || ls.get(SAVE());
      setLink(p.row.rev, C.hash(str), p.row.hash === C.hash(str) ? str : null);
      lastOk = Date.parse(p.row.updated_at) || Date.now();
      setState('ok');
      if (C.fromLogin) note('เข้าสู่ระบบแล้ว · ' + who());
      nextAt = Date.now() + CFG.every * 1000;
      return;
    }
    if (k === 'upload') {
      if (C.fromLogin) note(p.base ? 'เข้าสู่ระบบแล้ว · ' + who() : 'เข้าสู่ระบบแล้ว · กำลังเอาเมืองของคุณขึ้นคลาวด์');
      sync({ base: p.base, first: !p.base });
    }
  }
  // ผลจากคลาวด์มาถึงหลังเกมเริ่มไปแล้ว: ห้ามเปลี่ยนเมืองเงียบ ๆ ให้ผู้เล่นเลือกเอง
  function handleLate() {
    const res = lateRes;
    lateRes = null;
    if (res.kind === 'adopt' || res.kind === 'ask') {
      if (res.row && C.hash(ls.get(SAVE())) === res.row.hash) { afterStart({ kind: 'insync', row: res.row }); return; }
      openConflict(res.row, true);
      return;
    }
    afterStart(res);
  }

  // ---------------- อัปโหลดระหว่างเล่น ----------------
  // ซ่อนหน้า (สลับแท็บ/แอป พับจอ): อัปโหลดทันทีเฉพาะเมื่อผู้เล่นทำอะไรไปตั้งแต่อัปโหลดครั้งก่อน
  // ถ้าแค่เวลาในเมืองเดิน ให้รอรอบปกติ (นาทีละครั้ง) → สลับไปมาถี่ ๆ ไม่ทำให้อัปโหลดถี่ (0.9.2)
  function onHide() {
    if (!started || !sess || !sess.uid || FC.G.isStale()) return;
    try { FC.G.save(); } catch (e) { /* ignore */ }
    const c = coreOf(ls.get(SAVE()));
    if (!c || c !== lastCore || Date.now() >= nextAt) sync({ keepalive: true });
  }
  async function sync(opt) {
    opt = opt || {};
    if (!started || !sess || !sess.uid || busy || state === 'reload' || (FC.V && FC.V.on)) return;
    if (FC.G.isStale()) return; // (0.25.1) มีหน้าต่างเกมที่เปิดทีหลังแล้ว หน้านี้ห้ามส่งเมืองเก่าขึ้นไป
    if (!opt.force && (state === 'conflict' || state === 'setup' || state === 'newer' || state === 'rejected')) return;
    try { FC.G.save(); } catch (e) { /* ignore */ }
    const str = ls.get(SAVE());
    if (!str || str[0] !== '{') return;
    const link = getLink();
    const h = C.hash(str);
    if (opt.base == null && link && link.h === h) {
      if (lastCore === null) lastCore = link.c || coreOf(str);
      nextAt = Date.now() + CFG.every * 1000;
      if (state !== 'ok') setState('ok');
      return;
    }
    const base = opt.base != null ? opt.base : link ? link.rev : 0;
    busy = true;
    setState('saving');
    try {
      const bh = link ? link.h : null;
      let r = await put(str, base, opt.keepalive, bh);
      if (r.auth && sess) { sess.exp = 0; r = await put(str, base, opt.keepalive, bh); }
      if (r.conflict) r = await resolve(str, h, base, bh);
      if (r.ok) {
        setLink(r.rev, r.h, str);
        lastOk = r.at;
        fails = 0;
        nextAt = Date.now() + CFG.every * 1000;
        setState('ok');
        if (opt.first) note('เมืองของคุณขึ้นคลาวด์แล้ว เล่นต่อเครื่องไหนก็ได้');
        if (opt.done) opt.done();
      } else if (r.rejected === 'stale') {
        await takeCloud();
      } else if (r.rejected) {
        rejectWhy = r.rejected;
        setState('rejected');
        openRejected();
      } else if (r.conflict) {
        // เปิดหน้าเลือกเมืองแล้วใน resolve
      } else if (r.setup) {
        setState('setup');
        note('ยังเซฟขึ้นคลาวด์ไม่ได้: ระบบเซฟออนไลน์ยังตั้งค่าไม่เสร็จ เกมยังเซฟในเครื่องนี้ตามปกติ', 'warn');
      } else if (sess) {
        fails++;
        nextAt = Date.now() + Math.min(300, 15 * Math.pow(2, fails - 1)) * 1000;
        setState('error');
        if (fails === 3) note('ยังเซฟขึ้นคลาวด์ไม่ได้ (เน็ตหลุดหรือเปล่า?) เกมยังเซฟในเครื่องนี้อยู่ จะลองใหม่เอง', 'warn');
      }
    } catch (e) {
      fails++;
      nextAt = Date.now() + Math.min(300, 15 * Math.pow(2, fails - 1)) * 1000;
      if (sess) setState('error');
    } finally { busy = false; }
  }
  // อัปโหลดไม่ผ่านเพราะรุ่นบนคลาวด์เปลี่ยน: เช็กก่อนว่าเป็นเพราะรอบก่อนส่งสำเร็จแต่คำตอบหายหรือเปล่า
  async function resolve(str, h, base, bh) {
    const g = await getRow(false);
    if (!g.ok) return g;
    if (!g.row) return base ? put(str, 0) : { ok: false, status: 0 };          // แถวหายไป → สร้างใหม่
    if (g.row.hash === h) return { ok: true, rev: g.row.rev, h, at: Date.parse(g.row.updated_at) || Date.now() };
    if (sent.indexOf(g.row.hash) >= 0) return put(str, g.row.rev, false, g.row.hash); // ของเราเองที่ส่งไปก่อนหน้า (สำเร็จแต่คำตอบหาย)
    if (g.row.ver && C.newerVer(g.row.ver, VER())) { setState('newer'); return { ok: false, conflict: true }; }
    openConflict(g.row, false);
    return { ok: false, conflict: true };
  }

  // (0.25.1) เซิร์ฟเวอร์บอกว่าเมืองในเครื่องนี้เป็นรุ่นเก่ากว่าบนคลาวด์ (นาฬิกาเมืองถอยหลัง ทั้งที่บอกว่าเล่นต่อจากรุ่นล่าสุด)
  // = หน้าต่างเก่าที่ค้างไว้เขียนทับเซฟในเครื่อง → ใช้เมืองบนคลาวด์ (เก็บของในเครื่องสำรองไว้ 1 ชุด) แล้วรีเฟรช
  async function takeCloud() {
    const g = await getRow(true);
    if (!g.ok || !g.row) { fails++; nextAt = Date.now() + 30000; setState('error'); return; }
    backup('local-stale', ls.get(SAVE()));
    setState('reload');
    FC.G.lockSave();
    ls.set(SAVE(), g.row.data);
    setLink(g.row.rev, C.hash(g.row.data), g.row.data);
    try { sessionStorage.setItem(KEY.staleNote, '1'); } catch (e) { /* ignore */ }
    location.reload();
  }

  C.syncNow = (o) => sync(o || {});
  // (0.20) อันดับ GDP: ทุกคนดูได้ · ล็อกอินอยู่ได้แถวของตัวเองด้วย · คืน { ok, rows } หรือ { ok: false, offline | setup | ... }
  C.ranking = async function (n) {
    let at = null;
    try { at = sess ? await token() : null; } catch (e) { at = null; }
    const r = await call('POST', '/rest/v1/rpc/farmcity_ranking', { at, body: JSON.stringify({ n: n || 20 }), timeout: 10000 });
    if (r.ok && Array.isArray(r.data)) return { ok: true, rows: r.data };
    if (r.status === 0) return { ok: false, offline: true };
    return fail(r);
  }; // เซฟขึ้นคลาวด์ทันที (ใช้ทดสอบ / ปุ่มลองอีกครั้ง)
  // (0.24) แวะดูเมืองเพื่อน: เปิดเมืองจากรหัสในหน้าอันดับ / กดถูกใจ · ต้องล็อกอิน · คืน { ok, ... } หรือ { ok: false, why | offline | auth | setup }
  async function rpcAuth(fn, args, timeout) {
    let at = null;
    try { at = sess ? await token() : null; } catch (e) { return { ok: false, offline: true }; }
    if (!at) return { ok: false, auth: true };
    const r = await call('POST', '/rest/v1/rpc/' + fn, { at, body: JSON.stringify(args), timeout: timeout || 15000 });
    if (r.ok && r.data && typeof r.data === 'object') return r.data;
    if (r.status === 0) return { ok: false, offline: true };
    return fail(r);
  }
  C.peek = (code) => rpcAuth('farmcity_peek', { code }, 30000);
  C.like = (code) => rpcAuth('farmcity_like', { code });
  // (0.22) ชาวเมือง AI: เรียก Edge Function farmcity-ai (คีย์ Gemini อยู่บนเซิร์ฟเวอร์) · ต้องล็อกอิน
  //   คืนผลจากเซิร์ฟเวอร์ { ok, json, usage, left } หรือ { ok: false, offline | auth | setup | why }
  C.ai = async function (body, timeout) {
    let at = null;
    try { at = sess ? await token() : null; } catch (e) { return { ok: false, offline: true }; }
    if (!at) return { ok: false, auth: true };
    const r = await call('POST', '/functions/v1/farmcity-ai', { at, body: JSON.stringify(body), timeout: timeout || 60000 });
    if (r.status === 0) return { ok: false, offline: true };
    if (r.status === 404) return { ok: false, setup: true }; // ยังไม่ได้ติดตั้ง Edge Function
    if (r.status === 401) return { ok: false, auth: true };
    if (r.data && typeof r.data === 'object') return r.data;
    return { ok: false, status: r.status };
  };

  // ---------------- ล็อกอิน / ออกจากระบบ ----------------
  C.signIn = function () {
    if (C.disabled) return;
    try { sessionStorage.setItem(KEY.pending, String(Date.now())); } catch (e) { /* ignore */ }
    try { FC.G.save(); } catch (e) { /* ignore */ }
    const back = location.origin + location.pathname.replace(/index\.html$/, '');
    FC.UI.toast('กำลังไปหน้าเข้าสู่ระบบ Google...');
    location.href = CFG.url + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(back) + '&prompt=select_account';
  };
  C.signOut = async function () {
    if (!sess) return;
    if (state !== 'conflict' && state !== 'newer' && state !== 'setup') await sync();
    const at = sess.at;
    saveSess(null);
    conflictRow = null;
    setState('guest');
    call('POST', '/auth/v1/logout?scope=local', { at, timeout: 5000 }); // ยกเลิกการล็อกอินของเครื่องนี้ (ไม่ต้องรอ)
    FC.UI.toast('ออกจากระบบแล้ว เมืองนี้ยังเล่นต่อในเครื่องนี้ได้');
  };

  // ---------------- หน้าจอ ----------------
  const ICONS = {};
  function iconURL(id) {
    const u = FC.UI && FC.UI.icon ? FC.UI.icon(id) : '';
    if (u) return u;
    if (!ICONS[id] && FC.R && FC.R.drawIcon) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      FC.R.drawIcon(c.getContext('2d'), id, 128);
      ICONS[id] = c.toDataURL();
    }
    return ICONS[id] || '';
  }
  C.iconURL = (id) => iconURL(id);
  function ago(ms) {
    if (!ms) return '-';
    const s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 60) return 'เมื่อสักครู่';
    if (s < 3600) return Math.floor(s / 60) + ' นาทีที่แล้ว';
    if (s < 86400) return Math.floor(s / 3600) + ' ชั่วโมงที่แล้ว';
    const d = new Date(ms);
    return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  }
  function choiceHTML(L, R, intro) {
    const card = (id, ic, title, s, when) =>
      `<div class="copt"><img src="${iconURL(ic)}" alt=""><b>${title}</b>` +
      `<div class="cstats">เลเวล ${s.level} · วันที่ ${s.day}<br>เหรียญ ${fmt(s.coins)} · ชาวเมือง ${s.pop} คน</div>` +
      `<small>${when}</small><button class="btn green" id="${id}">เล่นเมืองนี้</button></div>`;
    return `<p class="hint boxed">${intro}</p><div class="cchoice">` +
      card('pickLocal', 'device', 'ในเครื่องนี้', L, 'เล่นล่าสุด ' + ago(L.at)) +
      card('pickCloud', 'cloud', 'บนคลาวด์', R, 'เซฟล่าสุด ' + ago(R.at)) +
      '</div><p class="hint">เมืองที่ไม่ได้เลือกจะเก็บสำรองไว้ในเครื่องนี้ 1 ชุด เผื่ออยากกู้คืน</p>';
  }
  const rowSum = (row, save) => Object.assign(C.summary(save), save ? {} : { level: row.level || 1, coins: row.coins || 0, day: row.day || 1, pop: row.pop || 0 }, { at: Date.parse(row.updated_at) || 0 });

  // หน้าคั่นก่อนเริ่มเกม (สีเดียวกับหน้าโหลด)
  let gateEl = null;
  function gate(html) {
    if (!gateEl) {
      gateEl = document.createElement('div');
      gateEl.id = 'gate';
      document.body.appendChild(gateEl);
    }
    gateEl.innerHTML = html;
    return gateEl;
  }
  function hideGate() {
    if (!gateEl) return;
    const g = gateEl;
    gateEl = null;
    g.classList.add('hide');
    setTimeout(() => g.remove(), 450);
  }
  function showWaiting(skip) {
    gate('<div class="load-box"><div class="load-title">Farm City</div><div class="load-text">กำลังโหลดเมืองของคุณจากคลาวด์...</div>' +
      '<button class="btn ghost sm" id="gateSkip">เล่นในเครื่องนี้ไปก่อน</button></div>');
    const b = $('gateSkip');
    b.onclick = skip;
    setTimeout(() => { if (b.isConnected) b.classList.add('show'); }, 2500);
  }
  function showConfirm(res, go) {
    gate(`<div class="gate-card"><div class="ribbon">เข้าสู่ระบบ</div><div class="acct-confirm"><img src="${iconURL('cloud')}" alt="">` +
      `<p>เข้าสู่ระบบด้วยบัญชีนี้ใช่ไหม?</p><b>${esc(sess.name || sess.email)}</b><small>${esc(sess.email || '')}</small></div>` +
      '<div class="center gate-btns"><button class="btn green" id="cfYes">ใช่ เล่นต่อด้วยบัญชีนี้</button><button class="btn ghost" id="cfNo">ไม่ใช่</button></div></div>');
    $('cfYes').onclick = () => apply(res, go);
    $('cfNo').onclick = () => { saveSess(null); plan = { kind: 'guest' }; go(); };
  }
  function showChoice(res, go) {
    const L = C.summary(res.local), R = rowSum(res.row, res.cloudSave);
    gate('<div class="gate-card"><div class="ribbon">เลือกเมืองที่จะเล่นต่อ</div>' +
      choiceHTML(L, R, `บัญชี <b>${esc(who())}</b> มีเมืองบนคลาวด์อยู่แล้ว และในเครื่องนี้ก็มีอีกเมือง เลือกเมืองที่จะเล่นต่อได้เลย`) + '</div>');
    $('pickLocal').onclick = () => { backup('cloud', res.row.data); plan = { kind: 'upload', base: res.row.rev }; go(); };
    $('pickCloud').onclick = () => { adopt(res.row, res.localStr, res.local); go(); };
  }

  // หน้าเลือกเมืองระหว่างเล่น (อีกเครื่องเซฟแทรกมา หรือคลาวด์ตอบช้ากว่าที่เกมเริ่ม)
  function openConflict(row, atBoot) {
    conflictRow = row;
    setState('conflict');
    whenFree('cloud', () => { if (state === 'conflict') C.openChoice(atBoot); });
  }
  // เปิดหน้าต่างของระบบคลาวด์เมื่อไม่มีหน้าต่างอื่นค้างอยู่ (ไม่ทับหน้าแนะนำ/เลเวลอัปที่ผู้เล่นกำลังอ่าน)
  let freeTimer = 0;
  function whenFree(kind, fn) {
    clearInterval(freeTimer);
    const tryOpen = () => {
      if (FC.UI.panelOpen() && FC.UI.panelKind() !== kind) return false;
      clearInterval(freeTimer);
      fn();
      return true;
    };
    if (!tryOpen()) freeTimer = setInterval(tryOpen, 500);
  }
  C.openChoice = function (atBoot) {
    const row = conflictRow;
    if (!row) return;
    let L = C.summary(FC.G.S);
    const R = rowSum(row, null);
    const intro = atBoot
      ? `บัญชี <b>${esc(who())}</b> มีเมืองบนคลาวด์ที่ไม่ตรงกับในเครื่องนี้ เลือกเมืองที่จะเล่นต่อได้เลย`
      : `ระหว่างที่เล่นอยู่ มีอีกเครื่องเซฟเมืองของบัญชี <b>${esc(who())}</b> ขึ้นคลาวด์ เลือกเมืองที่จะเล่นต่อได้เลย`;
    FC.UI.openPanel('cloud', 'เลือกเมืองที่จะเล่นต่อ', (body) => {
      L = C.summary(FC.G.S);
      body.innerHTML = choiceHTML(L, R, intro);
      $('pickLocal').onclick = () => pick('local');
      $('pickCloud').onclick = () => pick('cloud');
    }, false);
  };
  async function pick(which) {
    ['pickLocal', 'pickCloud'].forEach((id) => { const b = $(id); if (b) b.disabled = true; });
    const g = await getRow(true);
    if (!g.ok) {
      ['pickLocal', 'pickCloud'].forEach((id) => { const b = $(id); if (b) b.disabled = false; });
      FC.UI.toast('ต่อคลาวด์ไม่ได้ ลองใหม่อีกครั้งนะ', 'warn');
      return;
    }
    const row = g.row;
    if (which === 'cloud' && row) {
      backup('local', ls.get(SAVE()));
      setState('reload');
      FC.G.lockSave();                       // กันเกมเซฟทับก่อนรีเฟรช
      ls.set(SAVE(), row.data);
      setLink(row.rev, C.hash(row.data), row.data);
      location.reload();
      return;
    }
    if (row) backup('cloud', row.data);
    conflictRow = null;
    FC.UI.closePanel();
    setState('saving');
    sync({ base: row ? row.rev : 0, force: true, done: () => FC.UI.toast('เล่นเมืองในเครื่องนี้ต่อ และเซฟขึ้นคลาวด์แล้ว') });
  }

  // ---------------- เซฟไม่ผ่านการตรวจกันโกงของเซิร์ฟเวอร์ ----------------
  const WHY = { coins: 'เงิน', xp: 'XP', level: 'เลเวล', barn: 'ความจุโกดัง', items: 'ของในโกดัง', market: 'ของในตลาด', pop: 'จำนวนชาวเมือง', time: 'เวลาในเกม', format: 'รูปแบบเซฟ', stale: 'เวลาในเมือง' };
  function openRejected() {
    whenFree('cloudbad', () => { if (state === 'rejected') C.openRejected(); });
  }
  C.openRejected = async function () {
    const g = await getRow(false);
    const row = g.ok ? g.row : null;
    FC.UI.openPanel('cloudbad', 'เซฟไม่ผ่านการตรวจ', (body) => {
      const what = WHY[rejectWhy] || 'ตัวเลข';
      let h = `<p class="hint boxed">${what}ในเมืองนี้ผิดปกติ (เพิ่มเร็วเกินกว่าที่เล่นได้จริง หรือไม่ตรงกับกติกาเกม) เซิร์ฟเวอร์จึงไม่บันทึกเซฟนี้ขึ้นคลาวด์</p>`;
      if (row) {
        const R = rowSum(row, null);
        h += `<div class="card row"><img class="big" src="${iconURL('cloud')}" alt=""><div class="grow1"><b>เมืองล่าสุดบนคลาวด์</b>` +
          `<small>เลเวล ${R.level} · วันที่ ${R.day} · เหรียญ ${fmt(R.coins)} · ชาวเมือง ${R.pop} คน · เซฟเมื่อ ${ago(R.at)}</small></div></div>` +
          '<div class="center"><button class="btn green big" id="pickCloud">เล่นเมืองบนคลาวด์ต่อ</button></div>';
      } else {
        h += '<div class="center"><button class="btn green big" id="rejNew">เริ่มเมืองใหม่</button></div>';
      }
      h += '<p class="hint">ถ้าเล่นเมืองนี้ต่อ จะเซฟอยู่ในเครื่องนี้อย่างเดียว ไม่ขึ้นคลาวด์ · เมืองนี้จะเก็บสำรองไว้ในเครื่อง 1 ชุด</p>';
      body.innerHTML = h;
      const pc = $('pickCloud');
      if (pc) pc.onclick = () => pick('cloud');
      const nw = $('rejNew');
      if (nw) nw.onclick = () => {
        backup('local-rejected', ls.get(SAVE()));
        FC.UI.closePanel();
        FC.G.reset();
        setState('saving');
        sync({ force: true, base: 0 });
      };
    }, false);
  };

  // การ์ดบัญชีในหน้าตั้งค่า
  function statusLine() {
    switch (state) {
      case 'saving': return { t: 'กำลังเซฟขึ้นคลาวด์...', c: '' };
      case 'ok': return { t: lastOk ? 'เซฟบนคลาวด์แล้ว · ' + ago(lastOk) : 'เชื่อมต่อคลาวด์แล้ว', c: 'ok' };
      case 'error': return { t: 'ยังเซฟขึ้นคลาวด์ไม่ได้ (เน็ตหลุด?) จะลองใหม่เอง', c: 'bad', b: '<button class="btn yellow sm" id="acctRetry">ลองอีกครั้ง</button>' };
      case 'setup': return { t: 'ระบบเซฟออนไลน์ยังตั้งค่าไม่เสร็จ เกมยังเซฟในเครื่องนี้', c: 'bad', b: '<button class="btn yellow sm" id="acctRetry">ลองอีกครั้ง</button>' };
      case 'conflict': return { t: 'เซฟในเครื่องกับบนคลาวด์ไม่ตรงกัน', c: 'bad', b: '<button class="btn yellow sm" id="acctPick">เลือกเมือง</button>' };
      case 'newer': return { t: 'บัญชีนี้มีเซฟจากเกมรุ่นใหม่กว่า รีเฟรชหน้าก่อนนะ', c: 'bad', b: '<button class="btn yellow sm" id="acctReload">รีเฟรช</button>' };
      case 'rejected': return { t: 'เซฟในเครื่องไม่ผ่านการตรวจ จึงไม่ได้บันทึกขึ้นคลาวด์', c: 'bad', b: '<button class="btn yellow sm" id="acctFix">ดูวิธีแก้</button>' };
      default: return { t: 'กำลังเชื่อมต่อ...', c: '' };
    }
  }
  C.renderAccount = function (box) {
    acctBox = box;
    if (!box) return;
    const ic = iconURL('cloud');
    if (!C.signedIn()) {
      box.innerHTML = `<div class="card row acct"><img class="big" src="${ic}" alt=""><div class="grow1"><b>เซฟบนคลาวด์</b>` +
        `<small>${C.disabled ? 'เข้าสู่ระบบได้เมื่อเล่นบนเว็บ amberlegend.com/farmcity' : 'ยังไม่ได้เข้าสู่ระบบ · ตอนนี้เซฟอยู่ในเบราว์เซอร์นี้เท่านั้น'}</small></div>` +
        `<button class="btn green" id="acctIn"${C.disabled ? ' disabled' : ''}>เข้าด้วย Google</button></div>` +
        (C.disabled ? '' : '<p class="hint acct-hint">เข้าสู่ระบบแล้ว เมืองในเครื่องนี้จะขึ้นคลาวด์ให้เอง เล่นต่อได้ทั้งคอมและมือถือ</p>');
      const b = $('acctIn');
      if (b) b.onclick = () => C.signIn();
      return;
    }
    const st = statusLine();
    box.innerHTML = `<div class="card row acct"><img class="big" src="${ic}" alt=""><div class="grow1"><b>${esc(who())}</b>` +
      (sess.email && sess.name ? `<small>${esc(sess.email)}</small>` : '') +
      `<small class="cst ${st.c}">${st.t}</small></div><div class="acct-btns">${st.b || ''}<button class="btn ghost sm" id="acctOut">ออกจากระบบ</button></div></div>`;
    $('acctOut').onclick = () => C.signOut();
    const rt = $('acctRetry');
    if (rt) rt.onclick = () => { fails = 0; if (state === 'setup') setState('error'); sync({ force: true }); };
    const pk = $('acctPick');
    if (pk) pk.onclick = () => C.openChoice(false);
    const rl = $('acctReload');
    if (rl) rl.onclick = () => location.reload();
    const fx = $('acctFix');
    if (fx) fx.onclick = () => C.openRejected();
  };

  function setState(s) {
    state = s;
    paint();
    if (acctBox && acctBox.isConnected) C.renderAccount(acctBox);
  }
  // จุดสีบนปุ่มตั้งค่า: เขียว = เซฟบนคลาวด์ได้ · ส้ม = มีเรื่องต้องดู
  function paint() {
    const b = $('btnSettings');
    if (!b) return;
    const on = C.signedIn();
    b.classList.toggle('cloud-ok', on && (state === 'ok' || state === 'saving'));
    b.classList.toggle('cloud-warn', on && /error|setup|conflict|newer|rejected/.test(state));
  }
  function note(msg, kind) {
    if (started && FC.UI && FC.UI.toastQ) FC.UI.toastQ(msg, kind);
    else flash.push([msg, kind]);
  }

  return C;
});
