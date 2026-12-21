
const BOARD_SIZE = 15;
const board = document.getElementById("board");

if (!board) {
  throw new Error("Board element not found");
}

// مسیر اصلی استاندارد منچ: ۵۲ خانه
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
  red: { row: 0, col: 0 },
  blue: { row: 0, col: 9 },
  yellow: { row: 9, col: 9 },
  green: { row: 9, col: 0 }
};

// پنج خانه مسیر پایانی هر رنگ
const FINISH_PATHS = {
  red: [
    [7,1],[7,2],[7,3],[7,4],[7,5]
  ],
  blue: [
    [1,7],[2,7],[3,7],[4,7],[5,7]
  ],
  yellow: [
    [7,13],[7,12],[7,11],[7,10],[7,9]
  ],
  green: [
    [13,7],[12,7],[11,7],[10,7],[9,7]
  ]
};

const COLORS = ["red", "blue", "yellow", "green"];

// خانه‌های امن مسیر اصلی
const SAFE_SQUARES = [
  [2,6],
  [6,12],
  [12,8],
  [8,2]
];

function cellAt(row, col) {
  return board.querySelector(
    `[data-row="${row}"][data-col="${col}"]`
  );
}

function createCenter() {
  const center = document.createElement("div");

  center.className = "board-center";
  center.style.gridRow = "7 / span 3";
  center.style.gridColumn = "7 / span 3";

  center.innerHTML = `
    <div class="center-wedge red"></div>
    <div class="center-wedge blue"></div>
    <div class="center-wedge green"></div>
    <div class="center-wedge yellow"></div>
    <div class="center-crown">
      <span>👑</span>
      <strong>سلطان منچ</strong>
    </div>
  `;

  board.appendChild(center);
}

function createHome(color, position) {
  const home = document.createElement("div");

  home.className = `home-zone ${color}`;
  home.style.gridRow =
    `${position.row + 1} / span 6`;
  home.style.gridColumn =
    `${position.col + 1} / span 6`;

  const inner = document.createElement("div");
  inner.className = "home-inner";

  home.appendChild(inner);
  board.appendChild(home);

  const pawnHome = document.createElement("div");

  pawnHome.className = `pawn-home ${color}`;
  pawnHome.style.gridRow =
    `${position.row + 2} / span 4`;
  pawnHome.style.gridColumn =
    `${position.col + 2} / span 4`;

  for (let i = 0; i < 4; i++) {
    const spot = document.createElement("div");

    spot.className = "pawn-spot";
    spot.dataset.homeColor = color;
    spot.dataset.pawnIndex = i;
    spot.innerHTML = `<span>${i + 1}</span>`;

    pawnHome.appendChild(spot);
  }

  board.appendChild(pawnHome);
}

function createBoard() {
  board.replaceChildren();
  board.classList.add("real-board");

  // ساخت شبکه ۱۵ در ۱۵
  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const cell = document.createElement("div");

      cell.className = "board-cell";
      cell.dataset.row = row;
      cell.dataset.col = col;

      board.appendChild(cell);
    }
  }

  // مسیر اصلی ۵۲ خانه‌ای
  PATH.forEach(([row, col], index) => {
    const cell = cellAt(row, col);

    if (!cell) return;

    cell.classList.add("track-cell");
    cell.dataset.pathIndex = index;

    for (const [color, start] of Object.entries(STARTS)) {
      if (index === start) {
        cell.classList.add(
          `start-${color}`,
          "start-cell"
        );

        cell.innerHTML =
          `<span class="start-arrow">➜</span>`;
      }
    }
  });

  // مسیرهای پایانی رنگی
  Object.entries(FINISH_PATHS).forEach(
    ([color, positions]) => {
      positions.forEach(([row, col], index) => {
        const cell = cellAt(row, col);

        if (!cell) return;

        cell.classList.add(
          `finish-${color}`,
          "finish-cell"
        );

        if (index === 0) {
          cell.classList.add("finish-entry");
        }
      });
    }
  );

  // خانه‌های امن
  SAFE_SQUARES.forEach(([row, col]) => {
    const cell = cellAt(row, col);

    if (cell) {
      cell.classList.add("safe-cell");
    }
  });

  // چهار منطقه شروع
  COLORS.forEach(color => {
    createHome(color, HOMES[color]);
  });

  // مرکز صفحه
  createCenter();
}

function getPawnPosition(color, step) {
  if (step < 0 || step >= 57) {
    return null;
  }

  if (step >= 52) {
    return FINISH_PATHS[color][step - 52] || null;
  }

  const absoluteIndex =
    (STARTS[color] + step) % 52;

  return PATH[absoluteIndex];
}

function makePawnClickable(
  pawn,
  player,
  index,
  enabled
) {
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

function placeAbsolutePawn(pawn, target) {
  const rect = target.getBoundingClientRect();
  const boardRect = board.getBoundingClientRect();

  pawn.style.position = "absolute";

  pawn.style.left =
    `${rect.left - boardRect.left + rect.width / 2}px`;

  pawn.style.top =
    `${rect.top - boardRect.top + rect.height / 2}px`;

  pawn.style.transform = "translate(-50%, -50%)";

  board.appendChild(pawn);
}

function renderBoardPawns(
  players,
  myPlayerId,
  currentPlayerId,
  dice
) {
  board.querySelectorAll(".pawn").forEach(
    pawn => pawn.remove()
  );

  players.forEach(player => {
    player.pawns.forEach((step, index) => {
      const pawn = document.createElement("button");

      pawn.className = `pawn ${player.color}`;
      pawn.textContent =
        step === 57 ? "👑" : String(index + 1);

      pawn.title =
        `${player.name} - مهره ${index + 1}`;

      const enabled =
        player.id === myPlayerId &&
        player.id === currentPlayerId &&
        dice !== null;

      makePawnClickable(
        pawn,
        player,
        index,
        enabled
      );

      // مهره داخل خانه شروع
      if (step === -1) {
        const spot = board.querySelector(
          `.pawn-spot[data-home-color="${player.color}"][data-pawn-index="${index}"]`
        );

        if (spot) {
          placeAbsolutePawn(pawn, spot);
        }

        return;
      }

      // مهره رسیده به مقصد
      if (step === 57) {
        const center =
          board.querySelector(".board-center");

        if (center) {
          placeAbsolutePawn(pawn, center);
        }

        return;
      }

      const position =
        getPawnPosition(player.color, step);

      if (!position) return;

      pawn.style.gridRow =
        String(position[0] + 1);

      pawn.style.gridColumn =
        String(position[1] + 1);

      board.appendChild(pawn);
    });
  });
}

window.sultanBoard = {
  path: PATH,
  starts: STARTS,
  safeSquares: SAFE_SQUARES,
  getPawnPosition,
  renderBoardPawns
};

createBoard();
