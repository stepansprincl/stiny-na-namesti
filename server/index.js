// HTTP + WebSocket server pro hru „Stíny na náměstí“
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachWebSocketServer } from './ws.js';
import { Room } from './gameEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const SHARED_DIR = path.join(ROOT_DIR, 'shared');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rooms = new Map();
const clientRoom = new Map(); // clientId -> roomCode

function generateRoomCode() {
  for (let i = 0; i < 100; i++) {
    let code = '';
    for (let j = 0; j < 4; j++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `R${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

function getOrCreateRoom(code) {
  const room = new Room(code, (emptyCode) => {
    const r = rooms.get(emptyCode);
    if (r) {
      r.destroy();
      rooms.delete(emptyCode);
    }
  });
  room.startLoop();
  rooms.set(code, room);
  return room;
}

function serveStaticFile(req, res) {
  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(parsedUrl.pathname);

  if (pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }

  let baseDir = PUBLIC_DIR;
  let relPath = pathname === '/' ? '/index.html' : pathname;

  if (pathname.startsWith('/shared/')) {
    baseDir = SHARED_DIR;
    relPath = pathname.slice('/shared'.length);
  }

  const resolved = path.resolve(baseDir, '.' + relPath);
  if (!resolved.startsWith(baseDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(resolved, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Soubor nenalezen');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(resolved).pipe(res);
  });
}

const server = http.createServer(serveStaticFile);

attachWebSocketServer(server, (client) => {
  client.send({ type: 'welcome', clientId: client.id });

  client.onMessage((msg) => {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'create_room') {
      leaveCurrentRoom(client.id);
      const code = generateRoomCode();
      const room = getOrCreateRoom(code);
      clientRoom.set(client.id, code);
      client.send({ type: 'joined', code, clientId: client.id });
      const result = room.addPlayer(client, msg.name);
      if (result.error) {
        clientRoom.delete(client.id);
        client.send({ type: 'error', message: result.error });
        return;
      }
      return;
    }

    if (msg.type === 'join_room') {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        client.send({ type: 'error', message: `Místnost „${code}“ neexistuje.` });
        return;
      }
      leaveCurrentRoom(client.id);
      if (room.players.size >= 8) {
        client.send({ type: 'error', message: 'Místnost je plná (max. 8 hráčů).' });
        return;
      }
      clientRoom.set(client.id, code);
      client.send({ type: 'joined', code, clientId: client.id });
      const result = room.addPlayer(client, msg.name);
      if (result.error) {
        clientRoom.delete(client.id);
        client.send({ type: 'error', message: result.error });
        return;
      }
      return;
    }

    if (msg.type === 'leave_room') {
      leaveCurrentRoom(client.id);
      client.send({ type: 'left' });
      return;
    }

    const code = clientRoom.get(client.id);
    if (!code) return;
    const room = rooms.get(code);
    if (room) {
      room.handleMessage(client.id, msg);
    }
  });

  client.onClose(() => {
    leaveCurrentRoom(client.id);
  });
});

function leaveCurrentRoom(clientId) {
  const code = clientRoom.get(clientId);
  if (!code) return;
  clientRoom.delete(clientId);
  const room = rooms.get(code);
  if (room) {
    room.removePlayer(clientId);
  }
}

server.listen(PORT, HOST, () => {
  console.log(`Stíny na náměstí běží na http://localhost:${PORT}`);
});
