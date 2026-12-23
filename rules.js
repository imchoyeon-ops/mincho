// ===== 민초 가계부 — 공용 규칙 (서버 Apps Script와 앱 화면이 같은 내용을 씀) =====
// 숫자를 바꾸고 싶으면 이 파일의 RULES만 고치면 돼요.

var RULES = {
  PET_NAME: '최뭉치',     // 강아지 이름
  FULL: 5,                // 하루 배부름 (둘이 합쳐서)
  RECORD_FOOD: 2,         // 가계부 기록 (사람마다 하루 1번)
  NOTE_FOOD: 2,           // 매일 한마디 (사람마다 하루 1번)
  CHECKIN_FOOD: 1,        // 출석 체크: 최뭉치 쓰다듬기 (사람마다 하루 1번)
  NOSPEND_FOOD: 7,        // 오늘 무지출 선언 (바로 지급, 그날 지출을 기록하면 회수)
  SAVING_FOOD: 5,         // 보너스: 저축·투자 기록 1건당
  SAVING_MIN: 10000,      // 저축으로 인정하는 최소 금액
  STREAK_EVERY: 7,        // 연속 배부름 N일마다
  STREAK_BONES: 20,       // 뼈다귀 보상
  EXCLUDED: ['사업 경비', '주거·관리비', '통신', '구독', '보험', '세금·공과금'],  // 무지출을 깨지 않는 지출
  BIZ_INCOME: ['사업 매출'],   // 초키니팅 매출 (생활비와 따로 계산)
  BIZ_COST: ['사업 경비'],     // 초키니팅 경비
  MILESTONES: [25, 50, 75, 100],
  PEOPLE: ['초연', '유민']
};

// 상점·특별 아이템. slot: head(머리) neck(목) body(옷) toy(장난감) floor(바닥) bg(배경)
var ITEMS = [
  { id: 'ribbon',  name: '빨간 리본',     slot: 'head',  price: 30 },
  { id: 'ball',    name: '공 장난감',     slot: 'toy',   price: 40 },
  { id: 'bandana', name: '체크 스카프',   slot: 'neck',  price: 50 },
  { id: 'cushion', name: '폭신 방석',     slot: 'floor', price: 80 },
  { id: 'beanie',  name: '털모자',        slot: 'head',  price: 100 },
  { id: 'stripe',  name: '줄무늬 티셔츠', slot: 'body',  price: 120 },
  { id: 'bone',    name: '왕뼈다귀 인형', slot: 'toy',   price: 150 },
  { id: 'house',   name: '{pet} 집',     slot: 'bg',    price: 200 },
  { id: 'padding', name: '노란 패딩',     slot: 'body',  goal: '비상금',   pct: 25 },
  { id: 'crown',   name: '작은 왕관',     slot: 'head',  goal: '비상금',   pct: 50 },
  { id: 'cape',    name: '별 망토',       slot: 'body',  goal: '비상금',   pct: 75 },
  { id: 'medal',   name: '비상금 금메달', slot: 'neck',  goal: '비상금',   pct: 100 },
  { id: 'bowtie',  name: '나비넥타이',    slot: 'neck',  goal: '결혼자금', pct: 25 },
  { id: 'flower',  name: '꽃 화관',       slot: 'head',  goal: '결혼자금', pct: 50 },
  { id: 'veil',    name: '웨딩 베일',     slot: 'head',  goal: '결혼자금', pct: 75 },
  { id: 'tux',     name: '턱시도',        slot: 'body',  goal: '결혼자금', pct: 100 },
  { id: 'pot',     name: '꽃 화분',       slot: 'floor', goal: '청약',     pct: 25 },
  { id: 'window',  name: '햇살 창문',     slot: 'bg',    goal: '청약',     pct: 50 },
  { id: 'brick',   name: '벽돌집',        slot: 'bg',    goal: '청약',     pct: 75 },
  { id: 'key',     name: '열쇠 목걸이',   slot: 'neck',  goal: '청약',     pct: 100 }
];

