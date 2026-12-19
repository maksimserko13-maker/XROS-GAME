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
let coinsClaimed = false;

// =====================================
// COSMETICS — OWNED AND EQUIPPED ITEMS
// =====================================

let ownedCosmetics = new Set();
let equippedCosmetics = new Set();

function isCosmeticEnabled(id) {
  return ownedCosmetics.has(id) && equippedCosmetics.has(id);
}

function loadEquippedCosmetics() {
  const ids = ["elite_skin", "weapon_skin", "fire_effect"];

  for (const id of ids) {
    try {
      const saved = localStorage.getItem("xros_cosmetic_" + id);

      // Нові предмети автоматично вмикаються,
      // якщо гравець ними володіє.
      if (saved === null) {
        equippedCosmetics.add(id);
      } else if (saved === "true") {
        equippedCosmetics.add(id);
      }
    } catch (error) {
      equippedCosmetics.add(id);
    }
  }
}

function setCosmeticEquipped(id, enabled) {
  if (!ownedCosmetics.has(id)) return false;

  if (enabled) {
    equippedCosmetics.add(id);
  } else {
    equippedCosmetics.delete(id);
  }

  try {
    localStorage.setItem("xros_cosmetic_" + id, String(enabled));
  } catch (error) {
    console.warn("Could not save cosmetic setting:", error);
  }

  return true;
}

async function loadOwnedCosmetics() {
  const tg = getTelegram();

  if (!tg || !tg.initData) return;

  try {
    const response = await fetch(
      "/api/get-player-data?initData=" +
      encodeURIComponent(tg.initData)
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.error || "Cosmetics loading failed");
    }

    const items = Array.isArray(result.ownedItems)
      ? result.ownedItems
      : [];

    ownedCosmetics = new Set(items);

    // Видаляємо з екіпірування предмети,
    // якими гравець більше не володіє.
    for (const id of [...equippedCosmetics]) {
      if (!ownedCosmetics.has(id)) {
        equippedCosmetics.delete(id);
      }
    }

    // Завантажуємо збережені налаштування.
    const ids = ["elite_skin", "weapon_skin", "fire_effect"];

    for (const id of ids) {
      if (!ownedCosmetics.has(id)) continue;

      let saved = null;

      try {
        saved = localStorage.getItem("xros_cosmetic_" + id);
      } catch (error) {}

      if (saved === null || saved === "true") {
        equippedCosmetics.add(id);
      } else {
        equippedCosmetics.delete(id);
      }
    }

    console.log("Owned cosmetics:", [...ownedCosmetics]);
    console.log("Equipped cosmetics:", [...equippedCosmetics]);

  } catch (error) {
    console.error("Cosmetics loading error:", error);
  }
}

// =====================================
// BACKGROUND MUSIC — WAV TRACKS
// =====================================

let musicMode = "menu";
let musicTransitionTimer = null;

const musicPlayers = {
  menu: new Audio("/menu.wav"),
  game: new Audio("/game.wav"),
  boss: new Audio("/boss.wav"),
  defeat: new Audio("/defeat.wav")
};

musicPlayers.menu.loop = true;
musicPlayers.game.loop = true;
musicPlayers.boss.loop = true;
musicPlayers.defeat.loop = false;

musicPlayers.menu.preload = "auto";
musicPlayers.game.preload = "auto";
musicPlayers.boss.preload = "auto";
musicPlayers.defeat.preload = "auto";

musicPlayers.menu.volume = 0;
musicPlayers.game.volume = 0;
musicPlayers.boss.volume = 0;
musicPlayers.defeat.volume = 0;

const musicVolumes = {
  menu: 0.32,
  game: 0.38,
  boss: 0.43,
  defeat: 0.42
};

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

// =====================================
// CHARACTER STATS
// =====================================

function getCharacterStats() {
  const id = window.xrosSelectedCharacter || "sokol";

  const stats = {
    sokol: {
      maxHp: 100,
      speed: 190,
      fireInterval: 0.23,
      damage: 1
    },
    tin: {
      maxHp: 100,
      speed: 230,
      fireInterval: 0.17,
      damage: 1
    },
    titan: {
      maxHp: 150,
      speed: 175,
      fireInterval: 0.23,
      damage: 1
    },
    phantom: {
      maxHp: 100,
      speed: 190,
      fireInterval: 0.23,
      damage: 2
    }
  };

  return stats[id] || stats.sokol;
}

