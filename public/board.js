const BOARD_SIZE = 15;

const board = document.getElementById("board");

const COLORS = ["red", "blue", "yellow", "green"];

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

function createCell(row, col, className = "") {
  const cell = document.createElement("div");
  cell.className = `board-cell ${className}`;
  cell.dataset.row = row;
  cell.dataset.col = col;
  return cell;
}

function buildBoard() {
  board.innerHTML = "";
  board.classList.add("real-board");

  const cells = new Map();

  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const cell = createCell(row, col);
      cells.set(`${row}-${col}`, cell);
      board.appendChild(cell);
    }
  }

  Object.entries(HOMES).forEach(([color, position]) => {
    const home = createCell(
      position.row,
      position.col,
      `home-zone ${color}`
    );

    home.style.gridRow = `${position.row + 1} / span 6`;
    home.style.gridColumn = `${position.col + 1} / span 6`;

    cells.set(`home-${color}`, home);
  });

  PATH.forEach(([row, col], index) => {
    const cell = cells.get(`${row}-${col}`);
    if (!cell) return;

    cell.classList.add("track-cell");
    cell.dataset.pathIndex = index;

    for (const [color, start] of Object.entries(STARTS)) {
      if (index === start) {
        cell.classList.add(`start-${color}`);
      }
    }
  });

  addHomeAreas();
  addFinishPaths();
  addCenter();

  return cells;
}

function addHomeAreas() {
  const zones = [
    { color: "red", row: 1, col: 1 },
    { color: "blue", row: 1, col: 10 },
    { color: "green", row: 10, col: 1 },
    { color: "yellow", row: 10, col: 10 }
  ];

  zones.forEach(zone => {
    const area = document.createElement("div");
    area.className = `pawn-home ${zone.color}`;
    area.style.gridRow = `${zone.row} / span 4`;
    area.style.gridColumn = `${zone.col} / span 4`;

    for (let i = 0; i < 4; i++) {
      const spot = document.createElement("div");
      spot.className = "pawn-spot";
      spot.textContent = "●";
      area.appendChild(spot);
    }

    board.appendChild(area);
  });
}

function addFinishPaths() {
  const paths = [
    { color: "red", cells: [[7,1],[7,2],[7,3],[7,4],[7,5]] },
    { color: "blue", cells: [[1,7],[2,7],[3,7],[4,7],[5,7]] },
    { color: "yellow", cells: [[7,13],[7,12],[7,11],[7,10],[7,9]] },
    { color: "green", cells: [[13,7],[12,7],[11,7],[10,7],[9,7]] }
  ];

  paths.forEach(path => {
    path.cells.forEach(([row, col]) => {
      const cell = board.querySelector(
        `[data-row="${row}"][data-col="${col}"]`
      );

      if (cell) cell.classList.add(`finish-${path.color}`);
    });
  });
}

function addCenter() {
  const center = document.createElement("div");
  center.className = "board-center";
  center.style.gridRow = "7 / span 3";
  center.style.gridColumn = "7 / span 3";
  center.innerHTML = "<span>👑</span><strong>سلطان منچ</strong>";
  board.appendChild(center);
}

window.sultanBoard = {
  buildBoard,
  path: PATH,
  starts: STARTS
};

buildBoard();