// ---------- 레벨 ----------
// 레벨 L이 되는 데 필요한 누적 뼈다귀: 0, 20, 50, 90, 140, 200 ... (5·(L−1)·(L+2))
function levelThreshold(level) { return 5 * (level - 1) * (level + 2); }
function levelFor(totalBones) {
  var lv = 1;
  while (levelThreshold(lv + 1) <= totalBones) lv++;
  return lv;
}
function stageFor(level) { return level >= 10 ? 'adult' : level >= 5 ? 'teen' : 'baby'; }
// 이름 뒤 조사: josa('최뭉치','이','가') → '최뭉치가'
function josa(w, a, b) {
  var c = String(w).charCodeAt(String(w).length - 1);
  return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b);
}
function itemName(it) { return it.name.replace('{pet}', RULES.PET_NAME); }
function stageName(stage) { return { baby: '아기 ', teen: '청소년 ', adult: '' }[stage] + RULES.PET_NAME; }

// ---------- 사료 보상 ----------
// recordDoneToday: 오늘 이 사람이 이미 기록 사료를 받았는지
function txRewards(tx, recordDoneToday) {
  var out = [];
  if (!recordDoneToday) out.push({ type: '기록', food: RULES.RECORD_FOOD });
  if (tx.kind === '저축·투자' && Number(tx.amount) >= RULES.SAVING_MIN) out.push({ type: '저축', food: RULES.SAVING_FOOD });
  return out;
}

function isBiz(tx) { return (tx.kind === '지출' && RULES.BIZ_COST.indexOf(tx.category) >= 0) || (tx.kind === '수입' && RULES.BIZ_INCOME.indexOf(tx.category) >= 0); }
// ---------- 재산 묶음 ----------
// 통장은 몰라도 카테고리를 보면 돈이 어디로 옮겨 갔는지 알 수 있어요.
var BUCKETS = ['현금', '적금', '청약', '결혼자금', '비상금', '주머니', '투자', '연금'];
var POCKET_CAT = '큰돈 주머니';   // 여행·경조사처럼 가끔 나가는 돈을 미리 모으는 저축 카테고리
var DAY_BONES = 30, PROMISE_BONES = 20;   // 재테크데이 둘 다 확인 / 이번 달 약속을 다 지킴
function bucketOf(item) {   // 재산 항목 이름 → 묶음
  var t = String(item || '');
  if (BUCKETS.indexOf(t) >= 0) return t;
  if (/주머니/.test(t)) return '주머니';
  if (/ISA|주식|투자|펀드|ETF|채권|코인/i.test(t)) return '투자';
  if (/청약/.test(t)) return '청약';
  if (/연금|IRP|노란우산/i.test(t)) return '연금';
  if (/적금|예금/.test(t) && !/입출금/.test(t)) return '적금';
  if (/결혼/.test(t)) return '결혼자금';
  if (/비상금/.test(t)) return '비상금';
  return '현금';
}
// 저축 기록이 누구의 재산이 되는지: 비상금은 공동, '초연 청약'처럼 상대 이름만 있으면 상대 것
function savingOwner(tx) {
  if (tx.category === '비상금') return '공동';
  var t = String(tx.content || '') + ' ' + String(tx.memo || '');
  var o = RULES.PEOPLE.filter(function (p) { return p !== tx.person; })[0];
  return t.indexOf(o) >= 0 && t.indexOf(tx.person) < 0 ? o : tx.person;
}
// base: [{person,item,amount}] 마지막으로 저장한 금액, txs: 그 뒤의 기록, totals: 사람별 (저장 금액 + 수입 − 지출)
// 주머니 계산. rows: 주머니 표시가 있는 기록을 적은 순서대로. 모은 돈까지만 주머니에서 빠지고, 넘친 돈은 쓴 사람 현금에서 나가요.
function pocketFlow(rows) {
  var by = {}, moves = [];
  rows.forEach(function (r) {
    var p = by[r.pocket] = by[r.pocket] || { saved: 0, spent: 0, refund: 0, left: 0 }, m = 0;
    if (r.kind === '저축·투자') { m = r.amount < 0 ? -Math.min(-r.amount, p.left) : r.amount; p.saved += m; }
    else if (r.kind === '지출') { m = -Math.min(r.amount, p.left); p.spent += r.amount; }
    else if (r.kind === '수입') p.refund += r.amount;
    p.left += m;
    if (m) moves.push({ tx: r, person: r.person, amount: m });
  });
  return { by: by, moves: moves };
}
// 이번 기간 약속이 얼마나 지켜졌는지
function planProgress(items, txs) {
  return items.map(function (i) {
    var done = txs.filter(function (r) { return r.kind === '저축·투자' && r.person === i.person && r.category === i.category && (i.category !== POCKET_CAT || r.pocket === i.pocket); })
      .reduce(function (s, r) { return s + r.amount; }, 0);
    return Object.assign({}, i, { done: done, ok: done >= i.amount });
  });
}
function assetBuckets(base, txs, totals, pocketMoves) {
  var out = { 초연: {}, 유민: {}, 공동: {} }, paid = { 초연: 0, 유민: 0 };
  var fixed = { 초연: 0, 유민: 0, 공동: 0 };
  base.forEach(function (a) {
    var b = a.item === '이월' ? '현금' : bucketOf(a.item);
    if (b === '현금' || !out[a.person]) return;
    out[a.person][b] = (out[a.person][b] || 0) + a.amount; fixed[a.person] += a.amount;
  });
  txs.forEach(function (r) {
    if (r.kind !== '저축·투자' || r.category === POCKET_CAT || paid[r.person] == null) return;
    var w = savingOwner(r), b = bucketOf(r.category);
    if (b === '현금') return;
    out[w][b] = (out[w][b] || 0) + r.amount; paid[r.person] += r.amount;
  });
  (pocketMoves || []).forEach(function (m) { if (paid[m.person] == null) return; out.공동.주머니 = (out.공동.주머니 || 0) + m.amount; paid[m.person] += m.amount; });
  ['초연', '유민', '공동'].forEach(function (p) { var c = totals[p] - fixed[p] - (paid[p] || 0); if (p !== '공동' || c) out[p].현금 = c; });
  return out;
}
function isTakeOut(text) { return /꺼냈|꺼내|꺼냄|찾았|인출|해지/.test(String(text || '')); }

