import { WebSocketServer } from 'ws';

/**
 * Attaches the AeroShuttle 1v1 Multiplayer Room WebSocket Relay to an HTTP server at path `/ws`.
 */
export function attachMultiplayerRelay(httpServer) {
  const wss = new WebSocketServer({ noServer: true });
  const rooms = new Map(); // code -> { host, guest, hostLegend, guestLegend, targetPoints, paceKey }

  httpServer.on('upgrade', (req, socket, head) => {
    const url = req.url || '';
    if (!url.startsWith('/ws')) return; // Let Vite HMR handle its own upgrades
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  function genCode() {
    for (let i = 0; i < 50; i++) {
      const code = String(Math.floor(1000 + Math.random() * 9000));
      if (!rooms.has(code)) return code;
    }
    return String(Date.now()).slice(-4);
  }

  function sendJSON(ws, obj) {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(obj));
    }
  }

  function leaveCurrentRoom(ws) {
    const code = ws._roomCode;
    if (!code) return;
    const room = rooms.get(code);
    ws._roomCode = null;
    ws._role = null;
    if (!room) return;

    if (room.host === ws) {
      sendJSON(room.guest, { type: 'PEER_LEFT', reason: '房主已离开房间' });
      if (room.guest) {
        room.guest._roomCode = null;
        room.guest._role = null;
      }
      rooms.delete(code);
    } else if (room.guest === ws) {
      room.guest = null;
      sendJSON(room.host, { type: 'PEER_LEFT', reason: '对手已离开房间' });
    }
  }

  wss.on('connection', (ws) => {
    ws._roomCode = null;
    ws._role = null;

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      switch (msg.type) {
        case 'CREATE_ROOM': {
          leaveCurrentRoom(ws);
          const code = genCode();
          rooms.set(code, {
            host: ws,
            guest: null,
            hostLegend: msg.legendId || 'lindan',
            guestLegend: 'leechongwei',
            targetPoints: msg.targetPoints || 11,
            paceKey: msg.paceKey || 'arcade',
          });
          ws._roomCode = code;
          ws._role = 'host';
          sendJSON(ws, { type: 'ROOM_CREATED', code, role: 'host' });
          break;
        }

        case 'JOIN_ROOM': {
          const code = String(msg.code || '').trim();
          const room = rooms.get(code);
          if (!room || !room.host || room.host.readyState !== 1) {
            sendJSON(ws, { type: 'ROOM_ERROR', message: `房间 ${code} 不存在` });
            return;
          }
          if (room.guest && room.guest.readyState === 1 && room.guest !== ws) {
            sendJSON(ws, { type: 'ROOM_ERROR', message: `房间 ${code} 已满员` });
            return;
          }
          leaveCurrentRoom(ws);
          room.guest = ws;
          room.guestLegend = msg.legendId || 'leechongwei';
          ws._roomCode = code;
          ws._role = 'guest';

          sendJSON(ws, {
            type: 'ROOM_JOINED',
            code,
            role: 'guest',
            peerLegend: room.hostLegend,
            targetPoints: room.targetPoints,
            paceKey: room.paceKey,
          });
          sendJSON(room.host, {
            type: 'PEER_JOINED',
            code,
            peerLegend: room.guestLegend,
          });
          break;
        }

        case 'LEAVE_ROOM': {
          leaveCurrentRoom(ws);
          break;
        }

        case 'LOBBY_SYNC': {
          const room = rooms.get(ws._roomCode);
          if (!room) return;
          if (ws._role === 'host') {
            if (msg.legendId) room.hostLegend = msg.legendId;
            if (msg.targetPoints) room.targetPoints = msg.targetPoints;
            if (msg.paceKey) room.paceKey = msg.paceKey;
            sendJSON(room.guest, {
              type: 'LOBBY_SYNC',
              peerLegend: room.hostLegend,
              targetPoints: room.targetPoints,
              paceKey: room.paceKey,
            });
          } else {
            if (msg.legendId) room.guestLegend = msg.legendId;
            sendJSON(room.host, {
              type: 'LOBBY_SYNC',
              peerLegend: room.guestLegend,
            });
          }
          break;
        }

        case 'START_MATCH': {
          const room = rooms.get(ws._roomCode);
          if (!room || ws._role !== 'host' || !room.guest) return;
          const payload = {
            type: 'MATCH_START',
            hostLegend: room.hostLegend,
            guestLegend: room.guestLegend,
            targetPoints: room.targetPoints,
            paceKey: room.paceKey,
          };
          sendJSON(room.host, payload);
          sendJSON(room.guest, payload);
          break;
        }

        case 'PING_CHECK': {
          sendJSON(ws, { type: 'PONG_CHECK', t0: msg.t0 });
          break;
        }

        case 'RELAY': {
          const room = rooms.get(ws._roomCode);
          if (!room) return;
          const target = ws._role === 'host' ? room.guest : room.host;
          sendJSON(target, { type: 'RELAY', data: msg.data });
          break;
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws);
    });
  });

  return wss;
}
