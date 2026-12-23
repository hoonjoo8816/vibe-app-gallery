/* 바이브코딩 놀이공원: 동물 캐릭터로 걸어 다니며 친구들의 가판대(학생 앱)를 둘러보는 화면.
   지도와 그림은 world.js, 점검 규칙은 checks.js, 친구들과 함께 보기는 실시간 방(config.js의 PARK_LIVE). */
(function () {
  'use strict';

  const W = window.ParkWorld, C = window.GalleryChecks, PI = window.PixelIcons, T = W.T;
  const API = String(window.GALLERY_API || '').trim();
  const LIVE = String(window.PARK_LIVE || '').trim();
  const EMOTES = ['👋', '👍', '❤️', '😂', '🎉', '😮'];
  const STICKERS = [{ kind: 'idea', icon: 'bulb', label: '아이디어' }, { kind: 'useful', icon: 'tools', label: '쓸모' }, { kind: 'design', icon: 'palette', label: '디자인' }];
  const NAMES = ['솜사탕', '팝콘', '츄러스', '풍선', '롤리팝', '젤리', '마카롱', '구름빵', '별사탕', '와플'];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer: coarse)');

  /* ───────── 작은 도구 ───────── */

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function el(tag, attrs) {
    const n = document.createElement(tag);
    if (attrs) for (const k of Object.keys(attrs)) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k === 'style') n.style.cssText = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (let i = 2; i < arguments.length; i++) {
      const kid = arguments[i];
      (Array.isArray(kid) ? kid : [kid]).forEach((x) => { if (x != null && x !== false) n.append(x); });
    }
    return n;
  }
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 안 됨 */ } }
  };
  // 읽기(목록·앱·그림)는 Cloudflare 읽기 보관소(GALLERY_READ)에 먼저 묻는다. 구글 서버보다 빠르고, 한꺼번에 몰려도 버틴다.
  // 보관소가 막혀 있으면(학교망 차단 등) 이 탭에서는 구글로 바로 묻는다. 보관소가 바쁘다고 하면 이번만 구글로 묻는다.
  const READ = String(window.GALLERY_READ || '').trim();
  const READS = { list: 1, app: 1, thumbs: 1 };
  const readOff = () => { try { return sessionStorage.getItem('vg:read-off') === '1'; } catch (e) { return false; } };
  const markReadOff = () => { try { sessionStorage.setItem('vg:read-off', '1'); } catch (e) { /* 저장 안 됨 */ } };
  async function viaRead(params) {
    if (!READ || !API || !READS[params.a] || readOff()) return null;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 30000);
    try {
      const res = await fetch(READ + (READ.indexOf('?') >= 0 ? '&' : '?') + new URLSearchParams(params), { signal: ctl.signal, credentials: 'omit' });
      if (res.status === 502) return null;
      if (!res.ok) { markReadOff(); return null; }
      const j = await res.json();
      return j && typeof j === 'object' ? j : null;
    } catch (e) {
      if (!e || e.name !== 'AbortError') markReadOff();
      return null;
    } finally { clearTimeout(timer); }
  }
  // 올리기·고치기·지우기 뒤: 보관소의 목록과 그 앱을 비워 바로 보이게 한다
  function dropRead(id) {
    if (!READ || readOff()) return;
    try { fetch(READ + (READ.indexOf('?') >= 0 ? '&' : '?') + 'a=drop' + (id ? '&id=' + encodeURIComponent(id) : ''), { credentials: 'omit', keepalive: true }).catch(() => {}); } catch (e) { /* 무시 */ }
  }
  async function get(params) {
    if (!API) return { ok: false, setup: true };
    const fast = await viaRead(params);
    if (fast) return fast;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 30000);
    try {
      const res = await fetch(API + (API.indexOf('?') >= 0 ? '&' : '?') + new URLSearchParams(params), { signal: ctl.signal, redirect: 'follow', credentials: 'omit' });
      const j = await res.json();
      return j && typeof j === 'object' ? j : { ok: false, why: '서버 답을 읽지 못했어요.' };
    } catch (e) {
      return { ok: false, net: true, why: '놀이공원 서버와 연결이 잘 안 돼요. 잠시 뒤 다시 들어와 주세요.' };
    } finally { clearTimeout(timer); }
  }
  const isNew = (a) => a.at && Date.now() - a.at < 3 * 24 * 3600 * 1000;
  // 픽셀 아이콘 + 글. 글은 늘 글자 노드로만 넣는다. after면 아이콘을 글 뒤에 붙인다.
  function rich(node, icon, text, after) {
    const kids = [];
    if (icon && !after) kids.push(PI.el(icon), ' ');
    kids.push(text);
    if (icon && after) kids.push(' ', PI.el(icon));
    node.replaceChildren(...kids);
  }
  const appIcon = (a) => PI.ofEmoji(a && a.emoji, 'bulb');
  const zoneOf = (id) => W.ZONES.find((z) => z.id === id);

  /* ───────── 상태 ───────── */

  const view = $('#view'), vg = view.getContext('2d');
  const buf = document.createElement('canvas'), bg = buf.getContext('2d');
  const ground = W.ground();
  const S = {
    apps: [], bySpot: {}, reserved: new Set(), items: [], things: [], list: null, title: '바이브코딩 놀이공원',
    me: loadMe(),
    p: { x: W.SPAWN.x, y: W.SPAWN.y, dir: 3, walk: 0, moving: false },
    path: [], after: null, keys: new Set(), run: false,
    peers: new Map(), myId: null, bubbles: new Map(), emos: new Map(),
    near: null, hover: null, cam: { x: 0, y: 0, ready: false }, Z: 3, dpr: 1, u: 3,
    t: 0, last: performance.now(), appOpen: false, chatOk: false, chatHidden: store.get('vg:chat-hidden', false),
    force: false
  };
  // 열린 창이 있으면 걷기·단축키를 멈춘다. close 이벤트를 세지 않고 지금 열린 창을 바로 본다.
  Object.defineProperty(S, 'dialogs', { get: () => !!document.querySelector('dialog[open]') });
  window.Park = S;   // 시험·확인용
  // 놀이공원 NPC(방문객·꼬마 탐험대·띵봇·무대·풍선 아저씨). npc.js가 없어도 놀이공원은 그대로 돈다.
  const NPC = S.npc = window.ParkNPC ? window.ParkNPC.create({ apps: () => S.apps, bySpot: () => S.bySpot }) : null;
  S.balloon = '';
  // 미니게임(games.js): 물총싸움·딱지치기. 판정은 실시간 방이 하고, 여기서는 보여 주기만 한다.
  const G = window.ParkGames || null;
  S.games = null;            // 방이 알려 준 미니게임 켬/끔(null: 아직 모름·옛 서버)
  S.gun = { on: false, ammo: 0, hp: 3, last: 0, fillAt: 0 };
  S.ko = { ko: 0, dz: 0, sh: 0 };   // 내 기절·혼란·보호가 끝나는 때(performance.now)
  S.shots = []; S.drips = new Map(); S.crowns = new Map();

  function loadMe() {
    const m = store.get('vg:me', null);
    if (m && C.validAvatar(m.av) && W.CANDY[m.col] && C.cleanNick(m.nick)) return { av: Number(m.av), col: m.col, nick: C.cleanNick(m.nick), saved: true };
    const nick = NAMES[Math.floor(Math.random() * NAMES.length)] + (Math.floor(Math.random() * 90) + 10);
    return { av: Math.floor(Math.random() * 8), col: W.COLOR_KEYS[Math.floor(Math.random() * 6)], nick, saved: false };
  }

  /* ───────── 화면 크기·카메라 ───────── */

  function resize() {
    const r = view.getBoundingClientRect();
    S.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.width = Math.max(1, Math.round(r.width * S.dpr));
    view.height = Math.max(1, Math.round(r.height * S.dpr));
    const tiles = r.width < 700 ? 13 : r.width < 1100 ? 20 : 26;
    const target = Math.round(view.width/(T*tiles));
    S.Z = Math.max(2,Math.min(target,Math.floor(view.height/174)));
    S.portrait = r.width < 760 && r.height > r.width;
    S.u = S.Z / S.dpr;
    buf.width = Math.ceil(view.width / S.Z) + 2;
    buf.height = Math.ceil(view.height / S.Z) + 2;
    bg.imageSmoothingEnabled = false;
    S.cam.ready = false;
  }

  // 첫 캐릭터를 정한 뒤 한 번만 보여 준다. 서버 응답과 연결은 이 연출을 기다리지 않는다.
  let flight = null, introPending = !S.me.saved;
  function finishFlight() {
    introPending = false;
    flight = null;
    $('#skipFly').hidden = true;
  }
  function enterPark() {
    if (introPending && !reduce.matches && !S.pending && !S.path.length) {
      flight = { at: performance.now(), picture: null };
      $('#skipFly').hidden = false;
    }
    introPending = false;
    hintAgain();
  }
  function fly(now) {
    if (!flight) return false;
    const age = now - flight.at;
    if (age > 1750 || reduce.matches || S.dialogs || S.pending || S.keys.size) { finishFlight(); return false; }
    if (!S.items.length) return false;
    if (!flight.picture) {
      const picture=el('canvas',{width:ground.width,height:ground.height});
      const g=picture.getContext('2d');
      g.imageSmoothingEnabled=false; g.drawImage(ground,0,0);
      S.items.slice().sort((a,b)=>a.y-b.y).forEach(it=>it.draw(g,0,0,0,true));
      W.drawAvatar(g,S.p.x,S.p.y,S.me.av,S.me.col,S.p.dir,0);
      flight.picture=picture;
    }
    const map=flight.picture, f=clamp((age-330)/1420,0,1), k=f*f*(3-2*f);
    const start=Math.min(view.width/map.width,view.height/map.height);
    const zoom=start+(S.Z-start)*k;
    const left=(view.width-map.width*start)/2, top=(view.height-map.height*start)/2;
    vg.imageSmoothingEnabled=false;
    vg.fillStyle='#28565d'; vg.fillRect(0,0,view.width,view.height);
    vg.drawImage(map, left*(1-k)-S.cam.x*S.Z*k, top*(1-k)-S.cam.y*S.Z*k, map.width*zoom,map.height*zoom);
    return true;
  }
  $('#skipFly').addEventListener('click', () => { finishFlight(); view.focus(); });
  let hintTimer, zoneTimer, currentZone = '';
  function hintAgain() {
    clearTimeout(hintTimer);
    $('#hint').hidden = false;
    hintTimer=setTimeout(() => { $('#hint').hidden=true; },9500);
  }
  $('#helpDlg').addEventListener('close',hintAgain);
  function areaName() {
    const tx=S.p.x/T, ty=S.p.y/T;
    const zone=W.ZONES.find((z) => ty>=z.y0 && ty<z.y0+14 && (z.side==='left'?tx<31:tx>=35));
    const id=zone?.id || (ty>=35 && tx>=35?'광장':'');
    if (currentZone===id) return;
    currentZone=id; clearTimeout(zoneTimer);
    const node=$('#zoneName');
    node.hidden=!id;
    if (id) {
      rich(node,zone?.icon || 'balloon',zone ? id+' · '+zone.name : '정문 광장');
      zoneTimer=setTimeout(()=>{node.hidden=true;},1900);
    }
  }
  function camera(dt) {
    const vw = view.width / S.Z, vh = view.height / S.Z, mw = W.W * T, mh = W.H * T;
    const tx = vw >= mw ? (mw - vw) / 2 : clamp(S.p.x - vw / 2, 0, mw - vw);
    // 첫 줄의 안내가 도구 뒤에 숨지 않게 위쪽에 숲을, 정문 아래에 물가를 보인다.
    const headroom=Math.min(62,Math.ceil(109/S.u));
    const footroom=S.portrait ? Math.min(126,Math.ceil(206/S.u)) : 0;
    const center=vh*.5+(window.innerHeight<560?22/S.u:0);
    const ty=vh>=mh?(mh-vh)/2:clamp(S.p.y-12-center,-headroom,mh-vh+footroom);
    if (!S.cam.ready || reduce.matches) { S.cam.x = tx; S.cam.y = ty; S.cam.ready = true; return; }
    const k = 1 - Math.exp(-dt * 9);
    S.cam.x += (tx - S.cam.x) * k;
    S.cam.y += (ty - S.cam.y) * k;
  }

  /* ───────── 장면 ───────── */

  function build(apps) {
    S.apps = apps;
    const reserved = new Set((S.list && S.list.taken) || []);
    const sc = W.scene(apps, { reserved, focus: (id) => S.near?.spot?.id === id || S.hover?.spot?.id === id });
    S.items = sc.items;
    if (flight) flight.picture=null;
    S.bySpot = sc.bySpot;
    S.reserved = new Set([...reserved].filter((id) => !S.bySpot[id]));
    S.things = W.SPOTS.map((s) => ({ kind: 'stall', spot: s, fx: s.fx, fy: s.fy, box: [s.x, s.y - 22, s.x + 48, s.y + 48] }))
      .concat([{ kind: 'booth', fx: W.BOOTH.fx, fy: W.BOOTH.fy, box: [W.BOOTH.x, W.BOOTH.y - 22, W.BOOTH.x + 48, W.BOOTH.y + 48] },
        { kind: 'board', fx: W.BOARD.fx, fy: W.BOARD.fy, box: [W.BOARD.tx * T, W.BOARD.ty * T, W.BOARD.tx * T + 32, W.BOARD.ty * T + 32] }]
        .concat(G ? [{ kind: 'water', fx: W.WATER.fx, fy: W.WATER.fy, box: [W.WATER.x - 2, W.WATER.y - 12, W.WATER.x + 34, W.WATER.y + 34] }] : []))
      .concat(W.SIGNS.map((sg) => ({ kind: 'sign', sign: sg, fx: sg.fx, fy: sg.fy, box: [sg.tx * T - 4, sg.ty * T - 14, sg.tx * T + 18, sg.ty * T + 16] })));
    drawMiniBase();
    fillFind();
  }

  function playerItem(who) {
    return {
      y: who.ry != null ? who.ry : who.y,
      draw(g, ox, oy) {
        const x = Math.round(who.rx != null ? who.rx : who.x), y = Math.round(who.ry != null ? who.ry : who.y);
        g.fillStyle = 'rgba(43,33,64,0.25)';
        g.fillRect(x - ox - 5, y - oy - 1, 10, 2); g.fillRect(x - ox - 4, y - oy, 8, 1);
        const step = who.moving ? [1, 0, 2, 0][Math.floor(who.walk / 7) % 4] : 0;
        const now = performance.now(), gx = x - ox, gy = y - oy, calm = reduce.matches, knocked = G && who.ko > now;
        if (G && who.g && who.dir === 3) G.gun(g, gx, gy, 3);
        W.drawAvatar(g, gx, gy, who.av, who.col, who.dir || 0, knocked ? 0 : step);
        if (who.balloon && NPC) window.ParkNPC.drawBalloon(g, x - ox, y - oy, who.balloon, S.t, reduce.matches, who.dir === 1);
        if (G) {
          if (who.g && who.dir !== 3) G.gun(g, gx, gy, who.dir || 0);
          const dr = S.drips.get(who.id);
          if (dr && now >= dr) G.drip(g, gx, gy, now - dr, calm);
          if (knocked) G.ko(g, gx, gy, S.t, calm);
          else if (who.dz > now) G.dizzy(g, gx, gy, S.t, calm);
          else if (who.sh > now) G.shield(g, gx, gy, S.t, calm);
          if (who.g) G.hp(g, gx, gy, knocked ? 0 : who.hp > 0 ? who.hp : G.RULE.hp);
          if ((S.crowns.get(who.id) || 0) > now) G.crown(g, gx, gy - (who.g ? 7 : 0), S.t, calm);
        }
      }
    };
  }

  function render() {
    const ox = Math.floor(S.cam.x), oy = Math.floor(S.cam.y), bw = buf.width, bh = buf.height;
    const calm = reduce.matches, t = calm ? 0 : S.t;
    bg.fillStyle = '#3f9a4f';
    bg.fillRect(0, 0, bw, bh);
    W.border(bg,ox,oy);
    bg.drawImage(ground, -ox, -oy);
    if (!calm) W.clouds(bg,ox,oy,t);
    const vis = [];
    for (const it of S.items) {
      const b = it.box;
      if (!b || (b[2] >= ox && b[0] <= ox + bw && b[3] >= oy && b[1] <= oy + bh)) vis.push(it);
    }
    if (NPC) for (const it of NPC.items()) {
      const b = it.box;
      if (b[2] >= ox && b[0] <= ox + bw && b[3] >= oy && b[1] <= oy + bh) vis.push(it);
    }
    S.peers.forEach((p) => vis.push(playerItem(p)));
    vis.push(playerItem(Object.assign({}, S.me, S.p, { balloon: S.balloon, id: S.myId || 'me', g: S.gun.on, hp: S.gun.hp, ko: S.ko.ko, dz: S.ko.dz, sh: S.ko.sh })));
    vis.sort((a, b) => a.y - b.y);
    for (const it of vis) {
      const fade=it.kind==='over' && Math.abs(S.p.x-W.SPAWN.x)<60 && S.p.y>709 && S.p.y<774;
      if (fade) bg.globalAlpha=.35;
      it.draw(bg, ox, oy, t, calm);
      if (fade) bg.globalAlpha=1;
    }
    W.nature(bg,ox,oy,t,calm);
    if (G && S.shots.length) { const ns = performance.now(); S.shots = S.shots.filter((s) => G.shot(bg, ox, oy, s, ns, calm)); }
    // 가까운 가판대 표시: 통통 튀는 화살표
    const n = S.near;
    if (n) {
      const ax = Math.round(n.fx) - ox, ay = Math.round(n.kind === 'stall' ? n.spot.y - 2 : n.box[1] + 4) - oy + (calm ? 0 : Math.round(Math.sin(S.t * 6) * 1.5));
      bg.fillStyle = W.INK; bg.fillRect(ax - 4, ay - 6, 9, 4); bg.fillRect(ax - 3, ay - 2, 7, 1); bg.fillRect(ax - 2, ay - 1, 5, 1); bg.fillRect(ax - 1, ay, 3, 1);
      bg.fillStyle = '#ffcf33'; bg.fillRect(ax - 3, ay - 5, 7, 2); bg.fillRect(ax - 2, ay - 3, 5, 1); bg.fillRect(ax - 1, ay - 2, 3, 1);
    }
    vg.imageSmoothingEnabled = false;
    vg.clearRect(0, 0, view.width, view.height);
    const fx = Math.round((S.cam.x - ox) * S.Z), fy = Math.round((S.cam.y - oy) * S.Z);
    vg.drawImage(buf, 0, 0, bw, bh, -fx, -fy, bw * S.Z, bh * S.Z);
    labels();
  }

  /* ───────── 글자(말풍선·이름표): 화면 해상도로 또렷하게 ───────── */

  const sx = (wx) => Math.round((wx - S.cam.x) * S.Z);
  const sy = (wy) => Math.round((wy - S.cam.y) * S.Z);
  const dp = (css) => Math.round(css * S.dpr);
  const FONT = 'Galmuri11, "Pretendard Variable", Pretendard, sans-serif';
  const font = (css, bold) => (bold ? '700 ' : '') + dp(css) + 'px ' + FONT;
  const wrapCache = new Map();
  function wrap(text, maxW, f, lines) {
    const key = f + '|' + maxW + '|' + lines + '|' + text;
    if (wrapCache.has(key)) return wrapCache.get(key);
    vg.font = f;
    const out = [];
    let cur = '';
    for (const ch of Array.from(text)) {
      if (vg.measureText(cur + ch).width > maxW && cur) {
        out.push(cur);
        cur = ch === ' ' ? '' : ch;
        if (out.length === lines) break;
      } else cur += ch;
    }
    if (out.length < lines && cur) out.push(cur);
    else if (out.length === lines && cur) out[lines - 1] = out[lines - 1].replace(/.$/, '…');
    if (wrapCache.size > 400) wrapCache.clear();
    wrapCache.set(key, out);
    return out;
  }
  function roundRect(x, y, w, h, r) {
    vg.beginPath();
    vg.moveTo(x + r, y); vg.arcTo(x + w, y, x + w, y + h, r); vg.arcTo(x + w, y + h, x, y + h, r);
    vg.arcTo(x, y + h, x, y, r); vg.arcTo(x, y, x + w, y, r); vg.closePath();
  }
  // 글자 크기: 지도를 크게 볼수록(S.u = 지도 1픽셀이 화면에서 차지하는 CSS 픽셀) 글자도 함께 키운다
  const fsz = (k, lo, hi) => clamp(Math.round(S.u * k), lo, hi);
  const SZ = {
    bubble: () => fsz(4.6, 12, 18),   // 말풍선
    plate: () => fsz(4.2, 11, 16),    // 구역 표지판·무대 간판
    name: () => fsz(3.9, 10, 15),     // 이름표
    sign: () => fsz(3.4, 10, 13)      // 가판대 간판 글자
  };
  // 아이콘 한 칸의 크기(정수 배율이라 또렷하다): 글자 크기와 비슷하게 맞춘다
  const ik = (size) => Math.max(1, Math.round(size * S.dpr * 1.1 / PI.SIZE));
  // 말풍선: (x, y)는 꼬리 끝(화면 좌표). o.icon은 마지막 줄 끝에 붙는 픽셀 아이콘.
  // 앞에서 예약한 작품과 내 이름표의 자리를 뒤의 말풍선이 덮지 않도록 한다.
  const slots = [];
  function reserve(x,y,w,h,important) {
    if (!important && slots.some((a)=>x<a.r && x+w>a.l && y<a.b && y+h>a.t)) return false;
    const m=dp(4); slots.push({l:x-m,r:x+w+m,t:y-m,b:y+h+m});
    return true;
  }
  function bubble(x, y, text, o) {
    o = o || {};
    const size = o.size || SZ.bubble();
    const f = font(size);
    const pad = dp(Math.round(size * 0.45)), lh = dp(size + 4), maxW = dp(o.maxW || size * 11);
    const lines = wrap(text, maxW, f, o.lines || 2);
    vg.font = f;
    const k = ik(size), iw = o.icon ? PI.SIZE * k + dp(4) : 0;
    const widths = lines.map((l) => vg.measureText(l).width);
    widths[widths.length - 1] += iw;
    const w = Math.max(...widths) + pad * 2, h = lines.length * lh + pad * 2 - dp(4);
    const bx = Math.round(x - w / 2), by = Math.round(y - h - dp(6));
    const extra = o.tag ? dp(12) : 0;
    if (!reserve(bx,by-extra,w,h+extra+dp(6),o.important)) return {x:bx,y,w:0,h:0};
    vg.fillStyle = W.INK;
    roundRect(bx - dp(2), by - dp(2), w + dp(4), h + dp(4), dp(7)); vg.fill();
    vg.beginPath(); vg.moveTo(x - dp(7), by + h); vg.lineTo(x, y + dp(1)); vg.lineTo(x + dp(7), by + h); vg.fill();
    vg.fillStyle = o.bg || '#ffffff';
    roundRect(bx, by, w, h, dp(5)); vg.fill();
    vg.beginPath(); vg.moveTo(x - dp(5), by + h - dp(1)); vg.lineTo(x, y - dp(2)); vg.lineTo(x + dp(5), by + h - dp(1)); vg.fill();
    vg.fillStyle = o.color || W.INK;
    vg.textAlign = 'left'; vg.textBaseline = 'top';
    lines.forEach((l, i) => {
      const lx = Math.round(bx + (w - widths[i]) / 2), ly = by + pad + i * lh;
      vg.fillText(l, lx, ly);
      if (o.icon && i === lines.length - 1) PI.draw(vg, o.icon, lx + widths[i] - PI.SIZE * k, Math.round(ly + (dp(size) - PI.SIZE * k) / 2), k);
    });
    if (o.tag) {
      const ts = Math.max(9, Math.round(size * 0.66)), th = dp(ts + 5);
      vg.font = font(ts, true);
      const tw = vg.measureText(o.tag).width + dp(8), tx = bx + w - tw + dp(6), ty = by - Math.round(th * 0.65);
      vg.fillStyle = W.INK; roundRect(tx - dp(1), ty - dp(1), tw + dp(2), th + dp(2), dp(5)); vg.fill();
      vg.fillStyle = '#ffcf33'; roundRect(tx, ty, tw, th, dp(4)); vg.fill();
      vg.fillStyle = W.INK; vg.textBaseline = 'middle';
      vg.fillText(o.tag, tx + dp(4), ty + th / 2 + dp(1));
    }
    vg.textAlign = 'center';
    return { x: bx, y: by, w, h };
  }
  // 이름표·표지판: (x, y)는 가운데 위(o.up이면 가운데 아래). o.icon은 글 앞의 픽셀 아이콘.
  function plate(x, y, text, o) {
    o = o || {};
    const size = o.size || SZ.plate();
    vg.font = font(size, o.bold);
    const k = ik(size), iw = o.icon ? PI.SIZE * k + dp(4) : 0;
    const tw = vg.measureText(text).width, w = tw + iw + dp(Math.round(size * 0.8)), h = dp(size + Math.round(size * 0.6));
    const bx = Math.round(x - w / 2), by = Math.round(o.up ? y - h : y);
    if (!reserve(bx,by,w,h,o.important)) return;
    vg.fillStyle = W.INK; roundRect(bx - dp(2), by - dp(2), w + dp(4), h + dp(4), dp(6)); vg.fill();
    vg.fillStyle = o.bg || '#fff6e4'; roundRect(bx, by, w, h, dp(4)); vg.fill();
    const lx = Math.round(x - (tw + iw) / 2);
    if (o.icon) PI.draw(vg, o.icon, lx, Math.round(by + (h - PI.SIZE * k) / 2), k);
    vg.fillStyle = o.color || W.INK; vg.textAlign = 'left'; vg.textBaseline = 'middle';
    vg.fillText(text, lx + iw, by + h / 2 + dp(1));
    vg.textAlign = 'center';
  }
  function onScreen(wx, wy, m) {
    const x = (wx - S.cam.x) * S.Z, y = (wy - S.cam.y) * S.Z;
    m = (m || 40) * S.Z;
    return x > -m && y > -m && x < view.width + m && y < view.height + m;
  }

  function labels() {
    const u = S.u;
    vg.textAlign = 'center';
    slots.length=0;
    S.billboard=null;
    // 가판대
    const nearSpot = S.near && S.near.kind === 'stall' ? S.near.spot.id : '';
    const hoverSpot = S.hover && S.hover.kind === 'stall' ? S.hover.spot.id : '';
    // 가판대 앞에 누가 서 있으면 계산대 그림(간판 아이콘)을 그리지 않는다(캐릭터를 가리지 않게)
    const feet = [[S.p.x, S.p.y]];
    S.peers.forEach((p) => feet.push([p.rx, p.ry]));
    const later = [], chatter = [];
    const blocked = (s) => feet.some((f) => Math.abs(f[0] - (s.x + 24)) < 16 && f[1] > s.y + 30 && f[1] < s.y + 66);
    const stallW = Math.min(4 * T * u - 18, SZ.bubble() * 13);
    W.SPOTS.forEach((s) => {
      if (!onScreen(s.x + 24, s.y + 24, 60)) return;
      const app = S.bySpot[s.id];
      const cx = sx(s.x + 24);
      vg.textBaseline = 'middle';
      if (app) {
        if (!blocked(s)) {
          const k = Math.max(1, Math.round(S.Z * 0.6)), n = PI.SIZE * k;
          PI.draw(vg, PI.ofEmoji(app.emoji, 'bulb'), cx - n / 2, sy(s.y + 41) - n / 2, k);
        }
        // 가까이 가거나 마우스를 올리면 말풍선이 앱 이름으로 바뀐다
        const focus = nearSpot === s.id || hoverSpot === s.id;
        const text = focus ? (app.title || '앱') + ' · ' + app.nick : app.shout || app.title;
        const o = { maxW: stallW, tag: isNew(app) ? 'NEW' : '', bg: focus ? '#fff0a6' : '#ffffff' };
        if (focus) later.push([cx, sy(s.y - 5), text, o]);
        else if (!S.chatHidden) chatter.push([cx, sy(s.y + 2), text, o]);
      } else {
        vg.font = font(SZ.sign(), true); vg.fillStyle = '#a08a6a';
        const held = S.reserved.has(s.id);
        if (held) { vg.fillStyle=W.INK; vg.fillText('준비 중', cx, sy(s.y+22)); }
        if (nearSpot === s.id || hoverSpot === s.id) later.push([cx, sy(s.y + 2), s.id + (held ? ' · 준비 중' : ' · 여기에 가판대 세우기'), { maxW: stallW, bg: '#fff0a6' }]);
      }
    });
    if (nearSpot && later.length>1) {
      const active=sx(W.SPOT[nearSpot].cx);
      later.sort((a,b)=>Number(b[0]===active)-Number(a[0]===active));
    }
    later.forEach(([x,y,text,options]) => {
      const half=dp((options.maxW || stallW)/2+10);
      bubble(clamp(x,half,view.width-half),y,text,options);
    });
    // 친구들과 나: 이름표, 말풍선, 표정
    const now = performance.now();
    const people = [];
    S.peers.forEach((p) => people.push({ id: p.id, nick: p.nick, x: p.rx, y: p.ry, st: p.st, tch: p.tch, me: false, g: p.g }));
    people.push({ id: S.myId || 'me', nick: S.me.nick, x: S.p.x, y: S.p.y, st: S.appOpen ? 1 : 0, tch: S.teacher, me: true, g: S.gun.on });
    people.sort((a,b)=>Number(b.me)-Number(a.me) || Number(b.tch)-Number(a.tch)).forEach((p) => {
      if (!onScreen(p.x, p.y)) return;
      const x = sx(p.x);
      if (p.me) reserve(x-9*S.Z,sy(p.y-22),18*S.Z,21*S.Z,true);
      plate(x, sy(p.y + 2), p.nick, { size: SZ.name(), icon: p.tch ? 'star' : p.st === 2 ? 'ddakji' : p.st ? 'game' : p.g ? 'watergun' : '', bg: p.me ? '#ffcf33' : p.tch ? '#ffc4d7' : '#ffffff', bold: p.me || p.tch, important: p.me });
      const b = S.bubbles.get(p.id);
      let top = sy(p.y - (p.g ? 33 : 24));
      if (b && b.until > now && !S.chatHidden) top = bubble(x, top, b.text, { lines: 3 }).y - dp(2);
      const e = S.emos.get(p.id), name = e && e.until > now ? PI.ofEmoji(e.e) : '';
      if (name) {
        const rise = reduce.matches ? 0 : Math.round((1 - (e.until - now) / 2200) * dp(10));
        const k = Math.max(2, Math.round(S.Z * 0.6)), n = PI.SIZE * k;
        PI.draw(vg, name, x - n / 2, top - n - rise, k);
      }
    });
    // 구역 표지판(정문 간판은 world.js가 픽셀 글자로 그린다)
    W.SIGNS.forEach((sg) => {
      if (!onScreen(sg.tx * T, sg.ty * T)) return;
      const z = sg.zone;
      plate(sx(sg.tx * T + (z.side==='left'?-9:24)), sy(sg.ty * T - 13) - dp(1), z.id + ' ' + z.name, { icon: z.icon, bg: z.col === '#9a6bff' ? '#cdc0ff' : z.col, color: W.INK, bold: true, up: true });
    });
    // 접수처·안내판
    if (onScreen(W.BOOTH.x, W.BOOTH.y)) {
      if (!S.chatHidden && S.list?.upload) bubble(sx(W.BOOTH.x + 24), sy(W.BOOTH.y + 1), '가판대 세우러 오세요!', { bg: '#fff0a6' });
      vg.font = font(SZ.sign(), true); vg.fillStyle = W.INK; vg.textBaseline = 'middle';
      vg.fillText('접수처', sx(W.BOOTH.x + 24), sy(W.BOOTH.y + 40.5));
    }
    if (G && onScreen(W.WATER.x, W.WATER.y)) plate(sx(W.WATER.x + 16), sy(W.WATER.y - 12), S.games === false ? '물총 대여소 · 쉬는 중' : '물총 대여소', { icon: 'watergun', bg: '#c9efff', bold: true, up: true });
    if (onScreen(W.BOARD.tx*T,W.BOARD.ty*T)) {
      const a = S.apps.length ? S.apps[(reduce.matches ? 0 : Math.floor(S.t/5)) % S.apps.length] : null;
      const title = a ? a.spot+' · '+a.title : !S.list ? '놀이공원 안내판' : S.list.upload===false ? '지금은 관람 시간이에요' : '첫 가판대를 세워 보세요';
      const size=SZ.plate(), x=sx(W.BOARD.tx*T+16), y=sy(W.BOARD.ty*T+18);
      const box=bubble(x,y,title,{icon:a?appIcon(a):'tent',size,maxW:size*11,bg:'#362952',color:'#ffed96'});
      if (box.w) S.billboard={...box,spot:a?.spot};
    }
    chatter.forEach((b) => bubble(...b));
    // NPC: 이름표(하늘색), 혼잣말(「말풍선 숨기기」면 숨김), 무대 간판
    if (NPC) NPC.labels(S.t).forEach((l) => {
      if (!onScreen(l.x, l.y)) return;
      const x = sx(l.x);
      if (l.title) { plate(x, sy(l.y) - dp(4), l.title, { icon: l.icon, bg: '#ffcf33', bold: true, up: true }); return; }
      if (l.plate) plate(x, sy(l.y + 2), l.plate, { size: SZ.name(), icon: l.icon, bg: '#dff3ff' });
      if (l.bubble && !S.chatHidden) bubble(x, sy(l.y - l.top), l.bubble, { lines: 2, size: SZ.bubble() - 1, icon: l.sayIcon, bg: '#f2fbff' });
    });
  }

  /* ───────── 움직이기 ───────── */

  function hits(x, y) {
    const x0 = Math.floor((x - 5) / T), x1 = Math.floor((x + 4.99) / T), y0 = Math.floor((y - 6) / T), y1 = Math.floor((y - 0.01) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (W.blocked(tx, ty)) return true;
    return false;
  }
  function moveBy(dx, dy) {
    let moved = false;
    if (dx && !hits(S.p.x + dx, S.p.y)) { S.p.x += dx; moved = true; }
    if (dy && !hits(S.p.x, S.p.y + dy)) { S.p.y += dy; moved = true; }
    return moved;
  }
  const tileOf = (x, y) => ({ x: Math.floor(x / T), y: Math.floor((y - 3) / T) });
  function nearestFree(tx, ty) {
    if (!W.blocked(tx, ty)) return { x: tx, y: ty };
    for (let r = 1; r < 8; r++) {
      let best = null, bd = 1e9;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || W.blocked(tx + dx, ty + dy)) continue;
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = { x: tx + dx, y: ty + dy }; }
      }
      if (best) return best;
    }
    return null;
  }
  // 칸 단위 길 찾기(너비 우선). 가는 길은 칸 가운데를 차례로 밟는다.
  function walkTo(wx, wy, after) {
    finishFlight();
    const goal = nearestFree(Math.floor(wx / T), Math.floor(wy / T));
    const start = tileOf(S.p.x, S.p.y);
    if (!goal) return;
    const N = W.W * W.H, prev = new Int32Array(N).fill(-1), q = new Int32Array(N);
    const si = start.y * W.W + start.x, gi = goal.y * W.W + goal.x;
    let head = 0, tail = 0;
    q[tail++] = si; prev[si] = si;
    while (head < tail) {
      const i = q[head++];
      if (i === gi) break;
      const x = i % W.W, y = (i / W.W) | 0;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([ax, ay]) => {
        const nx = x + ax, ny = y + ay, ni = ny * W.W + nx;
        if (nx < 0 || ny < 0 || nx >= W.W || ny >= W.H || prev[ni] >= 0 || W.blocked(nx, ny)) return;
        prev[ni] = i; q[tail++] = ni;
      });
    }
    if (prev[gi] < 0) return;
    const pts = [];
    for (let i = gi; i !== si; i = prev[i]) pts.push({ x: (i % W.W + 0.5) * T, y: (((i / W.W) | 0) + 0.5) * T + 4 });
    pts.reverse();
    S.path = pts;
    S.after = after || null;
    if (!pts.length && after) { S.after = null; after(); }
  }
  function teleport(x, y, dir) {
    finishFlight();
    S.hover = null;
    S.p.x = x; S.p.y = y; S.p.dir = dir == null ? S.p.dir : dir;
    S.path = []; S.after = null; S.force = true; S.cam.ready = false;
  }

  function step(dt) {
    const k = S.keys, nowP = performance.now();
    let vx = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0), vy = (k.has('down') ? 1 : 0) - (k.has('up') ? 1 : 0);
    // 물총에 세 번 맞으면: 기절 중에는 못 걷고, 혼란 중에는 방향이 반대다
    if (S.ko.ko > nowP) { vx = 0; vy = 0; S.path = []; S.after = null; }
    else if (S.ko.dz > nowP) { vx = -vx; vy = -vy; S.path = []; S.after = null; }
    if (vx || vy) { S.path = []; S.after = null; }
    else if (S.path.length) {
      const w = S.path[0], dx = w.x - S.p.x, dy = w.y - S.p.y, d = Math.hypot(dx, dy);
      if (d < 1.5) {
        S.p.x = w.x; S.p.y = w.y; S.path.shift();
        if (!S.path.length && S.after) { const f = S.after; S.after = null; f(); }
      } else { vx = dx / d; vy = dy / d; }
    }
    const len = Math.hypot(vx, vy);
    if (len) {
      vx /= len; vy /= len;
      const sp = (S.run ? 120 : 80) * dt;
      const before = S.path.length ? Math.hypot(S.path[0].x - S.p.x, S.path[0].y - S.p.y) : Infinity;
      const mx = S.path.length ? Math.min(sp, before) : sp;
      const moved = moveBy(vx * mx, vy * mx);
      S.p.dir = Math.abs(vx) > Math.abs(vy) + 0.01 ? (vx < 0 ? 1 : 2) : (vy < 0 ? 3 : 0);
      S.p.moving = moved;
      if (moved) S.p.walk += mx;
      if (!moved && S.path.length) { S.path = []; S.after = null; }
    } else S.p.moving = false;
    // 가까운 가판대·표지판
    let best = null, bd = 1e9;
    for (const th of S.things) {
      const dx = Math.abs(th.fx - S.p.x), dy = Math.abs(th.fy - S.p.y);
      if (dx > 22 || dy > 15) continue;
      const d = dx * dx + dy * dy * 2;
      if (d < bd) { bd = d; best = th; }
    }
    // 가까운 친구: 딱지치기 도전(NPC보다 먼저)
    if (!best && G && S.myId && S.games) {
      S.peers.forEach((p) => {
        const dx = Math.abs(p.rx - S.p.x), dy = Math.abs(p.ry - S.p.y);
        if (dx > 22 || dy > 15) return;
        const d = dx * dx + dy * dy * 2;
        if (d < bd) { bd = d; best = peerThing(p); }
      });
    }
    if (!best && NPC) {
      for (const th of NPC.things()) {
        const dx = Math.abs(th.fx - S.p.x), dy = Math.abs(th.fy - S.p.y);
        if (dx > 22 || dy > 15) continue;
        const d = dx * dx + dy * dy * 2;
        if (d < bd) { bd = d; best = th; }
      }
    }
    if (best !== S.near) { S.near = best; showPrompt(); }
    // 물총을 든 채 분수 옆에 서면 물을 채운다(방이 위치를 확인한다)
    if (G && S.gun.on && S.gun.ammo < G.RULE.ammo && nowP - S.gun.fillAt > 900 && G.nearFountain(S.p.x, S.p.y)) { S.gun.fillAt = nowP; live.game({ t: 'fill' }); }
  }
  function peerThing(p) {
    const th = p.thing || (p.thing = { kind: 'peer', peer: p, fx: 0, fy: 0, box: [0, 0, 0, 0] });
    th.fx = p.rx; th.fy = p.ry; th.box = [p.rx - 9, p.ry - 30, p.rx + 9, p.ry + 2];
    return th;
  }
  function peerAt(pt) {
    if (!G || !S.myId || !S.games) return null;
    let hit = null;
    S.peers.forEach((p) => { if (pt.x >= p.rx - 9 && pt.x <= p.rx + 9 && pt.y >= p.ry - 24 && pt.y <= p.ry + 2 && (!hit || p.ry > hit.ry)) hit = p; });
    return hit;
  }

  function peersStep(dt) {
    const k = 1 - Math.exp(-dt * 10);
    const now = performance.now();
    S.peers.forEach((p) => {
      const dx = p.x - p.rx, dy = p.y - p.ry, d = Math.hypot(dx, dy);
      if (d > 160) { p.rx = p.x; p.ry = p.y; }
      else { p.rx += dx * k; p.ry += dy * k; }
      p.moving = (p.m && now - p.at < 400) || d > 1.5;
      if (p.moving) p.walk += Math.max(d * k, 60 * dt);
    });
  }

  /* ───────── 안내 글 ───────── */

  function showPrompt() {
    const box = $('#prompt'), n = S.near;
    if (!n || S.dialogs) { box.hidden = true; return; }
    let text = '', icon = '';
    if (n.kind === 'stall') {
      const app = S.bySpot[n.spot.id];
      text = app ? '「' + app.title + '」 가판대 보기' : n.spot.id + (S.reserved.has(n.spot.id) ? ' 준비 중인 자리' : ' 빈 자리 살펴보기');
      icon = app ? appIcon(app) : 'tent';
    } else if (n.kind === 'booth') { text = '가판대 접수처'; icon = 'tent'; }
    else if (n.kind === 'board') { text = '안내판 읽기'; icon = 'board'; }
    else if (n.kind === 'npc' || n.kind === 'stage') { const pr = NPC.prompt(n); text = pr.text; icon = pr.icon; }
    else if (n.kind === 'water') {
      text = !S.myId ? '물총 대여소 · 친구들과 연결되면 열려요' : S.games === false ? '물총 대여소 · 지금은 쉬는 중' : S.games == null ? '물총 대여소 · 준비 중' : S.gun.on ? '물총 돌려주기' : '물총 받기';
      icon = 'watergun';
    } else if (n.kind === 'peer') {
      const p = n.peer;
      text = p.st === 2 ? p.nick + ' 님은 딱지치기 중' : p.st ? p.nick + ' 님은 앱 구경 중' : p.nick + ' 님과 딱지치기';
      icon = 'ddakji';
    }
    else { text = n.sign.zone.name + ' 표지판'; icon = n.sign.zone.icon; }
    rich($('#promptText'), icon, text);
    box.hidden = false;
  }
  let toastTimer = 0;
  function toast(text, icon) {
    const t = $('#toast');
    rich(t, icon, text);
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 3800);
  }
  function notice(text, kind, icon) {
    const n = $('#notice');
    rich(n, icon, text);
    n.className = 'notice' + (kind ? ' ' + kind : '');
    n.hidden = !text;
  }

  /* ───────── 상호작용 ───────── */

  function interact(th) {
    th = th || S.near;
    if (!th) return;
    if (th.kind === 'stall') openStall(th.spot);
    else if (th.kind === 'booth') openDialog($('#boothDlg'));
    else if (th.kind === 'board') openDialog($('#helpDlg'));
    else if ((th.kind === 'npc' || th.kind === 'stage') && NPC) {
      const r = NPC.talk(th, S.t, S.p.x, S.p.y);
      if (r.bot) openBot();
      if (r.balloon) { S.balloon = r.balloon; toast('풍선을 받았어요! 들고 다니며 구경해요', 'balloon'); }
      if (r.cheer && !reduce.matches) S.emos.set(S.myId || 'me', { e: '💖', until: performance.now() + 1800 });
    } else if (th.kind === 'water') {
      if (!S.myId) toast('친구들과 연결되면 물총을 받을 수 있어요.', 'watergun');
      else if (S.games !== true) toast(S.games === false ? '선생님이 미니게임을 쉬게 했어요.' : '물총 대여소가 아직 준비 중이에요.', 'watergun');
      else live.game({ t: 'gun', on: S.gun.on ? 0 : 1 });
    } else if (th.kind === 'peer') {
      const p = th.peer;
      if (p.st) toast(p.nick + ' 님은 지금 ' + (p.st === 2 ? '딱지치기 중' : '앱 구경 중') + '이에요.', 'ddakji');
      else live.game({ t: 'dj_ask', id: p.id });
    } else if (th.kind === 'sign') {
      const z = th.sign.zone, used = W.SPOTS.filter((s) => s.zone === z.id && S.bySpot[s.id]).length;
      toast(z.id + ' ' + z.name + ' · 가판대 ' + C.PER_ZONE + '자리 중 ' + used + '곳에 친구들이 있어요', z.icon);
    }
  }
  function goAndOpen(th) {
    walkTo(th.fx, th.fy - 2, () => { S.p.dir = 3; interact(th); });
  }

  function openDialog(d) {
    if (d.open) return;
    S.keys.clear();
    d.showModal();
    showPrompt();
  }
  $$('dialog').forEach((d) => d.addEventListener('close', () => { showPrompt(); if (!S.dialogs) view.focus({ preventScroll: true }); }));
  $$('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));

  const thumbs = new Map();
  async function thumbOf(app) {
    const key = 'vg:t:' + app.id + ':' + app.ver;
    if (thumbs.has(key)) return thumbs.get(key);
    let data = null;
    try { data = sessionStorage.getItem(key); } catch (e) { /* 없음 */ }
    if (!data) {
      const r = await get({ a: 'thumbs', ids: app.id, v: app.ver });
      data = r.ok && r.thumbs ? r.thumbs[app.id] || '' : '';
      try { if (data) sessionStorage.setItem(key, data); } catch (e) { /* 가득 참 */ }
    }
    thumbs.set(key, data);
    return data;
  }

  function openStall(spot) {
    const d = $('#stallDlg'), app = S.bySpot[spot.id], z = zoneOf(spot.zone);
    rich($('#sZone'), z.icon, z.name + ' · ' + spot.id);
    d.dataset.app=app?.id || '';
    const badge = $('#sEmoji');
    const thumb = $('#sThumb');
    thumb.replaceChildren();
    if (app) {
      d.classList.remove('empty');
      badge.replaceChildren(PI.el(appIcon(app)));
      badge.style.setProperty('--bg', (W.CANDY[app.color] || W.CANDY.blue).light);
      $('#sTitle').textContent = app.title;
      $('#sBy').textContent = app.nick + ' · ' + app.cls;
      $('#sShout').textContent = '“' + (app.shout || app.title) + '”';
      $('#sShout').hidden = false;
      $('#sIntro').textContent = app.intro;
      $('#sCounts').replaceChildren(...STICKERS.map((s) => el('span', { class: 'count', 'aria-label': s.label + ' 스티커 ' + ((app.counts && app.counts[s.kind]) || 0) + '장' }, PI.el(s.icon), ' ' + ((app.counts && app.counts[s.kind]) || 0))));
      $('#sCounts').hidden = false;
      prefetchApp(app);
      const run = $('#sRun');
      // 새 창으로 여는 가판대: 친구 사이트를 새 탭으로 열고, 놀이공원에는 설명·스티커 창을 띄워 둔다
      const open = app.link ? C.checkLink(app.link) : null;
      run.hidden = !!(open && !open.ok);
      run.textContent = open ? '▶ 앱 써 보기 (새 창) ↗' : '▶ 앱 써 보기';
      run.onclick = () => {
        d.close();
        if (open && open.ok) window.open(open.url, '_blank', 'noopener,noreferrer');
        runApp(app, !!open);
      };
      $('#sOpenNote').hidden = !open;
      $('#sNew').hidden = !!open;
      $('#sNew').href = 'app.html?id=' + encodeURIComponent(app.id) + '&v=' + (app.ver || 0);
      $('#sBuild').hidden = true;
      thumb.hidden = !app.thumb;
      if (app.thumb) {
        thumb.append(el('span', { class: 'thumb-wait', text: '앱 첫 화면을 불러오는 중…' }));
        thumbOf(app).then((data) => {
          if (!d.open || d.dataset.app !== app.id) return;
          thumb.replaceChildren(data ? el('img', { src: data, alt: app.title + ' 첫 화면' }) : el('span', { class: 'thumb-wait', text: '그림이 없어요' }));
        });
      }
    } else {
      d.classList.add('empty');
      badge.replaceChildren(PI.el('tent'));
      badge.style.setProperty('--bg', '#fff6e4');
      const held = S.reserved.has(spot.id);
      $('#sTitle').textContent = spot.id + (held ? ' 준비 중' : ' 빈 자리');
      $('#sBy').textContent = held ? '친구가 가판대를 준비하고 있어요' : '아직 가판대가 없어요';
      $('#sShout').hidden = true;
      $('#sIntro').textContent = held ? '선생님이 앱을 확인하면 이 자리에 가판대가 서요. 다른 빈 자리를 찾아보세요.'
        : API ? '앱을 만들었다면 이 자리에 가판대를 세워 보세요. 친구들이 지나가다 들러서 써 볼 거예요!' : '놀이공원이 곧 문을 열어요. 선생님이 연결을 마치면 이 자리에 가판대를 세울 수 있어요.';
      $('#sCounts').hidden = true;
      $('#sRun').hidden = true;
      $('#sNew').hidden = true;
      $('#sOpenNote').hidden = true;
      thumb.hidden = true;
      const build = $('#sBuild');
      build.hidden = held || !API || (S.list && S.list.upload === false);
      build.href = 'upload.html?spot=' + spot.id;
    }
    openDialog(d);
  }

  // 가판대 창을 열면 앱 파일을 미리 받아 둔다. 「타 보기」로 연 앱 창(app.html)이 ParkPrefetch로 넘겨받는다.
  let pre = null;
  const PRE_MS = 120000;
  function prefetchApp(app) {
    if (!API || !app) return;
    if (pre && pre.id === app.id && pre.ver === app.ver && Date.now() - pre.at < PRE_MS) return;
    const p = get({ a: 'app', id: app.id, v: app.ver || 0 });
    pre = { id: app.id, ver: app.ver, at: Date.now(), p };
    p.then((r) => { if (!r || !r.ok) { if (pre && pre.p === p) pre = null; } });
  }
  window.ParkPrefetch = {
    take(id) { return pre && pre.id === id && Date.now() - pre.at < PRE_MS ? pre.p : null; }
  };

  function runApp(app, opened) {
    prefetchApp(app);
    const d = $('#appDlg'), f = $('#appFrame');
    rich($('#appTitle'), appIcon(app), app.title + ' · ' + app.nick);
    f.title = app.title + ' (학생 앱)';
    f.src = 'app.html?id=' + encodeURIComponent(app.id) + '&v=' + (app.ver || 0) + '&embed=1' + (opened ? '&opened=1' : '');
    S.appOpen = true;
    if (Music) Music.hold('app', true);
    live.status(1);
    openDialog(d);
    $('#appClose').focus();
  }
  $('#appDlg').addEventListener('close', () => { $('#appFrame').src = 'about:blank'; S.appOpen = false; if (Music) Music.hold('app', false); live.status(0); });
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data || e.data.vg !== 'close') return;
    if ($('#appDlg').open) $('#appDlg').close();
  });

  /* ───────── 띵봇의 추천 가판대: 스티커가 적은 가판대를 더 자주 골라 준다 ───────── */

  let botLast = '';
  const BOT_LINES = ['삐빅! 오늘은 이 가판대를 추천해요.', '삐빅! 제 기록에 따르면 이 가판대가 재밌어요.', '삐빅! 여기 들러 보면 좋겠어요.'];
  function pickBot() {
    const apps = S.apps.filter((a) => W.SPOT[a.spot]);
    const has = apps.length > 0;
    $('#botPick').hidden = !has; $('#botIntro').hidden = !has; $('#botGo').hidden = !has;
    $('#botNext').hidden = apps.length < 2; $('#botBuild').hidden = has;
    if (!has) { $('#botLine').textContent = '삐빅! 아직 가판대가 하나도 없어요. 첫 가판대의 주인공이 되어 볼래요?'; S.botPick = null; return; }
    const total = (a) => a.counts ? (a.counts.idea || 0) + (a.counts.useful || 0) + (a.counts.design || 0) : 0;
    const pool = apps.length > 1 ? apps.filter((a) => a.id !== botLast) : apps;
    const weights = pool.map((a) => 1 / (1 + total(a)));
    let r = Math.random() * weights.reduce((x, y) => x + y, 0), a = pool[0];
    for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) { a = pool[i]; break; } }
    botLast = a.id; S.botPick = a;
    $('#botLine').textContent = total(a) ? BOT_LINES[Math.floor(Math.random() * BOT_LINES.length)] : '삐빅! 아직 응원 스티커가 없는 가판대예요. 첫 응원을 남겨 볼까요?';
    $('#botEmoji').replaceChildren(PI.el(appIcon(a)));
    $('#botEmoji').style.setProperty('--bg', (W.CANDY[a.color] || W.CANDY.blue).light);
    $('#botApp').textContent = a.title;
    $('#botBy').replaceChildren(a.nick + ' · ', PI.el(zoneOf(a.spot[0]).icon), ' ' + a.spot);
    $('#botIntro').textContent = a.intro || '';
  }
  function openBot() { pickBot(); openDialog($('#botDlg')); ($('#botGo').hidden ? $('#botBuild') : $('#botGo')).focus(); }
  $('#botNext').addEventListener('click', pickBot);
  $('#botGo').addEventListener('click', () => { const a = S.botPick; $('#botDlg').close(); if (a) goTo(a.spot); });

  /* ───────── 가판대 찾기 ───────── */

  function fillFind() {
    const list = $('#findList'), q = $('#findQ').value.trim().toLowerCase();
    const apps = S.apps.filter((a) => W.SPOT[a.spot]).sort((a, b) => W.SPOTS.indexOf(W.SPOT[a.spot]) - W.SPOTS.indexOf(W.SPOT[b.spot]));
    const shown = apps.filter((a) => !q || (a.title + ' ' + a.nick + ' ' + a.intro + ' ' + a.cls + ' ' + a.spot).toLowerCase().indexOf(q) >= 0);
    list.replaceChildren(...shown.map((a) => el('li', null, el('button', { type: 'button', class: 'find-item', onclick: () => { $('#findDlg').close(); goTo(a.spot); } },
      el('span', { class: 'find-emoji', 'aria-hidden': 'true', style: '--bg:' + (W.CANDY[a.color] || W.CANDY.blue).light }, PI.el(appIcon(a))),
      el('span', { class: 'find-text' }, el('b', { text: a.title }), el('small', null, a.nick + ' · ' + a.cls + ' · ', PI.el(zoneOf(a.spot[0]).icon), ' ' + a.spot))))));
    const empty = W.SPOTS.length - Object.keys(S.bySpot).length - S.reserved.size;
    $('#findMsg').textContent = !apps.length ? (API ? '아직 세워진 가판대가 없어요. 첫 가판대를 세워 보세요!' : '곧 개장해요!')
      : !shown.length ? '찾는 가판대가 없어요. 다른 낱말로 찾아보세요.' : '가판대 ' + apps.length + '곳 · 빈 자리 ' + empty + '곳';
  }
  $('#findQ').addEventListener('input', fillFind);
  function goTo(spotId) {
    const s = W.SPOT[spotId];
    if (!s) return;
    teleport(s.fx, s.fy - 2, 3);
    if (!reduce.matches) S.emos.set(S.myId || 'me', { e: '✨', until: performance.now() + 1200 });
    openStall(s);
  }

  /* ───────── 내 캐릭터 ───────── */

  const meDraft = { av: S.me.av, col: S.me.col };
  function drawPreview(cv, av, col, scale) {
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    const sprite = W.avatar(av, col, 0, 0);
    g.drawImage(sprite, Math.round((cv.width - sprite.width * scale) / 2), Math.round((cv.height - sprite.height * scale) / 2), sprite.width * scale, sprite.height * scale);
  }
  function fillMe(first) {
    rich($('#meTitle'), first ? 'ticket' : 'paw', first ? '놀이공원 입장' : '내 캐릭터');
    rich($('#meGo'), first ? 'ferris' : '', first ? '입장하기' : '바꾸기', true);
    $('#meNick').value = S.me.nick;
    $('#meErr').textContent = '';
    meDraft.av = S.me.av; meDraft.col = S.me.col;
    paintMe();
  }
  function paintMe() {
    $$('#meAnimals button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.v) === meDraft.av)));
    $$('#meColors button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === meDraft.col)));
    $$('#meAnimals canvas').forEach((cv) => drawPreview(cv, Number(cv.dataset.v), meDraft.col, 2));
    drawPreview($('#mePreview'), meDraft.av, meDraft.col, 4);
  }
  W.ANIMALS.forEach((a, i) => {
    const cv = el('canvas', { width: 40, height: 50, 'data-v': i, 'aria-hidden': 'true' });
    $('#meAnimals').append(el('button', { type: 'button', 'data-v': i, 'aria-label': a.name, onclick: () => { meDraft.av = i; paintMe(); } }, cv, el('span', { text: a.name })));
  });
  W.COLOR_KEYS.forEach((k) => {
    $('#meColors').append(el('button', { type: 'button', 'data-v': k, 'aria-label': '옷 색 ' + k, style: '--c:' + W.CANDY[k].main, onclick: () => { meDraft.col = k; paintMe(); } }));
  });
  $('#meForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const nick = C.cleanNick($('#meNick').value);
    if (!nick) { $('#meErr').textContent = '별명은 한글·영문·숫자로 10자까지 써요. 실제 이름이나 거친 말은 쓰지 않아요.'; $('#meNick').focus(); return; }
    const first = !S.me.saved;
    S.me = { av: meDraft.av, col: meDraft.col, nick, saved: true };
    store.set('vg:me', { av: S.me.av, col: S.me.col, nick });
    $('#meDlg').close();
    $('#meIcon').replaceChildren(iconOf(S.me));
    if (first) { live.start(); enterPark(); setTimeout(openPending, 0); } else live.me();
  });
  function iconOf(me) {
    const cv = el('canvas', { width: 18, height: 24, class: 'me-icon', 'aria-hidden': 'true' });
    drawPreview(cv, me.av, me.col, 1);
    return cv;
  }
  $('#meBtn').addEventListener('click', () => { fillMe(false); openDialog($('#meDlg')); });
  // 처음 입장 창을 Esc로 닫아도 정해 둔 캐릭터로 입장한다
  $('#meDlg').addEventListener('cancel', (e) => { if (!S.me.saved) e.preventDefault(); });
  $('#meDlg').addEventListener('close', () => {
    if (S.me.saved) return;
    S.me.saved = true;
    store.set('vg:me', { av: S.me.av, col: S.me.col, nick: S.me.nick });
    live.start();
    enterPark();
    setTimeout(openPending, 0);
  });

  /* ───────── 대화 ───────── */

  function logLine(nick, text, kind, icon) {
    const log = $('#log');
    const tch = /(^| )tch( |$)/.test(kind || '');
    log.append(el('li', { class: kind || '' }, tch ? [PI.el(/(^| )ann( |$)/.test(kind) ? 'horn' : 'star'), ' '] : null, nick ? el('b', { text: nick }) : null, nick ? ' ' : null, el('span', { text: text }), icon ? [' ', PI.el(icon)] : null));
    while (log.children.length > 60) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }
  // 공지가 여러 줄이 되어도 선생님 판이 공지 아래에 놓이게 한다.
  function placePanel() {
    const bar=$('#annBar');
    const top=bar.hidden ? Math.max(78,$('.hud-top').getBoundingClientRect().bottom+10) : bar.getBoundingClientRect().bottom+12;
    document.body.style.setProperty('--panel-top',Math.ceil(top)+'px');
  }
  if (window.ResizeObserver) {
    const layout = new ResizeObserver(placePanel);
    layout.observe($('#annBar')); layout.observe($('.hud-top'));
  }
  window.addEventListener('resize',placePanel);
  placePanel();
  function chatUi(on, why) {
    S.chatOk = !!on;
    $('#chat').hidden = !S.myId;
    $('#chatToggle').hidden = !S.myId;
    $('#sayForm').hidden = !on;
    $('#chatOff').hidden = !!on || !S.myId;
    $('#chat').classList.toggle('paused',!on && !!S.myId);
    if (why) $('#chatOff').textContent = why;
  }
  $('#sayForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#say'), text = input.value.trim();
    if (!text) { input.blur(); return; }
    const r = C.cleanChat(text);
    if (!r.ok) { if (r.why) logLine('', r.why, 'note'); return; }
    live.say(text);
    input.value = '';
  });
  $('#say').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.target.blur(); view.focus({ preventScroll: true }); } e.stopPropagation(); });
  $('#chatHide').addEventListener('click', () => {
    S.chatHidden = !S.chatHidden;
    store.set('vg:chat-hidden', S.chatHidden);
    paintChatHide();
  });
  function paintChatHide() {
    $('#chatHide').setAttribute('aria-pressed', String(S.chatHidden));
    $('#chatHide').textContent = S.chatHidden ? '말풍선 보기' : '말풍선 숨기기';
    $('#chat').classList.toggle('quiet', S.chatHidden);
  }
  paintChatHide();
  EMOTES.forEach((e, i) => { const n = PI.ofEmoji(e, 'smile'); $('#emotes').append(el('button', { type: 'button', 'aria-label': '표정 ' + PI.label(n) + ' (숫자 ' + (i + 1) + ')', 'data-e': e, onclick: () => emote(e) }, PI.el(n))); });
  function emote(e) {
    if (S.myId) live.emo(e);
    else S.emos.set('me', { e, until: performance.now() + 2200 });
  }
  function foldChat(open) {
    const chat=$('#chat');
    chat.classList.toggle('open',open);
    chat.classList.toggle('folded',!open);
    for(const id of ['#chatToggle','#chatFold']) $(id).setAttribute('aria-expanded',String(open));
    $('#chatToggle').setAttribute('aria-label',open?'대화창 닫기':'대화창 열기');
    $('#chatFold span').textContent=open?'대화 접기':'대화 펼치기';
    if(open) $('#log').scrollTop=$('#log').scrollHeight;
  }
  for(const id of ['#chatToggle','#chatFold']) $(id).addEventListener('click',()=>foldChat($('#chat').classList.contains('folded')));
  if (window.visualViewport) {
    const adjust = () => {
      const v=window.visualViewport;
      const lift=Math.max(0,window.innerHeight-v.height-v.offsetTop);
      document.body.style.setProperty('--keyboard', lift+'px');
      document.body.classList.toggle('keyboard',lift>70);
    };
    window.visualViewport.addEventListener('resize',adjust);
    window.visualViewport.addEventListener('scroll',adjust);
  }

  /* ───────── 미니게임: 물총 칸·쏘기·딱지 (games.js) ───────── */

  const HINT0 = $('#hint').innerHTML;
  const HINT_GUN = '물총 쏘기 <kbd>Space</kbd> · 살펴보기 <kbd>E</kbd> · 이동 <kbd>←↑↓→</kbd>/<kbd>WASD</kbd> · 물 채우기: 분수 옆에 서기 · 그만하기: 「내려놓기」';
  function gunUi() {
    const on = !!(G && S.gun.on);
    $('#gunHud').hidden = !on;
    $('#shootBtn').hidden = !on;
    if (on) {
      const n = Math.max(0, S.gun.ammo), max = G.RULE.ammo, box = $('#gunAmmo');
      if (box.childElementCount !== max) box.replaceChildren(...Array.from({ length: max }, () => el('i')));
      Array.from(box.children).forEach((d, i) => d.classList.toggle('empty', i >= n));
      box.setAttribute('aria-label', '남은 물 ' + n + '발 / ' + max + '발');
      $('#gunHud').classList.toggle('dry', n === 0);
    }
    const h = $('#hint'), want = on ? HINT_GUN : HINT0;
    if (h.innerHTML !== want) { h.innerHTML = want; if (on) hintAgain(); }
    if (S.near && S.near.kind === 'water') showPrompt();
  }
  function gamesUi() {
    $('#gamesRow').hidden = S.games == null;
    $('#gamesLbl').textContent = S.games === false ? '미니게임 다시 열기' : '미니게임 멈추기';
    $('#gamesBtn').classList.toggle('yellow', S.games === false);
  }
  function shoot() {
    if (!G || !S.gun.on || !S.myId) return;
    const now = performance.now();
    if (S.ko.ko > now || now - S.gun.last < G.RULE.shotGap) return;
    if (S.gun.ammo <= 0) { toast('물이 없어요. 분수 옆에 서면 물이 차요.', 'drop'); return; }
    S.gun.last = now; S.gun.ammo--;
    gunUi();
    const sh = { x: Math.round(S.p.x), y: Math.round(S.p.y), d: S.p.dir, len: G.RULE.range, hit: '', at: now, mine: true };
    S.shots.push(sh);
    live.game({ t: 'shoot', d: sh.d, x: sh.x, y: sh.y });
  }
  $('#shootBtn').addEventListener('click', shoot);
  $('#gunDrop').addEventListener('click', () => { live.game({ t: 'gun', on: 0 }); view.focus({ preventScroll: true }); });
  // 딱지 도전 알림(모달이 아니라서 걷는 중에도 뜬다)
  let askTimer = 0, askFrom = '';
  function askShow(m) {
    if (DJ && DJ.active()) { live.game({ t: 'dj_no', id: m.from }); return; }
    askFrom = m.from;
    $('#djAskText').textContent = m.nick + ' 님이 딱지치기를 하자고 해요!';
    $('#djAsk').hidden = false;
    clearTimeout(askTimer);
    askTimer = setTimeout(askHide, Math.max(1000, (m.ttl || 15000) - 500));
  }
  function askHide() { clearTimeout(askTimer); $('#djAsk').hidden = true; askFrom = ''; }
  $('#djAskYes').addEventListener('click', () => { if (askFrom) live.game({ t: 'dj_yes', id: askFrom }); askHide(); view.focus({ preventScroll: true }); });
  $('#djAskNo').addEventListener('click', () => { if (askFrom) live.game({ t: 'dj_no', id: askFrom }); askHide(); view.focus({ preventScroll: true }); });
  const DJ = G ? G.createDdakji({ dlg: $('#djDlg'), view: $('#djView'), say: $('#djSay'), gauge: $('#djGauge'), zone: $('#djZone'), needle: $('#djNeedle'),
    time: $('#djTime'), left: $('#djLeft'), me: $('#djMe'), op: $('#djOp'), hit: $('#djHit'), again: $('#djAgain'), close: $('#djClose') },
  { send: (t, o) => live.game(Object.assign({ t }, o)), calm: () => reduce.matches, colors: (c) => W.CANDY[c] || W.CANDY.blue }) : null;
  window.ParkDJ = DJ;   // 시험·확인용
  $('#botDj').hidden = !DJ;
  $('#botDj').addEventListener('click', () => { $('#botDlg').close(); if (DJ) DJ.practice({ id: S.myId || 'me', nick: S.me.nick, col: S.me.col }); });
  function djStart(m) {
    askHide();
    $$('dialog[open]').forEach((d) => { if (d.id !== 'djDlg') d.close(); });
    const opId = m.a === S.myId ? m.b : m.a, op = S.peers.get(opId), mineA = m.a === S.myId;
    S.keys.clear();
    DJ.start(m, { id: S.myId, nick: S.me.nick, col: S.me.col },
      { id: opId, nick: op ? op.nick : mineA ? m.bn : m.an, col: op ? op.col : mineA ? m.bc : m.ac });
  }
  function gameMsg(m, now) {
    if (!G) return;
    if (m.t === 'gun') {
      if (m.id === S.myId) {
        const was = S.gun.on;
        S.gun.on = !!m.on; S.gun.hp = m.hp || G.RULE.hp;
        if (S.gun.on && !was) toast(coarse.matches ? '물총을 받았어요! 「쏘기」로 물총 든 친구에게 쏴요.' : '물총을 받았어요! Space로 물총 든 친구에게 쏴요.', 'watergun');
        if (!S.gun.on && was) toast('물총을 돌려줬어요.', 'watergun');
        gunUi();
      } else { const p = S.peers.get(m.id); if (p) { p.g = m.on ? 1 : 0; p.hp = m.hp || G.RULE.hp; } }
    } else if (m.t === 'ammo') {
      const was = S.gun.ammo;
      S.gun.ammo = m.n;
      if (m.full && was < G.RULE.ammo) toast('분수에서 물을 가득 채웠어요.', 'drop');
      gunUi();
    } else if (m.t === 'fx') {
      for (const e of m.e || []) {
        if (e[0] === 's') {
          const [, id, d, x, y, len, hit, hp] = e;
          if (id === S.myId) {
            const mine = S.shots.find((s) => s.mine && !s.ok);
            if (mine) { mine.ok = true; mine.len = len; mine.hit = hit; } else S.shots.push({ x, y, d, len, hit, at: now });
          } else if (onScreen(x, y, 120)) S.shots.push({ x, y, d, len, hit, at: now });
          if (hit) {
            S.drips.set(hit, now + 150);
            if (hit === S.myId) S.gun.hp = hp; else { const q = S.peers.get(hit); if (q) q.hp = hp; }
          }
        } else if (e[0] === 'k') {
          const [, id, ko, dz, sh, by] = e;
          const until = { ko: now + ko, dz: now + ko + dz, sh: now + ko + dz + sh };
          if (id === S.myId) {
            S.ko = until; S.keys.clear(); S.path = []; S.after = null; S.gun.hp = G.RULE.hp;
            const who = S.peers.get(by);
            toast((who ? who.nick + ' 님의 물총에' : '물총에') + ' 흠뻑 젖었어요! 잠깐 어질어질…', 'dizzy');
          } else {
            const p = S.peers.get(id);
            if (p) { Object.assign(p, until); p.hp = G.RULE.hp; }
            if (by === S.myId && p) toast(p.nick + ' 님이 흠뻑 젖었어요!', 'watergun');
          }
        }
      }
      if (S.shots.length > 80) S.shots.splice(0, S.shots.length - 80);
    } else if (m.t === 'games') {
      S.games = !!m.on;
      if (!m.on) {
        S.gun.on = false;
        S.peers.forEach((p) => { p.g = 0; });
        askHide();
        toast('선생님이 미니게임을 쉬게 했어요. 물총은 대여소로 돌아갔어요.', 'watergun');
      } else toast('미니게임이 다시 열렸어요!', 'watergun');
      gunUi(); gamesUi(); showPrompt();
    } else if (m.t === 'dj_ask') askShow(m);
    else if (m.t === 'dj_wait') toast(m.nick + ' 님에게 딱지치기를 청했어요. 대답을 기다려요…', 'ddakji');
    else if (m.t === 'dj_no') toast(m.nick + ' 님은 다음에 하재요.', 'ddakji');
    else if (m.t === 'dj_start') djStart(m);
    else if (m.t === 'dj_res') DJ.result(m);
    else if (m.t === 'dj_end') {
      if (m.a === S.myId || m.b === S.myId) DJ.end(m);
      if (m.win) S.crowns.set(m.win, now + (m.crown || 4000));
    }
  }

  /* ───────── 실시간 방 ───────── */

  const live = S.live = (function () {
    // off: 선생님이 시트에서 「함께 보기」를 끈 상태. 1분마다 시트 설정을 다시 보고(settings) 켜지면 다시 잇는다.
    let ws = null, tries = 0, timer = 0, pinger = 0, lastSent = 0, sentMoving = false, hiddenAt = 0, started = false, off = false;
    const OFF_WHY = '선생님이 「함께 보기」를 쉬게 했어요.', CHAT_OFF = '선생님이 대화를 잠시 쉬게 했어요.';
    // 대화 켬/끔: 시트의 「대화」(sheetChat)와 선생님 모드의 「대화 멈추기」(pauseUntil)를 함께 본다
    let sheetChat = true, pauseUntil = 0, pauseTimer = 0, annTimer = 0;
    const TEACH_KEY = 'vg:teach';
    const teachCode = () => { try { return sessionStorage.getItem(TEACH_KEY) || ''; } catch (e) { return ''; } };
    const hhmm = (ms) => { const d = new Date(Date.now() + ms); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
    function url() {
      if (!LIVE) return '';
      if (/^wss?:\/\//.test(LIVE)) return LIVE;
      if (LIVE[0] === '/' && /^https?:$/.test(location.protocol)) return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + LIVE;
      return '';
    }
    function who(text, kind, icon) { const w = $('#who'); rich(w, icon, text); w.dataset.kind = kind; }
    // 좁은 휴대폰에서는 위쪽 단추 옆에 한 줄로 들어가게 짧게 쓴다.
    const narrow = matchMedia('(max-width: 420px)');
    function count() { const n = S.peers.size + 1; who(narrow.matches ? n + '명이 함께 있어요' : '지금 ' + n + '명이 놀이공원에 있어요', 'live', 'dotGreen'); }
    narrow.addEventListener('change', () => { if ($('#who').dataset.kind === 'live') count(); });
    function send(o) { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(o)); return true; } return false; }
    function start() {
      if (started) return;
      started = true;
      if (!url()) { solo(''); return; }
      if (S.list && S.list.live === false) { off = true; solo(OFF_WHY); return; }
      connect();
    }
    function connect() {
      clearTimeout(timer);
      if (off) return;
      who('친구들과 연결하는 중…', 'wait', 'dotYellow');
      try { ws = new WebSocket(url()); } catch (e) { retry(); return; }
      ws.onopen = () => {
        tries = 0;
        send({ t: 'hi', nick: S.me.nick, av: S.me.av, col: S.me.col, x: Math.round(S.p.x), y: Math.round(S.p.y), d: S.p.dir });
        clearInterval(pinger);
        pinger = setInterval(() => { if (ws && ws.readyState === 1) ws.send('ping'); }, 25000);
      };
      ws.onmessage = (e) => {
        if (e.data === 'pong') return;
        let m;
        try { m = JSON.parse(e.data); } catch (err) { return; }
        handle(m);
      };
      ws.onclose = (e) => {
        clearInterval(pinger);
        ws = null; S.myId = null; S.peers.clear();
        S.gun.on = false; S.games = null; gunUi(); askHide(); gamesUi();
        if (DJ && DJ.live()) $('#djDlg').close();
        chatUi(false);
        teacherUi(false);
        if (e.code === 4001) off = true;
        if (off) { solo(OFF_WHY); return; }
        if (e.code === 4002) { solo('놀이공원이 가득 찼어요. 조금 뒤 다시 들어와 주세요.'); return; }
        if (hiddenAt) { who('잠깐 쉬는 중', 'solo', 'pause'); return; }
        retry();
      };
    }
    function retry() {
      tries++;
      if (tries > 5) { solo('친구들과 연결하지 못했어요. 학교 인터넷이 막았을 수 있어요.', true); return; }
      who('다시 연결하는 중…', 'wait', 'dotYellow');
      timer = setTimeout(connect, Math.min(30000, 1000 * Math.pow(2, tries)));
    }
    function solo(why, again) {
      who('혼자 둘러보는 중', 'solo', 'smile');
      const btn = $('#retry');
      btn.hidden = !again;
      if (why) toast(why);
    }
    $('#retry').addEventListener('click', () => { $('#retry').hidden = true; tries = 0; off = false; connect(); });

    function handle(m) {
      const now = performance.now();
      if (m.t === 'hello') {
        S.myId = m.id;
        if (m.me && m.me.nick && m.me.nick !== S.me.nick) { S.me.nick = m.me.nick; }
        S.peers.clear();
        (m.peers || []).forEach(addPeer);
        S.bubbles.delete('me'); S.emos.delete('me');
        S.teacher = false;
        S.games = m.games === true ? true : m.games === false ? false : null;
        S.gun.on = false; S.gun.ammo = 0; S.gun.hp = 3; S.ko = { ko: 0, dz: 0, sh: 0 };
        gunUi(); askHide(); gamesUi();
        sheetChat = m.chat !== false;
        setPause(m.pause);
        chatApply(false, '지금은 대화를 쉬고 있어요.', 0, true);
        count();
        S.force = true;
        if (teachCode()) send({ t: 'teach', code: teachCode() });   // 선생님 모드였으면 다시 켠다
      } else if (m.t === 'join') { addPeer(m.p); count(); logLine('', m.p.nick + ' 님이 놀러 왔어요', 'note', 'wave'); tpRender(); }
      else if (m.t === 'left') { const p = S.peers.get(m.id); S.peers.delete(m.id); count(); if (p) logLine('', p.nick + ' 님이 나갔어요', 'note'); tpRender(); }
      else if (m.t === 'mvs') { for (const r of m.p || []) { const p = S.peers.get(r[0]); if (p) { p.x = r[1]; p.y = r[2]; p.dir = r[3]; p.m = r[4]; p.at = now; } } }
      else if (m.t === 'mv') { const p = S.peers.get(m.id); if (p) { p.x = m.x; p.y = m.y; p.dir = m.d; p.m = m.m; p.at = now; } }
      else if (m.t === 'st') { const p = S.peers.get(m.id); if (p) { p.st = m.s; if (S.near && S.near.peer === p) showPrompt(); } }
      else if (m.t === 'me') {
        const p = S.peers.get(m.p.id);
        if (p) {
          if (m.p.tch && !p.tch) logLine('', m.p.nick + ' 님은 선생님이에요', 'note tch');
          Object.assign(p, { nick: m.p.nick, av: m.p.av, col: m.p.col, tch: m.p.tch ? 1 : 0 });
        } else if (m.p.id === S.myId) S.me.nick = m.p.nick;
        tpRender();
      }
      else if (m.t === 'emo') S.emos.set(m.id === S.myId ? S.myId : m.id, { e: m.e, until: now + 2200 });
      else if (m.t === 'say') {
        const mine = m.id === S.myId, p = S.peers.get(m.id);
        const nick = mine ? S.me.nick : p ? p.nick : '?';
        S.bubbles.set(m.id, { text: m.text, until: now + 6500 });
        logLine(nick, m.text, (mine ? 'mine' : '') + ((mine ? S.teacher : p && p.tch) ? ' tch' : ''));
      } else if (m.t === 'note') logLine('', m.why, 'note');
      else if (m.t === 'cfg') { sheetChat = m.chat !== false; const was = pauseUntil; setPause(m.pause); chatApply(true, null, was); tpState(); }
      else if (m.t === 'teach') teachAnswer(m);
      else if (m.t === 'tstate') { setPause(m.pause); S.tMuted = m.muted || []; tpState(); tpRender(); }
      else if (m.t === 'ann') showAnn(m.nick, m.text);
      else if (m.t === 'gather') gather(m.nick);
      else gameMsg(m, now);
    }
    function chatSet(on) {
      sheetChat = on !== false;
      chatApply(true);
    }
    function setPause(ms) {
      ms = Number(ms) || 0;
      pauseUntil = ms > 0 ? Date.now() + ms : 0;
      clearTimeout(pauseTimer);
      if (ms > 0) pauseTimer = setTimeout(() => { chatApply(true); tpState(); }, ms + 300);
    }
    // 지금 말할 수 있는지 화면에 맞춘다. say면 바뀐 것을 대화 기록에도 남긴다.
    // force: 들어올 때처럼 지금 값과 같아도 화면을 다시 맞춘다
    function chatApply(say, sheetWhy, wasPause, force) {
      if (!S.myId) return;
      const paused = pauseUntil > Date.now() && !S.teacher;
      const on = sheetChat && !paused;
      const why = !sheetChat ? (sheetWhy || CHAT_OFF) : '선생님이 대화를 잠시 멈췄어요. ' + hhmm(pauseUntil - Date.now()) + '에 다시 열려요.';
      if (force) { chatUi(on, why); return; }
      if (on === S.chatOk) { if (!on) $('#chatOff').textContent = why; return; }
      chatUi(on, why);
      if (!say) return;
      if (on) logLine('', wasPause && !S.teacher ? '선생님이 대화를 다시 열었어요.' : '다시 대화할 수 있어요.', 'note');
      else logLine('', why, 'note');
    }

    /* ── 선생님 모드 ── */
    function teachAnswer(m) {
      if (m.ok) {
        const first = !S.teacher;
        teacherUi(true);
        setPause(m.pause);
        S.tMuted = m.muted || [];
        if (typeof m.games === 'boolean') S.games = m.games;
        tpState(); tpRender(); gamesUi();
        chatApply(false);
        try { sessionStorage.setItem(TEACH_KEY, S.teachTry || teachCode()); } catch (e) { /* 저장 안 됨 */ }
        S.teachTry = '';
        if ($('#teachDlg').open) $('#teachDlg').close();
        if (first) toast('선생님 모드가 켜졌어요. 이름표에 별이 붙어요.', 'star');
        return;
      }
      if (m.off) { try { sessionStorage.removeItem(TEACH_KEY); } catch (e) { /* 없음 */ } teacherUi(false); chatApply(false); toast('선생님 모드를 껐어요.', 'star'); return; }
      const auto = !S.teachTry;
      S.teachTry = '';
      $('#teachGo').disabled = false;
      if (auto) { try { sessionStorage.removeItem(TEACH_KEY); } catch (e) { /* 없음 */ } return; }
      const msg = $('#teachMsg');
      msg.textContent = m.why || '선생님 코드를 확인하지 못했어요.';
      msg.className = 'teach-msg bad';
    }
    function teacherUi(on) {
      S.teacher = !!on;
      $('#teachPanel').hidden = !on;
      document.body.classList.toggle('teaching', !!on);
    }
    function tpState() {
      if (!S.teacher) return;
      const paused = pauseUntil > Date.now();
      $('#pauseLbl').textContent = paused ? '대화 다시 열기' : '대화 멈추기';
      $('#pauseBtn').classList.toggle('yellow', paused);
      $('#pauseMin').disabled = paused;
      $('#pauseState').textContent = paused ? '학생 대화를 ' + hhmm(pauseUntil - Date.now()) + '까지 멈췄어요.' : '';
    }
    function tpRender() {
      if (!S.teacher) return;
      const muted = {};
      (S.tMuted || []).forEach((r) => { muted[r.nick] = Date.now() + r.left; });
      const kids = Array.from(S.peers.values()).filter((p) => !p.tch).sort((a, b) => a.nick.localeCompare(b.nick, 'ko'));
      $('#tpCount').textContent = String(kids.length);
      $('#tpList').replaceChildren(...(kids.length ? kids.map((p) => {
        const until = muted[p.nick] || 0, on = until > Date.now();
        return el('li', { class: on ? 'muted' : '' }, el('span', { text: p.nick }),
          el('button', { type: 'button', class: 'pbtn small' + (on ? ' yellow' : ''), text: on ? '풀기 (' + hhmm(until - Date.now()) + '까지)' : '10분 쉬기',
            onclick: () => send({ t: 'mute', id: p.id, min: on ? 0 : 10 }) }));
      }) : [el('li', { class: 'empty', text: '지금 접속한 친구가 없어요.' })]));
    }
    function showAnn(nick, text) {
      $('#annBy').textContent = nick ? nick + ' 선생님' : '선생님';
      $('#annMsg').textContent = text;
      const bar = $('#annBar');
      bar.hidden = false;
      bar.classList.remove('pop'); void bar.offsetWidth; bar.classList.add('pop');
      logLine(nick, '[공지] ' + text, 'ann tch');
      clearTimeout(annTimer);
      annTimer = setTimeout(() => { bar.hidden = true; }, 20000);
    }
    $('#annClose').addEventListener('click', () => { $('#annBar').hidden = true; clearTimeout(annTimer); });
    // 무대 앞으로 모으기: 열린 창을 닫고 무대 앞 빈 곳으로 옮긴다
    function gather(nick) {
      finishFlight();
      $$('dialog[open]').forEach((d) => d.close());
      const ST = W.STAGE;
      const want = tileOf(ST.cx + (Math.random() * 2 - 1) * ST.w * 0.45, ST.front + T * (2.5 + Math.random() * 2.5));
      const t = nearestFree(want.x, want.y);
      if (t) teleport(t.x * T + T / 2, t.y * T + 3 + T / 2, 3);
      toast((nick ? nick + ' 선생님이' : '선생님이') + ' 무대 앞으로 모두 불렀어요.', 'mic');
      logLine('', '선생님이 무대 앞으로 모두 불렀어요.', 'note tch');
    }
    $('#teachOpen').addEventListener('click', () => {
      if ($('#helpDlg').open) $('#helpDlg').close();
      if (!S.myId) { toast('친구들과 연결된 뒤에 쓸 수 있어요.'); return; }
      if (S.teacher) { $('#teachPanel').hidden = false; tpFold(false); return; }
      $('#teachMsg').textContent = ''; $('#teachMsg').className = 'teach-msg';
      $('#teachGo').disabled = false;
      openDialog($('#teachDlg'));
      $('#teachCode').focus();
    });
    $('#teachForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const code = $('#teachCode').value.trim();
      if (!code) { $('#teachCode').focus(); return; }
      if (!send({ t: 'teach', code })) { $('#teachMsg').textContent = '친구들과 연결된 뒤에 다시 해 주세요.'; return; }
      S.teachTry = code;
      $('#teachGo').disabled = true;
      $('#teachMsg').textContent = '확인하는 중…'; $('#teachMsg').className = 'teach-msg';
      $('#teachCode').value = '';
    });
    $('#annForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = $('#annText').value.trim();
      if (!text) return;
      if (send({ t: 'ann', text })) $('#annText').value = '';
    });
    $('#gatherBtn').addEventListener('click', () => send({ t: 'gather' }));
    $('#pauseBtn').addEventListener('click', () => send({ t: 'pause', min: pauseUntil > Date.now() ? 0 : Number($('#pauseMin').value) || 10 }));
    $('#unteachBtn').addEventListener('click', () => send({ t: 'unteach' }));
    $('#gamesBtn').addEventListener('click', () => send({ t: 'games', on: S.games === false ? 1 : 0 }));
    function tpFold(fold) {
      $('#tpBody').hidden = fold;
      $('#tpFold').textContent = fold ? '펴기' : '접기';
      $('#tpFold').setAttribute('aria-expanded', String(!fold));
    }
    $('#tpFold').addEventListener('click', () => tpFold(!$('#tpBody').hidden));
    ['#annText', '#teachCode'].forEach((q) => $(q).addEventListener('keydown', (e) => e.stopPropagation()));
    // 시트의 「대화」·「함께 보기」 값(list 응답)을 화면에 맞춘다.
    function settings(r) {
      if (!started || !r || !url()) return;
      if (r.live === false && !off) {
        off = true;
        clearTimeout(timer);
        if (ws) ws.close(1000, 'off'); else solo(OFF_WHY);
      } else if (r.live !== false && off) {
        off = false; tries = 0;
        $('#retry').hidden = true;
        connect();
      } else if (S.myId) chatSet(r.chat);
    }
    function addPeer(p) {
      const n = performance.now();
      S.peers.set(p.id, { id: p.id, nick: p.nick, av: p.av, col: p.col, x: p.x, y: p.y, rx: p.x, ry: p.y, dir: p.d, st: p.st || 0, tch: p.tch ? 1 : 0, m: 0, at: 0, walk: 0, moving: false,
        g: p.g ? 1 : 0, hp: p.hp || 3, ko: p.ko ? n + p.ko : 0, dz: p.dz ? n + p.dz : 0, sh: p.sh ? n + p.sh : 0 });
    }
    function tick(now) {
      if (!S.myId) return;
      // 방은 50ms보다 잦은 위치를 버린다. 순간 이동(모으기 등) 직후의 위치가 버려지지 않게 간격을 지킨다.
      if (now - lastSent < 70) return;
      const moving = S.p.moving;
      if (S.force || (moving && now - lastSent > 160) || (!moving && sentMoving)) {
        if (send({ t: 'mv', x: Math.round(S.p.x), y: Math.round(S.p.y), d: S.p.dir, m: moving ? 1 : 0 })) { lastSent = now; sentMoving = moving; S.force = false; }
      }
    }
    // 탭을 3분 넘게 안 보면 연결을 쉬고, 돌아오면 다시 잇는다.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        setTimeout(() => { if (hiddenAt && Date.now() - hiddenAt >= 180000 && ws) ws.close(1000, 'away'); }, 181000);
      } else {
        const away = hiddenAt && !ws && started && !off;
        hiddenAt = 0;
        if (away) { tries = 0; connect(); }
      }
    });
    return {
      start, tick, settings,
      say: (text) => send({ t: 'say', text }),
      game: (o) => send(o),
      emo: (e) => send({ t: 'emo', e }),
      status: (s) => send({ t: 'st', s }),
      me: () => { if (!send({ t: 'me', nick: S.me.nick, av: S.me.av, col: S.me.col })) return; },
      _ws: () => ws
    };
  })();

  /* ───────── 작은 지도 ───────── */

  const mini = $('#mini'), mg = mini.getContext('2d');
  let miniBase = null;
  function drawMiniBase() {
    miniBase = W.miniMap();
    const g = miniBase.getContext('2d');
    W.SPOTS.forEach((s) => {
      const app = S.bySpot[s.id];
      g.fillStyle = W.INK; g.fillRect(s.tx * 2, s.ty * 2, 6, 5);
      g.fillStyle = app ? (W.CANDY[app.color] || W.CANDY.blue).main : '#ffffff';
      g.fillRect(s.tx * 2 + 1, s.ty * 2 + 1, 4, 3);
    });
  }
  function drawMini() {
    if (!miniBase || mini.hidden) return;
    mg.imageSmoothingEnabled = false;
    mg.drawImage(miniBase, 0, 0);
    // 지금 보이는 곳
    const vw = view.width / S.Z, vh = view.height / S.Z;
    mg.strokeStyle = 'rgba(43,33,64,0.7)'; mg.lineWidth = 1;
    mg.strokeRect(Math.round(S.cam.x / T * 2) + 0.5, Math.round(S.cam.y / T * 2) + 0.5, Math.round(vw / T * 2), Math.round(vh / T * 2));
    S.peers.forEach((p) => { mg.fillStyle = '#ffffff'; mg.fillRect(Math.round(p.rx / T * 2) - 1, Math.round(p.ry / T * 2) - 2, 3, 3); });
    const blink = reduce.matches || Math.floor(S.t * 3) % 2;
    mg.fillStyle = blink ? '#ff3d6e' : '#ffffff';
    mg.fillRect(Math.round(S.p.x / T * 2) - 2, Math.round(S.p.y / T * 2) - 3, 4, 4);
  }
  function showMini(on) {
    mini.hidden=!on;
    $('#miniZoom').hidden=!on;
    $('#miniToggle').setAttribute('aria-expanded',String(on));
    $('#miniToggle').textContent=on?'지도 접기':'지도 펼치기';
  }
  showMini(!coarse.matches && window.innerWidth>760 && window.innerHeight>560);
  $('#miniToggle').addEventListener('click',()=>showMini(mini.hidden));
  $('#miniZoom').addEventListener('click',()=>{
    const big=$('#miniBox').classList.toggle('big');
    $('#miniZoom').setAttribute('aria-pressed',String(big));
    $('#miniZoom').textContent=big?'축소':'확대';
  });
  mini.addEventListener('click', (e) => {
    const r = mini.getBoundingClientRect();
    walkTo((e.clientX - r.left) / r.width * W.W * T, (e.clientY - r.top) / r.height * W.H * T);
  });

  /* ───────── 배경음 (music.js) ───────── */

  const Music = window.ParkMusic && window.ParkMusic.supported ? window.ParkMusic : null;
  function musicUi() {
    const b = $('#musicBtn');
    if (!Music) { b.hidden = true; return; }
    const on = Music.isOn(), v = Math.round(Music.volume() * 100);
    b.hidden = false;
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? '배경음 끄기' : '배경음 켜기');
    b.title = (on ? '배경음 끄기' : '배경음 켜기') + ' (M)';
    $('i', b).className = 'pi pi-' + (on ? 'sound' : 'mute');
    $('#musicVol').value = v;
    $('#musicVolOut').textContent = v;
  }
  function musicToggle() {
    if (!Music) return;
    const on = Music.toggle();
    musicUi();
    toast(on ? '배경음을 켰어요.' : '배경음을 껐어요.', on ? 'sound' : 'mute');
  }
  if (Music) {
    $('#musicBtn').addEventListener('click', musicToggle);
    $('#musicVol').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      Music.volume(v / 100);
      if (v > 0 && !Music.isOn()) Music.set(true);
      musicUi();
    });
    // 브라우저는 사용자가 화면을 누르거나 키를 친 뒤에만 소리를 낸다.
    const unlock = () => {
      Music.unlock();
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
  }
  musicUi();
  // 무대에서 4칸 안은 공연 곡, 11칸 밖은 공원 곡. 그 사이는 섞는다.
  let moodAt = 0;
  function musicMood(now) {
    if (!Music || now - moodAt < 250) return;
    moodAt = now;
    const ST = W.STAGE;
    const dx = Math.max(0, Math.abs(S.p.x - ST.cx) - ST.w / 2), dy = Math.max(0, ST.y - S.p.y, S.p.y - ST.front);
    Music.mood(clamp((11 - Math.hypot(dx, dy) / T) / 7, 0, 1));
  }

  /* ───────── 입력 ───────── */

  const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  function typing(e) { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); }
  window.addEventListener('keydown', (e) => {
    if (S.dialogs || typing(e)) return;
    if (e.key==='Escape' && flight) { finishFlight(); return; }
    if ((e.key==='Enter' || e.code==='Space') && e.target.closest?.('button,a')) return;
    const dir = KEYMAP[e.code];
    if (dir) { if (flight) finishFlight(); S.keys.add(dir); e.preventDefault(); return; }
    if (e.key === 'Shift') { S.run = true; return; }
    if (e.code === 'KeyM') { if (!e.repeat) musicToggle(); return; }
    if (e.code === 'Space' && S.gun.on) { e.preventDefault(); shoot(); return; }
    if (e.code === 'KeyE' || e.code === 'Space') { e.preventDefault(); if (!e.repeat) interact(); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (S.near) interact();
      else if (S.chatOk) { foldChat(true); $('#say').focus(); }
      return;
    }
    if (/^Digit[1-6]$/.test(e.code)) { emote(EMOTES[Number(e.code.slice(5)) - 1]); return; }
    if (e.code === 'KeyF') { e.preventDefault(); openDialog($('#findDlg')); $('#findQ').focus(); }
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) S.keys.delete(dir);
    if (e.key === 'Shift') S.run = false;
  });
  window.addEventListener('blur', () => { S.keys.clear(); S.run = false; });

  function worldAt(e) {
    const r = view.getBoundingClientRect();
    return { x: S.cam.x + (e.clientX - r.left) * S.dpr / S.Z, y: S.cam.y + (e.clientY - r.top) * S.dpr / S.Z };
  }
  function thingAt(p) {
    let hit = null;
    for (const th of NPC ? S.things.concat(NPC.things()) : S.things) {
      const b = th.box;
      if (p.x >= b[0] && p.x <= b[2] && p.y >= b[1] && p.y <= b[3]) { if (!hit || th.fy > hit.fy) hit = th; }
    }
    return hit;
  }
  function overBoard(e) {
    const b=S.billboard, x=e.offsetX*S.dpr, y=e.offsetY*S.dpr;
    return b && x>=b.x && x<=b.x+b.w && y>=b.y && y<=b.y+b.h;
  }
  view.addEventListener('click', (e) => {
    if (S.dialogs) return;
    if (flight) { finishFlight(); view.focus(); return; }
    if (overBoard(e)) {
      const board=S.billboard;
      if (board.spot) goTo(board.spot); else openDialog($(S.list?.upload ? '#boothDlg' : '#helpDlg'));
      return;
    }
    const p = worldAt(e);
    const nowC = performance.now();
    if (S.ko.ko > nowC || S.ko.dz > nowC) { toast('어질어질… 잠깐만 기다려요.', 'dizzy'); return; }
    const peer = peerAt(p);
    if (peer) {
      const pt = peerThing(peer);
      if (Math.hypot(peer.rx - S.p.x, peer.ry - S.p.y) < 34) interact(pt); else goAndOpen(pt);
      return;
    }
    const th = thingAt(p);
    if (th) {
      if (th === S.near) interact(th);
      else goAndOpen(th);
    } else walkTo(p.x, p.y);
  });
  view.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const at = worldAt(e), th = thingAt(at);
    S.hover = th;
    view.style.cursor = th || overBoard(e) || peerAt(at) ? 'pointer' : 'default';
  });
  view.addEventListener('pointerleave', () => { S.hover = null; });

  // 휴대폰 방향 단추
  $$('#pad [data-dir]').forEach((b) => {
    const d = b.dataset.dir;
    const on = (e) => { e.preventDefault(); finishFlight(); S.keys.add(d); b.classList.add('on'); };
    const offFn = () => { S.keys.delete(d); b.classList.remove('on'); };
    b.addEventListener('pointerdown', on);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => b.addEventListener(ev, offFn));
  });
  $('#act').addEventListener('click', () => interact());
  $('#prompt').addEventListener('click', () => interact());
  $('#findBtn').addEventListener('click', () => { fillFind(); openDialog($('#findDlg')); $('#findQ').focus(); });
  $('#helpBtn').addEventListener('click', () => openDialog($('#helpDlg')));

  /* ───────── 시작 ───────── */

  function loop(now) {
    const dt = Math.min(0.05, (now - S.last) / 1000);
    S.last = now;
    S.t += dt;
    if (!S.dialogs) step(dt); else S.p.moving = false;
    peersStep(dt);
    if (NPC) NPC.step(dt, S.t, { calm: reduce.matches, px: S.p.x, py: S.p.y, onScreen: (x, y) => onScreen(x, y, 4) });
    camera(dt);
    musicMood(now);
    live.tick(now);
    if (!document.hidden && !S.appOpen && !fly(now)) {
      areaName();
      // 정지 화면에서는 움직임이 있을 때만 빠르게 다시 그린다. 방 연결은 계속 유지한다.
      const idle = reduce.matches && !S.p.moving && !S.peers.size;
      if (!idle || !S.drawAt || now-S.drawAt>=100 || S.cam.x!==S.drawX || S.cam.y!==S.drawY) {
        render(); drawMini(); S.drawAt=now; S.drawX=S.cam.x; S.drawY=S.cam.y;
      }
    }
    requestAnimationFrame(loop);
  }

  // 구글 서버(Apps Script)는 답이 몇 초씩 걸린다. 마지막으로 받은 목록을 이 기기에 남겨 두고,
  // 다음에 들어올 때는 그것으로 지도를 바로 그린 뒤 새 목록이 오면 바꾼다.
  const LIST_KEY = 'vg:list', LIST_DAYS = 7;
  function cachedList() {
    const c = store.get(LIST_KEY, null);
    return c && c.api === API && c.r && c.r.ok && Array.isArray(c.r.apps) && Date.now() - c.at < LIST_DAYS * 864e5 ? c.r : null;
  }
  function applyList(r) {
    const sig = (list, taken) => list.map((a) => a.id + a.ver + a.spot + (a.stallType || '')).join() + '|' + (taken || []).join();
    const had = !!S.list;
    const changed = !had || sig(r.apps, r.taken) !== sig(S.apps, S.list.taken);
    S.list = r;
    if (r.title) { S.title = r.title; $('#parkTitle').textContent = r.title; document.title = r.title; }
    $$('.to-upload').forEach((a) => {
      a.classList.toggle('off', r.upload === false);
      if (r.upload === false) { a.setAttribute('aria-disabled', 'true'); a.title = '지금은 가판대를 받지 않아요'; } else { a.removeAttribute('aria-disabled'); a.removeAttribute('title'); }
    });
    live.settings(r);
    if (changed) {
      const before = new Set(S.apps.map((a) => a.id));
      build(r.apps);
      const fresh = r.apps.filter((a) => !before.has(a.id));
      if (fresh.length && before.size) toast('새 가판대: ' + fresh.map((a) => a.title + ' (' + a.spot + ')').join(', '), 'party');
    } else S.apps.forEach((a) => { const n = r.apps.find((x) => x.id === a.id); if (n) a.counts = n.counts; });
    store.set(LIST_KEY, { at: Date.now(), api: API, r });
  }
  async function load() {
    if (!API) {
      notice('곧 개장해요! 선생님이 연결을 마치면 친구들 가판대가 열려요. 지금은 놀이공원을 미리 걸어 볼 수 있어요.', 'soon', 'tent');
      build([]);
      return;
    }
    // index.html 머리에서 미리 보낸 요청(PARK_FIRST)이 있으면 그 답을 쓴다
    let r = null;
    try { r = window.PARK_FIRST ? await window.PARK_FIRST : null; } catch (e) { r = null; }
    window.PARK_FIRST = null;
    if (!r || typeof r !== 'object') r = await get({ a: 'list' });
    if (!r.ok) {
      if (S.list) toast('새 가판대 목록을 받지 못했어요. 지난번 지도를 보여 줘요.');
      else { notice(r.why || '놀이공원 정보를 불러오지 못했어요.', 'bad'); build([]); }
      return;
    }
    applyList(r);
    S.fresh = true;
  }
  // 새 가판대가 생기면 1분 안에 지도에 나타난다
  async function refresh() {
    if (!API || document.hidden) return;
    const r = await get({ a: 'list' });
    if (r.ok) applyList(r);
  }

  // 주소 끝의 #spot=C3: 그 가판대 앞으로 가서(입장한 뒤) 가판대 창을 연다
  function hashSpot() {
    const m = /spot=([A-E][1-8])/.exec(location.hash);
    if (!m || !W.SPOT[m[1]]) return;
    const s = W.SPOT[m[1]];
    teleport(s.fx, s.fy - 2, 3);
    S.pending = m[1];
  }
  function openPending() {
    const id = S.pending;
    if (!id || !S.list) return;
    if (!S.bySpot[id] && !S.fresh) return;   // 저장해 둔 목록에 없는 가판대(방금 세운 가판대 등)는 새 목록을 기다린다
    S.pending = '';
    if (S.bySpot[id] && !document.querySelector('dialog[open]')) openStall(W.SPOT[id]);
  }

  async function init() {
    resize();
    window.addEventListener('resize', resize);
    $('#meIcon').replaceChildren(iconOf(S.me));
    if (document.fonts && document.fonts.load) document.fonts.load('12px Galmuri11').catch(() => {});
    requestAnimationFrame((t) => { S.last = t; loop(t); });
    const cached = API ? cachedList() : null;
    if (cached) { applyList(cached); document.body.classList.add('cached'); }
    const fresh = load();
    if (!cached && API) build([]);
    if (!cached) $('#parkName').classList.add('loading');
    hashSpot();
    // 캐릭터 고르기와 실시간 방 연결은 목록을 기다리지 않는다
    if (!S.me.saved) { fillMe(true); openDialog($('#meDlg')); }
    else { live.start(); hintAgain(); }
    window.addEventListener('hashchange', () => { hashSpot(); if (S.me.saved) openPending(); });
    setInterval(refresh, 60000);
    S.refresh = refresh;   // 시험용: 1분을 기다리지 않고 다시 읽기
    view.focus({ preventScroll: true });
    if (cached && S.me.saved) openPending();
    await fresh;
    $('#parkName').classList.remove('loading');
    if (S.me.saved) openPending();   // 새 목록에만 있는 가판대도 연다
    document.body.classList.add('ready');
  }
  if (coarse.matches) document.body.classList.add('touch');
  init();
})();
