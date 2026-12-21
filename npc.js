// 바이브코딩 놀이공원 NPC
// - 놀이공원을 걷는 방문객, 견학 온 꼬마 탐험대(인솔 선생님 + 아이 넷), 안내 로봇 띵봇,
//   무대의 아이돌 「솜사탕즈」와 응원하는 팬, 풍선 아저씨.
// - 모두 이 놀이공원만의 캐릭터예요. 그림은 world.js의 붓으로 코드로 그려요(그림 파일 없음).
// - 움직임은 화면마다 따로 계산해요. 친구 화면과 맞추지 않고, 실시간 방에도 보내지 않아요.
window.ParkNPC = (function () {
  'use strict';
  const W = window.ParkWorld, T = W.T, INK = W.INK, A = W.art;
  const { rect, dot, ellipse, line } = A;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  function shade(hex, k) {   // k < 0 어둡게, k > 0 밝게
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
    return '#' + ((1 << 24) + (f(n >> 16) << 16) + (f((n >> 8) & 255) << 8) + f(n & 255)).toString(16).slice(1);
  }

  /* ───────── 사람 그림: 어른 16×22, 아이 16×18 (테두리를 더하면 +2) ───────── */
  // o: { skin, hair, style, top, bottom, skirt, shoes, hat, hatCol, kid, pack, glasses, apron, collar, stick }
  // dir: 0 아래, 1 왼쪽, 2 오른쪽(왼쪽 뒤집기), 3 위 · frame: 0 서기, 1·2 걷기 · pose: 0 보통, 1 왼팔 위, 2 오른팔 위, 3 두 팔 위

  function personCanvas(o, dir, frame, pose) {
    const kid = !!o.kid;
    const c = A.canvas(16, kid ? 18 : 22), g = c.getContext('2d');
    const side = dir === 1, back = dir === 3;
    const bob = frame ? -1 : 0;
    const hx = side ? 7.5 : 8, hy = (kid ? 6.5 : 7.5) + bob;
    const hrx = kid ? 4.8 : 5.2, hry = kid ? 4.4 : 4.8;
    const by = (kid ? 11 : 12) + bob, bh = kid ? 3 : 5;
    const legY = kid ? 14 : 17, shoeY = kid ? 16 : 19;
    const top = o.top, topL = shade(top, 0.35), topD = shade(top, -0.22);
    const skin = o.skin, hair = o.hair;
    const legCol = o.skirt ? skin : o.bottom;
    const up1 = pose === 1 || pose === 3, up2 = pose === 2 || pose === 3;

    // 다리·신발
    if (side) {
      if (!frame) { rect(g, 6, legY, 4, 2, legCol); rect(g, 5, shoeY, 5, 2, o.shoes); }
      else {
        const f1 = frame === 1;
        rect(g, f1 ? 9 : 6, legY, 2, 2, shade(legCol, -0.15)); rect(g, f1 ? 9 : 6, shoeY, 3, 2, shade(o.shoes, -0.25));
        rect(g, f1 ? 5 : 8, legY, 2, 2, legCol); rect(g, f1 ? 4 : 7, shoeY, 3, 2, o.shoes);
      }
    } else {
      const l1 = frame === 1 ? 1 : 0, l2 = frame === 2 ? 1 : 0;
      rect(g, 5, legY - l1, 2, 2, legCol); rect(g, 9, legY - l2, 2, 2, legCol);
      rect(g, 5, shoeY - l1, 2, 2, o.shoes); rect(g, 9, shoeY - l2, 2, 2, o.shoes);
    }

    // 몸 뒤로 넘어가는 머리(앞모습·옆모습)
    if (!back) {
      if (o.style === 'long') { if (side) rect(g, hx + 1, hy, 4, kid ? 5 : 7, hair); else rect(g, hx - 5, hy, 10, kid ? 5 : 6, hair); }
      if (o.style === 'twin') {
        if (side) ellipse(g, hx + 5.4, hy + 2.6, 1.7, kid ? 2.8 : 3.4, hair);
        else { ellipse(g, hx - 6.4, hy + 2.6, 1.7, kid ? 2.8 : 3.4, hair); ellipse(g, hx + 6.4, hy + 2.6, 1.7, kid ? 2.8 : 3.4, hair); }
      }
      if (o.style === 'pony') { if (side) ellipse(g, hx + 5.2, hy + 1.6, 1.6, 3.2, hair); else ellipse(g, hx + 4.4, hy - 3.4, 1.6, 1.4, hair); }
    }

    // 몸(옷)
    const bx = side ? 5 : 4, bw = side ? 6 : 8;
    rect(g, bx, by, bw, bh, top);
    rect(g, bx, by, bw, 1, topL);
    rect(g, bx + bw - 1, by + 1, 1, bh - 1, topD);
    if (!o.skirt && !kid) rect(g, bx, by + bh - 1, bw, 1, o.bottom);
    if (o.stripe) for (let r = by + 2; r < by + bh - 1; r += 2) rect(g, bx, r, bw - 1, 1, o.stripe);
    if (!back && !side) {
      if (o.collar) { rect(g, 6, by, 4, 1, '#ffffff'); rect(g, 7, by + 1, 2, 2, o.collar); }
      if (o.apron) { rect(g, 5, by + 1, 6, bh, '#ffffff'); rect(g, 7, by + 2, 2, 1, o.apron); }
      if (o.heart) { dot(g, 6, by + 2, o.heart); dot(g, 8, by + 2, o.heart); rect(g, 6, by + 3, 3, 1, o.heart); dot(g, 7, by + 4, o.heart); }
      if (o.pack) { rect(g, 5, by, 1, bh, o.pack); rect(g, 10, by, 1, bh, o.pack); }
    }
    if (o.skirt) {
      rect(g, 4, by + bh - 2, 8, 2, o.bottom);
      rect(g, 3, by + bh, 10, 1, o.bottom);
      rect(g, 3, by + bh, 10, 1, shade(o.bottom, -0.15));
    }

    // 팔
    const arm = (x, up) => {
      if (up) { rect(g, x, by - 3, 1, 3, top); dot(g, x, by - 4, skin); if (o.stick) { rect(g, x, by - 8, 1, 4, o.stick); dot(g, x, by - 8, '#ffffff'); } }
      else { rect(g, x, by + 1, 1, Math.max(1, bh - 2), top); dot(g, x, by + bh - 1, skin); }
    };
    if (side) {
      if (up1 || up2) { rect(g, 7, by - 3, 1, 4, topD); dot(g, 7, by - 4, skin); }
      else { const hxArm = frame === 1 ? 6 : frame === 2 ? 9 : 7; rect(g, 7, by + 1, 2, Math.max(1, bh - 2), topD); dot(g, hxArm, by + bh - 1, skin); }
    } else { arm(3, up1); arm(12, up2); }

    // 뒷모습: 가방, 긴 머리
    if (back && o.pack) { rect(g, 5, by - 1, 6, bh + 1, o.pack); rect(g, 5, by - 1, 6, 1, shade(o.pack, 0.3)); rect(g, 7, by + 1, 2, 1, shade(o.pack, -0.3)); }
    else if (side && o.pack) rect(g, 10, by - 1, 3, bh + 1, o.pack);

    // 머리
    if (o.style === 'bun') ellipse(g, hx + (side ? 1 : 0), hy - hry - 0.4, 2.2, 1.8, hair);
    if (side) {
      ellipse(g, hx, hy, hrx - 0.4, hry, skin);
      if (o.style !== 'bald') {
        ellipse(g, hx + 1, hy - 1.2, hrx, hry - 0.6, hair);
        ellipse(g, hx - 1.6, hy + 1.5, hrx - 1.8, hry - 1.8, skin);
        dot(g, hx - 3, hy - 0.4, hair);
        if (o.style === 'bob' || o.style === 'long') rect(g, hx + 2, hy + 1, 3, 3, hair);
      }
    } else if (back) {
      ellipse(g, hx, hy, hrx, hry, skin);
      if (o.style !== 'bald') ellipse(g, hx, hy - 0.5, hrx + 0.4, hry - 0.2, hair);
      if (o.style === 'bob') rect(g, hx - 5, hy, 10, 3, hair);
    } else {
      ellipse(g, hx, hy, hrx, hry, skin);
      if (o.style !== 'bald') {
        ellipse(g, hx, hy - 1.2, hrx + 0.5, hry - 0.6, hair);
        ellipse(g, hx, hy + 1.4, hrx - 0.9, hry - 1.6, skin);
        dot(g, hx - 3, hy - 0.4, hair); dot(g, hx - 1, hy - 0.4, hair); dot(g, hx + 2, hy - 0.4, hair);
        if (o.style === 'bob' || o.style === 'long') { rect(g, hx - hrx - 0.8, hy - 1, 2, kid ? 4 : 5, hair); rect(g, hx + hrx - 1.2, hy - 1, 2, kid ? 4 : 5, hair); }
        if (o.style === 'twin' && o.tie) { dot(g, hx - 5, hy - 1, o.tie); dot(g, hx + 4, hy - 1, o.tie); }
      }
    }
    // 뒷모습의 긴 머리·묶은 머리는 머리 위에 덮는다(목이 비치지 않게)
    if (back) {
      if (o.style === 'long') rect(g, hx - 5, hy - 1, 10, kid ? 6 : 8, hair);
      if (o.style === 'twin') { ellipse(g, hx - 6.2, hy + 2.6, 1.7, kid ? 2.8 : 3.4, hair); ellipse(g, hx + 6.2, hy + 2.6, 1.7, kid ? 2.8 : 3.4, hair); }
      if (o.style === 'pony') rect(g, hx - 1, hy + 2, 2, kid ? 4 : 6, hair);
    }
    if (o.style === 'spiky') { dot(g, hx - 2, hy - hry - 0.4, hair); dot(g, hx + 1, hy - hry - 0.6, hair); dot(g, hx + 3, hy - hry, hair); }
    if (o.style === 'curly') [[-4, -2], [4, -2], [-2, -4], [2, -4], [0, -4.6]].forEach(([dx, dy]) => ellipse(g, hx + dx, hy + dy, 1.8, 1.6, hair));

    // 모자
    if (o.hat === 'cap') {
      ellipse(g, hx + (side ? 0.6 : 0), hy - 2.4, hrx + 0.3, 2.6, o.hatCol);
      rect(g, hx - hrx + 1, hy - 3.6, (hrx - 1) * 2, 1, shade(o.hatCol, 0.35));
      if (side) rect(g, hx - 6, hy - 0.8, 5, 1, shade(o.hatCol, -0.25));
      else if (!back) rect(g, hx - 4, hy - 0.6, 8, 1, shade(o.hatCol, -0.25));
    } else if (o.hat === 'bucket') {
      ellipse(g, hx, hy - 2.8, hrx - 0.4, 2.6, o.hatCol);
      ellipse(g, hx, hy - 1.2, hrx + 1.4, 1.1, shade(o.hatCol, -0.12));
      rect(g, hx - hrx + 1.5, hy - 2, (hrx - 1.5) * 2, 1, o.band || shade(o.hatCol, -0.32));
    } else if (o.hat === 'sun') {
      ellipse(g, hx, hy - 1.8, hrx + 2.6, 1.4, '#f3d48a');
      ellipse(g, hx, hy - 3.2, hrx - 1, 2.2, '#f3d48a');
      rect(g, hx - hrx + 1.4, hy - 2.6, (hrx - 1.4) * 2, 1, o.hatCol || '#ff8fb4');
    } else if (o.hat === 'band') {
      rect(g, hx - hrx + 1, hy - 3, (hrx - 1) * 2, 1, o.hatCol);
      if (!back) { dot(g, hx + (side ? -1 : 3), hy - 4, o.hatCol); dot(g, hx + (side ? 0 : 4), hy - 4, o.hatCol); }
    }

    // 얼굴
    if (!back) {
      const ey = hy + (kid ? 0.8 : 0.6);
      const eyes = side ? [hx - 3] : [hx - 3, hx + 2];
      eyes.forEach((x) => { rect(g, x, ey, 1, 2, INK); dot(g, x, ey, '#5a4a7a'); });
      if (o.glasses) eyes.forEach((x) => { rect(g, x - 1, ey - 1, 3, 1, '#6b5a8a'); });
      if (side) dot(g, hx - 4, hy + 2.6, '#ff9bb5');
      else { dot(g, hx - 4, hy + 2.6, '#ff9bb5'); dot(g, hx + 3, hy + 2.6, '#ff9bb5'); rect(g, hx - 1, hy + 3, 2, 1, '#c8506e'); }
    }
    return c;
  }

  const cache = new Map();
  function person(o, dir, frame, pose) {
    const key = o.key + ':' + dir + ':' + frame + ':' + pose;
    if (cache.has(key)) return cache.get(key);
    const art = dir === 2 ? A.flip(person(o, 1, frame, pose)) : A.outline(personCanvas(o, dir, frame, pose));
    cache.set(key, art);
    return art;
  }
  function drawPerson(g, x, y, o, dir, frame, pose) {
    const art = person(o, dir || 0, frame || 0, pose || 0);
    g.drawImage(art, Math.round(x) - 9, Math.round(y) - art.height + 1);
  }

  /* ───────── 안내 로봇 띵봇 (16×22) ───────── */

  function robotCanvas(dir, frame, blink) {
    const c = A.canvas(16, 22), g = c.getContext('2d');
    const side = dir === 1, back = dir === 3, bob = frame ? -1 : 0;
    const BODY = '#f3efe4', BODYD = '#d8d1bd', METAL = '#8f8ca6', METALD = '#6b6880', SCREEN = '#1f4b5a', GLOW = '#6ff7d0', ACC = '#ff8a3d';
    ellipse(g, 8, 19.8, 3.6, 1.6, METALD); rect(g, 6, 19, 4, 1, METAL);
    rect(g, 7, 17 + bob, 2, 2 - bob, METAL);
    // 몸통
    if (side) { rect(g, 5, 12 + bob, 6, 5, BODY); rect(g, 5, 12 + bob, 6, 1, '#ffffff'); rect(g, 10, 13 + bob, 1, 4, BODYD); }
    else {
      rect(g, 4, 12 + bob, 8, 5, BODY); rect(g, 4, 12 + bob, 8, 1, '#ffffff'); rect(g, 11, 13 + bob, 1, 4, BODYD);
      if (back) { rect(g, 6, 13 + bob, 4, 3, BODYD); dot(g, 6, 13 + bob, METAL); dot(g, 9, 15 + bob, METAL); }
      else { rect(g, 6, 13 + bob, 4, 3, SCREEN); dot(g, 7, 14 + bob, blink ? ACC : GLOW); dot(g, 8, 14 + bob, GLOW); }
    }
    // 팔
    if (side) { rect(g, 7, 13 + bob, 2, 3, METAL); dot(g, 6, 16 + bob, METALD); }
    else {
      rect(g, 2, 13 + bob, 2, 1, METAL); rect(g, 2, 14 + bob, 1, 2, METAL); dot(g, 2, 16 + bob, METALD);
      rect(g, 12, 13 + bob, 2, 1, METAL); rect(g, 13, 14 + bob, 1, 2, METAL); dot(g, 13, 16 + bob, METALD);
    }
    // 머리
    const x0 = side ? 3 : 2, w = side ? 10 : 12;
    rect(g, x0, 4 + bob, w, 8, BODY); rect(g, x0, 4 + bob, w, 1, '#ffffff'); rect(g, x0, 11 + bob, w, 1, BODYD);
    if (back) { rect(g, 5, 6 + bob, 6, 4, BODYD); [[5, 6], [10, 6], [5, 9], [10, 9]].forEach(([x, y]) => dot(g, x, y + bob, METAL)); }
    else if (side) {
      rect(g, 3, 6 + bob, 6, 5, SCREEN);
      if (blink) rect(g, 4, 8 + bob, 2, 1, GLOW); else rect(g, 4, 7 + bob, 2, 2, GLOW);
      rect(g, 4, 10 + bob, 2, 1, GLOW);
    } else {
      rect(g, 4, 6 + bob, 8, 5, SCREEN);
      if (blink) { rect(g, 5, 8 + bob, 2, 1, GLOW); rect(g, 9, 8 + bob, 2, 1, GLOW); }
      else { rect(g, 5, 7 + bob, 2, 2, GLOW); rect(g, 9, 7 + bob, 2, 2, GLOW); }
      dot(g, 6, 9 + bob, GLOW); rect(g, 7, 10 + bob, 2, 1, GLOW); dot(g, 9, 9 + bob, GLOW);
    }
    if (side) rect(g, 13, 7 + bob, 1, 3, ACC);
    else { rect(g, 1, 7 + bob, 1, 3, ACC); rect(g, 14, 7 + bob, 1, 3, ACC); }
    rect(g, side ? 8 : 7, 2 + bob, 1, 2, METAL);
    dot(g, side ? 8 : 7, 1 + bob, blink ? '#ff5c8a' : '#ffd23f');
    return c;
  }
  function robot(dir, frame, blink) {
    const key = 'robot:' + dir + ':' + frame + ':' + (blink ? 1 : 0);
    if (cache.has(key)) return cache.get(key);
    const art = dir === 2 ? A.flip(robot(1, frame, blink)) : A.outline(robotCanvas(dir, frame, blink));
    cache.set(key, art);
    return art;
  }

  /* ───────── 들고 다니는 것: 풍선, 솜사탕, 깃발 ───────── */

  const BALLOONS = ['#ff6f9c', '#4d8bff', '#ffcf33', '#2fd6a6', '#9a6bff', '#ff8a3d'];
  function drawBalloon(g, x, y, col, t, calm, left) {
    const s = left ? -1 : 1;
    const sway = calm ? 0 : Math.round(Math.sin(t * 1.7 + x * 0.05) * 1.5);
    const hx = x + s * 5, hy = y - 9, bx = x + s * 7 + sway, byy = y - 30;
    line(g, hx, hy, bx, byy + 4, '#ffffff');
    ellipse(g, bx, byy, 4.5, 5.5, INK); ellipse(g, bx, byy, 3.5, 4.5, col);
    dot(g, bx - 1, byy - 2, '#ffffff'); dot(g, bx, byy + 5, col);
  }
  function drawCandy(g, x, y, left) {
    const s = left ? -1 : 1, cx = x + s * 6, cy = y - 14;
    rect(g, cx, cy + 2, 1, 5, '#fff6e4');
    ellipse(g, cx, cy, 3.6, 3, INK); ellipse(g, cx, cy, 2.8, 2.3, '#ffb3d1'); dot(g, cx - 1, cy - 1, '#ffe0ee');
  }
  function drawFlag(g, x, y, t, calm, left) {
    const px = left ? x - 7 : x + 6, top = y - 34;
    rect(g, px, top, 1, 27, '#8a6a4a');
    const wave = calm ? 0 : Math.round(Math.sin(t * 4) * 1);
    const fx = left ? px - 8 : px + 1, dir = left ? -1 : 1;
    for (let r = 0; r < 6; r++) {
      const len = 8 - Math.abs(r - 2.5) * 1.6;
      rect(g, left ? px - Math.round(len) : px + 1, top + r + (r > 2 ? wave : 0), Math.round(len), 1, r === 0 ? INK : '#ff6f9c');
    }
    dot(g, fx + dir * 3 + (left ? 4 : 0), top + 2, '#ffffff');
  }
  function heart(g, x, y, col) {
    rect(g, x - 2, y - 1, 2, 1, col); rect(g, x + 1, y - 1, 2, 1, col);
    rect(g, x - 3, y, 7, 2, col); rect(g, x - 2, y + 2, 5, 1, col); rect(g, x - 1, y + 3, 3, 1, col); dot(g, x, y + 4, col);
  }
  function note(g, x, y, col) {
    rect(g, x, y - 5, 1, 6, INK); rect(g, x - 2, y, 3, 2, INK); rect(g, x + 1, y - 5, 2, 1, INK); dot(g, x + 2, y - 4, INK);
    rect(g, x - 1, y, 1, 1, col);
  }

  /* ───────── 생김새 ───────── */

  const SK = ['#ffdcbf', '#f6c79f', '#e8b088', '#c98d66'];
  const L = (key, o) => Object.assign({ key, skin: SK[0], hair: '#4a3426', style: 'short', top: '#4d8bff', bottom: '#4a5a8a', shoes: '#3a2f4a' }, o);
  const LOOKS = {
    guide: L('guide', { skin: SK[1], hair: '#3b2a22', style: 'pony', top: '#ff8a3d', bottom: '#3f4f7a', hat: 'cap', hatCol: '#ffcf33' }),
    kids: [
      L('kid0', { kid: true, skin: SK[0], hair: '#3b2a22', top: '#ff8fb4', bottom: '#ffffff', skirt: true, hat: 'bucket', hatCol: '#ffd23f', pack: '#ff6f9c' }),
      L('kid1', { kid: true, skin: SK[2], hair: '#2b2140', style: 'spiky', top: '#6fd3ff', bottom: '#3f6fb5', hat: 'bucket', hatCol: '#ffd23f', pack: '#2fd6a6' }),
      L('kid2', { kid: true, skin: SK[1], hair: '#6b3f2a', style: 'twin', tie: '#ff6f9c', top: '#b9f27c', bottom: '#ffb3d1', skirt: true, hat: 'bucket', hatCol: '#ffd23f', pack: '#9a6bff' }),
      L('kid3', { kid: true, skin: SK[3], hair: '#2b2140', style: 'curly', top: '#ffcf33', bottom: '#5a6b8a', hat: 'bucket', hatCol: '#ffd23f', pack: '#4d8bff' })
    ],
    visitors: [
      L('v0', { skin: SK[0], hair: '#2b2140', top: '#ffffff', bottom: '#2f3a5f', collar: '#4d6bff' }),
      L('v1', { skin: SK[1], hair: '#7a4a2a', style: 'long', top: '#ffd23f', bottom: '#4d8bff', skirt: true, balloon: 0 }),
      L('v2', { skin: SK[0], hair: '#c9c4d6', style: 'bun', top: '#b48be8', bottom: '#6b5a8a', glasses: true, hat: 'sun', hatCol: '#ff8fb4' }),
      L('v3', { skin: SK[2], hair: '#2b2140', top: '#2fd6a6', bottom: '#d9c49a', candy: true }),
      L('v4', { skin: SK[1], hair: '#ff9ec7', style: 'bob', top: '#ffffff', stripe: '#ff8fb4', bottom: '#3f4f7a', skirt: true }),
      L('v5', { skin: SK[3], hair: '#2b2140', style: 'curly', top: '#4d6bff', bottom: '#3a3550', balloon: 3 }),
      L('v6', { skin: SK[0], hair: '#4a3426', top: '#2fd6a6', bottom: '#ffffff', hat: 'cap', hatCol: '#ff6f9c' }),
      L('v7', { skin: SK[2], hair: '#3b2a22', style: 'pony', top: '#ff6f9c', bottom: '#2f3a5f', candy: true, glasses: true })
    ],
    idols: [
      L('idol0', { skin: SK[0], hair: '#ff8fc0', style: 'twin', tie: '#ffffff', top: '#ffffff', bottom: '#ff6f9c', skirt: true, heart: '#ff6f9c', hat: 'band', hatCol: '#ffcf33', shoes: '#ff6f9c' }),
      L('idol1', { skin: SK[1], hair: '#6ff0c8', style: 'bob', top: '#2fd6a6', bottom: '#ffffff', skirt: true, heart: '#ffffff', hat: 'band', hatCol: '#ff8fc0', shoes: '#ffffff' }),
      L('idol2', { skin: SK[0], hair: '#b58cff', style: 'long', top: '#9a6bff', bottom: '#d9c2ff', skirt: true, heart: '#ffcf33', hat: 'band', hatCol: '#6ff0c8', shoes: '#9a6bff' })
    ],
    fans: [
      L('fan0', { skin: SK[1], hair: '#2b2140', top: '#ff8fb4', bottom: '#3f4f7a', stick: '#ff6f9c' }),
      L('fan1', { skin: SK[0], hair: '#7a4a2a', style: 'long', top: '#ffffff', bottom: '#4d8bff', skirt: true, stick: '#6ff0c8' }),
      L('fan2', { skin: SK[2], hair: '#2b2140', style: 'spiky', top: '#ffcf33', bottom: '#2f3a5f', stick: '#b58cff' }),
      L('fan3', { skin: SK[0], hair: '#4a3426', style: 'pony', top: '#2fd6a6', bottom: '#ffffff', skirt: true, stick: '#ffcf33' })
    ],
    vendor: L('vendor', { skin: SK[1], hair: '#4a3426', top: '#ff6f9c', stripe: '#ffffff', bottom: '#3f4f7a', apron: '#ff6f9c', hat: 'cap', hatCol: '#4d8bff' })
  };

  /* ───────── 대사 ───────── */

  const SAY = {
    stallApp: ['「{t}」 써 봐야지!', '{n} 님 가판대다!', '「{t}」 재밌어 보인다', '이 앱 쓸모 있겠다!', '말풍선 귀엽다 ㅎㅎ', '나도 이런 앱 만들고 싶다'],
    stallEmpty: ['여기도 곧 가판대가 생기겠지?', '빈 자리다! 누가 올까?', '여기 가판대 생기면 또 와야지'],
    ride: ['{r} 멋지다!', '{r} 타고 싶다~', '와, 엄청 크다!', '사진 찍어야지!|camera'],
    fountain: ['분수 시원하다~', '동전 던지면 소원 이뤄질까?', '물소리 좋다'],
    stage: ['솜사탕즈 최고!', '노래 좋다~ ♪', '앙코르! 앙코르!'],
    cart: ['풍선 하나 받을까?', '솜사탕 먹고 싶다~'],
    walk: ['다음엔 어디 가지?', '오늘 날씨 좋다|sun', '가판대 구경 재밌다!'],
    talkVisitor: ['안녕! 같이 구경해요|smile', '띵봇한테 가판대 추천 받아 봐요!', '무대 공연 봤어요? 진짜 신나요!', '마음에 드는 앱에 스티커 붙여 줘요!'],
    kid: ['우와!', '선생님 기다려요~', '나도 앱 만들래!', '관람차 타고 싶어요!', '저기 봐!', '헤헤 재밌다'],
    talkKid: ['안녕하세요! 꼬마 탐험대예요!', '우리 견학 왔어요!', '형, 누나 앱 멋져요!'],
    guide: ['꼬마 탐험대, 줄 맞춰 가요~', '다음은 {r} 구경 가요!', '천천히, 천천히~', '가판대 앱 구경 재밌죠?'],
    talkGuide: ['꼬마 탐험대를 데리고 견학 왔어요. 학생들 앱이 정말 멋지네요!', '아이들이 가판대 구경을 제일 좋아해요|smile'],
    robot: ['삐빅! 추천 가판대가 궁금하면 말 걸어 주세요', '오늘도 즐거운 놀이공원!', '길을 잃으면 작은 지도를 눌러요', '가판대 찾기는 F 키예요'],
    idol: ['솜사탕즈 미니 공연 중이에요 ♪', '다 함께 박수~ 짝짝!', '오늘도 와 줘서 고마워요!', '다음 곡 갑니다~ ♪'],
    cheer: ['응원 고마워요!|heart', '사랑해요~|heart', '최고의 관객이에요!|sparkle'],
    fan: ['루미 최고!', '꺄~ 소다!', '하나야 사랑해!', '응원봉 흔들어요!'],
    vendor: ['풍선 받아 가요~|balloon', '말 걸면 풍선 하나 줄게요!'],
    talkVendor: ['자, 풍선 받아요!|balloon', '이 색도 잘 어울려요!|balloon', '풍선 들고 구경하면 더 신나요|balloon']
  };
  // 대사 끝의 「|이름」은 말풍선 끝에 붙는 픽셀 아이콘(icons.js)
  const fill = (s, v) => s.replace('{t}', v.t || '').replace('{n}', v.n || '').replace('{r}', v.r || '');

  /* ───────── 길 찾기 ───────── */

  const tileX = (x) => Math.floor(x / T), tileY = (y) => Math.floor((y - 3) / T);
  const free = (tx, ty) => !W.blocked(tx, ty);
  function route(x0, y0, x1, y1) {
    const sx = tileX(x0), sy = tileY(y0), gx = tileX(x1), gy = tileY(y1);
    if (!free(sx, sy) || !free(gx, gy)) return null;
    const N = W.W * W.H, prev = new Int32Array(N).fill(-1), q = new Int32Array(N);
    const si = sy * W.W + sx, gi = gy * W.W + gx;
    let head = 0, tail = 0;
    q[tail++] = si; prev[si] = si;
    while (head < tail) {
      const i = q[head++];
      if (i === gi) break;
      const x = i % W.W, y = (i / W.W) | 0;
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + ax, ny = y + ay, ni = ny * W.W + nx;
        if (nx < 0 || ny < 0 || nx >= W.W || ny >= W.H || prev[ni] >= 0 || !free(nx, ny)) continue;
        prev[ni] = i; q[tail++] = ni;
      }
    }
    if (prev[gi] < 0) return null;
    const pts = [];
    for (let i = gi; i !== si; i = prev[i]) pts.push({ x: (i % W.W + 0.5) * T, y: (((i / W.W) | 0) + 0.5) * T + 4 });
    pts.reverse();
    if (pts.length) pts.pop();
    pts.push({ x: x1, y: y1 });
    return pts;
  }

  /* ───────── 가 볼 곳 ───────── */

  const S = W.STAGE, FT = W.FOUNTAIN;
  const SPOTS = W.SPOTS.map((s) => ({ id: 's' + s.id, kind: 'stall', spot: s, x: s.fx, y: s.fy - 1, face: 3 }));
  const RIDES = [];
  W.ZONES.forEach((z) => {
    const a = z.area, mx = (a.x0 + a.x1) / 2, my = (a.y0 + a.y1) / 2;
    let n = 0;
    for (let ty = a.y0 - 1; ty <= a.y1 + 1; ty++) for (let tx = a.x0 - 1; tx <= a.x1 + 1; tx++) {
      const edge = tx === a.x0 - 1 || tx === a.x1 + 1 || ty === a.y0 - 1 || ty === a.y1 + 1;
      if (!edge || !free(tx, ty) || (n++ % 3)) continue;
      const dx = mx - tx, dy = my - ty;
      RIDES.push({ id: 'r' + tx + '_' + ty, kind: 'ride', zone: z, x: (tx + 0.5) * T, y: (ty + 0.5) * T + 4,
        face: Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0) });
    }
  });
  const AROUND = [];
  for (let tx = FT.tx0 - 1; tx <= FT.tx1 + 1; tx++) for (let ty = FT.ty0 - 1; ty <= FT.ty1 + 1; ty++) {
    const edge = tx === FT.tx0 - 1 || tx === FT.tx1 + 1 || ty === FT.ty0 - 1 || ty === FT.ty1 + 1;
    if (!edge || !free(tx, ty) || (tx + ty) % 2) continue;
    const dx = FT.cx / T - 0.5 - tx, dy = FT.cy / T - 0.5 - ty;
    AROUND.push({ id: 'f' + tx + '_' + ty, kind: 'fountain', x: (tx + 0.5) * T, y: (ty + 0.5) * T + 4, face: Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0) });
  }
  const BENCH = W.BENCHES.map((p,i) => ({ id:'bench'+i, kind:'bench', x:(p.tx+1)*T, y:(p.ty+1)*T+9, face:0 }));
  const QUEUE = [];
  W.ZONES.forEach((zone) => {
    const a=zone.area, x=zone.side==='left'?a.x1+1:a.x0-1;
    for(let k=0;k<3;k++) {
      const y=a.y0+6+k;
      if(free(x,y)) QUEUE.push({id:'line'+zone.id+k,kind:'queue',zone,x:(x+.5)*T,y:(y+.5)*T+4,face:k?3:zone.side==='left'?1:2});
    }
  });
  const AUDIENCE = [];
  for (let tx = S.tx0; tx <= S.tx1 - 1; tx += 2) AUDIENCE.push({ id: 'a' + tx, kind: 'stage', x: (tx + 0.5) * T + 4, y: S.front + 2.5 * T + 4, face: 3 });
  const CART = W.CART;
  const CARTSPOT = [{ id: 'cart', kind: 'cart', x: (CART.tx + 1) * T, y: (CART.ty + 2) * T + 12, face: 3 }];
  const PLAZA = [];
  for (let ty = W.PLAZA.y0; ty <= W.PLAZA.y1; ty++) for (let tx = W.PLAZA.x0; tx <= W.PLAZA.x1; tx++) {
    if (free(tx, ty) && W.tileAt(tx, ty) === W.TILE.plaza && !(tx >= S.tx0 - 1 && ty <= S.ty1 + 3)) PLAZA.push({ id: 'p' + tx + '_' + ty, kind: 'plaza', x: (tx + 0.5) * T, y: (ty + 0.5) * T + 4, face: 0 });
  }

  /* ───────── 만들기 ───────── */

  // opts: { apps(): 공개 앱 목록, bySpot(): 자리별 앱 }
  function create(opts) {
    const list = [];
    const taken = new Set();
    let cheerUntil = -1, hearts = [];

    const mk = (type, look, o) => {
      const n = Object.assign({ type, look, x: 0, y: 0, dir: 0, walk: 0, moving: false, path: [], wait: 0, target: null, speed: 36,
        say: null, nextSay: rand(2, 12), hold: -1, pose: 0 }, o);
      list.push(n);
      return n;
    };
    const place = (n, tg) => { n.x = tg.x; n.y = tg.y; n.dir = tg.face; n.target = tg; taken.add(tg.id); };

    // 방문객: 서로 다른 곳에서 시작
    const starts = QUEUE.slice(0,2).concat(BENCH.slice(0,1), RIDES.concat(AROUND).sort(() => Math.random() - 0.5));
    LOOKS.visitors.forEach((look, i) => { const n = mk('visitor', look, { speed: rand(30, 42), wait: rand(0, 6) }); place(n, starts[i]); });
    // 꼬마 탐험대: 인솔 선생님이 앞장서고, 아이들은 선생님이 지나간 길을 줄지어 따라간다
    const guide = mk('guide', LOOKS.guide, { speed: 30, trail: [], plate: '꼬마 탐험대', icon: 'flag' });
    (function () {
      for (let k = 0; k < 20; k++) {
        const a = pick(RIDES), b = pick(RIDES.concat(SPOTS));
        const r = route(a.x, a.y, b.x, b.y);
        if (!r || r.length < 8) continue;
        const pts = [{ x: a.x, y: a.y }].concat(r.slice(0, 6));
        guide.x = pts[pts.length - 1].x; guide.y = pts[pts.length - 1].y; guide.path = r.slice(6); guide.target = b;
        for (let i = 0; i < pts.length - 1; i++) {
          const p = pts[i], q2 = pts[i + 1], d = Math.hypot(q2.x - p.x, q2.y - p.y), steps = Math.max(1, Math.round(d / 2));
          for (let s = 0; s < steps; s++) guide.trail.push({ x: p.x + (q2.x - p.x) * s / steps, y: p.y + (q2.y - p.y) * s / steps });
        }
        return;
      }
      place(guide, RIDES[0]);
    })();
    const kids = LOOKS.kids.map((look, i) => mk('kid', look, { gap: (i + 1) * 13, x: guide.x, y: guide.y, nextSay: rand(4, 20) }));
    // 띵봇: 광장을 천천히 돌아다닌다
    mk('robot', null, { speed: 26, plate: '띵봇', icon: 'robot', nextSay: rand(1, 6) });
    place(list[list.length - 1], pick(PLAZA));
    // 무대: 아이돌 셋, 팬 넷(움직이지 않는다)
    const idols = LOOKS.idols.map((look, i) => mk('idol', look, { x: S.cx + (i - 1) * 30, y: S.y + 31, dir: 0, name: ['루미', '소다', '하나'][i], fixed: true, nextSay: rand(3, 15) }));
    LOOKS.fans.forEach((look, i) => mk('fan', look, { x: S.cx - 42 + i * 28, y: S.front + 1.4 * T, dir: 3, fixed: true, nextSay: rand(6, 30) }));
    // 풍선 아저씨: 수레 옆
    const vendor = mk('vendor', LOOKS.vendor, { x: (CART.tx + 2.5) * T, y: (CART.ty + 1) * T + 14, dir: 0, fixed: true, plate: '풍선 아저씨', icon: 'balloon', nextSay: rand(2, 10) });
    // 처음부터 아이들이 선생님 뒤에 줄 서 있게(「동작 줄이기」에서도 겹치지 않게)
    kids.forEach((k) => follow(k, 0));

    function nextTarget(n) {
      if (n.target) taken.delete(n.target.id);
      let pool;
      if (n.type === 'robot') pool = PLAZA;
      else if (n.type === 'guide') pool = Math.random() < 0.7 ? RIDES : AROUND.concat(AUDIENCE.slice(1, 3));
      else {
        const r = Math.random(), withApp = SPOTS.filter((s) => opts.bySpot()[s.spot.id]);
        pool = r < .35 && withApp.length ? withApp : r < .45 ? RIDES : r < .58 ? QUEUE :
          r < .7 ? BENCH : r < .82 ? AROUND : r < .93 ? AUDIENCE : CARTSPOT;
      }
      for (let k = 0; k < 8; k++) {
        const tg = pool===QUEUE ? pool.find((x)=>!taken.has(x.id) && x!==n.target) : pick(pool);
        if (!tg) break;
        if (taken.has(tg.id) || tg === n.target) continue;
        const r = route(n.x, n.y, tg.x, tg.y);
        if (!r) continue;
        n.photo = 0;
        n.path = r; n.target = tg; taken.add(tg.id);
        return true;
      }
      return false;
    }

    function walkStep(n, dt, t) {
      if (!n.path.length) { n.moving = false; return; }
      const w = n.path[0], dx = w.x - n.x, dy = w.y - n.y, d = Math.hypot(dx, dy), sp = n.speed * dt;
      if (d <= sp) {
        n.x = w.x; n.y = w.y; n.path.shift();
        if (!n.path.length) arrive(n, t);
      } else {
        n.x += dx / d * sp; n.y += dy / d * sp;
        n.dir = Math.abs(dx) > Math.abs(dy) + 0.01 ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
      }
      n.moving = !!n.path.length;
      n.walk += sp;
      if (n.trail) {
        const last = n.trail[n.trail.length - 1];
        if (!last || Math.hypot(last.x - n.x, last.y - n.y) >= 2) { n.trail.push({ x: n.x, y: n.y }); if (n.trail.length > 160) n.trail.shift(); }
      }
    }
    function arrive(n, t) {
      n.moving = false;
      if (n.target) n.dir = n.target.face;
      if (n.target?.kind==='cart') n.candyUntil=t+38;
      if (n.type==='visitor' && ['ride','fountain'].includes(n.target?.kind) && Math.random()<.6) n.photo=t+3;
      n.wait = t + (n.type === 'robot' ? rand(2, 5) : n.type === 'guide' ? rand(4, 8) : rand(5, 11));
      if (Math.random() < 0.55) speak(n, t, lineAt(n));
    }
    function lineAt(n) {
      const tg = n.target;
      if (n.type === 'robot') return pick(SAY.robot);
      if (n.type === 'guide') return fill(pick(SAY.guide), { r: tg && tg.zone ? tg.zone.name : '분수' });
      if (!tg) return pick(SAY.walk);
      if (tg.kind === 'stall') {
        const app = opts.bySpot()[tg.spot.id];
        return app ? fill(pick(SAY.stallApp), { t: app.title, n: app.nick }) : pick(SAY.stallEmpty);
      }
      if (tg.kind === 'bench') return '여기서 잠깐 쉬어 가야지.';
      if (tg.kind === 'queue') return '다음은 우리 차례야!';
      if (n.photo) return '하나, 둘, 셋! 찰칵!';
      if (tg.kind === 'ride') return fill(pick(SAY.ride), { r: tg.zone.name });
      return pick(SAY[tg.kind] || SAY.walk);
    }
    function speak(n, t, text, long) {
      const m = /\|([a-zA-Z]+)$/.exec(text);   // 앱 이름에 「|」가 있어도 끝의 아이콘 이름만 뗀다
      n.say = { text: m ? text.slice(0, m.index) : text, icon: m ? m[1] : '', until: t + (long ? 6 : 4.2) };
      n.nextSay = t + rand(10, 24);
    }

    // 아이들: 선생님 발자국(trail)을 거리만큼 거슬러 올라간 곳에 선다
    function follow(kid, t) {
      const tr = guide.trail;
      let need = kid.gap, px = guide.x, py = guide.y, x = px, y = py;
      for (let i = tr.length - 1; i >= 0; i--) {
        const d = Math.hypot(tr[i].x - px, tr[i].y - py);
        if (d >= need) { const k = need / d; x = px + (tr[i].x - px) * k; y = py + (tr[i].y - py) * k; need = 0; break; }
        need -= d; px = tr[i].x; py = tr[i].y; x = px; y = py;
      }
      const dx = x - kid.x, dy = y - kid.y, d = Math.hypot(dx, dy);
      if (d > 0.05) { kid.dir = Math.abs(dx) > Math.abs(dy) + 0.01 ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0); kid.walk += d; }
      kid.moving = d > 0.05;
      kid.x = x; kid.y = y;
      if (!kid.moving && guide.target && t > kid.hold) kid.dir = guide.dir;
    }

    function step(dt, t, env) {
      const calm = env.calm;
      for (const n of list) {
        if (n.hold > t) { n.moving = false; continue; }
        if (calm || n.fixed) { n.moving = false; continue; }
        if (n.type === 'kid') continue;
        if (n.path.length) walkStep(n, dt, t);
        else if (t > n.wait && !nextTarget(n)) n.wait = t + 1;
      }
      if (!calm) kids.forEach((k) => { if (k.hold <= t) follow(k, t); });
      // 무대 춤과 띵봇 깜빡임
      const beat = Math.floor(t * 2.2);
      idols.forEach((n, i) => {
        n.pose = calm ? 0 : t < cheerUntil ? 3 : [0, 1, 0, 2, 3, 0, 2, 1][(beat + i * 3) % 8];
        n.bounce = calm ? 0 : t < cheerUntil ? (beat % 2 ? -3 : 0) : ((beat + i) % 2 ? -1 : 0);
      });
      list.forEach((n) => { if (n.type === 'fan') n.pose = calm ? 0 : (beat + list.indexOf(n)) % 2 ? 1 : 2; });
      vendor.pose = !calm && Math.hypot(env.px - vendor.x, env.py - vendor.y) < 56 && Math.floor(t * 1.5) % 2 ? 2 : 0;
      hearts = hearts.filter((h) => h.until > t);
      // 혼잣말: 화면에 보이는 NPC만, 한 번에 셋까지. 「동작 줄이기」면 말을 걸 때만 답한다.
      if (calm) return;
      let open = list.filter((n) => n.say && n.say.until > t).length;
      for (const n of list) {
        if (open >= 3) break;
        if (t < n.nextSay || (n.say && n.say.until > t) || !env.onScreen(n.x, n.y)) continue;
        const text = n.type === 'kid' ? pick(SAY.kid) : n.type === 'idol' ? pick(SAY.idol) : n.type === 'fan' ? pick(SAY.fan)
          : n.type === 'vendor' ? pick(SAY.vendor) : n.type === 'robot' ? pick(SAY.robot) : n.moving ? pick(n.type === 'guide' ? SAY.guide : SAY.walk) : lineAt(n);
        speak(n, t, fill(text, { r: guide.target && guide.target.zone ? guide.target.zone.name : '분수' }));
        open++;
      }
    }

    /* 그리기: 장면 목록에 끼워 넣을 것들(y 순서로 정렬된다) */
    // 매 프레임 같은 객체를 고쳐 쓴다(가까운 것 비교·쓰레기 줄이기)
    const itemList = list.map((n) => ({ npc: n, y: 0, box: [0, 0, 0, 0], draw: (g, ox, oy, t, calm) => drawNpc(g, n, ox, oy, t, calm) }));
    itemList.push({ y: S.y + 32, box: [S.x - 10, S.y - 70, S.x + S.w + 10, S.front], draw: (g, ox, oy, t, calm) => stageFx(g, ox, oy, t, calm) });
    function items() {
      for (const it of itemList) {
        const n = it.npc;
        if (!n) continue;
        it.y = n.y; it.box[0] = n.x - 14; it.box[1] = n.y - 40; it.box[2] = n.x + 14; it.box[3] = n.y + 2;
      }
      return itemList;
    }
    function drawNpc(g, n, ox, oy, t, calm) {
      const x = Math.round(n.x) - ox, y = Math.round(n.y) - oy;
      g.fillStyle = 'rgba(43,33,64,0.22)';
      g.fillRect(x - (n.look && n.look.kid ? 4 : 5), y - 1, n.look && n.look.kid ? 8 : 10, 2);
      const frame = n.moving ? [1, 0, 2, 0][Math.floor(n.walk / 6) % 4] : 0;
      if (n.type === 'robot') {
        const hover = calm ? 0 : (Math.floor(t * 2) % 2 ? -1 : 0);
        g.drawImage(robot(n.dir, n.moving || hover ? 1 : 0, !calm && Math.floor(t * 1.3) % 4 === 0), x - 9, y - 23);
        return;
      }
      const left = n.dir === 1;
      if (n.type === 'idol') { drawPerson(g, x, y + (n.bounce || 0), n.look, 0, n.bounce ? 1 : 0, n.pose); return; }
      if (n.type==='visitor' && !n.path.length && n.target?.kind==='bench') {
        drawPerson(g,x,y-11,n.look,0,0,0);
        rect(g,x-5,y-13,4,3,INK);rect(g,x+2,y-13,4,3,INK);
        return;
      }
      const wave=!calm && n.type==='visitor' && !n.moving &&
        (n.hold>t || n.target?.kind==='stage') && Math.floor(t*3)%2;
      drawPerson(g, x, y, n.look, n.dir, frame, wave?2:n.pose || 0);
      if(!calm && n.photo>t) {
        const dx=x+(left?-9:4);
        rect(g,dx,y-16,8,6,INK);ellipse(g,dx+4,y-13,2,2,'#8dddef');
        if(n.photo-t>1.15 && n.photo-t<1.45) {
          rect(g,dx+4,y-22,1,7,'#fff');rect(g,dx+1,y-19,7,1,'#fff');
        }
      }
      if (n.look.balloon != null && n.dir !== 3) drawBalloon(g, x, y, BALLOONS[n.look.balloon], t, calm, left);
      if ((n.look.candy || n.candyUntil>t) && n.dir !== 3) drawCandy(g, x, y, left);
      if (n.type === 'guide') drawFlag(g, x, y, t, calm, left);
    }
    function stageFx(g, ox, oy, t, calm) {
      if (calm) return;
      // 무대 위로 떠오르는 음표
      const cols = ['#ff6f9c', '#6ff0c8', '#ffcf33', '#b58cff'];
      for (let k = 0; k < 4; k++) {
        const p = (t * 0.35 + k / 4) % 1;
        note(g, Math.round(S.cx - 45 + k * 30 + Math.sin(p * 6 + k) * 4) - ox, Math.round(S.y + 6 - p * 46) - oy, cols[k]);
      }
      hearts.forEach((h) => {
        const p = 1 - (h.until - t) / 1.6;
        heart(g, Math.round(h.x + Math.sin(p * 5 + h.x) * 3) - ox, Math.round(h.y - p * 30) - oy, h.col);
      });
    }

    /* 글자: 이름표와 말풍선(park.js가 화면 해상도로 그린다) */
    function labels(t) {
      const out = list.map((n) => ({
        x: n.x, y: n.y + (n.bounce || 0), top: n.type === 'robot' ? 24 : n.look && n.look.kid ? 20 : 24,
        plate: n.plate || '', icon: n.icon || '', bubble: n.say && n.say.until > t ? n.say.text : '', sayIcon: n.say && n.say.until > t ? n.say.icon : ''
      }));
      out.push({ x: S.cx, y: S.y - 30, top: 0, title: '솜사탕즈 미니 무대', icon: 'mic' });
      return out;
    }

    /* 말 걸 수 있는 것 */
    const thingList = list.filter((n) => n.type !== 'idol' && n.type !== 'fan').map((n) => ({ kind: 'npc', npc: n, fx: 0, fy: 0, box: [0, 0, 0, 0] }));
    [-44, 0, 44].forEach((dx) => thingList.push({ kind: 'stage', fx: S.cx + dx, fy: S.front + 9, box: [S.cx + dx - 22, S.y - 30, S.cx + dx + 22, S.front + 2] }));
    function things() {
      for (const th of thingList) {
        const n = th.npc;
        if (!n) continue;
        th.fx = n.x; th.fy = n.y; th.box[0] = n.x - 9; th.box[1] = n.y - 24; th.box[2] = n.x + 9; th.box[3] = n.y + 2;
      }
      return thingList;
    }
    function prompt(th) {
      if (th.kind === 'stage') return { icon: 'mic', text: '솜사탕즈 공연 응원하기' };
      const n = th.npc;
      return n.type === 'robot' ? { icon: 'robot', text: '띵봇에게 가판대 추천 받기' } : n.type === 'vendor' ? { icon: 'balloon', text: '풍선 받기' }
        : n.type === 'guide' ? { icon: 'flag', text: '인솔 선생님께 말 걸기' } : n.type === 'kid' ? { icon: 'flag', text: '꼬마 탐험대에게 말 걸기' } : { icon: 'wave', text: '방문객에게 말 걸기' };
    }
    let balloonNext = Math.floor(Math.random() * BALLOONS.length);
    // 말 걸기. 반환: { bot: true } | { balloon: 색 } | {}
    function talk(th, t, px, py) {
      if (th.kind === 'stage') {
        cheerUntil = t + 4;
        const n = pick(idols);
        speak(n, t, pick(SAY.cheer));
        for (let i = 0; i < 6; i++) hearts.push({ x: S.cx + rand(-50, 50), y: S.y + rand(8, 26), until: t + rand(1, 1.6), col: pick(['#ff6f9c', '#ff8fc0', '#ffcf33', '#b58cff']) });
        return { cheer: true };
      }
      const n = th.npc;
      const dx = px - n.x, dy = py - n.y;
      if (n.type !== 'vendor') n.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
      n.hold = t + 4;
      if (n.type === 'kid' || n.type === 'guide') { guide.hold = t + 4; kids.forEach((k) => { k.hold = t + 4; }); }
      if (n.type === 'robot') { speak(n, t, opts.apps().length ? '삐빅! 추천 가판대를 찾았어요' : '삐빅! 첫 가판대를 기다려요'); return { bot: true }; }
      if (n.type === 'vendor') {
        const col = BALLOONS[balloonNext]; balloonNext = (balloonNext + 1) % BALLOONS.length;
        speak(n, t, pick(SAY.talkVendor)); vendor.pose = 2;
        return { balloon: col };
      }
      speak(n, t, pick(n.type === 'kid' ? SAY.talkKid : n.type === 'guide' ? SAY.talkGuide : SAY.talkVisitor), true);
      return {};
    }

    return { list, step, items, labels, things, prompt, talk, _guide: guide, _kids: kids, _idols: idols, _vendor: vendor };
  }

  return { create, drawPerson, drawBalloon, robot, LOOKS, BALLOONS };
})();
