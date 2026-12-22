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
    { id: 'A', name: '벚꽃 관람차 언덕', icon: 'ferris', side: 'left', row: 0, ride: 'ferris', col: '#ff6f9c' },
    { id: 'B', name: '미래도시 롤러코스터', icon: 'coaster', side: 'right', row: 0, ride: 'coaster', col: '#4d8bff' },
    { id: 'C', name: '회전목마 정원', icon: 'carousel', side: 'left', row: 1, ride: 'carousel', col: '#ffcf33' },
    { id: 'D', name: '디저트 찻잔 마을', icon: 'teacup', side: 'right', row: 1, ride: 'teacups', col: '#9a6bff' },
    { id: 'E', name: '마법의 성과 숲', icon: 'castle', side: 'left', row: 2, ride: 'castle', col: '#2fd6a6' }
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
  // 물총 대여소(분수 오른쪽). 실시간 방(realtime/src/games.js)의 GAME.stand·standTile과 같아야 한다.
  var WATER = { tx: 55, ty: 41 };
  WATER.x = WATER.tx * T; WATER.y = WATER.ty * T; WATER.fx = (WATER.tx + 1) * T; WATER.fy = (WATER.ty + 2.6) * T;
  block(WATER.tx, WATER.ty, WATER.tx + 1, WATER.ty + 1);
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
  // 지면에 닿는 장식은 처음 한 번만 굽는다. 걸을 수 있는 칸은 바꾸지 않는다.
  function canopy(g,x,y,pink) {
    const p=pink?['#ad527c','#e77896','#ff9ab0','#ffd2d7']:['#287264','#359b64','#65ba57','#a5df6b'];
    rect(g,x-3,y-20,7,21,'#76453c'); rect(g,x-2,y-16,2,16,'#dda063');
    line(g,x,y-4,x+8,y-15,'#76453c',3);
    for(let [dx,dy,r] of [[0,-20,13],[-8,-16,7],[7,-15,7],[-6,-25,7],[4,-26,7],[-1,-19,8]]){
      ellipse(g,x+dx,y+dy,r,r,p[0]); ellipse(g,x+dx,y+dy-2,r,r-1,p[1]);
      ellipse(g,x+dx-1,y+dy-4,r-1,r-3,p[2]);ellipse(g,x+dx-3,y+dy-6,3,2,p[3]);
    }
    for(let i=0;i<14;i++) rect(g,x-11+(i*9)%21,y-11-(i*13)%19,2,1,i%3?p[3]:cream);
  }
  function cottage(g,x,y,col,dessert) {
    rect(g,x-18,y-22,37,22,INK); rect(g,x-17,y-21,35,20,cream);
    rect(g,x+9,y-34,6,12,'#ad6457'); rect(g,x+8,y-35,8,3,plum);
    tri(g,x-23,y-20,x,y-40,x+23,y-20,plum); tri(g,x-20,y-21,x,y-38,x+20,y-21,col);
    tri(g,x-17,y-22,x,y-37,x-5,y-22,'#ffffff55');
    rect(g,x-21,y-21,43,3,'#9d475c'); rect(g,x-16,y-18,33,3,'#e7b583');
    for(let i=-3;i<=3;i++) ellipse(g,x+i*5,y-17,2,2,i%2?cream:col);
    for(let i of [-12,12]) { rect(g,x+i-3,y-12,7,7,plum);rect(g,x+i-2,y-11,5,5,aqua);rect(g,x+i,y-11,1,5,cream); }
    rect(g,x-5,y-12,11,11,'#7c4650');ellipse(g,x,y-12,5,3,'#7c4650');dot(g,x+3,y-6,gold);
    if(dessert) {
      tri(g,x-5,y-31,x+5,y-31,x,y-21,gold);
      for(let i of [-1,1,0]) ellipse(g,x+i*4,y-41+6*Math.abs(i),5,5,i<0?aqua:i?cream:'#ff76a5');
    } else {ellipse(g,x,y-27,3,3,plum);star(g,x,y-27,gold);}
  }
  function themeGround(g,z) {
    const b=areaBox(z), w=b.w, h=b.h, id=z.id, rand=rng(118+z.row);
    g.save(); g.translate(b.x,b.y);
    const color={A:'#f9afbe',B:'#6673ad',C:'#c7e887',D:'#fccb92',E:'#548f88'}[id];
    rect(g,0,0,w,h,'#3d715e'); rect(g,2,2,w-4,h-6,color);
    rect(g,3,3,w-6,2,'#ffffff88');
    for(let i=0;i<270;i++) rect(g,4+rand()*(w-12),5+rand()*(h-13),3,1,i%2?'#ffffff40':'#48395718');
    if (id==='B') {
      // 네온 도시의 뒤쪽 건물은 레일보다 낮게 그린다.
      for(let x=6;x<w-14;x+=16) {
        const y=10+Math.floor(rand()*24);
        rect(g,x,y,14,70-y,plum); rect(g,x+2,y,10,68-y,'#5171ac');rect(g,x+1,y,12,2,aqua);
        for(let j=y+5;j<63;j+=6) for(let u=0;u<3;u++) rect(g,x+2+u*4,j,2,3,rand()<.4?gold:'#92edff');
      }
      ellipse(g,87,118,81,58,'#344b86');ring(g,87,118,79,55,2,aqua);
      for(let x of [26,145]) {
        rect(g,x-11,172,22,18,plum);rect(g,x-10,173,20,12,'#ccf9ff');rect(g,x-8,175,16,8,'#305382');
        for(let i of [-4,3])rect(g,x+i,177,2,4,aqua);
        rect(g,x,166,1,6,plum);ellipse(g,x,165,2,2,gold);
      }
    } else {
      if(id==='D') {
        for(let y=6;y<h-12;y+=10) for(let x=5+(y%20?0:8);x<w-12;x+=17){
          rect(g,x,y,14,8,'#efb379');rect(g,x,y,14,1,cream);dot(g,x+4,y+3,'#b06a51');dot(g,x+9,y+5,'#c68456');
        }
        for(let x of [17,49,130,158]) {
          rect(g,x-1,31,4,42,plum);rect(g,x,31,2,41,cream);
          for(let k=0;k<4;k++) ellipse(g,x,31,11-3*k,11-3*k,k%2?cream:'#ee6091');
        }
        cottage(g,87,65,'#a075ef',true);
        for(let x of [24,152]) {cookie(g,x,180); }
      } else {
        ellipse(g,88,h-36,78,27,'#75c880');
        for(let x of [21,53,121,152]) canopy(g,x,51+(x%3)*7,id==='A');
        for(let x of [17,155]) canopy(g,x,145,id==='A');
        if(id==='A') {
          ellipse(g,88,90,70,70,'#ffdee5');
          for(let i=0;i<75;i++) rect(g,20+rand()*134,20+rand()*138,2,2,'#fff6cb');
          cottage(g,30,189,'#f65994');
        }
        if(id==='C') { cottage(g,45,67,'#ef7557'); cottage(g,130,64,'#41bc9f');g.drawImage(garden({n:7,zone:'A'}),63,7); }
      }
      for(let i=0;i<27;i++) {
        const x=5+i*6.3, y=h-12-Math.sin(i*.64)*3;
        ellipse(g,x,y,5,5,'#369364');posy(g,x,y-3,[cream,'#ff7486',gold][i%3]);
      }
    }
    g.restore();
  }
  function cookie(g,x,y) {
    ellipse(g,x,y,11,11,'#9f593e');ellipse(g,x-1,y-2,10,10,'#ffdb98');
    for(let i=0;i<5;i++)ellipse(g,x+Math.sin(i*1.26)*6,y-2+Math.cos(i*1.26)*6,1,1,'#8c513b');
  }
  function plazaDetails(g) {
    const cx=FOUNTAIN.cx, cy=FOUNTAIN.cy;
    for(let i=0;i<3;i++)ring(g,cx,cy+6,93-i*6,57-i*4,2,['#f2b7b1','#fffaf1','#edb675'][i]);
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8,x=cx+87*Math.cos(a),y=cy+6+53*Math.sin(a);
      ellipse(g,x,y,4,3,'#fb94a4');star(g,x,y,cream);
    }
    for(let y=559;y<790;y+=12){
      for(let x of [501,553]) { rect(g,x,y,3,12,'#d78666');rect(g,x,y,2,10,'#ffeda7'); }
    }
    for(let y=719;y<784;y+=8) {
      rect(g,509,y,38,8,'#ea6375');rect(g,511,y,34,1,'#ff9b82');rect(g,513,y,30,8,'#c84a72');
      star(g,528,y+4,'#ffd39b');
    }
    for (let x of [475,582,598,615,989,1004,1022]) {
      const y=771;
      ellipse(g,x,y,10,6,'#367453'); ellipse(g,x-1,y-2,9,5,'#69bb58');
      for(let i=0;i<3;i++) posy(g,x-5+i*5,y-3-i%2*4,[gold,cream,'#ef6796'][i]);
    }
    // 정문 매표소와 화단도 원래 막힌 경계에만 둔다.
    cottage(g,608,782,'#ff6688',false);
    rect(g,597,768,22,10,plum);rect(g,598,769,20,7,aqua);rect(g,607,769,2,7,cream);rect(g,596,776,24,2,gold);
  }
  // 성 앞 해자와 다리. 오리와 물결만 매 프레임 덧그린다.
  function moat(g,w,h) {
    ellipse(g,w/2,h-28,83,24,'#3579a0');ellipse(g,w/2,h-27,81,21,'#48bbd8');
    ellipse(g,w/2,h-28,76,16,'#7fe1ed');
    for(let i=0;i<11;i++) {
      const y=h-48+i*4, x=w/2-14-i;
      rect(g,x,y,28+i*2,4,'#9d87b6');rect(g,x+1,y,26+i*2,3,i%2?'#eee5e6':'#e0cde3');
      for(let a of [x-2,w-x-2]) {rect(g,a,y-6,4,9,plum);rect(g,a,y-6,3,7,'#c3b9e6');rect(g,a,y-6,3,2,cream);}
    }
    for(let x of [18,140,38,150]) { ellipse(g,x,h-19-x%11,6,3,'#45a670');posy(g,x,h-23-x%11,'#ff95cb'); }
  }
  function nature(g,ox,oy,t,calm) {
    if(calm)return;
    const w=g.canvas.width,h=g.canvas.height;
    const inside=(x,y,m)=>x>=-m&&y>=-m&&x<w+m&&y<h+m;
    for(let i=0;i<46;i++) {
      const x=(i*73+16*Math.sin(i+t*.8))%480-ox,y=(i*79+t*(8+i%5))%229-oy;
      if(inside(x,y,4))rect(g,x,y,3,2,i%3?'#ff80ac':'#ffe9ec');
    }
    for(let i=0;i<35;i++) {
      const x=(91*i+16*Math.cos(t*.65+i))%1040-ox,y=55+(i*251+t*6)%700-oy;
      if(!inside(x,y,8))continue;
      if(i%3) {rect(g,x,y,3,1,'#66af4d');rect(g,x+2,y-1,2,1,'#a2ce57');}
      else {
        const span=1+Math.round(1+Math.sin(t*8+i));
        for(let k of [-1,1])ellipse(g,x+k*span,y,span-0.4,2,i%2?'#ffae45':'#bb86fc');
        rect(g,x,y-1,1,4,plum);
      }
    }
  }
  // 휴대폰 상하 조작 영역 뒤의 원경. 지도 밖이므로 길 찾기에는 포함하지 않는다.
  function border(g,ox,oy) {
    const below=oy+g.canvas.height>H*T;
    if(!below && oy>=0)return;
    const key=below?'south':'north', h=below?136:70;
    if(!propCache[key]){
      const c=canvas(W*T,h), b=c.getContext('2d'), r=rng(268);
      rect(b,0,0,c.width,h,'#38895e');
      for(let row=0;row<3;row++)for(let x=0;x<c.width;x+=26) {
        canopy(b,x+row%2*13,14+row*24+Math.floor(r()*5),r()>.8);
      }
      if(below) {
        rect(b,0,35,c.width,h-35,'#42779c');
        rect(b,0,39,c.width,h-39,'#5dc8d9');
        for(let i=0;i<480;i++)rect(b,r()*c.width,40+r()*91,3+r()*11,1,i%3?'#8bdde2':'#4eafcd');
        for(let i=0;i<55;i++){
          const x=i*20;ellipse(b,x,32,13,7,'#527e70');ellipse(b,x,29,13,6,'#8fb489');posy(b,x,25,i%2?cream:gold);
        }
        rect(b,499,0,58,h,'#754768');
        for(let i=0;i<h;i+=7){
          rect(b,502,i,52,6,'#d98a54');rect(b,502,i,52,2,'#ffd18a');
          for(let x of [500,554]){
            rect(b,x-2,i,5,7,'#814758');rect(b,x-1,i,2,7,'#ffb16f');
            if(i%28===0) {ellipse(b,x,i+4,4,4,plum);ellipse(b,x,i+3,3,3,gold);}
          }
        }
      }
      propCache[key]=c;
    }
    g.drawImage(propCache[key],-ox,(below?H*T:-h)-oy);
  }
  function clouds(g,ox,oy,t) {
    for(let i=0;i<8;i++) {
      const x=(i*281+t*(6+i%4))%1300-122-ox,y=75+i*94-oy;
      if(x<-110||x>g.canvas.width+110||y<-44||y>g.canvas.height+44)continue;
      if(!propCache.cloud){
        const c=canvas(190,72),b=c.getContext('2d');
        for(let [dx,dy,r] of [[40,44,37],[81,30,49],[115,38,53],[154,48,34]])ellipse(b,dx,dy,r,r*.56,'#383d82');
        propCache.cloud=c;
      }
      g.globalAlpha=.065;g.drawImage(propCache.cloud,Math.round(x-95),y-36);g.globalAlpha=1;
    }
  }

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
        if (soft(tileAt(x2, y2 - 1))) {
          rect(g,px,py,T,4,'#bc916d');rect(g,px,py,T,2,cream);rect(g,px+7,py,1,3,edge);
          if (me===TILE.path && x2%4!==0) rect(g,px+3,py+6,5,2,'#f2d5aa'); rect(g, px, py - 1, T, 1, '#6fb34e'); }
        if (soft(tileAt(x2, y2 + 1))) {
          rect(g,px,py+T-3,T,3,edge); rect(g,px,py+T-3,T,1,cream);dot(g,px+9,py+T-2,'#ba8866');
        }
        if (soft(tileAt(x2 - 1, y2))) rect(g, px, py, 1, T, edge);
        if (soft(tileAt(x2 + 1, y2))) rect(g, px + T - 1, py, 1, T, edge);
      }
    }
    TREES.forEach(({tx,ty}) => ellipse(g,tx*T+20,ty*T+14,16,4,'#27215935'));
    // 가판대 자리 그림자, 놀이기구 바닥
    SPOTS.forEach(function (s) { ellipse(g, s.x + 28, s.y + 45, 25, 5, 'rgba(43,33,64,0.18)'); });
    RIDES.forEach(function (z) {
      var a = z.area;
      rect(g, a.x0 * T, a.y0 * T, (a.x1 - a.x0 + 1) * T, (a.y1 - a.y0 + 1) * T, 'rgba(255,255,255,0.10)');
      themeGround(g, z);
      fence(g, z);
    });
    // 광장 무늬
    ring(g, FOUNTAIN.cx, FOUNTAIN.cy + 6, 74, 44, 3, '#ffc2d6');
    rect(g, 33 * T - 8, 46 * T, 16, 2 * T, '#f6cfa0');
    plazaDetails(g);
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
  // 같은 48×48 안에 서로 다른 지붕과 진열장을 그린다. 가운데는 동물과 간판 자리.
  const SHOP_NAMES = { arcade: '게임센터', lab: '연구소', cafe: '카페', bookshop: '서점',
    space: '우주정거장', magic: '마법상점', store: '편의점', workshop: '공방' };
  const cream = '#fff6dc', gold = '#ffca45', aqua = '#59ebfc', plum = '#46355f';
  function shopArt(c, type) {
    const back = canvas(48,48), front = canvas(48,48), b = back.getContext('2d'), g = front.getContext('2d');
    const dark = ['arcade','space','magic'].includes(type), wood = ['cafe','bookshop','workshop'].includes(type);
    const wall = dark ? plum : wood ? '#b96743' : '#afd6e7', trim = dark ? '#645490' : wood ? '#864636' : '#5580a6';
    const r = (x,y,w,h,col) => rect(g,x,y,w,h,col), e = (x,y,w,h,col) => ellipse(g,x,y,w,h,col);
    rect(b,3,12,42,32,trim); rect(b,5,15,38,20,wall); rect(b,6,16,36,3,'#39234544');
    for (let x of [3,41]) { rect(b,x,13,4,31,c.dark); rect(b,x,15,2,28,c.light); }
    r(2,31,44,15,trim); r(3,33,41,11,wall); r(1,29,46,4,c.dark); r(1,29,46,2,c.light);
    r(15,34,18,12,INK); r(16,35,16,10,cream);
    for (let x of [4,35]) {
      r(x,35,9,8,trim); r(x+1,36,7,6,c.main); r(x+1,36,7,1,c.light);
      r(x,44,9,1,c.dark);
    }
    function roof(y) {
      r(2,y,44,16-y,c.dark); r(3,y,42,13-y,c.main); r(3,y,41,2,c.light);
      r(0,13,48,3,c.dark); r(0,13,47,1,c.light);
    }
    function screen(x,y) {
      r(x,y,9,7,INK); r(x+1,y+1,7,4,'#226485'); r(x+2,y+2,4,1,aqua); r(x+3,y+3,2,1,cream);
    }
    function books(x,y) {
      for (let i=0;i<4;i++) { r(x+i*2,y+i%3,2,6-i%3,[gold,c.light,'#fa7967','#7bddae'][i]); r(x+i*2,y+4,1,1,cream); }
      r(x-1,y+6,10,1,'#ffce82');
    }
    function potion(x,y,col) {
      r(x-1,y-5,3,5,cream); r(x-2,y-6,5,2,'#feba66'); e(x,y,3,3,cream); e(x,y+1,3,2,col); r(x-2,y,1,2,'white');
    }
    switch (type) {
      case 'arcade':
        roof(6); r(6,3,36,11,INK); r(7,4,34,9,aqua); r(8,5,32,7,plum);
        for(let x of [4,35]) { screen(x,20); r(x,26,9,2,c.main); r(x+1,26,3,1,gold); r(x+1,37,7,1,aqua); r(x+2,40,5,1,'#ff9cda'); }
        r(14,7,7,2,cream); r(16,5,3,6,cream); e(29,9,1,1,'#ff6090'); e(33,7,1,1,gold);
        r(2,1,1,6,cream); e(2,2,2,2,'#ff5579'); r(44,2,1,5,cream); e(44,2,2,2,gold);
        break;
      case 'lab':
        roof(9); r(9,4,25,6,cream); r(11,5,21,4,c.light); r(16,1,12,4,c.main);
        r(39,2,2,8,INK); e(40,2,2,2,'#ff6469'); r(18,6,7,2,c.dark); r(20,4,3,6,c.dark);
        potion(9,26,'#54e197'); screen(35,22);
        for(let x of [5,36]) for(let i=0;i<3;i++) r(x,37+2*i,6,1,cream);
        break;
      case 'cafe':
        roof(7);
        for(let i=0;i<8;i++) { let col = i%2 ? cream : c.main; r(i*6,10,6,5,col); r(i*6+1,15,4,2,col); }
        ring(g,31,5,4,3,2,cream); r(16,1,14,6,cream); r(18,7,10,2,cream); r(17,2,12,2,'#854537'); r(15,9,16,1,gold);
        for(let x of [8,39]) { r(x-4,24,7,4,cream); r(x-3,24,5,1,'#754138'); r(x-4,28,8,1,gold); e(x,39,4,2,'#ffcd78'); r(x,40,1,3,cream); }
        break;
      case 'bookshop':
        roof(8); r(12,3,24,10,'#703d39');
        for (let i=0;i<20;i++) { const h=Math.floor(Math.abs(i-9.5)/4); r(14+i,3-h,1,8,i===9?'#d29451':cream); r(14+i,6-h,1,1,'#d8a871'); }
        for(let x of [5,35]) { books(x,22); books(x,36); }
        break;
      case 'space':
        e(24,14,16,12,'#eafaff'); e(24,14,14,11,c.main); e(24,14,12,9,plum); e(21,10,6,3,aqua);
        // 유리 돔 아랫부분은 비워 작은 캐릭터의 얼굴까지 드러낸다.
        g.clearRect(0,15,48,14);
        ring(g,22,9,10,2,1,gold); r(1,13,46,3,c.light);
        for(let x of [6,41]) { tri(g,x-4,10,x,2,x+4,10,'#ff647a'); r(x-3,10,7,12,cream); e(x,13,2,2,c.dark); r(x-2,22,5,4,gold); }
        for(let x of [8,39]) { e(x,39,3,3,INK); e(x,39,2,2,aqua); star(g,x,39,'white'); }
        break;
      case 'magic':
        tri(g,1,15,19,0,45,15,c.dark); tri(g,2,14,19,0,24,14,c.main); tri(g,24,15,37,4,47,15,c.main);
        r(1,14,46,2,'#ffc557'); star(g,19,3,cream); star(g,14,10,cream); star(g,37,9,cream);
        e(8,24,5,5,'#86fff2'); e(9,25,4,4,'#9691fc'); star(g,6,22,'white'); potion(39,26,'#ff73bb');
        for(let x of [8,39]) star(g,x,39,cream);
        break;
      case 'store':
        roof(4); r(1,6,46,6,cream); r(2,10,44,2,'#fc8440'); r(16,3,16,10,plum);
        for(let i=0;i<5;i++) r(18+i*3,5,2,6,i%2?gold:aqua);
        for(let x of [4,35]) { r(x,18,9,12,'#ecfaff'); r(x+1,19,7,9,'#81d4eb'); r(x+2,19,1,8,'white'); books(x,36); }
        break;
      case 'workshop':
        r(2,8,44,8,c.dark);
        for(let x of [2,16,30]) tri(g,x,9,x+13,2,x+13,9,c.main);
        r(2,14,44,2,gold); r(5,2,4,6,'#805352'); r(4,1,6,2,trim);
        e(24,9,6,6,plum); ring(g,24,9,4,4,2,gold);
        for(let x of [8,39]) { line(g,x-2,28,x+2,21,gold,2); r(x-1,20,6,3,'#d2e9ff'); e(x,39,3,3,plum); e(x,39,1,1,gold); }
        break;
    }
    return {back:outline(back),front:outline(front)};
  }
  // 머리와 귀는 차양 앞에, 몸은 계산대 뒤에 둔다. 50×50 테두리 포함 좌표.
  function drawStall(g, x, y, art, kind, color, bobY) {
    g.drawImage(art.back, x, y);
    g.drawImage(art.front, x, y);
    const owner = avatar(kind, color, 0, 0);
    const top = 13 + (bobY || 0), h = 29 - top;
    g.drawImage(owner, 0, 0, owner.width, h, x + 16, y + top, owner.width, h);
  }
  function posy(g,x,y,col) {
    rect(g,x,y,1,4,'#307c62'); rect(g,x-2,y+2,2,1,'#3a9353');
    ellipse(g,x,y,2,2,col); dot(g,x,y,gold);
  }
  function balloons(g,x,y) {
    for(let i=0;i<5;i++){
      const dx=x+(i%3-1)*8+Math.floor(i/3)*4,dy=y-21+Math.floor(i/3)*9-(i%3===1?6:0);
      line(g,x,y,dx,dy+4,plum); ellipse(g,dx,dy,5,6,plum);
      ellipse(g,dx,dy,4,5,['#ff627b',gold,'#46cdaf','#ae86f6','#62c6ff'][i]); rect(g,dx-2,dy-3,2,2,cream);
    }
  }
  const gardenCache = [];
  function garden(s, held) {
    const k = held ? 8 : (s.n-1+(s.zone.charCodeAt(0)-65)*3)%8;
    if (gardenCache[k]) return gardenCache[k];
    const c=canvas(48,48),g=c.getContext('2d');
    const r=(x,y,w,h,col)=>rect(g,x,y,w,h,col),e=(x,y,rx,ry,col)=>ellipse(g,x,y,rx,ry,col);
    const oak='#935039', honey='#ffc977', red='#ff687d';
    e(24,35,21,9,'#489467'); e(23,32,22,10,'#69ba67'); e(22,30,20,9,'#a2da60');
    for(let x of [4,39]) posy(g,x,34,x===4?cream:red);
    if(k===0) {
      for(let y of [20,28,36]) {
        r(5,y,38,5,oak); r(5,y,38,2,honey);
        for(let i=0;i<7;i++) { e(8+i*5,y-3,4,4,'#3d975d'); posy(g,8+i*5,y-5-(i%2)*2,[cream,red,'#ffc434','#fb8dce'][(i+y)%4]); }
      }
    } else if(k===1) {
      for(let x of [12,32]) r(x,24,4,16,oak);
      for(let y of [17,32]) { r(7,y,34,5,oak); r(7,y,34,3,honey); }
      r(5,18,38,10,oak); r(5,16,38,9,cream);
      for(let i=0;i<9;i++) for(let j=0;j<3;j++) if((i+j)%2) r(6+i*4,16+j*3,4,3,'#ff8e8e');
      e(24,16,7,4,cream); e(24,15,5,3,honey); r(11,11,4,6,aqua);
    } else if(k===2||k===3) {
      for(let x of [13,33]) { e(x,38,5,5,plum); e(x,38,3,3,honey); dot(g,x,38,cream); }
      r(7,26,34,10,plum); r(8,27,32,8,k===2?'#7ab5ff':red); r(6,25,36,3,cream);
      if(k===2) balloons(g,23,32);
      else {
        r(9,12,2,14,oak);r(37,12,2,14,oak);
        for(let i=0;i<7;i++) r(3+i*6,9,6,7,i%2?cream:red);
        for(let i=0;i<3;i++){ tri(g,14+i*7,21,20+i*7,21,17+i*7,27,honey); e(17+i*7,20,3,3,[red,'#bc8247',cream][i]); }
      }
      star(g,23,31,cream);
    } else if(k===4) {
      for(let x of [8,40]) { line(g,x,10,x-5,39,oak,3); line(g,x,10,x+4,38,honey,3); }
      for(let x of [16,31]) r(x,11,1,20,plum);
      r(5,8,38,4,oak); r(5,8,38,2,honey); r(13,31,22,4,oak);r(13,30,22,3,red);
      for(let i=0;i<6;i++) posy(g,10+i*5,7,i%2?cream:red);
    } else if(k===5){
      r(7,5,34,33,plum); r(8,6,32,31,cream); r(11,9,26,20,'#71d8f7');
      e(29,16,5,5,gold);tri(g,11,28,19,16,31,28,'#4dbc89'); r(20,32,9,2,red);
      for(let x of [5,40]) {e(x,35,5,6,'#4ba35a');posy(g,x,31,red);}
    } else if(k===6){
      e(24,32,18,10,plum);e(24,30,18,9,cream);e(24,30,15,7,'#4cbce7');ring(g,24,30,11,5,1,aqua);
      r(21,17,6,14,'#9a8fbe');r(22,17,3,14,cream);e(24,17,9,4,'#9387bc'); e(24,16,8,3,aqua);
      for(let x of [17,24,31]) { line(g,24,16,x,7,'#64c7ed',2);star(g,x,6,cream); }
    } else if(k===7){
      g.drawImage(prop('bench'),8,22);
      e(29,27,7,4,'#ffad53'); e(24,26,5,4,honey);
      for(let x of [20,26]) {tri(g,x,24,x,20,x+3,24,oak);r(x+1,26,2,1,oak);}
      r(31,26,2,4,oak); r(34,26,1,3,oak);
    } else {
      for(let x of [10,36]) r(x,18,3,20,oak);
      r(5,14,38,17,plum); r(6,15,36,15,'#ffda88'); r(7,17,34,11,cream);
    }
    return gardenCache[k]=outline(c,'#345454');
  }

  function stallArt(colKey, mode, type) {
    if (mode !== 'stall' || typeof type !== 'string' || !Object.prototype.hasOwnProperty.call(SHOP_NAMES,type)) type = '';
    var key = colKey + ':' + mode + ':' + type;
    if (stallCache[key]) return stallCache[key];
    var empty = mode === 'empty', booth = mode === 'booth';
    var cc = CANDY[colKey] || CANDY.blue;
    if (type) return stallCache[key] = shopArt(cc, type);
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
    if (name === 'tree' || name === 'sakura') {
      c = canvas(30, 38); g = c.getContext('2d');
      canopy(g,15,36,name==='sakura');
    } else if(name==='candyLamp'){
      c=canvas(11,34);g=c.getContext('2d');rect(g,4,6,3,28,cream);
      for(let i=0;i<6;i++)rect(g,4,10+i*4,3,2,'#ef6699');
      for(let i=0;i<3;i++)ellipse(g,5,5,5-i*2,5-i*2,i%2?cream:'#fa6793');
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
    } else if (name === 'water') {
      // 물총 대여소: 하늘색·흰 줄무늬 차양, 물통, 계산대 위에 진열한 물총 셋
      c = canvas(34, 42); g = c.getContext('2d');
      rect(g, 3, 10, 2, 28, '#5a4b8a'); rect(g, 29, 10, 2, 28, '#5a4b8a');
      for (var wi = 0; wi < 6; wi++) {
        var wc = wi % 2 ? '#ffffff' : '#4db8ff';
        rect(g, 1 + wi * 5.4, 2, 5.4, 8, wc);
        ellipse(g, 3.7 + wi * 5.4, 10, 2.7, 2, wc);
      }
      rect(g, 1, 2, 32, 1, '#bfe9ff');
      // 물통(뒤)
      rect(g, 7, 13, 8, 11, '#2f7fbf'); rect(g, 8, 14, 6, 9, '#bfe9ff'); rect(g, 8, 18, 6, 5, '#4db8ff'); rect(g, 9, 15, 1, 2, '#ffffff');
      rect(g, 10, 12, 2, 1, '#2f7fbf');
      // 계산대
      rect(g, 2, 26, 30, 12, '#2fd6a6'); rect(g, 2, 26, 30, 2, '#aef2dc'); rect(g, 2, 36, 30, 2, '#1a9e79');
      // 앞판의 물방울 무늬
      [8, 17, 26].forEach(function (dx) { rect(g, dx, 30, 1, 1, '#ffffff'); rect(g, dx - 1, 31, 3, 2, '#ffffff'); rect(g, dx, 33, 1, 1, '#ffffff'); });
      // 진열한 물총
      [['#ffcf33', 17], ['#ff6f9c', 23]].forEach(function (gp) {
        var gx = gp[1];
        rect(g, gx, 22, 6, 2, gp[0]); rect(g, gx + 6, 22, 1, 1, '#ff4d5e'); rect(g, gx + 1, 24, 2, 2, gp[0]); rect(g, gx + 2, 20, 3, 2, '#6fd0ff');
      });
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
    var ang = t * 0.14;
    g.drawImage(art, x0, y0);
    for (var k = 0; k < 8; k++) {
      var a = ang + k * Math.PI / 4 + Math.PI / 8;
      for(let side of [-1,1]) line(g,cx+Math.cos(a)*68,cy+Math.sin(a)*68,cx+Math.cos(a+side*.39)*55,cy+Math.sin(a+side*.39)*55,'#d45885');
      line(g, cx, cy, cx + Math.cos(a) * (R - 2), cy + Math.sin(a) * (R - 2), k % 2 ? '#ffffff' : '#ffd0de');
    }
    ellipse(g, cx, cy, 6, 6, '#ffcf33'); ellipse(g, cx, cy, 3, 3, '#fff6c2');
    ring(g,cx,cy,10,10,2,'#c44e80');star(g,cx,cy,'#ff9161');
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
      rect(g,gx,gy+7,1,3,plum);rect(g,gx-4,gy+12,8,1,'#ffffff99');star(g,gx,gy,cream);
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
      for (var i = from; i < to; i += 13) { var p = pts[i % n]; line(g,p.x,p.y+3,p.gx,p.gy,'#91aace',4);line(g,p.x,p.y+3,p.gx,p.gy,cream);
        const q=pts[(i+13)%n];line(g,p.x,p.y+4,q.gx,q.gy,'#758bc2',2); rect(g, p.gx - 2, p.gy, 5, 2, '#7a83a5'); }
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
    var cols = ['#ffcf33', '#2fd6a6', '#ff6eaa'];
    // 레일의 실제 길이를 따라 칸마다 일정한 간격을 두고 지붕은 항상 위로 둔다.
    let last=null;
    for(let k=0;k<3;k++) {
      let p=coasterPoint(cx,cy,s);
      if(last) {
        let dist=0;
        while(dist<12) {s-=.008; const q=coasterPoint(cx,cy,s);dist+=Math.hypot(q.x-p.x,q.y-p.y);p=q;}
        line(g,last.x,last.y-3,p.x,p.y-3,plum,2);
      }
      const q=coasterPoint(cx,cy,s+.01);
      const slope=Math.atan2((q.y-p.y)*Math.sign(q.x-p.x),Math.abs(q.x-p.x));
      g.save();g.translate(Math.round(p.x),Math.round(p.y));g.rotate(slope*.82);
      ellipse(g,0,-7,3,4,plum);rect(g,-2,-8,5,3,'#ffcfaa');rect(g,-6,-6,12,6,INK);
      rect(g,-5,-5,10,4,cols[k]);rect(g,-5,-5,10,1,cream);
      for(let dx of [-3,3])ellipse(g,dx,0,1,1,plum);
      g.restore();last=p;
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
      const horse = Math.sin(hh.a) > 0 ? P.horseL : P.horse;
      const scale = 1.15+.27*Math.sin(hh.a), w=Math.round(horse.width*scale), h=Math.round(horse.height*scale);
      ellipse(g,hh.x,hh.y,w*.42,2,'#94357640');
      g.drawImage(horse,Math.round(hh.x-w/2),Math.round(hh.y-h)+hh.bob,w,h);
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
      cups.push({ x: cx + 50 * Math.cos(a2), y: cy + 18 * Math.sin(a2), c: cols[k], spin: t * (k%2?1:-1) * (1.6 + k*.31) + k });
    }
    cups.sort(function (p, q) { return p.y - q.y; }).forEach(function (p) {
      var x = Math.round(p.x), y = Math.round(p.y) - 8;
      ellipse(g, x, y + 6, 15, 10, INK);
      ellipse(g, x, y + 5, 14, 9, p.c);
      rect(g,x-10,y+6,3,4,'#ffffff70');
      ellipse(g, x, y, 15, 5, INK); ellipse(g, x, y, 14, 4.2, '#ffffff'); ellipse(g, x, y, 11, 3, '#6b4a3a');
      var hx = x + Math.round(15 * Math.cos(p.spin)), hy = y + 5 + Math.round(3 * Math.sin(p.spin));
      if (Math.sin(p.spin)>-.3) {ring(g,hx,hy,5,5,2,INK);ring(g,hx,hy,4,4,2,cream);}
      star(g,x+10*Math.sin(p.spin),y+9,gold);
      dot(g, x - 7, y + 7, '#ffffff'); dot(g, x + 4, y + 9, '#ffffff'); dot(g, x + 8, y + 6, '#ffffff');
    });
  }

  // 성
  function castleStatic(z) {
    var b = areaBox(z), c = canvas(b.w, b.h + 48), g = c.getContext('2d'), top = 48;
    var cx = b.w / 2, baseY = top + b.h - 47;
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
    for(let x of [29,cx,b.w-29]) {
      rect(g,x-14,baseY-8,28,7,'#9287d3');
      for(let k=0;k<3;k++) {rect(g,x-9+7*k,baseY-43,4,15,'#8068ac');rect(g,x-8+7*k,baseY-42,2,10,gold);}
      rect(g,x-14,baseY-24,28,3,'#b899e0');
    }
    ring(g,cx,top+68,13,13,3,'#8862c7');ellipse(g,cx,top+68,10,10,cream);
    line(g,cx,top+68,cx-4,top+63,plum,2);line(g,cx,top+68,cx+7,top+65,plum,2);
    moat(g,b.w,top+b.h);
    return { art: outline(c), top: top };
  }
  function castleDraw(g, ox, oy, t, z) {
    var b = areaBox(z), C = rideCache.castle || (rideCache.castle = castleStatic(z));
    var x0 = b.x - ox - 1, y0 = b.y - oy - 1 - C.top;
    g.drawImage(C.art, x0, y0);
    for(let i=0;i<2;i++){
      const x=x0+40+i*94+Math.sin(t*.51+i)*14, y=y0+C.top+b.h-27+Math.cos(t+i)*4;
      ring(g,x,y,9+2*Math.sin(t*2),3,1,'#bcf6f5');ellipse(g,x,y-3,5,3,cream);
      ellipse(g,x+4,y-7,3,3,cream);dot(g,x+5,y-8,INK);rect(g,x+7,y-6,3,1,'#ff954e');
    }
    for(let i=0;i<18;i++)if(Math.sin(i+t*1.7)>.25)star(g,x0+8+(i*41)%157,y0+C.top+51+(i*37)%112+Math.sin(t+i)*4,'#fff785');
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
    for(let side of [-1,1]) for(let j=0;j<3;j++){
      for(let i=0;i<22;i++){
        const u=i/21,dx=(19+j*9)*u;
        rect(g,cx+side*dx,cy-24-(36+j*15)*u+(66+j*16)*u*u,2,2,(i+Math.floor(t*12))%5?'#b8f5ff':cream);
      }
      ring(g,cx+side*(19+j*9),cy+7+j,6+Math.sin(t*3+j),2,1,'#d8ffff');
    }
    ellipse(g,cx,cy-28,6,6,gold); star(g,cx-1,cy-30,cream);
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
    for(let side of [-1,1]){
      const lx=x+w/2+side*45;
      const offset=side*(11+Math.sin(t*1.7)*12);
      tri(g,lx,y-25,lx-offset-10,y+4,lx-offset+10,y+4,side>0?'#ff95e05c':'#79eaff45');
      rect(g,lx-4,y-27,8,3,plum); rect(g,lx-3,y-25,6,2,side>0?'#ff92ed':aqua);
      for(let k=0;k<7;k++) {
        const height=5+Math.sin(t*4+k)*4;
        rect(g,x+w/2+side*(17+k*4),y+4-height,2,height,k%2?'#ff93be':aqua);
      }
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
  // 정문 간판 글자: 5×7 픽셀 글꼴, 글자마다 사탕 색을 칠하고 진한 테두리를 두른다
  var GATE_TEXT = 'VIBE CODING PARK', GATE_PAD = 9;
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
    var w = x1 - x0, top = yb - 66, blink = Math.floor(t * 2);
    // 아치 양끝은 옆 가판대 앞길보다 낮게 마감한다.
    const mid=x0+w/2;
    if(!propCache.arch) {
      const c=canvas(96,28),p=c.getContext('2d');
      for(let i=-47;i<=47;i++) {
        const y=Math.floor(i*i/155);
        rect(p,48+i,y,1,15,INK);rect(p,48+i,y+2,1,13,'#8c4fcb');
        rect(p,48+i,y+2,1,2,'#ffc452');
        if(i%7===0)star(p,48+i,y+6,cream);
      }
      propCache.arch=c;
    }
    g.drawImage(propCache.arch,mid-48,top-10);
    for(let dir of [-1,1]){
      const x=mid+dir*40;
      rect(g,x-8,top+12,16,54,plum);rect(g,x-6,top+18,12,45,'#e36689');
      for(let y=top+29;y<yb-10;y+=8)rect(g,x-6,y,12,4,cream);
      rect(g,x+3,top+26,3,38,'#56225545');rect(g,x-9,yb-8,18,8,plum);
      rect(g,x-8,yb-7,16,4,gold);
      for(let i=0;i<11;i++)rect(g,x-dir*(9+i),top+29,1,12-i,plum);
      rect(g,x,top-21,2,21,INK);ellipse(g,x+1,top-21,2,2,gold);
      for(let i=0;i<13;i++)rect(g,x-dir*(i+1),top-18+Math.sin(i*.3+t*3)*1.5,1,8-i*.48,dir<0?'#ec4675':'#457af9');
    }
    ellipse(g,mid,top-9,10,10,INK);ellipse(g,mid,top-9,9,9,gold);
    ellipse(g,mid,top-9,7,7,'#f05d88');star(g,mid,top-9,cream);
    for(let i=0;i<6;i++){
      const dx=[3,5,5,4,2,1][i];
      rect(g,mid-dx,top-12+i,dx*2+1,1,cream);
    }
    dot(g,mid,top-12,'#f05d88');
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
      rect(g,bx,top+2,2,2,lit?gold:cream);
      rect(g,bx,top+25,2,2,lit?cream:gold);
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
      var app = bySpot[s.id];
      var art = app ? stallArt(app.color, 'stall', app.stallType) : garden(s, opts.reserved && opts.reserved.has(s.id));
      items.push({ kind: 'stall', spot: s, app: app || null, y: s.y + 47, box: [s.x - 2, s.y - 4, s.x + 50, s.y + 50], draw: function (g, ox, oy, t, calm) {
        var x = s.x - ox - 1, y = s.y - oy - 1;
        if (!app) { g.drawImage(art,x,y); return; }
        g.drawImage(art.back, x, y);
        const focus = opts.focus && opts.focus(s.id);
        const bobY = !calm && Math.floor(t * 1.2 + s.n * 0.37) % 4 === 0 ? -1 : 0;
        drawAvatar(g, s.x - ox + 24, s.y - oy + 34 + bobY, app.avatar, app.color, 0, 0);
        g.drawImage(art.front, x, y);
        if (focus) {
          for(let i=0;i<6;i++) star(g,x+5+8*i,y+14,(Math.floor(t*3)+i)%2?cream:gold);
          if (!calm) { const hand=y+23+Math.round(2*Math.sin(7*t)); ellipse(g,x+33,hand,3,3,INK); ellipse(g,x+33,hand,2,2,cream); }
        }
      } });
    });
    var booth = stallArt('pink', 'booth');
    items.push({ kind: 'booth', y: BOOTH.y + 47, box: [BOOTH.x - 2, BOOTH.y - 4, BOOTH.x + 50, BOOTH.y + 50], draw: function (g, ox, oy, t, calm) {
      var x = BOOTH.x - ox - 1, y = BOOTH.y - oy - 1;
      g.drawImage(booth.back, x, y);
      drawAvatar(g, BOOTH.x - ox + 24, BOOTH.y - oy + 34 + (calm ? 0 : (Math.floor(t * 1.5) % 3 === 0 ? -1 : 0)), 1, 'yellow', 0, 0);
      g.drawImage(booth.front, x, y);
    } });
    TREES.forEach(function (tr) { if (tr.ty===48 && tr.tx===38) return; items.push({ kind: 'prop', y: (tr.ty + 1) * T, box: [tr.tx * T, tr.ty * T - 24, tr.tx * T + 32, (tr.ty + 1) * T + 2], draw: function (g, ox, oy) { g.drawImage(prop(tr.ty===14 && tr.tx<31 ? 'sakura':'tree'), tr.tx * T - ox, tr.ty * T - oy - 22); } }); });
    LAMPS.forEach(function (l) { items.push({ kind: 'prop', y: (l.ty + 1) * T - 1, box: [l.tx * T, l.ty * T - 22, l.tx * T + 14, (l.ty + 1) * T], draw: function (g, ox, oy) { g.drawImage(prop(l.tx===35 && l.ty>=18 && l.ty<32?'candyLamp':'lamp'), l.tx * T + 2 - ox, l.ty * T - 20 - oy); } }); });
    SIGNS.forEach(function (sg) { items.push({ kind: 'prop', y: (sg.ty + 1) * T - 1, box: [sg.tx * T, sg.ty * T - 14, sg.tx * T + 16, (sg.ty + 1) * T], draw: function (g, ox, oy) { g.drawImage(prop('sign'), sg.tx * T - ox, sg.ty * T - 12 - oy); } }); });
    BENCHES.forEach(function (bn) { items.push({ kind: 'prop', y: (bn.ty + 1) * T - 2, box: [bn.tx * T, bn.ty * T, bn.tx * T + 32, (bn.ty + 1) * T + 2], draw: function (g, ox, oy) { g.drawImage(prop('bench'), bn.tx * T - ox, bn.ty * T - oy); } }); });
    items.push({ kind: 'prop', y: (BOARD.ty + 2) * T, box: [BOARD.tx * T - 2, BOARD.ty * T, BOARD.tx * T + 34, (BOARD.ty + 2) * T + 2], draw: function (g, ox, oy) { g.drawImage(prop('board'), BOARD.tx * T - ox - 1, BOARD.ty * T - oy); } });
    items.push({ kind: 'prop', y: (CART.ty + 2) * T, box: [CART.tx * T - 4, CART.ty * T - 12, CART.tx * T + 36, (CART.ty + 2) * T + 2], draw: function (g, ox, oy, t, calm) { cartDraw(g, ox, oy, t, calm); } });
    items.push({ kind: 'prop', y: (WATER.ty + 2) * T, box: [WATER.x - 2, WATER.y - 12, WATER.x + 34, (WATER.ty + 2) * T + 2], draw: function (g, ox, oy) { g.drawImage(prop('water'), WATER.x - ox - 1, WATER.y - oy - 10); } });
    items.push({ kind: 'prop', y: STAGE.y, box: [STAGE.x - 2, STAGE.y - 32, STAGE.x + STAGE.w + 2, STAGE.front + 2], draw: function (g, ox, oy, t, calm) { stageDraw(g, ox, oy, t, calm); } });
    items.push({ kind: 'ride', y: (FOUNTAIN.ty1 + 1) * T, box: [FOUNTAIN.cx - 62, FOUNTAIN.cy - 52, FOUNTAIN.cx + 62, FOUNTAIN.cy + 40], draw: function (g, ox, oy, t, calm) { fountainDraw(g, ox, oy, t, calm); } });
    items.push({kind:'prop', y: 49*T, box:[578,707,633,783], draw(g,ox,oy,t){
      if(!propCache.balloons){ const c=canvas(32,36);balloons(c.getContext('2d'),16,33);propCache.balloons=outline(c); }
      g.drawImage(propCache.balloons,576-ox+Math.round(Math.sin(t)*2),710-oy);
    }});
    items.push({ kind: 'over', y: 1e9, box: [GATE.x0 * T - GATE_PAD - 2, 49 * T - 96, (GATE.x1 + 1) * T + GATE_PAD + 2, 49 * T - 22], draw: function (g, ox, oy, t, calm) { gateDraw(g, ox, oy, t, calm); } });
    var drawers = { ferris: ferrisDraw, coaster: coasterDraw, carousel: carouselDraw, teacups: teacupsDraw, castle: castleDraw };
    RIDES.forEach(function (z) {
      var b = areaBox(z);
      items.push({ kind: 'ride', zone: z, y: b.y + b.h, box: [b.x - 2, b.y - 50, b.x + b.w + 2, b.y + b.h + 2], draw: function (g, ox, oy, t, calm) { drawers[z.ride](g, ox, oy, calm ? 0 : t, z); } });
    });
    return { items: items, bySpot: bySpot };
  }

  // 한 장으로 그린 전체 지도(올리기 화면의 자리 고르기 등)
  function snapshot(apps, t, opts) {
    var c = canvas(W * T, H * T), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(ground(), 0, 0);
    var sc = scene(apps, opts);
    sc.items.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (it) { it.draw(g, 0, 0, t || 0, true); });
    SPOTS.forEach((s) => {
      const app=sc.bySpot[s.id], pi=window.PixelIcons;
      if (app && pi) pi.draw(g,pi.ofEmoji(app.emoji,'bulb'),s.cx-7,s.y+34,1);
      else if (!app && opts?.reserved?.has(s.id)) {
        g.font='bold 9px sans-serif';g.textAlign='center';g.fillStyle=INK;
        g.fillText('준비 중',s.cx,s.y+25,32);
      }
    });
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
    STAGE: STAGE, CART: CART, WATER: WATER, BENCHES: BENCHES, tileAt: tileAt, TILE: TILE,
    // npc.js가 같은 붓으로 그리도록 내보낸다
    art: { canvas: canvas, rect: rect, dot: dot, ellipse: ellipse, ring: ring, line: line, tri: tri, outline: outline, flip: flip, rng: rng },
    border: border, nature: nature, clouds: clouds, blocked: blocked, ground: ground, scene: scene, snapshot: snapshot, miniMap: miniMap,
    drawStall: drawStall, SHOP_NAMES: SHOP_NAMES, avatar: avatar, drawAvatar: drawAvatar, stallArt: stallArt, prop: prop,
    _tiles: tiles
  };
})();
