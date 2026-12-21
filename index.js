import express from "express";
import http from "node:http";
import { Server } from "socket.io";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: "*" }
});

const PORT = process.env.PORT || 3000;
const rooms = new Map();

const COLORS = ["red", "blue", "yellow", "green"];
const TRACK_LENGTH = 52;
const FINISH_STEP = 57;
const LAST_TRACK_STEP = 51;

const START_STEPS = {
  red: 0,
  blue: 13,
  yellow: 26,
  green: 39
};

app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (_, res) => {
  res.json({
    status: "ok",
    game: "Sultan Ludo"
  });
});

function safeName(value) {
  return String(value || "بازیکن")
    .trim()
    .slice(0, 20) || "بازیکن";
}

function makePlayer(id, name, color) {
  return {
    id,
    name: safeName(name),
    color,
    pawns: [-1, -1, -1, -1]
  };
}

function roomView(room) {
  return {
    id: room.id,
    players: room.players.map(player => ({
      id: player.id,
      name: player.name,
      color: player.color,
      pawns: [...player.pawns]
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

function sendError(callback, message) {
  if (typeof callback === "function") {
    callback({
      ok: false,
      error: message
    });
  }
}

function sendSuccess(callback, data = {}) {
  if (typeof callback === "function") {
    callback({
      ok: true,
      ...data
    });
  }
}

function currentPlayer(room) {
  return room.players[room.turn];
}

function hasWon(player) {
  return player.pawns.every(
    step => step === FINISH_STEP
  );
}

function canMovePawn(player, pawnIndex, dice) {
  if (!Number.isInteger(pawnIndex) || pawnIndex < 0 || pawnIndex > 3) {
    return false;
  }

  if (!Number.isInteger(dice) || dice < 1 || dice > 6) {
    return false;
  }

  const step = player.pawns[pawnIndex];

  if (step === FINISH_STEP) {
    return false;
  }

  if (step === -1) {
    return dice === 6;
  }

  return step + dice <= FINISH_STEP;
}

function hasAnyMove(player, dice) {
  return player.pawns.some((_, index) =>
    canMovePawn(player, index, dice)
  );
}

function getAvailableColor(room) {
  return COLORS.find(color =>
    !room.players.some(player => player.color === color)
  );
}

function captureOpponents(room, player, movedStep) {
  // مهره‌های داخل مسیر اصلی قابل زده شدن هستند.
  // مهره‌های مسیر پایانی و خانه امن نیستند.
  if (movedStep < 0 || movedStep > LAST_TRACK_STEP) {
    return;
  }

  const absolutePosition =
    (START_STEPS[player.color] + movedStep) % TRACK_LENGTH;

  for (const opponent of room.players) {
    if (opponent.id === player.id) continue;

    opponent.pawns = opponent.pawns.map(step => {
      if (step < 0 || step > LAST_TRACK_STEP) {
        return step;
      }

      const opponentPosition =
        (START_STEPS[opponent.color] + step) % TRACK_LENGTH;

      if (opponentPosition === absolutePosition) {
        return -1;
      }

      return step;
    });
  }
}

function advanceTurn(room) {
  if (room.players.length === 0) return;

  room.dice = null;
  room.turn = (room.turn + 1) % room.players.length;

  sendRoom(room);

  io.to(room.id).emit(
    "turnChanged",
    roomView(room)
  );
}

function leaveRoom(socket) {
  const roomId = socket.data.roomId;

  if (!roomId) return;

  const room = rooms.get(roomId);

  socket.leave(roomId);
  socket.data.roomId = null;

  if (!room) return;

  const index = room.players.findIndex(
    player => player.id === socket.id
  );

  if (index === -1) return;

  const wasCurrentPlayer = index === room.turn;

  room.players.splice(index, 1);

  if (room.players.length === 0) {
    rooms.delete(roomId);
    return;
  }

  if (index < room.turn) {
    room.turn--;
  } else if (wasCurrentPlayer && room.turn >= room.players.length) {
    room.turn = 0;
  }

  if (room.turn >= room.players.length) {
    room.turn = 0;
  }

  // اگر بازیکن وسط بازی خارج شود، تاس قبلی پاک می‌شود.
  if (wasCurrentPlayer) {
    room.dice = null;
  }

  if (room.players.length < 2) {
    room.started = false;
    room.dice = null;
    room.winner = null;
  }

  sendRoom(room);
}

io.on("connection", socket => {
  console.log("Player connected:", socket.id);

  socket.on("createRoom", ({ name } = {}, callback = () => {}) => {
    leaveRoom(socket);

    let id;

    do {
      id = crypto.randomBytes(3)
        .toString("hex")
        .toUpperCase();
    } while (rooms.has(id));

    const room = {
      id,
      players: [
        makePlayer(socket.id, name, COLORS[0])
      ],
      started: false,
      turn: 0,
      dice: null,
      winner: null
    };

    rooms.set(id, room);

    socket.join(id);
    socket.data.roomId = id;

    sendSuccess(callback, {
      room: roomView(room)
    });
  });

  socket.on("joinRoom", ({ roomId, name } = {}, callback = () => {}) => {
    const id = String(roomId || "")
      .trim()
      .toUpperCase();

    const room = rooms.get(id);

    if (!room) {
      return sendError(callback, "اتاق پیدا نشد.");
    }

    if (room.started) {
      return sendError(callback, "بازی شروع شده است.");
    }

    if (room.players.length >= 4) {
      return sendError(callback, "اتاق پر است.");
    }

    const color = getAvailableColor(room);

    if (!color) {
      return sendError(callback, "رنگ خالی وجود ندارد.");
    }

    leaveRoom(socket);

    room.players.push(
      makePlayer(socket.id, name, color)
    );

    socket.join(id);
    socket.data.roomId = id;

    sendRoom(room);

    sendSuccess(callback, {
      room: roomView(room)
    });
  });

  socket.on("startGame", ({ roomId } = {}, callback = () => {}) => {
    const room = rooms.get(
      String(roomId || "").toUpperCase()
    );

    if (!room) {
      return sendError(callback, "اتاق پیدا نشد.");
    }

    if (room.players[0]?.id !== socket.id) {
      return sendError(
        callback,
        "فقط سازنده اتاق می‌تواند بازی را شروع کند."
      );
    }

    if (room.players.length < 2) {
      return sendError(
        callback,
        "حداقل دو بازیکن لازم است."
      );
    }

    room.started = true;
    room.turn = 0;
    room.dice = null;
    room.winner = null;

    for (const player of room.players) {
      player.pawns = [-1, -1, -1, -1];
    }

    const view = roomView(room);

    io.to(room.id).emit("gameStarted", view);

    sendSuccess(callback, {
      room: view
    });
  });

  socket.on("rollDice", ({ roomId } = {}, callback = () => {}) => {
    const room = rooms.get(
      String(roomId || "").toUpperCase()
    );

    if (!room || !room.started) {
      return sendError(callback, "بازی شروع نشده است.");
    }

    if (room.winner) {
      return sendError(callback, "بازی به پایان رسیده است.");
    }

    const player = currentPlayer(room);

    if (!player || player.id !== socket.id) {
      return sendError(callback, "نوبت شما نیست.");
    }

    if (room.dice !== null) {
      return sendError(
        callback,
        "این نوبت قبلاً تاس انداخته شده است."
      );
    }

    room.dice = crypto.randomInt(1, 7);

    const diceData = {
      playerId: socket.id,
      value: room.dice
    };

    io.to(room.id).emit("diceRolled", diceData);

    sendSuccess(callback, {
      value: room.dice
    });
  });

  socket.on("movePawn", ({ roomId, pawnIndex } = {}, callback = () => {}) => {
    const room = rooms.get(
      String(roomId || "").toUpperCase()
    );

    if (!room || !room.started) {
      return sendError(callback, "بازی شروع نشده است.");
    }

    if (room.winner) {
      return sendError(callback, "بازی به پایان رسیده است.");
    }

    const player = currentPlayer(room);

    if (!player || player.id !== socket.id) {
      return sendError(callback, "نوبت شما نیست.");
    }

    if (room.dice === null) {
      return sendError(
        callback,
        "اول باید تاس بیندازی."
      );
    }

    if (!canMovePawn(player, pawnIndex, room.dice)) {
      return sendError(
        callback,
        "این مهره با عدد تاس قابل حرکت نیست."
      );
    }

    const dice = room.dice;

    // خروج مهره از خانه با تاس ۶
    if (player.pawns[pawnIndex] === -1) {
      player.pawns[pawnIndex] = 0;
    } else {
      player.pawns[pawnIndex] += dice;
    }

    const movedStep = player.pawns[pawnIndex];

    // بررسی زدن مهره حریف در مسیر اصلی
    captureOpponents(room, player, movedStep);

    // بررسی برنده شدن
    if (hasWon(player)) {
      room.winner = player.name;
      room.started = false;
      room.dice = null;

      const view = roomView(room);

      io.to(room.id).emit("gameOver", {
        winner: player.name,
        room: view
      });

      sendRoom(room);

      sendSuccess(callback, {
        winner: player.name
      });

      return;
    }

    // با تاس ۶ نوبت برای همین بازیکن باقی می‌ماند.
    if (dice !== 6) {
      room.turn =
        (room.turn + 1) % room.players.length;
    }

    room.dice = null;

    sendRoom(room);

    sendSuccess(callback);
  });

  socket.on("finishTurn", ({ roomId } = {}, callback = () => {}) => {
    const room = rooms.get(
      String(roomId || "").toUpperCase()
    );

    if (!room || !room.started) {
      return sendError(callback, "بازی شروع نشده است.");
    }

    if (room.winner) {
      return sendError(callback, "بازی تمام شده است.");
    }

    const player = currentPlayer(room);

    if (!player || player.id !== socket.id) {
      return sendError(callback, "نوبت شما نیست.");
    }

    if (room.dice === null) {
      return sendError(
        callback,
        "اول باید تاس بیندازی."
      );
    }

    if (hasAnyMove(player, room.dice)) {
      return sendError(
        callback,
        "هنوز می‌توانی یک مهره حرکت بدهی."
      );
    }

    const rolledSix = room.dice === 6;

    room.dice = null;

    if (!rolledSix) {
      room.turn =
        (room.turn + 1) % room.players.length;
    }

    sendRoom(room);

    sendSuccess(callback);
  });

  socket.on("disconnect", () => {
    console.log("Player disconnected:", socket.id);
    leaveRoom(socket);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`👑 Sultan Ludo running on port ${PORT}`);
});
