const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const overlay = document.getElementById("overlay");
const btnStart = document.getElementById("btnStart");
const btnHighscores = document.getElementById("btnHighscores");
const btnBack = document.getElementById("btnBack");
const toggleMusic = document.getElementById("toggleMusic");
const toggleSfx = document.getElementById("toggleSfx");

const W = canvas.width;
const H = canvas.height;

const STATE = {
    TITLE: "TITLE",
    HIGHSCORES: "HIGHSCORES",
    PLAYING: "PLAYING",
    GAME_OVER: "GAME_OVER",
    PAUSED: "PAUSED"
};

let state = STATE.TITLE;

let audioCtx = null;

function ensureAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}

function beep(freq, duration = 0.07, type = "square", gain = 0.05) {
    if (!toggleSfx.checked) return;
    ensureAudio();
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    osc.connect(g).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + duration);
}

let musicInterval = null;

function startMusic() {
    if (!toggleMusic.checked) return;
    ensureAudio();
    stopMusic();
    const notes = [220, 220, 247, 262, 247, 220, 196, 196, 220, 247, 220];
    let i = 0;
    musicInterval = setInterval(() => {
        if (!toggleMusic.checked) return;
        beep(notes[i % notes.length], 0.12, "sine", 0.03);
        i++;
    }, 160);
}

function stopMusic() {
    if (musicInterval) clearInterval(musicInterval);
    musicInterval = null;
}

toggleMusic.addEventListener("change", () => {
    if (toggleMusic.checked) startMusic();
    else stopMusic();
});

const keys = new Set();

window.addEventListener("keydown", (e) => {
    keys.add(e.code);
    if (e.code === "KeyP") {
        if (state === STATE.PLAYING) state = STATE.PAUSED;
        else if (state === STATE.PAUSED) state = STATE.PLAYING;
    }
    ensureAudio();
});

window.addEventListener("keyup", (e) => keys.delete(e.code));

function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
}

function rectsOverlap(a, b) {
    return a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y;
}

class Bullet {
    constructor(x, y, vy, owner) {
        this.x = x;
        this.y = y;
        this.vy = vy;
        this.owner = owner;
        this.w = 4;
        this.h = 10;
        this.alive = true;
    }
    update(dt) {
        this.y += this.vy * dt;
        if (this.y < -20 || this.y > H + 20) this.alive = false;
    }
    draw() {
        ctx.fillRect(this.x, this.y, this.w, this.h);
    }
}

class Player {
    constructor() {
        this.w = 46;
        this.h = 18;
        this.x = W / 2 - this.w / 2;
        this.y = H - 60;
        this.speed = 360;
        this.cooldown = 0;
        this.hp = 3;
    }
    update(dt) {
        let dx = 0;
        if (keys.has("ArrowLeft") || keys.has("KeyA")) dx -= 1;
        if (keys.has("ArrowRight") || keys.has("KeyD")) dx += 1;
        this.x = clamp(this.x + dx * this.speed * dt, 10, W - this.w - 10);

        if (this.cooldown > 0) this.cooldown -= dt;
        if (keys.has("Space") && this.cooldown <= 0) {
            bullets.push(new Bullet(this.x + this.w / 2 - 2, this.y - 10, -520, "player"));
            this.cooldown = 0.22;
            beep(620, 0.05, "square", 0.04);
        }
    }
    draw() {
        ctx.beginPath();
        ctx.moveTo(this.x, this.y + this.h);
        ctx.lineTo(this.x + this.w / 2, this.y);
        ctx.lineTo(this.x + this.w, this.y + this.h);
        ctx.closePath();
        ctx.fill();
    }
}

