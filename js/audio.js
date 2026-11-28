/* ===== 소리 (Web Audio로 직접 합성, 파일 없음) =====
 * HAudio.init() 은 첫 클릭 때 호출(브라우저 자동재생 정책). 설정 저장 키: localStorage 'mttd-snd'
 * mode: 2 = 모두 켜기, 1 = 효과음만, 0 = 끄기
 */
(function () {
  let ac = null, out = null, nbuf = null, bgmT = null, bgm = 'off';
  let mode = +(localStorage.getItem('mttd-snd') ?? 2);
  const last = {};

  function init() {
    if (ac) { ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination);
    nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const a = nbuf.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    setBgm(bgm);
  }
  function tone(f, d, type, v, f2, delay = 0) {
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.02);
  }
  function noise(d, v, fq) {
    const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = nbuf; f.type = 'bandpass'; f.frequency.value = fq;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + d);
  }
  const sfx = () => ac && mode > 0;

  const ATK = [
    () => noise(0.08, 0.05, 3200),
    () => tone(1500, 0.06, 'triangle', 0.025, 900),
    () => { tone(240, 0.25, 'sine', 0.06, 70); noise(0.2, 0.03, 500); },
    () => tone(2300, 0.03, 'square', 0.012, 1800),
    () => { noise(0.12, 0.06, 900); tone(170, 0.12, 'square', 0.03, 60); },
    () => tone(140, 0.12, 'sine', 0.09, 55),
    () => tone(600, 0.1, 'sine', 0.025, 1300),
    () => noise(0.1, 0.04, 1800),
  ];
  function atk(j) {
    if (!sfx()) return;
    const n = performance.now(); if (n - (last[j] || 0) < 80) return; // 배속에서 소리 폭주 방지
    last[j] = n; ATK[j]();
  }
  function leak(boss) { if (sfx()) tone(boss ? 200 : 420, boss ? 0.5 : 0.18, 'sawtooth', 0.05, boss ? 60 : 210); }
  const SYS = {
    draw: () => tone(880, 0.06, 'triangle', 0.05, 1320),
    merge: () => { tone(660, 0.08, 'triangle', 0.06); tone(990, 0.14, 'triangle', 0.06, null, 0.07); },
    up: () => [523, 784, 1047].forEach((f, i) => tone(f, 0.1, 'square', 0.03, null, i * 0.05)),
    sell: () => tone(500, 0.1, 'triangle', 0.05, 300),
    clear: () => [523, 659, 784].forEach((f, i) => tone(f, 0.15, 'triangle', 0.06, null, i * 0.08)),
    wave: () => tone(330, 0.2, 'square', 0.03, 440),
    boss: () => [196, 185, 175].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.05, null, i * 0.25)),
    mission: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.12, 'triangle', 0.05, null, i * 0.07)),
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.07, null, i * 0.13)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, 'sawtooth', 0.05, null, i * 0.2)),
    error: () => tone(180, 0.12, 'square', 0.04),
    star: () => [1568, 2093, 2637].forEach((f, i) => tone(f, 0.18, 'sine', 0.05, null, i * 0.06)),
    kill: () => tone(1200, 0.04, 'sine', 0.02, 1600),
    pet: () => { tone(420, 0.12, 'sine', 0.08, 900); tone(900, 0.12, 'triangle', 0.04, 1400, 0.1); },
    golden: () => [1319, 1568, 2093].forEach((f, i) => tone(f, 0.09, 'triangle', 0.05, null, i * 0.05)),
  };
  function sys(k) {
    if (!sfx() || !SYS[k]) return;
    if (k === 'kill') { const n = performance.now(); if (n - (last.kill || 0) < 60) return; last.kill = n; }
    SYS[k]();
  }

  // 배경음악: 8분음표 단위 간단한 반복 (0 = 쉼표, 숫자 = MIDI 음)
  const SONG = {
    normal: { len: 0.2, mel: [72, 0, 76, 79, 76, 0, 74, 72, 69, 0, 72, 74, 76, 0, 0, 0, 72, 0, 76, 79, 81, 0, 79, 76, 74, 0, 72, 69, 72, 0, 0, 0], bass: [48, 48, 45, 45, 41, 41, 43, 43] },
    night: { len: 0.24, wave: 'sine', box: true, // 밤: 오르골 자장가 (한 마디 = 8분음표 6개)
      mel: [76, 79, 84, 79, 76, 79, 74, 79, 83, 79, 74, 79, 72, 76, 81, 76, 72, 76, 71, 74, 79, 0, 0, 0,
        69, 72, 77, 72, 69, 72, 67, 72, 76, 72, 67, 72, 65, 69, 74, 69, 71, 74, 72, 76, 79, 84, 0, 0],
      bass: [48, 0, 0, 43, 0, 0, 45, 0, 0, 43, 0, 0, 41, 0, 0, 48, 0, 0, 38, 0, 43, 48, 0, 0] },
    boss: { len: 0.15, mel: [69, 0, 72, 69, 75, 0, 74, 72, 69, 0, 67, 69, 72, 74, 72, 0], bass: [45, 45, 45, 45, 41, 41, 44, 44] },
  };
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  function setBgm(m) {
    if (m === bgm && bgmT) return;
    bgm = m; clearInterval(bgmT); bgmT = null;
    if (!ac || mode < 2 || !SONG[m]) return;
    const S = SONG[m]; let i = 0;
    bgmT = setInterval(() => {
      const n = S.mel[i % S.mel.length];
      if (n) { tone(hz(n), S.box ? S.len * 3 : S.len * 0.9, S.wave || 'triangle', S.wave ? 0.03 : 0.022); if (S.box) tone(hz(n + 12), S.len * 2, 'sine', 0.008); } // 오르골: 길게 울리고 한 옥타브 위 배음
      const b = i % 2 === 0 && S.bass[(i / 2) % S.bass.length]; if (b) tone(hz(b), S.len * (S.box ? 5 : 1.8), 'sine', 0.035);
      i++;
    }, S.len * 1000);
  }
  function cycle() {
    mode = (mode + 2) % 3; localStorage.setItem('mttd-snd', mode);
    const m = bgm; bgm = ''; setBgm(m);
    return mode;
  }

  window.HAudio = { init, atk, leak, sys, setBgm, cycle, get mode() { return mode; } };
})();
