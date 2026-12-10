// =============================================================
//  Farm City - แกนเศรษฐกิจ (ไม่แตะหน้าจอเลย)
//  รันได้ทั้งในเบราว์เซอร์และบนเซิร์ฟเวอร์ Node.js เพื่อเตรียมเล่นหลายคนในอนาคต
//
//  - ชาวนา AI มีที่ดินทำกินของตัวเอง ทุกเช้าตัดสินใจเองว่าจะปลูกอะไร (ดูราคา + นิสัย)
//  - ราคาตลาดลอยตัว: ของล้นตลาด = ราคาตก, ของขาดตลาด = ราคาพุ่ง (วัฏจักรใยแมงมุม แบบชีวิตจริง)
//  - ชาวเมืองซื้อของชาวนาก่อน ของในตลาดของรัฐเป็นของสำรองเติมส่วนที่ขาด
//  - เครื่องมือของรัฐ: กระดานราคากลาง, สหกรณ์การเกษตร, รับซื้อผลผลิตส่วนเกิน (ประกันราคา)
//  ทุกอย่างคิดเป็นตัวเลขแน่นอน (สุ่มด้วย seed ในเซฟ) ส่วน AI จะใช้แค่พูดอธิบายเหตุผลทีหลัง
// =============================================================
(function (root, factory) {
  const E = factory();
  if (typeof module === 'object' && module.exports) module.exports = E;
  else { root.FC = root.FC || {}; root.FC.E = E; }
})(typeof self !== 'undefined' ? self : this, function () {
  const E = {};

  // ---------------- ตัวเลขสมดุล (ปรับที่นี่) ----------------
  E.CFG = {
    // v = มูลค่าผลผลิตต่อแปลงต่อวันที่ราคาปกติ (ผลผลิต = v ÷ ราคาปกติ) ทุกพืชคุ้มพอ ๆ กัน
    //     ชาวนาจึงเลือกจาก "ราคาตอนนี้เทียบกับปกติ" เหมือนชีวิตจริง
    // pref = ความนิยม (ชาวเมืองกินพืชหลักราคาถูกมากกว่า)
    crops: {
      wheat:     { v: 12,   pref: 1.0 },
      corn:      { v: 12.3, pref: 0.55 },
      carrot:    { v: 12.6, pref: 0.25 },
      soybean:   { v: 12.9, pref: 0.15 },
      sugarcane: { v: 13.2, pref: 0.08 },
      // (0.13) ฝ้าย: ชาวเมืองไม่กิน (pref 0) ความต้องการมาจากโรงทอผ้าอย่างเดียว · ไม่มีโรงทอผ้า = ราคาต่ำสุด ชาวนาไม่ปลูก
      cotton:    { v: 13.5, pref: 0 },
      coffee:    { v: 13.8, pref: 0.06 }, // (0.27) กาแฟ
      // (0.15) ของจากสัตว์ (คนเลี้ยงคนละ 1 คอก): มูลค่าต่อคอกต่อวัน ≈ 1.6 แปลง · ค่าอาหารสัตว์ = seedShare ของมูลค่า
      egg:       { v: 19,   pref: 0.35 },
      pork:      { v: 19.5, pref: 0.25 },
      fish:      { v: 19.2, pref: 0.28 },
      milk:      { v: 19,   pref: 0.22 },
      // (0.25) อาหารทะเลจากท่าเรือประมง: ชาวประมง 1 คนจับได้มูลค่าเท่านี้ต่อวัน (ใกล้ ๆ คอกสัตว์ 1 คอก)
      seafood:   { v: 19.5, pref: 0.3 },
    },
    vRef: 12,
    elastic: 0.8,       // ราคาไวต่อของขาด/ล้นแค่ไหน
    minMul: 0.25,       // ราคาต่ำสุด = 25% ของราคาปกติ
    maxMul: 3,          // ราคาสูงสุด = 3 เท่า
    choosy: 1.2,        // ชาวเมืองหลบของแพงแค่ไหน
    seedShare: 0.3,     // ค่าเมล็ด + ปุ๋ย = 30% ของมูลค่าผลผลิตที่ราคาปกติ
    fee: 0.1,           // ค่าแผงในตลาด 10% เข้าคลังเมือง
    spoil: 0.5,         // ของชาวนาที่ขายไม่หมด เน่าไปครึ่งหนึ่งทุกคืน
    plotsPerFarmer: 2,
    quitDays: 3,        // ขาดทุนติดกันกี่วัน (และเงินเก็บเหลือน้อย) จึงเลิกทำนา
    quitWallet: 30,
    penMin: 0.75,       // (0.15) เริ่มเลี้ยงสัตว์ชนิดใหม่เมื่อชาวเมืองกินได้อย่างน้อย 75% ของที่คอกหนึ่งผลิต
    coopYield: 1.25,    // สหกรณ์: ผลผลิต +25%
    coopSeed: 0.5,      //         ค่าเมล็ดถูกลงครึ่งหนึ่ง (ซื้อรวมกัน)
    upkeep: { priceboard: 2, coop: 4 },
    floors: [0, 0.6, 0.8], // รับซื้อส่วนเกิน: ปิด / ที่ 60% / ที่ 80% ของราคาปกติ
    hist: 14,
    traits: ['bold', 'careful', 'follower', 'thinker'],
    temp: { bold: 1.6, careful: 3, follower: 2.4, thinker: 2.4 }, // ยิ่งน้อยยิ่งเลือกตามกำไรเป๊ะ ๆ
    learn: { bold: 0.7, careful: 0.3, follower: 0.5, thinker: 0.4 },   // ปรับความคาดหวังราคาเร็วแค่ไหน
    stick: { bold: 2, careful: 5, follower: 3, thinker: 3.5 },         // เปลี่ยนพืชต้องคุ้มกว่าเดิมเท่านี้ (เตรียมดิน หาเมล็ดใหม่)
  };
  const C = E.CFG;
  E.TRAIT_NAME = { bold: 'กล้าเสี่ยง', careful: 'รอบคอบ', follower: 'ปลูกตามเพื่อน', thinker: 'ช่างคิด' };
  E.TRAIT_DESC = {
    bold: 'ปลูกพืชที่ราคาดีที่สุดเมื่อวาน',
    careful: 'ชอบปลูกแบบเดิม และกระจายความเสี่ยง',
    follower: 'ดูว่าเพื่อนบ้านปลูกอะไรแล้วปลูกตาม',
    thinker: 'เชื่อว่าราคาจะกลับสู่ปกติ',
  };

  // ---------------- ตัวช่วย ----------------
  function rng(S) {
    let a = (S.econ.seed = (S.econ.seed + 0x6d2b79f5) | 0);
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  E.rand = rng;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
  const hashId = (n) => {
    let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  // นิสัยชาวนา: กล้าเสี่ยง 30% รอบคอบ 30% ปลูกตามเพื่อน 20% ช่างคิด 20%
  const traitOf = (id) => { const r = hashId(id * 7 + 3); return r < 0.3 ? 'bold' : r < 0.6 ? 'careful' : r < 0.8 ? 'follower' : 'thinker'; };
  const pickW = (S, list, w) => {
    let r = rng(S) * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i]; }
    return list[list.length - 1];
  };

  E.P0 = (D, c) => D.crops[c].price * D.town.marketMult;               // ราคาปกติ
  E.cropsOf = (S, D) => D.cropIds.filter((c) => S.level >= D.crops[c].level && C.crops[c]);
  E.isFood = (D, c) => D.crops[c].food !== false;
  // (0.15) ของจากสัตว์: นับเฉพาะของที่ปลดล็อกแล้วและมีคนเลี้ยงอยู่ (ยังไม่มีใครเลี้ยง = ไม่มีขาย ไม่ดึงความต้องการไปจากพืช)
  E.isGood = (D, c) => !!(D.crops[c] && D.crops[c].good);
  E.pens = (S) => S.objects.filter((o) => o.type === 'pen');
  E.goodOfPen = (D, p) => (p && p.kind && D.animals[p.kind] ? D.animals[p.kind].good : null);
  E.goodsOf = (S, D) => (D.goodIds || []).filter((g) => C.crops[g] && S.level >= D.crops[g].level
    && S.objects.some((o) => o.type === 'pen' && o.owner && E.goodOfPen(D, o) === g))
    .concat((D.seaIds || []).filter((g) => C.crops[g] && S.level >= D.crops[g].level && E.seaOn(S))); // (0.25) อาหารทะเล
  // (0.25) มีท่าเรือประมงที่มีชาวประมงทำงานอยู่ไหม (ยังไม่มี = ไม่มีอาหารทะเลขาย ไม่ดึงความต้องการไปจากของอื่น)
  E.seaOn = (S) => S.objects.some((o) => o.type === 'fishery' && S.citizens.some((c) => c.work === o.id && c.job === 'fishery'));
  E.foodOf = (S, D) => E.cropsOf(S, D).filter((c) => E.isFood(D, c)).concat(E.goodsOf(S, D)); // อาหารที่ชาวเมืองซื้อกิน (ไม่รวมฝ้าย)
  E.ranchers = (S) => S.citizens.filter((c) => c.job === 'rancher');
  E.penOf = (S, cid) => S.objects.find((o) => o.type === 'pen' && o.owner === cid) || null;
  E.penYield = (D, g) => C.crops[g].v / E.P0(D, g);
  E.feedCost = (D, g) => C.seedShare * C.crops[g].v;
  // ถ้าเริ่มมีของ g ขาย ชาวเมือง pop คนจะซื้อวันละกี่ชิ้น (แบ่งความนิยมกับอาหารที่มีอยู่)
  E.goodDemand = function (S, D, g, pop) {
    const foods = E.foodOf(S, D), tot = foods.reduce((a, c) => a + C.crops[c].pref, 0) + (foods.includes(g) ? 0 : C.crops[g].pref);
    return (pop * C.crops[g].pref) / (tot || 1);
  };
  // อยากให้มีคนมาเลี้ยงสัตว์อะไร: สัตว์ที่ปลดล็อกแล้วแต่ยังไม่มีใครเลี้ยงก่อน (ถ้าเมืองใหญ่พอจะกินหมด) ไม่งั้นตัวที่ของขาดตลาดที่สุด
  //  pop = ชาวเมือง (ไม่ใส่ = ใช้ความต้องการของวันนี้ใน S.econ.dem)
  E.wantsRancher = function (S, D, pop) {
    const e = S.econ;
    const ok = (D.animalIds || []).filter((a) => S.level >= D.animals[a].level && C.crops[D.animals[a].good]);
    if (!ok.length) return null;
    if (pop === undefined) pop = e && e.dem ? Object.keys(e.dem).filter((c) => E.isFood(D, c)).reduce((a, c) => a + e.dem[c], 0) : 0;
    const pens = E.pens(S);
    const none = ok.filter((a) => !pens.some((p) => p.kind === a && p.owner) && E.goodDemand(S, D, D.animals[a].good, pop) >= C.penMin * E.penYield(D, D.animals[a].good));
    if (none.length) return none[0];
    let best = null, br = 1.05;
    ok.forEach((a) => {
      const g = D.animals[a].good, r = (e && e.price[g] ? e.price[g] : E.P0(D, g)) / E.P0(D, g);
      if (r >= br) { br = r; best = a; }
    });
    return best;
  };
  E.yieldOf = (D, c, coop) => (C.crops[c].v / E.P0(D, c)) * (coop ? C.coopYield : 1);
  E.seedCost = (D, c, coop) => C.seedShare * C.crops[c].v * (coop ? C.coopSeed : 1);
  E.farmers = (S) => S.citizens.filter((c) => c.job === 'farmer');
  E.plotsOf = (S, cid) => S.objects.filter((o) => o.type === 'plot' && o.owner === cid);
  E.farmerStock = (S, c) => sum(S.econ.stock[c]);
  E.stateStock = (S, c) => S.town.market[c] || 0;
  E.unit = (p) => Math.max(1, Math.round(p));

  // ความต้องการแต่ละพืช (ชาวเมืองกินวันละ 1 ชิ้น แบ่งตามความนิยม) · ฝ้ายไม่อยู่ในนี้ (ดู textileBuy)
  E.demand = function (S, D, pop) {
    const crops = E.foodOf(S, D);
    const tot = crops.reduce((a, c) => a + C.crops[c].pref, 0) || 1;
    const out = {};
    crops.forEach((c) => { out[c] = (pop * C.crops[c].pref) / tot; });
    return out;
  };
  // ต้องใช้ที่ดินทำกินกี่แปลงถึงจะพอเลี้ยงชาวเมือง pop คน (ที่ราคาปกติ)
  E.plotsNeeded = function (S, D, pop, coop) {
    const dem = E.demand(S, D, pop);
    return Object.keys(dem).filter((c) => !E.isGood(D, c)).reduce((a, c) => a + dem[c] / E.yieldOf(D, c, coop), 0);
  };
  // ราคา = ราคาปกติ × (ความต้องการ ÷ ของที่มี)^ความไว
  E.priceFor = function (D, c, demand, supply) {
    const r = Math.pow(Math.max(0.05, demand) / Math.max(0.3, supply), C.elastic);
    return E.P0(D, c) * clamp(r, C.minMul, C.maxMul);
  };
  // ของในตลาดของรัฐเป็นของสำรอง: ช่วยเติมเฉพาะส่วนที่ชาวนาผลิตไม่พอ
  //   ของขาด → รัฐปล่อยของ ราคาลงมาไม่เกินราคาปกติ / ของพอแล้ว → ของรัฐไม่ไปกดราคาชาวนา
  const stateShare = (S, c, dem) => Math.min(E.stateStock(S, c), Math.max(0, dem - E.farmerStock(S, c)));
  const effSupply = (S, c, dem) => E.farmerStock(S, c) + stateShare(S, c, dem);

  // ---------------- เตรียมข้อมูลในเซฟ (เซฟเก่าไม่มีก็เติมให้) ----------------
  E.ensure = function (S, D) {
    if (!S.econ) {
      S.econ = {
        v: 1, seed: ((S.created || 7) % 100003) + 11, day: -1,
        price: {}, hist: {}, stock: {}, plan: {}, planPrev: {}, dem: {}, eff: {}, stateCnt: {},
        sold: {}, soldF: {}, soldS: {}, bought: {}, cpiSum: 0, cpiN: 0, floor: 0, unmet: 0, unmetToday: 0,
        report: null, news: [],
      };
    }
    const e = S.econ;
    D.cropIds.concat(D.goodIds || [], D.seaIds || []).forEach((c) => {
      if (!C.crops[c]) return;
      if (e.price[c] === undefined) e.price[c] = E.P0(D, c);
      e.hist[c] = e.hist[c] || [];
      e.stock[c] = e.stock[c] || {};
    });
    S.citizens.forEach((c) => {
      if (!c.trait) c.trait = traitOf(c.id);
      if (c.wallet === undefined) c.wallet = 20;
      if (c.lossDays === undefined) c.lossDays = 0;
    });
    // คนย้ายออกไปแล้ว: ที่ดินกลายเป็นแปลงว่าง ของในมือหายไปด้วย
    const ids = new Set(S.citizens.map((c) => c.id));
    S.objects.forEach((o) => {
      if (o.type === 'plot' && o.owner && !ids.has(o.owner)) { o.owner = null; o.crop = null; }
      if (o.type === 'pen' && o.owner && !ids.has(o.owner)) o.owner = null; // (0.15) คนเลี้ยงย้ายออกไปแล้ว คอกว่าง
    });
    Object.values(e.stock).forEach((st) => Object.keys(st).forEach((k) => { if (!ids.has(+k)) delete st[k]; }));
    return e;
  };

  // ซื้อของจากชาวนา n ชิ้น ราคาชิ้นละ pay (สุ่มตามจำนวนที่แต่ละคนมี) คืนจำนวนที่ซื้อได้จริง
  function takeFromFarmers(S, c, n, pay) {
    const st = S.econ.stock[c];
    let got = 0;
    while (got < n) {
      const owners = Object.keys(st).filter((k) => st[k] > 0);
      if (!owners.length) break;
      const k = pickW(S, owners, owners.map((o) => st[o]));
      st[k]--; if (!st[k]) delete st[k];
      const f = S.citizens.find((x) => x.id === +k);
      if (f) { f.wallet += pay; f.rev = (f.rev || 0) + pay; }
      got++;
    }
    return got;
  }

  // ---------------- โรงสีรับซื้อผลผลิตส่วนเกิน (ส่วนที่ชาวเมืองกินไม่หมด) ตามราคาตลาด ----------------
  function millBuy(S, D, ctx, dem, news) {
    const e = S.econ;
    e.milled = {};
    if (!ctx.mills) return;
    let cap = ctx.mills * (ctx.millBuy || 6);
    const parts = [];
    (ctx.millCrops || []).forEach((c) => {
      if (cap <= 0 || dem[c] === undefined) return;
      const surplus = Math.floor(E.farmerStock(S, c) - dem[c]);
      if (surplus <= 0) return;
      const pay = E.unit(E.priceFor(D, c, dem[c], effSupply(S, c, dem[c])));
      const got = takeFromFarmers(S, c, Math.min(cap, surplus), pay);
      if (!got) return;
      cap -= got;
      e.milled[c] = got;
      parts.push(`${D.crops[c].name} ${got} ชิ้น`);
    });
    if (parts.length) news.push({ k: 'milled', text: `โรงสีรับซื้อผลผลิตส่วนเกินจากชาวนา: ${parts.join(' · ')}` });
  }

  // ---------------- รับซื้อผลผลิตส่วนเกิน (ประกันราคา) ----------------
  // ราคาต่ำกว่าที่ประกันไว้ → รัฐซื้อของจากชาวนาเข้าโกดังจนราคากลับขึ้นมา (ใช้งบ + ที่ในโกดัง)
  function supportPrices(S, D, ctx, dem, news) {
    const e = S.econ, floor = C.floors[e.floor] || 0;
    e.bought = {};
    if (!floor) return;
    let short = '';
    E.cropsOf(S, D).forEach((c) => {
      const want = dem[c] || 0;
      const sup = effSupply(S, c, want);
      if (E.priceFor(D, c, want, sup) >= floor * E.P0(D, c) - 1e-9) return;
      const target = want * Math.pow(1 / floor, 1 / C.elastic); // ของเท่านี้ ราคา = ราคาประกัน
      const pay = E.unit(floor * E.P0(D, c));
      const need = Math.ceil(Math.min(E.farmerStock(S, c), sup - target));
      const n = Math.max(0, Math.min(need, ctx.barnRoom(), Math.floor(S.coins / pay)));
      if (n < need) short = ctx.barnRoom() <= 0 ? 'barn' : 'coins';
      const got = takeFromFarmers(S, c, n, pay);
      if (!got) return;
      S.coins -= got * pay;
      S.items[c] = (S.items[c] || 0) + got;
      e.bought[c] = got;
      news.push({ k: 'buy', c, n: got, cost: got * pay, text: `รัฐรับซื้อ${D.crops[c].name}ส่วนเกิน ${got} ชิ้น ชิ้นละ ${pay} เข้าโกดัง` });
    });
    if (short === 'barn') news.push({ k: 'floorfail', warn: true, text: 'โกดังเต็ม! รับซื้อผลผลิตส่วนเกินได้ไม่ครบ ชาวนาไม่พอใจ' });
    else if (short === 'coins') news.push({ k: 'floorfail', warn: true, text: 'เงินคลังไม่พอรับซื้อผลผลิตส่วนเกินทั้งหมด ชาวนาไม่พอใจ' });
  }

  // ---------------- โรงทอผ้ารับซื้อฝ้าย (0.13) ----------------
  //  ราคาฝ้ายตั้งจากของที่ชาวนามีเทียบกับที่โรงทอผ้าต้องใช้ต่อวัน (ctx.cottonDem) ก่อนรับซื้อ
  //  โรงทอผ้าซื้อของชาวนาก่อน ไม่พอจึงซื้อฝ้ายที่รัฐวางไว้ในตลาด (เงินเข้าลิ้นชักตลาด) แล้วทอเป็นเสื้อผ้าเก็บไว้ขาย (e.cloth)
  function textileBuy(S, D, ctx, dem, news) {
    const e = S.econ;
    e.wove = 0; e.cottonIn = 0;
    E.cropsOf(S, D).filter((c) => !E.isFood(D, c)).forEach((c) => {
      dem[c] = ctx.cottonDem || 0;
      e.price[c] = E.priceFor(D, c, dem[c], effSupply(S, c, dem[c]));
      const want = Math.floor(ctx.cottonWant || 0);
      if (want <= 0) return;
      const pay = E.unit(e.price[c]);
      let got = takeFromFarmers(S, c, want, pay);
      const fromState = Math.min(want - got, E.stateStock(S, c));
      if (fromState > 0) {
        S.town.market[c] -= fromState;
        if (!S.town.market[c]) delete S.town.market[c];
        S.town.till = (S.town.till || 0) + fromState * pay; // ฝ้ายของรัฐที่ขายให้โรงทอผ้า เงินรอที่ตลาด
        got += fromState;
      }
      if (!got) return;
      const n = got * (ctx.perCotton || 1);
      e.cloth = (e.cloth || 0) + n;
      e.wove += n; e.cottonIn += got;
      news.push({ k: 'wove', text: `โรงทอผ้ารับซื้อ${D.crops[c].name} ${got} ชิ้น (ชิ้นละ ${pay}) ทอเป็นเสื้อผ้า ${n} ชุด มาวางขายที่ตลาด` });
    });
  }

  // ทำนาตอนนี้น่าสนใจไหม (ยังไม่มีชาวนา / เมื่อวานมีคนซื้ออาหารไม่ได้ / ชาวนาได้กำไรดี)
  E.wantsFarmers = function (S, D) {
    const e = S.econ, fs = E.farmers(S);
    if (!fs.length) return true;
    if (e && e.unmet > 0) return true;
    const known = fs.filter((f) => f.lastProfit !== undefined);
    if (!known.length) return false;
    return known.reduce((a, f) => a + f.lastProfit / Math.max(1, E.plotsOf(S, f.id).length), 0) / known.length > 2;
  };

  // ---------------- เริ่มวันใหม่ ----------------
  //  ctx = { pop, adults: [citizen], coop, board, barnRoom(): number, plots: [plot] }
  //  คืน { news: [...], says: [{ cid, text }] } (null ถ้าเริ่มวันนี้ไปแล้ว)
  E.startDay = function (S, D, ctx) {
    const e = E.ensure(S, D);
    if (e.day === S.town.day) return null;
    e.day = S.town.day;
    const news = [], says = [];
    const crops = E.cropsOf(S, D);
    const dem = E.demand(S, D, ctx.pop);
    e.dem = dem;
    millBuy(S, D, ctx, dem, news);
    const prev = Object.assign({}, e.price);
    textileBuy(S, D, ctx, dem, news); // ตั้งราคาฝ้ายของวันนี้ไปด้วย (ก่อนโรงทอผ้ารับซื้อ)
    supportPrices(S, D, ctx, dem, news);

    // ตั้งราคาวันนี้ (ฝ้ายตั้งไปแล้วตอนโรงทอผ้ารับซื้อ)
    e.eff = {}; e.stateCnt = {};
    crops.forEach((c) => {
      e.stateCnt[c] = stateShare(S, c, dem[c]);
      e.eff[c] = E.farmerStock(S, c) + e.stateCnt[c];
      if (E.isFood(D, c)) e.price[c] = E.priceFor(D, c, dem[c], e.eff[c]);
    });
    // (0.15) ของจากสัตว์: ไม่มีของรัฐ ราคาตามของที่คนเลี้ยงมีเทียบกับความต้องการ
    const goods = E.goodsOf(S, D);
    goods.forEach((g) => {
      e.stateCnt[g] = 0;
      e.eff[g] = E.farmerStock(S, g);
      e.price[g] = E.priceFor(D, g, dem[g], e.eff[g]);
    });
    // ข่าวราคา: เอาเฉพาะพืชที่ราคาเปลี่ยนแรงที่สุดของวัน
    let big = null;
    crops.concat(goods).forEach((c) => {
      if (!e.hist[c].length || !prev[c]) return;
      const ch = (e.price[c] - prev[c]) / prev[c];
      const score = ch < 0 ? -ch / 0.45 : ch / 0.7;
      if (score >= 1 && (!big || score > big.score)) big = { c, ch, score };
    });
    if (big) {
      const n = D.crops[big.c].name, pct = Math.round(Math.abs(big.ch) * 100);
      const up = big.ch >= 1 ? `ราคาพุ่งเป็น ${Math.round((1 + big.ch) * 10) / 10} เท่า` : `ราคาพุ่ง ${pct}%`;
      news.push(big.ch < 0
        ? { k: 'crash', c: big.c, ch: big.ch, warn: true, text: `${n}ล้นตลาด! ราคาตก ${pct}% ชาวนาที่ปลูก${n}ขาดทุน` }
        : { k: 'boom', c: big.c, ch: big.ch, text: `${n}ขาดตลาด! ${up} ชาวนาจะแห่ปลูก${n}ไหมนะ?` });
    }
    e.sold = {}; e.soldF = {}; e.soldS = {};
    e.cpiSum = 0; e.cpiN = 0; e.unmetToday = 0;

    // เลิกทำนา: ขาดทุนติดกันหลายวัน
    E.farmers(S).forEach((f) => {
      if (f.lossDays < C.quitDays || f.wallet >= C.quitWallet) return;
      f.job = null; f.lossDays = 0; f.quitDay = S.town.day; // เพิ่งเลิก วันนี้ไม่กลับมาทำใหม่
      E.plotsOf(S, f.id).forEach((p) => { p.owner = null; p.crop = null; });
      news.push({ k: 'quit', cid: f.id, warn: true, text: `${f.name}เลิกทำนา เพราะขาดทุนติดกัน ${C.quitDays} วัน` });
    });
    // ชาวนาใหม่: มีที่ดินว่าง + มีคนว่างงาน + ทำนาน่าจะได้กำไร (หรืออาหารไม่พอ)
    const vacant = ctx.plots.filter((p) => !p.owner);
    if (vacant.length && E.wantsFarmers(S, D)) {
      const cand = ctx.adults.filter((c) => !c.job && c.quitDay !== S.town.day);
      if (cand.length) {
        const f = cand[Math.floor(rng(S) * cand.length)];
        f.job = 'farmer'; f.lossDays = 0; delete f.lastProfit; f.since = S.town.day;
        const mine = vacant.slice(0, C.plotsPerFarmer);
        const fresh = mine.some((p) => p.fresh);
        mine.forEach((p) => { p.owner = f.id; p.crop = null; delete p.fresh; });
        news.push({ k: 'join', cid: f.id, text: fresh
          ? `${f.name}บุกเบิกที่นาใหม่ในโซนเกษตร เริ่มเป็นชาวนาแล้ว (นิสัย${E.TRAIT_NAME[f.trait]})`
          : `${f.name}มารับที่ดินทำกิน เริ่มเป็นชาวนาแล้ว (นิสัย${E.TRAIT_NAME[f.trait]})` });
      }
    }

    // ---------- (0.15) คนเลี้ยงสัตว์: เลิก / คนใหม่มารับคอกว่าง / ค่าอาหารสัตว์ ----------
    E.ranchers(S).forEach((f) => {
      if (f.lossDays < C.quitDays || f.wallet >= C.quitWallet) return;
      const p = E.penOf(S, f.id);
      f.job = null; f.lossDays = 0; f.quitDay = S.town.day;
      if (p) p.owner = null;
      news.push({ k: 'quit', cid: f.id, warn: true, text: `${f.name}เลิกเลี้ยง${p && D.animals[p.kind] ? D.animals[p.kind].name : 'สัตว์'} เพราะขาดทุนติดกัน ${C.quitDays} วัน` });
    });
    const vacantPens = (ctx.pens || E.pens(S)).filter((p) => !p.owner);
    const want = vacantPens.length ? E.wantsRancher(S, D, ctx.pop) : null;
    const cand = want ? ctx.adults.filter((c) => !c.job && c.quitDay !== S.town.day) : [];
    if (want && cand.length) {
      const f = cand[Math.floor(rng(S) * cand.length)];
      const p = vacantPens.find((q) => q.kind === want) || vacantPens[0];
      p.kind = want; delete p.fresh;
      p.owner = f.id;
      f.job = 'rancher'; f.lossDays = 0; delete f.lastProfit; f.since = S.town.day;
      const A = D.animals[want];
      news.push({ k: 'ranch', cid: f.id, text: `${f.name}เริ่มเลี้ยง${A.name}ในโซนปศุสัตว์ จะเอา${D.crops[A.good].name}ไปขายที่ตลาด` });
    }
    E.ranchers(S).forEach((f) => {
      const p = E.penOf(S, f.id), g = E.goodOfPen(D, p);
      if (!p || !g) return;
      p.idle = !!(ctx.sick && ctx.sick.has(f.id)); // ป่วยอยู่: วันนี้ดูแลสัตว์ไม่ได้ ไม่ได้ผลผลิต
      if (p.idle) { says.push({ cid: f.id, text: 'ไม่สบาย วันนี้ดูแลสัตว์ไม่ไหว ขอพักก่อนนะ', crop: null }); return; }
      const cost = E.feedCost(D, g);
      f.cost = (f.cost || 0) + cost;
      f.wallet -= cost;
      const r = (e.price[g] || E.P0(D, g)) / E.P0(D, g), n = D.crops[g].name, a = D.animals[p.kind].name;
      says.push({ cid: f.id, crop: g, text: r >= 1.3 ? `${n}ขาดตลาด ราคาดีมาก เลี้ยง${a}คุ้มสุด ๆ` : r <= 0.7 ? `${n}ล้นตลาด ราคาตก ขายได้น้อยหน่อย` : `ให้อาหาร${a}ทุกเช้า ได้${n}ไปขายที่ตลาด` });
    });

    // ตัดสินใจปลูก
    const lastPlan = e.plan || {}, lastTot = sum(lastPlan);
    e.planPrev = lastPlan;
    e.plan = {};
    e.planQ = {}; // ผลผลิตที่คาดว่าจะได้ (ชิ้น) ต่อพืช
    const floorP = (c) => (C.floors[e.floor] || 0) * E.P0(D, c);
    // ของที่น่าจะเหลือถึงพรุ่งนี้ (ใช้คาดราคาตอนมีกระดานราคากลาง)
    const proj = {};
    crops.forEach((c) => { proj[c] = Math.max(0, E.farmerStock(S, c) - dem[c]) * (1 - C.spoil); });
    const order = E.farmers(S).map((f) => [f, rng(S)]).sort((a, b) => a[1] - b[1]).map((a) => a[0]);
    // ฝ้าย (ไม่ใช่อาหาร) ปลูกเฉพาะตอนมีโรงทอผ้ารับซื้อ ไม่มีคนซื้อก็ไม่มีใครปลูก
    const plantable = crops.filter((c) => E.isFood(D, c) || dem[c] > 0);
    order.forEach((f) => {
      // ความคาดหวังราคา (เทียบกับราคาปกติ) ค่อย ๆ ปรับตามราคาจริงแต่ละวัน เร็วช้าตามนิสัย
      f.exp = f.exp || {};
      const lr = C.learn[f.trait] || 0.5;
      crops.forEach((c) => {
        const m = e.price[c] / E.P0(D, c);
        const old = f.exp[c] === undefined ? 1 : f.exp[c]; // พืชใหม่/ชาวนาใหม่ เริ่มจากคิดว่าราคาปกติ
        f.exp[c] = old + lr * (m - old);
      });
      let first = null, firstWhy = 'fallow';
      // ป่วยอยู่: วันนี้ทำนาไม่ได้ ที่นาว่างไว้ (0.10)
      if (ctx.sick && ctx.sick.has(f.id)) {
        E.plotsOf(S, f.id).forEach((p) => { p.crop = null; p.why = 'sick'; });
        if (E.plotsOf(S, f.id).length) says.push({ cid: f.id, text: E.reason(D, null, 'sick'), crop: null });
        return;
      }
      E.plotsOf(S, f.id).forEach((p, i) => {
        const y = (c) => E.yieldOf(D, c, ctx.coop) * (p.mul || 1); // แปลงใหญ่ได้ผลผลิตเพิ่ม
        const keepOk = p.last && plantable.includes(p.last);
        const expP = (c) => {
          let x;
          if (ctx.board) x = E.priceFor(D, c, dem[c], proj[c] + y(c));
          else if (f.trait === 'thinker') x = ((f.exp[c] + 1) / 2) * E.P0(D, c);
          else x = f.exp[c] * E.P0(D, c);
          return Math.max(x, floorP(c));
        };
        const prof = (c) => expP(c) * y(c) * (1 - C.fee) - E.seedCost(D, c, ctx.coop);
        const opts = plantable.map((c) => {
          let u = prof(c);
          if (keepOk && c !== p.last) u -= (C.stick[f.trait] || 3) * (ctx.board ? 0.5 : 1);
          if (f.trait === 'careful') { if (c === f.lastCrop) u += 1.5; if (i > 0 && c === first) u -= 2.5; }
          if (f.trait === 'follower' && lastTot) u += 5 * ((lastPlan[c] || 0) / lastTot);
          return { c, u };
        });
        opts.push({ c: null, u: 0 });
        // มีกระดานราคากลาง: เห็นแผนของคนอื่น กล้าเปลี่ยนและเลือกแม่นขึ้น
        const T = (C.temp[f.trait] || 2.5) * (ctx.board ? 0.5 : 1), mx = Math.max(...opts.map((o) => o.u));
        const c = pickW(S, opts, opts.map((o) => Math.exp((o.u - mx) / T))).c;
        p.crop = c;
        let why = 'best';
        if (!c) why = 'fallow';
        else if (c === p.last && !ctx.board) why = 'keep';
        else if (ctx.board) why = 'board';
        else if (f.trait === 'careful' && c === f.lastCrop) why = 'keep';
        else if (f.trait === 'follower' && lastTot && (lastPlan[c] || 0) === Math.max(...Object.values(lastPlan))) why = 'follow';
        else if (f.trait === 'thinker' && e.price[c] < E.P0(D, c) * 0.9) why = 'mean';
        else if (floorP(c) && expP(c) <= floorP(c) + 1e-9) why = 'floor';
        p.why = why;
        if (c) {
          e.plan[c] = (e.plan[c] || 0) + 1;
          e.planQ[c] = (e.planQ[c] || 0) + y(c);
          proj[c] += y(c);
          const cost = E.seedCost(D, c, ctx.coop);
          f.cost = (f.cost || 0) + cost;
          f.wallet -= cost;
        }
        if (i === 0) { first = c; firstWhy = why; }
      });
      if (first) f.lastCrop = first;
      if (E.plotsOf(S, f.id).length) says.push({ cid: f.id, text: E.reason(D, first, firstWhy), crop: first });
    });
    e.news = news;
    e.says = says;
    return { news, says };
  };

  // เหตุผลสั้น ๆ ที่ชาวนาพูด (ขั้นต่อไปให้ AI เขียนใหม่ได้จากข้อมูลเดียวกัน)
  E.reason = function (D, crop, why) {
    const n = crop ? D.crops[crop].name : '';
    switch (why) {
      case 'fallow': return 'ราคาไม่คุ้มเลย ขอพักหน้าดินก่อน';
      case 'sick': return 'ไม่สบาย วันนี้ทำนาไม่ไหว ขอพักก่อนนะ';
      case 'board': return `ดูกระดานราคากลางแล้ว ${n}ยังมีคนปลูกน้อย`;
      case 'keep': return `ปลูก${n}เหมือนเดิม ชัวร์ ๆ ไว้ก่อน`;
      case 'follow': return `เพื่อนบ้านปลูก${n}กันเยอะ ปลูกตามดีกว่า`;
      case 'mean': return `${n}ถูกจัง เดี๋ยวราคาก็กลับมา ลองดู`;
      case 'floor': return `รัฐประกันราคา${n}ไว้ ปลูกไปไม่ขาดทุน`;
      default: return `${n}ราคาดี! ลง${n}เลย`;
    }
  };

  // ---------------- ชาวเมืองซื้ออาหาร 1 ชิ้น ----------------
  //  ซื้อของชาวนาก่อน (สดใหม่ + ช่วยเพื่อนบ้าน) ของรัฐเติมส่วนที่ขาด
  E.buy = function (S, D) {
    const e = S.econ;
    const crops = E.foodOf(S, D).filter((c) => E.farmerStock(S, c) + E.stateStock(S, c) > 0);
    if (!crops.length) { e.unmetToday = (e.unmetToday || 0) + 1; return null; }
    const c = pickW(S, crops, crops.map((k) => C.crops[k].pref * Math.pow(E.P0(D, k) / e.price[k], C.choosy)));
    const price = E.unit(e.price[c]);
    let seller = 0, fee = 0;
    const st = e.stock[c];
    const owners = Object.keys(st).filter((k) => st[k] > 0);
    if (owners.length) {
      const k = pickW(S, owners, owners.map((o) => st[o]));
      st[k]--; if (!st[k]) delete st[k];
      seller = +k;
      fee = Math.round(price * C.fee);
      const f = S.citizens.find((x) => x.id === seller);
      if (f) { f.wallet += price - fee; f.rev = (f.rev || 0) + price - fee; }
      e.soldF[c] = (e.soldF[c] || 0) + 1;
    } else {
      S.town.market[c]--;
      if (!S.town.market[c]) delete S.town.market[c];
      e.soldS[c] = (e.soldS[c] || 0) + 1;
    }
    e.sold[c] = (e.sold[c] || 0) + 1;
    e.cpiSum += e.price[c] / E.P0(D, c);
    e.cpiN++;
    return { item: c, price, seller, fee, state: !seller, toTill: seller ? fee : price };
  };

  // รัฐเอาของมาวางขายเพิ่มระหว่างวัน → ราคาวันนี้ปรับลงทันที (ถ้าของยังไม่พอความต้องการ)
  E.inject = function (S, D, c, q) {
    const e = S.econ;
    if (!e || e.dem[c] === undefined) return;
    const add = Math.min(q, Math.max(0, e.dem[c] - (e.eff[c] || 0)));
    if (add <= 0) return;
    e.stateCnt[c] = (e.stateCnt[c] || 0) + add;
    e.eff[c] = (e.eff[c] || 0) + add;
    e.price[c] = E.priceFor(D, c, e.dem[c], e.eff[c]);
  };

  // ---------------- จบวัน: ของเน่า เก็บเกี่ยว สรุปกำไร ค่าดูแล ----------------
  //  ctx = { coop, upkeep: { priceboard: จำนวน, coop: จำนวน } }
  E.endDay = function (S, D, ctx) {
    const e = E.ensure(S, D);
    Object.keys(e.stock).forEach((c) => {
      const st = e.stock[c];
      Object.keys(st).forEach((k) => { st[k] = Math.floor(st[k] * (1 - C.spoil)); if (!st[k]) delete st[k]; });
    });
    const harvest = [];
    S.objects.forEach((p) => {
      if (p.type !== 'plot' || !p.owner || !p.crop) return;
      const y = E.yieldOf(D, p.crop, ctx.coop) * (p.mul || 1) * (ctx.yieldMult === undefined ? 1 : ctx.yieldMult); // (0.28) ภัยแล้ง
      const n = Math.floor(y) + (rng(S) < y - Math.floor(y) ? 1 : 0);
      if (n > 0) e.stock[p.crop][p.owner] = (e.stock[p.crop][p.owner] || 0) + n;
      harvest.push({ id: p.id, crop: p.crop, n });
      p.last = p.crop;
      p.crop = null;
    });
    // (0.15) คอกสัตว์ผลิตของทุกวัน (คนเลี้ยงป่วย = วันนี้ไม่ได้)
    S.objects.forEach((p) => {
      if (p.type !== 'pen' || !p.owner || p.idle) return;
      const g = E.goodOfPen(D, p);
      if (!g || !C.crops[g]) return;
      const y = E.penYield(D, g);
      const n = Math.floor(y) + (rng(S) < y - Math.floor(y) ? 1 : 0);
      if (n > 0) { e.stock[g] = e.stock[g] || {}; e.stock[g][p.owner] = (e.stock[g][p.owner] || 0) + n; }
      harvest.push({ id: p.id, crop: g, n });
    });
    // (0.25) ท่าเรือประมง: ชาวประมงที่ไม่ป่วยจับอาหารทะเลได้คนละ ~v/ราคาปกติ ชิ้น ไปขายในตลาดเอง (เงินเข้ากระเป๋าคนนั้น)
    //   ctx.fishers = [{ cid, at: id ท่าเรือ }] (game.js คิดว่าใครทำงานได้วันนี้)
    const sea = {};
    (ctx.fishers || []).forEach((f) => {
      const g = 'seafood';
      if (!C.crops[g]) return;
      const y = E.penYield(D, g);
      const n = Math.floor(y) + (rng(S) < y - Math.floor(y) ? 1 : 0);
      if (n > 0) { e.stock[g] = e.stock[g] || {}; e.stock[g][f.cid] = (e.stock[g][f.cid] || 0) + n; }
      sea[f.at] = (sea[f.at] || 0) + n;
    });
    Object.keys(sea).forEach((id) => harvest.push({ id: +id, crop: 'seafood', n: sea[id] }));
    let nr = 0;
    E.ranchers(S).forEach((f) => {
      if (f.since === S.town.day) { f.rev = 0; f.cost = 0; return; }
      const profit = Math.round((f.rev || 0) - (f.cost || 0));
      f.lastProfit = profit;
      f.lossDays = profit < 0 ? (f.lossDays || 0) + 1 : 0;
      f.rev = 0; f.cost = 0;
      nr++;
    });
    let tot = 0, nf = 0;
    E.farmers(S).forEach((f) => {
      const profit = Math.round((f.rev || 0) - (f.cost || 0));
      if (f.since === S.town.day) { f.rev = 0; f.cost = 0; return; } // วันแรก = ลงทุนเริ่มต้น ยังไม่มีของขาย
      f.lastProfit = profit;
      f.lossDays = profit < 0 ? (f.lossDays || 0) + 1 : 0;
      f.rev = 0; f.cost = 0;
      tot += profit; nf++;
    });
    let upkeep = 0;
    Object.keys(ctx.upkeep || {}).forEach((k) => { upkeep += (ctx.upkeep[k] || 0) * (C.upkeep[k] || 0); });
    if (upkeep) S.coins = Math.max(0, S.coins - upkeep);
    E.cropsOf(S, D).concat(E.goodsOf(S, D)).forEach((c) => {
      e.hist[c] = e.hist[c] || [];
      e.hist[c].push(Math.round(e.price[c] * 10) / 10);
      if (e.hist[c].length > C.hist) e.hist[c].shift();
    });
    e.unmet = e.unmetToday || 0;
    e.report = {
      day: S.town.day, sold: Object.assign({}, e.sold), soldF: Object.assign({}, e.soldF), soldS: Object.assign({}, e.soldS),
      plan: Object.assign({}, e.plan), bought: Object.assign({}, e.bought), harvest,
      cpi: e.cpiN ? e.cpiSum / e.cpiN : 1, farmers: nf, avgProfit: nf ? tot / nf : 0, ranchers: nr, upkeep, unmet: e.unmet,
    };
    return e.report;
  };

  // ---------------- ความสุขที่มาจากเศรษฐกิจ ----------------
  //  price = ค่าครองชีพ (ราคาอาหารเทียบกับปกติ)  farm = ชาวนาได้กำไรไหม
  E.scores = function (S, D) {
    const e = S.econ;
    if (!e) return { price: 100, farm: 100, cpi: 1 };
    const cpi = e.cpiN ? e.cpiSum / e.cpiN : e.report ? e.report.cpi : 1;
    const price = Math.round(clamp(100 - (cpi - 1) * 90, 0, 100));
    const ref = C.vRef * (1 - C.fee - C.seedShare);
    const fs = E.farmers(S).concat(E.ranchers(S)).filter((f) => f.lastProfit !== undefined);
    let farm = 100;
    if (fs.length) {
      farm = Math.round(fs.reduce((a, f) => {
        let per;
        if (f.job === 'rancher') { const g = E.goodOfPen(D, E.penOf(S, f.id)); per = f.lastProfit * C.vRef / (g ? C.crops[g].v : C.vRef); } // คอก 1 คอก เทียบเป็นแปลง
        else per = f.lastProfit / Math.max(1, E.plotsOf(S, f.id).length);
        return a + clamp(60 + (40 * per) / ref, 0, 100);
      }, 0) / fs.length);
    }
    return { price, farm, cpi };
  };

  // ราคาที่น่าจะเป็นพรุ่งนี้ (จากแผนการปลูกวันนี้) ใช้แสดงบนกระดานราคากลาง
  E.forecast = function (S, D, coop, pop) {
    const e = S.econ, out = {}, demNow = E.demand(S, D, pop || 0);
    E.cropsOf(S, D).forEach((c) => {
      const dem = e.dem[c] !== undefined ? e.dem[c] : demNow[c];
      const fS = E.farmerStock(S, c), sS = E.stateStock(S, c);
      const leftDem = Math.max(0, dem - (e.sold[c] || 0));
      const coming = e.planQ ? e.planQ[c] || 0 : (e.plan[c] || 0) * E.yieldOf(D, c, coop);
      const fNext = Math.max(0, fS - leftDem) * (1 - C.spoil) + coming;
      const sNext = Math.max(0, sS - Math.max(0, leftDem - fS));
      out[c] = E.priceFor(D, c, dem, fNext + Math.min(sNext, Math.max(0, dem - fNext)));
    });
    return out;
  };

  return E;
});