// 같이 쓴 돈: I열 표시가 있으면 그대로, 없으면 메모·내용의 말로 짐작
function guessShared(text) { return /같이|2인|둘이|커플|데이트|(초연|유민)(이랑|랑|이하고|하고|이와)/.test(String(text || '')) || (/초연/.test(text || '') && /유민/.test(text || '')); }

// 무지출 판정용 지출: 제외 카테고리를 빼고 '지출'만
function countableSpend(rows) {
  var s = 0;
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (r.auto) continue;   // 매달 자동 기록은 무지출을 깨지 않아요
    if (r.kind === '지출' && RULES.EXCLUDED.indexOf(r.category) < 0) s += Number(r.amount) || 0;
  }
  return s;
}

// 먹이 n개를 줄 때: 배부름을 먼저 채우고, 넘치면 뼈다귀 저금통으로
function splitFeed(n, fedToday) {
  var room = Math.max(0, RULES.FULL - fedToday);
  var toFull = Math.min(n, room);
  return { toFull: toFull, toBones: n - toFull };
}

// 표정: 오늘 배부르면 full, 아니면 오늘 포함 연속 배고픈 날 수로
function moodFor(fedToday, prevHungryStreak) {
  if (fedToday >= RULES.FULL) return 'full';
  return prevHungryStreak + 1 >= 2 ? 'sad' : 'hungry';
}

// 목표 진행률 → 열린 특별 아이템
function goalPct(current, target) {
  if (!target || target <= 0) return null;
  return Math.max(0, Math.min(100, Math.floor(current / target * 100)));
}
function unlockedSpecials(goalPcts) { // goalPcts: {비상금: 12, 결혼자금: null, 청약: 30}
  return ITEMS.filter(function (it) {
    return it.goal && goalPcts[it.goal] != null && goalPcts[it.goal] >= it.pct;
  }).map(function (it) { return it.id; });
}

// ---------- 한 줄 입력 해석 ----------
// "택시 탔어 8000", "어제 점심 1.2만", "12/15 비상금 30만 넣었어"
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function addDays(dateStr, d) {
  var p = dateStr.split('-');
  var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + d));
  return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate());
}

function parseAmountToken(tok) {
  // 12000 / 12,000 / 12000원 / 1.2만 / 3만5천 / 5천 / 30만원
  var t = String(tok).replace(/[,\s]/g, '').replace(/원$/, '');
  var m = t.match(/^(\d+(?:\.\d+)?)만(?:(\d+(?:\.\d+)?)천|(\d{1,4}))?$/);
  if (m) return Math.round(parseFloat(m[1]) * 10000 + (m[2] ? parseFloat(m[2]) * 1000 : 0) + (m[3] ? +m[3] : 0));
  m = t.match(/^(\d+(?:\.\d+)?)천$/);
  if (m) return Math.round(parseFloat(m[1]) * 1000);
  m = t.match(/^\d+$/);
  if (m) return +t;
  return null;
}