function getSelectedCharacter() {
  const id = window.xrosSelectedCharacter;

  if (id === "tin" || id === "titan" || id === "phantom") {
    return id;
  }

  return "sokol";
}

function createRewardCounts() {
  return {
    normal: 0,
    fast: 0,
    armored: 0,
    ranged: 0,
    normalBoss: 0,
    mutant: 0,
    armoredBoss: 0,
    toxic: 0,
    finalBoss: 0
  };
}

let rewardCounts = createRewardCounts();

const player = {
  x: 0,
  y: 0,
  radius: 15,
  speed: 190,
  hp: 100,
  maxHp: 100,
  fireInterval: 0.23,
  damage: 1,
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
// TELEGRAM + COINS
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
        wave: Math.max(1, Math.floor(wave)),
        rewards: { ...rewardCounts }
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
// AUDIO + SOUND EFFECTS
// =====================================

function createAudio() {
  try {
    if (!audio) {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      if (!AudioContextClass) return false;

      audio = new AudioContextClass();
    }

    if (audio.state === "suspended") {
      audio.resume();
    }

    return true;
  } catch (error) {
    console.error("Audio initialization error:", error);
    return false;
  }
}

function playSound(
  frequency = 300,
  duration = 0.08,
  type = "square",
  volume = 0.04
) {
  if (!soundEnabled || !createAudio()) return;

  try {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();

    oscillator.type = type;

    oscillator.frequency.setValueAtTime(
      frequency,
      audio.currentTime
    );

    gain.gain.setValueAtTime(volume, audio.currentTime);

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audio.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audio.destination);

    oscillator.start();
    oscillator.stop(audio.currentTime + duration);
  } catch (error) {}
}

function stopMusic() {
  if (musicTransitionTimer) {
    clearInterval(musicTransitionTimer);
    musicTransitionTimer = null;
  }

  for (const track of Object.values(musicPlayers)) {
    try {
      track.pause();
      track.volume = 0;
      track.currentTime = 0;
    } catch (error) {}
  }
}

function setMusicMode(mode) {
  if (!soundEnabled) return;

  const targetTrack = musicPlayers[mode];

  if (!targetTrack) return;

  if (musicMode === mode) {
    if (targetTrack.paused && mode !== "defeat") {
      targetTrack.play().catch(error => {
        console.warn("Music playback blocked:", error);
      });
    }
    return;
  }

  if (musicTransitionTimer) {
    clearInterval(musicTransitionTimer);
    musicTransitionTimer = null;
  }

  musicMode = mode;

  if (mode === "defeat") {
    targetTrack.loop = false;
    targetTrack.currentTime = 0;
  } else {
    targetTrack.loop = true;
  }

  try {
    targetTrack.play().catch(error => {
      console.warn("Music playback blocked:", error);
    });
  } catch (error) {
    console.warn("Music playback error:", error);
  }

  const startVolumes = {};

  for (const [name, track] of Object.entries(musicPlayers)) {
    startVolumes[name] = track.volume;
  }

  const duration = 900;
  const interval = 40;
  let elapsed = 0;

  musicTransitionTimer = setInterval(() => {
    elapsed += interval;

    const progress = Math.min(1, elapsed / duration);

    for (const [name, track] of Object.entries(musicPlayers)) {
      const targetVolume =
        name === mode ? musicVolumes[name] : 0;

      const startVolume = startVolumes[name];

      track.volume =
        startVolume + (targetVolume - startVolume) * progress;

      if (progress >= 1 && name !== mode) {
        track.pause();
        track.volume = 0;
      }
    }

    if (progress >= 1) {
      clearInterval(musicTransitionTimer);
      musicTransitionTimer = null;
    }
  }, interval);
}

function unlockMenuMusic() {
  if (!soundEnabled) return;

  createAudio();

  if (!running && musicMode !== "defeat") {
    setMusicMode("menu");
  }
}

