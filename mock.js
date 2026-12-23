// 체험 모드: 서버 없이 가짜 데이터로 똑같이 움직여요 (이 폰에만 저장).
(function (global) {
  var KEY = 'mincho_demo_state_v10';
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  var CATS = [
    ['수입', '급여'], ['수입', '사업 매출'], ['수입', '인턴 수입'], ['수입', '이자·배당'], ['수입', '투자 수익 실현'], ['수입', '받은 돈'], ['수입', '기타 수입'],
    ['지출', '식비'], ['지출', '카페·간식'], ['지출', '교통'], ['지출', '주거·관리비'], ['지출', '통신'], ['지출', '생활용품'], ['지출', '의류·미용'],
    ['지출', '문화·여가'], ['지출', '데이트'], ['지출', '의료·건강'], ['지출', '경조사·선물'], ['지출', '교육·자기계발'], ['지출', '구독'], ['지출', '보험'],
    ['지출', '결혼 준비'], ['지출', '여행'], ['지출', '사업 경비'], ['지출', '세금·공과금'], ['지출', '기타 지출'],
    ['저축·투자', '비상금'], ['저축·투자', '청약'], ['저축·투자', '적금'], ['저축·투자', '결혼자금'], ['저축·투자', '투자 입금'], ['저축·투자', '연금·노란우산']
  ].map(function (c) { return { kind: c[0], category: c[1] }; });

  function seed() {
    var t = today(), n = 0;
    function tx(dd, p, k, c, ct, a) { return { id: 'd' + (n++), date: addDays(t, dd), person: p, kind: k, category: c, content: ct, amount: a, memo: '', shared: c === '식비' }; }
    return {
      start: addDays(t, -3),
      tx: [
        tx(-6, '유민', '수입', '급여', '월급', 2500000), tx(-5, '초연', '수입', '사업 매출', '스토어 정산', 320000),
        tx(-5, '초연', '지출', '사업 경비', '택배비', 12000), tx(-4, '유민', '지출', '식비', '점심 국밥', 9000),
        tx(-4, '초연', '수입', '사업 매출', '네이버 정산', 91000), tx(-4, '초연', '저축·투자', '비상금', '커플통장', 300000), tx(-3, '유민', '저축·투자', '청약', '청약', 250000),
        tx(-3, '초연', '지출', '카페·간식', '커피', 4500), tx(-2, '유민', '지출', '교통', '택시', 13000),
        tx(-1, '초연', '지출', '식비', '마라탕', 18000), tx(0, '유민', '지출', '카페·간식', '아메리카노', 2000)
      ],
      logs: [
        { date: addDays(t, -1), person: '초연', type: '보너스', food: 0, full: 0, bones: 10, ref: '' },
        { date: addDays(t, -2), person: '유민', type: '먹이', food: 0, full: 5, bones: 4, ref: '' },
        { date: addDays(t, -1), person: '초연', type: '먹이', food: 0, full: 5, bones: 3, ref: '' },
        { date: addDays(t, -3), person: '유민', type: '먹이', food: 0, full: 5, bones: 2, ref: '' },
        { date: addDays(t, -4), person: '초연', type: '먹이', food: 0, full: 5, bones: 1, ref: '' },
        { date: t, person: '유민', type: '기록', food: 2, full: 0, bones: 0, ref: 'd9' }
      ],
      notes: [{ date: addDays(t, -1), person: '유민', text: '오늘 최뭉치 산책 고마워!', reaction: '❤️', read: true },
        { date: addDays(t, -1), person: '초연', text: '내일은 무지출 도전 🐾', reaction: '👍', read: true },
        { date: t, person: '유민', text: '점심 맛있게 먹어~', reaction: '', read: false }],
      oldTx: [
        tx(-20, '유민', '수입', '급여', '월급', 2500000), tx(-18, '초연', '지출', '식비', '마라탕', 17000),
        tx(-15, '초연', '지출', '카페·간식', '커피', 4500), tx(-12, '유민', '지출', '교통', '택시', 11000),
        tx(-9, '초연', '저축·투자', '비상금', '커플통장', 300000), tx(-8, '초연', '지출', '카페·간식', '커피', 4500)
      ],
      reports: [
        { period: lab(addDays(t, -33), addDays(t, -4)), people: [
          { person: '초연', income: 1820000, spend: 640000, saving: 600000, top: '식비 21만 · 사업 경비 15만' },
          { person: '유민', income: 2500000, spend: 910000, saving: 750000, top: '식비 32만 · 교통 12만' }], assetChange: 1350000 },
        { period: lab(addDays(t, -63), addDays(t, -34)), people: [
          { person: '초연', income: 1500000, spend: 720000, saving: 400000, top: '식비 25만' },
          { person: '유민', income: 2500000, spend: 980000, saving: 700000, top: '여행 30만' }], assetChange: 980000 }],
      settings: { evening: true, note: true },
      pockets: [{ id: 'pk1', name: '제주 여행', target: 600000, due: addDays(t, 120).slice(0, 7), closed: false }], plan: [], stamps: {}, gap: null,
      items: [], recurring: [{ id: 'm1', person: '초연', kind: '저축·투자', category: '청약', content: '청약 납입', amount: 250000, day: 12, shared: false }],
      budget: { total: 1200000, cats: { '식비': 300000, '카페·간식': 60000 } }, rules: {},
      inbox: [{ id: 's1', person: '초연', date: t, content: '메가커피 강남', amount: 4500, kind: '지출', category: '카페·간식', cancel: false }],
      goals: [{ name: '비상금', target: 10000000, cat: '비상금', item: '비상금', base: 2200000, baseDate: addDays(t, -7) },
        { name: '결혼자금', target: 0, cat: '결혼자금', item: '결혼자금', base: 0, baseDate: addDays(t, -7) },
        { name: '청약', target: 20000000, cat: '청약', item: '청약', base: 5000000, baseDate: addDays(t, -7) }],
      assets: [
        { person: '초연', item: '현금', amount: 500000 }, { person: '초연', item: '청약', amount: 3000000 }, { person: '초연', item: '투자', amount: 1200000 },
        { person: '유민', item: '현금', amount: 800000 }, { person: '유민', item: '적금', amount: 500000 }, { person: '유민', item: '청약', amount: 2000000 }, { person: '유민', item: '투자', amount: 900000 },
        { person: '공동', item: '비상금', amount: 2200000 }],
      baseDate: addDays(t, -7),
      trend: [{ date: addDays(t, -40), total: 7900000 }, { date: addDays(t, -10), total: 8350000 }]
    };
  }
  function lab(a, b) { return '가계부 ' + a.replace(/-/g, '.') + '~' + b.replace(/-/g, '.'); }
  function load() { try { var s = JSON.parse(localStorage.getItem(KEY)); if (s) return s; } catch (e) {} var s2 = seed(); save(s2); return s2; }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }

  function raon(s) {
    var t = today(), fedBy = {}, bowl = 0, bones = 0, life = 0, td = {};
    RULES.PEOPLE.forEach(function (p) { td[p] = { 기록: 0, 한마디: false, 출석: false, 무지출: 'none', 저축: 0, 준사료: 0 }; });
    s.logs.forEach(function (r) {
      fedBy[r.date] = (fedBy[r.date] || 0) + r.full; bones += r.bones; if (r.bones > 0) life += r.bones;
      if (r.date !== t) return;
      bowl += r.food;
      if (/^기록/.test(r.type)) td[r.person].기록 += r.food;
      if (/^저축/.test(r.type)) td[r.person].저축 += r.food;
      if (r.type === '한마디') td[r.person].한마디 = true;
      if (r.type === '출석') td[r.person].출석 = true;
      if (r.type === '먹이') td[r.person].준사료 += -r.food;
      if (r.type === '무지출') td[r.person].무지출 = 'done';
      if (r.type === '무지출취소') td[r.person].무지출 = 'revoked';
    });
    RULES.PEOPLE.forEach(function (p) { td[p].기록 = td[p].기록 > 0; });
    var fed = fedBy[t] || 0, streak = 0, d = addDays(t, -1);
    while (d >= s.start && (fedBy[d] || 0) < RULES.FULL) { streak++; d = addDays(d, -1); }
    var lv = levelFor(life), st = stageFor(lv);
    var now = 0, dd = fed >= RULES.FULL ? t : addDays(t, -1);
    while ((fedBy[dd] || 0) >= RULES.FULL) { now++; dd = addDays(dd, -1); }
    return { streak: now, bestStreak: Math.max(now, 6), streakEvery: RULES.STREAK_EVERY, streakBones: RULES.STREAK_BONES, bowl: Math.max(0, bowl), fed: fed, full: RULES.FULL, mood: moodFor(fed, streak), hungryDays: fed >= RULES.FULL ? 0 : streak + 1,
      bones: bones, lifetime: life, level: lv, stage: st, stageName: stageName(st), levelFrom: levelThreshold(lv), levelTo: levelThreshold(lv + 1),
      equipped: s.items.filter(function (i) { return i.on; }).map(function (i) { return i.id; }), today: td };
  }
  function goals(s) {
    return s.goals.map(function (g) {
      var cur = g.base + s.tx.filter(function (r) { return r.kind === '저축·투자' && r.category === g.cat && (r.date > g.baseDate || r.after); })
        .reduce(function (a, r) { return a + r.amount; }, 0);
      var per = s.tx.filter(function (r) { return r.kind === '저축·투자' && r.category === g.cat; }).reduce(function (a, r) { return a + r.amount; }, 0);
      var left = g.target - cur, d = today(), months = g.due ? Math.max(1, (+g.due.slice(0, 4) - +d.slice(0, 4)) * 12 + (+g.due.slice(5, 7) - +d.slice(5, 7))) : 0;
      return { name: g.name, target: g.target, current: cur, pct: goalPct(cur, g.target), perMonth: per,
        eta: g.target > 0 && left > 0 && per > 0 ? addDays(d, Math.ceil(left / per) * 30.4 | 0) : null, due: g.due || '', need: g.due && g.target > 0 && left > 0 ? Math.ceil(left / months) : 0 };
    });
  }
  function pcts(gs) { var o = {}; gs.forEach(function (g) { o[g.name] = g.pct; }); return o; }
  function flow(s) { return pocketFlow((s.oldTx || []).concat(s.tx).filter(function (r) { return r.pocket; })); }
  function pockets(s) {
    var f = flow(s).by, d = today();
    return s.pockets.map(function (p) {
      var x = f[p.id] || { saved: 0, spent: 0, refund: 0, left: 0 }, lack = Math.max(0, p.target - x.saved);
      var m = p.due ? Math.max(1, (+p.due.slice(0, 4) - +d.slice(0, 4)) * 12 + (+p.due.slice(5, 7) - +d.slice(5, 7))) : 0;
      return Object.assign({}, p, x, { need: !p.closed && m && lack ? Math.ceil(lack / m) : 0 });
    });
  }
  function plan(s) {
    return { start: s.start, items: planProgress(s.plan.map(function (i) { var p = s.pockets.filter(function (x) { return x.id === i.pocket; })[0]; return Object.assign({}, i, { label: p ? p.name : i.category }); }), s.tx), stamps: { 초연: !!s.stamps.초연, 유민: !!s.stamps.유민 } };
  }
  function totals(s) {
    var o = { 초연: 0, 유민: 0, 공동: 0 };
    s.assets.forEach(function (a) { o[a.person] += a.amount; });
    s.tx.forEach(function (r) { if ((r.date > s.baseDate || r.after) && o[r.person] != null) o[r.person] += r.kind === '수입' ? r.amount : r.kind === '지출' ? -r.amount : 0; });
    o.합계 = o.초연 + o.유민 + o.공동;
    o.buckets = assetBuckets(s.assets, s.tx.filter(function (r) { return r.date > s.baseDate || r.after; }), o, flow(s).moves.filter(function (m) { return m.tx.date > s.baseDate || m.tx.after; }));
    Object.keys(o.buckets).forEach(function (p) { o[p] = Object.keys(o.buckets[p]).reduce(function (x, k) { return x + o.buckets[p][k]; }, 0); });
    return o;
  }
  function nsState(s, p) {
    var st = 'none';
    s.logs.forEach(function (l) { if (l.date === today() && l.person === p) { if (l.type === '무지출') st = 'done'; if (l.type === '무지출취소') st = 'revoked'; } });
    return st;
  }
  function enforce(s) {
    var out = [];
    RULES.PEOPLE.forEach(function (p) {
      if (nsState(s, p) !== 'done') return;
      if (countableSpend(s.tx.filter(function (r) { return r.date === today() && r.person === p; })) > 0) { log(s, p, '무지출취소', -RULES.NOSPEND_FOOD); out.push(p); }
    });
    return out;
  }
  function log(s, p, type, food, full, bones, ref) { s.logs.push({ date: today(), person: p, type: type, food: food || 0, full: full || 0, bones: bones || 0, ref: ref || '' }); }
  function shop(s) {
    var un = unlockedSpecials(pcts(goals(s))), r = raon(s);
    return { bones: r.bones, equipped: r.equipped, items: ITEMS.map(function (it) {
      var own = s.items.filter(function (i) { return i.id === it.id; })[0];
      return Object.assign({}, it, { name: itemName(it), owned: it.goal ? un.indexOf(it.id) >= 0 : !!own, equipped: r.equipped.indexOf(it.id) >= 0 });
    }) };
  }
  function clean(tx) {
    if (!tx.amount || (tx.amount < 0 && tx.kind !== '저축·투자')) throw new Error('금액을 확인해 주세요.');
    if (!tx.kind || !tx.category) throw new Error('카테고리를 골라 주세요.');
    if (tx.date > today()) throw new Error('미래 날짜는 기록할 수 없어요.');
    return tx;
  }

  var H = {
    login: function () { return { key: 'demo', person: '초연' }; },
    home: function (s, me) {
      var t = today(), banner = {};
      RULES.PEOPLE.forEach(function (p) {
        var mine = s.tx.filter(function (r) { return r.date === t && r.person === p; }), sp = countableSpend(mine);
        banner[p] = { spend: sp, total: mine.filter(function (r) { return r.kind === '지출'; }).reduce(function (a, r) { return a + r.amount; }, 0), hasRecord: mine.length > 0 };
      });
      var P = { name: '체험 가계부', start: addDays(t, -6), end: addDays(t, 24), day: 7, days: 31, spend: { 초연: 0, 유민: 0 }, biz: { income: 0, cost: 0 }, shared: { 초연: 0, 유민: 0, n: 0 }, prev: { same: 152000, all: 690000 } }, by = {};
      s.tx.forEach(function (r) {
        if (isBiz(r)) { P.biz[r.kind === '수입' ? 'income' : 'cost'] += r.amount; return; }
        if (r.kind !== '지출') return;
        if (r.pocket) { P.pocket = (P.pocket || 0) + r.amount; return; }
        P.spend[r.person] += r.amount;
        if (r.shared) { P.shared[r.person] += r.amount; P.shared.n++; }
        var c = by[r.category] = by[r.category] || { category: r.category, total: 0, 초연: 0, 유민: 0 };
        c.total += r.amount; c[r.person] += r.amount;
      });
      P.top = Object.keys(by).map(function (k) { return by[k]; }).sort(function (x, y) { return y.total - x.total; }).slice(0, 5);
      P.budget = { total: s.budget.total, spent: P.spend.초연 + P.spend.유민, cats: Object.keys(s.budget.cats).map(function (c) { return { category: c, budget: s.budget.cats[c], spent: by[c] ? by[c].total : 0 }; }) };
      var gs = goals(s), a = totals(s), nt = {};
      s.notes.forEach(function (n) { if (n.date === t) nt[n.person] = { text: n.text, reaction: n.reaction || '', read: !!n.read }; });
      return { ver: 10, inbox: s.inbox.filter(function (b) { return b.person === me; }), me: me, today: t, rules: RULES, banner: banner, raon: raon(s), goals: gs, unlocked: unlockedSpecials(pcts(gs)), assets: a,
        period: P,
        trend: s.trend.concat([{ date: t, total: a.합계 }]), notesToday: nt, recap: (s.reports || [])[0] || null, plan: plan(s), pockets: pockets(s), gap: s.gap };
    },
    categories: function () { return CATS.concat([{ kind: '저축·투자', category: POCKET_CAT }]); },
    moneyDay: function (s) {
      var c = { 초연: 0, 유민: 0 }, last = { 초연: '', 유민: '' }, has = {}, miss = [];
      s.oldTx.concat(s.tx).forEach(function (r) { c[r.person]++; has[r.date] = 1; if (r.date > last[r.person]) last[r.person] = r.date; });
      for (var d = addDays(today(), -20); d <= today(); d = addDays(d, 1)) if (!has[d]) miss.push(d);
      return { start: addDays(today(), -20), end: today(), count: c, last: last, income: { 초연: { life: 0, biz: 399000 }, 유민: { life: 2500000, biz: 0 } }, missing: miss, missingN: miss.length,
        prevPlan: planProgress([{ person: '초연', category: '비상금', pocket: '', label: '비상금', amount: 300000 }, { person: '유민', category: '비상금', pocket: '', label: '비상금', amount: 300000 }, { person: '유민', category: '청약', pocket: '', label: '청약', amount: 500000 }], s.oldTx), report: s.reports[0] };
    },
    savePlan: function (s, me, q) { s.plan = q.items.map(function (i) { return { person: i.person, category: i.category, pocket: i.pocket || '', amount: i.amount }; }); s.stamps = {}; return plan(s); },
    stamp: function (s, me) { if (!s.plan.length) throw new Error('이번 달 약속을 먼저 정해 주세요.'); s.stamps = { 초연: true, 유민: true }; log(s, '함께', '재테크데이', 0, 0, DAY_BONES); return { plan: plan(s), reward: DAY_BONES }; },
    addPocket: function (s, me, q) { s.pockets.push({ id: 'pk' + Date.now(), name: q.name, target: q.target, due: q.due, closed: false }); return pockets(s); },
    closePocket: function (s, me, q) {
      var p = pockets(s).filter(function (x) { return x.id === q.id; })[0];
      if (p.left > 0) s.tx.push({ id: 'a' + Date.now().toString(36) + 'close', date: today(), person: me, kind: '저축·투자', category: POCKET_CAT, content: p.name + ' 남은 돈', amount: -p.left, memo: '', pocket: p.id, after: true });
      s.pockets.forEach(function (x) { if (x.id === q.id) x.closed = true; }); return pockets(s);
    },
    parse: function (s, me, q) {
      var p = parseEntry(q.text, today()), hist = s.tx, c = null, src = '';
      var exact = hist.filter(function (h) { return h.content === p.content; });
      if (p.content && exact.length) { c = classifyByHistory(p.content, exact); src = '지난 기록'; }
      if (!c) { c = classifyByKeywords(q.text); src = '키워드'; }
      if (!c && p.content) { c = classifyByHistory(p.content, hist); src = '지난 기록'; }
      return { date: p.date, amount: p.amount, content: p.content || q.text, kind: c ? c.kind : '', category: c ? c.category : '', source: c ? src : '', shared: guessShared(q.text), out: !!c && c.kind === '저축·투자' && isTakeOut(q.text) };
    },
    addTx: function (s, me, q) {
      var tx = clean(Object.assign({}, q.tx)); tx.id = 'a' + Date.now().toString(36) + (q.rid || ''); tx.person = me; tx.after = true;
      var had = q.rid && s.tx.filter(function (r) { return String(r.id).slice(9) === q.rid; })[0]; if (had) return { id: had.id, rewards: [] };
      s.tx.push(tx);
      if (q.inboxId) s.inbox = s.inbox.filter(function (b) { return b.id !== q.inboxId; });
      if (q.monthly) s.recurring.push({ id: 'm' + Date.now(), person: me, kind: tx.kind, category: tx.category, content: tx.content, amount: tx.amount, day: +tx.date.slice(8), shared: tx.shared });
      var rf = s.logs.filter(function (r) { return r.date === today() && r.person === me && /^기록/.test(r.type); }).reduce(function (a, r) { return a + r.food; }, 0);
      var got = txRewards(tx, rf > 0); got.forEach(function (g) { log(s, me, g.type, g.food, 0, 0, tx.id); });
      return { id: tx.id, rewards: got, noSpendRevoked: enforce(s).indexOf(me) >= 0 };
    },
    periods: function (s) {
      return [{ id: 'cur', start: s.start, end: addDays(s.start, 30) }, { id: 'prev', start: addDays(s.start, -30), end: addDays(s.start, -1) }];
    },
    listTx: function (s, me, q) {
      var src = q.ledgerId === 'cur' ? s.tx : q.ledgerId === 'prev' ? (s.oldTx || []) : s.tx.concat(s.oldTx || []);
      return src.slice().sort(function (a, b) { return a.date === b.date ? (a.id < b.id ? 1 : -1) : (a.date < b.date ? 1 : -1); })
        .map(function (r) { return Object.assign({}, r, { mine: r.person === me }); });
    },
    editTx: function (s, me, q) {
      var r = s.tx.filter(function (x) { return x.id === q.id; })[0];
      if (!r || r.person !== me) throw new Error('내 기록만 고칠 수 있어요.');
      Object.assign(r, clean(q.tx)); return { ok: true, noSpendRevoked: enforce(s).indexOf(me) >= 0 };
    },
    deleteTx: function (s, me, q) {
      var r = s.tx.filter(function (x) { return x.id === q.id; })[0];
      if (!r || r.person !== me) throw new Error('내 기록만 지울 수 있어요.');
      s.tx = s.tx.filter(function (x) { return x !== r; });
      s.logs.filter(function (l) { return l.ref === q.id && l.date === today() && (l.type === '기록' || l.type === '저축'); })
        .forEach(function (l) { log(s, me, l.type + '취소', -l.food, 0, 0, q.id); });
      return { ok: true };
    },
    feed: function (s, me, q) {
      var r = raon(s), k = Math.min(Math.max(1, q.n | 0), r.bowl);
      if (k <= 0) throw new Error('그릇이 비었어요. 기록하면 사료가 생겨요!');
      var sp = splitFeed(k, r.fed); log(s, me, '먹이', -k, sp.toFull, sp.toBones); return raon(s);
    },
    noSpend: function (s, me) {
      if (nsState(s, me) === 'done') throw new Error('오늘은 이미 무지출을 선언했어요.');
      if (countableSpend(s.tx.filter(function (r) { return r.date === today() && r.person === me; })) > 0) throw new Error('오늘은 이미 지출 기록이 있어서 무지출이 아니에요.');
      log(s, me, '무지출', RULES.NOSPEND_FOOD); return { rewards: [{ type: '무지출', food: RULES.NOSPEND_FOOD }] };
    },
    checkin: function (s, me) {
      if (s.logs.some(function (l) { return l.date === today() && l.person === me && l.type === '출석'; })) throw new Error('오늘은 이미 쓰다듬었어요.');
      log(s, me, '출석', RULES.CHECKIN_FOOD); return { rewards: [{ type: '출석', food: RULES.CHECKIN_FOOD }] };
    },
    note: function (s, me, q) {
      var text = String(q.text || '').trim(); if (!text) throw new Error('한마디를 적어 주세요.');
      var n = s.notes.filter(function (x) { return x.date === today() && x.person === me; })[0];
      if (n) { n.text = text; return { rewards: [] }; }
      s.notes.push({ date: today(), person: me, text: text, reaction: '', read: false }); log(s, me, '한마디', RULES.NOTE_FOOD);
      // 체험 모드: 잠시 뒤 유민이 읽고 반응한 것처럼
      var mine2 = s.notes[s.notes.length - 1]; mine2.read = true; mine2.reaction = '❤️';
      return { rewards: [{ type: '한마디', food: RULES.NOTE_FOOD }] };
    },
    notes: function (s, me, q) {
      if (q.markRead) s.notes.forEach(function (n) { if (n.person !== me) n.read = true; });
      return s.notes.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    },
    react: function (s, me, q) {
      var n = s.notes.filter(function (x) { return x.date === q.date && x.person !== me; })[0];
      if (!n) throw new Error('반응할 한마디를 찾지 못했어요.');
      n.reaction = n.reaction === q.value ? '' : q.value;
      return H.notes(s, me, {});
    },
    recurring: function (s) { return s.recurring; },
    delRecurring: function (s, me, q) { s.recurring = s.recurring.filter(function (r) { return r.id !== q.id; }); return s.recurring; },
    dropInbox: function (s, me, q) { s.inbox = s.inbox.filter(function (b) { return b.id !== q.id; }); return { ok: true }; },
    smsKey: function () { return { key: 's_체험용열쇠' }; },
    setBudget: function (s, me, q) { s.budget = { total: q.total, cats: q.cats }; return s.budget; },
    setRules: function (s, me, q) {
      if (!(q.rules.FULL >= 1 && q.rules.FULL <= 30)) throw new Error('숫자는 1~30 사이로 적어 주세요.');
      Object.assign(s.rules, q.rules); Object.assign(RULES, s.rules); return RULES;
    },
    reports: function (s) { return s.reports || []; },
    settings: function (s) { return s.settings; },
    setSettings: function (s, me, q) {
      if (q.name !== 'evening' && q.name !== 'note') throw new Error('모르는 설정이에요.');
      s.settings[q.name] = !!q.value; return s.settings;
    },
    shop: function (s) { return shop(s); },
    buy: function (s, me, q) {
      var it = ITEMS.filter(function (x) { return x.id === q.id; })[0];
      if (!it || it.goal) throw new Error('살 수 없는 아이템이에요.');
      var r = raon(s); if (r.bones < it.price) throw new Error('뼈다귀가 ' + (it.price - r.bones) + '개 모자라요.');
      log(s, me, '구매', 0, 0, -it.price, it.id); s.items.push({ id: it.id, on: false }); return shop(s);
    },
    equip: function (s, me, q) {
      var it = ITEMS.filter(function (x) { return x.id === q.id; })[0];
      if (it.goal && !s.items.some(function (i) { return i.id === it.id; })) s.items.push({ id: it.id, on: false });
      s.items.forEach(function (i) {
        var o = ITEMS.filter(function (x) { return x.id === i.id; })[0];
        if (i.id === it.id) i.on = !!q.on; else if (q.on && o.slot === it.slot) i.on = false;
      });
      return shop(s);
    },
    assets: function (s) { var t = totals(s); return { baseDate: s.baseDate, buckets: t.buckets, total: t.합계, goals: goals(s) }; },
    saveAssets: function (s, me, q) {
      var now = totals(s).buckets, out = [];
      s.gap = { date: today(), 초연: 0, 유민: 0 }; ['초연', '유민'].forEach(function (p) { if (q.buckets[p] && q.buckets[p].현금 != null) s.gap[p] = q.buckets[p].현금 - (now[p].현금 || 0); });
      ['초연', '유민', '공동'].forEach(function (p) { BUCKETS.forEach(function (b) { var v = q.buckets[p] && q.buckets[p][b] != null ? q.buckets[p][b] : now[p][b]; if (v) out.push({ person: p, item: b, amount: v }); }); });
      s.assets = out; s.baseDate = today(); s.tx.forEach(function (r) { r.after = false; });
      s.goals.forEach(function (g) { g.base = out.filter(function (a) { return a.item === g.item; }).reduce(function (x, a) { return x + a.amount; }, 0); g.baseDate = today(); });
      return H.assets(s);
    },
    setGoal: function (s, me, q) { s.goals.forEach(function (g) { if (g.name === q.name) { g.target = q.target; if (q.due != null) g.due = q.due; } }); return goals(s); }
  };

  global.MockApi = {
    call: function (q) {
      return new Promise(function (ok, bad) {
        setTimeout(function () {
          if (global.MockApi.offline) { bad(new Error('offline')); return; }
          try {
            var s = load(); Object.assign(RULES, s.rules);
            var out = H[q.action](s, '초연', q);
            if (q.withHome) out = { result: out, home: H.home(s, '초연') };
            save(s);
            ok({ ok: true, data: JSON.parse(JSON.stringify(out)) });
          } catch (e) { ok({ ok: false, error: e.message }); }
        }, 120);
      });
    },
    offline: /[?&]offline/.test(location.search),
    reset: function () { localStorage.removeItem(KEY); }
  };
})(window);
