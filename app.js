// ==========================================
// 1. FUNGSI UTAMA MODAL & KONSOL
// ==========================================
function openModal(modalId) {
    document.getElementById('main-console').classList.add('hidden');
    document.getElementById(modalId).classList.remove('hidden');
    
    // Jika membuka modal tetris, mulakan game automatik
    if (modalId === 'modal-tetris') {
        initTetris();
    }
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.add('hidden');
    document.getElementById('main-console').classList.remove('hidden');
    
    // Jika menutup modal tetris, hentikan game loop
    if (modalId === 'modal-tetris') {
        stopTetris();
    }
}

function playMusic() {
    alert("🎵 Memainkan lagu Selamat Hari Jadi kegemaran anda! 🎂");
}

// Effect klik butang fizikal
document.querySelectorAll('.pad-btn, .btn-round, .btn-oval').forEach(button => {
    button.addEventListener('click', () => {
        button.style.transform = 'scale(0.95)';
        setTimeout(() => button.style.transform = '', 100);
    });
});


// ==========================================
// 2. LOGIK PERMAINAN TETRIS (ENGINES)
// ==========================================
const canvas = document.getElementById('tetris-canvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('tetris-score');
const linesElement = document.getElementById('tetris-lines');
const gameOverScreen = document.getElementById('game-over-screen');
const pauseBtn = document.getElementById('pause-btn');

const ROW = 20;
const COL = 10;
const SQ = 20; // Saiz satu petak blok (20px x 20px)
const VACANT = "#111"; // Warna petak kosong

// Warna-warna blok pastel comel ala tema pink
const COLORS = [
    null,
    "#ff758f", // L-Shape
    "#b39ddb", // J-Shape
    "#90caf9", // O-Shape
    "#a5d6a7", // I-Shape
    "#fff0f3", // T-Shape
    "#ffb3c6", // S-Shape
    "#ffccd5"  // Z-Shape
];

// Bentuk-bentuk Blok Tetris (Matriks)
const PIECES = [
    [],
    [[1,0],[1,0],[1,1]], // L
    [[0,2],[0,2],[2,2]], // J
    [[3,3],[3,3]],       // O
    [[4],[4],[4],[4]],   // I
    [[5,5,5],[0,5,0]],   // T
    [[0,6,6],[6,6,0]],   // S
    [[7,7,0],[0,7,7]]    // Z
];

let board = [];
let score = 0;
let lines = 0;
let gameOver = false;
let isPaused = false;
let gameInterval;
let currentPiece;

// Bina papan grid kosong
function createBoard() {
    board = [];
    for (let r = 0; r < ROW; r++) {
        board[r] = [];
        for (let c = 0; c < COL; c++) {
            board[r][c] = 0; // 0 bermaksud kosong
        }
    }
}

// Lukis satu petak di canvas
function drawSquare(x, y, colorId) {
    ctx.fillStyle = colorId === 0 ? VACANT : COLORS[colorId];
    ctx.fillRect(x * SQ, y * SQ, SQ, SQ);
    ctx.strokeStyle = "#222";
    ctx.strokeRect(x * SQ, y * SQ, SQ, SQ);
}

// Lukis keseluruhan papan grid
function drawBoard() {
    for (let r = 0; r < ROW; r++) {
        for (let c = 0; c < COL; c++) {
            drawSquare(c, r, board[r][c]);
        }
    }
}

// Konstruktor untuk Blok (Piece)
class Piece {
    constructor(matrix) {
        this.matrix = matrix;
        this.colorId = matrix.flat().find(v => v > 0) || 1;
        this.x = Math.floor((COL - this.matrix[0].length) / 2);
        this.y = -1; 
    }

    draw() {
        for (let r = 0; r < this.matrix.length; r++) {
            for (let c = 0; c < this.matrix[r].length; c++) {
                if (this.matrix[r][c]) {
                    if (this.y + r >= 0) {
                        drawSquare(this.x + c, this.y + r, this.colorId);
                    }
                }
            }
        }
    }

    unDraw() {
        for (let r = 0; r < this.matrix.length; r++) {
            for (let c = 0; c < this.matrix[r].length; c++) {
                if (this.matrix[r][c]) {
                    if (this.y + r >= 0) {
                        drawSquare(this.x + c, this.y + r, 0);
                    }
                }
            }
        }
    }

    moveDown() {
        if (!this.collision(0, 1, this.matrix)) {
            this.unDraw();
            this.y++;
            this.draw();
        } else {
            this.lock();
            generateNextPiece();
        }
    }

    moveRight() {
        if (!this.collision(1, 0, this.matrix)) {
            this.unDraw();
            this.x++;
            this.draw();
        }
    }

    moveLeft() {
        if (!this.collision(-1, 0, this.matrix)) {
            this.unDraw();
            this.x--;
            this.draw();
        }
    }

    rotate() {
        // Pusingkan matriks 90 darjah clockwise
        let nextMatrix = [];
        for (let c = 0; c < this.matrix[0].length; c++) {
            let row = [];
            for (let r = this.matrix.length - 1; r >= 0; r--) {
                row.push(this.matrix[r][c]);
            }
            nextMatrix.push(row);
        }

        if (!this.collision(0, 0, nextMatrix)) {
            this.unDraw();
            this.matrix = nextMatrix;
            this.draw();
        }
    }

    collision(xOffset, yOffset, futureMatrix) {
        for (let r = 0; r < futureMatrix.length; r++) {
            for (let c = 0; c < futureMatrix[r].length; c++) {
                if (!futureMatrix[r][c]) continue;

                let nextX = this.x + c + xOffset;
                let nextY = this.y + r + yOffset;

                if (nextX < 0 || nextX >= COL || nextY >= ROW) return true;
                if (nextY < 0) continue; 
                if (board[nextY][nextX] > 0) return true;
            }
        }
        return false;
    }

    lock() {
        for (let r = 0; r < this.matrix.length; r++) {
            for (let c = 0; c < this.matrix[r].length; c++) {
                if (!this.matrix[r][c]) continue;

                if (this.y + r < 0) {
                    gameOver = true;
                    gameOverScreen.classList.remove('hidden');
                    clearInterval(gameInterval);
                    return;
                }
                board[this.y + r][this.x + c] = this.colorId;
            }
        }

        // Semak jika ada baris penuh untuk dipadam
        for (let r = 0; r < ROW; r++) {
            let isRowFull = true;
            for (let c = 0; c < COL; c++) {
                if (board[r][c] === 0) isRowFull = false;
            }
            if (isRowFull) {
                board.splice(r, 1);
                board.unshift(new Array(COL).fill(0));
                score += 100;
                lines += 1;
                scoreElement.innerText = score;
                linesElement.innerText = lines;
                drawBoard();
            }
        }
    }
}

// Janji blok rawak baru
function generateNextPiece() {
    const randomId = Math.floor(Math.random() * (PIECES.length - 1)) + 1;
    currentPiece = new Piece(PIECES[randomId]);
}

// Kawalan Butang Keyboard
function handleControls(e) {
    if (gameOver || isPaused) return;
    if (e.keyCode === 37) currentPiece.moveLeft();       // Panah Kiri
    else if (e.keyCode === 38) currentPiece.rotate();     // Panah Atas
    else if (e.keyCode === 39) currentPiece.moveRight();  // Panah Kanan
    else if (e.keyCode === 40) currentPiece.moveDown();   // Panah Bawah
    else if (e.keyCode === 32) {                           // Spacebar (Jatuh Terus)
        while (!currentPiece.collision(0, 1, currentPiece.matrix)) {
            currentPiece.unDraw();
            currentPiece.y++;
        }
        currentPiece.lock();
        generateNextPiece();
    }
}

// Mulakan sistem Tetris apabila modal dibuka
function initTetris() {
    createBoard();
    drawBoard();
    score = 0;
    lines = 0;
    scoreElement.innerText = score;
    linesElement.innerText = lines;
    gameOver = false;
    isPaused = false;
    pauseBtn.innerText = "PAUSE";
    gameOverScreen.classList.add('hidden');
    
    generateNextPiece();
    document.addEventListener('keydown', handleControls);
    
    // Set graviti permainan (blok jatuh setiap 500ms)
    gameInterval = setInterval(() => {
        if (!isPaused && !gameOver) {
            currentPiece.moveDown();
        }
    }, 500);
}

function stopTetris() {
    clearInterval(gameInterval);
    document.removeEventListener('keydown', handleControls);
}

function togglePauseTetris() {
    isPaused = !isPaused;
    pauseBtn.innerText = isPaused ? "RESUME" : "PAUSE";
}

function restartTetris() {
    stopTetris();
    initTetris();
}

// ==========================================
// 3. KAWALAN SKRIN SENTUH (UNTUK PHONE)
// ==========================================

// Fungsi pembantu untuk hantar arahan pergerakan Tetris
function sendTetrisCommand(action) {
    if (gameOver || isPaused || !currentPiece) return;
    
    if (action === 'left') currentPiece.moveLeft();
    else if (action === 'right') currentPiece.moveRight();
    else if (action === 'rotate') currentPiece.rotate();
    else if (action === 'down') currentPiece.moveDown();
    else if (action === 'drop') {
        // Jatuh terus (fungsi spacebar)
        while (!currentPiece.collision(0, 1, currentPiece.matrix)) {
            currentPiece.unDraw();
            currentPiece.y++;
        }
        currentPiece.lock();
        generateNextPiece();
    }
}

// Hubungkan butang fizikal konsol dengan game Tetris
document.getElementById('phone-left').addEventListener('click', () => sendTetrisCommand('left'));
document.getElementById('phone-right').addEventListener('click', () => sendTetrisCommand('right'));
document.getElementById('phone-up').addEventListener('click', () => sendTetrisCommand('rotate'));
document.getElementById('phone-down').addEventListener('click', () => sendTetrisCommand('down'));

// Kita jadikan butang A sebagai Putar (Rotate) dan butang B sebagai Jatuh Terus (Hard Drop)
document.getElementById('phone-a').addEventListener('click', () => sendTetrisCommand('rotate'));
document.getElementById('phone-b').addEventListener('click', () => sendTetrisCommand('drop'));