document.addEventListener(
  "pointerdown",
  unlockMenuMusic,
  { once: true }
);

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
  coinsClaimed = false;

  rewardCounts = createRewardCounts();

  currentRunId = crypto.randomUUID();

  const characterStats = getCharacterStats();

  player.x = width / 2;
  player.y = height / 2;
  player.maxHp = characterStats.maxHp;
  player.hp = characterStats.maxHp;
  player.speed = characterStats.speed;
  player.fireInterval = characterStats.fireInterval;
  player.damage = characterStats.damage;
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
  if (window.xrosHasSelectedCharacter !== true) {
    window.xrosSelectedCharacter = "sokol";
    window.xrosHasSelectedCharacter = true;

    try {
      localStorage.setItem("xros_selected_character", "sokol");
    } catch (error) {
      console.warn("Could not save default character:", error);
    }
  }

  // Оновлюємо список предметів перед початком нового раунду.
  loadOwnedCosmetics();

  resetGame();

  menu.style.display = "none";
  gameOverScreen.style.display = "none";
  controls.style.display = "flex";

  running = true;
  lastTime = performance.now();

  if (soundEnabled) {
    createAudio();
    setMusicMode("game");
  }

  requestAnimationFrame(gameLoop);
}

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);

// =====================================
// SOUND TOGGLE
// =====================================

soundButton.addEventListener("click", () => {
  soundEnabled = !soundEnabled;

  soundButton.textContent = soundEnabled
    ? "ЗВУК: УВІМКНЕНО"
    : "ЗВУК: ВИМКНЕНО";

  if (!soundEnabled) {
    stopMusic();
    return;
  }

  createAudio();

  const bossIsAlive = zombies.some(z => z.isBoss);

  if (running) {
    setMusicMode(bossIsAlive ? "boss" : "game");
  } else if (musicMode === "defeat") {
    setMusicMode("defeat");
  } else {
    setMusicMode("menu");
  }

  playSound(550, 0.12, "sine");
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
// BOSS CONFIGURATION
// =====================================

const bossTypes = {
  mutant: {
    name: "МУТАНТ",
    hp: 180,
    speed: 48,
    radius: 34,
    reward: 50,
    score: 250,
    color: "#b65b42",
    secondary: "#702b2b",
    eye: "#fff1a1",
    attack: 18
  },

  armored: {
    name: "БРОНЬОВАНИЙ",
    hp: 420,
    speed: 32,
    radius: 39,
    reward: 100,
    score: 500,
    color: "#8795a5",
    secondary: "#354451",
    eye: "#ffe17b",
    attack: 24
  },

  toxic: {
    name: "ТОКСИЧНИЙ",
    hp: 650,
    speed: 44,
    radius: 36,
    reward: 200,
    score: 800,
    color: "#78b936",
    secondary: "#315c23",
    eye: "#d8ff68",
    attack: 20
  },

  final: {
    name: "ФІНАЛЬНИЙ БОС",
    hp: 1200,
    speed: 58,
    radius: 44,
    reward: 500,
    score: 1500,
    color: "#6656bd",
    secondary: "#24204d",
    eye: "#ff4545",
    attack: 28
  }
};

function getBossType(currentWave) {
  if (currentWave >= 200) return "final";
  if (currentWave >= 100) return "toxic";
  if (currentWave >= 50) return "armored";
  if (currentWave >= 25) return "mutant";

  return "normal";
}

// =====================================
// BOSS SPAWN
// =====================================

function spawnBoss() {
  if (bossSpawnedForWave) return;

  bossSpawnedForWave = true;

  const position = getSpawnPosition();
  const bossType = getBossType(wave);
  const special = bossType !== "normal";

  let bossHp;
  let bossSpeed;
  let bossRadius;
  let bossName;

  if (special) {
    const config = bossTypes[bossType];

    bossHp = config.hp + Math.max(0, wave - (
      bossType === "final" ? 200 :
      bossType === "toxic" ? 100 :
      bossType === "armored" ? 50 : 25
    )) * 8;

    bossSpeed = config.speed;
    bossRadius = config.radius;
    bossName = config.name;
  } else {
    bossHp = 18 + wave * 3;
    bossSpeed = 42 + wave * 1.5;
    bossRadius = 29;
    bossName = "ЗВИЧАЙНИЙ БОС";
  }

  zombies.push({
    x: position.x,
    y: position.y,
    radius: bossRadius,
    speed: bossSpeed,
    hp: bossHp,
    maxHp: bossHp,
    attackTimer: 0,
    shotTimer: 2,
    phase: 0,
    isBoss: true,
    type: "boss",
    bossType,
    bossName
  });

  waveBannerText = special
    ? `⚠ ${bossName}!`
    : "⚠ БОС НАБЛИЖАЄТЬСЯ!";

  waveBannerTimer = 3.5;

  setMusicMode("boss");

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
    life: 1.2,
    damage: player.damage,
    weaponSkin: isCosmeticEnabled("weapon_skin")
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
  } else {
    setMusicMode("game");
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
    vx: Math.cos(angle) * (z.isBoss ? 230 : 190),
    vy: Math.sin(angle) * (z.isBoss ? 230 : 190),
    life: 2.5,
    damage: z.isBoss ? 15 : 10,
    bossShot: !!z.isBoss
  });

  playSound(260, 0.08, "triangle", 0.025);
}

