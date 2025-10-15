const express = require('express');
const http = require('http');
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('../client'));

let playerQueue = [];
let gameStates = {};
let scores = {}; // <-- ADD THIS LINE to store scores

// ... (checkWinner function remains the same)
function checkWinner(board) {
    const winningCombos = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6]
    ];
    for (const combo of winningCombos) {
        const [a, b, c] = combo;
        if (board[a] && board[a] === board[b] && board[a] === board[c]) {
            return board[a];
        }
    }
    return board.every(cell => cell) ? 'draw' : null;
}

io.on('connection', (socket) => {
    console.log(`A user connected: ${socket.id}`);
    
    // Send the current leaderboard to the newly connected client
    socket.emit('leaderboardUpdate', scores);

    // ... (findGame logic is the same)
    socket.on('findGame', (nickname) => {
        socket.nickname = nickname;
        if (!scores[nickname]) scores[nickname] = 0; // Initialize score if new player
        playerQueue.push(socket);
        // ... (rest of findGame logic)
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
           io.to(roomName).emit('gameStart', { room: roomName, players: gameStates[roomName].nicknames });
           io.to(roomName).emit('gameStateUpdate', gameStates[roomName]);
        } else {
           socket.emit('waitingForPlayer');
        }
    });

    socket.on('makeMove', ({ room, index }) => {
        const state = gameStates[room];
        if (!state || socket.id !== state.players[state.currentPlayerIndex] || state.board[index]) {
            return;
        }

        const symbol = state.currentPlayerIndex === 0 ? 'X' : 'O';
        state.board[index] = symbol;

        const winnerSymbol = checkWinner(state.board);
        if (winnerSymbol) {
            let winnerNickname;
            if (winnerSymbol === 'draw') {
                winnerNickname = 'draw';
            } else {
                winnerNickname = state.nicknames[symbol === 'X' ? 0 : 1];
                scores[winnerNickname] += 1; // <-- INCREMENT SCORE
                io.emit('leaderboardUpdate', scores); // <-- BROADCAST new scores
            }
            io.to(room).emit('gameOver', { winner: winnerNickname });
            delete gameStates[room];
        } else {
            state.currentPlayerIndex = 1 - state.currentPlayerIndex;
            io.to(room).emit('gameStateUpdate', state);
        }
    });

    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
        playerQueue = playerQueue.filter(p => p.id !== socket.id);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server is running on port ${PORT}`));