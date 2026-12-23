/* 바이브코딩 전시관 점검 규칙.
   브라우저(올리기 화면)와 Apps Script(서버)가 같은 규칙을 쓴다.
   server/Code.gs 안의 같은 구역은 도구/sync_checks.mjs로 이 파일에서 복사한다. 직접 고치지 말 것. */
var GalleryChecks = (function () {
  'use strict';

  var LIMIT = {
    bytes: 2 * 1024 * 1024,
    title: 20,
    intro: 60,
    intent: 300,
    howto: 300,
    textMin: 10,
    textLines: 8,
    shout: 20,
    shoutMin: 2,
    chat: 40,
    thumb: 200000
  };
  // 놀이공원 가판대 자리: 구역 A~E, 구역마다 1~8번. 지도(world.js)도 같은 표를 쓴다.
  var ZONES = 'ABCDE';
  var PER_ZONE = 8;
  var STALL_TYPES = ['arcade', 'lab', 'cafe', 'bookshop', 'space', 'magic', 'store', 'workshop'];
  var SPOTS = [];
  for (var zi = 0; zi < ZONES.length; zi++) for (var zn = 1; zn <= PER_ZONE; zn++) SPOTS.push(ZONES.charAt(zi) + zn);
  var AVATARS = 8;   // 동물 캐릭터 수(world.js의 그림 순서와 같다)
  var LINK = /(?:https?:\/\/|www\.)\S|\b[a-z0-9\-]+\.(?:com|net|org|kr|io|me|gg|ly|app|dev|xyz)\b/i;
  var KINDS = ['idea', 'useful', 'design'];
  var REASONS = ['privacy', 'offensive', 'danger'];
  var EMOJIS = ['📅', '⏰', '📚', '✏️', '🍱', '🏃', '🎮', '🎵', '🧪', '🌱', '💡', '🗺️', '❤️', '🐾', '🧮', '🌦️'];
  var COLORS = {
    blue: '#E8F0FF',
    mint: '#D6F9ED',
    orange: '#FFEBDA',
    pink: '#FCE7F3',
    yellow: '#FFF4C2',
    purple: '#EEE6FF'
  };

  // 기본 금칙어. 선생님은 시트의 「금칙어」 탭에서 더할 수 있다.
  var WORDS = ['시발', '씨발', '씨팔', '시팔', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '좆', '존나', '개새끼', '개새기',
    '미친놈', '미친년', '니애미', '느금마', '느개비', '엠창', '섹스', '야동', 'fuck', 'shit', 'bitch', 'asshole'];
  var WORD_OK = ['시발점', '시발역'];

  var CTRL = /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/;
  var CTRL_TEXT = /[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/;   // 여러 줄 글: 줄바꿈만 허용

  function utf8Bytes(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) n += 1;
      else if (c < 0x800) n += 2;
      else if (c >= 0xd800 && c <= 0xdbff) { n += 4; i++; }
      else n += 3;
    }
    return n;
  }

  function lineFinder(text) {
    var starts = [0];
    for (var i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1);
    return function (index) {
      var lo = 0, hi = starts.length - 1;
      while (lo < hi) {
        var mid = (lo + hi + 1) >> 1;
        if (starts[mid] <= index) lo = mid; else hi = mid - 1;
      }
      return lo + 1;
    };
  }

  function mask(s) {
    s = String(s);
    return s.length <= 4 ? s.charAt(0) + '…' : s.slice(0, 4) + '…';
  }

  function b64urlText(s) {
    var abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    var out = '', bits = 0, val = 0;
    for (var i = 0; i < s.length; i++) {
      var k = abc.indexOf(s.charAt(i));
      if (k < 0) continue;
      val = (val << 6) | k; bits += 6;
      if (bits >= 8) { bits -= 8; out += String.fromCharCode((val >> bits) & 255); }
    }
    return out;
  }

  // 막을 것: 올리지 않고 무엇을 지울지 알려 준다.
  var DUMMY_TAIL = ['00000000', '12345678', '11111111', '11112222', '12341234', '98765432'];
  var EXAMPLE_DOMAIN = /(^|\.)(example\.(com|org|net|co\.kr)|test\.com|email\.com|domain\.com|yourdomain\.com|your-domain\.com|company\.com|sample\.com|abc\.com)$/i;
  var FILE_TLD = /^(png|jpe?g|gif|svg|webp|avif|ico|js|mjs|css|json|html?|mp3|mp4|wav|ogg|webm|woff2?|ttf|otf|txt|csv|pdf)$/i;

  var BLOCK = [
    {
      kind: 'API 키', tip: '구글(Gemini·Firebase) 키처럼 보여요. 키가 들어 있는 줄을 지우고 다시 올려 주세요.',
      re: /AIza[0-9A-Za-z_\-]{30,}/g
    },
    {
      kind: 'API 키', tip: 'AI 서비스(OpenAI·Claude 등) 키처럼 보여요. 키는 공개하면 안 돼요. 지우고 다시 올려 주세요.',
      re: /\bsk-(?:proj-|ant-[a-z0-9]+-)?[A-Za-z0-9_\-]{20,}/g,
      keep: function (m) { var t = m[0].slice(3); return /[0-9]/.test(t) && /[A-Z]/.test(t) && /[a-z]/.test(t); }
    },
    {
      kind: 'API 키', tip: 'GitHub 토큰처럼 보여요. 지우고 다시 올려 주세요.',
      re: /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/g
    },
    {
      kind: 'API 키', tip: '데이터베이스 비밀 키처럼 보여요. 지우고 다시 올려 주세요.',
      re: /\bsb_secret_[A-Za-z0-9_\-]{16,}/g
    },
    {
      kind: 'API 키', tip: '데이터베이스 관리자 키(service_role)예요. 지우고 다시 올려 주세요.',
      re: /eyJ[A-Za-z0-9_\-]{8,}\.(eyJ[A-Za-z0-9_\-]{8,})\.[A-Za-z0-9_\-]{8,}/g,
      keep: function (m) { return /service_role/.test(b64urlText(m[1])); }
    },
    {
      kind: '비밀 키', tip: '개인 키 파일 내용이에요. 지우고 다시 올려 주세요.',
      re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g
    },
    {
      kind: '주민등록번호', tip: '주민등록번호처럼 보이는 숫자가 있어요. 예시라도 지워 주세요.',
      re: /(^|[^\d])(\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\s?-\s?[1-4]\d{6})(?!\d)/g, group: 2
    },
    {
      kind: '전화번호', tip: '휴대폰 번호처럼 보여요. 실제 번호는 지우고, 예시가 필요하면 010-0000-0000을 써 주세요.',
      re: /(^|[^\d])(01[016789][\s.\-]?(\d{3,4})[\s.\-]?(\d{4}))(?!\d)/g, group: 2,
      keep: function (m) { var tail = m[3] + m[4]; return DUMMY_TAIL.indexOf(tail.slice(-8)) < 0 && !/^(\d)\1+$/.test(tail); }
    },
    {
      kind: '전화번호', tip: '전화번호처럼 보여요. 실제 번호는 지워 주세요.',
      re: /(^|[^\d])(0(?:2|[3-6][1-5])[\s.)\-](\d{3,4})[\s.\-](\d{4}))(?!\d)/g, group: 2,
      keep: function (m) { var tail = m[3] + m[4]; return DUMMY_TAIL.indexOf(tail.slice(-8)) < 0 && !/^(\d)\1+$/.test(tail); }
    },
    {
      kind: '이메일', tip: '이메일 주소가 있어요. 실제 주소는 지우고, 예시가 필요하면 name@example.com을 써 주세요.',
      re: /[A-Za-z0-9._%+\-]+@((?:[A-Za-z0-9\-]+\.)+([A-Za-z]{2,}))/g,
      keep: function (m) { return !FILE_TLD.test(m[2]) && !EXAMPLE_DOMAIN.test(m[1]); }
    }
  ];

  // 대기: 올리되 선생님이 확인한 뒤 공개한다.
  var HOLD = [
    { kind: '바깥 주소와 자료 주고받기', re: /\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket\b|sendBeacon|new\s+EventSource\b/g },
    { kind: '바깥 주소로 보내는 입력 양식', re: /<form\b[^>]*\baction\s*=\s*["']?\s*(?:https?:)?\/\//gi },
    { kind: '바깥 데이터베이스 연결', re: /\bcreateClient\s*\(|\binitializeApp\s*\(/g },
    { kind: '카메라·마이크·위치 사용', re: /getUserMedia|mediaDevices|geolocation/g }
  ];

  function wordList(extra) {
    var list = WORDS.slice();
    (extra || []).forEach(function (w) {
      w = String(w || '').trim().toLowerCase();
      if (w && list.indexOf(w) < 0) list.push(w);
    });
    return list;
  }

  function stripOk(s) {
    WORD_OK.forEach(function (w) { s = s.split(w).join(''); });
    return s;
  }

  // 괜찮은 낱말(예: 시발점) 속에 든 경우는 건너뛰고 처음 나오는 자리를 찾는다.
  function wordAt(lower, w, start) {
    var from = start || 0, at;
    while ((at = lower.indexOf(w, from)) >= 0) {
      var ok = WORD_OK.some(function (o) {
        var k = o.indexOf(w);
        return k >= 0 && at - k >= 0 && lower.substr(at - k, o.length) === o;
      });
      if (!ok) return at;
      from = at + 1;
    }
    return -1;
  }

  function badWord(text, extra, squeeze) {
    var s = stripOk(String(text || '').toLowerCase());
    if (squeeze) s = s.replace(/[\s\-_.·,!?~*^'"`]+/g, '');
    var list = wordList(extra);
    for (var i = 0; i < list.length; i++) if (s.indexOf(list[i]) >= 0) return list[i];
    return '';
  }

  function scan(html, rules, line, max) {
    var out = [];
    for (var r = 0; r < rules.length && out.length < max; r++) {
      var rule = rules[r];
      rule.re.lastIndex = 0;
      var m;
      while ((m = rule.re.exec(html)) && out.length < max) {
        if (m[0] === '') { rule.re.lastIndex++; continue; }
        if (rule.keep && !rule.keep(m)) continue;
        var hit = rule.group ? m[rule.group] : m[0];
        var at = m.index + (rule.group ? m[0].indexOf(hit) : 0);
        out.push({ kind: rule.kind, line: line(at), sample: mask(hit), tip: rule.tip || '' });
      }
    }
    return out;
  }

  function isHtml(s) {
    return /<(?:!doctype|html|head|body|div|script|style|main|section|canvas|button|h1|p|table)\b/i.test(s);
  }

  // 앱 파일 점검. block이 있으면 올리지 않고, hold가 있으면 대기로 올린다.
  function checkHtml(html, extraWords) {
    html = String(html || '');
    var res = { block: [], hold: [], bytes: utf8Bytes(html) };
    if (!html.trim()) { res.block.push({ kind: '빈 파일', line: 0, sample: '', tip: '파일 내용이 비어 있어요.' }); return res; }
    if (res.bytes > LIMIT.bytes) {
      res.block.push({ kind: '파일 크기', line: 0, sample: '', tip: '2MB보다 커요. 큰 그림을 빼거나 줄여서 다시 올려 주세요.' });
      return res;
    }
    if (!isHtml(html)) {
      res.block.push({ kind: 'HTML 아님', line: 0, sample: '', tip: 'HTML 파일이 아니에요. AI에게 받은 코드 전체를 .html 파일로 저장했는지 확인해 주세요.' });
      return res;
    }
    var line = lineFinder(html);
    res.block = scan(html, BLOCK, line, 20);
    res.hold = scan(html, HOLD, line, 10);
    var lower = html.toLowerCase(), list = wordList(extraWords);
    for (var i = 0; i < list.length; i++) {
      var at = wordAt(lower, list[i]);
      if (at >= 0) {
        res.hold.push({ kind: '고운 말 확인', line: line(at), sample: mask(list[i]), tip: '거친 말이 있어서 선생님이 확인한 뒤 공개돼요.' });
        break;
      }
    }
    return res;
  }

  var NICK = /^[가-힣A-Za-z0-9_\-]{1,10}$/;

  function validNick(s) {
    return typeof s === 'string' && NICK.test(s) && !/[0-9]{4}/.test(s);
  }

  function cleanLine(s) {
    s = String(s == null ? '' : s);
    if (typeof s.normalize === 'function') s = s.normalize('NFC');
    return s.replace(/\s+/g, ' ').trim();
  }

  // 여러 줄 설명: 줄 안의 빈칸은 하나로, 빈 줄은 한 줄까지만, 앞뒤 빈 줄은 뺀다.
  function cleanText(s) {
    s = String(s == null ? '' : s);
    if (typeof s.normalize === 'function') s = s.normalize('NFC');
    var lines = s.replace(/\r\n?/g, '\n').split('\n').map(function (l) { return l.replace(/[ \t\u00a0\u3000]+/g, ' ').trim(); });
    var out = [];
    lines.forEach(function (l) { if (l || (out.length && out[out.length - 1])) out.push(l); });
    while (out.length && !out[out.length - 1]) out.pop();
    return out.join('\n');
  }

  // 설명 글에 들어간 연락처·주민번호·키를 찾는다(앱 파일과 같은 규칙).
  function privacyHit(text) {
    var hits = scan(String(text || ''), BLOCK, function () { return 0; }, 1);
    return hits.length ? hits[0].kind : '';
  }

  // 닉네임·앱 이름·소개·설명·이모지·색 점검. 문제마다 {field, msg}.
  function checkFields(f, extraWords) {
    var errors = [];
    var nick = cleanLine(f.nick), title = cleanLine(f.title), intro = cleanLine(f.intro);
    var intent = cleanText(f.intent), howto = cleanText(f.howto), shout = cleanLine(f.shout);
    if (!validNick(nick)) errors.push({ field: 'nick', msg: '닉네임은 한글·영문·숫자·_·- 로 10자까지 써요. 네 자리 이상 이어진 숫자는 빼 주세요.' });
    if (!title || title.length > LIMIT.title || CTRL.test(title)) errors.push({ field: 'title', msg: '앱 이름을 ' + LIMIT.title + '자 안으로 써 주세요.' });
    if (!intro || intro.length > LIMIT.intro || CTRL.test(intro)) errors.push({ field: 'intro', msg: '한 줄 소개를 ' + LIMIT.intro + '자 안으로 써 주세요.' });
    if (EMOJIS.indexOf(f.emoji) < 0) errors.push({ field: 'emoji', msg: '카드 이모지를 골라 주세요.' });
    if (!Object.prototype.hasOwnProperty.call(COLORS, f.color)) errors.push({ field: 'color', msg: '가판대 색을 골라 주세요.' });
    var stallType = Object.prototype.hasOwnProperty.call(f, 'stallType') ? f.stallType : '';
    if (stallType !== '' && STALL_TYPES.indexOf(stallType) < 0) errors.push({ field: 'stallType', msg: '가판대 모양을 다시 골라 주세요.' });
    if (!validAvatar(f.avatar)) errors.push({ field: 'avatar', msg: '가판대를 지킬 캐릭터를 골라 주세요.' });
    if (!validSpot(f.spot)) errors.push({ field: 'spot', msg: '놀이공원 지도에서 가판대 자리를 골라 주세요.' });
    if (shout.length < LIMIT.shoutMin || shout.length > LIMIT.shout || CTRL.test(shout)) errors.push({ field: 'shout', msg: '말풍선은 ' + LIMIT.shoutMin + '~' + LIMIT.shout + '자로 써 주세요.' });
    else if (LINK.test(shout)) errors.push({ field: 'shout', msg: '말풍선에는 주소(링크)를 쓸 수 없어요.' });
    // [칸, 글, '…를', '…는', '…에']: 받침에 맞는 조사를 미리 적어 둔다
    [['intent', intent, '만든 이유를', '만든 이유는', '만든 이유에'], ['howto', howto, '사용법을', '사용법은', '사용법에']].forEach(function (p) {
      var max = LIMIT[p[0]];
      if (p[1].length < LIMIT.textMin) errors.push({ field: p[0], msg: p[2] + ' ' + LIMIT.textMin + '자 이상 써 주세요.' });
      else if (p[1].length > max) errors.push({ field: p[0], msg: p[2] + ' ' + max + '자 안으로 줄여 주세요.' });
      else if (p[1].split('\n').length > LIMIT.textLines) errors.push({ field: p[0], msg: p[3] + ' ' + LIMIT.textLines + '줄 안으로 써 주세요.' });
      else if (CTRL_TEXT.test(p[1])) errors.push({ field: p[0], msg: p[4] + ' 쓸 수 없는 글자가 있어요.' });
    });
    [['nick', nick], ['title', title], ['intro', intro], ['shout', shout], ['intent', intent], ['howto', howto]].forEach(function (p) {
      if (badWord(p[1], extraWords, true)) errors.push({ field: p[0], msg: '고운 말로 바꿔 주세요.' });
    });
    [['title', title], ['intro', intro], ['shout', shout], ['intent', intent], ['howto', howto]].forEach(function (p) {
      var kind = privacyHit(p[1]);
      if (kind) errors.push({ field: p[0], msg: kind + '처럼 보이는 내용이 있어요. 연락처·개인정보는 지워 주세요.' });
    });
    return { errors: errors, clean: { nick: nick, title: title, intro: intro, intent: intent, howto: howto, emoji: f.emoji, color: f.color,
      shout: shout, stallType: STALL_TYPES.indexOf(stallType) >= 0 ? stallType : '', spot: validSpot(f.spot) ? f.spot : '', avatar: validAvatar(f.avatar) ? String(Number(f.avatar)) : '' } };
  }

  function validSpot(s) {
    return typeof s === 'string' && SPOTS.indexOf(s) >= 0;
  }

  function validAvatar(v) {
    var n = typeof v === 'number' ? v : (/^\d$/.test(String(v)) ? Number(v) : -1);
    return n >= 0 && n < AVATARS && Math.floor(n) === n;
  }

  // 놀이공원 대화 한 줄: 개인정보·주소는 보내지 않고, 거친 말은 **로 가린다.
  function cleanChat(text, extraWords) {
    var s = cleanLine(text);
    if (!s) return { ok: false, why: '' };
    if (s.length > LIMIT.chat) return { ok: false, why: LIMIT.chat + '자 안으로 써 주세요.' };
    if (CTRL.test(s)) return { ok: false, why: '쓸 수 없는 글자가 있어요.' };
    if (privacyHit(s)) return { ok: false, why: '전화번호·이메일 같은 개인정보는 보낼 수 없어요.' };
    if (LINK.test(s)) return { ok: false, why: '주소(링크)는 보낼 수 없어요.' };
    var lower = s.toLowerCase(), out = s.split(''), list = wordList(extraWords);
    list.forEach(function (w) {
      var at = 0;
      while ((at = wordAt(lower, w, at)) >= 0) {
        for (var i = at; i < at + w.length; i++) out[i] = '*';
        at += w.length;
      }
    });
    var masked = out.join('');
    if (badWord(masked, extraWords, true)) return { ok: false, why: '고운 말로 다시 써 주세요.' };
    return { ok: true, text: masked };
  }

  // 놀이공원 손님 별명: 올리기 닉네임과 같은 규칙. 맞지 않으면 빈 글자를 돌려준다.
  function cleanNick(s, extraWords) {
    s = cleanLine(s);
    return validNick(s) && !badWord(s, extraWords, true) ? s : '';
  }

  // 새 창으로 여는 가판대: 학생이 웹 호스팅에 올린 앱 주소. 자동 점검을 못 하므로 늘 선생님이 확인한 뒤 공개된다.
  // Apps Script에는 URL 객체가 없어서 글자 모양으로 확인한다. 받는 곳은 학생들이 쓰는 웹 호스팅의 하위 주소뿐이다.
  var OPEN_HOSTS = ['github.io', 'netlify.app', 'vercel.app', 'pages.dev', 'workers.dev', 'run.app', 'web.app', 'firebaseapp.com', 'replit.app', 'lovable.app'];
  var OPEN_SITES = ['drive.google.com'];   // 하위 주소가 아니라 이 이름 그대로만(구글 드라이브에 공유한 파일)
  var OPEN_NAMES = '구글 드라이브, GitHub Pages, Netlify, Vercel, Cloudflare Pages·Workers, Google Cloud Run, Firebase, Replit, Lovable';
  function checkLink(input) {
    var s = String(input == null ? '' : input).trim();
    if (!s) return { ok: false, why: '링크를 넣어 주세요.' };
    if (s.length > 300) return { ok: false, why: '링크가 너무 길어요. 300자 안의 주소를 넣어 주세요.' };
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s.replace(/^\/+/, '');
    var m = /^https?:\/\/([^\/?#]*)([^#]*)(#.*)?$/i.exec(s);
    if (!m) return { ok: false, why: 'https://로 시작하는 웹 주소를 넣어 주세요.' };
    var host = m[1].toLowerCase(), rest = m[2] || '/', hash = m[3] || '';
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(host)) return { ok: false, why: '주소 모양이 올바르지 않아요. 주소창의 주소를 그대로 복사해 넣어 주세요.' };
    var known = OPEN_SITES.indexOf(host) >= 0 || OPEN_HOSTS.some(function (h) { return host.length > h.length + 1 && host.slice(-(h.length + 1)) === '.' + h; });
    if (!known) return { ok: false, why: '새 창으로 여는 가판대는 ' + OPEN_NAMES + ' 주소만 받아요.' };
    if (rest.charAt(0) !== '/') rest = '/' + rest;
    if (/[\s"'<>\\`{}|^]/.test(rest + hash) || CTRL.test(rest + hash)) return { ok: false, why: '주소에 쓸 수 없는 글자가 있어요. 주소창의 주소를 그대로 복사해 넣어 주세요.' };
    return { ok: true, url: 'https://' + host + rest + hash, host: host };
  }

  function validThumb(s) {
    return typeof s === 'string' && s.length <= LIMIT.thumb && /^data:image\/jpeg;base64,[A-Za-z0-9+\/]+=*$/.test(s);
  }

  return {
    LIMIT: LIMIT, KINDS: KINDS, REASONS: REASONS, EMOJIS: EMOJIS, COLORS: COLORS, ZONES: ZONES, PER_ZONE: PER_ZONE, SPOTS: SPOTS, STALL_TYPES: STALL_TYPES, AVATARS: AVATARS,
    checkHtml: checkHtml, checkFields: checkFields, checkLink: checkLink, OPEN_HOSTS: OPEN_HOSTS, OPEN_SITES: OPEN_SITES, validNick: validNick, validThumb: validThumb, validSpot: validSpot, validAvatar: validAvatar,
    cleanLine: cleanLine, cleanText: cleanText, cleanChat: cleanChat, cleanNick: cleanNick, utf8Bytes: utf8Bytes, badWord: badWord
  };
})();
