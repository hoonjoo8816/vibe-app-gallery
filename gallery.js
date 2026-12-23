/* 바이브코딩 놀이공원 공통 스크립트: 서버 연결, 학생 앱 실행 칸, 앱 보기·올리기 화면의 동작 (놀이공원 지도 화면은 park.js) */
(function () {
  'use strict';

  const API = String(window.GALLERY_API || '').trim();
  const C = window.GalleryChecks, PI = window.PixelIcons;
  const STICKERS = [
    { kind: 'idea', icon: 'bulb', label: '아이디어가 좋아요' },
    { kind: 'useful', icon: 'tools', label: '진짜 쓸모 있어요' },
    { kind: 'design', icon: 'palette', label: '디자인이 멋져요' }
  ];
  const REASONS = [
    { reason: 'privacy', label: '개인정보가 보여요' },
    { reason: 'offensive', label: '불쾌한 내용이 있어요' },
    { reason: 'danger', label: '위험해 보여요' }
  ];
  // allow-same-origin, allow-top-navigation은 넣지 않는다: 학생 앱은 이 사이트를 읽거나 다른 곳으로 넘길 수 없다.
  const SANDBOX = 'allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads allow-pointer-lock';
  const QUIET_SANDBOX = 'allow-scripts';

  /* ───────── 작은 도구 ───────── */

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  function el(tag, attrs) {
    const n = document.createElement(tag);
    if (attrs) {
      for (const k of Object.keys(attrs)) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') n.className = v;
        else if (k === 'text') n.textContent = v;
        else if (k === 'style') n.style.cssText = v;
        else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
        else n.setAttribute(k, v === true ? '' : v);
      }
    }
    for (let i = 2; i < arguments.length; i++) {
      const kid = arguments[i];
      (Array.isArray(kid) ? kid : [kid]).forEach((x) => { if (x != null && x !== false) n.append(x); });
    }
    return n;
  }

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  // 픽셀 아이콘(icons.js). 학생 앱 간판 이모지는 데이터로 두고 보여 줄 때만 아이콘으로 바꾼다.
  const appIcon = (emoji) => PI.el(PI.ofEmoji(emoji, 'bulb'));
  function rich(node, icon, text, after) {
    node.replaceChildren(...(icon && !after ? [PI.el(icon), ' '] : []), text, ...(icon && after ? [' ', PI.el(icon)] : []));
  }

  function device() {
    let d = store.get('vg:device', '');
    if (!/^[a-z0-9]{16}$/.test(d)) {
      const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
      d = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => abc[b % 36]).join('');
      store.set('vg:device', d);
    }
    return d;
  }

  const fmtCode = (c) => String(c).replace(/^(.{4})(.{4})$/, '$1-$2');

  /* ───────── 놀이공원 효과 (동작 줄이기 설정이면 모두 건너뜀) ───────── */

  const FX = (function () {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const calm = () => reduce.matches;
    const CANDY = ['#ff5c8a', '#ffd23f', '#2fd6a6', '#4d6bff', '#8f5bff'];
    document.addEventListener('visibilitychange', () => document.documentElement.classList.toggle('paused', document.hidden));

    function roll(n) {
      if (calm()) return;
      n.classList.remove('roll'); void n.offsetWidth; n.classList.add('roll');
    }

    // 스티커를 붙이면 아이콘 조각이 터진다
    function burst(b, icon) {
      if (calm()) return;
      b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
      const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.4, dist = 46 + Math.random() * 54, face = i % 3 === 0;
        const s = el('span', { class: 'spark' + (face ? '' : ' dot'), 'aria-hidden': 'true',
          style: '--x:' + cx + 'px;--y:' + cy + 'px;--dx:' + (Math.cos(ang) * dist).toFixed(1) + 'px;--dy:' + (Math.sin(ang) * dist - 24).toFixed(1) +
            'px;--rot:' + Math.round(Math.random() * 360 - 180) + 'deg;--c:' + CANDY[i % CANDY.length] }, face ? PI.el(icon) : null);
        document.body.append(s);
        setTimeout(() => s.remove(), 950);
      }
    }

    // 올리기 완료 꽃가루: 양쪽 아래에서 쏘아 올린다
    function confetti() {
      if (calm()) return;
      const W = innerWidth, H = innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
      const c = el('canvas', { class: 'confetti', 'aria-hidden': 'true' });
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      const g = c.getContext('2d');
      if (!g) return;
      document.body.append(c);
      g.scale(dpr, dpr);
      const ps = Array.from({ length: Math.min(150, Math.round(W / 7)) }, (_, i) => {
        const left = i % 2 === 0;
        return { x: left ? -10 : W + 10, y: H * 0.85, vx: (left ? 1 : -1) * (5 + Math.random() * 11), vy: -(11 + Math.random() * 11),
          w: 6 + Math.random() * 6, h: 9 + Math.random() * 9, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.35, c: CANDY[i % CANDY.length] };
      });
      const t0 = performance.now();
      (function frame(t) {
        g.clearRect(0, 0, W, H);
        let alive = false;
        for (const q of ps) {
          q.vy += 0.38; q.vx *= 0.985; q.x += q.vx; q.y += q.vy; q.a += q.va;
          if (q.y < H + 30) alive = true;
          g.save(); g.translate(q.x, q.y); g.rotate(q.a); g.fillStyle = q.c;
          g.fillRect(-q.w / 2, -q.h / 2, q.w, q.h * Math.abs(Math.cos(q.a * 1.7)) + 1);
          g.restore();
        }
        if (alive && t - t0 < 4500) requestAnimationFrame(frame); else c.remove();
      })(t0);
    }

    return { calm: calm, roll: roll, burst: burst, confetti: confetti };
  })();

  // 서버 주소(config.js)가 비어 있을 때 보여 주는 「곧 개장해요」 간판
  function closedSign(extra) {
    return el('div', { class: 'soon', role: 'status' },
      el('div', { class: 'soon-sign' },
        el('div', { class: 'soon-emoji', 'aria-hidden': 'true' }, PI.el('tent')),
        el('h2', { text: '곧 개장해요!' }),
        el('p', { text: '놀이공원 문을 열 준비를 하고 있어요. 선생님이 연결을 마치면 여기에서 친구들의 앱을 만날 수 있어요.' }),
        extra || null));
  }

  // 사용법: 한 줄에 한 단계. "1. …"처럼 쓴 줄은 번호 동그라미로 보여 준다. 글은 textContent로만 넣는다.
  function fillSteps(list, text) {
    const items = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const m = /^(\d{1,2})\s*[.)]\s*(.+)$/.exec(l);
      if (m) return el('li', { class: 'step' }, el('span', { class: 'step-no', text: m[1] }), el('span', { text: m[2] }));
      return el('li', { class: 'step plain' }, el('span', { text: l.replace(/^[-•·*]\s*/, '') }));
    });
    list.replaceChildren(...items);
  }

  /* ───────── 서버 연결 ───────── */

  async function call(url, opts) {
    if (!API) return { ok: false, setup: true, why: '아직 놀이공원 서버가 연결되지 않았어요. 선생님께 알려 주세요.' };
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 30000);
    try {
      const res = await fetch(url, Object.assign({ signal: ctl.signal, redirect: 'follow', credentials: 'omit' }, opts));
      const j = await res.json();
      return j && typeof j === 'object' ? j : { ok: false, why: '서버 답을 읽지 못했어요.' };
    } catch (e) {
      return { ok: false, net: true, why: '놀이공원 서버와 연결이 잘 안 돼요. 잠시 뒤 다시 해 주세요.' };
    } finally {
      clearTimeout(timer);
    }
  }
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
  const get = async (params) => (await viaRead(params)) || call(API + (API.indexOf('?') >= 0 ? '&' : '?') + new URLSearchParams(params), { method: 'GET' });
  // 본문을 글자로 보내면 text/plain이라 브라우저가 미리 묻는 요청(preflight) 없이 보낸다.
  const post = (body) => call(API, { method: 'POST', body: JSON.stringify(body) });

  /* ───────── 학생 앱 실행 칸 ───────── */

  // 분리된 칸에서는 localStorage가 막힌다. 그 자리에 대신 저장소를 넣고, 저장할 값은 바깥 페이지에 보내 보관한다.
  const SHIM = "(function(){var seed=__SEED__,persist=__PERSIST__,own=Object.prototype.hasOwnProperty;" +
    "function make(keep){var d={};if(keep)for(var k in seed)if(own.call(seed,k))d[k]=String(seed[k]);" +
    "function send(op,k,v){if(!keep)return;try{parent.postMessage({vg:'store',op:op,k:k,v:v},'*')}catch(e){}}" +
    "var api={getItem:function(k){k=String(k);return own.call(d,k)?d[k]:null},setItem:function(k,v){k=String(k);v=String(v);d[k]=v;send('set',k,v)}," +
    "removeItem:function(k){k=String(k);delete d[k];send('del',k)},clear:function(){for(var k in d)delete d[k];send('clear')}," +
    "key:function(i){var ks=Object.keys(d);return i<ks.length?ks[i]:null}};" +
    "return new Proxy(api,{get:function(t,p){if(p==='length')return Object.keys(d).length;if(own.call(t,p))return t[p];if(typeof p!=='string')return undefined;return own.call(d,p)?d[p]:undefined}," +
    "set:function(t,p,v){if(!own.call(t,p)&&typeof p==='string')t.setItem(p,v);return true},deleteProperty:function(t,p){if(typeof p==='string')t.removeItem(p);return true}," +
    "has:function(t,p){return own.call(t,p)||own.call(d,p)},ownKeys:function(){return Object.keys(d)}," +
    "getOwnPropertyDescriptor:function(t,p){return own.call(d,p)?{value:d[p],enumerable:true,configurable:true,writable:true}:undefined}})}" +
    "function put(o,n,v){try{Object.defineProperty(o,n,{configurable:true,enumerable:true,get:function(){return v}})}catch(e){}}" +
    "put(window,'localStorage',make(persist));put(window,'sessionStorage',make(false));" +
    "var jar='';try{Object.defineProperty(document,'cookie',{configurable:true,get:function(){return jar},set:function(v){jar=String(v).split(';')[0]}})}catch(e){}})();";

  function safeJson(o) {
    return JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  }

  function buildDoc(html, seed, persist, tail) {
    const head = '<script>' + SHIM.replace('__SEED__', () => safeJson(seed || {})).replace('__PERSIST__', persist ? 'true' : 'false') + '</script>';
    let out = String(html);
    const m = /<head\b[^>]*>/i.exec(out) || /<html\b[^>]*>/i.exec(out) || /<!doctype[^>]*>/i.exec(out);
    if (m) out = out.slice(0, m.index + m[0].length) + head + out.slice(m.index + m[0].length);
    else out = head + out;
    if (tail) {
      const i = out.toLowerCase().lastIndexOf('</body>');
      out = i >= 0 ? out.slice(0, i) + tail + out.slice(i) : out + tail;
    }
    return out;
  }

  // persist: 이 기기에 앱의 저장값을 남길지. id별로 gallery-app:<id> 한 칸에 모아 둔다.
  function appFrame(html, opts) {
    opts = opts || {};
    const key = 'gallery-app:' + opts.id;
    const seed = opts.persist ? store.get(key, {}) : {};
    const f = el('iframe', {
      sandbox: opts.sandbox || SANDBOX,
      allow: opts.quiet ? null : 'fullscreen; autoplay; clipboard-write',
      allowfullscreen: !opts.quiet,
      referrerpolicy: 'no-referrer',
      title: opts.title || '학생 앱'
    });
    f.srcdoc = buildDoc(html, seed, !!opts.persist, opts.tail);
    if (opts.persist) {
      let data = Object.assign({}, seed), timer = 0, warned = false;
      window.addEventListener('message', (e) => {
        if (e.source !== f.contentWindow) return;
        const m = e.data;
        if (!m || m.vg !== 'store') return;
        if (m.op === 'set' && typeof m.k === 'string' && typeof m.v === 'string' && m.k.length <= 200 && m.v.length <= 500000) data[m.k] = m.v;
        else if (m.op === 'del' && typeof m.k === 'string') delete data[m.k];
        else if (m.op === 'clear') data = {};
        else return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          const ok = JSON.stringify(data).length <= 2000000 && store.set(key, data);
          if (!ok && !warned && opts.onFull) { warned = true; opts.onFull(); }
        }, 250);
      });
    }
    return f;
  }

  /* ───────── 앱 보기 (app.html) ───────── */

  // 새 창으로 여는 가판대: 친구 사이트를 이 주소 안에 띄우지 않고 새 창(새 탭)으로 연다
  function openCard(lk, opened) {
    if (!lk.ok) return el('div', { class: 'empty' }, el('p', { text: '앱 주소가 올바르지 않아요. 선생님께 알려 주세요.' }));
    return el('div', { class: 'open-card' },
      el('span', { class: 'open-ico', 'aria-hidden': 'true' }, PI.el('go')),
      el('h3', { text: opened ? '새 창에서 앱을 열었어요' : '이 앱은 만든 친구의 사이트에서 열려요' }),
      el('p', { text: opened ? '다 써 봤으면 이 창으로 돌아와 응원 스티커를 붙여 주세요.' : '단추를 누르면 새 창(새 탭)으로 열려요. 다 써 보고 돌아와 응원 스티커를 붙여 주세요.' }),
      el('a', { class: 'btn big', href: lk.url, target: '_blank', rel: 'noopener noreferrer', text: opened ? '앱 다시 열기 ↗' : '앱 열기 ↗' }),
      el('p', { class: 'host', text: lk.host }),
      el('p', { class: 'hint small', text: '놀이공원 밖의 사이트예요. 이름·연락처 같은 개인정보는 넣지 말아요.' }));
  }

  async function appPage() {
    const q = new URLSearchParams(location.search);
    const id = (q.get('id') || '').toLowerCase();
    const frame = $('#frame'), cheerMsg = $('#cheerMsg');
    // 놀이공원 화면 안의 창으로 열리면(embed=1) 머리 부분을 줄이고, Esc로 창을 닫게 한다
    const embed = q.get('embed') === '1' && window.parent !== window;
    if (embed) {
      document.body.classList.add('embed');
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && $('#report').hidden) window.parent.postMessage({ vg: 'close' }, location.origin);
      });
    }
    if (!API) {
      $('#title').textContent = '곧 개장해요';
      frame.replaceChildren(closedSign(el('a', { class: 'btn', href: './', text: '놀이공원으로 돌아가기' })));
      $('#cheer').hidden = true;
      $('#reportBtn').hidden = true;
      $('#full').hidden = true;
      return;
    }
    // 놀이공원 창 안이면, 가판대 창을 열 때 미리 받아 둔 앱 파일(ParkPrefetch)을 먼저 쓴다
    let res = null;
    if (embed && /^[a-z0-9]{6}$/.test(id)) {
      try {
        const p = window.parent.ParkPrefetch && window.parent.ParkPrefetch.take(id);
        const r = p ? await p : null;
        if (r && r.ok) res = JSON.parse(JSON.stringify(r));   // 바깥 창의 값을 이 창의 값으로 옮긴다
      } catch (e) { res = null; }
    }
    const ver = /^\d{1,15}$/.test(q.get('v') || '') ? q.get('v') : '';
    if (!res) res = /^[a-z0-9]{6}$/.test(id) ? await get(ver ? { a: 'app', id: id, v: ver } : { a: 'app', id: id }) : { ok: false, why: '앱 주소가 올바르지 않아요.' };
    if (!res.ok) {
      $('#title').textContent = '볼 수 없는 앱';
      frame.replaceChildren(el('div', { class: 'empty' }, el('p', { text: res.why }), el('a', { class: 'btn', href: './', text: '놀이공원으로 돌아가기' })));
      $('#cheer').hidden = true;
      $('#reportBtn').hidden = true;
      $('#full').hidden = true;
      return;
    }
    const a = res.app;
    document.title = a.title + ' | 바이브코딩 놀이공원';
    if (a.spot) $('#back').href = './#spot=' + encodeURIComponent(a.spot);
    $('#title').textContent = a.title;
    $('#by').textContent = a.nick + ' · ' + a.cls;
    $('#intro').textContent = a.intro;
    const badge = $('#badge');
    badge.replaceChildren(appIcon(a.emoji));
    badge.style.setProperty('--bg', C.COLORS[a.color] || C.COLORS.blue);

    // 탑승 안내(만든 이유·사용법): 넓은 화면(놀이공원 창 포함)은 늘 펼친 채로 시작하고, 좁은 화면은 접어 둔다
    (function guide() {
      const intent = String(a.intent || ''), howto = String(a.howto || '');
      if (!intent && !howto) return;
      const box = $('#guide'), btn = $('#guideBtn'), body = $('#guideBody');
      const narrow = () => matchMedia('(max-width: 860px)').matches;
      $('#intent').textContent = intent;
      $('#intentPart').hidden = !intent;
      fillSteps($('#howto'), howto);
      $('#howtoPart').hidden = !howto;
      box.hidden = false;
      const set = (open) => { box.classList.toggle('closed', !open); btn.setAttribute('aria-expanded', String(open)); body.hidden = !open; };
      set(!narrow());
      btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
    })();
    const open = a.link ? C.checkLink(a.link) : null;
    if (open) frame.replaceChildren(openCard(open, q.get('opened') === '1'));
    else frame.replaceChildren(appFrame(res.html, { id: a.id, persist: true, title: a.title + ' (학생 앱)', onFull: () => { cheerMsg.textContent = '이 기기의 저장 공간이 가득 차서 앱의 기록을 남기지 못했어요.'; } }));

    const full = $('#full');
    if (open || !(document.fullscreenEnabled || document.webkitFullscreenEnabled)) full.hidden = true;
    full.addEventListener('click', () => {
      const box = $('#frame');
      (box.requestFullscreen || box.webkitRequestFullscreen).call(box);
    });

    // 스티커
    let counts = Object.assign({ idea: 0, useful: 0, design: 0 }, a.counts);
    const mineAll = store.get('vg:stickers', {});
    const mine = new Set(Array.isArray(mineAll[a.id]) ? mineAll[a.id] : []);
    const busy = {};
    let pending = null;
    const wrap = $('#stickers');
    const buttons = {};
    STICKERS.forEach((s) => {
      const b = el('button', { type: 'button', class: 'sticker', 'data-kind': s.kind, onclick: () => toggle(s.kind) },
        el('span', { class: 'emoji', 'aria-hidden': 'true' }, PI.el(s.icon)), el('span', { class: 'label', text: s.label }), el('span', { class: 'n' }));
      buttons[s.kind] = b;
      wrap.append(b);
    });
    function paint() {
      STICKERS.forEach((s) => {
        const b = buttons[s.kind];
        b.setAttribute('aria-pressed', String(mine.has(s.kind)));
        const n = $('.n', b), v = String(counts[s.kind]);
        if (n.textContent !== v) { const first = n.textContent === ''; n.textContent = v; if (!first) FX.roll(n); }
        b.setAttribute('aria-label', s.label + ', ' + counts[s.kind] + '장' + (mine.has(s.kind) ? ', 붙였어요' : ''));
      });
    }
    function saveMine() {
      const all = store.get('vg:stickers', {});
      if (mine.size) all[a.id] = Array.from(mine); else delete all[a.id];
      store.set('vg:stickers', all);
    }
    async function toggle(kind) {
      if (busy[kind]) return;
      if (!res.stickers) { cheerMsg.textContent = '지금은 스티커를 받지 않아요.'; return; }
      const on = !mine.has(kind);
      const before = counts[kind];
      if (on) mine.add(kind); else mine.delete(kind);
      counts[kind] = Math.max(0, counts[kind] + (on ? 1 : -1));
      saveMine();
      paint();

      busy[kind] = true;
      const r = await post({ action: 'sticker', id: a.id, kind: kind, on: on, device: device(), code: store.get('vg:cheer-code', '') });
      busy[kind] = false;
      if (r.ok) {
        counts = Object.assign(counts, r.counts);
        if (on && r.added === true) FX.burst(buttons[kind], STICKERS.find((s) => s.kind === kind).icon);
        cheerMsg.textContent = on && r.added === false ? '이미 붙인 스티커예요.' : on ? '응원을 붙였어요! 만든 친구에게 힘이 돼요.' : '스티커를 뗐어요.';
      } else {
        if (on) mine.delete(kind); else mine.add(kind);
        saveMine();
        counts[kind] = before;
        cheerMsg.textContent = r.why;
        if (r.needCode) { pending = kind; $('#codebox').hidden = false; $('#cheerCode').focus(); }
      }
      paint();
    }
    $('#codebox').addEventListener('submit', (e) => {
      e.preventDefault();
      store.set('vg:cheer-code', $('#cheerCode').value.trim());
      $('#codebox').hidden = true;
      if (pending) { const k = pending; pending = null; toggle(k); }
    });
    if (!res.stickers) { cheerMsg.textContent = '지금은 스티커를 받지 않아요. 받은 스티커 수만 보여요.'; wrap.classList.add('off'); }
    paint();

    // 알리기
    const reported = store.get('vg:reported', []);
    const rb = $('#reportBtn'), panel = $('#report');
    const doneReport = () => { rb.textContent = '알렸어요'; rb.disabled = true; };
    if (reported.indexOf(a.id) >= 0) doneReport();
    rb.addEventListener('click', () => { panel.hidden = !panel.hidden; if (!panel.hidden) $('button', panel).focus(); });
    const opts = $('#reportOpts');
    REASONS.forEach((x) => opts.append(el('button', { type: 'button', text: x.label, onclick: () => send(x.reason) })));
    opts.append(el('button', { type: 'button', class: 'ghost', text: '취소', onclick: () => { panel.hidden = true; rb.focus(); } }));
    async function send(reason) {
      $$('button', opts).forEach((b) => { b.disabled = true; });
      const r = await post({ action: 'report', id: a.id, reason: reason, device: device() });
      $$('button', opts).forEach((b) => { b.disabled = false; });
      if (r.ok) {
        reported.push(a.id);
        store.set('vg:reported', reported.slice(-200));
        doneReport();
        panel.hidden = true;
        cheerMsg.textContent = '알려 줘서 고마워요. 선생님이 확인할게요.';
      } else $('#reportMsg').textContent = r.why;
    }
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { panel.hidden = true; rb.focus(); } });
  }

  /* ───────── 올리기·고치기 (upload.html) ───────── */

  // 썸네일: 숨긴 칸(1000×625)에서 앱을 열고 첫 화면을 그림으로 만든다. 실패하면 이모지 카드를 쓴다.
  // html2canvas는 분리된 칸 안에서 복제용 칸을 읽지 못해 쓸 수 없다. html-to-image의 SVG 방식은 칸을 만들지 않는다.
  const CAPTURE = '<script src="https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js"><\/script>' +
    "<script>(function(){var sent=false;function done(v){if(sent)return;sent=true;try{parent.postMessage({vg:'thumb',v:v||''},'*')}catch(e){}}" +
    "function bgOf(n){var c=getComputedStyle(n).backgroundColor;return c&&c!=='rgba(0, 0, 0, 0)'&&c!=='transparent'?c:''}" +
    "function shoot(){if(!window.htmlToImage)return done('');var W=innerWidth,H=innerHeight,bg=bgOf(document.body)||bgOf(document.documentElement)||'#ffffff';" +
    "htmlToImage.toSvg(document.body,{width:W,height:H,skipFonts:true,cacheBust:false,imagePlaceholder:'data:image/gif;base64,R0lGODlhAQABAAAAACw='}).then(function(svg){" +
    "var img=new Image();img.onload=function(){try{var o=document.createElement('canvas');o.width=640;o.height=400;var g=o.getContext('2d');" +
    "g.fillStyle=bg;g.fillRect(0,0,640,400);g.drawImage(img,0,0,640,400);var q=0.78,v=o.toDataURL('image/jpeg',q);" +
    "while(v.length>190000&&q>0.3){q-=0.12;v=o.toDataURL('image/jpeg',q)}done(v)}catch(e){done('')}};img.onerror=function(){done('')};img.src=svg})" +
    "['catch'](function(){done('')})}" +
    "if(document.readyState==='complete')setTimeout(shoot,900);else addEventListener('load',function(){setTimeout(shoot,900)});setTimeout(function(){done('')},10000)})();<\/script>";

  function capture(html) {
    return new Promise((resolve) => {
      const f = appFrame(html, { sandbox: QUIET_SANDBOX, quiet: true, tail: CAPTURE, title: '썸네일 만들기' });
      f.className = 'capture';
      f.setAttribute('aria-hidden', 'true');
      f.tabIndex = -1;
      let over = false;
      const on = (e) => { if (e.source === f.contentWindow && e.data && e.data.vg === 'thumb') finish(e.data.v); };
      function finish(v) {
        if (over) return;
        over = true;
        window.removeEventListener('message', on);
        f.remove();
        resolve(C.validThumb(v) ? v : '');
      }
      window.addEventListener('message', on);
      document.body.append(f);
      setTimeout(() => finish(''), 12000);
    });
  }

  async function readHtmlFile(file) {
    const buf = await file.arrayBuffer();
    let text = new TextDecoder('utf-8').decode(buf);
    const bad = (s) => (s.match(/\uFFFD/g) || []).length;
    if (bad(text)) {
      try { const k = new TextDecoder('euc-kr').decode(buf); if (bad(k) < bad(text)) text = k; } catch (e) { /* 지원 안 함 */ }
    }
    return text.replace(/^\uFEFF/, '');
  }

  function parseAppId(s) {
    s = String(s || '').trim();
    const m = /[?&]id=([a-z0-9]{6})\b/i.exec(s) || /^([a-z0-9]{6})$/i.exec(s);
    return m ? m[1].toLowerCase() : '';
  }

  const TEXT_FIELDS = ['intent', 'howto'];
  const ALL_FIELDS = ['nick', 'title', 'intro', 'shout', 'intent', 'howto'];

  function uploadPage() {
    if (!API) {
      ['.tabs', '#tab-new', '#tab-edit'].forEach((q) => { $(q).hidden = true; });
      $('main').append(closedSign(el('a', { class: 'btn', href: './', text: '놀이공원으로 돌아가기' })));
      return;
    }
    const W = window.ParkWorld;
    const S = { mode: 'new', stallType: 'arcade', shapesReady: false, html: '', link: '', thumb: '', check: null, cls: '', code: '', target: null, busy: false, token: 0, emoji: C.EMOJIS[0], color: 'blue', touched: {},
      avatar: Math.floor(Math.random() * C.AVATARS), spot: '', want: (new URLSearchParams(location.search).get('spot') || '').toUpperCase(), apps: [], taken: new Set(), mapReady: false };
    const form = $('#appForm'), sendBtn = $('#send'), sendMsg = $('#sendMsg');

    // 탭
    $$('[role="tab"]').forEach((t) => t.addEventListener('click', () => setTab(t.dataset.tab)));
    function setTab(tab) {
      $$('[role="tab"]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === tab)));
      $('#tab-new').hidden = tab !== 'new';
      $('#tab-edit').hidden = tab !== 'edit';
      $('#done').hidden = true;
      form.hidden = true;
      resetForm();
      S.mode = tab;
      if (tab === 'new' && S.cls) showForm();
    }

    // 1. 반 코드
    $('#code').value = store.get('vg:upload-code', '');
    $('#codeForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = $('#code').value.trim();
      const msg = $('#codeMsg');
      if (!code) { msg.textContent = '반 코드를 넣어 주세요.'; return; }
      msg.textContent = '확인하고 있어요…';
      msg.className = 'msg';
      const r = await post({ action: 'hello', code: code });
      if (!r.ok) { msg.textContent = r.why; msg.className = 'msg bad'; return; }
      S.cls = r.cls; S.code = code;
      store.set('vg:upload-code', code);
      msg.textContent = r.cls + ' 반으로 올려요.';
      msg.className = 'msg good';
      showForm();
      $('#pick').focus();
    });

    // 앱 파일
    const fileInput = $('#file'), drop = $('#drop');
    $('#pick').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => { if (fileInput.files[0]) takeFile(fileInput.files[0]); fileInput.value = ''; });
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove('over')));
    drop.addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) takeFile(f); });
    $('#usePaste').addEventListener('click', () => {
      const t = $('#paste').value;
      if (!t.trim()) { $('#fileName').textContent = '붙여 넣은 코드가 없어요.'; return; }
      loadHtml(t, '붙여 넣은 코드');
    });
    async function takeFile(f) {
      if (!/\.html?$/i.test(f.name)) { $('#fileName').textContent = '.html 파일을 골라 주세요. (지금 고른 파일: ' + f.name + ')'; return; }
      loadHtml(await readHtmlFile(f), f.name);
    }
    // 링크로 올리기: 링크는 모두 「새 창으로 여는 가판대」다(가져오지 않음). 자동 점검을 못 하므로 선생님이 확인한 뒤 공개된다.
    const AI_HOSTS = [/(^|\.)chatgpt\.com$/, /(^|\.)openai\.com$/, /^gemini\.google\.com$/, /^g\.co$/, /^aistudio\.google\.com$/,
      /(^|\.)claude\.ai$/, /(^|\.)claude\.site$/, /^copilot\.microsoft\.com$/, /(^|\.)perplexity\.ai$/, /(^|\.)wrtn\.ai$/];
    function linkWhy(input, why) {
      let h = '';
      try { h = new URL(/^[a-z][a-z0-9+.-]*:/i.test(input.trim()) ? input.trim() : 'https://' + input.trim()).hostname.toLowerCase(); } catch (e) { h = ''; }
      if (AI_HOSTS.some((re) => re.test(h))) return 'AI 대화의 공유 링크로는 가판대를 세울 수 없어요. AI 화면에서 코드를 복사해 「코드를 붙여 넣을래요」에 넣거나, .html 파일로 저장해 올려 주세요.';
      if (/(^|\.)github\.com$/.test(h) || h === 'raw.githubusercontent.com') return 'github.com 주소는 코드 화면이에요. 저장소의 Settings → Pages에서 만든 주소(아이디.github.io/저장소)를 넣거나, 코드를 복사해 「코드를 붙여 넣을래요」에 넣어 주세요.';
      return why;
    }
    // 앞서 고른 링크가 있으면 내려놓는다(틀린 주소를 넣었는데 예전 링크로 올라가지 않게)
    function dropLink() { if (S.link) { S.link = ''; renderCheck(); drawCard(); validate(); } }
    function linkBad(why) { dropLink(); $('#fileName').textContent = why; $('#linkUrl').setAttribute('aria-invalid', 'true'); }
    // 구글 드라이브 링크인지: 파일 번호(id)나 안내 글을 돌려준다. 드라이브가 아니면 null
    function driveId(input) {
      const t = String(input || '').trim();
      let u;
      try { u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : 'https://' + t); } catch (e) { return null; }
      const h = u.hostname.toLowerCase();
      if (h !== 'drive.google.com' && h !== 'drive.usercontent.google.com' && h !== 'docs.google.com') return null;
      if (/^\/(document|spreadsheets|presentation|forms)\//.test(u.pathname)) return { why: '구글 문서·시트·슬라이드는 앱이 아니에요. AI가 만든 HTML 파일을 드라이브에 올려 공유한 링크를 넣어 주세요.' };
      if (/\/folders\/|\/folderview/.test(u.pathname)) return { why: '폴더 말고 HTML 파일 하나의 링크를 넣어 주세요. 드라이브에서 파일을 오른쪽 클릭 → 공유 → 링크 복사를 해요.' };
      const m = /\/file\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]+)/.exec(u.pathname);
      const id = m ? m[1] : u.searchParams.get('id') || '';
      if (!/^[A-Za-z0-9_-]{10,200}$/.test(id)) return { why: '구글 드라이브 파일 링크가 아니에요. 드라이브에서 파일을 오른쪽 클릭 → 공유 → 링크 복사로 받은 주소를 넣어 주세요.' };
      return { id: id };
    }
    // 구글 드라이브에 공유한 HTML 파일: 읽기 보관소(Worker)가 대신 내려받고, 그 뒤는 파일 올리기와 똑같다
    async function fromDrive(d) {
      const btn = $('#useLink');
      if (btn.disabled) return;
      if (d.why) { linkBad(d.why); return; }
      if (!READ) { linkBad('지금은 구글 드라이브 링크를 가져올 수 없어요. 드라이브에서 파일을 내려받아 「파일 고르기」로 올려 주세요.'); return; }
      btn.disabled = true;
      const token = ++S.token;
      $('#linkUrl').removeAttribute('aria-invalid');
      $('#fileName').textContent = '구글 드라이브에서 파일을 내려받고 있어요…';
      let r = null;
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000);
      try {
        const res = await fetch(READ + (READ.indexOf('?') >= 0 ? '&' : '?') + 'a=drive&id=' + encodeURIComponent(d.id), { credentials: 'omit', cache: 'no-store', signal: ctl.signal });
        try { r = await res.json(); } catch (e) { r = null; }
        if (!r) r = { ok: false, why: '구글 드라이브에서 가져오지 못했어요. 잠시 뒤 다시 해 보세요.' };
      } catch (e) {
        r = { ok: false, why: e && e.name === 'AbortError' ? '구글 드라이브가 너무 늦게 답해요. 잠시 뒤 다시 해 보세요.' : '가져오는 길이 막혀 있어요. 드라이브에서 파일을 내려받아 「파일 고르기」로 올려 주세요.' };
      } finally { clearTimeout(timer); btn.disabled = false; }
      if (token !== S.token) return;
      if (!r.ok || typeof r.text !== 'string') { linkBad(r.why || '구글 드라이브에서 가져오지 못했어요.'); return; }
      loadHtml(r.text, '구글 드라이브 ' + (r.name || '파일'));
    }
    function fromLink() {
      const v = $('#linkUrl').value;
      const d = driveId(v);
      if (d) { fromDrive(d); return; }
      const lk = C.checkLink(v);
      if (!lk.ok) { linkBad(linkWhy(v, lk.why)); return; }
      S.token++;
      S.html = ''; S.thumb = ''; S.check = null; S.link = lk.url;
      $('#linkUrl').removeAttribute('aria-invalid');
      $('#fileName').textContent = '고른 앱: 새 창으로 여는 링크 (' + lk.host + ')';
      $('#thumbNote').textContent = '';
      $('#previewWrap').hidden = true;
      $('#preview').replaceChildren();
      renderCheck(); drawCard(); validate();
      $('#checkOut').scrollIntoView({ block: 'nearest' });
    }
    $('#useLink').addEventListener('click', fromLink);
    $('#linkUrl').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); fromLink(); } });

    function loadHtml(text, name) {
      S.html = text; S.link = '';
      S.thumb = '';
      S.check = C.checkHtml(text);
      $('#fileName').textContent = '고른 앱: ' + name + ' (' + Math.ceil(C.utf8Bytes(text) / 1024) + 'KB)';
      renderCheck();
      const wrap = $('#previewWrap');
      if (S.check.block.length && /빈 파일|파일 크기|HTML 아님/.test(S.check.block[0].kind)) { wrap.hidden = true; validate(); return; }
      wrap.hidden = false;
      $('#preview').replaceChildren(appFrame(text, { title: '미리보기' }));
      const token = ++S.token;
      $('#thumbNote').textContent = '가판대 창에 보일 앱 첫 화면 그림을 만드는 중이에요…';
      capture(text).then((v) => {
        if (token !== S.token) return;
        S.thumb = v;
        $('#thumbNote').textContent = v ? '앱 첫 화면 그림을 만들었어요. 가판대 창에 보여요.' : '첫 화면 그림을 만들지 못했어요. 가판대 창에는 이모지만 보여요.';
        drawCard();
      });
      drawCard();
      validate();
    }

    function renderCheck() {
      const out = $('#checkOut');
      out.replaceChildren();
      if (S.link) {
        out.append(el('div', { class: 'check hold' },
          el('strong', { text: '새 창으로 여는 가판대예요. 선생님이 열어 보고 확인한 뒤 가판대가 서요.' }),
          el('p', { text: '놀이공원의 자동 점검을 거치지 않아요. 올리기 전에 앱 화면에 실명·학번·연락처·얼굴 사진이 없는지 직접 확인해 주세요.' }),
          el('a', { class: 'btn ghost small', href: S.link, target: '_blank', rel: 'noopener noreferrer', text: '내 앱 새 창에서 확인하기 ↗' })));
        return;
      }
      const r = S.check;
      if (!r) return;
      if (r.block.length) {
        out.append(el('div', { class: 'check bad' },
          el('strong', { text: '올리기 전에 고쳐야 해요' }),
          el('ul', null, r.block.map((x) => el('li', null,
            el('b', { text: (x.line ? x.line + '번째 줄 · ' : '') + x.kind + (x.sample ? ' (' + x.sample + ')' : '') }), ' ', x.tip))),
          el('p', { text: 'AI에게 "이 부분을 지워 줘"라고 부탁하거나 메모장에서 그 줄을 지운 뒤 다시 골라 주세요.' })));
      } else if (r.hold.length) {
        out.append(el('div', { class: 'check hold' },
          el('strong', { text: '올릴 수 있어요. 다만 선생님이 확인한 뒤 가판대가 서요.' }),
          el('ul', null, r.hold.map((x) => el('li', { text: (x.line ? x.line + '번째 줄 · ' : '') + x.kind })))));
      } else {
        out.append(el('div', { class: 'check good' }, el('strong', { text: '점검 통과! 올리면 바로 놀이공원에 가판대가 서요.' })));
      }
    }

    // 3. 가판대 꾸미기: 지킴이 동물, 가판대 색, 간판 그림(픽셀 아이콘), 말풍선
    const emojis = $('#emojis'), colors = $('#colors'), animals = $('#animals');
    const COLOR_NAMES = { blue: '파랑', mint: '민트', orange: '주황', pink: '분홍', yellow: '노랑', purple: '보라' };
    C.EMOJIS.forEach((em) => { const n = PI.ofEmoji(em, 'bulb'); emojis.append(el('button', { type: 'button', 'data-v': em, 'aria-label': '간판 그림 ' + PI.label(n), title: PI.label(n), onclick: () => { S.emoji = em; pickers(); drawCard(); validate(); } }, PI.el(n))); });
    Object.keys(C.COLORS).forEach((k) => colors.append(el('button', { type: 'button', 'data-v': k, 'aria-label': '가판대 색 ' + (COLOR_NAMES[k] || k), style: '--c:' + (W.CANDY[k] || W.CANDY.blue).main, onclick: () => { S.color = k; pickers(); drawCard(); validate(); } })));
    W.ANIMALS.forEach((an, i) => animals.append(el('button', { type: 'button', 'data-v': i, 'aria-label': an.name, onclick: () => { S.avatar = i; pickers(); drawCard(); validate(); } },
      el('canvas', { width: 40, height: 50, 'aria-hidden': 'true' }), el('span', { text: an.name }))));
    function sprite(cv, av, col, scale) {
      const g = cv.getContext('2d'), a = W.avatar(av, col, 0, 0);
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, cv.width, cv.height);
      g.drawImage(a, Math.round((cv.width - a.width * scale) / 2), Math.round((cv.height - a.height * scale) / 2), a.width * scale, a.height * scale);
    }
    const shapes = $('#shapes');
    function makeShapes() {
      const types = C.STALL_TYPES.slice();
      if (S.target && S.target.legacy) types.unshift('');
      shapes.replaceChildren(...types.map((type) => el('button', { type: 'button', 'data-v': type,
        onclick: () => { S.stallType = type; pickers(); drawCard(); validate(); } },
        el('canvas', { width: 50, height: 50, 'aria-hidden': 'true' }), el('span', { text: W.SHOP_NAMES[type] || '기존 천막' }))));
    }
    function pickers() {
      $$('button', shapes).forEach((b) => {
        const type = b.dataset.v;
        b.setAttribute('aria-pressed', String(type === S.stallType));
        const g = $('canvas', b).getContext('2d'), art = W.stallArt(S.color, 'stall', type);
        g.clearRect(0,0,50,50);
        W.drawStall(g,0,0,art,S.avatar,S.color);
        PI.draw(g,PI.ofEmoji(S.emoji, 'bulb'),18,34,1);
      });
      $$('button', emojis).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === S.emoji)));
      $$('button', colors).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === S.color)));
      $$('button', animals).forEach((b) => { b.setAttribute('aria-pressed', String(Number(b.dataset.v) === S.avatar)); sprite($('canvas', b), Number(b.dataset.v), S.color, 2); });
    }
    ALL_FIELDS.forEach((k) => $('#' + k).addEventListener('input', () => { drawCard(); validate(); }));
    // 설명 칸은 다 쓰고 나간 뒤(blur)나 10자를 넘긴 뒤에 「10자 이상」 안내를 보여 준다
    TEXT_FIELDS.concat('shout').forEach((k) => $('#' + k).addEventListener('blur', () => { S.touched[k] = true; validate(); }));
    $('#agree').addEventListener('change', validate);

    function fields() {
      return { nick: $('#nick').value, title: $('#title').value, intro: $('#intro').value, shout: $('#shout').value, intent: $('#intent').value, howto: $('#howto').value,
        emoji: S.emoji, color: S.color, avatar: S.avatar, spot: S.spot, ...(S.shapesReady ? { stallType: S.stallType } : {}) };
    }
    // 가판대 미리보기: 지도와 같은 픽셀 그림 위에 간판 그림과 말풍선을 얹는다
    function drawCard() {
      const f = C.checkFields(fields()).clean;
      const cv = $('#stallCanvas'), g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.fillStyle = '#93d46c'; g.fillRect(0, 0, cv.width, cv.height);
      g.fillStyle = '#f7e8cb'; g.fillRect(0, 60, cv.width, cv.height - 60);
      g.fillStyle = 'rgba(43,33,64,.18)'; g.fillRect(9, 58, 50, 3);
      const art = W.stallArt(S.color, 'stall', S.shapesReady ? S.stallType : '');
      W.drawStall(g, 9, 11, art, S.avatar, S.color);
      $('#stallEmoji').replaceChildren(appIcon(f.emoji));
      $('#stallShout').textContent = f.shout || '말풍선에 쓸 말';
      $('#stallShout').classList.toggle('empty', !f.shout);
      $('#stallTitle').textContent = (f.title || '앱 이름') + ' · ' + (f.nick || '닉네임');
      if (S.spot) rich($('#stallSpot'), zoneIcon(S.spot), zoneName(S.spot) + ' · ' + S.spot + ' 자리'); else $('#stallSpot').textContent = '자리는 5단계에서 골라요';
      const n = C.cleanLine($('#shout').value).length;
      $('#shoutCount').textContent = n + ' / ' + C.LIMIT.shout;
      $('#shoutCount').classList.toggle('over', n > C.LIMIT.shout);
    }
    const zoneOf = (spot) => W.ZONES.find((x) => x.id === String(spot)[0]);
    const zoneName = (spot) => { const z = zoneOf(spot); return z ? z.name : ''; };
    const zoneIcon = (spot) => { const z = zoneOf(spot); return z ? z.icon : ''; };

    // 5. 자리 고르기: 지도 그림 + 구역별 자리 단추(단추가 진짜 고르는 곳, 지도는 위치를 보여 준다)
    const zonesBox = $('#spotZones');
    W.ZONES.forEach((z) => {
      const grid = el('div', { class: 'spot-grid' });
      C.SPOTS.filter((id) => id[0] === z.id).forEach((id) => grid.append(el('button', { type: 'button', class: 'spot', 'data-v': id, text: id, onclick: () => pickSpot(id) })));
      zonesBox.append(el('fieldset', { class: 'zone-set', style: '--zc:' + z.col }, el('legend', null, PI.el(z.icon), ' ' + z.id + ' ' + z.name), grid));
    });
    const own = () => (S.mode === 'edit' && S.target ? S.target.spot : '');
    const free = (id) => !S.taken.has(id) || id === own();
    function pickSpot(id) {
      if (!C.validSpot(id) || !free(id)) return;
      S.spot = id;
      paintSpots(); drawCard(); validate();
    }
    function paintSpots() {
      $$('button.spot', zonesBox).forEach((b) => {
        const id = b.dataset.v, ok = free(id), mine = id === S.spot;
        b.disabled = !ok;
        b.setAttribute('aria-pressed', String(mine));
        b.classList.toggle('own', id === own() && !!own());
        b.setAttribute('aria-label', id + (mine ? ' 고른 자리' : id === own() && own() ? ' 지금 내 자리' : ok ? ' 빈 자리' : ' 친구 가판대가 있어요'));
      });
      const pin = $('#spotPin'), s = W.SPOT[S.spot];
      pin.hidden = !s;
      if (s) { pin.style.left = (s.cx / (W.W * W.T) * 100) + '%'; pin.style.top = (s.y / (W.H * W.T) * 100) + '%'; }
      if (S.spot) rich($('#spotNow'), zoneIcon(S.spot), zoneName(S.spot) + ' · ' + S.spot + ' 자리를 골랐어요.'); else $('#spotNow').textContent = '아직 자리를 고르지 않았어요.';
    }
    let mapRequest = 0;
    $('#retryMap').addEventListener('click', loadMap);
    async function loadMap() {
      S.mapReady = false;
      $('#retryMap').hidden = true;
      validate();
      const request = ++mapRequest;
      $('#spotNow').textContent = '놀이공원 지도를 불러오는 중이에요…';
      const r = await get({ a: 'list' });
      if (request !== mapRequest) return;
      // 이전 서버가 선택값을 조용히 버리는 일을 막는다.
      S.shapesReady = !!(r.ok && r.stallTypes);
      $('#shapeField').hidden = !S.shapesReady;
      if (!r.ok) {
        $('#spotNow').textContent = '지도 불러오기 실패';
        $('#spotErr').textContent = '지도를 받지 못했어요. 자리와 가판대 모양을 다시 불러와 주세요.';
        $('#retryMap').hidden = false;
        return;
      }
      $('#retryMap').hidden = true;
      $('#spotErr').textContent = '';
      if (S.shapesReady) { makeShapes(); pickers(); }
      S.apps = r.apps || []; S.taken = new Set((r.taken || []).concat(S.apps.map((a) => a.spot)).filter(Boolean));
      const mine = own();
      const cv = $('#spotCanvas');
      const reserved = new Set((r.taken || []).filter((id) => id !== mine));
      const snap = W.snapshot(S.apps.filter((a) => a.spot !== mine), 0, { reserved });
      const ctx = snap.getContext('2d');
      ctx.font = 'bold 20px Galmuri11, monospace'; ctx.textAlign = 'center';
      W.SPOTS.forEach((s) => {
        ctx.fillStyle = W.INK; ctx.fillRect(s.cx - 19, s.y + 45, 38, 25);
        ctx.fillStyle = free(s.id) ? '#fff39e' : '#c5c4d5';
        ctx.fillText(s.id,s.cx,s.y+65);
      });
      cv.width = snap.width; cv.height = snap.height;
      cv.getContext('2d').drawImage(snap, 0, 0);
      S.mapReady = true;
      if (S.spot && !free(S.spot)) S.spot = '';
      if (!S.spot && S.want && free(S.want)) S.spot = S.want;
      if (S.want && S.taken.has(S.want) && S.want !== mine) $('#spotErr').textContent = S.want + ' 자리는 그사이 친구가 가판대를 세웠어요. 다른 빈 자리를 골라 주세요.';
      paintSpots(); drawCard(); validate();
    }
    // 지도를 눌러도 가장 가까운 빈 자리를 고른다
    $('#spotCanvas').addEventListener('click', (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width * W.W * W.T, y = (e.clientY - r.top) / r.height * W.H * W.T;
      let best = '', bd = 1e9;
      W.SPOTS.forEach((s) => { if (!free(s.id)) return; const d = Math.hypot(s.cx - x, s.y + 24 - y); if (d < bd) { bd = d; best = s.id; } });
      if (best && bd < 60) pickSpot(best);
    });
    function validate() {
      const errs = C.checkFields(fields()).errors;
      const problems = [];
      if (S.mode === 'new' && !S.html && !S.link) problems.push('앱 파일을 골라 주세요.');
      if (S.check && S.html && S.check.block.length) problems.push('점검에서 걸린 곳을 고쳐 주세요.');
      ALL_FIELDS.forEach((k) => {
        const e = errs.find((x) => x.field === k);
        const input = $('#' + k), value = input.value;
        const long = TEXT_FIELDS.indexOf(k) >= 0;
        const text = long ? C.cleanText(value) : '';
        const show = value.trim() !== '' && (!long || S.touched[k] || text.length >= C.LIMIT.textMin);
        $('#' + k + 'Err').textContent = e && show ? e.msg : '';
        if (k === 'shout') { $('#shoutErr').textContent = e && value.trim() && (S.touched.shout || C.cleanLine(value).length >= C.LIMIT.shoutMin) ? e.msg : ''; }
        input.setAttribute('aria-invalid', String(!!(e && show)));
        if (e) problems.push(e.msg);
        if (long) {
          const cnt = $('#' + k + 'Count');
          cnt.textContent = text.length + ' / ' + C.LIMIT[k];
          cnt.classList.toggle('over', text.length > C.LIMIT[k] || (text && text.split('\n').length > C.LIMIT.textLines));
        }
      });
      ['avatar', 'spot', 'stallType'].forEach((k) => { const e = errs.find((x) => x.field === k); if (e) problems.push(e.msg); });
      if (!S.mapReady) problems.push('지도에서 자리를 확인한 뒤 올릴 수 있어요.');
      else if (S.spot && !free(S.spot)) problems.push('친구가 먼저 고른 자리예요. 다른 자리를 골라 주세요.');
      else if (S.spot) $('#spotErr').textContent = '';
      if (!$('#agree').checked) problems.push('공개 확인란에 체크해 주세요.');
      sendBtn.disabled = S.busy || problems.length > 0;
      if (!S.busy) { sendMsg.textContent = problems[0] || ''; sendMsg.className = 'msg'; }
    }

    function showForm() {
      form.hidden = false;
      const edit = S.mode === 'edit';
      $('#fileStep').textContent = edit ? '새 앱 파일 (바꿀 때만)' : '앱 파일';
      $('#fileHint').textContent = edit ? '새 파일·코드·링크를 넣지 않으면 앱 내용은 그대로예요. 받은 스티커는 그대로 남아요.' : 'AI가 만들어 준 HTML 파일을 고르거나 코드를 붙여 넣거나 구글 드라이브 링크를 넣으면 바로 점검하고 미리 보여 줘요. GitHub 같은 사이트에 올린 앱도 링크로 올릴 수 있어요.';
      sendBtn.textContent = edit ? '고친 내용 올리기' : '가판대 세우기';
      $('#deleteBox').hidden = !edit;
      pickers(); drawCard(); validate();
      loadMap();
    }
    function resetForm() {
      S.mapReady = false; S.stallType = 'arcade'; S.shapesReady = false; $('#shapeField').hidden = true; mapRequest++;
      S.html = ''; S.link = ''; S.thumb = ''; S.check = null; S.token++; S.target = null;
      ALL_FIELDS.forEach((k) => { $('#' + k).value = ''; $('#' + k).removeAttribute('aria-invalid'); });
      S.touched = {};
      $('#paste').value = '';
      $('#linkUrl').value = ''; $('#linkUrl').removeAttribute('aria-invalid');
      $('#agree').checked = false;
      $('#fileName').textContent = '';
      $('#thumbNote').textContent = '';
      $('#checkOut').replaceChildren();
      $('#previewWrap').hidden = true;
      $('#preview').replaceChildren();
      $('#deleteConfirm').hidden = true;
      S.emoji = C.EMOJIS[0]; S.color = 'blue'; S.spot = ''; S.avatar = Math.floor(Math.random() * C.AVATARS);
      $('#spotErr').textContent = '';
    }

    // 올리기 / 고치기
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (sendBtn.disabled) return;
      S.busy = true; sendBtn.disabled = true;
      sendMsg.textContent = S.mode === 'edit' ? '고친 내용을 올리고 있어요…' : '올리고 있어요… 잠시만 기다려 주세요.';
      sendMsg.className = 'msg';
      const body = Object.assign(fields(), { device: device(), agree: true });
      if (S.link) body.link = S.link;
      else if (S.html) { body.html = S.html; body.thumb = S.thumb; }
      let r;
      if (S.mode === 'edit') r = await post(Object.assign(body, { action: 'update', id: S.target.id, editCode: S.target.editCode }));
      else r = await post(Object.assign(body, { action: 'upload', code: S.code }));
      S.busy = false;
      if (!r.ok) {
        if (r.block) { S.check = { block: r.block, hold: [] }; renderCheck(); }
        // 그사이 친구가 그 자리를 먼저 차지했으면 지도를 새로 그리고 다시 고르게 한다
        if (r.taken) {
          dropRead();
          r.taken.forEach((id) => S.taken.add(id));
          if (!free(S.spot)) { S.spot = ''; $('#spotErr').textContent = r.why; }
          loadMap();
        }
        validate();
        sendMsg.textContent = r.why;
        sendMsg.className = 'msg bad';
        return;
      }
      dropRead(r.id || S.target.id);
      const recent = store.get('vg:recent', []).filter((x) => x.id !== (r.id || S.target.id));
      recent.unshift({ id: r.id || S.target.id, title: body.title.trim() });
      store.set('vg:recent', recent.slice(0, 5));
      if (S.mode === 'edit') {
        const id = S.target.id;
        showDone({ edited: true, id: id, status: r.status, hold: r.hold, spot: r.spot || S.spot });
      } else showDone({ id: r.id, status: r.status, hold: r.hold, editCode: r.editCode, spot: r.spot || S.spot });
    });

    function showDone(d) {
      form.hidden = true;
      $('#tab-new').hidden = true;
      $('#tab-edit').hidden = true;
      const done = $('#done');
      done.hidden = false;
      rich($('#doneTitle'), d.edited ? 'tools' : 'party', d.edited ? '고친 내용을 올렸어요!' : '올렸어요!', true);
      const holdText = d.hold && d.hold.length ? ' (확인할 점: ' + d.hold.map((h) => h.kind).join(', ') + ')' : '';
      $('#doneStatus').textContent = d.status === '공개' ? zoneName(d.spot) + ' ' + d.spot + ' 자리에 가판대가 섰어요. 친구들에게 자리를 알려 주세요.' :
        d.status === '대기' ? '선생님이 확인한 뒤 ' + d.spot + ' 자리에 가판대가 서요.' + holdText : '지금은 숨겨져 있어요. 선생님께 여쭤보세요.';
      const link = $('#doneLink');
      link.href = './#spot=' + encodeURIComponent(d.spot);
      link.hidden = d.status !== '공개';
      $('#doneId').textContent = d.id;
      $('#codeBox').hidden = !d.editCode;
      $('#ticket').classList.toggle('no-stub', !d.editCode);
      if (d.editCode) $('#doneCode').textContent = fmtCode(d.editCode);
      const em = $('#doneEmoji');
      em.replaceChildren(appIcon(S.emoji));
      em.style.setProperty('--bg', C.COLORS[S.color] || C.COLORS.blue);
      done.scrollIntoView({ block: 'start' });
      FX.confetti();
      (link.hidden ? $('#again') : link).focus();
    }
    $('#copyCode').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText($('#doneCode').textContent); $('#copyCode').textContent = '복사했어요'; } catch (e) { $('#copyCode').textContent = '직접 적어 주세요'; }
    });
    $('#again').addEventListener('click', () => { $('#copyCode').textContent = '복사'; setTab('new'); });

    // 내 앱 고치기
    function recentChips() {
      const list = store.get('vg:recent', []);
      const box = $('#recent');
      box.replaceChildren();
      if (!list.length) return;
      box.append(el('span', { text: '이 기기에서 올린 앱: ' }), ...list.map((x) => el('button', { type: 'button', class: 'chip', text: x.title + ' (' + x.id + ')', onclick: () => { $('#eid').value = x.id; $('#ecode').focus(); } })));
    }
    recentChips();
    $('#findForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = $('#findMsg');
      const id = parseAppId($('#eid').value);
      const code = $('#ecode').value.trim();
      if (!id) { msg.textContent = '앱 주소나 6자리 앱 번호를 넣어 주세요.'; msg.className = 'msg bad'; return; }
      if (!code) { msg.textContent = '수정 코드를 넣어 주세요.'; msg.className = 'msg bad'; return; }
      msg.textContent = '찾고 있어요…'; msg.className = 'msg';
      const r = await post({ action: 'mine', id: id, editCode: code });
      if (!r.ok) { msg.textContent = r.why; msg.className = 'msg bad'; return; }
      resetForm();
      S.mode = 'edit';
      S.target = { id: id, editCode: code, cls: r.app.cls, spot: C.validSpot(r.app.spot) ? r.app.spot : '' };
      $('#nick').value = r.app.nick; $('#title').value = r.app.title; $('#intro').value = r.app.intro;
      $('#intent').value = r.app.intent || ''; $('#howto').value = r.app.howto || '';
      S.emoji = C.EMOJIS.indexOf(r.app.emoji) >= 0 ? r.app.emoji : C.EMOJIS[0];
      S.color = C.COLORS[r.app.color] ? r.app.color : 'blue';
      $('#shout').value = r.app.shout || '';
      if (C.validAvatar(r.app.avatar)) S.avatar = Number(r.app.avatar);
      S.stallType = C.STALL_TYPES.includes(r.app.stallType) ? r.app.stallType : '';
      S.target.legacy = !S.stallType;
      S.spot = S.target.spot;
      msg.textContent = '찾았어요: ' + r.app.title + ' · ' + r.note;
      msg.className = 'msg good';
      showForm();
      if (r.app.link) {
        $('#fileName').textContent = '지금 앱: 새 창으로 여는 링크 (' + r.app.link + ')';
        $('#linkUrl').value = r.app.link;
        $('#linkBox').open = true;
      }
    });
    $('#deleteBtn').addEventListener('click', () => { $('#deleteConfirm').hidden = false; $('#deleteNo').focus(); });
    $('#deleteNo').addEventListener('click', () => { $('#deleteConfirm').hidden = true; $('#deleteBtn').focus(); });
    $('#deleteYes').addEventListener('click', async () => {
      $('#deleteYes').disabled = true;
      const r = await post({ action: 'remove', id: S.target.id, editCode: S.target.editCode });
      $('#deleteYes').disabled = false;
      if (!r.ok) { $('#deleteMsg').textContent = r.why; return; }
      dropRead(S.target.id);
      store.set('vg:recent', store.get('vg:recent', []).filter((x) => x.id !== S.target.id));
      form.hidden = true;
      $('#deleteConfirm').hidden = true;
      const msg = $('#findMsg');
      msg.textContent = '앱을 지웠어요.';
      msg.className = 'msg good';
      $('#eid').value = ''; $('#ecode').value = '';
      resetForm();
      recentChips();
    });

    if (location.hash === '#edit') setTab('edit');
    window.addEventListener('hashchange', () => setTab(location.hash === '#edit' ? 'edit' : 'new'));
  }

  window.Gallery = { app: appPage, upload: uploadPage, _buildDoc: buildDoc, _parseAppId: parseAppId };
})();
