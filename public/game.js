const socket = io();

const $ = id => document.getElementById(id);

const nameInput = $("playerName");
const roomInput = $("roomCode");

let currentRoom = null;
let myPlayerId = null;

const tg = window.Telegram?.WebApp;

if (tg) {
  tg.ready();
  tg.expand();

  if (tg.initDataUnsafe?.user?.first_name) {
    nameInput.value = tg.initDataUnsafe.user.first_name;
  }
}

function playerName() {
  return nameInput.value.trim() || "بازیکن";
}

function message(text) {
  $("gameMessage").textContent = text;
}

function requestError(result) {
  if (!result?.ok) {
    alert(result?.error || "خطایی رخ داد.");
    return true;
  }
  return false;
}

function showRoom(room) {
  currentRoom = room;

  $("roomPanel").classList.remove("hidden");
  $("gamePanel").classList.add("hidden");

  $("roomCodeText").textContent = room.id;
  $("roomStatus").textContent = "منتظر بازیکنان...";

  $("players").replaceChildren();

  room.players.forEach((player, index) => {
    const item = document.createElement("div");
    item.className = "player";
    item.textContent = `${index + 1}. ${player.name} — ${player.color}`;
    $("players").appendChild(item);
  });

  $("startBtn").disabled =
    room.players.length < 2 ||
    room.players[0]?.id !== myPlayerId;
}

function pawnLabel(step) {
  if (step === -1) return "🏠";
  if (step === 57) return "👑";
  return String(step);
}

function renderPawns(room) {
  const board = $("board");

  board.querySelectorAll(".pawn").forEach(el => el.remove());

  room.players.forEach(player => {
    player.pawns.forEach((step, index) => {
      const pawn = document.createElement("button");

      pawn.className = `pawn ${player.color}`;
      pawn.textContent = pawnLabel(step);
      pawn.title = `${player.name} - مهره ${index + 1}`;

      pawn.disabled =
        player.id !== myPlayerId ||
        room.players[room.turn]?.id !== myPlayerId ||
        room.dice === null;

      pawn.addEventListener("click", () => {
        socket.emit("movePawn", {
          roomId: room.id,
          pawnIndex: index
        }, result => {
          if (!requestError(result)) {
            message("مهره حرکت کرد!");
          }
        });
      });

      board.appendChild(pawn);
    });
  });
}

function showGame(room) {
  currentRoom = room;

  $("roomPanel").classList.add("hidden");
  $("gamePanel").classList.remove("hidden");

  const player = room.players[room.turn];

  $("turnInfo").textContent = player
    ? `نوبت: ${player.name}`
    : "نوبت بازیکن";

  $("dice").textContent = room.dice ?? "🎲";

  const myTurn = player?.id === myPlayerId;

  $("rollBtn").disabled =
    !room.started || !myTurn || room.dice !== null;

  $("finishBtn").disabled =
    !room.started || !myTurn || room.dice === null;

  renderPawns(room);

  if (room.winner) {
    message(`🏆 برنده بازی: ${room.winner}`);
  }
}

$("createBtn").addEventListener("click", () => {
  socket.emit("createRoom", {
    name: playerName()
  }, result => {
    if (requestError(result)) return;

    myPlayerId = socket.id;
    showRoom(result.room);
  });
});

$("joinBtn").addEventListener("click", () => {
  const roomId = roomInput.value.trim().toUpperCase();

  if (!roomId) {
    alert("کد اتاق را وارد کن.");
    return;
  }

  socket.emit("joinRoom", {
    roomId,
    name: playerName()
  }, result => {
    if (requestError(result)) return;

    myPlayerId = socket.id;
    showRoom(result.room);
  });
});

$("startBtn").addEventListener("click", () => {
  if (!currentRoom) return;

  socket.emit("startGame", {
    roomId: currentRoom.id
  }, result => {
    if (!requestError(result)) {
      message("بازی شروع شد!");
    }
  });
});

$("rollBtn").addEventListener("click", () => {
  if (!currentRoom) return;

  socket.emit("rollDice", {
    roomId: currentRoom.id
  }, result => {
    if (requestError(result)) return;

    $("dice").textContent = result.value;
    message(`عدد تاس: ${result.value} — مهره‌ات را انتخاب کن.`);
  });
});

$("finishBtn").addEventListener("click", () => {
  if (!currentRoom) return;

  socket.emit("finishTurn", {
    roomId: currentRoom.id
  }, result => {
    if (!requestError(result)) {
      message("نوبت تمام شد.");
    }
  });
});

socket.on("connect", () => {
  myPlayerId = socket.id;
});

socket.on("roomUpdate", room => {
  showRoom(room);

  if (room.started || room.winner) {
    showGame(room);
  }
});

socket.on("gameStarted", room => {
  showGame(room);
  message("🎮 بازی شروع شد!");
});

socket.on("diceRolled", data => {
  $("dice").textContent = data.value;

  const player = currentRoom?.players.find(
    item => item.id === data.playerId
  );

  message(`${player?.name || "بازیکن"} عدد ${data.value} آورد.`);
});

socket.on("turnChanged", showGame);

socket.on("gameOver", data => {
  showGame(data.room);
  message(`🏆 ${data.winner} برنده سلطان منچ شد!`);
});

socket.on("disconnect", () => {
  message("ارتباط قطع شد؛ در حال اتصال مجدد...");
});
