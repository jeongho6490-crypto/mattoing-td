// 코어 스모크 테스트: node tests/smoke.js
// 봇이 뽑기·합성·강화·특수보스를 하며 한 판을 끝까지 돌리고, 숫자가 깨지지 않는지 확인
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ctx = { window: {}, Math, Date, console };
ctx.window.window = ctx.window;
vm.createContext(ctx);
for (const f of ['map.js', 'core.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx);
const TD = ctx.window.TD;

assert.strictEqual(TD.MONS.length, 62); // 60 + 진짜 최종 보스
assert(TD.NS > 80, '칸 수 ' + TD.NS);
assert(Math.abs(TD.L - 5800) < 600, '길 길이 ' + TD.L);

function play(diff, seed, extra) {
  const g = TD.create(Object.assign({ diff, seed, speed: 8 }, extra));
  let steps = 0;
  while (!g.over && steps < 30 * 60 * 400) {
    while (g.gold >= 100 && TD.draw(g, true));
    TD.mergeAll(g);
    for (let i = 0; i < TD.NS; i++) if (g.slots[i] && g.slots[i].g < 5 && g.slots.filter(u => u && u.g === g.slots[i].g).length >= 3) TD.mergeRandom(g, i);
    for (let j = 0; j < 8; j++) for (let k = 0; k < 3; k++) if (g.gems >= TD.upCost(g, j, k)) TD.upgrade(g, j, k);
    for (let k = 0; k < 5; k++) if (g.spCd[k] <= 0 && g.stage > 10 * (k + 1)) TD.summonSpecial(g, k);
    TD.claimAll(g);
    while (g.picks.length && TD.pick(g, 4));
    if (g.phase === 'wait') g.timer = 0;
    for (let n = 0; n < 30; n++) TD.step(g, TD.STEP);
    steps += 30;
    g.ev.length = 0;
    for (const e of g.en) assert(Number.isFinite(e.hp) && Number.isFinite(e.d), 'NaN 적');
    assert(Number.isFinite(g.gold) && g.gold >= 0, 'gold ' + g.gold);
  }
  return g;
}

for (const [diff, seed] of [[0, 1], [1, 2], [3, 3]]) {
  const g = play(diff, seed);
  const done = Object.keys(g.mdone).length;
  console.log(`${TD.DIFFS[diff].n}: ${g.over || '시간초과'} 스테이지 ${g.stage}/${g.N} 목숨 ${g.lives} 처치 ${g.st.kills} 합성 ${g.st.merges} 미션 ${done}`);
  assert(g.over, '게임이 끝나지 않음');
  if (diff < 2) assert(g.stage >= 10, '10스테이지도 못 감'); // 어려움 이상은 단순 봇이 초반에 질 수 있음
}
// 자리 미션: 3번 자리 = 마법사. 커먼 마법사 7마리면 1단계 완료, 자리 없으면 안 됨
{
  const g = TD.create({ seat: 3, seed: 5 }), solo = TD.create({ seed: 5 });
  for (const x of [g, solo]) { for (let k = 0; k < 7; k++) TD.test.place(x, 2, 1); TD.step(x, TD.STEP); }
  assert(g.mready.s0 && !g.mdone.s0 && !g.mready.s1 && !solo.mready.s0, '자리 미션 달성');
  const gold = g.gold, gems = g.gems, n = TD.claimAll(g);
  assert(g.mdone.s0 && !g.mready.s0 && g.gold === gold + 400 && n >= 1, '받기 → 보상');
  assert(!TD.claim(g, 's0'), '두 번 받기 불가');
  assert.strictEqual(g.gems, gems + Object.keys(g.mdone).reduce((a, id) => a + (TD.MISSIONS.find(m => m.id === id).rw.gems || 0), 0), '보석 보상');
}
// 판 압축 왕복
{
  const g = TD.create({ seed: 9 });
  TD.test.place(g, 7, 5); TD.test.place(g, 0, 0); g.timer = 0;
  for (let n = 0; n < 60; n++) TD.step(g, TD.STEP);
  const s = TD.snap(g), back = TD.unsnap(JSON.parse(JSON.stringify(s)));
  assert.strictEqual(s.u.length, TD.NS);
  assert.strictEqual(back.units.filter(Boolean).map(u => u.j * 7 + u.g).sort((a, b) => a - b).join(), '0,54');
  assert.strictEqual(back.en.length, g.en.length);
  assert(back.en.every((e, i) => Math.abs(e.d - g.en[i].d) <= 2 && e.mon === g.en[i].mon));
}
// 무한 모드: 60 이후에도 스테이지가 계속 생기고 점점 세짐, 승리 없음
{
  const g = TD.create({ mode: 1, seed: 3 });
  let prev = 0;
  for (let s = 61; s <= 300; s += 10) {
    const S = TD.stageOf(g, s + 1), base = S.hp / (S.tr.giant ? 1.8 : S.tr.fast ? 0.7 : S.tr.swarm ? 0.55 : 1); // 몸 특성 배율 빼고 비교
    assert(base > prev && Number.isFinite(base), '무한 체력 ' + s);
    assert(TD.MONS[S.mon] && !TD.MONS[S.mon].boss, '무한 몬스터 ' + s);
    assert(TD.MONS[TD.stageOf(g, s + 9).mon].boss, '무한 보스 ' + (s + 9));
    prev = base;
  }
  const b = play(0, 7, { mode: 1 });
  assert(b.over === 'lose' && b.stage > 60, '무한 모드는 탈락으로만 끝남, 도달 ' + b.stage);
  console.log('무한(쉬움): ' + b.stage + '스테이지에서 탈락');
}
// 히든 직업: 8직업 레전더리 1마리씩 → 제안 → 열면 목숨 -10, 레전더리 소모, 검정 또잉이가 피해를 줌
{
  const g = TD.create({ seed: 11 });
  for (let j = 0; j < 8; j++) TD.test.place(g, j, 5);
  TD.step(g, TD.STEP);
  assert(g.ev.some(e => e.t === 'hiddenOffer'), '히든 제안');
  assert(TD.unlockHidden(g) && g.lives === 40, '히든 열기');
  assert(g.slots.filter(Boolean).length === 1 && g.slots.find(Boolean).g === 6, '레전더리 소모 → 히든 1');
  g.timer = 0; for (let n = 0; n < 30 * 15; n++) TD.step(g, TD.STEP);
  assert(g.slots.find(Boolean).dmg > 0 || g.st.kills > 0, '히든이 공격함');
  const h = TD.create({ seed: 12 }); h.lives = 10;
  for (let j = 0; j < 8; j++) TD.test.place(h, j, 5);
  assert(!TD.canHidden(h) && !TD.unlockHidden(h), '목숨 10 이하면 불가');
  const f = TD.create({ seed: 13, mode: 1 }); f.lives = 10;
  for (let j = 0; j < 8; j++) TD.test.place(f, j, 5);
  assert(TD.unlockHidden(f) && f.lives === 3, '무한 모드는 목숨 7');
}
// 반짝 또잉이: 재료로 쓰면 한 등급 더
{
  const g = TD.create({ seed: 13 });
  TD.test.place(g, 2, 1); TD.test.place(g, 2, 1);
  const i = g.slots.findIndex(Boolean); g.slots[i].shiny = true;
  assert(TD.mergeSame(g, i) && g.slots[i].g === 3, '반짝 합성 → 커먼+2 = 에픽');
}
// 진짜 최종 보스: 목숨 50 그대로 마지막 스테이지 클리어 → EX 스테이지 → 잡으면 trueEnd
{
  const g = TD.create({ seed: 14 });
  g.stage = g.N; g.phase = 'wave'; g.cur = TD.stageOf(g, g.N); g.toSpawn = 0;
  TD.step(g, TD.STEP);
  assert(!g.over && g.stage === g.N + 1 && g.cur.s === g.N, 'EX 스테이지로');
  TD.test.startNow(g); for (let n = 0; n < 30 * 15 && !g.en.length; n++) TD.step(g, TD.STEP);
  assert(g.en[0] && g.en[0].ex, 'EX 보스 등장');
  TD.test.killAll(g); TD.step(g, TD.STEP);
  assert(g.over === 'win' && g.trueEnd, '진짜 엔딩');
  const n = TD.create({ seed: 15 }); n.lives = 49; n.stage = n.N; n.phase = 'wave'; n.cur = TD.stageOf(n, n.N); n.toSpawn = 0;
  TD.step(n, TD.STEP); assert(n.over === 'win' && !n.trueEnd, '목숨 잃었으면 그냥 승리');
}
// 비밀 커맨드 보상: 판당 1번
{
  const g = TD.create({ seed: 16 });
  const gold = g.gold;
  assert(TD.secret(g, 1) && g.gems === 30 && !TD.secret(g, 1), '또잉: 보석 30, 한 번만');
  assert(TD.secret(g, 2) && g.gold === gold + 500 && !TD.secret(g, 2), '마또: 골드 500, 한 번만');
}
// 황금 몬스터: 잡으면 1000골드, 놓치면 목숨 그대로
{
  const g = TD.create({ seed: 17 });
  TD.test.startNow(g); for (let n = 0; n < 30 * 12 && !g.en.length; n++) TD.step(g, TD.STEP);
  const e = g.en[0]; e.golden = true; const gold = g.gold;
  TD.test.killAll(g); assert(g.gold === gold + 1000 && g.st.golden === 1, '황금 처치 보상');
  const h = TD.create({ seed: 18 });
  TD.test.startNow(h); for (let n = 0; n < 30 * 12 && !h.en.length; n++) TD.step(h, TD.STEP);
  h.en[0].golden = true; h.en[0].d = TD.L - 1; TD.step(h, TD.STEP);
  assert(h.lives === 50, '황금 몬스터는 놓쳐도 목숨 그대로');
}
// 추가 미션: 근접 부대(조합), 판매·특수보스 단계(누적), 부자(도전), 무한 도달
{
  const g = TD.create({ seed: 21 });
  for (const j of [0, 5, 7]) { TD.test.place(g, j, 2); TD.test.place(g, j, 2); }
  TD.test.give(g, 5000, 0);
  TD.test.place(g, 3, 0); TD.sell(g, g.slots.findIndex(u => u && u.g === 0)); // 노멀 하나만 판매
  TD.summonSpecial(g, 0); TD.test.killAll(g);
  TD.step(g, TD.STEP);
  for (const id of ['c19', 'x3', 'spk1']) assert(g.mready[id], '미션 ' + id);
  assert(g.st.sells === 1 && !g.mready.sell10, '판매 누적');
  const f = TD.create({ seed: 22, mode: 1 }); f.st.infSt = 70; TD.step(f, TD.STEP);
  assert(f.mready.inf70 && !f.mready.inf80, '무한 70 도달');
  console.log('미션 수: ' + TD.MISSIONS.length);
}
console.log('OK');
