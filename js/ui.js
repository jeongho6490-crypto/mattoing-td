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
  const gName = (j, G) => G === 6 ? '히든 · 검정 또잉이' : T.GRADES[G].n + ' ' + T.JOBS[j].n;
  const urls = {};
  const uimg = (j, G) => urls[j + '_' + G] || (urls[j + '_' + G] = ART.unit(j, G).toDataURL());
  const mimg = id => urls['m' + id] || (urls['m' + id] = ART.mon(id).toDataURL());
  const setH = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
  const SLOT_AT = {};
  T.SLOTS.forEach(([x, y], i) => { SLOT_AT[Math.floor(x / M.CW) + ',' + Math.floor(y / M.CH)] = i; });

  let g = null, paused = false, sel = -1, drag = null, fx = [], modalKind = null, lastPicks = 0, misTab = 'combo', flash = 0, flashCol = '255,60,80';
  const bounce = {};

  // ---------- 처음 화면 ----------
  const opts = (arr, cur) => arr.map((v, i) => `<option value="${v[0]}"${v[0] === cur ? ' selected' : ''}>${v[1]}</option>`).join('');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 설정 입력칸: 처음 화면(o-)과 대기실(l-)이 같은 걸 씀
  const OPTF = [['speed', '속도'], ['diff', '난이도'], ['mode', '모드'], ['gold0', '시작 골드', 0, 9999, 600], ['goldStage', '스테이지당 골드', 0, 9999, 200], ['wait', '웨이브 대기(초)', 1, 120, 10], ['hpPct', '몬스터 체력(%)', 10, 1000, 100]];
  // 칩으로 고르고, 골드·대기·체력은 직접 입력도 됨. 값은 각 항목의 input(#px-k)에 들어 있음
  const PRESET = {
    speed: T.SPEEDS.map(s => [s, 'x' + s]), diff: T.DIFFS.map((d, i) => [i, d.n, `체력 ×${d.m} · 속도 ×${d.spd} · ${d.st}스테이지`]),
    mode: [[0, '일반'], [1, '무한', '목숨이 0이 될 때까지 계속. 60스테이지 이후에도 몬스터가 계속 강해져요']],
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
    return { speed: T.SPEEDS.includes(+o.speed) ? +o.speed : 2, diff: n(o.diff, 0, T.DIFFS.length - 1, 1), mode: +o.mode === 1 ? 1 : 0, gold0: n(o.gold0, 0, 9999, 600), goldStage: n(o.goldStage, 0, 9999, 200), wait: n(o.wait, 1, 120, 10), hpPct: n(o.hpPct, 10, 1000, 100) };
  }
  $('oSetup').insertAdjacentHTML('beforeend', optFields('o'));
  $('lbSetup').innerHTML = optFields('l');
  syncChips('o'); syncChips('l');
  document.addEventListener('input', e => { if (e.target.classList && e.target.classList.contains('chip-in')) syncChips(e.target.dataset.px); });
  $('gSpeed').innerHTML = opts(T.SPEEDS.map(s => [s, s + '배속']), 2);
  $('oNick').value = localStorage.getItem('mttd-nick') || '';
  const HELP = [
    '<b>뽑기</b>(100골드)로 노멀 또잉이를 뽑아요. 직업은 8가지 중 무작위이고, 뽑을 때마다 보석도 1~3개 받아요.',
    '같은 직업, 같은 등급 <b>2마리</b>를 합성하면 한 등급 위 또잉이 1마리가 돼요. 결과 직업은 8가지 중 무작위예요. 노멀 → 커먼 → 레어 → 에픽 → 유니크 → 레전더리 6단계이고, 합칠 수 있는 또잉이에는 금색 ▲가 떠요.',
    '같은 등급이면 직업이 달라도 <b>3마리</b>를 <b>랜덤 합성</b>할 수 있어요. 10% 확률로 두 등급이 올라요.',
    '골드는 몬스터를 잡아서가 아니라 <b>웨이브의 몬스터를 모두 정리한 순간</b> 들어와요. 그래서 다음 웨이브 전에 뽑기와 합성을 해요. 시작 골드와 스테이지당 골드는 왼쪽에서 바꿀 수 있어요.',
    '다음 웨이브 타이머는 <b>이전 웨이브가 모두 사라진 뒤</b>에 흘러요. 대기 시간은 화면에 보이는 초 기준이라 배속과 상관없어요.',
    '몬스터는 왼쪽 위 <b>나무 문</b>으로 들어와 나선 길을 돌아 <b>가운데 제단</b>으로 빠져나가요. 빠져나가면 목숨이 줄어요(보스는 10). 목숨은 50이에요. 난이도가 어려울수록 몬스터 체력이 많고 조금씩 더 빨라요.',
    '10스테이지마다 <b>보스</b>가 나와요. 잡으면 <b>선택시민</b>으로 원하는 직업을 골라 받아요. 마지막 스테이지(기본 60, 나이트메어 70, 익스트림 80)까지 막으면 승리, 마지막 보스를 놓치면 바로 탈락이에요.',
    '몬스터마다 <b>특성</b>이 있어요(질주, 거구, 보호막, 재생, 장갑, 회피, 분노, 분열, 무리). 게임 중 오른쪽 몬스터 정보에서 확인하세요.',
    '<b>직업 강화</b>: 보석으로 직업마다 공격력과 고유 능력을 올려요. 그 직업 전체(앞으로 뽑을 것 포함)에 적용되고 되돌릴 수 없어요.',
    '<b>유니크·레전더리</b> 또잉이는 직업마다 전용 능력이 생겨요. 사거리가 늘고 공격 방식이 강해져요.',
    '<b>특수보스</b>는 원할 때 불러서 잡으면 골드를 줘요. 놓쳐도 목숨은 안 깎여요.',
    '사거리가 짧은 또잉이는 길 가까운 칸에, 긴 또잉이는 가운데 칸에 두면 좋아요.',
    '<b>조작</b>: 클릭 = 선택, 끌기 = 자리 바꾸기 · <kbd>Q</kbd> 뽑기 · <kbd>E</kbd> 10번 뽑기 · <kbd>D</kbd> 같은 합성 · <kbd>A</kbd> 랜덤 합성 · <kbd>W</kbd> 판매 · <kbd>S</kbd> 한꺼번에 합성 · <kbd>R</kbd> 자동 합성 · <kbd>P</kbd> 일시정지 · <kbd>Esc</kbd> 선택 해제',
  ].map(t => `<li>${t}</li>`).join('');
  $('helpStart').innerHTML = HELP;

  // 퍼레이드 또잉이를 누르면 크게 점프 + 하트 + 소리 (쓰다듬기)
  const petT = {};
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
    for (let k = 0; k < 10; k++) { const px = paradeX(now, k); if (x >= px + 10 && x <= px + 86) { petT[k] = now; HAudio.sys('pet'); break; } }
  });

  const showScreen = id => ['scStart', 'scLobby', 'scGame'].forEach(s => $(s).classList.toggle('hidden', s !== id));
  const shown = id => !$(id).classList.contains('hidden');
  // 닉네임을 비우면 '또잉이+숫자 2개'로 (여럿이 비워도 구분되게)
  const nick = () => { const el = $('oNick'); if (!el.value.trim()) el.value = '또잉이' + (10 + Math.floor(Math.random() * 90)); return el.value.trim().slice(0, 8); };

  function start(test, opt, seat) {
    HAudio.init();
    localStorage.setItem('mttd-nick', $('oNick').value.trim());
    g = T.create(Object.assign(cleanOpt(opt || readOpt('o')), { test, seat: seat ? Math.max(1, Math.min(10, seat | 0)) : 0 }));
    sel = -1; fx = []; paused = false; lastPicks = 0; flash = 0; misTab = 'combo';
    $('gSpeed').value = g.speed;
    showScreen('scGame');
    $('testPanel').classList.toggle('hidden', !test);
    $('roomPanel').classList.toggle('hidden', !room);
    if (room) $('rpCode').textContent = '방 ' + room.code;
    if (test) buildTest();
    closeModal(); renderPanels();
    HAudio.setBgm('normal');
    spect = false;
    if (room) room.presence({ pg: room.isHost ? +myP().gn : seenGn, res: null }); // 이번 판 번호 + 결과 초기화
  }
  function toStart() {
    if (room) { room.leave(); room = null; }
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
      if (kind === 'create') room = await MTTD_ROOM.host({ n: nick(), tt: myTitles(), h: 1, ph: 'lobby', opt: cleanOpt(readOpt('o')), gn: 0 });
      else {
        room = await MTTD_ROOM.join($('oCode').value, { n: nick(), tt: myTitles(), ph: 'lobby' });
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
    return ranked().map((p, i) => `<li data-act="watch" data-id="${esc(p.id)}" class="${p.id === watchId ? 'cur' : ''}"><b>${i + 1}</b> ${esc(p.n)}${titleOf(p)}${p.id === room.me ? ' <span class="tag me">나</span>' : ''}
      <span class="muted">${+p.sn >= 1 && +p.sn <= 10 && p.ph !== 'lobby' ? T.JOBS[T.seatJob(+p.sn)].n + ' · ' : ''}${p.ph === 'play' ? `${+p.st || 0}스테이지 ❤${+p.lv || 0}` : p.ph === 'lobby' ? '대기 중' : `${PH[p.ph] || ''} ${+p.st || 0}스테이지`}</span></li>`).join('');
  }
  function renderLobby() {
    const me = myP(), host = room.isHost, H = hostP();
    if (!host && H && H.opt) writeOpt('l', H.opt, true);
    $('lbSetNote').textContent = host ? '방장만 바꿀 수 있어요' : '방장이 정해요';
    const ps = Object.entries(room.all).sort((a, b) => !!b[1].h - !!a[1].h);
    $('lbCount').textContent = ps.length + '/' + MTTD_ROOM.MAX;
    setH($('lbList'), ps.map(([id, p]) => `<li><b>${esc(p.n)}</b>${titleOf(p)}${p.h ? ' <span class="tag">방장</span>' : ''}${id === room.me ? ' <span class="tag me">나</span>' : ''} <span class="muted">${PH[p.ph] || ''}</span></li>`).join(''));
    $('lbStart').classList.toggle('hidden', !host); $('lbWait').classList.toggle('hidden', host);
    const playing = ps.some(([, p]) => p.ph && p.ph !== 'lobby');
    $('lbWatch').classList.toggle('hidden', !playing);
    if (playing) { setH($('lbRank'), rankHtml()); drawBoard($('lbWatchCv'), room.all[watchTarget()]); }
  }
  let watchPicked = false; // 직접 고른 사람은 유지, 아니면 매번 '나 말고 판이 있는 사람' 우선
  function watchTarget() {
    if (watchPicked && room.all[watchId]) return watchId;
    const R = ranked(), p = R.find(p => p.id !== room.me && p.u && p.ph === 'play') || R.find(p => p.id !== room.me && p.u) || R.find(p => p.u);
    return (watchId = p ? p.id : null);
  }
  function renderRoom() {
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
        if (!u || !(u.j >= 0 && u.j < 8 && u.g >= 0 && u.g < 7)) return;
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
    c.fillText(p ? `${String(p.n).slice(0, 8)}${titleOf(p, true)} · ${+p.st || 0}스테이지 · ❤${+p.lv || 0}${p.ph === 'dead' ? ' · 탈락' : p.ph === 'won' ? ' · 클리어' : ''}` : '관전할 사람이 없어요', 8, h * 0.72);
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
  }
  function showFinal(ps) {
    const medal = ['🥇', '🥈', '🥉'];
    openModal('final', `<div class="result"><h2>최종 순위</h2>
      <table class="dps final">${ps.map((p, i) => { const r = resOf(p); return `<tr class="${p.id === room.me ? 'me' : ''}"><td class="rk">${medal[i] || i + 1}</td><td><b>${esc(String(p.n).slice(0, 8))}</b>${titleOf(p)}${p.id === room.me ? ' <span class="tag me">나</span>' : ''}</td>
        <td>${r.r === 'win' ? '클리어!' : (+r.st || 0) + '스테이지 탈락'}</td><td class="n">❤ ${+r.lv || 0}</td></tr>`; }).join('')}</table>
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
        case 'kill': if (fx.length < 600) fx.push({ k: 'pop', x: e.x, y: e.y, r: e.boss ? 60 : 26, c: '#fff', life: 0.3, t: 0 }); HAudio.sys('kill'); break;
        case 'leak': HAudio.leak(e.boss); flash = e.boss ? 0.6 : 0.25; break;
        case 'toast': toast(e.msg); break;
        case 'draw': HAudio.sys('draw'); slotFx(e.i, '#ffffff'); break;
        case 'merge': if (!e.quiet) HAudio.sys('merge'); if (e.i != null) slotFx(e.i, T.GRADES[e.G].c); break;
        case 'sell': case 'up': case 'clear': HAudio.sys(e.t); break;
        case 'mission': HAudio.sys('draw'); break;
        case 'claim': HAudio.sys('mission'); toast('보상 받음: ' + T.rewardText(e.m.rw)); break;
        case 'wave': HAudio.sys(e.boss ? 'boss' : 'wave'); if (e.boss) toast('보스 등장! ' + T.MONS[g.cur.mon].name); break;
        case 'special': HAudio.sys('boss'); break;
        case 'win': case 'lose': HAudio.sys(e.t); if (g.trueEnd) earn('crown'); if (g.o.mode && g.stage >= 100) earn('inf100'); showResult(); break;
        case 'shiny': slotFx(e.i, '#fff6a8'); HAudio.sys('mission'); earn('shiny'); break;
        case 'goldenSpawn': HAudio.sys('golden'); break;
        case 'golden': HAudio.sys('golden'); earn('golden'); if (fx.length < 600) fx.push({ k: 'pop', x: e.x, y: e.y, r: 70, c: '#ffd34d', life: 0.6, t: 0 }); break;
        case 'hiddenOffer': if (modalKind !== 'result') showHiddenOffer(); break;
        case 'hidden': earn('hidden'); slotFx(e.i, '#cfc8ff'); HAudio.sys('win'); flash = 0.6; flashCol = '120,60,220'; toast(`검정 또잉이 탄생! (목숨 −${T.hidCost(g)})`); break;
        case 'secret': HAudio.sys('mission'); flash = 0.5; flashCol = '255,220,90'; earn('secret'); toast(e.k === 1 ? '🎮 또잉! 보석 +30' : '🎮 마또! 골드 +500'); break;
        case 'extra': HAudio.sys('boss'); flash = 0.8; flashCol = '200,40,200'; break;
      }
    }
    g.ev.length = 0;
    HAudio.setBgm(g.over ? 'off' : g.en.some(e => e.boss) ? 'boss' : 'normal');
    if (g.picks.length > lastPicks && !modalKind) showPicks();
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
    glow(M.PATH[0][0], 26, 40 + Math.sin(t * 3) * 4, '#ff5a6e');
    glow(M.EXIT[0], M.EXIT[1], 44 + Math.sin(t * 3 + 1) * 5, '#5ab4ff');

    // 유닛
    const cnt = T.counts(g), nowMs = t * 1000;
    for (let i = 0; i < T.NS; i++) {
      const u = g.slots[i]; if (!u || (drag && drag.moved && drag.i === i)) continue;
      const [x, y, w, h] = T.SLOTS[i], gc = T.GRADES[u.g].c;
      c.fillStyle = u.g === 6 ? 'rgba(20,12,36,.85)' : ART.rgba(gc, u.g ? 0.32 : 0.18); c.beginPath(); c.roundRect(x - w / 2 + 5, y - h / 2 + 5, w - 10, h - 10, 12); c.fill();
      if (u.g >= 4) {
        c.save(); c.translate(x, y); c.rotate(t * (u.g === 5 ? 1.6 : 0.9));
        c.strokeStyle = u.g === 6 ? '#9b6bff' : gc; c.lineWidth = 3; c.setLineDash([10, 8]); c.beginPath(); c.arc(0, 0, 38, 0, 7); c.stroke(); c.restore();
      }
      if (u.shiny) for (let k = 0; k < 3; k++) { // 반짝 또잉이
        const a = Math.max(0, Math.sin(t * 5 + i + k * 2.1)), sx = x + [-30, 28, -22][k], sy = y + [-30, -10, 26][k], r = 4 + a * 6;
        c.fillStyle = `rgba(255,246,168,${0.4 + a * 0.6})`; c.beginPath();
        for (let q = 0; q < 8; q++) { const an = q * Math.PI / 4, rr = q % 2 ? r * 0.3 : r; c.lineTo(sx + Math.cos(an) * rr, sy + Math.sin(an) * rr); }
        c.fill();
      }
      const b = bounce[i] ? Math.max(0, 1 - (nowMs - bounce[i]) / 140) : 0;
      c.drawImage(ART.unit(u.j, u.g), x - 42, y - 45 - b * 5, 84, 84);
      if (u.g < 5 && cnt[u.j][u.g] >= 2) {
        c.fillStyle = '#ffd34d'; c.strokeStyle = '#7a5300'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x + 30, y - 36); c.lineTo(x + 38, y - 24); c.lineTo(x + 22, y - 24); c.closePath(); c.fill(); c.stroke();
      }
    }
    // 선택 표시
    const su = sel >= 0 && g.slots[sel];
    if (su) {
      const [x, y, w, h] = T.SLOTS[sel], s = T.ustat(g, su);
      c.strokeStyle = '#ff8fb1'; c.lineWidth = 4; c.beginPath(); c.roundRect(x - w / 2 + 3, y - h / 2 + 3, w - 6, h - 6, 13); c.stroke();
      if (s.r < 2000 && su.g < 6) { c.fillStyle = 'rgba(255,143,177,.1)'; c.beginPath(); c.arc(x, y, s.r, 0, 7); c.fill(); c.setLineDash([12, 8]); c.lineWidth = 2.5; c.stroke(); c.setLineDash([]); }
    } else if (sel >= 0) sel = -1;

    // 몬스터
    let boss = null;
    for (const e of g.en) {
      const sz = e.rad * 2.9, img = ART.mon(e.mon);
      if (e.special) glow(e.x, e.y, e.rad * 1.6, '#ffd34d');
      if (e.golden) glow(e.x, e.y, e.rad * 1.9 + Math.sin(t * 10) * 4, '#ffd34d');
      if (e.boss && !boss) boss = e;
      // 걸을 때 통통 + 가는 방향 바라보기 (기절 중엔 멈춤)
      const nx = T.posAt(e.d + 3)[0], flip = nx < e.x - 0.5 ? -1 : 1, hop = e.stunT > 0 ? 0 : Math.sin(t * 11 + e.id * 1.7);
      c.save(); c.translate(e.x, e.y + sz * 0.36);
      c.scale(flip * (1 - hop * 0.04), 1 + hop * 0.06);
      if (e.stunT > 0) c.globalAlpha = 0.75;
      if (e.golden) c.filter = 'sepia(1) saturate(4) hue-rotate(-12deg) brightness(1.15)';
      c.drawImage(img, -sz / 2, -sz * 0.9, sz, sz);
      c.restore();
      if (e.poT > 0) { c.fillStyle = 'rgba(79,209,168,.3)'; c.beginPath(); c.arc(e.x, e.y, e.rad, 0, 7); c.fill(); }
      if (e.slT > 0) { c.strokeStyle = 'rgba(120,190,255,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(e.x, e.y, e.rad + 3, 0, 7); c.stroke(); }
      if (e.stunT > 0) { c.fillStyle = '#ffe14d'; c.font = '16px sans-serif'; c.fillText('★', e.x - 6 + Math.sin(t * 12) * 8, e.y - e.rad - 18); }
      const bw = e.rad * 2, by = e.y - e.rad - 10;
      c.fillStyle = 'rgba(20,20,35,.75)'; c.fillRect(e.x - bw / 2 - 1, by - 1, bw + 2, 7);
      const hr = e.hp / e.max;
      c.fillStyle = hr > 0.5 ? '#5fd68a' : hr > 0.25 ? '#ffc24d' : '#ff6b6b'; c.fillRect(e.x - bw / 2, by, bw * hr, 5);
      if (e.sh > 0) { c.fillStyle = '#7fd8ff'; c.fillRect(e.x - bw / 2, by - 4, bw * e.sh / e.shMax, 3); }
      if (e.vuT > 0) { c.fillStyle = '#ffb36b'; c.fillRect(e.x + bw / 2 + 2, by - 1, 4, 7); }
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
    if (flash > 0) { c.fillStyle = `rgba(${flashCol},${flash * 0.5})`; c.fillRect(0, 0, T.W, T.H); flash -= dt; if (flash <= 0) flashCol = '255,60,80'; }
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
      <span><span class="k">난이도</span>${T.DIFFS[g.o.diff].n}${g.o.mode ? ' · 무한' : ''}</span>
      ${g.o.seat ? `<span><span class="k">자리</span>${g.o.seat}번 ${T.JOBS[T.seatJob(g.o.seat)].n}</span>` : ''}`);
    $('bPicks').classList.toggle('hidden', !g.picks.length); $('nPicks').textContent = g.picks.length;
    $('bAuto').classList.toggle('on', g.auto);
    $('bHidden').classList.toggle('hidden', !(g.hidOffered && T.canHidden(g)));
    $('bPause').innerHTML = (paused ? '계속하기' : '일시정지') + ' <kbd>P</kbd>';
    $('bSnd').textContent = ['소리 꺼짐', '효과음만', '소리 켜짐'][HAudio.mode];
    $('pausedTag').classList.toggle('hidden', !paused);

    setH($('specials'), '<span class="muted">특수보스</span>' + T.SPECIAL.map((sp, k) =>
      `<button data-act="sp" data-k="${k}" ${g.spCd[k] > 0 ? 'disabled' : ''} title="${T.MONS[sp.mon].name} · 체력 ${fmt(sp.hp * T.DIFFS[g.o.diff].m * g.o.hpPct / 100)} · 보상 ${sp.gold}골드">${k + 1}단계 ${g.spCd[k] > 0 ? mmss(g.spCd[k]) : '+' + sp.gold}</button>`).join(''));

    // 선택 유닛
    const u = sel >= 0 && g.slots[sel];
    if (u && u.g === 6) setH($('selPanel'), `<img src="${uimg(0, 6)}" alt="">
        <div class="info"><div class="name" style="color:${T.GRADES[6].c}">히든 · 검정 또잉이</div>
        <div class="muted">8직업 레전더리 공격을 각자 쿨타임으로 모두 사용 · 공격력 ×${T.HID_MUL} · 8직업 강화가 전부 적용돼요</div>
        <div class="muted">이번 스테이지 피해 ${fmt(u.dmg)} · 처치 ${u.kl}</div>
        <div class="btns"><button data-act="sell">판매 +${40 * Math.pow(2, 6)} <kbd>W</kbd></button></div></div>`);
    else if (u) {
      const s = T.ustat(g, u), cnt = T.counts(g), same = u.g < 5 && cnt[u.j][u.g] >= 2;
      const sameG = cnt.reduce((a, r) => a + r[u.g], 0) >= 3 && u.g < 5;
      setH($('selPanel'), `<img src="${uimg(u.j, u.g)}" alt="">
        <div class="info"><div class="name" style="color:${T.GRADES[u.g].c}">${gName(u.j, u.g)}${u.shiny ? ' <span style="color:#fff6a8">✨ 반짝</span>' : ''}</div>
        <div class="stats"><span>공격력 <b>${fmt(s.dmg)}</b></span><span>공속 <b>${s.rate.toFixed(2)}</b>/초</span><span>사거리 <b>${s.r >= 2000 ? '맵 전체' : Math.round(s.r)}</b></span></div>
        <div class="muted">${extra(u, s)}</div>
        <div class="muted">이번 스테이지 피해 ${fmt(u.dmg)} · 처치 ${u.kl}</div>
        <div class="btns"><button data-act="same" ${same ? '' : 'disabled'}>같은 합성 <kbd>D</kbd></button>
        <button data-act="rand" ${sameG ? '' : 'disabled'}>랜덤 합성 <kbd>A</kbd></button>
        <button data-act="sell">판매 +${40 * Math.pow(2, u.g)} <kbd>W</kbd></button></div></div>`);
    } else setH($('selPanel'), `<div class="info muted">유닛을 누르면 선택돼요 · 끌어서 자리 바꾸기<br>${T.JOBS.map((J, j) => `<b style="color:${ART.JOB_COL[j]}">${J.n}</b> ${J.d}`).join('<br>')}</div>`);

    // 몬스터 정보
    const mon = T.MONS[S.mon], tr = Object.keys(S.tr);
    const nextBoss = Math.ceil(g.stage / 10) * 10;
    setH($('monPanel'), `<h3>${g.phase === 'wave' ? '지금 웨이브' : '다음 웨이브'} · ${S.ex ? 'EX 스테이지' : S.s + '스테이지'}</h3>
      <div class="mon"><img src="${mimg(S.mon)}" alt=""><div><div class="name">${mon.name}${S.star ? ' <span style="color:var(--gold)">★' + S.star + '</span>' : ''}${S.ex ? ' <span style="color:#ff6bff">진짜 최종 보스</span>' : S.boss ? ' <span style="color:var(--bad)">보스</span>' : ''}</div>
      <div class="muted">체력 ${fmt(S.hp)}${S.sh ? ' · 보호막 ' + fmt(S.sh) : ''} · 속도 ${Math.round(S.spd)} · ${S.count}마리</div></div></div>
      <ul class="traits">${tr.length ? tr.map(k => `<li>${T.TRAITS[k].i} <b>${T.TRAITS[k].n}</b> ${T.TRAITS[k].d}</li>`).join('') : '<li class="muted">특성 없음</li>'}</ul>
      ${nextBoss <= g.N && !S.boss ? `<div class="muted" style="margin-top:6px">다음 보스: ${nextBoss}스테이지 ${T.MONS[T.stageOf(g, nextBoss).mon].name}</div>` : ''}`);

    // 보유 현황
    const cnt = T.counts(g), filled = g.slots.filter(Boolean).length;
    setH($('holdPanel'), `<h3>보유 현황 <span class="muted">${filled}/${T.NS}칸</span></h3><table class="hold"><tr><th></th>${T.GRADES.slice(0, 6).map(G => `<th style="color:${G.c}">${G.n.slice(0, 2)}</th>`).join('')}</tr>
      ${T.JOBS.map((J, j) => `<tr><td class="jn" style="color:${ART.JOB_COL[j]}">${J.n}</td>${cnt[j].slice(0, 6).map((n, G) => n ? `<td><a href="#" data-act="find" data-j="${j}" data-g="${G}" style="color:${T.GRADES[G].c}">${n}</a></td>` : '<td class="z">·</td>').join('')}</tr>`).join('')}</table>
      ${cnt.some(r => r[6]) ? `<div style="margin-top:6px;color:${T.GRADES[6].c}">검정 또잉이 <a href="#" data-act="find" data-j="0" data-g="6" style="color:inherit">${cnt.reduce((a, r) => a + r[6], 0)}</a></div>` : ''}`);

    // 직업 강화
    setH($('upPanel'), `<h3>직업 강화 <span class="muted">💎 ${fmt(g.gems)}</span></h3><div class="up"><span></span><span class="muted">공격력</span><span class="muted">고유 1</span><span class="muted">고유 2</span>
      ${T.JOBS.map((J, j) => `<span class="jn" style="color:${ART.JOB_COL[j]}">${J.n}</span>` + [0, 1, 2].map(k => {
        const lv = g.up[j][k], max = k && lv >= 5, cost = T.upCost(g, j, k), U = k ? T.UPG[j][k - 1] : null;
        return `<button data-act="up" data-j="${j}" data-k="${k}" ${max || g.gems < cost ? 'disabled' : ''} title="${k ? U[0] + ': ' + U[1] : '공격력 +15%/단계 (무제한)'}">${k ? U[0] + ' ' + lv + '/5' : '+' + lv * 15 + '%'}<br><small>${max ? '최대' : '💎 ' + cost}</small></button>`;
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
  function showPicks() {
    if (!g.picks.length) return closeModal();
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
      <p style="color:var(--bad);font-weight:700">대가: 목숨 ${T.hidCost(g)} (지금 ❤ ${g.lives} → ${g.lives - T.hidCost(g)})</p>
      <div class="row center"><button class="big pink" data-act="hiddenYes">예 (목숨 −${T.hidCost(g)})</button><button class="big" data-act="close">아니요</button></div>
      <p class="muted">아니요를 눌러도 나중에 위쪽 [히든 열기] 버튼으로 열 수 있어요</p></div>`);
  }
  // 칭호: 한 번 따면 이 브라우저에 계속 남고, 단체전 이름 옆에 표시 (보낼 땐 키만, 그림은 각자 목록에서)
  const TITLES = { crown: ['👑', '진짜 엔딩'], hidden: ['🖤', '히든 개방'], shiny: ['✨', '반짝 또잉이'], golden: ['💰', '황금 사냥꾼'], secret: ['🎮', '비밀 커맨드'], inf100: ['🌌', '무한 100스테이지'] };
  const myTitles = () => { try { return (JSON.parse(localStorage.getItem('mttd-titles')) || []).filter(k => TITLES[k]); } catch (e) { return []; } };
  function earn(k) {
    const my = myTitles(); if (my.includes(k) || g && g.o.test) return;
    my.push(k); localStorage.setItem('mttd-titles', JSON.stringify(my));
    toast(`칭호 획득: ${TITLES[k][0]} ${TITLES[k][1]}`); renderBest();
    if (room) room.presence({ tt: my });
  }
  const titleOf = (p, plain) => { const ks = Array.isArray(p.tt) ? p.tt.filter(k => TITLES[k]) : []; return ks.length ? (plain ? ' ' : ' <span class="ttl">') + ks.map(k => TITLES[k][0]).join('') + (plain ? '' : '</span>') : ''; };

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
      + (my.length ? `<div class="titles">내 칭호 ${my.map(k => `<span title="${TITLES[k][1]}">${TITLES[k][0]} ${TITLES[k][1]}</span>`).join(' ')}</div>` : '');
  }
  renderBest();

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
        : `<div class="row center"><button class="big pink" data-act="again">다시 하기</button><button class="big" data-act="exit">처음으로</button></div>`}</div>`);
  }
  function toast(msg) {
    const box = $('toasts'), d = document.createElement('div');
    d.className = 'toast'; d.textContent = msg; box.appendChild(d);
    setTimeout(() => d.remove(), 2200);
    while (box.children.length > 4) box.firstChild.remove();
  }

  // ---------- 입력 ----------
  function act(a, d) {
    HAudio.init();
    if (a === 'solo') return start(false);
    if (a === 'testmode') return start(true);
    if (a === 'create' || a === 'join') return netGo(a);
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
        const o = cleanOpt(readOpt('l')), pool = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], seats = {};
        for (let i = pool.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [pool[i], pool[k]] = [pool[k], pool[i]]; }
        Object.keys(room.all).forEach((id, i) => { seats[id] = pool[i % 10]; });
        room.presence({ opt: o, seats, gn: (+myP().gn || 0) + 1, ph: 'play' });
        return start(false, o, seats[room.me]);
      }
      case 'watch': watchId = d.id; watchPicked = true; lastWatch = 0; loop.s = 0; return;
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
      case 'sp': T.summonSpecial(g, +d.k); break;
      case 'pick': if (T.pick(g, +d.j)) showPicks(); break;
      case 'picks': showPicks(); break;
      case 'claim': T.claim(g, d.id); break;
      case 'claimAll': T.claimAll(g); break;
      case 'hidden': showHiddenOffer(); break;
      case 'hiddenYes': if (T.unlockHidden(g)) closeModal(); break;
      case 'find': sel = g.slots.findIndex(u => u && u.j === +d.j && u.g === +d.g); break;
      case 'dps': showDps(); break;
      case 'help': showHelp(); break;
      case 'close': closeModal(); break;
      case 'pause': if (!g.over) paused = !paused; break;
      case 'snd': HAudio.cycle(); break;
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
  const SECRETS = [[1, ['^KeyE', 'KeyH', 'KeyD', 'KeyL', 'KeyD']], [2, ['KeyA', 'KeyK', '^KeyE', 'KeyH']]]; // 1 또잉, 2 마또
  let keyBuf = [];
  // 비밀 커맨드를 치는 중이면(앞 2글자 이상 맞음) 그 키는 단축키로 안 씀
  function secretKey(e) {
    if (/^(Shift|Control|Alt|Meta)/.test(e.code)) return false;
    keyBuf = keyBuf.concat((e.shiftKey ? '^' : '') + e.code).slice(-6);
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
    const [x, y] = pt(e), i = slotAt(x, y);
    if (i >= 0 && g.slots[i]) { drag = { i, x, y, sx: x, sy: y, moved: false }; cv.setPointerCapture(e.pointerId); }
    else { sel = -1; renderPanels(); }
  });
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
    } else sel = sel === d.i ? -1 : d.i;
    renderPanels();
  });
  cv.addEventListener('pointercancel', () => { drag = null; });

  requestAnimationFrame(loop);
})();
