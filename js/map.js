// 맵: 17×13 칸, 길은 왼쪽 위에서 들어와 시계방향 나선으로 가운데 출구까지. file:// 에서도 열리도록 JS로 둠
(function () {
  const COLS = 17, ROWS = 13, CW = 85, CH = 83.5;
  const W = COLS * CW, H = Math.round(ROWS * CH);
  const WP = [[1, -0.5], [1, 11], [15, 11], [15, 1], [4, 1], [4, 8], [12, 8], [12, 4], [7, 4], [7, 6]];
  const px = ([c, r]) => [(c + 0.5) * CW, (r + 0.5) * CH];
  const path = new Set();
  for (let i = 0; i < WP.length - 1; i++) {
    let [c, r] = WP[i].map(v => Math.max(0, Math.round(v)));
    const [c1, r1] = WP[i + 1];
    path.add(c + ',' + r);
    while (c !== c1 || r !== r1) { c += Math.sign(c1 - c); r += Math.sign(r1 - r); path.add(c + ',' + r); }
  }
  const SLOTS = []; // [중심x, 중심y, w, h]
  for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++)
    if (!path.has(c + ',' + r)) SLOTS.push([(c + 0.5) * CW, (r + 0.5) * CH, CW, CH]);
  // 등불 자리 (입구 양옆 2개 + 잔디밭 모서리 3개). 밤에는 근처 칸 사거리 보너스
  const gx = 1.5 * CW, gw = CW * 0.42 + 14;
  const LAMPS = [[gx - gw - 26, CH * 0.8], [gx + gw + 26, CH * 0.8], [CW * 16 + 26, CH + 30], [CW - 26, CH * 12 - 10], [CW * 16 + 26, CH * 12 - 10]];
  window.TDMAP = { W, H, CW, CH, COLS, ROWS, PATH: WP.map(px), PATHCELLS: [...path], SLOTS, LAMPS, ENTRY: px([1, -0.5]), EXIT: px([7, 6]) };
})();
