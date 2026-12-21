/* 바이브코딩 놀이공원 배경음.
   음악 파일 없이 Web Audio로 그 자리에서 연주한다. 두 곡 모두 이 놀이공원을 위해 새로 지은 곡이다(기존 노래를 옮기지 않는다).
   - 공원 산책: 어디서나 들리는 곡(C장조, 16마디).
   - 솜사탕 무대: 광장 무대 가까이 가면 공원 곡과 겹치며 바뀌는 공연 곡(G장조, 8마디).
   - 브라우저 규칙상 화면을 누르거나 키를 친 뒤에만 소리가 난다(unlock).
   - 앱 창이 열려 있거나(hold 'app') 탭이 안 보이면 멈춘다. 켬/끔과 크기는 이 기기에만 기억한다(localStorage vg:music).
   - 악보 적는 법: 한 칸 = 8분음표. 음 이름(C4, F#5), '.' = 앞 음을 늘이기, '-' = 쉼, 'C4+E4+G4' = 화음, '|' = 마디 구분(무시).
     드럼은 k(큰북) s(작은북) h(하이햇), 'k+h'처럼 겹친다. */
window.ParkMusic = (function () {
  'use strict';

  var KEY = 'vg:music';
  var AC = window.AudioContext || window.webkitAudioContext;
  var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  var LEVEL = 0.55;          // 크기 100%일 때 전체 음량
  var AHEAD = 0.25;          // 몇 초 앞까지 미리 예약할지
  var TICK = 60;             // 예약 확인 간격(밀리초)

  /* ───────── 악보 ───────── */

  var TRACKS = [
    {
      id: 'park', name: '공원 산책', bpm: 112, echo: 0.32,
      parts: [
        { name: 'lead', wave: 'square', vol: 0.12, cut: 2300, gate: 0.82, echo: 0.22, notes:
          'E5 . G5 . C6 . G5 . | A5 . . G5 E5 . C5 . | F5 . A5 . C6 . A5 G5 | G5 . . . D5 . - - |' +
          'E5 . G5 . C6 . D6 . | E6 . D6 C6 A5 . G5 . | F5 . A5 . G5 . B5 . | C6 . . . - - - - |' +
          'A5 . C6 . A5 . F5 . | G5 . B5 . D6 . B5 . | G5 . E5 . B5 . G5 . | A5 . . C6 B5 . A5 . |' +
          'F5 A5 C6 . A5 . F5 . | G5 B5 D6 . F6 . E6 D6 | E6 . C6 . F6 . A5 . | G5 . . . D5 E5 F5 G5' },
        { name: 'bass', wave: 'triangle', vol: 0.18, gate: 0.7, notes:
          'C3 . G2 . C3 . G2 . | A2 . E2 . A2 . E2 . | F2 . C3 . F2 . C3 . | G2 . D3 . G2 . D3 . |' +
          'C3 . G2 . C3 . G2 . | A2 . E2 . A2 . E2 . | D3 . A2 . G2 . D3 . | C3 . G2 . C3 . G2 . |' +
          'F2 . C3 . F2 . C3 . | G2 . D3 . G2 . D3 . | E2 . B2 . E2 . B2 . | A2 . E2 . A2 . E2 . |' +
          'F2 . C3 . F2 . C3 . | G2 . D3 . G2 . D3 . | C3 . G2 . F2 . C3 . | G2 . D3 . G2 . B2 .' },
        { name: 'chord', wave: 'square', vol: 0.058, cut: 1700, gate: 0.38, notes:
          '- - C4+E4+G4 - - - C4+E4+G4 - | - - A3+C4+E4 - - - A3+C4+E4 - | - - A3+C4+F4 - - - A3+C4+F4 - | - - B3+D4+G4 - - - B3+D4+G4 - |' +
          '- - C4+E4+G4 - - - C4+E4+G4 - | - - A3+C4+E4 - - - A3+C4+E4 - | - - A3+D4+F4 - - - B3+D4+G4 - | - - C4+E4+G4 - - - C4+E4+G4 - |' +
          '- - A3+C4+F4 - - - A3+C4+F4 - | - - B3+D4+G4 - - - B3+D4+G4 - | - - B3+E4+G4 - - - B3+E4+G4 - | - - A3+C4+E4 - - - A3+C4+E4 - |' +
          '- - A3+C4+F4 - - - A3+C4+F4 - | - - B3+D4+G4 - - - B3+D4+G4 - | - - C4+E4+G4 - - - A3+C4+F4 - | - - B3+D4+G4 - - - B3+D4+G4 -' },
        { name: 'drum', drum: true, vol: 0.5, notes:
          'k h s h k h s h | k h s h k h s h | k h s h k h s h | k h s h k h s h |' +
          'k h s h k h s h | k h s h k h s h | k h s h k h s h | k h s h k h s h |' +
          'k h s h k h s h | k h s h k h s h | k h s h k h s h | k h s h k h s h |' +
          'k h s h k h s h | k h s h k h s h | k h s h k h s h | k h s h k s s s' }
      ]
    },
    {
      id: 'stage', name: '솜사탕 무대', bpm: 128, echo: 0.28,
      parts: [
        { name: 'lead', wave: 'square', vol: 0.115, cut: 2600, gate: 0.8, echo: 0.2, notes:
          'D5 G5 . B5 . A5 G5 . | F#5 . A5 . D6 . A5 . | G5 . B5 . E6 . D6 B5 | C6 . B5 . A5 . G5 A5 |' +
          'B5 . D6 . B5 A5 G5 . | A5 . F#5 . D5 E5 F#5 A5 | G5 . E5 G5 B5 . A5 G5 | E5 . G5 . F#5 . . .' },
        { name: 'bass', wave: 'triangle', vol: 0.18, gate: 0.6, notes:
          'G2 G3 G2 G3 G2 G3 G2 G3 | D2 D3 D2 D3 D2 D3 D2 D3 | E2 E3 E2 E3 E2 E3 E2 E3 | C2 C3 C2 C3 C2 C3 C2 C3 |' +
          'G2 G3 G2 G3 G2 G3 G2 G3 | D2 D3 D2 D3 D2 D3 D2 D3 | E2 E3 E2 E3 E2 E3 E2 E3 | C2 C3 C2 C3 D2 D3 D2 D3' },
        { name: 'chord', wave: 'square', vol: 0.055, cut: 1900, gate: 0.35, notes:
          '- - - B3+D4+G4 - - - B3+D4+G4 | - - - A3+D4+F#4 - - - A3+D4+F#4 | - - - B3+E4+G4 - - - B3+E4+G4 | - - - C4+E4+G4 - - - C4+E4+G4 |' +
          '- - - B3+D4+G4 - - - B3+D4+G4 | - - - A3+D4+F#4 - - - A3+D4+F#4 | - - - B3+E4+G4 - - - B3+E4+G4 | - - - C4+E4+G4 - - - A3+D4+F#4' },
        { name: 'drum', drum: true, vol: 0.5, notes:
          'k h k+s h k h k+s h | k h k+s h k h k+s h | k h k+s h k h k+s h | k h k+s h k h k+s h |' +
          'k h k+s h k h k+s h | k h k+s h k h k+s h | k h k+s h k h k+s h | k h k+s h k+s s k+s s' }
      ]
    }
  ];

  var NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function hz(name) {
    var m = /^([A-G])(#|b)?(\d)$/.exec(name);
    if (!m) throw new Error('모르는 음: ' + name);
    var midi = 12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  // 악보 글자 → 칸마다 시작하는 음 목록
  function score(text, drum) {
    var toks = text.replace(/\|/g, ' ').split(/\s+/).filter(Boolean);
    var at = [], cur = null;
    toks.forEach(function (t, i) {
      if (t === '.') { if (cur) cur.len++; return; }
      cur = null;
      if (t === '-') return;
      cur = { len: 1, hits: drum ? t.split('+') : null, f: drum ? null : t.split('+').map(hz) };
      (at[i] = at[i] || []).push(cur);
    });
    return { steps: toks.length, at: at };
  }
  TRACKS.forEach(function (tr) { tr.parts.forEach(function (p) { p.s = score(p.notes, p.drum); }); tr.steps = tr.parts[0].s.steps; });

  /* ───────── 연주 장치 ───────── */

  // 오디오 문맥(ac) 위에 곡마다 악기 길(bus)을 만든다. 실제 재생과 미리 듣기 녹음이 같은 장치를 쓴다.
  function rig(ac, dest) {
    var noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.5), ac.sampleRate), nd = noise.getChannelData(0);
    for (var i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    var tracks = TRACKS.map(function (def) {
      var out = ac.createGain();
      out.gain.value = 0;
      out.connect(dest);
      var buses = def.parts.map(function (p) {
        var bus = ac.createGain(), node = bus;
        bus.gain.value = p.vol;
        if (p.cut) { var f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = p.cut; f.Q.value = 0.4; bus.connect(f); node = f; }
        node.connect(out);
        if (p.echo) {
          var dl = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain();
          dl.delayTime.value = def.echo; fb.gain.value = 0.3; wet.gain.value = p.echo;
          node.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(out);
        }
        return bus;
      });
      return { def: def, out: out, buses: buses, step: 60 / def.bpm / 2, pos: 0, next: 0, mix: 0 };
    });
    return { ac: ac, noise: noise, tracks: tracks };
  }

  function voice(R, p, f, t, dur, dest) {
    var ac = R.ac, o = ac.createOscillator(), g = ac.createGain();
    o.type = p.wave;
    o.frequency.value = f;
    var a = 0.006, r = Math.min(0.07, dur * 0.4);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + a);
    g.gain.setValueAtTime(1, t + Math.max(a, dur - r));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function drum(R, kind, t, dest) {
    var ac = R.ac, g = ac.createGain();
    g.connect(dest);
    if (kind === 'k') {
      var o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
      g.gain.setValueAtTime(0.9, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      o.connect(g); o.start(t); o.stop(t + 0.2);
      return;
    }
    var src = ac.createBufferSource(), f = ac.createBiquadFilter(), snare = kind === 's', len = snare ? 0.12 : 0.035;
    src.buffer = R.noise;
    f.type = 'highpass';
    f.frequency.value = snare ? 1300 : 7000;
    g.gain.setValueAtTime(snare ? 0.42 : 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f); f.connect(g);
    src.start(t, Math.random() * 0.3); src.stop(t + len + 0.01);
  }
  // 한 칸에 시작하는 음을 모두 예약한다. 들리지 않는 곡(섞는 양 0)은 예약하지 않는다.
  function playStep(R, tr, t) {
    tr.def.parts.forEach(function (p, i) {
      var list = p.s.at[tr.pos];
      if (!list) return;
      list.forEach(function (e) {
        if (p.drum) e.hits.forEach(function (h) { drum(R, h, t, tr.buses[i]); });
        else e.f.forEach(function (f) { voice(R, p, f, t, e.len * tr.step * (p.gate || 0.9), tr.buses[i]); });
      });
    });
  }
  function schedule(R, until, audible) {
    R.tracks.forEach(function (tr) {
      if (tr.next < R.ac.currentTime - 0.2) tr.next = R.ac.currentTime + 0.05;   // 오래 멈췄다 돌아오면 건너뛴다
      while (tr.next < until) {
        if (audible(tr)) playStep(R, tr, tr.next);
        tr.pos = (tr.pos + 1) % tr.def.steps;
        tr.next += tr.step;
      }
    });
  }

  /* ───────── 화면에서 쓰는 부분 ───────── */

  function load() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (v && typeof v.on === 'boolean') return { on: v.on, vol: Math.min(1, Math.max(0, Number(v.vol) || 0)) };
    } catch (e) { /* 저장소를 못 쓰면 기본값 */ }
    return { on: true, vol: 0.5 };
  }
  var pref = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(pref)); } catch (e) { /* 저장 못 해도 이번엔 동작 */ } }

  var R = null, master = null, timer = 0, unlocked = false, holds = {}, mix = { park: 1, stage: 0 }, listeners = [];
  var held = function () { return Object.keys(holds).some(function (k) { return holds[k]; }); };
  var playing = function () { return !!(R && timer && R.ac.state === 'running'); };
  function tell() { listeners.forEach(function (fn) { try { fn(api.state()); } catch (e) { /* 화면 쪽 오류는 무시 */ } }); }

  function ensure() {
    if (R || !AC) return !!R;
    var ac = new AC();
    master = ac.createGain();
    master.gain.value = 0;
    var comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ac.destination);
    R = rig(ac, master);
    applyMix(true);
    return true;
  }
  function level() { return LEVEL * pref.vol * pref.vol; }   // 귀에 고르게 들리도록 제곱
  function applyMix(now) {
    if (!R) return;
    var t = R.ac.currentTime;
    R.tracks.forEach(function (tr) {
      var want = mix[tr.def.id] || 0;
      tr.mix = want;
      if (now) tr.out.gain.setValueAtTime(want, t);
      else tr.out.gain.setTargetAtTime(want, t, 0.7);
    });
  }
  function start() {
    if (!pref.on || !unlocked || held() || !ensure()) return;
    var ac = R.ac;
    if (ac.state !== 'running') ac.resume();
    R.tracks.forEach(function (tr) { if (tr.next < ac.currentTime) tr.next = ac.currentTime + 0.08; });
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.setTargetAtTime(level(), ac.currentTime, 0.25);
    if (!timer) {
      timer = setInterval(function () {
        schedule(R, R.ac.currentTime + AHEAD, function (tr) { return tr.mix > 0.002 || (mix[tr.def.id] || 0) > 0.002; });
      }, TICK);
    }
    tell();
  }
  function stop() {
    if (timer) { clearInterval(timer); timer = 0; }
    if (!R) { tell(); return; }
    var ac = R.ac;
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.setTargetAtTime(0, ac.currentTime, 0.08);
    setTimeout(function () { if (!timer && R.ac.state === 'running') R.ac.suspend().then(tell, tell); }, 400);
    tell();
  }

  document.addEventListener('visibilitychange', function () { api.hold('hidden', document.hidden); });

  var api = {
    supported: !!AC,
    tracks: TRACKS.map(function (t) { return { id: t.id, name: t.name, bpm: t.bpm, bars: t.steps / 8, parts: t.parts.map(function (p) { return p.name + ':' + p.s.steps; }) }; }),
    isOn: function () { return pref.on; },
    volume: function (v) {
      if (v == null) return pref.vol;
      pref.vol = Math.min(1, Math.max(0, Number(v) || 0));
      save();
      if (R && timer) master.gain.setTargetAtTime(level(), R.ac.currentTime, 0.05);
      tell();
      return pref.vol;
    },
    // 켬/끔. 소리를 켜는 일은 사용자가 누른 그 순간(이벤트 안)에 불러야 한다.
    set: function (on) {
      pref.on = !!on;
      save();
      if (pref.on) { unlocked = true; start(); } else stop();
      return pref.on;
    },
    toggle: function () { return api.set(!pref.on); },
    // 첫 누름·키 입력에서 부른다(브라우저 자동 재생 규칙).
    unlock: function () {
      if (unlocked) return;
      unlocked = true;
      start();
    },
    // 잠깐 멈추기: 'app'(앱 창), 'hidden'(탭 숨김) 등. 이유가 모두 풀리면 다시 연주한다.
    hold: function (why, yes) {
      holds[why] = !!yes;
      if (held()) stop(); else start();
    },
    // 무대에 얼마나 가까운지(0~1)에 따라 두 곡을 섞는다.
    mood: function (stage) {
      var k = Math.min(1, Math.max(0, Number(stage) || 0));
      if (Math.abs(k - mix.stage) < 0.02) return;
      mix = { park: 1 - k, stage: k };
      applyMix(false);
    },
    onChange: function (fn) { listeners.push(fn); },
    state: function () {
      return { on: pref.on, vol: pref.vol, unlocked: unlocked, playing: playing(), ctx: R ? R.ac.state : 'none',
        holds: Object.keys(holds).filter(function (k) { return holds[k]; }), mix: { park: mix.park, stage: mix.stage } };
    },
    // 미리 듣기·시험용: 한 곡을 소리 없이 녹음해 AudioBuffer로 돌려준다(크기 100% 기준). only = 악기 하나만(균형 확인용).
    record: function (id, seconds, only) {
      if (!OAC) return Promise.reject(new Error('녹음 기능 없음'));
      var rate = 22050, ac = new OAC(2, Math.ceil(rate * seconds), rate);
      var g = ac.createGain(), comp = ac.createDynamicsCompressor();
      g.gain.value = LEVEL;
      comp.threshold.value = -14; comp.ratio.value = 3;
      g.connect(comp); comp.connect(ac.destination);
      var rr = rig(ac, g);
      rr.tracks.forEach(function (tr) {
        tr.out.gain.value = tr.def.id === id ? 1 : 0;
        tr.next = 0.05;
        if (only) tr.def.parts.forEach(function (p, i) { if (p.name !== only) tr.buses[i].gain.value = 0; });
      });
      schedule(rr, seconds, function (tr) { return tr.def.id === id; });
      return ac.startRendering();
    }
  };
  return api;
})();
