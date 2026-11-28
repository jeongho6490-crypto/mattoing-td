/* ===== 멀티 (PeerJS / WebRTC, 우리 서버 없음) =====
 * 방장이 'mttd-g-<코드>' ID로 등록하고, 손님은 그 ID로 접속 (방장 중심 별 구조).
 * 각자 자기 판을 하고 presence(내 상태)만 주고받는다. 서로 공격은 없음.
 *   손님→방장: hello(처음 상태) / pres(바뀐 것만)
 *   방장→손님: snap(전체 표) / up(누군가 바뀜) / gone(나감) / full(꽉 참)
 * MTTD_ROOM.host(p) / MTTD_ROOM.join(code, p) → Promise<room>
 * room: { code, me, isHost, all, presence(p), on(fn(type)), leave() }  type: 'peers' | 'closed'
 * 주소창 옵션: ?peerhost=호스트:포트 (자체 PeerJS 서버), ?turn=turn:주소:포트|아이디|비번
 */
(function () {
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', PFX = 'mttd-g-', MAX = 10;
  const qs = new URLSearchParams(location.search);
  const ICE = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
    // shortcut: 공개 무료 TURN이라 느리거나 막힐 수 있음. 회사·학교망에서 안 붙으면 ?turn= 으로 자기 TURN 지정
    { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
  ];
  if (qs.get('turn')) { const [urls, username, credential] = qs.get('turn').split('|'); ICE.unshift({ urls, username, credential }); }
  function opts() {
    const o = { config: { iceServers: ICE } }, ph = qs.get('peerhost');
    if (ph) { const [host, port] = ph.split(':'); Object.assign(o, { host, port: +port || 443, path: '/', secure: (+port || 443) === 443 }); }
    return o;
  }
  const newCode = () => Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
  const ERR = { 'browser-incompatible': '이 브라우저는 멀티를 지원하지 않아요', network: '중개 서버에 연결할 수 없어요', 'server-error': '중개 서버 오류예요', 'peer-unavailable': '방을 찾을 수 없어요' };
  const errMsg = e => ERR[e && e.type] || '연결 오류: ' + ((e && (e.type || e.message)) || e);

  function needPeer() {
    if (!window.Peer) throw new Error('PeerJS를 불러오지 못했어요 (인터넷 연결 확인)');
  }

  function room(peer, code, isHost, mine) {
    const all = { [peer.id]: mine }, conns = new Map(), fns = [];
    let pending = {}, timer = null, closed = false;
    const emit = t => fns.forEach(f => f(t));
    const send = (c, m) => { if (c && c.open) c.send(m); };
    const bcast = (m, except) => { for (const [id, c] of conns) if (id !== except) send(c, m); };
    function flush() {
      timer = null; const p = pending; pending = {};
      if (isHost) bcast({ t: 'up', id: peer.id, p }); else send(conns.get('host'), { t: 'pres', p });
    }
    function gone(id) {
      if (!conns.delete(id)) return;
      delete all[id]; bcast({ t: 'gone', id }); emit('peers');
    }
    const R = {
      code, isHost, all, get me() { return peer.id; },
      presence(p) { // 바뀐 값만 90ms 묶어 보냄
        let ch = false;
        for (const k in p) if (JSON.stringify(all[peer.id][k]) !== JSON.stringify(p[k])) { all[peer.id][k] = p[k]; pending[k] = p[k]; ch = true; }
        if (ch) { emit('peers'); if (!timer) timer = setTimeout(flush, 90); }
      },
      on(f) { fns.push(f); },
      leave() { closed = true; fns.length = 0; clearTimeout(timer); peer.destroy(); },
      _emit: emit,
      _guest(conn) { conns.set('host', conn); },
      _host() {
        peer.on('connection', conn => {
          conn.on('data', m => {
            if (m.t === 'hello') {
              if (Object.keys(all).length >= MAX) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 500); return; }
              conns.set(conn.peer, conn); all[conn.peer] = m.p || {};
              conn.send({ t: 'snap', all });
              bcast({ t: 'up', id: conn.peer, p: all[conn.peer] }, conn.peer); emit('peers');
            } else if (m.t === 'pres' && all[conn.peer]) {
              Object.assign(all[conn.peer], m.p); bcast({ t: 'up', id: conn.peer, p: m.p }, conn.peer); emit('peers');
            }
          });
          conn.on('close', () => gone(conn.peer));
          conn.on('error', () => gone(conn.peer));
        });
      },
      _closed() { if (!closed) { closed = true; emit('closed'); } },
    };
    peer.on('disconnected', () => { if (!closed && !peer.destroyed) peer.reconnect(); }); // 중개 서버만 끊긴 것: 이미 붙은 연결은 유지됨
    return R;
  }

  function host(mine, tries = 0) {
    needPeer();
    return new Promise((ok, fail) => {
      const code = newCode(), peer = new Peer(PFX + code.toLowerCase(), opts());
      peer.on('open', () => { const r = room(peer, code, true, mine); r._host(); ok(r); });
      peer.on('error', e => {
        if (e.type === 'unavailable-id' && tries < 5) { peer.destroy(); host(mine, tries + 1).then(ok, fail); }
        else if (!peer.open) { peer.destroy(); fail(new Error(errMsg(e))); }
      });
    });
  }

  function join(code, mine) {
    needPeer();
    code = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(code)) return Promise.reject(new Error('방 코드는 4자리예요'));
    return new Promise((ok, fail) => {
      const peer = new Peer(opts());
      let r = null;
      const to = setTimeout(() => { if (!r) { peer.destroy(); fail(new Error('연결 시간이 초과됐어요')); } }, 15000);
      peer.on('error', e => { if (!r) { clearTimeout(to); peer.destroy(); fail(new Error(errMsg(e))); } });
      peer.on('open', () => {
        const conn = peer.connect(PFX + code.toLowerCase(), { reliable: true, serialization: 'json' });
        conn.on('open', () => conn.send({ t: 'hello', p: mine }));
        conn.on('data', m => {
          if (m.t === 'snap') {
            r = room(peer, code, false, mine); r._guest(conn);
            for (const id in m.all) if (id !== peer.id) r.all[id] = m.all[id];
            clearTimeout(to); ok(r);
          } else if (m.t === 'full') { clearTimeout(to); peer.destroy(); fail(new Error('방이 꽉 찼어요 (최대 ' + MAX + '명)')); }
          else if (!r) return;
          else if (m.t === 'up') { r.all[m.id] = Object.assign(r.all[m.id] || {}, m.p); r._emit('peers'); }
          else if (m.t === 'gone') { delete r.all[m.id]; r._emit('peers'); }
        });
        conn.on('close', () => r && r._closed());
      });
    });
  }

  window.MTTD_ROOM = { host, join, MAX };
})();
