const socket = io();

// --- DOM Elements ---
const leaderboard = document.getElementById('leaderboard');
const loginDiv = document.getElementById('login');
const nicknameInput = document.getElementById('nicknameInput');
const findGameBtn = document.getElementById('findGameBtn');
const gameStatus = document.getElementById('game-status');
const gameContainer = document.getElementById('game-container');
const gameInfo = document.getElementById('game-info');
const board = document.getElementById('board');
const cells = document.querySelectorAll('.cell');

let currentRoom = '';
let mySymbol = '';

findGameBtn.addEventListener('click', () => {
    const nickname = nicknameInput.value;
    if (nickname) {
        socket.emit('findGame', nickname);
        loginDiv.style.display = 'none';
        gameStatus.innerText = 'Finding a random player...';
    }
});

board.addEventListener('click', (e) => {
    if (e.target.classList.contains('cell')) {
        const index = e.target.dataset.index;
        // Send the move to the server
        socket.emit('makeMove', { room: currentRoom, index });
    }
});

// --- Socket.IO Listeners ---
socket.on('waitingForPlayer', () => {
    gameStatus.innerText = 'Waiting for another player to join...';
});

socket.on('gameStart', ({ room, players }) => {
    currentRoom = room;
    gameStatus.style.display = 'none';
    gameContainer.style.display = 'block';

    // Determine if this client is player 'X' or 'O'
    mySymbol = (socket.id === room.split('-')[1]) ? 'X' : 'O';
    const opponent = players.find(p => p !== nicknameInput.value);
    gameInfo.innerText = `You are ${mySymbol}, playing against ${opponent}.`;
});

socket.on('gameStateUpdate', (state) => {
    // Loop through the board state and update the UI
    for (let i = 0; i < state.board.length; i++) {
        cells[i].innerText = state.board[i] || '';
    }

    // Determine whose turn it is
    const isMyTurn = state.players[state.currentPlayerIndex] === socket.id;
    if (isMyTurn) {
        gameInfo.innerText = "It's your turn!";
    } else {
        const opponentNickname = state.nicknames.find(n => n !== nicknameInput.value);
        gameInfo.innerText = `Waiting for ${opponentNickname}'s move...`;
    }
});

socket.on('gameOver', ({ winner }) => {
    gameContainer.style.pointerEvents = 'none'; // Disable clicking on the board
    if (winner === 'draw') {
        gameInfo.innerText = "It's a draw!";
    } else {
        gameInfo.innerText = `${winner} wins!`;
    }
    // We'll add a "Play Again" button later
});

socket.on('leaderboardUpdate', (scores) => {
    leaderboard.innerHTML = ''; // Clear the list

    // Sort scores from highest to lowest
    const sortedScores = Object.entries(scores).sort((a, b) => b[1] - a[1]);

    // Create and append list items
    sortedScores.forEach(([nickname, score]) => {
        const li = document.createElement('li');
        li.innerText = `${nickname}: ${score} wins`;
        leaderboard.appendChild(li);
    });
});