#!/usr/bin/env python3
"""ローカル検証用サーバー（Python 標準ライブラリのみ・依存なし）

  - リポジトリ直下の静的ファイルを配信（http://localhost:PORT/）
  - /ws で WebSocket（ランダムマッチングのキュー＋2者間リレー）を処理

本番用の Cloudflare Worker + Durable Objects 実装（server/worker.js）と同じ
JSON プロトコルを話します。

使い方:
  python3 server/local_server.py --port 8765
  python3 server/local_server.py --port 8765 --seed 12345   # テスト用にシード固定
"""
import argparse
import base64
import functools
import hashlib
import http.server
import json
import os
import secrets
import socket
import struct
import threading
import time

GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAX_FRAME = 2 * 1024 * 1024


# ---------------------------------------------------------------------------
# 最小限の WebSocket 実装（RFC 6455 / テキストフレームのみ）
# ---------------------------------------------------------------------------
class WSConn:
    def __init__(self, sock, addr):
        self.sock = sock
        self.addr = addr
        self.send_lock = threading.Lock()
        self.alive = True
        self.buf = b''
        # マッチング状態（ロックは MatchServer 側で保護）
        self.deck = None
        self.role = None
        self.room = None
        self.seed = None
        self.opponent_deck = None
        self.peer = None

    def send_text(self, text):
        data = text.encode('utf-8') if isinstance(text, str) else text
        header = bytearray([0x81])
        n = len(data)
        if n < 126:
            header.append(n)
        elif n < 65536:
            header.append(126)
            header += struct.pack('>H', n)
        else:
            header.append(127)
            header += struct.pack('>Q', n)
        with self.send_lock:
            if not self.alive:
                return
            try:
                self.sock.sendall(bytes(header) + data)
            except OSError:
                self.alive = False

    def send_json(self, obj):
        self.send_text(json.dumps(obj, ensure_ascii=False))

    def _recv_exact(self, n):
        while len(self.buf) < n:
            chunk = self.sock.recv(65536)
            if not chunk:
                raise ConnectionError('closed')
            self.buf += chunk
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def recv_message(self):
        """1テキストメッセージを返す。制御フレームは内部で処理。切断時は None。"""
        fragments = []
        while True:
            b = self._recv_exact(2)
            fin = (b[0] & 0x80) != 0
            opcode = b[0] & 0x0F
            masked = (b[1] & 0x80) != 0
            ln = b[1] & 0x7F
            if ln == 126:
                ln = struct.unpack('>H', self._recv_exact(2))[0]
            elif ln == 127:
                ln = struct.unpack('>Q', self._recv_exact(8))[0]
            if ln > MAX_FRAME:
                raise ConnectionError('frame too large')
            mask = self._recv_exact(4) if masked else None
            payload = self._recv_exact(ln) if ln else b''
            if mask:
                payload = bytes(payload[i] ^ mask[i % 4] for i in range(len(payload)))
            if opcode == 0x8:  # close
                return None
            if opcode == 0x9:  # ping -> pong
                self._send_control(0xA, payload)
                continue
            if opcode == 0xA:  # pong
                continue
            if opcode in (0x1, 0x2):
                fragments = [payload]
                if fin:
                    return b''.join(fragments).decode('utf-8', 'replace')
            elif opcode == 0x0:
                fragments.append(payload)
                if fin:
                    return b''.join(fragments).decode('utf-8', 'replace')

    def _send_control(self, opcode, payload):
        header = bytearray([0x80 | opcode, len(payload)])
        with self.send_lock:
            if self.alive:
                try:
                    self.sock.sendall(bytes(header) + payload)
                except OSError:
                    self.alive = False

    def close(self):
        self.alive = False
        try:
            self.sock.shutdown(socket.SHUT_RDWR)
        except OSError:
            pass
        try:
            self.sock.close()
        except OSError:
            pass


