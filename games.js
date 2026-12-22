/* 바이브코딩 놀이공원 미니게임: 물총싸움 그림과 딱지치기 판.
   - 판정은 실시간 방(realtime/src/games.js)이 한다. 여기는 보여 주기와 띵봇 연습(서버 없이)만 맡는다.
   - 그림은 모두 이 놀이공원을 위해 새로 그린 픽셀 그림이다. 딱지는 전통 놀이의 접은 종이 딱지 모양이다.
   - 「동작 줄이기」(calm)면 움직이는 효과 대신 멈춘 그림을 그린다. */
window.ParkGames = (function () {
  'use strict';

  var INK = '#2b2140', WATER = '#6fd0ff', WATER_D = '#2f9fe0', FOAM = '#ffffff';
  // realtime/src/games.js의 GAME과 같은 값(보여 주기용)
  var RULE = { ammo: 8, shotGap: 500, range: 96, hp: 3, turn: 12000, throws: 10, fillR: 26,
    fountain: { x0: 46 * 16, y0: 39 * 16, x1: 53 * 16, y1: 44 * 16 } };
  var ODDS = [['perfect', 0.35, 0.75], ['good', 1, 0.5], ['close', 2.4, 0.2], ['miss', Infinity, 0.05]];
  function judge(v, zone) {
    if (!(v >= 0 && v <= 1)) return { q: 'late', p: 0 };
    var d = Math.abs(v - zone.c) / zone.w;
    for (var i = 0; i < ODDS.length; i++) if (d <= ODDS[i][1]) return { q: ODDS[i][0], p: ODDS[i][2] };
    return { q: 'miss', p: 0.05 };
  }
  function nearFountain(x, y) {
    var F = RULE.fountain, dx = Math.max(0, F.x0 - x, x - F.x1), dy = Math.max(0, F.y0 - y, y - F.y1);
    return Math.hypot(dx, dy) <= RULE.fillR - 4;
  }

  function R(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function D(g, x, y, c) { R(g, x, y, 1, 1, c); }

  /* ───────── 물총 ───────── */

  // 손에 든 물총. x, y는 발 가운데(그릴 판 좌표). dir: 0 아래, 1 왼쪽, 2 오른쪽, 3 위
  function gun(g, x, y, dir) {
    x = Math.round(x); y = Math.round(y);
    // 손 높이(발에서 5~9px 위)에 든다. 얼굴을 가리지 않게 몸통 앞에 그린다.
    if (dir === 1 || dir === 2) {
      var s = dir === 2 ? 1 : -1, bx = dir === 2 ? x + 4 : x - 13, h = y - 9;
      R(g, bx - 1, h - 1, 11, 5, INK);
      R(g, bx, h, 9, 3, '#ffcf33');
      R(g, bx + (s > 0 ? 9 : -2), h, 2, 2, INK); R(g, bx + (s > 0 ? 9 : -1), h, 1, 1, '#ff4d5e');
      R(g, bx + (s > 0 ? 1 : 5), h + 2, 3, 4, INK); R(g, bx + (s > 0 ? 2 : 6), h + 2, 1, 3, '#ff9a3c');
      R(g, bx + 2, h - 3, 5, 3, INK); R(g, bx + 3, h - 2, 3, 1, WATER); D(g, bx + 3, h - 2, FOAM);
      return;
    }
    if (dir === 0) {
      R(g, x + 4, y - 10, 5, 9, INK); R(g, x + 5, y - 9, 3, 7, '#ffcf33'); R(g, x + 5, y - 2, 3, 1, '#ff4d5e');
      R(g, x + 8, y - 10, 4, 4, INK); R(g, x + 9, y - 9, 2, 2, WATER);
      return;
    }
  // 위(등 뒤): 머리 옆으로 물총 끝만 보인다
    R(g, x + 4, y - 23, 4, 9, INK); R(g, x + 5, y - 22, 2, 7, '#ffcf33'); R(g, x + 5, y - 23, 2, 1, '#ff4d5e');
  }
  // 물이 나오는 곳(총구). 실시간 방의 쏘기 위치는 발이지만 그림은 총구에서 나간다.
  function muzzle(x, y, d) {
    if (d === 2) return { x: x + 15, y: y - 8 };
    if (d === 1) return { x: x - 15, y: y - 8 };
    if (d === 0) return { x: x + 6, y: y - 1 };
    return { x: x + 6, y: y - 24 };
  }
  var DIRV = [[0, 1], [-1, 0], [1, 0], [0, -1]];
  // 물줄기: 0.18초 동안 뻗고, 0.14초 동안 꼬리가 따라가며 사라진다. 끝에서 물방울이 튄다.
  function shot(g, ox, oy, s, now, calm) {
    var age = now - s.at;
    if (age < 0 || age > 620) return age <= 620;
    var m = muzzle(s.x, s.y, s.d), v = DIRV[s.d] || DIRV[0];
    var len = Math.max(6, s.len - (s.d === 1 || s.d === 2 ? 12 : 4));
    var head = calm ? len : Math.min(1, age / 180) * len;
    var tail = calm ? 0 : Math.max(0, (age - 180) / 140) * len;
    if (calm && age > 320) tail = len;
    for (var k = tail; k <= head; k += 4) {
      var wob = calm ? 0 : Math.round(Math.sin((k + age * 0.05) * 0.5) * 0.8);
      var px = m.x + v[0] * k + (v[1] ? wob : 0) - ox, py = m.y + v[1] * k + (v[0] ? wob : 0) - oy;
      R(g, px - 1, py - 1, 3, 3, WATER_D); D(g, px, py, ((k / 4) | 0) % 2 ? FOAM : WATER);
    }
    // 끝(맞았거나 다 날아감): 물방울이 사방으로
    if (age > 160 && age < 560) {
      var ex = m.x + v[0] * len - ox, ey = m.y + v[1] * len - oy, f = calm ? 0.5 : (age - 160) / 400;
      for (var i = 0; i < 7; i++) {
        var a = i / 7 * Math.PI * 2 + 0.4, r = 2 + f * (s.hit ? 9 : 6);
        var dx = Math.cos(a) * r, dy = Math.sin(a) * r * 0.7 + (calm ? 0 : f * f * 6);
        R(g, ex + dx, ey + dy, s.hit ? 2 : 1, s.hit ? 2 : 1, i % 2 ? FOAM : WATER);
      }
    }
    return true;
  }
  // 체력 물방울 3개(머리 위)
  function hp(g, x, y, n) {
    x = Math.round(x); y = Math.round(y) - 31;
    for (var i = 0; i < RULE.hp; i++) {
      var dx = x - 7 + i * 5, full = i < n;
      R(g, dx, y - 1, 3, 5, INK); R(g, dx - 1, y + 1, 5, 2, INK);
      var c = full ? '#4db8ff' : '#d8d3e3';
      D(g, dx + 1, y, c); R(g, dx, y + 1, 3, 2, c); D(g, dx + 1, y + 3, c);
      if (full) D(g, dx, y + 1, FOAM);
    }
  }
  // 젖어서 물이 뚝뚝(맞은 직후 0.5초)
  function drip(g, x, y, age, calm) {
    if (age > 500) return;
    var f = calm ? 0.3 : age / 500;
    [[-6, -18], [5, -14], [-2, -21], [7, -20]].forEach(function (p, i) {
      R(g, x + p[0], y + p[1] + f * (8 + i * 2), 1, 2, i % 2 ? WATER : FOAM);
    });
  }
  function star(g, x, y, c) { R(g, x - 1, y, 3, 1, c); R(g, x, y - 1, 1, 3, c); D(g, x, y, FOAM); }
  // 기절: 머리 위를 도는 별 셋
  function ko(g, x, y, t, calm) {
    for (var i = 0; i < 3; i++) {
      var a = (calm ? 0 : t * 5) + i * Math.PI * 2 / 3;
      star(g, Math.round(x + Math.cos(a) * 8), Math.round(y - 25 + Math.sin(a) * 2.5), i === 1 ? '#fff36b' : '#ffcf33');
    }
  }
  // 혼란: 머리 위 보라 소용돌이
  function dizzy(g, x, y, t, calm) {
    var a0 = calm ? 0 : -t * 7;
    for (var k = 0; k < 14; k++) {
      var a = a0 + k * 0.55, r = 1 + k * 0.38;
      D(g, Math.round(x + Math.cos(a) * r * 1.4), Math.round(y - 27 + Math.sin(a) * r * 0.7), k % 3 ? '#9a6bff' : '#d8c6ff');
    }
  }
  // 보호: 몸을 감싼 물방울 막(반짝이는 점이 돈다)
  function shield(g, x, y, t, calm) {
    var n = 22;
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2, lit = calm ? i % 4 === 0 : (i + Math.floor(t * 12)) % 6 === 0;
      D(g, Math.round(x + Math.cos(a) * 11), Math.round(y - 11 + Math.sin(a) * 14), lit ? FOAM : '#a8dcff');
    }
  }
  // 딱지에서 이긴 친구: 왕관
  function crown(g, x, y, t, calm) {
    x = Math.round(x) - 5; y = Math.round(y) - 34 + (calm ? 0 : Math.round(Math.sin(t * 4)));
    R(g, x - 1, y - 1, 13, 8, INK);
    R(g, x, y + 2, 11, 4, '#ffcf33'); R(g, x, y + 6, 11, 1, '#e0a516');
    [0, 5, 10].forEach(function (dx) { R(g, x + dx, y, 1, 2, '#ffcf33'); D(g, x + dx, y - 1, '#fff36b'); });
    D(g, x + 3, y + 3, '#ff4d5e'); D(g, x + 7, y + 3, '#ff4d5e'); D(g, x + 5, y + 3, '#4db8ff');
  }

  /* ───────── 딱지 (딱지 판 그림판에 그린다) ───────── */

  // 앞면: 내 옷 색 종이를 엇갈려 접은 무늬(가운데 X 접힘). 뒷면: 크림색 종이에 + 접힘
  function ddakji(g, cx, cy, size, c, back) {
    var h = size / 2;
    g.save();
    g.translate(Math.round(cx), Math.round(cy));
    R(g, -h - 2, -h - 2, size + 4, size + 4, INK);
    if (back) {
      R(g, -h, -h, size, size, '#f6e7c8');
      R(g, -h, -1, size, 2, '#d9c193'); R(g, -1, -h, 2, size, '#d9c193');
      R(g, -h, -h, size, 2, '#fff8e6');
    } else {
      R(g, -h, -h, size, size, c.main);
      g.fillStyle = c.dark;
      for (var k = -h; k < h; k++) { g.fillRect(k, k, 2, 2); g.fillRect(k, -k - 2, 2, 2); }
      R(g, -h, -h, size, 2, c.light); R(g, -h, -h, 2, size, c.light);
      R(g, -3, -3, 6, 6, c.light); R(g, -2, -2, 4, 4, c.main);
    }
    g.restore();
  }

  /*
   * 딱지 판. el: 판 창과 그 안의 요소들, env: { send, calm(), toast, colors(col) }
   * 친구와 할 때는 실시간 방이 dj_start → dj_res … → dj_end를 보낸다.
   * 띵봇 연습은 같은 판정표로 이 화면 안에서 한다.
   */
  function createDdakji(el, env) {
    var st = null, raf = 0;
    var SAY = {
      perfect: '완벽한 힘이에요!', good: '좋은 힘이에요!', close: '아깝다, 조금 빗나갔어요.', miss: '힘이 빠졌어요.', late: '시간이 다 됐어요.'
    };
    function name(id) { return id === st.me.id ? '내' : st.op.nick + ' 님'; }
    function setSay(text) { el.say.textContent = text; }
    function newZone() { return { c: Math.round((0.18 + Math.random() * 0.64) * 1000) / 1000, w: Math.round((0.07 + Math.random() * 0.04) * 1000) / 1000 }; }
    function mine() { return st && !st.ended && !st.anim && st.turn === st.me.id; }
    function needle(now) {
      var ph = ((now - st.turnAt) % 1100) / 1100;
      return ph < 0.5 ? ph * 2 : 2 - ph * 2;
    }
    function turnUi() {
      var my = st.turn === st.me.id;
      el.zone.style.left = ((st.zone.c - st.zone.w) * 100) + '%';
      el.zone.style.width = (st.zone.w * 200) + '%';
      el.gauge.classList.toggle('wait', !my);
      el.hit.disabled = !my;
      el.left.textContent = (st.max - st.n) + '번 남았어요';
      setSay(my ? '바늘이 초록 칸에 들어올 때 내리쳐요!' : st.op.nick + ' 님이 힘을 모으고 있어요…');
      st.ticked = false;
    }
    function begin(o) {
      st = { live: !!o.live, id: o.id || '', me: o.me, op: o.op, turn: o.turn, zone: o.zone, n: o.n || 0, max: o.max || RULE.throws, ttl: o.ttl || RULE.turn,
        turnAt: performance.now(), anim: null, ended: null, flip: { me: false, op: false }, ticked: false, botAt: 0 };
      el.me.textContent = st.me.nick; el.op.textContent = st.op.nick;
      el.hit.hidden = false; el.again.hidden = true; el.close.hidden = true;
      turnUi();
      if (!el.dlg.open) el.dlg.showModal();
      el.hit.focus();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
      if (!st.live) botMaybe();
    }
    function botMaybe() {
      if (st.live || st.ended || st.turn !== st.op.id) return;
      st.botAt = performance.now() + 900 + Math.random() * 900;
    }
    // 띵봇 연습: 판정과 결과를 이 화면에서 만든다
    function localThrow(by, v) {
      var r = judge(v, st.zone), flip = r.p > 0 && Math.random() < r.p, n = st.n + 1;
      var res = { by: by, v: v, q: r.q, flip: flip ? 1 : 0, n: n };
      if (!flip && n < st.max) { res.turn = by === st.me.id ? st.op.id : st.me.id; res.zone = newZone(); }
      result(res);
      if (flip) end({ win: by, why: 'flip' });
      else if (n >= st.max) end({ win: '', why: 'draw' });
    }
    function press() {
      if (!mine()) return;
      var v = Math.round(needle(performance.now()) * 1000) / 1000;
      el.hit.disabled = true;
      st.pressed = v;
      if (st.live) { st.waiting = true; env.send('dj_hit', { v: v }); setSay('쾅!'); }
      else localThrow(st.me.id, v);
    }
    // 결과: 내리치기 → 뒤집힘(또는 그대로) 연출 뒤 다음 차례
    function result(res) {
      if (!st) return;
      st.waiting = false;
      st.anim = { at: performance.now(), by: res.by, flip: !!res.flip, q: res.q };
      st.next = res.turn ? { turn: res.turn, zone: res.zone, n: res.n } : null;
      st.n = res.n;
      setSay((res.by === st.me.id ? '' : st.op.nick + ' 님: ') + (SAY[res.q] || '') + (res.flip ? ' 딱지가 뒤집혔어요!' : res.q === 'late' ? '' : ' 꿈쩍도 안 해요.'));
    }
    function end(msg) {
      if (!st) return;
      st.ended = msg;
      var after = function () {
        if (!st || st.ended !== msg) return;
        var text = msg.why === 'flip' ? (msg.win === st.me.id ? '이겼어요! ' + st.op.nick + ' 님 딱지를 뒤집었어요.' : st.op.nick + ' 님이 이겼어요. 다음엔 꼭 뒤집어 봐요!')
          : msg.why === 'draw' ? '아무도 못 뒤집어서 비겼어요.'
          : msg.why === 'quit' ? '딱지치기를 그만뒀어요.'
          : msg.why === 'left' ? st.op.nick + ' 님이 자리를 떠났어요.'
          : msg.why === 'app' ? st.op.nick + ' 님이 앱 구경을 하러 갔어요.'
          : msg.why === 'off' ? '선생님이 미니게임을 쉬게 했어요.' : '딱지치기가 끝났어요.';
        setSay(text);
        el.hit.hidden = true;
        el.close.hidden = false;
        el.again.hidden = st.live;
        el.left.textContent = '';
        (st.live ? el.close : el.again).focus();
      };
      if (st.anim) st.afterAnim = after; else after();
    }
    function frame(now) {
      if (!st || !el.dlg.open) { raf = 0; return; }
      var calm = env.calm();
      // 바늘
      var my = st.turn === st.me.id && !st.anim && !st.ended && !st.waiting;
      el.needle.style.left = ((my ? needle(now) : st.pressed != null && st.waiting ? st.pressed : 0.5) * 100) + '%';
      el.needle.hidden = !my && !st.waiting;
      // 남은 시간
      if (!st.ended && !st.anim) {
        var leftMs = Math.max(0, st.ttl - (now - st.turnAt));
        el.time.style.width = (leftMs / st.ttl * 100) + '%';
        if (st.live && leftMs <= 0 && !st.ticked && now - st.turnAt > st.ttl + 400) { st.ticked = true; env.send('dj_tick', {}); }
        if (!st.live && leftMs <= 0 && !st.ticked) { st.ticked = true; localThrow(st.turn, -1); }
        if (!st.live && st.botAt && now >= st.botAt && st.turn === st.op.id) {
          st.botAt = 0;
          var noise = (Math.random() - 0.5) * 0.55;
          localThrow(st.op.id, Math.min(1, Math.max(0, st.zone.c + noise)));
        }
      }
      draw(now, calm);
      // 연출이 끝나면 다음 차례
      if (st.anim && now - st.anim.at > (calm ? 700 : 1300)) {
        if (st.anim.flip) st.flip[st.anim.by === st.me.id ? 'op' : 'me'] = true;
        st.anim = null;
        if (st.afterAnim) { var f = st.afterAnim; st.afterAnim = null; f(); }
        else if (st.next) {
          st.turn = st.next.turn; st.zone = st.next.zone; st.n = st.next.n; st.turnAt = performance.now(); st.pressed = null;
          st.next = null;
          turnUi();
          if (st.turn === st.me.id) el.hit.focus();
          botMaybe();
        }
      }
      raf = requestAnimationFrame(frame);
    }
    // 그림판: 아래쪽에 내 딱지, 위쪽에 상대 딱지. 치는 사람의 딱지가 들렸다가 상대 딱지 위로 떨어진다.
    function draw(now, calm) {
      var g = el.view.getContext('2d'), W = el.view.width, H = el.view.height;
      g.imageSmoothingEnabled = false;
      R(g, 0, 0, W, H, '#c98b52');
      for (var y = 0; y < H; y += 8) R(g, 0, y, W, 1, '#b97c45');
      R(g, 0, 0, W, 2, '#e9b47a');
      var meC = env.colors(st.me.col), opC = env.colors(st.op.col);
      var spots = { me: { x: W * 0.32, y: H * 0.62 }, op: { x: W * 0.68, y: H * 0.42 } };
      var a = st.anim, age = a ? now - a.at : 0;
      ['me', 'op'].forEach(function (who) {
        var sp = spots[who], c = who === 'me' ? meC : opC, size = 46;
        var attacker = a && ((a.by === st.me.id) === (who === 'me'));
        var target = a && !attacker;
        var x = sp.x, yy = sp.y, scaleY = 1, back = st.flip[who];
        if (attacker && !calm) {
          // 들어 올렸다가(0~0.3초) 상대 딱지 위로 내리친다(0.3~0.4초), 그다음 제자리
          var other = spots[who === 'me' ? 'op' : 'me'];
          var k = age < 300 ? age / 300 : age < 420 ? 1 : Math.max(0, 1 - (age - 420) / 300);
          x = sp.x + (other.x - sp.x) * Math.min(1, k * 1.1) * (age < 420 ? 1 : k);
          var lift = age < 300 ? Math.sin(age / 300 * Math.PI / 2) * 46 : age < 360 ? 46 - (age - 300) / 60 * 46 : 0;
          yy = sp.y + (other.y - sp.y) * (age < 420 ? Math.min(1, k) : k) - lift;
        }
        if (target) {
          if (a.flip) {
            // 뒤집힘: 0.38초부터 튀어 올라 세로로 돈다
            var fa = calm ? 1 : Math.max(0, Math.min(1, (age - 380) / 520));
            scaleY = Math.cos(fa * Math.PI);
            back = fa > 0.5 ? !st.flip[who] : st.flip[who];
            yy -= calm ? 0 : Math.sin(fa * Math.PI) * 26;
          } else if (!calm && age > 380 && age < 640) {
            x += Math.round(Math.sin(age * 0.2) * 2);
          }
        }
        // 그림자
        R(g, x - 22, sp.y + 22, 44, 4, 'rgba(43,33,64,.28)');
        g.save(); g.translate(x, yy); g.scale(1, Math.max(0.08, Math.abs(scaleY)));
        ddakji(g, 0, 0, size, c, back);
        g.restore();
      });
      // 내리친 자리의 먼지
      if (a && age > 380 && age < 900 && !calm) {
        var tgt = spots[a.by === st.me.id ? 'op' : 'me'], f = (age - 380) / 520;
        for (var i = 0; i < 8; i++) {
          var an = i / 8 * Math.PI * 2;
          R(g, tgt.x + Math.cos(an) * (26 + f * 14), tgt.y + 18 + Math.sin(an) * (6 + f * 4), 3, 2, 'rgba(255,246,220,' + (1 - f).toFixed(2) + ')');
        }
      }
      // 이름
      g.font = '12px Galmuri11, monospace'; g.textAlign = 'center'; g.fillStyle = INK;
      g.fillText(st.me.nick + ' (나)', spots.me.x, spots.me.y + 40);
      g.fillText(st.op.nick, spots.op.x, spots.op.y - 32);
    }
    el.hit.addEventListener('click', press);
    el.dlg.addEventListener('keydown', function (e) {
      if (e.code === 'Space' || e.code === 'Enter') {
        if (e.target === el.close || e.target === el.again) return;
        e.preventDefault();
        if (!e.repeat) press();
      }
    });
    el.close.addEventListener('click', function () { el.dlg.close(); });
    el.again.addEventListener('click', function () { if (st && !st.live) practice(st.me); });
    el.dlg.addEventListener('close', function () {
      if (el.dlg.open) return;   // 닫힘 알림이 늦게 와서 그사이 새 판이 열렸으면 그대로 둔다
      cancelAnimationFrame(raf); raf = 0;
      if (st && st.live && !st.ended) env.send('dj_quit', {});
      st = null;
    });
    function practice(me) {
      var bot = { id: 'bot', nick: '띵봇', col: 'blue' };
      begin({ live: false, me: me, op: bot, turn: Math.random() < 0.5 ? me.id : bot.id, zone: newZone(), n: 0, max: RULE.throws, ttl: RULE.turn });
    }
    return {
      start: function (m, me, op) { begin({ live: true, id: m.id, me: me, op: op, turn: m.turn, zone: m.zone, n: m.n, max: m.max, ttl: m.ttl }); },
      result: function (res) { if (st && st.live && (!res.id || res.id === st.id)) result(res); },
      end: function (msg) { if (st && st.live && (!msg.id || msg.id === st.id)) end(msg); },
      practice: practice,
      active: function () { return !!st; },
      live: function () { return !!(st && st.live); },
      _state: function () { return st; },
      _press: press
    };
  }

  return { RULE: RULE, judge: judge, nearFountain: nearFountain, gun: gun, shot: shot, hp: hp, drip: drip, ko: ko, dizzy: dizzy, shield: shield, crown: crown, ddakji: ddakji, createDdakji: createDdakji };
})();
