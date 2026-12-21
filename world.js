/* 바이브코딩 놀이공원 지도.
   그림 파일 없이 코드로 그린 픽셀 그림: 땅 타일, 놀이기구 다섯, 가판대 40자리, 동물 캐릭터 8종.
   놀이공원 화면(park.js)과 올리기 화면(자리 고르기·가판대 미리보기)이 함께 쓴다.
   좌표: 타일 하나는 16픽셀. 지도는 66×50 타일(1056×800픽셀). */
var ParkWorld = (function () {
  'use strict';

  var T = 16, W = 66, H = 50;
  var INK = '#2b2140';

  /* ───────── 색 ───────── */

  // 가판대·옷 색. 키는 checks.js의 COLORS와 같다.
  var CANDY = {
    blue: { main: '#4d8bff', light: '#b3cdff', dark: '#2f5fcc' },
    mint: { main: '#2fd6a6', light: '#aef2dc', dark: '#1a9e79' },
    orange: { main: '#ff9a3c', light: '#ffd4a8', dark: '#d46f17' },
    pink: { main: '#ff6f9c', light: '#ffc4d7', dark: '#d1477a' },
    yellow: { main: '#ffcf33', light: '#fff0a6', dark: '#d19f0d' },
    purple: { main: '#9a6bff', light: '#d8c6ff', dark: '#6c42d4' }
  };
  var COLOR_KEYS = ['blue', 'mint', 'orange', 'pink', 'yellow', 'purple'];
  var GRASS = ['#93d46c', '#86c95f', '#a5e07f', '#7cbf56'];
  var WOOD = { light: '#e9b47a', mid: '#c98b52', dark: '#9b6a43', pale: '#ffe9c7' };

  // 동물 캐릭터: 이름, 털, 그림자, 밝은 색, 덧색
  var ANIMALS = [
    { name: '곰', fur: '#b88356', dark: '#8f6240', light: '#efd2ad' },
    { name: '토끼', fur: '#f7f3f7', dark: '#d9cfe0', light: '#ffb6c9' },
    { name: '고양이', fur: '#f5a95b', dark: '#cf7f37', light: '#ffe3c2' },
    { name: '강아지', fur: '#f1dcb9', dark: '#c9ab80', light: '#a8714a' },
    { name: '개구리', fur: '#74d46a', dark: '#4fa648', light: '#c9f2a8' },
    { name: '병아리', fur: '#ffd84a', dark: '#e0b52c', light: '#ff9a3c' },
    { name: '펭귄', fur: '#3e4c70', dark: '#2b3654', light: '#ffffff' },
    { name: '여우', fur: '#f28a3c', dark: '#c9682a', light: '#fff3e6' }
  ];

  /* ───────── 그리기 도구(정수 픽셀만 칠한다) ───────── */

  function canvas(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  function rect(g, x, y, w, h, col) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function dot(g, x, y, col) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
  function ellipse(g, cx, cy, rx, ry, col) {
    g.fillStyle = col;
    for (var y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      var dy = (y + 0.5 - cy) / ry;
      if (dy * dy > 1) continue;
      var half = rx * Math.sqrt(1 - dy * dy);
      var x0 = Math.round(cx - half), x1 = Math.round(cx + half);
      if (x1 > x0) g.fillRect(x0, y, x1 - x0, 1);
    }
  }
  function ring(g, cx, cy, rx, ry, t, col) {
    g.fillStyle = col;
    for (var y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (var x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        var ox = (x + 0.5 - cx) / rx, oy = (y + 0.5 - cy) / ry;
        var ix = (x + 0.5 - cx) / Math.max(1, rx - t), iy = (y + 0.5 - cy) / Math.max(1, ry - t);
        if (ox * ox + oy * oy <= 1 && ix * ix + iy * iy > 1) g.fillRect(x, y, 1, 1);
      }
    }
  }
  function line(g, x0, y0, x1, y1, col, w) {
    g.fillStyle = col;
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy;
    w = w || 1;
    for (;;) {
      g.fillRect(x0, y0, w, w);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  function tri(g, ax, ay, bx, by, cx, cy, col) {
    g.fillStyle = col;
    var minY = Math.floor(Math.min(ay, by, cy)), maxY = Math.ceil(Math.max(ay, by, cy));
    var minX = Math.floor(Math.min(ax, bx, cx)), maxX = Math.ceil(Math.max(ax, bx, cx));
    function side(px, py, x0, y0, x1, y1) { return (x1 - x0) * (py - y0) - (y1 - y0) * (px - x0); }
    for (var y = minY; y <= maxY; y++) {
      for (var x = minX; x <= maxX; x++) {
        var px = x + 0.5, py = y + 0.5;
        var d1 = side(px, py, ax, ay, bx, by), d2 = side(px, py, bx, by, cx, cy), d3 = side(px, py, cx, cy, ax, ay);
        if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) g.fillRect(x, y, 1, 1);
      }
    }
  }
  // 그림 둘레에 진한 테두리를 한 칸 두른다(픽셀 그림 느낌).
  function outline(src, col) {
    var w = src.width, h = src.height, out = canvas(w + 2, h + 2), g = out.getContext('2d');
    var data = src.getContext('2d').getImageData(0, 0, w, h).data;
    var on = function (x, y) { return x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 40; };
    g.fillStyle = col || INK;
    for (var y = -1; y <= h; y++) {
      for (var x = -1; x <= w; x++) {
        if (on(x, y)) continue;
        if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) g.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    g.drawImage(src, 1, 1);
    return out;
  }
  function flip(src) {
    var c = canvas(src.width, src.height), g = c.getContext('2d');
    g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0);
    return c;
  }
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ───────── 지도 배치 ───────── */

  var ROW_TOP = [1, 18, 35];
  var SIDES = {
    left: { stalls: [15, 19, 23, 27], path: [13, 30], link: 13, ride: [2, 12], sign: 30 },
    right: { stalls: [36, 40, 44, 48], path: [35, 52], link: 51, ride: [53, 63], sign: 35 }
  };
  var ZONES = [
    { id: 'A', name: '관람차 언덕', icon: 'ferris', side: 'left', row: 0, ride: 'ferris', col: '#ff6f9c' },
    { id: 'B', name: '롤러코스터 레일', icon: 'coaster', side: 'right', row: 0, ride: 'coaster', col: '#4d8bff' },
    { id: 'C', name: '회전목마 정원', icon: 'carousel', side: 'left', row: 1, ride: 'carousel', col: '#ffcf33' },
    { id: 'D', name: '찻잔 놀이터', icon: 'teacup', side: 'right', row: 1, ride: 'teacups', col: '#9a6bff' },
    { id: 'E', name: '꿈의 성', icon: 'castle', side: 'left', row: 2, ride: 'castle', col: '#2fd6a6' }
  ];
  var PLAZA = { x0: 35, x1: 64, y0: 35, y1: 47 };
  var SPAWN = { x: 33 * T, y: 43 * T };

  var tiles = new Uint8Array(W * H);    // 0 풀, 1 길, 2 큰길, 3 광장, 4 꽃, 5 울타리 풀숲
  var solid = new Uint8Array(W * H);
  var TILE = { grass: 0, path: 1, road: 2, plaza: 3, flower: 4, hedge: 5 };
  function setTile(x, y, v) { if (x >= 0 && y >= 0 && x < W && y < H) tiles[y * W + x] = v; }
  function fill(x0, y0, x1, y1, v) { for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) setTile(x, y, v); }
  function block(x0, y0, x1, y1) { for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < W && y < H) solid[y * W + x] = 1; }

  // 큰길: 가운데 남북 길, 동서 길 둘
  fill(31, 1, 34, 48, TILE.road);
  fill(1, 15, 64, 17, TILE.road);
  fill(1, 32, 64, 34, TILE.road);
  fill(PLAZA.x0, PLAZA.y0, PLAZA.x1, PLAZA.y1, TILE.plaza);

  var SPOTS = [], SPOT = {}, SIGNS = [], LAMPS = [], TREES = [], RIDES = [];
  ZONES.forEach(function (z) {
    var s = SIDES[z.side], y0 = ROW_TOP[z.row];
    z.y0 = y0;
    z.area = { x0: s.ride[0], y0: y0, x1: s.ride[1], y1: y0 + (z.row === 2 ? 11 : 12) };
    for (var r = 0; r < 2; r++) {
      fill(s.path[0], y0 + 4 + r * 6, s.path[1], y0 + 5 + r * 6, TILE.path);
      for (var c = 0; c < 4; c++) {
        var tx = s.stalls[c], ty = y0 + 1 + r * 6;
        var id = z.id + (r * 4 + c + 1);
        var spot = { id: id, zone: z.id, n: r * 4 + c + 1, tx: tx, ty: ty, x: tx * T, y: ty * T,
          fx: (tx + 1.5) * T, fy: (ty + 3.6) * T, cx: (tx + 1.5) * T };
        SPOTS.push(spot); SPOT[id] = spot;
        block(tx, ty, tx + 2, ty + 2);
      }
    }
    // 바깥쪽 이음길과 꽃밭
    fill(s.link, y0 + 4, s.link + 1, y0 + (z.row === 2 ? 11 : 13), TILE.path);
    for (var fx = s.stalls[0]; fx <= s.stalls[3] + 2; fx++) if ((fx + y0) % 3) setTile(fx, y0 + 6, TILE.flower);
    // 구역 표지판·가로등(큰길 옆 풀숲 칸)
    SIGNS.push({ zone: z, tx: s.sign, ty: y0 + 7, fx: (z.side === 'left' ? 31.45 : 34.55) * T, fy: (y0 + 7.75) * T });
    block(s.sign, y0 + 7, s.sign, y0 + 7);
    LAMPS.push({ tx: s.sign, ty: y0 + 2 }, { tx: s.sign, ty: y0 + 9 });
    block(s.sign, y0 + 2, s.sign, y0 + 2); block(s.sign, y0 + 9, s.sign, y0 + 9);
    // 놀이기구 자리
    block(z.area.x0, z.area.y0, z.area.x1, z.area.y1);
    RIDES.push(z);
    // 블록 아래 작은 숲
    if (z.row < 2) {
      var trees = z.side === 'left' ? [17, 21, 25] : [38, 42, 46];
      trees.forEach(function (tx) { TREES.push({ tx: tx, ty: y0 + 13 }); block(tx, y0 + 13, tx + 1, y0 + 13); });
    }
  });

  // 둘레: 울타리 풀숲, 아래쪽 나무 줄, 정문
  for (var bx = 0; bx < W; bx++) { setTile(bx, 0, TILE.hedge); setTile(bx, H - 1, TILE.hedge); block(bx, 0, bx, 0); block(bx, H - 1, bx, H - 1); }
  for (var by = 0; by < H; by++) { setTile(0, by, TILE.hedge); setTile(W - 1, by, TILE.hedge); block(0, by, 0, by); block(W - 1, by, W - 1, by); }
  for (var tx2 = 2; tx2 <= 62; tx2 += 3) {
    if (tx2 >= 28 && tx2 <= 36) continue;
    TREES.push({ tx: tx2, ty: 48 });
  }
  block(1, 48, 30, 48); block(35, 48, 64, 48);
  var GATE = { x0: 30, x1: 35, y: 46 };
  block(30, 46, 30, 48); block(35, 46, 35, 48);

  // 정문 광장: 분수, 접수처, 안내판, 풍선 수레, 의자
  var FOUNTAIN = { cx: 49.5 * T, cy: 41 * T, tx0: 46, ty0: 39, tx1: 52, ty1: 43 };
  block(46, 39, 52, 43);
  var BOOTH = { tx: 37, ty: 36, x: 37 * T, y: 36 * T, fx: 38.5 * T, fy: 39.6 * T };
  block(37, 36, 39, 38);
  var BOARD = { tx: 42, ty: 36, fx: 43 * T, fy: 38.6 * T };
  block(42, 36, 43, 37);
  var CART = { tx: 40, ty: 41 };
  block(40, 41, 41, 42);
  // 공연 무대(광장 오른쪽 끝). 무대 위에서 NPC 아이돌이 공연하고, 앞에서 팬들이 응원한다.
  var STAGE = { tx0: 57, ty0: 38, tx1: 64, ty1: 40 };
  STAGE.x = STAGE.tx0 * T; STAGE.y = STAGE.ty0 * T; STAGE.w = (STAGE.tx1 - STAGE.tx0 + 1) * T;
  STAGE.cx = STAGE.x + STAGE.w / 2; STAGE.front = (STAGE.ty1 + 1) * T;
  block(STAGE.tx0, STAGE.ty0, STAGE.tx1, STAGE.ty1);
  var BENCHES = [{ tx: 39, ty: 45 }, { tx: 58, ty: 45 }, { tx: 45, ty: 36 }, { tx: 55, ty: 36 }];
  BENCHES.forEach(function (b) { block(b.tx, b.ty, b.tx + 1, b.ty); });
  [[45, 39], [54, 39], [45, 43], [54, 43]].forEach(function (p) { LAMPS.push({ tx: p[0], ty: p[1] }); block(p[0], p[1], p[0], p[1]); });
  [[36, 46], [37, 46], [62, 46], [63, 46]].forEach(function (p) { setTile(p[0], p[1], TILE.flower); });

  function blocked(tx, ty) { return tx < 0 || ty < 0 || tx >= W || ty >= H || solid[ty * W + tx] === 1; }
  function tileAt(tx, ty) { return tx < 0 || ty < 0 || tx >= W || ty >= H ? TILE.hedge : tiles[ty * W + tx]; }

  /* ───────── 땅 타일 ───────── */

  var tileCache = null;
  function tileArt() {
    if (tileCache) return tileCache;
    var make = function (fn, n) {
      var list = [];
      for (var i = 0; i < n; i++) { var c = canvas(T, T); fn(c.getContext('2d'), rng(i * 977 + 13)); list.push(c); }
      return list;
    };
    tileCache = {};
    tileCache[TILE.grass] = make(function (g, r) {
      rect(g, 0, 0, T, T, GRASS[0]);
      for (var i = 0; i < 7; i++) {
        var x = Math.floor(r() * 15), y = Math.floor(r() * 14);
        dot(g, x, y, GRASS[3]); dot(g, x + 1, y + 1, GRASS[1]);
      }
      for (var k = 0; k < 3; k++) dot(g, Math.floor(r() * 16), Math.floor(r() * 16), GRASS[2]);
    }, 4);
    tileCache[TILE.flower] = make(function (g, r) {
      rect(g, 0, 0, T, T, GRASS[0]);
      var cols = ['#ff8fb4', '#ffffff', '#ffe066', '#c9a6ff'];
      for (var i = 0; i < 4; i++) {
        var x = 2 + Math.floor(r() * 11), y = 2 + Math.floor(r() * 11), c = cols[Math.floor(r() * cols.length)];
        dot(g, x, y - 1, c); dot(g, x - 1, y, c); dot(g, x + 1, y, c); dot(g, x, y + 1, c); dot(g, x, y, '#ffcf33');
        dot(g, x, y + 2, GRASS[3]);
      }
    }, 4);
    tileCache[TILE.path] = make(function (g, r) {
      rect(g, 0, 0, T, T, '#f7e8cb');
      for (var i = 0; i < 6; i++) dot(g, Math.floor(r() * 16), Math.floor(r() * 16), '#ead5ad');
      if (r() < 0.4) { var x = Math.floor(r() * 13), y = Math.floor(r() * 13); rect(g, x, y, 2, 1, '#e4cb9d'); }
    }, 4);
    tileCache[TILE.road] = make(function (g, r) {
      rect(g, 0, 0, T, T, '#f1d7b0');
      for (var row = 0; row < 4; row++) {
        var off = row % 2 ? 4 : 0;
        rect(g, 0, row * 4 + 3, T, 1, '#dcb98a');
        for (var x = off; x < T; x += 8) rect(g, x, row * 4, 1, 3, '#dcb98a');
        if (r() < 0.5) rect(g, (off + 2 + Math.floor(r() * 4)) % 14, row * 4 + 1, 2, 1, '#f8e4c4');
      }
    }, 4);
    tileCache[TILE.plaza] = make(function (g) {
      for (var y = 0; y < 2; y++) for (var x = 0; x < 2; x++) rect(g, x * 8, y * 8, 8, 8, (x + y) % 2 ? '#ffe0ea' : '#fff4e6');
      rect(g, 0, 0, T, 1, '#f3d2dc'); rect(g, 0, 0, 1, T, '#f3d2dc');
    }, 1);
    tileCache[TILE.hedge] = make(function (g, r) {
      rect(g, 0, 0, T, T, '#3f9a4f');
      for (var i = 0; i < 5; i++) ellipse(g, 2 + r() * 12, 2 + r() * 12, 3, 3, i % 2 ? '#4fb35a' : '#5cc466');
      for (var k = 0; k < 4; k++) dot(g, Math.floor(r() * 16), Math.floor(r() * 16), '#86de7a');
    }, 3);
    return tileCache;
  }

  var groundCache = null;
  function ground() {
    if (groundCache) return groundCache;
    var art = tileArt(), c = canvas(W * T, H * T), g = c.getContext('2d');
    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var t = tiles[y * W + x], list = art[t];
        g.drawImage(list[(x * 7 + y * 13) % list.length], x * T, y * T);
      }
    }
    // 풀과 길 사이 테두리
    var soft = function (t) { return t === TILE.grass || t === TILE.flower; };
    for (var y2 = 0; y2 < H; y2++) {
      for (var x2 = 0; x2 < W; x2++) {
        var me = tileAt(x2, y2);
        if (soft(me)) continue;
        if (me === TILE.hedge) continue;
        var px = x2 * T, py = y2 * T;
        var edge = me === TILE.plaza ? '#f0c3d1' : '#e2c493';
        if (soft(tileAt(x2, y2 - 1))) { rect(g, px, py, T, 2, edge); rect(g, px, py - 1, T, 1, '#6fb34e'); }
        if (soft(tileAt(x2, y2 + 1))) rect(g, px, py + T - 1, T, 1, edge);
        if (soft(tileAt(x2 - 1, y2))) rect(g, px, py, 1, T, edge);
        if (soft(tileAt(x2 + 1, y2))) rect(g, px + T - 1, py, 1, T, edge);
      }
    }
    // 가판대 자리 그림자, 놀이기구 바닥
    SPOTS.forEach(function (s) { ellipse(g, s.x + 24, s.y + 46, 24, 4, 'rgba(43,33,64,0.18)'); });
    RIDES.forEach(function (z) {
      var a = z.area;
      rect(g, a.x0 * T, a.y0 * T, (a.x1 - a.x0 + 1) * T, (a.y1 - a.y0 + 1) * T, 'rgba(255,255,255,0.10)');
      fence(g, z);
    });
    // 광장 무늬
    ring(g, FOUNTAIN.cx, FOUNTAIN.cy + 6, 74, 44, 3, '#ffc2d6');
    rect(g, 33 * T - 8, 46 * T, 16, 2 * T, '#f6cfa0');
    groundCache = c;
    return c;
  }

  // 놀이기구 둘레의 낮은 흰 울타리(길 쪽만)
  function fence(g, z) {
    var a = z.area, x0 = a.x0 * T, x1 = (a.x1 + 1) * T, yb = (a.y1 + 1) * T - 6;
    var inner = z.side === 'left' ? x1 - 3 : x0 + 1;
    for (var x = x0 + 2; x < x1 - 2; x += 6) { rect(g, x, yb - 7, 2, 9, '#ffffff'); dot(g, x, yb - 8, '#ffffff'); }
    rect(g, x0 + 1, yb - 4, x1 - x0 - 2, 2, '#ffffff'); rect(g, x0 + 1, yb - 2, x1 - x0 - 2, 1, '#d9cfe0');
    if (z.row === 2) return;
    for (var y = a.y0 * T + 4; y < yb; y += 6) { rect(g, inner - 1, y, 3, 4, '#ffffff'); }
    rect(g, inner, a.y0 * T + 2, 1, yb - a.y0 * T, '#d9cfe0');
  }

  /* ───────── 동물 캐릭터 (16×22 그림 → 테두리 18×24) ───────── */

  var avatarCache = {};
  function animalCanvas(kind, colKey, dir, frame) {
    var a = ANIMALS[kind] || ANIMALS[0], cc = CANDY[colKey] || CANDY.blue;
    var c = canvas(16, 22), g = c.getContext('2d');
    var side = dir === 1 || dir === 2, back = dir === 3;
    var bob = frame === 0 ? 0 : -1;
    var hx = side ? 7.5 : 8, hy = 9.5 + bob;
    // 발
    var footY = 19;
    if (side) {
      rect(g, 4, footY - (frame === 1 ? 1 : 0), 3, 2, a.dark);
      rect(g, 9, footY - (frame === 2 ? 1 : 0), 3, 2, a.dark);
    } else {
      rect(g, 5, footY - (frame === 1 ? 1 : 0), 2, 2, a.dark);
      rect(g, 9, footY - (frame === 2 ? 1 : 0), 2, 2, a.dark);
    }
    // 몸(옷)
    rect(g, 4, 14 + bob, 8, 5, cc.main);
    rect(g, 4, 14 + bob, 8, 1, cc.light);
    rect(g, 11, 15 + bob, 1, 4, cc.dark);
    if (kind === 6 && !back) rect(g, 6, 15 + bob, 4, 3, '#ffffff');
    if (side) rect(g, 7, 15 + bob, 2, 3, a.fur);
    else { rect(g, 3, 15 + bob, 1, 3, a.fur); rect(g, 12, 15 + bob, 1, 3, a.fur); }
    if (kind === 7 && !side) { rect(g, back ? 6 : 12, 16 + bob, 3, 2, a.fur); }
    // 귀·머리 장식(머리 뒤)
    earsBehind(g, kind, a, dir, hx, hy);
    ellipse(g, hx, hy, 6.2, 5.2, a.fur);
    rect(g, hx - 5, hy + 3, 10, 1, a.dark);
    earsFront(g, kind, a, dir, hx, hy);
    if (!back) face(g, kind, a, dir, hx, hy);
    return c;
  }

  function earsBehind(g, kind, a, dir, hx, hy) {
    var side = dir === 1 || dir === 2;
    if (kind === 0) { // 곰
      if (side) { ellipse(g, hx + 2, hy - 4.5, 2.2, 2.2, a.fur); dot(g, hx + 2, hy - 5, a.light); }
      else { ellipse(g, hx - 4.5, hy - 4, 2.3, 2.3, a.fur); ellipse(g, hx + 4.5, hy - 4, 2.3, 2.3, a.fur); dot(g, hx - 5, hy - 5, a.light); dot(g, hx + 4, hy - 5, a.light); }
    } else if (kind === 1) { // 토끼
      if (side) { rect(g, hx + 1, hy - 9.5, 3, 6, a.fur); rect(g, hx + 2, hy - 8.5, 1, 4, a.light); rect(g, hx - 1, hy - 8.5, 2, 5, a.dark); }
      else {
        rect(g, hx - 4, hy - 9.5, 3, 6, a.fur); rect(g, hx + 1, hy - 9.5, 3, 6, a.fur);
        if (dir === 0) { rect(g, hx - 3, hy - 8.5, 1, 4, a.light); rect(g, hx + 2, hy - 8.5, 1, 4, a.light); }
      }
    } else if (kind === 2) { // 고양이
      if (side) tri(g, hx - 1, hy - 3, hx + 1.5, hy - 8.5, hx + 4, hy - 3, a.fur);
      else { tri(g, hx - 6.5, hy - 1.5, hx - 5, hy - 7.5, hx - 1.5, hy - 4.5, a.fur); tri(g, hx + 6.5, hy - 1.5, hx + 5, hy - 7.5, hx + 1.5, hy - 4.5, a.fur); }
    } else if (kind === 4) { // 개구리 눈
      if (side) { ellipse(g, hx - 1.5, hy - 4.2, 2.6, 2.6, a.fur); }
      else { ellipse(g, hx - 3.5, hy - 4.2, 2.6, 2.6, a.fur); ellipse(g, hx + 3.5, hy - 4.2, 2.6, 2.6, a.fur); }
    } else if (kind === 5) { // 병아리 깃
      dot(g, hx, hy - 6, a.fur); dot(g, hx - 1, hy - 7, a.fur); dot(g, hx + 1, hy - 7, a.dark);
    } else if (kind === 7) { // 여우
      if (side) { tri(g, hx - 1, hy - 3, hx + 2, hy - 10, hx + 5, hy - 3, a.fur); rect(g, hx + 1, hy - 9, 2, 2, INK); }
      else {
        tri(g, hx - 7, hy - 1, hx - 5, hy - 10, hx - 1, hy - 4, a.fur); tri(g, hx + 7, hy - 1, hx + 5, hy - 10, hx + 1, hy - 4, a.fur);
        rect(g, hx - 6, hy - 9, 2, 2, INK); rect(g, hx + 4, hy - 9, 2, 2, INK);
      }
    }
  }

  function earsFront(g, kind, a, dir, hx, hy) {
    var side = dir === 1 || dir === 2;
    if (kind === 3) { // 강아지 처진 귀
      if (side) ellipse(g, hx + 2.5, hy - 0.5, 1.8, 3.6, a.light);
      else { ellipse(g, hx - 5.8, hy - 0.5, 1.8, 3.8, a.light); ellipse(g, hx + 5.8, hy - 0.5, 1.8, 3.8, a.light); }
    } else if (kind === 6 && dir !== 3) { // 펭귄 얼굴 무늬
      if (side) ellipse(g, hx - 1.5, hy + 0.8, 3.6, 3.4, a.light);
      else ellipse(g, hx, hy + 1, 4.6, 3.6, a.light);
    } else if (kind === 7 && dir !== 3) { // 여우 흰 볼
      if (side) ellipse(g, hx - 2.5, hy + 2, 3.4, 2.2, a.light);
      else ellipse(g, hx, hy + 2.2, 4.6, 2.4, a.light);
    } else if (kind === 2 && dir !== 3) { // 고양이 줄무늬
      rect(g, hx - 1, hy - 5, 1, 2, a.dark); rect(g, hx + 1, hy - 5, 1, 2, a.dark); if (!side) { rect(g, hx - 4, hy - 3, 1, 1, a.dark); rect(g, hx + 3, hy - 3, 1, 1, a.dark); }
    } else if (kind === 4 && dir !== 3) {
      if (side) { ellipse(g, hx - 1.5, hy - 4.2, 1.5, 1.5, '#ffffff'); rect(g, hx - 3, hy - 5, 2, 2, INK); }
      else { ellipse(g, hx - 3.5, hy - 4.2, 1.6, 1.6, '#ffffff'); ellipse(g, hx + 3.5, hy - 4.2, 1.6, 1.6, '#ffffff'); rect(g, hx - 4, hy - 5, 2, 2, INK); rect(g, hx + 3, hy - 5, 2, 2, INK); }
    }
  }

  function face(g, kind, a, dir, hx, hy) {
    var side = dir === 1 || dir === 2;
    var ex = side ? [hx - 4] : [hx - 3, hx + 2];
    if (kind !== 4) ex.forEach(function (x) { rect(g, x, hy - 0.5, 1, 2, INK); dot(g, x, hy - 0.5, '#6b5a8a'); });
    if (kind !== 6) {
      if (side) dot(g, hx - 4, hy + 2, '#ff9bb5');
      else { dot(g, hx - 5, hy + 2, '#ff9bb5'); dot(g, hx + 4, hy + 2, '#ff9bb5'); }
    }
    var nx = side ? hx - 6 : hx - 1;
    if (kind === 0) { // 곰 주둥이
      if (side) { ellipse(g, hx - 5, hy + 2, 2.4, 1.6, a.light); rect(g, hx - 7, hy + 1, 2, 1, INK); }
      else { ellipse(g, hx, hy + 2.4, 2.6, 1.7, a.light); rect(g, hx - 1, hy + 1, 2, 1, INK); }
    } else if (kind === 1 || kind === 2) {
      rect(g, side ? nx : hx - 1, hy + 1.5, side ? 1 : 2, 1, '#ff7fa3');
    } else if (kind === 3 || kind === 7) {
      rect(g, side ? hx - 7 : hx - 1, hy + 1, 2, 1, INK);
      if (kind === 3 && !side) dot(g, hx, hy + 3, '#ff7fa3');
    } else if (kind === 4) {
      if (side) rect(g, hx - 6, hy + 2.5, 3, 1, INK); else rect(g, hx - 3, hy + 2.5, 6, 1, INK);
    } else if (kind === 5 || kind === 6) {
      var bc = kind === 5 ? a.light : '#ffa23c';
      if (side) rect(g, hx - 8, hy + 1, 2, 2, bc); else { rect(g, hx - 1, hy + 1, 2, 2, bc); dot(g, hx - 1, hy + 2, '#e07b1a'); }
    }
  }

  // 방향(0 아래, 1 왼쪽, 2 오른쪽, 3 위) × 걸음(0 서기, 1·2 걷기)
  function avatar(kind, colKey, dir, frame) {
    kind = Number(kind) || 0;
    if (!CANDY[colKey]) colKey = 'blue';
    var key = kind + ':' + colKey + ':' + dir + ':' + frame;
    if (avatarCache[key]) return avatarCache[key];
    var art;
    if (dir === 2) art = flip(avatar(kind, colKey, 1, frame));
    else art = outline(animalCanvas(kind, colKey, dir, frame));
    avatarCache[key] = art;
    return art;
  }
  // x, y는 발 가운데(바닥) 위치
  function drawAvatar(g, x, y, kind, colKey, dir, frame) {
    g.drawImage(avatar(kind, colKey, dir || 0, frame || 0), Math.round(x) - 9, Math.round(y) - 23);
  }

  /* ───────── 가판대 (3×3 타일) ───────── */

  var stallCache = {};
  // 뒤판(기둥·벽)과 앞판(차양·계산대). 둘 사이에 주인 캐릭터를 그린다.
  function stallArt(colKey, mode) {
    var key = colKey + ':' + mode;
    if (stallCache[key]) return stallCache[key];
    var empty = mode === 'empty', booth = mode === 'booth';
    var cc = CANDY[colKey] || CANDY.blue;
    var back = canvas(48, 48), b = back.getContext('2d');
    rect(b, 5, 15, 38, 17, empty ? '#efe6d6' : WOOD.pale);
    for (var px = 8; px < 42; px += 6) rect(b, px, 15, 1, 17, empty ? '#e2d6c2' : '#f3d6a6');
    rect(b, 3, 10, 3, 34, WOOD.dark); rect(b, 3, 10, 1, 34, '#c08a5a');
    rect(b, 42, 10, 3, 34, WOOD.dark); rect(b, 42, 10, 1, 34, '#c08a5a');

    var front = canvas(48, 48), f = front.getContext('2d');
    // 차양: 줄무늬 + 물결 끝
    var stripes = booth ? ['#ff6f9c', '#ffcf33', '#2fd6a6', '#4d8bff', '#9a6bff', '#ff9a3c', '#ff6f9c', '#ffcf33']
      : empty ? ['#cfc8bd', '#f2eee8'] : [cc.main, '#ffffff'];
    for (var i = 0; i < 8; i++) {
      var sc = stripes[i % stripes.length], x = 1 + i * 6;
      rect(f, x, 5, 6, 11, sc);
      rect(f, x, 16, 6, 1, sc); rect(f, x + 1, 17, 4, 1, sc); rect(f, x + 2, 18, 2, 1, sc);
      rect(f, x, 5, 6, 1, 'rgba(255,255,255,0.45)');
    }
    rect(f, 0, 3, 48, 3, empty ? '#a9a196' : booth ? '#6c42d4' : cc.dark);
    rect(f, 0, 3, 48, 1, empty ? '#c7bfb3' : booth ? '#9a6bff' : cc.main);
    if (!empty) { ellipse(f, 24, 2, 2.5, 2.5, '#ffcf33'); dot(f, 23, 1, '#fff6c2'); }
    // 계산대
    rect(f, 2, 29, 44, 4, WOOD.light); rect(f, 2, 29, 44, 1, '#f6d2a6');
    rect(f, 3, 33, 42, 13, empty ? '#d8b48a' : WOOD.mid);
    for (var k = 6; k < 44; k += 7) rect(f, k, 34, 1, 12, empty ? '#c49f75' : '#b47944');
    if (!empty) rect(f, 3, 33, 42, 3, booth ? '#ff6f9c' : cc.main);
    rect(f, 13, 36, 22, 9, '#fff6e4'); rect(f, 13, 36, 22, 1, '#e9d3b0');
    if (!empty) {
      // 계산대 위 작은 물건
      rect(f, 7, 25, 4, 4, cc.light); rect(f, 7, 24, 4, 1, cc.dark);
      rect(f, 37, 26, 5, 3, '#ffffff'); rect(f, 38, 24, 3, 2, booth ? '#ffcf33' : cc.main);
    }
    stallCache[key] = { back: outline(back), front: outline(front) };
    return stallCache[key];
  }

  /* ───────── 나무·가로등·표지판·의자 ───────── */

  var propCache = {};
  function prop(name) {
    if (propCache[name]) return propCache[name];
    var c, g;
    if (name === 'tree') {
      c = canvas(30, 38); g = c.getContext('2d');
      ellipse(g, 15, 35, 10, 3, 'rgba(43,33,64,0.25)');
      rect(g, 13, 24, 5, 11, '#8a5a3c'); rect(g, 13, 24, 1, 11, '#a8744d');
      ellipse(g, 15, 15, 13, 12, '#3e9a4b');
      ellipse(g, 13, 13, 11, 10, '#4fb35a');
      ellipse(g, 11, 10, 6, 5, '#74cc6a');
      dot(g, 9, 8, '#a5e898'); dot(g, 20, 16, '#74cc6a'); dot(g, 7, 18, '#74cc6a');
      dot(g, 19, 9, '#ff8fb4'); dot(g, 8, 15, '#ff8fb4'); dot(g, 22, 19, '#ffffff');
    } else if (name === 'lamp') {
      c = canvas(10, 34); g = c.getContext('2d');
      rect(g, 4, 8, 2, 24, '#5a4b8a'); rect(g, 2, 30, 6, 3, '#5a4b8a');
      ellipse(g, 5, 5, 4, 4, '#fff6b0'); dot(g, 4, 3, '#ffffff'); rect(g, 2, 8, 6, 1, '#5a4b8a');
    } else if (name === 'sign') {
      c = canvas(14, 26); g = c.getContext('2d');
      rect(g, 6, 8, 2, 17, WOOD.dark);
      rect(g, 0, 1, 14, 10, WOOD.light); rect(g, 0, 1, 14, 1, '#f6d2a6'); rect(g, 1, 10, 12, 1, WOOD.mid);
      rect(g, 3, 4, 8, 1, WOOD.dark); rect(g, 3, 6, 6, 1, WOOD.dark);
    } else if (name === 'bench') {
      c = canvas(30, 16); g = c.getContext('2d');
      rect(g, 1, 2, 28, 4, '#e98a5b'); rect(g, 1, 2, 28, 1, '#ffb38a');
      rect(g, 1, 8, 28, 3, '#e98a5b'); rect(g, 3, 11, 2, 4, '#5a4b8a'); rect(g, 25, 11, 2, 4, '#5a4b8a');
    } else if (name === 'board') {
      c = canvas(32, 30); g = c.getContext('2d');
      rect(g, 3, 14, 3, 15, WOOD.dark); rect(g, 26, 14, 3, 15, WOOD.dark);
      rect(g, 0, 0, 32, 20, WOOD.mid); rect(g, 2, 2, 28, 16, '#f6dcb0');
      rect(g, 4, 4, 9, 7, '#ffffff'); rect(g, 15, 3, 11, 8, '#ffe0ea'); rect(g, 6, 12, 12, 5, '#fff0a6'); rect(g, 20, 12, 7, 5, '#aef2dc');
      dot(g, 8, 4, '#ff5c8a'); dot(g, 20, 3, '#4d8bff'); dot(g, 11, 12, '#2fd6a6');
      rect(g, 5, 6, 6, 1, '#b9a9d8'); rect(g, 5, 8, 5, 1, '#b9a9d8'); rect(g, 17, 6, 7, 1, '#d1477a');
    } else if (name === 'cart') {
      c = canvas(34, 30); g = c.getContext('2d');
      rect(g, 4, 18, 26, 8, '#ff6f9c'); rect(g, 4, 18, 26, 2, '#ffc4d7');
      ellipse(g, 9, 27, 3, 3, INK); ellipse(g, 25, 27, 3, 3, INK);
      rect(g, 16, 6, 1, 12, '#ffffff');
    }
    propCache[name] = outline(c);
    return propCache[name];
  }

  /* ───────── 놀이기구 (움직이는 부분은 그때그때 그린다) ───────── */

  var rideCache = {};
  function areaBox(z) { var a = z.area; return { x: a.x0 * T, y: a.y0 * T, w: (a.x1 - a.x0 + 1) * T, h: (a.y1 - a.y0 + 1) * T }; }

  // 관람차
  function ferrisStatic(z) {
    var b = areaBox(z), c = canvas(b.w, b.h), g = c.getContext('2d');
    var cx = b.w / 2, cy = 88, R = 70;
    // 받침대
    ellipse(g, cx, b.h - 22, 60, 9, '#d9cfe0'); ellipse(g, cx, b.h - 24, 56, 8, '#f2eef7');
    line(g, cx - 2, cy, cx - 42, b.h - 26, '#7b6aa8', 3); line(g, cx + 2, cy, cx + 42, b.h - 26, '#7b6aa8', 3);
    line(g, cx - 1, cy, cx - 41, b.h - 26, '#a99bd1', 1); line(g, cx + 3, cy, cx + 43, b.h - 26, '#a99bd1', 1);
    line(g, cx - 26, cy + 60, cx + 26, cy + 60, '#7b6aa8', 2);
    // 바퀴
    ring(g, cx, cy, R + 2, R + 2, 4, '#ff6f9c');
    ring(g, cx, cy, R - 1, R - 1, 1, '#ffd0de');
    ring(g, cx, cy, R - 12, R - 12, 1, '#ffc4d7');
    // 매표소
    rect(g, cx + 46, b.h - 44, 22, 18, '#ffe0ea'); rect(g, cx + 44, b.h - 48, 26, 5, '#ff6f9c');
    rect(g, cx + 50, b.h - 40, 8, 6, '#7fd3f7');
    return outline(c);
  }
  function ferrisDraw(g, ox, oy, t, z) {
    var b = areaBox(z), art = rideCache.ferris || (rideCache.ferris = ferrisStatic(z));
    var x0 = b.x - ox - 1, y0 = b.y - oy - 1, cx = x0 + 1 + b.w / 2, cy = y0 + 1 + 88, R = 70;
    var ang = t * 0.1;
    g.drawImage(art, x0, y0);
    for (var k = 0; k < 8; k++) {
      var a = ang + k * Math.PI / 4;
      line(g, cx, cy, cx + Math.cos(a) * (R - 2), cy + Math.sin(a) * (R - 2), k % 2 ? '#ffffff' : '#ffd0de');
    }
    ellipse(g, cx, cy, 6, 6, '#ffcf33'); ellipse(g, cx, cy, 3, 3, '#fff6c2');
    // 반짝이 전구
    for (var i = 0; i < 16; i++) {
      var la = ang + i * Math.PI / 8;
      dot(g, cx + Math.cos(la) * (R + 1), cy + Math.sin(la) * (R + 1), (i + Math.floor(t * 3)) % 2 ? '#fff36b' : '#ffffff');
    }
    var cols = ['#4d8bff', '#ffcf33', '#2fd6a6', '#9a6bff', '#ff9a3c', '#ff6f9c', '#4d8bff', '#2fd6a6'];
    for (var j = 0; j < 8; j++) {
      var ga = ang + j * Math.PI / 4 + Math.PI / 8;
      var gx = Math.round(cx + Math.cos(ga) * R), gy = Math.round(cy + Math.sin(ga) * R);
      rect(g, gx - 1, gy, 2, 3, INK);
      rect(g, gx - 7, gy + 3, 14, 3, INK); rect(g, gx - 6, gy + 3, 12, 2, cols[j]);
      rect(g, gx - 6, gy + 6, 12, 8, INK); rect(g, gx - 5, gy + 6, 10, 7, cols[j]);
      rect(g, gx - 4, gy + 7, 8, 3, '#e8f7ff');
    }
  }

  // 롤러코스터
  function coasterPoint(cx, cy, s) {
    var gx = cx + 74 * Math.cos(s), gy = cy + 40 * Math.sin(s) + 34;
    var h = 30 + 20 * Math.sin(2 * s + 0.6) + 8 * Math.sin(s);
    return { x: gx, y: gy - h, gx: gx, gy: gy };
  }
  function coasterStatic(z) {
    var b = areaBox(z), c = canvas(b.w, b.h), g = c.getContext('2d');
    var cx = b.w / 2, cy = 90, n = 260;
    ellipse(g, cx, cy + 36, 80, 46, 'rgba(255,255,255,0.25)');
    var pts = [];
    for (var i = 0; i < n; i++) pts.push(coasterPoint(cx, cy, i / n * Math.PI * 2));
    function seg(from, to) {
      for (var i = from; i < to; i++) {
        var p = pts[i % n], q = pts[(i + 1) % n];
        line(g, p.x, p.y, q.x, q.y, '#d1477a', 3);
        line(g, p.x, p.y - 1, q.x, q.y - 1, '#ff6f9c', 1);
        if (i % 6 === 0) rect(g, p.x - 2, p.y + 2, 4, 1, '#8f3a5f');
      }
    }
    function supports(from, to) {
      for (var i = from; i < to; i += 13) { var p = pts[i % n]; line(g, p.x, p.y + 3, p.gx, p.gy, '#9aa3c5', 2); rect(g, p.gx - 2, p.gy, 5, 2, '#7a83a5'); }
    }
    supports(n / 2, n); seg(n / 2, n);   // 뒤쪽 반
    supports(0, n / 2); seg(0, n / 2);   // 앞쪽 반
    // 정거장
    rect(g, cx - 24, b.h - 30, 48, 14, '#ffe0ea'); rect(g, cx - 28, b.h - 36, 56, 6, '#4d8bff'); rect(g, cx - 28, b.h - 36, 56, 2, '#b3cdff');
    return outline(c);
  }
  function coasterDraw(g, ox, oy, t, z) {
    var b = areaBox(z), art = rideCache.coaster || (rideCache.coaster = coasterStatic(z));
    var x0 = b.x - ox - 1, y0 = b.y - oy - 1;
    g.drawImage(art, x0, y0);
    var cx = x0 + 1 + b.w / 2, cy = y0 + 1 + 90;
    var s = t * 0.9 + 0.35 * Math.sin(t * 1.8);
    var cols = ['#ffcf33', '#2fd6a6', '#9a6bff'];
    for (var k = 2; k >= 0; k--) {
      var p = coasterPoint(cx, cy, s - k * 0.16);
      rect(g, p.x - 5, p.y - 6, 10, 6, INK); rect(g, p.x - 4, p.y - 6, 8, 5, cols[k]);
      dot(g, p.x - 2, p.y - 8, '#ffd6b0'); dot(g, p.x + 1, p.y - 8, '#8a5a3c');
      rect(g, p.x - 2, p.y - 9, 1, 1, INK); rect(g, p.x + 1, p.y - 9, 1, 1, INK);
    }
  }

  // 회전목마
  function carouselParts(z) {
    if (rideCache.carousel) return rideCache.carousel;
    var b = areaBox(z), cx = b.w / 2, baseY = b.h - 40, roofY = baseY - 78;
    var floor = canvas(b.w, b.h), f = floor.getContext('2d');
    ellipse(f, cx, baseY + 6, 80, 26, '#c98b52');
    ellipse(f, cx, baseY + 4, 80, 26, '#ffcf33');
    ellipse(f, cx, baseY, 78, 25, '#ffd6e4');
    ring(f, cx, baseY, 60, 19, 1, '#ffc4d7');
    rect(f, cx - 7, roofY + 10, 14, baseY - roofY - 6, '#ffcf33'); rect(f, cx - 3, roofY + 10, 4, baseY - roofY - 6, '#fff0a6');
    for (var y = roofY + 16; y < baseY - 4; y += 8) rect(f, cx - 7, y, 14, 2, '#ff6f9c');
    var roof = canvas(b.w, b.h), r = roof.getContext('2d');
    var apexY = roofY - 40, rx = 86, ry = 22;
    for (var py = apexY; py <= roofY + ry; py++) {
      for (var px = cx - rx; px <= cx + rx; px++) {
        var v = (py - apexY) / (roofY - apexY), inside = false, u = 0;
        if (v <= 1) { var hw = rx * v; inside = Math.abs(px - cx) <= hw; u = hw ? (px - cx) / hw : 0; }
        else { var dy = (py - roofY) / ry; var hw2 = rx * Math.sqrt(Math.max(0, 1 - dy * dy)); inside = Math.abs(px - cx) <= hw2; u = (px - cx) / rx; }
        if (!inside) continue;
        var th = Math.acos(Math.max(-1, Math.min(1, u)));
        r.fillStyle = Math.floor(th / Math.PI * 12) % 2 ? '#ffffff' : '#ff6f9c';
        r.fillRect(px, py, 1, 1);
      }
    }
    // 처마 물결과 전구
    for (var k = 0; k < 18; k++) {
      var a = Math.PI * (k + 0.5) / 18, ex = cx + rx * Math.cos(a), ey = roofY + ry * Math.sin(a);
      ellipse(r, ex, ey + 2, 5, 4, k % 2 ? '#ff6f9c' : '#ffffff');
      dot(r, ex, ey + 5, '#ffcf33');
    }
    ellipse(r, cx, apexY - 3, 4, 4, '#ffcf33'); rect(r, cx, apexY - 14, 1, 10, INK);
    tri(r, cx + 1, apexY - 14, cx + 9, apexY - 11, cx + 1, apexY - 8, '#2fd6a6');
    var horse = canvas(18, 13), h = horse.getContext('2d');
    rect(h, 3, 4, 10, 5, '#ffffff'); rect(h, 12, 1, 4, 5, '#ffffff'); rect(h, 15, 3, 2, 2, '#ffffff');
    rect(h, 11, 0, 3, 3, '#ff6f9c'); rect(h, 6, 4, 4, 2, '#4d8bff');
    rect(h, 4, 9, 2, 3, '#ffffff'); rect(h, 10, 9, 2, 3, '#ffffff'); rect(h, 1, 4, 2, 3, '#ff6f9c');
    dot(h, 14, 2, INK);
    rideCache.carousel = { floor: outline(floor), roof: outline(roof), horse: outline(horse), horseL: flip(outline(horse)), cx: cx, baseY: baseY, roofY: roofY };
    return rideCache.carousel;
  }
  function carouselDraw(g, ox, oy, t, z) {
    var b = areaBox(z), P = carouselParts(z), x0 = b.x - ox - 1, y0 = b.y - oy - 1;
    var cx = x0 + 1 + P.cx, by = y0 + 1 + P.baseY, ry = y0 + 1 + P.roofY;
    var phi = t * 0.6, horses = [];
    for (var k = 0; k < 6; k++) {
      var a = phi + k * Math.PI / 3;
      horses.push({ a: a, x: cx + 56 * Math.cos(a), y: by - 4 + 16 * Math.sin(a), bob: Math.round(3 * Math.sin(t * 3 + k * 1.7)) });
    }
    function drawHorse(hh) {
      line(g, hh.x, ry + 12, hh.x, hh.y, '#ffcf33');
      g.drawImage(Math.sin(hh.a) > 0 ? P.horseL : P.horse, Math.round(hh.x) - 10, Math.round(hh.y) - 20 + hh.bob);
    }
    g.drawImage(P.floor, x0, y0);
    horses.filter(function (hh) { return Math.sin(hh.a) < 0; }).forEach(drawHorse);
    horses.filter(function (hh) { return Math.sin(hh.a) >= 0; }).sort(function (p, q) { return p.y - q.y; }).forEach(drawHorse);
    g.drawImage(P.roof, x0, y0);
  }

  // 찻잔
  function teacupsDraw(g, ox, oy, t, z) {
    var b = areaBox(z), x0 = b.x - ox, y0 = b.y - oy;
    var base = rideCache.teaBase;
    if (!base) {
      var c = canvas(b.w, b.h), f = c.getContext('2d'), cx0 = b.w / 2, cy0 = b.h / 2 + 18;
      ellipse(f, cx0, cy0 + 6, 82, 34, '#8f6fd6'); ellipse(f, cx0, cy0, 82, 34, '#d8c6ff');
      ring(f, cx0, cy0, 64, 26, 2, '#f2eaff'); ring(f, cx0, cy0, 40, 16, 2, '#c4adf5');
      for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; dot(f, cx0 + 74 * Math.cos(a), cy0 + 30 * Math.sin(a), '#ffcf33'); }
      ellipse(f, cx0, cy0 - 8, 12, 10, '#ffffff'); ellipse(f, cx0, cy0 - 8, 12, 4, '#ffc4d7'); rect(f, cx0 - 2, cy0 - 22, 4, 5, '#ff6f9c');
      base = rideCache.teaBase = outline(c);
    }
    g.drawImage(base, x0 - 1, y0 - 1);
    var cx = x0 + b.w / 2, cy = y0 + b.h / 2 + 18, phi = -t * 0.5;
    var cols = ['#ff6f9c', '#4d8bff', '#2fd6a6', '#ffcf33'];
    var cups = [];
    for (var k = 0; k < 4; k++) {
      var a2 = phi + k * Math.PI / 2;
      cups.push({ x: cx + 50 * Math.cos(a2), y: cy + 18 * Math.sin(a2), c: cols[k], spin: t * 2.2 + k });
    }
    cups.sort(function (p, q) { return p.y - q.y; }).forEach(function (p) {
      var x = Math.round(p.x), y = Math.round(p.y) - 8;
      ellipse(g, x, y + 6, 15, 10, INK);
      ellipse(g, x, y + 5, 14, 9, p.c);
      rect(g, x - 15, y - 4, 30, 6, 'rgba(0,0,0,0)');
      ellipse(g, x, y, 15, 5, INK); ellipse(g, x, y, 14, 4.2, '#ffffff'); ellipse(g, x, y, 11, 3, '#6b4a3a');
      var hx = x + Math.round(15 * Math.cos(p.spin)), hy = y + 5 + Math.round(3 * Math.sin(p.spin));
      if (Math.sin(p.spin) > -0.3) { rect(g, hx - 2, hy - 2, 4, 5, INK); rect(g, hx - 1, hy - 1, 2, 3, p.c); }
      dot(g, x - 7, y + 7, '#ffffff'); dot(g, x + 4, y + 9, '#ffffff'); dot(g, x + 8, y + 6, '#ffffff');
    });
  }

  // 성
  function castleStatic(z) {
    var b = areaBox(z), c = canvas(b.w, b.h + 48), g = c.getContext('2d'), top = 48;
    var cx = b.w / 2, baseY = top + b.h - 10;
    function tower(x, w, y, roofH, roofCol) {
      rect(g, x, y, w, baseY - y, '#e7defa'); rect(g, x, y, 3, baseY - y, '#f6f1ff'); rect(g, x + w - 3, y, 3, baseY - y, '#cfc2f0');
      for (var yy = y + 6; yy < baseY; yy += 8) rect(g, x, yy, w, 1, '#d6c9f2');
      tri(g, x - 4, y + 1, x + w / 2, y - roofH, x + w + 4, y + 1, roofCol);
      tri(g, x - 4, y + 1, x + w / 2, y - roofH, x + w / 2, y + 1, 'rgba(255,255,255,0.25)');
      rect(g, x + w / 2 - 3, y + 14, 6, 9, '#5a4b8a'); rect(g, x + w / 2 - 2, y + 15, 4, 4, '#fff36b');
    }
    rect(g, 30, top + 64, b.w - 60, baseY - top - 64, '#e7defa');
    for (var yy = top + 70; yy < baseY; yy += 8) for (var xx = 30 + ((yy / 8) % 2) * 6; xx < b.w - 30; xx += 12) rect(g, xx, yy, 1, 7, '#d6c9f2');
    for (var k = 30; k < b.w - 30; k += 10) rect(g, k, top + 58, 6, 6, '#e7defa');
    tower(14, 30, top + 40, 34, '#ff6f9c');
    tower(b.w - 44, 30, top + 40, 34, '#ff6f9c');
    tower(cx - 20, 40, top + 20, 50, '#9a6bff');
    // 문
    ellipse(g, cx, baseY - 30, 16, 16, '#5a4b8a'); rect(g, cx - 16, baseY - 30, 32, 30, '#5a4b8a');
    for (var gx = cx - 12; gx <= cx + 12; gx += 6) rect(g, gx, baseY - 40, 1, 40, '#3e3266');
    rect(g, cx - 16, baseY - 18, 32, 1, '#3e3266');
    // 창
    [[50, top + 86], [b.w - 58, top + 86]].forEach(function (p) { ellipse(g, p[0] + 4, p[1], 4, 4, '#5a4b8a'); rect(g, p[0], p[1], 8, 10, '#5a4b8a'); rect(g, p[0] + 2, p[1], 4, 5, '#fff36b'); });
    ellipse(g, cx, baseY + 4, 80, 6, 'rgba(43,33,64,0.18)');
    return { art: outline(c), top: top };
  }
  function castleDraw(g, ox, oy, t, z) {
    var b = areaBox(z), C = rideCache.castle || (rideCache.castle = castleStatic(z));
    var x0 = b.x - ox - 1, y0 = b.y - oy - 1 - C.top;
    g.drawImage(C.art, x0, y0);
    var wave = Math.floor(t * 4) % 2;
    [[29, C.top + 40 - 34], [b.w - 29, C.top + 40 - 34], [b.w / 2, C.top + 20 - 50]].forEach(function (p, i) {
      var fx = x0 + 1 + p[0], fy = y0 + 1 + p[1];
      rect(g, fx, fy - 12, 1, 12, INK);
      var col = ['#ffcf33', '#2fd6a6', '#ff6f9c'][i];
      rect(g, fx + 1, fy - 12, 8, 3, col); rect(g, fx + 1 + wave, fy - 9, 7 - wave, 2, col);
    });
  }

  // 분수
  function fountainDraw(g, ox, oy, t, calm) {
    var cx = FOUNTAIN.cx - ox, cy = FOUNTAIN.cy - oy;
    ellipse(g, cx, cy + 8, 58, 30, INK);
    ellipse(g, cx, cy + 6, 57, 29, '#d9cfe0');
    ellipse(g, cx, cy + 4, 57, 28, '#f2eef7');
    ellipse(g, cx, cy + 5, 50, 23, '#5fc4ee');
    ellipse(g, cx, cy + 4, 48, 21, '#86d8f7');
    for (var i = 0; i < 14; i++) {
      var a = i * 0.9 + (calm ? 0 : t * 0.7), rr = 18 + (i * 7) % 26;
      dot(g, cx + Math.cos(a) * rr, cy + 5 + Math.sin(a) * rr * 0.42, (i + Math.floor(t * 2)) % 3 ? '#e6f8ff' : '#ffffff');
    }
    rect(g, cx - 5, cy - 22, 10, 26, INK); rect(g, cx - 4, cy - 22, 8, 26, '#f2eef7'); rect(g, cx - 4, cy - 22, 2, 26, '#ffffff');
    ellipse(g, cx, cy - 22, 15, 5, INK); ellipse(g, cx, cy - 23, 14, 4, '#86d8f7');
    if (calm) return;
    for (var k = 0; k < 10; k++) {
      var p = ((t * 0.9 + k / 10) % 1), side = k % 2 ? 1 : -1, spread = 6 + (k % 5) * 3;
      var x = cx + side * spread * p * 2, y = cy - 26 - 22 * p + 34 * p * p;
      dot(g, x, y, '#ffffff'); dot(g, x, y + 1, '#bfeeff');
    }
    for (var m = 0; m < 6; m++) { var q = ((t * 1.3 + m / 6) % 1); dot(g, cx - 1 + (m % 3 - 1) * 2, cy - 26 - 14 * Math.sin(q * Math.PI), '#e6f8ff'); }
  }

  function cartDraw(g, ox, oy, t, calm) {
    var x = CART.tx * T - ox, y = CART.ty * T - oy;
    var cols = ['#ff6f9c', '#4d8bff', '#ffcf33', '#2fd6a6', '#9a6bff'];
    for (var i = 0; i < 5; i++) {
      var sway = calm ? 0 : Math.round(Math.sin(t * 1.6 + i) * 1.5);
      var bx = x + 6 + i * 5 + sway, by = y - 4 + (i % 2) * 4;
      line(g, bx, by + 6, x + 17, y + 17, '#ffffff');
      ellipse(g, bx, by, 4.5, 5.5, INK); ellipse(g, bx, by, 3.5, 4.5, cols[i]); dot(g, bx - 1, by - 2, '#ffffff');
    }
    g.drawImage(prop('cart'), x - 1, y - 1);
  }

  // 공연 무대: 뒤판(별 간판·전구), 스피커, 분홍 마루, 앞면 전구
  function stageDraw(g, ox, oy, t, calm) {
    var x = STAGE.x - ox, y = STAGE.y - oy, w = STAGE.w;
    var on = function (i) { return calm || (i + Math.floor(t * 3)) % 3 !== 0; };
    // 뒤판
    rect(g, x + 6, y - 30, w - 12, 40, INK);
    rect(g, x + 7, y - 29, w - 14, 38, '#4a3687');
    rect(g, x + 7, y - 29, w - 14, 2, '#6c55b5');
    for (var i = 0; i < 12; i++) {
      var bx = x + 11 + i * (w - 22) / 11;
      dot(g, bx, y - 27, on(i) ? (i % 2 ? '#fff36b' : '#ffffff') : '#8a76c9');
    }
    // 가운데 별 간판
    var sx = x + w / 2, sy = y - 12;
    var star = function (r, col) {
      g.fillStyle = col; g.beginPath();
      for (var k = 0; k < 10; k++) {
        var a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r;
        var px = Math.round(sx + Math.cos(a) * rr), py = Math.round(sy + Math.sin(a) * rr);
        if (k) g.lineTo(px, py); else g.moveTo(px, py);
      }
      g.closePath(); g.fill();
    };
    star(12, INK); star(10, '#ffcf33'); star(5, '#fff6b0');
    // 양쪽 스피커
    [x + 1, x + w - 17].forEach(function (px) {
      rect(g, px, y - 10, 16, 30, INK); rect(g, px + 1, y - 9, 14, 28, '#3a3550');
      ellipse(g, px + 8, y - 2, 4, 4, '#1f1b2e'); ellipse(g, px + 8, y - 2, 2, 2, '#6b6880');
      ellipse(g, px + 8, y + 10, 5, 5, '#1f1b2e'); ellipse(g, px + 8, y + 10, 2.5, 2.5, '#6b6880');
    });
    // 마루
    rect(g, x + 1, y + 6, w - 2, 37, INK);
    rect(g, x + 2, y + 7, w - 4, 35, '#ffb8d2');
    for (var r = 0; r < 4; r++) rect(g, x + 2, y + 14 + r * 8, w - 4, 1, '#f39ab9');
    for (var c = 0; c < 7; c++) rect(g, x + 10 + c * 16 + (c % 2) * 6, y + 7, 1, 35, '#f7a8c5');
    rect(g, x + 2, y + 7, w - 4, 1, '#ffd6e5');
    // 앞면과 전구
    rect(g, x, y + 42, w, 7, INK);
    rect(g, x + 1, y + 43, w - 2, 5, '#9a3f78');
    for (var j = 0; j < 15; j++) dot(g, x + 4 + j * (w - 8) / 14, y + 45, on(j + 1) ? (j % 3 === 0 ? '#5ff0ff' : j % 3 === 1 ? '#fff36b' : '#ff8fc0') : '#6b2a55');
  }

  // 정문 기둥(다른 것과 함께 앞뒤를 가린다)과 아치 간판(늘 맨 위: 그 아래로 지나간다)
  function gatePillars(g, ox, oy) {
    var x0 = GATE.x0 * T - ox, x1 = (GATE.x1 + 1) * T - ox, yb = 49 * T - oy;
    [x0, x1 - T].forEach(function (x) {
      rect(g, x + 1, yb - 70, 14, 70, INK); rect(g, x + 2, yb - 70, 12, 70, '#ff9ec0');
      for (var y = yb - 64; y < yb; y += 10) rect(g, x + 2, y, 12, 4, '#ffffff');
      ellipse(g, x + 8, yb - 74, 7, 7, INK); ellipse(g, x + 8, yb - 74, 6, 6, '#ffcf33');
    });
  }
  // 정문 간판 글자: 5×7 픽셀 글꼴, 글자마다 사탕 색을 칠하고 진한 테두리를 두른다
  var GATE_TEXT = 'VIBE CODING PARK', GATE_PAD = 12;
  var GATE_FONT = {
    V: ['#...#', '#...#', '#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
    I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
    B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
    N: ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'],
    G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
    P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#']
  };
  var GATE_COLS = [['#ff6f9c', '#ffb3cb'], ['#ffcf33', '#fff3a0'], ['#2fd6a6', '#9ff3d6'], ['#4d8bff', '#a9c6ff'], ['#9a6bff', '#cdb5ff'], ['#ff9a3c', '#ffc999']];
  var gateText = null;
  function gateLetters() {
    if (gateText) return gateText;
    var list = [], x = 0, n = 0;
    GATE_TEXT.split('').forEach(function (ch) {
      if (ch === ' ') { x += 4; return; }
      var rows = GATE_FONT[ch], w = rows[0].length, c = canvas(w, 7), g = c.getContext('2d'), col = GATE_COLS[n % GATE_COLS.length];
      rows.forEach(function (r, y) { for (var i = 0; i < w; i++) if (r.charAt(i) === '#') rect(g, i, y, 1, 1, y === 0 ? col[1] : col[0]); });
      list.push({ x: x, n: n, img: outline(c) });
      x += w + 1; n++;
    });
    gateText = { list: list, w: x + 1 };
    return gateText;
  }
  function star(g, x, y, col) { rect(g, x, y - 1, 1, 3, col); rect(g, x - 1, y, 3, 1, col); }
  function gateDraw(g, ox, oy, t, calm) {
    var x0 = GATE.x0 * T - ox - GATE_PAD, x1 = (GATE.x1 + 1) * T - ox + GATE_PAD, yb = 49 * T - oy;
    var w = x1 - x0, top = yb - 95, blink = Math.floor(t * 2);
    // 보라 틀과 크림색 판
    rect(g, x0, top, w, 29, INK);
    rect(g, x0 + 1, top + 1, w - 2, 27, '#9a6bff');
    rect(g, x0 + 1, top + 1, w - 2, 1, '#c7aaff');
    rect(g, x0 + 1, top + 27, w - 2, 1, '#6c42d4');
    rect(g, x0 + 4, top + 5, w - 8, 19, INK);
    rect(g, x0 + 5, top + 6, w - 10, 17, '#fff6e4');
    rect(g, x0 + 5, top + 22, w - 10, 1, '#f3e3c4');
    // 위아래 전구(번갈아 깜빡)
    var bulbs = 14;
    for (var i = 0; i < bulbs; i++) {
      var bx = x0 + 4 + i * (w - 9) / (bulbs - 1), lit = (i + blink) % 2 === 0;
      dot(g, bx, top + 2, lit ? '#fff36b' : '#ffffff');
      dot(g, bx, top + 25, lit ? '#ffffff' : '#fff36b');
    }
    // 글자: 하나씩 살짝 튀어 오르는 물결(동작 줄이기면 멈춤)
    var tx = gateLetters(), sx = Math.round(x0 + (w - tx.w) / 2), sy = top + 10;
    tx.list.forEach(function (l) {
      var bob = calm ? 0 : (Math.sin(t * 3 - l.n * 0.55) > 0.75 ? -1 : 0);
      g.drawImage(l.img, sx + l.x, sy + bob);
    });
    star(g, x0 + 9, top + 14, '#ff6f9c');
    star(g, x1 - 10, top + 14, '#ff6f9c');
  }

  /* ───────── 장면: 그릴 것 목록(아래쪽일수록 나중에) ───────── */

  // apps: 공개 앱 목록(spot·avatar·color 포함). 반환: { items: [...], stalls: {spotId: app} }
  function scene(apps, opts) {
    opts = opts || {};
    var bySpot = {};
    (apps || []).forEach(function (a) { if (a && SPOT[a.spot] && !bySpot[a.spot]) bySpot[a.spot] = a; });
    var items = [];
    SPOTS.forEach(function (s) {
      var app = bySpot[s.spot || s.id];
      var art = app ? stallArt(app.color, 'stall') : stallArt('blue', 'empty');
      items.push({ kind: 'stall', spot: s, app: app || null, y: s.y + 47, box: [s.x - 2, s.y - 4, s.x + 50, s.y + 50], draw: function (g, ox, oy, t, calm) {
        var x = s.x - ox - 1, y = s.y - oy - 1;
        g.drawImage(art.back, x, y);
        if (app) {
          var bobY = calm ? 0 : (Math.floor(t * 1.2 + s.n * 0.37) % 4 === 0 ? -1 : 0);
          drawAvatar(g, s.x - ox + 24, s.y - oy + 34 + bobY, app.avatar, app.color, 0, 0);
        }
        g.drawImage(art.front, x, y);
      } });
    });
    var booth = stallArt('pink', 'booth');
    items.push({ kind: 'booth', y: BOOTH.y + 47, box: [BOOTH.x - 2, BOOTH.y - 4, BOOTH.x + 50, BOOTH.y + 50], draw: function (g, ox, oy, t, calm) {
      var x = BOOTH.x - ox - 1, y = BOOTH.y - oy - 1;
      g.drawImage(booth.back, x, y);
      drawAvatar(g, BOOTH.x - ox + 24, BOOTH.y - oy + 34 + (calm ? 0 : (Math.floor(t * 1.5) % 3 === 0 ? -1 : 0)), 1, 'yellow', 0, 0);
      g.drawImage(booth.front, x, y);
    } });
    TREES.forEach(function (tr) { items.push({ kind: 'prop', y: (tr.ty + 1) * T, box: [tr.tx * T, tr.ty * T - 24, tr.tx * T + 32, (tr.ty + 1) * T + 2], draw: function (g, ox, oy) { g.drawImage(prop('tree'), tr.tx * T - ox, tr.ty * T - oy - 22); } }); });
    LAMPS.forEach(function (l) { items.push({ kind: 'prop', y: (l.ty + 1) * T - 1, box: [l.tx * T, l.ty * T - 22, l.tx * T + 14, (l.ty + 1) * T], draw: function (g, ox, oy) { g.drawImage(prop('lamp'), l.tx * T + 2 - ox, l.ty * T - 20 - oy); } }); });
    SIGNS.forEach(function (sg) { items.push({ kind: 'prop', y: (sg.ty + 1) * T - 1, box: [sg.tx * T, sg.ty * T - 14, sg.tx * T + 16, (sg.ty + 1) * T], draw: function (g, ox, oy) { g.drawImage(prop('sign'), sg.tx * T - ox, sg.ty * T - 12 - oy); } }); });
    BENCHES.forEach(function (bn) { items.push({ kind: 'prop', y: (bn.ty + 1) * T - 2, box: [bn.tx * T, bn.ty * T, bn.tx * T + 32, (bn.ty + 1) * T + 2], draw: function (g, ox, oy) { g.drawImage(prop('bench'), bn.tx * T - ox, bn.ty * T - oy); } }); });
    items.push({ kind: 'prop', y: (BOARD.ty + 2) * T, box: [BOARD.tx * T - 2, BOARD.ty * T, BOARD.tx * T + 34, (BOARD.ty + 2) * T + 2], draw: function (g, ox, oy) { g.drawImage(prop('board'), BOARD.tx * T - ox - 1, BOARD.ty * T - oy); } });
    items.push({ kind: 'prop', y: (CART.ty + 2) * T, box: [CART.tx * T - 4, CART.ty * T - 12, CART.tx * T + 36, (CART.ty + 2) * T + 2], draw: function (g, ox, oy, t, calm) { cartDraw(g, ox, oy, t, calm); } });
    items.push({ kind: 'prop', y: STAGE.y, box: [STAGE.x - 2, STAGE.y - 32, STAGE.x + STAGE.w + 2, STAGE.front + 2], draw: function (g, ox, oy, t, calm) { stageDraw(g, ox, oy, t, calm); } });
    items.push({ kind: 'ride', y: (FOUNTAIN.ty1 + 1) * T, box: [FOUNTAIN.cx - 62, FOUNTAIN.cy - 52, FOUNTAIN.cx + 62, FOUNTAIN.cy + 40], draw: function (g, ox, oy, t, calm) { fountainDraw(g, ox, oy, t, calm); } });
    items.push({ kind: 'prop', y: 49 * T, box: [GATE.x0 * T - 8, 49 * T - 96, (GATE.x1 + 1) * T + 8, 49 * T], draw: function (g, ox, oy) { gatePillars(g, ox, oy); } });
    items.push({ kind: 'over', y: 1e9, box: [GATE.x0 * T - GATE_PAD - 2, 49 * T - 97, (GATE.x1 + 1) * T + GATE_PAD + 2, 49 * T - 64], draw: function (g, ox, oy, t, calm) { gateDraw(g, ox, oy, t, calm); } });
    var drawers = { ferris: ferrisDraw, coaster: coasterDraw, carousel: carouselDraw, teacups: teacupsDraw, castle: castleDraw };
    RIDES.forEach(function (z) {
      var b = areaBox(z);
      items.push({ kind: 'ride', zone: z, y: b.y + b.h, box: [b.x - 2, b.y - 50, b.x + b.w + 2, b.y + b.h + 2], draw: function (g, ox, oy, t, calm) { drawers[z.ride](g, ox, oy, calm ? 0 : t, z); } });
    });
    return { items: items, bySpot: bySpot };
  }

  // 한 장으로 그린 전체 지도(올리기 화면의 자리 고르기 등)
  function snapshot(apps, t) {
    var c = canvas(W * T, H * T), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(ground(), 0, 0);
    var sc = scene(apps);
    sc.items.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (it) { it.draw(g, 0, 0, t || 0, true); });
    return c;
  }

  // 작은 지도: 타일마다 2픽셀
  function miniMap() {
    var s = 2, c = canvas(W * s, H * s), g = c.getContext('2d');
    var col = {}; col[TILE.grass] = '#8fd16a'; col[TILE.flower] = '#a6dc7c'; col[TILE.path] = '#f6e3bf'; col[TILE.road] = '#efcf9f'; col[TILE.plaza] = '#ffd9e4'; col[TILE.hedge] = '#3f9a4f';
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) rect(g, x * s, y * s, s, s, col[tiles[y * W + x]]);
    RIDES.forEach(function (z) { var a = z.area; rect(g, a.x0 * s + 2, a.y0 * s + 2, (a.x1 - a.x0 + 1) * s - 4, (a.y1 - a.y0 + 1) * s - 4, z.col); });
    ellipse(g, FOUNTAIN.cx / T * s, FOUNTAIN.cy / T * s, 7, 4, '#5fc4ee');
    rect(g, STAGE.tx0 * s + 1, STAGE.ty0 * s, (STAGE.tx1 - STAGE.tx0 + 1) * s - 2, (STAGE.ty1 - STAGE.ty0 + 1) * s, '#ff8fc0');
    rect(g, STAGE.tx0 * s + 1, STAGE.ty0 * s, (STAGE.tx1 - STAGE.tx0 + 1) * s - 2, 2, '#4a3687');
    return c;
  }

  return {
    T: T, W: W, H: H, INK: INK, CANDY: CANDY, COLOR_KEYS: COLOR_KEYS, ANIMALS: ANIMALS,
    ZONES: ZONES, SPOTS: SPOTS, SPOT: SPOT, SIGNS: SIGNS, BOOTH: BOOTH, BOARD: BOARD, FOUNTAIN: FOUNTAIN, GATE: GATE, SPAWN: SPAWN, PLAZA: PLAZA,
    STAGE: STAGE, CART: CART, BENCHES: BENCHES, tileAt: tileAt, TILE: TILE,
    // npc.js가 같은 붓으로 그리도록 내보낸다
    art: { canvas: canvas, rect: rect, dot: dot, ellipse: ellipse, ring: ring, line: line, tri: tri, outline: outline, flip: flip, rng: rng },
    blocked: blocked, ground: ground, scene: scene, snapshot: snapshot, miniMap: miniMap,
    avatar: avatar, drawAvatar: drawAvatar, stallArt: stallArt, prop: prop,
    _tiles: tiles
  };
})();