# ---------------------------------------------------------------------------
# マッチング＋リレーサーバー
# ---------------------------------------------------------------------------
class MatchServer:
    def __init__(self, seed_override=None):
        self.lock = threading.Lock()
        self.waiting = []          # 待機中 WSConn のリスト（FIFO）
        self.rooms = {}            # room_id -> {'host': conn, 'guest': conn}
        self.seed_override = seed_override
        self.room_seq = 0

    def on_open(self, conn):
        pass

    def on_message(self, conn, msg):
        if not isinstance(msg, dict):
            return
        t = msg.get('t')
        if t == 'ping':
            conn.send_json({'t': 'pong'})
            return
        if t == 'queue':
            self.handle_queue(conn, msg)
        elif t == 'cancel':
            self.handle_cancel(conn)
        elif t == 'relay':
            self.handle_relay(conn, msg)
        elif t == 'leave':
            self.handle_leave(conn)

    def handle_queue(self, conn, msg):
        deck = msg.get('deck')
        if deck not in ('N', 'S'):
            conn.send_json({'t': 'error', 'message': 'invalid deck'})
            return
        with self.lock:
            if conn.room or conn.role:
                # すでに待機/対戦中なら無視（多重キュー防止）
                if conn.room:
                    return
            # 生きている待機者を探す
            opponent = None
            while self.waiting:
                cand = self.waiting.pop(0)
                if cand.alive and cand is not conn and not cand.room and cand.role is None:
                    opponent = cand
                    break
            if opponent is None:
                conn.deck = deck
                conn.role = None
                if conn not in self.waiting:
                    self.waiting.append(conn)
                conn.send_json({'t': 'queued'})
                return
            # ペア成立: 先に待っていた方を host とする
            self.room_seq += 1
            room = 'r%d' % self.room_seq
            seed = self.seed_override if self.seed_override is not None else secrets.randbits(31)
            host, guest = opponent, conn
            host.deck, guest.deck = host.deck, deck
            host.role, guest.role = 'host', 'guest'
            host.room = guest.room = room
            host.seed = guest.seed = seed
            host.opponent_deck = guest.deck
            guest.opponent_deck = host.deck
            host.peer, guest.peer = guest, host
            self.rooms[room] = {'host': host, 'guest': guest}
        host.send_json({'t': 'matched', 'room': room, 'role': 'host', 'seed': seed, 'opponentDeck': host.opponent_deck})
        guest.send_json({'t': 'matched', 'room': room, 'role': 'guest', 'seed': seed, 'opponentDeck': guest.opponent_deck})

    def handle_cancel(self, conn):
        with self.lock:
            if conn in self.waiting:
                self.waiting.remove(conn)
            conn.deck = None

    def handle_relay(self, conn, msg):
        with self.lock:
            peer = conn.peer
        if peer and peer.alive and peer.room == conn.room:
            peer.send_json({'t': 'relay', 'from': conn.role, 'data': msg.get('data')})

    def handle_leave(self, conn):
        self._disconnect(conn)

    def _disconnect(self, conn):
        with self.lock:
            if conn in self.waiting:
                self.waiting.remove(conn)
            room = conn.room
            peer = conn.peer
            conn.peer = None
            conn.room = None
            if room and room in self.rooms:
                r = self.rooms[room]
                if r.get('host') is conn:
                    r['host'] = None
                if r.get('guest') is conn:
                    r['guest'] = None
                if peer:
                    peer.peer = None
                    peer.room = None
                del self.rooms[room]
        if peer and peer.alive:
            try:
                peer.send_json({'t': 'peer_left', 'role': conn.role})
            except Exception:
                pass
        # 退出した側も待機列や役割から外す
        conn.role = None
        conn.deck = None

    def on_close(self, conn):
        self._disconnect(conn)


SERVER = None


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, fmt, *args):
        if os.environ.get('NARU_QUIET'):
            return
        super().log_message(fmt, *args)

    def do_GET(self):
        path = self.path.split('?')[0]
        if path == '/ws' and self.headers.get('Upgrade', '').lower() == 'websocket':
            self.handle_ws()
            return
        if path == '/healthz':
            body = b'ok'
            self.send_response(200)
            self.send_header('Content-Type', 'text/plain')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        return super().do_GET()

    def end_headers(self):
        # 開発時にキャッシュされないように
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def handle_ws(self):
        key = self.headers.get('Sec-WebSocket-Key', '')
        accept = base64.b64encode(hashlib.sha1((key + GUID).encode()).digest()).decode()
        self.connection.sendall((
            'HTTP/1.1 101 Switching Protocols\r\n'
            'Upgrade: websocket\r\n'
            'Connection: Upgrade\r\n'
            'Sec-WebSocket-Accept: %s\r\n\r\n' % accept
        ).encode())
        self.close_connection = True
        conn = WSConn(self.connection, self.client_address)
        SERVER.on_open(conn)
        try:
            while conn.alive:
                text = conn.recv_message()
                if text is None:
                    break
                try:
                    msg = json.loads(text)
                except ValueError:
                    continue
                SERVER.on_message(conn, msg)
        except (ConnectionError, OSError):
            pass
        finally:
            conn.alive = False
            SERVER.on_close(conn)
            try:
                self.connection.close()
            except OSError:
                pass


class ThreadingHTTPServer(http.server.ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    global SERVER
    ap = argparse.ArgumentParser()
    ap.add_argument('--port', type=int, default=8765)
    ap.add_argument('--host', default='127.0.0.1')
    ap.add_argument('--seed', type=int, default=None, help='テスト用: マッチのシードを固定')
    args = ap.parse_args()
    SERVER = MatchServer(seed_override=args.seed)
    handler = functools.partial(Handler, directory=ROOT)
    httpd = ThreadingHTTPServer((args.host, args.port), handler)
    print('NARUTO card game local server: http://%s:%d/  (ws: /ws)' % (args.host, args.port), flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == '__main__':
    main()
