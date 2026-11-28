// 맵: 17×13 칸. 길은 위쪽 입구에서 출구까지 한 줄. file:// 에서도 열리도록 JS로 둠
// TDMAPS = 고를 수 있는 맵들, TDMAP = 지금 쓰는 맵 (TD.useMap 이 내용을 바꿔 끼움 — 같은 객체를 계속 씀)
(function () {
  const COLS = 17, ROWS = 13, CW = 85, CH = 83.5;
  const W = COLS * CW, H = Math.round(ROWS * CH);
  const px = ([c, r]) => [(c + 0.5) * CW, (r + 0.5) * CH];
  // WP: 길 꺾이는 칸, deco: 칸으로 못 쓰는 장식 [열, 행, 'L' 등불 | 'P' 연못 | 'M' 운석], lamps: 바깥 등불(px), lampR: 등불 범위, lit: 낮에도 등불 효과
  // spd: 이 맵 몬스터 이동속도 배율, space: 우주 그림, zg: 무중력 구간 [열0, 행0, 열1, 행1] → 그 안의 길 칸이 ZG (몬스터 느려짐)
  function build(id, n, d, WP, deco, lamps, o) {
    const path = new Set();
    for (let i = 0; i < WP.length - 1; i++) {
      let [c, r] = WP[i].map(v => Math.max(0, Math.round(v)));
      const [c1, r1] = WP[i + 1];
      path.add(c + ',' + r);
      while (c !== c1 || r !== r1) { c += Math.sign(c1 - c); r += Math.sign(r1 - r); path.add(c + ',' + r); }
    }
    const isDeco = (c, r) => deco.some(([dc, dr]) => dc === c && dr === r);
    const SLOTS = []; // [중심x, 중심y, w, h]
    for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++)
      if (!path.has(c + ',' + r) && !isDeco(c, r)) SLOTS.push([(c + 0.5) * CW, (r + 0.5) * CH, CW, CH]);
    const LAMPS = lamps.concat(deco.filter(x => x[2] === 'L').map(([c, r]) => [(c + 0.5) * CW, (r + 0.5) * CH + 20]));
    // 모든 맵이 같은 키를 갖게 (useMap 이 Object.assign 으로 덮어쓰므로 이전 맵 값이 남지 않게)
    const m = Object.assign({ id, n, d, W, H, CW, CH, COLS, ROWS, PATH: WP.map(px), PATHCELLS: [...path], SLOTS, LAMPS, DECO: deco, ENTRY: px(WP[0]), EXIT: px(WP[WP.length - 1]), lampR: 260, lit: false, space: false, zg: null, spd: 1 }, o);
    const z = m.zg; m.ZG = z ? m.PATHCELLS.filter(k => { const [c, r] = k.split(',').map(Number); return c >= z[0] && c <= z[2] && r >= z[1] && r <= z[3]; }) : null;
    return m;
  }
  const pond = (c, r, w, h) => { const a = []; for (let x = c; x < c + w; x++) for (let y = r; y < r + h; y++) a.push([x, y, 'P']); return a; };
  // 입구 양옆 등불 2개 + 잔디밭 모서리 3개 (입구 열 col 기준)
  const edgeLamps = col => { const gx = (col + 0.5) * CW, gw = CW * 0.42 + 14; return [[gx - gw - 26, CH * 0.8], [gx + gw + 26, CH * 0.8], [CW * 16 + 26, CH + 30], [CW - 26, CH * 12 - 10], [CW * 16 + 26, CH * 12 - 10]]; };
  const MAPS = [
    build(0, '숲속 정원', '나선 길 · 기본 맵 (93칸)',
      [[1, -0.5], [1, 11], [15, 11], [15, 1], [4, 1], [4, 8], [12, 8], [12, 4], [7, 4], [7, 6]], [], edgeLamps(1)),
    build(1, '지그재그 계곡', '길이 짧아 몬스터가 빨리 도착해요 · 대신 칸이 많아요 (112칸)',
      [[1, -0.5], [1, 3], [15, 3], [15, 6], [1, 6], [1, 9], [15, 9], [15, 11]], [], edgeLamps(1)),
    build(2, '등불 마을', '칸이 적고 길도 짧지만, 등불 근처 칸은 낮에도 사거리 +10% (85칸)',
      [[8, -0.5], [8, 2], [2, 2], [2, 10], [14, 10], [14, 2], [11, 2], [11, 7], [5, 7], [5, 5], [8, 5]],
      pond(5, 3, 3, 2).concat(pond(12, 3, 2, 3), pond(7, 8, 3, 2), [[3, 4, 'L'], [9, 6, 'L'], [13, 7, 'L'], [4, 9, 'L'], [1, 11, 'L'], [12, 11, 'L'], [15, 1, 'L']]),
      edgeLamps(8).slice(0, 2), { lampR: 170, lit: true }),
    build(3, '우주 정거장', '몬스터가 늘 10% 빨라요 · 운석 칸은 못 써요 · 🌌 무중력 구간에선 몬스터가 둥실 떠서 절반 속도(−50%)로 느려져요 (96칸)',
      [[15, -0.5], [15, 5], [9, 5], [9, 1], [2, 1], [2, 11], [14, 11], [14, 8], [5, 8], [5, 4]],
      [[11, 3, 'M'], [12, 3, 'M'], [12, 2, 'M'], [6, 10, 'M'], [10, 6, 'M'], [4, 6, 'M'], [15, 9, 'M'], [7, 3, 'M'], [13, 7, 'M']], [], { space: true, zg: [3, 11, 12, 11], lampR: 0, spd: 1.1 }),
  ];
  window.TDMAPS = MAPS;
  window.TDMAP = Object.assign({}, MAPS[0]);
})();
