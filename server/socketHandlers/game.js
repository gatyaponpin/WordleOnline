const store = require('./roomStore');
const { broadcast } = require('./room');

function handleGameEvents(io, socket) {
  socket.on('set-theme', (payload = {}) => {
    const result = store.setTheme(socket.id, payload.theme);
    if (result.error) return socket.emit('room-error', { message: result.error });
    broadcast(io, result.room);
  });

  socket.on('submit-word', (payload = {}) => {
    const result = store.submitWord(socket.id, payload.word);
    if (result.error) return socket.emit('room-error', { message: result.error });
    broadcast(io, result.room);
  });

  socket.on('pick-letter', (payload = {}) => {
    const result = store.pickLetter(socket.id, payload.letter);
    if (result.error) return socket.emit('room-error', { message: result.error });
    broadcast(io, result.room);
  });

  socket.on('rematch', () => {
    const result = store.requestRematch(socket.id);
    if (result.error) return socket.emit('room-error', { message: result.error });
    broadcast(io, result.room);
  });
}

module.exports = { handleGameEvents };
