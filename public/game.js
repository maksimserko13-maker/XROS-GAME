
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const menu = document.getElementById("menu");
const gameOverScreen = document.getElementById("gameOver");
const controls = document.getElementById("controls");

const startButton = document.getElementById("start");
const restartButton = document.getElementById("restart");
const soundButton = document.getElementById("soundToggle");
const shootButton = document.getElementById("shoot");

const joystick = document.getElementById("joystick");
const joystickKnob = document.getElementById("joystickKnob");

let running = false;
let soundEnabled = true;
let audio = null;
let scoreSubmitted = false;
let coinsClaimed = false;

let width = 0;
let height = 0;
let lastTime = 0;
let spawnTimer = 0;
let shootTimer = 0;
let damageSoundTimer = 0;

let kills = 0;
let coins = 0;
let roundCoins = 0;
let wave = 1;
let score = 0;
let highestWave = 1;

let waveBannerTimer = 0;
let waveBannerText = "";
let bossSpawnedForWave = false;

let currentRunId = null;

const player = {
  x: 0,
  y: 0,
  radius: 15,
  speed: 190,
  hp: 100,
  maxHp: 100,
  angle: 0
};

let zombies = [];
let bullets = [];
let enemyBullets = [];
let particles = [];

const joystickState = {
  active: false,
  x: 0,
  y: 0,
  pointerId: null
};

let shooting = false;

// =====================================
// TELEGRAM + COINS + MAP PROGRESS
// =====================================

function getTelegram() {
  return window.Telegram && window.Telegram.WebApp;
}

async function loadCoins() {
  const tg = getTelegram();

  if (!tg || !tg.initData) return;

  try {
    const response = await fetch(
      "/api/claim-coins?initData=" + encodeURIComponent(tg.initData)
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.error || "Balance load failed");
    }

    coins = Number(result.coins || 0);
    highestWave = Number(result.highestWave || 1);

    updateHUD();
  } catch (error) {
    console.error("Coins loading error:", error);
  }
}

async function claimCoins() {
  if (coinsClaimed || !currentRunId) return;

  const tg = getTelegram();
  const status = document.getElementById("saveStatus");

  if (!tg || !tg.initData) {
    if (status) {
      status.textContent = "Відкрий гру через Telegram, щоб зберегти монети.";
    }
    return;
  }

  coinsClaimed = true;

  if (status) status.textContent = "Збереження рекорду та монет...";

  try {
    const response = await fetch("/api/claim-coins", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        initData: tg.initData,
        runId: currentRunId,
        score: Math.min(1000000, Math.max(0, Math.floor(score))),
        wave: Math.max(1, Math.floor(wave))
      })
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.error || "Claim failed");
    }

    coins = Number(result.coins || 0);
    highestWave = Number(result.highestWave || highestWave);

    if (status) {
      status.textContent =
        `✅ Прогрес збережено! Хвиля ${highestWave} | +${result.coinsAwarded} монет`;
    }

    updateHUD();

  } catch (error) {
    console.error("Coins claim error:", error);

    if (status) {
      status.textContent = "❌ Не вдалося зберегти монети.";
    }

    coinsClaimed = false;
  }
}

// =====================================
// AUDIO
// =====================================

function playSound(frequency = 300, duration = 0.08, type = "square", volume = 0.04) {
  if (!soundEnabled) return;

  try {
    if (!audio) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audio = new AudioContextClass();
    }

    if (audio.state === "suspended") audio.resume();

    const oscillator = audio.createOscillator();
    const gain = audio.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime);

    gain.gain.setValueAtTime(volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);

    oscillator.connect(gain);
    gain.connect(audio.destination);

    oscillator.start();
    oscillator.stop(audio.currentTime + duration);
  } catch (error) {}
}

// =====================================
// ONLINE LEADERBOARD
// =====================================

async function saveScore() {
  const status = document.getElementById("saveStatus");

  if (scoreSubmitted) return;
  scoreSubmitted = true;

  const tg = getTelegram();

  if (!tg || !tg.initData) {
    if (status) status.textContent = "Відкрий гру через Telegram, щоб зберегти рекорд.";
    return;
  }

  try {
    const response = await fetch("/api/submit-score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        initData: tg.initData,
        score: Math.min(1000000, Math.max(0, Math.floor(score)))
      })
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.error || "Save failed");
    }

  } catch (error) {
    console.error("Score saving error:", error);
    scoreSubmitted = false;
  }
}

