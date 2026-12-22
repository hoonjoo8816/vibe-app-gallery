/* 바이브코딩 놀이공원 픽셀 아이콘.
   그림 파일 없이 12×12 점그림을 코드로 그리고, 바깥에 진한 테두리를 둘러 14×14로 쓴다.
   - 화면 글자 사이: <i class="pi pi-이름" aria-hidden="true"></i> (이 파일이 CSS를 만들어 붙인다)
   - 캔버스: PixelIcons.draw(g, 이름, x, y, 배율)
   - 학생 앱 간판 이모지(checks.js EMOJIS)와 표정 이모지는 데이터로 그대로 두고, 보여 줄 때만 아이콘으로 바꾼다(ofEmoji). */
var PixelIcons = (function () {
  'use strict';

  var INK = '#2b2140', SIZE = 14;
  var PAL = {
    k: INK, w: '#ffffff', c: '#fff6e4', C: '#e9dcc0',
    y: '#ffcf33', Y: '#fff36b', O: '#e0a516', o: '#ff9a3c',
    p: '#ff6f9c', P: '#ffc4d7', m: '#d1477a', r: '#ff4d5e', R: '#c7304a',
    b: '#4d8bff', B: '#b3cdff', d: '#2f5fcc', a: '#5fc4ee', A: '#c9efff',
    g: '#2fd6a6', G: '#aef2dc', e: '#1a9e79', l: '#74d46a', L: '#4fa648',
    v: '#9a6bff', V: '#d8c6ff', u: '#6c42d4',
    s: '#ffd7b0', S: '#eaa877', n: '#c98b52', N: '#9b6a43', h: '#e9b47a',
    X: '#dfe2ee', x: '#a3a8c0', z: '#5b5f78', q: '#244a5c'
  };

  // 12×12 점그림. 글자는 PAL의 색, '.'은 빈칸. 바깥 테두리는 그릴 때 저절로 생긴다.
  var ART = {
    /* 놀이공원·구역 */
    ferris: ['....pyyp....', '..ppAyyApp..', '.pAVAuuAVAp.', '.pAAVuuVAAp.', 'gguuuyyuuubb', 'gguuuyyuuubb', '.pAAVuuVAAp.', '.pAVAuuAVAp.', '..ppAooApp..', '...vpoopv...', '..v......v..', '.vvv....vvv.'],
    coaster: ['............', '..rrr.......', '.rwrrr......', '.rrrrrb.....', 'bbkbkbbb....', 'b......bb...', '.x..x...bb..', '.x..x....bb.', '.x..x.....bb', '.x..x..x...b', '.x..x..x....', 'xxxxxxxxxxx.'],
    carousel: ['.....yy.....', '....pwwp....', '...wpwwpw...', '..pwpwwpwp..', '.wpwpwwpwpw.', '.yyyyyyyyyy.', '..x..xx..x..', '.vvv.xx.ggg.', '..x..xx..x..', '..x..xx..x..', '.nnnnnnnnnn.', '..NNNNNNNN..'],
    teacup: ['...x..x.....', '..x..x......', '...x..x.....', '............', '.vvvvvvvv...', '.vwVVVVVvvv.', '.vwVVVVVv.v.', '.vVVVVVVvvv.', '..vVVVVv....', 'uuuuuuuuuuu.', '.uuuuuuuuu..', '............'],
    castle: ['.....pp.....', '.p...pp...p.', 'ppp.pppp.ppp', 'GGG.GGGG.GGG', 'GeG.GeeG.GeG', 'GGGGGGGGGGGG', 'GGGGGGGGGGGG', 'GGGGGGGGGGGG', 'GGGGGNNGGGGG', 'GGGGNNNNGGGG', 'GGGGNNNNGGGG', 'ggggNNNNgggg'],
    tent: ['.....yppp...', '.....ypp....', '.....y......', '....pwwp....', '...wpwwpw...', '..pwpwwpwp..', '.wpwpwwpwpw.', 'yyyyyyyyyyyy', '.pwpwkkwpwp.', '.pwpkkkkpwp.', '.pwpkkkkpwp.', '.pwpkkkkpwp.'],
    ticket: ['............', '............', 'pppppppppppp', 'pPPPPPPpPPPp', '.PPyPPPwPPP.', '.PyyyPPpPPP.', '.PPyPPPwPPP.', 'pPPPPPPpPPPp', 'pppppppppppp', '............', '............', '............'],
    board: ['....zzzz....', '.nnnzXXznnn.', '.nwwwwwwwwn.', '.nwppppwwwn.', '.nwwwwwwwwn.', '.nwxxxxxxwn.', '.nwwwwwwwwn.', '.nwxxxxxwwn.', '.nwwwwwwwwn.', '.nwxxxxxxwn.', '.nwwwwwwwwn.', '.nnnnnnnnnn.'],
    robot: ['.....oo.....', '.....zz.....', '.cccccccccc.', '.cqqqqqqqqc.', 'ocqGGqqGGqco', 'ocqGGqqGGqco', '.cqqqqqqqqc.', '.cqGqqqqGqc.', '.cqqGGGGqqc.', '.cccccccccc.', '.CCCCCCCCCC.', '............'],
    mic: ['...xxxxxx...', '..xXwXzXzx..', '..xwXzXzXx..', '..xXzXzXzx..', '...xxxxxx...', '....pppp....', '.....zz.....', '.....zz.....', '.....zz.....', '.....zz.....', '.....zz.....', '....zzzz....'],
    balloon: ['...rrrrr....', '..rrwrrrr...', '.rrwrrrrrr..', '.rrrrrrrrr..', '.rrrrrrrrR..', '.rrrrrrrRR..', '..rrrrrRR...', '...rrrRR....', '.....rR.....', '.....z......', '......z.....', '.....z......'],
    flag: ['...zppp.....', '...zpwpppp..', '...zpppppppp', '...zppppmm..', '...zpmm.....', '...z........', '...z........', '...z........', '...z........', '...z........', '...z........', '..zzz.......'],

    /* 단추·안내 */
    search: ['..dddd......', '.dAAAAd.....', 'dAwwAAAd....', 'dAwAAAAd....', 'dAAAAAAd....', 'dAAAAAAd....', '.dAAAAd.....', '..ddddNn....', '......NNn...', '.......NNn..', '........NNn.', '.........NN.'],
    question: ['...vvvvvv...', '..vvVVvvvv..', '..vv....vv..', '........vv..', '.......vvv..', '......vvv...', '.....vvv....', '.....vv.....', '............', '.....vv.....', '.....vv.....', '............'],
    chat: ['............', '..wwwwwwww..', '.wwwwwwwwww.', 'wwwwwwwwwwww', 'wwbbwbbwbbww', 'wwbbwbbwbbww', 'wwwwwwwwwwww', '.wwwwwwwwww.', '..wwwwwwww..', '..ww........', '.ww.........', '............'],
    tools: ['........XX..', '.......XX..X', '.......XX.XX', '.......XXXXX', '......XXXXx.', '.....oooO...', '....oooO....', '...oooO.....', '..oooO......', '.oooO.......', '.ooO........', '............'],
    buoy: ['....wwww....', '..rrwwwwrr..', '.rrrrwwrrrr.', '.rrrkkkkrrr.', 'wwwk....kwww', 'wwwk....kwww', 'wwwk....kwww', 'wwwk....kwww', '.rrrkkkkrrr.', '.rrrrwwrrrr.', '..rrwwwwrr..', '....wwww....'],
    go: ['............', '......gg....', '......ggg...', '......gggg..', '.gggggggggg.', '.gGGGGGGGggg', '.gGGGGGGGggg', '.gggggggggg.', '......gggg..', '......ggg...', '......gg....', '............'],
    refresh: ['....gggg....', '..ggggggg...', '.ggg..gg....', '.gg...g.....', 'gg........gg', 'gg........gg', 'gg........gg', 'gg........gg', '.gg......gg.', '.ggg....ggg.', '..gggggggg..', '....gggg....'],
    star: ['.....yy.....', '.....yy.....', '....yYYy....', 'yyyyyYYyyyyy', '.yYYYYYYYYy.', '..yYYYYYYy..', '...yYYYYy...', '...yYYYYy...', '..yYYyyYYy..', '..yYy..yYy..', '.yy......yy.', '............'],
    horn: ['............', '.........r..', '.......rrr..', '.....rrwrr..', 'zz.rrrwwrr.y', 'zzrrrwwwrr.Y', 'zzrrrwwwrr.Y', 'zz.rrrwwrr.y', '.....rrwrr..', '.......rrr..', '.........r..', '............'],
    hush: ['............', '.wwwwwwwwww.', 'wwwwwwwwwwww', 'wwwrwwwwrwww', 'wwwwrwwrwwww', 'wwwwwrrwwwww', 'wwwwwrrwwwww', 'wwwwrwwrwwww', 'wwwrwwwwrwww', '.wwwwwwwwww.', '..ww........', '.w..........'],
    pause: ['............', '.bbbbbbbbbb.', 'bbbbbbbbbbbb', 'bbbwwbbwwbbb', 'bbbwwbbwwbbb', 'bbbwwbbwwbbb', 'bbbwwbbwwbbb', 'bbbwwbbwwbbb', 'bbbwwbbwwbbb', 'bbbbbbbbbbbb', '.bbbbbbbbbb.', '............'],
    sound: ['............', '.....z......', '....zz...a..', '...zXz.a..a.', 'zzzXXz..a.a.', 'zXXXXz..a..a', 'zXXXXz..a..a', 'zzzXXz..a.a.', '...zXz.a..a.', '....zz...a..', '.....z......', '............'],
    mute: ['............', '.....z......', '....zz......', '...zXz......', 'zzzXXz.r...r', 'zXXXXz..r.r.', 'zXXXXz...r..', 'zzzXXz..r.r.', '...zXz.r...r', '....zz......', '.....z......', '............'],
    watergun: ['............', '....aaaa....', '...aAAAAa...', '...aaaaaa...', '.yyyyyyyyyy.', 'yYYYYYYYYYpp', 'yyyyyyyyyyy.', '.yyo.yy.....', '.yoo........', '.yoo........', '.ooo........', '............'],
    drop: ['............', '.....a......', '.....a......', '....aAa.....', '....aAa.....', '...aAAAa....', '..aAwAAAa...', '..aAwAAAa...', '..aAAAAAa...', '...aAAAa....', '....aaa.....', '............'],
    ddakji: ['............', '.mmmmmmmmmm.', '.mpPppppPpm.', '.mPmppppmPm.', '.mppmppmppm.', '.mpppmmpppm.', '.mpppmmpppm.', '.mppmppmppm.', '.mPmppppmPm.', '.mpPppppPpm.', '.mmmmmmmmmm.', '............'],
    dizzy: ['............', '....y.......', '...yYy...y..', '....y...yYy.', '.........y..', '..XXXXXXX...', '.X.......X..', '..XXXXXXX...', '.y..........', 'yYy.....y...', '.y.....yYy..', '........y...'],
    swirl: ['............', '...vvvvv....', '..v.....v...', '.v..vvv..v..', '.v.v...v.v..', '.v.v.v.v.v..', '.v.v.vv..v..', '.v..v...v...', '..v..vvv....', '...v........', '....vvvvv...', '............'],
    crown: ['............', '............', '.y...y...y..', '.yy.yYy.yy..', '.yYyYYYyYy..', '.yYYYYYYYy..', '.yYrYYYrYy..', '.yYYYYYYYy..', '.yyyyyyyyy..', '.OOOOOOOOO..', '............', '............'],
    dotGreen: ['............', '............', '....gggg....', '...gwwggg...', '..gwgggggg..', '..gggggggg..', '..ggggggge..', '..ggggggee..', '...ggggee...', '....eeee....', '............', '............'],
    dotYellow: ['............', '............', '....yyyy....', '...yYYyyy...', '..yYyyyyyy..', '..yyyyyyyy..', '..yyyyyyyO..', '..yyyyyyOO..', '...yyyyOO...', '....OOOO....', '............', '............'],
    thought: ['............', '...ww..ww...', '..wwwwwwww..', '.wwwwwwwwww.', 'wwwwwwwwwwww', 'wwwwwwwwwwww', '.wwwwwwwwww.', '..ww.ww.ww..', '............', '..ww........', '..ww........', 'w...........'],

    /* 표정·응원 */
    heart: ['............', '.rrr....rrr.', 'rrwrr..rrrrr', 'rwrrrrrrrrrr', 'rrrrrrrrrrrr', 'rrrrrrrrrrrR', '.rrrrrrrrrR.', '..rrrrrrrR..', '...rrrrrR...', '....rrrR....', '.....rR.....', '............'],
    sparkle: ['.....y......', '.....y......', '....yYy.....', '...yYwYy....', '.yyYwwwYyy..', '...yYwYy....', '....yYy.....', '.....y....y.', '.....y...yYy', '..........y.', '............', '............'],
    smile: ['....yyyy....', '..yyyyyyyy..', '.yYyyyyyyyy.', '.yyykyykyyy.', 'yyyykyykyyyy', 'yyyyyyyyyyyy', 'yPPyyyyyyPPy', 'yyykyyyykyyy', '.yyykkkkyyO.', '.yyyyyyyyyO.', '..yyyyyyOO..', '....OOOO....'],
    laugh: ['....yyyy....', '..yyyyyyyy..', '.yyyyyyyyyy.', '.yyykyykyyy.', 'yyykykkykyyy', 'aayyyyyyyyaa', 'aaykkkkkkyaa', '.yykkkkkkyy.', '.yyykPPkyyy.', '.yyyykkyyyO.', '..yyyyyyOO..', '....OOOO....'],
    wow: ['....yyyy....', '..yyyyyyyy..', '.yYyyyyyyyy.', '.yyykyykyyy.', 'yyyykyykyyyy', 'yyyyyyyyyyyy', 'yyyyykkyyyyy', 'yyyykPPkyyyy', '.yyykPPkyyO.', '.yyyykkyyyO.', '..yyyyyyOO..', '....OOOO....'],
    wave: ['............', '....s.s.....', '...ss.ss.s..', '...ss.ss.ss.', '...ss.ss.ss.', '.s.sssssssS.', '.sssssssssS.', '..ssssssssS.', '...sssssssS.', '....sssssS..', '....sssssS..', '............'],
    thumb: ['............', '.....ss.....', '....sss.....', '....ss......', '...sss......', 'bb.sssssssS.', 'bbssssssssS.', 'bbsSSSSSSsS.', 'bbssssssssS.', 'bbsSSSSSSsS.', 'bbssssssss..', '............'],
    party: ['.........p..', '.....b......', '........b...', '.........b.g', '......o.....', '.....yyo...p', '....ooyyo...', '...yyooyy...', '..ooyyoo....', '.yyooy......', 'ooyy........', 'yo..........'],
    sun: ['.....yy.....', '.y...yy...y.', '..y......y..', '....oooo....', '...oyyyyo...', 'yy.oyYyyo.yy', 'yy.oyyyyo.yy', '...oyyyyo...', '....oooo....', '..y......y..', '.y...yy...y.', '.....yy.....'],
    camera: ['............', '............', '..zzz.......', '.pppppppppp.', 'ppppkkkkpyyp', 'pppkaaaakppp', 'pppkawaakppp', 'pppkaaaakppp', 'ppppkkkkpppp', '.mmmmmmmmmm.', '............', '............'],
    palette: ['............', '...hhhhhh...', '..hrrhhbbh..', '.hhrrhhbbhh.', '.hhhhhhhhhhh', 'hyyhhhkkhhh.', 'hyyhhkkkkhh.', 'hhhhhhkkhhh.', 'hgghhhhhhhh.', '.gghhvvhhh..', '..hhhvvhh...', '....hhhh....'],
    bulb: ['....yyyy....', '...yYYYYy...', '..yYwwYYYy..', '..yYwYYYYy..', '..yYYYYYYy..', '..yYYYYYYy..', '...yYooYy...', '....yooy....', '....XXXX....', '....xxxx....', '....XXXX....', '.....zz.....'],

    /* 학생 앱 간판(checks.js EMOJIS) */
    calendar: ['...z....z...', '.rrzrrrrzrr.', '.rrrrrrrrrr.', '.rrrrrrrrrr.', '.wwwwwwwwww.', '.wxwxwxwxww.', '.wwwwwwwwww.', '.wxwxwrwxww.', '.wwwwwwwwww.', '.wxwxwxwwww.', '.wwwwwwwwww.', '............'],
    alarm: ['.yy......yy.', 'yyy.rrrr.yyy', 'yy.rrrrrr.yy', '..rrwwwwrr..', '.rrwwkwwwrr.', '.rrwwkwwwrr.', '.rrwwkkkwrr.', '.rrwwwwwwrr.', '..rrwwwwrr..', '...rrrrrr...', '..z......z..', '.zz......zz.'],
    books: ['............', '............', '.bbbbbbbbbb.', 'bbBBBBBBBbww', '.bbbbbbbbbb.', '..pppppppppp', '.pPPPPPPPpww', '..pppppppppp', '.gggggggggg.', 'ggGGGGGGGgww', '.gggggggggg.', '............'],
    pencil: ['.........pp.', '........pppp', '.......XXpp.', '......yXXX..', '.....yyyy...', '....yyyO....', '...yyyO.....', '..yyyO......', '.hhyO.......', '.hhh........', 'kh..........', '............'],
    bento: ['............', 'NNNNNNNNNNNN', 'NwwwwwNrrrrN', 'NwwwwwNrRrrN', 'NwwrwwNrrrrN', 'NwwwwwNNNNNN', 'NwwwwwNllyyN', 'NwwwwwNlLyyN', 'NwwwwwNllyyN', 'NNNNNNNNNNNN', '............', '............'],
    shoe: ['............', '............', '............', '..bbbb......', '.bbwbbb.....', '.bbbwbbb....', '.bbbbwbbbb..', '.bbbbbbbbbbb', 'bbbbbbbbbbbb', 'wwwwwwwwwwww', 'xxxxxxxxxxxx', '............'],
    game: ['............', '............', '..vvvvvvvv..', '.vvvvvvvvvv.', 'vvwvvvvvvyvv', 'vwwwvvvvbvpv', 'vvwvvvvvvgvv', 'vvvvvvvvvvvv', 'vvvv....vvvv', '.vv......vv.', '............', '............'],
    music: ['............', '............', '....vvvvvvv.', '....vvvvvvv.', '....v.....v.', '....v.....v.', '....v.....v.', '..vvv...vvv.', '.vvvv..vvvv.', '.vvvv..vvvv.', '..vv....vv..', '............'],
    flask: ['...xxxxxx...', '....AwAA....', '....AwAA....', '....AAAA....', '...AAAAAA...', '...AAgAAA...', '..gggggggg..', '..gGgggggg..', '.gggggGgggg.', '.gggggggggg.', 'gggggggggggg', 'eeeeeeeeeeee'],
    sprout: ['............', '.lll....lll.', 'llllL..Lllll', '.llllLLllll.', '...lllLll...', '.....LL.....', '.....LL.....', '.....LL.....', '..nnnnnnnn..', '.nnnnnnnnnn.', '.NNNNNNNNNN.', '............'],
    map: ['............', 'GGGG....GGGG', 'GGGGggggGrGr', 'GGGGggggGGrG', 'GGGGgggrGrGr', 'GGGGggrgGGGG', 'GGGrggggGGGG', 'GGrGggggGGGG', 'GrGGggggGGGG', 'GGGGggggGGGG', '....gggg....', '............'],
    paw: ['...n....n...', '..nnn..nnn..', '..nnn..nnn..', 'n..n....n..n', 'nn........nn', 'nn..nnnn..nn', '...nnnnnn...', '..nnnnnnnn..', '..nnnnnnnn..', '..nnnnnnnn..', '...nnnnnn...', '............'],
    abacus: ['nnnnnnnnnnnn', 'nccccccccccn', 'nrrcyycbbccn', 'nrrxyyxbbxxn', 'nccccccccccn', 'nccppcggcvvn', 'nxxppxggxvvn', 'nccccccccccn', 'nbbcrrcccyyn', 'nbbxrrxxxyyn', 'nccccccccccn', 'nnnnnnnnnnnn'],
    weather: ['............', '..y.........', '...yyy......', '..yYYYy.....', 'y.yYYwwww...', '..yYwwwwwww.', '...wwwwwwwww', '..wwwwwwwwww', '...XXXXXXXX.', '...a..a..a..', '..a..a..a...', '............']
  };

  // 학생 앱 간판 이모지(데이터) → 아이콘 이름, 읽어 줄 이름
  var APP = [
    ['📅', 'calendar', '달력'], ['⏰', 'alarm', '알람 시계'], ['📚', 'books', '책'], ['✏️', 'pencil', '연필'],
    ['🍱', 'bento', '도시락'], ['🏃', 'shoe', '운동화'], ['🎮', 'game', '게임기'], ['🎵', 'music', '음표'],
    ['🧪', 'flask', '실험 병'], ['🌱', 'sprout', '새싹'], ['💡', 'bulb', '전구'], ['🗺️', 'map', '지도'],
    ['❤️', 'heart', '하트'], ['🐾', 'paw', '발자국'], ['🧮', 'abacus', '주판'], ['🌦️', 'weather', '날씨']
  ];
  // 표정(실시간 방에서 오가는 값) → 아이콘
  var EMOTE = [['👋', 'wave', '손 흔들기'], ['👍', 'thumb', '최고'], ['❤️', 'heart', '하트'], ['😂', 'laugh', '웃음'], ['🎉', 'party', '축하'], ['😮', 'wow', '놀람'], ['💖', 'heart', '하트'], ['✨', 'sparkle', '반짝']];
  var BY = {}, LABEL = {};
  APP.concat(EMOTE).forEach(function (r) { BY[r[0]] = r[1]; BY[r[0].replace(/\uFE0F/g, '')] = r[1]; if (!LABEL[r[1]]) LABEL[r[1]] = r[2]; });

  /* ───────── 그리기 ───────── */

  var cache = {};
  function sprite(name) {
    if (cache[name]) return cache[name];
    var art = ART[name] || ART.bulb;
    var c = document.createElement('canvas');
    c.width = SIZE; c.height = SIZE;
    var g = c.getContext('2d');
    var on = [];
    for (var y = 0; y < 12; y++) for (var x = 0; x < 12; x++) {
      var ch = art[y].charAt(x);
      if (ch === '.' || !PAL[ch]) continue;
      g.fillStyle = PAL[ch]; g.fillRect(x + 1, y + 1, 1, 1);
      on[(y + 1) * SIZE + x + 1] = 1;
    }
    // 바깥(가장자리에서 이어진 빈칸)만 찾아, 그림에 붙은 칸을 진하게 칠한다. 안쪽 구멍은 비워 둔다.
    var out = [], stack = [0];
    out[0] = 1;
    while (stack.length) {
      var i = stack.pop(), cx = i % SIZE, cy = (i / SIZE) | 0;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var nx = cx + d[0], ny = cy + d[1], ni = ny * SIZE + nx;
        if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE || out[ni] || on[ni]) return;
        out[ni] = 1; stack.push(ni);
      });
    }
    g.fillStyle = INK;
    for (var j = 0; j < SIZE * SIZE; j++) {
      if (!out[j]) continue;
      var px = j % SIZE, py = (j / SIZE) | 0;
      if (on[j + 1] && px < SIZE - 1 || on[j - 1] && px > 0 || on[j + SIZE] || on[j - SIZE]) g.fillRect(px, py, 1, 1);
    }
    cache[name] = c;
    return c;
  }
  // (x, y)는 왼쪽 위, k는 아이콘 한 칸의 크기(정수)
  function draw(g, name, x, y, k) {
    var s = sprite(name), was = g.imageSmoothingEnabled;
    g.imageSmoothingEnabled = false;
    g.drawImage(s, Math.round(x), Math.round(y), SIZE * k, SIZE * k);
    g.imageSmoothingEnabled = was;
  }
  function has(name) { return Object.prototype.hasOwnProperty.call(ART, name); }
  function ofEmoji(e, fallback) { return BY[e] || BY[String(e || '').replace(/\uFE0F/g, '')] || fallback || ''; }
  function el(name, cls) {
    var i = document.createElement('i');
    i.className = 'pi pi-' + (has(name) ? name : 'bulb') + (cls ? ' ' + cls : '');
    i.setAttribute('aria-hidden', 'true');
    return i;
  }

  // 화면 글자 사이에 넣는 아이콘: 이름마다 그림 주소를 CSS 변수로 만든다
  (function css() {
    // 크기는 글자의 1.3배쯤, 7px(그림 반 배) 단위로 맞춰 점이 고르게 보이게 한다(round()가 없는 브라우저는 1.3em)
    var rules = ['.pi{display:inline-block;flex:none;width:1.3em;height:1.3em;width:round(nearest,1.3em,7px);height:round(nearest,1.3em,7px);vertical-align:-.3em;' +
      'background:var(--pi) center/contain no-repeat;image-rendering:crisp-edges;image-rendering:pixelated;font-style:normal}'];
    Object.keys(ART).forEach(function (n) { rules.push('.pi-' + n + '{--pi:url(' + sprite(n).toDataURL() + ')}'); });
    var st = document.createElement('style');
    st.id = 'pixel-icons';
    st.textContent = rules.join('\n');
    (document.head || document.documentElement).appendChild(st);
  })();

  return { SIZE: SIZE, ART: ART, APP: APP, EMOTE: EMOTE, sprite: sprite, draw: draw, has: has, ofEmoji: ofEmoji, label: function (n) { return LABEL[n] || ''; }, el: el };
})();