class Enemy {
    constructor(x, y, level) {
        this.w = 30;
        this.h = 18;
        this.x = x;
        this.y = y;
        this.vx = 60 + level * 10;
        this.alive = true;
        this.shootTimer = 0.5 + Math.random() * 1.3;
        this.level = level;
    }
    update(dt) {
        this.x += this.vx * dt;
        if (this.x < 10 || this.x > W - this.w - 10) {
            this.vx *= -1;
            this.y += 18;
        }

        this.shootTimer -= dt;
        if (this.shootTimer <= 0) {
            this.shootTimer = 0.7 + Math.random() * 1.4;
            if (Math.random() < 0.45) {
                bullets.push(
                    new Bullet(
                        this.x + this.w / 2 - 2,
                        this.y + this.h + 2,
                        260 + this.level * 12,
                        "enemy"
                    )
                );
                beep(220, 0.06, "sawtooth", 0.03);
            }
        }
    }
    draw() {
        ctx.fillRect(this.x, this.y, this.w, this.h);
        ctx.fillRect(this.x + this.w / 2 - 2, this.y - 6, 4, 6);
    }
}

let player = null;
let enemies = [];
let bullets = [];

let score = 0;
let level = 1;
let lives = 3;

let lastTime = performance.now();

function spawnLevel(lvl) {
    enemies = [];
    bullets = [];
    player = new Player();
    player.hp = 3;

    const cols = 10;
    const rows = 3 + Math.min(2, Math.floor((lvl - 1) / 2));
    const gapX = 60;
    const startX = 70;
    const startY = 70;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            enemies.push(new Enemy(startX + c * gapX, startY + r * 45, lvl));
        }
    }
}

function nextLevel() {
    level++;
    spawnLevel(level);
    beep(880, 0.12, "sine", 0.05);
}

function showOverlay(html) {
    overlay.innerHTML = html;
    overlay.classList.remove("hidden");
}

function hideOverlay() {
    overlay.classList.add("hidden");
    overlay.innerHTML = "";
}

function renderTitle() {
    btnBack.classList.add("hidden");
    showOverlay(`
        <h2>Title</h2>
        <div class="small">
            Goal: survive and clear levels.<br/>
            Enemies move and shoot back.<br/>
            Your score is saved to the server leaderboard.
        </div>
    `);
}

async function fetchHighscores() {
    const res = await fetch("/api/highscores");
    const data = await res.json();
    if (!data.ok) throw new Error("Failed to load highscores");
    return data.highscores;
}

function escapeHtml(s) {
    return s.replace(/[&<>"']/g, c =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );
}

async function renderHighscores() {
    btnBack.classList.remove("hidden");
    const rows = await fetchHighscores().catch(() => []);
    const body = rows.map((r, i) => `
        <tr>
            <td>${i + 1}</td>
            <td>${escapeHtml(r.name)}</td>
            <td>${r.score}</td>
        </tr>
    `).join("");

    showOverlay(`
        <h2>High Scores</h2>
        <table class="table">
            <thead><tr><th>#</th><th>Name</th><th>Score</th></tr></thead>
            <tbody>${body || `<tr><td colspan="3">No data yet</td></tr>`}</tbody>
        </table>
    `);
}

function isValidNameFrontend(name) {
    const trimmed = name.trim();
    return trimmed.length >= 1 &&
        trimmed.length <= 12 &&
        /^[a-zA-Z0-9 _-]+$/.test(trimmed);
}

function isValidScoreFrontend(score) {
    return Number.isInteger(score) && score >= 0 && score <= 1_000_000_000;
}

async function submitScore(name, finalScore) {
    if (!isValidNameFrontend(name) || !isValidScoreFrontend(finalScore)) {
        throw new Error("VALIDATION");
    }

    const res = await fetch("/api/highscores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), score: finalScore })
    });

    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "SUBMIT_FAILED");
    return data.highscores;
}

