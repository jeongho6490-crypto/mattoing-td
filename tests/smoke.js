// 코어 스모크 테스트: node tests/smoke.js
// 봇이 뽑기·합성·강화·특수보스를 하며 한 판을 끝까지 돌리고, 숫자가 깨지지 않는지 확인
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ctx = { window: {}, Math, Date, console };
ctx.window.window = ctx.window;
vm.createContext(ctx);
for (const f of ['map.js', 'core.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx);
const TD = ctx.window.TD;

assert.strictEqual(TD.MONS.length, 64); // 60 + 진짜 최종 보스 + 그림자 또잉이 + 자정 보스
assert(TD.NS > 80, '칸 수 ' + TD.NS);
assert(Math.abs(TD.L - 5800) < 600, '길 길이 ' + TD.L);

function play(diff, seed, extra) {
  const g = TD.create(Object.assign({ diff, seed, speed: 8 }, extra));
  let steps = 0;
  while (!g.over && steps < 30 * 60 * 400) {
    while (g.gold >= 100 && TD.draw(g, true));
    TD.mergeAll(g);
    for (let i = 0; i < TD.NS; i++) if (g.slots[i] && g.slots[i].g < 5 && g.slots.filter(u => u && u.g === g.slots[i].g).length >= 3) TD.mergeRandom(g, i);
    for (let j = 0; j < 8; j++) for (let k = 0; k < 5; k++) if (g.gems >= TD.upCost(g, j, k)) TD.upgrade(g, j, k);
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
  assert.strictEqual(back.units.filter(Boolean).map(u => u.j * 8 + u.g).sort((a, b) => a - b).join(), '0,61');
  assert.strictEqual(back.en.length, g.en.length);
  assert(back.en.every((e, i) => Math.abs(e.d - g.en[i].d) <= 2 && e.mon === g.en[i].mon));
}
// 무한 모드: 60 이후에도 스테이지가 계속 생기고 점점 세짐, 승리 없음
{
  const g = TD.create({ mode: 1, seed: 3 });
  assert(g.lives === 99 && TD.create({ seed: 3 }).lives === 50, '무한 모드 목숨 99');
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
// 히든 직업: 8직업 다이아 1마리씩 → 제안 → 열면 목숨 -10, 레전더리 소모, 검정 또잉이가 피해를 줌
{
  const g = TD.create({ seed: 11 });
  for (let j = 0; j < 8; j++) TD.test.place(g, j, 8);
  TD.step(g, TD.STEP);
  assert(g.ev.some(e => e.t === 'hiddenOffer'), '히든 제안');
  assert(TD.unlockHidden(g) && g.lives === 40, '히든 열기');
  assert(g.slots.filter(Boolean).length === 1 && g.slots.find(Boolean).g === 6, '다이아 소모 → 히든 1');
  g.timer = 0; for (let n = 0; n < 30 * 15; n++) TD.step(g, TD.STEP);
  assert(g.slots.find(Boolean).dmg > 0 || g.st.kills > 0, '히든이 공격함');
  const h = TD.create({ seed: 12 }); h.lives = 10;
  for (let j = 0; j < 8; j++) TD.test.place(h, j, 8);
  assert(!TD.canHidden(h) && !TD.unlockHidden(h), '목숨 10 이하면 불가');
  const f = TD.create({ seed: 13, mode: 1 }); f.lives = 10;
  for (let j = 0; j < 8; j++) TD.test.place(f, j, 8);
  assert(TD.unlockHidden(f) && f.lives === 9, '무한 모드는 목숨 1');
  const f2 = TD.create({ seed: 13, mode: 1 }); f2.buff.hidDisc = 3; f2.lives = 1;
  for (let j = 0; j < 8; j++) TD.test.place(f2, j, 8);
  assert(TD.unlockHidden(f2) && f2.lives === 1, '무한 모드 검은 할인이면 목숨 0');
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
// 무지개 또잉이: 검정 3마리 → 무지개 1, 판 압축도 됨
{
  const g = TD.create({ seed: 31 });
  for (let k = 0; k < 3; k++) TD.test.place(g, 0, 6);
  const i = g.slots.findIndex(Boolean);
  assert(TD.mergeSame(g, i) && g.slots.filter(Boolean).length === 1 && g.slots[i].g === 7 && g.st.rainbow === 1, '무지개 합성');
  assert(!TD.mergeSame(g, i), '무지개는 더 못 합침');
  assert.strictEqual(TD.unsnap(TD.snap(g)).units[i].g, 7, '무지개 압축');
  g.timer = 0; for (let n = 0; n < 30 * 15; n++) TD.step(g, TD.STEP);
  assert(g.slots[i].dmg > 0 || g.st.kills > 0, '무지개가 공격함');
}
// 비밀 커맨드 랜타디(공짜 10뽑) · 보스(쿨타임 초기화)
{
  const g = TD.create({ seed: 32 }), gold = g.gold;
  assert(TD.secret(g, 4) && g.slots.filter(Boolean).length === 10 && g.gold === gold && !TD.secret(g, 4), '랜타디');
  TD.summonSpecial(g, 0); assert(g.spCd[0] > 0 && TD.secret(g, 8) && g.spCd[0] === 0, '보스');
}
// 잭팟: 골드가 정확히 7,700 → +7,700, 한 번만. 행운의 7,700 미션도
{
  const g = TD.create({ seed: 33 }); g.gold = 7700; TD.step(g, TD.STEP);
  assert(g.gold === 15400 && g.mready.x11, '잭팟');
  g.gold = 7700; TD.step(g, TD.STEP); assert(g.gold === 7700, '잭팟은 한 번');
}
// 가짜 또잉이: 잡으면 레전더리 선택, 놓쳐도 목숨 그대로 / 그림자 보스: 무한 150
{
  const g = TD.create({ seed: 34 });
  TD.test.startNow(g); for (let n = 0; n < 30 * 12 && !g.en.length; n++) TD.step(g, TD.STEP);
  g.en[0].fake = true; TD.test.killAll(g); assert(g.picks[0] === 5 && g.st.fake === 1, '가짜 또잉이 보상');
  const h = TD.create({ seed: 35 });
  TD.test.startNow(h); for (let n = 0; n < 30 * 12 && !h.en.length; n++) TD.step(h, TD.STEP);
  h.en[0].fake = true; h.en[0].d = TD.L - 1; TD.step(h, TD.STEP); assert(h.lives === 50, '가짜는 놓쳐도 목숨 그대로');
  const f = TD.create({ mode: 1, seed: 36 });
  assert(TD.stageOf(f, 150).shadow && TD.stageOf(f, 150).mon === 62 && !TD.stageOf(f, 140).shadow && TD.stageOf(f, 200).shadow, '그림자 보스 150·200');
  assert(!TD.stageOf(TD.create({ seed: 36 }), 60).shadow, '일반 모드엔 그림자 없음');
}
// 새 미션 몇 개: 레전더리 군단·쌍둥이·검은 형제, 특수보스 올킬, 강화 장인, 보스 무패
{
  const g = TD.create({ seed: 37 });
  TD.test.place(g, 1, 5); TD.test.place(g, 1, 5); for (let j = 2; j < 5; j++) TD.test.place(g, j, 5);
  TD.test.place(g, 0, 6); TD.test.place(g, 0, 6);
  for (let k = 1; k <= 5; k++) g.st['spk' + k] = 1;
  g.up[3] = [0, 5, 5];
  TD.step(g, TD.STEP);
  for (const id of ['c22', 'c23', 'c24', 'x9', 'x12']) assert(g.mready[id], '미션 ' + id);
  g.stage = 51; g.st.bossLeak = 1; g.mT = 0; TD.step(g, TD.STEP); assert(!g.mready.x8 && g.mready.x7, '보스 놓치면 무패 아님, 판매 없음은 됨');
}
// 밤: 등불 칸 사거리 +10%, 보름달 보스(체력 +25%, 선택시민 2번), 반딧불 유령(보석 10), 별똥별(보석 5)
{
  const day = TD.create({ seed: 41 }), night = TD.create({ seed: 41, night: true });
  const lit = TD.LIT.indexOf(true);
  console.log('등불 칸: ' + TD.LIT.filter(Boolean).length + '개');
  assert(lit >= 0 && TD.ustat(night, { j: 1, g: 0 }, lit).r > TD.ustat(day, { j: 1, g: 0 }, lit).r * 1.09, '등불 사거리');
  assert(TD.stageOf(night, 10).hp > TD.stageOf(day, 10).hp * 1.24 && TD.stageOf(night, 9).hp === TD.stageOf(day, 9).hp, '보름달 보스 체력');
  night.stage = 20; day.stage = 20;
  for (const x of [night, day]) { x.en.push({ boss: true, tr: {}, max: 1, hp: 1, d: 0 }); TD.test.killAll(x); }
  assert(night.picks.length === 2 && day.picks.length === 1, '보름달 선택시민 2번');
  const gems = night.gems; night.en.push({ ghost: true, tr: {}, max: 1, hp: 1, d: 0 }); TD.test.killAll(night);
  assert(night.gems === gems + 10, '반딧불 유령 보석');
  assert(TD.star(night) && night.gems === gems + 15 && !TD.star(day), '별똥별은 밤에만');
  const w = TD.create({ seed: 42, night: true }), before = [w.picks.length, w.gems, w.gold];
  for (let k = 0; k < 5; k++) TD.star(w);
  assert(w.picks.length > before[0] || w.gems === before[1] + 75 || w.gold === before[2] + 2000, '별똥별 5개 소원');
  TD.step(w, TD.STEP); assert(w.mready.h13, '소원 미션');
  // 자정의 박쥐 왕: 밤에만 판당 1번, 잡으면 보석 50, 놓치면 목숨 그대로
  assert(!TD.midnight(day) && TD.midnight(w) && !TD.midnight(w) && w.en.some(e => e.midnight && e.mon === 63), '자정 보스 소환');
  const g50 = w.gems; TD.test.killAll(w); assert(w.gems === g50 + 50 && w.st.midKill && !w.picks.includes(undefined), '자정 보스 처치');
  const m = TD.create({ seed: 43, night: true }); TD.midnight(m); m.en[0].d = TD.L - 1; TD.step(m, TD.STEP); assert(m.lives === 50, '자정 보스 놓쳐도 목숨 그대로');
}
// 웨이브 카드: 보스 스테이지를 넘기면 3장, 고르면 효과 / 보스 약화 / 선물상자
{
  const g = TD.create({ seed: 51 });
  g.stage = 10; g.phase = 'wave'; g.cur = TD.stageOf(g, 10); g.toSpawn = 0; TD.step(g, TD.STEP);
  assert(g.stage === 11 && g.cards && g.cards.length === 3 && new Set(g.cards.map(c => c.k)).size === 3, '카드 3장');
  assert(!TD.chooseCard(g, 5) && TD.chooseCard(g, 0) && !g.cards && !TD.chooseCard(g, 0), '카드 고르기 1번');
  const st = h => JSON.stringify([h.gold, h.gems, h.lives, h.picks, h.buff, h.bossCut, h.slots.map(u => u && u.g)]);
  for (let k = 0; k < TD.CARDS.length; k++) { // 모든 카드가 뭔가를 바꿈 (모 아니면 도는 꽝일 수 있음)
    const h = TD.create({ seed: 52 }); TD.test.place(h, 1, 2); h.cards = [{ k, j: 1 }];
    const before = st(h);
    assert(TD.chooseCard(h, 0) && (st(h) !== before || TD.CARDS[k].n(0) === '모 아니면 도'), '카드 효과 ' + k);
  }
  console.log('카드 수: ' + TD.CARDS.length + ' (' + Object.keys(TD.RAR).map(r => TD.RAR[r] + ' ' + TD.CARDS.filter(C => C.r === r).length).join(', ') + ')');
  // 등급별로 고루 나옴 + 조건 안 맞는 카드는 안 나옴 (보스 약화 대기 중이면 보스 약화 X)
  const cnt = {}, q = TD.create({ seed: 56 }); q.bossCut = 1;
  for (let n = 0; n < 400; n++) { q.cards = null; q.st.x = 0; q.rerolls = 9; q.gems = 99; q.cards = []; TD.rerollCards(q); for (const c of q.cards) { const r = TD.CARDS[c.k].r; cnt[r] = (cnt[r] || 0) + 1; assert(TD.CARDS[c.k].n(0) !== '보스 약화', '조건 카드 제외'); } }
  assert(cnt.c > cnt.r && cnt.r > cnt.l && cnt.l > 0 && cnt.x > 0, '등급 비율 ' + JSON.stringify(cnt));
  // 다시 뽑기: 보석 10, 판당 3번
  const rr = TD.create({ seed: 57 }); rr.cards = [{ k: 0, j: 0 }]; rr.gems = 100;
  assert(TD.rerollCards(rr) && TD.rerollCards(rr) && TD.rerollCards(rr) && !TD.rerollCards(rr) && rr.gems === 70, '다시 뽑기 3번');
  // 세트 효과: 같은 직업 카드 3장 → +30% 더
  const sg = TD.create({ seed: 58 }), base = TD.create({ seed: 58 });
  for (const k of [1, 1, 2]) { sg.cards = [{ k, j: 4 }]; TD.chooseCard(sg, 0); }
  assert(sg.buff.setDone[4] && Math.abs(sg.buff.jd[4] - 0.8) < 1e-9, '세트 효과');
  // 할인권·쌍둥이
  const tw = TD.create({ seed: 60 }); tw.buff.twin = 1; TD.test.place(tw, 2, 1); TD.test.place(tw, 2, 1);
  TD.mergeSame(tw, tw.slots.findIndex(Boolean)); assert(tw.slots.filter(u => u && u.g === 2).length === 2 && tw.buff.twin === 0, '쌍둥이 합성');
  const ch = TD.create({ seed: 61 }); ch.buff.cheap = 2; TD.draw(ch); TD.draw(ch); TD.draw(ch); assert(ch.gold === ch.o.gold0 - 80 - 80 - 100, '뽑기 할인권');
  const a = TD.create({ seed: 53 }), b = TD.create({ seed: 53 }); a.cards = [{ k: 1, j: 2 }]; TD.chooseCard(a, 0);
  assert(Math.abs(TD.ustat(a, { j: 2, g: 0 }).dmg / TD.ustat(b, { j: 2, g: 0 }).dmg - 1.25) < 1e-9, '특훈 +25%');
  const c = TD.create({ seed: 54 }); c.bossCut = 1; c.stage = 10; TD.test.startNow(c);
  for (let n = 0; n < 30 * 12 && !c.en.length; n++) TD.step(c, TD.STEP);
  assert(Math.abs(c.en[0].max / TD.stageOf(c, 10).hp - 0.8) < 1e-9 && !c.bossCut, '보스 약화');
  const x = TD.create({ seed: 55, xmas: true }), before = [x.gold, x.gems, x.picks.length];
  x.en.push({ gift: true, tr: {}, max: 1, hp: 1, d: 0 }); TD.test.killAll(x);
  assert(x.st.gifts === 1 && (x.gold === before[0] + 500 || x.gems === before[1] + 20 || x.picks.length === 1), '선물상자');
}
// 날씨: 10스테이지마다, 같은 wseed면 같은 날씨, 효과 적용
{
  const a = TD.create({ seed: 71, wseed: 5 }), b = TD.create({ seed: 72, wseed: 5 });
  for (let s = 1; s <= 200; s += 10) assert(TD.weatherAt(a, s) === TD.weatherAt(b, s) && TD.weatherAt(a, s) === TD.weatherAt(a, s + 9), '날씨 같음 ' + s);
  const seen = new Set(); for (let s = 1; s <= 2000; s += 10) seen.add(TD.weatherAt(a, s));
  assert(['clear', 'rain', 'fog', 'wind', 'storm'].every(w => seen.has(w)) && !seen.has('snow'), '날씨 종류 ' + [...seen]);
  const wi = TD.create({ seed: 71, wseed: 5, winter: true }); for (let s = 1; s <= 2000; s += 10) assert(TD.weatherAt(wi, s) !== 'rain', '겨울엔 비 대신 눈');
  // 안개면 사거리 −10%, 비면 마법사 범위 +10%
  const find = w => { for (let ws = 0; ws < 500; ws++) { const g = TD.create({ seed: 73, wseed: ws }); if (TD.weather(g) === w) return g; } };
  const clear = find('clear'), fog = find('fog'), rain = find('rain'), storm = find('storm');
  assert(Math.abs(TD.ustat(fog, { j: 1, g: 0 }).r / TD.ustat(clear, { j: 1, g: 0 }).r - 0.9) < 1e-9, '안개 사거리');
  assert(Math.abs(TD.ustat(rain, { j: 2, g: 0 }).rad / TD.ustat(clear, { j: 2, g: 0 }).rad - 1.1) < 1e-9, '비 폭발 범위');
  TD.test.startNow(storm); for (let n = 0; n < 30 * 14; n++) { TD.step(storm, TD.STEP); if (storm.ev.some(e => e.t === 'bolt')) break; storm.ev.length = 0; }
  assert(storm.ev.some(e => e.t === 'bolt'), '뇌우 번개');
}
// 보스 기술: 왕젤리 분열, 블루스크린 멈춤
{
  const g = TD.create({ seed: 81 }); g.stage = 10; TD.test.startNow(g); TD.test.place(g, 0, 0);
  for (let n = 0; n < 30 * 20 && !g.en.some(e => e.boss); n++) TD.step(g, TD.STEP);
  const n0 = g.en.length; g.slots.forEach(u => u && (u.frz = 99)); // 또잉이를 멈춰 두고 기술만 확인
  for (let n = 0; n < 30 * 7; n++) TD.step(g, TD.STEP);
  assert(g.en.length > n0 && g.ev.some(e => e.t === 'bossSkill'), '젤리 분열');
  const d = TD.create({ seed: 82 }); for (let k = 0; k < 5; k++) TD.test.place(d, k, 0);
  d.en.push({ id: 1, mon: 60, boss: true, tr: {}, max: 1e9, hp: 1e9, sh: 0, d: 0, x: 0, y: 0, spd: 0, wave: false, stunT: 0, immT: 0, poT: 0, slT: 0, vuT: 0, skT: 8.99 });
  TD.step(d, TD.STEP); assert(d.slots.filter(u => u && u.frz > 0).length === 3, '블루스크린 3마리');
}
// 마스코트: 40~60초마다 골드 60
{
  const g = TD.create({ seed: 91 }), gold = g.gold;
  for (let n = 0; n < 30 * 41; n++) TD.step(g, TD.STEP);
  assert(g.gold - gold >= 60 && g.ev.some(e => e.t === 'mascot'), '마스코트 골드');
}
// 맵 3종: 칸 수·길 길이, 봇이 쉬움에서 10스테이지 이상, 축복 칸 3곳, 상인
{
  for (const id of [1, 2, 3]) {
    TD.useMap(id);
    assert(TD.mapId === id && TD.NS > 60 && TD.L > 3000 && TD.ORDER.length === TD.NS && TD.LIT.length === TD.NS, '맵 ' + id);
    const g = play(0, 100 + id);
    console.log(`맵 ${ctx.window.TDMAPS[id].n}: 칸 ${TD.NS} · 길 ${Math.round(TD.L)} · 등불 칸 ${TD.LIT.filter(Boolean).length} · 봇 쉬움 ${g.over} ${g.stage}스테이지`);
    assert(g.stage >= 10, '맵 ' + id + ' 너무 어려움');
  }
  TD.useMap(2); const lit = TD.LIT.indexOf(true), d = TD.create({ seed: 5 });
  assert(TD.ustat(d, { j: 1, g: 0 }, lit).r > TD.ustat(d, { j: 1, g: 0 }).r * 1.09, '등불 마을은 낮에도 등불');
  TD.useMap(0); assert(TD.NS === 93, '원래 맵으로');
  const a = TD.create({ seed: 1, wseed: 9 }), b = TD.create({ seed: 2, wseed: 9 });
  assert(a.bless.length === 3 && new Set(a.bless).size === 3 && a.bless.join() === b.bless.join(), '축복 칸');
  assert(TD.ustat(a, { j: 0, g: 0 }, a.bless[0]).dmg > TD.ustat(a, { j: 0, g: 0 }, TD.ORDER.find(i => !a.bless.includes(i))).dmg * 1.19, '축복 +20%');
  const s = TD.create({ seed: 3 }); s.stage = 7; s.phase = 'wave'; s.cur = TD.stageOf(s, 7); s.toSpawn = 0; TD.step(s, TD.STEP);
  assert(s.shop && s.shop.items.length === 3, '상인 옴');
  s.gold = 5000; const n0 = s.gold; const k = s.shop.items.findIndex(it => !TD.SHOP[it.k].ok || TD.SHOP[it.k].ok(s));
  assert(TD.buy(s, k) && s.gold === n0 - TD.SHOP[s.shop.items[k].k].p && !TD.buy(s, k), '상인 구입 1번');
  TD.test.startNow(s); TD.step(s, TD.STEP); assert(s.shop, '다음 웨이브 동안은 있음');
  s.en = []; s.toSpawn = 0; TD.step(s, TD.STEP); TD.test.startNow(s); TD.step(s, TD.STEP); assert(!s.shop, '그다음 웨이브엔 떠남');
  const p = TD.create({ seed: 4 }); p.potT = 30; assert(Math.abs(TD.ustat(p, { j: 0, g: 0 }).dmg / TD.ustat(TD.create({ seed: 4 }), { j: 0, g: 0 }).dmg - 1.3) < 1e-9, '힘의 물약');
}
// 새 몬스터 3종 + 연못 낚시
{
  const g = TD.create({ seed: 7 }); g.stage = 5; g.cur = TD.stageOf(g, 5); g.phase = 'wave'; g.toSpawn = 0;
  const mk = o => { const e = TD.stageOf(g, 5); g.en.push(Object.assign({ id: g.eid++, mon: 1, boss: false, d: 300, x: 0, y: 0, hp: 100, max: 100, sh: 0, shMax: 0, spd: 0, tr: {}, rad: 22, wave: true, t0: g.time, stunT: 0, immT: 0, poT: 0, slT: 0, vuT: 0, dead: false }, o)); return g.en[g.en.length - 1]; };
  mk({ slime: 2 }); const k0 = g.st.kills; TD.test.killAll(g); // 모두 처치는 갈라진 조각까지 잡음: 1 + 2 + 4
  assert(g.st.kills - k0 === 7 && g.en.filter(e => e.slime === 0).length === 4 && !g.en.some(e => !e.dead), '슬라임 두 번 분열');
  g.en = []; const h = mk({ heal: 1 }), hurt = mk({ hp: 10 }), pois = mk({ hp: 10, poT: 5, poD: 0 });
  for (let n = 0; n < 92; n++) TD.step(g, TD.STEP);
  assert(hurt.hp > 20 && pois.hp <= 10, '치유 버섯 (독은 못 채움)');
  const gold0 = g.gold; TD.test.killAll(g); assert(g.gold === gold0 + 100, '버섯 +100');
  g.en = []; const iv = mk({ inv: 1, t0: g.time - 3 }); assert(TD.invHid(g, iv), '투명');
  g.gems = 0; TD.test.killAll(g); assert(g.gems === 5, '유령 보석 +5');
  TD.useMap(0); assert(TD.fish(g, 2) === null, '연못 없는 맵');
  TD.useMap(2); const f = TD.fish(g, 2); assert(f && f !== 'miss' && f !== 'boot' && TD.fish(g, 1) === null, '낚시 스테이지당 1번');
  g.stage++; assert(TD.fish(g, 0) === 'miss', '놓침'); TD.useMap(0);
  assert(Object.values(TD.FISH).every(x => !x[2].gold || x[2].gold % 20 === 0), '골드 20의 배수');
  TD.useMap(2); const got = {}; for (let n = 0; n < 3000; n++) { g.stage++; got[TD.fish(g, 1 + n % 2)] = 1; }
  assert(!got.squid && got.whale && got.boot && got.gold, '낮엔 오징어 없음, 나머진 다 나옴 ' + Object.keys(got));
  g.night = true; for (let n = 0; n < 300; n++) { g.stage++; got[TD.fish(g, 2)] = 1; } assert(got.squid, "밤 오징어"); TD.useMap(0);
}
// 😡 복수하는 몬스터: 놓치면 다음 웨이브에 1.5배로 다시 옴, 잡으면 100×단계 골드
{
  const g = TD.create({ seed: 11 }); g.stage = 3; g.cur = TD.stageOf(g, 3); g.phase = 'wave'; g.toSpawn = 0;
  const [x, y] = TD.posAt(TD.L - 1);
  g.en.push({ id: g.eid++, mon: 3, boss: false, d: TD.L - 1, x, y, hp: 100, max: 100, sh: 0, shMax: 0, spd: 200, tr: { split: 1 }, rad: 22, wave: true, t0: 0, stunT: 0, immT: 0, poT: 0, slT: 0, vuT: 0, dead: false });
  TD.step(g, TD.STEP); assert(g.lives === 49 && g.gqN.length === 1 && g.gq.length === 0, '놓치면 다음 웨이브 줄에');
  for (let n = 0; n < 30 && g.phase === 'wave'; n++) TD.step(g, TD.STEP);
  assert(g.phase === 'wait', '이번 웨이브엔 안 나옴');
  TD.test.startNow(g); for (let n = 0; n < 80; n++) TD.step(g, TD.STEP);
  const e = g.en.find(e => e.grudge === 1);
  assert(e && e.max === 150 && !e.tr.split && e.wave, '다음 웨이브에 1.5배로 옴');
  const gold0 = g.gold; TD.test.killAll(g); assert(g.gold === gold0 + 100, '복수 몬스터 +100');
}
// 🌌 우주 정거장 무중력 + 🧪 몬스터 연구
{
  TD.useMap(3);
  const zx = (5 + 0.5) * 85, zy = (11 + 0.5) * 83.5; assert(TD.inZG(zx, zy) && !TD.inZG(2.5 * 85, 5.5 * 83.5), '무중력 칸');
  const run = d0 => { const g = TD.create({ seed: 1 }); g.phase = 'wave'; g.cur = TD.stageOf(g, 1); g.toSpawn = 0;
    const [x, y] = TD.posAt(d0); g.en.push({ id: 1, mon: 1, boss: false, d: d0, x, y, hp: 1e9, max: 1e9, sh: 0, shMax: 0, spd: 100, tr: {}, rad: 22, wave: true, t0: 0, stunT: 0, immT: 0, poT: 0, slT: 0, vuT: 0, dead: false });
    for (let n = 0; n < 15; n++) TD.step(g, TD.STEP); return g.en[0].d - d0; };
  let dz = -1; for (let d = 0; d < TD.L; d += 20) { const [x, y] = TD.posAt(d); if (TD.inZG(x, y) && TD.inZG(...TD.posAt(d + 60))) { dz = d; break; } }
  assert(dz > 0 && Math.abs(run(dz) / run(300) - TD.ZG_SPD) < 0.02 && TD.ZG_SPD === 0.5, '무중력에선 절반 속도');
  const sp = run(300); TD.useMap(0); assert(Math.abs(sp / run(300) - 1.1) < 1e-9, '우주는 늘 10% 빠름'); TD.useMap(3);
  TD.useMap(0);
  assert(TD.resLv(99) === 0 && TD.resLv(100) === 1 && TD.resLv(2000) === 3 && TD.resLv(10, true) === 2, '연구 단계');
  const hp = res => { const g = TD.create({ seed: 1, res }); g.en.push({ id: 1, mon: 5, boss: false, d: 10, x: 0, y: 0, hp: 1000, max: 1000, sh: 0, shMax: 0, spd: 0, tr: {}, rad: 22, wave: false, t0: 0, stunT: 0, immT: 0, poT: 0, slT: 0, vuT: 0, dead: false });
    TD.test.place(g, 4, 0); g.slots.forEach(u => u && (u.cd = 0)); g.phase = 'x'; let n = 0; while (g.en[0].hp === 1000 && n++ < 300) TD.step(g, TD.STEP); return 1000 - g.en[0].hp; };
  const h0 = hp(null), h3 = hp({ 5: 3 });
  assert(h0 > 0 && Math.abs(h3 / h0 - 1.1) < 1e-9, '연구 3단계 +10% ' + h0 + ' ' + h3); // 거너는 거리 상관없이 쏨
}
{ // 보석 사기 · 무한 모드 히든 대가 1
  const g = TD.create({ seed: 5 }); g.gold = 900; const m0 = g.gems;
  assert(TD.buyGems(g) && g.gold === 400 && g.gems === m0 + 10 && !TD.buyGems(g), '보석 사기');
}
{ // 다이아: 같은 직업 레전더리 3마리 → 다이아, 사거리 맵 전체, 고유 강화 5단계
  const g = TD.create({ seed: 6 });
  TD.test.place(g, 0, 5); TD.test.place(g, 0, 5); TD.test.place(g, 1, 5); const a = g.slots.findIndex(u => u && u.j === 0);
  assert(!TD.mergeSame(g, a, true), '레전더리 2마리로는 마또 안 됨');
  TD.test.place(g, 0, 5);
  assert(TD.mergeSame(g, a) && g.slots[a].g === 8 && g.slots[a].j === 0 && g.st.mato === 1, '검사 마또 탄생');
  assert(g.slots.filter(u => u && u.g === 5).length === 1, '재료 3마리 소모');
  const sm = TD.ustat(g, g.slots[a]), sl = TD.ustat(g, { j: 0, g: 5 });
  assert(sm.r >= 2600 && sm.dmg > sl.dmg * 3 && sm.n === sl.n * 2, '마또 능력치');
  assert(TD.sellVal(g.slots[a]) === 3840, '마또 판매가');
  const u = TD.unsnap(TD.snap(g)).units[a]; assert(u.j === 0 && u.g === 8, '관전 압축');
  g.gems = 1e7; let n = 0; while (TD.upgrade(g, 2, 1)) n++;
  assert(n === TD.UP_MAX && g.up[2][1] === 5, '고유 강화 5단계');
  const r0 = TD.ustat(g, { j: 2, g: 5 }).rate; n = 0; while (TD.upgrade(g, 2, 4)) n++; assert(n === 5 && Math.abs(TD.ustat(g, { j: 2, g: 5 }).rate - r0 * 1.4) < 1e-9, '고유 4 강화: 공속 +40%');
  for (let j = 0; j < 8; j++) TD.test.place(g, j, 8);
  TD.test.startNow(g); for (let k = 0; k < 900; k++) TD.step(g, TD.STEP);
  assert(g.st.kills > 0 && g.slots.every(v => !v || Number.isFinite(v.dmg)), '마또 8직업 공격');
}
console.log('OK');
