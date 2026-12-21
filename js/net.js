/* ============================================================
   NARUTO カードゲーム 体験ファンGAME — オンライン対戦ネットワーク層
   - ランダムマッチング（キュー）＋ 2者間リレー（WebSocket）
   - サーバー: server/local_server.py（ローカル検証用・依存なし）
               server/worker.js（Cloudflare Workers + Durable Objects 無料枠向け）
   プロトコル（JSON）:
      client -> server: {t:'queue', deck}, {t:'cancel'}, {t:'relay', data}, {t:'leave'}, {t:'ping'}
      server -> client: {t:'queued'}
                        {t:'matched', room, role:'host'|'guest', seed, opponentDeck}
                        {t:'relay', from, data}
                        {t:'peer_left', role}
                        {t:'error', message}
                        {t:'pong'}
   ============================================================ */
(function (global) {
  'use strict';

  function resolveWsUrl() {
    try {
      const qs = new URLSearchParams(global.location.search);
      if (qs.get('ws')) return qs.get('ws');
    } catch (e) { /* ignore */ }
    if (global.NC_WS_URL) return global.NC_WS_URL;
    const proto = global.location.protocol === 'https:' ? 'wss://' : 'ws://';
    return proto + global.location.host + '/ws';
  }

  const net = {
    ws: null,
    url: resolveWsUrl(),
    status: 'idle',        // idle | connecting | open | queued | matched | closed
    role: null,            // host | guest
    room: null,
    seed: null,
    opponentDeck: null,
    handlers: {},
    _pingTimer: null,
    _opening: null,

    on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; },
    emit(ev, data) {
      const list = this.handlers[ev] || [];
      for (const fn of list) { try { fn(data); } catch (e) { console.error('[net handler]', ev, e); } }
    },

    connect() {
      if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return Promise.resolve();
      if (this._opening) return this._opening;
      this.url = resolveWsUrl();
      this._opening = new Promise((resolve, reject) => {
        let ws;
        try { ws = new WebSocket(this.url); } catch (e) { this._opening = null; reject(e); return; }
        this.ws = ws;
        this.status = 'connecting';
        let settled = false;
        const failTimer = setTimeout(() => {
          if (!settled) { settled = true; try { ws.close(); } catch (e) {} this._opening = null; reject(new Error('timeout')); }
        }, 8000);
        ws.onopen = () => {
          clearTimeout(failTimer);
          if (settled) return; settled = true;
          this._opening = null;
          this.status = 'open';
          this._startPing();
          resolve();
        };
        ws.onerror = () => {
          if (!settled) { clearTimeout(failTimer); settled = true; this._opening = null; reject(new Error('connect_error')); }
        };
        ws.onclose = () => {
          clearTimeout(failTimer);
          this._stopPing();
          const prev = this.status;
          this.status = 'closed';
          this.ws = null;
          this._opening = null;
          if (prev !== 'idle' && prev !== 'closed') this.emit('close', { was: prev });
          this.role = null; this.room = null;
        };
        ws.onmessage = (ev) => {
          let msg; try { msg = JSON.parse(ev.data); } catch (e) { return; }
          this._handle(msg);
        };
      });
      return this._opening;
    },

    _startPing() {
      this._stopPing();
      // Cloudflare Durable Object の setWebSocketAutoResponse と組み合わせて接続維持
      this._pingTimer = setInterval(() => { this._raw({ t: 'ping' }); }, 20000);
    },
    _stopPing() { if (this._pingTimer) { clearInterval(this._pingTimer); this._pingTimer = null; } },

    _raw(obj) {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        try { this.ws.send(JSON.stringify(obj)); } catch (e) { /* ignore */ }
      }
    },

    _handle(msg) {
      switch (msg.t) {
        case 'queued':
          this.status = 'queued';
          this.emit('queued', msg);
          break;
        case 'matched':
          this.status = 'matched';
          this.role = msg.role;
          this.room = msg.room;
          this.seed = msg.seed;
          this.opponentDeck = msg.opponentDeck;
          this.emit('matched', msg);
          break;
        case 'relay':
          this.emit('relay', msg.data, msg);
          break;
        case 'peer_left':
          this.emit('peer_left', msg);
          break;
        case 'error':
          this.emit('error', msg.message || 'error');
          break;
        case 'pong':
          break;
        default:
          break;
      }
    },

    queue(deck) {
      return this.connect().then(() => this._raw({ t: 'queue', deck }));
    },
    cancel() {
      this._raw({ t: 'cancel' });
      if (this.status === 'queued') this.status = 'open';
    },
    leave() {
      this._raw({ t: 'leave' });
      this.role = null; this.room = null; this.seed = null; this.opponentDeck = null;
      if (this.status !== 'closed') this.status = 'open';
      this.emit('left', {});
    },
    send(data) {
      this._raw({ t: 'relay', data });
    }
  };

  global.NCNet = net;
})(window);
