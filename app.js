// ===== 민초 가계부 — 앱 화면 =====
(function () {
  var CFG = window.MINCHO_CONFIG || {};
  var DEMO = !CFG.API_URL || /[?&]demo\b/.test(location.search);
  var NEED = 10;   // 이 화면이 필요로 하는 서버 버전 (Code.gs의 API_VER)
  var S = {
    recurring: null, more: [], sheet: '', open: {}, notesSeen: false,
    key: localStorage.getItem(DEMO ? 'mincho_demo_key' : 'mincho_key'),
    me: localStorage.getItem(DEMO ? 'mincho_demo_me' : 'mincho_me'),
    tab: 'home', home: null, cats: null, list: null, notes: null, shop: null, assets: null,
    draft: null, reports: null, periods: null, settings: null, stale: false, syncing: false, offline: false,
    listSel: '', filter: { q: '', cat: '', who: '' }
  };
  var CK = DEMO ? 'mincho_demo_' : 'mincho_';
  function cacheGet(name) { try { return JSON.parse(localStorage.getItem(CK + 'c_' + name)); } catch (e) { return null; } }
  function cacheSet(name, v) { try { localStorage.setItem(CK + 'c_' + name, JSON.stringify(v)); } catch (e) {} }
  function localDay() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function day() { var d = localDay(); return S.home && S.home.today > d ? S.home.today : d; }
  // 쓰다 만 내용: 탭을 옮기거나 다른 앱에 다녀와도 그대로 (그날 안에만)
  S.typed = cacheGet('typed'); if (!S.typed || S.typed.day !== localDay()) S.typed = { day: localDay(), f: {} };
  var KEEP = ['note', 'assets', 'goals', 'budget', 'rules', 'plan'];
  function clearTyped(f) { delete S.typed.f[f]; cacheSet('typed', S.typed); }
  function restoreTyped() {
    KEEP.forEach(function (f) {
      var form = document.querySelector('form[data-form=' + f + ']'), t = S.typed.f[f];
      if (!form || !t) return;
      var hit = false;
      Object.keys(t).forEach(function (k) { var el = form.elements[k]; if (el && el.type !== 'checkbox') { el.value = t[k]; hit = true; } });
      var n = form.querySelector('.typed-note'); if (n && hit) n.hidden = false;
    });
  }
  function typedNote(f) { return '<div class="typed-note" hidden>저장하지 않은 입력이 있어요 <button type="button" class="link" data-act="clearTyped" data-f="' + f + '">되돌리기</button></div>'; }
  function comma(n) { return n || n === 0 ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : ''; }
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
      var se = new Error(j.error); se.retry = !!j.retry;
      if (/로그인이 필요/.test(j.error) && action !== 'login') { se.auth = true; logout(); }
      throw se;
    }
    return j.data;
  }
  function setHome(h) {
    if (!h.ver || h.ver < NEED) throw new Error('서버가 아직 예전 버전이에요. Apps Script에서 새 버전으로 배포한 뒤 다시 열어 주세요.');
    Object.assign(RULES, h.rules);
    if (S.home && (FEED.pending || FEED.flying || FEED.inflight)) h.raon = S.home.raon;   // 밥 주는 중이면 그 화면이 더 최신
    S.home = h; S.stale = false; S.offline = false; cacheSet('home', h);
  }
  // 저장하고 새 홈 화면까지 한 번에 받아요
  async function act_(action, payload) {
    var r = await api(action, Object.assign({ withHome: true }, payload || {}));
    setHome(r.home); updateSyncBadge();
    return r.result;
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
    var n = myQueue().length;
    if (n) return '<span class="sync warn">' + (S.offline ? '대기 ' + n : '저장 중 ' + n) + '</span>';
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
      }).join('') + '</nav>' +
      (S.tab === 'rec' || S.tab === 'more' || S.tab === 'day' ? '' : '<button class="fab" data-act="compose" aria-label="가계부 기록하기">＋</button>');
    restoreTyped();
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
    if (r.mood === 'full') return '배불러요! 다 먹었어요';
    if (r.mood === 'sad') return r.hungryDays + '일째 배고파요… ' + r.fed + '/' + r.full;
    return '배고파요… ' + r.fed + '/' + r.full;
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
    var txt = n ? '🔥 <b>' + n + '일</b> 연속 배부름<br><span class="muted">' + left + '일 더 채우면 뼈다귀 +' + (r.streakBones || 20) + '</span>'
      : '🔥 오늘 배부르면 연속 시작';
    return '<p class="streak">' + txt + '</p>';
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
    return '<section class="card raon-card compact" id="raonCard"><div class="raon-row">' +
      '<div class="stage-wrap" id="stageWrap"><div class="bubble" id="bubble"></div>' +
      '<div class="raon-stage" id="raon" data-act="feed1" aria-label="' + esc(josa(RULES.PET_NAME, '을', '를')) + ' 누르면 사료를 한 개 줘요">' +
      Raon.svg({ stage: r.stage, mood: r.mood, items: r.equipped }) + '</div></div>' +
      '<div class="raon-info"><div class="raon-name" id="raonName">' + esc(RULES.PET_NAME) + ' <small>Lv.' + r.level + ' · ' + esc(stageName(r.stage)) + '</small></div>' +
      moodLine(r) + '<div class="pips" id="pips" aria-label="배부름">' + pips + '</div>' + streakHtml(r) + '</div></div>' +
      '<div class="bowl-area"><button class="bowl-btn" id="bowl" data-act="feed1" aria-label="사료 그릇">' + bowlSvg(r.bowl) + '</button>' +
      '<div class="bowl-n">사료 <span class="count" id="bowlCount">' + r.bowl + '</span>개</div>' +
      '<div class="bowl-btns"><button class="btn small" data-act="feed1" id="feed1Btn"' + (r.bowl ? '' : ' disabled') + '>한 개 주기</button>' +
      '<button class="btn small ghost" data-act="feedAll" id="feedAllBtn"' + (r.bowl ? '' : ' disabled') + '>다 주기</button></div></div>' +
      '<div class="bones"><span id="piggy" class="piggy">🐷</span> 뼈다귀 <b id="bonesCount">' + r.bones + '</b>개 · 다음 레벨까지 <span id="lvNext">' + L.next + '</span>개' +
      '<div class="bar lvbar"><i id="lvFill" style="width:' + L.pct + '%"></i></div></div>' +
      '<p class="givers" id="givers">' + giversText(r) + '</p></section>';
  }
  // 카드 문자로 들어온 결제: 한 번 눌러 저장
  function inboxCard(h) {
    if (!h.inbox || !h.inbox.length) return '';
    return '<section class="card inbox"><h2>📩 확인할 결제 ' + h.inbox.length + '건</h2>' + h.inbox.map(function (b) {
      return '<div class="inb"><div class="row"><b>' + esc(b.content) + '</b><b>' + (b.cancel ? '취소 ' : '') + won(b.amount) + '</b></div>' +
        '<div class="muted">' + dayLabel(b.date) + ' · ' + (b.cancel ? '취소 문자예요. 이미 적었다면 기록에서 지워 주세요.' : esc(b.category || '카테고리를 골라 주세요')) + (b.maybeDup && !b.cancel ? ' · <span class="dup">같은 금액의 기록이 이미 있어요</span>' : '') + '</div>' +
        '<div class="actions">' + (b.cancel ? '' : '<button class="btn small" data-act="' + (b.category ? 'inSave' : 'inEdit') + '" data-id="' + esc(b.id) + '">' + (b.category ? '저장' : '카테고리 고르기') + '</button>') +
        (b.category && !b.cancel ? '<button class="btn small ghost" data-act="inEdit" data-id="' + esc(b.id) + '">고치기</button>' : '') +
        '<button class="btn small ghost" data-act="inDrop" data-id="' + esc(b.id) + '">' + (b.cancel ? '확인' : '버리기') + '</button></div></div>';
    }).join('') + '</section>';
  }
  function budgetState(p) {
    var left = p.budget.total - p.budget.spent, days = Math.max(1, p.days - p.day + 1);
    return { left: left, days: days, perDay: Math.max(0, Math.floor(left / days / 100) * 100), pct: Math.round(p.budget.spent / Math.max(1, p.budget.total) * 100), pace: Math.round(p.day / p.days * 100) };
  }
  function budgetBar(spent, total, pace) {
    var pct = Math.round(spent / Math.max(1, total) * 100);
    return '<div class="bar bud' + (pct > 100 ? ' over' : pace != null && pct > pace ? ' fast' : '') + '"><i style="width:' + Math.min(100, pct) + '%"></i>' + (pace != null ? '<span class="pace" style="left:' + Math.min(99, pace) + '%"></span>' : '') + '</div>';
  }
  // 남은 금액을 늘 보여주면 오히려 더 쓰기 쉬워서, 평소엔 상태만 보여주고 누르면 금액이 나와요
  function budgetWord(pct, pace) {
    return pct > 100 ? ['over', '예산을 넘었어요'] : pct > pace + 8 ? ['fast', '조금 빠듯해요'] : pct < pace - 8 ? ['ok', '여유 있어요'] : ['ok', '알맞게 쓰고 있어요'];
  }
  function budgetTop(p, b) {
    var w = budgetWord(b.pct, b.pace);
    return '<div class="hero word ' + w[0] + '">' + w[1] + '</div>' + budgetBar(p.budget.spent, p.budget.total, b.pace) +
      (S.showMoney ? '<div class="muted">' + won(p.budget.spent) + ' / ' + won(p.budget.total) + '<br>' + (b.left >= 0 ? '남은 돈 ' + won(b.left) + ' · ' + b.days + '일 남음' : won(-b.left) + ' 초과') + '</div>' : '') +
      '<button class="link" data-act="toggleMoney">' + (S.showMoney ? '금액 숨기기' : '금액 보기') + '</button>';
  }
  function budgetLine(h) {
    var p = h.period; if (!p.budget.total) return '';
    return '<section class="card"><h2>이번 기간 생활비</h2>' + budgetTop(p, budgetState(p)) + '</section>';
  }
  // ---------- 이번 달 약속 ----------
  function planCard(h) {
    var P = h.plan, both = P.stamps.초연 && P.stamps.유민, late = h.period.day > 14;
    if (!P.items.length) return '<section class="card daycard"><h2>📅 ' + (h.period.day <= 14 ? '재테크데이예요' : '이번 달 약속') + '</h2><p class="muted">' + (late ? '이번 달에 얼마씩 모을지 아직 안 정했어요.' : '잔액을 맞추고, 이번 달에 얼마씩 모을지 둘이 정해요. 10분이면 돼요.') + '</p><button class="btn" style="width:100%" data-act="openDay">시작하기</button></section>';
    return '<section class="card"><div class="row"><h2 style="margin:0">🤝 이번 달 약속</h2><button class="link" data-act="openDay">고치기</button></div>' + planList(P.items, true) +
      (both ? '' : '<p class="muted" style="margin:8px 0 0">확인 도장: 초연 ' + (P.stamps.초연 ? '✅' : '⬜') + ' 유민 ' + (P.stamps.유민 ? '✅' : '⬜') + (P.stamps[S.me] ? '' : ' <button class="link" data-act="openDay" data-step="4">도장 찍기</button>') + '</p>') + '</section>';
  }
  function planList(items, canAdd) {
    return ['초연', '유민'].map(function (p) {
      var m = items.filter(function (i) { return i.person === p; });
      if (!m.length) return '';
      var all = m.every(function (i) { return i.ok; });
      return '<div class="note-h"><span>' + p + (all ? ' · 다 지켰어요 🦴' : '') + '</span></div>' + m.map(function (i) {
        var k = items.indexOf(i);
        return '<div class="promise' + (i.ok ? ' ok' : '') + '"><span class="ck">' + (i.ok ? '✅' : '⬜') + '</span><span class="pl"><b>' + esc(i.label) + '</b> <span class="muted">' + (i.done > 0 && !i.ok ? man(i.done) + ' / ' : '') + man(i.amount) + '</span></span>' +
          (canAdd && !i.ok && p === S.me ? '<button class="btn small ghost" data-act="promiseAdd" data-i="' + k + '">넣었어요</button>' : '') + '</div>';
      }).join('');
    }).join('');
  }
  // ---------- 큰돈 주머니 ----------
  function openPockets() { return ((S.home && S.home.pockets) || []).filter(function (p) { return !p.closed; }); }
  function pocketsCard(h, always) {
    var ps = openPockets();
    if (!ps.length && !always) return '';
    return '<section class="card"><div class="row"><h2 style="margin:0">👜 큰돈 주머니</h2><button class="link" data-act="newPocket">＋ 만들기</button></div>' +
      (ps.length ? ps.map(function (p) {
        var pct = p.target ? Math.min(100, Math.round(p.saved / p.target * 100)) : 0;
        return '<div class="pocket"><div class="row"><b>' + esc(p.name) + '</b><span class="amt">' + (p.target ? man(p.saved) + ' / ' + man(p.target) : man(p.saved) + ' 모았어요') + '</span></div>' +
          (p.target ? '<div class="bar"><i style="width:' + pct + '%"></i></div>' : '') +
          '<div class="muted">' + (p.need ? (+p.due.slice(5)) + '월까지 매달 ' + man(p.need) + ' · ' : '') + '지금 ' + man(p.left) + ' 있음' +
          (p.spent ? '<br>쓴 돈 ' + man(p.spent) + (p.refund ? ' − 정산 ' + man(p.refund) + ' = 실제 ' + man(p.spent - p.refund) : '') : '') + '</div>' +
          '<div class="actions"><button class="btn small" data-act="pocketAdd" data-id="' + p.id + '">넣기</button><button class="btn small ghost" data-act="pocketUse" data-id="' + p.id + '">썼어요</button><button class="btn small ghost" data-act="pocketClose" data-id="' + p.id + '">끝내기</button></div></div>';
      }).join('') : '<p class="muted">여행·경조사·중국 왕복처럼 가끔 나가는 큰돈을 매달 조금씩 모아 둬요. 여기서 쓴 돈은 생활비 예산에 안 들어가요.</p>') + '</section>';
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
      row('🧾', '가계부 기록하기', R.RECORD_FOOD, t.기록, '<button class="btn small ghost" data-act="compose">기록하기</button>') +
      row('💬', other(S.me) + '에게 한마디', R.NOTE_FOOD, t.한마디, '<button class="btn small ghost" data-tab="note">쓰러 가기</button>') +
      nsRow +
      '<div class="mission bonus"><span class="mi">💰</span><div class="mt"><b>보너스 · 저축 기록</b><span class="muted">' + (R.SAVING_MIN / 10000) + '만 원 이상 1건마다 +' + R.SAVING_FOOD + (t.저축 > 0 ? ' · 오늘 +' + t.저축 : '') + '</span></div>' +
      '</div>' +
      '<p class="muted" style="margin:10px 0 0">하루 ' + R.FULL + '개 먹으면 배불러요. 더 준 사료와 자정까지 남은 사료는 뼈다귀가 돼요.</p></section>';
  }
  function nextSpecial(goal) {
    var next = ITEMS.filter(function (it) { return it.goal === goal.name && (goal.pct == null || it.pct > goal.pct); })[0];
    return next ? next.pct + '%가 되면 \'' + next.name + '\'이(가) 열려요' : '특별 아이템을 모두 열었어요!';
  }
  function etaHtml(g) {
    if (!g.target) return '';
    if (g.current >= g.target) return '<div class="eta done">🎉 목표 달성!</div>';
    var need = g.need ? '<div class="eta">🎯 ' + g.due.slice(0, 4) + '년 ' + (+g.due.slice(5)) + '월까지 매달 <b>' + man(g.need) + '</b>씩' + (g.perMonth >= g.need ? ' <span class="muted">· 지금 속도면 충분해요</span>' : g.perMonth ? ' <span class="muted">· 지금보다 월 ' + man(g.need - g.perMonth) + ' 더</span>' : '') + '</div>' : '';
    if (!g.eta) return need + '<div class="eta muted">저축 기록이 쌓이면 달성 예상일을 알려드려요</div>';
    var p = g.eta.split('-');
    return need + '<div class="eta">📅 이 속도면 <b>' + p[0] + '년 ' + (+p[1]) + '월</b> 달성 <span class="muted">(한 기간에 ' + man(g.perMonth) + '씩)</span></div>';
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
  function cell(v) { return v == null || v === 0 ? '<td class="muted">–</td>' : '<td' + (v < 0 ? ' class="down"' : '') + '>' + man(v) + '</td>'; }
  function assetsCard(h) {
    var a = h.assets, P = ['초연', '유민', '공동'], minus = false;
    var rows = BUCKETS.map(function (b) {
      var v = P.map(function (p) { return a.buckets[p][b]; });
      if (!v.some(Boolean)) return '';
      if (b === '현금' && v.some(function (x) { return x < 0; })) minus = true;
      return '<tr><th>' + b + '</th>' + v.map(cell).join('') + '<td><b>' + man(v.reduce(function (s, x) { return s + (x || 0); }, 0)) + '</b></td></tr>';
    }).join('');
    return '<section class="card"><div class="row"><h2 style="margin:0">지금 재산</h2><button class="link" data-act="goSet" data-k="assets">잔액 맞추기</button></div><div class="hero">' + won(a.합계) + '</div>' +
      '<table class="assets"><thead><tr><th></th>' + P.map(function (p) { return '<th>' + p + '</th>'; }).join('') + '<th>합계</th></tr></thead><tbody>' + rows +
      '<tr class="sum"><th>합계</th>' + P.map(function (p) { return cell(a[p]); }).join('') + '<td><b>' + man(a.합계) + '</b></td></tr></tbody></table>' +
      '<p class="muted" style="margin:8px 0 0">적는 기록대로 움직여요. 카드로 쓴 돈은 바로 빠져서, 결제일 전에는 통장보다 현금이 적게 보여요.' + (minus ? ' <b class="down">현금이 마이너스면 빠뜨린 수입이 있거나 잔액을 맞출 때예요.</b>' : '') + '</p></section>';
  }
  function spendCard(h) {
    var p = h.period, people = h.rules.PEOPLE;
    var max = Math.max.apply(null, people.map(function (x) { return p.spend[x] || 0; }).concat([1]));
    var top = p.top, tmax = top.length ? top[0].total : 1;
    var range = p.start.slice(5).replace('-', '.') + '~' + p.end.slice(5).replace('-', '.');
    return '<section class="card"><h2>이번 기간 생활비 <span class="muted">(' + range + ' · 사업·큰돈 제외)</span></h2>' + compareHtml(p) +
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
  function compareHtml(p) {
    if (!p.prev) return '<p class="muted" style="margin:0 0 6px">다음 기간부터 지난 기간과 비교해 드려요.</p>';
    var d = p.budget.spent - p.prev.same;
    return '<p class="cmp">지난 기간 ' + p.day + '일째보다 <b class="' + (d > 0 ? 'down' : 'up') + '">' + man(Math.abs(d)) + (d > 0 ? ' 더 썼어요' : ' 덜 썼어요') + '</b> <span class="muted">(그때 ' + man(p.prev.same) + ', 전체 ' + man(p.prev.all) + ')</span></p>';
  }
  function budgetCard(h) {
    var p = h.period;
    if (!p.budget.total && !p.budget.cats.length) return '<section class="card"><h2>예산</h2><p class="muted">한 기간 생활비 예산을 정하면 잘 쓰고 있는지 알려드려요.</p><button class="btn small" data-act="goSet" data-k="budget">예산 정하기</button></section>';
    var b = budgetState(p);
    return '<section class="card"><div class="row"><h2 style="margin:0">예산</h2><button class="link" data-act="goSet" data-k="budget">고치기</button></div>' + (p.budget.total ? budgetTop(p, b) : '') +
      p.budget.cats.map(function (c) {
        var w = budgetWord(Math.round(c.spent / Math.max(1, c.budget) * 100), b.pace);
        return '<div class="hbar"><div class="lbl"><span>' + esc(c.category) + '</span><span class="' + (w[0] === 'ok' ? 'muted' : 'down') + '">' + (S.showMoney ? man(c.spent) + ' / ' + man(c.budget) : w[1]) + '</span></div>' + budgetBar(c.spent, c.budget, b.pace) + '</div>';
      }).join('') + (p.budget.total ? '' : '<button class="link" data-act="toggleMoney">' + (S.showMoney ? '금액 숨기기' : '금액 보기') + '</button>') + '</section>';
  }
  function gapText(v) { return v < 0 ? '안 적은 지출이 약 <b class="down">' + won(-v) + '</b> 있어요' : v > 0 ? '안 적은 수입이 약 <b class="up">' + won(v) + '</b> 있어요' : '기록과 딱 맞아요 👏'; }
  function gapCard(h) {
    var g = h.gap; if (!g) return '';
    return '<section class="card"><h2>🔍 안 적힌 돈 <span class="muted">(' + dayLabel(g.date) + ' 잔액 맞추기)</span></h2>' + ['초연', '유민'].map(function (p) { return '<div class="gap"><b>' + p + '</b> ' + gapText(g[p]) + '</div>'; }).join('') +
      '<p class="muted" style="margin:8px 0 0">잔액을 맞출 때 기록과 통장이 얼마나 다른지예요. 작을수록 기록이 정확해요.</p></section>';
  }
  function bizCard(h) {
    var z = h.period.biz; if (!z.income && !z.cost) return '';
    var net = z.income - z.cost;
    return '<section class="card"><h2>🧶 초키니팅 <span class="muted">(이번 기간)</span></h2><div class="hero">' + (net >= 0 ? '+' : '−') + won(Math.abs(net)) + '</div>' +
      '<div class="split"><span>매출 <b>' + won(z.income) + '</b></span><span>경비 <b>' + won(z.cost) + '</b></span></div></section>';
  }
  function sharedCard(h) {
    var x = h.period.shared; if (!x.n) return '';
    var d = Math.round((x.초연 - x.유민) / 2), to = d > 0 ? '초연' : '유민', from = other(to);
    return '<section class="card"><h2>👫 같이 쓴 돈 <span class="muted">(' + x.n + '건)</span></h2><div class="hero">' + won(x.초연 + x.유민) + '</div>' +
      '<div class="split"><span><i class="sw" style="background:' + COLORS['초연'] + '"></i>초연이 냄 ' + won(x.초연) + '</span><span><i class="sw" style="background:' + COLORS['유민'] + '"></i>유민이 냄 ' + won(x.유민) + '</span></div>' +
      (Math.abs(d) >= 100 ? '<p class="muted" style="margin:8px 0 0">반반으로 나누면 ' + from + ' → ' + to + ' ' + won(Math.abs(d)) + '</p>' : '') + '</section>';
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
        '<span>수입 <b>' + man(x.income - (x.bizIncome || 0)) + '</b></span><span>생활비 <b>' + man(x.spend - (x.bizCost || 0) - (x.pocket || 0)) + '</b></span>' + (x.pocket ? '<span>큰돈 <b>' + man(x.pocket) + '</b></span>' : '') + '<span>저축 <b>' + man(x.saving) + '</b></span>' +
        (x.bizIncome || x.bizCost ? '<div class="muted small">초키니팅: 매출 ' + man(x.bizIncome) + ' − 경비 ' + man(x.bizCost) + ' = ' + man(x.bizIncome - x.bizCost) + '</div>' : '') +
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
    shell(raonCard(h) + inboxCard(h) + (h.plan.items.length || h.period.day > 14 ? '' : planCard(h)) + missionCard(h) + (h.plan.items.length || h.period.day > 14 ? planCard(h) : '') + (h.recap ? recapCard(h.recap) : '') + budgetLine(h) + goalsCard(h) + pocketsCard(h));
  }
  function renderReport() {
    var h = S.home;
    var rp = S.reports == null ? '<p class="loading">불러오는 중…</p>' : S.reports.length ? S.reports.map(function (x) {
      return '<div class="recap-item"><div class="note-h"><span>' + esc(periodLabel(x.period)) + '</span></div>' + recapBody(x) + '</div>';
    }).join('') : '<p class="muted">첫 결산은 다음 10일 재테크데이에 생겨요.</p>';
    shell(budgetCard(h) + spendCard(h) + pocketsCard(h, true) + gapCard(h) + bizCard(h) + sharedCard(h) + assetsCard(h) + trendCard(h) + '<section class="card"><h2>지난 기간 결산</h2>' + rp + '</section>');
  }

  // ---------- 기록 ----------
  function kinds() { return ['지출', '수입', '저축·투자']; }
  function catOptions(kind, sel) {
    return '<option value="">카테고리 고르기</option>' + (S.cats || []).filter(function (c) { return c.kind === kind; }).map(function (c) {
      return '<option' + (c.category === sel ? ' selected' : '') + '>' + esc(c.category) + '</option>';
    }).join('');
  }
  function pocketShown(kind, cat) { return cat === POCKET_CAT ? 'must' : (kind === '지출' || kind === '수입') && openPockets().length ? 'may' : ''; }
  function pocketField(d) {
    var w = pocketShown(d.kind || '지출', d.category);
    var ps = (S.home.pockets || []).filter(function (p) { return !p.closed || p.id === d.pocket; });
    return '<label class="pk"' + (w ? '' : ' hidden') + '><span class="pkl">' + pocketLabel(w, d.kind) + '</span><select name="pocket"><option value="">' + (ps.length ? '안 씀' : '주머니를 먼저 만들어 주세요') + '</option>' + ps.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === d.pocket ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select></label>';
  }
  function pocketLabel(w, kind) { return '👜 ' + (w === 'must' ? '어느 주머니' : kind === '수입' ? '어느 주머니의 정산금' : '주머니에서 쓴 큰돈'); }
  function syncPocket(form) {
    var k = form.querySelector('.seg .on'), w = pocketShown(k && k.dataset.k, form.elements.category.value), el = form.querySelector('.pk');
    el.hidden = !w; el.querySelector('.pkl').textContent = pocketLabel(w, k && k.dataset.k);
  }
  function txForm(d, mode) {
    var hint = mode === 'edit' ? '' : d.category
      ? '<div class="hint">' + ({ '키워드': '키워드로 분류했어요. ', '지난 기록': '지난 기록을 보고 분류했어요. ', 'AI': 'AI가 분류했어요. ' }[d.source] || '') + '맞는지 확인해 주세요.' + (S.more.length ? ' <b>(' + S.more.length + '건 더 있어요)</b>' : '') + '</div>'
      : '<div class="hint need">카테고리를 골라 주세요.</div>';
    return '<form class="form" data-form="' + (mode === 'edit' ? 'edit' : 'save') + '">' + hint +
      '<div class="seg">' + kinds().map(function (k) { return '<button type="button" data-act="kind" data-k="' + k + '" class="' + (d.kind === k ? 'on' : '') + '">' + k + '</button>'; }).join('') + '</div>' +
      '<label>카테고리<select name="category">' + catOptions(d.kind || '지출', d.category) + '</select></label>' +
      '<label>내용<input name="content" value="' + esc(d.content) + '" maxlength="100"></label>' +
      '<div class="row" style="gap:10px"><label style="flex:1">금액<input name="amount" data-money inputmode="decimal" value="' + esc(d.amountRaw != null ? d.amountRaw : comma(Math.abs(d.amount || 0) || '')) + '" placeholder="0"></label>' +
      '<label style="flex:1">날짜<input name="date" type="date" value="' + esc(d.date) + '" max="' + day() + '"></label></div>' +
      '<label>메모 (선택)<input name="memo" value="' + esc(d.memo || '') + '" maxlength="200"></label>' +
      pocketField(d) +
      '<label class="chk share"' + (d.kind && d.kind !== '지출' ? ' hidden' : '') + '><input type="checkbox" name="shared"' + (d.shared ? ' checked' : '') + '><span>👫 둘이 같이 쓴 돈</span></label>' +
      (mode === 'edit' ? '' : '<label class="chk"><input type="checkbox" name="monthly"' + (d.monthly ? ' checked' : '') + '><span>🔁 매달 이 날짜에 자동으로 기록</span></label>') +
      '<label class="chk takeout"' + (d.kind === '저축·투자' ? '' : ' hidden') + '><input type="checkbox" name="out"' + (d.out || d.amount < 0 ? ' checked' : '') + '><span>↩️ 모아 둔 돈에서 꺼냈어요</span></label>' +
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
      var sign = r.kind === '수입' ? '+' : r.kind === '저축·투자' ? (r.amount < 0 ? '↩' : '→') : '−';
      out += '<li class="tx' + (r.mine && !r.pending ? ' mine' : '') + (r.pending ? ' pending' : '') + '"' + (r.mine && !r.pending ? ' data-act="openTx" data-id="' + esc(r.id) + '"' : '') + '><div>' +
        '<span class="who" style="background:' + COLORS[r.person] + '">' + esc(r.person) + '</span>' + esc(r.content) +
        '<div class="c">' + (r.pending ? '⏳ 저장 중 · ' : '') + (r.pocket ? '👜 ' : '') + (r.shared ? '👫 ' : '') + (r.auto ? '🔁 ' : '') + esc(r.kind) + ' · ' + esc(r.category) + (r.memo ? ' · ' + esc(r.memo) : '') + '</div></div>' +
        '<div class="a ' + cls + '">' + sign + ' ' + won(Math.abs(r.amount)) + '</div></li>';
    });
    return '<ul class="list">' + out + '</ul>';
  }
  // 자주 쓰는 항목: 내 최근 기록에서 많이 쓴 내용 8개 (마지막 금액으로)
  function favorites() {
    var src = S.favSource || [], by = {};
    src.forEach(function (r) {
      if (!r.mine || r.pending || r.auto || r.amount < 0 || r.pocket) return;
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
  function composerHtml() {
    S.favs = favorites();
    var favHtml = S.favs.length ? '<div class="favs">' + S.favs.map(function (f, i) {
      return '<button class="fav" data-act="fav" data-i="' + i + '">' + esc(f.content) + ' <span>' + man(f.amount) + '</span></button>';
    }).join('') + '</div>' : '';
    if (S.quick) {
      var k = S.quick.f, y = addDays(day(), -1);
      return '<form class="form" data-form="quickadd"><div><b>' + esc(k.content) + '</b> <span class="muted">' + esc(k.kind) + ' · ' + esc(k.category) + '</span></div>' +
        '<label>금액<input name="amount" data-money inputmode="decimal" placeholder="' + comma(k.amount) + '" autocomplete="off" enterkeyhint="done"></label>' +
        '<div class="seg seg2q"><button type="button" data-act="quickDay" data-d="0" class="' + (S.quick.y ? '' : 'on') + '">오늘</button><button type="button" data-act="quickDay" data-d="1" class="' + (S.quick.y ? 'on' : '') + '">어제 (' + dayLabel(y) + ')</button></div>' +
        '<div class="actions"><button type="button" class="btn ghost" data-act="quickMore">자세히</button><button class="btn">저장</button></div><p class="muted" style="margin:0">비워 두면 지난번 금액(' + won(k.amount) + ')으로 저장해요. <button type="button" class="link" data-act="quickBack">다른 항목</button></p></form>';
    }
    return '<form class="quick" data-form="parse"><input name="q" placeholder="예) 택시 8000, 점심 1.2만" autocomplete="off" enterkeyhint="done"><button class="btn">확인</button></form>' +
      (S.draft ? '' : favHtml) +
      '<div id="draft">' + (S.draft ? txForm(S.draft) : '<p class="muted" style="margin:10px 0 0">평소 말투로 적거나 자주 쓰는 항목을 눌러요. 쉼표로 여러 개를 한 번에 적어도 돼요.</p>') + '</div>';
  }
  function drawComposer() { var el = document.getElementById('composer'); if (el) el.innerHTML = composerHtml(); }
  function setDraft(d) { S.draft = d; S.quick = null; drawComposer(); }
  async function openCompose(d) {
    fromCache('rec');
    if (d) { S.draft = d; S.quick = null; }
    if (S.tab !== 'rec') {
      S.sheet = 'compose';
      var sh = document.getElementById('sheet');
      sh.innerHTML = '<div class="panel"><div class="row" style="margin-bottom:10px"><b>가계부 기록하기</b><button class="btn small ghost" data-act="closeSheet">닫기</button></div><div id="composer">' + composerHtml() + '</div></div>';
      sh.hidden = false;
      if (!S.draft) sh.querySelector('input[name=q]').focus();
    } else { drawComposer(); window.scrollTo(0, 0); }
    if (!S.cats || !S.favSource) {
      try { if (!S.cats) { S.cats = await api('categories'); cacheSet('cats', S.cats); } if (!S.favSource) await LOADERS.rec(); } catch (e) { return; }
      var qi = document.querySelector('#composer input[name=q]');
      if (!qi || !qi.value) drawComposer();
    }
  }
  async function parseText(q) {
    if (!S.cats) S.cats = cacheGet('cats') || await api('categories');
    var d;
    try { d = await api('parse', { text: q }); }
    catch (pe) { if (!pe.network && !pe.retry) throw pe; d = localParse(q); }
    if (!d.kind) d.kind = '지출';
    setDraft(d);
    var amt = document.querySelector('#draft input[name=amount]');
    if (amt && !d.amount) amt.focus();
  }
  function renderRec() {
    var b = S.home.banner[S.me];
    var catOpts = '<option value="">전체</option>' + kinds().map(function (k) { return '<option value="k:' + k + '"' + (S.filter.cat === 'k:' + k ? ' selected' : '') + '>' + k + ' 전체</option>'; }).join('') +
      (S.cats || []).map(function (c) { return '<option value="c:' + esc(c.category) + '"' + (S.filter.cat === 'c:' + c.category ? ' selected' : '') + '>' + esc(c.kind) + ' · ' + esc(c.category) + '</option>'; }).join('');
    var perOpts = '<option value="">최근 (이번 + 지난 기간)</option>' + (S.periods || []).map(function (p) {
      return '<option value="' + esc(p.id) + '"' + (S.listSel === p.id ? ' selected' : '') + '>' + p.start.slice(2).replace(/-/g, '.') + ' ~ ' + p.end.slice(5).replace(/-/g, '.') + '</option>';
    }).join('');
    var rows = filteredList();
    shell(inboxCard(S.home) + '<section class="card"><h2>한 줄로 적기</h2><div id="composer">' + composerHtml() + '</div></section>' +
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
      '<div class="raon-name">뼈다귀 ' + S.shop.bones + '개</div><p class="muted">배부른 뒤에 준 사료와 자정까지 남은 사료가 뼈다귀로 쌓여요.</p></section>' +
      '<section class="card"><h2>상점</h2><div class="grid">' + S.shop.items.filter(function (i) { return !i.goal; }).map(itemCard).join('') + '</div></section>' +
      '<section class="card"><h2>특별 아이템 · 목표를 채우면 열려요</h2><div class="grid">' + S.shop.items.filter(function (i) { return i.goal; }).map(itemCard).join('') + '</div></section>');
  }

  // ---------- 더보기 ----------
  function fold(k, title, body) { return '<details class="card fold" data-k="' + k + '"' + (S.open[k] ? ' open' : '') + '><summary>' + title + '</summary>' + body + '</details>'; }
  function assetForm(a) {
    return '<p class="muted">기록으로 계산한 <b>지금 금액</b>이에요. 실제와 다른 칸만 고쳐요. 매달 <b>현금과 투자</b>만 맞춰도 충분해요. (마지막 저장 ' + esc(a.baseDate) + ')</p>' +
      '<form class="form" data-form="assets">' + typedNote('assets') + ['초연', '유민', '공동'].map(function (p) {
        var show = p === '공동' ? BUCKETS.filter(function (b) { return b === '비상금' || (b !== '주머니' && a.buckets[p][b]); })
          : BUCKETS.filter(function (b) { return b !== '주머니' && ((b !== '비상금' && b !== '연금') || a.buckets[p][b]); });
        return '<div class="note-h"><span>' + p + '</span></div><div class="grid2">' + show.map(function (b) {
          return '<label>' + b + ' <span class="muted">' + ({ 현금: '통장·페이·외화', 투자: 'ISA·주식', 비상금: '커플통장' }[b] || '&nbsp;') + '</span>' +
            '<input name="a_' + p + '_' + b + '" data-money inputmode="text" value="' + comma(a.buckets[p][b] || 0) + '"></label>' +
            (b === '현금' ? '<label>아직 안 빠진 카드값 <span class="muted">있으면</span><input name="k_' + p + '" data-money inputmode="numeric" placeholder="0"></label>' : '');
        }).join('') + '</div>' + (p === '공동' ? '' : '<p class="muted cardsum" id="ks_' + p + '" hidden></p>');
      }).join('') + (a.buckets.공동.주머니 ? '<p class="muted" style="margin:0">큰돈 주머니 ' + won(a.buckets.공동.주머니) + '은 따로 계산돼 있으니 현금에서 빼 주세요.</p>' : '') + '<button class="btn">이 금액으로 맞추기</button></form>';
  }
  function cardSum() {   // 통장 잔액 − 카드값을 바로 보여줘요
    ['초연', '유민'].forEach(function (p) {
      var f = document.querySelector('form[data-form=assets]'), el = document.getElementById('ks_' + p); if (!f || !el || !f.elements['k_' + p]) return;
      var k = money(f.elements['k_' + p].value); el.hidden = !k;
      if (k) el.innerHTML = '통장 ' + won(signed(f.elements['a_' + p + '_현금'].value)) + ' − 카드값 ' + won(k) + ' = 현금 <b>' + won(signed(f.elements['a_' + p + '_현금'].value) - k) + '</b>으로 저장해요';
    });
  }
  // ---------- 재테크데이 ----------
  var STEPS = ['빠진 기록', '잔액 맞추기', '돌아보기', '이번 달 약속', '확인 도장'];
  function planField(i) { return 'p_' + i.person + '_' + (i.category === POCKET_CAT ? '#' + i.pocket : i.category); }
  function renderDay() {
    var h = S.home, d = S.day, n = S.step || 0, body = '', wait = '<p class="loading" style="padding:20px 0">불러오는 중…</p>';
    var span = d ? dayLabel(d.start) + ' ~ ' + dayLabel(d.end) : '';
    if (n === 0) {
      body = !d ? wait : '<p class="muted">' + span + '</p>' + ['초연', '유민'].map(function (p) {
        return '<div class="gap"><b>' + p + '</b> ' + d.count[p] + '건 적었어요' + (d.last[p] ? ' <span class="muted">(마지막 ' + dayLabel(d.last[p]) + ')</span>' : '') + '</div>';
      }).join('') + (d.missingN ? '<div class="note-h"><span>아무도 안 적은 날 ' + d.missingN + '일</span></div><div class="chips">' + d.missing.map(function (x) { return '<button class="fav" data-act="missDay" data-date="' + x + '">' + dayLabel(x) + '</button>'; }).join('') + '</div><p class="muted">쓴 돈이 있었다면 날짜를 눌러 적어요. 없었으면 그냥 넘어가요.</p>' : '<p>매일 기록이 있어요 👏</p>') +
        '<button class="btn ghost" style="width:100%" data-act="compose">빠진 기록 적기</button>';
    } else if (n === 1) {
      body = (S.gapNow ? '<div class="okbox"><b>맞췄어요.</b>' + ['초연', '유민'].map(function (p) { return '<div>' + p + ': ' + gapText(h.gap[p]) + '</div>'; }).join('') + '</div>' : '') + (S.assets ? assetForm(S.assets) : wait);
    } else if (n === 2) {
      body = !d ? wait : (d.report ? recapBody(d.report) : '<p class="muted">첫 결산은 다음 10일에 나와요. 지금까지는 이만큼 썼어요.</p><div class="gap">생활비 <b>' + won(h.period.budget.spent) + '</b></div>' + (h.period.pocket ? '<div class="gap">큰돈 <b>' + won(h.period.pocket) + '</b></div>' : '')) +
        (d.prevPlan.length ? '<h2 style="margin-top:14px">지난달 약속</h2>' + planList(d.prevPlan) : '') + (h.gap ? '<h2 style="margin-top:14px">안 적힌 돈</h2>' + ['초연', '유민'].map(function (p) { return '<div class="gap"><b>' + p + '</b> ' + gapText(h.gap[p]) + '</div>'; }).join('') : '');
    } else if (n === 3) {
      var src = h.plan.items.length ? h.plan.items : d ? d.prevPlan : [], val = {};
      src.forEach(function (i) { val[planField(i)] = i.amount; });
      var ps = openPockets(), no = h.goals.filter(function (g) { return !g.target; });
      body = (no.length ? '<div class="okbox"><b>' + no.map(function (g) { return esc(g.name); }).join(', ') + ' 목표가 비어 있어요.</b> 금액과 시기를 정하면 매달 얼마씩 모아야 하는지 나와요.<form class="form" data-form="goals" style="margin-top:8px">' + no.map(goalFields).join('') + '<button class="btn small">목표 저장</button></form></div>' : '') +
        (!h.plan.items.length && src.length ? '<p class="muted">지난달 약속을 그대로 가져왔어요. 바꿀 것만 고쳐요.</p>' : '') +
        '<form class="form" data-form="plan">' + ['초연', '유민'].map(function (p) {
          var cash = h.assets.buckets[p].현금 || 0, inc = d ? d.income[p] : null;
          var fs = ['비상금', '결혼자금', '청약', '적금', '투자 입금'].map(function (c) { return [c, 'p_' + p + '_' + c, h.goals.filter(function (g) { return g.name === c && g.need; })[0]]; })
            .concat(ps.map(function (x) { return ['👜 ' + x.name, 'p_' + p + '_#' + x.id, x.need ? x : null]; }));
          return '<div class="note-h"><span>' + p + '</span><span>지금 현금 ' + man(cash) + (inc && (inc.life || inc.biz) ? ' · 들어온 돈 ' + man(inc.life + Math.max(0, inc.biz)) : '') + '</span></div><div class="grid2">' + fs.map(function (f) {
            return '<label>' + esc(f[0]) + ' <span class="muted">' + (f[2] ? '둘이 월 ' + man(f[2].need) : '&nbsp;') + '</span><input name="' + esc(f[1]) + '" data-money inputmode="numeric" placeholder="0" value="' + comma(val[f[1]] || '') + '"></label>';
          }).join('') + '</div><p class="muted" id="ps_' + p + '" style="margin:0"></p>';
        }).join('') + '<button type="button" class="btn small ghost" data-act="newPocket">＋ 큰돈 주머니 만들기</button><button class="btn">약속 정하기</button></form>';
    } else {
      var P = h.plan, both = P.stamps.초연 && P.stamps.유민;
      body = !P.items.length ? '<p class="muted">먼저 이번 달 약속을 정해 주세요.</p>' : planList(P.items) + '<div class="stamps">' + ['초연', '유민'].map(function (p) {
        return '<div class="stamp' + (P.stamps[p] ? ' on' : '') + '"><span>' + (P.stamps[p] ? '🐾' : '') + '</span>' + p + '</div>';
      }).join('') + '</div>' + (both ? '<p style="text-align:center"><b>이번 달 준비 끝! 🎉</b><br><span class="muted">각자 약속을 다 지키면 ' + esc(josa(RULES.PET_NAME, '이', '가')) + ' 뼈다귀 ' + PROMISE_BONES + '개를 받아요.</span></p>'
        : P.stamps[S.me] ? '<p class="muted" style="text-align:center">' + other(S.me) + '의 도장을 기다려요. ' + other(S.me) + ' 폰에서 찍어 주세요.</p>' : '<button class="btn" style="width:100%" data-act="stamp">내 도장 찍기 🐾</button><p class="muted" style="text-align:center">둘 다 찍으면 뼈다귀 +' + DAY_BONES + '</p>');
    }
    shell('<section class="card"><div class="row"><h2 style="margin:0">📅 재테크데이</h2><button class="link" data-tab="home">나가기</button></div>' +
      '<div class="steps5">' + STEPS.map(function (t, i) { return '<button data-act="step" data-n="' + i + '" class="' + (i === n ? 'on' : i < n ? 'done' : '') + '" aria-label="' + t + '"><i>' + (i + 1) + '</i></button>'; }).join('') + '</div>' +
      '<h3>' + (n + 1) + '. ' + STEPS[n] + '</h3>' + body +
      '<div class="actions" style="margin-top:16px">' + (n ? '<button class="btn ghost" data-act="step" data-n="' + (n - 1) + '">이전</button>' : '') + (n < 4 ? '<button class="btn ghost" data-act="step" data-n="' + (n + 1) + '">다음</button>' : '<button class="btn ghost" data-tab="home">홈으로</button>') + '</div></section>');
    planSum(); cardSum();
  }
  function planSum() {
    var f = document.querySelector('form[data-form=plan]'); if (!f) return;
    ['초연', '유민'].forEach(function (p) {
      var sum = 0, cash = S.home.assets.buckets[p].현금 || 0, el = document.getElementById('ps_' + p);
      Array.prototype.forEach.call(f.elements, function (x) { if (x.name && x.name.indexOf('p_' + p + '_') === 0) sum += money(x.value); });
      var done = S.home.plan.items.filter(function (i) { return i.person === p; }).reduce(function (s, i) { return s + Math.min(i.done, i.amount); }, 0), left = cash + done - sum;
      el.innerHTML = '합계 <b>' + won(sum) + '</b>' + (sum ? left >= 0 ? ' · 넣고 나면 현금 ' + man(left) : ' · <span class="down">현금보다 ' + man(-left) + ' 많아요</span>' : '');
    });
  }
  function goalFields(g) {
    return '<div class="row" style="gap:8px"><label style="flex:3">' + esc(g.name) + ' 목표 (원)<input name="g_' + esc(g.name) + '" data-money inputmode="numeric" value="' + comma(g.target || '') + '" placeholder="예) 30,000,000"></label>' +
      '<label style="flex:2">언제까지<input type="month" name="d_' + esc(g.name) + '" value="' + esc(g.due || '') + '"></label></div>';
  }
  function renderMore() {
    var a = S.assets, h = S.home, load = '<p class="loading" style="padding:20px 0">불러오는 중…</p>';
    var assetHtml = !a ? load : assetForm(a);
    var goalHtml = '<form class="form" data-form="goals">' + typedNote('goals') + h.goals.map(goalFields).join('') + '<p class="muted" style="margin:0">날짜를 정하면 매달 얼마씩 모아야 하는지 알려드려요.</p><button class="btn">목표 저장</button></form>';
    var bg = h.period.budget, bc = {}; bg.cats.forEach(function (c) { bc[c.category] = c.budget; });
    var lifeCats = (S.cats || []).filter(function (c) { return c.kind === '지출' && RULES.BIZ_COST.indexOf(c.category) < 0; });
    var budHtml = '<p class="muted">10일부터 다음 달 9일까지, 둘이 합친 생활비예요. 사업 경비는 빼고 계산해요.</p><form class="form" data-form="budget">' + typedNote('budget') +
      '<label>전체 예산 (원)<input name="total" data-money inputmode="numeric" value="' + comma(bg.total || '') + '" placeholder="예) 1,200,000"></label>' +
      '<div class="note-h"><span>카테고리별 (원하는 것만)</span></div><div class="grid2">' + lifeCats.map(function (c) { return '<label>' + esc(c.category) + '<input name="c_' + esc(c.category) + '" data-money inputmode="numeric" value="' + comma(bc[c.category] || '') + '"></label>'; }).join('') + '</div><button class="btn">예산 저장</button></form>';
    var st = S.settings;
    var setHtml = !st ? load :
      '<label class="toggle"><input type="checkbox" data-change="evening"' + (st.evening ? ' checked' : '') + '><span>저녁 9시 미션 알림 메일<br><small class="muted">미션이 남았거나 ' + esc(josa(RULES.PET_NAME, '이', '가')) + ' 배고프면 보내요</small></span></label>' +
      '<label class="toggle"><input type="checkbox" data-change="note"' + (st.note ? ' checked' : '') + '><span>한마디 알림 메일<br><small class="muted">' + esc(josa(other(S.me), '이', '가')) + ' 한마디를 쓰면 보내요</small></span></label>';
    var recHtml = !S.recurring ? load : (S.recurring.length ? S.recurring.map(function (r) {
      return '<div class="mission"><div class="mt"><b>' + esc(r.content) + ' ' + won(r.amount) + '</b><span class="muted">' + esc(r.person) + ' · 매달 ' + r.day + '일 · ' + esc(r.category) + '</span></div><button class="btn small ghost" data-act="delRec" data-id="' + esc(r.id) + '">그만하기</button></div>';
    }).join('') : '<p class="muted">아직 없어요.</p>') + '<p class="muted" style="margin:10px 0 0">청약·적금·구독료를 기록할 때 "🔁 매달 자동으로 기록"을 켜면 여기에 생겨요. 자동 기록은 사료가 없고, 무지출도 깨지 않아요.</p>';
    var smsHtml = '<p class="muted">카드 결제 문자가 오면 앱에 "확인할 결제"로 올라와요. 아이폰 단축어로 연결하고, 문자를 보내 주는 카드만 돼요.</p>' +
      (S.smsKey ? '<div class="form"><label>주소<input readonly value="' + esc(CFG.API_URL || '(체험 모드)') + '"></label><button class="btn small ghost" data-act="copy" data-v="url">주소 복사</button>' +
        '<label>내 열쇠 (나만 쓰는 비밀번호 같은 거예요)<input readonly value="' + esc(S.smsKey) + '"></label><button class="btn small ghost" data-act="copy" data-v="key">열쇠 복사</button></div>' +
        '<ol class="steps"><li>아이폰 <b>단축어</b> 앱 → <b>자동화</b> → ＋ → <b>메시지</b></li><li>"메시지 내용"에 <b>승인</b> 입력 → <b>즉시 실행</b> → 다음</li><li>새로운 빈 자동화 → <b>URL 콘텐츠 가져오기</b> 추가 → URL에 주소 붙여넣기</li>' +
        '<li>더 보기 → 방법 <b>POST</b>, 본문 요청 <b>JSON</b></li><li>텍스트 3개 추가: <b>action</b> = sms, <b>key</b> = 열쇠, <b>text</b> = <b>단축어 입력</b>(변수)</li></ol>'
        : '<button class="btn small" data-act="smsKey">내 열쇠 만들기</button><p class="muted small">새로 만들면 예전 열쇠는 못 쓰게 돼요.</p>');
    function num(k, label) { return '<label>' + label + '<input name="' + k + '" inputmode="numeric" value="' + RULES[k] + '"></label>'; }
    var ruleHtml = '<form class="form" data-form="rules">' + typedNote('rules') + '<label>강아지 이름<input name="PET_NAME" maxlength="10" value="' + esc(RULES.PET_NAME) + '"></label><div class="grid2">' +
      num('FULL', '하루 배부름') + num('CHECKIN_FOOD', '쓰다듬기') + num('RECORD_FOOD', '가계부 기록') + num('NOTE_FOOD', '한마디') + num('NOSPEND_FOOD', '무지출') + num('SAVING_FOOD', '저축 보너스') + num('STREAK_BONES', '7일 연속 뼈다귀') + '</div>' +
      '<div class="note-h"><span>무지출을 깨지 않는 지출</span></div><div class="grid2">' + (S.cats || []).filter(function (c) { return c.kind === '지출'; }).map(function (c) {
        return '<label class="chk"><input type="checkbox" name="x_' + esc(c.category) + '"' + (RULES.EXCLUDED.indexOf(c.category) >= 0 ? ' checked' : '') + '><span>' + esc(c.category) + '</span></label>';
      }).join('') + '</div><button class="btn">규칙 저장</button></form>';
    shell(fold('assets', '💰 재산 맞추기', assetHtml) + fold('goals', '🎯 목표', goalHtml) + fold('budget', '📊 예산', budHtml) + fold('rec', '🔁 매달 자동 기록', recHtml) +
      fold('sms', '📩 카드 문자 연결', smsHtml) + fold('mail', '✉️ 알림 메일', setHtml) + fold('rules', '🐶 ' + esc(RULES.PET_NAME) + ' 이름·규칙', ruleHtml) +
      '<section class="card"><div class="row"><span>' + esc(S.me) + '(으)로 로그인됨</span><button class="btn small ghost" data-act="logout">로그아웃</button></div></section>');
  }

  // ---------- 그리기 / 불러오기 ----------
  function render() {
    if (!S.home) { $app.innerHTML = '<p class="loading">' + RULES.PET_NAME + ' 부르는 중…</p>'; return; }
    ({ home: renderHome, rec: renderRec, report: renderReport, note: renderNote, shop: renderShop, more: renderMore, day: renderDay })[S.tab]();
  }
  function busy() { return FEED.pending || FEED.flying || FEED.inflight || Q.running; }
  async function refresh() {
    S.syncing = true; updateSyncBadge();
    try {
      setHome(await api('home'));
      if (!busy() && !(S.tab === 'rec' && S.draft) && !document.querySelector('textarea:focus,input:focus')) render();
    } finally { S.syncing = false; updateSyncBadge(); }
  }
  var LOADERS = {
    rec: async function () {
      if (!S.cats) { S.cats = await api('categories'); cacheSet('cats', S.cats); }
      if (!S.periods) api('periods').then(function (p) { S.periods = p; cacheSet('periods', p); if (S.tab === 'rec' && !S.draft) render(); }).catch(function () {});
      var l = await api('listTx', S.listSel ? { ledgerId: S.listSel } : {});
      if (!S.listSel) { S.favSource = l; cacheSet('list', l); }
      S.list = withPending(l);
    },
    note: async function () {
      var th = S.home.notesToday[other(S.me)], mark = !S.notesSeen || (th && !th.read);
      S.notes = await api('notes', { markRead: !!mark }); S.notesSeen = true; if (th) th.read = true;
      cacheSet('notes', S.notes);
    },
    shop: async function () { S.shop = await api('shop'); cacheSet('shop', S.shop); },
    report: async function () { S.reports = await api('reports'); cacheSet('reports', S.reports); },
    day: async function () { var r = await Promise.all([api('moneyDay'), api('assets')]); S.day = r[0]; S.assets = r[1]; },
    more: async function () {
      var r = await Promise.all([api('assets'), api('settings'), api('recurring'), S.cats || api('categories')]);
      S.assets = r[0]; S.settings = r[1]; S.recurring = r[2]; S.cats = r[3]; cacheSet('recurring', r[2]); cacheSet('cats', r[3]); cacheSet('assets', S.assets); cacheSet('settings', S.settings);
    }
  };
  function fromCache(tab) {
    if (tab === 'rec') { if (!S.list) { S.favSource = cacheGet('list'); S.list = S.favSource && withPending(S.favSource); } if (!S.cats) S.cats = cacheGet('cats'); if (!S.periods) S.periods = cacheGet('periods'); }
    if (tab === 'note' && !S.notes) S.notes = cacheGet('notes');
    if (tab === 'shop' && !S.shop) S.shop = cacheGet('shop');
    if (tab === 'report' && !S.reports) S.reports = cacheGet('reports');
    if (tab === 'more') { if (!S.assets) S.assets = cacheGet('assets'); if (!S.settings) S.settings = cacheGet('settings'); if (!S.recurring) S.recurring = cacheGet('recurring'); if (!S.cats) S.cats = cacheGet('cats'); }
  }
  async function go(tab) {
    if (FEED.pending) flushFeed();
    if (S.sheet) closeSheet();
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
    if (c && c.me === S.me && c.ver >= NEED) { Object.assign(RULES, c.rules); S.home = c; S.stale = true; }
    render();
    processQueue();
    try { await refresh(); }
    catch (e) { if (S.stale) { S.offline = !!e.network; updateSyncBadge(); toast(e.message); } else errorScreen(e.message); }
  }

  // ---------- 저장 대기열 (인터넷이 끊겨도 기록이 사라지지 않게) ----------
  var Q = { items: [], running: false, timer: null };
  try { Q.items = JSON.parse(localStorage.getItem(CK + 'queue')) || []; } catch (e) { Q.items = []; }
  function qSave() { try { localStorage.setItem(CK + 'queue', JSON.stringify(Q.items)); } catch (e) {} updateSyncBadge(); }
  function rid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function myQueue() { return Q.items.filter(function (i) { return !i.me || i.me === S.me; }); }
  function enqueue(action, payload, meta) {
    Q.items.push({ id: payload.rid || rid(), me: S.me, action: action, payload: payload, meta: meta || {} });
    qSave(); processQueue();
  }
  // 아직 못 보낸 기록을 목록 맨 위에 보여줘요 (앱을 껐다 켜도)
  function withPending(list) {
    var add = myQueue().filter(function (i) { return i.action === 'addTx' && !list.some(function (r) { return String(r.id).slice(9) === i.id; }); })
      .map(function (i) { return Object.assign({}, i.payload.tx, { id: i.id, person: S.me, mine: true, pending: true }); });
    return add.reverse().concat(list);
  }
  async function processQueue() {
    if (Q.running || !S.key || !myQueue().length) return;
    Q.running = true; var did = false, bad = null;
    try {
      while (S.key && myQueue().length) {
        var it = myQueue()[0];
        var drop = function () { Q.items = Q.items.filter(function (x) { return x !== it; }); qSave(); };
        try {
          var res = await act_(it.action, it.payload);
          drop(); did = true;
          if (it.action === 'addTx') {
            [S.list, S.favSource].forEach(function (l) { if (l) l.forEach(function (r) { if (r.id === it.id) { r.id = res.id; r.pending = false; } }); });
            if (S.favSource && !S.favSource.some(function (r) { return r.id === res.id; })) S.favSource = [Object.assign({}, it.payload.tx, { id: res.id, person: S.me, mine: true })].concat(S.favSource);
            if (S.favSource) cacheSet('list', S.favSource);
            if (it.payload.monthly) S.recurring = null;
            if (res.promise && res.promise.indexOf(S.me) >= 0) toast('이번 달 약속을 다 지켰어요! 뼈다귀 +' + PROMISE_BONES + ' 🦴');
            if (res.noSpendRevoked) toast('무지출 사료 ' + RULES.NOSPEND_FOOD + '개가 회수됐어요 (지출 기록)');
          }
        } catch (e) {
          if (e.auth) break;   // 다시 로그인하면 이어서 보내요
          if (e.network || e.retry) { S.offline = true; updateSyncBadge(); clearTimeout(Q.timer); Q.timer = setTimeout(processQueue, 20000); break; }
          drop(); did = true; bad = it;
          toast('저장하지 못했어요: ' + e.message);
          if (S.list) S.list = S.list.filter(function (r) { return r.id !== it.id; });
        }
      }
    } finally { Q.running = false; }
    updateSyncBadge();
    if (bad) { refresh().catch(function () {}); if (bad.action === 'addTx' && !S.draft) openCompose(Object.assign({}, bad.payload.tx)); return; }
    if (did && !busy() && !(S.tab === 'rec' && S.draft) && !document.querySelector('main textarea:focus,main input:focus')) render();
  }
  window.addEventListener('online', function () { processQueue(); });
  // 인터넷이 없을 때: 이 폰에 있는 규칙과 내 지난 기록으로 분류
  function localParse(q) {
    var p = parseEntry(q, day()), hist = S.favSource || [], c = null, src = '';
    var exact = hist.filter(function (h) { return String(h.content).trim() === p.content; });
    if (p.content && exact.length) { c = classifyByHistory(p.content, exact); src = '지난 기록'; }
    if (!c) { c = classifyByKeywords(q); src = '키워드'; }
    if (!c && p.content) { c = classifyByHistory(p.content, hist); src = '지난 기록'; }
    return { date: p.date, amount: p.amount, content: p.content || q, kind: c ? c.kind : '', category: c ? c.category : '', source: c ? src : '', shared: guessShared(q), out: !!c && c.kind === '저축·투자' && isTakeOut(q) };
  }
  // 저장 전에 화면에 먼저 반영 (서버 규칙과 같게 계산)
  function optimisticTx(tx) {
    var h = S.home, t = h.raon.today[S.me], got = [];
    if (!t.기록) { t.기록 = true; h.raon.bowl += RULES.RECORD_FOOD; got.push({ type: '기록', food: RULES.RECORD_FOOD }); }
    if (tx.kind === '저축·투자' && tx.amount >= RULES.SAVING_MIN) { t.저축 += RULES.SAVING_FOOD; h.raon.bowl += RULES.SAVING_FOOD; got.push({ type: '저축', food: RULES.SAVING_FOOD }); }
    if (tx.date === h.today && tx.kind === '지출' && RULES.EXCLUDED.indexOf(tx.category) < 0) {
      h.banner[S.me].spend += tx.amount; h.banner[S.me].hasRecord = true;
      if (t.무지출 === 'done') { t.무지출 = 'revoked'; h.raon.bowl = Math.max(0, h.raon.bowl - RULES.NOSPEND_FOOD); got.revoked = true; }
    }
    if (tx.kind === '지출' && !isBiz(tx) && !tx.pocket && tx.date >= h.period.start) { h.period.spend[S.me] += tx.amount; h.period.budget.spent += tx.amount; }
    return got;
  }
  function saveTx(tx, opt) {
    var id = rid();
    S.list = [Object.assign({}, tx, { id: id, person: S.me, mine: true, pending: true })].concat(S.list || []);
    var got = optimisticTx(tx);
    if (opt && opt.inboxId) S.home.inbox = S.home.inbox.filter(function (b) { return b.id !== opt.inboxId; });
    cacheSet('home', S.home);
    toast(got.revoked ? '저장했어요 · 무지출 사료 ' + RULES.NOSPEND_FOOD + '개가 회수돼요' : (rewardText(got) || '저장했어요'));
    enqueue('addTx', Object.assign({ rid: id, tx: tx }, opt || {}));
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
    Array.prototype.forEach.call(form.elements, function (el) { if (el.name) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
    return o;
  }
  function readTx(form, base) {
    var f = formData(form);
    var kind = form.querySelector('.seg .on');
    var out = f.out && kind && kind.dataset.k === '저축·투자';
    return {
      date: f.date, kind: kind ? kind.dataset.k : (base && base.kind), category: f.category,
      content: f.content.trim(), amount: out ? -money(f.amount) : money(f.amount), memo: f.memo, shared: !!f.shared,
      pocket: pocketShown(kind && kind.dataset.k, f.category) ? f.pocket || '' : ''
    };
  }
  function signed(v) { var t = String(v || '').trim(); return /^[-−]/.test(t) ? -money(t.slice(1)) : money(t); }
  function money(v) { return parseAmountToken(String(v || '').trim()) || 0; }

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
      else if (act === 'compose') openCompose();
      else if (act === 'goSet') { S.open[t.dataset.k] = true; await go('more'); var fd = document.querySelector('details[data-k=' + t.dataset.k + ']'); if (fd) fd.scrollIntoView({ block: 'start' }); }
      else if (act === 'clearTyped') { clearTyped(t.dataset.f); render(); }
      else if (act === 'inSave' || act === 'inEdit' || act === 'inDrop') {
        var ib = S.home.inbox.filter(function (b) { return b.id === t.dataset.id; })[0];
        if (!ib) return;
        var itx = { date: ib.date, kind: ib.kind || '지출', category: ib.category, content: ib.content, amount: ib.amount, memo: '', shared: false };
        if (act === 'inSave') { saveTx(itx, { inboxId: ib.id }); render(); }
        else if (act === 'inEdit') openCompose(Object.assign(itx, { inboxId: ib.id }));
        else { S.home.inbox = S.home.inbox.filter(function (b) { return b !== ib; }); render(); await act_('dropInbox', { id: ib.id }); }
      }
      else if (act === 'delRec') { if (confirm('매달 자동 기록을 그만할까요? 이미 적힌 기록은 그대로 있어요.')) { S.recurring = await api('delRecurring', { id: t.dataset.id }); cacheSet('recurring', S.recurring); render(); } }
      else if (act === 'smsKey') { S.smsKey = (await api('smsKey')).key; render(); }
      else if (act === 'copy') { await navigator.clipboard.writeText(t.dataset.v === 'key' ? S.smsKey : CFG.API_URL || ''); toast('복사했어요'); }
      else if (act === 'quickDay') { S.quick.y = t.dataset.d === '1'; t.parentNode.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === t); }); }
      else if (act === 'quickBack') { S.quick = null; drawComposer(); }
      else if (act === 'quickMore') { var qf = S.quick, qv = document.querySelector('[data-form=quickadd] [name=amount]').value; setDraft({ date: qf.y ? addDays(day(), -1) : day(), kind: qf.f.kind, category: qf.f.category, content: qf.f.content, amount: qv ? money(qv) : qf.f.amount, memo: '', source: '', shared: qf.f.shared }); }
      else if (act === 'toggleMoney') { S.showMoney = !S.showMoney; render(); }
      else if (act === 'openDay') { S.step = t.dataset.step ? +t.dataset.step : (S.home.plan.items.length ? 3 : 0); S.gapNow = false; go('day'); }
      else if (act === 'step') { S.step = +t.dataset.n; render(); window.scrollTo(0, 0); }
      else if (act === 'missDay') openCompose({ date: t.dataset.date, kind: '지출', category: '', content: '', amount: '', memo: '', source: '' });
      else if (act === 'stamp') { var sr = await act_('stamp'); render(); toast(sr.reward ? '둘 다 확인! 뼈다귀 +' + sr.reward : '도장을 찍었어요 🐾'); }
      else if (act === 'promiseAdd') {
        var pi = S.home.plan.items[+t.dataset.i];
        openCompose({ date: day(), kind: '저축·투자', category: pi.category, pocket: pi.pocket, content: pi.label, amount: Math.max(0, pi.amount - pi.done), memo: '', source: '' });
      }
      else if (act === 'newPocket') openPocketSheet();
      else if (act === 'pocketAdd' || act === 'pocketUse' || act === 'pocketClose') {
        var pk = S.home.pockets.filter(function (p) { return p.id === t.dataset.id; })[0]; if (!pk) return;
        if (act === 'pocketAdd') openCompose({ date: day(), kind: '저축·투자', category: POCKET_CAT, pocket: pk.id, content: pk.name, amount: pk.need || '', memo: '', source: '' });
        else if (act === 'pocketUse') openCompose({ date: day(), kind: '지출', category: '여행', pocket: pk.id, content: pk.name, amount: '', memo: '', source: '' });
        else if (confirm("'" + pk.name + "' 주머니를 끝낼까요?" + (pk.left > 0 ? '\n남은 ' + won(pk.left) + '은 내 현금으로 돌아와요.' : ''))) { await act_('closePocket', { id: pk.id }); S.list = null; render(); toast('주머니를 정리했어요'); }
      }
      else if (act === 'fav') {
        var f = S.favs[+t.dataset.i];
        S.quick = { f: f, y: false }; S.draft = null; drawComposer();
        var am = document.querySelector('[data-form=quickadd] input[name=amount]'); if (am) am.focus();
      }
      else if (act === 'who') { S.filter.who = t.dataset.w; document.querySelectorAll('[data-act=who]').forEach(function (b) { b.classList.toggle('on', b === t); }); updateList(); }
      else if (act === 'react') { S.notes = await act_('react', { date: t.dataset.date, value: t.dataset.v }); render(); }
      else if (act === 'goMore') { S.open.goals = true; go('more'); }
      else if (act === 'tip') { var tp = t.querySelector('.tip'); tp.hidden = !tp.hidden; }
      else if (act === 'trendTip') { var p = S.home.trend[+t.dataset.i]; document.getElementById('trendTip').textContent = p.date.slice(5).replace('-', '.') + ' · ' + won(p.total); }
      else if (act === 'noSpend') {
        if (!confirm('오늘 무지출을 선언할까요? 오늘 지출을 기록하면 사료가 회수돼요.')) return;
        var ns = await act_('noSpend'); render(); toast('무지출 선언! ' + rewardText(ns.rewards));
      }
      else if (act === 'checkin') {
        var tt = S.home.raon.today[S.me];
        if (!tt.출석) { tt.출석 = true; S.home.raon.bowl += RULES.CHECKIN_FOOD; render(); bounce(); bubble(pick(['쓰담쓰담 좋아!', '헤헤 간지러워', '{me} 왔다!']), true); }
        var ck = await act_('checkin'); toast('쓰담쓰담! ' + rewardText(ck.rewards)); if (S.tab === 'home') setBowl();
      }
      else if (act === 'kind') {
        var form = t.closest('form');
        form.querySelectorAll('.seg button').forEach(function (b) { b.classList.toggle('on', b === t); });
        form.querySelector('select[name=category]').innerHTML = catOptions(t.dataset.k, '');
        form.querySelector('.share').hidden = t.dataset.k !== '지출';
        form.querySelector('.takeout').hidden = t.dataset.k !== '저축·투자';
        syncPocket(form);
        if (form.dataset.form === 'save' && S.draft) { S.draft.kind = t.dataset.k; S.draft.category = ''; }
      }
      else if (act === 'cancelDraft') { S.draft = null; if (S.more.length) await parseText(S.more.shift()); else drawComposer(); }
      else if (act === 'openTx') openEdit(t.dataset.id);
      else if (act === 'delTx') {
        if (!confirm('이 기록을 지울까요? 오늘 받은 사료도 돌려놔요.')) return;
        var did = S.editing.id;
        await act_('deleteTx', { id: did }); closeSheet(); toast('지웠어요');
        [S.list, S.favSource].forEach(function (l) { if (l) { var i = l.findIndex(function (r) { return r.id === did; }); if (i >= 0) l.splice(i, 1); } });
        cacheSet('list', S.favSource); render();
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
        var parts = splitEntries(q);
        S.more = parts.slice(1);
        await parseText(parts[0]);
      }
      else if (kind === 'quickadd') {
        var qk = S.quick, qa = formData(form).amount.trim();
        var qt = { date: qk.y ? addDays(day(), -1) : day(), kind: qk.f.kind, category: qk.f.category, content: qk.f.content, amount: qa ? money(qa) : qk.f.amount, memo: '', shared: !!qk.f.shared, pocket: '' };
        if (!qt.amount) { toast('금액을 확인해 주세요.'); return; }
        S.quick = null; saveTx(qt, {}); if (S.sheet) closeSheet(); render();
      }
      else if (kind === 'pocket') {
        var pf = formData(form); if (!pf.name.trim()) { toast('이름을 적어 주세요.'); return; }
        await act_('addPocket', { name: pf.name.trim(), target: money(pf.target), due: pf.due || '' }); closeSheet(); render(); toast('주머니를 만들었어요 👜');
      }
      else if (kind === 'plan') {
        var plf = formData(form), its = [];
        Object.keys(plf).forEach(function (k) { var m = k.match(/^p_(초연|유민)_(.+)$/), v = money(plf[k]); if (m && v) its.push(m[2][0] === '#' ? { person: m[1], category: POCKET_CAT, pocket: m[2].slice(1), amount: v } : { person: m[1], category: m[2], amount: v }); });
        if (!its.length) { toast('한 칸이라도 금액을 적어 주세요.'); return; }
        await act_('savePlan', { items: its }); clearTyped('plan'); S.step = 4; render(); window.scrollTo(0, 0); toast('약속을 정했어요 🤝');
      }
      else if (kind === 'save') {
        var tx = readTx(form, S.draft);
        if (!tx.amount) { toast('금액을 확인해 주세요.'); return; }
        if (!tx.kind || !tx.category) { toast('카테고리를 골라 주세요.'); return; }
        if (!tx.date || tx.date > day()) { toast('날짜를 확인해 주세요.'); return; }
        if (tx.category === POCKET_CAT && !tx.pocket) { toast('어느 주머니인지 골라 주세요.'); return; }
        var opt = {};
        if (S.draft && S.draft.inboxId) opt.inboxId = S.draft.inboxId;
        if (formData(form).monthly) opt.monthly = true;
        if (tx.kind !== '지출') tx.shared = false;
        S.draft = null;
        saveTx(tx, opt);
        if (S.more.length) { if (S.tab === 'rec') render(); await parseText(S.more.shift()); return; }
        if (S.sheet) closeSheet();
        render();
      }
      else if (kind === 'edit') {
        var etx = readTx(form, S.editing), eid = S.editing.id;
        if (!etx.amount) { toast('금액을 확인해 주세요.'); return; }
        if (etx.category === POCKET_CAT && !etx.pocket) { toast('어느 주머니인지 골라 주세요.'); return; }
        var er = await act_('editTx', { id: eid, tx: etx });
        [S.list, S.favSource].forEach(function (l) { if (l) l.forEach(function (r) { if (r.id === eid) Object.assign(r, etx); }); });
        cacheSet('list', S.favSource);
        closeSheet(); toast(er.noSpendRevoked ? '고쳤어요 · 무지출 사료가 회수됐어요' : '고쳤어요');
        render();
      }
      else if (kind === 'note') {
        var text = formData(form).text.trim();
        if (!text) { toast('한마디를 적어 주세요.'); return; }
        var nt = S.home.notesToday, first = !nt[S.me];
        nt[S.me] = { text: text, reaction: first ? '' : nt[S.me].reaction, read: first ? false : nt[S.me].read };
        var tn = S.home.raon.today[S.me];
        if (first && !tn.한마디) { tn.한마디 = true; S.home.raon.bowl += RULES.NOTE_FOOD; }
        clearTyped('note'); if (document.activeElement) document.activeElement.blur();
        cacheSet('home', S.home); render();
        toast(first ? '보냈어요! 사료 +' + RULES.NOTE_FOOD : '고쳤어요');
        enqueue('note', { text: text }, { kind: 'note' });
      }
      else if (kind === 'assets') {
        var f = formData(form), bk = {};
        Object.keys(f).forEach(function (k) { var m = k.match(/^a_(.+?)_(.+)$/); if (m) (bk[m[1]] = bk[m[1]] || {})[m[2]] = signed(f[k]); });
        ['초연', '유민'].forEach(function (p) { if (bk[p] && f['k_' + p]) bk[p].현금 -= money(f['k_' + p]); });
        if (!confirm('모두 지금 실제 금액이 맞나요? 저장하면 이 금액부터 다시 계산해요.')) return;
        S.assets = await act_('saveAssets', { buckets: bk }); clearTyped('assets'); S.gapNow = true; render(); if (S.tab === 'day') window.scrollTo(0, 0); toast('재산을 맞췄어요');
      }
      else if (kind === 'goals') {
        var g = formData(form);
        for (var i = 0; i < S.home.goals.length; i++) {
          if (!(('g_' + S.home.goals[i].name) in g)) continue;
          var cur = S.home.goals[i], v = money(g['g_' + cur.name]), due = g['d_' + cur.name] || '';
          if (v !== (cur.target || 0) || due !== (cur.due || '')) await api('setGoal', { name: cur.name, target: v, due: due });
        }
        clearTyped('goals'); if (document.activeElement) document.activeElement.blur(); await refresh(); render(); toast('목표를 저장했어요');
      }
      else if (kind === 'budget') {
        var bf = formData(form), bc = {};
        Object.keys(bf).forEach(function (k) { if (k.slice(0, 2) === 'c_' && money(bf[k])) bc[k.slice(2)] = money(bf[k]); });
        await act_('setBudget', { total: money(bf.total), cats: bc }); clearTyped('budget'); render(); toast('예산을 저장했어요');
      }
      else if (kind === 'rules') {
        var rf = formData(form), rv = { EXCLUDED: [] };
        Object.keys(rf).forEach(function (k) { if (k.slice(0, 2) === 'x_') { if (rf[k]) rv.EXCLUDED.push(k.slice(2)); } else rv[k] = k === 'PET_NAME' ? rf[k] : Number(rf[k]); });
        await act_('setRules', { rules: rv }); clearTyped('rules'); S.shop = null; render(); toast('규칙을 저장했어요');
      }
    } catch (err) { toast(err.message); }
    finally { if (btn && document.body.contains(btn)) btn.disabled = false; }
  });

  document.addEventListener('change', async function (e) {
    var t = e.target, c = t.dataset.change;
    if (t.name === 'category' && t.form && t.form.querySelector('.pk')) syncPocket(t.form);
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
    var t = e.target;
    if (t.dataset.input === 'q') { S.filter.q = t.value; updateList(); return; }
    if ('money' in t.dataset && /^[\d,]+$/.test(t.value)) {   // 숫자만 적으면 쉼표를 넣어요
      var tail = t.value.length - (t.selectionStart || 0);
      t.value = comma(t.value.replace(/,/g, '').replace(/^0+(?=\d)/, ''));
      try { t.setSelectionRange(t.value.length - tail, t.value.length - tail); } catch (x) {}
    }
    var form = t.form, f = form && form.dataset.form;
    if (!f || !t.name) return;
    if (f === 'plan') planSum();
    if (f === 'assets') cardSum();
    if (f === 'save' && S.draft) { if (t.name === 'amount') S.draft.amountRaw = t.value; else S.draft[t.name] = t.type === 'checkbox' ? t.checked : t.value; }
    else if (KEEP.indexOf(f) >= 0 && t.type !== 'checkbox') { (S.typed.f[f] = S.typed.f[f] || {})[t.name] = t.value; cacheSet('typed', S.typed); }
  });
  document.addEventListener('toggle', function (e) { if (e.target.dataset && e.target.dataset.k) S.open[e.target.dataset.k] = e.target.open; }, true);

  // 기록 고치기 창
  function openPocketSheet() {
    S.sheet = 'pocket';
    var sh = document.getElementById('sheet');
    sh.innerHTML = '<div class="panel"><div class="row"><b>👜 큰돈 주머니 만들기</b><button class="btn small ghost" data-act="closeSheet">닫기</button></div><form class="form" data-form="pocket"><label>이름<input name="name" maxlength="20" placeholder="예) 제주 여행, 중국 왕복, 경조사" autocomplete="off"></label>' +
      '<div class="row" style="gap:8px"><label style="flex:3">모을 금액 (선택)<input name="target" data-money inputmode="numeric" placeholder="예) 600,000"></label><label style="flex:2">언제까지 (선택)<input type="month" name="due"></label></div><button class="btn">만들기</button></form></div>';
    sh.hidden = false; sh.querySelector('input[name=name]').focus();
  }
  function openEdit(id) {
    var r = (S.list || []).filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    S.editing = r; S.sheet = 'edit';
    var sh = document.getElementById('sheet');
    sh.innerHTML = '<div class="panel"><div class="row"><b>기록 고치기</b><button class="btn small ghost" data-act="closeSheet">닫기</button></div>' + txForm(r, 'edit') + '</div>';
    sh.hidden = false;
  }
  function closeSheet() { var sh = document.getElementById('sheet'); sh.hidden = true; sh.innerHTML = ''; S.editing = null; S.quick = null; if (S.sheet === 'compose') { S.draft = null; S.more = []; } S.sheet = ''; }
  document.getElementById('sheet').addEventListener('click', function (e) { if (e.target.id === 'sheet') closeSheet(); });

  // 앱으로 돌아오면 새로고침 (날짜가 바뀌었을 수 있어서)
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { flushFeed(); return; }
    if (document.visibilityState === 'visible' && S.key && S.home && !busy()) { processQueue(); refresh().catch(function () {}); }
  });

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
  if (S.key) start(); else renderLogin();
})();
