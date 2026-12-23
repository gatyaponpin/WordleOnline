const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { handleRoomEvents } = require('./socketHandlers/room');
const { handleGameEvents } = require('./socketHandlers/game');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

app.get('/', (req, res) => {
  res.send('WordleBattle server is running.');
});

io.on('connection', (socket) => {
  console.log('接続:', socket.id);
  handleRoomEvents(io, socket);
  handleGameEvents(io, socket);
});

const port = process.env.PORT || 3000;
server.listen(port, () => {
  console.log(`WordleBattle Socket.io サーバー起動: port ${port}`);
});
