/* 링크로 앱 가져오기(가판대 세우기 2단계).
   - 학생이 GitHub·Netlify·Vercel·Cloudflare Pages에 올린 앱 주소를 받아 HTML을 가져온다.
   - 같은 사이트의 CSS·JS 파일은 함께 가져와 한 파일로 묶는다. 그 뒤는 파일 올리기와 똑같이
     자동 점검 → 미리보기 → 첫 화면 그림 → 올리기다(분리된 칸에서 실행, 구글 서버는 그대로).
   - GitHub(github.io·raw.githubusercontent.com)은 브라우저가 바로 가져온다. 나머지는
     Cloudflare 읽기 보관소(GALLERY_READ)의 ?a=link 가 대신 받아 준다(realtime/src/link.js).
   - 그림·소리처럼 묶지 못한 파일은 <base>로 원래 사이트에서 불러온다(화면에 알려 준다).
   - HOSTS는 realtime/src/link.js의 LINK_HOSTS와 같아야 한다(도구/test_realtime.mjs가 확인). */
(function (root) {
  'use strict';
  var HOSTS = ['*.github.io', 'raw.githubusercontent.com', '*.netlify.app', '*.vercel.app', '*.pages.dev'];
  var DIRECT = ['*.github.io', 'raw.githubusercontent.com'];   // 브라우저가 바로 읽을 수 있는 곳(CORS 허용)
  var AI = [/(^|\.)chatgpt\.com$/, /(^|\.)openai\.com$/, /^gemini\.google\.com$/, /^g\.co$/, /^aistudio\.google\.com$/,
    /(^|\.)claude\.ai$/, /(^|\.)claude\.site$/, /^copilot\.microsoft\.com$/, /(^|\.)perplexity\.ai$/, /(^|\.)wrtn\.ai$/];
  var MAX = 2 * 1024 * 1024, MAX_FILES = 20;
  var TIP_AI = 'AI 대화의 공유 링크에서는 앱 코드를 가져올 수 없어요. AI 화면에서 코드를 복사해 「코드를 붙여 넣을래요」에 넣거나, .html 파일로 저장해 올려 주세요.';
  var TIP_HOST = '이 주소에서는 가져올 수 없어요. GitHub(github.io·github.com), Netlify, Vercel, Cloudflare Pages 주소만 돼요. 다른 곳에 올렸다면 .html 파일로 저장해 올려 주세요.';

  // code: 'missing'(파일 없음)·'locked'(잠긴 사이트)는 새 창으로 열어도 안 되는 경우다(올리기 화면이 새 창 가판대를 권하지 않는다)
  function no(why, code) { return code ? { ok: false, why: why, code: code } : { ok: false, why: why }; }
  function hostIn(list, h) {
    h = String(h || '').toLowerCase();
    return list.some(function (p) { return p.indexOf('*.') === 0 ? (h.length > p.length - 1 && h.slice(-(p.length - 1)) === p.slice(1)) : h === p; });
  }
  function bytes(s) { return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s).length : unescape(encodeURIComponent(s)).length; }

  // 학생이 넣은 주소를 가져올 주소로 바꾼다. github.com 화면 주소는 raw 파일 주소로 바꾼다.
  function normalize(input) {
    var s = String(input || '').trim();
    if (!s) return no('링크를 넣어 주세요.');
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s.replace(/^\/+/, '');
    var u;
    try { u = new URL(s); } catch (e) { return no('링크 모양이 아니에요. https://로 시작하는 주소를 넣어 주세요.'); }
    if (u.protocol === 'http:') u.protocol = 'https:';
    if (u.protocol !== 'https:') return no('https://로 시작하는 웹 주소를 넣어 주세요.');
    var h = u.hostname.toLowerCase();
    if (AI.some(function (re) { return re.test(h); })) return no(TIP_AI);
    if (h === 'github.com' || h === 'www.github.com') {
      var p = u.pathname.split('/').filter(Boolean);
      if (p.length < 2) return no('저장소나 HTML 파일 주소를 넣어 주세요. 예: https://github.com/아이디/저장소/blob/main/index.html');
      var ref, path, repoRoot = false;
      if (p[2] === 'blob' || p[2] === 'raw') {
        if (p.length < 5) return no('HTML 파일 주소를 넣어 주세요. 예: https://github.com/아이디/저장소/blob/main/index.html');
        ref = p[3]; path = p.slice(4).join('/');
      } else if (p[2] === 'tree') {
        ref = p[3] || 'HEAD'; path = p.slice(4).concat('index.html').join('/'); repoRoot = true;
      } else if (p.length === 2) {
        ref = 'HEAD'; path = 'index.html'; repoRoot = true;
      } else return no('HTML 파일 주소를 넣어 주세요. github.com에서 그 파일을 연 뒤 주소창의 주소를 복사해요.');
      if (!/\.html?$/i.test(path)) return no('HTML 파일(.html) 주소를 넣어 주세요. 지금 주소는 ' + decodeURIComponent(path.split('/').pop()) + ' 파일이에요.');
      return { ok: true, url: 'https://raw.githubusercontent.com/' + p[0] + '/' + p[1].replace(/\.git$/i, '') + '/' + ref + '/' + path, from: repoRoot ? 'repo' : 'github' };
    }
    if (h === 'gist.github.com') return no('Gist 주소는 가져올 수 없어요. Gist의 「Raw」 단추를 눌러 나온 코드를 복사해 「코드를 붙여 넣을래요」에 넣어 주세요.');
    if (u.port || u.username || u.password || !hostIn(HOSTS, h)) return no(TIP_HOST);
    u.hash = '';
    return { ok: true, url: u.href, from: hostIn(DIRECT, h) ? 'pages' : 'host' };
  }

  // 태그 속성 하나 읽기
  function attr(tag, name) {
    var m = new RegExp('\\s' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s"\'>]+))', 'i').exec(tag);
    return m ? (m[1] != null ? m[1] : m[2] != null ? m[2] : m[3]) : null;
  }
  // 같은 사이트 파일인지(상대 주소, /로 시작하는 주소, 같은 이름의 사이트)
  function local(ref, base) {
    ref = String(ref || '').trim();
    if (!ref || ref[0] === '#' || /^(data|blob|javascript|mailto|tel|about):/i.test(ref)) return false;
    if (/^\/\//.test(ref) || /^[a-z][a-z0-9+.-]*:/i.test(ref)) {
      try { return new URL(ref, base).host === new URL(base).host; } catch (e) { return false; }
    }
    return true;
  }
  function shortUrl(u) {
    try { var x = new URL(u); return x.host + decodeURIComponent(x.pathname).replace(/\/index\.html?$/i, '/'); } catch (e) { return String(u); }
  }
  // CSS 안의 url()·@import 상대 주소를 CSS 파일 기준의 전체 주소로 바꾼다(묶은 뒤에도 그림이 보이게)
  function cssUrls(css, from) {
    return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, function (all, q, ref) {
      if (!local(ref, from) || /^#/.test(ref)) return all;
      try { return 'url(' + q + new URL(ref, from).href + q + ')'; } catch (e) { return all; }
    }).replace(/@import\s+(['"])([^'"]+)\1/gi, function (all, q, ref) {
      if (!local(ref, from)) return all;
      try { return '@import ' + q + new URL(ref, from).href + q; } catch (e) { return all; }
    });
  }
  // 묶은 뒤에도 원래 사이트에서 불러오는 것(그림·소리·데이터·모듈)의 수
  function remoteCount(html, base) {
    var n = 0, host = '';
    try { host = new URL(base).host; } catch (e) { host = ''; }
    var tags = html.match(/<(img|source|video|audio|track|iframe|embed|object|input|link|script)\b[^>]*>/gi) || [];
    tags.forEach(function (t) {
      ['src', 'href', 'poster', 'data'].forEach(function (a) { var v = attr(t, a); if (v && local(v, base)) n++; });
      var ss = attr(t, 'srcset');
      if (ss && ss.split(',').some(function (x) { return local(x.trim().split(/\s+/)[0], base); })) n++;
    });
    (html.match(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi) || []).forEach(function (x) {
      var ref = x.replace(/^url\(\s*['"]?|['"]?\s*\)$/g, '');
      if (local(ref, base)) n++;
      else if (host) { try { if (new URL(ref).host === host) n++; } catch (e) { /* 다른 곳 */ } }
    });
    n += (html.match(/['"`](?:\.{0,2}\/)?[\w\-./]+\.(?:png|jpe?g|gif|svg|webp|mp3|wav|ogg|m4a|mp4|webm|json|csv|txt|woff2?|ttf)['"`]/gi) || []).length;
    n += (html.match(/\bimport\s*(?:[\w*{}\s,]+from\s*)?\(?\s*['"]\.{1,2}\//g) || []).length;
    return n;
  }
  async function replaceAsync(str, re, fn) {
    var out = [], last = 0, m;
    re.lastIndex = 0;
    while ((m = re.exec(str))) { out.push(str.slice(last, m.index), fn.apply(null, m)); last = re.lastIndex; }
    out.push(str.slice(last));
    return (await Promise.all(out)).join('');
  }
  function insertAfterHead(html, piece) {
    var m = /<head\b[^>]*>/i.exec(html) || /<html\b[^>]*>/i.exec(html) || /<!doctype[^>]*>/i.exec(html);
    return m ? html.slice(0, m.index + m[0].length) + piece + html.slice(m.index + m[0].length) : piece + html;
  }
  function insertBeforeBodyEnd(html, piece) {
    var low = html.toLowerCase(), i = low.lastIndexOf('</body>');
    if (i < 0) i = low.lastIndexOf('</html>');
    return i >= 0 ? html.slice(0, i) + piece + html.slice(i) : html + piece;
  }

  // opt.fetch: fetch 함수, opt.read: 읽기 보관소 주소(GALLERY_READ, 비면 GitHub만), opt.timeout
  function create(opt) {
    opt = opt || {};
    var fx = opt.fetch || (typeof fetch === 'function' ? fetch.bind(root) : null);
    var READ = String(opt.read || '').trim(), WAIT = opt.timeout || 12000;

    async function viaWorker(url) {
      if (!READ) return no('이 주소는 지금 가져올 수 없어요. .html 파일로 저장해 올려 주세요.');
      var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = ctl ? setTimeout(function () { ctl.abort(); }, WAIT) : 0;
      try {
        var res = await fx(READ + (READ.indexOf('?') >= 0 ? '&' : '?') + 'a=link&url=' + encodeURIComponent(url), { credentials: 'omit', cache: 'no-store', signal: ctl ? ctl.signal : undefined });
        var j = null;
        try { j = await res.json(); } catch (e) { j = null; }
        if (j && j.ok && typeof j.text === 'string') return { ok: true, url: j.url || url, text: j.text };
        return no(j && j.why ? j.why : '사이트에서 가져오지 못했어요. 잠시 뒤 다시 해 보세요.', res.status === 404 ? 'missing' : res.status === 401 || res.status === 403 ? 'locked' : '');
      } catch (e) {
        return no(e && e.name === 'AbortError' ? '사이트가 너무 늦게 답해요. 잠시 뒤 다시 해 보세요.' : '가져오는 길이 막혀 있어요. .html 파일로 저장해 올려 주세요.');
      } finally { if (timer) clearTimeout(timer); }
    }
    async function get(url) {
      var host = '';
      try { host = new URL(url).hostname; } catch (e) { return no('주소 모양이 아니에요.'); }
      if (!hostIn(HOSTS, host)) return no(TIP_HOST);
      if (hostIn(DIRECT, host)) {
        var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        var timer = ctl ? setTimeout(function () { ctl.abort(); }, WAIT) : 0;
        try {
          var res = await fx(url, { credentials: 'omit', cache: 'no-store', redirect: 'follow', signal: ctl ? ctl.signal : undefined });
          if (res.status === 404) return no('그 주소에 파일이 없어요. 주소를 다시 확인해 주세요.', 'missing');
          if (res.ok) {
            var text = await res.text();
            if (bytes(text) > MAX) return no('파일이 2MB보다 커요.');
            return { ok: true, url: res.url || url, text: text };
          }
        } catch (e) {
          if (e && e.name === 'AbortError') return no('사이트가 너무 늦게 답해요. 잠시 뒤 다시 해 보세요.');
          /* 학교망이 막았거나 CORS 문제: 보관소로 다시 해 본다 */
        } finally { if (timer) clearTimeout(timer); }
      }
      return viaWorker(url);
    }

    // 결과: { ok, html, name, files(함께 묶은 파일 수), missed(못 가져온 파일 이름), remote(원래 사이트에서 불러오는 수) }
    async function load(input) {
      var n = normalize(input);
      if (!n.ok) return n;
      var page = await get(n.url);
      if (!page.ok) {
        if (n.from === 'repo' && page.code === 'missing') return no('저장소 맨 위에 index.html이 없어요. github.com에서 앱 HTML 파일을 연 뒤 그 주소를 넣어 주세요.', 'missing');
        return page;
      }
      var html = page.text, base = page.url;
      if (!/<(!doctype|html|head|body|script|div|canvas|main|style)\b/i.test(html)) return no('HTML 앱이 아닌 것 같아요. 앱 화면이 열리는 주소(또는 .html 파일 주소)를 넣어 주세요.');
      var files = 0, missed = [], budget = MAX_FILES, total = bytes(html);
      async function take(ref) {
        if (budget <= 0) return null;
        budget--;
        var abs;
        try { abs = new URL(ref, base).href; } catch (e) { return null; }
        var r = await get(abs);
        if (!r.ok) { missed.push(shortUrl(abs).split('/').pop() || ref); return null; }
        total += bytes(r.text);
        if (total > MAX) { missed.push(shortUrl(abs).split('/').pop() || ref); return null; }
        files++;
        return { url: r.url || abs, text: r.text };
      }
      // 1) 스타일 파일 → <style>, 아이콘처럼 칸 안에서 쓸모없는 link는 뺀다
      html = await replaceAsync(html, /<link\b[^>]*>/gi, async function (tag) {
        var rel = (attr(tag, 'rel') || '').toLowerCase(), href = attr(tag, 'href');
        if (!href || !local(href, base)) return tag;
        if (/\b(icon|manifest|apple-touch-icon|preload|modulepreload|prefetch|preconnect|dns-prefetch|canonical|alternate)\b/.test(rel)) return '';
        if (!/\bstylesheet\b/.test(rel)) return tag;
        var r = await take(href);
        if (!r) return tag;
        var media = attr(tag, 'media');
        return '<style' + (media ? ' media="' + media.replace(/"/g, '&quot;') + '"' : '') + '>/* ' + shortUrl(r.url).split('/').pop() + ' */\n' + cssUrls(r.text, r.url).replace(/<\/style/gi, '<\\/style') + '\n</style>';
      });
      // 2) 스크립트 파일 → <script>. defer·async였던 것은 몸통 끝으로 옮겨 순서를 지킨다
      var tail = [];
      html = await replaceAsync(html, /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, async function (whole, attrs) {
        var src = attr(attrs, 'src');
        if (!src || !local(src, base)) return whole;
        var r = await take(src);
        if (!r) return whole;
        var module = /\stype\s*=\s*["']?module\b/i.test(attrs), later = /\s(defer|async)\b/i.test(attrs);
        var keep = attrs.replace(/\s(src|defer|async|integrity|crossorigin)(\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/gi, '');
        var tag = '<script' + keep + '>/* ' + shortUrl(r.url).split('/').pop() + ' */\n' + r.text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--') + '\n</script>';
        if (later && !module) { tail.push(tag); return ''; }
        return tag;
      });
      if (tail.length) html = insertBeforeBodyEnd(html, tail.join('\n'));
      // 3) 아직 원래 사이트에서 불러올 것이 있으면 <base>로 주소를 알려 준다
      var remote = remoteCount(html, base);
      if (remote && !/<base\b/i.test(html)) html = insertAfterHead(html, '<base href="' + base.replace(/"/g, '%22') + '">');
      return { ok: true, html: html, name: shortUrl(base), files: files, missed: missed, remote: remote, from: n.from };
    }
    return { normalize: normalize, load: load };
  }

  root.GalleryLink = { HOSTS: HOSTS, normalize: normalize, create: create };
})(typeof window !== 'undefined' ? window : globalThis);
