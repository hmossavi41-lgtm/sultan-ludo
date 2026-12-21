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
    item.textContent =
      `${index + 1}. ${player.name} — ${player.color}`;
    $("players").appendChild(item);
  });

  $("startBtn").disabled =
    room.players.length < 2 ||
    room.players[0]?.id !== myPlayerId;
}

function showGame(room) {
  currentRoom = room;

  $("roomPanel").classList.add("hidden");
  $("gamePanel").classList.remove("hidden");

  const player = room.players[room.turn];
  const myTurn = player?.id === myPlayerId;

  $("turnInfo").textContent =
    player ? `نوبت: ${player.name}` : "نوبت بازیکن";

  $("dice").textContent = room.dice ?? "🎲";

  $("rollBtn").disabled =
    !room.started || !myTurn || room.dice !== null;

  $("finishBtn").disabled =
    !room.started || !myTurn || room.dice === null;

  if (window.sultanBoard) {
    window.sultanBoard.renderBoardPawns(
      room.players,
      myPlayerId,
      player?.id,
      room.dice
    );
  }

  if (room.winner) {
    message(`🏆 برنده بازی: ${room.winner}`);
  }
}

function createRoom() {
  socket.emit(
    "createRoom",
    { name: playerName() },
    result => {
      if (requestError(result)) return;

      myPlayerId = socket.id;
      showRoom(result.room);
      message("اتاق ساخته شد!");
    }
  );
}

function joinRoom() {
  const code = roomInput.value.trim().toUpperCase();

  if (!code) {
    alert("کد اتاق را وارد کن.");
    return;
  }

  socket.emit(
    "joinRoom",
    { roomId: code, name: playerName() },
    result => {
      if (requestError(result)) return;

      myPlayerId = socket.id;
      showRoom(result.room);
      message("به اتاق پیوستی!");
    }
  );
}

function startGame() {
  if (!currentRoom) return;

  socket.emit(
    "startGame",
    { roomId: currentRoom.id },
    result => {
      if (requestError(result)) return;
      showGame(result.room);
    }
  );
}

function rollDice() {
  if (!currentRoom) return;

  socket.emit(
    "rollDice",
    { roomId: currentRoom.id },
    result => {
      if (requestError(result)) return;

      if (result.value) {
        $("dice").textContent = result.value;
      }
    }
  );
}

function finishTurn() {
  if (!currentRoom) return;

  socket.emit(
    "finishTurn",
    { roomId: currentRoom.id },
    result => {
      if (requestError(result)) return;
      if (result.room) showGame(result.room);
    }
  );
}

function movePawn(pawnIndex) {
  if (!currentRoom) return;

  socket.emit(
    "movePawn",
    {
      roomId: currentRoom.id,
      pawnIndex
    },
    result => {
      if (requestError(result)) return;
      message("مهره حرکت کرد!");
    }
  );
}

$("createBtn").addEventListener("click", createRoom);
$("joinBtn").addEventListener("click", joinRoom);
$("startBtn").addEventListener("click", startGame);
$("rollBtn").addEventListener("click", rollDice);
$("finishBtn").addEventListener("click", finishTurn);

$("board").addEventListener("pawnSelected", event => {
  movePawn(event.detail.pawnIndex);
});

socket.on("connect", () => {
  myPlayerId = socket.id;
});

socket.on("roomUpdate", room => {
  if (room.started || room.winner) {
    showGame(room);
  } else {
    showRoom(room);
  }
});

socket.on("gameStarted", room => {
  showGame(room);
  message("🎮 بازی شروع شد!");
});

socket.on("diceRolled", data => {
  if (!currentRoom) return;

  currentRoom.dice = data.value;
  showGame(currentRoom);
});

socket.on("turnChanged", room => {
  showGame(room);
});

socket.on("gameOver", room => {
  showGame(room);
  message(`🏆 برنده بازی: ${room.winner}`);
});

socket.on("disconnect", () => {
  message("ارتباط قطع شد؛ در حال اتصال مجدد...");
});
