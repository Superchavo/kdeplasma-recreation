const ICON = "assets/kde/applications/org.kde.gcompris.svg";
const SCREENS = {
  menu: { name: "Activities", src: "assets/kde/screenshots/gcompris/main-menu.webp", width: 800, height: 520 },
  letter: { name: "Click on an uppercase letter", width: 800, height: 520 },
  alphabet: { name: "Alphabet sequence", width: 800, height: 520 },
  addition: { name: "Learn addition", width: 800, height: 520 },
  subtraction: { name: "Learn subtraction", width: 800, height: 520 },
  word: { name: "Word game", width: 800, height: 520 },
  editor: { name: "My first word processor", width: 800, height: 520 },
  logic: { name: "Logical associations", width: 800, height: 520 },
  chess: { name: "Chess for two players", width: 800, height: 520 },
  clock: { name: "Clock game", width: 800, height: 520 },
  water: { name: "Water cycle", width: 800, height: 520 },
  colors: { name: "Advanced colors", width: 800, height: 520 },
  erase: { name: "Erase", width: 800, height: 520 }
};

const HOME_ITEMS = [
  ["logic", "Logical associations"], ["alphabet", "Alphabet sequence"],
  ["editor", "My first word processor"], ["letter", "Click on an uppercase letter"],
  ["addition", "Learn addition"], ["subtraction", "Learn subtraction"],
  ["letter", "Letters and sounds"], ["chess", "Chess for two players"],
  ["clock", "Learn the clock"], ["water", "Water cycle"],
  ["colors", "Advanced colors"], ["erase", "Erase"]
];

const LOGIC_PAIRS = ["A", "B", "C", "D", "E", "F"];
const COLOR_ZONES = [
  { color: "cyan", file: "cyan", left: 5, top: 32 },
  { color: "cobalt", file: "cobalt", left: 25, top: 32 },
  { color: "vermilion", file: "vermilion", left: 45, top: 32 },
  { color: "coral", file: "coral", left: 65, top: 32 },
  { color: "emerald", file: "emerald", left: 5, top: 57 },
  { color: "prussian blue", file: "prussian_blue", left: 25, top: 57 },
  { color: "saffron", file: "saffron", left: 45, top: 57 },
  { color: "magenta", file: "magenta", left: 65, top: 57 }
];
const WATER_STOPS = [
  { id: "sun", label: "Sun", left: 3, top: 6, text: "The sun warms the sea. Water evaporates and rises into the air." },
  { id: "cloud", label: "Cloud", left: 17, top: 3, text: "Water vapour cools and gathers into clouds." },
  { id: "mountain", label: "Mountain", left: 20, top: 17, text: "The clouds release rain and snow over the mountains." },
  { id: "river", label: "River", left: 9, top: 53, text: "Water flows downhill in streams and rivers." },
  { id: "sea", label: "Sea", left: 21, top: 80, text: "Rivers return the water to the sea. The cycle begins again." }
];

function makeBoard() {
  return [
    ["r", "n", "b", "q", "k", "b", "n", "r"],
    ["p", "p", "p", "p", "p", "p", "p", "p"],
    ["", "", "", "", "", "", "", ""],
    ["", "", "", "", "", "", "", ""],
    ["", "", "", "", "", "", "", ""],
    ["", "", "", "", "", "", "", ""],
    ["P", "P", "P", "P", "P", "P", "P", "P"],
    ["R", "N", "B", "Q", "K", "B", "N", "R"]
  ];
}

function otherColor(color) { return color === "w" ? "b" : "w"; }
function pieceColor(piece) { return piece && (piece === piece.toUpperCase() ? "w" : "b"); }
function inside(row, col) { return row >= 0 && row < 8 && col >= 0 && col < 8; }

function attacked(board, row, col, byColor) {
  const pawnRow = row + (byColor === "w" ? 1 : -1);
  for (const dc of [-1, 1]) {
    if (inside(pawnRow, col + dc) && board[pawnRow][col + dc] === (byColor === "w" ? "P" : "p")) return true;
  }
  for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
    const r = row + dr, c = col + dc;
    if (inside(r, c) && board[r][c] === (byColor === "w" ? "N" : "n")) return true;
  }
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const r = row + dr, c = col + dc;
    if (inside(r, c) && board[r][c] === (byColor === "w" ? "K" : "k")) return true;
  }
  for (const [dr, dc, sliders] of [
    [-1, 0, "rq"], [1, 0, "rq"], [0, -1, "rq"], [0, 1, "rq"],
    [-1, -1, "bq"], [-1, 1, "bq"], [1, -1, "bq"], [1, 1, "bq"]
  ]) {
    let r = row + dr, c = col + dc;
    while (inside(r, c)) {
      const p = board[r][c];
      if (p) {
        if (pieceColor(p) === byColor && sliders.includes(p.toLowerCase())) return true;
        break;
      }
      r += dr; c += dc;
    }
  }
  return false;
}

