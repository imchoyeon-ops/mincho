// ===== 민초 가계부 — 앱 화면 =====
(function () {
  var CFG = window.MINCHO_CONFIG || {};
  var DEMO = !CFG.API_URL || /[?&]demo\b/.test(location.search);
  var S = {
    key: localStorage.getItem(DEMO ? 'mincho_demo_key' : 'mincho_key'),
    me: localStorage.getItem(DEMO ? 'mincho_demo_me' : 'mincho_me'),
    tab: 'home', home: null, cats: null, list: null, notes: null, shop: null, assets: null,
    draft: null
  };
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
    if (DEMO) return MockApi.call(body);
    var res = await fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    var j = await res.json();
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
  var TABS = [['home', '홈'], ['rec', '기록'], ['note', '한마디'], ['shop', '꾸미기'], ['more', '더보기']];

  function shell(inner) {
    $app.innerHTML =
      '<header class="top"><div class="top-row"><div class="brand"><span class="dot"></span>민초 가계부</div>' +
      '<span class="me">' + esc(S.me) + (DEMO ? ' · 체험' : '') + '</span></div>' + bannerHtml() + '</header>' +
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
  function moodLine(r) {
    if (r.mood === 'full') return '<p class="mood">배불러요! 오늘 밥 다 먹었어요</p>';
    if (r.mood === 'sad') return '<p class="mood sad">' + r.hungryDays + '일째 배고파요… 오늘 ' + r.fed + '/' + r.full + '개 먹었어요</p>';
    return '<p class="mood">배고파요… 오늘 ' + r.fed + '/' + r.full + '개 먹었어요</p>';
  }
  function raonCard(h) {
    var r = h.raon;
    var pips = '';
    for (var i = 0; i < r.full; i++) pips += '<span class="pip' + (i < r.fed ? ' on' : '') + '"></span>';
    var lvPct = Math.min(100, Math.round((r.lifetime - r.levelFrom) / Math.max(1, r.levelTo - r.levelFrom) * 100));
    var chips = h.rules.PEOPLE.map(function (p) {
      var t = r.today[p];
      var n = (t.기록 ? h.rules.RECORD_FOOD : 0) + (t.한마디 ? h.rules.NOTE_FOOD : 0) + (t.출석 ? h.rules.CHECKIN_FOOD : 0) + (t.무지출 === 'done' ? h.rules.NOSPEND_FOOD : 0) + t.저축;
      return '<span class="chip">' + p + ' · 오늘 사료 +' + n + '</span>';
    }).join('');
    return '<section class="card raon-card" style="position:relative">' +
      '<div class="raon-stage" id="raon" data-act="feed1" aria-label="' + h.rules.PET_NAME + '를 누르면 사료를 한 개 줘요">' +
      Raon.svg({ stage: r.stage, mood: r.mood, items: r.equipped }) + '</div>' +
      '<div class="raon-name">' + esc(h.rules.PET_NAME) + ' <small>Lv.' + r.level + ' · ' + esc(r.stageName) + '</small></div>' +
      moodLine(r) + '<div class="pips" aria-label="배부름 ' + r.fed + '/' + r.full + '">' + pips + '</div>' +
      '<div class="bowl"><span>그릇에 사료 <span class="count">' + r.bowl + '</span>개</span>' +
      '<button class="btn small" data-act="feed1"' + (r.bowl ? '' : ' disabled') + '>한 개 주기</button>' +
      '<button class="btn small ghost" data-act="feedAll"' + (r.bowl ? '' : ' disabled') + '>다 주기</button></div>' +
      '<div class="bones">뼈다귀 저금통 <b>' + r.bones + '</b>개 · 다음 레벨까지 ' + Math.max(0, r.levelTo - r.lifetime) + '개</div>' +
      '<div class="bar lvbar"><i style="width:' + lvPct + '%"></i></div>' +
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
      row('🐾', R.PET_NAME + ' 쓰다듬기 (출석)', R.CHECKIN_FOOD, t.출석, '<button class="btn small" data-act="checkin">쓰다듬기</button>') +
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
  function goalsCard(h) {
    return '<section class="card"><h2>목표</h2>' + h.goals.map(function (g) {
      var pct = g.pct == null ? 0 : g.pct;
      return '<div class="goal"><div class="row"><b>' + esc(g.name) + '</b><span class="amt">' + man(g.current) + ' / ' +
        (g.target ? man(g.target) : '목표 미정') + (g.pct != null ? ' · <b>' + g.pct + '%</b>' : '') + '</span></div>' +
        '<div class="bar"><i style="width:' + pct + '%"></i>' + [25, 50, 75].map(function (t) { return '<span class="tick" style="left:' + t + '%"></span>'; }).join('') + '</div>' +
        '<div class="next">' + (g.target ? nextSpecial(g) : '<a href="#" data-act="goMore">목표 금액을 정해 주세요</a>') + '</div></div>';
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
  function renderHome() {
    var h = S.home;
    shell(raonCard(h) + missionCard(h) + goalsCard(h) + assetsCard(h) + spendCard(h) + trendCard(h));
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
      out += '<li class="tx' + (r.mine ? ' mine' : '') + '"' + (r.mine ? ' data-act="openTx" data-id="' + esc(r.id) + '"' : '') + '><div>' +
        '<span class="who" style="background:' + COLORS[r.person] + '">' + esc(r.person) + '</span>' + esc(r.content) +
        '<div class="c">' + esc(r.kind) + ' · ' + esc(r.category) + (r.memo ? ' · ' + esc(r.memo) : '') + '</div></div>' +
        '<div class="a ' + cls + '">' + sign + ' ' + won(r.amount) + '</div></li>';
    });
    return '<ul class="list">' + out + '</ul>';
  }
  function renderRec() {
    var b = S.home.banner[S.me];
    shell('<section class="card"><h2>한 줄로 적기</h2>' +
      '<form class="quick" data-form="parse"><input name="q" placeholder="예) 택시 탔어 8000 · 어제 점심 1.2만" autocomplete="off" enterkeyhint="done"><button class="btn">확인</button></form>' +
      '<div id="draft">' + (S.draft ? txForm(S.draft) : '<p class="muted" style="margin:10px 0 0">돈이 들어오고 나간 걸 평소 말투로 적어요. 내 기록은 눌러서 고칠 수 있어요.</p>') + '</div></section>' +
      (b.spend === 0 && S.home.raon.today[S.me].무지출 !== 'done' ? '<button class="btn ghost" style="width:100%" data-act="noSpend">오늘은 돈을 안 썼어요 (무지출 +' + S.home.rules.NOSPEND_FOOD + ')</button>' : '') +
      '<section class="card"><h2>최근 기록</h2>' + listHtml(S.list) + '</section>');
  }

  // ---------- 한마디 ----------
  function renderNote() {
    var mine = S.home.notesToday[S.me], theirs = S.home.notesToday[other(S.me)];
    var hist = (S.notes || []).filter(function (n) { return n.date !== S.home.today; });
    var byDate = {};
    hist.forEach(function (n) { (byDate[n.date] = byDate[n.date] || {})[n.person] = n.text; });
    shell('<section class="card"><h2>오늘의 한마디 · ' + dayLabel(S.home.today) + '</h2>' +
      '<div class="note-h"><span>' + esc(other(S.me)) + '</span></div>' +
      '<div class="note' + (theirs ? '' : ' empty') + '">' + (theirs ? esc(theirs) : '아직 안 썼어요') + '</div>' +
      '<div class="note-h"><span>나 (' + esc(S.me) + ')</span>' + (mine ? '' : '<span>쓰면 사료 +' + S.home.rules.NOTE_FOOD + '</span>') + '</div>' +
      '<form class="form" data-form="note" style="margin-top:0"><textarea name="text" maxlength="300" placeholder="' + esc(other(S.me)) + '에게 오늘 한마디">' + esc(mine || '') + '</textarea>' +
      '<button class="btn">' + (mine ? '고치기' : '보내기') + '</button></form></section>' +
      '<section class="card"><h2>지난 한마디</h2>' + (S.notes == null ? '<p class="loading">불러오는 중…</p>' :
        Object.keys(byDate).length ? Object.keys(byDate).map(function (d) {
          return '<div class="note-h"><span>' + dayLabel(d) + '</span></div>' + ['초연', '유민'].filter(function (p) { return byDate[d][p]; }).map(function (p) {
            return '<div class="note" style="margin-bottom:6px"><span class="tx"><span class="who" style="background:' + COLORS[p] + '">' + p + '</span></span>' + esc(byDate[d][p]) + '</div>';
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
    var a = S.assets;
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
    var R = S.home.rules;
    shell('<section class="card"><h2>재산 기준 잔액 수정</h2>' + assetHtml + '</section>' +
      '<section class="card"><h2>목표 금액</h2>' + goalHtml + '</section>' +
      '<section class="card"><h2>' + esc(R.PET_NAME) + ' 규칙</h2><p class="muted" style="margin:0">' +
      '사람마다 하루 한 번씩: 쓰다듬기(출석) +' + R.CHECKIN_FOOD + ' · 가계부 기록 +' + R.RECORD_FOOD + ' · 한마디 +' + R.NOTE_FOOD + ' · 무지출 선언 +' + R.NOSPEND_FOOD + '<br>' +
      '보너스: ' + (R.SAVING_MIN / 10000) + '만 원 이상 저축·투자 기록 1건마다 +' + R.SAVING_FOOD + '<br>' +
      '둘이 합쳐 하루 ' + R.FULL + '개 먹으면 배불러요. 남은 사료는 다음 날로 안 넘어가요. 배부른 뒤에 준 사료는 뼈다귀 저금통으로 가요.<br>' +
      '무지출을 선언한 날 지출을 기록하면 사료 ' + R.NOSPEND_FOOD + '개가 회수돼요. 무지출을 깨지 않는 지출: ' + R.EXCLUDED.join(', ') + '</p></section>' +
      '<section class="card"><div class="row"><span>' + esc(S.me) + '(으)로 로그인됨</span><button class="btn small ghost" data-act="logout">로그아웃</button></div></section>');
  }

  // ---------- 그리기 / 불러오기 ----------
  function render() {
    if (!S.home) { $app.innerHTML = '<p class="loading">' + RULES.PET_NAME + ' 부르는 중…</p>'; return; }
    ({ home: renderHome, rec: renderRec, note: renderNote, shop: renderShop, more: renderMore })[S.tab]();
  }
  async function refresh() {
    S.home = await api('home');
    render();
  }
  async function go(tab) {
    S.tab = tab; render(); window.scrollTo(0, 0);
    try {
      if (tab === 'rec') { if (!S.cats) S.cats = await api('categories'); S.list = await api('listTx'); }
      if (tab === 'note') S.notes = await api('notes');
      if (tab === 'shop') S.shop = await api('shop');
      if (tab === 'more') S.assets = await api('assets');
      if (S.tab === tab) render();
    } catch (e) { toast(e.message); }
  }
  async function start() {
    render();
    try { await refresh(); } catch (e) { if (S.key) $app.innerHTML = '<div class="login"><p class="err">' + esc(e.message) + '</p><button class="btn" onclick="location.reload()">다시 시도</button></div>'; }
  }

  function floaty(text) {
    var st = document.getElementById('raon');
    if (!st) return;
    var f = document.createElement('div');
    f.className = 'floaty'; f.textContent = text;
    f.style.left = '50%'; f.style.top = '90px';
    st.parentNode.appendChild(f);
    setTimeout(function () { f.remove(); }, 900);
  }
  async function feed(n) {
    var r = S.home.raon;
    if (!r.bowl) { toast('그릇이 비었어요. 기록하면 사료가 생겨요!'); return; }
    var before = r.fed;
    try {
      S.home.raon = await api('feed', { n: n });
      render();
      var st = document.getElementById('raon');
      if (st) { st.classList.remove('bounce'); void st.offsetWidth; st.classList.add('bounce'); }
      var r2 = S.home.raon;
      floaty(r2.fed > before ? '냠 +' + (r2.fed - before) : '뼈다귀 +' + n);
      if (before < r2.full && r2.fed >= r2.full) toast(RULES.PET_NAME + ' 배불러요! 이제 주는 사료는 뼈다귀가 돼요');
    } catch (e) { toast(e.message); }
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
      else if (act === 'feed1') feed(1);
      else if (act === 'feedAll') feed(S.home.raon.bowl);
      else if (act === 'goMore') go('more');
      else if (act === 'tip') { var tp = t.querySelector('.tip'); tp.hidden = !tp.hidden; }
      else if (act === 'trendTip') { var p = S.home.trend[+t.dataset.i]; document.getElementById('trendTip').textContent = p.date.slice(5).replace('-', '.') + ' · ' + won(p.total); }
      else if (act === 'noSpend') {
        if (!confirm('오늘 무지출을 선언할까요? 오늘 지출을 기록하면 사료가 회수돼요.')) return;
        var ns = await api('noSpend'); S.home = await api('home'); render(); toast('무지출 선언! ' + rewardText(ns.rewards));
      }
      else if (act === 'checkin') { var ck = await api('checkin'); S.home = await api('home'); render(); toast('쓰담쓰담! ' + rewardText(ck.rewards)); }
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
        S.list = await api('listTx'); S.home = await api('home'); render();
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
        if (!S.cats) S.cats = await api('categories');
        var d = await api('parse', { text: q });
        if (!d.kind) d.kind = '지출';
        S.draft = d; render();
        var amt = document.querySelector('#draft input[name=amount]');
        if (amt && !d.amount) amt.focus();
      }
      else if (kind === 'save') {
        var tx = readTx(form, S.draft);
        var res = await api('addTx', { tx: tx });
        S.draft = null;
        toast(res.noSpendRevoked ? '저장했어요 · 무지출 사료 ' + S.home.rules.NOSPEND_FOOD + '개가 회수됐어요' : (rewardText(res.rewards) || '저장했어요 (오늘 기록 사료는 이미 받았어요)'));
        S.list = await api('listTx'); S.home = await api('home'); render();
      }
      else if (kind === 'edit') {
        var er = await api('editTx', { id: S.editing.id, tx: readTx(form, S.editing) });
        closeSheet(); toast(er.noSpendRevoked ? '고쳤어요 · 무지출 사료가 회수됐어요' : '고쳤어요');
        S.list = await api('listTx'); S.home = await api('home'); render();
      }
      else if (kind === 'note') {
        var r = await api('note', { text: formData(form).text });
        toast(rewardText(r.rewards) || '고쳤어요');
        S.home = await api('home'); S.notes = await api('notes'); render();
      }
      else if (kind === 'assets') {
        var f = formData(form), rows = [];
        Object.keys(f).forEach(function (k) { if (/^a\d+$/.test(k)) rows.push({ row: +k.slice(1), amount: Number(String(f[k]).replace(/[^\d-]/g, '')) }); });
        if (!confirm('재산을 저장할까요? 기준일이 오늘로 바뀌어요.')) return;
        S.assets = await api('saveAssets', { rows: rows }); S.home = await api('home'); render(); toast('재산을 저장했어요');
      }
      else if (kind === 'goals') {
        var g = formData(form);
        for (var name in g) {
          var cur = S.home.goals.filter(function (x) { return x.name === name; })[0];
          var v = Number(String(g[name]).replace(/[^\d]/g, '')) || 0;
          if (cur && v !== (cur.target || 0)) await api('setGoal', { name: name, target: v });
        }
        S.home = await api('home'); render(); toast('목표를 저장했어요');
      }
    } catch (err) { toast(err.message); }
    finally { if (btn && document.body.contains(btn)) btn.disabled = false; }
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
    if (document.visibilityState === 'visible' && S.key && S.home) refresh().catch(function () {});
  });

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
  if (S.key) start(); else renderLogin();
})();
