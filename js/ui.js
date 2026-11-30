/* ===== 화면·입력 =====
 * 게임 상태 g는 코어(TD)가 바꾸고, 여기서는 읽어서 그리기 + 버튼/키 입력을 코어 함수로 넘기기만 한다.
 */
(function () {
  'use strict';
  const T = window.TD, M = window.TDMAP, $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  cv.width = T.W; cv.height = T.H;
  const pc = $('parade').getContext('2d');

  const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : Math.round(n).toLocaleString();
  const pct = v => Math.round(v * 100) + '%';
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const gName = (j, G) => G === 6 ? '히든 · 검정 또잉이' : G === 7 ? '히든 · 무지개 또잉이' : G === 8 ? T.JOBS[j].n + ' 마또' : T.GRADES[G].n + ' ' + T.JOBS[j].n;
  const urls = {};
  const uimg = (j, G) => urls[j + '_' + G] || (urls[j + '_' + G] = ART.unit(j, G).toDataURL());
  const mimg = id => urls['m' + id] || (urls['m' + id] = ART.mon(id).toDataURL());
  const setH = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
  let SLOT_AT = {};
  const slotIndex = () => { SLOT_AT = {}; T.SLOTS.forEach(([x, y], i) => { SLOT_AT[Math.floor(x / M.CW) + ',' + Math.floor(y / M.CH)] = i; }); };
  slotIndex();
  const setMap = id => { if (T.mapId !== id) { T.useMap(id); slotIndex(); } };

  let star = null, starT = 0, cardsSeen = 0; // 밤 별똥별 (화면 시간), 마지막으로 띄운 카드 번호
  let mouse = null, moonRed = 0; const TORCH_R = 150; // 밤 마우스 불빛, 붉은 달 정도(0~1)
  const FORCE_SLEEPY = /[?&]sleepy=1/.test(location.search); // 확인용 (이때는 모닝콜 횟수 안 셈)
  // 새벽 2~5시 밤 맵: 4초마다 9칸에 1칸꼴로 또잉이가 졸아요. 깨운 칸은 그 4초 동안 깨어 있음
  const woke = {}, wokeFx = {};
  const sleepyNow = () => g && g.night && (FORCE_SLEEPY || (h => h >= 2 && h < 5)(new Date().getHours()));
  const isAsleep = (i, u, t) => sleepyNow() && u.g < 6 && (i + Math.floor(t / 4)) % 9 === 0 && woke[i] !== Math.floor(t / 4);
  function wake(i) {
    const t = performance.now() / 1000, u = g.slots[i];
    if (!u || !isAsleep(i, u, t)) return;
    woke[i] = Math.floor(t / 4); wokeFx[i] = t; HAudio.sys('pet');
    if (FORCE_SLEEPY || g.o.test) return;
    const n = +(localStorage.getItem('mttd-wakes') || 0) + 1; localStorage.setItem('mttd-wakes', n);
    if (n >= 10) earn('wake');
  }
  // 하늘 별: 잔디밭 바깥(숲 위)에만, 고정 위치
  const SKY = []; for (let k = 0, s = 7; SKY.length < 60 && k < 2000; k++) {
    s = (s * 1664525 + 1013904223) >>> 0; const x = (s % 10000) / 10000 * T.W; s = (s * 1664525 + 1013904223) >>> 0; const y = (s % 10000) / 10000 * T.H;
    if (x < M.CW - 10 || x > M.CW * 16 + 10 || y < M.CH - 10 || y > M.CH * 12 + 10) SKY.push([x, y, k]);
  }
  let g = null, paused = false, sel = -1, drag = null, fx = [], modalKind = null, lastPicks = 0, misTab = 'combo', flash = 0, flashCol = '255,60,80';
  const bounce = {};

  // ---------- 처음 화면 ----------
  const opts = (arr, cur) => arr.map((v, i) => `<option value="${v[0]}"${v[0] === cur ? ' selected' : ''}>${v[1]}</option>`).join('');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 설정 입력칸: 처음 화면(o-)과 대기실(l-)이 같은 걸 씀
  const OPTF = [['map', '맵'], ['speed', '속도'], ['diff', '난이도'], ['mode', '모드'], ['gold0', '시작 골드', 0, 9999, 600], ['goldStage', '스테이지당 골드', 0, 9999, 200], ['wait', '웨이브 대기(초)', 1, 120, 10], ['hpPct', '몬스터 체력(%)', 10, 1000, 100]];
  // 칩으로 고르고, 골드·대기·체력은 직접 입력도 됨. 값은 각 항목의 input(#px-k)에 들어 있음
  const PRESET = {
    map: TDMAPS.map((m, i) => [i, m.n, m.d]), speed: T.SPEEDS.map(s => [s, 'x' + s]), diff: T.DIFFS.map((d, i) => [i, d.n, `체력 ×${d.m} · 속도 ×${d.spd} · ${d.st}스테이지`]),
    mode: [[0, '일반'], [1, '무한', '목숨 99로 시작해 0이 될 때까지 계속. 60스테이지 이후에도 몬스터가 계속 강해져요']],
    gold0: [300, 600, 1000, 2000], goldStage: [100, 200, 300, 500], wait: [5, 10, 15, 30, 60], hpPct: [50, 100, 150, 200, 300],
  };
  const optFields = px => OPTF.map(([k, n, a, b, d]) => `<div class="opt"><div class="opt-name">${n}</div><div class="chips">
    ${PRESET[k].map(p => [].concat(p)).map(([v, l = v, tip]) => `<button type="button" class="chip" data-act="chip" data-px="${px}" data-k="${k}" data-v="${v}"${tip ? ` title="${tip}"` : ''}>${l}</button>`).join('')}
    ${a != null ? `<input id="${px}-${k}" class="chip-in" type="number" min="${a}" max="${b}" value="${d}" data-px="${px}">` : `<input id="${px}-${k}" type="hidden" value="${{ speed: 2, diff: 1 }[k] || 0}">`}</div></div>`).join('');
  const syncChips = px => OPTF.forEach(([k]) => {
    const v = String($(px + '-' + k).value);
    document.querySelectorAll(`.chip[data-px="${px}"][data-k="${k}"]`).forEach(b => b.classList.toggle('on', b.dataset.v === v));
  });
  const readOpt = px => Object.fromEntries(OPTF.map(([k]) => [k, $(px + '-' + k).value]));
  const writeOpt = (px, o, dis) => {
    OPTF.forEach(([k]) => { const el = $(px + '-' + k); if (document.activeElement !== el && o[k] != null) el.value = o[k]; el.disabled = dis; });
    document.querySelectorAll(`.chip[data-px="${px}"]`).forEach(b => { b.disabled = dis; });
    syncChips(px);
  };
  function cleanOpt(o) { // 다른 사람(방장)이 보낸 값도 여기서 검사
    const n = (v, a, b, d) => { v = Math.round(+v); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
    return { map: n(o.map, 0, TDMAPS.length - 1, 0), speed: T.SPEEDS.includes(+o.speed) ? +o.speed : 2, diff: n(o.diff, 0, T.DIFFS.length - 1, 1), mode: +o.mode === 1 ? 1 : 0, gold0: n(o.gold0, 0, 9999, 600), goldStage: n(o.goldStage, 0, 9999, 200), wait: n(o.wait, 1, 120, 10), hpPct: n(o.hpPct, 10, 1000, 100) };
  }
  $('oSetup').insertAdjacentHTML('beforeend', optFields('o'));
  $('lbSetup').innerHTML = optFields('l');
  syncChips('o'); syncChips('l');
  document.addEventListener('input', e => { if (e.target.classList && e.target.classList.contains('chip-in')) syncChips(e.target.dataset.px); });
  $('gSpeed').innerHTML = opts(T.SPEEDS.map(s => [s, s + '배속']), 2);
  document.querySelectorAll('.hud-btns,.hud-stats').forEach(el => el.addEventListener('wheel', e => { if (el.scrollWidth > el.clientWidth && e.deltaY) { el.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false })); // 넘치면 휠로 옆으로
  $('oNick').value = localStorage.getItem('mttd-nick') || '';
  const HELP = [
    '<b>뽑기</b>(100골드)로 노멀 또잉이를 뽑아요. 직업은 8가지 중 무작위이고, 뽑을 때마다 보석도 1~3개 받아요.',
    '같은 직업, 같은 등급 <b>2마리</b>를 합성하면 한 등급 위 또잉이 1마리가 돼요. 결과 직업은 8가지 중 무작위예요. 노멀 → 커먼 → 레어 → 에픽 → 유니크 → 레전더리 6단계이고, 합칠 수 있는 또잉이에는 금색 ▲가 떠요.',
    '같은 등급이면 직업이 달라도 <b>3마리</b>를 <b>랜덤 합성</b>할 수 있어요. 10% 확률로 두 등급이 올라요.',
    '<b>💎 마또</b>: 같은 직업 <b>레전더리 3마리</b>를 같은 합성하면 그 직업 마또(다이아색)가 돼요. 사거리 무제한, 공격력 ×3.5에 직업마다 마또 스킬이 붙어요. 검정·무지개 또잉이도 모든 공격이 사거리 무제한이에요.',
    '골드는 몬스터를 잡아서가 아니라 <b>웨이브의 몬스터를 모두 정리한 순간</b> 들어와요. 그래서 다음 웨이브 전에 뽑기와 합성을 해요. 시작 골드와 스테이지당 골드는 왼쪽에서 바꿀 수 있어요.',
    '다음 웨이브 타이머는 <b>이전 웨이브가 모두 사라진 뒤</b>에 흘러요. 대기 시간은 화면에 보이는 초 기준이라 배속과 상관없어요.',
    '몬스터는 왼쪽 위 <b>나무 문</b>으로 들어와 나선 길을 돌아 <b>가운데 제단</b>으로 빠져나가요. 빠져나가면 목숨이 줄어요(보스는 10). 목숨은 50이에요(무한 모드는 99). 난이도가 어려울수록 몬스터 체력이 많고 조금씩 더 빨라요.',
    '10스테이지마다 <b>보스</b>가 나와요. 잡으면 <b>선택시민</b>으로 원하는 직업을 골라 받아요. 마지막 스테이지(기본 60, 나이트메어 70, 익스트림 80)까지 막으면 승리, 마지막 보스를 놓치면 바로 탈락이에요.',
    '몬스터마다 <b>특성</b>이 있어요(질주, 거구, 보호막, 재생, 장갑, 회피, 분노, 분열, 무리). 게임 중 오른쪽 몬스터 정보에서 확인하세요.',
    '<b>직업 강화</b>: 보석으로 직업마다 공격력과 고유 능력을 올려요. 그 직업 전체(앞으로 뽑을 것 포함)에 적용되고 되돌릴 수 없어요. 고유 능력은 최대 30단계까지 올라가요.',
    '<b>유니크·레전더리</b> 또잉이는 직업마다 전용 능력이 생겨요. 사거리가 늘고 공격 방식이 강해져요.',
    '<b>특수보스</b>는 원할 때 불러서 잡으면 골드를 줘요. 놓쳐도 목숨은 안 깎여요.',
    '<b>🃏 웨이브 카드</b>: 보스 스테이지를 넘길 때마다 카드 3장 중 1장을 골라요. 일반·<span style="color:#8fc0ff">희귀</span>·<span style="color:#ffd34d">전설</span>·<span style="color:#d0a8ff">도박</span>(위험+보상) 등급이 있고, 보석 10으로 다시 뽑을 수 있어요(판당 3번). 같은 직업 카드 3장이면 세트 효과! 단체전에서는 관전 화면 아래 이모지로 <b>응원</b>을 보낼 수 있어요.',
    '<b>맵</b>은 4가지예요: 숲속 정원(기본), 지그재그 계곡(길 짧음·칸 많음), 등불 마을(칸 적음·등불 칸 늘 사거리 +10%), 우주 정거장(몬스터 10% 빠름·운석 칸·무중력 구간). 판마다 <b>✨ 축복 칸</b> 3곳(공격력 +20%)이 생기고, 7스테이지마다 <b>🏪 떠돌이 상인</b>이 와서 골드로 물건을 팔아요(입구 옆 상인을 누르거나 위쪽 버튼).',
    '<b>보스 기술</b>: 보스마다 기술이 있어요(분열·소환·순간이동·흡혈·돌 껍질·블루스크린). 오른쪽 몬스터 정보에서 미리 확인하세요. <b>날씨</b>는 10스테이지마다 바뀌어요: 🌧️ 비 · 🌫️ 안개 · 🌬️ 바람 · ⛈️ 뇌우 · 🌨️ 눈(겨울).',
    '<b>새 몬스터</b> (5스테이지부터 가끔): 🟢 분열 슬라임(잡으면 작게 두 번 갈라짐) · 🍄 치유 버섯(주변 몬스터 회복, 독에 걸리면 못 받음, 잡으면 +100골드) · 🌫️ 투명 유령(가끔 투명해져서 안 맞음, 잡으면 보석 +5). <b>🎣 등불 마을</b>에서는 연못을 누르면 스테이지마다 한 번 낚시를 할 수 있어요. 물고기 13종(달빛 오징어는 밤에만)은 도감에 모여요. <b>😡 복수 몬스터</b>: 놓친 몬스터는 다음 웨이브에 체력 1.5배로 다시 와요(💢 최대 3단계). 잡으면 보너스 골드! <b>🧪 몬스터 연구</b>: 같은 몬스터를 많이 잡을수록 다음 판부터 그 몬스터에게 피해가 늘어요(도감에서 확인). <b>🚀 우주 정거장</b> 맵은 몬스터가 늘 10% 빠르고, 운석 칸을 못 쓰고, 🌌 무중력 구간에선 몬스터가 둥실 떠서 절반 속도(−50%)로 느려져요. 위쪽 <b>🎨 버튼</b>으로 화면 테마(수채화·네온)를 바꿀 수 있어요.',
    '사거리가 짧은 또잉이는 길 가까운 칸에, 긴 또잉이는 가운데 칸에 두면 좋아요.',
    '<b>밤(밤 10시~아침 6시)</b>에는 밤 맵이 돼요. 🏮 등불 근처 칸은 사거리 +10%, 🌕 보스는 체력 +25% 대신 선택시민 2번, 🦉 반딧불 유령(등불이나 마우스 불빛 근처에서만 잘 보임)은 보석 +10, ⭐ 별똥별을 누르면 보석 +5 (한 판에 5개면 소원!). 밤 12시 정각엔 무언가 나타나요…',
    '<b>조작</b>: 클릭 = 선택, 끌기 = 자리 바꾸기 · <kbd>Q</kbd> 뽑기 · <kbd>E</kbd> 10번 뽑기 · <kbd>D</kbd> 같은 합성 · <kbd>A</kbd> 랜덤 합성 · <kbd>W</kbd> 판매 · <kbd>S</kbd> 한꺼번에 합성 · <kbd>R</kbd> 자동 합성 · <kbd>P</kbd> 일시정지 · <kbd>Esc</kbd> 선택 해제',
  ].map(t => `<li>${t}</li>`).join('');
  $('helpStart').innerHTML = HELP;

  // 퍼레이드 또잉이를 누르면 크게 점프 + 하트 + 소리 (쓰다듬기)
  const petT = {};
  let pets = 0; // 이번 접속에서 쓰다듬은 횟수 (숨은 미션 '쓰담쓰담')
  const paradeX = (now, k) => ((now * 0.05 + k * 110) % 1100) - 90;
  function parade(now) {
    pc.clearRect(0, 0, 960, 130);
    for (let k = 0; k < 10; k++) {
      const j = k % 8, G = Math.floor(now / 2500 + k) % 6, x = paradeX(now, k);
      const p = petT[k] ? (now - petT[k]) / 600 : 1, pet = p < 1 ? Math.sin(p * Math.PI) : 0;
      const hop = Math.abs(Math.sin(now / 170 + k * 1.3)) * 22 * (1 - pet) + pet * 34;
      pc.drawImage(ART.unit(j, G), x, 34 - hop, 96, 96);
      if (pet) { pc.globalAlpha = 1 - p; pc.fillStyle = '#ff8fb1'; pc.font = '26px sans-serif'; pc.fillText('♥', x + 60, 30 - p * 24); pc.globalAlpha = 1; }
    }
  }
  $('parade').addEventListener('pointerdown', e => {
    HAudio.init();
    const r = $('parade').getBoundingClientRect(), x = (e.clientX - r.left) * 960 / r.width, now = performance.now();
    for (let k = 0; k < 10; k++) {
      const px = paradeX(now, k); if (x < px + 10 || x > px + 86) continue;
      petT[k] = now; HAudio.sys('pet'); pets++;
      const tot = +(localStorage.getItem('mttd-pets') || 0) + 1; localStorage.setItem('mttd-pets', tot);
      if (tot >= 30) earn('pet');
      break;
    }
  });

  const showScreen = id => ['scStart', 'scLobby', 'scGame'].forEach(s => $(s).classList.toggle('hidden', s !== id));
  const shown = id => !$(id).classList.contains('hidden');
  // 닉네임을 비우면 '또잉이+숫자 2개'로 (여럿이 비워도 구분되게)
  const nick = () => { const el = $('oNick'); if (!el.value.trim()) el.value = '또잉이' + (10 + Math.floor(Math.random() * 90)); return el.value.trim().slice(0, 8); };

  function start(test, opt, seat) {
    HAudio.init();
    localStorage.setItem('mttd-nick', $('oNick').value.trim());
    const co = cleanOpt(opt || readOpt('o')); setMap(co.map);
    g = T.create(Object.assign(co, { test, seat: seat ? Math.max(1, Math.min(10, seat | 0)) : 0, res: resTable(), night: ART.NIGHT, xmas: ART.XMAS, winter: ART.WINTER, wseed: opt && Number.isFinite(+opt.wseed) ? +opt.wseed >>> 0 : undefined }));
    g.pets = pets; g.cumK = g.cumD = g.cumS = g.cumB = 0; star = null; starT = 20 + Math.random() * 40;
    earn('newbie'); if (ART.NIGHT) earn('night'); if (ART.WINTER) earn('snowman');
    if (ART.XMAS) { earn('xmas'); setTimeout(() => toast('🎄 메리 크리스마스! 오늘은 선물상자 몬스터가 자주 나와요'), 600); }
    cardsSeen = 0; mascPet = 0;
    { const w = T.WEATHER[T.weather(g)]; setTimeout(() => toast(`${w.i} 날씨: ${w.n} — ${w.d}`), 900); }
    if (!test) { // 개근상: 플레이한 날짜 (최근 30일치만 보관)
      let ds = []; try { ds = JSON.parse(localStorage.getItem('mttd-days')) || []; } catch (e) { }
      const today = new Date().toDateString(); if (!ds.includes(today)) ds = ds.concat(today).slice(-30);
      localStorage.setItem('mttd-days', JSON.stringify(ds)); if (ds.length >= 7) earn('daily');
    }
    sel = -1; fx = []; paused = false; lastPicks = 0; flash = 0; misTab = 'combo';
    $('gSpeed').value = g.speed;
    showScreen('scGame');
    $('testPanel').classList.toggle('hidden', !test);
    $('roomPanel').classList.toggle('hidden', !room);
    if (room) $('rpCode').textContent = '방 ' + room.code;
    if (test) buildTest();
    closeModal(); renderPanels();
    HAudio.setBgm(g.night ? 'night' : 'normal');
    spect = false;
    if (room) room.presence({ pg: room.isHost ? +myP().gn : seenGn, res: null }); // 이번 판 번호 + 결과 초기화
  }
  function toStart() {
    if (room) { room.leave(); room = null; }
    roomScore = {};
    g = null; closeModal(); HAudio.setBgm('off');
    showScreen('scStart');
  }

  // ---------- 멀티 ----------
  let room = null, seenGn = 0, watchId = null, lastPres = 0, lastWatch = 0, spect = false, finalShown = -1;
  const PH = { lobby: '대기 중', play: '플레이 중', won: '클리어!', dead: '탈락' };
  const hostP = () => room && Object.values(room.all).find(p => p.h);
  const myP = () => room.all[room.me];
  const score = p => (p.ph === 'won' ? 1e7 : 0) + (p.ph === 'lobby' ? -1e7 : 0) + (+p.st || 0) * 100 + (+p.lv || 0);
  const ranked = () => Object.entries(room.all).map(([id, p]) => Object.assign({}, p, { id })).sort((a, b) => score(b) - score(a));

  async function netGo(kind) {
    HAudio.init();
    const msg = $('netMsg');
    msg.textContent = kind === 'create' ? '방 만드는 중…' : '입장하는 중…';
    try {
      if (kind === 'create') room = await MTTD_ROOM.host({ n: nick(), tt: myTitles(), rp: myRep(), h: 1, ph: 'lobby', opt: cleanOpt(readOpt('o')), gn: 0 });
      else {
        room = await MTTD_ROOM.join($('oCode').value, { n: nick(), tt: myTitles(), rp: myRep(), ph: 'lobby' });
        const H = hostP(); seenGn = H ? H.gn : 0; // 이미 시작된 판에는 끼지 않고 순위만 봄
      }
      localStorage.setItem('mttd-nick', $('oNick').value.trim());
      msg.textContent = '';
      room.on(onRoom);
      if (room.isHost) writeOpt('l', myP().opt, false);
      toLobby();
    } catch (e) { room = null; msg.textContent = e.message; }
  }
  function onRoom(t) {
    if (t === 'closed') {
      room = null;
      if (g) { $('roomPanel').classList.add('hidden'); toast('방장이 나가서 방이 닫혔어요. 이 판은 혼자 계속돼요'); }
      else { toStart(); $('netMsg').textContent = '방장이 나가서 방이 닫혔어요'; }
      return;
    }
    const H = hostP();
    if (!room.isHost && H && H.ph === 'play' && H.gn !== seenGn && shown('scLobby')) { seenGn = H.gn; start(false, H.opt, +(H.seats && H.seats[room.me]) || randSeat()); }
  }
  const randSeat = () => 1 + Math.floor(Math.random() * 10);
  function toLobby() {
    g = null; closeModal(); HAudio.setBgm('off');
    room.presence({ ph: 'lobby', u: '', e: '' });
    $('lbCode').textContent = room.code;
    showScreen('scLobby');
    renderLobby();
  }
  function rankHtml() {
    return ranked().map((p, i) => `<li data-act="watch" data-id="${esc(p.id)}" class="${p.id === watchId ? 'cur' : ''}"><b>${i + 1}</b> ${nameOf(p)}${titleOf(p)}${p.id === room.me ? ' <span class="tag me">나</span>' : ''}
      <span class="muted">${+p.sn >= 1 && +p.sn <= 10 && p.ph !== 'lobby' ? T.JOBS[T.seatJob(+p.sn)].n + ' · ' : ''}${p.ph === 'play' ? `${+p.st || 0}스테이지 ❤${+p.lv || 0}` : p.ph === 'lobby' ? '대기 중' : `${PH[p.ph] || ''} ${+p.st || 0}스테이지`}</span></li>`).join('');
  }
  function renderLobby() {
    const me = myP(), host = room.isHost, H = hostP();
    if (!host && H && H.opt) writeOpt('l', H.opt, true);
    if (H && H.opt && H.ph === 'play') setMap(cleanOpt(H.opt).map); // 진행 중인 판 관전은 그 맵으로
    $('lbSetNote').textContent = host ? '방장만 바꿀 수 있어요' : '방장이 정해요';
    const ps = Object.entries(room.all).sort((a, b) => ttl(b[1]).length - ttl(a[1]).length || !!b[1].h - !!a[1].h);
    $('lbCount').textContent = ps.length + '/' + MTTD_ROOM.MAX;
    setH($('lbList'), ps.map(([id, p]) => `<li>${nameOf(p)}${titleOf(p)}${p.h ? ' <span class="tag">방장</span>' : ''}${id === room.me ? ' <span class="tag me">나</span>' : ''} <span class="muted">${PH[p.ph] || ''}</span></li>`).join(''));
    $('lbStart').classList.toggle('hidden', !host); $('lbWait').classList.toggle('hidden', host);
    const playing = ps.some(([, p]) => p.ph && p.ph !== 'lobby');
    $('lbWatch').classList.toggle('hidden', !playing);
    if (playing) { setH($('lbRank'), rankHtml()); drawBoard($('lbWatchCv'), room.all[watchTarget()]); }
    $('lbScore').classList.toggle('hidden', !Object.keys(roomScore).length); setH($('lbScoreList'), scoreHtml());
  }
  let watchPicked = false; // 직접 고른 사람은 유지, 아니면 매번 '나 말고 판이 있는 사람' 우선
  function watchTarget() {
    if (watchPicked && room.all[watchId]) return watchId;
    const R = ranked(), p = R.find(p => p.id !== room.me && p.u && p.ph === 'play') || R.find(p => p.id !== room.me && p.u) || R.find(p => p.u);
    return (watchId = p ? p.id : null);
  }
  // 응원 받기: 누가 나에게(ch.to === 나) 새 번호(n)로 보냈으면 화면에 띄움 (받은 값은 검사)
  const CHEERS = ['❤️', '👍', '😱', '🔥', '😂'];
  let cheerN = 0, lastCheer = 0; const cheerSeen = {}, cheerFx = [];
  $('rpCheer').innerHTML = CHEERS.map(e => `<button data-act="cheer" data-e="${e}" title="보고 있는 사람에게 응원">${e}</button>`).join('');
  function checkCheers() {
    for (const [id, p] of Object.entries(room.all)) {
      const ch = p.ch; if (!ch || typeof ch !== 'object' || ch.to !== room.me || !CHEERS.includes(ch.e) || !Number.isFinite(+ch.n) || cheerSeen[id] === +ch.n) continue;
      cheerSeen[id] = +ch.n; HAudio.sys('pet');
      toast(`${String(p.n).slice(0, 8)}님이 ${ch.e} 응원을 보냈어요`);
      if (cheerFx.length < 20) cheerFx.push({ e: ch.e, t0: performance.now(), x: 0.2 + Math.random() * 0.6 });
    }
  }
  function renderRoom() {
    checkCheers();
    if (g && shown('scGame') && !$('roomPanel').classList.contains('hidden')) {
      setH($('rpRank'), rankHtml());
      drawBoard($('rpWatchCv'), room.all[watchTarget()]);
      if (modalKind === 'watch') drawBoard($('bigWatchCv'), room.all[watchTarget()]);
      checkFinal();
    } else if (shown('scLobby')) renderLobby();
  }
  // 다른 사람 판 그리기 (받은 데이터는 믿지 않고 범위 검사)
  function drawBoard(el, p) {
    const c = el.getContext('2d'), s = el.width / T.W;
    c.setTransform(s, 0, 0, s, 0, 0); c.drawImage(ART.map(), 0, 0);
    if (p) {
      const { units, en } = T.unsnap({ u: typeof p.u === 'string' ? p.u.slice(0, T.NS) : '', e: typeof p.e === 'string' ? p.e.slice(0, 400) : '' });
      units.forEach((u, i) => {
        if (!u || !(u.j >= 0 && u.j < 8 && u.g >= 0 && u.g < 8)) return;
        const [x, y] = T.SLOTS[i]; c.drawImage(ART.unit(u.j, u.g), x - 42, y - 45, 84, 84);
      });
      for (const e of en) {
        const m = T.MONS[e.mon]; if (!m) continue;
        const [x, y] = T.posAt(e.d), r = m.boss ? 40 : 22, sz = r * 2.6;
        c.drawImage(ART.mon(e.mon), x - sz / 2, y - sz / 2 - 4, sz, sz);
        c.fillStyle = '#222'; c.fillRect(x - r, y - r - 10, r * 2, 6); c.fillStyle = '#5fd68a'; c.fillRect(x - r, y - r - 10, r * 2 * Math.min(1, e.hp), 6);
      }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    const h = el.height * 0.09;
    c.fillStyle = 'rgba(10,12,30,.7)'; c.fillRect(0, 0, el.width, h);
    c.fillStyle = '#fff'; c.font = Math.round(h * 0.65) + 'px Jua, sans-serif';
    c.fillText(p ? `${repOf(p)}${String(p.n).slice(0, 8)}${titleOf(p, true)} · ${+p.st || 0}스테이지 · ❤${+p.lv || 0}${p.ph === 'dead' ? ' · 탈락' : p.ph === 'won' ? ' · 클리어' : ''}` : '관전할 사람이 없어요', 8, h * 0.72);
  }

  function spectBar() {
    ctx.fillStyle = 'rgba(10,12,30,.75)'; ctx.fillRect(0, T.H - 52, T.W, 52);
    ctx.fillStyle = '#ff8fb1'; ctx.font = '24px Jua, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('관전 중 · ←/→ 키나 순위판에서 다른 사람 보기 · Esc 내 판으로', T.W / 2, T.H - 18); ctx.textAlign = 'start';
  }
  function spectCycle(d) {
    const ps = ranked().filter(p => p.id !== room.me && p.u);
    if (!ps.length) return;
    const i = ps.findIndex(p => p.id === watchTarget());
    watchId = ps[(i + d + ps.length) % ps.length].id; watchPicked = true; loop.s = 0;
  }
  // 이번 판(pg)에 참가한 사람 모두 결과(res)가 나오면 최종 순위 한 번 띄우기
  const resOf = p => (p.res && typeof p.res === 'object') ? p.res : null;
  const finalScore = p => { const r = resOf(p); return (r.r === 'win' ? 1e7 : 0) + (+r.st || 0) * 100 + (+r.lv || 0); };
  function checkFinal() {
    if (!g || !g.over) return;
    const pg = myP().pg, ps = ranked().filter(p => p.pg === pg);
    if (ps.length < 2 || finalShown === pg || !ps.every(resOf)) return;
    // 동점이면 더 오래 버틴 사람, 그래도 같으면 ID 순 → 모두에게 같은 순위
    finalShown = pg; showFinal(ps.sort((a, b) => finalScore(b) - finalScore(a) || (+resOf(b).t || 0) - (+resOf(a).t || 0) || (a.id < b.id ? -1 : 1)));
    ps.forEach((p, i) => { const s = roomScore[p.id] || (roomScore[p.id] = { n: p.n, tt: p.tt, rp: p.rp, pts: 0, games: 0, wins: 0 });
      s.n = p.n; s.tt = p.tt; s.rp = p.rp; s.pts += ps.length - i; s.games++; if (!i) s.wins++; });
    if (ps[0].id === room.me) earn('first');
    if (ps[1].id === room.me && !g.o.test && bump('mttd-second') >= 3) earn('silver');
  }
  // 이 방에서 끝난 판들의 순위 점수 합계 (각자 화면에서 같은 최종 순위로 계산 → 모두 같음, 늦게 들어온 사람은 그 뒤부터)
  let roomScore = {};
  const scoreHtml = () => { const ss = Object.entries(roomScore).sort((a, b) => b[1].pts - a[1].pts || b[1].wins - a[1].wins);
    return ss.length ? `<ol class="plist">${ss.map(([id, s], i) => `<li>${i === 0 ? '👑 ' : ''}${nameOf(s)}${titleOf(s)}${room && id === room.me ? ' <span class="tag me">나</span>' : ''} <span class="muted">${s.pts}점 · ${s.games}판 · 1등 ${s.wins}번</span></li>`).join('')}</ol>` : '<p class="muted">아직 끝난 판이 없어요</p>'; };
  function showFinal(ps) {
    const medal = ['🥇', '🥈', '🥉'];
    openModal('final', `<div class="result"><h2>최종 순위</h2>
      <table class="dps final">${ps.map((p, i) => { const r = resOf(p); return `<tr class="${p.id === room.me ? 'me' : ''}"><td class="rk">${medal[i] || i + 1}</td><td>${nameOf(p)}${titleOf(p)}${p.id === room.me ? ' <span class="tag me">나</span>' : ''}</td>
        <td>${r.r === 'win' ? '클리어!' : (+r.st || 0) + '스테이지 탈락'}</td><td class="n">❤ ${+r.lv || 0}</td></tr>`; }).join('')}</table>
      <h3 style="margin-top:14px">🏅 오늘의 순위 <span class="muted">이 방 누적</span></h3>${scoreHtml()}
      <div class="row center" style="margin-top:14px"><button class="big pink" data-act="tolobby">대기실로</button><button class="big" data-act="close">닫기</button></div></div>`);
    HAudio.sys('win');
  }

  // ---------- 루프 ----------
  let last = performance.now(), acc = 0;
  function loop(now) {
    const dt = Math.min(0.25, (now - last) / 1000); last = now;
    if (g) {
      if (!paused && !g.over) {
        acc += dt * g.speed; let n = 0;
        while (acc >= T.STEP && n < 500) { T.step(g, T.STEP); acc -= T.STEP; n++; }
        if (n >= 500) acc = 0;
      }
      handleEvents(now);
      if (fishGame && modalKind === 'fish') { const el = $('fishM'); if (el) el.style.left = (fishPos() * 100) + '%'; }
      if (!paused && !g.over && !spect) { // 💬 오래 가만히 있거나, 가끔 혼잣말
        if (g.phase === 'wait' && (idleT += dt) > 25) { idleT = 0; say('idle'); }
        if ((chatT -= dt) <= 0) { chatT = 35 + Math.random() * 30; say(g.night && Math.random() < 0.5 ? 'night' : g.o.winter && Math.random() < 0.5 ? 'winter' : 'chat'); }
      }
      if (g.night && !paused && !g.over && !g.st.midnight) { const d = new Date(); if (d.getHours() === 0 && d.getMinutes() === 0) T.midnight(g); }
      if (g.night && !paused && !g.over && !spect) {
        if (star && (star.t += dt) > star.life) star = null;
        if (!star && (starT -= dt) <= 0) { // 40~90초마다 한 번, 위쪽에서 비스듬히
          starT = 40 + Math.random() * 50;
          const x0 = 200 + Math.random() * (T.W - 400), dir = Math.random() < 0.5 ? -1 : 1;
          star = { x0, y0: 40 + Math.random() * 200, dx: dir * 520, dy: 300, t: 0, life: 2.2 };
        }
      }
      if (spect && room) { // 관전 중: 큰 화면에 다른 사람 판
        if (now - (loop.s || 0) > 100) { loop.s = now; drawBoard(cv, room.all[watchTarget()]); spectBar(); }
      } else render(dt, now / 1000);
      if (now - (loop.p || 0) > 200) { loop.p = now; renderPanels(); }
    } else if (shown('scStart')) parade(now);
    if (room) {
      if (g && now - lastPres > 600) { // 내 상태는 최대 0.6초마다, 바뀐 값만 나감
        lastPres = now;
        room.presence(Object.assign({ ph: g.over ? (g.over === 'win' ? 'won' : 'dead') : 'play', sn: g.o.seat, st: g.stage, lv: g.lives, gd: Math.round(g.gold),
          res: g.over ? { r: g.over, st: g.stage, lv: g.lives, t: Math.round(g.time) } : null }, T.snap(g)));
      }
      if (now - lastWatch > 120) { lastWatch = now; renderRoom(); }
    }
    requestAnimationFrame(loop);
  }

  function handleEvents(now) {
    for (const e of g.ev) {
      switch (e.t) {
        case 'atk': HAudio.atk(e.j); addFx(e); bounce[e.i] = now; break;
        case 'kill': dexKill(e); if (fx.length < 600) fx.push({ k: 'pop', x: e.x, y: e.y, r: e.boss ? 60 : 26, c: '#fff', life: 0.3, t: 0 }); HAudio.sys('kill'); if (e.boss) say('bossKill', true); break;
        case 'leak': HAudio.leak(e.boss); flash = e.boss ? 0.6 : 0.25; say('leak'); break;
        case 'bonus': if (fx.length < 600) fx.push({ k: 'txt', s: e.s, x: e.x, y: e.y - 30, life: 1, t: 0, c: '#ffd34d' }); break;
        case 'heal': if (fx.length < 600) fx.push({ k: 'pop', x: e.x, y: e.y, r: 170, c: '#7dff9a', life: 0.6, t: 0 }); if (Math.random() < 0.15) say('heal'); break;
        case 'fish': break;
        case 'grudgeKill': if (e.lv >= 3) earn('grudge3'); break;
        case 'toast': toast(e.msg); break;
        case 'draw': HAudio.sys('draw'); slotFx(e.i, '#ffffff'); break;
        case 'merge': if (!e.quiet) HAudio.sys('merge'); if (e.i != null) slotFx(e.i, T.GRADES[e.G].c); break;
        case 'sell': case 'up': HAudio.sys(e.t); if (e.t === 'up' && e.k && g.up[e.j][e.k] >= T.UP_MAX) earn('upGod'); break;
        case 'clear': HAudio.sys('clear'); addCum(); if (g.lives <= 10 && !g.saidDanger) { g.saidDanger = 1; say('danger', true); } if (g.o.mode) { if (g.stage >= 50) earn('inf50'); if (g.stage >= 100) earn('inf100'); if (g.stage >= 150) earn('inf150'); } break;
        case 'ghost': HAudio.sys('golden'); if (fx.length < 600) fx.push({ k: 'pop', x: e.x, y: e.y, r: 60, c: '#d6ff8c', life: 0.6, t: 0 }); break;
        case 'gift': HAudio.sys('golden'); if (fx.length < 600) fx.push({ k: 'pop', x: e.x, y: e.y, r: 60, c: '#ff5a5a', life: 0.6, t: 0 }); if (!g.o.test && bump('mttd-gifts') >= 10) earn('santa'); break;
        case 'star': HAudio.sys('star'); if (!g.o.test) { const n = +(localStorage.getItem('mttd-stars') || 0) + 1; localStorage.setItem('mttd-stars', n); if (n >= 20) earn('starHunter'); } break;
        case 'wish': HAudio.sys('win'); flash = 0.6; flashCol = '255,246,176'; break;
        case 'midnight': HAudio.sys('win'); flash = 0.7; flashCol = '120,80,220'; earn('midnight'); break;
        case 'bolt': HAudio.sys('boss'); flash = 0.35; flashCol = '255,255,220'; if (fx.length < 600) fx.push({ k: 'bolt', x: e.x, y: e.y, life: 0.35, t: 0, c: '#fffbd0' }); break;
        case 'bossSkill': if (fx.length < 600) fx.push({ k: 'txt', s: '⚠️ ' + e.n, x: e.x, y: e.y - 50, life: 1.2, t: 0, c: '#ffb3c8' }); HAudio.sys('error'); break;
        case 'frozen': slotFx(e.i, '#5ab4ff'); break;
        case 'mascot': { const [mx, my] = mascPos(performance.now() / 1000); if (fx.length < 600) fx.push({ k: 'txt', s: '+60 💰', x: mx, y: my - 40, life: 1.2, t: 0, c: '#ffd34d' }); HAudio.sys('golden'); break; }
        case 'weather': HAudio.sys('wave'); break;
        case 'card': HAudio.sys(e.r === 'l' ? 'win' : e.r === 'x' ? 'boss' : 'mission'); break;
        case 'cardSet': HAudio.sys('win'); flash = 0.4; flashCol = '255,211,77'; break;
        case 'merchant': HAudio.sys('mission'); break;
        case 'merchantLeave': if (modalKind === 'shop') closeModal(); break;
        case 'jackpot': earn('jackpot'); HAudio.sys('win'); flash = 0.7; flashCol = '255,215,80'; break;
        case 'mato': { const c8 = T.counts(g).filter(r => r[8]).length; earn('mato'); if (c8 >= 4) earn('mato4'); if (c8 >= 8) earn('matoAll'); HAudio.sys('win'); flash = 0.6; flashCol = '120,230,255'; slotFx(e.i, '#7ff0ff'); break; }
        case 'rainbow': earn('rainbow'); HAudio.sys('win'); flash = 0.7; flashCol = '255,150,230'; slotFx(e.i, '#ff9ee8'); break;
        case 'fake': earn('fakeHunter'); HAudio.sys('golden'); if (fx.length < 600) fx.push({ k: 'pop', x: e.x, y: e.y, r: 70, c: '#ff8fb1', life: 0.6, t: 0 }); break;
        case 'shadow': HAudio.sys('win'); flash = 0.8; flashCol = '90,40,160'; earn('shadow'); break;
        case 'mission': HAudio.sys('draw'); break;
        case 'claim': HAudio.sys('mission'); toast('보상 받음: ' + T.rewardText(e.m.rw)); if (Object.keys(g.mdone).length >= 50) earn('mis50'); break;
        case 'wave': HAudio.sys(e.boss ? 'boss' : 'wave'); if (e.boss) say('boss', true); if (e.boss) toast(g.night ? '🌕 보름달이 붉게 떴어요! ' + T.MONS[g.cur.mon].name + ' (체력 +25%, 잡으면 선택시민 2번)' : '보스 등장! ' + T.MONS[g.cur.mon].name); break;
        case 'special': HAudio.sys('boss'); break;
        case 'win': case 'lose': HAudio.sys(e.t); say(e.t, true); endTitles(); showResult(); break;
        case 'shiny': slotFx(e.i, '#fff6a8'); HAudio.sys('mission'); earn('shiny'); if (g.st.golden) earn('lucky'); if (g.st.shiny >= 2) earn('twinShiny'); break;
        case 'goldenSpawn': HAudio.sys('golden'); say('golden', true); break;
        case 'golden': HAudio.sys('golden'); earn('golden'); if (g.st.shiny) earn('lucky'); if (fx.length < 600) fx.push({ k: 'pop', x: e.x, y: e.y, r: 70, c: '#ffd34d', life: 0.6, t: 0 }); break;
        case 'hiddenOffer': if (modalKind !== 'result') showHiddenOffer(); break;
        case 'hidden': earn('hidden'); slotFx(e.i, '#cfc8ff'); HAudio.sys('win'); flash = 0.6; flashCol = '120,60,220'; toast(`검정 또잉이 탄생! (${T.hidCost(g) ? '목숨 −' + T.hidCost(g) : '무료'})`); break;
        case 'secret': HAudio.sys('mission'); flash = 0.5; flashCol = '255,220,90'; earn('secret'); toast({ 1: '🎮 또잉! 보석 +30', 2: '🎮 마또! 골드 +500', 4: '🎮 랜타디! 공짜 뽑기 10번', 8: '🎮 보스! 특수보스 대기시간 초기화' }[e.k]); break;
        case 'extra': HAudio.sys('boss'); flash = 0.8; flashCol = '200,40,200'; break;
      }
    }
    g.ev.length = 0;
    if (!g.gem500 && g.gems >= 500) { g.gem500 = 1; earn('gemHoard'); }
    HAudio.setBgm(g.over ? 'off' : g.en.some(e => e.boss) ? 'boss' : g.night ? 'night' : 'normal');
    if (g.picks.length > lastPicks && !modalKind) showPicks();
    if (g.cards && g.cardsN !== cardsSeen && !modalKind) { cardsSeen = g.cardsN; showCards(); }
    lastPicks = g.picks.length;
  }

  function slotFx(i, c) {
    if (i == null || i < 0) return;
    const [x, y] = T.SLOTS[i];
    fx.push({ k: 'pop', x, y, r: 50, c, life: 0.35, t: 0 });
  }
  function addFx(e) {
    if (fx.length > 600) return;
    const P = (o) => fx.push(Object.assign({ t: 0, x: e.x, y: e.y, tx: e.tx, ty: e.ty }, o));
    switch (e.j) {
      case 0: for (const [x, y] of e.pts) P({ k: 'slash', x, y, c: '#ffffff', life: 0.18, a: Math.random() * 3 }); break;
      case 1: for (const [tx, ty] of e.pts) P({ k: 'shot', tx, ty, c: '#d6ffb0', w: 3, life: 0.14 }); break;
      case 2: P({ k: 'shot', c: '#d4c4ff', w: 5, life: 0.1 }); P({ k: 'boom', x: e.tx, y: e.ty, r: e.rad, c: '#9a7cff', life: e.chain ? 0.5 : 0.3 }); break;
      case 3: P({ k: 'shot', c: e.crit ? '#ffd34d' : '#ffffff', w: e.crit ? 4 : 2, life: 0.08 }); break;
      case 4: if (e.line) P({ k: 'beam', l: e.line, c: '#ffb36b', life: 0.3 }); else P({ k: 'shot', c: '#ffb36b', w: 4, life: 0.12 }); break;
      case 5: P({ k: 'boom', x: e.tx, y: e.ty, r: e.rad || 26, c: '#ff7a7a', life: 0.2 }); break;
      case 6: P({ k: 'shot', c: '#8ff5d2', w: 3, life: 0.12 }); P({ k: 'boom', x: e.tx, y: e.ty, r: e.rad || 18, c: '#4fd1a8', life: 0.35 }); break;
      case 7: P({ k: 'beam', l: e.line, c: '#a9d4ff', life: 0.18 }); break;
    }
    if (e.rain) P({ k: 'boom', x: e.tx, y: e.ty, r: 160, c: '#7ff0ff', life: 0.45 }); // 💎 궁수 마또 화살비
  }

  // ---------- 그리기 ----------
  function glow(x, y, r, col) {
    const gr = ctx.createRadialGradient(x, y, 2, x, y, r);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  function render(dt, t) {
    const c = ctx;
    c.drawImage(ART.map(), 0, 0);
    if (THEMES[theme][0] === 'neon') neonBg(c, t);
    glow(M.PATH[0][0], 26, 40 + Math.sin(t * 3) * 4, '#ff5a6e');
    glow(M.EXIT[0], M.EXIT[1], 44 + Math.sin(t * 3 + 1) * 5, '#5ab4ff');

    if (g.night) { // 🌌 하늘: 반짝이는 별 + 밤 10시→아침 6시 동안 오른쪽에서 왼쪽으로 가는 달
      for (const [x, y, p] of SKY) { c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + p)); c.fillStyle = '#fffbe0'; c.fillRect(x - 1.5, y - 1.5, 3, 3); }
      c.globalAlpha = 1;
      const d = new Date(), f = Math.max(0, Math.min(1, ((d.getHours() + d.getMinutes() / 60 - 22 + 24) % 24) / 8));
      const mx = T.W - 110 - f * (T.W - 300), my = 52 - Math.sin(f * Math.PI) * 16;
      // 🌕 보름달 보스가 나와 있으면 달이 붉고 크게 (천천히 변함)
      const blood = g.en.some(e => e.boss && e.wave);
      moonRed += ((blood ? 1 : 0) - moonRed) * Math.min(1, dt * 2);
      const R = 30 + moonRed * (8 + Math.sin(t * 3) * 2), mix = (a, b) => Math.round(a + (b - a) * moonRed);
      glow(mx, my, 80 + moonRed * 50, moonRed > 0.05 ? `rgba(255,${mix(248, 60)},${mix(210, 50)},${0.35 + moonRed * 0.25})` : 'rgba(255,248,210,.35)');
      c.fillStyle = `rgb(${mix(255, 235)},${mix(247, 70)},${mix(214, 55)})`; c.beginPath(); c.arc(mx, my, R, 0, 7); c.fill();
      c.fillStyle = `rgba(${mix(200, 140)},${mix(190, 30)},${mix(150, 30)},.45)`; for (const [ox, oy, r] of [[-9, -6, 6], [8, 7, 4.5], [10, -10, 3]]) { c.beginPath(); c.arc(mx + ox * R / 30, my + oy * R / 30, r * R / 30, 0, 7); c.fill(); }
      if (moonRed > 0.05) { c.fillStyle = `rgba(120,0,20,${moonRed * 0.12})`; c.fillRect(0, 0, T.W, T.H); } // 붉은 달빛
    }
    for (const i of g.bless) { // ✨ 축복 칸: 금빛 테두리가 반짝
      const [x, y, w, h] = T.SLOTS[i], a = 0.45 + Math.sin(t * 3 + i) * 0.25;
      c.fillStyle = `rgba(255,230,120,${a * 0.35})`; c.strokeStyle = `rgba(255,220,90,${a + 0.2})`; c.lineWidth = 3;
      c.beginPath(); c.roundRect(x - w / 2 + 6, y - h / 2 + 6, w - 12, h - 12, 12); c.fill(); c.stroke();
      c.fillStyle = '#fff6b0'; c.font = '14px sans-serif'; c.fillText('✨', x + w / 2 - 24, y - h / 2 + 22);
    }
    if (g.night || M.lit) for (let i = 0; i < T.NS; i++) if (T.LIT[i]) { // 🏮 등불 칸: 따뜻한 빛
      const [x, y, w, h] = T.SLOTS[i]; c.fillStyle = `rgba(255,190,100,${0.12 + Math.sin(t * 2 + i) * 0.03})`;
      c.beginPath(); c.roundRect(x - w / 2 + 5, y - h / 2 + 5, w - 10, h - 10, 12); c.fill();
    }
    // 유닛
    const cnt = T.counts(g), nowMs = t * 1000;
    for (let i = 0; i < T.NS; i++) {
      const u = g.slots[i]; if (!u || (drag && drag.moved && drag.i === i)) continue;
      const [x, y, w, h] = T.SLOTS[i], gc = T.GRADES[u.g].c;
      c.fillStyle = u.g >= 6 ? 'rgba(20,12,36,.85)' : ART.rgba(gc, u.g ? 0.32 : 0.18); c.beginPath(); c.roundRect(x - w / 2 + 5, y - h / 2 + 5, w - 10, h - 10, 12); c.fill();
      if (u.g >= 4) {
        c.save(); c.translate(x, y); c.rotate(t * (u.g === 5 ? 1.6 : 0.9));
        c.strokeStyle = u.g === 7 ? `hsl(${(t * 120) % 360},90%,70%)` : u.g === 6 ? '#9b6bff' : gc; c.lineWidth = 3; c.setLineDash([10, 8]); c.beginPath(); c.arc(0, 0, 38, 0, 7); c.stroke(); c.restore();
      }
      if (u.frz > 0) { c.fillStyle = 'rgba(90,180,255,.35)'; c.beginPath(); c.roundRect(x - w / 2 + 5, y - h / 2 + 5, w - 10, h - 10, 12); c.fill(); }
      if (u.shiny) for (let k = 0; k < 3; k++) { // 반짝 또잉이
        const a = Math.max(0, Math.sin(t * 5 + i + k * 2.1)), sx = x + [-30, 28, -22][k], sy = y + [-30, -10, 26][k], r = 4 + a * 6;
        c.fillStyle = `rgba(255,246,168,${0.4 + a * 0.6})`; c.beginPath();
        for (let q = 0; q < 8; q++) { const an = q * Math.PI / 4, rr = q % 2 ? r * 0.3 : r; c.lineTo(sx + Math.cos(an) * rr, sy + Math.sin(an) * rr); }
        c.fill();
      }
      const b = bounce[i] ? Math.max(0, 1 - (nowMs - bounce[i]) / 140) : 0;
      const zz = isAsleep(i, u, t); // 💤 졸린 또잉이: 눈 감고 Zzz (누르면 깸)
      c.drawImage(ART.unit(u.j, u.g, zz), x - 42, y - 45 - b * 5, 84, 84);
      if (wokeFx[i] && t - wokeFx[i] < 0.8) { c.fillStyle = '#ffd34d'; c.font = 'bold 26px Jua, sans-serif'; c.fillText('!', x + 22, y - 36 - (t - wokeFx[i]) * 20); }
      if (u.frz > 0) { c.font = '22px sans-serif'; c.fillText('❄️', x + 14, y - 26); }
      if (zz) {
        const p = (t % 4) / 4; c.globalAlpha = Math.sin(p * Math.PI); c.fillStyle = '#cfe0ff'; c.font = 'bold 16px Jua, sans-serif';
        c.fillText('Z', x + 18 + p * 6, y - 30 - p * 16); c.font = 'bold 12px Jua, sans-serif'; c.fillText('z', x + 30 + p * 8, y - 42 - p * 18); c.globalAlpha = 1;
      }
      if (u.g < 5 && cnt[u.j][u.g] >= 2 || u.g === 5 && cnt[u.j][5] >= 3 || u.g === 6 && cnt.reduce((a, r) => a + r[6], 0) >= 3) {
        c.fillStyle = '#ffd34d'; c.strokeStyle = '#7a5300'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x + 30, y - 36); c.lineTo(x + 38, y - 24); c.lineTo(x + 22, y - 24); c.closePath(); c.fill(); c.stroke();
      }
    }
    // 선택 표시
    const su = sel >= 0 && g.slots[sel];
    if (su) {
      const [x, y, w, h] = T.SLOTS[sel], s = T.ustat(g, su, sel);
      c.strokeStyle = '#ff8fb1'; c.lineWidth = 4; c.beginPath(); c.roundRect(x - w / 2 + 3, y - h / 2 + 3, w - 6, h - 6, 13); c.stroke();
      if (s.r < 2000 && su.g < 6) { c.fillStyle = 'rgba(255,143,177,.1)'; c.beginPath(); c.arc(x, y, s.r, 0, 7); c.fill(); c.setLineDash([12, 8]); c.lineWidth = 2.5; c.stroke(); c.setLineDash([]); }
    } else if (sel >= 0) sel = -1;

    // 몬스터
    let boss = null;
    for (const e of g.en) {
      const sz = e.rad * 2.9, img = e.gift ? ART.gift() : e.fake ? ART.unit(e.fj, 0) : ART.mon(e.mon);
      if (e.special) glow(e.x, e.y, e.rad * 1.6, '#ffd34d');
      if (e.golden) glow(e.x, e.y, e.rad * 1.9 + Math.sin(t * 10) * 4, '#ffd34d');
      if (e.shadow) glow(e.x, e.y, e.rad * 2 + Math.sin(t * 4) * 6, '#6a2cff');
      if (e.grudge) glow(e.x, e.y, e.rad * (1.4 + 0.15 * e.grudge) + Math.sin(t * 9) * 3, '#ff3b3b');
      if (e.slime != null) glow(e.x, e.y, e.rad * 1.5, '#7dffb0');
      if (e.heal) glow(e.x, e.y, e.rad * 1.5 + Math.sin(t * 5) * 3, '#5dff8a');
      const invA = e.inv ? (T.invHid(g, e) ? 0.12 : 0.85) : 1; // 🌫️ 투명 유령
      // 반딧불 유령: 등불 근처에서만 또렷하고, 어두운 곳에선 희미
      const ghostA = e.ghost ? (M.LAMPS.some(([lx, ly]) => Math.hypot(e.x - lx, e.y - ly) <= T.LAMP_R) || mouse && Math.hypot(e.x - mouse[0], e.y - mouse[1]) <= TORCH_R ? 1 : 0.15) : 1;
      if (e.ghost) { c.globalAlpha = ghostA; glow(e.x, e.y, e.rad * 1.7, '#d6ff8c'); c.globalAlpha = 1; }
      if (e.boss && !boss) boss = e;
      // 걸을 때 통통 + 가는 방향 바라보기 (기절 중엔 멈춤)
      const nx = T.posAt(e.d + 3)[0], flip = nx < e.x - 0.5 ? -1 : 1, hop = e.stunT > 0 ? 0 : Math.sin(t * 11 + e.id * 1.7);
      const zg = T.inZG(e.x, e.y), fl = zg ? 20 + Math.sin(t * 2 + e.id) * 10 : 0; // 🌌 무중력: 둥실 크게
      if (zg) { glow(e.x, e.y - fl, e.rad * 2.8 + Math.sin(t * 4 + e.id) * 4, 'rgba(190,110,255,.8)'); c.fillStyle = '#efe0ff'; for (let k = 0; k < 3; k++) { const a = t * 1.5 + e.id + k * 2.1; c.fillRect(e.x + Math.cos(a) * e.rad * 1.3 - 2, e.y - fl + Math.sin(a) * e.rad * 0.8 - 2, 4, 4); } }
      c.save(); c.translate(e.x, e.y + sz * 0.36 - fl);
      c.scale(flip * (1 - hop * 0.04), 1 + hop * 0.06);
      if (e.stunT > 0) c.globalAlpha = 0.75;
      if (e.inv) { c.globalAlpha *= invA; c.filter = 'saturate(.3) brightness(1.4)'; }
      if (e.golden) c.filter = 'sepia(1) saturate(4) hue-rotate(-12deg) brightness(1.15)';
      if (e.ghost) { c.filter = 'grayscale(1) brightness(1.9)'; c.globalAlpha = ghostA * 0.8; }
      else if (g.night && !e.golden && !e.fake && c.filter === 'none') c.filter = 'brightness(.72)';
      c.drawImage(img, -sz / 2, -sz * 0.9, sz, sz);
      const ey = g.night && !e.ghost && !e.golden && !e.fake && !e.gift && ART.eyes(e.mon);
      const hatE = g.xmas && !e.gift && !e.fake && !e.ghost && ART.eyes(e.mon);
      if (hatE) { // 🎅 산타 모자 (눈 위쪽)
        c.filter = 'none'; c.globalAlpha = 1;
        const hx = -sz / 2 + (hatE[0] + hatE[1]) / 2 * sz, hy = -sz * 0.9 + (hatE[2] - 0.17) * sz, w = sz * 0.36, h = sz * 0.3;
        c.fillStyle = '#e8303f'; c.beginPath(); c.moveTo(hx - w / 2, hy); c.quadraticCurveTo(hx, hy - h * 1.2, hx + w * 0.55, hy - h * 0.7); c.lineTo(hx + w / 2, hy); c.closePath(); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.roundRect(hx - w / 2 - 2, hy - 4, w + 4, 8, 4); c.fill();
        c.beginPath(); c.arc(hx + w * 0.55, hy - h * 0.7, sz * 0.045, 0, 7); c.fill();
      }
      if (ey) { // 👀 밤에는 눈이 빨갛게 빛남
        c.filter = 'none'; c.globalAlpha = 0.7 + Math.sin(t * 6 + e.id) * 0.3; c.fillStyle = '#ff3048'; c.shadowColor = '#ff2040'; c.shadowBlur = 10;
        for (const ex of [ey[0], ey[1]]) { c.beginPath(); c.arc(-sz / 2 + ex * sz, -sz * 0.9 + ey[2] * sz, sz * 0.035, 0, 7); c.fill(); }
        c.shadowBlur = 0;
      }
      c.restore();
      if (e.poT > 0) { c.fillStyle = 'rgba(79,209,168,.3)'; c.beginPath(); c.arc(e.x, e.y, e.rad, 0, 7); c.fill(); }
      if (e.slT > 0) { c.strokeStyle = 'rgba(120,190,255,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(e.x, e.y, e.rad + 3, 0, 7); c.stroke(); }
      if (e.stunT > 0) { c.fillStyle = '#ffe14d'; c.font = '16px sans-serif'; c.fillText('★', e.x - 6 + Math.sin(t * 12) * 8, e.y - e.rad - 18); }
      if (e.heal) { c.fillStyle = '#5dff8a'; c.font = 'bold 18px sans-serif'; c.fillText('✚', e.x + e.rad - 4, e.y - e.rad - 12); }
      if (e.grudge) { c.font = '18px sans-serif'; c.fillText('💢'.repeat(e.grudge), e.x - e.rad, e.y - e.rad - 14); }
      if (invA < 0.5) continue; // 투명할 땐 체력바도 숨김
      const bw = e.rad * 2, by = e.y - e.rad - 10;
      c.fillStyle = 'rgba(20,20,35,.75)'; c.fillRect(e.x - bw / 2 - 1, by - 1, bw + 2, 7);
      const hr = e.hp / e.max;
      c.fillStyle = hr > 0.5 ? '#5fd68a' : hr > 0.25 ? '#ffc24d' : '#ff6b6b'; c.fillRect(e.x - bw / 2, by, bw * hr, 5);
      if (e.sh > 0) { c.fillStyle = '#7fd8ff'; c.fillRect(e.x - bw / 2, by - 4, bw * e.sh / e.shMax, 3); }
      if (e.vuT > 0) { c.fillStyle = '#ffb36b'; c.fillRect(e.x + bw / 2 + 2, by - 1, 4, 7); }
    }
    // 🎣 낚시할 수 있으면 연못마다 찌가 둥실
    if (T.hasPond() && g.fishS !== g.stage) for (const [pc, pr] of pondTops()) {
      c.font = '46px sans-serif'; c.fillText('🎣', (pc + 1) * M.CW - 23, (pr + 1) * M.CH + 16 + Math.sin(t * 3 + pc) * 4);
    }
    // 💬 말풍선
    bubbles = bubbles.filter(b => t - b.t0 < 2.6 && g.slots[b.i]);
    for (const b of bubbles) {
      const [x, y] = T.SLOTS[b.i]; c.font = 'bold 25px Jua, sans-serif';
      const w = c.measureText(b.s).width + 28, bx = Math.min(T.W - w - 4, Math.max(4, x - w / 2)), by = Math.max(4, y - 96);
      c.globalAlpha = Math.min(1, (2.6 - (t - b.t0)) / 0.3, (t - b.t0) / 0.15);
      c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2;
      c.beginPath(); c.roundRect(bx, by, w, 42, 18); c.moveTo(x - 9, by + 41); c.lineTo(x, by + 54); c.lineTo(x + 9, by + 41); c.fill();
      c.fillStyle = '#3a2a4a'; c.textAlign = 'center'; c.fillText(b.s, bx + w / 2, by + 30); c.textAlign = 'start'; c.globalAlpha = 1;
    }

    // 효과
    fx = fx.filter(f => (f.t += dt) < f.life);
    for (const f of fx) {
      const p = f.t / f.life;
      c.globalAlpha = 1 - p;
      c.strokeStyle = c.fillStyle = f.c;
      switch (f.k) {
        case 'shot': { const hx = f.x + (f.tx - f.x) * Math.min(1, p * 2), hy = f.y + (f.ty - f.y) * Math.min(1, p * 2);
          c.lineWidth = f.w; c.beginPath(); c.moveTo(f.x + (f.tx - f.x) * Math.max(0, p * 2 - 0.6), f.y + (f.ty - f.y) * Math.max(0, p * 2 - 0.6)); c.lineTo(hx, hy); c.stroke(); break; }
        case 'boom': c.globalAlpha = 0.5 * (1 - p); c.beginPath(); c.arc(f.x, f.y, f.r * (0.4 + 0.6 * p), 0, 7); c.fill(); break;
        case 'beam': c.lineWidth = f.l[4] * (1 - p * 0.6); c.globalAlpha = 0.55 * (1 - p); c.beginPath(); c.moveTo(f.l[0], f.l[1]); c.lineTo(f.l[2], f.l[3]); c.stroke(); break;
        case 'slash': c.lineWidth = 4; c.beginPath(); c.arc(f.x, f.y, 24, f.a, f.a + 1.8 * (0.3 + p)); c.stroke(); break;
        case 'pop': c.lineWidth = 3; c.beginPath(); c.arc(f.x, f.y, f.r * (0.3 + 0.7 * p), 0, 7); c.stroke(); break;
        case 'txt': c.font = 'bold 22px Jua, sans-serif'; c.textAlign = 'center'; c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 4; c.strokeText(f.s, f.x, f.y - p * 30); c.fillText(f.s, f.x, f.y - p * 30); c.textAlign = 'start'; break;
        case 'bolt': { c.lineWidth = 5; c.beginPath(); let bx = f.x + 30, by = 0; c.moveTo(bx, by); // 지그재그 번개
          for (let k = 1; k <= 6; k++) { by = f.y * k / 6; bx = f.x + (k < 6 ? (k % 2 ? -22 : 22) : 0); c.lineTo(bx, by); } c.stroke(); break; }
      }
    }
    c.globalAlpha = 1;

    if (drag && drag.moved) {
      const u = g.slots[drag.i];
      if (u) { c.globalAlpha = 0.85; c.drawImage(ART.unit(u.j, u.g), drag.x - 48, drag.y - 52, 96, 96); c.globalAlpha = 1; }
    }
    if (boss) { // 보스 체력바
      const w = 520, x = (T.W - w) / 2, y = 6;
      c.fillStyle = 'rgba(20,16,40,.85)'; c.beginPath(); c.roundRect(x - 8, y, w + 16, 40, 10); c.fill();
      c.fillStyle = '#3a2440'; c.fillRect(x, y + 24, w, 10);
      c.fillStyle = '#ff6b6b'; c.fillRect(x, y + 24, w * boss.hp / boss.max, 10);
      if (boss.sh > 0) { c.fillStyle = '#7fd8ff'; c.fillRect(x, y + 20, w * boss.sh / boss.shMax, 4); }
      c.fillStyle = '#fff'; c.font = '17px Jua, sans-serif'; c.textAlign = 'center';
      c.fillText((boss.special ? '특수보스 ' + boss.special + '단계 · ' : '') + T.MONS[boss.mon].name + '  ' + fmt(boss.hp + boss.sh), T.W / 2, y + 18);
      c.textAlign = 'start';
    }
    if (g.night && mouse) { // 🔦 마우스 불빛
      const gr = c.createRadialGradient(mouse[0], mouse[1], 10, mouse[0], mouse[1], TORCH_R);
      gr.addColorStop(0, 'rgba(255,240,200,.22)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
      c.globalCompositeOperation = 'lighter'; c.fillStyle = gr; c.fillRect(mouse[0] - TORCH_R, mouse[1] - TORCH_R, TORCH_R * 2, TORCH_R * 2); c.globalCompositeOperation = 'source-over';
    }
    if (star) { // ⭐ 별똥별
      const p = star.t / star.life, x = star.x0 + star.dx * p, y = star.y0 + star.dy * p, a = Math.min(1, (1 - p) * 3);
      const gr = c.createLinearGradient(x, y, x - star.dx * 0.25, y - star.dy * 0.25);
      gr.addColorStop(0, `rgba(255,250,210,${a})`); gr.addColorStop(1, 'rgba(255,250,210,0)');
      c.strokeStyle = gr; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x - star.dx * 0.25, y - star.dy * 0.25); c.stroke();
      c.globalAlpha = a; glow(x, y, 26, '#fff6b0'); c.globalAlpha = 1;
    }
    if (!M.space) drawWeather(c, t); // 우주엔 비·눈 없음
    drawMascot(c, t);
    if (g.shop) { // 🏪 입구 옆 상인 또잉이 (누르면 가게)
      const [sx, sy] = shopPos(), b = Math.abs(Math.sin(t * 3)) * 4;
      glow(sx, sy, 46, 'rgba(255,211,77,.5)'); c.drawImage(ART.unit(6, 1), sx - 30, sy - 34 - b, 60, 60);
      c.font = '22px sans-serif'; c.textAlign = 'center'; c.fillText('🏪', sx, sy - 40 - b); c.textAlign = 'start';
    }
    if (ART.WINTER || T.weather(g) === 'snow') { // 겨울·눈 날씨: 내리는 눈 (시간으로만 계산, 상태 없음)
      c.fillStyle = 'rgba(255,255,255,.85)';
      for (let k = 0; k < 90; k++) {
        const sp = 30 + (k * 37) % 50, x = (k * 197.3 + Math.sin(t * 0.8 + k) * 18) % T.W, y = (t * sp + k * 131.7) % (T.H + 20) - 10;
        c.beginPath(); c.arc(x, y, 1.5 + (k % 3), 0, 7); c.fill();
      }
    }
    for (let k = cheerFx.length - 1; k >= 0; k--) { // 받은 응원이 아래에서 위로 떠오름
      const f = cheerFx[k], p = (performance.now() - f.t0) / 2200;
      if (p >= 1) { cheerFx.splice(k, 1); continue; }
      c.globalAlpha = Math.min(1, (1 - p) * 2); c.font = `${70 + p * 30}px sans-serif`; c.textAlign = 'center';
      c.fillText(f.e, f.x * T.W, T.H * (0.85 - p * 0.6)); c.textAlign = 'start'; c.globalAlpha = 1;
    }
    if (flash > 0) { c.fillStyle = `rgba(${flashCol},${flash * 0.5})`; c.fillRect(0, 0, T.W, T.H); flash -= dt; if (flash <= 0) flashCol = '255,60,80'; }
    themeFx(c, t);
  }

  // 🎨 화면 테마: 색은 CSS 필터(#cv[data-theme]), 종이결·네온 빛 번짐은 여기서 덧그림
  const THEMES = [['', '기본'], ['water', '수채화'], ['neon', '네온']];
  let theme = Math.max(0, THEMES.findIndex(x => x[0] === localStorage.getItem('mttd-theme')));
  function setTheme(i) {
    theme = i; cv.dataset.theme = THEMES[i][0]; localStorage.setItem('mttd-theme', THEMES[i][0]);
    if (!i) return;
    let used; try { used = JSON.parse(localStorage.getItem('mttd-themes-used')) || []; } catch (e) { used = []; }
    used = used.filter(k => THEMES.some(x => x[0] === k)); // 테마 이름으로 저장 (예전 번호 기록은 버림)
    if (!used.includes(THEMES[i][0])) { used.push(THEMES[i][0]); localStorage.setItem('mttd-themes-used', JSON.stringify(used)); }
    if (used.length >= THEMES.length - 1) earn('painter');
  }
  const off = document.createElement('canvas'), PX = 5; // 네온 빛 번짐: 1/5로 줄였다가 키움
  off.width = Math.ceil(T.W / PX); off.height = Math.ceil(T.H / PX);
  let paper = null;
  function neonBg(c, t) { // 네온: 맵은 어둡게, 길과 칸은 빛나는 선으로 (또잉이·몬스터는 그 위에 원래 색)
    c.fillStyle = 'rgba(8,2,26,.86)'; c.fillRect(0, 0, T.W, T.H);
    c.lineJoin = 'round'; c.shadowColor = '#22e6ff'; c.shadowBlur = 16;
    c.strokeStyle = `rgba(34,230,255,${0.75 + Math.sin(t * 2) * 0.15})`; c.lineWidth = M.CW * 0.72; c.globalAlpha = 0.18;
    c.beginPath(); M.PATH.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
    c.globalAlpha = 1; c.lineWidth = 3; c.stroke(); c.shadowBlur = 0;
    c.strokeStyle = 'rgba(255,80,220,.28)'; c.lineWidth = 1.5; c.beginPath();
    for (const [x, y, w, h] of T.SLOTS) c.roundRect(x - w / 2 + 8, y - h / 2 + 8, w - 16, h - 16, 10);
    c.stroke();
  }
  function themeFx(c, t) {
    const k = THEMES[theme][0];
    if (k === 'water') {
      if (!paper) { // 종이결: 한 번만 만들어 둠
        paper = document.createElement('canvas'); paper.width = T.W; paper.height = T.H; const p = paper.getContext('2d');
        p.fillStyle = '#fff'; p.fillRect(0, 0, T.W, T.H);
        for (let n = 0; n < 900; n++) { p.fillStyle = `rgba(${150 + Math.random() * 60},${130 + Math.random() * 60},${110 + Math.random() * 60},${0.04 + Math.random() * 0.06})`; p.beginPath(); p.arc(Math.random() * T.W, Math.random() * T.H, 10 + Math.random() * 60, 0, 7); p.fill(); }
        const v = p.createRadialGradient(T.W / 2, T.H / 2, T.H * 0.45, T.W / 2, T.H / 2, T.W * 0.7); v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(1, 'rgba(200,170,130,.5)'); p.fillStyle = v; p.fillRect(0, 0, T.W, T.H);
      }
      c.globalCompositeOperation = 'multiply'; c.drawImage(paper, 0, 0); c.globalCompositeOperation = 'source-over';
    } else if (k === 'neon') { // 어둡게 깐 뒤, 작게 줄인 그림을 키워 겹쳐서 빛이 번지게
      const o = off.getContext('2d'); o.clearRect(0, 0, off.width, off.height); o.drawImage(cv, 0, 0, off.width, off.height);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.4; c.drawImage(off, 0, 0, off.width, off.height, 0, 0, off.width * PX, off.height * PX);
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
  }
  cv.dataset.theme = THEMES[theme][0]; // 시작할 땐 칭호 검사 없이 (칭호 목록이 아래에서 정의됨)

  // 🌦️ 날씨 그림 (상태 없이 시간으로만)
  function drawWeather(c, t) {
    const w = T.weather(g);
    if (w === 'rain' || w === 'storm') {
      c.fillStyle = w === 'storm' ? 'rgba(10,12,30,.28)' : 'rgba(30,50,80,.14)'; c.fillRect(0, 0, T.W, T.H);
      c.strokeStyle = 'rgba(190,210,255,.55)'; c.lineWidth = 1.6; c.beginPath();
      for (let k = 0; k < 150; k++) { const x = (k * 173.1 + t * 140) % (T.W + 100) - 50, y = (t * 900 + k * 61.7) % (T.H + 40) - 20; c.moveTo(x, y); c.lineTo(x - 5, y + 20); }
      c.stroke();
      c.strokeStyle = 'rgba(200,220,255,.35)'; c.lineWidth = 1; // 웅덩이 물결
      for (let k = 0; k < 12; k++) { const p = (t * 1.5 + k * 0.37) % 1, x = (k * 331.7) % T.W, y = (k * 197.9) % T.H; c.beginPath(); c.ellipse(x, y, 4 + p * 16, 2 + p * 6, 0, 0, 7); c.globalAlpha = 1 - p; c.stroke(); }
      c.globalAlpha = 1;
    } else if (w === 'fog') {
      c.fillStyle = 'rgba(210,215,225,.14)'; c.fillRect(0, 0, T.W, T.H);
      for (let k = 0; k < 7; k++) {
        const x = (k * 420 + t * 18) % (T.W + 700) - 350, y = (k * 211) % T.H, r = 260 + (k % 3) * 60, gr = c.createRadialGradient(x, y, 10, x, y, r);
        gr.addColorStop(0, 'rgba(225,230,240,.32)'); gr.addColorStop(1, 'rgba(225,230,240,0)'); c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
    } else if (w === 'wind') {
      const gs = T.gust(g), sp = 300 + gs * 1200;
      c.strokeStyle = `rgba(255,255,255,${0.18 + Math.abs(gs) * 1.2})`; c.lineWidth = 2; c.beginPath();
      for (let k = 0; k < 26; k++) { const x = (t * sp + k * 257.3) % (T.W + 200) - 100, y = (k * 97.1) % T.H + Math.sin(t * 2 + k) * 10; c.moveTo(x, y); c.quadraticCurveTo(x + 30, y - 6, x + 70, y); }
      c.stroke();
      for (let k = 0; k < 14; k++) { // 날리는 나뭇잎
        const x = (t * sp * 0.8 + k * 431.9) % (T.W + 100) - 50, y = (k * 151.3 + Math.sin(t * 3 + k) * 30) % T.H;
        c.save(); c.translate(x, y); c.rotate(t * 4 + k); c.fillStyle = k % 2 ? '#8fd46f' : '#e0b04a'; c.beginPath(); c.ellipse(0, 0, 6, 3, 0, 0, 7); c.fill(); c.restore();
      }
    }
  }
  // 💬 또잉이 말풍선: 일이 생기면 아무 또잉이나 한마디 (자는 또잉이는 빼고, 한 번에 2개까지)
  const LINES = {
    boss: ['무서워…', '보스다!!', '덤벼라!'], golden: ['돈이다!', '반짝반짝!', '잡아라!'], leak: ['아야!', '놓쳤다…', '앗!'],
    bossKill: ['만세!', '해냈다!', '또잉!'], idle: ['심심해…', '빨리 하자~', '하암…'], heal: ['버섯 먼저 잡아!', '독으로 막자!'],
    chat: ['또잉!', '힘내자!', '배고파…', '오늘도 열심히!', '나 좀 강화해 줘'], night: ['어두워…', '졸려…', '별이 예쁘다'],
    winter: ['추워…', '눈이다!'], danger: ['위험해!', '정신 차려!'], win: ['이겼다!!', '최고야!'], lose: ['으앙…', '다음엔 꼭!'],
  };
  let bubbles = [], sayT = 0, idleT = 0, chatT = 30;
  function say(k, force) {
    const now = performance.now() / 1000;
    if (spect || bubbles.length >= 2 || !force && now - sayT < 4) return;
    const cand = []; g.slots.forEach((u, i) => { if (u && !bubbles.some(b => b.i === i) && !isAsleep(i, u, now)) cand.push(i); });
    if (!cand.length) return;
    const L = LINES[k]; sayT = now;
    bubbles.push({ i: cand[Math.floor(Math.random() * cand.length)], s: L[Math.floor(Math.random() * L.length)], t0: now });
  }
  // 🎣 연못 낚시: 움직이는 찌가 초록 칸에 올 때 누르기 (노란 칸 = 완벽)
  const PONDS = () => M.DECO.filter(d => d[2] === 'P');
  const pondTops = () => PONDS().filter(([c, r], _, a) => !a.some(([c2, r2]) => c2 === c - 1 && r2 === r || c2 === c && r2 === r - 1)); // 연못마다 왼쪽 위 칸
  let fishGame = null;
  function showFish() {
    if (g.over) return;
    if (g.fishS === g.stage) { toast('이번 스테이지엔 이미 낚시했어요 · 다음 스테이지에 또 와요'); return; }
    const w = 0.24, a = 0.08 + Math.random() * (0.84 - w);
    fishGame = { t0: performance.now(), z: [a, a + w], spd: 2.6 + Math.random() * 1.2 };
    openModal('fish', `<h2>🎣 연못 낚시</h2><p class="muted">찌가 <b style="color:#5fd68a">초록 칸</b>에 왔을 때 [낚아채기]! <b style="color:#ffd34d">노란 칸</b>이면 완벽 · 스테이지마다 1번</p>
      <div class="fishbar"><div class="fz" style="left:${a * 100}%;width:${w * 100}%"><i></i></div><div class="fm" id="fishM">🎏</div></div>
      <div class="row" style="margin-top:14px"><button class="big pink" data-act="fishGo">낚아채기!</button><button class="big" data-act="close">그만</button></div>`);
  }
  const fishPos = () => 0.5 - 0.5 * Math.cos((performance.now() - fishGame.t0) / 1000 * fishGame.spd);
  function fishGo() {
    if (!fishGame) return;
    const p = fishPos(), [a, b] = fishGame.z, m = (a + b) / 2; fishGame = null;
    const k = T.fish(g, Math.abs(p - m) <= (b - a) * 0.17 ? 2 : p >= a && p <= b ? 1 : 0);
    if (!k) { closeModal(); return; }
    const F = T.FISH[k], rw = T.rewardText(F[2]), junk = k !== 'miss' && !rw, isNew = k !== 'miss' && !g.o.test && !DEX.f[k];
    if (isNew) { DEX.f[k] = 1; dexDirty = true; dexSave(); }
    if (k === 'gold' || k === 'whale') { earn('goldFish'); flash = 0.5; flashCol = '255,215,80'; }
    HAudio.sys(k === 'gold' || k === 'whale' ? 'win' : k === 'miss' || junk ? 'error' : 'golden');
    openModal('fish', `<h2>🎣 연못 낚시</h2><div style="font-size:64px;text-align:center">${F[0]}</div>
      <p style="text-align:center;font-size:18px">${k === 'miss' ? F[1] : `<b>${F[1]}</b>${junk ? '… 꽝!' : '! ' + rw}`}${isNew ? ' <span style="color:#ff8fb1">· 📖 도감 새로 등록!</span>' : ''}</p>
      <div class="row" style="margin-top:12px"><button data-act="close">닫기</button></div>`);
  }
  // 🐾 마스코트 또잉이:잔디밭 바깥 둘레를 천천히 걷고, 가끔 골드를 주워 옴. 누르면 쓰다듬기
  const MPATH = (() => { const x0 = M.CW - 40, x1 = M.CW * 16 + 40, y0 = M.CH - 42, y1 = M.CH * 12 + 42; return [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]; })();
  const MLEN = MPATH.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - MPATH[i][0], q[1] - MPATH[i][1]), 0);
  function mascPos(t) {
    let d = (t * 32) % MLEN;
    for (let i = 0; i < 4; i++) { const [ax, ay] = MPATH[i], [bx, by] = MPATH[i + 1], l = Math.hypot(bx - ax, by - ay); if (d <= l) return [ax + (bx - ax) * d / l, ay + (by - ay) * d / l, Math.sign(bx - ax)]; d -= l; }
    return MPATH[0];
  }
  let mascPet = 0;
  const shopPos = () => [M.PATH[0][0] + 120, 44];
  function drawMascot(c, t) {
    const [x, y, dir] = mascPos(t), pp = mascPet ? (t * 1000 - mascPet) / 600 : 1, pet = pp < 1 ? Math.sin(pp * Math.PI) : 0;
    const hop = Math.abs(Math.sin(t * 6)) * 6 + pet * 26;
    c.save(); c.translate(x, y - hop); if (dir < 0) c.scale(-1, 1);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 26 + hop, 16, 5, 0, 0, 7); c.fill();
    c.drawImage(ART.plain(), -28, -30, 56, 56); c.restore();
    if (pet) { c.globalAlpha = 1 - pp; c.fillStyle = '#ff8fb1'; c.font = '22px sans-serif'; c.fillText('♥', x + 10, y - 40 - pp * 20); c.globalAlpha = 1; }
  }
  // 📸 결과 사진: 지금 판 모습 + 결과·칭호를 한 장으로 저장
  function saveShot() {
    const W = 1200, bh = Math.round(W * T.H / T.W), o = document.createElement('canvas'); o.width = W; o.height = bh + 170;
    const c = o.getContext('2d'), my = myTitles(), rep = myRep(), win = g.over === 'win';
    c.fillStyle = '#16142b'; c.fillRect(0, 0, W, o.height);
    c.drawImage(cv, 0, 170, W, bh);
    c.drawImage(ART.unit(g.mascJ, Math.min(5, Math.floor(g.stage / 10))), 20, 14, 140, 140);
    c.fillStyle = '#ff8fb1'; c.font = '42px Jua, sans-serif'; c.fillText('마또잉 랜타디', 175, 58);
    c.fillStyle = '#fff'; c.font = '30px Jua, sans-serif';
    c.fillText(`${rep ? TITLES[rep][0] + ' ' : ''}${$('oNick').value.trim() || '또잉이'}  🏅${my.length}`, 175, 102);
    c.fillStyle = '#ffd34d'; c.font = '28px Jua, sans-serif';
    c.fillText(g.o.mode ? `무한 모드 ${g.stage}스테이지` : g.trueEnd ? '진짜 엔딩!' : win ? `${g.N}스테이지 돌파!` : `${g.stage}스테이지에서 탈락`, 175, 142);
    c.fillStyle = '#c9c3e6'; c.font = '20px Jua, sans-serif'; c.textAlign = 'right';
    c.fillText(`${T.DIFFS[g.o.diff].n} · 목숨 ${g.lives} · 처치 ${fmt(g.st.kills)} · ${mmss(g.time)}`, W - 24, 102);
    c.fillText(new Date().toLocaleDateString('ko-KR'), W - 24, 142); c.textAlign = 'start';
    o.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `마또잉랜타디_${new Date().toISOString().slice(0, 10)}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
  }

  // ---------- 패널 ----------
  function extra(u, s) {
    switch (u.j) {
      case 0: return `${s.n}마리 베기 · 보호막 추가 ${pct(s.shB)}` + (s.exec ? ` · 처형 +${pct(s.exec)}` : '');
      case 1: return `${s.n}발` + (s.pierce ? ` · 관통 ${s.pierce}마리` : '');
      case 2: return `폭발 반경 ${Math.round(s.rad)} · 주변 ${pct(s.splash)}` + (s.chain ? ` · 연쇄 ${pct(s.chain)}` : '');
      case 3: return `치명 ${pct(s.crit)} × ${s.cm.toFixed(1)}`;
      case 4: return [s.line && '맵 관통탄', s.noArmor && '장갑 무시', s.noEvade && '회피 무시', s.noShield && '보호막 무시', s.bossM > 1 && `보스 +${pct(s.bossM - 1)}`].filter(Boolean).join(' · ') || '체력 높은 적 우선';
      case 5: return `기절 ${pct(s.stun)}` + (s.waveR ? ` · 충격파 반경 ${s.waveR} (${pct(s.waveP)})` : '');
      case 6: return `독 ${fmt(s.dmg * s.poison)}/초 · 이동속도 ${pct(s.slow)}` + (s.spread ? ` · 번짐 반경 ${s.spread}` : '');
      case 7: return `관통 폭 ${s.w} · 취약 +${pct(s.vuln)}` + (s.both ? ' · 앞뒤 양방향' : '');
    }
  }

  function renderPanels() {
    if (!g) return;
    const S = g.phase === 'wave' && g.cur ? g.cur : T.stageOf(g, g.stage);
    const isEx = g.exStage && g.stage === g.exStage.s;
    setH($('hudStats'), `<span><span class="k">스테이지</span>${isEx ? 'EX' : g.stage + '/' + (g.o.mode ? '∞' : g.N)}</span>
      <span><span class="k">${g.phase === 'wait' ? '다음 웨이브' : '남은 몬스터'}</span>${g.phase === 'wait' ? mmss(g.timer) : g.en.filter(e => e.wave).length + g.toSpawn}</span>
      <span style="color:var(--bad)"><span class="k">목숨</span>❤ ${g.lives}</span>
      <span style="color:var(--gold)"><span class="k">골드</span>${fmt(g.gold)}</span>
      <span style="color:var(--gem)"><span class="k">보석</span>💎 ${fmt(g.gems)}</span>
      <span><span class="k">클리어</span>+${g.o.goldStage}</span>
      <span><span class="k">난이도</span>${T.DIFFS[g.o.diff].n}${g.o.mode ? ' · 무한' : ''} · ${M.n}</span>
      ${g.potT > 0 ? `<span style="color:#ff9bd0"><span class="k">물약</span>🧪 ${Math.ceil(g.potT)}초</span>` : ''}
      ${(w => `<span title="${esc(T.WEATHER[w].d)}"><span class="k">날씨</span>${T.WEATHER[w].i} ${T.WEATHER[w].n}${w === 'wind' ? ` <small>${T.gust(g) >= 0 ? '+' : ''}${Math.round(T.gust(g) * 100)}%</small>` : ''}</span>`)(T.weather(g))}
      ${g.o.seat ? `<span><span class="k">자리</span>${g.o.seat}번 ${T.JOBS[T.seatJob(g.o.seat)].n}</span>` : ''}`);
    $('bCards').classList.toggle('hidden', !g.cards);
    $('bShop').classList.toggle('hidden', !g.shop);
    dexScan();
    $('drawCost').textContent = T.drawCost(g) + '골드';
    { // 🃏 내 카드: 받은 카드 + 남은 효과 + 세트 진행
      const B = g.buff, sets = T.JOBS.map((J, j) => [j, g.cardLog.filter(c => T.CARDS[c.k].job && c.j === j).length]).filter(([, n]) => n);
      const live = [B.cheap && `🎫 할인 뽑기 ${B.cheap}번 남음`, B.debt && `💸 빚: 클리어 골드 0 (${B.debt}스테이지 남음)`, B.twin && `👯 쌍둥이 합성 ${B.twin}번`, g.bossCut && '🩹 다음 보스 −20%'].filter(Boolean);
      setH($('cardPanel'), `<h3>내 카드 <span class="muted">${g.cardLog.length}장</span></h3>${g.cardLog.length
        ? `<div class="mycards">${g.cardLog.map(c => { const x = T.cardText(c); return `<span class="r${x.r}" title="${esc(x.n + ' · ' + x.d)}">${x.i}</span>`; }).join('')}</div>` : '<div class="muted">보스 스테이지를 넘기면 카드를 골라요</div>'}
        ${live.length ? `<div class="muted" style="margin-top:4px">${live.join(' · ')}</div>` : ''}
        ${sets.length ? `<div class="muted" style="margin-top:4px">세트(직업 카드 3장 → 공격력 +30%): ${sets.map(([j, n]) => `<b style="color:${ART.JOB_COL[j]}">${T.JOBS[j].n} ${g.buff.setDone[j] ? '✔' : n + '/3'}</b>`).join(' · ')}</div>` : ''}`);
    }
    $('bPicks').classList.toggle('hidden', !g.picks.length); $('nPicks').textContent = g.picks.length;
    $('bAuto').classList.toggle('on', g.auto);
    $('bHidden').classList.toggle('hidden', !(g.hidOffered && T.canHidden(g)));
    $('bPause').innerHTML = (paused ? '계속하기' : '일시정지') + ' <kbd>P</kbd>';
    $('bSnd').textContent = ['소리 꺼짐', '효과음만', '소리 켜짐'][HAudio.mode];
    $('bTheme').textContent = '🎨 ' + THEMES[theme][1];
    $('pausedTag').classList.toggle('hidden', !paused);

    setH($('specials'), '<span class="muted">특수보스</span>' + T.SPECIAL.map((sp, k) =>
      `<button data-act="sp" data-k="${k}" ${g.spCd[k] > 0 ? 'disabled' : ''} title="${T.MONS[sp.mon].name} · 체력 ${fmt(sp.hp * T.DIFFS[g.o.diff].m * g.o.hpPct / 100)} · 보상 ${sp.gold}골드">${k + 1}단계 ${g.spCd[k] > 0 ? mmss(g.spCd[k]) : '+' + sp.gold}</button>`).join(''));

    // 선택 유닛
    const u = sel >= 0 && g.slots[sel];
    if (u && (u.g === 6 || u.g === 7)) {
      const nH = T.counts(g).reduce((a, r) => a + r[6], 0);
      setH($('selPanel'), `<img src="${uimg(0, u.g)}" alt="">
        <div class="info"><div class="name" style="color:${T.GRADES[u.g].c}">${gName(0, u.g)}</div>
        <div class="muted">8직업 레전더리 공격을 각자 쿨타임으로 모두 사용 · 공격력 ×${u.g === 7 ? T.RAIN_MUL : T.HID_MUL} · 8직업 강화가 전부 적용돼요</div>
        <div class="muted">이번 스테이지 피해 ${fmt(u.dmg)} · 처치 ${u.kl}</div>
        <div class="btns">${u.g === 6 ? `<button data-act="same" ${nH >= 3 ? '' : 'disabled'} title="검정 또잉이 3마리 → 무지개 또잉이">무지개 합성 (${nH}/3) <kbd>D</kbd></button>` : ''}
        <button data-act="sell">판매 +${T.sellVal(u)} <kbd>W</kbd></button></div></div>`);
    }
    else if (u) {
      const s = T.ustat(g, u, sel), cnt = T.counts(g), same = u.g < 5 && cnt[u.j][u.g] >= 2 || u.g === 5 && cnt[u.j][5] >= 3;
      const sameG = cnt.reduce((a, r) => a + r[u.g], 0) >= 3 && u.g < 5;
      setH($('selPanel'), `<img src="${uimg(u.j, u.g)}" alt="">
        <div class="info"><div class="name" style="color:${T.GRADES[u.g].c}">${gName(u.j, u.g)}${u.shiny ? ' <span style="color:#fff6a8">✨ 반짝</span>' : ''}</div>
        <div class="stats"><span>공격력 <b>${fmt(s.dmg)}</b></span><span>공속 <b>${s.rate.toFixed(2)}</b>/초</span><span>사거리 <b>${s.r >= 2000 ? '맵 전체' : Math.round(s.r)}</b></span></div>
        <div class="muted">${extra(u, s)}${s.mato ? `<br><b style="color:${T.GRADES[8].c}">💎 마또 스킬 · ${T.MATO_SK[u.j][0]}</b>: ${T.MATO_SK[u.j][1]} · 공격력 ×${T.MATO_MUL}` : ''}${(g.night || M.lit) && T.LIT[sel] ? ' · 🏮 등불 사거리 +10%' : ''}${g.bless.includes(sel) ? ' · ✨ 축복 칸 공격력 +20%' : ''}</div>
        <div class="muted">이번 스테이지 피해 ${fmt(u.dmg)} · 처치 ${u.kl}</div>
        <div class="btns">${u.g === 8 ? '' : u.g === 5 ? `<button data-act="same" ${same ? '' : 'disabled'} title="같은 직업 레전더리 3마리 → ${T.JOBS[u.j].n} 마또">마또 합성 (${cnt[u.j][5]}/3) <kbd>D</kbd></button>` : `<button data-act="same" ${same ? '' : 'disabled'}>같은 합성 <kbd>D</kbd></button>
        <button data-act="rand" ${sameG ? '' : 'disabled'}>랜덤 합성 <kbd>A</kbd></button>`}
        <button data-act="sell">판매 +${T.sellVal(u)} <kbd>W</kbd></button></div></div>`);
    } else setH($('selPanel'), `<div class="info muted">유닛을 누르면 선택돼요 · 끌어서 자리 바꾸기<br>${T.JOBS.map((J, j) => `<b style="color:${ART.JOB_COL[j]}">${J.n}</b> ${J.d}`).join('<br>')}</div>`);

    // 몬스터 정보
    const mon = T.MONS[S.mon], tr = Object.keys(S.tr);
    const nextBoss = Math.ceil(g.stage / 10) * 10;
    setH($('monPanel'), `<h3>${g.phase === 'wave' ? '지금 웨이브' : '다음 웨이브'} · ${S.ex ? 'EX 스테이지' : S.s + '스테이지'}</h3>
      <div class="mon"><img src="${mimg(S.mon)}" alt=""><div><div class="name">${mon.name}${S.star ? ' <span style="color:var(--gold)">★' + S.star + '</span>' : ''}${S.ex ? ' <span style="color:#ff6bff">진짜 최종 보스</span>' : S.boss ? ' <span style="color:var(--bad)">보스</span>' + (g.night ? ' <span style="color:#ffe9a8">🌕 보름달</span>' : '') : ''}</div>
      <div class="muted">체력 ${fmt(S.hp)}${S.sh ? ' · 보호막 ' + fmt(S.sh) : ''} · 속도 ${Math.round(S.spd)} · ${S.count}마리</div>${g.o.res && g.o.res[S.mon] ? `<div style="color:#9fe4ff">🧪 연구 ${g.o.res[S.mon]}단계 · 주는 피해 +${Math.round(T.RES_B[g.o.res[S.mon]] * 100)}%</div>` : ''}</div></div>
      <ul class="traits">${tr.length ? tr.map(k => `<li>${T.TRAITS[k].i} <b>${T.TRAITS[k].n}</b> ${T.TRAITS[k].d}</li>`).join('') : '<li class="muted">특성 없음</li>'}</ul>
      ${S.boss && T.BOSS_SK[S.mon] ? `<div style="margin-top:6px;color:#ffb3c8">⚠️ 보스 기술 <b>${T.BOSS_SK[S.mon].n}</b> · ${T.BOSS_SK[S.mon].d}</div>` : ''}
      ${nextBoss <= g.N && !S.boss ? `<div class="muted" style="margin-top:6px">다음 보스: ${nextBoss}스테이지 ${T.MONS[T.stageOf(g, nextBoss).mon].name}${T.BOSS_SK[T.stageOf(g, nextBoss).mon] ? ' (기술: ' + T.BOSS_SK[T.stageOf(g, nextBoss).mon].n + ')' : ''}</div>` : ''}
      ${(() => { const w = T.WEATHER[T.weather(g)], nx = Math.floor((g.stage - 1) / 10) * 10 + 11, wn = nx <= g.N ? T.WEATHER[T.weatherAt(g, nx)] : null;
        return `<div class="muted" style="margin-top:6px">${w.i} 날씨 <b>${w.n}</b> · ${w.d}${wn ? `<br>예보: ${nx}스테이지부터 ${wn.i} ${wn.n}` : ''}</div>`; })()}`);

    // 보유 현황
    const cnt = T.counts(g), filled = g.slots.filter(Boolean).length;
    setH($('holdPanel'), `<h3>보유 현황 <span class="muted">${filled}/${T.NS}칸</span></h3><table class="hold"><tr><th></th>${T.GRADES.slice(0, 6).map(G => `<th style="color:${G.c}">${G.n.slice(0, 2)}</th>`).join('')}</tr>
      ${T.JOBS.map((J, j) => `<tr><td class="jn" style="color:${ART.JOB_COL[j]}">${J.n}</td>${cnt[j].slice(0, 6).map((n, G) => n ? `<td><a href="#" data-act="find" data-j="${j}" data-g="${G}" style="color:${T.GRADES[G].c}">${n}</a></td>` : '<td class="z">·</td>').join('')}</tr>`).join('')}</table>
      ${cnt.some(r => r[8]) ? `<div style="margin-top:6px;color:${T.GRADES[8].c}">💎 마또 ${T.JOBS.map((J, j) => cnt[j][8] ? `<a href="#" data-act="find" data-j="${j}" data-g="8" style="color:inherit">${J.n} ${cnt[j][8]}</a>` : '').filter(Boolean).join(' · ')}</div>` : ''}
      ${[6, 7].filter(G => cnt.some(r => r[G])).map(G => `<div style="margin-top:6px;color:${T.GRADES[G].c}">${G === 6 ? '검정' : '무지개'} 또잉이 <a href="#" data-act="find" data-j="0" data-g="${G}" style="color:inherit">${cnt.reduce((a, r) => a + r[G], 0)}</a></div>`).join('')}`);

    // 직업 강화
    setH($('upPanel'), `<h3>직업 강화 <span class="muted">💎 ${fmt(g.gems)}</span> <button data-act="buyGems" ${g.gold < T.GEM_BUY[0] ? 'disabled' : ''}>💰${T.GEM_BUY[0]} → 💎${T.GEM_BUY[1]}</button></h3><div class="up"><span></span><span class="muted">공격력</span><span class="muted">고유 1</span><span class="muted">고유 2</span>
      ${T.JOBS.map((J, j) => `<span class="jn" style="color:${ART.JOB_COL[j]}">${J.n}</span>` + [0, 1, 2].map(k => {
        const lv = g.up[j][k], max = k && lv >= T.UP_MAX, cost = T.upCost(g, j, k), U = k ? T.UPG[j][k - 1] : null;
        return `<button data-act="up" data-j="${j}" data-k="${k}" ${max || g.gems < cost ? 'disabled' : ''} title="${k ? U[0] + ': ' + U[1] : '공격력 +15%/단계 (무제한)'}">${k ? U[0] + ' ' + lv + '/' + T.UP_MAX : '+' + lv * 15 + '%'}<br><small>${max ? '최대' : '💎 ' + cost}</small></button>`;
      }).join('')).join('')}</div>`);

    // 미션: 달성(받기 대기)은 맨 위 + 받기 버튼
    const allM = T.MISSIONS.filter(m => (m.k !== 'seat' || g.o.seat) && (!m.inf || g.o.mode)), sj = g.o.seat ? T.seatJob(g.o.seat) : 0;
    const ready = allM.filter(m => g.mready[m.id]), nReady = k => ready.filter(m => m.k === k).length;
    const ms = allM.filter(m => misTab === 'done' ? g.mdone[m.id] : m.k === misTab).sort((x, y) => !!g.mready[y.id] - !!g.mready[x.id]);
    const tabs = [['combo', '조합'], ['chal', '도전'], ['cum', '누적']].concat(g.o.seat ? [['seat', '자리']] : [], [['secret', '???'], ['done', '완료']]);
    $('bClaim').classList.toggle('hidden', !ready.length); $('nClaim').textContent = ready.length;
    setH($('misPanel'), `<h3>미션 <span class="muted">${Object.keys(g.mdone).length}/${allM.length}</span>${ready.length ? ` <button class="claim" data-act="claimAll">모두 받기 ${ready.length}</button>` : ''}</h3>
      <div class="tabs">${tabs.map(([k, n]) => `<button data-act="tab" data-tab="${k}" class="${misTab === k ? 'cur' : ''}">${n}${nReady(k) ? ` <b class="dot">${nReady(k)}</b>` : ''}</button>`).join('')}</div>
      <ul class="mis">${ms.map(m => {
        const done = g.mdone[m.id], rd = g.mready[m.id], v = m.k === 'cum' ? Math.min(g.st[m.key], m.goal) : m.k === 'seat' ? Math.min(cnt[sj][m.G], m.need) : 0;
        const d = m.k === 'seat' ? `${T.GRADES[m.G].n} ${T.JOBS[sj].n} ${m.need}마리${m.prev && !g.mdone[m.prev] && !g.mready[m.prev] ? ' (앞 단계 먼저)' : ''}` : m.d;
        const goal = m.k === 'seat' ? m.need : m.goal, hide = m.k === 'secret' && !done && !rd; // 숨은 미션은 달성 전까지 ???
        return `<li class="${rd ? 'ready' : done && misTab !== 'done' ? 'done' : ''}"><div class="mrow"><div><div class="mn">${done ? '✔ ' : ''}${hide ? '???' : m.n}</div><div class="muted">${hide ? '숨겨진 조건' : d}</div><div class="rw">${hide ? '보상 ???' : T.rewardText(m.rw)}</div></div>
          ${rd ? `<button class="claim" data-act="claim" data-id="${m.id}">받기</button>` : ''}</div>${(m.k === 'cum' || m.k === 'seat') && !done && !rd ? `<div class="bar"><i style="width:${v / goal * 100}%"></i></div>` : ''}</li>`;
      }).join('') || '<li class="muted">아직 없어요</li>'}</ul>`);
  }

  function buildTest() {
    $('testPanel').innerHTML = `<h3>테스트</h3><div class="testp">
      <div class="row"><select id="tJob">${T.JOBS.map((J, j) => `<option value="${j}">${J.n}</option>`).join('')}</select>
        <select id="tGr">${T.GRADES.map((G, i) => `<option value="${i}">${G.n}</option>`).join('')}</select>
        <button data-act="t-place">빈칸에 놓기</button></div>
      <div class="row"><button data-act="t-gold">+1000골드</button><button data-act="t-gems">+100보석</button><button data-act="t-heal">목숨 회복</button></div>
      <div class="row"><input id="tStage" type="number" min="1" max="${g.N}" value="10" style="width:70px"><button data-act="t-jump">스테이지 이동</button></div>
      <div class="row"><button data-act="t-now">웨이브 즉시</button><button data-act="t-kill">몬스터 제거</button></div>
      <div class="row"><button data-act="t-upmax">강화 최대</button><button data-act="t-upreset">강화 초기화</button></div></div>`;
  }

  // ---------- 모달 ----------
  function openModal(kind, html) { modalKind = kind; $('modalBox').innerHTML = html; $('modalBox').classList.toggle('wide', kind === 'watch'); $('modal').classList.remove('hidden'); }
  function closeModal() { modalKind = null; $('modal').classList.add('hidden'); }
  function showShop() {
    if (!g.shop) return closeModal();
    openModal('shop', `<h2>🏪 떠돌이 상인 <span class="muted">다음 웨이브가 끝나면 떠나요 · 💰 ${fmt(g.gold)}</span></h2>
      <div class="cards">${g.shop.items.map((it, n) => { const S = T.SHOP[it.k], can = !it.sold && g.gold >= S.p && (!S.ok || S.ok(g));
        return `<button data-act="buy" data-n="${n}" ${can ? '' : 'disabled'}><span class="ci">${S.i}</span><span class="cn">${S.n}</span><span class="cd">${S.d}</span><b style="color:var(--gold)">${it.sold ? '판매 완료' : '💰 ' + fmt(S.p)}</b></button>`; }).join('')}</div>
      <div class="row" style="margin-top:12px"><button data-act="close">닫기</button></div>`);
  }
  function showCards() {
    if (!g.cards) return closeModal();
    openModal('cards', `<h2>🃏 웨이브 카드 <span class="muted">하나를 골라요</span></h2>
      <div class="cards">${g.cards.map((c, n) => { const x = T.cardText(c); return `<button data-act="card" data-n="${n}" class="r${x.r}"><span class="crn">${x.rn}</span><span class="ci">${x.i}</span><span class="cn">${x.n}</span><span class="cd">${x.d}</span></button>`; }).join('')}</div>
      <div class="row" style="margin-top:12px"><button data-act="reroll" ${g.rerolls > 0 && g.gems >= 10 ? '' : 'disabled'}>🔄 다시 뽑기 (보석 10 · 남은 ${g.rerolls}번)</button>
        <button data-act="close">나중에 고르기</button> <span class="muted">다음 보스를 넘기면 새 카드로 바뀌어요</span></div>`);
  }
  function showPicks() {
    if (!g.picks.length) return g.cards ? showCards() : closeModal();
    const G = g.picks[0];
    openModal('picks', `<h2>선택시민 · <span style="color:${T.GRADES[G].c}">${T.GRADES[G].n}</span></h2>
      <p class="muted">원하는 직업을 골라요${g.picks.length > 1 ? ` (남은 선택 ${g.picks.length}번)` : ''}</p>
      <div class="picks">${T.JOBS.map((J, j) => `<button data-act="pick" data-j="${j}"><img src="${uimg(j, G)}" alt=""><span>${J.n}</span></button>`).join('')}</div>
      <div class="row" style="margin-top:12px"><button data-act="close">나중에 고르기</button></div>`);
  }
  function showHiddenOffer() {
    if (!T.canHidden(g)) return;
    openModal('hidden', `<div class="result"><h2>히든 직업을 여시겠습니까?</h2>
      <img src="${uimg(0, 6)}" alt="검정 또잉이" style="width:130px;height:130px">
      <p>레전더리 8직업 1마리씩을 모두 바쳐 <b>검정 또잉이</b>로 바꿔요.<br>검정 또잉이는 8직업 레전더리 공격을 모두 쓰고, 공격력도 ${T.HID_MUL}배예요.</p>
      <p style="color:var(--bad);font-weight:700">${T.hidCost(g) ? `대가: 목숨 ${T.hidCost(g)} (지금 ❤ ${g.lives} → ${g.lives - T.hidCost(g)})` : '대가: 무료 (검은 할인)'}</p>
      <div class="row center"><button class="big pink" data-act="hiddenYes">예 (${T.hidCost(g) ? '목숨 −' + T.hidCost(g) : '무료'})</button><button class="big" data-act="close">아니요</button></div>
      <p class="muted">아니요를 눌러도 나중에 위쪽 [히든 열기] 버튼으로 열 수 있어요</p></div>`);
  }
  // 칭호: 한 번 따면 이 브라우저에 계속 남고, 단체전 이름 옆에 표시 (보낼 땐 키만, 그림은 각자 목록에서)
  // [그림, 이름, 얻는 법] — 순서 = 시작 화면 표시 순서. 키는 저장·전송에 쓰니 바꾸지 말 것
  const TITLES = {
    newbie: ['🐣', '새내기 또잉이', '첫 판 시작'], pet: ['🐾', '쓰다듬기 장인', '시작 화면 또잉이 30번 쓰다듬기'], team: ['🤝', '함께해요', '단체전 1판 끝까지'],
    night: ['🌙', '밤의 또잉이', '밤 맵(밤 10시~아침 6시)에서 1판'], clear: ['🎉', '첫 클리어', '일반 모드 클리어 (몬스터 체력 100% 이상)'],
    hell: ['🔥', '헬 정복', '헬 클리어'], nightmare: ['😈', '악몽 정복', '나이트메어 클리어'], extreme: ['⚡', '익스트림 정복', '익스트림 클리어'],
    flawless: ['🛡️', '무손실', '목숨을 하나도 안 잃고 클리어'], crown: ['👑', '진짜 엔딩', '진짜 최종 보스 처치'], first: ['🥇', '단체전 1등', '단체전 최종 순위 1등'],
    inf50: ['🌗', '무한 50스테이지', '무한 모드 50스테이지'], inf100: ['🌌', '무한 100스테이지', '무한 모드 100스테이지'], inf150: ['🪐', '무한 150스테이지', '무한 모드 150스테이지'],
    shadow: ['🌑', '그림자 사냥꾼', '무한 모드 그림자 또잉이 처치'], hidden: ['🖤', '히든 개방', '검정 또잉이 만들기'], shiny: ['✨', '반짝 또잉이', '반짝 또잉이 뽑기'],
    golden: ['💰', '황금 사냥꾼', '황금 몬스터 처치'], lucky: ['🍀', '행운아', '한 판에 반짝 또잉이 + 황금 몬스터 처치'], secret: ['🎮', '비밀 커맨드', '숨겨진 커맨드 입력'],
    owl: ['🦉', '올빼미', '밤 맵에서 5판 끝내기'], wake: ['⏰', '모닝콜', '새벽 2~5시에 졸린 또잉이 10번 깨우기 (누르면 깨요)'], starHunter: ['🌠', '별 사냥꾼', '모든 판 합쳐 별똥별 20개'], midnight: ['🧛', '자정의 사냥꾼', '밤 12시 정각에 나타나는 자정의 박쥐 왕 처치'],
    mis50: ['📋', '미션 마스터', '한 판에 미션 50개 받기'], slayer: ['⚔️', '학살자', '모든 판 합쳐 몬스터 3만 마리 처치'], gacha: ['🎲', '뽑기 중독', '모든 판 합쳐 뽑기 3,000번'],
    rainbow: ['🌈', '무지개 탄생', '무지개 또잉이 만들기'], fakeHunter: ['👻', '진짜를 찾아라', '가짜 또잉이 처치'], jackpot: ['🎰', '잭팟', '골드를 정확히 7,700으로 맞추기'],
    snowman: ['❄️', '눈사람', '겨울 맵(12~2월)에서 1판'], moonHunter: ['🌕', '보름달 사냥꾼', '모든 판 합쳐 밤에 보스 10마리 처치'], twinShiny: ['💫', '반짝 쌍둥이', '한 판에 반짝 또잉이 2마리 뽑기'],
    allClear: ['🏆', '전 난이도 정복', '쉬움~익스트림 6개 난이도 모두 클리어'], bare: ['🧹', '맨주먹', '강화 없이 클리어'], gemHoard: ['💎', '보석 수집가', '보석 500개를 한 번에 들고 있기'],
    seller: ['💸', '판매왕', '모든 판 합쳐 1,000마리 판매'], streak3: ['🔁', '3연승', '3판 연속 클리어'], daily: ['📅', '개근상', '서로 다른 7일에 플레이'],
    xmas: ['🎄', '메리 또잉마스', '크리스마스(12/24~25)에 1판'], santa: ['🎅', '산타 도우미', '모든 판 합쳐 선물상자 몬스터 10개 열기 (크리스마스)'],
    dexU: ['🧑‍🔬', '또잉이 박사', '도감의 또잉이 58칸 모두 채우기 (마또 포함)'], dexM: ['🔬', '몬스터 박사', '도감의 일반 몬스터 60종 모두 잡기'],
    fullBus: ['👥', '만원 버스', '5명 이상 단체전 1판 끝까지'], silver: ['🥈', '아깝다', '단체전 최종 순위 2등 3번'], host5: ['🎤', '방장님', '방을 만들어 단체전 5판 끝까지'],
    goldFish: ['🐟', '황금 낚시꾼', '등불 마을 연못에서 황금 물고기나 아기 고래 낚기'], research: ['🧪', '몬스터 연구가', '몬스터 하나를 연구 3단계까지 (도감에서 확인)'], space: ['🚀', '우주 비행사', '우주 정거장 맵 클리어'],
    grudge3: ['😤', '앙금 청산', '3단계(💢💢💢) 복수 몬스터 처치'], painter: ['🖌️', '화가', '화면 테마(수채화·네온) 모두 써 보기'],
    dexF: ['🎣', '물고기 박사', '도감의 낚시 13종 모두 낚기 (달빛 오징어는 밤에만)'],
    mato: ['💠', '마또 장인', '마또 만들기 (같은 직업 레전더리 3마리 합성)'], mato4: ['🔷', '마또 사천왕', '서로 다른 직업 마또 4마리 동시에'],
    matoAll: ['💎', '다이아 군단', '8직업 마또 1마리씩 동시에'], upGod: ['⚒️', '강화의 신', '고유 강화 하나를 30단계(최대)까지'],
    dexMato: ['📘', '마또 도감', '도감의 마또 8종 모두 모으기'],
  };
  const NM_TIER = n => n >= 35 ? 4 : n >= 25 ? 3 : n >= 15 ? 2 : n >= 5 ? 1 : 0; // 칭호 개수 → 이름 색 (동·은·금·무지개)
  const repOf = p => (typeof p.rp === 'string' && ttl(p).includes(p.rp)) ? TITLES[p.rp][0] + ' ' : ''; // 대표 칭호 (가진 것만)
  const nameOf = p => `${repOf(p)}<b class="nm${NM_TIER(ttl(p).length)}">${esc(String(p.n).slice(0, 8))}</b>`;
  const myRep = () => { const r = localStorage.getItem('mttd-rep'); return myTitles().includes(r) ? r : ''; };
  const bump = key => { const n = +(localStorage.getItem(key) || 0) + 1; localStorage.setItem(key, n); return n; };
  const ttl = p => Array.isArray(p.tt) ? [...new Set(p.tt.filter(k => typeof k === 'string' && TITLES[k]))] : []; // 받은 값은 검사
  const myTitles = () => { try { return (JSON.parse(localStorage.getItem('mttd-titles')) || []).filter(k => TITLES[k]); } catch (e) { return []; } };
  function earn(k) {
    const my = myTitles(); if (!TITLES[k] || my.includes(k) || g && g.o.test) return;
    my.push(k); localStorage.setItem('mttd-titles', JSON.stringify(my));
    toast(`칭호 획득: ${TITLES[k][0]} ${TITLES[k][1]}`); renderBest();
    if (room) room.presence({ tt: my });
  }
  // 이름 옆: 🏅개수 + 그림들 (마우스를 올리면 이름 목록)
  const titleOf = (p, plain) => {
    const ks = ttl(p);
    if (plain) return ' 🏅' + ks.length;
    return ` <span class="ttl" title="${esc(ks.map(k => TITLES[k][1]).join(', ') || '칭호 없음')}"><b>🏅${ks.length}</b> ${ks.map(k => TITLES[k][0]).join('')}</span>`;
  };
  // 판이 끝날 때 받는 칭호 (테스트 모드·체력 낮춘 판은 클리어 칭호 없음)
  function endTitles() {
    addCum();
    if (room) earn('team');
    if (g.night && !g.o.test) { const n = +(localStorage.getItem('mttd-nights') || 0) + 1; localStorage.setItem('mttd-nights', n); if (n >= 5) earn('owl'); }
    if (g.trueEnd) earn('crown');
    if (room && !g.o.test) {
      if (Object.keys(room.all).length >= 5) earn('fullBus');
      if (room.isHost && bump('mttd-hosted') >= 5) earn('host5');
    }
    const won = g.over === 'win' && !g.o.mode && g.o.hpPct >= 100;
    if (!g.o.test && !g.o.mode) { if (won) { if (bump('mttd-winstreak') >= 3) earn('streak3'); } else localStorage.setItem('mttd-winstreak', 0); }
    if (!won) return;
    earn('clear'); if (g.lives === g.lives0) earn('flawless'); if (!g.st.ups) earn('bare'); if (M.space) earn('space');
    earn(['', '', '', 'hell', 'nightmare', 'extreme'][g.o.diff]);
    if (!g.o.test) {
      let cl = []; try { cl = JSON.parse(localStorage.getItem('mttd-cleared')) || []; } catch (e) { }
      if (!cl.includes(g.o.diff)) cl.push(g.o.diff); localStorage.setItem('mttd-cleared', JSON.stringify(cl));
      if (T.DIFFS.every((_, i) => cl.includes(i))) earn('allClear');
    }
  }
  // 모든 판 합친 처치·뽑기 (이번 판에서 아직 안 더한 만큼만)
  function addCum() {
    if (!g || g.o.test) return;
    const add = (key, v) => { const n = +(localStorage.getItem(key) || 0) + v; localStorage.setItem(key, n); return n; };
    if (add('mttd-kills', g.st.kills - g.cumK) >= 30000) earn('slayer');
    if (add('mttd-draws', g.st.draws - g.cumD) >= 3000) earn('gacha');
    if (add('mttd-sells', g.st.sells - g.cumS) >= 1000) earn('seller');
    if (g.night && add('mttd-moonboss', g.st.boss - g.cumB) >= 10) earn('moonHunter');
    g.cumK = g.st.kills; g.cumD = g.st.draws; g.cumS = g.st.sells; g.cumB = g.st.boss;
  }

  // 무한 모드 최고 기록 (난이도별)
  const bests = () => { try { return JSON.parse(localStorage.getItem('mttd-best')) || {}; } catch (e) { return {}; } };
  function saveBest(diff, stage) {
    const b = bests(), isNew = stage > (b[diff] || 0);
    if (isNew) { b[diff] = stage; localStorage.setItem('mttd-best', JSON.stringify(b)); }
    renderBest();
    return { best: b[diff], isNew };
  }
  function renderBest() {
    const b = bests(), ks = Object.keys(b).filter(k => T.DIFFS[k]), my = myTitles();
    $('bestLine').innerHTML = (ks.length ? '무한 모드 최고 기록 · ' + ks.map(k => `${T.DIFFS[k].n} ${b[k]}스테이지`).join(' · ') : '')
      + `<div style="margin:6px 0"><button data-act="dex">📖 도감 · 또잉이 ${dexCount()[0]}/${dexCount()[1]} · 몬스터 ${dexCount()[2]}/${dexCount()[3]} · 물고기 ${dexFKeys().filter(k => DEX.f[k]).length}/${dexFKeys().length}</button></div>`
      + `<div class="titles">내 칭호 <b class="nm${NM_TIER(my.length)}">${my.length}/${Object.keys(TITLES).length}</b> <span class="muted">· 딴 칭호를 누르면 대표 칭호(방에서 이름 앞에 표시)</span><br>${Object.keys(TITLES).map(k => my.includes(k)
        ? `<span data-act="rep" data-k="${k}" class="got${myRep() === k ? ' rep' : ''}" title="${TITLES[k][2]}">${TITLES[k][0]} ${TITLES[k][1]}</span>` : `<span class="locked" title="얻는 법: ${TITLES[k][2]}">🔒 ${TITLES[k][1]}</span>`).join(' ')}</div>`;
  }

  // 📖 도감: 만든 또잉이(직업×등급 + 히든)와 잡은 몬스터를 이 브라우저에 기록. 못 본 건 실루엣
  let DEX; try { DEX = JSON.parse(localStorage.getItem('mttd-dex')) || {}; } catch (e) { DEX = {}; }
  DEX.u = DEX.u || {}; DEX.m = DEX.m || {}; DEX.v = DEX.v || {}; DEX.f = DEX.f || {}; DEX.k = DEX.k || {};
  const resLvOf = id => T.resLv(DEX.k[id] || 0, !!T.MONS[id].boss);
  const resTable = () => { const r = {}; for (const m of T.MONS.slice(1)) { const l = resLvOf(m.id); if (l) r[m.id] = l; } return r; };
  const dexFKeys = () => Object.keys(T.FISH).filter(k => k !== 'miss');
  let dexDirty = false;
  const DEX_V = [['golden', '💰', '황금 몬스터'], ['fake', '👻', '가짜 또잉이'], ['ghost', '🦉', '반딧불 유령'], ['gift', '🎁', '선물상자'],
    ['slime', '🟢', '분열 슬라임'], ['heal', '🍄', '치유 버섯'], ['inv', '🌫️', '투명 유령'], ['grudge', '😡', '복수 몬스터']];
  const dexUKeys = () => T.JOBS.flatMap((_, j) => [0, 1, 2, 3, 4, 5, 8].map(G => j + '_' + G)).concat(['h_6', 'h_7']);
  const dexMKeys = () => T.MONS.slice(1).map(m => m.id);
  const dexCount = () => [dexUKeys().filter(k => DEX.u[k]).length, dexUKeys().length, dexMKeys().filter(k => DEX.m[k]).length + DEX_V.filter(([k]) => DEX.v[k]).length, dexMKeys().length + DEX_V.length];
  function dexSave() {
    if (!dexDirty) return; dexDirty = false; localStorage.setItem('mttd-dex', JSON.stringify(DEX));
    if (dexUKeys().every(k => DEX.u[k])) earn('dexU');
    if (T.JOBS.every((_, j) => DEX.u[j + '_8'])) earn('dexMato');
    if (T.MONS.slice(1, 61).every(m => DEX.m[m.id])) earn('dexM');
    if (dexFKeys().every(k => DEX.f[k])) earn('dexF');
  }
  function dexScan() {
    if (!g || g.o.test) return;
    for (const u of g.slots) if (u) { const k = u.g === 6 || u.g === 7 ? 'h_' + u.g : u.j + '_' + u.g; if (!DEX.u[k]) { DEX.u[k] = 1; dexDirty = true; } }
    dexSave();
  }
  function dexKill(e) {
    if (!g || g.o.test) return;
    if (e.v) { if (!DEX.v[e.v]) { DEX.v[e.v] = 1; dexDirty = true; } } else if (e.mon && !DEX.m[e.mon]) { DEX.m[e.mon] = 1; dexDirty = true; }
    if (e.mon) { // 🧪 연구: 모든 판 합친 처치 수
      const b = !!T.MONS[e.mon].boss, l0 = T.resLv(DEX.k[e.mon] || 0, b); DEX.k[e.mon] = (DEX.k[e.mon] || 0) + 1; dexDirty = true;
      const l1 = T.resLv(DEX.k[e.mon], b);
      if (l1 > l0) { toast(`🧪 ${T.MONS[e.mon].name} 연구 ${l1}단계! 다음 판부터 이 몬스터에게 피해 +${Math.round(T.RES_B[l1] * 100)}%`); HAudio.sys('mission'); if (l1 >= 3) earn('research'); }
    }
  }
  function showDex(tab) {
    const [u, un, m, mn] = dexCount(), sil = 'style="filter:brightness(0) opacity(.35)"';
    const body = tab === 'u'
      ? `<table class="dex"><tr><th></th>${[0, 1, 2, 3, 4, 5, 8].map(G => `<th style="color:${T.GRADES[G].c}">${T.GRADES[G].n}</th>`).join('')}</tr>${T.JOBS.map((J, j) => `<tr><td style="color:${ART.JOB_COL[j]}">${J.n}</td>${[0, 1, 2, 3, 4, 5, 8].map(G => `<td><img src="${uimg(j, G)}" ${DEX.u[j + '_' + G] ? `title="${gName(j, G)}${G === 8 ? ' · ' + T.MATO_SK[j][0] + ': ' + T.MATO_SK[j][1] : ''}"` : sil + ' title="???"'}></td>`).join('')}</tr>`).join('')}</table>
        <div class="dexrow">${[6, 7].map(G => `<span><img src="${uimg(0, G)}" ${DEX.u['h_' + G] ? '' : sil}> ${DEX.u['h_' + G] ? gName(0, G) : '???'}</span>`).join('')}</div>`
      : tab === 'f' ? `<div class="dexgrid">${dexFKeys().map(k => { const F = T.FISH[k], rw = T.rewardText(F[2]); return `<span title="${DEX.f[k] ? F[1] + ' · ' + (rw || '꽝') + (F[5] ? ' · 밤에만' : '') : '???'}"><b style="font-size:40px;${DEX.f[k] ? '' : 'filter:brightness(0) opacity(.35)'}">${F[0]}</b><small>${DEX.f[k] ? F[1] : '???'}</small></span>`; }).join('')}</div>`
      : `<div class="dexgrid">${T.MONS.slice(1).map(mo => { const l = resLvOf(mo.id), n = DEX.k[mo.id] || 0, nx = (mo.boss ? T.RES_NB : T.RES_N)[l + 1];
          return `<span class="${l ? 'res' + l : ''}" title="${DEX.m[mo.id] ? esc(mo.name) + ` · ${n.toLocaleString()}마리 처치` + (l ? ` · 연구 ${l}단계 (피해 +${Math.round(T.RES_B[l] * 100)}%)` : '') + (nx ? ` · 다음 단계까지 ${(nx - n).toLocaleString()}마리` : ' · 연구 완료!') : '???'}"><img src="${mimg(mo.id)}" ${DEX.m[mo.id] ? '' : sil}>${l ? `<i class="rl">🧪${l}</i>` : ''}<small>${DEX.m[mo.id] ? esc(mo.name) : '???'}</small></span>`; }).join('')}
        ${DEX_V.map(([k, i, n]) => `<span><b style="font-size:40px;${DEX.v[k] ? '' : 'filter:brightness(0) opacity(.35)'}">${i}</b><small>${DEX.v[k] ? n : '???'}</small></span>`).join('')}</div>`;
    openModal('dex', `<h2>📖 도감</h2>
      <div class="tabs"><button data-act="dex" data-tab="u" class="${tab === 'u' ? 'cur' : ''}">또잉이 ${u}/${un}</button><button data-act="dex" data-tab="m" class="${tab === 'm' ? 'cur' : ''}">몬스터 ${m}/${mn}</button><button data-act="dex" data-tab="f" class="${tab === 'f' ? 'cur' : ''}">🎣 물고기 ${dexFKeys().filter(k => DEX.f[k]).length}/${dexFKeys().length}</button></div>
      ${tab === 'm' ? '<p class="muted" style="margin:0 0 6px">🧪 연구: 같은 몬스터를 모든 판 합쳐 100 · 500 · 2,000마리 잡으면(보스는 3 · 10 · 30) 다음 판부터 그 몬스터에게 피해 +3 · 6 · 10%</p>' : ''}<div class="dexbody">${body}</div><p class="muted">이 브라우저에 저장돼요 · 테스트 모드는 기록 안 됨</p>
      <div class="row" style="margin-top:10px"><button data-act="close">닫기</button></div>`);
  }

  renderBest(); // 도감 정의 뒤에 (시작 화면 칭호·도감 줄)

  function showDps() {
    const tot = g.dps.reduce((a, d) => a + d.dmg, 0) || 1;
    openModal('dps', `<h2>딜량 <span class="muted">직전 스테이지</span></h2>
      ${g.dps.length ? `<table class="dps"><tr><th>#</th><th>유닛</th><th>피해</th><th>비율</th><th>처치</th></tr>
      ${g.dps.slice(0, 30).map((d, i) => `<tr><td>${i + 1}</td><td style="color:${T.GRADES[d.G].c}">${gName(d.j, d.G)}</td><td class="n">${fmt(d.dmg)}</td><td class="n">${pct(d.dmg / tot)}</td><td class="n">${d.kl}</td></tr>`).join('')}</table>`
        : '<p class="muted">스테이지를 하나 끝내면 보여요</p>'}
      <div class="row" style="margin-top:12px"><button data-act="close">닫기</button></div>`);
  }
  function showHelp() { openModal('help', `<h2>게임 방법</h2><ol class="help-body">${HELP}</ol><div class="row" style="margin-top:12px"><button data-act="close">닫기</button></div>`); }
  function showResult() {
    const win = g.over === 'win', best = g.o.mode && !g.o.test ? saveBest(g.o.diff, g.stage) : null;
    openModal('result', `<div class="result"><h2>${g.o.mode ? '무한 모드 ' + g.stage + '스테이지' : g.trueEnd ? '진짜 엔딩!' : win ? g.N + '스테이지 돌파!' : '탈락했어요'}</h2>
      ${g.trueEnd ? '<p style="color:#ff9bff">목숨을 하나도 잃지 않고 진짜 최종 보스까지 쓰러뜨렸어요!</p>' : ''}
      ${best ? `<p style="color:var(--gold)">${T.DIFFS[g.o.diff].n} 무한 최고 기록 ${best.best}스테이지${best.isNew ? ' · 신기록!' : ''}</p>` : ''}
      <p>${win ? '' : g.stage + '스테이지에서 · '}남은 목숨 ${g.lives} · 처치 ${fmt(g.st.kills)} · 게임 시간 ${mmss(g.time)}</p>
      ${room ? `<p class="muted">다른 사람이 모두 끝나면 최종 순위를 알려드려요</p><div class="row center"><button class="big pink" data-act="spectate">관전하기</button><button class="big" data-act="tolobby">대기실로</button></div>`
        : `<div class="row center"><button class="big pink" data-act="again">다시 하기</button><button class="big" data-act="exit">처음으로</button></div>`}
      <div class="row center" style="margin-top:8px"><button data-act="shot">📸 결과 사진 저장</button></div></div>`);
  }
  function toast(msg) {
    const box = $('toasts'), d = document.createElement('div');
    d.className = 'toast'; d.textContent = msg; box.appendChild(d);
    setTimeout(() => d.remove(), 2200);
    while (box.children.length > 4) box.firstChild.remove();
  }

  // ---------- 입력 ----------
  function act(a, d) {
    HAudio.init(); idleT = 0;
    if (a === 'solo') return start(false);
    if (a === 'testmode') return start(true);
    if (a === 'create' || a === 'join') return netGo(a);
    if (a === 'dex') return showDex(d.tab || 'u');
    if (a === 'rep') { localStorage.setItem('mttd-rep', myRep() === d.k ? '' : d.k); renderBest(); if (room) room.presence({ rp: myRep() }); return; }
    if (a === 'chip') {
      $(d.px + '-' + d.k).value = d.v; syncChips(d.px);
      if (d.px === 'l' && room && room.isHost) room.presence({ opt: cleanOpt(readOpt('l')) });
      return;
    }
    if (room) switch (a) {
      case 'copyCode': navigator.clipboard.writeText(room.code).then(() => { $('lbCode').textContent = room.code + ' ✔'; setTimeout(() => room && ($('lbCode').textContent = room.code), 1200); }, () => { }); return;
      case 'leave': return toStart();
      case 'tolobby': return toLobby();
      case 'mstart': { // 시작할 때 참가자 모두에게 1~10번 자리를 겹치지 않게 무작위로 나눔
        if (!room.isHost) return;
        const o = Object.assign(cleanOpt(readOpt('l')), { wseed: Math.floor(Math.random() * 1e9) }), pool = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], seats = {}; // 날씨는 모두 같게
        for (let i = pool.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [pool[i], pool[k]] = [pool[k], pool[i]]; }
        Object.keys(room.all).forEach((id, i) => { seats[id] = pool[i % 10]; });
        room.presence({ opt: o, seats, gn: (+myP().gn || 0) + 1, ph: 'play' });
        return start(false, o, seats[room.me]);
      }
      case 'watch': watchId = d.id; watchPicked = true; lastWatch = 0; loop.s = 0; return;
      case 'cheer': { // 지금 보고 있는 사람에게 이모지 응원 (0.8초에 한 번)
        const to = watchTarget(), now = performance.now();
        if (!to || to === room.me) { toast('응원할 사람을 순위판에서 골라 주세요'); return; }
        if (now - lastCheer < 800 || !CHEERS.includes(d.e)) return;
        lastCheer = now; room.presence({ ch: { to, e: d.e, n: ++cheerN } }); HAudio.sys('draw');
        toast(`${String(room.all[to].n).slice(0, 8)}님에게 ${d.e} 응원!`); return;
      }
      case 'spectate': spect = true; loop.s = 0; closeModal(); return;
      case 'watchBig': openModal('watch', `<h2>관전</h2><canvas id="bigWatchCv" width="1445" height="1086" style="width:100%;border-radius:12px"></canvas><div class="row" style="margin-top:10px"><button data-act="close">닫기</button></div>`); lastWatch = 0; return;
      case 'pause': toast('멀티에서는 일시정지할 수 없어요'); return;
      case 'exit': if (g && (g.over || confirm('대기실로 돌아갈까요? 지금 판은 끝나요'))) toLobby(); return;
    }
    if (!g) return;
    switch (a) {
      case 'draw': T.draw(g); break;
      case 'draw10': T.draw10(g); break;
      case 'mergeAll': if (T.mergeAll(g)) HAudio.sys('merge'); else toast('합칠 짝이 없어요'); break;
      case 'auto': g.auto = !g.auto; toast('자동 합성 ' + (g.auto ? '켜짐' : '꺼짐')); break;
      case 'same': if (sel >= 0) T.mergeSame(g, sel); break;
      case 'rand': if (sel >= 0) T.mergeRandom(g, sel); break;
      case 'sell': if (sel >= 0 && g.slots[sel]) { T.sell(g, sel); sel = -1; } break;
      case 'up': T.upgrade(g, +d.j, +d.k); break;
      case 'buyGems': if (T.buyGems(g)) HAudio.sys('golden'); break;
      case 'sp': T.summonSpecial(g, +d.k); break;
      case 'pick': if (T.pick(g, +d.j)) showPicks(); break;
      case 'cards': showCards(); break;
      case 'shop': showShop(); break;
      case 'buy': if (T.buy(g, +d.n)) { HAudio.sys('golden'); showShop(); } break;
      case 'reroll': if (T.rerollCards(g)) { HAudio.sys('draw'); cardsSeen = g.cardsN; showCards(); } break;
      case 'shot': saveShot(); return;
      case 'card': if (T.chooseCard(g, +d.n)) { HAudio.sys('mission'); g.picks.length ? showPicks() : closeModal(); } break;
      case 'picks': showPicks(); break;
      case 'claim': T.claim(g, d.id); break;
      case 'claimAll': T.claimAll(g); break;
      case 'hidden': showHiddenOffer(); break;
      case 'hiddenYes': if (T.unlockHidden(g)) closeModal(); break;
      case 'fishGo': fishGo(); break;
      case 'find': sel = g.slots.findIndex(u => u && u.j === +d.j && u.g === +d.g); break;
      case 'dps': showDps(); break;
      case 'help': showHelp(); break;
      case 'close': closeModal(); break;
      case 'pause': if (!g.over) paused = !paused; break;
      case 'snd': HAudio.cycle(); break;
      case 'theme': setTheme((theme + 1) % THEMES.length); toast('🎨 화면 테마: ' + THEMES[theme][1]); break;
      case 'exit': if (g.over || confirm('게임을 끝내고 처음 화면으로 갈까요?')) toStart(); return;
      case 'again': start(g.o.test); return;
      case 'tab': misTab = d.tab; break;
      case 't-place': T.test.place(g, +$('tJob').value, +$('tGr').value); break;
      case 't-gold': T.test.give(g, 1000, 0); break;
      case 't-gems': T.test.give(g, 0, 100); break;
      case 't-heal': T.test.heal(g); break;
      case 't-jump': T.test.jump(g, +$('tStage').value); break;
      case 't-now': T.test.startNow(g); break;
      case 't-kill': T.test.killAll(g); break;
      case 't-upmax': T.test.upMax(g); break;
      case 't-upreset': T.test.upReset(g); break;
    }
    renderPanels();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    e.preventDefault(); act(b.dataset.act, b.dataset);
  });
  $('gSpeed').addEventListener('change', e => { if (g) g.speed = +e.target.value; });
  $('lbSetup').addEventListener('change', () => { if (room && room.isHost) room.presence({ opt: cleanOpt(readOpt('l')) }); });
  $('oCode').addEventListener('keydown', e => { if (e.key === 'Enter') netGo('join'); });
  $('modal').addEventListener('click', e => { if (e.target.id === 'modal' && modalKind !== 'result') closeModal(); });

  const KEYS = { KeyQ: 'draw', KeyE: 'draw10', KeyS: 'mergeAll', KeyR: 'auto', KeyD: 'same', KeyA: 'rand', KeyW: 'sell', KeyP: 'pause', Space: 'pause' };
  // 1 또잉(ㄸㅗㅇㅣㅇ), 2 마또(ㅁㅏㄸㅗ), 4 랜타디(ㄹㅐㄴㅌㅏㄷㅣ), 8 보스(ㅂㅗㅅㅡ) — 두벌식 자판 자리
  const SECRETS = [[1, ['^KeyE', 'KeyH', 'KeyD', 'KeyL', 'KeyD']], [2, ['KeyA', 'KeyK', '^KeyE', 'KeyH']],
    [4, ['KeyF', 'KeyO', 'KeyS', 'KeyX', 'KeyK', 'KeyE', 'KeyL']], [8, ['KeyQ', 'KeyH', 'KeyT', 'KeyM']]];
  let keyBuf = [];
  // 비밀 커맨드를 치는 중이면(앞 2글자 이상 맞음) 그 키는 단축키로 안 씀
  function secretKey(e) {
    if (/^(Shift|Control|Alt|Meta)/.test(e.code)) return false;
    keyBuf = keyBuf.concat((e.shiftKey ? '^' : '') + e.code).slice(-8);
    for (const [k, seq] of SECRETS) // 완성된 커맨드 먼저 (마또 끝 '⇧E H'가 또잉 앞부분과 같아서)
      if (keyBuf.slice(-seq.length).join() === seq.join()) { keyBuf = []; if (g && !g.over) T.secret(g, k); return true; }
    return SECRETS.some(([, seq]) => { for (let n = 2; n < seq.length; n++) if (keyBuf.slice(-n).join() === seq.slice(0, n).join()) return true; return false; });
  }
  document.addEventListener('keydown', e => {
    if (!g || (e.target.matches && e.target.matches('input,select,textarea')) || e.repeat && e.code !== 'KeyQ') return;
    if (!modalKind && secretKey(e)) return;
    if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return; // 조합키는 단축키 아님 (ㄸ = Shift+E)
    if (spect && room && !modalKind && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) { e.preventDefault(); spectCycle(e.code === 'ArrowLeft' ? -1 : 1); return; }
    if (e.code === 'Escape' && spect && !modalKind) { spect = false; return; }
    if (e.code === 'Escape') { if (modalKind && modalKind !== 'result') closeModal(); else sel = -1; renderPanels(); return; }
    if (modalKind === 'result') return;
    const a = KEYS[e.code]; // e.code라서 한글 자판이어도 동작
    if (a) { e.preventDefault(); act(a, {}); }
  });

  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * T.W / r.width, (e.clientY - r.top) * T.H / r.height]; };
  const slotAt = (x, y) => { const i = SLOT_AT[Math.floor(x / M.CW) + ',' + Math.floor(y / M.CH)]; return i == null ? -1 : i; };
  cv.addEventListener('pointerdown', e => {
    if (!g) return;
    HAudio.init();
    const [x, y] = pt(e), i = slotAt(x, y); idleT = 0;
    if (!spect && PONDS().some(([pc, pr]) => pc === Math.floor(x / M.CW) && pr === Math.floor(y / M.CH))) { showFish(); return; }
    if (!spect && g.shop) { const [sx, sy] = shopPos(); if (Math.hypot(x - sx, y - sy) < 45) { showShop(); return; } }
    if (!spect) { const [mx, my] = mascPos(performance.now() / 1000); if (Math.hypot(x - mx, y - my) < 40) {
      mascPet = performance.now(); HAudio.sys('pet'); if (bump('mttd-pets') >= 30) earn('pet'); return;
    } }
    if (star && !spect) {
      const p = star.t / star.life;
      if (Math.hypot(x - (star.x0 + star.dx * p), y - (star.y0 + star.dy * p)) < 70) { T.star(g); flash = 0.3; flashCol = '255,246,176'; star = null; return; }
    }
    if (i >= 0 && g.slots[i]) { drag = { i, x, y, sx: x, sy: y, moved: false }; cv.setPointerCapture(e.pointerId); }
    else { sel = -1; renderPanels(); }
  });
  cv.addEventListener('pointermove', e => { mouse = pt(e); });
  cv.addEventListener('pointerleave', () => { mouse = null; });
  cv.addEventListener('pointermove', e => {
    if (!drag) return;
    [drag.x, drag.y] = pt(e);
    if (Math.hypot(drag.x - drag.sx, drag.y - drag.sy) > 12) drag.moved = true;
  });
  cv.addEventListener('pointerup', () => {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.moved) {
      const j = slotAt(d.x, d.y);
      if (j >= 0 && j !== d.i) { T.swap(g, d.i, j); sel = j; }
    } else { wake(d.i); sel = sel === d.i ? -1 : d.i; }
    renderPanels();
  });
  cv.addEventListener('pointercancel', () => { drag = null; });

  requestAnimationFrame(loop);
})();
