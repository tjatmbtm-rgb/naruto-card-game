/* ============================================================
   NARUTO カードゲーム 体験ファンGAME — Cloudflare Workers 版サーバー
   - 1つの Durable Object（SQLite バックエンド / 無料枠対応）が
     ランダムマッチングのキューと 2者間リレーを担当する
   - WebSocket Hibernation API を使うので、待機中は DO が休止し
     Duration（GB-s）を消費しない
   - server/local_server.py と同じ JSON プロトコル

   無料枠の目安（Workers Free / Durable Objects Free）:
     Requests 100,000 / 日（WebSocket の受信メッセージは 20:1 換算）
     Duration 13,000 GB-s / 日（Hibernation 中は課金なし）
     例: 1試合あたり往復メッセージ約 400 通 → 換算 20 リクエスト程度
   ============================================================ */

const PING_MSG = '{"t":"ping"}';
const PONG_MSG = '{"t":"pong"}';

function freshAttachment() {
  return { state: 'idle', deck: null, role: null, room: null, seed: null, oppDeck: null };
}

export class Matchmaker {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    try {
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING_MSG, PONG_MSG));
    } catch (e) { /* older runtime: fallback handles ping in webSocketMessage */ }
  }

  async fetch(request) {
    if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') {
      return new Response('WebSocket endpoint: connect with Upgrade: websocket', { status: 426 });
    }
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(freshAttachment());
    return new Response(null, { status: 101, webSocket: client });
  }

  findPeer(ws, room) {
    for (const other of this.ctx.getWebSockets()) {
      if (other === ws) continue;
      let a = null;
      try { a = other.deserializeAttachment(); } catch (e) { /* ignore */ }
      if (a && a.room === room && a.state === 'paired') return other;
    }
    return null;
  }

  safeSend(ws, obj) {
    try { ws.send(JSON.stringify(obj)); return true; } catch (e) { return false; }
  }

  safeAttach(ws, att) {
    try { ws.serializeAttachment(att); } catch (e) { /* socket may be closing */ }
  }

  webSocketMessage(ws, message) {
    let msg;
    try { msg = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message)); } catch (e) { return; }
    if (!msg || typeof msg !== 'object') return;
    const t = msg.t;
    if (t === 'ping') { this.safeSend(ws, { t: 'pong' }); return; }
    if (t === 'queue') { this.handleQueue(ws, msg); return; }
    if (t === 'cancel') { this.handleCancel(ws); return; }
    if (t === 'relay') { this.handleRelay(ws, msg); return; }
    if (t === 'leave') { this.cleanup(ws); return; }
  }

  handleQueue(ws, msg) {
    const deck = msg.deck;
    if (deck !== 'N' && deck !== 'S') { this.safeSend(ws, { t: 'error', message: 'invalid deck' }); return; }
    let myAtt = null;
    try { myAtt = ws.deserializeAttachment(); } catch (e) { myAtt = freshAttachment(); }
    if (myAtt && myAtt.state === 'paired') return; // すでに対戦中

    // 先に待機している相手を探す（FIFO）
    let opponent = null, oppAtt = null;
    for (const other of this.ctx.getWebSockets()) {
      if (other === ws) continue;
      let a = null;
      try { a = other.deserializeAttachment(); } catch (e) { continue; }
      if (a && a.state === 'waiting') { opponent = other; oppAtt = a; break; }
    }

    if (!opponent) {
      this.safeAttach(ws, { state: 'waiting', deck, role: null, room: null, seed: null, oppDeck: null });
      this.safeSend(ws, { t: 'queued' });
      return;
    }

    const seed = crypto.getRandomValues(new Uint32Array(1))[0] & 0x7fffffff;
    const room = crypto.randomUUID();
    const hostAtt = { state: 'paired', deck: oppAtt.deck, role: 'host', room, seed, oppDeck: deck };
    const guestAtt = { state: 'paired', deck, role: 'guest', room, seed, oppDeck: oppAtt.deck };
    this.safeAttach(opponent, hostAtt);
    this.safeAttach(ws, guestAtt);
    this.safeSend(opponent, { t: 'matched', room, role: 'host', seed, opponentDeck: hostAtt.oppDeck });
    this.safeSend(ws, { t: 'matched', room, role: 'guest', seed, opponentDeck: guestAtt.oppDeck });
  }

  handleCancel(ws) {
    let a = null;
    try { a = ws.deserializeAttachment(); } catch (e) { return; }
    if (a && a.state === 'waiting') this.safeAttach(ws, freshAttachment());
  }

  handleRelay(ws, msg) {
    let a = null;
    try { a = ws.deserializeAttachment(); } catch (e) { return; }
    if (!a || a.state !== 'paired' || !a.room) return;
    const peer = this.findPeer(ws, a.room);
    if (peer) this.safeSend(peer, { t: 'relay', from: a.role, data: msg.data });
  }

  cleanup(ws) {
    let a = null;
    try { a = ws.deserializeAttachment(); } catch (e) { return; }
    if (!a) return;
    if (a.state === 'paired' && a.room) {
      const peer = this.findPeer(ws, a.room);
      if (peer) {
        let pa = null;
        try { pa = peer.deserializeAttachment(); } catch (e) { pa = null; }
        this.safeAttach(peer, Object.assign(freshAttachment(), { deck: pa ? pa.deck : null }));
        this.safeSend(peer, { t: 'peer_left', role: a.role });
      }
    }
    this.safeAttach(ws, freshAttachment());
  }

  webSocketClose(ws, code, reason, wasClean) {
    this.cleanup(ws);
    try { ws.close(code === 1000 ? 1000 : 1001, 'closed'); } catch (e) { /* already closed */ }
  }

  webSocketError(ws, err) {
    this.cleanup(ws);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/ws') {
      if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') {
        return new Response('WebSocket endpoint（Upgrade: websocket で接続してください）', {
          status: 426, headers: { 'content-type': 'text/plain; charset=utf-8' }
        });
      }
      const id = env.MATCH.idFromName('global');
      return env.MATCH.get(id).fetch(request);
    }
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response('Not found', { status: 404 });
  }
};