function renderGameOver() {
    btnBack.classList.remove("hidden");
    showOverlay(`
        <h2>Game Over</h2>
        <div>Final score: <b>${score}</b></div>
        <div class="small">Enter name (1..12 chars, letters/digits/space/_/-):</div>
        <input type="text" id="nameInput" maxlength="12" placeholder="Your name" />
        <div class="row">
            <button id="btnSubmitScore">Submit score</button>
        </div>
        <div id="submitMsg" class="small"></div>
        <div id="hsBlock"></div>
    `);

    const nameInput = document.getElementById("nameInput");
    const btnSubmit = document.getElementById("btnSubmitScore");
    const submitMsg = document.getElementById("submitMsg");
    const hsBlock = document.getElementById("hsBlock");

    btnSubmit.onclick = async () => {
        const name = nameInput.value;
        submitMsg.textContent = "";
        hsBlock.innerHTML = "";

        try {
            const rows = await submitScore(name, score);
            submitMsg.textContent = "Saved!";
            const body = rows.map((r, i) => `
                <tr>
                    <td>${i + 1}</td>
                    <td>${escapeHtml(r.name)}</td>
                    <td>${r.score}</td>
                </tr>
            `).join("");

            hsBlock.innerHTML = `
                <h2>High Scores</h2>
                <table class="table">
                    <thead><tr><th>#</th><th>Name</th><th>Score</th></tr></thead>
                    <tbody>${body}</tbody>
                </table>
            `;
        } catch (e) {
            submitMsg.textContent = String(e.message).includes("VALIDATION")
                ? "Invalid name or score format."
                : "Failed to submit score.";
        }
    };
}

function resetGame() {
    score = 0;
    level = 1;
    lives = 3;
    spawnLevel(level);
}

function update(dt) {
    if (!player || state === STATE.PAUSED) return;

    player.update(dt);
    enemies.forEach(e => e.update(dt));
    bullets.forEach(b => b.update(dt));
    bullets = bullets.filter(b => b.alive);

    for (const b of bullets) {
        if (!b.alive) continue;

        if (b.owner === "player") {
            for (const e of enemies) {
                if (e.alive && rectsOverlap(b, e)) {
                    e.alive = false;
                    b.alive = false;
                    score += 50;
                    beep(440, 0.06, "triangle", 0.04);
                    break;
                }
            }
        } else if (rectsOverlap(b, player)) {
            b.alive = false;
            player.hp -= 1;
            beep(120, 0.12, "sawtooth", 0.06);
            if (player.hp <= 0) {
                lives--;
                if (lives <= 0) {
                    state = STATE.GAME_OVER;
                    stopMusic();
                    renderGameOver();
                } else {
                    player = new Player();
                }
            }
        }
    }

    enemies = enemies.filter(e => e.alive);

    if (enemies.some(e => e.y + e.h >= H - 80)) {
        state = STATE.GAME_OVER;
        stopMusic();
        renderGameOver();
    }

    if (enemies.length === 0 && state === STATE.PLAYING) {
        nextLevel();
    }
}

function draw() {
    ctx.clearRect(0, 0, W, H);

    ctx.globalAlpha = 0.8;
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 40; i++) {
        const x = (i * 97 + level * 31) % W;
        const y = (i * 53 + level * 19) % H;
        ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = "#e9eefc";
    ctx.fillText(`Score: ${score}`, 14, 20);
    ctx.fillText(`Level: ${level}`, 14, 40);
    ctx.fillText(`Lives: ${lives}  HP: ${player ? player.hp : 0}`, 14, 60);

    if (state === STATE.PAUSED) {
        ctx.font = "28px system-ui";
        ctx.fillText("PAUSED", W / 2 - 60, H / 2);
        ctx.font = "16px system-ui";
    }

    if (player) {
        ctx.fillStyle = "#64d2ff";
        player.draw();
    }

    ctx.fillStyle = "#ff5d5d";
    enemies.forEach(e => e.draw());

    bullets.forEach(b => {
        ctx.fillStyle = b.owner === "player" ? "#a7ff83" : "#ffd166";
        b.draw();
    });
}

function loop(now) {
    const dt = Math.min(0.033, (now - lastTime) / 1000);
    lastTime = now;

    if (state === STATE.PLAYING || state === STATE.PAUSED) {
        update(dt);
        draw();
    } else {
        draw();
    }

    requestAnimationFrame(loop);
}

btnStart.onclick = () => {
    hideOverlay();
    state = STATE.PLAYING;
    resetGame();
    startMusic();
};

btnHighscores.onclick = async () => {
    state = STATE.HIGHSCORES;
    stopMusic();
    await renderHighscores();
};

btnBack.onclick = () => {
    state = STATE.TITLE;
    renderTitle();
};

renderTitle();
requestAnimationFrame(loop);
