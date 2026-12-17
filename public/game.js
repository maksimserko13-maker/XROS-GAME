
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const menu = document.getElementById("menu");
const start = document.getElementById("start");
const controls = document.getElementById("controls");
const joystick = document.getElementById("joystick");
const shootButton = document.getElementById("shoot");

let running = false;
let player, zombies, bullets, particles;
let coins = 0;
let wave = 1;
let kills = 0;
let lastSpawn = 0;
let lastShot = 0;
let joystickX = 0;
let joystickY = 0;
let shooting = false;
let gameOver = false;

function resize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function init() {
  resize();

  const w = canvas.clientWidth;
  const h = canvas.clientHeight;

  player = {
    x: w / 2,
    y: h / 2,
    radius: 13,
    speed: 3,
    hp: 100,
    maxHp: 100
  };

  zombies = [];
  bullets = [];
  particles = [];
  coins = 0;
  kills = 0;
  wave = 1;
  lastSpawn = 0;
  gameOver = false;
  running = true;
}

start.addEventListener("click", () => {
  menu.style.display = "none";
  canvas.style.display = "block";
  controls.style.display = "flex";
  init();
});

window.addEventListener("resize", () => {
  if (running) resize();
});

function spawnZombie() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const side = Math.floor(Math.random() * 4);

  let x, y;

  if (side === 0) { x = Math.random() * w; y = -25; }
  if (side === 1) { x = w + 25; y = Math.random() * h; }
  if (side === 2) { x = Math.random() * w; y = h + 25; }
  if (side === 3) { x = -25; y = Math.random() * h; }

  zombies.push({
    x, y,
    radius: 13,
    hp: 2 + Math.floor(wave / 3),
    speed: 0.65 + Math.random() * 0.35 + wave * 0.04
  });
}

function shoot() {
  if (!running || gameOver) return;

  const now = performance.now();
  if (now - lastShot < 250) return;
  lastShot = now;

  if (zombies.length === 0) return;

  let target = zombies.reduce((a, b) => {
    const da = Math.hypot(a.x - player.x, a.y - player.y);
    const db = Math.hypot(b.x - player.x, b.y - player.y);
    return da < db ? a : b;
  });

  const angle = Math.atan2(
    target.y - player.y,
    target.x - player.x
  );

  bullets.push({
    x: player.x,
    y: player.y,
    vx: Math.cos(angle) * 8,
    vy: Math.sin(angle) * 8,
    life: 65
  });
}

shootButton.addEventListener("pointerdown", e => {
  e.preventDefault();
  shooting = true;
  shoot();
});

shootButton.addEventListener("pointerup", () => shooting = false);
shootButton.addEventListener("pointerleave", () => shooting = false);
shootButton.addEventListener("pointercancel", () => shooting = false);

let joystickPointer = null;

joystick.addEventListener("pointerdown", e => {
  e.preventDefault();
  joystickPointer = e.pointerId;
  joystick.setPointerCapture(e.pointerId);
  updateJoystick(e);
});

joystick.addEventListener("pointermove", e => {
  if (e.pointerId === joystickPointer) updateJoystick(e);
});

function updateJoystick(e) {
  const rect = joystick.getBoundingClientRect();
  const dx = e.clientX - (rect.left + rect.width / 2);
  const dy = e.clientY - (rect.top + rect.height / 2);
  const distance = Math.hypot(dx, dy) || 1;

  joystickX = dx / Math.max(distance, 1);
  joystickY = dy / Math.max(distance, 1);
}

function stopJoystick(e) {
  if (e.pointerId === joystickPointer) {
    joystickPointer = null;
    joystickX = 0;
    joystickY = 0;
  }
}

joystick.addEventListener("pointerup", stopJoystick);
joystick.addEventListener("pointercancel", stopJoystick);

function update() {
  if (!running || gameOver) return;

  const w = canvas.clientWidth;
  const h = canvas.clientHeight;

  player.x += joystickX * player.speed;
  player.y += joystickY * player.speed;

  player.x = Math.max(15, Math.min(w - 15, player.x));
  player.y = Math.max(15, Math.min(h - 15, player.y));

  if (shooting) shoot();

  const now = performance.now();
  const spawnDelay = Math.max(450, 1800 - wave * 100);

  if (now - lastSpawn > spawnDelay) {
    spawnZombie();
    lastSpawn = now;
  }

  zombies.forEach(z => {
    const angle = Math.atan2(
      player.y - z.y,
      player.x - z.x
    );

    z.x += Math.cos(angle) * z.speed;
    z.y += Math.sin(angle) * z.speed;

    if (Math.hypot(z.x - player.x, z.y - player.y) < 23) {
      player.hp -= 0.35;
    }
  });

  bullets.forEach(b => {
    b.x += b.vx;
    b.y += b.vy;
    b.life--;

    zombies.forEach(z => {
      if (z.hp > 0 &&
          Math.hypot(z.x - b.x, z.y - b.y) < z.radius + 5) {
        z.hp--;
        b.life = 0;

        if (z.hp <= 0) {
          coins += 5;
          kills++;
          particles.push({x: z.x, y: z.y, life: 20});
        }
      }
    });
  });

  bullets = bullets.filter(b => b.life > 0);
  zombies = zombies.filter(z => z.hp > 0);

  particles.forEach(p => p.life--);
  particles = particles.filter(p => p.life > 0);

  wave = 1 + Math.floor(kills / 8);

  if (player.hp <= 0) {
    player.hp = 0;
    gameOver = true;
  }
}