function parseEntry(text, todayStr) {
  var s = ' ' + String(text || '').trim() + ' ';
  // '3만 5천원', '3만 5000원'처럼 띄어 쓴 금액은 붙여요
  s = s.replace(/(\d만)\s+(\d+(?:\.\d+)?천원?|\d{4}원?|\d,\d{3}원?)(?=\s)/g, '$1$2');
  var date = todayStr;
  var dm;
  if (/\s(그저께|그제|엊그제)\s/.test(s)) { date = addDays(todayStr, -2); s = s.replace(/\s(그저께|그제|엊그제)\s/, ' '); }
  else if (/\s어제\s/.test(s)) { date = addDays(todayStr, -1); s = s.replace(/\s어제\s/, ' '); }
  else if (/\s오늘\s/.test(s)) { s = s.replace(/\s오늘\s/, ' '); }
  if ((dm = s.match(/\s(\d{1,2})\s*[\/.]\s*(\d{1,2})\s/)) || (dm = s.match(/\s(\d{1,2})월\s*(\d{1,2})일\s/))) {
    var y = +todayStr.slice(0, 4), mo = +dm[1], d = +dm[2];
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      var cand = y + '-' + pad2(mo) + '-' + pad2(d);
      if (cand > todayStr) cand = (y - 1) + '-' + pad2(mo) + '-' + pad2(d);
      date = cand;
      s = s.replace(dm[0], ' ');
    }
  }
  // 금액: 맨 마지막에 나오는 금액 모양 토큰
  var toks = s.trim().split(/\s+/), amount = null, idx = -1;
  for (var i = toks.length - 1; i >= 0; i--) {
    var a = parseAmountToken(toks[i]);
    if (a != null && a > 0) { amount = a; idx = i; break; }
  }
  if (idx >= 0) toks.splice(idx, 1);
  else {   // '여행경비32만원'처럼 붙여 쓴 금액 (단위가 있을 때만)
    for (var j = toks.length - 1; j >= 0; j--) {
      var gm = toks[j].match(/^(.*?[^\d.,])(\d[\d,.]*(?:만(?:\d+천)?원?|천원?|원))$/);
      var ga = gm ? parseAmountToken(gm[2]) : null;
      if (ga) { amount = ga; toks[j] = gm[1]; break; }
    }
  }
  var content = toks.join(' ')
    .replace(/\s*(먹었어|먹음|마셨어|탔어|샀어|삼|했어|함|썼어|씀|냈어|결제했어|결제함|넣었어|넣음|보냈어|이체했어|입금했어|받았어|들어왔어|들어옴|나갔어)\s*$/, '')
    .trim();
  var ct = content;
  if (isTakeOut(text)) ct = String(ct).replace(/꺼$/, '꺼냄');
  return { date: date, amount: amount, content: ct };
}

// 여러 개를 한 번에: '택배비 3090, 커피 4500' → 두 줄 (모든 조각에 금액이 있을 때만)
function splitEntries(text) {
  var parts = String(text || '').split(/\n|,\s+|\s\+\s/).map(function (x) { return x.trim(); }).filter(Boolean);
  if (parts.length < 2) return [String(text || '').trim()];
  return parts.every(function (x) { return parseEntry(x, '2026-01-01').amount; }) ? parts : [String(text || '').trim()];
}