// =====================================
// RESIZE
// =====================================

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  width = rect.width;
  height = rect.height;

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (!player.x) {
    player.x = width / 2;
    player.y = height / 2;
  }
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

// =====================================
// RESET GAME
// =====================================

function resetGame() {
  kills = 0;
  roundCoins = 0;
  wave = 1;
  score = 0;
  scoreSubmitted = false;
  coinsClaimed = false;

  currentRunId = crypto.randomUUID();

  player.x = width / 2;
  player.y = height / 2;
  player.hp = 100;
  player.angle = 0;

  zombies = [];
  bullets = [];
  enemyBullets = [];
  particles = [];

  spawnTimer = 0;
  shootTimer = 0;
  damageSoundTimer = 0;

  shooting = false;

  waveBannerTimer = 2;
  waveBannerText = "ХВИЛЯ 1";
  bossSpawnedForWave = false;

  const status = document.getElementById("saveStatus");
  if (status) status.textContent = "";

  updateHUD();
}

// =====================================
// START
// =====================================

function startGame() {
  resetGame();

  menu.style.display = "none";
  gameOverScreen.style.display = "none";
  controls.style.display = "flex";

  running = true;
  lastTime = performance.now();

  if (audio && audio.state === "suspended") audio.resume();

  requestAnimationFrame(gameLoop);
}

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);

// =====================================
// SOUND TOGGLE
// =====================================

soundButton.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundButton.textContent = soundEnabled ? "ЗВУК: УВІМКНЕНО" : "ЗВУК: ВИМКНЕНО";

  if (soundEnabled) playSound(550, 0.12, "sine");
});

// =====================================
// SPAWN POSITION
// =====================================

function getSpawnPosition() {
  const side = Math.floor(Math.random() * 4);
  let x, y;

  if (side === 0) {
    x = Math.random() * width;
    y = -35;
  } else if (side === 1) {
    x = width + 35;
    y = Math.random() * height;
  } else if (side === 2) {
    x = Math.random() * width;
    y = height + 35;
  } else {
    x = -35;
    y = Math.random() * height;
  }

  return { x, y };
}

// =====================================
// ZOMBIE SPAWN
// =====================================

function spawnZombie() {
  const position = getSpawnPosition();

  let type = "normal";

  if (wave >= 2) {
    const roll = Math.random();

    if (roll < 0.18) {
      type = "fast";
    } else if (roll < 0.36) {
      type = "armored";
    } else if (roll < 0.50) {
      type = "ranged";
    }
  }

  let hp = 2 + Math.floor((wave - 1) / 3);
  let speed = 32 + Math.random() * 20 + wave * 2.5;
  let radius = 14 + Math.random() * 4;

  if (type === "fast") {
    hp = 1 + Math.floor(wave / 5);
    speed *= 1.8;
    radius = 12;
  }

  if (type === "armored") {
    hp = 5 + Math.floor(wave / 2);
    speed *= 0.65;
    radius = 19;
  }

  if (type === "ranged") {
    hp = 3 + Math.floor(wave / 4);
    speed *= 0.75;
    radius = 16;
  }

  zombies.push({
    x: position.x,
    y: position.y,
    radius,
    speed,
    hp,
    maxHp: hp,
    attackTimer: 0,
    shotTimer: 1 + Math.random() * 1.5,
    phase: Math.random() * Math.PI * 2,
    isBoss: false,
    type
  });

  playSound(120, 0.13, "sawtooth", 0.025);
}

// =====================================
// BOSS SPAWN
// =====================================

function spawnBoss() {
  if (bossSpawnedForWave) return;

  bossSpawnedForWave = true;

  const position = getSpawnPosition();
  const bossHp = 18 + wave * 3;

  zombies.push({
    x: position.x,
    y: position.y,
    radius: 29,
    speed: 42 + wave * 1.5,
    hp: bossHp,
    maxHp: bossHp,
    attackTimer: 0,
    phase: 0,
    isBoss: true,
    type: "boss"
  });

  waveBannerText = "⚠ БОС НАБЛИЖАЄТЬСЯ!";
  waveBannerTimer = 3.5;

  playSound(90, 0.7, "sawtooth", 0.07);
}

// =====================================
// SHOOTING
// =====================================

