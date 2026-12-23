const store = require('./roomStore');

function broadcast(io, room) {
  if (!room) return;
  for (const pid of room.order) {
    io.to(pid).emit('room-state', store.publicState(room, pid));
  }
}

function sanitizeName(name, fallback) {
  const clean = (name || '').trim().slice(0, store.NAME_MAX_LEN);
  return clean || fallback;
}

function handleRoomEvents(io, socket) {
  socket.on('create-room', (payload = {}) => {
    const name = sanitizeName(payload.name, 'ホスト');
    const existing = store.getRoomByPlayer(socket.id);
    if (existing) {
      socket.emit('room-error', { message: '既に別のルームに所属しています' });
      return;
    }
    const room = store.createRoom(socket.id, name);
    socket.join(room.id);
    socket.emit('room-created', { roomId: room.id });
    broadcast(io, room);
  });

  socket.on('join-room', (payload = {}) => {
    const roomId = (payload.roomId || '').toUpperCase().trim();
    const name = sanitizeName(payload.name, 'ゲスト');
    if (!roomId) {
      socket.emit('room-error', { message: 'ルームコードを入力してください' });
      return;
    }
    const existing = store.getRoomByPlayer(socket.id);
    if (existing) {
      socket.emit('room-error', { message: '既に別のルームに所属しています' });
      return;
    }
    const result = store.joinRoom(roomId, socket.id, name);
    if (result.error) {
      socket.emit('room-error', { message: result.error });
      return;
    }
    socket.join(result.room.id);
    socket.emit('room-joined', { roomId: result.room.id });
    broadcast(io, result.room);
  });

  socket.on('leave-room', () => {
    const room = store.removePlayer(socket.id);
    if (room) broadcast(io, room);
  });

  socket.on('disconnect', () => {
    console.log('切断:', socket.id);
    const room = store.removePlayer(socket.id);
    if (room) broadcast(io, room);
  });
}

module.exports = { handleRoomEvents, broadcast };
