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

function showMessage(message) {
  $("gameMessage").textContent = message;
  $("roomStatus").textContent = message;
}

function showRoom(room) {
  currentRoom = room;
  $("roomPanel").classList.remove("hidden");
  $("gamePanel").classList.add("hidden");

  $("roomCodeText").textContent = room.id;
  $("roomStatus").textContent = room.started
    ? "بازی شروع شده است."
    : "منتظر بازیکنان...";

  $("players").innerHTML = "";

  room.players.forEach((player, index) => {
    const item = document.createElement("div");
    item.className = "player";
    item.textContent =
      `${index + 1}. ${player.name} — ${player.color}`;
    $("players").appendChild(item);
  });

  $("startBtn").disabled =
    room.players.length < 2 || room.players[0]?.id !== myPlayerId;
}

function showGame(room) {
  currentRoom = room;

  $("roomPanel").classList.add("hidden");
  $("gamePanel").classList.remove("hidden");

  const activePlayer = room.players[room.turn];

  $("turnInfo").textContent = activePlayer
    ? `نوبت: ${activePlayer.name}`
    : "نوبت بازیکن";

  $("dice").textContent = room.dice ?? "🎲";

  $("rollBtn").disabled =
    !room.started ||
    activePlayer?.id !== myPlayerId ||
    room.dice !== null;

  $("finishBtn").disabled =
    !room.started ||
    activePlayer?.id !== myPlayerId ||
    room.dice === null;

  if (room.winner) {
    $("gameMessage").textContent =
      `🏆 برنده بازی: ${room.winner}`;
  }
}

function handleResult(result) {
  if (!result?.ok) {
    alert(result?.error || "خطایی رخ داد.");
  }
}

$("createBtn").addEventListener("click", () => {
  socket.emit("createRoom", {
    name: playerName()
  }, result => {
    handleResult(result);
    if (!result?.ok) return;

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
    handleResult(result);
    if (!result?.ok) return;

    myPlayerId = socket.id;
    showRoom(result.room);
  });
});

$("startBtn").addEventListener("click", () => {
  if (!currentRoom) return;

  socket.emit("startGame", {
    roomId: currentRoom.id
  }, handleResult);
});

$("rollBtn").addEventListener("click", () => {
  if (!currentRoom) return;

  socket.emit("rollDice", {
    roomId: currentRoom.id
  }, result => {
    handleResult(result);

    if (result?.ok) {
      $("dice").textContent = result.value;
    }
  });
});

$("finishBtn").addEventListener("click", () => {
  if (!currentRoom) return;

  socket.emit("finishTurn", {
    roomId: currentRoom.id
  }, handleResult);
});

socket.on("roomUpdate", room => {
  showRoom(room);
});

socket.on("gameStarted", room => {
  showGame(room);
  showMessage("🎮 بازی شروع شد!");
});

socket.on("diceRolled", data => {
  $("dice").textContent = data.value;

  const player = currentRoom?.players.find(
    item => item.id === data.playerId
  );

  $("gameMessage").textContent =
    `${player?.name || "بازیکن"} عدد ${data.value} آورد.`;
});

socket.on("turnChanged", room => {
  showGame(room);
});

socket.on("connect", () => {
  myPlayerId = socket.id;
});

socket.on("disconnect", () => {
  $("gameMessage").textContent =
    "ارتباط قطع شد؛ در حال اتصال مجدد...";
});