function shoot() {
  if (!zombies.length) return;

  let target = null;
  let nearest = Infinity;

  for (const z of zombies) {
    const distance = Math.hypot(z.x - player.x, z.y - player.y);

    if (distance < nearest) {
      nearest = distance;
      target = z;
    }
  }

  if (!target) return;

  const angle = Math.atan2(target.y - player.y, target.x - player.x);

  player.angle = angle;

  bullets.push({
    x: player.x + Math.cos(angle) * 17,
    y: player.y + Math.sin(angle) * 17,
    vx: Math.cos(angle) * 520,
    vy: Math.sin(angle) * 520,
    life: 1.2
  });

  playSound(180, 0.07, "square", 0.025);
}

// =====================================
// JOYSTICK
// =====================================

function moveJoystick(event) {
  if (!joystickState.active) return;

  const rect = joystick.getBoundingClientRect();

  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;

  let dx = event.clientX - centerX;
  let dy = event.clientY - centerY;

  const maxDistance = rect.width * 0.32;
  const distance = Math.hypot(dx, dy);

  if (distance > maxDistance) {
    dx = (dx / distance) * maxDistance;
    dy = (dy / distance) * maxDistance;
  }

  joystickState.x = dx / maxDistance;
  joystickState.y = dy / maxDistance;

  joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
}

function stopJoystick(event) {
  if (
    event &&
    joystickState.pointerId !== null &&
    event.pointerId !== joystickState.pointerId
  ) return;

  joystickState.active = false;
  joystickState.pointerId = null;
  joystickState.x = 0;
  joystickState.y = 0;

  joystickKnob.style.transform = "translate(0px, 0px)";
}

joystick.addEventListener("pointerdown", event => {
  event.preventDefault();

  joystickState.active = true;
  joystickState.pointerId = event.pointerId;

  joystick.setPointerCapture(event.pointerId);
  moveJoystick(event);
});

joystick.addEventListener("pointermove", event => {
  if (joystickState.active) {
    event.preventDefault();
    moveJoystick(event);
  }
});

joystick.addEventListener("pointerup", stopJoystick);
joystick.addEventListener("pointercancel", stopJoystick);
joystick.addEventListener("lostpointercapture", stopJoystick);

// =====================================
// SHOOT BUTTON
// =====================================

shootButton.addEventListener("pointerdown", event => {
  event.preventDefault();
  shooting = true;
  shoot();
});

shootButton.addEventListener("pointerup", () => {
  shooting = false;
});

shootButton.addEventListener("pointercancel", () => {
  shooting = false;
});

shootButton.addEventListener("lostpointercapture", () => {
  shooting = false;
});

// =====================================
// NEW WAVE
// =====================================

function startNewWave(newWave) {
  wave = newWave;

  waveBannerText = `ХВИЛЯ ${wave}`;
  waveBannerTimer = 2.5;

  playSound(650, 0.25, "sine", 0.05);

  bossSpawnedForWave = false;

  if (wave % 5 === 0) {
    spawnBoss();
  }

  updateHUD();
}

// =====================================
// ENEMY PROJECTILE
// =====================================

function shootEnemyProjectile(z) {
  const dx = player.x - z.x;
  const dy = player.y - z.y;
  const angle = Math.atan2(dy, dx);

  enemyBullets.push({
    x: z.x,
    y: z.y,
    vx: Math.cos(angle) * 190,
    vy: Math.sin(angle) * 190,
    life: 2.5
  });

  playSound(260, 0.08, "triangle", 0.025);
}

// =====================================
// UPDATE
// =====================================

