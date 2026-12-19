// ===== 민초 가계부 — 앱 화면 =====
(function () {
  var CFG = window.MINCHO_CONFIG || {};
  var DEMO = !CFG.API_URL || /[?&]demo\b/.test(location.search);
  var S = {
    key: localStorage.getItem(DEMO ? 'mincho_demo_key' : 'mincho_key'),
    me: localStorage.getItem(DEMO ? 'mincho_demo_me' : 'mincho_me'),
    tab: 'home', home: null, cats: null, list: null, notes: null, shop: null, assets: null,
    draft: null, reports: null, periods: null, settings: null, stale: false, syncing: false, offline: false,
    listSel: '', filter: { q: '', cat: '', who: '' }
  };
  var CK = DEMO ? 'mincho_demo_' : 'mincho_';
  function cacheGet(name) { try { return JSON.parse(localStorage.getItem(CK + 'c_' + name)); } catch (e) { return null; } }
  function cacheSet(name, v) { try { localStorage.setItem(CK + 'c_' + name, JSON.stringify(v)); } catch (e) {} }
  var COLORS = { '초연': 'var(--series-1)', '유민': 'var(--series-2)' };
  var $app = document.getElementById('app');

  // ---------- 도구 ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function won(n) { return fmtWon(n); }
  function man(n) {
    n = Number(n) || 0;
    if (Math.abs(n) < 10000) return won(n);
    var v = n / 10000;
    var s = Math.abs(v) >= 100 ? Math.round(v).toLocaleString('ko-KR') : (Math.round(v * 10) / 10).toLocaleString('ko-KR');
    return s + '만';
  }
  function dayLabel(d) {
    var p = d.split('-'), dt = new Date(+p[0], +p[1] - 1, +p[2]);
    return (+p[1]) + '.' + (+p[2]) + ' (' + '일월화수목금토'[dt.getDay()] + ')';
  }
  function other(me) { return me === '초연' ? '유민' : '초연'; }
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function rewardText(rw) {
    if (!rw || !rw.length) return '';
    var total = rw.reduce(function (s, r) { return s + r.food; }, 0);
    return '사료 +' + total + ' (' + rw.map(function (r) { return r.type; }).join('·') + ')';
  }

  async function api(action, payload) {
    var body = Object.assign({ action: action, key: S.key }, payload || {});
    var j;
    try {
      if (DEMO) j = await MockApi.call(body);
      else {
        var res = await fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
        j = await res.json();
      }
    } catch (e) {
      var ne = new Error('인터넷 연결이 불안정해요. 연결되면 다시 시도할게요.'); ne.network = true; throw ne;
    }
    if (!j.ok) {
      if (/로그인이 필요/.test(j.error) && action !== 'login') { logout(); }
      throw new Error(j.error);
    }
    return j.data;
  }
  function saveLogin(d) {
    S.key = d.key; S.me = d.person;
    localStorage.setItem(DEMO ? 'mincho_demo_key' : 'mincho_key', d.key);
    localStorage.setItem(DEMO ? 'mincho_demo_me' : 'mincho_me', d.person);
    start();
  }
  function logout() {
    Object.keys(localStorage).forEach(function (k) { if (k.indexOf(CK + 'c_') === 0) localStorage.removeItem(k); });
    localStorage.removeItem(DEMO ? 'mincho_demo_key' : 'mincho_key');
    localStorage.removeItem(DEMO ? 'mincho_demo_me' : 'mincho_me');
    S.key = null; S.me = null; renderLogin();
  }

  // ---------- 로그인 ----------
  function renderLogin(err) {
    $app.innerHTML =
      '<div class="login"><div class="logo">' + Raon.face() + '</div><h1>민초 가계부</h1>' +
      '<p class="muted">유민 · 초연 · ' + RULES.PET_NAME + '의 가계부</p><div class="box">' +
      (DEMO
        ? '<button class="btn" data-act="demoLogin">체험해 보기</button><p class="muted">지금은 서버가 연결되지 않은 체험 모드예요. 가짜 데이터로 움직여요.</p>'
        : '<div id="gbtn" style="display:flex;justify-content:center;min-height:44px"></div>' +
          '<details><summary class="muted">구글 로그인이 안 되면: 연결 코드</summary>' +
          '<form data-form="code" class="form"><input name="code" inputmode="numeric" maxlength="6" placeholder="6자리 연결 코드"><button class="btn">연결하기</button></form></details>') +
      (err ? '<p class="err">' + esc(err) + '</p>' : '') + '</div></div>';
    if (!DEMO) loadGoogle();
  }
  function loadGoogle() {
    function init() {
      google.accounts.id.initialize({
        client_id: CFG.GOOGLE_CLIENT_ID,
        callback: function (r) { api('login', { idToken: r.credential }).then(saveLogin).catch(function (e) { renderLogin(e.message); }); }
      });
      var el = document.getElementById('gbtn');
      if (el) google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'ko' });
    }
    if (window.google && google.accounts) return init();
    var s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = init;
    document.head.appendChild(s);
  }

  // ---------- 뼈대 ----------
  var ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/></svg>',
    rec: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    shop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 14c-2.5 0-3.5-3-1.5-4 0-2 3-2.5 3.5-.5L15 9c.5-2 3.5-1.5 3.5.5 2 1 1 4-1.5 4"/><path d="M8 14l1 6h6l1-6"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01" stroke-width="3"/></svg>'
  };
  var TABS = [['home', '홈'], ['rec', '기록'], ['report', '리포트'], ['note', '한마디'], ['shop', '꾸미기']];
  ICONS.report = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>';
  var GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  function syncBadgeHtml() {
    var n = Q.items.length;
    if (n) return '<span class="sync warn">' + (S.offline ? '오프라인 · 대기 ' + n : '저장 중 ' + n) + '</span>';
    if (S.syncing) return '<span class="sync">업데이트 중…</span>';
    return '';
  }
  function updateSyncBadge() { var el = document.getElementById('syncBadge'); if (el) el.innerHTML = syncBadgeHtml(); }

  function shell(inner) {
    $app.innerHTML =
      '<header class="top"><div class="top-row"><div class="brand"><span class="dot"></span>민초 가계부</div>' +
      '<div class="top-right"><span id="syncBadge">' + syncBadgeHtml() + '</span><span class="me">' + esc(S.me) + (DEMO ? ' · 체험' : '') + '</span>' +
      '<button class="gear' + (S.tab === 'more' ? ' on' : '') + '" data-tab="more" aria-label="더보기·설정">' + GEAR + '</button></div></div>' + bannerHtml() + '</header>' +
      '<main id="view">' + inner + '</main>' +
      '<nav class="tabs">' + TABS.map(function (t) {
        return '<button data-tab="' + t[0] + '" class="' + (S.tab === t[0] ? 'on' : '') + '">' + ICONS[t[0]] + t[1] + '</button>';
      }).join('') + '</nav>';
  }

  function bannerHtml() {
    var h = S.home;
    if (!h) return '';
    var b = h.banner[S.me], ns = h.raon.today[S.me].무지출;
    if (ns === 'done')
      return '<div class="banner"><span><b>무지출 성공 중!</b> 오늘 지출을 기록하면 사료 ' + h.rules.NOSPEND_FOOD + '개가 회수돼요</span></div>';
    if (b.spend > 0)
      return '<div class="banner over"><span>오늘 지출 <b>' + won(b.spend) + '</b>' + (ns === 'revoked' ? ' · 무지출 사료가 회수됐어요' : '') + '</span></div>';
    return '<div class="banner"><span>오늘 지출 <b>0원</b> · 무지출이면 사료 <b>+' + h.rules.NOSPEND_FOOD + '</b></span><button class="mini" data-act="noSpend">오늘 무지출</button></div>';
  }

  // ---------- 홈 ----------
  function moodText(r) {
    if (r.mood === 'full') return '배불러요! 오늘 밥 다 먹었어요';
    if (r.mood === 'sad') return r.hungryDays + '일째 배고파요… 오늘 ' + r.fed + '/' + r.full + '개 먹었어요';
    return '배고파요… 오늘 ' + r.fed + '/' + r.full + '개 먹었어요';
  }
  function moodLine(r) { return '<p class="mood' + (r.mood === 'sad' ? ' sad' : '') + '" id="moodLine">' + moodText(r) + '</p>'; }
  function bowlSvg(n) {
    var spots = [[60, 31], [47, 33], [73, 33], [54, 25], [66, 25], [36, 36], [84, 36], [60, 19], [44, 27], [76, 27], [60, 37], [30, 38]];
    var dots = '';
    for (var i = 0; i < Math.min(n, spots.length); i++)
      dots += '<ellipse cx="' + spots[i][0] + '" cy="' + spots[i][1] + '" rx="6.5" ry="4.8" fill="#c0803f" stroke="#8a5428" stroke-width="1.3"/>';
    return '<svg viewBox="0 0 120 72" aria-hidden="true">' + dots +
      '<path d="M12 37 h96 q-4 30 -48 30 q-44 0 -48 -30z" fill="var(--mint-2)" stroke="var(--choc)" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<path d="M26 47 q34 8 68 0" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/></svg>';
  }
  function giversText(r) {
    var parts = RULES.PEOPLE.map(function (p) { return p + ' ' + (r.today[p].준사료 || 0) + '개'; });
    var any = RULES.PEOPLE.some(function (p) { return r.today[p].준사료 > 0; });
    return any ? '오늘 ' + parts.join(' · ') + ' 줬어요' : '오늘 아직 아무도 밥을 안 줬어요';
  }
  function streakHtml(r) {
    var ev = r.streakEvery || 7, n = r.streak || 0;
    var left = ev - (n % ev);
    var txt = n ? '🔥 <b>' + n + '일</b> 연속 배부름' + (r.bestStreak > n ? ' · 최고 ' + r.bestStreak + '일' : '') + ' · 보상까지 ' + left + '일'
      : '🔥 오늘 배부르게 하면 연속 기록이 시작돼요';
    return '<p class="streak">' + txt + ' <span class="muted">(' + ev + '일마다 뼈다귀 +' + (r.streakBones || 20) + ')</span></p>';
  }
  function levelHtml(life) {
    var lv = levelFor(life), from = levelThreshold(lv), to = levelThreshold(lv + 1);
    return { lv: lv, stage: stageFor(lv), next: Math.max(0, to - life), pct: Math.min(100, Math.round((life - from) / Math.max(1, to - from) * 100)) };
  }
  function raonCard(h) {
    var r = h.raon;
    var pips = '';
    for (var i = 0; i < r.full; i++) pips += '<span class="pip' + (i < r.fed ? ' on' : '') + '"></span>';
    var L = levelHtml(r.lifetime);
    var chips = h.rules.PEOPLE.map(function (p) {
      var t = r.today[p];
      var n = (t.기록 ? h.rules.RECORD_FOOD : 0) + (t.한마디 ? h.rules.NOTE_FOOD : 0) + (t.출석 ? h.rules.CHECKIN_FOOD : 0) + (t.무지출 === 'done' ? h.rules.NOSPEND_FOOD : 0) + t.저축;
      return '<span class="chip">' + p + ' · 오늘 받은 사료 +' + n + '</span>';
    }).join('');
    return '<section class="card raon-card" id="raonCard">' +
      '<div class="stage-wrap" id="stageWrap"><div class="bubble" id="bubble"></div>' +
      '<div class="raon-stage" id="raon" data-act="feed1" aria-label="' + RULES.PET_NAME + '를 누르면 사료를 한 개 줘요">' +
      Raon.svg({ stage: r.stage, mood: r.mood, items: r.equipped }) + '</div></div>' +
      '<div class="raon-name" id="raonName">' + esc(RULES.PET_NAME) + ' <small>Lv.' + r.level + ' · ' + esc(stageName(r.stage)) + '</small></div>' +
      moodLine(r) + '<div class="pips" id="pips" aria-label="배부름">' + pips + '</div>' +
      '<div class="bowl-area"><button class="bowl-btn" id="bowl" data-act="feed1" aria-label="사료 그릇">' + bowlSvg(r.bowl) + '</button>' +
      '<div class="bowl-side"><div>그릇에 사료 <span class="count" id="bowlCount">' + r.bowl + '</span>개</div>' +
      '<div class="bowl-btns"><button class="btn small" data-act="feed1" id="feed1Btn"' + (r.bowl ? '' : ' disabled') + '>한 개 주기</button>' +
      '<button class="btn small ghost" data-act="feedAll" id="feedAllBtn"' + (r.bowl ? '' : ' disabled') + '>다 주기</button></div></div></div>' +
      '<div class="bones"><span id="piggy" class="piggy">🐷</span> 뼈다귀 저금통 <b id="bonesCount">' + r.bones + '</b>개 · 다음 레벨까지 <span id="lvNext">' + L.next + '</span>개</div>' +
      '<div class="bar lvbar"><i id="lvFill" style="width:' + L.pct + '%"></i></div>' +
      '<p class="givers" id="givers">' + giversText(r) + '</p>' + streakHtml(r) +
      '<div class="chips">' + chips + '</div></section>';
  }
  function missionCard(h) {
    var R = h.rules, t = h.raon.today[S.me], b = h.banner[S.me];
    function row(icon, title, food, done, btn) {
      return '<div class="mission' + (done ? ' done' : '') + '"><span class="mi">' + icon + '</span><div class="mt"><b>' + title + '</b><span class="muted">사료 +' + food + '</span></div>' +
        (done ? '<span class="check">✓</span>' : btn) + '</div>';
    }
    var ns;
    if (t.무지출 === 'done') ns = '<span class="check">✓</span>';
    else if (b.spend > 0) ns = '<span class="muted small">오늘은 지출 있음</span>';
    else ns = '<button class="btn small" data-act="noSpend">선언</button>';
    var nsRow = '<div class="mission' + (t.무지출 === 'done' ? ' done' : '') + '"><span class="mi">🚫</span><div class="mt"><b>오늘 무지출</b><span class="muted">사료 +' + R.NOSPEND_FOOD + ' · 지출 기록하면 회수</span></div>' + ns + '</div>';
    return '<section class="card"><h2>오늘의 미션 · ' + esc(S.me) + '</h2>' +
      row('🐾', RULES.PET_NAME + ' 쓰다듬기 (출석)', R.CHECKIN_FOOD, t.출석, '<button class="btn small" data-act="checkin">쓰다듬기</button>') +
      row('🧾', '가계부 기록하기', R.RECORD_FOOD, t.기록, '<button class="btn small ghost" data-tab="rec">기록하러</button>') +
      row('💬', other(S.me) + '에게 한마디', R.NOTE_FOOD, t.한마디, '<button class="btn small ghost" data-tab="note">쓰러 가기</button>') +
      nsRow +
      '<div class="mission bonus"><span class="mi">💰</span><div class="mt"><b>보너스 · 저축 기록</b><span class="muted">' + (R.SAVING_MIN / 10000) + '만 원 이상 1건마다 +' + R.SAVING_FOOD + (t.저축 > 0 ? ' · 오늘 +' + t.저축 : '') + '</span></div>' +
      '<button class="btn small ghost" data-tab="rec">기록하러</button></div>' +
      '<p class="muted" style="margin:10px 0 0">하루 ' + R.FULL + '개 먹으면 배불러요. 그 뒤에 주는 사료는 뼈다귀가 돼서 꾸미기에 써요.</p></section>';
  }
  function nextSpecial(goal) {
    var next = ITEMS.filter(function (it) { return it.goal === goal.name && (goal.pct == null || it.pct > goal.pct); })[0];
    return next ? next.pct + '%가 되면 \'' + next.name + '\'이(가) 열려요' : '특별 아이템을 모두 열었어요!';
  }
  function etaHtml(g) {
    if (!g.target) return '';
    if (g.current >= g.target) return '<div class="eta done">🎉 목표 달성!</div>';
    if (!g.eta) return '<div class="eta muted">저축 기록이 쌓이면 달성 예상일을 알려드려요</div>';
    var p = g.eta.split('-');
    return '<div class="eta">📅 이 속도면 <b>' + p[0] + '년 ' + (+p[1]) + '월</b> 달성 <span class="muted">(최근 월 ' + man(g.perMonth) + '씩)</span></div>';
  }
  function goalsCard(h) {
    return '<section class="card"><h2>목표</h2>' + h.goals.map(function (g) {
      var pct = g.pct == null ? 0 : g.pct;
      return '<div class="goal"><div class="row"><b>' + esc(g.name) + '</b><span class="amt">' + man(g.current) + ' / ' +
        (g.target ? man(g.target) : '목표 미정') + (g.pct != null ? ' · <b>' + g.pct + '%</b>' : '') + '</span></div>' +
        '<div class="bar"><i style="width:' + pct + '%"></i>' + [25, 50, 75].map(function (t) { return '<span class="tick" style="left:' + t + '%"></span>'; }).join('') + '</div>' +
        '<div class="next">' + (g.target ? nextSpecial(g) : '<a href="#" data-act="goMore">목표 금액을 정해 주세요</a>') + '</div>' + etaHtml(g) + '</div>';
    }).join('') + '</section>';
  }
  function assetsCard(h) {
    var a = h.assets;
    return '<section class="card"><h2>재산 합계</h2><div class="hero">' + won(a.합계) + '</div>' +
      '<div class="split"><span><i class="sw" style="background:' + COLORS['초연'] + '"></i>초연 ' + man(a.초연) + '</span>' +
      '<span><i class="sw" style="background:' + COLORS['유민'] + '"></i>유민 ' + man(a.유민) + '</span>' +
      '<span><i class="sw" style="background:var(--mint-3)"></i>공동 ' + man(a.공동) + '</span></div></section>';
  }
  function spendCard(h) {
    var p = h.period, people = h.rules.PEOPLE;
    var max = Math.max.apply(null, people.map(function (x) { return p.spend[x] || 0; }).concat([1]));
    var top = p.top, tmax = top.length ? top[0].total : 1;
    var range = p.start.slice(5).replace('-', '.') + '~' + p.end.slice(5).replace('-', '.');
    return '<section class="card"><h2>이번 기간 지출 <span class="muted">(' + range + ')</span></h2>' +
      people.map(function (x) {
        var v = p.spend[x] || 0;
        return '<div class="hbar"><div class="lbl"><span><i class="sw" style="background:' + COLORS[x] + '"></i>' + x + '</span><b>' + won(v) + '</b></div>' +
          '<div class="track"><i style="width:' + (v / max * 100) + '%;background:' + COLORS[x] + '"></i></div></div>';
      }).join('') +
      '<h2 style="margin-top:18px">많이 쓴 곳 TOP 5</h2>' +
      (top.length ? '<div class="legend"><span><i class="sw" style="background:' + COLORS['초연'] + '"></i>초연</span><span><i class="sw" style="background:' + COLORS['유민'] + '"></i>유민</span></div>' : '<p class="muted">아직 지출 기록이 없어요.</p>') +
      top.map(function (c, i) {
        return '<div class="hbar" data-act="tip" data-i="' + i + '"><div class="lbl"><span>' + (i + 1) + '. ' + esc(c.category) + '</span><b>' + won(c.total) + '</b></div>' +
          '<div class="track" style="width:' + Math.max(4, c.total / tmax * 100) + '%">' +
          people.map(function (x) { return c[x] ? '<i style="flex:' + c[x] + ';background:' + COLORS[x] + '"></i>' : ''; }).join('') + '</div>' +
          '<div class="tip" hidden>' + people.map(function (x) { return x + ' ' + won(c[x] || 0); }).join(' · ') + '</div></div>';
      }).join('') + '</section>';
  }
  function trendCard(h) {
    var pts = h.trend;
    var W = 320, H = 150, L = 8, R = 8, T = 16, B = 24;
    var vals = pts.map(function (p) { return p.total; });
    var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
    if (mn === mx) { mn = mn * 0.9; mx = mx * 1.1 || 1; }
    var pad = (mx - mn) * 0.15; mn -= pad; mx += pad;
    var x = function (i) { return pts.length === 1 ? W / 2 : L + i * (W - L - R) / (pts.length - 1); };
    var y = function (v) { return T + (1 - (v - mn) / (mx - mn)) * (H - T - B); };
    var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.total).toFixed(1); }).join(' ');
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="월별 재산 추이">' +
      [0.25, 0.5, 0.75].map(function (f) { var yy = T + f * (H - T - B); return '<line x1="0" x2="' + W + '" y1="' + yy + '" y2="' + yy + '" stroke="var(--line)" stroke-width="1"/>'; }).join('') +
      (pts.length > 1 ? '<path d="' + line + '" fill="none" stroke="var(--mint-3)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' : '') +
      pts.map(function (p, i) {
        return '<circle cx="' + x(i) + '" cy="' + y(p.total) + '" r="4.5" fill="var(--mint-3)" stroke="var(--card)" stroke-width="2"/>' +
          '<rect x="' + (x(i) - 16) + '" y="0" width="32" height="' + H + '" fill="transparent" data-act="trendTip" data-i="' + i + '"/>';
      }).join('') +
      '<text x="' + x(0) + '" y="' + (H - 6) + '" font-size="11" fill="var(--ink-2)" text-anchor="' + (pts.length > 1 ? 'start' : 'middle') + '">' + pts[0].date.slice(5).replace('-', '.') + '</text>' +
      (pts.length > 1 ? '<text x="' + x(pts.length - 1) + '" y="' + (H - 6) + '" font-size="11" fill="var(--ink-2)" text-anchor="end">' + pts[pts.length - 1].date.slice(5).replace('-', '.') + '</text>' : '') +
      '</svg>';
    var last = pts[pts.length - 1];
    return '<section class="card trend"><h2>재산 추이</h2><div class="tipbox" id="trendTip">' + last.date.slice(5).replace('-', '.') + ' · ' + won(last.total) + '</div>' + svg +
      (pts.length < 3 ? '<p class="muted">매달 10일과 재산을 고칠 때마다 점이 하나씩 늘어요.</p>' : '') + '</section>';
  }
  function periodLabel(name) {
    var m = String(name).match(/(\d{4})\.(\d{2})\.(\d{2})~(\d{4})\.(\d{2})\.(\d{2})/);
    return m ? (+m[2]) + '/' + (+m[3]) + ' ~ ' + (+m[5]) + '/' + (+m[6]) : String(name);
  }
  function recapBody(rp) {
    return rp.people.map(function (x) {
      return '<div class="recap-p"><span class="who" style="background:' + COLORS[x.person] + '">' + esc(x.person) + '</span>' +
        '<span>수입 <b>' + man(x.income) + '</b></span><span>지출 <b>' + man(x.spend) + '</b></span><span>저축 <b>' + man(x.saving) + '</b></span>' +
        (x.top ? '<div class="muted small">많이 쓴 곳: ' + esc(x.top) + '</div>' : '') + '</div>';
    }).join('') + (rp.assetChange != null ? '<p class="recap-a">재산 변화 <b class="' + (rp.assetChange >= 0 ? 'up' : 'down') + '">' + (rp.assetChange >= 0 ? '+' : '') + man(rp.assetChange) + '</b></p>' : '');
  }
  function recapCard(rp) {
    return '<section class="card recap"><h2>📅 재테크데이 · 지난 기간 결산 <span class="muted">(' + esc(periodLabel(rp.period)) + ')</span></h2>' + recapBody(rp) +
      '<button class="btn small ghost" data-tab="report">지난 결산 모두 보기</button></section>';
  }
  function renderHome() {
    var h = S.home;
    syncShown();
    shell(raonCard(h) + (h.recap ? recapCard(h.recap) : '') + missionCard(h) + goalsCard(h));
  }
  function renderReport() {
    var h = S.home;
    var rp = S.reports == null ? '<p class="loading">불러오는 중…</p>' : S.reports.length ? S.reports.map(function (x) {
      return '<div class="recap-item"><div class="note-h"><span>' + esc(periodLabel(x.period)) + '</span></div>' + recapBody(x) + '</div>';
    }).join('') : '<p class="muted">첫 결산은 다음 10일 재테크데이에 생겨요.</p>';
    shell(assetsCard(h) + spendCard(h) + trendCard(h) + '<section class="card"><h2>지난 기간 결산</h2>' + rp + '</section>');
  }

  // ---------- 기록 ----------
  function kinds() { return ['지출', '수입', '저축·투자']; }
  function catOptions(kind, sel) {
    return '<option value="">카테고리 고르기</option>' + (S.cats || []).filter(function (c) { return c.kind === kind; }).map(function (c) {
      return '<option' + (c.category === sel ? ' selected' : '') + '>' + esc(c.category) + '</option>';
    }).join('');
  }
  function txForm(d, mode) {
    var hint = mode === 'edit' ? '' : d.category
      ? '<div class="hint">' + ({ '키워드': '키워드로', '지난 기록': '지난 기록을 보고', 'AI': 'AI가' }[d.source] || '') + ' 분류했어요. 맞는지 확인해 주세요.</div>'
      : '<div class="hint need">카테고리를 골라 주세요.</div>';
    return '<form class="form" data-form="' + (mode === 'edit' ? 'edit' : 'save') + '">' + hint +
      '<div class="seg">' + kinds().map(function (k) { return '<button type="button" data-act="kind" data-k="' + k + '" class="' + (d.kind === k ? 'on' : '') + '">' + k + '</button>'; }).join('') + '</div>' +
      '<label>카테고리<select name="category">' + catOptions(d.kind || '지출', d.category) + '</select></label>' +
      '<label>내용<input name="content" value="' + esc(d.content) + '" maxlength="100"></label>' +
      '<div class="row" style="gap:10px"><label style="flex:1">금액<input name="amount" inputmode="numeric" value="' + (d.amount || '') + '" placeholder="0"></label>' +
      '<label style="flex:1">날짜<input name="date" type="date" value="' + esc(d.date) + '" max="' + S.home.today + '"></label></div>' +
      '<label>메모 (선택)<input name="memo" value="' + esc(d.memo || '') + '" maxlength="200"></label>' +
      '<div class="actions">' + (mode === 'edit'
        ? '<button type="button" class="btn ghost" data-act="delTx">지우기</button><button class="btn">고치기</button>'
        : '<button type="button" class="btn ghost" data-act="cancelDraft">취소</button><button class="btn">저장</button>') + '</div></form>';
  }
  function listHtml(rows) {
    if (!rows) return '<p class="loading">불러오는 중…</p>';
    if (!rows.length) return '<p class="muted">아직 기록이 없어요.</p>';
    var out = '', last = '';
    rows.forEach(function (r) {
      if (r.date !== last) { out += '<li class="day">' + dayLabel(r.date) + '</li>'; last = r.date; }
      var cls = r.kind === '수입' ? 'in' : r.kind === '저축·투자' ? 'save' : '';
      var sign = r.kind === '수입' ? '+' : r.kind === '저축·투자' ? '→' : '−';
      out += '<li class="tx' + (r.mine && !r.pending ? ' mine' : '') + (r.pending ? ' pending' : '') + '"' + (r.mine && !r.pending ? ' data-act="openTx" data-id="' + esc(r.id) + '"' : '') + '><div>' +
        '<span class="who" style="background:' + COLORS[r.person] + '">' + esc(r.person) + '</span>' + esc(r.content) +
        '<div class="c">' + (r.pending ? '⏳ 저장 중 · ' : '') + esc(r.kind) + ' · ' + esc(r.category) + (r.memo ? ' · ' + esc(r.memo) : '') + '</div></div>' +
        '<div class="a ' + cls + '">' + sign + ' ' + won(r.amount) + '</div></li>';
    });
    return '<ul class="list">' + out + '</ul>';
  }
  // 자주 쓰는 항목: 내 최근 기록에서 많이 쓴 내용 8개 (마지막 금액으로)
  function favorites() {
    var src = S.favSource || [], by = {};
    src.forEach(function (r) {
      if (!r.mine || r.pending) return;
      var k = r.kind + '|' + r.category + '|' + String(r.content).trim();
      var o = by[k] || (by[k] = { kind: r.kind, category: r.category, content: String(r.content).trim(), amount: r.amount, n: 0, last: r.date });
      o.n++;
      if (r.date > o.last) { o.last = r.date; o.amount = r.amount; }
    });
    return Object.keys(by).map(function (k) { return by[k]; }).filter(function (o) { return o.content; })
      .sort(function (a, b) { return b.n - a.n || (a.last < b.last ? 1 : -1); }).slice(0, 8);
  }
  function filteredList() {
    var f = S.filter, q = f.q.trim().toLowerCase();
    return (S.list || []).filter(function (r) {
      if (f.who === 'me' && !r.mine) return false;
      if (f.who === 'other' && r.mine) return false;
      if (f.cat) { var p = f.cat.split(':'); if (p[0] === 'k' ? r.kind !== p[1] : r.category !== p[1]) return false; }
      if (q && (r.content + ' ' + r.category + ' ' + (r.memo || '') + ' ' + r.person).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function listSummary(rows) {
    var sp = rows.filter(function (r) { return r.kind === '지출'; }).reduce(function (a, r) { return a + r.amount; }, 0);
    return rows.length + '건' + (sp ? ' · 지출 합계 <b>' + won(sp) + '</b>' : '');
  }
  function renderRec() {
    var b = S.home.banner[S.me];
    S.favs = favorites();
    var favHtml = S.favs.length ? '<div class="favs">' + S.favs.map(function (f, i) {
      return '<button class="fav" data-act="fav" data-i="' + i + '">' + esc(f.content) + ' <span>' + man(f.amount) + '</span></button>';
    }).join('') + '</div>' : '';
    var catOpts = '<option value="">전체</option>' + kinds().map(function (k) { return '<option value="k:' + k + '"' + (S.filter.cat === 'k:' + k ? ' selected' : '') + '>' + k + ' 전체</option>'; }).join('') +
      (S.cats || []).map(function (c) { return '<option value="c:' + esc(c.category) + '"' + (S.filter.cat === 'c:' + c.category ? ' selected' : '') + '>' + esc(c.kind) + ' · ' + esc(c.category) + '</option>'; }).join('');
    var perOpts = '<option value="">최근 (이번 + 지난 기간)</option>' + (S.periods || []).map(function (p) {
      return '<option value="' + esc(p.id) + '"' + (S.listSel === p.id ? ' selected' : '') + '>' + p.start.slice(2).replace(/-/g, '.') + ' ~ ' + p.end.slice(5).replace(/-/g, '.') + '</option>';
    }).join('');
    var rows = filteredList();
    shell('<section class="card"><h2>한 줄로 적기</h2>' +
      '<form class="quick" data-form="parse"><input name="q" placeholder="예) 택시 탔어 8000 · 어제 점심 1.2만" autocomplete="off" enterkeyhint="done"><button class="btn">확인</button></form>' +
      favHtml +
      '<div id="draft">' + (S.draft ? txForm(S.draft) : '<p class="muted" style="margin:10px 0 0">평소 말투로 적거나, 자주 쓰는 항목을 눌러요. 내 기록은 눌러서 고칠 수 있어요.</p>') + '</div></section>' +
      (b.spend === 0 && S.home.raon.today[S.me].무지출 !== 'done' ? '<button class="btn ghost" style="width:100%" data-act="noSpend">오늘은 돈을 안 썼어요 (무지출 +' + S.home.rules.NOSPEND_FOOD + ')</button>' : '') +
      '<section class="card"><h2>기록 보기</h2>' +
      '<div class="filters"><select data-change="period">' + perOpts + '</select>' +
      '<input type="search" data-input="q" placeholder="검색: 내용·카테고리·메모" value="' + esc(S.filter.q) + '">' +
      '<div class="row" style="gap:8px"><select data-change="cat" style="flex:1">' + catOpts + '</select>' +
      '<div class="seg seg2">' + [['', '전체'], ['me', '나'], ['other', other(S.me)]].map(function (w) {
        return '<button type="button" data-act="who" data-w="' + w[0] + '" class="' + (S.filter.who === w[0] ? 'on' : '') + '">' + w[1] + '</button>';
      }).join('') + '</div></div></div>' +
      '<p class="muted" id="txSum">' + (S.list ? listSummary(rows) : '') + '</p>' +
      '<div id="txList">' + listHtml(S.list ? rows : null) + '</div></section>');
  }
  function updateList() {
    var rows = filteredList();
    if (document.getElementById('txList')) document.getElementById('txList').innerHTML = listHtml(rows);
    if (document.getElementById('txSum')) document.getElementById('txSum').innerHTML = listSummary(rows);
  }

  // ---------- 한마디 ----------
  var REACTS = ['❤️', '😂', '👍', '🥹'];
  function renderNote() {
    var nt = S.home.notesToday || {};
    var mine = nt[S.me], theirs = nt[other(S.me)];
    var hist = (S.notes || []).filter(function (n) { return n.date !== S.home.today; });
    var byDate = {};
    hist.forEach(function (n) { (byDate[n.date] = byDate[n.date] || {})[n.person] = n; });
    function reactBar(date, cur) {
      return '<div class="reacts">' + REACTS.map(function (e) {
        return '<button class="react' + (cur === e ? ' on' : '') + '" data-act="react" data-date="' + date + '" data-v="' + e + '">' + e + '</button>';
      }).join('') + '</div>';
    }
    shell('<section class="card"><h2>오늘의 한마디 · ' + dayLabel(S.home.today) + '</h2>' +
      '<div class="note-h"><span>' + esc(other(S.me)) + '</span></div>' +
      '<div class="note' + (theirs ? '' : ' empty') + '">' + (theirs ? esc(theirs.text) : '아직 안 썼어요') + '</div>' +
      (theirs ? reactBar(S.home.today, theirs.reaction) : '') +
      '<div class="note-h"><span>나 (' + esc(S.me) + ')</span>' +
      (mine ? '<span>' + (mine.reaction ? other(S.me) + '의 반응 ' + mine.reaction + ' · ' : '') + (mine.read ? '읽음 ✓' : '아직 안 읽음') + '</span>' : '<span>쓰면 사료 +' + S.home.rules.NOTE_FOOD + '</span>') + '</div>' +
      '<form class="form" data-form="note" style="margin-top:0"><textarea name="text" maxlength="300" placeholder="' + esc(other(S.me)) + '에게 오늘 한마디">' + esc(mine ? mine.text : '') + '</textarea>' +
      '<button class="btn">' + (mine ? '고치기' : '보내기') + '</button></form></section>' +
      '<section class="card"><h2>지난 한마디</h2>' + (S.notes == null ? '<p class="loading">불러오는 중…</p>' :
        Object.keys(byDate).length ? Object.keys(byDate).map(function (d) {
          return '<div class="note-h"><span>' + dayLabel(d) + '</span></div>' + ['초연', '유민'].filter(function (p) { return byDate[d][p]; }).map(function (p) {
            var n = byDate[d][p];
            return '<div class="note" style="margin-bottom:6px"><span class="tx"><span class="who" style="background:' + COLORS[p] + '">' + p + '</span></span>' + esc(n.text) +
              (n.reaction ? ' <span class="react-tag">' + n.reaction + '</span>' : '') + '</div>' +
              (p !== S.me ? reactBar(d, n.reaction) : '');
          }).join('');
        }).join('') : '<p class="muted">아직 없어요.</p>') + '</section>');
  }

  // ---------- 꾸미기 ----------
  function itemCard(it) {
    var btn;
    if (it.goal && !it.owned) btn = '<button class="btn small ghost" disabled>' + it.goal + ' ' + it.pct + '%</button>';
    else if (!it.owned) btn = '<button class="btn small" data-act="buy" data-id="' + it.id + '"' + (S.shop.bones < it.price ? ' disabled' : '') + '>뼈다귀 ' + it.price + '</button>';
    else btn = '<button class="btn small' + (it.equipped ? ' ghost' : '') + '" data-act="equip" data-id="' + it.id + '" data-on="' + (it.equipped ? '' : '1') + '">' + (it.equipped ? '벗기' : '입히기') + '</button>';
    return '<div class="item' + (it.equipped ? ' on' : '') + (it.goal && !it.owned ? ' locked' : '') + '"><div class="pic">' + Raon.icon(it.id) + '</div><div class="nm">' + esc(it.name) + '</div>' + btn + '</div>';
  }
  function renderShop() {
    if (!S.shop) { shell('<p class="loading">불러오는 중…</p>'); return; }
    var r = S.home.raon;
    shell('<section class="card raon-card"><div class="raon-stage">' + Raon.svg({ stage: r.stage, mood: 'full', items: S.shop.equipped }) + '</div>' +
      '<div class="raon-name">뼈다귀 ' + S.shop.bones + '개</div><p class="muted">배부른 뒤에 준 사료와 무지출 보너스가 뼈다귀로 쌓여요.</p></section>' +
      '<section class="card"><h2>상점</h2><div class="grid">' + S.shop.items.filter(function (i) { return !i.goal; }).map(itemCard).join('') + '</div></section>' +
      '<section class="card"><h2>특별 아이템 · 목표를 채우면 열려요</h2><div class="grid">' + S.shop.items.filter(function (i) { return i.goal; }).map(itemCard).join('') + '</div></section>');
  }

  // ---------- 더보기 ----------
  function renderMore() {
    var a = S.assets, R = S.home.rules;
    var assetHtml = !a ? '<p class="loading">불러오는 중…</p>' :
      '<p class="muted">재테크데이에 계좌·주식 평가액을 새로 넣어요. 저장하면 기준일이 오늘로 바뀌고, 오늘까지의 수입·지출은 잔액에 들어 있다고 봐요. (지금 기준일 ' + esc(a.baseDate) + ')</p>' +
      '<form class="form" data-form="assets">' + ['초연', '유민', '공동'].map(function (p) {
        var rows = a.rows.filter(function (r) { return r.person === p; });
        if (!rows.length) return '';
        return '<div class="note-h"><span>' + p + '</span></div>' + rows.map(function (r) {
          return '<label>' + esc(r.item) + ' · ' + esc(r.org) + (r.memo ? ' <span class="muted">(' + esc(r.memo) + ')</span>' : '') +
            '<input name="a' + r.row + '" inputmode="numeric" value="' + r.amount + '"></label>';
        }).join('');
      }).join('') + '<button class="btn">재산 저장</button></form>';
    var goalHtml = '<form class="form" data-form="goals">' + S.home.goals.map(function (g) {
      return '<label>' + esc(g.name) + ' 목표 (원)<input name="' + esc(g.name) + '" inputmode="numeric" value="' + (g.target || '') + '" placeholder="예) 30000000"></label>';
    }).join('') + '<button class="btn">목표 저장</button></form>';
    var st = S.settings;
    var setHtml = !st ? '<p class="loading">불러오는 중…</p>' :
      '<label class="toggle"><input type="checkbox" data-change="evening"' + (st.evening ? ' checked' : '') + '><span>저녁 9시 미션 알림 메일<br><small class="muted">미션이 남았거나 ' + esc(RULES.PET_NAME) + '가 배고프면 보내요</small></span></label>' +
      '<label class="toggle"><input type="checkbox" data-change="note"' + (st.note ? ' checked' : '') + '><span>한마디 알림 메일<br><small class="muted">' + esc(other(S.me)) + '가 한마디를 쓰면 보내요</small></span></label>' +
      '<p class="muted small">💡 아이폰 \'단축어\' 앱 → 자동화 → 특정 시간(예: 밤 9시) → \'URL 열기\'에 앱 주소를 넣으면 매일 그 시간에 앱이 열려요.</p>';
    shell('<section class="card"><h2>알림 메일</h2>' + setHtml + '</section>' +
      '<section class="card"><h2>재산 기준 잔액 수정</h2>' + assetHtml + '</section>' +
      '<section class="card"><h2>목표 금액</h2>' + goalHtml + '</section>' +
      '<section class="card"><h2>' + esc(RULES.PET_NAME) + ' 규칙</h2><p class="muted" style="margin:0">' +
      '사람마다 하루 한 번씩: 쓰다듬기(출석) +' + R.CHECKIN_FOOD + ' · 가계부 기록 +' + R.RECORD_FOOD + ' · 한마디 +' + R.NOTE_FOOD + ' · 무지출 선언 +' + R.NOSPEND_FOOD + '<br>' +
      '보너스: ' + (R.SAVING_MIN / 10000) + '만 원 이상 저축·투자 기록 1건마다 +' + R.SAVING_FOOD + '<br>' +
      '둘이 합쳐 하루 ' + R.FULL + '개 먹으면 배불러요. 남은 사료는 다음 날로 안 넘어가요. 배부른 뒤에 준 사료는 뼈다귀 저금통으로 가요.<br>' +
      '무지출을 선언한 날 지출을 기록하면 사료 ' + R.NOSPEND_FOOD + '개가 회수돼요. 무지출을 깨지 않는 지출: ' + R.EXCLUDED.join(', ') + '</p></section>' +
      '<section class="card"><div class="row"><span>' + esc(S.me) + '(으)로 로그인됨</span><button class="btn small ghost" data-act="logout">로그아웃</button></div></section>');
  }

  // ---------- 그리기 / 불러오기 ----------
  function render() {
    if (!S.home) { $app.innerHTML = '<p class="loading">' + RULES.PET_NAME + ' 부르는 중…</p>'; return; }
    ({ home: renderHome, rec: renderRec, report: renderReport, note: renderNote, shop: renderShop, more: renderMore })[S.tab]();
  }
  function busy() { return FEED.pending || FEED.flying || FEED.inflight || Q.running; }
  async function refresh() {
    S.syncing = true; updateSyncBadge();
    try {
      var h = await api('home');
      S.home = h; S.stale = false; S.offline = false; cacheSet('home', h);
      if (!busy() && !(S.tab === 'rec' && S.draft) && !document.querySelector('textarea:focus,input:focus')) render();
    } finally { S.syncing = false; updateSyncBadge(); }
  }
  var LOADERS = {
    rec: async function () {
      if (!S.cats) { S.cats = await api('categories'); cacheSet('cats', S.cats); }
      if (!S.periods) api('periods').then(function (p) { S.periods = p; cacheSet('periods', p); if (S.tab === 'rec' && !S.draft) render(); }).catch(function () {});
      var l = await api('listTx', S.listSel ? { ledgerId: S.listSel } : {});
      S.list = l; if (!S.listSel) { S.favSource = l; cacheSet('list', l); }
    },
    note: async function () { S.notes = await api('notes', { markRead: true }); cacheSet('notes', S.notes); },
    shop: async function () { S.shop = await api('shop'); cacheSet('shop', S.shop); },
    report: async function () { S.reports = await api('reports'); cacheSet('reports', S.reports); },
    more: async function () {
      var r = await Promise.all([api('assets'), api('settings')]);
      S.assets = r[0]; S.settings = r[1]; cacheSet('assets', S.assets); cacheSet('settings', S.settings);
    }
  };
  function fromCache(tab) {
    if (tab === 'rec') { if (!S.list) { S.list = cacheGet('list'); S.favSource = S.list; } if (!S.cats) S.cats = cacheGet('cats'); if (!S.periods) S.periods = cacheGet('periods'); }
    if (tab === 'note' && !S.notes) S.notes = cacheGet('notes');
    if (tab === 'shop' && !S.shop) S.shop = cacheGet('shop');
    if (tab === 'report' && !S.reports) S.reports = cacheGet('reports');
    if (tab === 'more') { if (!S.assets) S.assets = cacheGet('assets'); if (!S.settings) S.settings = cacheGet('settings'); }
  }
  async function go(tab) {
    if (FEED.pending) flushFeed();
    fromCache(tab);
    S.tab = tab; render(); window.scrollTo(0, 0);
    if (!LOADERS[tab]) return;
    try {
      await LOADERS[tab]();
      if (S.tab === tab && !(tab === 'rec' && S.draft) && !document.querySelector('textarea:focus,input:focus')) render();
    } catch (e) { toast(e.message); }
  }
  function errorScreen(msg) {
    $app.innerHTML = '<div class="login"><div class="logo">' + Raon.face() + '</div><p class="err">' + esc(msg) + '</p>' +
      '<button class="btn" data-act="retry">다시 시도</button></div>';
  }
  async function start() {
    var c = cacheGet('home');
    if (c && c.me === S.me) { S.home = c; S.stale = true; }
    render();
    processQueue();
    try { await refresh(); }
    catch (e) { if (S.stale) { S.offline = !!e.network; updateSyncBadge(); toast(e.message); } else errorScreen(e.message); }
  }

  // ---------- 저장 대기열 (인터넷이 끊겨도 기록이 사라지지 않게) ----------
  var Q = { items: [], running: false, timer: null };
  try { Q.items = JSON.parse(localStorage.getItem(CK + 'queue')) || []; } catch (e) { Q.items = []; }
  function qSave() { try { localStorage.setItem(CK + 'queue', JSON.stringify(Q.items)); } catch (e) {} updateSyncBadge(); }
  function enqueue(action, payload, meta) {
    Q.items.push({ id: 'q' + Date.now() + Math.random().toString(36).slice(2, 6), action: action, payload: payload, meta: meta || {} });
    qSave(); processQueue();
  }
  async function processQueue() {
    if (Q.running || !Q.items.length || !S.key) return;
    Q.running = true; var did = false;
    try {
      while (Q.items.length) {
        var it = Q.items[0];
        try {
          var res = await api(it.action, it.payload);
          Q.items.shift(); qSave(); did = true;
          if (it.meta.kind === 'tx' && res && res.noSpendRevoked) toast('무지출 사료 ' + RULES.NOSPEND_FOOD + '개가 회수됐어요 (지출 기록)');
        } catch (e) {
          if (e.network) { S.offline = true; updateSyncBadge(); clearTimeout(Q.timer); Q.timer = setTimeout(processQueue, 20000); break; }
          Q.items.shift(); qSave();
          toast('저장하지 못했어요: ' + e.message);
          if (S.list && it.meta.tmpId) S.list = S.list.filter(function (r) { return r.id !== it.meta.tmpId; });
          did = true;
        }
      }
    } finally { Q.running = false; }
    if (did) {
      S.offline = false; updateSyncBadge();
      try {
        if (S.tab === 'rec') await LOADERS.rec();
        if (S.tab === 'note') await LOADERS.note();
        await refresh();
      } catch (e) {}
    }
  }
  window.addEventListener('online', function () { processQueue(); });
  // 인터넷이 없을 때: 이 폰에 있는 규칙과 내 지난 기록으로 분류
  function localParse(q) {
    var p = parseEntry(q, S.home.today), hist = S.favSource || [], c = null, src = '';
    var exact = hist.filter(function (h) { return String(h.content).trim() === p.content; });
    if (p.content && exact.length) { c = classifyByHistory(p.content, exact); src = '지난 기록'; }
    if (!c) { c = classifyByKeywords(q); src = '키워드'; }
    if (!c && p.content) { c = classifyByHistory(p.content, hist); src = '지난 기록'; }
    return { date: p.date, amount: p.amount, content: p.content || q, kind: c ? c.kind : '', category: c ? c.category : '', source: c ? src + ' · 오프라인' : '' };
  }
  // 저장 전에 화면에 먼저 반영 (서버 규칙과 같게 계산)
  function optimisticTx(tx) {
    var h = S.home, t = h.raon.today[S.me], got = [];
    if (!t.기록) { t.기록 = true; h.raon.bowl += RULES.RECORD_FOOD; got.push({ type: '기록', food: RULES.RECORD_FOOD }); }
    if (tx.kind === '저축·투자' && tx.amount >= RULES.SAVING_MIN) { t.저축 += RULES.SAVING_FOOD; h.raon.bowl += RULES.SAVING_FOOD; got.push({ type: '저축', food: RULES.SAVING_FOOD }); }
    if (tx.date === h.today && tx.kind === '지출' && RULES.EXCLUDED.indexOf(tx.category) < 0) {
      h.banner[S.me].spend += tx.amount;
      if (t.무지출 === 'done') { t.무지출 = 'revoked'; h.raon.bowl = Math.max(0, h.raon.bowl - RULES.NOSPEND_FOOD); got.revoked = true; }
    }
    return got;
  }

  // ---------- 사료 주기 (바로 반응 + 모아서 저장) ----------
  var FEED = { pending: 0, timer: null, inflight: false, flying: 0, server: null, shownFed: 0, shownBones: 0, shownLife: 0, lastBubble: 0 };
  var LINES = {
    eat: ['냠냠! 고마워 {me}!', '맛있다멍!', '하나만 더…', '{me} 최고!', '꼬르륵이 멈췄어', '오늘도 챙겨줘서 고마워', '아삭아삭!', '{other}한테도 자랑할래'],
    nospend: ['오늘 무지출이야? 최고!', '아껴준 덕에 밥이 생겼어!'],
    full: ['배 빵빵! 고마워 {me}', '배불러요! 이제 저금할게', '행복해… 잘 먹었습니다!'],
    bone: ['저금통에 쏙!', '뼈다귀 모으는 중', '꾸미기 할 때 쓰자!', '부자 강아지 될 거야']
  };
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)].replace('{me}', S.me).replace('{other}', other(S.me)); }
  function syncShown() { var r = S.home.raon; FEED.shownFed = r.fed; FEED.shownBones = r.bones; FEED.shownLife = r.lifetime; }
  function $id(id) { return document.getElementById(id); }
  function center(el, fy) { var rc = el.getBoundingClientRect(); return { x: rc.left + rc.width / 2, y: rc.top + rc.height * (fy == null ? 0.5 : fy) }; }
  function mouthPoint() {
    var st = $id('raon'), k = { baby: 0.72, teen: 0.86, adult: 1 }[S.home.raon.stage] || 1;
    return center(st, (585 - (585 - 300) * k) / 600);
  }
  function bubble(text, force) {
    var b = $id('bubble'), now = Date.now();
    if (!b || (!force && now - FEED.lastBubble < 1800)) return;
    FEED.lastBubble = now;
    b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(bubble._t); bubble._t = setTimeout(function () { b.classList.remove('show'); }, 1700);
  }
  function bounce() { var st = $id('raon'); if (st) { st.classList.remove('bounce'); void st.offsetWidth; st.classList.add('bounce'); } }
  function hearts() {
    var w = $id('stageWrap'); if (!w) return;
    for (var i = 0; i < 9; i++) {
      var h = document.createElement('span'); h.className = 'heart'; h.textContent = '❤';
      var ang = -Math.PI / 2 + (i - 4) * 0.33, dist = 70 + Math.random() * 30;
      h.style.left = '50%'; h.style.top = '45%';
      w.appendChild(h);
      h.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + Math.cos(ang) * dist + 'px), calc(-50% + ' + Math.sin(ang) * dist + 'px)) scale(1.2)', opacity: 0 }],
        { duration: 900 + i * 30, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = (function (el) { return function () { el.remove(); }; })(h);
    }
  }
  function flyKibble(toBone, done) {
    var bowl = $id('bowl'), target = toBone ? $id('piggy') : $id('raon');
    if (!bowl || !target) { done(); return; }
    var from = center(bowl, 0.35), to = toBone ? center(target) : mouthPoint();
    var el = document.createElement('div'); el.className = 'kib';
    el.style.left = from.x + 'px'; el.style.top = from.y + 'px';
    document.body.appendChild(el);
    var dx = to.x - from.x, dy = to.y - from.y, lift = -Math.max(70, Math.abs(dx) * 0.5 + 40), frames = [];
    for (var i = 0; i <= 10; i++) {
      var t = i / 10;
      frames.push({ transform: 'translate(-50%,-50%) translate(' + (dx * t) + 'px,' + (dy * t + lift * 4 * t * (1 - t)) + 'px) scale(' + (1 + 0.3 * Math.sin(Math.PI * t) - 0.35 * t) + ') rotate(' + (t * 300) + 'deg)' });
    }
    if (toBone) setTimeout(function () { el.classList.add('bone'); el.textContent = '🦴'; }, 260);
    FEED.flying++;
    el.animate(frames, { duration: toBone ? 650 : 560, easing: 'cubic-bezier(.35,.6,.45,1)' }).onfinish = function () {
      el.remove(); FEED.flying--; done(); applyServerIfIdle();
    };
  }
  function setPips(n, popIdx) {
    var p = $id('pips'); if (!p) return;
    Array.prototype.forEach.call(p.children, function (el, i) {
      el.classList.toggle('on', i < n);
      if (i === popIdx) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    });
  }
  function setBowl() {
    var r = S.home.raon;
    if ($id('bowlCount')) $id('bowlCount').textContent = r.bowl;
    if ($id('bowl')) $id('bowl').innerHTML = bowlSvg(r.bowl);
    ['feed1Btn', 'feedAllBtn'].forEach(function (id) { if ($id(id)) $id(id).disabled = !r.bowl; });
  }
  function setBones() {
    var L = levelHtml(FEED.shownLife);
    if ($id('bonesCount')) $id('bonesCount').textContent = FEED.shownBones;
    if ($id('lvNext')) $id('lvNext').textContent = L.next;
    if ($id('lvFill')) $id('lvFill').style.width = L.pct + '%';
    if ($id('raonName')) $id('raonName').innerHTML = esc(RULES.PET_NAME) + ' <small>Lv.' + L.lv + ' · ' + esc(stageName(L.stage)) + '</small>';
    var pg = $id('piggy'); if (pg) { pg.classList.remove('pop'); void pg.offsetWidth; pg.classList.add('pop'); }
  }
  function becomeFull() {
    var r = S.home.raon;
    r.mood = 'full'; r.hungryDays = 0;
    if ($id('raon')) $id('raon').innerHTML = Raon.svg({ stage: r.stage, mood: 'full', items: r.equipped });
    var ml = $id('moodLine'); if (ml) { ml.textContent = moodText({ mood: 'full' }); ml.classList.remove('sad'); }
    bounce(); hearts(); bubble(pick(LINES.full), true);
  }
  function oneFeed() {
    var r = S.home.raon;
    if (r.bowl <= 0) return;
    r.bowl--; r.today[S.me].준사료 = (r.today[S.me].준사료 || 0) + 1;
    var toFull = r.fed < r.full;
    if (toFull) r.fed++; else { r.bones++; r.lifetime++; }
    setBowl();
    if ($id('givers')) $id('givers').textContent = giversText(r);
    flyKibble(!toFull, function () {
      if (toFull) {
        FEED.shownFed++;
        setPips(FEED.shownFed, FEED.shownFed - 1);
        var ml = $id('moodLine');
        if (FEED.shownFed >= r.full) becomeFull();
        else {
          bounce();
          if (ml) ml.textContent = moodText({ mood: r.mood === 'sad' ? 'sad' : 'hungry', fed: FEED.shownFed, full: r.full, hungryDays: r.hungryDays });
          bubble(pick(r.today[S.me].무지출 === 'done' && Math.random() < 0.3 ? LINES.nospend : LINES.eat));
        }
      } else {
        FEED.shownBones++; FEED.shownLife++;
        setBones(); bubble(pick(LINES.bone));
      }
    });
  }
  function feedLocal(n) {
    var r = S.home.raon;
    if (!r.bowl) { toast('그릇이 비었어요. 오늘의 미션을 하면 사료가 생겨요!'); return; }
    n = Math.min(n, r.bowl);
    var gap = n > 8 ? 80 : 140;
    for (var i = 0; i < n; i++) setTimeout(oneFeed, i * gap);
    FEED.pending += n;
    scheduleFlush(n * gap + 800);
  }
  function scheduleFlush(ms) { clearTimeout(FEED.timer); FEED.timer = setTimeout(flushFeed, ms); }
  async function flushFeed() {
    clearTimeout(FEED.timer);
    if (!FEED.pending) return;
    if (FEED.inflight) { scheduleFlush(400); return; }
    var n = FEED.pending, lvBefore = S.home.raon.level;
    FEED.pending = 0; FEED.inflight = true;
    try {
      var res = await api('feed', { n: n });
      FEED.server = res;
      if (res.level > lvBefore) toast('레벨 업! Lv.' + res.level + ' · ' + stageName(res.stage));
      applyServerIfIdle();
    } catch (e) {
      toast(e.message); FEED.pending = 0; FEED.server = null;
      try { await refresh(); } catch (e2) {}
    } finally {
      FEED.inflight = false;
      if (FEED.pending) scheduleFlush(300);
    }
  }
  function applyServerIfIdle() {
    if (!FEED.server || FEED.flying || FEED.pending || FEED.inflight && !FEED.server) return;
    var res = FEED.server, old = S.home.raon; FEED.server = null;
    S.home.raon = res; syncShown();
    if (res.stage !== old.stage || res.mood !== old.mood) { if (S.tab === 'home') renderHome(); return; }
    setBowl(); setPips(res.fed); setBones();
    if ($id('givers')) $id('givers').textContent = giversText(res);
  }

  function formData(form) {
    var o = {};
    Array.prototype.forEach.call(form.elements, function (el) { if (el.name) o[el.name] = el.value; });
    return o;
  }
  function readTx(form, base) {
    var f = formData(form);
    var kind = form.querySelector('.seg .on');
    return {
      date: f.date, kind: kind ? kind.dataset.k : (base && base.kind), category: f.category,
      content: f.content.trim(), amount: Number(String(f.amount).replace(/[^\d]/g, '')), memo: f.memo
    };
  }

  // ---------- 이벤트 ----------
  document.addEventListener('click', async function (e) {
    var t = e.target.closest('[data-tab],[data-act]');
    if (!t) return;
    if (t.dataset.tab) { go(t.dataset.tab); return; }
    var act = t.dataset.act;
    if (t.tagName === 'A') e.preventDefault();
    try {
      if (act === 'demoLogin') saveLogin(await api('login', { idToken: 'demo' }));
      else if (act === 'retry') { location.reload(); }
      else if ((act === 'feed1' || act === 'feedAll' || act === 'noSpend' || act === 'checkin') && S.stale) { toast('잠깐만요, 최신 정보를 불러오는 중이에요'); }
      else if (act === 'feed1') feedLocal(1);
      else if (act === 'feedAll') feedLocal(S.home.raon.bowl);
      else if (act === 'fav') {
        var f = S.favs[+t.dataset.i];
        S.draft = { date: S.home.today, kind: f.kind, category: f.category, content: f.content, amount: f.amount, memo: '', source: '자주 쓰는 항목' };
        render(); var am = document.querySelector('#draft input[name=amount]'); if (am) am.select();
      }
      else if (act === 'who') { S.filter.who = t.dataset.w; document.querySelectorAll('[data-act=who]').forEach(function (b) { b.classList.toggle('on', b === t); }); updateList(); }
      else if (act === 'react') { S.notes = await api('react', { date: t.dataset.date, value: t.dataset.v }); S.home = await api('home'); cacheSet('home', S.home); render(); }
      else if (act === 'goMore') go('more');
      else if (act === 'tip') { var tp = t.querySelector('.tip'); tp.hidden = !tp.hidden; }
      else if (act === 'trendTip') { var p = S.home.trend[+t.dataset.i]; document.getElementById('trendTip').textContent = p.date.slice(5).replace('-', '.') + ' · ' + won(p.total); }
      else if (act === 'noSpend') {
        if (!confirm('오늘 무지출을 선언할까요? 오늘 지출을 기록하면 사료가 회수돼요.')) return;
        var ns = await api('noSpend'); toast('무지출 선언! ' + rewardText(ns.rewards)); await refresh();
      }
      else if (act === 'checkin') {
        var tt = S.home.raon.today[S.me];
        if (!tt.출석) { tt.출석 = true; S.home.raon.bowl += RULES.CHECKIN_FOOD; render(); bounce(); bubble(pick(['쓰담쓰담 좋아!', '헤헤 간지러워', '{me} 왔다!']), true); }
        var ck = await api('checkin'); toast('쓰담쓰담! ' + rewardText(ck.rewards)); refresh().catch(function () {});
      }
      else if (act === 'kind') {
        var form = t.closest('form');
        form.querySelectorAll('.seg button').forEach(function (b) { b.classList.toggle('on', b === t); });
        form.querySelector('select[name=category]').innerHTML = catOptions(t.dataset.k, '');
      }
      else if (act === 'cancelDraft') { S.draft = null; render(); }
      else if (act === 'openTx') openEdit(t.dataset.id);
      else if (act === 'delTx') {
        if (!confirm('이 기록을 지울까요? 오늘 받은 사료도 돌려놔요.')) return;
        await api('deleteTx', { id: S.editing.id }); closeSheet(); toast('지웠어요');
        await LOADERS.rec(); await refresh(); render();
      }
      else if (act === 'buy') { S.shop = await api('buy', { id: t.dataset.id }); S.home.raon.bones = S.shop.bones; render(); toast('샀어요! 입혀 볼까요?'); }
      else if (act === 'equip') { S.shop = await api('equip', { id: t.dataset.id, on: !!t.dataset.on }); S.home.raon.equipped = S.shop.equipped; render(); }
      else if (act === 'logout') { if (confirm('로그아웃할까요?')) logout(); }
      else if (act === 'closeSheet') closeSheet();
    } catch (err) { toast(err.message); }
  });

  document.addEventListener('submit', async function (e) {
    var form = e.target, kind = form.dataset.form;
    if (!kind) return;
    e.preventDefault();
    var btn = form.querySelector('button:not([type=button])');
    if (btn) btn.disabled = true;
    try {
      if (kind === 'code') saveLogin(await api('redeem', { code: formData(form).code }));
      else if (kind === 'parse') {
        var q = formData(form).q.trim();
        if (!q) return;
        if (!S.cats) S.cats = cacheGet('cats') || await api('categories');
        var d;
        try { d = await api('parse', { text: q }); }
        catch (pe) { if (!pe.network) throw pe; d = localParse(q); }
        if (!d.kind) d.kind = '지출';
        S.draft = d; render();
        var amt = document.querySelector('#draft input[name=amount]');
        if (amt && !d.amount) amt.focus();
      }
      else if (kind === 'save') {
        var tx = readTx(form, S.draft);
        if (!(tx.amount > 0)) { toast('금액을 확인해 주세요.'); return; }
        if (!tx.kind || !tx.category) { toast('카테고리를 골라 주세요.'); return; }
        if (!tx.date || tx.date > S.home.today) { toast('날짜를 확인해 주세요.'); return; }
        var tmp = 'tmp' + Date.now();
        S.list = [Object.assign({}, tx, { id: tmp, person: S.me, mine: true, pending: true })].concat(S.list || []);
        var got = optimisticTx(tx);
        S.draft = null; cacheSet('home', S.home); render();
        toast(got.revoked ? '저장했어요 · 무지출 사료 ' + RULES.NOSPEND_FOOD + '개가 회수돼요' : (rewardText(got) || '저장했어요'));
        enqueue('addTx', { tx: tx }, { kind: 'tx', tmpId: tmp });
      }
      else if (kind === 'edit') {
        var er = await api('editTx', { id: S.editing.id, tx: readTx(form, S.editing) });
        closeSheet(); toast(er.noSpendRevoked ? '고쳤어요 · 무지출 사료가 회수됐어요' : '고쳤어요');
        await LOADERS.rec(); await refresh(); render();
      }
      else if (kind === 'note') {
        var text = formData(form).text.trim();
        if (!text) { toast('한마디를 적어 주세요.'); return; }
        var nt = S.home.notesToday, first = !nt[S.me];
        nt[S.me] = { text: text, reaction: first ? '' : nt[S.me].reaction, read: first ? false : nt[S.me].read };
        var tn = S.home.raon.today[S.me];
        if (first && !tn.한마디) { tn.한마디 = true; S.home.raon.bowl += RULES.NOTE_FOOD; }
        cacheSet('home', S.home); render();
        toast(first ? '보냈어요! 사료 +' + RULES.NOTE_FOOD : '고쳤어요');
        enqueue('note', { text: text }, { kind: 'note' });
      }
      else if (kind === 'assets') {
        var f = formData(form), rows = [];
        Object.keys(f).forEach(function (k) { if (/^a\d+$/.test(k)) rows.push({ row: +k.slice(1), amount: Number(String(f[k]).replace(/[^\d-]/g, '')) }); });
        if (!confirm('재산을 저장할까요? 기준일이 오늘로 바뀌어요.')) return;
        S.assets = await api('saveAssets', { rows: rows }); await refresh(); render(); toast('재산을 저장했어요');
      }
      else if (kind === 'goals') {
        var g = formData(form);
        for (var name in g) {
          var cur = S.home.goals.filter(function (x) { return x.name === name; })[0];
          var v = Number(String(g[name]).replace(/[^\d]/g, '')) || 0;
          if (cur && v !== (cur.target || 0)) await api('setGoal', { name: name, target: v });
        }
        await refresh(); render(); toast('목표를 저장했어요');
      }
    } catch (err) { toast(err.message); }
    finally { if (btn && document.body.contains(btn)) btn.disabled = false; }
  });

  document.addEventListener('change', async function (e) {
    var t = e.target, c = t.dataset.change;
    if (!c) return;
    try {
      if (c === 'cat') { S.filter.cat = t.value; updateList(); }
      else if (c === 'period') {
        S.listSel = t.value; S.list = null; render();
        await LOADERS.rec(); if (S.tab === 'rec') render();
      }
      else if (c === 'evening' || c === 'note') { S.settings = await api('setSettings', { name: c, value: t.checked }); cacheSet('settings', S.settings); toast(t.checked ? '알림 메일을 켰어요' : '알림 메일을 껐어요'); }
    } catch (err) { toast(err.message); }
  });
  document.addEventListener('input', function (e) {
    if (e.target.dataset.input === 'q') { S.filter.q = e.target.value; updateList(); }
  });

  // 기록 고치기 창
  function openEdit(id) {
    var r = (S.list || []).filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    S.editing = r;
    var sh = document.getElementById('sheet');
    sh.innerHTML = '<div class="panel"><div class="row"><b>기록 고치기</b><button class="btn small ghost" data-act="closeSheet">닫기</button></div>' + txForm(r, 'edit') + '</div>';
    sh.hidden = false;
  }
  function closeSheet() { var sh = document.getElementById('sheet'); sh.hidden = true; sh.innerHTML = ''; S.editing = null; }
  document.getElementById('sheet').addEventListener('click', function (e) { if (e.target.id === 'sheet') closeSheet(); });

  // 앱으로 돌아오면 새로고침 (날짜가 바뀌었을 수 있어서)
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { flushFeed(); return; }
    if (document.visibilityState === 'visible' && S.key && S.home && !busy()) { processQueue(); refresh().catch(function () {}); }
  });

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
  if (S.key) start(); else renderLogin();
})();