function kingInCheck(board, color) {
  const king = color === "w" ? "K" : "k";
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    if (board[row][col] === king) return attacked(board, row, col, otherColor(color));
  }
  return true;
}

function rawMoves(chess, row, col) {
  const board = chess.board, piece = board[row][col], color = pieceColor(piece), type = piece.toLowerCase();
  const moves = [];
  const add = (r, c, extra = {}) => {
    if (!inside(r, c)) return false;
    if (board[r][c] && pieceColor(board[r][c]) === color) return false;
    moves.push({ row: r, col: c, ...extra });
    return !board[r][c];
  };
  if (type === "p") {
    const dir = color === "w" ? -1 : 1, start = color === "w" ? 6 : 1, last = color === "w" ? 0 : 7;
    if (inside(row + dir, col) && !board[row + dir][col]) {
      add(row + dir, col, { promotion: row + dir === last });
      if (row === start && !board[row + dir * 2][col]) add(row + dir * 2, col, { doublePawn: true });
    }
    for (const dc of [-1, 1]) {
      const r = row + dir, c = col + dc;
      if (!inside(r, c)) continue;
      if (board[r][c] && pieceColor(board[r][c]) !== color) add(r, c, { promotion: r === last });
      else if (chess.enPassant && chess.enPassant.row === r && chess.enPassant.col === c) add(r, c, { enPassant: true });
    }
  } else if (type === "n") {
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) add(row + dr, col + dc);
  } else if (type === "k") {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) add(row + dr, col + dc);
    if (color === "w" && row === 7 && col === 4 || color === "b" && row === 0 && col === 4) {
      const home = color === "w" ? 7 : 0, kingSide = color === "w" ? "K" : "k", queenSide = color === "w" ? "Q" : "q";
      const enemy = otherColor(color);
      if (chess.castling.includes(kingSide) && !board[home][5] && !board[home][6] &&
          board[home][7].toLowerCase() === "r" && !attacked(board, home, 4, enemy) &&
          !attacked(board, home, 5, enemy) && !attacked(board, home, 6, enemy)) add(home, 6, { castle: "king" });
      if (chess.castling.includes(queenSide) && !board[home][1] && !board[home][2] && !board[home][3] &&
          board[home][0].toLowerCase() === "r" && !attacked(board, home, 4, enemy) &&
          !attacked(board, home, 3, enemy) && !attacked(board, home, 2, enemy)) add(home, 2, { castle: "queen" });
    }
  } else {
    const directions = type === "r" ? [[1,0],[-1,0],[0,1],[0,-1]] :
      type === "b" ? [[1,1],[1,-1],[-1,1],[-1,-1]] :
        [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
    for (const [dr, dc] of directions) {
      let r = row + dr, c = col + dc;
      while (inside(r, c)) {
        if (!add(r, c)) break;
        r += dr; c += dc;
      }
    }
  }
  return moves;
}

function legalMoves(chess, row, col) {
  const piece = chess.board[row][col];
  if (!piece || pieceColor(piece) !== chess.turn) return [];
  return rawMoves(chess, row, col).filter(move => {
    const copy = chess.board.map(rank => rank.slice());
    copy[move.row][move.col] = piece;
    copy[row][col] = "";
    if (move.enPassant) copy[row + (chess.turn === "w" ? 1 : -1)][move.col] = "";
    return !kingInCheck(copy, chess.turn);
  });
}

