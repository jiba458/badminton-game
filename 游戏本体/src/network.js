/**
 * AeroShuttle 3D — 1v1 Online / LAN Multiplayer Client
 * Uses WebSocket room codes + 180-degree rotational court symmetry + Defender-Authoritative bounce netcode.
 */
export class MultiplayerClient {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.ws = null;
    this.connected = false;
    this.roomCode = null;
    this.role = null; // 'host' | 'guest'
    this.peerJoined = false;
    this.pingMs = 0;
    this._pingInterval = null;
  }

  getDefaultWsUrl() {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  connect(customWsUrl = '') {
    return new Promise((resolve, reject) => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN && !customWsUrl) {
        resolve();
        return;
      }
      this.disconnect();
      const url = (customWsUrl || '').trim() || this.getDefaultWsUrl();
      let settled = false;

      try {
        this.ws = new WebSocket(url);
      } catch (err) {
        reject(err);
        return;
      }

      this.ws.onopen = () => {
        this.connected = true;
        settled = true;
        this._startPing();
        resolve();
      };

      this.ws.onerror = () => {
        if (!settled) {
          settled = true;
          reject(new Error('无法连接联机服务器'));
        }
      };

      this.ws.onclose = () => {
        this.connected = false;
        this.roomCode = null;
        this.role = null;
        this.peerJoined = false;
        this._stopPing();
        this.handlers.onDisconnect?.();
      };

      this.ws.onmessage = (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        this._handleMessage(msg);
      };
    });
  }

  disconnect() {
    this._stopPing();
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
    this.roomCode = null;
    this.role = null;
    this.peerJoined = false;
  }

  _send(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  _startPing() {
    this._stopPing();
    this._pingInterval = setInterval(() => {
      this._send({ type: 'PING_CHECK', t0: performance.now() });
    }, 2000);
  }

  _stopPing() {
    if (this._pingInterval) {
      clearInterval(this._pingInterval);
      this._pingInterval = null;
    }
  }

  async createRoom(legendId, targetPoints, paceKey, customWsUrl = '') {
    await this.connect(customWsUrl);
    this._send({ type: 'CREATE_ROOM', legendId, targetPoints, paceKey });
  }

  async joinRoom(code, legendId, customWsUrl = '') {
    await this.connect(customWsUrl);
    this._send({ type: 'JOIN_ROOM', code, legendId });
  }

  syncLobby(data) {
    if (!this.roomCode) return;
    this._send({ type: 'LOBBY_SYNC', ...data });
  }

  requestStartMatch() {
    if (this.role === 'host' && this.peerJoined) {
      this._send({ type: 'START_MATCH' });
    }
  }

  sendRelay(data) {
    if (!this.roomCode || !this.peerJoined) return;
    this._send({ type: 'RELAY', data });
  }

  _handleMessage(msg) {
    switch (msg.type) {
      case 'ROOM_CREATED':
        this.roomCode = msg.code;
        this.role = 'host';
        this.peerJoined = false;
        this.handlers.onRoomCreated?.(msg.code);
        break;

      case 'ROOM_JOINED':
        this.roomCode = msg.code;
        this.role = 'guest';
        this.peerJoined = true;
        this.handlers.onRoomJoined?.(msg);
        break;

      case 'PEER_JOINED':
        this.peerJoined = true;
        this.handlers.onPeerJoined?.(msg);
        break;

      case 'ROOM_ERROR':
        this.handlers.onRoomError?.(msg.message);
        break;

      case 'LOBBY_SYNC':
        this.handlers.onLobbySync?.(msg);
        break;

      case 'MATCH_START':
        this.handlers.onMatchStart?.(msg);
        break;

      case 'PEER_LEFT':
        this.peerJoined = false;
        this.handlers.onPeerLeft?.(msg.reason);
        break;

      case 'PONG_CHECK':
        this.pingMs = Math.max(1, Math.round(performance.now() - msg.t0));
        this.handlers.onPing?.(this.pingMs);
        break;

      case 'RELAY':
        this.handlers.onRelay?.(msg.data);
        break;
    }
  }
}
