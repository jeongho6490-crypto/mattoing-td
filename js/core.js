/* ===== 게임 코어 (DOM 사용 금지) =====
 * 상태 객체 g 하나에 모든 게 들어 있고, step(g, 1/30)으로만 시간이 흐른다.
 * UI·소리는 g.ev(이벤트 배열)를 읽고 비운다. 결과는 window.TD
 */
(function (root) {
  'use strict';
  // 맵: 한 번에 한 판이라 '지금 맵'을 모듈 변수로 두고 useMap(id)로 바꿔 끼움 (TDMAP 객체도 같은 걸 고쳐 씀)
  const M = root.TDMAP;
  let PTS, SEGS, L, SLOTS, NS, LIT, ORDER, ZGS = new Set();
  function useMap(id) {
    const m = (root.TDMAPS || [])[id] || (root.TDMAPS || [])[0];
    if (m) Object.assign(M, m);
    PTS = M.PATH; SEGS = []; L = 0;
    for (let i = 0; i < PTS.length - 1; i++) {
      const a = PTS[i], b = PTS[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      SEGS.push({ x0: a[0], y0: a[1], x1: b[0], y1: b[1], len, start: L }); L += len;
    }
    SLOTS = M.SLOTS; NS = SLOTS.length; ZGS = new Set(M.ZG || []); // 🌌 무중력 길 칸
    LIT = SLOTS.map(([x, y]) => M.LAMPS.some(([lx, ly]) => Math.hypot(x - lx, y - ly) <= M.lampR)); // 등불 근처 칸: 밤(등불 마을은 늘) 사거리 +10%
    ORDER = SLOTS.map((_, i) => i).sort((a, b) => // 뽑은 유닛은 판 가운데 칸부터 채움
      Math.hypot(SLOTS[a][0] - M.W / 2, SLOTS[a][1] - M.H / 2) - Math.hypot(SLOTS[b][0] - M.W / 2, SLOTS[b][1] - M.H / 2));
    if (root.TD) Object.assign(root.TD, { L, PTS, SLOTS, NS, ORDER, LIT, LAMP_R: M.lampR, mapId: M.id });
  }
  useMap(M.id || 0);
  const ZG_SPD = 0.5; // 🌌 무중력 구간 이동속도 배율
  const inZG = (x, y) => ZGS.size > 0 && ZGS.has(Math.floor(x / M.CW) + ',' + Math.floor(y / M.CH));
  // 🧪 몬스터 연구: 그 몬스터를 모든 판 합쳐 많이 잡을수록 주는 피해 증가 (단계는 판 시작 때 o.res 로 받음)
  const RES_N = [0, 100, 500, 2000], RES_NB = [0, 3, 10, 30], RES_B = [0, 0.03, 0.06, 0.1];
  const resLv = (n, boss) => { const T = boss ? RES_NB : RES_N; let l = 0; while (l < 3 && n >= T[l + 1]) l++; return l; };
  function posAt(d) {
    if (d <= 0) return [PTS[0][0], PTS[0][1]];
    for (const s of SEGS) if (d <= s.start + s.len) { const t = (d - s.start) / s.len; return [s.x0 + (s.x1 - s.x0) * t, s.y0 + (s.y1 - s.y0) * t]; }
    const e = PTS[PTS.length - 1]; return [e[0], e[1]];
  }

  function rngMaker(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- 데이터 ----------
  const JOBS = [
    { n: '검사', r: 170, as: 1.2, dmg: 12, d: '앞선 적 여러 마리를 한 번에 베요. 보호막에 추가 피해' },
    { n: '궁수', r: 360, as: 1.5, dmg: 11, d: '멀리서 가장 앞선 적을 쏴요' },
    { n: '마법사', r: 300, as: 0.9, dmg: 16, d: '맞은 자리에 범위 폭발' },
    { n: '도적', r: 220, as: 3.2, dmg: 4.5, d: '아주 빠르게 찌르고 치명타가 터져요' },
    { n: '거너', r: 2600, as: 0.55, dmg: 27, d: '맵 전체에서 체력이 가장 많은 적을 노려요 (보스 킬러)' },
    { n: '무도가', r: 170, as: 0.9, dmg: 27, d: '묵직한 한 방, 확률로 기절' },
    { n: '연금술사', r: 250, as: 1.1, dmg: 6, d: '독 지속 피해 + 둔화 + 재생 차단' },
    { n: '창병', r: 270, as: 1.1, dmg: 10, d: '일직선 관통 + 받는 피해 증가(취약)' },
  ];
  const GRADES = [
    { n: '노멀', c: '#9aa3b2' }, { n: '커먼', c: '#4fbf6a' }, { n: '레어', c: '#4a90f0' },
    { n: '에픽', c: '#a864f0' }, { n: '유니크', c: '#f0a81c' }, { n: '레전더리', c: '#f0463c' },
    { n: '히든', c: '#cfc8ff' }, // 검정 또잉이: 다이아 8직업 1마리씩 + 목숨 10으로만 얻음
    { n: '무지개', c: '#ff9ee8' }, // 무지개 또잉이: 검정 또잉이 3마리 합성
    { n: '다이아', c: '#7ff0ff' }, // 다이아(레전더리 다음 등급, 인덱스만 8): 같은 직업 레전더리 3마리 합성 (사거리 무제한, 직업마다 다이아 스킬)
  ];
  const HID_MUL = 15, RAIN_MUL = 50; // 무지개는 검정 3마리(15×3)보다 조금 더 셈
  const MATO_MUL = 3.5, FAR = 2600; // FAR: 맵 전체 사거리 (히든·무지개·다이아)
  // 다이아 스킬 [이름, 설명] — 직업 순서
  const MATO_SK = [
    ['천 개의 검', '베는 수 ×2 · 처형 +50%'], ['화살비', '4번째 공격마다 모든 적에게 화살'], ['운석 낙하', '폭발 범위 ×1.6 · 연쇄 폭발 항상'],
    ['그림자 분신', '한 번에 두 번 찌르기 · 치명타 +20%'], ['궤도 포격', '공속 +30% · 보스 피해 ×1.5'], ['대지진', '충격파 반경 ×2 · 충격파도 기절 · 기절 +10%'],
    ['역병', '독 피해 ×1.5 · 번짐 반경 ×3'], ['용의 창', '관통 폭 ×1.5 · 취약 +20%'],
  ];
  const UP_MAX = 5; // 고유 강화 최대 단계
  const sellVal = u => u.g === 8 ? 40 * 32 * 3 : 40 * Math.pow(2, u.g); // 다이아는 레전더리 3마리 값
  const DIFFS = [
    // m 체력 배율, spd 이동속도 배율(어려울수록 빠름), lv 시작 목숨(모두 50)
    { n: '쉬움', m: 0.8, st: 150, spd: 0.95, lv: 50 }, { n: '보통', m: 1.15, st: 150, spd: 1, lv: 50 }, { n: '어려움', m: 2.05, st: 150, spd: 1.08, lv: 50 },
    { n: '헬', m: 2.75, st: 150, spd: 1.15, lv: 50 }, { n: '나이트메어', m: 3.2, st: 150, spd: 1.22, lv: 50 }, { n: '익스트림', m: 3.45, st: 150, spd: 1.3, lv: 50 },
  ];
  const SPEEDS = [1, 2, 3, 4, 6, 8, 10, 20];
  const TRAITS = {
    fast: { i: '⚡', n: '질주', d: '이동속도 ×1.45, 체력 ×0.7' },
    giant: { i: '🪨', n: '거구', d: '이동속도 ×0.68, 체력 ×1.8' },
    shield: { i: '🔵', n: '보호막', d: '체력의 60%(보스 50%) 보호막이 먼저 깎여요. 관통 공격은 보호막에 50%만' },
    regen: { i: '💚', n: '재생', d: '초당 최대체력 2.5% 회복 (독에 걸리면 멈춤)' },
    armor: { i: '🛡️', n: '장갑', d: '받는 피해 −(8 + 1.8×스테이지), 최소 25%' },
    evade: { i: '👻', n: '회피', d: '25% 확률로 공격을 피해요' },
    rage: { i: '🔥', n: '분노', d: '체력 50% 이하에서 이동속도 ×1.6' },
    split: { i: '🧬', n: '분열', d: '죽으면 작은 몹 2마리(체력 30%), 보스는 5마리(4%)' },
    swarm: { i: '🐜', n: '무리', d: '마리 수 ×1.7, 체력 ×0.55, 소환 간격이 짧아요' },
  };
  // 몬스터: 또잉이 정원에 쳐들어온 말썽꾸러기 18종 × 3단계(기본·무장·정예) + 보스 6.
  // 1~9는 0~8번 종, 11~19는 9~17번 종의 기본형, 21~39는 무장형, 41~59는 정예형 → 매 라운드 생김새가 다름
  const ARCH = [
    [['꼬마 젤리', '젤리 전사', '흑젤리 기사'], 135], [['버섯돌이', '버섯 파수꾼', '독버섯 주술사'], 355],
    [['도토리', '도토리 투사', '강철 도토리'], 32], [['꼬마 도깨비', '도깨비 몽둥이꾼', '도깨비 장군'], 205],
    [['딱정버그', '버그 병정', '버그 기사'], 48], [['꿈틀이', '꿈틀이 척후병', '독침 꿈틀이'], 85],
    [['노이즈', '노이즈 망령', '글리치 망령'], 285], [['태엽 로봇', '태엽 경비병', '고장난 처형봇'], 195],
    [['렉박쥐', '렉박쥐 사냥꾼', '흡혈 렉박쥐'], 268], [['가시도치', '가시도치 돌격병', '철가시 도치'], 28],
    [['두더지 광부', '두더지 굴착병', '두더지 대장장이'], 22], [['선인장', '선인장 창잡이', '모래폭풍 선인장'], 118],
    [['블록', '블록 수문장', '흑요석 블록'], 38], [['돌거북', '돌거북 방패병', '용암 거북'], 165],
    [['눈뭉치', '눈사람 병사', '서리 눈사람'], 200], [['불씨', '불꽃 정령', '지옥불 정령'], 18],
    [['그림자', '그림자 자객', '심연 그림자'], 258], [['꼬마 용', '용 기사', '흑룡 새끼'], 2],
  ];
  const BOSSES = { 10: [0, '왕젤리'], 20: [4, '버그 대장'], 30: [6, '노이즈 유령왕'], 40: [8, '렉박쥐 군주'], 50: [12, '고대 블록 거인'], 60: [17, '블루스크린 드래곤'] };
  const MONS = [null];
  for (let s = 1; s <= 60; s++) {
    const B = BOSSES[s], dec = Math.floor((s - 1) / 10), a = B ? B[0] : (dec % 2) * 9 + (s - 1) % 10, t = B ? 2 : dec >> 1;
    MONS.push({ id: s, a, t, boss: !!B, name: B ? B[1] : ARCH[a][0][t], hue: s === 60 ? 222 : (ARCH[a][1] + (t === 1 ? 18 : 0)) % 360 });
  }
  MONS.push({ id: 61, a: 16, t: 2, boss: true, name: '버그 덩어리', hue: 305 }); // 진짜 최종 보스 (EX 스테이지)
  MONS.push({ id: 62, a: 16, t: 2, boss: true, name: '그림자 또잉이', hue: 270, shadow: true }); // 무한 150·200…스테이지 보스
  MONS.push({ id: 63, a: 8, t: 2, boss: true, name: '자정의 박쥐 왕', hue: 240 }); // 밤 12시 정각에 한 번

  const SPECIAL = [
    { hp: 4000, spd: 70, gold: 100, mon: 10 }, { hp: 12000, spd: 65, gold: 300, mon: 20 },
    { hp: 40000, spd: 60, gold: 500, mon: 30 }, { hp: 100000, spd: 56, gold: 800, mon: 40 },
    { hp: 280000, spd: 52, gold: 1200, mon: 50 },
  ];
  const SP_CD = 300; // 특수보스 단계별 쿨타임 (게임시간 초)

  // 직업 고유 강화 1~4: [이름, 설명, 기본비용]
  const UPG = [
    [['연속 베기', '베는 수 +1, 공격력 +20%', 300], ['처형', '체력 30% 이하 적에게 +25%, 공격력 +20%', 400], ['검기', '사거리 +6%', 300], ['방패 파쇄', '보호막 추가 피해 +15%', 350]],
    [['속사', '공속 +10%, 공격력 +10%', 250], ['관통 사격', '뒤에 있는 적 1마리 더 60% 피해', 500], ['매의 눈', '사거리 +6%', 300], ['강궁', '공격력 +15%', 350]],
    [['광역 확대', '폭발 범위 +12%', 300], ['연쇄 폭발', '12% 확률로 한 번 더 폭발(60%)', 450], ['마력 증폭', '폭발 주변 피해 +5%p', 350], ['고속 영창', '공속 +8%', 350]],
    [['급소', '치명타 확률 +5%', 250], ['치명상', '치명타 피해 +0.4배', 350], ['쾌속', '공속 +8%', 300], ['암살', '공격력 +15%', 350]],
    [['철갑탄', '1장갑·2회피·3보호막 무시, 4~5단계 피해 +20%', 400], ['저격 조준', '보스 피해 +12%', 300], ['대구경', '공격력 +15%', 350], ['급속 장전', '공속 +8%', 350]],
    [['기절 타격', '기절 확률 +4%', 250], ['진동파', '주변 피해 (반경 40+15×단계)', 500], ['강철 주먹', '공격력 +15%', 350], ['충격 증폭', '진동파 피해 +8%p', 300]],
    [['맹독', '독 피해 +25%', 250], ['산성 안개', '독이 주변으로 번짐 (반경 40+20×단계)', 500], ['지속 독', '독·둔화 지속 +0.3초', 300], ['마비 독', '둔화 +3%p', 300]],
    [['넓은 창날', '관통 폭 +10', 300], ['긴 창대', '사거리 +10%', 300], ['예리한 창끝', '공격력 +15%', 350], ['약점 노출', '취약 +3%p', 350]],
  ];
  const UP_STEP = [1, 2, 3.5, 5.5, 8];
  function upCost(g, j, k) {
    const lv = g.up[j][k], sm = lv < 5 ? UP_STEP[lv] : 8 + 1.5 * (lv - 4);
    return Math.max(1, Math.round(0.5 * (k ? 2.2 : 1) * (k ? UPG[j][k - 1][2] : 250) * sm / 120));
  }

  // 미션: combo = 판에 모으면 완료(재료 안 사라짐), cum = 누적 기록
  const all8 = (c, G) => c.every(r => r[G] > 0), gsum = (c, G) => c.reduce((s, r) => s + r[G], 0);
  const MISSIONS = [
    { id: 'c1', k: 'combo', n: '여덟 친구', d: '8직업 노멀 1마리씩', ok: c => all8(c, 0), rw: { gold: 300 } },
    { id: 'c2', k: 'combo', n: '노멀 부대', d: '노멀 15마리', ok: c => gsum(c, 0) >= 15, rw: { gold: 200 } },
    { id: 'c3', k: 'combo', n: '칼과 활', d: '커먼 검사 + 커먼 궁수', ok: c => c[0][1] && c[1][1], rw: { gems: 6 } },
    { id: 'c4', k: 'combo', n: '커먼 행진', d: '8직업 커먼 1마리씩', ok: c => all8(c, 1), rw: { gems: 15 } },
    { id: 'c5', k: 'combo', n: '마법 공방', d: '레어 마법사 + 레어 연금술사', ok: c => c[2][2] && c[6][2], rw: { gems: 9 } },
    { id: 'c6', k: 'combo', n: '그림자 듀오', d: '레어 도적 2마리', ok: c => c[3][2] >= 2, rw: { gold: 400 } },
    { id: 'c7', k: 'combo', n: '포병대', d: '레어 거너 2마리', ok: c => c[4][2] >= 2, rw: { gems: 12 } },
    { id: 'c8', k: 'combo', n: '레어 컬렉션', d: '레어 5마리', ok: c => gsum(c, 2) >= 5, rw: { gold: 500 } },
    { id: 'c9', k: 'combo', n: '도장 개업', d: '에픽 무도가 + 에픽 창병', ok: c => c[5][3] && c[7][3], rw: { gems: 15 } },
    { id: 'c10', k: 'combo', n: '에픽 삼총사', d: '에픽 3마리', ok: c => gsum(c, 3) >= 3, rw: { pick: 2 } },
    { id: 'c11', k: 'combo', n: '레어 무지개', d: '8직업 레어 1마리씩', ok: c => all8(c, 2), rw: { gold: 1000 } },
    { id: 'c12', k: 'combo', n: '황금빛 또잉이', d: '유니크 1마리', ok: c => gsum(c, 4) >= 1, rw: { gems: 30 } },
    { id: 'c13', k: 'combo', n: '황금 쌍둥이', d: '유니크 2마리', ok: c => gsum(c, 4) >= 2, rw: { gold: 1500 } },
    { id: 'c14', k: 'combo', n: '전설의 시작', d: '레전더리 1마리', ok: c => gsum(c, 5) >= 1, rw: { pick: 3, gems: 30 } },
    { id: 'c15', k: 'combo', n: '전설 둘', d: '레전더리 2마리', ok: c => gsum(c, 5) >= 2, rw: { gems: 60 } },
  ];
  [['kills', '처치', [150, 400, 800, 1200, 1700], [{ gold: 200 }, { gold: 400 }, { gold: 600 }, { gold: 800 }, { gold: 1000 }]],
    ['boss', '보스 처치', [1, 3, 6], [{ gems: 10 }, { gems: 20 }, { gems: 40 }]],
    ['draws', '뽑기', [30, 80, 150], [{ gems: 5 }, { gems: 10 }, { gems: 20 }]],
    ['merges', '합성', [10, 30, 60, 80], [{ gold: 200 }, { gold: 400 }, { gold: 600 }, { gold: 800 }]],
    ['ups', '강화 단계', [5, 15, 30, 50], [{ gold: 300 }, { gold: 600 }, { gold: 1000 }, { gold: 1500 }]],
    ['streak', '무누수 연속 스테이지', [10, 25, 40], [{ gems: 10 }, { gems: 25 }, { gems: 40 }]],
    ['sp', '특수보스 처치', [3, 8], [{ pick: 2 }, { pick: 3 }]],
  ].forEach(([key, n, goals, rws]) => goals.forEach((goal, i) =>
    MISSIONS.push({ id: key + goal, k: 'cum', n: n + ' ' + goal, d: n + ' ' + goal + '회 달성', key, goal, rw: rws[i] })));
  // 추가 조합 미션
  JOBS.forEach((J, j) => MISSIONS.push({ id: 'cj' + j, k: 'combo', n: J.n + ' 수련생', d: `${J.n} 커먼·레어·에픽 1마리씩`, ok: c => c[j][1] && c[j][2] && c[j][3], rw: { gems: 15 } }));
  MISSIONS.push(
    { id: 'c16', k: 'combo', n: '에픽 무지개', d: '8직업 에픽 1마리씩', ok: c => all8(c, 3), rw: { pick: 4 } },
    { id: 'c17', k: 'combo', n: '유니크 무지개', d: '8직업 유니크 1마리씩', ok: c => all8(c, 4), rw: { gems: 80 } },
    { id: 'c18', k: 'combo', n: '한 우물', d: '한 직업으로 노멀~레전더리 6등급 모두', ok: c => c.some(r => r.slice(0, 6).every(n => n > 0)), rw: { gems: 50 } },
    { id: 'c19', k: 'combo', n: '근접 부대', d: '레어 검사·무도가·창병 2마리씩', ok: c => c[0][2] >= 2 && c[5][2] >= 2 && c[7][2] >= 2, rw: { gold: 600 } },
    { id: 'c20', k: 'combo', n: '원거리 부대', d: '레어 궁수·마법사·거너 2마리씩', ok: c => c[1][2] >= 2 && c[2][2] >= 2 && c[4][2] >= 2, rw: { gold: 600 } },
    { id: 'c21', k: 'combo', n: '만석', d: '모든 칸 채우기', ok: c => c.reduce((a, r) => a + r.reduce((x, y) => x + y, 0), 0) >= NS, rw: { gold: 1000 } },
  );
  MISSIONS.push(
    { id: 'c22', k: 'combo', n: '레전더리 군단', d: '레전더리 5마리 동시에', ok: c => gsum(c, 5) >= 5, rw: { gems: 60 } },
    { id: 'c23', k: 'combo', n: '쌍둥이 전설', d: '같은 직업 레전더리 2마리', ok: c => c.some(r => r[5] >= 2), rw: { gems: 40 } },
    { id: 'c24', k: 'combo', n: '검은 형제', d: '검정 또잉이 2마리 동시에', ok: c => gsum(c, 6) >= 2, rw: { gems: 80 } },
    { id: 'c25', k: 'combo', n: '첫 다이아', d: '다이아 1마리 (같은 직업 레전더리 3마리 합성)', ok: c => gsum(c, 8) >= 1, rw: { gems: 60 } },
    { id: 'c26', k: 'combo', n: '다이아 콤비', d: '서로 다른 직업 다이아 2마리', ok: c => c.filter(r => r[8]).length >= 2, rw: { gems: 100 } },
    { id: 'c27', k: 'combo', n: '다이아 사천왕', d: '서로 다른 직업 다이아 4마리', ok: c => c.filter(r => r[8]).length >= 4, rw: { gems: 200 } },
    { id: 'c28', k: 'combo', n: '검정과 다이아', d: '검정 또잉이 + 다이아 동시에', ok: c => gsum(c, 6) && gsum(c, 8), rw: { gems: 120 } },
  );
  [[1, { gold: 2000 }], [3, { gems: 100 }], [6, { gems: 200 }]].forEach(([goal, rw]) =>
    MISSIONS.push({ id: 'mato' + goal, k: 'cum', n: '다이아 장인 ' + goal, d: '한 판에 다이아 ' + goal + '마리 만들기', key: 'mato', goal, rw }));
  // 도전 미션: 조건을 해내면 완료
  [['x1', '속전속결', '일반 웨이브를 시작 20초 안에 하나도 안 놓치고 전멸 (게임 시간)', g => g.st.quick, { gems: 10 }],
    ['x2', '보스 순삭', '보스를 등장 10초 안에 처치 (게임 시간)', g => g.st.bossFast, { gems: 20 }],
    ['x3', '부자 또잉이', '골드 5,000 모으기', g => g.gold >= 5000, { gems: 20 }],
    ['x4', '무강화', '강화 없이 30스테이지 넘기기', g => g.stage > 30 && !g.st.ups, { gold: 1500 }],
    ['x5', '철벽', '목숨을 하나도 안 잃고 30스테이지 넘기기', g => g.stage > 30 && g.lives === g.lives0, { pick: 3 }],
    ['x6', '다이어트', '또잉이를 20칸 넘게 채우지 않고 30스테이지 넘기기', g => g.stage > 30 && g.st.maxU <= 20, { pick: 4 }],
    ['x7', '짠돌이', '판매 없이 50스테이지 넘기기', g => g.stage > 50 && !g.st.sells, { gems: 40 }],
    ['x8', '보스 무패', '보스를 하나도 안 놓치고 50스테이지 넘기기', g => g.stage > 50 && !g.st.bossLeak, { gems: 40 }],
    ['x9', '특수보스 올킬', '한 판에 특수보스 1~5단계 모두 처치', g => [1, 2, 3, 4, 5].every(k => g.st['spk' + k]), { gems: 60 }],
    ['x10', '보석 부자', '보석 150개 모으기', g => g.gems >= 150, { gold: 1500 }],
    ['x11', '행운의 7,700', '골드를 정확히 7,700으로 맞추기', g => g.st.lucky, { gems: 30 }],
    ['x12', '강화 장인', '한 직업의 고유 강화 2개를 모두 5단계', g => g.up.some(r => r[1] >= 5 && r[2] >= 5), { gold: 2000 }],
    ['x13', '강화 달인', '한 직업의 고유 강화 3개를 모두 5단계(최대)', g => g.up.some(r => r.slice(1).filter(v => v >= UP_MAX).length >= 3), { gems: 100 }],
    ['x14', '강화 신', '한 직업의 고유 강화 4개를 모두 5단계(최대)', g => g.up.some(r => r.slice(1).every(v => v >= UP_MAX)), { gems: 300 }],
  ].forEach(([id, n, d, ok, rw]) => MISSIONS.push({ id, k: 'chal', n, d, ok, rw }));
  // 추가 누적 미션
  [[10, { gold: 300 }], [30, { gold: 800 }]].forEach(([goal, rw]) => MISSIONS.push({ id: 'sell' + goal, k: 'cum', n: '판매 ' + goal, d: '또잉이 ' + goal + '마리 판매', key: 'sells', goal, rw }));
  [5, 10, 20, 30, 50].forEach((gems, i) => MISSIONS.push({ id: 'spk' + (i + 1), k: 'cum', n: `특수보스 ${i + 1}단계 정복`, d: `특수보스 ${i + 1}단계 처치`, key: 'spk' + (i + 1), goal: 1, rw: { gems } }));
  [[70, { gems: 30 }], [80, { pick: 4 }], [100, { gems: 80 }], [150, { pick: 5 }]].forEach(([goal, rw]) =>
    MISSIONS.push({ id: 'inf' + goal, k: 'cum', inf: true, n: `무한 ${goal}스테이지`, d: `무한 모드 ${goal}스테이지 도달`, key: 'infSt', goal, rw }));
  // 자리 미션: 자리 번호(1~10, 9→1번·10→2번)가 담당 직업. 5단계를 차례로
  const seatJob = seat => (seat - 1) % 8;
  [[1, 7, { gold: 400 }], [2, 6, { gems: 20 }], [3, 4, { gold: 1000 }], [4, 2, { pick: 3 }], [5, 1, { gems: 80 }]].forEach(([G, need, rw], i) =>
    MISSIONS.push({ id: 's' + i, k: 'seat', n: '자리 미션 ' + (i + 1) + '단계', G, need, rw, prev: i ? 's' + (i - 1) : null }));
  // 숨은 미션: 달성 전엔 ??? 로만 보임
  [['h1', '기적의 생존', '목숨 1로 보스 처치', g => g.st.clutch, { pick: 4 }],
    ['h2', '아낌없이', '레전더리 판매하기', g => g.st.sellLeg, { gems: 40 }],
    ['h3', '외골수', '판에 같은 직업 노멀만 8마리 이상', (g, c) => c.some(r => r[0] >= 8 && r[0] === g.slots.filter(Boolean).length), { gold: 800 }],
    ['h4', '비밀 커맨드', '숨겨진 커맨드 입력', g => g.st.konami, { gems: 20 }],
    ['h8', '황금 사냥꾼', '황금 몬스터 처치', g => g.st.golden, { gems: 30 }],
    ['h5', '검은 계약', '히든 직업 열기', g => g.st.hidden, { gems: 50 }],
    ['h6', '반짝반짝', '반짝 또잉이 뽑기', g => g.st.shiny, { gems: 30 }],
    ['h7', '뚝심', '합성 없이 10스테이지 넘기기', g => g.stage > 10 && !g.st.merges, { gold: 1000 }],
    ['h9', '밤의 수호자', '밤 맵에서 30스테이지 넘기기', g => g.night && g.stage > 30, { gems: 30 }],
    ['h10', '쓰담쓰담', '시작 화면에서 또잉이를 10번 쓰다듬고 게임 시작', g => g.pets >= 10, { gems: 20 }],
    ['h11', '가짜를 찾아라', '가짜 또잉이 처치', g => g.st.fake, { gems: 30 }],
    ['h12', '무지개 너머', '무지개 또잉이 만들기', g => g.st.rainbow, { gems: 100 }],
    ['h13', '소원을 말해봐', '한 판에 별똥별 5개 잡기', g => g.st.stars >= 5, { gems: 30 }],
    ['h14', '유령 사냥꾼', '한 판에 반딧불 유령 5마리 처치', g => g.st.ghost >= 5, { gems: 30 }],
    ['h15', '자정의 사냥꾼', '자정의 박쥐 왕 처치', g => g.st.midKill, { gems: 50 }],
    ['h16', '다이아 올스타', '8직업 다이아 1마리씩 동시에', (g, c) => all8(c, 8), { gems: 500 }],
  ].forEach(([id, n, d, ok, rw]) => MISSIONS.push({ id, k: 'secret', n, d, ok, rw }));

  // 웨이브 카드: 보스 스테이지를 넘길 때마다 3장 중 1장. 등급 c 일반 / r 희귀 / l 전설 / x 도박(위험+보상)
  // job 카드는 직업이 무작위로 붙음. ok(g)가 false면 그 카드는 안 나옴. f가 글자를 돌려주면 결과 알림에 붙임
  const RAR = { c: '일반', r: '희귀', l: '전설', x: '도박' }, RAR_W = [['c', 60], ['r', 22], ['x', 13], ['l', 5]];
  const B = g => g.buff;
  const CARDS = [
    { r: 'c', i: '⚔️', n: () => '모두 강하게', d: () => '모든 또잉이 공격력 +8%', f: g => { B(g).dmg += 0.08; } },
    { r: 'c', i: '💪', job: 1, n: j => JOBS[j].n + ' 특훈', d: j => JOBS[j].n + ' 공격력 +25%', f: (g, j) => { B(g).jd[j] += 0.25; } },
    { r: 'c', i: '⚡', job: 1, n: j => JOBS[j].n + ' 속공', d: j => JOBS[j].n + ' 공격 속도 +15%', f: (g, j) => { B(g).jr[j] += 0.15; } },
    { r: 'c', i: '🔭', n: () => '멀리 보기', d: () => '모든 또잉이 사거리 +8%', f: g => { B(g).r += 0.08; } },
    { r: 'c', i: '❤️', n: () => '튼튼한 정원', d: () => '목숨 +5', f: g => { g.lives += 5; g.lives0 += 5; } },
    { r: 'c', i: '🩹', n: () => '보스 약화', d: () => '다음 보스 체력·보호막 −20%', ok: g => !g.bossCut, f: g => { g.bossCut = 1; } },
    { r: 'c', i: '💰', n: () => '용돈', d: () => '골드 +1,000', f: g => { g.gold += 1000; } },
    { r: 'c', i: '💎', n: () => '보석 주머니', d: () => '보석 +30', f: g => { g.gems += 30; } },
    { r: 'c', i: '🍀', n: () => '대박 예감', d: () => '랜덤 합성 두 등급 상승 확률 +10% (최대 40%)', ok: g => B(g).jump < 0.3, f: g => { B(g).jump = Math.min(0.3, B(g).jump + 0.1); } },
    { r: 'c', i: '🎯', n: () => '급소 찌르기', d: () => '도적 치명타 확률 +10%', f: g => { B(g).crit += 0.1; } },
    { r: 'c', i: '🧪', n: () => '진한 독', d: () => '연금술사 독 피해 +40%', f: g => { B(g).poison += 0.4; } },
    { r: 'c', i: '💥', n: () => '큰 폭발', d: () => '마법사 폭발 범위 +20%', f: g => { B(g).rad += 0.2; } },
    { r: 'c', i: '🔨', n: () => '묵직한 주먹', d: () => '무도가 기절 확률 +8%', f: g => { B(g).stun += 0.08; } },
    { r: 'c', i: '🛡️', n: () => '갑옷 뚫기', d: () => '장갑 몬스터가 막는 피해 절반', ok: g => !B(g).armorHalf, f: g => { B(g).armorHalf = 1; } },
    { r: 'c', i: '🔵', n: () => '보호막 깨기', d: () => '보호막에 주는 피해 +30%', f: g => { B(g).shDmg += 0.3; } },
    { r: 'c', i: '⏳', n: () => '여유', d: () => '웨이브 대기시간 +5초 (최대 +15초)', ok: g => B(g).wait < 15, f: g => { B(g).wait += 5; } },
    { r: 'c', i: '🧲', n: () => '이자', d: () => '스테이지 클리어 골드 +100', f: g => { B(g).interest += 100; } },
    { r: 'c', i: '🎫', n: () => '뽑기 할인권', d: () => '다음 뽑기 30번은 80골드', f: g => { B(g).cheap += 30; } },
    { r: 'r', i: '🎟️', n: () => '에픽 초대장', d: () => '선택시민(에픽) 1번', f: g => { g.picks.push(3); } },
    { r: 'r', i: '🌟', n: () => '전설의 힘', d: () => '레전더리(와 히든의 레전더리 공격) 공격력 +20%', f: g => { B(g).leg += 0.2; } },
    { r: 'r', i: '⭐', n: () => '승급권', d: () => '판에서 가장 높은 등급(레전더리 아래) 또잉이 1마리가 한 등급 위로', ok: g => g.slots.some(u => u && u.g < 5),
      f: g => { let i = -1; g.slots.forEach((u, x) => { if (u && u.g < 5 && (i < 0 || u.g > g.slots[i].g)) i = x; }); const u = g.slots[i]; u.g++; u.cd = 0; ev(g, 'merge', { i, G: u.g }); return GRADES[u.g].n + ' ' + JOBS[u.j].n + '(으)로!'; } },
    { r: 'r', i: '🔁', n: () => '아껴 쓰기', d: () => '합성할 때 10% 확률로 재료 1마리를 돌려받음 (최대 30%)', ok: g => B(g).refund < 0.3, f: g => { B(g).refund += 0.1; } },
    { r: 'r', i: '👑', n: () => '특수보스 단골', d: () => '특수보스 대기시간 −30%', ok: g => B(g).spCd > 0.4, f: g => { B(g).spCd *= 0.7; } },
    { r: 'r', i: '🩸', n: () => '처형', d: () => '체력 10% 이하인 일반 몬스터는 바로 쓰러짐', ok: g => !B(g).exec, f: g => { B(g).exec = 1; } },
    { r: 'r', i: '❄️', n: () => '냉기 정원', d: () => '모든 몬스터 이동속도 −8% (최대 −24%)', ok: g => B(g).slow < 0.24, f: g => { B(g).slow += 0.08; } },
    { r: 'l', i: '🔥', n: () => '각성', d: () => '모든 또잉이 공격력 +30%', f: g => { B(g).dmg += 0.3; } },
    { r: 'l', i: '🖤', n: () => '검은 할인', d: () => '검정 또잉이 대가 목숨 −3 (무한 모드는 0)', ok: g => B(g).hidDisc < (g.o.mode ? 1 : 6), f: g => { B(g).hidDisc += 3; } },
    { r: 'l', i: '🧿', n: () => '행운의 날', d: () => '반짝 또잉이·황금 몬스터 확률 2배', ok: g => !B(g).luck, f: g => { B(g).luck = 1; } },
    { r: 'l', i: '👯', n: () => '쌍둥이 합성', d: () => '다음 같은 합성 결과가 2마리', f: g => { B(g).twin++; } },
    { r: 'x', i: '😈', n: () => '악마의 거래', d: () => '목숨 −10 · 모든 공격력 +25%', ok: g => g.lives > 15, f: g => { g.lives -= 10; B(g).dmg += 0.25; } },
    { r: 'x', i: '🎲', n: () => '모 아니면 도', d: () => '50%: 레전더리 선택시민 · 50%: 꽝', f: g => { if (g.rng() < 0.5) { g.picks.push(5); return '🎉 당첨! 레전더리'; } return '💨 꽝…'; } },
    { r: 'x', i: '💸', n: () => '빚쟁이', d: () => '지금 골드 +3,000 · 다음 10스테이지는 클리어 골드 0', ok: g => !B(g).debt, f: g => { g.gold += 3000; B(g).debt = 10; } },
    { r: 'x', i: '🏃', n: () => '폭주', d: () => '몬스터 이동속도 +10% · 클리어 골드 2배 (이번 판 내내)', ok: g => !B(g).rush, f: g => { B(g).rush = 1; } },
    { r: 'x', i: '💘', job: 1, n: j => JOBS[j].n + ' 편애', d: j => JOBS[j].n + ' 공격력 +50% · 다른 직업 −10%', f: (g, j) => { B(g).jd = B(g).jd.map((v, x) => v + (x === j ? 0.5 : -0.1)); } },
  ];
  const SET_JOB = c => CARDS[c.k].job ? c.j : -1; // 직업 카드 3장 → 세트 효과
  function offerCards(g) {
    const pick = [];
    for (let n = 0; n < 3; n++) {
      let x = g.rng() * 100, r = 'c';
      for (const [k, w] of RAR_W) { if (x < w) { r = k; break; } x -= w; }
      let pool = CARDS.map((C, k) => k).filter(k => CARDS[k].r === r && !pick.includes(k) && (!CARDS[k].ok || CARDS[k].ok(g)));
      if (!pool.length) pool = CARDS.map((C, k) => k).filter(k => CARDS[k].r === 'c' && !pick.includes(k) && (!CARDS[k].ok || CARDS[k].ok(g)));
      pick.push(pool[Math.floor(g.rng() * pool.length)]);
    }
    g.cards = pick.map(k => ({ k, j: rndJob(g) })); g.cardsN++;
    ev(g, 'cards');
  }
  const cardText = c => { const C = CARDS[c.k]; return { i: C.i, n: C.n(c.j), d: C.d(c.j), r: C.r, rn: RAR[C.r] }; };
  function chooseCard(g, n) {
    const c = g.cards && g.cards[n];
    if (!c || g.over) return false;
    const msg = CARDS[c.k].f(g, c.j); g.cards = null; g.st.cardsUsed++; g.cardLog.push(c);
    const t = cardText(c);
    ev(g, 'card', { r: t.r }); toast(g, `${t.i} ${t.n}: ${msg || t.d}`);
    const j = SET_JOB(c);
    if (j >= 0 && !B(g).setDone[j] && g.cardLog.filter(x => SET_JOB(x) === j).length >= 3) {
      B(g).setDone[j] = 1; B(g).jd[j] += 0.3; ev(g, 'cardSet', { j }); toast(g, `🔗 세트 효과! ${JOBS[j].n} 카드 3장 → ${JOBS[j].n} 공격력 +30%`);
    }
    return true;
  }
  // 다시 뽑기: 보석 10, 판당 3번
  function rerollCards(g) {
    if (!g.cards || g.over || g.rerolls <= 0) return false;
    if (g.gems < 10) { toast(g, '보석이 부족해요'); return false; }
    g.gems -= 10; g.rerolls--; offerCards(g);
    return true;
  }

  // 날씨: 10스테이지마다 바뀜. wseed가 같으면(단체전) 모두 같은 날씨
  const WEATHER = {
    clear: { i: '☀️', n: '맑음', d: '특별한 효과 없음' },
    rain: { i: '🌧️', n: '비', d: '마법사 폭발 범위 +10% · 연금술사 독 −20%' },
    snow: { i: '🌨️', n: '눈', d: '몬스터 이동속도 −8%' },
    fog: { i: '🌫️', n: '안개', d: '모든 사거리 −10% (거너 제외)' },
    wind: { i: '🌬️', n: '바람', d: '몬스터 이동속도가 20초마다 −15%~+15% 오르내려요' },
    storm: { i: '⛈️', n: '뇌우', d: '비 효과 + 12초마다 번개가 몬스터를 때려요 (일반 몬스터 체력 30%, 보스 5%)' },
  };
  const WX_W = [['clear', 35], ['rain', 20], ['fog', 15], ['wind', 15], ['storm', 15]];
  function weatherAt(g, s) {
    const blk = Math.floor((s - 1) / 10);
    let x = rngMaker(g.wseed + blk * 7919)() * 100, w = 'clear';
    for (const [k, v] of WX_W) { if (x < v) { w = k; break; } x -= v; }
    return w === 'rain' && g.o.winter ? 'snow' : w;
  }
  const weather = g => weatherAt(g, Math.min(g.stage, g.N === Infinity ? g.stage : g.N));
  const wet = g => { const w = weather(g); return w === 'rain' || w === 'storm'; };
  const gust = g => weather(g) === 'wind' ? 0.15 * Math.sin(g.time / 20 * Math.PI * 2) : 0;
  const wxSpd = g => { const w = weather(g); return w === 'snow' ? 0.92 : 1 + gust(g); };

  // 보스 기술: 몬스터 번호별, cd초마다. 특수보스는 기술 없음
  const BOSS_SK = {
    10: { n: '젤리 분열', d: '6초마다 작은 젤리 2마리를 떨어뜨려요', cd: 6, f: (g, e) => minions(g, e, 1, 2, 0.05) },
    20: { n: '부하 소환', d: '8초마다 버그 병정 3마리를 불러요', cd: 8, f: (g, e) => minions(g, e, 25, 3, 0.04) },
    30: { n: '순간이동', d: '7초마다 앞으로 순간이동해요', cd: 7, f: (g, e) => { if (e.d + 220 < L - 500) e.d += 220; } },
    40: { n: '흡혈', d: '5초마다 체력 6% 회복 (독에 걸리면 못 해요)', cd: 5, f: (g, e) => { if (e.poT <= 0) e.hp = Math.min(e.max, e.hp + e.max * 0.06); } },
    50: { n: '돌 껍질', d: '10초마다 체력 20%만큼 보호막을 둘러요', cd: 10, f: (g, e) => { e.sh = Math.min(e.max * 0.5, e.sh + e.max * 0.2); e.shMax = Math.max(e.shMax, e.sh); } },
    60: { n: '블루스크린', d: '9초마다 또잉이 3마리를 2.5초 멈춰요', cd: 9, f: g => freeze(g, 3) },
  };
  BOSS_SK[61] = BOSS_SK[62] = BOSS_SK[60]; BOSS_SK[63] = BOSS_SK[40];
  function minions(g, e, mon, n, pct) {
    for (let k = 0; k < n; k++) {
      const c = spawnE(g, { mon, boss: false, last: false, hp: e.max * pct, sh: 0, spd: 130 * DIFFS[g.o.diff].spd, tr: {} }, { wave: e.wave });
      c.d = Math.max(0, e.d - 18 * (k + 1)); [c.x, c.y] = posAt(c.d);
    }
  }
  function freeze(g, n) {
    const us = g.slots.map((u, i) => u ? i : -1).filter(i => i >= 0);
    for (let k = 0; k < n && us.length; k++) { const i = us.splice(Math.floor(g.rng() * us.length), 1)[0]; g.slots[i].frz = 2.5; ev(g, 'frozen', { i }); }
  }

  // ---------- 스테이지 (특성은 스테이지 번호로 고정 시드 → 모두에게 같음) ----------
  // 60 이후(일반 모드 150까지·무한 모드 계속): 체력 ×1.03/스테이지, 10스테이지마다 특성 +1·속도 +3%, 몬스터는 ★단계로 반복
  const INF_BOSS = [10, 20, 30, 40, 50, 60];
  function buildStage(di, hpPct, s, inf, night) {
    const D = DIFFS[di], N = inf ? Infinity : D.st, over = Math.max(0, s - 60);
    const bossMon = { 10: 10, 20: 20, 30: 30, 40: 40, 50: 50, 60: 60 };
    const r = rngMaker(9001 + s * 7919), boss = s % 10 === 0, last = s === N;
    let hp = 150 * Math.pow(1.1, s - over - 1) * Math.pow(1.03, over) * D.m * hpPct / 100;
    const pool = boss ? ['shield', 'regen', 'armor', 'split', 'rage', 'evade'] : Object.keys(TRAITS);
    for (let i = pool.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [pool[i], pool[k]] = [pool[k], pool[i]]; }
    const want = over ? (boss ? 2 : 3) + Math.floor(over / 10)
      : s <= 9 ? 0 : boss ? (s < 30 ? 1 : 2) : s < 30 ? 1 : s < 50 ? 2 : (r() < 0.5 ? 2 : 3);
    const tr = {};
    let body = false; // 질주·거구·무리는 하나만
    for (const t of pool) {
      if (Object.keys(tr).length >= want) break;
      const isBody = t === 'fast' || t === 'giant' || t === 'swarm';
      if (isBody && body) continue;
      tr[t] = 1; body = body || isBody;
    }
    if (boss) hp *= 14 * (1 + s / 60) * (last ? 0.34 : 0.65);
    if (boss && night) hp *= 1.25; // 보름달
    const shadow = !!inf && boss && s >= 150 && s % 50 === 0;
    if (shadow) hp *= 1.5;
    else hp *= tr.giant ? 1.8 : tr.fast ? 0.7 : tr.swarm ? 0.55 : 1;
    const spdM = Math.min(2, 1 + 0.03 * Math.floor(over / 10));
    return {
      s, boss, last, tr, hp, shadow, sh: tr.shield ? hp * (boss ? 0.5 : 0.6) : 0, star: Math.floor((s - 1) / 60),
      mon: shadow ? 62 : boss ? (over ? INF_BOSS[(s / 10 - 7) % 6] : bossMon[s]) : s <= 60 ? s : (Math.floor((s - 61) / 10) % 6) * 10 + (s - 1) % 10 + 1,
      count: boss ? 1 : Math.round((s <= 30 ? 20 : 24) * (tr.swarm ? 1.7 : 1)),
      spd: (boss ? 62 : 130 * (tr.fast ? 1.45 : 1) * (tr.giant ? 0.68 : 1)) * spdM * D.spd,
      gap: tr.swarm ? 0.39 : 0.65,
    };
  }
  function stageOf(g, s) {
    if (g.exStage && s === g.exStage.s) return g.exStage;
    while (g.stages.length < s) g.stages.push(buildStage(g.o.diff, g.o.hpPct, g.stages.length + 1, g.o.mode, g.night));
    return g.stages[s - 1];
  }

  // ---------- 상태 ----------
  function create(opt) {
    const o = Object.assign({ night: false, xmas: false, winter: false, diff: 1, mode: 0, gold0: 1500, goldStage: 500, wait: 10, hpPct: 100, speed: 2, test: false, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 }, opt);
    const g = {
      o, night: !!o.night, rng: rngMaker(o.seed), stages: [], N: o.mode ? Infinity : DIFFS[o.diff].st, exStage: null, trueEnd: false, hidOffered: false,
      stage: 1, phase: 'wait', timer: o.wait, speed: o.speed, time: 0,
      gold: o.gold0, gems: 0, lives: o.mode ? 99 : DIFFS[o.diff].lv, lives0: o.mode ? 99 : DIFFS[o.diff].lv, // 무한 모드는 목숨 99
      slots: new Array(NS).fill(null), en: [], toSpawn: 0, spawnT: 0, cur: null,
      buff: { dmg: 0, r: 0, jump: 0, jd: JOBS.map(() => 0), jr: JOBS.map(() => 0), crit: 0, poison: 0, rad: 0, stun: 0, armorHalf: 0, shDmg: 0, wait: 0, interest: 0, cheap: 0,
        leg: 0, refund: 0, spCd: 1, exec: 0, slow: 0, hidDisc: 0, luck: 0, twin: 0, debt: 0, rush: 0, setDone: JOBS.map(() => 0) },
      cards: null, cardsN: 0, cardLog: [], rerolls: 3, bossCut: 0, xmas: !!o.xmas, wseed: (o.wseed != null ? o.wseed : Math.imul(o.seed, 2654435761)) >>> 0,
      mascJ: o.seed % 8, mascT: 40, boltT: 12, mapId: M.id, bless: [], shop: null, potT: 0,
      uid: 1, eid: 1, up: JOBS.map(() => [0, 0, 0, 0, 0]), picks: [], spCd: [0, 0, 0, 0, 0], auto: false, autoT: 0, mT: 0,
      st: { kills: 0, boss: 0, draws: 0, merges: 0, ups: 0, streak: 0, sp: 0, clutch: 0, sellLeg: 0, konami: 0, hidden: 0, shiny: 0, golden: 0, sells: 0, quick: 0, bossFast: 0, infSt: 0, spk1: 0, spk2: 0, spk3: 0, spk4: 0, spk5: 0, maxU: 0, bossLeak: 0, lucky: 0, fake: 0, rainbow: 0, mato: 0, shadow: 0, ghost: 0, stars: 0, midnight: 0, midKill: 0, gifts: 0, cardsUsed: 0 }, leaked: false,
      mdone: {}, mready: {}, dps: [], ev: [], over: null, seen: {}, fishS: 0, gq: [], gqN: [], gqT: 0,
    };
    blessSlots(g);
    return g;
  }
  function blessSlots(g) { // 판마다 무작위 3칸, 같은 wseed면 같은 칸
    const r = rngMaker(g.wseed ^ 0x9e3779b9);
    while (g.bless.length < 3) { const i = Math.floor(r() * NS); if (!g.bless.includes(i)) g.bless.push(i); }
  }
  const ev = (g, t, o) => g.ev.push(Object.assign({ t }, o));
  const toast = (g, msg) => ev(g, 'toast', { msg });
  const rndJob = g => Math.floor(g.rng() * JOBS.length);

  // 🏪 떠돌이 상인: 7스테이지마다 와서 다음 웨이브가 끝날 때까지 있음. 가격은 20의 배수(잭팟 맞추기 가능하게)
  const SHOP = [
    { i: '❤️', n: '약초', d: '목숨 +3 (처음 목숨까지)', p: 600, ok: g => g.lives < g.lives0, f: g => { g.lives = Math.min(g.lives0, g.lives + 3); } },
    { i: '🎁', n: '수상한 상자', d: '무작위 에픽 또잉이 1마리', p: 1500, ok: g => g.slots.some(u => !u), f: g => { const i = place(g, rndJob(g), 3); ev(g, 'merge', { i, G: 3 }); } },
    { i: '🧪', n: '힘의 물약', d: '30초 동안 모든 공격력 +30%', p: 800, ok: g => g.potT <= 0, f: g => { g.potT = 30; } },
    { i: '💎', n: '보석 꾸러미', d: '보석 +20', p: 1000, f: g => { g.gems += 20; } },
    { i: '🎟️', n: '레어 초대장', d: '선택시민(레어) 1번', p: 700, f: g => { g.picks.push(2); } },
    { i: '⏱️', n: '모래시계', d: '특수보스 대기시간 모두 초기화', p: 500, ok: g => g.spCd.some(x => x > 0), f: g => { g.spCd = g.spCd.map(() => 0); } },
    { i: '🃏', n: '카드 한 장', d: '웨이브 카드를 지금 한 번 더 골라요', p: 2000, ok: g => !g.cards, f: g => offerCards(g) },
    { i: '🧾', n: '빚 탕감', d: '빚쟁이 카드의 남은 빚을 없애요', p: 1000, ok: g => g.buff.debt > 0, f: g => { g.buff.debt = 0; } },
    { i: '✨', n: '반짝 가루', d: '다음 뽑기 1번은 반짝 또잉이', p: 1200, ok: g => !g.buff.nextShiny, f: g => { g.buff.nextShiny = 1; } },
  ];
  function openShop(g) {
    const ks = SHOP.map((_, k) => k).filter(k => !SHOP[k].ok || SHOP[k].ok(g)), items = [];
    while (items.length < 3 && ks.length) items.push({ k: ks.splice(Math.floor(g.rng() * ks.length), 1)[0], sold: false });
    g.shop = { s: g.stage, items }; ev(g, 'merchant'); toast(g, '🏪 떠돌이 상인이 왔어요! 다음 웨이브가 끝날 때까지 있어요');
  }
  function buy(g, n) {
    const it = g.shop && g.shop.items[n], S = it && SHOP[it.k];
    if (!S || it.sold || g.over) return false;
    if (S.ok && !S.ok(g)) { toast(g, '지금은 쓸 수 없는 물건이에요'); return false; }
    if (g.gold < S.p) { toast(g, '골드가 부족해요'); return false; }
    g.gold -= S.p; it.sold = true; S.f(g); g.st.buys = (g.st.buys || 0) + 1;
    ev(g, 'buy'); toast(g, `${S.i} ${S.n} 구입!`);
    return true;
  }
  function place(g, j, G, at) {
    const i = at != null && !g.slots[at] ? at : ORDER.find(k => !g.slots[k]);
    if (i == null) return -1;
    g.slots[i] = { id: g.uid++, j, g: G, cd: 0, dmg: 0, kl: 0 };
    return i;
  }

  const drawCost = g => g.buff.cheap > 0 ? 80 : 100; // 할인권 카드면 80 (골드는 늘 20의 배수)
  function draw(g, quiet) {
    if (g.over) return false;
    const cost = drawCost(g);
    if (g.gold < cost) { if (!quiet) toast(g, '골드가 부족해요'); return false; }
    const i = place(g, rndJob(g), 0);
    if (i < 0) { if (!quiet) toast(g, '칸이 가득 찼어요'); return false; }
    g.gold -= cost; g.st.draws++; if (g.buff.cheap > 0) g.buff.cheap--;
    if (g.buff.nextShiny ? !(g.buff.nextShiny = 0) : g.rng() < 0.01 * (g.buff.luck ? 2 : 1)) { g.slots[i].shiny = true; g.st.shiny++; ev(g, 'shiny', { i }); toast(g, '✨ 반짝 또잉이! 합성 재료로 쓰면 한 등급 더 올라가요'); }
    const r = g.rng(), gem = r < 0.75 ? 1 : r < 0.95 ? 2 : 3;
    g.gems += gem; ev(g, 'draw', { i, gem });
    return true;
  }
  function draw10(g) {
    let n = 0; while (n < 10 && draw(g, n > 0)) n++;
    return n;
  }

  function mergeSame(g, i, quiet) {
    const u = g.slots[i];
    if (u && u.g === 6) return mergeRainbow(g, i, quiet);
    if (u && u.g === 5) return mergeMato(g, i, quiet);
    if (!u || u.g >= 5) return false;
    const k = g.slots.findIndex((v, x) => v && x !== i && v.j === u.j && v.g === u.g);
    if (k < 0) { if (!quiet) toast(g, '같은 직업·같은 등급이 하나 더 필요해요'); return false; }
    const G = Math.min(5, u.g + 1 + (u.shiny || g.slots[k].shiny ? 1 : 0)); // 반짝이 섞이면 한 등급 더
    g.slots[k] = null; g.slots[i] = null; place(g, rndJob(g), G, i);
    g.st.merges++; ev(g, 'merge', { i, G, quiet });
    if (g.buff.twin > 0) { g.buff.twin--; const t = place(g, rndJob(g), G); if (t >= 0) { ev(g, 'merge', { i: t, G }); toast(g, '👯 쌍둥이 합성! ' + GRADES[G].n + ' 하나 더'); } }
    refund(g, u);
    return true;
  }
  function refund(g, u) { // 아껴 쓰기 카드: 재료 1마리 돌려받기
    if (g.buff.refund && g.rng() < g.buff.refund && place(g, u.j, u.g) >= 0) toast(g, '🔁 아껴 쓰기: 재료 1마리를 돌려받았어요');
  }
  function mergeRainbow(g, i, quiet) {
    const ks = g.slots.map((v, x) => v && x !== i && v.g === 6 ? x : -1).filter(x => x >= 0).slice(0, 2);
    if (ks.length < 2) { if (!quiet) toast(g, '검정 또잉이 3마리가 있어야 무지개 또잉이가 돼요'); return false; }
    for (const x of ks.concat(i)) g.slots[x] = null;
    place(g, 0, 7, i);
    g.st.merges++; g.st.rainbow++; ev(g, 'merge', { i, G: 7 }); ev(g, 'rainbow', { i });
    toast(g, '🌈 무지개 또잉이 탄생!');
    return true;
  }
  function mergeMato(g, i, quiet) { // 같은 직업 레전더리 3마리 → 그 직업 다이아
    const u = g.slots[i], ks = g.slots.map((v, x) => v && x !== i && v.j === u.j && v.g === 5 ? x : -1).filter(x => x >= 0).slice(0, 2);
    if (ks.length < 2) { if (!quiet) toast(g, `${JOBS[u.j].n} 레전더리 3마리가 있어야 다이아 ${JOBS[u.j].n}(이)가 돼요`); return false; }
    for (const x of ks.concat(i)) g.slots[x] = null;
    place(g, u.j, 8, i);
    g.st.merges++; g.st.mato++; ev(g, 'merge', { i, G: 8 }); ev(g, 'mato', { i, j: u.j });
    toast(g, `💎 다이아 ${JOBS[u.j].n} 탄생! 다이아 스킬: ${MATO_SK[u.j][0]}`);
    return true;
  }
  function mergeRandom(g, i) {
    const u = g.slots[i];
    if (!u || u.g >= 5) return false;
    const cand = []; g.slots.forEach((v, x) => { if (v && x !== i && v.g === u.g) cand.push(x); });
    if (cand.length < 2) { toast(g, '같은 등급 3마리가 필요해요'); return false; }
    const cnt = {}; cand.forEach(x => { const j = g.slots[x].j; cnt[j] = (cnt[j] || 0) + 1; });
    cand.sort((a, b) => cnt[g.slots[a].j] - cnt[g.slots[b].j]); // 같은 합성에 덜 쓸모 있는 것부터 소모
    const shiny = u.shiny || g.slots[cand[0]].shiny || g.slots[cand[1]].shiny;
    g.slots[cand[0]] = g.slots[cand[1]] = g.slots[i] = null;
    const jump = u.g <= 3 && g.rng() < 0.1 + g.buff.jump, G = Math.min(5, u.g + (jump ? 2 : 1) + (shiny ? 1 : 0));
    place(g, rndJob(g), G, i);
    g.st.merges++; ev(g, 'merge', { i, G, jump });
    refund(g, u);
    if (jump) toast(g, '대박! 두 등급 상승 → ' + GRADES[G].n);
    return true;
  }
  function mergeAll(g) {
    let n = 0;
    for (let G = 0; G < 5; G++) {
      for (;;) {
        const i = g.slots.findIndex((u, x) => u && u.g === G && g.slots.some((v, y) => v && y !== x && v.j === u.j && v.g === G));
        if (i < 0) break;
        mergeSame(g, i, true); n++;
      }
    }
    return n;
  }
  function sell(g, i) {
    const u = g.slots[i]; if (!u) return 0;
    const v = sellVal(u);
    if (u.g === 5) g.st.sellLeg = 1;
    g.st.sells++;
    g.slots[i] = null; g.gold += v; ev(g, 'sell', { i, v });
    return v;
  }
  function swap(g, a, b) { [g.slots[a], g.slots[b]] = [g.slots[b], g.slots[a]]; }

  // 히든 직업: 다이아 8직업 1마리씩 소모 + 목숨 10(무한 모드 1, 검은 할인 있으면 0) → 검정 또잉이 (목숨이 대가 이하면 불가)
  const hidCost = g => g.o.mode ? (g.buff.hidDisc ? 0 : 1) : Math.max(1, 10 - g.buff.hidDisc);
  const canHidden = g => !g.over && g.lives > hidCost(g) && JOBS.every((_, j) => g.slots.some(u => u && u.j === j && u.g === 8));
  function unlockHidden(g) {
    if (!canHidden(g)) { toast(g, g.lives <= hidCost(g) ? `목숨이 ${hidCost(g)}보다 많아야 열 수 있어요` : '8직업 다이아가 1마리씩 필요해요'); return false; }
    let at = -1;
    for (let j = 0; j < JOBS.length; j++) { const i = g.slots.findIndex(u => u && u.j === j && u.g === 8); if (at < 0) at = i; g.slots[i] = null; }
    place(g, 0, 6, at);
    g.lives -= hidCost(g); g.st.hidden++; ev(g, 'hidden', { i: at });
    return true;
  }
  // 비밀 커맨드: 1 '또잉' 보석 30 · 2 '마또' 골드 500 · 4 '랜타디' 공짜 뽑기 10번 · 8 '보스' 특수보스 쿨타임 초기화. 각각 판당 1번 (입력 감지는 UI)
  function secret(g, k) {
    if (g.over || ![1, 2, 4, 8].includes(k) || (g.st.konami & k)) return false;
    g.st.konami |= k;
    if (k === 1) g.gems += 30;
    else if (k === 2) g.gold += 500;
    else if (k === 4) { for (let n = 0; n < 10; n++) { const c = drawCost(g); g.gold += c; if (!draw(g, true)) { g.gold -= c; break; } } }
    else g.spCd = g.spCd.map(() => 0);
    ev(g, 'secret', { k });
    return true;
  }

  function star(g) { // 밤 별똥별을 클릭: 보석 5, 한 판에 5개째면 소원 (유니크 선택시민 / 보석 50 / 골드 2,000 중 하나)
    if (g.over || !g.night) return false;
    g.gems += 5; g.st.stars++; ev(g, 'star');
    if (g.st.stars === 5) {
      const k = Math.floor(g.rng() * 3);
      if (k === 0) g.picks.push(4); else if (k === 1) g.gems += 50; else g.gold += 2000;
      ev(g, 'wish', { k }); toast(g, '🌠 소원이 이뤄졌어요! ' + ['유니크 선택시민', '보석 +50', '골드 +2,000'][k]);
    }
    return true;
  }
  // 자정의 박쥐 왕: 실제 시계가 밤 12시 정각일 때 UI가 부름. 판당 1번, 지금 스테이지 보스급 체력, 놓쳐도 목숨 그대로
  function midnight(g) {
    if (g.over || !g.night || g.st.midnight) return false;
    const S = stageOf(g, g.stage), D = DIFFS[g.o.diff];
    const hp = S.boss ? S.hp : S.hp / (S.tr.giant ? 1.8 : S.tr.fast ? 0.7 : S.tr.swarm ? 0.55 : 1) * 10;
    spawnE(g, { mon: 63, boss: true, last: false, hp, sh: 0, spd: 60 * D.spd, tr: {} }, { wave: false, midnight: true });
    g.st.midnight = 1; ev(g, 'special'); toast(g, '🕛 자정이에요… 자정의 박쥐 왕이 나타났어요! (놓쳐도 목숨은 그대로)');
    return true;
  }
  // 보석 사기: 골드 500 → 보석 10, 언제든 (20의 배수라 잭팟 맞추기 유지)
  const GEM_BUY = [500, 10];
  function buyGems(g) {
    if (g.over) return false;
    if (g.gold < GEM_BUY[0]) { toast(g, '골드가 부족해요'); return false; }
    g.gold -= GEM_BUY[0]; g.gems += GEM_BUY[1];
    return true;
  }
  function upgrade(g, j, k) {
    if (k > 0 && g.up[j][k] >= UP_MAX) { toast(g, '최대 단계예요'); return false; }
    const c = upCost(g, j, k);
    if (g.gems < c) { toast(g, '보석이 부족해요'); return false; }
    g.gems -= c; g.up[j][k]++; g.st.ups++; ev(g, 'up', { j, k });
    return true;
  }
  function pick(g, j) {
    if (!g.picks.length) return false;
    if (place(g, j, g.picks[0]) < 0) { toast(g, '칸이 가득 찼어요. 한 칸 비워 주세요'); return false; }
    ev(g, 'merge', { G: g.picks.shift() });
    return true;
  }
  function summonSpecial(g, k) {
    if (g.over) return false;
    if (g.spCd[k] > 0) { toast(g, '아직 쿨타임이에요'); return false; }
    const S = SPECIAL[k], D = DIFFS[g.o.diff], hp = S.hp * D.m * g.o.hpPct / 100;
    spawnE(g, { mon: S.mon, boss: true, last: false, hp, sh: 0, spd: S.spd * D.spd, tr: {} }, { special: k + 1, wave: false });
    g.spCd[k] = SP_CD * g.buff.spCd; ev(g, 'special', { k });
    return true;
  }

  // ---------- 유닛 능력치 (등급·강화 반영) ----------
  const T4 = (G, a, b, base = 1) => G === 4 ? a : G === 5 ? b : base;
  function ustat(g, u, i) {
    const J = JOBS[u.j], mato = u.g === 8, G = mato ? 5 : u.g, [a, b, c, d = 0, e = 0] = g.up[u.j];
    const s = { dmg: J.dmg * Math.pow(2.4, G) * (1 + 0.15 * a), rate: J.as, r: J.r };
    switch (u.j) {
      case 0: s.n = [3, 3, 3, 3, 4, 6][G] + b; s.dmg *= (1 + 0.2 * b) * (1 + 0.2 * c); s.r *= T4(G, 1.15, 1.3);
        s.shB = [0.2, 0.3, 0.45, 0.65, 0.9, 1.3][G]; s.exec = 0.25 * c; break;
      case 1: s.n = T4(G, 2, 3); s.r *= T4(G, 1.08, 1.15); s.rate *= 1 + 0.1 * b; s.dmg *= 1 + 0.1 * b; s.pierce = c; break;
      case 2: s.rad = T4(G, 140, 170, 110) * (1 + 0.12 * b); s.splash = T4(G, 0.85, 1, 0.7); s.chain = 0.12 * c; break;
      case 3: s.crit = T4(G, 0.32, 0.45, 0.2) + 0.05 * b; s.cm = T4(G, 3.2, 4, 2.5) + 0.4 * c; s.r *= T4(G, 1.1, 1.2); break;
      case 4: s.noArmor = G >= 4 || b >= 1; s.noEvade = G >= 4 || b >= 2; s.noShield = G === 5 || b >= 3;
        s.dmg *= 1 + 0.2 * Math.max(0, b - 3); s.bossM = 1 + 0.12 * c; s.line = G === 5; break;
      case 5: s.stun = [0.07, 0.09, 0.12, 0.15, 0.2, 0.27][G] + 0.04 * b;
        s.waveR = (G === 4 ? 60 : G === 5 ? 95 : c ? 40 : 0) + 15 * c; s.waveP = T4(G, 0.4, 0.6, 0.4); s.waveStun = G === 5; break;
      case 6: s.poison = [0.85, 0.95, 1.05, 1.15, 1.35, 1.6][G] * (1 + 0.25 * b); s.slow = [0.8, 0.75, 0.7, 0.65, 0.58, 0.5][G];
        s.pdur = G === 5 ? 3 : 2.5; s.spread = (G === 4 ? 60 : G === 5 ? 100 : c ? 40 : 0) + 20 * c; s.splashHit = G === 5;
        s.r *= T4(G, 1.1, 1.2); break;
      case 7: s.w = T4(G, 52, 62, 40) + 10 * b; s.vuln = [0.08, 0.12, 0.17, 0.22, 0.29, 0.38][G]; s.both = G === 5;
        s.r *= T4(G, 1.2, 1.4) * (1 + 0.1 * c); break;
    }
    switch (u.j) { // 고유 3·4
      case 0: s.r *= 1 + 0.06 * d; s.shB += 0.15 * e; break;
      case 1: s.r *= 1 + 0.06 * d; s.dmg *= 1 + 0.15 * e; break;
      case 2: s.splash += 0.05 * d; s.rate *= 1 + 0.08 * e; break;
      case 3: s.rate *= 1 + 0.08 * d; s.dmg *= 1 + 0.15 * e; break;
      case 4: s.dmg *= 1 + 0.15 * d; s.rate *= 1 + 0.08 * e; break;
      case 5: s.dmg *= 1 + 0.15 * d; s.waveP += 0.08 * e; break;
      case 6: s.pdur += 0.3 * d; s.slow = Math.max(0.2, s.slow - 0.03 * e); break;
      case 7: s.dmg *= 1 + 0.15 * d; s.vuln += 0.03 * e; break;
    }
    if ((g.night || M.lit) && i != null && LIT[i]) s.r *= 1.1;
    if (i != null && g.bless.includes(i)) s.dmg *= 1.2; // ✨ 축복 칸
    if (g.potT > 0) s.dmg *= 1.3; // 🧪 힘의 물약
    s.dmg *= 1 + g.buff.dmg + g.buff.jd[u.j]; s.rate *= 1 + g.buff.jr[u.j]; s.r *= 1 + g.buff.r; // 웨이브 카드
    if (G === 5) s.dmg *= 1 + g.buff.leg;
    if (u.j === 2) s.rad *= (1 + g.buff.rad) * (wet(g) ? 1.1 : 1);
    if (u.j === 3) s.crit += g.buff.crit;
    if (u.j === 5) s.stun += g.buff.stun;
    if (u.j === 6) s.poison *= (1 + g.buff.poison) * (wet(g) ? 0.8 : 1);
    if (weather(g) === 'fog' && s.r < 2000) s.r *= 0.9;
    if (mato) {
      s.dmg *= MATO_MUL; s.r = FAR; s.mato = true;
      switch (u.j) {
        case 0: s.n *= 2; s.exec += 0.5; break;
        case 1: s.rain = 4; break;
        case 2: s.rad *= 1.6; s.chain = 1; break;
        case 3: s.dbl = true; s.crit += 0.2; break;
        case 4: s.rate *= 1.3; s.bossM *= 1.5; break;
        case 5: s.waveR = (s.waveR || 60) * 2; s.waveStun = true; s.stun += 0.1; break;
        case 6: s.poison *= 1.5; s.spread = (s.spread || 40) * 3; break;
        case 7: s.w *= 1.5; s.vuln += 0.2; break;
      }
    }
    return s;
  }

  // ---------- 전투 ----------
  function spawnE(g, S, o) {
    const [x, y] = posAt(0);
    const e = {
      id: g.eid++, mon: S.mon, boss: S.boss, last: S.last, d: 0, x, y, hp: S.hp, max: S.hp, sh: S.sh, shMax: S.sh,
      spd: S.spd, tr: S.tr, rad: S.ex || S.shadow ? 48 : S.boss ? 40 : S.tr.giant ? 28 : 22, wave: true, special: 0, ex: !!S.ex, shadow: !!S.shadow,
      t0: g.time, stunT: 0, immT: 0, poT: 0, poD: 0, poSrc: null, slT: 0, slM: 1, vuT: 0, vuM: 0, dead: false,
    };
    Object.assign(e, o);
    g.en.push(e);
    return e;
  }

  // 새 몬스터 3종: 웨이브 몹 하나가 바뀜 [그림 몬스터 번호, 처음 나올 때 안내]
  const NEWMOB = {
    slime: [1, '🟢 분열 슬라임 등장! 잡으면 작게 두 번 갈라져요'],
    heal: [2, '🍄 치유 버섯 등장! 3초마다 주변 몬스터 체력을 채워요 (독에 걸린 몬스터는 못 채움) · 잡으면 +100골드'],
    inv: [7, '🌫️ 투명 유령 등장! 4초 중 1.5초는 투명해서 안 맞아요 · 잡으면 보석 +5'],
  };
  function newMob(g, e) {
    const k = Object.keys(NEWMOB)[Math.floor(g.rng() * 3)];
    e.mon = NEWMOB[k][0]; e[k] = k === 'slime' ? 2 : 1; // 슬라임 숫자 = 남은 분열 횟수
    if (!g.seen[k]) { g.seen[k] = 1; toast(g, NEWMOB[k][1]); }
  }
  const invHid = (g, e) => !!e.inv && (g.time - e.t0) % 4 >= 2.5;

  function hit(g, e, a, o, src) {
    if (e.dead || a <= 0 || invHid(g, e)) return;
    if (e.tr.evade && !o.noEvade && g.rng() < 0.25) return;
    if (e.tr.armor && !o.noArmor) a = Math.max(a * 0.25, a - (8 + 1.8 * g.stage) * (g.buff.armorHalf ? 0.5 : 1));
    if (e.vuT > 0) a *= 1 + e.vuM;
    const rl = g.o.res && g.o.res[e.mon]; if (rl) a *= 1 + RES_B[rl];
    if (o.bossM && e.boss) a *= o.bossM;
    let dealt = a;
    if (e.sh > 0 && !o.noShield) {
      const f = (o.pierce ? 0.5 : 1) * (1 + (o.shB || 0)) * (1 + g.buff.shDmg), s = a * f;
      if (s <= e.sh) { e.sh -= s; if (src) src.dmg += a; return; }
      a -= e.sh / f; e.sh = 0;
    }
    e.hp -= a;
    if (g.buff.exec && !e.boss && e.hp > 0 && e.hp < e.max * 0.1) e.hp = 0; // 처형 카드
    if (src) src.dmg += dealt;
    if (e.hp <= 0) kill(g, e, src);
  }

  function kill(g, e, src) {
    e.dead = true; e.hp = 0;
    g.st.kills++; if (src) src.kl++;
    ev(g, 'kill', { x: e.x, y: e.y, boss: e.boss, mon: e.mon, v: e.golden ? 'golden' : e.fake ? 'fake' : e.ghost ? 'ghost' : e.gift ? 'gift' : e.slime != null ? 'slime' : e.heal ? 'heal' : e.inv ? 'inv' : e.grudge ? 'grudge' : '' });
    if (e.grudge) { const gd = 100 * e.grudge; g.gold += gd; ev(g, 'grudgeKill', { x: e.x, y: e.y, lv: e.grudge }); ev(g, 'bonus', { x: e.x, y: e.y, s: '😡 +' + gd + ' 💰' }); }
    if (e.heal) { g.gold += 100; ev(g, 'bonus', { x: e.x, y: e.y, s: '+100 💰' }); }
    if (e.inv) { g.gems += 5; ev(g, 'bonus', { x: e.x, y: e.y, s: '💎+5' }); }
    if (e.slime > 0) for (let k = 0; k < 2; k++) {
      const tr = Object.assign({}, e.tr); delete tr.split;
      const c = spawnE(g, { mon: e.mon, boss: false, last: false, hp: e.max * 0.35, sh: 0, spd: e.spd * 1.1, tr }, { wave: e.wave, slime: e.slime - 1 });
      c.d = Math.max(0, e.d - k * 14); c.rad = e.rad * 0.78; [c.x, c.y] = posAt(c.d);
    }
    if (e.golden) { g.gold += 1000; g.st.golden++; ev(g, 'golden', { x: e.x, y: e.y }); toast(g, '💰 황금 몬스터 처치! +1000골드'); }
    if (e.fake) { g.picks.push(5); g.st.fake++; ev(g, 'fake', { x: e.x, y: e.y }); toast(g, '👻 가짜 또잉이를 잡았어요! 레전더리 선택시민 1번'); }
    if (e.gift) { // 🎁 선물상자: 골드 500 / 보석 20 / 에픽 선택시민 중 하나
      const k = Math.floor(g.rng() * 3); g.st.gifts++;
      if (k === 0) g.gold += 500; else if (k === 1) g.gems += 20; else g.picks.push(3);
      ev(g, 'gift', { x: e.x, y: e.y }); toast(g, '🎁 선물상자! ' + ['골드 +500', '보석 +20', '선택시민(에픽)'][k]);
    }
    if (e.ghost) { g.gems += 10; g.st.ghost++; ev(g, 'ghost', { x: e.x, y: e.y }); toast(g, '🦉 반딧불 유령 처치! 보석 +10'); }
    if (e.shadow) { g.st.shadow++; ev(g, 'shadow'); toast(g, '🌑 그림자 또잉이 처치!!'); }
    if (e.midnight) { g.gems += 50; g.st.midKill = 1; ev(g, 'midnight'); toast(g, '🧛 자정의 박쥐 왕 처치! 보석 +50'); }
    else if (e.special) {
      const S = SPECIAL[e.special - 1];
      g.gold += S.gold; g.st.sp++; g.st['spk' + e.special]++; toast(g, '특수보스 ' + e.special + '단계 처치! +' + S.gold + '골드');
    } else if (e.boss) {
      g.st.boss++;
      if (g.lives === 1) g.st.clutch = 1;
      if (g.time - e.t0 <= 10) g.st.bossFast = 1;
      if (e.ex) { g.trueEnd = true; toast(g, '진짜 최종 보스 처치!!'); }
      const G = Math.min(5, Math.floor(g.stage / 10)); // 10→커먼 … 50→레전더리, 무한 모드 60부터 계속 레전더리
      if (G >= 1 && g.stage < g.N) {
        g.picks.push(G); if (g.night) g.picks.push(G);
        toast(g, g.night ? '🌕 보름달 보스 처치! 선택시민(' + GRADES[G].n + ') 2번' : '보스 처치! 선택시민(' + GRADES[G].n + ')을 골라요');
      }
    }
    if (e.tr.split) {
      const n = e.boss ? 5 : 2, tr = Object.assign({}, e.tr); delete tr.split;
      for (let k = 0; k < n; k++) {
        const hp = e.max * (e.boss ? 0.04 : 0.3), c = spawnE(g, { mon: e.mon, boss: false, last: false, hp, sh: 0, spd: (e.boss ? 130 : e.spd) * 1.15, tr }, { wave: e.wave });
        c.d = Math.max(0, e.d - k * 14); c.rad = 16; [c.x, c.y] = posAt(c.d);
      }
    }
  }

  function stunTry(g, e, p) {
    if (e.dead || e.stunT > 0 || e.immT > 0 || g.rng() >= p) return;
    e.stunT = e.boss ? 0.2 + 0.5 * g.rng() : 0.5 + 0.5 * g.rng();
  }
  function poison(e, s, src) {
    if (e.dead) return;
    const dps = s.dmg * s.poison;
    if (e.poT <= 0 || dps >= e.poD) { e.poD = dps; e.poSrc = src; }
    e.poT = s.pdur;
    const m = e.boss ? Math.min(1, s.slow + 0.15) : s.slow;
    e.slM = e.slT > 0 ? Math.min(e.slM, m) : m; e.slT = s.pdur;
  }
  const near = (g, x, y, r, skip) => g.en.filter(e => !e.dead && e !== skip && (e.x - x) ** 2 + (e.y - y) ** 2 <= (r + e.rad) ** 2);
  // (x,y)에서 (dx,dy) 방향 직선 위의 적. t0~t1 범위, 폭 w
  function onLine(g, x, y, dx, dy, t0, t1, w) {
    return g.en.filter(e => {
      if (e.dead) return false;
      const px = e.x - x, py = e.y - y, t = px * dx + py * dy;
      return t >= t0 && t <= t1 && Math.abs(px * dy - py * dx) <= w / 2 + e.rad;
    });
  }

  // jj·G로 다른 직업/등급처럼 공격 가능 (히든 = 8직업 레전더리 공격 × HID_MUL). 피해 기록은 u에
  function attack(g, u, i, jj = u.j, G = u.g, mul = 1) {
    const [x, y] = SLOTS[i], s = ustat(g, { j: jj, g: G }, i);
    s.dmg *= mul; if (u.g >= 6) s.r = FAR; // 히든·무지개·다이아는 모든 공격이 맵 전체 사거리
    let tg = null, inR = null;
    if (jj === 4) {
      let best = -1;
      for (const e of g.en) if (!e.dead && !invHid(g, e) && e.hp + e.sh > best) { best = e.hp + e.sh; tg = e; }
    } else {
      inR = g.en.filter(e => !e.dead && !invHid(g, e) && (e.x - x) ** 2 + (e.y - y) ** 2 <= (s.r + e.rad) ** 2).sort((a, b) => b.d - a.d);
      tg = inR[0];
    }
    if (!tg) return false;
    const E = { i, j: jj, G, x, y, tx: tg.x, ty: tg.y };
    switch (jj) {
      case 0: {
        const ts = inR.slice(0, s.n); E.pts = ts.map(e => [e.x, e.y]);
        for (const e of ts) hit(g, e, s.dmg * (e.hp < e.max * 0.3 ? 1 + s.exec : 1), { shB: s.shB }, u);
        break;
      }
      case 1: {
        const ts = inR.slice(0, s.n); E.pts = ts.map(e => [e.x, e.y]);
        for (const e of ts) hit(g, e, s.dmg, {}, u);
        for (const e of inR.slice(s.n, s.n + s.pierce)) hit(g, e, s.dmg * 0.6, {}, u);
        if (s.rain && (u.rn = (u.rn || 0) + 1) % s.rain === 0) { E.rain = true; for (const e of inR) if (!e.dead) hit(g, e, s.dmg, {}, u); } // 🏹 화살비
        break;
      }
      case 2: {
        E.rad = s.rad;
        const boom = (m) => { hit(g, tg, s.dmg * m, {}, u); for (const e of near(g, E.tx, E.ty, s.rad, tg)) hit(g, e, s.dmg * s.splash * m, {}, u); };
        boom(1); if (s.chain && g.rng() < s.chain) { boom(0.6); E.chain = true; }
        break;
      }
      case 3: {
        for (let k = s.dbl ? 2 : 1; k > 0 && !tg.dead; k--) { const cr = g.rng() < s.crit; E.crit = E.crit || cr; hit(g, tg, s.dmg * (cr ? s.cm : 1), {}, u); }
        break;
      }
      case 4: {
        const o = { noArmor: s.noArmor, noEvade: s.noEvade, noShield: s.noShield, bossM: s.bossM };
        if (s.line) {
          const len = Math.hypot(tg.x - x, tg.y - y) || 1, dx = (tg.x - x) / len, dy = (tg.y - y) / len;
          E.line = [x, y, x + dx * 2600, y + dy * 2600, 30];
          for (const e of onLine(g, x, y, dx, dy, 0, 2600, 30)) hit(g, e, s.dmg, o, u);
        } else hit(g, tg, s.dmg, o, u);
        break;
      }
      case 5: {
        hit(g, tg, s.dmg, {}, u); stunTry(g, tg, s.stun);
        if (s.waveR) {
          E.rad = s.waveR;
          for (const e of near(g, E.tx, E.ty, s.waveR, tg)) { hit(g, e, s.dmg * s.waveP, {}, u); if (s.waveStun) stunTry(g, e, s.stun); }
        }
        break;
      }
      case 6: {
        hit(g, tg, s.dmg, {}, u); poison(tg, s, u);
        if (s.spread) {
          E.rad = s.spread;
          for (const e of near(g, E.tx, E.ty, s.spread, tg)) { poison(e, s, u); if (s.splashHit) hit(g, e, s.dmg * 0.5, {}, u); }
        }
        break;
      }
      case 7: {
        const len = Math.hypot(tg.x - x, tg.y - y) || 1, dx = (tg.x - x) / len, dy = (tg.y - y) / len, R = s.r;
        E.line = [x - (s.both ? dx * R : 0), y - (s.both ? dy * R : 0), x + dx * R, y + dy * R, s.w];
        for (const e of onLine(g, x, y, dx, dy, s.both ? -R : 0, R, s.w)) {
          hit(g, e, s.dmg, { pierce: true }, u);
          if (!e.dead) { e.vuM = e.vuT > 0 ? Math.max(e.vuM, s.vuln) : s.vuln; e.vuT = 3; }
        }
        break;
      }
    }
    ev(g, 'atk', E);
    return true;
  }

  function leak(g, e) {
    e.dead = true;
    if (e.special) { toast(g, '특수보스가 빠져나갔어요 (목숨은 그대로)'); return; }
    if (e.ex) { toast(g, '진짜 최종 보스가 빠져나갔어요… (클리어는 인정)'); return; }
    if (e.golden) { toast(g, '황금 몬스터가 도망갔어요'); return; }
    if (e.fake) { toast(g, '가짜 또잉이가 도망갔어요'); return; }
    if (e.ghost || e.gift) return; // 반딧불 유령·선물상자는 조용히 사라짐
    if (e.midnight) { toast(g, '자정의 박쥐 왕이 날아갔어요 (목숨은 그대로)'); return; }
    if (e.boss) g.st.bossLeak++;
    else if ((e.grudge || 0) < 3 && g.gqN.length < 5) { // 😡 놓친 몬스터는 다음 웨이브에 더 세져서 다시 옴 (최대 3단계, 웨이브당 5마리)
      const tr = Object.assign({}, e.tr); delete tr.split;
      g.gqN.push({ mon: e.mon, hp: e.max * 1.5, spd: e.spd * 1.1, tr, lv: (e.grudge || 0) + 1 });
    }
    g.lives -= e.boss ? 10 : 1; g.leaked = true;
    ev(g, 'leak', { boss: e.boss });
    if (e.boss && e.last) end(g, 'lose');
    else if (g.lives <= 0) { g.lives = 0; end(g, 'lose'); }
  }
  function end(g, r) { if (!g.over) { g.over = r; ev(g, r); } }

  function startWave(g) {
    const S = stageOf(g, g.stage);
    g.cur = S; g.toSpawn = S.count; g.spawnT = 0; g.phase = 'wave'; g.leaked = false; g.waveT0 = g.time;
    g.gq = g.gqN; g.gqN = []; g.gqT = 2;
    if (g.gq.length) toast(g, `😡 지난 웨이브에 놓친 몬스터 ${g.gq.length}마리가 더 세져서 복수하러 와요! (잡으면 보너스 골드)`);
    if (g.shop && g.stage > g.shop.s) { g.shop = null; ev(g, 'merchantLeave'); toast(g, '🏪 상인이 떠났어요'); }
    ev(g, 'wave', { s: g.stage, boss: S.boss });
  }
  function clearWave(g) {
    const gain = g.buff.debt > 0 ? 0 : (g.o.goldStage + g.buff.interest) * (g.buff.rush ? 2 : 1);
    if (g.buff.debt > 0) g.buff.debt--;
    g.gold += gain;
    if (g.cur && !g.cur.boss && !g.leaked && g.time - g.waveT0 <= 20) g.st.quick = 1;
    g.st.streak = g.leaked ? 0 : g.st.streak + 1;
    g.dps = [];
    g.slots.forEach(u => { if (u && (u.dmg || u.kl)) g.dps.push({ j: u.j, G: u.g, dmg: u.dmg, kl: u.kl }); if (u) u.dmg = u.kl = 0; });
    g.dps.sort((a, b) => b.dmg - a.dmg);
    ev(g, 'clear', { s: g.stage, gold: gain });
    if (g.stage >= g.N && !g.exStage && g.lives === g.lives0) { // 목숨을 하나도 안 잃고 마지막까지 → 진짜 최종 보스
      const L = stageOf(g, g.N), hp = L.hp * 2.5;
      g.exStage = { s: g.N + 1, boss: true, last: false, ex: true, tr: { shield: 1, regen: 1, armor: 1 }, hp, sh: hp * 0.5, star: 0, mon: 61, count: 1, spd: 55, gap: 0.65 };
      g.stage++; g.phase = 'wait'; g.timer = g.o.wait + g.buff.wait;
      ev(g, 'extra'); toast(g, '목숨을 하나도 잃지 않았어요… 진짜 최종 보스가 깨어납니다!');
    } else if (g.stage >= g.N) end(g, 'win');
    else {
      g.stage++; g.phase = 'wait'; g.timer = g.o.wait + g.buff.wait; if (g.o.mode) g.st.infSt = g.stage; if (g.cur && g.cur.boss) offerCards(g);
      if (g.stage % 10 === 1) { const w = WEATHER[weather(g)]; ev(g, 'weather'); toast(g, `${w.i} 날씨가 바뀌었어요: ${w.n} — ${w.d}`); }
      if ((g.stage - 1) % 7 === 0) openShop(g);
    }
  }

  function counts(g) {
    const c = JOBS.map(() => GRADES.map(() => 0));
    for (const u of g.slots) if (u) c[u.j][u.g]++;
    return c;
  }
  function rewardText(rw) {
    const p = [];
    if (rw.gold) p.push(rw.gold + '골드'); if (rw.gems) p.push('보석 ' + rw.gems);
    if (rw.pick != null) p.push('선택시민(' + GRADES[rw.pick].n + ')');
    return p.join(' + ');
  }
  // 달성하면 mready(받기 대기) → 플레이어가 받기를 눌러야 보상(mdone)
  const reached = (g, id) => g.mdone[id] || g.mready[id];
  function checkMissions(g) {
    const c = counts(g);
    for (const m of MISSIONS) {
      if (reached(g, m.id)) continue;
      if (m.k === 'seat') {
        if (!g.o.seat || (m.prev && !reached(g, m.prev)) || c[seatJob(g.o.seat)][m.G] < m.need) continue;
      } else if (m.k === 'secret' || m.k === 'chal' ? !m.ok(g, c) : m.k === 'combo' ? !m.ok(c) : g.st[m.key] < m.goal) continue;
      g.mready[m.id] = 1;
      ev(g, 'mission', { m });
      toast(g, '미션 달성: ' + m.n + ' → 미션 칸에서 [받기]');
    }
  }
  function claim(g, id) {
    const m = MISSIONS.find(x => x.id === id);
    if (!m || !g.mready[id] || g.over) return false;
    delete g.mready[id]; g.mdone[id] = 1;
    g.gold += m.rw.gold || 0; g.gems += m.rw.gems || 0;
    if (m.rw.pick != null) g.picks.push(m.rw.pick);
    ev(g, 'claim', { m });
    return true;
  }
  const claimAll = g => Object.keys(g.mready).filter(id => claim(g, id)).length;

  function step(g, dt) {
    if (g.over) return;
    g.time += dt;
    const spOn = g.en.some(e => e.special && !e.dead);
    if (g.phase === 'wait' && !spOn) { g.timer -= dt / g.speed; if (g.timer <= 0) startWave(g); } // 대기는 화면 초 기준
    if (g.toSpawn > 0) {
      g.spawnT -= dt;
      if (g.spawnT <= 0) {
        const e = spawnE(g, g.cur);
        if (g.cur.boss && g.bossCut) { g.bossCut = 0; e.hp *= 0.8; e.max *= 0.8; e.sh *= 0.8; e.shMax *= 0.8; toast(g, '🩹 보스 약화 카드 적용: 체력 −20%'); }
        if (!g.cur.boss && g.rng() < 0.01 * (g.buff.luck ? 2 : 1)) { e.golden = true; e.spd *= 1.8; ev(g, 'goldenSpawn'); toast(g, '💰 황금 몬스터 등장! 도망가기 전에 잡아요'); }
        else if (g.night && !g.cur.boss && g.rng() < 0.02) { e.ghost = true; }
        else if (g.xmas && !g.cur.boss && g.rng() < 0.03) { e.gift = true; }
        else if (!g.cur.boss && g.stage >= 5 && g.rng() < 0.045) newMob(g, e);
        else if (!g.cur.boss && g.rng() < 0.001) { e.fake = true; e.fj = rndJob(g); e.spd *= 1.5; ev(g, 'goldenSpawn'); toast(g, '👻 또잉이…? 가짜 또잉이가 나타났어요! 잡으면 레전더리'); }
        g.toSpawn--; g.spawnT += g.cur.gap;
      }
    }
    if (g.phase === 'wave' && g.gq.length && (g.gqT -= dt) <= 0) {
      const q = g.gq.shift(); g.gqT = 1.5;
      const e = spawnE(g, { mon: q.mon, boss: false, last: false, hp: q.hp, sh: 0, spd: q.spd, tr: q.tr }, { grudge: q.lv }); e.rad = 22 + 4 * q.lv;
    }
    const spdM = M.spd * (1 - g.buff.slow) * (g.buff.rush ? 1.1 : 1) * wxSpd(g);
    for (const e of g.en) {
      if (e.dead) continue;
      if (e.stunT > 0) { e.stunT -= dt; if (e.stunT <= 0) e.immT = 0.5; } else if (e.immT > 0) e.immT -= dt;
      if (e.slT > 0) e.slT -= dt;
      if (e.vuT > 0) e.vuT -= dt;
      if (e.poT > 0) { e.poT -= dt; hit(g, e, e.poD * dt, { noEvade: 1, noArmor: 1 }, e.poSrc); if (e.dead) continue; }
      else if (e.tr.regen && e.hp < e.max) e.hp = Math.min(e.max, e.hp + e.max * 0.025 * dt);
      if (e.stunT <= 0) e.d += e.spd * (e.slT > 0 ? e.slM : 1) * (e.tr.rage && e.hp < e.max * 0.5 ? 1.6 : 1) * (inZG(e.x, e.y) ? ZG_SPD : 1) * spdM * dt;
      const sk = e.boss && !e.special && BOSS_SK[e.mon];
      if (sk && (e.skT = (e.skT || 0) + dt) >= sk.cd) { e.skT = 0; sk.f(g, e); ev(g, 'bossSkill', { x: e.x, y: e.y, n: sk.n }); }
      if (e.heal && (e.hlT = (e.hlT || 0) + dt) >= 3) { // 🍄 치유 버섯
        e.hlT = 0; ev(g, 'heal', { x: e.x, y: e.y });
        for (const o of near(g, e.x, e.y, 170)) if (!o.boss && o.poT <= 0) o.hp = Math.min(o.max, o.hp + o.max * 0.15);
      }
      if (e.d >= L) { leak(g, e); if (g.over) return; continue; }
      [e.x, e.y] = posAt(e.d);
    }
    for (let i = 0; i < NS; i++) {
      const u = g.slots[i]; if (!u) continue;
      if (u.frz > 0) { u.frz -= dt; continue; } // 블루스크린에 멈춤
      if (u.g === 6 || u.g === 7) { // 히든·무지개: 8직업 레전더리 공격을 각자 쿨타임으로 모두
        if (!u.cds) u.cds = JOBS.map(() => 0);
        for (let jj = 0; jj < JOBS.length; jj++) {
          u.cds[jj] -= dt;
          if (u.cds[jj] <= 0) u.cds[jj] = attack(g, u, i, jj, 5, u.g === 7 ? RAIN_MUL : HID_MUL) ? u.cds[jj] + 1 / ustat(g, { j: jj, g: 5 }).rate : 0;
        }
        continue;
      }
      u.cd -= dt;
      if (u.cd <= 0) u.cd = attack(g, u, i) ? u.cd + 1 / ustat(g, u).rate : 0;
    }
    if (g.en.some(e => e.dead)) g.en = g.en.filter(e => !e.dead);
    if (g.phase === 'wave' && g.toSpawn === 0 && !g.gq.length && !g.en.some(e => e.wave)) clearWave(g);
    for (let k = 0; k < 5; k++) if (g.spCd[k] > 0) g.spCd[k] -= dt;
    if (weather(g) === 'storm' && (g.boltT -= dt) <= 0) { // ⛈️ 번개
      g.boltT = 12;
      const ts = g.en.filter(e => !e.dead && !e.special && !e.midnight);
      if (ts.length) { const e = ts[Math.floor(g.rng() * ts.length)]; ev(g, 'bolt', { x: e.x, y: e.y }); hit(g, e, e.max * (e.boss ? 0.05 : 0.3), { noArmor: 1, noEvade: 1 }, null); }
    }
    if (g.potT > 0) g.potT -= dt;
    if ((g.mascT -= dt) <= 0) { g.mascT = 40 + g.rng() * 20; g.gold += 60; ev(g, 'mascot'); } // 🐾 마스코트가 주워 온 골드
    if (g.gold === 7700 && !g.st.lucky) { // 잭팟: 골드가 정확히 7,700 (골드는 늘 20의 배수라 맞출 수 있음)
      g.st.lucky = 1; g.gold += 7700; ev(g, 'jackpot'); toast(g, '🎰 잭팟!! 골드가 정확히 7,700 → +7,700골드');
    }
    if (g.auto && (g.autoT -= dt) <= 0) { g.autoT = 1; if (mergeAll(g)) ev(g, 'merge', { quiet: true }); }
    if ((g.mT -= dt) <= 0) {
      g.mT = 0.5; g.st.maxU = Math.max(g.st.maxU, g.slots.filter(Boolean).length); checkMissions(g);
      if (!g.hidOffered && canHidden(g)) { g.hidOffered = true; ev(g, 'hiddenOffer'); } // 판당 한 번만 물어봄
    }
  }

  // 멀티 관전용 판 압축: 칸마다 1글자(chr(48+직업×9+등급), 빈칸 '.'), 적 1마리 4글자(몬스터, 거리/4 상·하위 6비트, 체력 0~15)
  const ch = v => String.fromCharCode(48 + v);
  function snap(g) {
    const u = g.slots.map(s => s ? ch(s.j * 9 + s.g) : '.').join('');
    let e = '';
    for (const x of g.en.slice(0, 80)) {
      const q = Math.min(4095, Math.round(x.d / 4));
      e += ch(x.mon) + ch(q >> 6) + ch(q & 63) + ch(Math.max(0, Math.min(15, Math.round(x.hp / x.max * 15))));
    }
    return { u, e };
  }
  function unsnap(s) {
    const units = [...(s.u || '')].map(c => c === '.' ? null : { j: Math.floor((c.charCodeAt(0) - 48) / 9), g: (c.charCodeAt(0) - 48) % 9 });
    const en = [], e = s.e || '';
    for (let k = 0; k + 3 < e.length; k += 4) {
      const v = i => e.charCodeAt(k + i) - 48;
      en.push({ mon: v(0), d: ((v(1) << 6) | v(2)) * 4, hp: v(3) / 15 });
    }
    return { units, en };
  }

  // 🎣 연못 낚시: 연못 있는 맵에서 스테이지마다 1번. q = 화면 미니게임 결과 (0 놓침, 1 성공, 2 완벽)
  // [그림, 이름, 보상, 성공 가중치, 완벽 가중치, 밤에만] — miss 빼고 모두 도감에 들어감 (순서 = 도감 순서)
  const FISH = {
    miss: ['💨', '놓쳤어요…', {}, 0, 0],
    boot: ['👢', '낡은 장화', {}, 10, 0], can: ['🥫', '빈 깡통', {}, 6, 0],
    shrimp: ['🦐', '새우', { gold: 60 }, 16, 8], carp: ['🐟', '붕어', { gold: 100 }, 20, 14], crab: ['🦀', '꽃게', { gold: 140 }, 12, 12],
    shell: ['🐚', '반짝 조개', { gems: 5 }, 12, 12], puffer: ['🐡', '복어', { gold: 200 }, 9, 12], trop: ['🐠', '열대어', { gold: 300 }, 7, 12],
    squid: ['🦑', '달빛 오징어', { gems: 10 }, 6, 8, 1], octo: ['🐙', '문어', { gold: 400 }, 4, 9], turtle: ['🐢', '꼬마 거북', { gems: 15 }, 2, 6],
    gold: ['🌟', '황금 물고기', { gold: 1000, gems: 20 }, 1, 5], whale: ['🐳', '아기 고래', { gold: 2000, gems: 30 }, 0.3, 2],
  };
  const hasPond = () => M.DECO.some(d => d[2] === 'P');
  function fish(g, q) {
    if (g.over || !hasPond() || g.fishS === g.stage) return null;
    g.fishS = g.stage;
    let k = 'miss';
    if (q) {
      const ks = Object.keys(FISH).filter(f => !FISH[f][5] || g.night), w = f => FISH[f][q === 2 ? 4 : 3];
      let r = g.rng() * ks.reduce((a, f) => a + w(f), 0);
      for (const f of ks) if ((r -= w(f)) < 0) { k = f; break; }
      if (k === 'miss') k = 'carp'; // 부동소수 끝자리 안전장치
    }
    const rw = FISH[k][2];
    g.gold += rw.gold || 0; g.gems += rw.gems || 0;
    ev(g, 'fish', { k });
    return k;
  }

  // 테스트 모드 전용
  const test = {
    give(g, gold, gems) { g.gold += gold; g.gems += gems; },
    place(g, j, G) { if (place(g, j, G) < 0) toast(g, '칸이 가득 찼어요'); },
    jump(g, s) { g.en = []; g.toSpawn = 0; g.stage = Math.max(1, Math.min(g.N, s | 0)); g.phase = 'wait'; g.timer = g.o.wait; },
    startNow(g) { if (g.phase === 'wait') g.timer = 0; },
    killAll(g) { for (const e of g.en) if (!e.dead) kill(g, e, null); },
    heal(g) { g.lives = g.lives0; },
    upMax(g) { g.up = JOBS.map(() => [20, UP_MAX, UP_MAX, UP_MAX, UP_MAX]); },
    upReset(g) { g.up = JOBS.map(() => [0, 0, 0, 0, 0]); },
  };

  root.TD = {
    W: M.W, H: M.H, L, PTS, SLOTS, NS, ORDER, LIT, LAMP_R: M.lampR, mapId: M.id, useMap, buy, SHOP, star, midnight, CARDS, RAR, cardText, chooseCard, rerollCards, WEATHER, weather, weatherAt, gust, BOSS_SK, drawCost, posAt, STEP: 1 / 30,
    JOBS, GRADES, DIFFS, SPEEDS, TRAITS, MONS, SPECIAL, SP_CD, UPG, MISSIONS,
    create, step, draw, draw10, buyGems, GEM_BUY, mergeSame, mergeRandom, mergeAll, sell, swap, upgrade, upCost, pick, summonSpecial,
    ustat, counts, rewardText, seatJob, claim, claimAll, stageOf, canHidden, hidCost, unlockHidden, secret, HID_MUL, RAIN_MUL, MATO_MUL, MATO_SK, UP_MAX, sellVal, snap, unsnap, test, NEWMOB, invHid, FISH, fish, hasPond, inZG, ZG_SPD, RES_N, RES_NB, RES_B, resLv,
  };
})(window);
