// Lehký RFC 6455 WebSocket server bez externích závislostí
import crypto from 'node:crypto';

const WS_MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_PAYLOAD_BYTES = 1024 * 1024; // 1 MB

let nextClientId = 1;

function encodeFrame(opcode, payloadBuf) {
  const len = payloadBuf.length;
  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payloadBuf]);
}

function createWsClient(socket) {
  const id = `c_${nextClientId++}`;
  let open = true;
  let closedNotified = false;
  let buffer = Buffer.alloc(0);
  let fragOpcode = 0;
  let fragChunks = [];

  const messageHandlers = [];
  const closeHandlers = [];

  const client = {
    id,
    get isOpen() {
      return open && !socket.destroyed;
    },
    send(data) {
      if (!client.isOpen) return;
      try {
        const text = typeof data === 'string' ? data : JSON.stringify(data);
        const frame = encodeFrame(0x1, Buffer.from(text, 'utf8'));
        socket.write(frame);
      } catch {
        client.close();
      }
    },
    ping() {
      if (!client.isOpen) return;
      try {
        socket.write(encodeFrame(0x9, Buffer.alloc(0)));
      } catch {
        client.close();
      }
    },
    close(code = 1000) {
      if (!open) return;
      open = false;
      try {
        const payload = Buffer.allocUnsafe(2);
        payload.writeUInt16BE(code, 0);
        socket.write(encodeFrame(0x8, payload));
      } catch {
        // ignore write errors during close
      }
      socket.end();
      notifyClose();
    },
    onMessage(fn) {
      messageHandlers.push(fn);
    },
    onClose(fn) {
      closeHandlers.push(fn);
    },
  };

  function notifyClose() {
    if (closedNotified) return;
    closedNotified = true;
    open = false;
    for (const fn of closeHandlers) {
      try {
        fn();
      } catch {
        // ignore handler error
      }
    }
  }

  function dispatchText(text) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return;
    }
    for (const fn of messageHandlers) {
      try {
        fn(parsed);
      } catch (err) {
        console.error('[WS] Message handler error:', err);
      }
    }
  }

  function processBuffer() {
    while (buffer.length >= 2) {
      const b0 = buffer[0];
      const b1 = buffer[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buffer.length < 4) return;
        payloadLen = buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buffer.length < 10) return;
        const bigLen = buffer.readBigUInt64BE(2);
        if (bigLen > BigInt(MAX_PAYLOAD_BYTES)) {
          client.close(1009);
          return;
        }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      if (payloadLen > MAX_PAYLOAD_BYTES) {
        client.close(1009);
        return;
      }

      const maskLen = masked ? 4 : 0;
      if (buffer.length < offset + maskLen + payloadLen) return;

      let maskKey = null;
      if (masked) {
        maskKey = buffer.subarray(offset, offset + 4);
        offset += 4;
      }

      const rawPayload = buffer.subarray(offset, offset + payloadLen);
      const payload = Buffer.from(rawPayload);
      if (masked && maskKey) {
        for (let i = 0; i < payload.length; i++) {
          payload[i] ^= maskKey[i & 3];
        }
      }

      buffer = buffer.subarray(offset + payloadLen);

      if (opcode === 0x8) {
        client.close(1000);
        return;
      }
      if (opcode === 0x9) {
        // Ping -> Pong
        if (client.isOpen) {
          socket.write(encodeFrame(0xa, payload));
        }
        continue;
      }
      if (opcode === 0xa) {
        // Pong
        continue;
      }

      if (opcode === 0x0) {
        // Continuation
        if (fragOpcode === 0x1) {
          fragChunks.push(payload);
          if (fin) {
            const full = Buffer.concat(fragChunks);
            fragChunks = [];
            fragOpcode = 0;
            dispatchText(full.toString('utf8'));
          }
        }
      } else if (opcode === 0x1) {
        if (fin) {
          dispatchText(payload.toString('utf8'));
        } else {
          fragOpcode = 0x1;
          fragChunks = [payload];
        }
      }
    }
  }

  socket.on('data', (chunk) => {
    if (!open) return;
    buffer = buffer.length === 0 ? chunk : Buffer.concat([buffer, chunk]);
    if (buffer.length > MAX_PAYLOAD_BYTES * 2) {
      client.close(1009);
      return;
    }
    processBuffer();
  });

  socket.on('close', notifyClose);
  socket.on('end', notifyClose);
  socket.on('error', notifyClose);

  return { client, ingestHead: (head) => {
    if (head && head.length > 0) {
      buffer = head;
      processBuffer();
    }
  }};
}

export function attachWebSocketServer(httpServer, onConnection) {
  const clients = new Set();

  httpServer.on('upgrade', (req, socket, head) => {
    const upgradeHeader = (req.headers.upgrade || '').toLowerCase();
    const key = req.headers['sec-websocket-key'];
    if (upgradeHeader !== 'websocket' || !key) {
      socket.destroy();
      return;
    }

    const accept = crypto
      .createHash('sha1')
      .update(key + WS_MAGIC)
      .digest('base64');

    const headers = [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
      '',
      '',
    ];

    socket.setNoDelay(true);
    socket.write(headers.join('\r\n'));

    const { client, ingestHead } = createWsClient(socket);
    clients.add(client);
    client.onClose(() => {
      clients.delete(client);
    });

    onConnection(client, req);
    if (head && head.length > 0) {
      ingestHead(head);
    }
  });

  const keepaliveTimer = setInterval(() => {
    for (const client of clients) {
      client.ping();
    }
  }, 25000);
  keepaliveTimer.unref();

  return {
    clients,
    closeAll() {
      clearInterval(keepaliveTimer);
      for (const c of clients) c.close();
    },
  };
}