function draw() {
  if (!running) return;

  const w = canvas.clientWidth;
  const h = canvas.clientHeight;

  ctx.fillStyle = "#18241c";
  ctx.fillRect(0, 0, w, h);

  // Ground
  ctx.strokeStyle = "#25382a";
  ctx.lineWidth = 1;

  for (let x = 0; x < w; x += 35) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  for (let y = 0; y < h; y += 35) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Bullets
  bullets.forEach(b => {
    ctx.fillStyle = "#ffe66d";
    ctx.beginPath();
    ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
    ctx.fill();
  });
  // Realistic Zombies
  zombies.forEach(z => {
    // Тінь
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(z.x, z.y + z.radius * 0.8, z.radius * 1.1, z.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // Тіло
    const zombieGradient = ctx.createRadialGradient(
      z.x - 5, z.y - 6, 2,
      z.x, z.y, z.radius
    );
    zombieGradient.addColorStop(0, "#a5bd78");
    zombieGradient.addColorStop(1, "#344b2b");

    ctx.fillStyle = zombieGradient;
    ctx.beginPath();
    ctx.ellipse(z.x, z.y, z.radius * 0.85, z.radius, 0, 0, Math.PI * 2);
    ctx.fill();

    // Обличчя
    ctx.fillStyle = "#182015";
    ctx.beginPath();
    ctx.arc(z.x - 4, z.y - 3, 2.5, 0, Math.PI * 2);
    ctx.arc(z.x + 4, z.y - 3, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Рот
    ctx.strokeStyle = "#182015";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(z.x - 3, z.y + 5);
    ctx.lineTo(z.x + 3, z.y + 5);
    ctx.stroke();

    // Контур
    ctx.strokeStyle = "#263b20";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(z.x, z.y, z.radius * 0.85, z.radius, 0, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Player
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 13, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Куртка
  const playerGradient = ctx.createRadialGradient(
    player.x - 5, player.y - 6, 2,
    player.x, player.y, 18
  );
  playerGradient.addColorStop(0, "#75b9e8");
  playerGradient.addColorStop(1, "#174b78");

  ctx.fillStyle = playerGradient;
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 2, 13, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Голова
  ctx.fillStyle = "#d5a77e";
  ctx.beginPath();
  ctx.arc(player.x, player.y - 11, 7, 0, Math.PI * 2);
  ctx.fill();

  // Волосся
  ctx.fillStyle = "#29221e";
  ctx.beginPath();
  ctx.arc(player.x, player.y - 14, 6, Math.PI, Math.PI * 2);
  ctx.fill();

  // Контур
  ctx.strokeStyle = "#d9efff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 2, 13, 15, 0, 0, Math.PI * 2);
  ctx.stroke();
 

  // Player
  ctx.fillStyle = "#48a9ff";
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#d9efff";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Health bar
  ctx.fillStyle = "#333";
  ctx.fillRect(12, 12, 125, 12);

  ctx.fillStyle = "#35e45b";
  ctx.fillRect(12, 12, 125 * (player.hp / player.maxHp), 12);

  // HUD
  ctx.fillStyle = "white";
  ctx.font = "bold 15px Arial";
  ctx.fillText("❤️ " + Math.ceil(player.hp), 12, 47);
  ctx.fillText("🪙 " + coins, 12, 70);
  ctx.fillText("☠️ " + kills, 12, 93);
  ctx.fillText("ХВИЛЯ " + wave, w - 105, 25);

  if (gameOver) {
    ctx.fillStyle = "rgba(0,0,0,0.8)";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#ff4545";
    ctx.font = "bold 30px Arial";
    ctx.textAlign = "center";
    ctx.fillText("ГРУ ЗАВЕРШЕНО", w / 2, h / 2 - 25);

    ctx.fillStyle = "white";
    ctx.font = "17px Arial";
    ctx.fillText("Вбивств: " + kills, w / 2, h / 2 + 10);
    ctx.fillText("Натисни, щоб почати знову", w / 2, h / 2 + 45);
    ctx.textAlign = "left";
  }
}

canvas.addEventListener("pointerdown", () => {
  if (gameOver) init();
});

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

loop();

console.log("XROS GAMES 2.0 loaded");