function applyChessMove(chess, from, to, move) {
  const piece = chess.board[from.row][from.col], color = chess.turn, captured = chess.board[to.row][to.col];
  const capturedPiece = move.enPassant ? (color === "w" ? "p" : "P") : captured;
  if (capturedPiece) chess.captures.push(capturedPiece);
  if (piece.toLowerCase() === "k") chess.castling = chess.castling.replace(color === "w" ? /[KQ]/g : /[kq]/g, "");
  if (piece.toLowerCase() === "r") {
    if (from.row === 7 && from.col === 0) chess.castling = chess.castling.replace("Q", "");
    if (from.row === 7 && from.col === 7) chess.castling = chess.castling.replace("K", "");
    if (from.row === 0 && from.col === 0) chess.castling = chess.castling.replace("q", "");
    if (from.row === 0 && from.col === 7) chess.castling = chess.castling.replace("k", "");
  }
  if (captured?.toLowerCase() === "r") {
    if (to.row === 7 && to.col === 0) chess.castling = chess.castling.replace("Q", "");
    if (to.row === 7 && to.col === 7) chess.castling = chess.castling.replace("K", "");
    if (to.row === 0 && to.col === 0) chess.castling = chess.castling.replace("q", "");
    if (to.row === 0 && to.col === 7) chess.castling = chess.castling.replace("k", "");
  }
  if (move.enPassant) chess.board[from.row][to.col] = "";
  chess.board[to.row][to.col] = move.promotion ? (color === "w" ? "Q" : "q") : piece;
  chess.board[from.row][from.col] = "";
  if (move.castle === "king") {
    chess.board[from.row][5] = chess.board[from.row][7]; chess.board[from.row][7] = "";
  } else if (move.castle === "queen") {
    chess.board[from.row][3] = chess.board[from.row][0]; chess.board[from.row][0] = "";
  }
  chess.enPassant = move.doublePawn ? { row: (from.row + to.row) / 2, col: from.col } : null;
  chess.turn = otherColor(color);
  chess.selected = null;
  chess.legal = [];
  const hasMove = chess.board.some((rank, row) => rank.some((piece, col) => pieceColor(piece) === chess.turn && legalMoves(chess, row, col).length));
  if (!hasMove) chess.status = kingInCheck(chess.board, chess.turn)
    ? (chess.turn === "w" ? "Checkmate — Black wins" : "Checkmate — White wins")
    : "Draw by stalemate";
  else chess.status = kingInCheck(chess.board, chess.turn)
    ? (chess.turn === "w" ? "White to move — check" : "Black to move — check")
    : (chess.turn === "w" ? "White's turn" : "Black's turn");
}