// 카드 결제 문자 → {date, amount, content, cancel}. 결제 문자가 아니면 null
function parseCardSms(text, todayStr) {
  var t = ' ' + String(text || '').replace(/\[?Web발신\]?/gi, ' ').replace(/\r/g, '') + ' ';
  if (!/승인|결제|사용|취소|출금/.test(t)) return null;
  var cancel = /취소/.test(t);
  t = t.replace(/(누적|잔액|한도|이용가능|잔여)[^\n]*?[\d,]+\s*원?/g, ' ');
  var am = t.match(/(\d[\d,]*)\s*원/);
  if (!am) return null;
  var amount = +am[1].replace(/,/g, '');
  if (!(amount > 0)) return null;
  t = t.replace(am[0], ' \n ');
  var date = todayStr, dm = t.match(/(\d{1,2})[\/.\-월]\s?(\d{1,2})일?/);
  if (dm && +dm[1] >= 1 && +dm[1] <= 12 && +dm[2] >= 1 && +dm[2] <= 31) {
    var y = +todayStr.slice(0, 4);
    date = y + '-' + pad2(+dm[1]) + '-' + pad2(+dm[2]);
    if (date > todayStr) date = (y - 1) + date.slice(4);
    t = t.replace(dm[0], ' ');
  }
  t = t.replace(/\d{1,2}:\d{2}(:\d{2})?/g, ' \n ')
    .replace(/\(?(일시불|체크|신용|\d+\s?개월|할부)\)?/g, ' ')
    .replace(/(삼성|신한|현대|롯데|국민|KB|우리|하나|NH|농협|BC|비씨|씨티|카카오|토스)[가-힣A-Za-z]*\s*\(?\d{3,4}\)?/g, ' \n ')
    .replace(/[가-힣A-Za-z]*(카드|은행|뱅크|페이)\s*(\([^)]*\)|\[[^\]]*\]|\d{3,4})?/g, ' \n ')
    .replace(/[가-힣]\*+[가-힣]?\s*(\(\d+\))?님?/g, ' ')
    .replace(/(결제|승인|사용|출금|이용)?\s*(취소)?\s*(승인|완료|내역|안내|되었습니다|하였습니다)/g, ' ')
    .replace(/(승인|결제|사용|취소|출금|고객)(?=[\s\])]|$)/g, ' ')
    .replace(/[\[\]()<>:*]/g, ' ');
  var lines = t.split('\n').map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(function (x) { return /[가-힣A-Za-z]{2,}/.test(x); });
  return { date: date, amount: amount, content: (lines[lines.length - 1] || '카드 결제').slice(0, 60), cancel: cancel };
}

// ---------- 키워드 분류 ----------
var KEYWORDS = [
  // [구분, 카테고리, 키워드들]
  ['저축·투자', '비상금', ['비상금', '커플통장']],
  ['저축·투자', '청약', ['청약']],
  ['저축·투자', '적금', ['적금']],
  ['저축·투자', '결혼자금', ['결혼자금']],
  ['저축·투자', '연금·노란우산', ['연금', '노란우산', 'irp', 'IRP']],
  ['저축·투자', '투자 입금', ['isa', 'ISA', '증권', '투자금', 'CMA', 'cma', 'MMF', 'mmf']],
  ['수입', '급여', ['월급', '급여', '상여', '보너스']],
  ['수입', '사업 매출', ['정산', '매출', '스마트스토어', '스토어', '플리마켓', '초키니팅 입금']],
  ['수입', '인턴 수입', ['인턴', '위안']],
  ['수입', '이자·배당', ['이자', '배당']],
  ['수입', '기타 수입', ['환불', '환급', '당근 판매', '중고 판매', '캐시백']],
  ['수입', '받은 돈', ['용돈 받', '받은 돈', '받았']],
  ['지출', '사업 경비', ['스마트스토어 광고', '스마트스토어 수수료', '스토어 광고', '스토어 수수료', '택배', '실', '원사', '부자재', '포장', '광고', '수수료', '초키니팅']],
  ['지출', '카페·간식', ['커피', '카페', '라떼', '아메리카노', '스타벅스', '메가', '컴포즈', '빽다방', '디저트', '케이크', '빵', '아이스크림', '간식', '과자', '음료', '코코아', '뚜레쥬르', '파리바게뜨', '요아정', '탕후루']],
  ['지출', '식비', ['회식', '외식', '맥날', '맥도날드', '점심', '저녁', '아침', '야식', '밥', '식당', '배달', '배민', '요기요', '쿠팡이츠', '장보기', '마트', '편의점', '치킨', '피자', '마라탕', '국밥', '해장국', '떡볶이', '김밥', '라면', '고기', '회', '초밥', '버거', '햄버거', '칼국수', '샐러드', '도시락']],
  ['지출', '교통', ['쏘카', '수리비', '정비', '세차', '렌트', '통행료', '하이패스', '택시', '버스', '지하철', '기차', 'ktx', 'KTX', 'SRT', '주유', '기름', '톨게이트', '주차', '교통', '따릉이', '카카오T']],
  ['지출', '주거·관리비', ['관리비', '월세', '전기', '가스', '수도']],
  ['지출', '통신', ['통신', '휴대폰', '핸드폰', '인터넷 요금', '알뜰폰']],
  ['지출', '생활용품', ['생필품', '세제', '휴지', '샴푸', '다이소', '생리대', '치약', '물티슈']],
  ['지출', '의류·미용', ['옷', '신발', '미용실', '헤어', '네일', '화장품', '올리브영', '무신사', '유니클로']],
  ['지출', '문화·여가', ['영화', '공연', '전시', '요가', '헬스', 'pt', 'PT', '노래방', '게임', '취미', '책방', '뱃지']],
  ['지출', '데이트', ['데이트']],
  ['지출', '의료·건강', ['병원', '약국', '약값', '치과', '한의원', '진료', '영양제']],
  ['지출', '경조사·선물', ['선물', '축의금', '조의금', '부조', '생일', '용돈 드']],
  ['지출', '교육·자기계발', ['책', '강의', '인강', '학원', '수강', '교재']],
  ['지출', '구독', ['구독', '넷플릭스', '유튜브 프리미엄', '쿠팡 와우', '멜론', '스포티파이', '티빙', '디즈니']],
  ['지출', '보험', ['보험']],
  ['지출', '결혼 준비', ['웨딩', '예식', '스드메', '청첩장', '예물', '혼수']],
  ['지출', '여행', ['여행', '숙소', '호텔', '항공', '비행기', '에어비앤비', '펜션']],
  ['지출', '세금·공과금', ['세금', '부가세', '종소세', '종합소득세', '건강보험', '건보', '국민연금', '과태료']],
  ['지출', '기타 지출', ['라온', '몽실이', '최뭉치', '강아지', '동물병원', '애견', '펫']]
];

