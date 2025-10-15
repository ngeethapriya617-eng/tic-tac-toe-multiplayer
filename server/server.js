const express = require('express');
const http = require('http');
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('../client'));

let playerQueue = [];
let gameStates = {};

// --- Helper Function to Check for Winner ---
function checkWinner(board) {
    const winningCombos = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
        [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
        [0, 4, 8], [2, 4, 6]             // Diagonals
    ];

    for (const combo of winningCombos) {
        const [a, b, c] = combo;
        if (board[a] && board[a] === board[b] && board[a] === board[c]) {
            return board[a]; // Returns 'X' or 'O'
        }
    }
    if (board.every(cell => cell)) {
        return 'draw'; // All cells are filled
    }
    return null; // No winner yet
}

io.on('connection', (socket) => {
    console.log(`A user connected: ${socket.id}`);

    socket.on('findGame', (nickname) => {
        // ... (findGame logic is the same as before)
        socket.nickname = nickname;
        playerQueue.push(socket);
        console.log(`Player ${nickname} (${socket.id}) added to the queue.`);

        if (playerQueue.length >= 2) {
            const player1 = playerQueue.shift();
            const player2 = playerQueue.shift();
            const roomName = `room-${player1.id}`;
            player1.join(roomName);
            player2.join(roomName);

            gameStates[roomName] = {
                board: Array(9).fill(null),
                players: [player1.id, player2.id],
                nicknames: [player1.nickname, player2.nickname],
                currentPlayerIndex: 0
            };

            console.log(`Match found! Starting game in room: ${roomName}`);
            io.to(roomName).emit('gameStart', {
                room: roomName,
                players: gameStates[roomName].nicknames
            });
            io.to(roomName).emit('gameStateUpdate', gameStates[roomName]);
        } else {
            socket.emit('waitingForPlayer');
            console.log("Not enough players, waiting...");
        }
    });

    socket.on('makeMove', ({ room, index }) => {
        const state = gameStates[room];
        if (!state) return;

        if (socket.id !== state.players[state.currentPlayerIndex] || state.board[index]) {
            return; // Invalid move
        }

        const symbol = state.currentPlayerIndex === 0 ? 'X' : 'O';
        state.board[index] = symbol;

        // --- Check for game over ---
        const winnerSymbol = checkWinner(state.board);
        if (winnerSymbol) {
            const winnerNickname = winnerSymbol === 'draw' ? 'Nobody' : state.nicknames[symbol === 'X' ? 0 : 1];
            io.to(room).emit('gameOver', { winner: winnerNickname });
            // Clean up the game state
            delete gameStates[room];
            return;
        }

        // --- Continue game ---
        state.currentPlayerIndex = 1 - state.currentPlayerIndex;
        io.to(room).emit('gameStateUpdate', state);
    });

    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
        playerQueue = playerQueue.filter(p => p.id !== socket.id);
        // In a real app, you would also handle disconnects during a game.
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});