/* 「사내 AI 에이전트 시스템」 첫 장 배경 — 위젯 보드 도킹 자동 시연.
   서버 · 장비에 연결하지 않는 독립 데모이고, 위젯 안의 일정 · 회의록 · PC · 렌더 작업은 모두 예시다.
   움직임은 실제 보드 코드를 따랐다: 배율 10~200%, 카메라 이동은 easeOutCubic(animateTo)과 한 점 중심 보간(cameraAt).
   시연은 끌기와 한 번에 확대 · 축소로 보드를 빠르게 옮겨 다닌다.
   도킹(canvasDock): 카메라가 멈췄을 때 위젯이 머리줄 아래 화면의 60% 이상을 덮으면 배율 1 · 위젯 왼쪽 위 = 화면 왼쪽 위로 옮기고
   위젯을 화면 크기로 그린다(모서리 0). 도킹 중엔 휠이 위젯 것이고, 끝에서 계속 밀면 빠져나오며 민 쪽으로 화면의 10%만큼 비켜 선다. */
(function () {
  var NS = 'http://www.w3.org/2000/svg';
  var F = "'Noto Sans KR', 'Space Grotesk', sans-serif";
  var C = { bg: '#131313', card: '#1a1a1a', border: '#353535', text: '#e4e4e4', sub: '#b9b9b9', dim: '#7e7e7e', faint: '#3a3a3a', dot: 'rgba(255,255,255,.075)', accent: '#b3d7ff', row: '#202020' };
  var BAR = { blue: '#7fa7f5', green: '#7cc59a', amber: '#e3b566', purple: '#a995e0', red: '#e08a80', gray: '#5f6670' };
  var NOTE = { yellow: '#f0da8f', green: '#b7dcbf' };
  var TOP = 40, MIN = 0.1, MAX = 2.0, NOTCH = 1.3, R = 16, NW = 110;

  // ── 예시 보드 (월드 좌표) ──
  var WG = [
    { id: 'gantt', x: 0, y: 0, w: 640, h: 360, t: '프로젝트 일정' },
    { id: 'minutes', x: 680, y: 0, w: 380, h: 360, t: '회의록' },
    { id: 'pcs', x: 0, y: 400, w: 430, h: 270, t: 'PC 상태' },
    { id: 'render', x: 470, y: 400, w: 370, h: 270, t: '렌더 큐' },
    { id: 'agent', x: 1100, y: 400, w: 300, h: 270, t: '에이전트 활동' }
  ];
  var DOCS = [
    { x: 1100, y: 0, t: '전시 동선 기획안', k: 'MD' },
    { x: 1100, y: 125, t: '조명 큐시트 v3', k: 'PDF' },
    { x: 1100, y: 250, t: '장비 교체 메모', k: 'MD' }
  ];
  var NOTES = [
    { x: 875, y: 410, c: NOTE.yellow, l: ['동선 리뷰', '수요일 2시'] },
    { x: 875, y: 545, c: NOTE.green, l: ['프로젝터', '견적 받기'] }
  ];
  var BOX = { x0: 0, y0: 0, x1: 1400, y1: 670 };

  var WEEKS = ['11월 4주', '12월 1주', '12월 2주', '12월 3주', '12월 4주', '1월 1주', '1월 2주', '1월 3주', '1월 4주', '2월 1주', '2월 2주'];
  var ROWS = [
    ['예시 전시 A', [[0, 2.5, 'blue', '기획'], [2.5, 3, 'green', '제작']]],
    ['예시 광고 B', [[1, 2, 'amber', '콘티'], [3, 1.6, 'purple', '렌더']]],
    ['예시 영상 C', [[2, 4.2, 'green', '제작']]],
    ['사내 도구 개선', [[0, 7, 'gray', '']]],
    ['렌더 점검', [[3, 0.7, 'red', ''], [6.2, 0.7, 'red', '']]],
    ['예시 전시 D', [[4, 3, 'blue', '기획'], [7, 2.5, 'green', '제작']]],
    ['교육 자료', [[5, 2, 'purple', '작성']]],
    ['장비 교체', [[6, 1.5, 'amber', '교체']]],
    ['예시 영상 E', [[7.5, 3, 'blue', '기획']]]
  ];
  var TODAY = 3.45;
  var MEET = [
    ['12.17', '동선 리뷰 (예시)', '결정 2 · 할 일 3'],
    ['12.15', '조명 테스트 (예시)', '할 일 2'],
    ['12.12', '주간 회의 (예시)', '결정 1 · 할 일 4'],
    ['12.10', '장비 점검 (예시)', '할 일 1'],
    ['12.08', '킥오프 (예시)', '결정 3'],
    ['12.05', '레퍼런스 정리 (예시)', '할 일 2']
  ];
  var DETAIL = {
    t: '동선 리뷰 (예시)', when: '12월 17일 · 참석 5명',
    sum: ['입구 동선은 B안으로 정함', '체험 존 대기 줄을 오른쪽 벽으로 옮김'],
    todo: [['프로젝터 추가 견적 받기', '기획', '12.20'], ['입구 조도 한 단계 낮추기', 'TD', '12.22'], ['동선 안내 문구 고치기', '디자인', '12.23']]
  };
  var PCS = ['렌더 중', '사용 중', '렌더 중', '대기', '사용 중', '렌더 중', '대기', '사용 중', '렌더 중', '사용 중', '대기', '렌더 중'];
  var PCC = { '렌더 중': BAR.blue, '사용 중': BAR.green, '대기': '#6b6b6b' };
  var JOBS = [['shot_010 · 예시', 0.82], ['shot_020 · 예시', 0.47], ['shot_030 · 예시', 0.15], ['sim_물결 · 예시', 0.0]];
  var FEED = [['20:31', '회의록 요약을 프로젝트 위키에 반영'], ['20:18', 'WS-06 렌더 끝, 다음 작업 시작'], ['19:52', '12월 20일 마감 알림 보냄'], ['19:40', '장비 교체 메모 정리']];

  function byId(id) { for (var i = 0; i < WG.length; i++) if (WG[i].id === id) return WG[i]; }
  function el(n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function tx(p, x, y, s, a) { var o = { x: x, y: y, 'font-family': F, 'font-size': 13, fill: C.text }; for (var k in a) o[k] = a[k]; var t = el('text', o, p); t.textContent = s; return t; }
  function clear(g) { while (g.firstChild) g.removeChild(g.firstChild); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function at(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function eoc(t) { return 1 - Math.pow(1 - t, 3); }
  function eio(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function cameraAt(a, b, k) {
    var s = a.s * Math.pow(b.s / a.s, k);
    if (Math.abs(b.s - a.s) < 1e-6 * a.s) return { s: s, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    var px = (a.x * b.s - b.x * a.s) / (b.s - a.s), py = (a.y * b.s - b.y * a.s) / (b.s - a.s), r = s / a.s;
    return { s: s, x: px - (px - a.x) * r, y: py - (py - a.y) * r };
  }
  function zoomAbout(c, f, sx, sy) { var s = clamp(c.s * f, MIN, MAX), r = s / c.s; return { s: s, x: sx - (sx - c.x) * r, y: sy - (sy - c.y) * r }; }
  function scr(c, wx, wy) { return { x: wx * c.s + c.x, y: wy * c.s + c.y }; }
  function rectOn(c, w) { return { x: w.x * c.s + c.x, y: w.y * c.s + c.y, w: w.w * c.s, h: w.h * c.s }; }
  function coverage(r, u) {
    var w = Math.max(0, Math.min(r.x + r.w, u.x + u.w) - Math.max(r.x, u.x));
    var h = Math.max(0, Math.min(r.y + r.h, u.y + u.h) - Math.max(r.y, u.y));
    return u.w > 0 && u.h > 0 ? (w * h) / (u.w * u.h) : 0;
  }

  // ── 시나리오: 화면 크기에 맞춰 카메라 · 도킹 구간을 미리 계산 ──
  function plan(W, H) {
    var U = { x: 0, y: TOP, w: W, h: H - TOP };
    var P = { W: W, H: H, U: U, cam: [], dock: [], cur: [], pulse: [], glow: [], scroll: [], sel: [], press: null };
    var m = 36, bw = BOX.x1 - BOX.x0, bh = BOX.y1 - BOX.y0;
    var fs = clamp(Math.min((U.w - 2 * m) / bw, (U.h - 2 * m - 30) / bh), MIN, MAX);
    var fitC = { s: fs, x: U.x + (U.w - bw * fs) / 2 - BOX.x0 * fs, y: U.y + (U.h - 30 - bh * fs) / 2 - BOX.y0 * fs };
    P.fit = fitC;
    var t = 0, c = fitC;
    function camSeg(dt, to, ease) { P.cam.push([t, t + dt, c, to, ease || eoc]); c = to; }
    function curTo(dt, x, y) { P.cur.push([t + dt, x, y]); }
    function ctr(w) { return scr(c, w.x + w.w / 2, w.y + w.h / 2); }
    function focusCam(r, cov) {                           // r 영역이 화면의 cov 만큼 차도록 가운데 맞춤
      var k = clamp(Math.min(U.w / r.w, U.h / r.h) * cov, MIN, MAX);
      return { s: k, x: U.x + U.w / 2 - (r.x + r.w / 2) * k, y: U.y + U.h / 2 - (r.y + r.h / 2) * k };
    }
    function lastCur() { var k = P.cur[P.cur.length - 1]; return { x: k[1], y: k[2] }; }
    function grab(dt, to, ease) {                          // 보드를 잡고 끌거나 한 번에 확대 · 축소: 커서가 잡은 점을 따라감
      var p = lastCur(), wx = (p.x - c.x) / c.s, wy = (p.y - c.y) / c.s;
      P.pulse.push(t); camSeg(dt, to, ease);
      var q = scr(to, wx, wy);
      P.cur.push([t, p.x, p.y]); P.cur.push([t + dt, clamp(q.x, U.x + 20, U.x + U.w - 20), clamp(q.y, U.y + 20, U.y + U.h - 20)]);
      t += dt;
    }
    function swoopIn(w) {                                  // 한 번에 확대해 위젯이 화면 대부분을 덮게 → 멈추면 도킹
      var p = ctr(w); curTo(0, lastCur().x, lastCur().y); curTo(0.45, p.x, p.y); t += 0.5;
      grab(0.75, focusCam(w, 0.74), eoc); t += 0.08;
      var dc = { s: 1, x: U.x - w.x, y: U.y - w.y };
      P.dock.push([t, t + 0.4, w.id, 0, 1]); camSeg(0.4, dc); t += 0.4;
      return dc;
    }
    function swoopOut(w, dir) {                            // 끝에서 밀어 빠져나오며 한 번에 보드 전체로
      P.glow.push([t, t + 0.35, dir]); P.pulse.push(t, t + 0.18); t += 0.35;
      P.dock.push([t, t + 0.3, w.id, 1, 0]);
      grab(0.85, fitC, eoc);
    }
    var A = byId('gantt'), B = byId('minutes');
    var home = { x: W * 0.66, y: H * 0.74 };
    P.cur.push([0, home.x, home.y]);
    // 1) 보드 전체 → 일정 위젯으로 한 번에 확대 → 도킹 → 위젯 안을 넘겨 봄
    t = 0.35;
    swoopIn(A);
    curTo(0.3, U.x + U.w * 0.58, U.y + U.h * 0.52);
    P.scroll.push([t + 0.35, t + 1.45, 'gantt']); P.pulse.push(t + 0.35, t + 0.7, t + 1.05, t + 1.4);
    t += 1.7;
    // 2) 끝에서 밀어 빠져나오며 한 번에 보드 전체로
    swoopOut(A, 'left');
    P.still = t + 0.2;
    t += 0.35;
    // 3) 보드를 잡고 휙휙 옮겨 다님: 문서 · 에이전트 쪽 → PC · 렌더 쪽
    curTo(0, lastCur().x, lastCur().y); curTo(0.35, U.x + U.w * 0.7, U.y + U.h * 0.45); t += 0.4;
    grab(0.75, focusCam({ x: 860, y: 0, w: 540, h: 670 }, 0.96), eio); t += 0.45;
    curTo(0, lastCur().x, lastCur().y); curTo(0.3, U.x + U.w * 0.3, U.y + U.h * 0.35); t += 0.35;
    grab(0.7, focusCam({ x: 0, y: 380, w: 840, h: 310 }, 0.95), eio); t += 0.4;
    // 4) 거기서 곧장 회의록 위젯으로 한 번에 → 도킹 → 첫 회의를 눌러 내용 보기
    swoopIn(B);
    var row0 = { x: U.x + 150, y: U.y + 92 };
    curTo(0, lastCur().x, lastCur().y); curTo(0.4, row0.x, row0.y);
    P.pulse.push(t + 0.5); P.sel.push([t + 0.55, t + 0.9, 'minutes']);
    t += 2.7;
    // 5) 아래로 밀어 빠져나오며 한 번에 보드 전체로
    swoopOut(B, 'down');
    t += 0.15; curTo(0, lastCur().x, lastCur().y); curTo(0.7, home.x, home.y); t += 0.8;
    P.LOOP = t;                                             // 끝 장면(보드 전체 · 커서 제자리) = 첫 장면이라 이음매 없이 다시 돎
    return P;
  }

  function camAt(P, t) {
    var cur = P.fit;
    for (var i = 0; i < P.cam.length; i++) {
      var g = P.cam[i];
      if (t < g[0]) return cur;
      if (t <= g[1]) return cameraAt(g[2], g[3], g[4](at(t, g[0], g[1])));
      cur = g[3];
    }
    return cur;
  }
  function dockAt(P, t) {
    var r = null;
    for (var i = 0; i < P.dock.length; i++) {
      var g = P.dock[i];
      if (t < g[0]) break;
      if (t <= g[1]) return { id: g[2], d: g[3] + (g[4] - g[3]) * eoc(at(t, g[0], g[1])) };
      r = g[4] > 0 ? { id: g[2], d: g[4] } : null;
    }
    return r;
  }
  function segVal(list, t, id) {
    var v = 0;
    for (var i = 0; i < list.length; i++) { var g = list[i]; if (g[2] === id && t >= g[0]) v = eio(at(t, g[0], g[1])); }
    return v;
  }
  function curAt(P, t) {
    var k = P.cur;
    for (var i = 1; i < k.length; i++) if (t <= k[i][0]) {
      var a = k[i - 1], b = k[i], e = eio(at(t, a[0], b[0]));
      return { x: a[1] + (b[1] - a[1]) * e, y: a[2] + (b[2] - a[2]) * e };
    }
    return { x: k[k.length - 1][1], y: k[k.length - 1][2] };
  }

  // ── 위젯 그리기 (lw · lh = 위젯이 지금 쓰는 크기) ──
  function card(g, lw, lh, r, title) {
    el('rect', { x: 0, y: 0, width: lw, height: lh, rx: r, fill: C.card, stroke: C.border }, g);
    tx(g, 20, 32, title, { 'font-size': 15, 'font-weight': 700 });
  }
  function drawGantt(g, lw, lh, o) {
    var LBL = 128, CW = 74, top = 56, RH = 33, x0 = LBL, x1 = lw - 16;
    el('line', { x1: 16, y1: top + 20, x2: lw - 16, y2: top + 20, stroke: C.faint }, g);
    ROWS.forEach(function (row, i) {
      var y = top + 30 + i * RH;
      if (y + RH > lh - 8) return;
      tx(g, 20, y + 21, row[0], { 'font-size': 12.5, fill: C.sub });
    });
    var clipR = o.clip;
    clipR.setAttribute('x', x0); clipR.setAttribute('y', top); clipR.setAttribute('width', Math.max(0, x1 - x0)); clipR.setAttribute('height', Math.max(0, lh - top - 8));
    var inner = el('g', { 'clip-path': 'url(#' + o.clipId + ')' }, g);
    var sx = x0 - (o.scroll || 0);
    WEEKS.forEach(function (w, i) {
      var x = sx + i * CW;
      el('line', { x1: x, y1: top + 24, x2: x, y2: lh - 10, stroke: '#232323' }, inner);
      tx(inner, x + 8, top + 13, w, { 'font-size': 11.5, fill: C.dim });
    });
    ROWS.forEach(function (row, i) {
      var y = top + 30 + i * RH;
      if (y + RH > lh - 8) return;
      row[1].forEach(function (b) {
        var bx = sx + b[0] * CW, bwd = b[1] * CW - 4;
        el('rect', { x: bx + 2, y: y + 6, width: bwd, height: RH - 12, rx: 5, fill: BAR[b[2]], opacity: 0.9 }, inner);
        if (b[3] && bwd > 40) tx(inner, bx + 10, y + 21, b[3], { 'font-size': 11.5, 'font-weight': 500, fill: '#141414' });
      });
    });
    var tdx = sx + TODAY * CW;
    el('line', { x1: tdx, y1: top + 22, x2: tdx, y2: lh - 10, stroke: '#ff9f6b', 'stroke-width': 1.6 }, inner);
    el('rect', { x: tdx - 18, y: top + 18, width: 36, height: 15, rx: 7, fill: '#ff9f6b' }, inner);
    tx(inner, tdx, top + 29, '오늘', { 'font-size': 10, 'font-weight': 700, fill: '#1a1a1a', 'text-anchor': 'middle' });
  }
  function drawMinutes(g, lw, lh, o, w0) {
    var k = clamp((lw - w0) / 320, 0, 1);
    var listW = lw - (lw - 300) * k, sel = o.sel || 0;
    var top = 52, RH = 58;
    MEET.forEach(function (mt, i) {
      var y = top + i * RH;
      if (y + RH > lh - 6) return;
      if (i === 0 && sel > 0) el('rect', { x: 10, y: y + 2, width: listW - 20, height: RH - 6, rx: 8, fill: 'rgba(179,215,255,' + (0.14 * sel).toFixed(3) + ')' }, g);
      tx(g, 22, y + 24, mt[1], { 'font-size': 13.5, 'font-weight': 500 });
      tx(g, 22, y + 43, mt[0] + '  ·  ' + mt[2], { 'font-size': 11.5, fill: C.dim });
      if (i < MEET.length - 1) el('line', { x1: 18, y1: y + RH - 2, x2: listW - 18, y2: y + RH - 2, stroke: '#262626' }, g);
    });
    if (k <= 0.02) return;
    var dg = el('g', { transform: 'translate(' + listW + ' 0)', opacity: k.toFixed(3) }, g);
    var dw = lw - listW;
    el('line', { x1: 0, y1: 48, x2: 0, y2: lh - 16, stroke: '#2a2a2a' }, dg);
    if (sel < 0.05) { tx(dg, 32, 90, '회의를 고르면 내용이 여기 보입니다', { 'font-size': 13, fill: C.dim }); return; }
    var d = el('g', { opacity: sel.toFixed(3) }, dg), x = 32, y = 78;
    tx(d, x, y, DETAIL.t, { 'font-size': 19, 'font-weight': 700 });
    tx(d, x, y + 24, DETAIL.when, { 'font-size': 12, fill: C.dim });
    tx(d, x, y + 62, '요약', { 'font-size': 12, 'font-weight': 700, fill: C.accent });
    DETAIL.sum.forEach(function (s, i) { tx(d, x, y + 86 + i * 22, '· ' + s, { 'font-size': 13, fill: C.sub }); });
    var ty = y + 150;
    tx(d, x, ty, '할 일', { 'font-size': 12, 'font-weight': 700, fill: C.accent });
    DETAIL.todo.forEach(function (td, i) {
      var yy = ty + 16 + i * 34;
      el('rect', { x: x, y: yy, width: Math.max(0, dw - 64), height: 28, rx: 6, fill: C.row }, d);
      el('rect', { x: x + 10, y: yy + 8, width: 12, height: 12, rx: 3, fill: 'none', stroke: '#6b6b6b' }, d);
      tx(d, x + 32, yy + 19, td[0], { 'font-size': 12.5 });
      tx(d, x + dw - 76, yy + 19, td[1] + ' · ' + td[2], { 'font-size': 11.5, fill: C.dim, 'text-anchor': 'end' });
    });
    var cy = ty + 16 + DETAIL.todo.length * 34 + 14;
    el('rect', { x: x, y: cy, width: 196, height: 24, rx: 12, fill: 'rgba(124,197,154,.14)', stroke: 'rgba(124,197,154,.5)' }, d);
    tx(d, x + 98, cy + 16, '프로젝트 위키 · 일정에 반영됨', { 'font-size': 11, fill: '#a9dcbb', 'text-anchor': 'middle' });
  }
  function drawPcs(g) {
    PCS.forEach(function (s, i) {
      var cx = 20 + (i % 4) * 100, cy = 52 + Math.floor(i / 4) * 66;
      el('rect', { x: cx, y: cy, width: 90, height: 56, rx: 8, fill: C.row, stroke: '#2c2c2c' }, g);
      el('circle', { cx: cx + 13, cy: cy + 18, r: 4, fill: PCC[s] }, g);
      tx(g, cx + 24, cy + 22, 'WS-' + (i < 9 ? '0' : '') + (i + 1), { 'font-size': 12, 'font-weight': 500 });
      tx(g, cx + 12, cy + 43, s, { 'font-size': 11, fill: C.dim });
    });
  }
  function drawRender(g) {
    JOBS.forEach(function (j, i) {
      var y = 60 + i * 50;
      tx(g, 20, y, j[0], { 'font-size': 12.5 });
      tx(g, 350, y, j[1] > 0 ? Math.round(j[1] * 100) + '%' : '대기', { 'font-size': 11.5, fill: C.dim, 'text-anchor': 'end' });
      el('rect', { x: 20, y: y + 10, width: 330, height: 7, rx: 3.5, fill: '#262626' }, g);
      if (j[1] > 0) el('rect', { x: 20, y: y + 10, width: 330 * j[1], height: 7, rx: 3.5, fill: BAR.blue }, g);
    });
  }
  function drawAgent(g) {
    FEED.forEach(function (f, i) {
      var y = 62 + i * 50;
      el('circle', { cx: 25, cy: y - 4, r: 3.5, fill: C.accent }, g);
      tx(g, 38, y, f[0], { 'font-size': 11, fill: C.dim });
      tx(g, 38, y + 19, f[1], { 'font-size': 12.2, fill: C.sub });
    });
  }
  function drawWidget(g, w, lw, lh, r, o) {
    card(g, lw, lh, r, w.t);
    if (w.id === 'gantt') drawGantt(g, lw, lh, o);
    else if (w.id === 'minutes') drawMinutes(g, lw, lh, o, w.w);
    else if (w.id === 'pcs') drawPcs(g);
    else if (w.id === 'render') drawRender(g);
    else drawAgent(g);
  }

  // ── 틀 ──
  function build(box, uid) {
    var W = Math.max(320, Math.round(box.clientWidth || 900)), H = Math.max(320, Math.round(box.clientHeight || 760));
    var P = plan(W, H);
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true', focusable: 'false' });
    var defs = el('defs', {}, svg);
    var pat = el('pattern', { id: uid + 'dots', patternUnits: 'userSpaceOnUse', width: 20, height: 20 }, defs);
    var dot = el('circle', { cx: 10, cy: 10, r: 1, fill: C.dot }, pat);
    var gl = el('linearGradient', { id: uid + 'gl', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
    el('stop', { offset: 0, 'stop-color': C.accent, 'stop-opacity': 0.55 }, gl); el('stop', { offset: 1, 'stop-color': C.accent, 'stop-opacity': 0 }, gl);
    var gb = el('linearGradient', { id: uid + 'gb', x1: 0, y1: 1, x2: 0, y2: 0 }, defs);
    el('stop', { offset: 0, 'stop-color': C.accent, 'stop-opacity': 0.55 }, gb); el('stop', { offset: 1, 'stop-color': C.accent, 'stop-opacity': 0 }, gb);
    var cpW = el('clipPath', { id: uid + 'cw' }, defs); var clipW = el('rect', {}, cpW);
    var cpO = el('clipPath', { id: uid + 'co' }, defs); var clipO = el('rect', {}, cpO);
    var cpC = el('clipPath', { id: uid + 'cc' }, defs); var clipC = el('rect', {}, cpC);

    el('rect', { x: 0, y: 0, width: W, height: H, fill: C.bg }, svg);
    el('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#' + uid + 'dots)' }, svg);
    var world = el('g', {}, svg);
    var copies = {};
    WG.forEach(function (w) {
      var g = el('g', { transform: 'translate(' + w.x + ' ' + w.y + ')' }, world);
      drawWidget(g, w, w.w, w.h, R, { clip: clipW, clipId: uid + 'cw', scroll: 0, sel: 0 });
      copies[w.id] = g;
    });
    DOCS.forEach(function (d) {
      var g = el('g', { transform: 'translate(' + d.x + ' ' + d.y + ')' }, world);
      el('rect', { x: 0, y: 0, width: 300, height: 105, rx: 12, fill: C.card, stroke: C.border }, g);
      el('rect', { x: 18, y: 18, width: 26, height: 32, rx: 4, fill: '#262626', stroke: '#3d3d3d' }, g);
      tx(g, 31, 39, d.k, { 'font-size': 8, 'font-weight': 700, fill: C.dim, 'text-anchor': 'middle' });
      tx(g, 56, 32, d.t, { 'font-size': 14, 'font-weight': 700 });
      tx(g, 56, 50, '문서 · 예시', { 'font-size': 11, fill: C.dim });
      el('rect', { x: 18, y: 70, width: 220, height: 6, rx: 3, fill: '#2a2a2a' }, g);
      el('rect', { x: 18, y: 84, width: 160, height: 6, rx: 3, fill: '#2a2a2a' }, g);
    });
    NOTES.forEach(function (n) {
      var g = el('g', { transform: 'translate(' + n.x + ' ' + n.y + ')' }, world);
      el('rect', { x: 2, y: 4, width: NW, height: NW, fill: 'rgba(0,0,0,.35)' }, g);
      el('rect', { x: 0, y: 0, width: NW, height: NW, fill: n.c }, g);
      n.l.forEach(function (s, i) { tx(g, 12, 28 + i * 20, s, { 'font-size': 13, 'font-weight': 500, fill: '#2a2620' }); });
    });
    var ov = el('g', {}, svg);
    var ovCard = el('g', { 'clip-path': 'url(#' + uid + 'cc)' }, ov);
    var glowL = el('rect', { x: 0, y: TOP, width: 34, height: H - TOP, fill: 'url(#' + uid + 'gl)', opacity: 0 }, svg);
    var glowB = el('rect', { x: 0, y: H - 34, width: W, height: 34, fill: 'url(#' + uid + 'gb)', opacity: 0 }, svg);

    // 화면에 붙은 것 — 머리줄 · 데모 표시 · 줌 막대
    var bar = el('g', {}, svg);
    el('rect', { x: 0, y: 0, width: W, height: TOP, fill: 'rgba(19,19,19,.96)' }, bar);
    el('line', { x1: 0, y1: TOP, x2: W, y2: TOP, stroke: '#262626' }, bar);
    tx(bar, 18, 25, '보드', { 'font-size': 13, 'font-weight': 700 });
    tx(bar, 52, 25, '›  예시 스튜디오 · 개요', { 'font-size': 12, fill: C.dim });
    var bw = 136;
    el('rect', { x: W - bw - 14, y: 9, width: bw, height: 23, rx: 11.5, fill: 'rgba(179,215,255,.14)', stroke: 'rgba(179,215,255,.55)' }, bar);
    tx(bar, W - 14 - bw / 2, 25, '데모 화면 · 예시 데이터', { 'font-size': 11.5, fill: '#d3e6ff', 'text-anchor': 'middle', 'font-weight': 500 });
    var tb = el('g', { transform: 'translate(' + (W - 168) + ' ' + (H - 42) + ')' }, svg);
    el('rect', { x: 0, y: 0, width: 156, height: 32, rx: 8, fill: '#1f1f1f', stroke: C.border }, tb);
    el('path', { d: 'M14 16 H26', stroke: C.text, 'stroke-width': 1.6 }, tb);
    var pct = tx(tb, 62, 21, '100%', { 'font-size': 12, 'text-anchor': 'middle', 'font-weight': 500 });
    el('path', { d: 'M98 16 H110 M104 10 V22', stroke: C.text, 'stroke-width': 1.6 }, tb);
    var fitBtn = el('rect', { x: 124, y: 5, width: 26, height: 22, rx: 5, fill: 'transparent' }, tb);
    el('path', { d: 'M130 12 V9 H133 M141 9 H144 V12 M144 20 V23 H141 M133 23 H130 V20', stroke: C.text, 'stroke-width': 1.5, fill: 'none' }, tb);

    var cur = el('g', {}, svg);
    var ring = el('circle', { cx: 0, cy: 0, r: 12, fill: 'none', stroke: C.accent, 'stroke-width': 2, opacity: 0 }, cur);
    el('path', { d: 'M0 0 L0 17 L4.5 13 L7.5 20 L10.5 18.6 L7.6 12 L13 12 Z', fill: '#fff', stroke: '#111', 'stroke-width': 1.1 }, cur);

    box.appendChild(svg);
    return { P: P, W: W, H: H, svg: svg, world: world, pat: pat, dot: dot, copies: copies, ov: ov, ovCard: ovCard, clipO: clipO, clipC: clipC, uid: uid, glowL: glowL, glowB: glowB, pct: pct, fitBtn: fitBtn, cur: cur, ring: ring, dockShown: null };
  }

  function frame(S, t) {
    var P = S.P, c = camAt(P, t);
    S.world.setAttribute('transform', 'translate(' + c.x.toFixed(2) + ' ' + c.y.toFixed(2) + ') scale(' + c.s.toFixed(4) + ')');
    var step = 20 * c.s; if (step < 8) step *= Math.ceil(8 / step);
    S.pat.setAttribute('width', step); S.pat.setAttribute('height', step);
    S.pat.setAttribute('x', (c.x % step).toFixed(2)); S.pat.setAttribute('y', (c.y % step).toFixed(2));
    S.dot.setAttribute('cx', step / 2); S.dot.setAttribute('cy', step / 2);

    var dk = dockAt(P, t);
    for (var id in S.copies) S.copies[id].setAttribute('opacity', dk && dk.d > 0 && dk.id === id ? 0 : 1);
    clear(S.ovCard);
    if (dk && dk.d > 0) {
      var w = byId(dk.id), d = dk.d, pos = scr(c, w.x, w.y), sc = c.s;
      var lw = w.w + (P.U.w / sc - w.w) * d, lh = w.h + (P.U.h / sc - w.h) * d, r = R * (1 - d);
      S.ov.setAttribute('transform', 'translate(' + pos.x.toFixed(2) + ' ' + pos.y.toFixed(2) + ') scale(' + sc.toFixed(4) + ')');
      S.clipC.setAttribute('x', 0); S.clipC.setAttribute('y', 0); S.clipC.setAttribute('width', lw); S.clipC.setAttribute('height', lh); S.clipC.setAttribute('rx', r);
      var o = { clip: S.clipO, clipId: S.uid + 'co', scroll: segVal(P.scroll, t, dk.id) * 3 * 74 * d, sel: segVal(P.sel, t, dk.id) };
      drawWidget(S.ovCard, w, lw, lh, r, o);
    }
    // 끝에서 계속 밀 때 그 쪽 가장자리가 빛남
    var gL = 0, gB = 0;
    P.glow.forEach(function (g) { if (t >= g[0] && t <= g[1] + 0.2) { var v = Math.min(1, at(t, g[0], g[1]) * 1.4) * (t > g[1] ? 1 - (t - g[1]) / 0.2 : 1); if (g[2] === 'left') gL = v; else gB = v; } });
    S.glowL.setAttribute('opacity', gL.toFixed(2)); S.glowB.setAttribute('opacity', gB.toFixed(2));

    S.pct.textContent = Math.round(c.s * 100) + '%';
    var p = curAt(P, t);
    S.cur.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')');
    var pulse = 0;
    P.pulse.forEach(function (s) { if (t >= s && t < s + 0.35) pulse = Math.max(pulse, 1 - (t - s) / 0.35); });
    S.ring.setAttribute('opacity', (pulse * 0.8).toFixed(2));
    S.ring.setAttribute('r', (6 + 10 * (1 - pulse)).toFixed(1));
    S.fitBtn.setAttribute('fill', P.press !== null && t > P.press - 0.1 && t < P.press + 0.5 ? '#333' : 'transparent');
  }

  function start(box, n) {
    var uid = 'bdd' + n + '-', S = null, on = true, last = null, elapsed = 0, raf = null;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function make() { clear(box); S = build(box, uid); elapsed = elapsed % S.P.LOOP; frame(S, reduce ? S.P.still : elapsed); }
    make();
    // 흐른 시간을 쌓아 가며 LOOP 로 감아 돎. 탭을 숨겼거나 화면 밖에 나갔다 돌아오면 멈췄던 자리에서 이어 돎.
    function tick(now) {
      raf = null;
      if (!on || document.hidden) { last = null; return; }
      if (last !== null) elapsed = (elapsed + Math.min(0.1, Math.max(0, (now - last) / 1000))) % S.P.LOOP;
      last = now;
      try { frame(S, elapsed); } catch (e) { }
      raf = requestAnimationFrame(tick);
    }
    function go() { if (!raf && on && !document.hidden) { last = null; raf = requestAnimationFrame(tick); } }
    if (!reduce) {
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) { es.forEach(function (e) { on = e.isIntersecting; go(); }); }).observe(box);
      }
      document.addEventListener('visibilitychange', go);
      go();
    }
    if ('ResizeObserver' in window) {
      var pend = null;
      new ResizeObserver(function () {
        if (pend) return;
        pend = setTimeout(function () {
          pend = null;
          if (Math.abs((box.clientWidth || 0) - S.W) > 2 || Math.abs((box.clientHeight || 0) - S.H) > 2) { make(); }
        }, 150);
      }).observe(box);
    }
  }
  function init() { Array.prototype.forEach.call(document.querySelectorAll('[data-demo="board-dock"]'), function (b, i) { start(b, i); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