function classifyByKeywords(content) {
  var c = String(content || '');
  var best = null, bestLen = 0;
  for (var i = 0; i < KEYWORDS.length; i++) {
    var words = KEYWORDS[i][2];
    for (var j = 0; j < words.length; j++) {
      var w = words[j];
      if (w.length < 1) continue;
      // 한 글자 키워드('실','회','옷','책','밥')는 단어 전체가 같을 때만
      var hit = w.length === 1 ? (' ' + c + ' ').indexOf(' ' + w + ' ') >= 0 : c.indexOf(w) >= 0;
      if (hit && w.length > bestLen) { best = KEYWORDS[i]; bestLen = w.length; }
    }
  }
  return best ? { kind: best[0], category: best[1] } : null;
}

// 지난 기록에서 비슷한 내용을 찾아 가장 많이 쓴 카테고리.
// 사람 이름은 빼고, 뜻이 있는 단어가 절반 이상 겹칠 때만 같은 종류로 봐요.
function contentTokens(c) {
  return String(c || '').trim().split(/[\s()·,\/]+/).map(function (w) {
    RULES.PEOPLE.forEach(function (p) { w = w.replace(new RegExp(p + '(이랑|이가|이|랑|가|의|은|는|꺼)?', 'g'), ''); });
    return w;
  }).filter(function (w) { return w.length >= 2 && !/^[\d,.]+(원|만|천)?$/.test(w); });
}
function classifyByHistory(content, history) { // history: [{content, kind, category}]
  var c = String(content || '').trim();
  if (!c) return null;
  var toks = contentTokens(c), tally = {};
  for (var i = 0; i < history.length; i++) {
    var h = history[i], hc = String(h.content || '').trim();
    if (!hc) continue;
    var w = 0;
    if (hc === c) w = 3;
    else if (toks.length) {
      var hit = toks.filter(function (t) { return hc.indexOf(t) >= 0; }).length;
      if (hit && hit * 2 >= toks.length) w = 1;
    }
    if (w) { var k = h.kind + '|' + h.category; tally[k] = (tally[k] || 0) + w; }
  }
  var bestK = null, bestN = 0;
  for (var key in tally) if (tally[key] > bestN) { bestK = key; bestN = tally[key]; }
  if (!bestK) return null;
  var p = bestK.split('|');
  return { kind: p[0], category: p[1] };
}

function fmtWon(n) {
  return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
}
