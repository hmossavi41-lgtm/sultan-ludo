import express from "express";
import http from "node:http";
import { Server } from "socket.io";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const rooms = new Map();

app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (_, res) => {
  res.json({ status: "ok", game: "Sultan Ludo" });
});

const COLORS = ["red", "blue", "yellow", "green"];

function safeName(value) {
  return String(value || "بازیکن").trim().slice(0, 20) || "بازیکن";
}

function roomView(room) {
  return {
    id: room.id,
    players: room.players.map(p => ({
      id: p.id,
      name: p.name,
      color: p.color
    })),
    started: room.started,
    turn: room.turn,
    dice: room.dice,
    winner: room.winner
  };
}

function sendRoom(room) {
  io.to(room.id).emit("roomUpdate", roomView(room));
}

function leaveRoom(socket) {
  const roomId = socket.data.roomId;
  if (!roomId) return;

  const room = rooms.get(roomId);
  socket.leave(roomId);
  socket.data.roomId = null;

  if (!room) return;

  const index = room.players.findIndex(p => p.id === socket.id);
  if (index < 0) return;

  room.players.splice(index, 1);

  if (room.players.length === 0) {
    rooms.delete(roomId);
    return;
  }

  if (room.turn >= room.players.length) room.turn = 0;
  if (room.players.length < 2) room.started = false;

  sendRoom(room);
}

io.on("connection", socket => {
  socket.on("createRoom", ({ name } = {}, callback = () => {}) => {
    leaveRoom(socket);

    let id;
    do {
      id = crypto.randomBytes(3).toString("hex").toUpperCase();
    } while (rooms.has(id));

    const room = {
      id,
      players: [{
        id: socket.id,
        name: safeName(name),
        color: COLORS[0]
      }],
      started: false,
      turn: 0,
      dice: null,
      winner: null
    };

    rooms.set(id, room);
    socket.join(id);
    socket.data.roomId = id;

    callback({ ok: true, room: roomView(room) });
  });

  socket.on("joinRoom", ({ roomId, name } = {}, callback = () => {}) => {
    const id = String(roomId || "").trim().toUpperCase();
    const room = rooms.get(id);

    if (!room) return callback({ ok: false, error: "اتاق پیدا نشد." });
    if (room.started) return callback({ ok: false, error: "بازی شروع شده است." });
    if (room.players.length >= 4) return callback({ ok: false, error: "اتاق پر است." });

    leaveRoom(socket);

    room.players.push({
      id: socket.id,
      name: safeName(name),
      color: COLORS[room.players.length]
    });

    socket.join(id);
    socket.data.roomId = id;

    sendRoom(room);
    callback({ ok: true, room: roomView(room) });
  });

  socket.on("startGame", ({ roomId } = {}, callback = () => {}) => {
    const room = rooms.get(String(roomId || "").toUpperCase());

    if (!room) return callback({ ok: false, error: "اتاق پیدا نشد." });
    if (room.players[0]?.id !== socket.id) {
      return callback({ ok: false, error: "فقط سازنده اتاق می‌تواند شروع کند." });
    }
    if (room.players.length < 2) {
      return callback({ ok: false, error: "حداقل دو بازیکن لازم است." });
    }

    room.started = true;
    room.turn = 0;
    room.dice = null;
    room.winner = null;

    io.to(room.id).emit("gameStarted", roomView(room));
    callback({ ok: true });
  });

  socket.on("rollDice", ({ roomId } = {}, callback = () => {}) => {
    const room = rooms.get(String(roomId || "").toUpperCase());

    if (!room || !room.started) {
      return callback({ ok: false, error: "بازی شروع نشده است." });
    }
    if (room.players[room.turn]?.id !== socket.id) {
      return callback({ ok: false, error: "نوبت شما نیست." });
    }
    if (room.dice !== null) {
      return callback({ ok: false, error: "ابتدا نوبت قبلی را تمام کن." });
    }

    room.dice = crypto.randomInt(1, 7);

    io.to(room.id).emit("diceRolled", {
      playerId: socket.id,
      value: room.dice
    });

    callback({ ok: true, value: room.dice });
  });

  socket.on("finishTurn", ({ roomId } = {}, callback = () => {}) => {
    const room = rooms.get(String(roomId || "").toUpperCase());

    if (!room || !room.started || room.dice === null) {
      return callback({ ok: false, error: "اول باید تاس بیندازی." });
    }
    if (room.players[room.turn]?.id !== socket.id) {
      return callback({ ok: false, error: "نوبت شما نیست." });
    }

    if (room.dice !== 6) {
      room.turn = (room.turn + 1) % room.players.length;
    }

    room.dice = null;
    sendRoom(room);
    io.to(room.id).emit("turnChanged", roomView(room));

    callback({ ok: true });
  });

  socket.on("disconnect", () => leaveRoom(socket));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`👑 Sultan Ludo running on port ${PORT}`);
});