// =====================================
// REGISTER KILL REWARD
// =====================================

function registerKillReward(z) {
  if (z.isBoss) {
    if (z.bossType === "mutant") {
      rewardCounts.mutant++;
    } else if (z.bossType === "armored") {
      rewardCounts.armoredBoss++;
    } else if (z.bossType === "toxic") {
      rewardCounts.toxic++;
    } else if (z.bossType === "final") {
      rewardCounts.finalBoss++;
    } else {
      rewardCounts.normalBoss++;
    }

    if (z.bossType === "normal") {
      roundCoins += 25;
      score += 100;
      waveBannerText = "БОС ПЕРЕМОЖЕНИЙ!";
    } else {
      const config = bossTypes[z.bossType];

      roundCoins += config.reward;
      score += config.score;
      waveBannerText = `${config.name} ПЕРЕМОЖЕНИЙ!`;
    }

    waveBannerTimer = 2.5;

    playSound(750, 0.5, "sine", 0.07);

    return;
  }

  if (z.type === "armored") {
    rewardCounts.armored++;
    roundCoins += 5;
    score += 20;
  } else if (z.type === "fast") {
    rewardCounts.fast++;
    roundCoins += 3;
    score += 15;
  } else if (z.type === "ranged") {
    rewardCounts.ranged++;
    roundCoins += 6;
    score += 25;
  } else {
    rewardCounts.normal++;
    roundCoins += 2;
    score += 10;
  }
}

// =====================================
// FIRE EFFECT PARTICLES
// =====================================