function update(dt) {
  if (!running) return;

  waveBannerTimer = Math.max(0, waveBannerTimer - dt);

  const moveX = joystickState.x;
  const moveY = joystickState.y;
  const length = Math.hypot(moveX, moveY);

  if (length > 0.05) {
    player.x += (moveX / Math.max(1, length)) * player.speed * dt;
    player.y += (moveY / Math.max(1, length)) * player.speed * dt;
  }

  player.x = Math.max(player.radius, Math.min(width - player.radius, player.x));
  player.y = Math.max(player.radius, Math.min(height - player.radius, player.y));

  if (shooting) {
    shootTimer -= dt;

    if (shootTimer <= 0) {
      shoot();
      shootTimer = 0.23;
    }
  }

  spawnTimer -= dt;

  if (spawnTimer <= 0) {
    spawnZombie();

    const spawnDelay = Math.max(0.38, 1.7 - wave * 0.09);
    spawnTimer = spawnDelay;
  }

  for (const z of zombies) {
    const dx = player.x - z.x;
    const dy = player.y - z.y;
    const distance = Math.hypot(dx, dy) || 1;

    z.phase += dt * (z.isBoss ? 2.5 : 5);

    if (z.type === "ranged") {
      if (distance > 145) {
        z.x += (dx / distance) * z.speed * dt;
        z.y += (dy / distance) * z.speed * dt;
      } else if (distance < 110) {
        z.x -= (dx / distance) * z.speed * dt;
        z.y -= (dy / distance) * z.speed * dt;
      }

      z.shotTimer -= dt;

      if (z.shotTimer <= 0 && distance < 420) {
        shootEnemyProjectile(z);
        z.shotTimer = 2.2;
      }
    } else if (distance > player.radius + z.radius - 3) {
      z.x += (dx / distance) * z.speed * dt;
      z.y += (dy / distance) * z.speed * dt;
    }

    if (distance <= player.radius + z.radius - 3 && z.type !== "ranged") {
      z.attackTimer -= dt;

      if (z.attackTimer <= 0) {
        const damage = z.isBoss ? 18 : 8;

        player.hp -= damage;
        z.attackTimer = z.isBoss ? 0.9 : 0.7;

        if (damageSoundTimer <= 0) {
          playSound(85, 0.2, "sawtooth", 0.05);
          damageSoundTimer = 0.7;
        }

        updateHUD();

        if (player.hp <= 0) {
          player.hp = 0;
          endGame();
          return;
        }
      }
    }
  }

  damageSoundTimer = Math.max(0, damageSoundTimer - dt);

  for (const b of enemyBullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;

    const distance = Math.hypot(player.x - b.x, player.y - b.y);

    if (distance < player.radius + 6 && b.life > 0) {
      b.life = 0;
      player.hp -= 10;

      playSound(85, 0.2, "sawtooth", 0.04);
      updateHUD();

      if (player.hp <= 0) {
        player.hp = 0;
        endGame();
        return;
      }
    }
  }

  enemyBullets = enemyBullets.filter(b =>
    b.life > 0 &&
    b.x > -30 &&
    b.x < width + 30 &&
    b.y > -30 &&
    b.y < height + 30
  );

  for (const b of bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;

    for (const z of zombies) {
      if (z.hp <= 0) continue;

      const distance = Math.hypot(z.x - b.x, z.y - b.y);

      if (distance < z.radius + 5) {
        z.hp -= 1;
        b.life = 0;

        playSound(420, 0.05, "triangle", 0.025);

        if (z.hp <= 0) {
          kills++;

          if (z.isBoss) {
            roundCoins += 50;
            score += 100;

            waveBannerText = "БОС ПЕРЕМОЖЕНИЙ!";
            waveBannerTimer = 2.5;

            playSound(750, 0.5, "sine", 0.07);
          } else if (z.type === "armored") {
            roundCoins += 10;
            score += 20;
          } else if (z.type === "fast") {
            roundCoins += 7;
            score += 15;
          } else if (z.type === "ranged") {
            roundCoins += 12;
            score += 25;
          } else {
            roundCoins += 5;
            score += 10;
          }

          createParticles(z.x, z.y);
          updateHUD();
        }

        break;
      }
    }
  }

  bullets = bullets.filter(b =>
    b.life > 0 &&
    b.x > -30 &&
    b.x < width + 30 &&
    b.y > -30 &&
    b.y < height + 30
  );

  zombies = zombies.filter(z => z.hp > 0);

  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }

  particles = particles.filter(p => p.life > 0);

  const newWave = 1 + Math.floor(kills / 10);

  if (newWave > wave) {
    startNewWave(newWave);
  }
}

// =====================================
// PARTICLES
// =====================================

function createParticles(x, y) {
  for (let i = 0; i < 7; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 100;

    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.35 + Math.random() * 0.25
    });
  }
}

// =====================================
// DRAW BACKGROUND
// =====================================

function drawBackground() {
  ctx.fillStyle = "#18251d";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(130,170,130,0.07)";
  ctx.lineWidth = 1;

  const grid = 40;

  for (let x = 0; x < width; x += grid) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  for (let y = 0; y < height; y += grid) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
}