function shuffle(values) {
  const result = values.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function newMathQuestion(game) {
  const a = Math.floor(Math.random() * 6) + 2;
  const b = game.id === "addition" ? Math.floor(Math.random() * 6) + 1 : Math.floor(Math.random() * (a - 1)) + 1;
  const answer = game.id === "addition" ? a + b : a - b;
  game.question = { a, b, answer, choices: shuffle([...new Set([answer, Math.max(0, answer - 1), answer + 1, answer + 2])]) };
}

function newLetterRound(game) {
  if (game.id === "alphabet") {
    const start = Math.floor(Math.random() * 18);
    game.target = String.fromCharCode(65 + start);
    game.letters = shuffle(Array.from({ length: 6 }, (_, i) => String.fromCharCode(65 + start + i)));
    game.nextInSequence = 0;
    game.sequence = Array.from({ length: 6 }, (_, i) => String.fromCharCode(65 + start + i));
  } else {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    game.target = alphabet[Math.floor(Math.random() * alphabet.length)];
    game.letters = shuffle([game.target, ...new Set(Array.from({ length: 5 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]))]).slice(0, 6);
  }
}

function freshGame(id) {
  const game = { id, progress: 0, message: "" };
  if (id === "letter" || id === "alphabet") newLetterRound(game);
  if (id === "addition" || id === "subtraction") newMathQuestion(game);
  if (id === "chess") game.chess = { board: makeBoard(), turn: "w", selected: null, legal: [], castling: "KQkq", enPassant: null, status: "White's turn", flipped: false, captures: [], showCaptured: false };
  if (id === "clock") game.clock = { hour: 6, minute: 0, targetHour: 12, targetMinute: 30 };
  if (id === "logic") {
    game.matches = [];
    game.selectedCard = null;
    game.matchedCards = new Set();
    game.cards = shuffle(LOGIC_PAIRS.flatMap((letter, pair) => [
      { letter, letterCase: "lower", pair }, { letter, letterCase: "upper", pair }
    ]));
  }
  if (id === "word") {
    game.words = ["slow", "rock", "rain", "plant", "earth", "stone", "wind", "cloud", "river", "water", "green", "tree", "grass", "bird", "sun"];
    game.wordIndex = 0;
    game.nextWordIndex = 2;
    game.activeWords = game.words.slice(0, 2);
  }
  if (id === "water") { game.waterIndex = 0; }
  if (id === "colors") game.targetColor = COLOR_ZONES[Math.floor(Math.random() * COLOR_ZONES.length)].color;
  if (id === "erase") game.cleared = new Set();
  return game;
}

function homeMarkup() {
  return HOME_ITEMS.map(([id, label], index) => {
    const col = index % 6, row = Math.floor(index / 6);
    return `<button type="button" class="gcr-hotspot gcr-home-tile" data-gcr-open="${id}" aria-label="${label}" title="${label}" style="left:${col * 16.6667}%;top:${row ? 56 : 17.2}%;width:16.6667%;height:${row ? 28 : 39}%"></button>`;
  }).join("");
}

function answerMarkup(game) {
  const operation = game.id === "addition" ? "plus" : "minus";
  const starRow = count => Array.from({ length: count }, () => '<img src="assets/gcompris/math/star-1.svg" alt="">').join("");
  return `<section class="gcr-math" aria-label="${game.id === "addition" ? "Addition" : "Subtraction"} problem">
    <div class="gcr-math-equation">
      <div class="gcr-math-stars">${starRow(game.question.a)}</div>
      <div class="gcr-math-second"><img class="gcr-math-sign" src="assets/gcompris/math/${operation}.svg" alt="${game.id === "addition" ? "plus" : "minus"}"><div class="gcr-math-stars">${starRow(game.question.b)}</div></div>
      <div class="gcr-math-rule"></div>
      <div class="gcr-math-answers">${game.question.choices.map(n => `<button type="button" data-gcr-answer="${n}" ${game.progress >= 10 ? "disabled" : ""}><img src="assets/gcompris/math/star-1-off.svg" alt="">${n}</button>`).join("")}</div>
      <div class="gcr-game-message" aria-live="polite">${game.message}</div>
    </div>
    <img class="gcr-math-hat" src="assets/gcompris/math/hat.svg" alt="">
  </section>`;
}

function lettersMarkup(game) {
  const intro = game.id === "alphabet"
    ? `Tap the letters in order · next: <strong>${game.sequence[game.nextInSequence]}</strong>`
    : game.progress >= 6 ? "Excellent! You found all six letters." : `Find the letter <strong>${game.target}</strong>`;
  return `<div class="gcr-letter-prompt"><span>${intro}</span><button type="button" data-gcr-speak aria-label="Hear the letter" title="Hear the letter">🔊</button></div>
    <img class="gcr-train-rail" src="assets/gcompris/click-letter/railway.svg" alt="">
    <div class="gcr-train">
      <img class="gcr-train-engine" src="assets/gcompris/click-letter/engine.svg" alt="">
      <img class="gcr-train-smoke" src="assets/gcompris/click-letter/smoke.svg" alt="">
      ${game.letters.map(letter => `<button type="button" data-gcr-letter="${letter}" ${game.id === "letter" && game.progress >= 6 ? "disabled" : ""}><img src="assets/gcompris/click-letter/carriage.svg" alt=""><span>${letter}</span></button>`).join("")}
    </div>
    <div class="gcr-game-message gcr-letter-message" aria-live="polite">${game.message}</div>`;
}

function chessMarkup(game) {
  const chess = game.chess;
  const files = chess.flipped ? "HGFEDCBA" : "ABCDEFGH";
  const ranks = chess.flipped ? "12345678" : "87654321";
  const squares = Array.from({ length: 8 }, (_, viewRow) => Array.from({ length: 8 }, (_, viewCol) => {
    const row = chess.flipped ? 7 - viewRow : viewRow;
    const col = chess.flipped ? 7 - viewCol : viewCol;
    const piece = chess.board[row][col];
    const legal = chess.legal.some(move => move.row === row && move.col === col);
    const selected = chess.selected && chess.selected.row === row && chess.selected.col === col;
    const squareName = String.fromCharCode(65 + col) + (8 - row);
    const pieceFile = piece ? `${pieceColor(piece)}${piece.toLowerCase()}` : "";
    return `<button type="button" class="gcr-chess-square ${(row + col) % 2 ? "dark" : "light"} ${selected ? "selected" : ""} ${legal ? "legal" : ""}" data-gcr-chess="${row},${col}" aria-label="${squareName}${piece ? " " + pieceFile : ""}">
      ${piece ? `<img class="gcr-chess-piece" src="assets/gcompris/chess/resource/${pieceFile}.svg" alt="">` : ""}${legal && !piece ? '<i></i>' : ""}
    </button>`;
  }).join("")).join("");
  return `<div class="gcr-chess">
    <div class="gcr-chess-status">${chess.status}</div>
    <div class="gcr-chess-frame">
      <div class="gcr-chess-board" role="grid" aria-label="Chess board">${squares}</div>
      <div class="gcr-chess-files" aria-hidden="true">${files.split("").map(file => `<span>${file}</span>`).join("")}</div>
      <div class="gcr-chess-ranks" aria-hidden="true">${ranks.split("").map(rank => `<span>${rank}</span>`).join("")}</div>
    </div>
    <button type="button" class="gcr-chess-captured" data-gcr-chess-captured aria-label="Show captured pieces" title="Captured pieces"><img src="assets/gcompris/chess/resource/captured.svg" alt=""></button>
    <button type="button" class="gcr-chess-flip" data-gcr-chess-flip aria-label="Switch board orientation" title="Switch sides"><img src="assets/gcompris/chess/resource/turn.svg" alt=""></button>
    ${chess.showCaptured ? `<div class="gcr-chess-capture-tray" aria-label="Captured pieces">${chess.captures.map(piece => `<img src="assets/gcompris/chess/resource/${pieceColor(piece)}${piece.toLowerCase()}.svg" alt="">`).join("") || "No captures yet"}</div>` : ""}
  </div>`;
}

function clockMarkup(game) {
  const clock = game.clock, hourAngle = (clock.hour % 12) * 30 + clock.minute * 0.5, minuteAngle = clock.minute * 6;
  const hourStyle = `transform:rotate(${hourAngle}deg)`, minuteStyle = `transform:rotate(${minuteAngle}deg)`;
  const target = `${clock.targetHour}:${String(clock.targetMinute).padStart(2, "0")}`;
  return `<div class="gcr-clock-prompt">${game.progress >= 5 ? "Well done! You set five times." : `Set the watch to <strong>${target}</strong>`}</div>
    <div class="gcr-clock-face" data-gcr-clock-dial role="slider" tabindex="0" aria-label="Set the clock hands to ${target}">
      <img class="gcr-clock-art" src="assets/gcompris/clock/clock_bg.svg" alt="">
      <img class="gcr-clock-zones" src="assets/gcompris/clock/clock_zones.svg" alt="">
      ${Array.from({ length: 60 }, (_, i) => `<span class="gcr-clock-minute-number" style="--m:${i + 1}">${i + 1}</span>`).join("")}
      ${Array.from({ length: 12 }, (_, i) => `<span class="gcr-clock-number" style="--n:${i + 1}">${i + 1}</span>`).join("")}
      <i class="gcr-clock-hour-hand" style="${hourStyle}"></i><i class="gcr-clock-minute-hand" style="${minuteStyle}"></i><b></b>
      <img class="gcr-clock-setter" src="assets/gcompris/clock/clock_setter.svg" alt="">
    </div>
    <div class="gcr-clock-controls"><button type="button" data-gcr-clock-check aria-label="Check the time" ${game.progress >= 5 ? "disabled" : ""}><img src="assets/gcompris/clock/ok.svg" alt=""></button><span class="gcr-game-message" aria-live="polite">${game.message}</span></div>`;
}

function gameOverlay(game) {
  if (game.id === "letter" || game.id === "alphabet") return lettersMarkup(game);
  if (game.id === "addition" || game.id === "subtraction") return answerMarkup(game);
  if (game.id === "chess") return chessMarkup(game);
  if (game.id === "clock") return clockMarkup(game);
  if (game.id === "word") {
    return `<div class="gcr-word-game">
      <div class="gcr-word-fallers">${game.activeWords.map((word, index) => `<span style="--word-x:${index ? 69 : 22}%;--fall-delay:${index ? "-4s" : "-1s"}">${word}</span>`).join("")}</div>
      <span class="gcr-word-counter">${game.wordIndex}/${game.words.length}</span>
      <form class="gcr-word-form"><input autocomplete="off" aria-label="Type a falling word" placeholder="Type a word" ${game.wordIndex >= game.words.length ? "disabled" : ""}><button ${game.wordIndex >= game.words.length ? "disabled" : ""}>OK</button></form>
      <div class="gcr-game-message" aria-live="polite">${game.wordIndex >= game.words.length ? "Great work!" : game.message}</div></div>`;
  }
  if (game.id === "water") {
    const stop = WATER_STOPS[game.waterIndex];
    return `<div class="gcr-water-map" aria-hidden="true">
        <img class="gcr-water-sky" src="assets/gcompris/water/sky.svg" alt="">
        <img class="gcr-water-sea" src="assets/gcompris/water/sea.svg" alt="">
        <img class="gcr-water-land" src="assets/gcompris/water/landscape.svg" alt="">
        <img class="gcr-water-sun" src="assets/gcompris/water/sun.svg" alt="">
        <img class="gcr-water-cloud" src="assets/gcompris/water/cloud.svg" alt="">
        <img class="gcr-water-river" src="assets/gcompris/water/river.svg" alt="">
        <img class="gcr-water-city" src="assets/gcompris/water/city.svg" alt="">
        <img class="gcr-water-house" src="assets/gcompris/water/tuxHouse.svg" alt="">
        <img class="gcr-water-tower" src="assets/gcompris/water/watertower.svg" alt="">
        <img class="gcr-water-boat" src="assets/gcompris/water/boat.svg" alt="">
      </div>
      <div class="gcr-water-hint" aria-live="polite">${stop ? `Explore the water cycle: <strong>${stop.label}</strong><br>${game.message || "Tap the highlighted part of the scene."}` : "Water cycle complete! The journey repeats."}</div>
      ${WATER_STOPS.map((item, index) => `<button type="button" class="gcr-water-stop ${index === game.waterIndex ? "active" : ""} ${index < game.waterIndex ? "done" : ""}" data-gcr-water="${item.id}" aria-label="${item.label}" title="${item.label}" style="left:${item.left}%;top:${item.top}%"></button>`).join("")}`;
  }
  if (game.id === "colors") {
    return `<div class="gcr-color-prompt">${game.progress >= 8 ? "Wonderful! You found them all." : `Find the <strong>${game.targetColor}</strong> butterfly`}</div>
      ${COLOR_ZONES.map((item, index) => `<button type="button" class="gcr-color-zone" data-gcr-color="${item.color}" style="left:${item.left}%;top:${item.top}%" aria-label="${item.color} butterfly ${index + 1}" ${game.progress >= 8 ? "disabled" : ""}><img src="assets/gcompris/colors/${item.file}_butterfly.svg" alt=""></button>`).join("")}
      <div class="gcr-game-message gcr-color-message" aria-live="polite">${game.message}</div>`;
  }
  if (game.id === "erase") {
    return `<div class="gcr-erase-counter">${game.cleared.size}/40</div><div class="gcr-erase-grid">${Array.from({ length: 40 }, (_, i) => `<button type="button" data-gcr-erase="${i}" aria-label="Erase tile ${i + 1}" ${game.cleared.has(i) ? "class=cleared" : ""}></button>`).join("")}</div>`;
  }
  if (game.id === "logic") {
    return `<div class="gcr-memory"><div class="gcr-memory-grid">${game.cards.map((card, index) => {
      const visible = game.selectedCard === index || game.matchedCards.has(index);
      return `<button type="button" data-gcr-match="${card.pair}" data-gcr-card="${index}" class="${game.selectedCard === index ? "selected" : ""} ${game.matchedCards.has(index) ? "matched" : ""}" aria-label="${visible ? `${card.letterCase} ${card.letter}` : "Hidden card"}" ${game.matchedCards.has(index) ? "disabled" : ""}><img src="assets/gcompris/memory/${visible ? `alphabet/${card.letterCase}${card.letter}.svg` : "backcard.svg"}" alt=""></button>`;
    }).join("")}</div><div class="gcr-memory-message" aria-live="polite">${game.message}</div></div>`;
  }
  if (game.id === "editor") {
    return `<div class="gcr-editor-layout"><div class="gcr-editor-paper" contenteditable="true" role="textbox" aria-label="Write your words" spellcheck="false"></div>
      <aside class="gcr-editor-tools">
        <button type="button" data-gcr-editor="title">Title</button>
        <button type="button" data-gcr-editor="subtitle">Subtitle</button>
        <button type="button" data-gcr-editor="paragraph">Paragraph</button>
        <button type="button" data-gcr-editor="load">Load</button>
        <button type="button" data-gcr-editor="save">Save</button>
      </aside></div>`;
  }
  return "";
}

function speak(text) {
  if (window.websim?.textToSpeech) {
    window.websim.textToSpeech({ text }).catch(() => {});
  } else if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }
}

