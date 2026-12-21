const BOARD_SIZE = 15;
const board = document.getElementById("board");

const PATH = [
  [6,1],[6,2],[6,3],[6,4],[6,5],
  [5,6],[4,6],[3,6],[2,6],[1,6],[0,6],
  [0,7],[0,8],
  [1,8],[2,8],[3,8],[4,8],[5,8],
  [6,9],[6,10],[6,11],[6,12],[6,13],[6,14],
  [7,14],[8,14],
  [8,13],[8,12],[8,11],[8,10],[8,9],
  [9,8],[10,8],[11,8],[12,8],[13,8],[14,8],
  [14,7],[14,6],
  [13,6],[12,6],[11,6],[10,6],[9,6],
  [8,5],[8,4],[8,3],[8,2],[8,1],[8,0],
  [7,0],[6,0]
];

const STARTS = {
  red: 0,
  blue: 13,
  yellow: 26,
  green: 39
};

const HOMES = {
  red: { row: 1, col: 1 },
  blue: { row: 1, col: 10 },
  yellow: { row: 10, col: 10 },
  green: { row: 10, col: 1 }
};

const FINISH_PATHS = {
  red: [[7,1],[7,2],[7,3],[7,4],[7,5]],
  blue: [[1,7],[2,7],[3,7],[4,7],[5,7]],
  yellow: [[7,13],[7,12],[7,11],[7,10],[7,9]],
  green: [[13,7],[12,7],[11,7],[10,7],[9,7]]
};

function cellAt(row, col) {
  return board.querySelector(
    `[data-row="${row}"][data-col="${col}"]`
  );
}

function createBoard() {
  board.replaceChildren();
  board.classList.add("real-board");

  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const cell = document.createElement("div");
      cell.className = "board-cell";
      cell.dataset.row = row;
      cell.dataset.col = col;
      board.appendChild(cell);
    }
  }

  PATH.forEach(([row, col], index) => {
    const cell = cellAt(row, col);
    cell.classList.add("track-cell");
    cell.dataset.pathIndex = index;

    for (const [color, start] of Object.entries(STARTS)) {
      if (index === start) {
        cell.classList.add(`start-${color}`);
      }
    }
  });

  Object.entries(FINISH_PATHS).forEach(([color, positions]) => {
    positions.forEach(([row, col]) => {
      cellAt(row, col)?.classList.add(`finish-${color}`);
    });
  });

  Object.entries(HOMES).forEach(([color, position]) => {
    const home = document.createElement("div");
    home.className = `home-zone ${color}`;
    home.style.gridRow = `${position.row} / span 6`;
    home.style.gridColumn = `${position.col} / span 6`;
    board.appendChild(home);

    const pawnHome = document.createElement("div");
    pawnHome.className = `pawn-home ${color}`;
    pawnHome.style.gridRow = `${position.row + 1} / span 4`;
    pawnHome.style.gridColumn = `${position.col + 1} / span 4`;

    for (let i = 0; i < 4; i++) {
      const spot = document.createElement("div");
      spot.className = "pawn-spot";
      spot.dataset.homeColor = color;
      spot.dataset.pawnIndex = i;
      pawnHome.appendChild(spot);
    }

    board.appendChild(pawnHome);
  });

  const center = document.createElement("div");
  center.className = "board-center";
  center.style.gridRow = "7 / span 3";
  center.style.gridColumn = "7 / span 3";
  center.innerHTML = "<span>👑</span><strong>سلطان منچ</strong>";
  board.appendChild(center);
}

function getPawnPosition(color, step) {
  if (step < 0) return null;

  if (step >= 52) {
    if (step === 57) return null;

    const finish = FINISH_PATHS[color];
    return finish[step - 52] || null;
  }

  const absoluteIndex = (STARTS[color] + step) % 52;
  return PATH[absoluteIndex];
}

function makePawnClickable(pawn, player, index, enabled) {
  pawn.disabled = !enabled;

  if (!enabled) return;

  pawn.addEventListener("click", () => {
    board.dispatchEvent(
      new CustomEvent("pawnSelected", {
        detail: {
          pawnIndex: index,
          playerId: player.id
        }
      })
    );
  });
}

function renderBoardPawns(
  players,
  myPlayerId,
  currentPlayerId,
  dice
) {
  board.querySelectorAll(".pawn").forEach(pawn => pawn.remove());

  players.forEach(player => {
    player.pawns.forEach((step, index) => {
      const pawn = document.createElement("button");

      pawn.className = `pawn ${player.color}`;
      pawn.textContent = step === 57 ? "👑" : String(index + 1);
      pawn.title = `${player.name} - مهره ${index + 1}`;

      const enabled =
        player.id === myPlayerId &&
        player.id === currentPlayerId &&
        dice !== null;

      makePawnClickable(pawn, player, index, enabled);

      if (step === -1) {
        const spot = board.querySelector(
          `.pawn-spot[data-home-color="${player.color}"][data-pawn-index="${index}"]`
        );

        if (spot) {
          const rect = spot.getBoundingClientRect();
          const boardRect = board.getBoundingClientRect();

          pawn.style.position = "absolute";
          pawn.style.left =
            `${rect.left - boardRect.left + rect.width / 2}px`;
          pawn.style.top =
            `${rect.top - boardRect.top + rect.height / 2}px`;
          pawn.style.transform = "translate(-50%, -50%)";

          board.appendChild(pawn);
        }

        return;
      }

      const position = getPawnPosition(player.color, step);

      if (step === 57) {
        const center = board.querySelector(".board-center");

        if (center) {
          pawn.style.position = "absolute";
          const rect = center.getBoundingClientRect();
          const boardRect = board.getBoundingClientRect();

          pawn.style.left =
            `${rect.left - boardRect.left + rect.width / 2}px`;
          pawn.style.top =
            `${rect.top - boardRect.top + rect.height / 2}px`;
          pawn.style.transform = "translate(-50%, -50%)";
          board.appendChild(pawn);
        }

        return;
      }

      if (!position) return;

      pawn.style.gridRow = String(position[0] + 1);
      pawn.style.gridColumn = String(position[1] + 1);

      board.appendChild(pawn);
    });
  });
}

window.sultanBoard = {
  path: PATH,
  starts: STARTS,
  getPawnPosition,
  renderBoardPawns
};

createBoard();