// =====================================
// DRAW PLAYER
// =====================================

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);

  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(2, 7, 17, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#263b35";
  ctx.fillRect(-10, -5, 8, 17);
  ctx.fillRect(3, -5, 8, 17);

  const bodyGradient = ctx.createLinearGradient(-12, -12, 12, 12);
  bodyGradient.addColorStop(0, "#63b6a0");
  bodyGradient.addColorStop(1, "#24665b");

  ctx.fillStyle = bodyGradient;
  ctx.beginPath();
  ctx.roundRect(-12, -13, 24, 25, 7);
  ctx.fill();

  ctx.fillStyle = "#b17b3d";
  ctx.fillRect(-15, -8, 5, 15);

  ctx.fillStyle = "#e5b58b";
  ctx.beginPath();
  ctx.arc(0, -13, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#302a24";
  ctx.beginPath();
  ctx.arc(-1, -16, 8, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#a9b5b0";
  ctx.fillRect(5, -4, 17, 5);
  ctx.fillStyle = "#26312e";
  ctx.fillRect(13, -2, 7, 3);

  ctx.restore();
}

// =====================================
// DRAW NORMAL ZOMBIE
// =====================================

function drawZombie(z) {
  ctx.save();
  ctx.translate(z.x, z.y);

  const wobble = Math.sin(z.phase) * 2;

  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(2, 8, 17, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#63834d";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.moveTo(-7, -3);
  ctx.lineTo(-16, 5 + wobble);
  ctx.moveTo(7, -3);
  ctx.lineTo(16, 5 - wobble);
  ctx.stroke();

  const gradient = ctx.createRadialGradient(-5, -7, 2, 0, 0, 18);
  gradient.addColorStop(0, "#a4c66d");
  gradient.addColorStop(1, "#486a3c");

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#8baa59";
  ctx.beginPath();
  ctx.arc(0, -12, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#e9e7b5";
  ctx.beginPath();
  ctx.arc(-4, -13, 2, 0, Math.PI * 2);
  ctx.arc(4, -13, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2d3823";
  ctx.beginPath();
  ctx.arc(-4, -13, 1, 0, Math.PI * 2);
  ctx.arc(4, -13, 1, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#3e4c2b";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-3, -7);
  ctx.lineTo(3, -7);
  ctx.stroke();

  ctx.restore();
}

// =====================================
// DRAW SPECIAL ZOMBIE
// =====================================

function drawSpecialZombie(z) {
  ctx.save();
  ctx.translate(z.x, z.y);

  const wobble = Math.sin(z.phase) * 2;

  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(2, 8, z.radius + 3, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  if (z.type === "fast") {
    ctx.fillStyle = "#ffad28";

    ctx.beginPath();
    ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff1bd";
    ctx.beginPath();
    ctx.arc(-4, -3 + wobble, 2, 0, Math.PI * 2);
    ctx.arc(4, -3 - wobble, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#7a3d12";
    ctx.fillRect(-4, 4, 8, 2);
  }

  if (z.type === "armored") {
    ctx.fillStyle = "#65717d";

    ctx.beginPath();
    ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#c5d0dc";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = "#aab7c4";
    ctx.fillRect(-12, -8, 24, 7);
    ctx.fillRect(-12, 3, 24, 7);

    ctx.fillStyle = "#ffdf80";
    ctx.fillRect(-7, -3, 4, 4);
    ctx.fillRect(3, -3, 4, 4);
  }

  if (z.type === "ranged") {
    ctx.fillStyle = "#8b54c7";

    ctx.beginPath();
    ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#d5a5ff";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#f3d9ff";
    ctx.beginPath();
    ctx.arc(-4, -3 + wobble, 2.5, 0, Math.PI * 2);
    ctx.arc(4, -3 - wobble, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#4a2473";
    ctx.fillRect(-5, 5, 10, 3);
  }

  const barWidth = z.radius * 2;

  ctx.fillStyle = "#300";
  ctx.fillRect(-barWidth / 2, -z.radius - 9, barWidth, 4);

  ctx.fillStyle = "#65e36e";
  ctx.fillRect(
    -barWidth / 2,
    -z.radius - 9,
    barWidth * Math.max(0, z.hp / z.maxHp),
    4
  );

  ctx.restore();
}

// =====================================
// DRAW BOSS
// =====================================

function drawBoss(z) {
  ctx.save();
  ctx.translate(z.x, z.y);

  const wobble = Math.sin(z.phase) * 3;

  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(3, 12, 34, 17, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#713b35";
  ctx.lineWidth = 12;
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.moveTo(-15, -5);
  ctx.lineTo(-32, 12 + wobble);
  ctx.moveTo(15, -5);
  ctx.lineTo(32, 12 - wobble);
  ctx.stroke();

  const gradient = ctx.createRadialGradient(-10, -10, 3, 0, 0, 35);
  gradient.addColorStop(0, "#d46a4c");
  gradient.addColorStop(1, "#702b2b");

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(0, 3, 25, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#a94c3e";
  ctx.beginPath();
  ctx.arc(0, -22, 20, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fff1a1";
  ctx.beginPath();
  ctx.arc(-8, -24, 4, 0, Math.PI * 2);
  ctx.arc(8, -24, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ff2b19";
  ctx.beginPath();
  ctx.arc(-8, -24, 2, 0, Math.PI * 2);
  ctx.arc(8, -24, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#351b1b";
  ctx.fillRect(-8, -12, 16, 5);

  const barWidth = 58;
  const healthPercent = Math.max(0, z.hp / z.maxHp);

  ctx.fillStyle = "#260e0e";
  ctx.fillRect(-barWidth / 2, -48, barWidth, 6);

  ctx.fillStyle = "#ff3939";
  ctx.fillRect(-barWidth / 2, -48, barWidth * healthPercent, 6);

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1;
  ctx.strokeRect(-barWidth / 2, -48, barWidth, 6);

  ctx.restore();
}

// =====================================
// DRAW WAVE ANNOUNCEMENT
// =====================================

function drawWaveAnnouncement() {
  if (waveBannerTimer <= 0) return;

  const alpha = Math.min(1, waveBannerTimer);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const isBossWarning = waveBannerText.includes("БОС");

  ctx.font = "bold 25px Arial";
  ctx.fillStyle = isBossWarning ? "#ff5555" : "#ffca45";
  ctx.shadowColor = isBossWarning ? "#ff0000" : "#000000";
  ctx.shadowBlur = 15;

  ctx.fillText(waveBannerText, width / 2, height * 0.28);

  ctx.restore();
}

// =====================================
// DRAW GAME
// =====================================

function draw() {
  drawBackground();

  for (const b of bullets) {
    ctx.fillStyle = "#ffd66b";
    ctx.beginPath();
    ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const b of enemyBullets) {
    ctx.fillStyle = "#c77dff";
    ctx.shadowColor = "#b45cff";
    ctx.shadowBlur = 12;

    ctx.beginPath();
    ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
  }

  for (const z of zombies) {
    if (z.isBoss) {
      drawBoss(z);
    } else if (z.type && z.type !== "normal") {
      drawSpecialZombie(z);
    } else {
      drawZombie(z);
    }
  }

  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / 0.6);
    ctx.fillStyle = "#b8d78a";

    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;

  drawPlayer();
  drawWaveAnnouncement();
}

// =====================================
// HUD
// =====================================

function updateHUD() {
  let hud = document.getElementById("hud");

  if (!hud) {
    hud = document.createElement("div");
    hud.id = "hud";

    hud.style.cssText = `
      position:absolute;
      top:12px;
      left:12px;
      right:12px;
      z-index:5;
      display:flex;
      justify-content:space-between;
      color:white;
      font:bold 13px Arial;
      pointer-events:none;
      text-shadow:0 2px 5px black;
    `;

    document.getElementById("game").appendChild(hud);
  }

  hud.innerHTML = `
    <span>❤️ ${Math.max(0, player.hp)}%</span>
    <span>🪙 ${coins}</span>
    <span>☠️ ${kills}</span>
    <span>🌊 ${wave}</span>
  `;
}

// =====================================
// GAME OVER
// =====================================

function endGame() {
  if (!running) return;

  running = false;
  shooting = false;
  stopJoystick();

  controls.style.display = "none";
  gameOverScreen.style.display = "flex";

  document.getElementById("finalStats").textContent =
    `Хвиля: ${wave} | Вбивства: ${kills} | Монети за гру: ${roundCoins} | Баланс: ${coins} | Рахунок: ${score}`;

  playSound(100, 0.4, "sawtooth", 0.05);

  saveScore();
  claimCoins();
}

// =====================================
// MAIN LOOP
// =====================================

function gameLoop(timestamp) {
  if (!running) return;

  const dt = Math.min((timestamp - lastTime) / 1000, 0.04);
  lastTime = timestamp;

  update(dt);
  draw();

  if (running) {
    requestAnimationFrame(gameLoop);
  }
}

// =====================================
// LOAD SAVED COINS
// =====================================

loadCoins();
