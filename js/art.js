/* ===== 그림 (파일 없이 캔버스로 그림) =====
 * ART.unit(j, G) → 120×120 캔버스 (또잉이: 토끼귀 얼굴 + 빨간 구슬 안테나 + 분홍 볼 + 게임패드 몸통)
 * ART.mon(id)    → 100×100 캔버스
 * ART.map()      → 판 배경 캔버스
 */
(function () {
  const TD = window.TD, M = window.TDMAP;
  const cache = {};
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const ell = (c, x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); };
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const JOB_COL = ['#cfd6e4', '#7ccf6f', '#9a7cff', '#a3a9d6', '#e08a3c', '#e85a5a', '#4fd1a8', '#5aa0e8'];

  // ---------- 또잉이 (120×120) ----------
  // 등급마다 옷·무기·효과가 한 단계씩 화려해짐: 노멀 기본 → 커먼 망토·모자 → 레어 갑옷 → 에픽 보라빛 → 유니크 날개·금 → 레전더리 불꽃
  const GP = [
    { m: '#b8bfcc', d: '#6b7280', l: '#e6e9ef' }, { m: '#4fbf6a', d: '#23703a', l: '#a7e8b3' },
    { m: '#4a90f0', d: '#1f4c8c', l: '#b0d0ff' }, { m: '#a864f0', d: '#52228c', l: '#dcc0ff' },
    { m: '#f2b52a', d: '#9a6406', l: '#fff0a8' }, { m: '#e8383a', d: '#741014', l: '#ffb7a6' },
  ];
  const TRIM = ['#c9a23a', '#c9a23a', '#e6ecf6', '#ffd34d', '#fffbe8', '#ffd34d'];
  const MET = [['#f1f4f8', '#8c95a5'], ['#f1f4f8', '#8c95a5'], ['#ffffff', '#6f8fc4'], ['#f6ecff', '#8458cc'], ['#fff6c8', '#c98a0c'], ['#fff2d6', '#d0381c']];
  const GLOW = [null, null, null, '#c58bff', '#ffd54d', '#ff6a2a'];
  const metal = (c, G, x0, y0, x1, y1) => lin(c, x0, y0, x1, y1, MET[G][0], MET[G][1]);
  function sparkle(c, x, y, r, col) {
    c.fillStyle = col; c.beginPath();
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, q = k % 2 ? r * 0.28 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    c.fill();
  }
  function flameRing(c, cx, cy, r0, r1, col, n, a0) {
    c.beginPath();
    for (let k = 0; k <= n * 2; k++) { const a = a0 + k / (n * 2) * Math.PI * 2, r = k % 2 ? r0 : r1 * (0.85 + 0.15 * Math.sin(k * 2.3)); c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    c.fillStyle = col; c.fill();
  }

  function headgear(c, j, G) {
    const P = GP[G], ink = '#2a2430';
    if (j === 5) { // 무도가 머리띠는 노멀부터
      const col = G ? P.m : '#e04848';
      c.save(); ell(c, 60, 48, 30, 24); c.clip(); c.fillStyle = col; c.fillRect(25, 31, 70, 7); c.restore();
      for (const [dy, len] of [[0, 22], [5, 16]]) { c.beginPath(); c.moveTo(88, 33 + dy); c.quadraticCurveTo(98, 30 + dy, 88 + len, 40 + dy * 2); c.quadraticCurveTo(96, 36 + dy, 88, 38 + dy); F(c, col, G ? P.d : '#9a2020', 1.2); }
      if (G >= 4) { circ(c, 60, 34, 3.2); F(c, P.l, P.d, 1.2); }
      return;
    }
    if (!G) return;
    switch (j) {
      case 0: case 7: { // 투구 (검사 깃털 / 창병 볏)
        c.beginPath(); c.moveTo(28, 46); c.bezierCurveTo(27, 14, 93, 14, 92, 46); c.lineTo(86, 44); c.quadraticCurveTo(60, 36, 34, 44); c.closePath();
        F(c, metal(c, G, 30, 18, 90, 46), ink, 2);
        c.beginPath(); c.moveTo(31, 42); c.quadraticCurveTo(60, 33, 89, 42); c.lineWidth = 4; c.strokeStyle = P.m; c.stroke();
        if (j === 0) { c.beginPath(); c.moveTo(60, 22); c.bezierCurveTo(68, 4, 92, 4, 102, 20); c.quadraticCurveTo(86, 14, 72, 26); c.closePath(); F(c, lin(c, 60, 4, 100, 24, P.l, P.m), P.d, 1.5); }
        else { c.beginPath(); c.moveTo(40, 26); c.quadraticCurveTo(58, -4, 82, 26); c.quadraticCurveTo(60, 14, 40, 26); F(c, lin(c, 0, 0, 0, 26, P.l, P.m), P.d, 1.5); }
        break;
      }
      case 1: // 깃털 모자
        c.beginPath(); c.moveTo(27, 42); c.quadraticCurveTo(38, 12, 68, 13); c.quadraticCurveTo(92, 16, 94, 42); c.quadraticCurveTo(60, 32, 27, 42); F(c, lin(c, 0, 13, 0, 42, P.l, P.m), P.d, 2);
        c.beginPath(); c.moveTo(29, 40); c.quadraticCurveTo(60, 30, 93, 40); c.lineWidth = 3.5; c.strokeStyle = P.d; c.stroke();
        c.beginPath(); c.moveTo(76, 24); c.quadraticCurveTo(98, 0, 114, 6); c.quadraticCurveTo(100, 12, 80, 30); F(c, G >= 4 ? '#ffffff' : '#f3ead6', '#8a7a60', 1.2);
        c.strokeStyle = '#8a7a60'; c.lineWidth = 1; c.beginPath(); c.moveTo(80, 28); c.quadraticCurveTo(96, 10, 112, 7); c.stroke();
        break;
      case 2: // 마법사 고깔
        ell(c, 60, 31, 38, 8); F(c, lin(c, 0, 24, 0, 39, P.m, P.d), ink, 1.8);
        c.beginPath(); c.moveTo(38, 30); c.quadraticCurveTo(50, 10, 70, 3); c.quadraticCurveTo(82, -1, 88, 9); c.quadraticCurveTo(78, 7, 75, 15); c.quadraticCurveTo(76, 24, 82, 30); c.closePath();
        F(c, lin(c, 40, 30, 86, 4, P.l, P.d), ink, 1.8);
        c.beginPath(); c.moveTo(40, 28); c.quadraticCurveTo(60, 23, 81, 28); c.lineWidth = 4; c.strokeStyle = TRIM[G]; c.stroke();
        sparkle(c, 66, 17, 5, '#ffe14d');
        break;
      case 3: // 두건 앞쪽
        c.save(); ell(c, 60, 48, 31, 25); c.clip();
        c.beginPath(); c.moveTo(26, 44); c.quadraticCurveTo(60, 28, 94, 44); c.lineTo(94, 18); c.lineTo(26, 18); c.closePath(); F(c, lin(c, 0, 20, 0, 44, P.m, P.d)); c.restore();
        c.beginPath(); c.moveTo(30, 42); c.quadraticCurveTo(60, 30, 90, 42); c.strokeStyle = TRIM[G]; c.lineWidth = 2.5; c.stroke();
        break;
      case 4: // 모자 + 고글
        c.beginPath(); c.moveTo(29, 40); c.bezierCurveTo(30, 14, 90, 14, 91, 40); c.quadraticCurveTo(60, 33, 29, 40); F(c, lin(c, 0, 18, 0, 40, P.l, P.m), P.d, 2);
        ell(c, 86, 40, 15, 4.5, 0.12); F(c, P.d, ink, 1.5);
        c.strokeStyle = '#3a2e28'; c.lineWidth = 3; c.beginPath(); c.moveTo(30, 34); c.lineTo(90, 34); c.stroke();
        for (const x of [49, 69]) { circ(c, x, 33, 7.5); F(c, metal(c, G, x - 7, 26, x + 7, 40), ink, 1.6); circ(c, x, 33, 4.8); F(c, lin(c, x - 4, 29, x + 4, 37, '#e6f8ff', G === 5 ? '#e0402a' : '#3a90c8')); }
        break;
      case 6: // 실크햇 + 고글
        c.strokeStyle = '#3a2e28'; c.lineWidth = 3; c.beginPath(); c.moveTo(30, 38); c.lineTo(90, 38); c.stroke();
        for (const x of [49, 69]) { circ(c, x, 37, 6.5); F(c, metal(c, G, x - 6, 30, x + 6, 44), ink, 1.5); circ(c, x, 37, 4); F(c, lin(c, x - 4, 33, x + 4, 41, '#effff6', P.m)); }
        ell(c, 60, 25, 22, 5); F(c, P.d, ink, 1.5);
        c.beginPath(); c.roundRect(47, 6, 26, 19, 4); F(c, lin(c, 47, 0, 73, 0, P.m, P.d), ink, 1.6);
        c.fillStyle = TRIM[G]; c.fillRect(47, 18, 26, 4);
        break;
    }
    const gemY = [38, 36, 28, 37, 0, 0, 0, 38][j];
    if (G >= 4 && gemY) { c.save(); c.shadowColor = P.l; c.shadowBlur = 8; circ(c, 60, gemY, 3.6); F(c, G === 5 ? '#ff4a3a' : '#4fd1ff', '#fff', 1.2); c.restore(); }
    if (G === 5) for (const k of [-1, 1]) { c.beginPath(); c.moveTo(60 + k * 22, 30); c.quadraticCurveTo(60 + k * 38, 26, 60 + k * 36, 6); c.quadraticCurveTo(60 + k * 30, 22, 60 + k * 16, 28); F(c, lin(c, 60, 30, 60 + k * 36, 6, '#fff0c0', '#d0381c'), '#4a1008', 1.5); }
  }

  function tWeapon(c, j, G) {
    const P = GP[G], ink = '#2a2430', gl = GLOW[G];
    c.save();
    if (gl) { c.shadowColor = gl; c.shadowBlur = G === 5 ? 14 : 10; }
    switch (j) {
      case 0: { // 검 + 레어부터 방패
        c.save(); c.translate(97, 92); c.rotate(0.42);
        c.beginPath(); c.moveTo(-5, -6); c.lineTo(-5, -50); c.lineTo(0, -60); c.lineTo(5, -50); c.lineTo(5, -6); c.closePath(); F(c, metal(c, G, -5, 0, 5, 0), ink, 1.8);
        if (G >= 2) { c.strokeStyle = P.l; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -9); c.lineTo(0, -48); c.stroke(); }
        if (G === 5) for (const [y, s] of [[-20, 1], [-36, 0.8], [-50, 0.6]]) { c.beginPath(); c.moveTo(5, y + 6); c.quadraticCurveTo(14 * s, y, 6, y - 10 * s); c.quadraticCurveTo(10, y, 4, y + 2); c.fillStyle = 'rgba(255,170,40,.85)'; c.fill(); }
        c.beginPath(); c.roundRect(-13, -9, 26, 6, 3); F(c, G ? P.m : '#c9a23a', ink, 1.5);
        if (G >= 2) { circ(c, 0, -6, 2.8); F(c, P.l); }
        c.beginPath(); c.roundRect(-3, -3, 6, 13, 2); F(c, '#5c3a1c'); circ(c, 0, 12, 3.8); F(c, TRIM[G], ink, 1.2);
        c.restore();
        if (G >= 2) {
          c.save(); c.translate(27, 92); c.shadowBlur = 0;
          c.beginPath(); c.moveTo(0, -17); c.quadraticCurveTo(15, -17, 15, -9); c.lineTo(13, 6); c.quadraticCurveTo(7, 16, 0, 21); c.quadraticCurveTo(-7, 16, -13, 6); c.lineTo(-15, -9); c.quadraticCurveTo(-15, -17, 0, -17); c.closePath();
          F(c, lin(c, -15, -17, 15, 21, P.l, P.d), ink, 2);
          c.beginPath(); c.moveTo(0, -13); c.quadraticCurveTo(11, -13, 11, -7); c.lineTo(9, 5); c.quadraticCurveTo(5, 12, 0, 16); c.quadraticCurveTo(-5, 12, -9, 5); c.lineTo(-11, -7); c.quadraticCurveTo(-11, -13, 0, -13); c.strokeStyle = TRIM[G]; c.lineWidth = 1.8; c.stroke();
          sparkle(c, 0, 1, 7, TRIM[G]);
          c.restore();
        }
        break;
      }
      case 1: { // 활 + 화살
        const cx = 42, cy = 78, r = 34, a1 = Math.PI - 1.1, a2 = Math.PI + 1.1;
        c.beginPath(); c.arc(cx, cy, r, a1, a2); c.lineWidth = 7; c.strokeStyle = ink; c.stroke(); c.lineWidth = 4.5; c.strokeStyle = G ? P.m : '#9b6a35'; c.stroke();
        const ex1 = cx + r * Math.cos(a1), ey1 = cy + r * Math.sin(a1), ex2 = cx + r * Math.cos(a2), ey2 = cy + r * Math.sin(a2);
        circ(c, ex1, ey1, 3); F(c, TRIM[G]); circ(c, ex2, ey2, 3); F(c, TRIM[G]);
        c.lineWidth = 1.3; c.strokeStyle = G >= 3 ? P.l : '#f2efe8'; c.beginPath(); c.moveTo(ex1, ey1); c.lineTo(36, 78); c.lineTo(ex2, ey2); c.stroke();
        c.strokeStyle = '#7a5230'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(38, 78); c.lineTo(6, 78); c.stroke();
        c.beginPath(); c.moveTo(0, 78); c.lineTo(9, 73); c.lineTo(9, 83); c.closePath(); F(c, metal(c, G, 0, 73, 9, 83), ink, 1);
        c.beginPath(); c.moveTo(36, 78); c.lineTo(42, 72); c.lineTo(40, 78); c.lineTo(42, 84); c.closePath(); F(c, G ? P.m : '#e85a5a');
        break;
      }
      case 2: { // 지팡이
        c.beginPath(); c.moveTo(92, 114); c.quadraticCurveTo(94, 80, 99, 52); c.lineWidth = 7; c.strokeStyle = ink; c.stroke(); c.lineWidth = 4.5; c.strokeStyle = G >= 4 ? '#e0a82a' : '#8a5a30'; c.stroke();
        const oc = G ? P.m : '#4fb8ff', g = c.createRadialGradient(99, 42, 1, 99, 42, 20);
        g.addColorStop(0, '#fff'); g.addColorStop(0.4, oc); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; circ(c, 99, 42, 20); c.fill();
        if (G >= 2) for (const k of [-1, 1]) { c.beginPath(); c.moveTo(99, 54); c.quadraticCurveTo(99 + k * 16, 48, 99 + k * 10, 30); c.lineWidth = 3; c.strokeStyle = TRIM[G]; c.stroke(); }
        circ(c, 99, 42, 8.5); F(c, lin(c, 93, 36, 105, 48, '#ffffff', oc), ink, 1.6);
        break;
      }
      case 3: { // 단검 + 커먼부터 표창
        c.save(); c.translate(95, 94); c.rotate(0.6);
        c.beginPath(); c.moveTo(-4.5, 0); c.lineTo(0, -34); c.lineTo(4.5, 0); c.closePath(); F(c, metal(c, G, -4, 0, 4, 0), ink, 1.6);
        c.beginPath(); c.roundRect(-9, -1, 18, 4, 2); F(c, G ? P.m : '#454a63', ink, 1.2);
        c.beginPath(); c.roundRect(-2.5, 3, 5, 10, 2); F(c, '#3a2e28'); c.restore();
        if (G) {
          c.save(); c.translate(22, 96); c.rotate(0.3); c.beginPath();
          for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, q = k % 2 ? 4 : 12; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
          c.closePath(); F(c, metal(c, G, -12, -12, 12, 12), ink, 1.5); circ(c, 0, 0, 2.2); F(c, ink); c.restore();
        }
        break;
      }
      case 4: { // 총
        c.beginPath(); c.roundRect(66, 86, 12, 14, 4); F(c, G >= 4 ? lin(c, 0, 86, 0, 100, '#ffe07a', '#b07a10') : lin(c, 0, 86, 0, 100, '#a8723f', '#5c3a1c'), ink, 1.6);
        c.beginPath(); c.roundRect(72, 82, 28, 14, 5); F(c, G ? lin(c, 0, 82, 0, 96, P.m, P.d) : lin(c, 0, 82, 0, 96, '#6a7088', '#3a3f55'), ink, 1.8);
        c.beginPath(); c.roundRect(96, 85, 22, 7, 3); F(c, metal(c, G, 96, 85, 96, 92), ink, 1.5);
        c.beginPath(); c.roundRect(78, 94, 8, 12, 3); F(c, '#2a2e40');
        c.fillStyle = TRIM[G]; c.fillRect(75, 87, 20, 2.5);
        if (G >= 2) { c.beginPath(); c.roundRect(80, 74, 16, 7, 3); F(c, '#2a2e40', ink, 1.2); circ(c, 96, 77.5, 3); F(c, '#7fd8ff'); }
        if (G >= 3) { const g = c.createRadialGradient(118, 88, 1, 118, 88, 10); g.addColorStop(0, '#fff'); g.addColorStop(0.4, GLOW[G]); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; circ(c, 118, 88, 10); c.fill(); }
        break;
      }
      case 5: // 권투 장갑 양손
        for (const [x, y] of [[26, 92], [94, 90]]) {
          if (G >= 3) { const g = c.createRadialGradient(x, y, 4, x, y, 22); g.addColorStop(0, P.l); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; circ(c, x, y, 22); c.fill(); }
          ell(c, x, y, 12.5, 11.5); F(c, G ? lin(c, x - 10, y - 10, x + 10, y + 10, P.l, P.m) : lin(c, x - 10, y - 10, x + 10, y + 10, '#ff9a9a', '#d84040'), ink, 2);
          c.beginPath(); c.roundRect(x - 8, y + 7, 16, 7, 3); F(c, TRIM[G], ink, 1.4);
          ell(c, x - 4, y - 5, 3.5, 2, -0.5); c.fillStyle = 'rgba(255,255,255,.6)'; c.fill();
        }
        break;
      case 6: { // 플라스크 (레어부터 하나 더)
        const flask = (x, y, r, liq) => {
          c.beginPath(); c.roundRect(x - 4.5, y - r - 11, 9, 12, 3); F(c, '#e8f6fb', '#6a9aac', 1.4);
          c.beginPath(); c.roundRect(x - 5.5, y - r - 15, 11, 5, 2); F(c, '#9b6b3f');
          circ(c, x, y, r); F(c, '#eefaff', '#6a9aac', 1.6);
          c.save(); circ(c, x, y, r - 1.2); c.clip(); c.fillStyle = liq; c.fillRect(x - r, y - r * 0.15, r * 2, r * 1.3); c.restore();
          c.fillStyle = 'rgba(255,255,255,.85)'; circ(c, x - r * 0.4, y - r * 0.35, r * 0.18); c.fill(); circ(c, x + r * 0.25, y + r * 0.3, r * 0.12); c.fill();
        };
        flask(96, 86, 15, G ? P.m : '#e84a5a');
        if (G >= 2) { c.shadowBlur = 0; flask(26, 98, 8.5, P.l); }
        break;
      }
      case 7: { // 창
        c.beginPath(); c.moveTo(86, 116); c.lineTo(104, 26); c.lineWidth = 6.5; c.strokeStyle = ink; c.stroke(); c.lineWidth = 4; c.strokeStyle = G >= 4 ? '#e0a82a' : '#8b6a43'; c.stroke();
        c.save(); c.translate(105, 20); c.rotate(0.2);
        if (G >= 2) for (const k of [-1, 1]) { c.beginPath(); c.moveTo(0, 6); c.quadraticCurveTo(k * 13, 4, k * 12, -6); c.quadraticCurveTo(k * 8, 0, 0, 0); F(c, metal(c, G, 0, -6, k * 12, 6), ink, 1.2); }
        c.beginPath(); c.moveTo(0, -20); c.lineTo(7, 0); c.lineTo(0, 8); c.lineTo(-7, 0); c.closePath(); F(c, metal(c, G, -7, 0, 7, 0), ink, 1.5);
        if (G === 5) { c.beginPath(); c.moveTo(-5, -6); c.quadraticCurveTo(0, -30, 8, -14); c.quadraticCurveTo(4, -22, 0, -14); c.fillStyle = 'rgba(255,170,40,.85)'; c.fill(); }
        c.restore();
        c.fillStyle = G ? P.m : '#e85a5a'; c.beginPath(); c.moveTo(102, 34); c.lineTo(94, 48); c.lineTo(100, 46); c.lineTo(98, 54); c.lineTo(105, 40); c.fill();
        break;
      }
    }
    c.restore();
  }

  function drawTtoing(c, j, G, sleep, plain) { // plain: 직업 장비 없는 맨 또잉이 (마스코트)
    const P = GP[G];
    c.lineJoin = c.lineCap = 'round';
    // 뒤 효과
    if (G >= 3) { const g = c.createRadialGradient(60, 64, 10, 60, 64, 60); g.addColorStop(0, rgba(P.m, 0.55)); g.addColorStop(1, rgba(P.m, 0)); c.fillStyle = g; c.fillRect(0, 0, 120, 120); }
    if (G === 5) { flameRing(c, 60, 66, 34, 58, 'rgba(255,70,30,.6)', 9, 0.2); flameRing(c, 60, 66, 30, 47, 'rgba(255,170,40,.65)', 9, 0.55); }
    if (G === 4) for (const k of [-1, 1]) { // 날개
      c.beginPath(); c.moveTo(60 + k * 16, 72); c.quadraticCurveTo(60 + k * 40, 36, 60 + k * 58, 30);
      c.quadraticCurveTo(60 + k * 56, 46, 60 + k * 50, 50); c.quadraticCurveTo(60 + k * 52, 60, 60 + k * 44, 64); c.quadraticCurveTo(60 + k * 44, 74, 60 + k * 34, 76); c.closePath();
      F(c, lin(c, 60, 50, 60 + k * 58, 40, '#fffdf0', '#ffe08a'), '#c9a23a', 1.6);
      c.strokeStyle = 'rgba(201,162,58,.7)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(60 + k * 26, 66); c.lineTo(60 + k * 50, 50); c.moveTo(60 + k * 22, 70); c.lineTo(60 + k * 44, 64); c.stroke();
    }
    // 망토
    if (G >= 1) {
      c.beginPath(); c.moveTo(40, 68); c.quadraticCurveTo(22, 98, 28, 114); c.lineTo(92, 114); c.quadraticCurveTo(98, 98, 80, 68); c.closePath();
      F(c, lin(c, 0, 68, 0, 114, P.m, P.d), P.d, 1.5);
      c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2; c.beginPath(); c.moveTo(44, 90); c.lineTo(40, 112); c.moveTo(76, 90); c.lineTo(80, 112); c.stroke();
      if (G >= 3) { c.strokeStyle = TRIM[G]; c.lineWidth = 3; c.beginPath(); c.moveTo(28, 112); c.lineTo(92, 112); c.stroke(); }
    }
    if (j === 3 && G) { ell(c, 60, 46, 36, 30); F(c, lin(c, 0, 16, 0, 76, P.m, P.d), P.d, 1.5); } // 두건 뒤
    // 귀
    for (const [x, r] of [[42, -0.28], [78, 0.28]]) {
      ell(c, x, 28, 10, 18, r); F(c, '#fbf7f3', '#d6c8c0', 2);
      ell(c, x, 30, 4.5, 11, r); c.fillStyle = '#f1dcd8'; c.fill();
    }
    // 게임패드 몸통
    c.beginPath(); c.roundRect(35, 76, 50, 31, 14); F(c, lin(c, 0, 76, 0, 107, '#fdfaf7', '#e6dcd6'), '#cbbcb4', 2);
    c.fillStyle = '#1f2440'; c.fillRect(43, 89.5, 13, 4.5); c.fillRect(47.25, 85.25, 4.5, 13);
    c.fillStyle = '#c8343f'; for (const [x, y] of [[68, 87], [75, 91], [68, 96]]) { circ(c, x, y, 2.8); c.fill(); }
    if (G === 1) { c.strokeStyle = '#7a5230'; c.lineWidth = 4; c.beginPath(); c.moveTo(38, 80); c.lineTo(82, 104); c.stroke(); c.beginPath(); c.roundRect(57, 89, 7, 6, 1.5); F(c, '#e0b030', '#5c3a1c', 1); }
    if (G >= 2) for (const k of [-1, 1]) { // 어깨 갑옷
      ell(c, 60 + k * 25, 79, 11, 7.5, k * 0.35); F(c, metal(c, G, 50 + k * 25, 72, 70 + k * 25, 86), '#2a2430', 1.8);
      ell(c, 60 + k * 25, 80, 7, 4, k * 0.35); c.strokeStyle = P.m; c.lineWidth = 2; c.stroke();
    }
    if (G >= 1) { c.beginPath(); c.roundRect(39, 69, 42, 9, 4.5); F(c, lin(c, 0, 69, 0, 78, P.l, P.m)); c.beginPath(); c.roundRect(70, 73, 8, 13, 3); F(c, P.m); }
    // 머리
    ell(c, 60, 48, 31, 25); F(c, bodyGrad(c, 60, 48, 31, 20, 30, 92), '#d6c8c0', 2);
    for (const x of [42, 78]) {
      const g = c.createRadialGradient(x, 56, 1, x, 56, 9); g.addColorStop(0, 'rgba(240,140,150,.75)'); g.addColorStop(1, 'rgba(240,140,150,0)');
      c.fillStyle = g; circ(c, x, 56, 9); c.fill();
    }
    c.fillStyle = '#1b1b22';
    if (sleep) { c.strokeStyle = '#1b1b22'; c.lineWidth = 2.2; for (const x of [50, 70]) { c.beginPath(); c.arc(x, 47.5, 4.2, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke(); } } // 감은 눈
    else { ell(c, 50, 49, 3.6, 4.7); c.fill(); ell(c, 70, 49, 3.6, 4.7); c.fill(); }
    ell(c, 60, 57.5, 3.4, 2.2); c.fill();
    if (!sleep) { c.fillStyle = '#fff'; circ(c, 49, 47.4, 1.2); c.fill(); circ(c, 69, 47.4, 1.2); c.fill(); }
    if (!plain) headgear(c, j, G);
    if (!((j === 2 || j === 6) && G)) { // 안테나 (마법사·연금술사 모자 쓸 땐 숨김)
      c.strokeStyle = '#8a8f99'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(60, 26); c.lineTo(60, 15); c.stroke();
      circ(c, 60, 11, 6.5); F(c, lin(c, 54, 5, 66, 17, '#e07a84', '#9a3e48')); circ(c, 58, 9, 2); c.fillStyle = 'rgba(255,255,255,.6)'; c.fill();
    }
    if (!plain) tWeapon(c, j, G);
    // 앞 효과
    if (G >= 3) for (const [x, y, r] of [[14, 30, 6], [106, 64, 5], [20, 64, 4], [98, 14, 4.5], [10, 104, 4]].slice(0, G === 3 ? 3 : 5)) sparkle(c, x, y, r, G === 3 ? '#e6ccff' : G === 4 ? '#fff3a8' : '#ffe0a0');
    if (G === 5) { c.fillStyle = 'rgba(255,140,40,.9)'; for (const [x, y, r] of [[30, 20, 2.2], [92, 8, 1.8], [112, 40, 2], [8, 50, 1.6], [104, 110, 2]]) { circ(c, x, y, r); c.fill(); } }
  }

  // 히든: 검정 또잉이 (8직업 색 구슬이 둘러싼 어둠 오라 + 대낫)
  function drawHidden(c) {
    const ink = '#120c1c', rim = '#8f6bff';
    c.lineJoin = c.lineCap = 'round';
    const g0 = c.createRadialGradient(60, 64, 8, 60, 64, 60); g0.addColorStop(0, 'rgba(150,90,255,.6)'); g0.addColorStop(1, 'rgba(20,0,40,0)');
    c.fillStyle = g0; c.fillRect(0, 0, 120, 120);
    flameRing(c, 60, 66, 34, 57, 'rgba(60,20,110,.75)', 9, 0.3); flameRing(c, 60, 66, 30, 46, 'rgba(150,80,255,.55)', 9, 0.65);
    JOB_COL.forEach((col, k) => { const a = k / 8 * Math.PI * 2 - Math.PI / 2; c.save(); c.shadowColor = col; c.shadowBlur = 8; circ(c, 60 + Math.cos(a) * 52, 64 + Math.sin(a) * 47, 4.6); F(c, col, '#fff', 1); c.restore(); });
    c.beginPath(); c.moveTo(40, 68); c.quadraticCurveTo(20, 98, 26, 114); c.lineTo(94, 114); c.quadraticCurveTo(100, 98, 80, 68); c.closePath();
    F(c, lin(c, 0, 68, 0, 114, '#2c2244', '#0b0712'), rim, 1.5);
    c.strokeStyle = '#c9a8ff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(26, 112); c.lineTo(94, 112); c.stroke();
    for (const [x, r] of [[42, -0.28], [78, 0.28]]) { ell(c, x, 28, 10, 18, r); F(c, '#2b2734', rim, 2); ell(c, x, 30, 4.5, 11, r); c.fillStyle = '#4a3a6e'; c.fill(); }
    c.beginPath(); c.roundRect(35, 76, 50, 31, 14); F(c, lin(c, 0, 76, 0, 107, '#3a3546', '#17141e'), rim, 2);
    c.fillStyle = '#d9d0ff'; c.fillRect(43, 89.5, 13, 4.5); c.fillRect(47.25, 85.25, 4.5, 13);
    c.save(); c.shadowColor = '#b07bff'; c.shadowBlur = 6; c.fillStyle = '#c08bff'; for (const [x, y] of [[68, 87], [75, 91], [68, 96]]) { circ(c, x, y, 2.8); c.fill(); } c.restore();
    for (const k of [-1, 1]) { ell(c, 60 + k * 25, 79, 11, 7.5, k * 0.35); F(c, lin(c, 50, 72, 70, 86, '#5a5070', '#1a1524'), '#000', 1.8); ell(c, 60 + k * 25, 80, 7, 4, k * 0.35); c.strokeStyle = rim; c.lineWidth = 2; c.stroke(); }
    c.beginPath(); c.roundRect(39, 69, 42, 9, 4.5); F(c, lin(c, 0, 69, 0, 78, '#7a5cff', '#3a2490'));
    ell(c, 60, 48, 31, 25); F(c, bodyGrad(c, 60, 48, 31, 262, 12, 16), rim, 2);
    for (const x of [42, 78]) { const g = c.createRadialGradient(x, 56, 1, x, 56, 9); g.addColorStop(0, 'rgba(190,120,255,.6)'); g.addColorStop(1, 'rgba(190,120,255,0)'); c.fillStyle = g; circ(c, x, 56, 9); c.fill(); }
    c.save(); c.shadowColor = '#c9a8ff'; c.shadowBlur = 10; c.fillStyle = '#f4efff';
    ell(c, 50, 49, 3.8, 4.9); c.fill(); ell(c, 70, 49, 3.8, 4.9); c.fill(); c.restore();
    ell(c, 60, 57.5, 3.4, 2.2); c.fillStyle = '#cfc8ff'; c.fill();
    for (const k of [-1, 1]) { c.beginPath(); c.moveTo(60 + k * 22, 30); c.quadraticCurveTo(60 + k * 38, 26, 60 + k * 36, 6); c.quadraticCurveTo(60 + k * 30, 22, 60 + k * 16, 28); F(c, lin(c, 60, 30, 60 + k * 36, 6, '#6a5a8a', '#140e20'), '#000', 1.5); }
    c.strokeStyle = '#6a6478'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(60, 26); c.lineTo(60, 15); c.stroke();
    c.save(); c.shadowColor = '#b07bff'; c.shadowBlur = 12; circ(c, 60, 11, 6.5); F(c, lin(c, 54, 5, 66, 17, '#e0c8ff', '#7a3cff')); c.restore();
    c.save(); c.shadowColor = '#a46bff'; c.shadowBlur = 12; // 대낫
    c.beginPath(); c.moveTo(90, 116); c.lineTo(100, 30); c.lineWidth = 6; c.strokeStyle = '#000'; c.stroke(); c.lineWidth = 3.5; c.strokeStyle = '#4a3a6e'; c.stroke();
    c.beginPath(); c.moveTo(100, 30); c.quadraticCurveTo(78, 12, 58, 22); c.quadraticCurveTo(80, 20, 98, 40); c.closePath(); F(c, lin(c, 58, 20, 100, 36, '#efe6ff', '#6a3cff'), '#1a0f2e', 1.5);
    c.restore();
    for (const [x, y, r] of [[14, 28, 6], [108, 70, 5], [18, 66, 4], [104, 16, 4.5], [10, 104, 4]]) sparkle(c, x, y, r, '#d9c8ff');
  }

  // 무지개 또잉이: 검정 또잉이 위에 무지개빛을 입히고 무지개 후광
  function drawRainbow(c) {
    for (let k = 0; k < 12; k++) { c.strokeStyle = `hsl(${k * 30},90%,62%)`; c.lineWidth = 6; c.beginPath(); c.arc(60, 64, 54, k / 12 * Math.PI * 2, (k + 1) / 12 * Math.PI * 2 + 0.02); c.stroke(); }
    // 검정 또잉이를 밝게 뒤집고(흰 몸) 무지개 색만 입힌 뒤, 원래 모양으로 잘라냄
    const src = mk(120, 120); drawHidden(src.getContext('2d'));
    const out = mk(120, 120), o = out.getContext('2d');
    o.filter = 'invert(.9) hue-rotate(180deg) brightness(1.05)'; o.drawImage(src, 0, 0); o.filter = 'none';
    o.globalCompositeOperation = 'color';
    const g = o.createLinearGradient(10, 10, 110, 110); ['#ff4d6d', '#ffb84d', '#fff35c', '#5cff8a', '#5cc8ff', '#a45cff'].forEach((col, i) => g.addColorStop(i / 5, col));
    o.fillStyle = g; o.fillRect(0, 0, 120, 120);
    o.globalCompositeOperation = 'destination-in'; o.drawImage(src, 0, 0);
    c.drawImage(out, 0, 0);
    for (const [x, y, r] of [[14, 28, 6], [108, 70, 5], [18, 66, 4], [104, 16, 4.5], [10, 104, 4]]) sparkle(c, x, y, r, '#ffffff');
  }

  function drawMato(c, j) { // 마또: 그 직업 레전더리 또잉이를 다이아색으로 + 반짝이·다이아 왕관
    const src = mk(120, 120); drawTtoing(src.getContext('2d'), j, 5);
    const out = mk(120, 120), o = out.getContext('2d');
    o.filter = 'brightness(1.25) contrast(1.1)'; o.drawImage(src, 0, 0); o.filter = 'none';
    o.globalCompositeOperation = 'color';
    const g = o.createLinearGradient(10, 10, 110, 110); ['#e8fdff', '#7ff0ff', '#3aa8ff', '#b8f4ff'].forEach((col, i) => g.addColorStop(i / 3, col));
    o.fillStyle = g; o.fillRect(0, 0, 120, 120);
    o.globalCompositeOperation = 'destination-in'; o.drawImage(src, 0, 0);
    c.save(); c.shadowColor = '#7ff0ff'; c.shadowBlur = 16; c.drawImage(out, 0, 0); c.restore();
    c.beginPath(); c.moveTo(60, 2); c.lineTo(70, 12); c.lineTo(60, 24); c.lineTo(50, 12); c.closePath(); F(c, lin(c, 50, 2, 70, 24, '#ffffff', '#3ac8ff'), '#0e4a6a', 1.5); // 다이아
    for (const [x, y, r] of [[14, 30, 6], [106, 64, 5], [16, 70, 4], [102, 22, 4.5], [12, 104, 4], [104, 104, 3.5]]) sparkle(c, x, y, r, '#e8fdff');
  }

  function plain() { if (!cache.plain) { const cv = mk(120, 120); drawTtoing(cv.getContext('2d'), 0, 0, false, true); cache.plain = cv; } return cache.plain; }
  function unit(j, G, sleep) { // sleep: 눈 감은 졸린 또잉이 (히든은 안 잠)
    sleep = !!sleep && G < 6; // 히든·무지개·마또는 안 잠
    const k = 'u' + j + '_' + G + (sleep ? 'z' : '');
    if (!cache[k]) { const cv = mk(120, 120); (G === 8 ? drawMato : G === 7 ? drawRainbow : G === 6 ? drawHidden : drawTtoing)(cv.getContext('2d'), j, G, sleep); cache[k] = cv; }
    return cache[k];
  }

  // ---------- 몬스터 (128px로 그려 캐시, 좌표는 100 기준) ----------
  const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${Math.max(0, Math.min(100, l))}%,${a})`;
  function bodyGrad(c, x, y, r, h, s = 70, l = 60) {
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.08, x, y, r * 1.15);
    g.addColorStop(0, hsl(h, s + 10, l + 26)); g.addColorStop(0.5, hsl(h, s, l)); g.addColorStop(1, hsl(h, s - 5, l - 24));
    return g;
  }
  const lin = (c, x0, y0, x1, y1, a, b) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  const F = (c, fill, ink, lw = 3) => { c.fillStyle = fill; c.fill(); if (ink) { c.strokeStyle = ink; c.lineWidth = lw; c.stroke(); } };
  const circ = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); };
  function gloss(c, x, y, rx, ry, rot = -0.5, a = 0.7) {
    ell(c, x, y, rx, ry, rot); c.fillStyle = `rgba(255,255,255,${a})`; c.fill();
    circ(c, x + rx * 1.4, y + ry * 1.2, Math.min(rx, ry) * 0.35); c.fill();
  }
  // 얼굴: t0 귀여움, t1 결연, t2 붉은 눈 + 송곳니
  function face(c, t, x, y, s = 1) {
    const gap = 10 * s, er = 6.4 * s, ink = '#1a1424';
    for (const k of [-1, 1]) {
      const ex = x + k * gap;
      ell(c, ex, y, er, er * 1.12); c.fillStyle = t === 2 ? '#ffe9e0' : '#fff'; c.fill(); c.strokeStyle = ink; c.lineWidth = 1.6 * s; c.stroke();
      if (t === 2) { c.save(); c.shadowColor = '#ff2340'; c.shadowBlur = 8; }
      ell(c, ex + k * 0.6 * s, y + 1.2 * s, er * 0.62, er * 0.72); c.fillStyle = t === 2 ? '#e0102e' : ink; c.fill();
      if (t === 2) c.restore();
      ell(c, ex + k * 0.6 * s, y + 1.4 * s, er * 0.3, er * 0.36); c.fillStyle = '#000'; c.fill();
      c.fillStyle = '#fff'; circ(c, ex - 1.8 * s, y - 2 * s, 1.9 * s); c.fill(); circ(c, ex + 1.6 * s, y + 2.6 * s, 0.9 * s); c.fill();
      if (t >= 1) { c.strokeStyle = ink; c.lineWidth = 2.8 * s; c.beginPath(); c.moveTo(ex - k * 7 * s, y - (t === 2 ? 11 : 9) * s); c.lineTo(ex + k * 5 * s, y - 6 * s); c.stroke(); }
    }
    if (t === 0) { c.fillStyle = 'rgba(255,110,140,.45)'; for (const k of [-1, 1]) { ell(c, x + k * gap * 1.75, y + 7 * s, 4.5 * s, 2.6 * s); c.fill(); } }
    c.strokeStyle = ink; c.lineWidth = 2 * s;
    if (t === 2) {
      c.beginPath(); c.moveTo(x - 6 * s, y + 10 * s); c.quadraticCurveTo(x, y + 6 * s, x + 6 * s, y + 10 * s); c.closePath(); c.fillStyle = '#5a1020'; c.fill(); c.stroke();
      c.fillStyle = '#fff'; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(x + k * 4.5 * s, y + 9.4 * s); c.lineTo(x + k * 2.5 * s, y + 13 * s); c.lineTo(x + k * 1 * s, y + 8.6 * s); c.fill(); }
    } else if (t === 1) { c.beginPath(); c.moveTo(x - 4 * s, y + 9 * s); c.quadraticCurveTo(x + 1 * s, y + 7 * s, x + 5 * s, y + 8 * s); c.stroke(); }
    else { c.beginPath(); c.arc(x, y + 7 * s, 3.4 * s, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); }
  }

  // 무기 (무장·정예). x,y = 손 위치
  function weapon(c, kind, x, y, t, h) {
    c.save(); c.translate(x, y); c.rotate(0.3);
    if (t === 2) { c.shadowColor = '#ff2a55'; c.shadowBlur = 10; }
    const met = t === 2 ? lin(c, -4, 0, 4, 0, '#9aa0b8', '#2e3244') : lin(c, -4, 0, 4, 0, '#ffffff', '#8f9bb0');
    const wood = lin(c, -3, 0, 3, 0, '#b47d47', '#5c3a1c'), ink = '#24202c';
    c.lineJoin = c.lineCap = 'round'; c.strokeStyle = ink; c.lineWidth = 1.8;
    switch (kind) {
      case 'sword':
        c.beginPath(); c.moveTo(-4, -6); c.lineTo(-4, -40); c.lineTo(0, -48); c.lineTo(4, -40); c.lineTo(4, -6); c.closePath(); F(c, met, ink, 1.8);
        c.beginPath(); c.roundRect(-11, -8, 22, 5, 2); F(c, t === 2 ? '#7a1020' : '#e0b030', ink, 1.5);
        c.beginPath(); c.roundRect(-2.5, -3, 5, 11, 2); F(c, '#5c3a1c'); break;
      case 'club':
        c.beginPath(); c.moveTo(-3, 8); c.lineTo(-9, -30); c.quadraticCurveTo(0, -44, 9, -30); c.lineTo(3, 8); c.closePath(); F(c, wood, ink, 1.8);
        if (t === 2) { c.fillStyle = '#c9ccd6'; for (const [px, py] of [[-9, -26], [9, -26], [-6, -36], [6, -36], [0, -40]]) { c.beginPath(); c.moveTo(px, py - 4); c.lineTo(px + 3, py + 2); c.lineTo(px - 3, py + 2); c.fill(); } }
        else { c.strokeStyle = 'rgba(60,30,10,.6)'; c.beginPath(); c.moveTo(-4, -20); c.lineTo(1, -18); c.moveTo(2, -28); c.lineTo(5, -26); c.stroke(); }
        break;
      case 'spear':
        c.beginPath(); c.moveTo(0, 12); c.lineTo(0, -44); c.lineWidth = 4.5; c.strokeStyle = ink; c.stroke(); c.lineWidth = 2.8; c.strokeStyle = '#a8723f'; c.stroke();
        c.beginPath(); c.moveTo(0, -60); c.lineTo(6, -44); c.lineTo(-6, -44); c.closePath(); F(c, met, ink, 1.5);
        c.fillStyle = t === 2 ? '#8a1030' : hsl(h, 80, 55); c.beginPath(); c.moveTo(-1, -44); c.lineTo(-7, -34); c.lineTo(3, -36); c.fill(); break;
      case 'staff':
        c.beginPath(); c.moveTo(0, 12); c.quadraticCurveTo(-3, -14, 0, -36); c.lineWidth = 5; c.strokeStyle = ink; c.stroke(); c.lineWidth = 3.2; c.strokeStyle = '#8a5a30'; c.stroke();
        { const oc = t === 2 ? '#ff3060' : hsl((h + 180) % 360, 90, 62), g = c.createRadialGradient(0, -42, 1, 0, -42, 14);
          g.addColorStop(0, '#fff'); g.addColorStop(0.4, oc); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; circ(c, 0, -42, 14); c.fill();
          circ(c, 0, -42, 6); F(c, oc, ink, 1.5); }
        break;
      case 'axe':
        c.beginPath(); c.moveTo(0, 12); c.lineTo(0, -40); c.lineWidth = 4.5; c.strokeStyle = ink; c.stroke(); c.lineWidth = 2.8; c.strokeStyle = '#a8723f'; c.stroke();
        c.beginPath(); c.moveTo(0, -38); c.quadraticCurveTo(20, -46, 18, -26); c.quadraticCurveTo(10, -28, 0, -24); c.closePath(); F(c, met, ink, 1.6); break;
      case 'pick':
        c.beginPath(); c.moveTo(0, 12); c.lineTo(0, -36); c.lineWidth = 4.5; c.strokeStyle = ink; c.stroke(); c.lineWidth = 2.8; c.strokeStyle = '#a8723f'; c.stroke();
        c.beginPath(); c.moveTo(-18, -26); c.quadraticCurveTo(0, -44, 18, -26); c.quadraticCurveTo(0, -36, -18, -26); F(c, met, ink, 1.6); break;
    }
    c.shadowBlur = 0;
    circ(c, 0, 0, 5); F(c, '#f2d7c0', ink, 1.6); // 손
    c.restore();
  }
  // 모자 (무장=t1, 정예=t2 검은 투구, 보스=왕관). hx = 머리 가운데 x, top = 머리 꼭대기 y
  function hat(c, kind, hx, top, h) {
    const ink = '#22202c'; c.lineJoin = 'round';
    const dome = (fill) => { c.beginPath(); c.moveTo(hx - 21, top + 12); c.quadraticCurveTo(hx - 20, top - 9, hx, top - 9); c.quadraticCurveTo(hx + 20, top - 9, hx + 21, top + 12); c.closePath(); F(c, fill, ink, 2); };
    switch (kind) {
      case 'helmet':
        dome(lin(c, hx - 20, top - 8, hx + 20, top + 12, '#f4f7fb', '#6b7486'));
        c.beginPath(); c.roundRect(hx - 22, top + 9, 44, 5, 2); F(c, '#8d96a8', ink, 1.5);
        c.beginPath(); c.moveTo(hx - 3, top - 9); c.quadraticCurveTo(hx + 4, top - 24, hx + 16, top - 18); c.quadraticCurveTo(hx + 8, top - 12, hx + 4, top - 8); F(c, '#d8333f', ink, 1.4); break;
      case 'horned':
        for (const k of [-1, 1]) { c.beginPath(); c.moveTo(hx + k * 14, top + 2); c.quadraticCurveTo(hx + k * 32, top - 2, hx + k * 28, top - 20); c.quadraticCurveTo(hx + k * 24, top - 6, hx + k * 6, top + 2); F(c, lin(c, hx, top, hx + k * 28, top - 20, '#f6ecd2', '#b89a68'), ink, 1.6); }
        dome(lin(c, hx - 20, top - 8, hx + 20, top + 12, '#d9a65a', '#7a5524')); break;
      case 'bandana':
        c.beginPath(); c.roundRect(hx - 22, top + 3, 44, 8, 4); F(c, hsl((h + 160) % 360, 70, 50), ink, 1.6);
        c.beginPath(); c.moveTo(hx + 20, top + 6); c.lineTo(hx + 32, top); c.lineTo(hx + 30, top + 12); c.closePath(); F(c, hsl((h + 160) % 360, 70, 45), ink, 1.4); break;
      case 'wizard':
        c.beginPath(); c.moveTo(hx - 24, top + 8); c.quadraticCurveTo(hx, top + 2, hx + 24, top + 8); c.quadraticCurveTo(hx, top + 14, hx - 24, top + 8); F(c, '#4a3a8c', ink, 1.6);
        c.beginPath(); c.moveTo(hx - 13, top + 7); c.quadraticCurveTo(hx - 2, top - 16, hx + 12, top - 28); c.quadraticCurveTo(hx + 6, top - 8, hx + 13, top + 7); F(c, lin(c, hx - 10, top, hx + 12, top - 28, '#6a56c8', '#3a2a7a'), ink, 1.6);
        c.fillStyle = '#ffe14d'; c.font = '9px sans-serif'; c.fillText('★', hx - 4, top + 2); break;
      case 'dark':
        dome(lin(c, hx - 20, top - 8, hx + 20, top + 12, '#6a6f86', '#1c1e2a'));
        c.fillStyle = '#2a2d3c'; for (const k of [-1, 0, 1]) { c.beginPath(); c.moveTo(hx + k * 11 - 4, top - 4 - (k ? 0 : 3)); c.lineTo(hx + k * 13, top - 18 - (k ? 0 : 6)); c.lineTo(hx + k * 11 + 4, top - 4 - (k ? 0 : 3)); c.fill(); c.strokeStyle = ink; c.lineWidth = 1.2; c.stroke(); }
        c.save(); c.shadowColor = '#ff2a55'; c.shadowBlur = 8; circ(c, hx, top + 4, 3); c.fillStyle = '#ff3a5a'; c.fill(); c.restore(); break;
      case 'crown': {
        const y = top - 2;
        c.beginPath(); c.moveTo(hx - 17, y + 6); c.lineTo(hx - 19, y - 12); c.lineTo(hx - 9, y - 3); c.lineTo(hx, y - 18); c.lineTo(hx + 9, y - 3); c.lineTo(hx + 19, y - 12); c.lineTo(hx + 17, y + 6); c.closePath();
        F(c, lin(c, 0, y - 18, 0, y + 6, '#fff1a6', '#c98a0c'), '#6e4a00', 2);
        circ(c, hx, y - 1, 3.2); c.fillStyle = '#e8364a'; c.fill();
        c.fillStyle = '#4fc3ff'; circ(c, hx - 11, y + 2, 2.2); c.fill(); circ(c, hx + 11, y + 2, 2.2); c.fill(); break;
      }
    }
  }

  // 18종 몸통. 반환: 얼굴 위치(fx,fy,fs), 머리 꼭대기(top, hx), 손(ax, ay), face:false면 자체 얼굴
  const ARCH_DRAW = [
    (c, h, L) => { // 젤리
      c.beginPath(); c.moveTo(14, 84); c.bezierCurveTo(8, 40, 30, 20, 50, 20); c.bezierCurveTo(70, 20, 92, 40, 86, 84);
      c.quadraticCurveTo(68, 92, 50, 86); c.quadraticCurveTo(32, 92, 14, 84); c.closePath();
      c.globalAlpha = 0.94; F(c, bodyGrad(c, 50, 56, 40, h, 75, L)); c.globalAlpha = 1; c.strokeStyle = hsl(h, 45, 18); c.lineWidth = 3.2; c.stroke();
      c.fillStyle = 'rgba(255,255,255,.35)'; for (const [x, y, r] of [[66, 72, 4], [28, 70, 2.6], [72, 58, 2], [36, 80, 1.8]]) { circ(c, x, y, r); c.fill(); }
      gloss(c, 32, 36, 8, 4.5); return { fy: 58, top: 22 };
    },
    (c, h, L) => { // 버섯돌이
      c.beginPath(); c.roundRect(31, 46, 38, 42, 15); F(c, lin(c, 0, 46, 0, 88, '#fbf1de', '#d6bf9a'), '#4a3a28');
      c.beginPath(); c.moveTo(8, 52); c.bezierCurveTo(8, 14, 30, 6, 50, 6); c.bezierCurveTo(70, 6, 92, 14, 92, 52); c.quadraticCurveTo(50, 62, 8, 52); c.closePath();
      F(c, bodyGrad(c, 50, 30, 42, h, 75, L - 4), hsl(h, 50, 18), 3);
      c.fillStyle = 'rgba(255,255,255,.92)'; for (const [x, y, r] of [[30, 30, 6], [55, 18, 5], [72, 34, 6.5], [44, 42, 3.5], [84, 46, 3]]) { ell(c, x, y, r, r * 0.85); c.fill(); }
      return { fy: 66, fs: 0.82, top: 8, hat: false, ax: 76, ay: 72 };
    },
    (c, h, L) => { // 도토리
      ell(c, 50, 64, 26, 27); F(c, bodyGrad(c, 50, 64, 27, h, 60, L - 6), hsl(h, 45, 16));
      c.beginPath(); c.moveTo(20, 50); c.quadraticCurveTo(20, 22, 50, 22); c.quadraticCurveTo(80, 22, 80, 50); for (let k = 0; k <= 6; k++) c.quadraticCurveTo(80 - k * 10 - 5, 56, 80 - (k + 1) * 10, 50);
      c.closePath(); F(c, lin(c, 0, 22, 0, 54, hsl(h - 8, 35, L - 18), hsl(h - 8, 40, L - 34)), hsl(h, 45, 14));
      c.save(); c.clip(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1.2; for (let k = -40; k < 60; k += 7) { c.beginPath(); c.moveTo(20 + k, 22); c.lineTo(50 + k, 56); c.moveTo(80 - k, 22); c.lineTo(50 - k, 56); c.stroke(); } c.restore();
      c.beginPath(); c.roundRect(47, 12, 6, 12, 3); F(c, '#5c3a1c'); gloss(c, 36, 62, 4, 6, 0.3, 0.45);
      return { fy: 66, top: 24 };
    },
    (c, h, L) => { // 도깨비
      for (const k of [-1, 1]) { c.beginPath(); c.moveTo(50 + k * 22, 44); c.lineTo(50 + k * 44, 36); c.lineTo(50 + k * 26, 58); c.closePath(); F(c, hsl(h, 60, L - 6), hsl(h, 45, 16)); }
      circ(c, 50, 58, 28); F(c, bodyGrad(c, 50, 58, 28, h, 65, L), hsl(h, 45, 16));
      c.beginPath(); c.moveTo(43, 34); c.quadraticCurveTo(48, 14, 56, 8); c.quadraticCurveTo(56, 22, 57, 33); c.closePath(); F(c, lin(c, 0, 8, 0, 34, '#fff8dc', '#d8c08a'), '#4a3a20', 2);
      c.beginPath(); c.moveTo(28, 76); c.lineTo(72, 76); c.lineTo(68, 88); c.lineTo(32, 88); c.closePath(); F(c, '#ffcf3a', '#5a4100', 2);
      c.fillStyle = '#2a2418'; for (let k = 0; k < 5; k++) c.fillRect(33 + k * 8, 77, 3, 10);
      gloss(c, 36, 44, 6, 3.5, -0.5, 0.45); return { fy: 56, top: 32 };
    },
    (c, h, L) => { // 딱정버그
      const ink = hsl(h, 45, 16); c.strokeStyle = ink; c.lineWidth = 3.2;
      for (const k of [-1, 1]) for (const [y, dx] of [[58, 0], [68, 3], [78, 1]]) { c.beginPath(); c.moveTo(50 + k * 24, y); c.lineTo(50 + k * (36 + dx), y - 6); c.lineTo(50 + k * (42 + dx), y + 8); c.stroke(); }
      ell(c, 50, 66, 31, 24); F(c, bodyGrad(c, 50, 66, 31, h, 75, L - 4), ink);
      c.beginPath(); c.moveTo(50, 46); c.lineTo(50, 89); c.stroke();
      gloss(c, 36, 56, 7, 3.5, -0.6, 0.6); gloss(c, 62, 56, 5, 2.6, -0.6, 0.45);
      c.beginPath(); c.moveTo(42, 28); c.quadraticCurveTo(34, 12, 24, 12); c.moveTo(58, 28); c.quadraticCurveTo(66, 12, 76, 12); c.lineWidth = 2.4; c.stroke();
      c.fillStyle = hsl(h, 80, 70); circ(c, 24, 12, 4); c.fill(); circ(c, 76, 12, 4); c.fill();
      ell(c, 50, 38, 20, 16); F(c, bodyGrad(c, 50, 38, 20, h, 40, L - 30), ink);
      return { fy: 38, fs: 0.8, top: 23, ax: 82, ay: 58 };
    },
    (c, h, L) => { // 꿈틀이
      const ink = hsl(h, 45, 16);
      for (const [x, y, r] of [[16, 76, 9], [28, 72, 12], [43, 67, 15]]) {
        c.fillStyle = '#3a2a1a'; circ(c, x, y + r - 1, 2.5); c.fill();
        circ(c, x, y, r); F(c, bodyGrad(c, x, y, r, h, 70, L), ink, 2.6);
        c.fillStyle = hsl((h + 40) % 360, 80, 70, 0.8); circ(c, x, y - r * 0.4, r * 0.22); c.fill();
      }
      c.strokeStyle = ink; c.lineWidth = 2.4; c.beginPath(); c.moveTo(58, 38); c.quadraticCurveTo(52, 22, 46, 20); c.moveTo(72, 38); c.quadraticCurveTo(80, 22, 86, 22); c.stroke();
      c.fillStyle = hsl((h + 40) % 360, 80, 65); circ(c, 46, 20, 3.5); c.fill(); circ(c, 86, 22, 3.5); c.fill();
      circ(c, 64, 56, 22); F(c, bodyGrad(c, 64, 56, 22, h, 70, L + 4), ink);
      gloss(c, 54, 44, 5, 3, -0.5, 0.55); return { fx: 64, fy: 56, fs: 0.85, top: 34, hx: 64, ax: 86, ay: 72 };
    },
    (c, h, L) => { // 노이즈 유령
      c.beginPath(); c.moveTo(18, 84); c.lineTo(18, 46); c.arc(50, 46, 32, Math.PI, 0); c.lineTo(82, 84);
      for (let k = 0; k < 4; k++) c.quadraticCurveTo(82 - k * 16 - 8, 72 + (k % 2) * 4, 82 - (k + 1) * 16, 84);
      c.closePath(); c.globalAlpha = 0.9; F(c, bodyGrad(c, 50, 50, 38, h, 70, L + 8)); c.globalAlpha = 1; c.strokeStyle = hsl(h, 45, 18); c.lineWidth = 3; c.stroke();
      c.globalCompositeOperation = 'lighter';
      for (const [x, y, w, col] of [[8, 40, 16, '#ff2bd6'], [74, 60, 20, '#2bf0ff'], [4, 68, 12, '#2bf0ff'], [80, 30, 10, '#ff2bd6']]) { c.fillStyle = col; c.globalAlpha = 0.45; c.fillRect(x, y, w, 4); }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      c.fillStyle = 'rgba(255,255,255,.12)'; for (let y = 22; y < 84; y += 5) c.fillRect(20, y, 60, 1.5);
      gloss(c, 34, 30, 7, 4, -0.6, 0.55); return { fy: 48, top: 16 };
    },
    (c, h, L, t) => { // 태엽 로봇
      const ink = '#1f2430';
      c.fillStyle = '#4a5162'; c.fillRect(34, 80, 9, 9); c.fillRect(57, 80, 9, 9);
      c.save(); c.translate(18, 56); c.fillStyle = '#e0b030'; c.strokeStyle = ink; c.lineWidth = 1.6;
      c.beginPath(); c.roundRect(-8, -2, 10, 4, 2); c.fill(); c.stroke(); for (const k of [-1, 1]) { ell(c, -10, k * 6, 4, 6); c.fill(); c.stroke(); } c.restore();
      c.beginPath(); c.roundRect(24, 30, 52, 52, 12); F(c, lin(c, 24, 30, 76, 82, hsl(h, 30, L + 18), hsl(h, 30, L - 22)), ink);
      c.fillStyle = 'rgba(0,0,0,.35)'; for (const [x, y] of [[29, 35], [71, 35], [29, 77], [71, 77]]) { circ(c, x, y, 1.8); c.fill(); }
      c.beginPath(); c.roundRect(31, 38, 38, 24, 6); F(c, '#10202c', ink, 2);
      c.save(); c.shadowColor = t === 2 ? '#ff2a55' : '#38f0ff'; c.shadowBlur = 8; c.fillStyle = t === 2 ? '#ff3a5a' : '#6ff7ff';
      if (t === 2) { c.beginPath(); c.moveTo(36, 44); c.lineTo(46, 48); c.lineTo(36, 51); c.fill(); c.beginPath(); c.moveTo(64, 44); c.lineTo(54, 48); c.lineTo(64, 51); c.fill(); }
      else { c.fillRect(37, 44, 8, 8); c.fillRect(55, 44, 8, 8); }
      c.fillRect(44, 56, 12, 2.5); c.restore();
      c.beginPath(); c.roundRect(34, 66, 32, 10, 3); F(c, hsl(h, 40, L - 8), ink, 1.5);
      c.strokeStyle = ink; c.lineWidth = 2.5; c.beginPath(); c.moveTo(50, 30); c.lineTo(50, 18); c.stroke(); circ(c, 50, 15, 5); F(c, t === 2 ? '#ff3a5a' : '#ffd23f', ink, 1.6);
      return { face: false, top: 30, ax: 82, ay: 66 };
    },
    (c, h, L) => { // 렉박쥐
      const ink = hsl(h, 45, 16);
      for (const k of [-1, 1]) {
        c.beginPath(); c.moveTo(50 + k * 14, 46); c.quadraticCurveTo(50 + k * 34, 24, 50 + k * 48, 28); c.quadraticCurveTo(50 + k * 44, 44, 50 + k * 46, 60);
        c.quadraticCurveTo(50 + k * 38, 54, 50 + k * 34, 64); c.quadraticCurveTo(50 + k * 26, 58, 50 + k * 18, 68); c.closePath();
        F(c, lin(c, 50, 40, 50 + k * 48, 40, hsl(h, 45, L - 28), hsl(h, 55, L - 8)), ink, 2.6);
        c.strokeStyle = hsl(h, 40, 22, 0.7); c.lineWidth = 1.6; c.beginPath(); c.moveTo(50 + k * 16, 48); c.lineTo(50 + k * 46, 30); c.moveTo(50 + k * 16, 50); c.lineTo(50 + k * 44, 58); c.stroke();
        c.beginPath(); c.moveTo(50 + k * 8, 36); c.lineTo(50 + k * 18, 16); c.lineTo(50 + k * 22, 40); c.closePath(); F(c, hsl(h, 55, L - 12), ink, 2.4);
        c.beginPath(); c.moveTo(50 + k * 12, 34); c.lineTo(50 + k * 17, 23); c.lineTo(50 + k * 19, 36); c.fillStyle = '#f5a3b8'; c.fill();
      }
      circ(c, 50, 56, 25); F(c, bodyGrad(c, 50, 56, 25, h, 55, L - 6), ink);
      gloss(c, 40, 42, 5, 3, -0.6, 0.5); return { fy: 54, top: 33 };
    },
    (c, h, L) => { // 가시도치
      const ink = hsl(h, 45, 14);
      c.fillStyle = hsl(h, 35, L - 30); c.strokeStyle = ink; c.lineWidth = 1.6;
      for (let k = 0; k <= 12; k++) { const a = Math.PI + k / 12 * Math.PI, a1 = a - 0.16, a2 = a + 0.16; c.beginPath(); c.moveTo(50 + Math.cos(a1) * 28, 62 + Math.sin(a1) * 24); c.lineTo(50 + Math.cos(a) * 46, 62 + Math.sin(a) * 42); c.lineTo(50 + Math.cos(a2) * 28, 62 + Math.sin(a2) * 24); c.fill(); c.stroke(); }
      ell(c, 50, 64, 31, 25); F(c, bodyGrad(c, 50, 64, 31, h, 45, L - 10), ink);
      ell(c, 52, 68, 20, 16); c.fillStyle = '#f6dfc4'; c.fill();
      circ(c, 52, 73, 3.4); c.fillStyle = '#2a1a14'; c.fill();
      return { fx: 52, fy: 62, fs: 0.8, top: 24, ax: 84, ay: 72 };
    },
    (c, h, L) => { // 두더지 광부 (헬멧 기본)
      const ink = hsl(h, 40, 14);
      circ(c, 50, 60, 28); F(c, bodyGrad(c, 50, 60, 28, h, 30, L - 18), ink);
      ell(c, 50, 68, 9, 6); F(c, '#f59ab0', ink, 1.6); circ(c, 50, 66, 2); c.fillStyle = '#fff'; c.fill();
      for (const k of [-1, 1]) { ell(c, 50 + k * 22, 82, 9, 6); F(c, '#f59ab0', ink, 1.6); c.strokeStyle = ink; c.lineWidth = 1.2; c.beginPath(); for (let f = -1; f <= 1; f++) { c.moveTo(50 + k * 22 + f * 4, 82); c.lineTo(50 + k * 22 + f * 5, 88); } c.stroke(); }
      c.beginPath(); c.moveTo(27, 44); c.quadraticCurveTo(28, 24, 50, 24); c.quadraticCurveTo(72, 24, 73, 44); c.closePath(); F(c, lin(c, 0, 24, 0, 44, '#ffe066', '#d49a10'), '#4a3500', 2);
      c.beginPath(); c.roundRect(24, 42, 52, 5, 2); F(c, '#c08a10', '#4a3500', 1.4);
      c.save(); c.shadowColor = '#fff6b0'; c.shadowBlur = 12; circ(c, 50, 32, 6); F(c, '#fffbe0', '#4a3500', 1.5); c.restore();
      return { fy: 56, fs: 0.75, top: 28, hat: false, ax: 82, ay: 68, weap: 'pick' };
    },
    (c, h, L) => { // 선인장
      const ink = hsl(h, 45, 14), g = lin(c, 30, 0, 70, 0, hsl(h, 55, L + 6), hsl(h, 55, L - 20));
      c.beginPath(); c.roundRect(14, 46, 12, 24, 6); F(c, g, ink, 2.4); c.beginPath(); c.roundRect(18, 62, 18, 10, 5); F(c, g);
      c.beginPath(); c.roundRect(74, 38, 12, 26, 6); F(c, g, ink, 2.4); c.beginPath(); c.roundRect(64, 56, 18, 10, 5); F(c, g);
      c.beginPath(); c.roundRect(32, 22, 36, 68, 18); F(c, g, ink);
      c.strokeStyle = hsl(h, 50, L - 28, 0.5); c.lineWidth = 1.5; c.beginPath(); c.moveTo(42, 28); c.lineTo(42, 86); c.moveTo(58, 28); c.lineTo(58, 86); c.stroke();
      c.strokeStyle = '#fff6d6'; c.lineWidth = 1.2; for (const [x, y] of [[36, 40], [64, 34], [37, 72], [63, 76], [20, 52], [80, 44]]) { c.beginPath(); c.moveTo(x - 2, y - 2); c.lineTo(x + 2, y + 2); c.moveTo(x + 2, y - 2); c.lineTo(x - 2, y + 2); c.stroke(); }
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; c.fillStyle = '#ff7ab0'; circ(c, 50 + Math.cos(a) * 4, 20 + Math.sin(a) * 4, 3.2); c.fill(); }
      c.fillStyle = '#ffd23f'; circ(c, 50, 20, 2.4); c.fill();
      return { fy: 50, fs: 0.82, top: 24, ax: 80, ay: 40 };
    },
    (c, h, L) => { // 블록
      const ink = hsl(h, 40, 15), P = (pts, fill) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); F(c, fill, ink, 2.8); };
      P([[22, 38], [36, 24], [84, 24], [70, 38]], hsl(h, 50, L + 14));
      P([[70, 38], [84, 24], [84, 72], [70, 86]], hsl(h, 45, L - 22));
      P([[22, 38], [70, 38], [70, 86], [22, 86]], lin(c, 22, 38, 70, 86, hsl(h, 55, L + 2), hsl(h, 50, L - 12)));
      c.fillStyle = 'rgba(80,170,70,.85)'; c.beginPath(); c.ellipse(46, 30, 12, 3.5, 0, 0, 7); c.ellipse(62, 27, 7, 2.5, 0, 0, 7); c.fill();
      c.strokeStyle = hsl(h, 40, 22, 0.8); c.lineWidth = 1.6; c.beginPath(); c.moveTo(26, 44); c.lineTo(32, 50); c.lineTo(29, 58); c.moveTo(66, 76); c.lineTo(59, 81); c.moveTo(76, 40); c.lineTo(80, 52); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(25, 41, 12, 3);
      return { fx: 46, fy: 58, top: 26, hx: 50, ax: 84, ay: 66 };
    },
    (c, h, L) => { // 돌거북
      const ink = hsl(h, 35, 14);
      for (const x of [26, 74]) { ell(c, x, 84, 8, 6); F(c, hsl(h + 40, 35, L - 10), ink, 2); }
      ell(c, 50, 70, 38, 20); F(c, bodyGrad(c, 50, 64, 38, h, 30, L - 6), ink);
      c.strokeStyle = hsl(h, 30, L - 30, 0.7); c.lineWidth = 1.8;
      for (const [x, y] of [[34, 68], [50, 62], [66, 68], [42, 78], [58, 78]]) { c.beginPath(); for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI * 2; c.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 5.5); } c.stroke(); }
      c.beginPath(); c.ellipse(50, 80, 38, 6, 0, 0, Math.PI); c.strokeStyle = hsl(h, 40, L - 34); c.lineWidth = 3; c.stroke();
      circ(c, 50, 42, 19); F(c, bodyGrad(c, 50, 42, 19, (h + 40) % 360, 40, L), ink);
      return { fy: 42, fs: 0.8, top: 25, ax: 84, ay: 64 };
    },
    (c, h, L, t) => { // 눈사람
      const ink = '#3a4660';
      circ(c, 50, 70, 24); F(c, bodyGrad(c, 50, 70, 24, 205, 30, t === 2 ? 80 : 90), ink, 2.6);
      c.strokeStyle = '#6b4325'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(28, 62); c.lineTo(12, 50); c.moveTo(18, 55); c.lineTo(12, 58); c.stroke();
      c.fillStyle = '#2a2a33'; for (const y of [62, 72, 82]) { circ(c, 50, y, 2.2); c.fill(); }
      circ(c, 50, 40, 19); F(c, bodyGrad(c, 50, 40, 19, 205, 30, t === 2 ? 82 : 92), ink, 2.6);
      c.beginPath(); c.roundRect(32, 52, 36, 7, 3); F(c, hsl(h, 75, 55), ink, 1.5); c.beginPath(); c.roundRect(58, 54, 7, 16, 3); F(c, hsl(h, 75, 50), ink, 1.4);
      c.fillStyle = t === 2 ? '#4fc3ff' : '#1a1a22'; if (t === 2) { c.save(); c.shadowColor = '#4fc3ff'; c.shadowBlur = 8; }
      circ(c, 43, 37, 3); c.fill(); circ(c, 57, 37, 3); c.fill(); if (t === 2) c.restore();
      if (t >= 1) { c.strokeStyle = '#1a1a22'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(38, 31); c.lineTo(46, 33); c.moveTo(62, 31); c.lineTo(54, 33); c.stroke(); }
      c.beginPath(); c.moveTo(49, 41); c.lineTo(64, 44); c.lineTo(49, 45); c.closePath(); F(c, '#ff8a2a', '#8a3a00', 1.2);
      c.fillStyle = '#1a1a22'; for (let k = 0; k < 5; k++) { circ(c, 43 + k * 3.5, 49 + Math.sin(k / 4 * Math.PI) * 2, 1.2); c.fill(); }
      return { face: false, top: 23, ax: 80, ay: 62 };
    },
    (c, h, L) => { // 불꽃 정령
      const g = c.createLinearGradient(0, 90, 0, 8); g.addColorStop(0, hsl(h - 10, 95, 45)); g.addColorStop(0.6, hsl(h + 15, 100, 58)); g.addColorStop(1, hsl(h + 40, 100, 75));
      c.save(); c.shadowColor = hsl(h + 10, 100, 55); c.shadowBlur = 18;
      c.beginPath(); c.moveTo(50, 6); c.quadraticCurveTo(58, 26, 70, 22); c.quadraticCurveTo(68, 36, 80, 40); c.quadraticCurveTo(90, 66, 72, 84);
      c.quadraticCurveTo(50, 96, 28, 84); c.quadraticCurveTo(10, 66, 20, 40); c.quadraticCurveTo(32, 36, 30, 20); c.quadraticCurveTo(42, 26, 50, 6); c.closePath();
      F(c, g, hsl(h - 10, 80, 25), 2.6); c.restore();
      ell(c, 50, 66, 20, 18); c.fillStyle = hsl(h + 45, 100, 82, 0.7); c.fill();
      return { fy: 58, top: 22, hat: false };
    },
    (c, h, L, t, m) => { // 그림자 (보스는 블루스크린 드래곤과 같은 그림자 계열 아님 → 17번)
      c.save(); c.shadowColor = hsl(h, 80, 55); c.shadowBlur = 14; c.beginPath();
      for (let k = 0; k <= 18; k++) { const a = -Math.PI / 2 + k / 18 * Math.PI * 2, r = k % 2 ? 26 : 37 + (k % 4 === 0 ? 4 : 0); c.lineTo(50 + Math.cos(a) * r, 56 + Math.sin(a) * r * 0.86); }
      const g = c.createRadialGradient(46, 46, 4, 50, 56, 40); g.addColorStop(0, hsl(h, 45, L - 18)); g.addColorStop(1, hsl(h, 55, 10)); F(c, g); c.restore();
      c.strokeStyle = hsl(h, 70, 60, 0.8); c.lineWidth = 2; c.stroke();
      c.save(); c.shadowColor = t === 2 ? '#ff2a55' : '#ffe14d'; c.shadowBlur = 10; c.fillStyle = t === 2 ? '#ff3a5a' : '#ffe14d';
      for (const k of [-1, 1]) { c.beginPath(); c.moveTo(50 + k * 4, 52); c.quadraticCurveTo(50 + k * 12, 44, 50 + k * 18, 50); c.quadraticCurveTo(50 + k * 12, 55, 50 + k * 4, 52); c.fill(); }
      c.restore();
      return { face: false, top: 22, ax: 84, ay: 64 };
    },
    (c, h, L, t, m) => { // 꼬마 용 (보스 = 블루스크린 드래곤)
      const ink = hsl(h, 45, 14), big = m.boss;
      for (const k of [-1, 1]) {
        c.beginPath(); c.moveTo(50 + k * 14, 50); c.lineTo(50 + k * (big ? 48 : 36), big ? 10 : 26); c.lineTo(50 + k * (big ? 42 : 32), big ? 32 : 40); c.lineTo(50 + k * (big ? 50 : 40), big ? 40 : 46); c.lineTo(50 + k * 22, 62); c.closePath();
        F(c, lin(c, 50, 30, 50 + k * 40, 30, hsl(h, 50, L - 24), hsl(h, 60, L - 4)), big ? '#6fd0ff' : ink, 2.4);
      }
      c.beginPath(); c.moveTo(70, 76); c.quadraticCurveTo(92, 80, 90, 62); c.lineTo(96, 58); c.lineTo(86, 56); c.quadraticCurveTo(86, 72, 68, 70); F(c, hsl(h, 60, L - 6), ink, 2.2);
      ell(c, 50, 68, 25, 21); F(c, bodyGrad(c, 50, 68, 25, h, 65, L), ink);
      ell(c, 50, 72, 14, 13); c.fillStyle = hsl((h + 40) % 360, 70, 78); c.fill();
      c.strokeStyle = hsl((h + 40) % 360, 50, 55); c.lineWidth = 1.4; for (const y of [66, 72, 78]) { c.beginPath(); c.moveTo(41, y); c.lineTo(59, y); c.stroke(); }
      for (const k of [-1, 1]) { c.beginPath(); c.moveTo(50 + k * 10, 26); c.quadraticCurveTo(50 + k * 22, 18, 50 + k * 24, 6); c.quadraticCurveTo(50 + k * 16, 20, 50 + k * 5, 26); F(c, '#f3e8cc', '#5a4528', 1.6); }
      circ(c, 50, 40, 19); F(c, bodyGrad(c, 50, 40, 19, h, 65, L + 4), ink);
      ell(c, 50, 48, 11, 6.5); F(c, hsl((h + 40) % 360, 70, 80), ink, 1.6);
      c.fillStyle = ink; circ(c, 46, 47, 1.4); c.fill(); circ(c, 54, 47, 1.4); c.fill();
      if (big) { c.fillStyle = '#cfe9ff'; c.font = 'bold 10px monospace'; c.fillText(':(', 43, 76); }
      return { fy: 36, fs: 0.78, top: 23, ax: 80, ay: 66 };
    },
  ];
  const WEAP = ['sword', 'staff', 'club', 'club', 'spear', 'spear', 'staff', 'axe', 'sword', 'spear', 'pick', 'spear', 'axe', 'sword', 'spear', 'staff', 'sword', 'axe'];
  const HAT1 = ['helmet', null, 'helmet', 'horned', 'helmet', 'bandana', 'wizard', 'helmet', 'bandana', 'horned', null, 'bandana', 'helmet', 'helmet', 'helmet', null, 'bandana', 'horned'];

  const EYES = {};
  const eyes = id => { mon(id); return EYES[id]; };
  function drawMon(c, id) {
    const m = TD.MONS[id], t = m.t, h = m.hue, L = m.boss ? 54 : [62, 56, 40][t];
    c.scale(1.28, 1.28); c.lineJoin = c.lineCap = 'round';
    if (m.boss || t === 2) { // 오라
      const g = c.createRadialGradient(50, 58, 10, 50, 58, 50);
      g.addColorStop(0, m.boss ? hsl(h, 90, 60, 0.5) : 'rgba(170,30,90,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
    }
    if (m.boss) { // 망토
      c.beginPath(); c.moveTo(30, 44); c.quadraticCurveTo(14, 80, 20, 92); c.lineTo(80, 92); c.quadraticCurveTo(86, 80, 70, 44); c.closePath();
      F(c, lin(c, 0, 44, 0, 92, '#c8243a', '#6a0f1e'), '#3a0810', 2);
      c.strokeStyle = '#ffd34d'; c.lineWidth = 2; c.beginPath(); c.moveTo(20, 91); c.lineTo(80, 91); c.stroke();
    }
    ell(c, 50, 91, 30, 6); c.fillStyle = 'rgba(0,0,0,.28)'; c.fill();
    const o = Object.assign({ fx: 50, fy: 56, fs: 1, top: 22, hx: null, ax: 84, ay: 66, face: true, hat: true }, ARCH_DRAW[m.a](c, h, L, t, m));
    if (o.hx == null) o.hx = o.fx;
    if (o.face) { face(c, t, o.fx, o.fy, o.fs); EYES[id] = [(o.fx - 10 * o.fs) / 100, (o.fx + 10 * o.fs) / 100, o.fy / 100]; }
    if (t === 2 && !m.boss) { // 정예: 어깨 가시
      c.fillStyle = '#2a2d3c'; c.strokeStyle = '#11121a'; c.lineWidth = 1.2;
      for (const [x, y] of [[o.ax - 8, o.ay - 10], [o.ax - 2, o.ay - 14]]) { c.beginPath(); c.moveTo(x - 4, y + 4); c.lineTo(x, y - 7); c.lineTo(x + 4, y + 4); c.fill(); c.stroke(); }
    }
    if (t >= 1) weapon(c, o.weap || WEAP[m.a], o.ax, o.ay, m.boss ? 1 : t, h);
    if (m.boss) hat(c, 'crown', o.hx, o.top, h);
    else if (o.hat && t === 1 && HAT1[m.a]) hat(c, HAT1[m.a], o.hx, o.top, h);
    else if (o.hat && t === 2) hat(c, 'dark', o.hx, o.top, h);
  }

  function gift() { // 🎁 크리스마스 선물상자 몬스터
    if (cache.gift) return cache.gift;
    const cv = mk(128, 128), c = cv.getContext('2d'); c.lineJoin = 'round';
    c.beginPath(); c.roundRect(24, 50, 80, 64, 8); F(c, lin(c, 0, 50, 0, 114, '#ff5a5a', '#b81d2e'), '#5a0a14', 3);
    c.beginPath(); c.roundRect(18, 38, 92, 20, 6); F(c, lin(c, 0, 38, 0, 58, '#ff7070', '#c92a3a'), '#5a0a14', 3);
    c.fillStyle = '#3fbf5a'; c.fillRect(56, 38, 16, 76); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(56, 58, 16, 3);
    for (const k of [-1, 1]) { c.beginPath(); c.ellipse(64 + k * 16, 30, 16, 10, k * 0.5, 0, 7); F(c, '#4fd46a', '#1f6a2c', 2.5); }
    circ(c, 64, 34, 7); F(c, '#3fbf5a', '#1f6a2c', 2);
    c.fillStyle = '#1a1424'; ell(c, 46, 82, 4, 5); c.fill(); ell(c, 82, 82, 4, 5); c.fill();
    c.strokeStyle = '#1a1424'; c.lineWidth = 2.5; c.beginPath(); c.arc(64, 90, 6, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke();
    return (cache.gift = cv);
  }
  function mon(id) {
    const k = 'm' + id;
    if (!cache[k]) {
      const cv = mk(128, 128), c = cv.getContext('2d');
      if (TD.MONS[id].shadow) { c.filter = 'brightness(.5) saturate(1.8)'; c.drawImage(unit(0, 6), 0, 4, 128, 128); } else drawMon(c, id);
      cache[k] = cv;
    }
    return cache[k];
  }

  // ---------- 맵: 숲속 정원 ----------
  function rnd(seed) { let a = seed; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }
  function tree(c, x, y, r, R) {
    ell(c, x + r * 0.25, y + r * 0.75, r * 0.95, r * 0.4); c.fillStyle = 'rgba(0,0,0,.3)'; c.fill();
    if (R() < 0.3) { // 침엽수
      c.fillStyle = '#5a3b22'; c.fillRect(x - 3, y + r * 0.2, 6, r * 0.6);
      for (let k = 0; k < 3; k++) {
        const w = r * (1 - k * 0.22), yy = y + r * 0.35 - k * r * 0.45;
        c.beginPath(); c.moveTo(x - w, yy); c.lineTo(x, yy - r * 0.9); c.lineTo(x + w, yy); c.closePath();
        const g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, '#2f7a3c'); g.addColorStop(1, '#174a24'); c.fillStyle = g; c.fill();
      }
      return;
    }
    const cols = [['#1d4d27', 1, 0, 0.1], ['#2c6e34', 0.82, -0.15, -0.12], ['#3f8f42', 0.6, -0.28, -0.3], ['#63b155', 0.32, -0.38, -0.45]];
    for (const [col, s, dx, dy] of cols) {
      c.fillStyle = col;
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; c.beginPath(); c.arc(x + dx * r + Math.cos(a) * r * s * 0.45, y + dy * r + Math.sin(a) * r * s * 0.4, r * s * 0.62, 0, 7); c.fill(); }
    }
    if (R() < 0.25) { c.fillStyle = '#e8484a'; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(x + (R() - 0.5) * r, y + (R() - 0.6) * r * 0.8, 2.6, 0, 7); c.fill(); } }
  }
  function rock(c, x, y, r) {
    ell(c, x + 2, y + r * 0.5, r * 1.1, r * 0.4); c.fillStyle = 'rgba(0,0,0,.25)'; c.fill();
    ell(c, x, y, r, r * 0.72); const g = c.createLinearGradient(x, y - r, x, y + r); g.addColorStop(0, '#c9ccd3'); g.addColorStop(1, '#6c707c'); c.fillStyle = g; c.fill();
    c.strokeStyle = '#4a4e58'; c.lineWidth = 1.5; c.stroke();
    ell(c, x - r * 0.3, y - r * 0.3, r * 0.35, r * 0.18, -0.3); c.fillStyle = 'rgba(255,255,255,.45)'; c.fill();
  }
  function mushroom(c, x, y, s) {
    c.fillStyle = '#f3e6cf'; c.fillRect(x - 2.5 * s, y - 2 * s, 5 * s, 7 * s);
    c.beginPath(); c.arc(x, y - 2 * s, 7 * s, Math.PI, 0); c.closePath(); c.fillStyle = '#e0453f'; c.fill(); c.strokeStyle = '#7a1f1c'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 3 * s, y - 5 * s, 1.4 * s, 0, 7); c.arc(x + 2.5 * s, y - 6 * s, 1.1 * s, 0, 7); c.arc(x + 4 * s, y - 3 * s, 0.9 * s, 0, 7); c.fill();
  }
  function flower(c, x, y, col, s) {
    c.fillStyle = col;
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; c.beginPath(); c.arc(x + Math.cos(a) * 2.6 * s, y + Math.sin(a) * 2.6 * s, 2 * s, 0, 7); c.fill(); }
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(x, y, 1.5 * s, 0, 7); c.fill();
  }
  const lamps = [];
  function lantern(c, x, y) {
    lamps.push([x, y - 14]);
    c.fillStyle = '#4a2f1c'; c.fillRect(x - 3, y - 10, 6, 34);
    const g = c.createRadialGradient(x, y - 14, 2, x, y - 14, 34); g.addColorStop(0, 'rgba(255,220,130,.75)'); g.addColorStop(1, 'rgba(255,200,100,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y - 14, 34, 0, 7); c.fill();
    c.fillStyle = '#ffe9a8'; c.beginPath(); c.roundRect(x - 7, y - 24, 14, 16, 4); c.fill(); c.strokeStyle = '#4a2f1c'; c.lineWidth = 2.5; c.stroke();
    c.beginPath(); c.moveTo(x - 9, y - 24); c.lineTo(x, y - 31); c.lineTo(x + 9, y - 24); c.closePath(); c.fillStyle = '#6a3d22'; c.fill();
  }
  // 길 중심선을 따라 일정 간격으로 (점, 진행방향 단위벡터)
  function alongPath(step, f) {
    for (let d = 0; d <= TD.L; d += step) {
      const [x, y] = TD.posAt(d), [x2, y2] = TD.posAt(Math.min(TD.L, d + 2)), l = Math.hypot(x2 - x, y2 - y) || 1;
      f(x, y, (x2 - x) / l, (y2 - y) / l, d);
    }
  }

  // ---------- 맵: 우주 정거장 ----------
  function spaceMap() {
    const cv = mk(M.W, M.H), c = cv.getContext('2d'), { CW, CH, W, H } = M, R = rnd(31337);
    const FX = CW, FY = CH, FW = CW * 15, FH = CH * 11, PW = CW * 0.84;
    c.lineJoin = c.lineCap = 'round';
    const glowAt = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    // 1) 우주: 짙은 남색 + 성운 + 별
    { const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0b0f2e'); g.addColorStop(1, '#1a0b36'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    for (const [x, y, r, col] of [[W * 0.12, H * 0.18, 420, 'rgba(130,70,220,.30)'], [W * 0.9, H * 0.8, 460, 'rgba(40,130,230,.28)'], [W * 0.62, H * 0.05, 320, 'rgba(230,80,170,.22)']]) glowAt(x, y, r, col);
    for (let i = 0; i < 1100; i++) { const z = R() < 0.06 ? 2.6 : 1.4; c.fillStyle = `rgba(255,255,${200 + R() * 55},${0.35 + R() * 0.65})`; c.fillRect(R() * W, R() * H, z, z); }
    for (let i = 0; i < 14; i++) sparkle(c, R() * W, R() * H, 4 + R() * 4, 'rgba(255,255,240,.85)');
    // 행성 (왼쪽 아래 고리 행성, 오른쪽 위 작은 달)
    { const x = 30, y = H - 30, r = 120, g = c.createRadialGradient(x + 30, y - 40, 10, x, y, r); g.addColorStop(0, '#ffb27a'); g.addColorStop(1, '#9a3d5c');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,220,170,.55)'; c.lineWidth = 8; ell(c, x, y, r * 1.6, r * 0.35, -0.35); c.stroke(); }
    { const x = W - 46, y = 40, r = 30, g = c.createRadialGradient(x - 8, y - 8, 2, x, y, r); g.addColorStop(0, '#e8f0ff'); g.addColorStop(1, '#7f8fb8'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.fillStyle = 'rgba(80,90,130,.4)'; for (const [dx, dy, q] of [[-8, 4, 6], [9, -6, 4], [6, 10, 3]]) { c.beginPath(); c.arc(x + dx, y + dy, q, 0, 7); c.fill(); } }
    // 2) 정거장 바닥: 금속 판 + 판 이음매 + 테두리 불빛
    c.save(); c.shadowColor = 'rgba(90,200,255,.5)'; c.shadowBlur = 30; rr(c, FX - 10, FY - 10, FW + 20, FH + 20, 34); c.fillStyle = '#596682'; c.fill(); c.restore();
    rr(c, FX - 10, FY - 10, FW + 20, FH + 20, 34); c.strokeStyle = '#a8b8d8'; c.lineWidth = 3; c.stroke();
    c.save(); rr(c, FX, FY, FW, FH, 26); c.clip();
    { const g = c.createLinearGradient(0, FY, 0, FY + FH); g.addColorStop(0, '#3c4866'); g.addColorStop(1, '#2b3450'); c.fillStyle = g; c.fillRect(FX, FY, FW, FH); }
    for (let i = 0; i < 2500; i++) { c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.08)'; c.fillRect(FX + R() * FW, FY + R() * FH, 2 + R() * 6, 1); } // 긁힌 금속결
    c.strokeStyle = 'rgba(10,15,30,.45)'; c.lineWidth = 2;
    for (let x = FX; x <= FX + FW; x += CW) { c.beginPath(); c.moveTo(x, FY); c.lineTo(x, FY + FH); c.stroke(); }
    for (let y = FY; y <= FY + FH; y += CH) { c.beginPath(); c.moveTo(FX, y); c.lineTo(FX + FW, y); c.stroke(); }
    c.restore();
    const per = 2 * (FW + FH);
    for (let k = 0; k < 64; k++) { // 테두리 불빛
      const d = k / 64 * per;
      const [x, y] = d < FW ? [FX + d, FY - 10] : d < FW + FH ? [FX + FW + 10, FY + d - FW] : d < 2 * FW + FH ? [FX + FW - (d - FW - FH), FY + FH + 10] : [FX - 10, FY + FH - (d - 2 * FW - FH)];
      if (Math.abs(x - M.PATH[0][0]) < CW * 0.6 && y < FY) continue; // 입구 자리는 비움
      glowAt(x, y, 9, k % 4 === 0 ? 'rgba(255,90,120,.9)' : 'rgba(110,230,255,.85)'); c.fillStyle = '#fff'; c.fillRect(x - 1, y - 1, 2, 2);
    }
    // 3) 칸: 빛나는 받침판 + 모서리 볼트
    for (const [x, y, w, h] of M.SLOTS) {
      rr(c, x - w / 2 + 6, y - h / 2 + 6, w - 12, h - 12, 12);
      const g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2); g.addColorStop(0, 'rgba(150,190,255,.20)'); g.addColorStop(1, 'rgba(150,190,255,.07)');
      c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(140,200,255,.42)'; c.lineWidth = 2; c.stroke();
      c.fillStyle = 'rgba(200,220,255,.55)';
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.beginPath(); c.arc(x + dx * (w / 2 - 13), y + dy * (h / 2 - 13), 2.2, 0, 7); c.fill(); }
    }
    // 4) 길: 어두운 통로 + 가운데 빛줄 + 양옆 유도등
    const line = ctx => { ctx.beginPath(); M.PATH.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); };
    c.save(); c.translate(0, 6); line(c); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = PW + 18; c.stroke(); c.restore();
    line(c); c.strokeStyle = '#8b97b3'; c.lineWidth = PW + 14; c.stroke();
    line(c); c.strokeStyle = '#1b2236'; c.lineWidth = PW; c.stroke();
    line(c); c.strokeStyle = '#263050'; c.lineWidth = PW - 16; c.stroke();
    c.save(); c.shadowColor = '#4fe0ff'; c.shadowBlur = 14; line(c); c.strokeStyle = 'rgba(90,225,255,.55)'; c.lineWidth = 4; c.stroke(); c.restore();
    alongPath(34, (x, y, dx, dy) => { for (const k of [-1, 1]) glowAt(x - dy * k * (PW / 2 - 5), y + dx * k * (PW / 2 - 5), 7, 'rgba(120,235,255,.8)'); });
    alongPath(120, (x, y, dx, dy, d) => {
      if (d < 80 || d > TD.L - 70) return;
      c.save(); c.translate(x, y); c.rotate(Math.atan2(dy, dx)); c.strokeStyle = 'rgba(150,240,255,.6)'; c.lineWidth = 4; c.beginPath(); c.moveTo(-7, -11); c.lineTo(6, 0); c.lineTo(-7, 11); c.stroke(); c.restore();
    });
    // 4-1) 무중력 구간: 보랏빛 + 별가루 + 점선 테두리
    for (const k of M.ZG || []) {
      const [cx, cy] = k.split(',').map(Number), x = cx * CW, y = cy * CH;
      c.fillStyle = 'rgba(170,90,255,.30)'; c.fillRect(x, y + CH * 0.1, CW, CH * 0.8);
      for (let i = 0; i < 5; i++) sparkle(c, x + R() * CW, y + CH * 0.15 + R() * CH * 0.7, 2 + R() * 3, 'rgba(230,200,255,.9)');
    }
    if (M.ZG && M.ZG.length) {
      const xs = M.ZG.map(k => +k.split(',')[0]), cy = +M.ZG[0].split(',')[1], x0 = Math.min(...xs) * CW, x1 = (Math.max(...xs) + 1) * CW;
      c.strokeStyle = 'rgba(210,150,255,.8)'; c.lineWidth = 2; c.setLineDash([10, 7]); c.strokeRect(x0 + 2, cy * CH + CH * 0.1, x1 - x0 - 4, CH * 0.8); c.setLineDash([]);
      c.font = 'bold 20px sans-serif'; c.fillStyle = 'rgba(255,240,255,.95)'; c.strokeStyle = 'rgba(40,10,80,.8)'; c.lineWidth = 4; const lb = '🌌 무중력 · 몬스터 속도 −50%';
      c.strokeText(lb, x0 + 14, cy * CH + CH * 0.1 + 24); c.fillText(lb, x0 + 14, cy * CH + CH * 0.1 + 24);
    }
    // 5) 운석 칸
    for (const [cx, cy, k] of M.DECO || []) if (k === 'M') {
      const x = (cx + 0.5) * CW, y = (cy + 0.5) * CH, r = 28 + R() * 6;
      glowAt(x, y, r * 1.5, 'rgba(255,120,60,.25)');
      c.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, q = r * (0.8 + R() * 0.25); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.85); } c.closePath();
      const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 2, x, y, r); g.addColorStop(0, '#9b8a7c'); g.addColorStop(1, '#4a3c36'); c.fillStyle = g; c.fill();
      c.strokeStyle = 'rgba(255,140,70,.7)'; c.lineWidth = 2; c.stroke();
      c.fillStyle = 'rgba(40,30,28,.55)'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x + (R() - 0.5) * r, y + (R() - 0.5) * r * 0.8, 3 + R() * 5, 0, 7); c.fill(); }
    }
    // 6) 출구: 소용돌이 차원문 (파란 빛은 화면에서 따로)
    { const [ex, ey] = M.EXIT;
      for (let k = 4; k >= 0; k--) { c.beginPath(); c.arc(ex, ey, 22 + k * 5, 0, 7); c.fillStyle = k % 2 ? '#5b2ca0' : '#2a1660'; c.fill(); }
      c.strokeStyle = '#c9a6ff'; c.lineWidth = 3; c.beginPath(); c.arc(ex, ey, 44, 0, 7); c.stroke(); }
    // 7) 입구: 에어록 문 (노랑·검정 줄무늬)
    { const gx = M.PATH[0][0], gw = PW / 2 + 14;
      for (const k of [-1, 1]) { c.fillStyle = '#8d97ad'; c.fillRect(gx + k * gw - 8, 0, 16, CH * 0.95); c.strokeStyle = '#3a4152'; c.lineWidth = 2; c.strokeRect(gx + k * gw - 8, 0, 16, CH * 0.95); }
      c.save(); rr(c, gx - gw - 14, 8, gw * 2 + 28, 18, 5); c.clip();
      for (let x = gx - gw - 40, n = 0; x < gx + gw + 40; x += 16, n++) { c.fillStyle = n % 2 ? '#ffcf3a' : '#22242c'; c.beginPath(); c.moveTo(x, 8); c.lineTo(x + 8, 8); c.lineTo(x + 26, 26); c.lineTo(x + 18, 26); c.fill(); }
      c.restore(); }
    // 8) 정거장 밖 인공위성
    for (const [x, y] of [[CW * 0.45, CH * 4], [W - CW * 0.45, CH * 7.5], [CW * 6, H - CH * 0.45], [CW * 11, CH * 0.45]]) {
      c.save(); c.translate(x, y); c.rotate(R() * 6);
      c.fillStyle = '#5b8de0'; c.fillRect(-26, -6, 16, 12); c.fillRect(10, -6, 16, 12); c.strokeStyle = '#2c4e8c'; c.strokeRect(-26, -6, 16, 12); c.strokeRect(10, -6, 16, 12);
      c.fillStyle = '#d8dde8'; c.fillRect(-9, -8, 18, 16); c.fillStyle = '#ff5a6e'; c.beginPath(); c.arc(0, -10, 2.5, 0, 7); c.fill(); c.restore();
    }
    { const g = c.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.72); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,20,.5)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    cache.map = cv; cache.mapId = M.id;
    return cv;
  }

  // 실제 시각이 밤(22시~6시)이면 밤 맵. 주소에 ?night=1 / ?day=1 로 강제 가능
  // 크리스마스(12/24~25): 산타 모자 몬스터 + 선물상자 몬스터 (?xmas=1 로 강제)
  const XMAS = /[?&]xmas=1/.test(location.search) || (new Date().getMonth() === 11 && [24, 25].includes(new Date().getDate()));
  // 12~2월은 눈 덮인 겨울 맵 (?winter=1 / ?winter=0 로 강제)
  const WINTER = /[?&]winter=1/.test(location.search) || (!/[?&]winter=0/.test(location.search) && [11, 0, 1].includes(new Date().getMonth()));
  const NIGHT = /[?&]night=1/.test(location.search) || (!/[?&]day=1/.test(location.search) && (new Date().getHours() >= 22 || new Date().getHours() < 6));
  function map() {
    if (cache.map && cache.mapId === M.id) return cache.map; // 맵마다 다시 그림
    if (M.space) return spaceMap(); // 우주는 밤·겨울 덧칠 없이
    const cv = mk(M.W, M.H), c = cv.getContext('2d'), { CW, CH, W, H } = M, R = rnd(20261128);
    const FX = CW, FY = CH, FW = CW * 15, FH = CH * 11, PW = CW * 0.84;
    c.lineJoin = c.lineCap = 'round';

    // 1) 숲 바닥
    { const g = c.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, W * 0.7); g.addColorStop(0, '#3d6e35'); g.addColorStop(1, '#22452a'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    for (let i = 0; i < 2500; i++) { c.fillStyle = hsl(100 + R() * 40, 40, 16 + R() * 16, 0.6); c.fillRect(R() * W, R() * H, 2 + R() * 4, 2 + R() * 3); }

    // 2) 잔디밭
    c.save(); c.beginPath(); c.roundRect(FX, FY, FW, FH, 28); c.clip();
    { const g = c.createLinearGradient(0, FY, 0, FY + FH); g.addColorStop(0, '#8fd46f'); g.addColorStop(1, '#6dbb58'); c.fillStyle = g; c.fillRect(FX, FY, FW, FH); }
    for (let i = 0; i < 70; i++) {
      const x = FX + R() * FW, y = FY + R() * FH, r = 40 + R() * 90, g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, R() < 0.5 ? 'rgba(200,255,150,.16)' : 'rgba(40,110,40,.14)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.lineWidth = 1.4;
    for (let i = 0; i < 9000; i++) {
      const x = FX + R() * FW, y = FY + R() * FH, l = 3 + R() * 5, a = -Math.PI / 2 + (R() - 0.5) * 0.9;
      c.strokeStyle = hsl(90 + R() * 30, 50, 34 + R() * 26, 0.7); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
    }
    c.restore();

    // 3) 칸: 살짝 밝은 정원 타일 + 모서리 꽃
    const FC = ['#ffffff', '#fff27a', '#ffb3d1', '#c9b6ff', '#9fd8ff'];
    for (const [x, y, w, h] of M.SLOTS) {
      c.beginPath(); c.roundRect(x - w / 2 + 6, y - h / 2 + 6, w - 12, h - 12, 12);
      const g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2); g.addColorStop(0, 'rgba(235,255,210,.30)'); g.addColorStop(1, 'rgba(235,255,210,.10)');
      c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(40,100,40,.35)'; c.lineWidth = 2; c.stroke();
      c.beginPath(); c.roundRect(x - w / 2 + 8, y - h / 2 + 8, w - 16, h - 16, 10); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.2; c.stroke();
      if (R() < 0.55) flower(c, x + (R() < 0.5 ? -1 : 1) * (w / 2 - 14), y + (R() < 0.5 ? -1 : 1) * (h / 2 - 14), FC[Math.floor(R() * FC.length)], 0.9);
    }

    // 4) 산울타리 (잔디밭 테두리)
    const hedge = (x, y) => {
      const r = 17 + R() * 7;
      c.fillStyle = '#1f5a2a'; c.beginPath(); c.arc(x, y + 3, r, 0, 7); c.fill();
      c.fillStyle = '#2f7d37'; c.beginPath(); c.arc(x - 2, y - 1, r * 0.82, 0, 7); c.fill();
      c.fillStyle = '#4ea24a'; c.beginPath(); c.arc(x - 5, y - 5, r * 0.45, 0, 7); c.fill();
      if (R() < 0.18) flower(c, x + (R() - 0.5) * r, y + (R() - 0.5) * r, FC[Math.floor(R() * FC.length)], 0.8);
    };
    const GX = M.PATH[0][0];
    for (let x = FX; x <= FX + FW; x += 24) { if (Math.abs(x - GX) < CW * 0.7) continue; hedge(x, FY - 4); hedge(x, FY + FH + 4); }
    for (let y = FY; y <= FY + FH; y += 24) { hedge(FX - 4, y); hedge(FX + FW + 4, y); }

    // 5) 흙길: 그림자 → 돌 연석 → 흙(질감은 길 안에만)
    const line = (ctx) => { ctx.beginPath(); M.PATH.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); };
    c.save(); c.translate(0, 6); line(c); c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = PW + 18; c.stroke(); c.restore();
    line(c); c.strokeStyle = '#7d7a74'; c.lineWidth = PW + 14; c.stroke();
    alongPath(13, (x, y, dx, dy) => {
      for (const k of [-1, 1]) {
        const sx = x - dy * k * (PW / 2 + 2), sy = y + dx * k * (PW / 2 + 2), r = 5 + R() * 3;
        ell(c, sx, sy, r, r * 0.8, R() * 3); const g = c.createLinearGradient(sx, sy - r, sx, sy + r); g.addColorStop(0, '#d8d6cf'); g.addColorStop(1, '#8a877f');
        c.fillStyle = g; c.fill(); c.strokeStyle = '#5b5852'; c.lineWidth = 1.2; c.stroke();
      }
    });
    const pl = mk(W, H), p = pl.getContext('2d'); p.lineJoin = p.lineCap = 'round';
    line(p); p.strokeStyle = '#a87443'; p.lineWidth = PW; p.stroke();
    line(p); p.strokeStyle = '#d2a066'; p.lineWidth = PW - 14; p.stroke();
    p.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 7000; i++) { p.fillStyle = R() < 0.5 ? 'rgba(120,75,35,.35)' : 'rgba(250,220,170,.35)'; p.beginPath(); p.arc(R() * W, R() * H, 0.8 + R() * 2.2, 0, 7); p.fill(); }
    for (let i = 0; i < 500; i++) {
      const x = R() * W, y = R() * H, r = 1.5 + R() * 3; ell(p, x, y, r, r * 0.75, R() * 3);
      p.fillStyle = R() < 0.5 ? '#9d968a' : '#b9b2a3'; p.fill(); p.strokeStyle = 'rgba(70,50,30,.5)'; p.lineWidth = 0.8; p.stroke();
    }
    p.save(); for (const k of [-1, 1]) { p.save(); alongPath(6, (x, y, dx, dy) => { p.fillStyle = 'rgba(110,70,35,.10)'; p.beginPath(); p.arc(x - dy * k * 14, y + dx * k * 14, 4, 0, 7); p.fill(); }); p.restore(); } p.restore();
    line(p); p.strokeStyle = 'rgba(255,235,190,.16)'; p.lineWidth = PW * 0.4; p.stroke();
    c.drawImage(pl, 0, 0);
    // 진행 방향 화살표 (길에 새긴 것처럼)
    alongPath(120, (x, y, dx, dy, d) => {
      if (d < 80 || d > TD.L - 70) return;
      const a = Math.atan2(dy, dx);
      for (const [col, off] of [['rgba(255,240,210,.45)', 1.5], ['rgba(110,65,30,.45)', 0]]) {
        c.save(); c.translate(x, y + off); c.rotate(a); c.strokeStyle = col; c.lineWidth = 5; c.beginPath(); c.moveTo(-7, -12); c.lineTo(6, 0); c.lineTo(-7, 12); c.stroke(); c.restore();
      }
    });

    // 5-1) 연못 (등불 마을): 칸마다 물 + 연잎
    for (const [cx, cy, k] of M.DECO || []) if (k === 'P') {
      const x = cx * CW, y = cy * CH; c.beginPath(); c.roundRect(x + 3, y + 3, CW - 6, CH - 6, 18);
      const gw = c.createLinearGradient(0, y, 0, y + CH); gw.addColorStop(0, '#5fb8e8'); gw.addColorStop(1, '#2f7fb8'); c.fillStyle = gw; c.fill();
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.beginPath(); c.ellipse(x + CW * 0.35, y + CH * 0.4, 14, 4, 0, 0, 7); c.stroke();
      if (R() < 0.6) { c.fillStyle = '#4fa84a'; c.beginPath(); c.arc(x + CW * 0.65, y + CH * 0.65, 9, 0.3, Math.PI * 2 - 0.3); c.lineTo(x + CW * 0.65, y + CH * 0.65); c.fill(); }
      if (R() < 0.3) flower(c, x + CW * 0.3, y + CH * 0.7, '#ffb3d1', 0.8);
    }
    // 6) 출구: 가운데 돌 제단 (파란 빛은 화면에서 따로 그림)
    { const [ex, ey] = M.EXIT;
      c.beginPath(); c.arc(ex, ey, 40, 0, 7); c.fillStyle = '#8b8f9c'; c.fill(); c.strokeStyle = '#4b4f5c'; c.lineWidth = 3; c.stroke();
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; c.beginPath(); c.moveTo(ex + Math.cos(a) * 28, ey + Math.sin(a) * 28); c.lineTo(ex + Math.cos(a + 0.62) * 28, ey + Math.sin(a + 0.62) * 28); c.lineTo(ex + Math.cos(a + 0.62) * 39, ey + Math.sin(a + 0.62) * 39); c.lineTo(ex + Math.cos(a) * 39, ey + Math.sin(a) * 39); c.closePath(); c.fillStyle = k % 2 ? '#a4a8b4' : '#959aa7'; c.fill(); c.strokeStyle = '#5b5f6b'; c.lineWidth = 1; c.stroke(); }
      c.beginPath(); c.arc(ex, ey, 26, 0, 7); c.fillStyle = '#20305e'; c.fill();
      c.strokeStyle = '#7fd8ff'; c.lineWidth = 2; c.font = 'bold 11px monospace'; c.fillStyle = '#9fe4ff';
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; c.fillText('✦', ex + Math.cos(a) * 33 - 4, ey + Math.sin(a) * 33 + 4); } }

    // 7) 숲 테두리: 나무·바위·버섯 (입구 자리는 비움)
    const inField = (x, y) => x > FX - 10 && x < FX + FW + 10 && y > FY - 10 && y < FY + FH + 10;
    const nearGate = (x, y) => Math.abs(x - GX) < CW * 0.9 && y < CH * 1.1;
    const spots2 = [];
    for (let i = 0; i < 400; i++) { const x = R() * W, y = R() * H; if (!inField(x, y) && !nearGate(x, y)) spots2.push([x, y]); }
    spots2.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of spots2.slice(0, 150)) {
      const t = R();
      if (t < 0.72) tree(c, x, y, 24 + R() * 16, R); else if (t < 0.88) rock(c, x, y, 7 + R() * 7); else mushroom(c, x, y, 1 + R() * 0.6);
    }
    // 8) 입구: 나무 문
    { const gx = M.PATH[0][0], gw = PW / 2 + 14;
      for (const k of [-1, 1]) { const g = c.createLinearGradient(gx + k * gw - 7, 0, gx + k * gw + 7, 0); g.addColorStop(0, '#8a5a32'); g.addColorStop(1, '#4e2f18'); c.fillStyle = g; c.fillRect(gx + k * gw - 7, 0, 14, CH * 0.95); c.strokeStyle = '#2e1b0e'; c.lineWidth = 2; c.strokeRect(gx + k * gw - 7, 0, 14, CH * 0.95); }
      c.fillStyle = '#6b4325'; c.beginPath(); c.roundRect(gx - gw - 14, 8, gw * 2 + 28, 18, 5); c.fill(); c.strokeStyle = '#2e1b0e'; c.stroke();
    }
    for (const [x, y] of M.LAMPS) lantern(c, x, y);

    // 9) 비네트
    { const g = c.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.72); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,10,20,.45)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    if (WINTER) { // 겨울: 서리 낀 색 + 쌓인 눈 얼룩 (길 위는 덜)
      c.fillStyle = 'rgba(225,238,255,.22)'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 260; i++) {
        const x = R() * W, y = R() * H, r = 10 + R() * 34, g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 1800; i++) { c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(R() * W, R() * H, 2, 2); }
    }
    if (NIGHT) { // 밤 맵: 어둡게 덮고 등불·반딧불만 밝게
      c.fillStyle = 'rgba(8,14,48,.58)'; c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'lighter';
      for (const [x, y] of lamps) { const g = c.createRadialGradient(x, y, 4, x, y, 120); g.addColorStop(0, 'rgba(255,200,110,.55)'); g.addColorStop(1, 'rgba(255,170,80,0)'); c.fillStyle = g; c.fillRect(x - 120, y - 120, 240, 240); }
      for (let i = 0; i < 70; i++) { const x = R() * W, y = R() * H, g = c.createRadialGradient(x, y, 0, x, y, 7); g.addColorStop(0, 'rgba(220,255,140,.9)'); g.addColorStop(1, 'rgba(220,255,140,0)'); c.fillStyle = g; c.fillRect(x - 7, y - 7, 14, 14); }
      c.globalCompositeOperation = 'source-over';
    }
    cache.map = cv; cache.mapId = M.id;
    return cv;
  }

  window.ART = { unit, plain, mon, map, eyes, gift, JOB_COL, rgba, NIGHT, WINTER, XMAS };
})();
