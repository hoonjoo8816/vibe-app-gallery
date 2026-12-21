/* 바이브코딩 전시관 공통 스크립트: 서버 연결, 학생 앱 실행 칸, 카드, 세 페이지의 동작 */
(function () {
  'use strict';

  const API = String(window.GALLERY_API || '').trim();
  const C = window.GalleryChecks;
  const STICKERS = [
    { kind: 'idea', emoji: '💡', label: '아이디어가 좋아요' },
    { kind: 'useful', emoji: '🛠️', label: '진짜 쓸모 있어요' },
    { kind: 'design', emoji: '🎨', label: '디자인이 멋져요' }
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

  function device() {
    let d = store.get('vg:device', '');
    if (!/^[a-z0-9]{16}$/.test(d)) {
      const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
      d = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => abc[b % 36]).join('');
      store.set('vg:device', d);
    }
    return d;
  }

  function shuffle(list) {
    const a = list.slice(), r = crypto.getRandomValues(new Uint32Array(a.length));
    for (let i = a.length - 1; i > 0; i--) { const j = r[i] % (i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  const isNew = (a) => a.at && Date.now() - a.at < 3 * 24 * 3600 * 1000;
  const fmtCode = (c) => String(c).replace(/^(.{4})(.{4})$/, '$1-$2');

  /* ───────── 놀이공원 효과 (동작 줄이기 설정이면 모두 건너뜀) ───────── */

  const FX = (function () {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const calm = () => reduce.matches;
    const CANDY = ['#ff5c8a', '#ffd23f', '#2fd6a6', '#4d6bff', '#8f5bff'];
    document.addEventListener('visibilitychange', () => document.documentElement.classList.toggle('paused', document.hidden));

    // 제목 글자를 하나씩 나눠 떨어지고 출렁이게 한다. 화면 읽기 프로그램은 aria-label의 온전한 제목을 읽는다.
    function title(h, text) {
      h.setAttribute('aria-label', text);
      let i = 0;
      const parts = [];
      text.split(/\s+/).filter(Boolean).forEach((word, wi) => {
        if (wi) parts.push(' ');
        parts.push(el('span', { class: 'w', 'aria-hidden': 'true' }, Array.from(word).map((ch) => el('span', { class: 'ch', style: '--i:' + (i++), text: ch }))));
      });
      h.replaceChildren(...parts);
    }

    // 마우스를 따라 풍선이 깊이별로 다르게 움직인다
    function parallax(box) {
      if (calm() || !fine.matches || !box) return;
      let raf = 0, x = 0, y = 0;
      window.addEventListener('pointermove', (e) => {
        x = e.clientX / innerWidth * 2 - 1;
        y = e.clientY / innerHeight * 2 - 1;
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; box.style.setProperty('--mx', x.toFixed(3)); box.style.setProperty('--my', y.toFixed(3)); });
      }, { passive: true });
    }

    // 화면 밖으로 나간 꾸밈은 멈춘다
    function watch(node) {
      if (!node || !('IntersectionObserver' in window)) return;
      new IntersectionObserver((ents) => ents.forEach((en) => node.classList.toggle('off', !en.isIntersecting))).observe(node);
    }

    // 카드가 마우스를 따라 3D로 기울고 빛이 반사된다
    function tilt(grid) {
      if (calm() || !fine.matches) return;
      let cur = null, raf = 0, ev = null;
      const reset = (c) => { c.classList.remove('tilt'); c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); };
      grid.addEventListener('pointermove', (e) => { ev = e; if (!raf) raf = requestAnimationFrame(apply); });
      grid.addEventListener('pointerleave', () => { if (cur) reset(cur); cur = null; });
      function apply() {
        raf = 0;
        const c = ev && ev.target.closest ? ev.target.closest('a.card') : null;
        if (c !== cur) { if (cur) reset(cur); cur = c; }
        if (!c) return;
        const r = c.getBoundingClientRect();
        const px = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
        const py = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
        c.classList.add('tilt');
        c.style.setProperty('--ry', ((px - 0.5) * 14).toFixed(2) + 'deg');
        c.style.setProperty('--rx', ((0.5 - py) * 12).toFixed(2) + 'deg');
        c.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
        c.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      }
    }

    // 스크롤하면 카드가 하나씩 튀어 오른다
    let io = null;
    function reveal(grid, cards) {
      if (calm() || !('IntersectionObserver' in window)) return;
      grid.classList.add('js-reveal');
      if (io) io.disconnect();
      else io = new IntersectionObserver((ents) => {
        let k = 0;
        ents.forEach((en) => {
          if (!en.isIntersecting) return;
          en.target.style.setProperty('--delay', Math.min(k++, 8) * 60 + 'ms');
          en.target.classList.add('in');
          io.unobserve(en.target);
        });
      }, { rootMargin: '0px 0px -40px 0px' });
      cards.forEach((c) => io.observe(c));
    }

    // 누른 카드의 그림이 앱 화면으로 커지며 이어지도록 이름을 붙인다(View Transitions, 지원하는 브라우저만)
    function morph(card, scope) {
      $$('.thumb', scope).forEach((t) => { t.style.viewTransitionName = ''; });
      const t = $('.thumb', card);
      if (t) t.style.viewTransitionName = 'app-hero';
    }

    function countUp(node, apps, stickers) {
      const put = (a, b) => { node.textContent = '앱 ' + a + '개 · 스티커 ' + b + '장'; };
      if (calm()) return put(apps, stickers);
      const t0 = performance.now();
      (function step(t) {
        const k = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - k, 3);
        put(Math.round(apps * e), Math.round(stickers * e));
        if (k < 1) requestAnimationFrame(step);
      })(t0);
    }

    function roll(n) {
      if (calm()) return;
      n.classList.remove('roll'); void n.offsetWidth; n.classList.add('roll');
    }

    // 스티커를 붙이면 이모지 조각이 터진다
    function burst(b, emoji) {
      if (calm()) return;
      b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
      const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.4, dist = 46 + Math.random() * 54, face = i % 3 === 0;
        const s = el('span', { class: 'spark' + (face ? '' : ' dot'), 'aria-hidden': 'true', text: face ? emoji : null,
          style: '--x:' + cx + 'px;--y:' + cy + 'px;--dx:' + (Math.cos(ang) * dist).toFixed(1) + 'px;--dy:' + (Math.sin(ang) * dist - 24).toFixed(1) +
            'px;--rot:' + Math.round(Math.random() * 360 - 180) + 'deg;--c:' + CANDY[i % CANDY.length] });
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

    return { calm: calm, title: title, parallax: parallax, watch: watch, tilt: tilt, reveal: reveal, morph: morph, countUp: countUp, roll: roll, burst: burst, confetti: confetti };
  })();

  // 서버 주소(config.js)가 비어 있을 때 보여 주는 「곧 개장해요」 간판
  function closedSign(extra) {
    return el('div', { class: 'soon', role: 'status' },
      el('div', { class: 'soon-sign' },
        el('div', { class: 'soon-emoji', 'aria-hidden': 'true', text: '🎪' }),
        el('h2', { text: '곧 개장해요!' }),
        el('p', { text: '전시관 문을 열 준비를 하고 있어요. 선생님이 연결을 마치면 여기에서 친구들의 앱을 만날 수 있어요.' }),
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
    if (!API) return { ok: false, setup: true, why: '아직 전시관 서버가 연결되지 않았어요. 선생님께 알려 주세요.' };
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 30000);
    try {
      const res = await fetch(url, Object.assign({ signal: ctl.signal, redirect: 'follow', credentials: 'omit' }, opts));
      const j = await res.json();
      return j && typeof j === 'object' ? j : { ok: false, why: '서버 답을 읽지 못했어요.' };
    } catch (e) {
      return { ok: false, net: true, why: '전시관 서버와 연결이 잘 안 돼요. 잠시 뒤 다시 해 주세요.' };
    } finally {
      clearTimeout(timer);
    }
  }
  const get = (params) => call(API + (API.indexOf('?') >= 0 ? '&' : '?') + new URLSearchParams(params), { method: 'GET' });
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

  /* ───────── 카드 ───────── */

  function setThumb(thumb, data) {
    if (!/^data:image\/jpeg;base64,/.test(data || '')) return;
    let img = $('img', thumb);
    if (!img) { img = el('img', { alt: '' }); thumb.prepend(img); }
    img.src = data;
    thumb.classList.add('has-img');
  }

  function card(a, opts) {
    opts = opts || {};
    const thumb = el('div', { class: 'thumb', style: '--bg:' + (C.COLORS[a.color] || C.COLORS.blue) },
      el('div', { class: 'face' }, el('span', { class: 'emoji', 'aria-hidden': 'true', text: a.emoji || '💡' }), el('span', { class: 'face-title', text: a.title || '앱 이름' })));
    if (opts.thumb) setThumb(thumb, opts.thumb);
    if (isNew(a)) thumb.append(el('span', { class: 'badge', text: '새 앱' }));
    const counts = el('div', { class: 'counts' }, STICKERS.map((s) => el('span', { class: 'count', title: s.label, 'aria-label': s.label + ' ' + ((a.counts && a.counts[s.kind]) || 0) + '장', text: s.emoji + ' ' + ((a.counts && a.counts[s.kind]) || 0) })),
      a.id ? el('span', { class: 'ticket-no', 'aria-hidden': 'true', text: 'No.' + a.id }) : null);
    const body = el('div', { class: 'body' },
      el('h2', { text: a.title || '앱 이름' }),
      el('p', { class: 'by', text: (a.nick || '닉네임') + (a.cls ? ' · ' + a.cls : '') }),
      el('p', { class: 'intro', text: a.intro || '한 줄 소개' }),
      counts);
    const link = opts.link !== false;
    return el(link ? 'a' : 'div', { class: 'card', href: link ? 'app.html?id=' + encodeURIComponent(a.id) : null, 'data-id': a.id || null }, thumb, body);
  }

  function thumbLoader(byId) {
    const queue = new Set();
    let running = 0, timer = 0;
    const key = (a) => 'vg:t:' + a.id + ':' + a.ver;
    const paint = (id, d) => $$('.card[data-id="' + CSS.escape(id) + '"] .thumb').forEach((t) => setThumb(t, d));
    function want(id) {
      const a = byId[id];
      if (!a || !a.thumb) return;
      let hit = null;
      try { hit = sessionStorage.getItem(key(a)); } catch (e) { /* 저장 안 됨 */ }
      if (hit) return paint(id, hit);
      queue.add(id);
      clearTimeout(timer);
      timer = setTimeout(pump, 60);
    }
    async function pump() {
      if (running >= 2 || !queue.size) return;
      const ids = Array.from(queue).slice(0, 12);
      ids.forEach((i) => queue.delete(i));
      running++;
      const r = await get({ a: 'thumbs', ids: ids.join(',') });
      running--;
      if (r.ok && r.thumbs) {
        Object.keys(r.thumbs).forEach((id) => {
          try { sessionStorage.setItem(key(byId[id]), r.thumbs[id]); } catch (e) { /* 가득 참 */ }
          paint(id, r.thumbs[id]);
        });
      }
      pump();
    }
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((ents) => {
      ents.forEach((en) => { if (en.isIntersecting) { io.unobserve(en.target); want(en.target.dataset.id); } });
    }, { rootMargin: '400px' }) : null;
    return { observe: (cards) => cards.forEach((c) => (io ? io.observe(c) : want(c.dataset.id))) };
  }

  /* ───────── 전시관 (index.html) ───────── */

  const RIDERS = ['📅', '🎮', '🎵', '🧪', '🌱', '💡', '🐾', '🌦️'];

  // 관람차 칸에 새로 올라온 앱을 태운다. 앱이 모자란 칸에는 기본 이모지가 탄다.
  function fillFerris(box, apps) {
    let links = 0;
    $$('.seat-in', box).forEach((seat, i) => {
      const a = apps[i];
      if (a) links++;
      seat.replaceChildren(a
        ? el('a', { class: 'gondola', href: 'app.html?id=' + encodeURIComponent(a.id), 'aria-label': a.title + ' 타러 가기' },
          el('span', { class: 'g-emoji', 'aria-hidden': 'true', text: a.emoji || '💡' }), el('span', { class: 'tip', 'aria-hidden': 'true', text: a.title }))
        : el('span', { class: 'gondola', 'aria-hidden': 'true' }, el('span', { class: 'g-emoji', text: RIDERS[i % RIDERS.length] })));
    });
    if (links) {
      box.removeAttribute('aria-hidden');
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', '새로 올라온 앱 관람차');
    }
  }

  // 새로 도착 띠: 같은 묶음을 두 번 이어 붙여 끊김 없이 흐르게 한다
  function fillMarquee(box, apps) {
    if (!apps.length) return;
    const track = $('.marquee-track', box);
    const item = (a, quiet) => el('a', { class: 'mq-item', href: 'app.html?id=' + encodeURIComponent(a.id), tabindex: quiet ? '-1' : null, 'aria-hidden': quiet ? 'true' : null },
      el('span', { 'aria-hidden': 'true', text: (a.emoji || '💡') + ' ' }), el('b', { text: a.title }), ' · ' + a.nick);
    const group = el('div', { class: 'mq-group' }, el('span', { class: 'mq-label', text: '🎉 새로 도착' }), apps.map((a) => item(a)));
    track.replaceChildren(group);
    box.hidden = false;
    if (FX.calm()) return;
    for (let k = 0; k < 8 && group.scrollWidth < box.clientWidth + 160; k++) apps.forEach((a) => group.append(item(a, true)));
    const copy = group.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    $$('a', copy).forEach((x) => x.setAttribute('tabindex', '-1'));
    track.append(copy);
    track.style.setProperty('--dur', Math.max(18, Math.round(group.scrollWidth / 70)) + 's');
    FX.watch(box);
  }

  async function index() {
    const grid = $('#grid'), msg = $('#msg'), hero = $('#hero'), head = $('#siteTitle');
    FX.title(head, head.textContent.trim());
    FX.parallax(hero);
    FX.watch(hero);
    if (!API) {
      $('#tools').hidden = true;
      grid.before(closedSign());
      return;
    }
    msg.textContent = '전시관을 불러오고 있어요…';
    const res = await get({ a: 'list' });
    if (!res.ok) { msg.textContent = res.why; msg.classList.add('bad'); return; }
    if (res.title) {
      if (res.title !== head.getAttribute('aria-label')) FX.title(head, res.title);
      document.title = res.title;
    }
    const total = res.apps.reduce((n, a) => n + a.counts.idea + a.counts.useful + a.counts.design, 0);
    FX.countUp($('#stat'), res.apps.length, total);
    if (!res.upload) { const b = $('#uploadBtn'); b.textContent = '올리기 쉬는 중'; b.classList.add('off'); }
    const latest = res.apps.slice().sort((x, y) => (y.at || 0) - (x.at || 0)).slice(0, 8);
    fillFerris($('#ferris'), latest);
    fillMarquee($('#marquee'), latest);

    const byId = {};
    res.apps.forEach((a) => { byId[a.id] = a; });
    const lists = { shuffle: shuffle(res.apps), new: res.apps.slice() };
    const state = { order: 'shuffle', cls: '', q: '' };
    const loader = thumbLoader(byId);

    const chips = $('#classes');
    const chip = (value, label) => el('button', { type: 'button', 'aria-pressed': String(state.cls === value), 'data-cls': value, text: label });
    if (res.classes.length > 1) chips.append(chip('', '전체'), ...res.classes.map((c) => chip(c, c)));
    chips.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      state.cls = b.dataset.cls;
      $$('button', chips).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      render();
    });
    $$('[data-order]').forEach((b) => b.addEventListener('click', () => {
      state.order = b.dataset.order;
      $$('[data-order]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      render();
    }));
    $('#q').addEventListener('input', (e) => { state.q = e.target.value.trim().toLowerCase(); render(); });
    FX.tilt(grid);
    grid.addEventListener('click', (e) => { const c = e.target.closest('a.card'); if (c) FX.morph(c, grid); });
    // 뒤로 가기로 돌아온 뒤에는 화면 전환 이름을 지운다(다음 카드와 겹치지 않게)
    window.addEventListener('pageshow', () => setTimeout(() => $$('.thumb', grid).forEach((t) => { t.style.viewTransitionName = ''; }), 800));

    function render() {
      const shown = lists[state.order].filter((a) => (!state.cls || a.cls === state.cls) &&
        (!state.q || (a.title + ' ' + a.nick + ' ' + a.intro).toLowerCase().indexOf(state.q) >= 0));
      const cards = shown.map((a) => card(a));
      grid.replaceChildren.apply(grid, cards);
      FX.reveal(grid, cards);
      loader.observe(cards);
      msg.classList.remove('bad');
      if (!res.apps.length) msg.textContent = '아직 올라온 앱이 없어요. 첫 번째 앱을 올려 보세요!';
      else if (!shown.length) msg.textContent = '찾는 앱이 없어요. 다른 낱말로 찾아보세요.';
      else msg.textContent = '';
    }
    render();
  }

  /* ───────── 앱 보기 (app.html) ───────── */

  async function appPage() {
    const id = (new URLSearchParams(location.search).get('id') || '').toLowerCase();
    const frame = $('#frame'), cheerMsg = $('#cheerMsg');
    if (!API) {
      $('#title').textContent = '곧 개장해요';
      frame.replaceChildren(closedSign(el('a', { class: 'btn', href: './', text: '전시관으로 돌아가기' })));
      $('#cheer').hidden = true;
      $('#reportBtn').hidden = true;
      $('#full').hidden = true;
      return;
    }
    const res = /^[a-z0-9]{6}$/.test(id) ? await get({ a: 'app', id: id }) : { ok: false, why: '앱 주소가 올바르지 않아요.' };
    if (!res.ok) {
      $('#title').textContent = '볼 수 없는 앱';
      frame.replaceChildren(el('div', { class: 'empty' }, el('p', { text: res.why }), el('a', { class: 'btn', href: './', text: '전시관으로 돌아가기' })));
      $('#cheer').hidden = true;
      $('#reportBtn').hidden = true;
      $('#full').hidden = true;
      return;
    }
    const a = res.app;
    document.title = a.title + ' | 바이브코딩 전시관';
    $('#title').textContent = a.title;
    $('#by').textContent = a.nick + ' · ' + a.cls;
    $('#intro').textContent = a.intro;
    const badge = $('#badge');
    badge.textContent = a.emoji || '💡';
    badge.style.setProperty('--bg', C.COLORS[a.color] || C.COLORS.blue);

    // 탑승 안내(만든 이유·사용법): 넓은 화면은 처음에 펼치고, 좁은 화면은 접어 둔다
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
      set(narrow() ? false : !store.get('vg:guide-closed', false));
      btn.addEventListener('click', () => {
        const open = btn.getAttribute('aria-expanded') !== 'true';
        set(open);
        if (!narrow()) store.set('vg:guide-closed', !open);
      });
    })();
    frame.replaceChildren(appFrame(res.html, { id: a.id, persist: true, title: a.title + ' (학생 앱)', onFull: () => { cheerMsg.textContent = '이 기기의 저장 공간이 가득 차서 앱의 기록을 남기지 못했어요.'; } }));

    const full = $('#full');
    if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) full.hidden = true;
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
        el('span', { class: 'emoji', 'aria-hidden': 'true', text: s.emoji }), el('span', { class: 'label', text: s.label }), el('span', { class: 'n' }));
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
      const before = Object.assign({}, counts);
      if (on) mine.add(kind); else mine.delete(kind);
      counts[kind] = Math.max(0, counts[kind] + (on ? 1 : -1));
      saveMine();
      paint();
      if (on) FX.burst(buttons[kind], STICKERS.find((s) => s.kind === kind).emoji);
      busy[kind] = true;
      const r = await post({ action: 'sticker', id: a.id, kind: kind, on: on, device: device(), code: store.get('vg:cheer-code', '') });
      busy[kind] = false;
      if (r.ok) {
        counts = Object.assign(counts, r.counts);
        cheerMsg.textContent = on ? '응원을 붙였어요! 만든 친구에게 힘이 돼요.' : '스티커를 뗐어요.';
      } else {
        if (on) mine.delete(kind); else mine.add(kind);
        saveMine();
        counts = before;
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
  const ALL_FIELDS = ['nick', 'title', 'intro', 'intent', 'howto'];

  function uploadPage() {
    if (!API) {
      ['.tabs', '#tab-new', '#tab-edit'].forEach((q) => { $(q).hidden = true; });
      $('main').append(closedSign(el('a', { class: 'btn', href: './', text: '전시관으로 돌아가기' })));
      return;
    }
    const S = { mode: 'new', html: '', thumb: '', check: null, cls: '', code: '', target: null, busy: false, token: 0, emoji: C.EMOJIS[0], color: 'blue', touched: {} };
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

    function loadHtml(text, name) {
      S.html = text;
      S.thumb = '';
      S.check = C.checkHtml(text);
      $('#fileName').textContent = '고른 앱: ' + name + ' (' + Math.ceil(C.utf8Bytes(text) / 1024) + 'KB)';
      renderCheck();
      const wrap = $('#previewWrap');
      if (S.check.block.length && /빈 파일|파일 크기|HTML 아님/.test(S.check.block[0].kind)) { wrap.hidden = true; validate(); return; }
      wrap.hidden = false;
      $('#preview').replaceChildren(appFrame(text, { title: '미리보기' }));
      const token = ++S.token;
      $('#thumbNote').textContent = '카드 그림을 만드는 중이에요…';
      capture(text).then((v) => {
        if (token !== S.token) return;
        S.thumb = v;
        $('#thumbNote').textContent = v ? '앱 첫 화면으로 카드 그림을 만들었어요.' : '카드 그림을 만들지 못해서 이모지 카드로 보여요.';
        drawCard();
      });
      drawCard();
      validate();
    }

    function renderCheck() {
      const out = $('#checkOut');
      out.replaceChildren();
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
          el('strong', { text: '올릴 수 있어요. 다만 선생님이 확인한 뒤 전시관에 보여요.' }),
          el('ul', null, r.hold.map((x) => el('li', { text: (x.line ? x.line + '번째 줄 · ' : '') + x.kind })))));
      } else {
        out.append(el('div', { class: 'check good' }, el('strong', { text: '점검 통과! 올리면 바로 전시관에 보여요.' })));
      }
    }

    // 3. 카드 꾸미기
    const emojis = $('#emojis'), colors = $('#colors');
    C.EMOJIS.forEach((em) => emojis.append(el('button', { type: 'button', 'data-v': em, 'aria-label': '이모지 ' + em, text: em, onclick: () => { S.emoji = em; pickers(); drawCard(); validate(); } })));
    Object.keys(C.COLORS).forEach((k) => colors.append(el('button', { type: 'button', 'data-v': k, 'aria-label': '카드 색 ' + k, style: '--c:' + C.COLORS[k], onclick: () => { S.color = k; pickers(); drawCard(); validate(); } })));
    function pickers() {
      $$('button', emojis).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === S.emoji)));
      $$('button', colors).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === S.color)));
    }
    ALL_FIELDS.forEach((k) => $('#' + k).addEventListener('input', () => { drawCard(); validate(); }));
    // 설명 칸은 다 쓰고 나간 뒤(blur)나 10자를 넘긴 뒤에 「10자 이상」 안내를 보여 준다
    TEXT_FIELDS.forEach((k) => $('#' + k).addEventListener('blur', () => { S.touched[k] = true; validate(); }));
    $('#agree').addEventListener('change', validate);

    function fields() {
      return { nick: $('#nick').value, title: $('#title').value, intro: $('#intro').value, intent: $('#intent').value, howto: $('#howto').value, emoji: S.emoji, color: S.color };
    }
    function drawCard() {
      const f = C.checkFields(fields()).clean;
      $('#cardPreview').replaceChildren(card({ title: f.title, nick: f.nick, intro: f.intro, emoji: f.emoji, color: f.color, cls: S.mode === 'edit' && S.target ? S.target.cls : S.cls, counts: { idea: 0, useful: 0, design: 0 } }, { link: false, thumb: S.thumb }));
    }
    function validate() {
      const errs = C.checkFields(fields()).errors;
      const problems = [];
      if (S.mode === 'new' && !S.html) problems.push('앱 파일을 골라 주세요.');
      if (S.check && S.html && S.check.block.length) problems.push('점검에서 걸린 곳을 고쳐 주세요.');
      ALL_FIELDS.forEach((k) => {
        const e = errs.find((x) => x.field === k);
        const input = $('#' + k), value = input.value;
        const long = TEXT_FIELDS.indexOf(k) >= 0;
        const text = long ? C.cleanText(value) : '';
        const show = value.trim() !== '' && (!long || S.touched[k] || text.length >= C.LIMIT.textMin);
        $('#' + k + 'Err').textContent = e && show ? e.msg : '';
        input.setAttribute('aria-invalid', String(!!(e && show)));
        if (e) problems.push(e.msg);
        if (long) {
          const cnt = $('#' + k + 'Count');
          cnt.textContent = text.length + ' / ' + C.LIMIT[k];
          cnt.classList.toggle('over', text.length > C.LIMIT[k] || (text && text.split('\n').length > C.LIMIT.textLines));
        }
      });
      if (!$('#agree').checked) problems.push('공개 확인란에 체크해 주세요.');
      sendBtn.disabled = S.busy || problems.length > 0;
      if (!S.busy) { sendMsg.textContent = problems[0] || ''; sendMsg.className = 'msg'; }
    }

    function showForm() {
      form.hidden = false;
      const edit = S.mode === 'edit';
      $('#fileStep').textContent = edit ? '새 앱 파일 (바꿀 때만)' : '앱 파일';
      $('#fileHint').textContent = edit ? '새 파일을 고르지 않으면 앱 내용은 그대로예요. 받은 스티커는 그대로 남아요.' : 'AI가 만들어 준 HTML 파일을 골라요. 바로 점검하고 미리 보여 줘요.';
      sendBtn.textContent = edit ? '고친 내용 올리기' : '전시관에 올리기';
      $('#deleteBox').hidden = !edit;
      pickers(); drawCard(); validate();
    }
    function resetForm() {
      S.html = ''; S.thumb = ''; S.check = null; S.token++; S.target = null;
      ALL_FIELDS.forEach((k) => { $('#' + k).value = ''; $('#' + k).removeAttribute('aria-invalid'); });
      S.touched = {};
      $('#paste').value = '';
      $('#agree').checked = false;
      $('#fileName').textContent = '';
      $('#thumbNote').textContent = '';
      $('#checkOut').replaceChildren();
      $('#previewWrap').hidden = true;
      $('#preview').replaceChildren();
      $('#deleteConfirm').hidden = true;
      S.emoji = C.EMOJIS[0]; S.color = 'blue';
    }

    // 올리기 / 고치기
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (sendBtn.disabled) return;
      S.busy = true; sendBtn.disabled = true;
      sendMsg.textContent = S.mode === 'edit' ? '고친 내용을 올리고 있어요…' : '올리고 있어요… 잠시만 기다려 주세요.';
      sendMsg.className = 'msg';
      const body = Object.assign(fields(), { device: device(), agree: true });
      if (S.html) { body.html = S.html; body.thumb = S.thumb; }
      let r;
      if (S.mode === 'edit') r = await post(Object.assign(body, { action: 'update', id: S.target.id, editCode: S.target.editCode }));
      else r = await post(Object.assign(body, { action: 'upload', code: S.code }));
      S.busy = false;
      if (!r.ok) {
        if (r.block) { S.check = { block: r.block, hold: [] }; renderCheck(); }
        validate();
        sendMsg.textContent = r.why;
        sendMsg.className = 'msg bad';
        return;
      }
      const recent = store.get('vg:recent', []).filter((x) => x.id !== (r.id || S.target.id));
      recent.unshift({ id: r.id || S.target.id, title: body.title.trim() });
      store.set('vg:recent', recent.slice(0, 5));
      if (S.mode === 'edit') {
        const id = S.target.id;
        showDone({ edited: true, id: id, status: r.status, hold: r.hold });
      } else showDone({ id: r.id, status: r.status, hold: r.hold, editCode: r.editCode });
    });

    function showDone(d) {
      form.hidden = true;
      $('#tab-new').hidden = true;
      $('#tab-edit').hidden = true;
      const done = $('#done');
      done.hidden = false;
      $('#doneTitle').textContent = d.edited ? '고친 내용을 올렸어요! 🛠️' : '올렸어요! 🎉';
      const holdText = d.hold && d.hold.length ? ' (확인할 점: ' + d.hold.map((h) => h.kind).join(', ') + ')' : '';
      $('#doneStatus').textContent = d.status === '공개' ? '전시관에 바로 보여요. 친구들에게 앱 번호를 알려 주세요.' :
        d.status === '대기' ? '선생님이 확인한 뒤 전시관에 보여요.' + holdText : '지금은 숨겨져 있어요. 선생님께 여쭤보세요.';
      const link = $('#doneLink');
      link.href = 'app.html?id=' + d.id;
      link.hidden = d.status !== '공개';
      $('#doneId').textContent = d.id;
      $('#codeBox').hidden = !d.editCode;
      $('#ticket').classList.toggle('no-stub', !d.editCode);
      if (d.editCode) $('#doneCode').textContent = fmtCode(d.editCode);
      const em = $('#doneEmoji');
      em.textContent = S.emoji;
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
      S.target = { id: id, editCode: code, cls: r.app.cls };
      $('#nick').value = r.app.nick; $('#title').value = r.app.title; $('#intro').value = r.app.intro;
      $('#intent').value = r.app.intent || ''; $('#howto').value = r.app.howto || '';
      S.emoji = C.EMOJIS.indexOf(r.app.emoji) >= 0 ? r.app.emoji : C.EMOJIS[0];
      S.color = C.COLORS[r.app.color] ? r.app.color : 'blue';
      msg.textContent = '찾았어요: ' + r.app.title + ' · ' + r.note;
      msg.className = 'msg good';
      showForm();
    });
    $('#deleteBtn').addEventListener('click', () => { $('#deleteConfirm').hidden = false; $('#deleteNo').focus(); });
    $('#deleteNo').addEventListener('click', () => { $('#deleteConfirm').hidden = true; $('#deleteBtn').focus(); });
    $('#deleteYes').addEventListener('click', async () => {
      $('#deleteYes').disabled = true;
      const r = await post({ action: 'remove', id: S.target.id, editCode: S.target.editCode });
      $('#deleteYes').disabled = false;
      if (!r.ok) { $('#deleteMsg').textContent = r.why; return; }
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

  window.Gallery = { index: index, app: appPage, upload: uploadPage, _buildDoc: buildDoc, _parseAppId: parseAppId };
})();
