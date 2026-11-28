// 코어 스모크 테스트: node tests/smoke.js
// 봇이 뽑기·합성·강화·특수보스를 하며 한 판을 끝까지 돌리고, 숫자가 깨지지 않는지 확인
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ctx = { window: {}, Math, Date, console };
ctx.window.window = ctx.window;
vm.createContext(ctx);
for (const f of ['map.js', 'core.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx);
const TD = ctx.window.TD;

assert.strictEqual(TD.MONS.length, 61);
assert(TD.NS > 80, '칸 수 ' + TD.NS);
assert(Math.abs(TD.L - 5800) < 600, '길 길이 ' + TD.L);

function play(diff, seed) {
  const g = TD.create({ diff, seed, speed: 8 });
  let steps = 0;
  while (!g.over && steps < 30 * 60 * 120) {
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
  assert(g.stage >= 10, '10스테이지도 못 감');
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
  assert.strictEqual(back.units.filter(Boolean).map(u => u.j * 6 + u.g).sort((a, b) => a - b).join(), '0,47');
  assert.strictEqual(back.en.length, g.en.length);
  assert(back.en.every((e, i) => Math.abs(e.d - g.en[i].d) <= 2 && e.mon === g.en[i].mon));
}
console.log('OK');