function createFireTrail(x, y, moveX, moveY) {
  const angle = Math.atan2(moveY, moveX) + Math.PI;
  const spread = (Math.random() - 0.5) * 1.1;
  const fireAngle = angle + spread;
  const speed = 20 + Math.random() * 45;

  particles.push({
    type: "fire",
    x: x + (Math.random() - 0.5) * 8,
    y: y + (Math.random() - 0.5) * 8,
    vx: Math.cos(fireAngle) * speed,
    vy: Math.sin(fireAngle) * speed - 12,
    life: 0.28 + Math.random() * 0.22,
    maxLife: 0.5,
    size: 4 + Math.random() * 5,
    color: Math.random() > 0.5 ? "#ff4b16" : "#ffb52e"
  });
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
    const normalizedX = moveX / Math.max(1, length);
    const normalizedY = moveY / Math.max(1, length);

    player.x += normalizedX * player.speed * dt;
    player.y += normalizedY * player.speed * dt;

    // Вогняний слід позаду персонажа.
    if (isCosmeticEnabled("fire_effect")) {
      if (Math.random() < 0.85) {
        const trailX = player.x - normalizedX * 13;
        const trailY = player.y - normalizedY * 13;

        createFireTrail(
          trailX,
          trailY,
          normalizedX,
          normalizedY
        );
      }
    }
  }

  player.x = Math.max(player.radius, Math.min(width - player.radius, player.x));
  player.y = Math.max(player.radius, Math.min(height - player.radius, player.y));

  if (shooting) {
    shootTimer -= dt;

    if (shootTimer <= 0) {
      shoot();
      shootTimer = player.fireInterval;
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

    const bossShooter = z.isBoss &&
      (z.bossType === "toxic" || z.bossType === "final");

    if (z.type === "ranged" || bossShooter) {
      if (distance > (bossShooter ? 190 : 145)) {
        z.x += (dx / distance) * z.speed * dt;
        z.y += (dy / distance) * z.speed * dt;
      } else if (distance < 110) {
        z.x -= (dx / distance) * z.speed * dt;
        z.y -= (dy / distance) * z.speed * dt;
      }

      z.shotTimer -= dt;

      if (z.shotTimer <= 0 && distance < 480) {
        shootEnemyProjectile(z);

        z.shotTimer = bossShooter
          ? (z.bossType === "final" ? 1.15 : 1.7)
          : 2.2;
      }
    } else if (distance > player.radius + z.radius - 3) {
      z.x += (dx / distance) * z.speed * dt;
      z.y += (dy / distance) * z.speed * dt;
    }

    if (distance <= player.radius + z.radius - 3) {
      z.attackTimer -= dt;

      if (z.attackTimer <= 0) {
        let damage = z.isBoss ? 18 : 8;

        if (z.isBoss && bossTypes[z.bossType]) {
          damage = bossTypes[z.bossType].attack;
        }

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
      player.hp -= b.damage || 10;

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
        z.hp -= b.damage || 1;
        b.life = 0;

        playSound(420, 0.05, "triangle", 0.025);

        if (z.hp <= 0) {
          kills++;

          registerKillReward(z);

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

  const bossIsAlive = zombies.some(z => z.isBoss);

  if (!bossIsAlive && musicMode === "boss") {
    setMusicMode("game");
  }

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
      type: "normal",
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
// DRAW PLAYER — FOUR CHARACTERS
// =====================================

function drawPlayer() {
  const character = getSelectedCharacter();

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);

  // Тінь під персонажем
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  ctx.beginPath();
  ctx.ellipse(2, 8, 19, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // =====================================
  // СОКІЛ — БАЗОВИЙ ВІЙСЬКОВИЙ
  // =====================================

  if (character === "sokol") {
    ctx.fillStyle = "#263b35";
    ctx.fillRect(-10, -3, 8, 17);
    ctx.fillRect(3, -3, 8, 17);

    ctx.fillStyle = "#151d1a";
    ctx.fillRect(-11, 10, 9, 5);
    ctx.fillRect(3, 10, 9, 5);

    ctx.fillStyle = "#b17b3d";
    ctx.fillRect(-16, -7, 5, 15);
    ctx.fillRect(11, -7, 5, 15);

    const body = ctx.createLinearGradient(-12, -12, 12, 12);
    body.addColorStop(0, "#75b89b");
    body.addColorStop(1, "#245b49");

    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.roundRect(-12, -13, 24, 25, 7);
    ctx.fill();

    ctx.fillStyle = "#344d3e";
    ctx.fillRect(-8, -8, 16, 13);

    ctx.fillStyle = "#d1b46c";
    ctx.fillRect(-6, -6, 4, 5);
    ctx.fillRect(2, -6, 4, 5);

    ctx.fillStyle = "#e5b58b";
    ctx.beginPath();
    ctx.arc(0, -13, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#3d6449";
    ctx.beginPath();
    ctx.arc(0, -16, 9, Math.PI, Math.PI * 2);
    ctx.lineTo(9, -14);
    ctx.lineTo(-9, -14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#a9b5b0";
    ctx.fillRect(5, -4, 17, 5);
    ctx.fillStyle = "#26312e";
    ctx.fillRect(13, -2, 7, 3);
  }

  // =====================================
  // ТІНЬ — НІНДЗЯ
  // =====================================

  if (character === "tin") {
    ctx.fillStyle = "#111522";
    ctx.fillRect(-10, -3, 8, 17);
    ctx.fillRect(3, -3, 8, 17);

    ctx.fillStyle = "#070a12";
    ctx.fillRect(-11, 10, 9, 5);
    ctx.fillRect(3, 10, 9, 5);

    ctx.fillStyle = "#242b3e";
    ctx.fillRect(-16, -8, 6, 16);
    ctx.fillRect(10, -8, 6, 16);

    const body = ctx.createLinearGradient(-12, -12, 12, 12);
    body.addColorStop(0, "#424c70");
    body.addColorStop(1, "#111522");

    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.roundRect(-12, -13, 24, 25, 7);
    ctx.fill();

    ctx.fillStyle = "#080d19";
    ctx.fillRect(-11, 4, 22, 4);

    ctx.fillStyle = "#8b263d";
    ctx.fillRect(-8, -4, 16, 4);

    ctx.fillStyle = "#c69a7c";
    ctx.beginPath();
    ctx.arc(0, -13, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#171d30";
    ctx.beginPath();
    ctx.arc(0, -15, 11, Math.PI, Math.PI * 2);
    ctx.lineTo(11, -8);
    ctx.lineTo(-11, -8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#080d19";
    ctx.fillRect(-8, -13, 16, 7);

    ctx.fillStyle = "#e8f1ff";
    ctx.fillRect(-5, -11, 3, 2);
    ctx.fillRect(3, -11, 3, 2);

    ctx.strokeStyle = "#a9c5e8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-13, -10);
    ctx.lineTo(-19, 5);
    ctx.stroke();

    ctx.fillStyle = "#b6c4d8";
    ctx.fillRect(5, -4, 18, 3);
    ctx.fillStyle = "#111522";
    ctx.fillRect(13, -3, 8, 3);
  }

  // =====================================
  // ТИТАН — ВАЖКА БРОНЯ
  // =====================================

  if (character === "titan") {
    ctx.fillStyle = "#414b59";
    ctx.fillRect(-11, -2, 9, 18);
    ctx.fillRect(3, -2, 9, 18);

    ctx.fillStyle = "#222a35";
    ctx.fillRect(-13, 11, 11, 6);
    ctx.fillRect(3, 11, 11, 6);

    ctx.fillStyle = "#78899c";
    ctx.fillRect(-19, -10, 9, 19);
    ctx.fillRect(10, -10, 9, 19);

    ctx.fillStyle = "#9caec0";
    ctx.fillRect(-20, -12, 10, 9);
    ctx.fillRect(10, -12, 10, 9);

    const armor = ctx.createLinearGradient(-15, -15, 15, 15);
    armor.addColorStop(0, "#c2d0df");
    armor.addColorStop(0.5, "#64778d");
    armor.addColorStop(1, "#303e50");

    ctx.fillStyle = armor;
    ctx.beginPath();
    ctx.roundRect(-15, -14, 30, 29, 6);
    ctx.fill();

    ctx.fillStyle = "#43566b";
    ctx.fillRect(-9, -9, 18, 17);

    ctx.fillStyle = "#ffb52e";
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(6, -3);
    ctx.lineTo(4, 5);
    ctx.lineTo(0, 9);
    ctx.lineTo(-4, 5);
    ctx.lineTo(-6, -3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#8295aa";
    ctx.beginPath();
    ctx.arc(0, -15, 11, Math.PI, Math.PI * 2);
    ctx.lineTo(11, -11);
    ctx.lineTo(-11, -11);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffcf65";
    ctx.fillRect(-7, -15, 14, 4);

    ctx.fillStyle = "#b8c5d2";
    ctx.fillRect(7, -5, 19, 7);
    ctx.fillStyle = "#263342";
    ctx.fillRect(15, -3, 9, 4);
  }

  // =====================================
  // ФАНТОМ — ЕНЕРГЕТИЧНИЙ БОЄЦЬ
  // =====================================

  if (character === "phantom") {
    ctx.shadowColor = "#48f5e4";
    ctx.shadowBlur = 18;

    ctx.fillStyle = "rgba(41, 218, 210, 0.35)";
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(-16, 13);
    ctx.lineTo(0, 8);
    ctx.lineTo(16, 13);
    ctx.lineTo(10, -10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#173b4a";
    ctx.fillRect(-9, -2, 7, 16);
    ctx.fillRect(3, -2, 7, 16);

    const body = ctx.createLinearGradient(-12, -12, 12, 12);
    body.addColorStop(0, "#8afff3");
    body.addColorStop(0.5, "#27b9c5");
    body.addColorStop(1, "#15506c");

    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.roundRect(-12, -13, 24, 26, 7);
    ctx.fill();

    ctx.strokeStyle = "#aafffa";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -5);
    ctx.lineTo(0, 2);
    ctx.lineTo(7, -5);
    ctx.stroke();

    ctx.fillStyle = "#b9fff8";
    ctx.beginPath();
    ctx.arc(0, -14, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#164d66";
    ctx.beginPath();
    ctx.arc(0, -16, 11, Math.PI, Math.PI * 2);
    ctx.lineTo(11, -8);
    ctx.lineTo(-11, -8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 9;
    ctx.fillRect(-5, -13, 3, 3);
    ctx.fillRect(3, -13, 3, 3);

    ctx.shadowColor = "#48f5e4";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#b5fff8";
    ctx.fillRect(5, -4, 19, 4);

    ctx.shadowBlur = 0;
  }

  // =====================================
  // ELITE SKIN — ЗОЛОТА БРОНЯ
  // Працює з будь-яким персонажем.
  // =====================================

  if (isCosmeticEnabled("elite_skin")) {
    const pulse = 0.75 + Math.sin(performance.now() / 180) * 0.18;

    ctx.save();

    ctx.shadowColor = "#ffc83d";
    ctx.shadowBlur = 12 * pulse;

    // Золоте сяйво навколо персонажа.
    ctx.strokeStyle = `rgba(255, 202, 65, ${0.65 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 22, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Золоті плечові пластини.
    ctx.fillStyle = "#d99b24";
    ctx.strokeStyle = "#fff0a0";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.roundRect(-19, -11, 8, 7, 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(11, -11, 8, 7, 2);
    ctx.fill();
    ctx.stroke();

    // Золотий знак на корпусі.
    ctx.fillStyle = "#ffda68";
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(4, 0);
    ctx.lineTo(0, 5);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // =====================================
  // WEAPON SKIN — ЗОЛОТА ЗБРОЯ
  // Працює з будь-яким персонажем.
  // =====================================

  if (isCosmeticEnabled("weapon_skin")) {
    ctx.save();

    ctx.shadowColor = "#ffd45b";
    ctx.shadowBlur = 12;

    // Золотий корпус зброї.
    const gold = ctx.createLinearGradient(5, -8, 27, 3);
    gold.addColorStop(0, "#fff0a0");
    gold.addColorStop(0.45, "#e5ad31");
    gold.addColorStop(1, "#8e5711");

    ctx.fillStyle = gold;
    ctx.fillRect(7, -6, 19, 6);

    // Ствол.
    ctx.fillStyle = "#fff0a0";
    ctx.fillRect(19, -5, 10, 3);

    // Руків'я.
    ctx.fillStyle = "#76501d";
    ctx.fillRect(10, -1, 5, 7);

    // Світіння на кінці ствола.
    ctx.fillStyle = "#fff6c4";
    ctx.beginPath();
    ctx.arc(29, -3.5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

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

  const config = bossTypes[z.bossType];
  const wobble = Math.sin(z.phase) * 3;

  const mainColor = config ? config.color : "#d46a4c";
  const darkColor = config ? config.secondary : "#702b2b";
  const eyeColor = config ? config.eye : "#fff1a1";

  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(3, 12, z.radius + 5, 17, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = darkColor;
  ctx.lineWidth = z.bossType === "final" ? 15 : 12;
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.moveTo(-15, -5);
  ctx.lineTo(-z.radius - 3, 12 + wobble);
  ctx.moveTo(15, -5);
  ctx.lineTo(z.radius + 3, 12 - wobble);
  ctx.stroke();

  const gradient = ctx.createRadialGradient(
    -10, -10, 3, 0, 0, z.radius + 5
  );

  gradient.addColorStop(0, mainColor);
  gradient.addColorStop(1, darkColor);

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(
    0, 3,
    z.radius * 0.85,
    z.radius,
    0, 0, Math.PI * 2
  );
  ctx.fill();

  if (z.bossType === "armored") {
    ctx.strokeStyle = "#d4e0ed";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 3, z.radius - 5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#b9c8d6";
    ctx.fillRect(-z.radius * 0.65, -5, z.radius * 1.3, 9);
  }

  if (z.bossType === "toxic") {
    ctx.strokeStyle = "rgba(190,255,75,0.75)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, z.radius + 7 + wobble, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (z.bossType === "final") {
    ctx.strokeStyle = "rgba(120,105,255,0.85)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, z.radius + 9 + wobble, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#ff4545";
    ctx.fillRect(-z.radius * 0.6, 8, z.radius * 1.2, 5);
  }

  ctx.fillStyle = mainColor;
  ctx.beginPath();
  ctx.arc(0, -z.radius * 0.7, z.radius * 0.62, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.arc(-8, -z.radius * 0.72, 4, 0, Math.PI * 2);
  ctx.arc(8, -z.radius * 0.72, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#211b1b";
  ctx.beginPath();
  ctx.arc(-8, -z.radius * 0.72, 2, 0, Math.PI * 2);
  ctx.arc(8, -z.radius * 0.72, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#251414";
  ctx.fillRect(-9, -z.radius * 0.35, 18, 5);

  ctx.textAlign = "center";
  ctx.font = "bold 11px Arial";
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "#000000";
  ctx.shadowBlur = 5;
  ctx.fillText(z.bossName || "БОС", 0, -z.radius - 17);

  const barWidth = z.radius * 2.5;
  const healthPercent = Math.max(0, z.hp / z.maxHp);

  ctx.fillStyle = "#260e0e";
  ctx.fillRect(-barWidth / 2, -z.radius - 11, barWidth, 7);

  ctx.fillStyle = config ? config.color : "#ff3939";
  ctx.fillRect(
    -barWidth / 2,
    -z.radius - 11,
    barWidth * healthPercent,
    7
  );

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1;
  ctx.strokeRect(-barWidth / 2, -z.radius - 11, barWidth, 7);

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

  const isBossWarning = waveBannerText.includes("БОС") ||
    waveBannerText.includes("МУТАНТ") ||
    waveBannerText.includes("БРОНЬОВАНИЙ") ||
    waveBannerText.includes("ТОКСИЧНИЙ") ||
    waveBannerText.includes("ПЕРЕМОЖЕНИЙ");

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

  // Кулі гравця.
  for (const b of bullets) {
    if (b.weaponSkin) {
      const angle = Math.atan2(b.vy, b.vx);

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(angle);

      ctx.shadowColor = "#ffd45b";
      ctx.shadowBlur = 12;

      ctx.strokeStyle = "#ffb92e";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.lineTo(3, 0);
      ctx.stroke();

      ctx.fillStyle = "#fff0a0";
      ctx.beginPath();
      ctx.arc(3, 0, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    } else {
      ctx.fillStyle = "#ffd66b";
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ворожі кулі.
  for (const b of enemyBullets) {
    ctx.fillStyle = b.bossShot ? "#aaff45" : "#c77dff";
    ctx.shadowColor = b.bossShot ? "#aaff45" : "#b45cff";
    ctx.shadowBlur = 12;

    ctx.beginPath();
    ctx.arc(b.x, b.y, b.bossShot ? 8 : 6, 0, Math.PI * 2);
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

  // Частинки та вогняний слід.
  for (const p of particles) {
    const maxLife = p.maxLife || 0.6;
    const alpha = Math.max(0, p.life / maxLife);

    if (p.type === "fire") {
      ctx.save();

      ctx.globalAlpha = alpha;
      ctx.shadowColor = p.color || "#ff6a1a";
      ctx.shadowBlur = 12;

      ctx.fillStyle = p.color || "#ff6a1a";
      ctx.beginPath();
      ctx.arc(
        p.x,
        p.y,
        (p.size || 5) * alpha,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.fillStyle = "#fff1a8";
      ctx.globalAlpha = alpha * 0.75;
      ctx.beginPath();
      ctx.arc(
        p.x,
        p.y,
        (p.size || 5) * alpha * 0.42,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.restore();
    } else {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#b8d78a";

      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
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
    <span>❤️ ${Math.max(0, player.hp)}/${player.maxHp}</span>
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

  setMusicMode("defeat");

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
// LOAD SAVED DATA
// =====================================

loadEquippedCosmetics();
loadCoins();
loadOwnedCosmetics();
