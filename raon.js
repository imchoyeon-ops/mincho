// 강아지 그림: 직접 그린 PNG(assets 폴더)를 겹쳐서 보여줘요.
// Raon.svg({stage, mood, items}) / Raon.icon(id) / Raon.face()
(function (global) {
  var BASE = 'assets/';
  // 강아지 뒤에 깔리는 아이템 (배경·바닥)
  var BEHIND = { house: 1, window: 1, brick: 1, cushion: 1 };
  // 앞에 겹치는 순서: 옷 → 목 → 머리 → 장난감·화분
  var ORDER = ['padding', 'stripe', 'cape', 'tux', 'bandana', 'bowtie', 'medal', 'key', 'ribbon', 'veil', 'beanie', 'crown', 'flower', 'ball', 'bone', 'pot'];
  // 상점 카드용 잘라 보기 영역 (600×600 기준)
  var BOX = {"ball": [430, 457, 114, 114], "bandana": [189, 304, 222, 222], "beanie": [160, -38, 281, 281], "bone": [415, 459, 153, 153], "bowtie": [226, 312, 148, 148], "brick": [20, 28, 560, 560], "cape": [107, 272, 386, 386], "crown": [165, -39, 270, 270], "cushion": [67, 322, 466, 466], "flower": [146, -25, 304, 304], "house": [14, 14, 571, 571], "key": [229, 356, 142, 142], "medal": [236, 367, 127, 127], "padding": [158, 300, 284, 284], "pot": [412, 413, 172, 172], "ribbon": [222, 308, 156, 156], "stripe": [165, 304, 270, 270], "tux": [162, 304, 276, 276], "veil": [74, 42, 452, 452], "window": [37, 21, 526, 526]};
  var STAGE_SCALE = { baby: 0.72, teen: 0.86, adult: 1 };

  function img(name) {
    return '<image href="' + BASE + name + '.png" x="0" y="0" width="600" height="600" preserveAspectRatio="xMidYMid meet"/>';
  }

  function svg(o) {
    o = o || {};
    var mood = { full: 'full', sad: 'sad' }[o.mood] || 'hungry';
    var items = o.items || [];
    var k = STAGE_SCALE[o.stage] || 1;
    var t = 'translate(300 585) scale(' + k + ') translate(-300 -585)';   // 발 쪽을 기준으로 줄여요
    var behind = items.filter(function (id) { return BEHIND[id]; }).map(function (id) { return img('item_' + id); }).join('');
    var front = ORDER.filter(function (id) { return items.indexOf(id) >= 0; }).map(function (id) { return img('item_' + id); }).join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" role="img" aria-label="강아지">' +
      '<g transform="' + t + '">' + behind + img('dog_' + mood) + front + '</g></svg>';
  }

  function face() {
    return '<img src="icons/icon-512.png" alt="" style="width:100%;height:100%;display:block">';
  }

  function icon(id) {
    var b = BOX[id] || [0, 0, 600, 600];
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + b.join(' ') + '">' + img('item_' + id) + '</svg>';
  }

  global.Raon = { svg: svg, face: face, icon: icon };
})(typeof window !== 'undefined' ? window : globalThis);