export const gcomprisApp = {
  title: "GCompris",
  icon: ICON,
  render: () => '<div class="gc-authentic"></div>',
  mount(element, shell) {
    const root = element.querySelector(".window-content") || element;
    root.classList.add("gc-authentic");
    let current = "menu";
    let game = null;
    let resizeObserver;
    const officialWordList = fetch("assets/gcompris/word/default-en.json")
      .then(response => response.json())
      .then(data => data.levels?.[1]?.words || [])
      .catch(() => []);

    function loadWordRound(targetGame) {
      officialWordList.then(words => {
        if (current !== "word" || game !== targetGame || !words.length) return;
        targetGame.words = ["slow", "rock", ...shuffle(words.filter(word => word.length >= 3 && word.length <= 6 && word !== "slow" && word !== "rock")).slice(0, 13)];
        targetGame.wordIndex = 0;
        targetGame.nextWordIndex = 2;
        targetGame.activeWords = targetGame.words.slice(0, 2);
        render();
      });
    }

    function fit() {
      const stage = root.querySelector(".gcr-stage");
      const frame = root.querySelector(".gcr-frame");
      if (!stage || !frame) return;
      const screen = SCREENS[current];
      const scale = Math.min(stage.clientWidth / screen.width, stage.clientHeight / screen.height);
      frame.style.width = `${Math.floor(screen.width * scale)}px`;
      frame.style.height = `${Math.floor(screen.height * scale)}px`;
    }

    function open(id) {
      current = id;
      game = freshGame(id);
      if (id === "word") loadWordRound(game);
      render();
      if (id === "letter") speak(`Find the letter ${game.target}`);
    }

    function render() {
      const screen = SCREENS[current];
      const menu = current === "menu";
      const image = screen.src ? `<img class="gcr-screen-image" src="${screen.src}" width="${screen.width}" height="${screen.height}" alt="GCompris — ${screen.name}">` : "";
      let inside = menu ? homeMarkup() : gameOverlay(game);
      if (!menu && ["letter", "alphabet", "addition", "subtraction", "clock", "colors"].includes(current)) {
        const progress = current === "alphabet" ? game.nextInSequence
          : current === "letter" ? game.progress
            : game.progress;
        const total = current === "letter" || current === "alphabet" ? 6
          : current === "clock" ? 5 : current === "colors" ? 8 : 10;
        inside += `<div class="gcr-progress-counter">${progress}/${total}</div>`;
      }
      root.innerHTML = `<div class="gcr-stage"><div class="gcr-frame gcr-screen-${current}">
        ${image}${inside}<button type="button" class="gcr-hotspot gcr-menu-button" data-gcr-back aria-label="Back to activities" title="Back to activities"></button>
      </div></div>`;
      shell?.setTitle?.(menu ? "GCompris" : `${screen.name} — GCompris`);
      fit();
      if (current === "word" && game.wordIndex < game.words.length) root.querySelector(".gcr-word-form input")?.focus();
    }

    function nextMath(answer) {
      if (game.progress >= 10) return;
      if (Number(answer) !== game.question.answer) {
        game.message = "Try again!";
      } else {
        game.progress++;
        game.message = game.progress >= 10 ? "Well done!" : "Correct!";
        if (game.progress < 10) newMathQuestion(game);
      }
      render();
    }

    function chooseLetter(letter) {
      if (current === "letter" && game.progress >= 6) return;
      if (current === "alphabet") {
        if (letter === game.sequence[game.nextInSequence]) {
          game.nextInSequence++;
          game.message = game.nextInSequence === 6 ? "Excellent! New sequence." : "Good! Keep going.";
          if (game.nextInSequence === 6) {
            game.progress++;
            newLetterRound(game);
          }
        } else game.message = "Start with the next letter in the alphabet.";
      } else if (letter === game.target) {
        game.progress++;
        game.message = game.progress >= 6 ? "Excellent!" : "Correct!";
        if (game.progress < 6) newLetterRound(game);
      } else game.message = "Listen and try again.";
      render();
    }

    function playChess(row, col) {
      const chess = game.chess, piece = chess.board[row][col];
      if (/Checkmate|stalemate/i.test(chess.status)) return;
      if (chess.selected && chess.legal.some(move => move.row === row && move.col === col)) {
        const from = chess.selected, move = chess.legal.find(item => item.row === row && item.col === col);
        applyChessMove(chess, from, { row, col }, move);
      } else if (piece && pieceColor(piece) === chess.turn) {
        chess.selected = { row, col };
        chess.legal = legalMoves(chess, row, col);
      } else {
        chess.selected = null;
        chess.legal = [];
      }
      render();
    }

    function setClockFromEvent(event) {
      const dial = event.target.closest("[data-gcr-clock-dial]");
      if (!dial) return;
      const rect = dial.getBoundingClientRect();
      const dx = event.clientX - rect.left - rect.width / 2;
      const dy = event.clientY - rect.top - rect.height / 2;
      const radius = Math.hypot(dx, dy);
      if (radius < rect.width * .08) return;
      let angle = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
      if (radius > rect.width * .27) {
        game.clock.minute = Math.round(angle / 30) * 5 % 60;
      } else {
        let hour = Math.round(angle / 30) % 12;
        game.clock.hour = hour || 12;
      }
      game.message = "";
      render();
    }

    root.addEventListener("click", event => {
      const target = event.target.closest("button");
      if (!target) return;
      if (target.hasAttribute("data-gcr-back")) { current = "menu"; game = null; render(); return; }
      if (target.dataset.gcrOpen) { open(target.dataset.gcrOpen); return; }
      if (target.hasAttribute("data-gcr-speak")) {
        speak(current === "alphabet" ? `Tap the letters in order. Start with ${game.sequence[game.nextInSequence]}` : `Find the letter ${game.target}`);
        return;
      }
      if (target.dataset.gcrLetter) { chooseLetter(target.dataset.gcrLetter); return; }
      if (target.dataset.gcrAnswer) { nextMath(target.dataset.gcrAnswer); return; }
      if (target.dataset.gcrChessReset) { game = freshGame("chess"); render(); return; }
      if (target.dataset.gcrChessFlip !== undefined) { game.chess.flipped = !game.chess.flipped; render(); return; }
      if (target.dataset.gcrChessCaptured !== undefined) { game.chess.showCaptured = !game.chess.showCaptured; render(); return; }
      if (target.dataset.gcrChess) { const [row, col] = target.dataset.gcrChess.split(",").map(Number); playChess(row, col); return; }
      if (target.dataset.gcrClockCheck !== undefined) {
        if (game.progress >= 5) return;
        const c = game.clock;
        if (c.hour % 12 === c.targetHour % 12 && c.minute === c.targetMinute) {
          game.progress++; game.message = game.progress >= 5 ? "Great job!" : "Correct!";
          if (game.progress < 5) {
            c.targetHour = Math.floor(Math.random() * 12) + 1;
            c.targetMinute = [0, 15, 30, 45][Math.floor(Math.random() * 4)];
          }
        } else game.message = "Look at the hands and try again.";
        render(); return;
      }
      if (target.dataset.gcrWater) {
        const expected = WATER_STOPS[game.waterIndex];
        if (expected?.id === target.dataset.gcrWater) {
          game.waterIndex++;
          game.message = WATER_STOPS[game.waterIndex - 1].text;
        } else game.message = "Follow the water's journey in order.";
        render(); return;
      }
      if (target.dataset.gcrColor) {
        if (game.progress >= 8) return;
        if (target.dataset.gcrColor === game.targetColor) {
          game.progress++;
          game.message = game.progress >= 8 ? "Wonderful!" : "You found it!";
          if (game.progress < 8) game.targetColor = COLOR_ZONES[Math.floor(Math.random() * COLOR_ZONES.length)].color;
        } else game.message = "Look for the right color.";
        render(); return;
      }
      if (target.dataset.gcrErase !== undefined) {
        game.cleared.add(Number(target.dataset.gcrErase));
        if (game.cleared.size === 40) game.message = "Picture revealed!";
        const message = game.message;
        render();
        if (message) root.querySelector(".gcr-erase-grid")?.insertAdjacentHTML("afterend", `<div class="gcr-game-message gcr-erase-message">${message}</div>`);
        return;
      }
      if (target.dataset.gcrMatch !== undefined) {
        const pair = Number(target.dataset.gcrMatch), cardIndex = Number(target.dataset.gcrCard);
        if (game.selectedCard === null) {
          game.selectedCard = cardIndex;
          game.message = "";
        } else if (game.selectedCard === cardIndex) {
          game.selectedCard = null;
        } else {
          const first = game.selectedCard;
          game.selectedCard = null;
          if (game.cards[first].pair === pair) {
            game.matchedCards.add(first);
            game.matchedCards.add(cardIndex);
            game.matches.push(pair);
            game.message = game.matches.length === 6 ? "All pairs found!" : "A match!";
          } else game.message = "Those do not match. Try another pair.";
        }
        render();
        return;
      }
      if (target.dataset.gcrEditor) {
        const paper = root.querySelector(".gcr-editor-paper");
        const action = target.dataset.gcrEditor;
        if (action === "title" || action === "subtitle" || action === "paragraph") {
          paper.focus();
          document.execCommand("formatBlock", false, action === "title" ? "h2" : action === "subtitle" ? "h3" : "p");
        } else if (action === "save") {
          localStorage.setItem("gcompris-baby-wordprocessor", paper.innerHTML);
          target.textContent = "Saved";
          setTimeout(() => { if (target.isConnected) target.textContent = "Save"; }, 1000);
        } else if (action === "load") {
          paper.innerHTML = localStorage.getItem("gcompris-baby-wordprocessor") || "";
          paper.focus();
        }
      }
    });

    root.addEventListener("submit", event => {
      if (!event.target.matches(".gcr-word-form")) return;
      event.preventDefault();
      const input = event.target.querySelector("input");
      const typed = input.value.trim().toLowerCase();
      const activeIndex = game.activeWords.indexOf(typed);
      if (activeIndex >= 0) {
        game.wordIndex++;
        game.activeWords.splice(activeIndex, 1);
        if (game.nextWordIndex < game.words.length) game.activeWords.push(game.words[game.nextWordIndex++]);
        game.message = game.wordIndex === game.words.length ? "Great work!" : "Correct!";
      } else game.message = "Type one of the words on screen.";
      render();
    });
    root.addEventListener("pointerdown", event => {
      if (event.target.closest("[data-gcr-clock-dial]")) setClockFromEvent(event);
    });
    root.addEventListener("keydown", event => {
      if (event.key === "Escape" && current !== "menu") { current = "menu"; game = null; render(); }
      if (current === "clock" && event.target.matches("[data-gcr-clock-dial]")) {
        if (event.key === "ArrowUp") { game.clock.hour = game.clock.hour % 12 + 1; render(); }
        if (event.key === "ArrowRight") { game.clock.minute = (game.clock.minute + 5) % 60; render(); }
      }
    });

    resizeObserver = new ResizeObserver(fit);
    resizeObserver.observe(root);
    render();
    return () => resizeObserver.disconnect();
  }
};
