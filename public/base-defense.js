
(() => {
  "use strict";

  if (window.xrosBaseDefenseLoaded) return;
  window.xrosBaseDefenseLoaded = true;

  const BASE_MAX_HP = 1000;
  const PLAYER_MAX_HP = 100;
  const TURRET_COUNT = 4;

  let active = false;
  let frameId = null;
  let lastFrameTime = 0;

  let baseHp = BASE_MAX_HP;
  let playerHp = PLAYER_MAX_HP;

  let wave = 1;
  let score = 0;
  let enemiesSpawned = 0;
  let enemiesInWave = 0;

  let spawnTimer = 0;
  let waveDelay = 0;
  let waveAnnouncement = 0;
  let saveStarted = false;

  let baseDefenseRunId = null;
  let playerShootCooldown = 0;

  let enemies = [];
  let bullets = [];
  let turretBullets = [];
  let particles = [];
  let turrets = [];

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas ? canvas.getContext("2d") : null;

  const menu = document.getElementById("menu");
  const gameOverScreen = document.getElementById("gameOver");
  const controls = document.getElementById("controls");

  const startButton = document.getElementById("start");
  const restartButton = document.getElementById("restart");

  const finalStats = document.getElementById("finalStats");
  const saveStatus = document.getElementById("saveStatus");

  if (!canvas || !ctx || !startButton || !restartButton) {
    console.error("BASE DEFENSE: Не знайдено необхідні елементи.");
    return;
  }

  // КНОПКА ПОВЕРНЕННЯ В МЕНЮ
  const exitMenuButton = document.createElement("button");

  exitMenuButton.id = "baseDefenseExitButton";
  exitMenuButton.textContent = "← МЕНЮ";

  exitMenuButton.style.cssText = `
    position: fixed;
    top: calc(env(safe-area-inset-top, 0px) + 12px);
    left: calc(env(safe-area-inset-left, 0px) + 12px);
    z-index: 10000;
    display: none;
    align-items: center;
    justify-content: center;
    min-width: 105px;
    height: 42px;
    padding: 0 14px;
    border: 2px solid #ff9d24;
    border-radius: 10px;
    background: linear-gradient(145deg, #51250e, #1b1010);
    color: #ffd2a0;
    font-family: Arial, sans-serif;
    font-size: 13px;
    font-weight: 900;
    letter-spacing: 1px;
    box-shadow: 0 0 14px #ff741e66;
    cursor: pointer;
    touch-action: manipulation;
  `;

  document.body.appendChild(exitMenuButton);

  function randomId() {
    if (window.crypto && window.crypto.randomUUID) {
      return window.crypto.randomUUID();
    }

    return "bd-" + Date.now() + "-" +
      Math.random().toString(16).slice(2);
  }

  function getCenter() {
    return {
      x: width / 2,
      y: height / 2
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function createTurrets() {
    turrets = [];

    for (let i = 0; i < TURRET_COUNT; i++) {
      turrets.push({
        angle: (Math.PI * 2 / TURRET_COUNT) * i,
        cooldown: Math.random() * 0.5,
        range: 260,
        damage: 12,
        fireRate: 0.65
      });
    }
  }

  function resetBaseDefense() {
    baseHp = BASE_MAX_HP;
    playerHp = PLAYER_MAX_HP;

    wave = 1;
    score = 0;

    enemiesSpawned = 0;
    enemiesInWave = 0;

    spawnTimer = 0;
    waveDelay = 0;
    waveAnnouncement = 2.5;

    saveStarted = false;
    baseDefenseRunId = randomId();

    enemies = [];
    bullets = [];
    turretBullets = [];
    particles = [];

    createTurrets();

    const center = getCenter();

    const stats = typeof getCharacterStats === "function"
      ? getCharacterStats()
      : {};

    player.x = center.x;
    player.y = center.y + 115;

    player.maxHp = PLAYER_MAX_HP;
    player.hp = PLAYER_MAX_HP;

    player.speed = stats.speed || 190;
    player.damage = stats.damage || 20;
    player.fireInterval = stats.fireInterval || 0.3;
    player.angle = -Math.PI / 2;

    if (typeof stopJoystick === "function") {
      stopJoystick();
    }

    shooting = false;
    playerShootCooldown = 0;
  }

  function beginWave(number) {
    wave = number;

    enemiesSpawned = 0;
    enemiesInWave = Math.min(5 + wave * 2, 35);

    spawnTimer = 0.5;
    waveDelay = 0;
    waveAnnouncement = 2.5;

    if (typeof setMusicMode === "function") {
      setMusicMode(wave % 5 === 0 ? "boss" : "game");
    }
  }

  function getEnemyStats() {
    const isBoss = wave % 5 === 0 && enemiesSpawned === 0;

    if (isBoss) {
      return {
        type: "boss",
        hp: 260 + wave * 35,
        speed: 35 + wave * 1.2,
        damage: 24 + wave,
        radius: 25,
        reward: 100
      };
    }

    const types = ["normal", "fast", "armored"];
    const type = types[Math.floor(Math.random() * types.length)];

    if (type === "fast") {
      return {
        type,
        hp: 35 + wave * 5,
        speed: 75 + wave * 2,
        damage: 8 + wave,
        radius: 11,
        reward: 15
      };
    }

    if (type === "armored") {
      return {
        type,
        hp: 100 + wave * 12,
        speed: 28 + wave,
        damage: 17 + wave,
        radius: 17,
        reward: 25
      };
    }

    return {
      type: "normal",
      hp: 55 + wave * 7,
      speed: 45 + wave * 1.5,
      damage: 12 + wave,
      radius: 14,
      reward: 10
    };
  }

  function spawnEnemy() {
    const margin = 35;
    let x;
    let y;

    const side = Math.floor(Math.random() * 4);

    if (side === 0) {
      x = Math.random() * width;
      y = -margin;
    } else if (side === 1) {
      x = width + margin;
      y = Math.random() * height;
    } else if (side === 2) {
      x = Math.random() * width;
      y = height + margin;
    } else {
      x = -margin;
      y = Math.random() * height;
    }

    const stats = getEnemyStats();

    enemies.push({
      x,
      y,
      hp: stats.hp,
      maxHp: stats.hp,
      speed: stats.speed,
      damage: stats.damage,
      radius: stats.radius,
      type: stats.type,
      reward: stats.reward,
      attackCooldown: 0,
      hitFlash: 0
    });

    enemiesSpawned++;
  }

  function createParticles(x, y, amount = 8) {
    for (let i = 0; i < amount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 100;

      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.35 + Math.random() * 0.4,
        maxLife: 0.75
      });
    }
  }

  function damageEnemy(enemy, damage) {
    if (!enemy || enemy.hp <= 0) return;

    enemy.hp -= damage;
    enemy.hitFlash = 0.1;

    if (enemy.hp <= 0) {
      enemy.hp = 0;
      score += enemy.reward;

      createParticles(enemy.x, enemy.y, 12);

      if (typeof playSound === "function") {
        playSound(180, 0.05, "square", 0.025);
      }
    }
  }

  function findNearestEnemy(x, y, maxRange) {
    let target = null;
    let nearest = maxRange;

    for (const enemy of enemies) {
      if (enemy.hp <= 0) continue;

      const d = Math.hypot(enemy.x - x, enemy.y - y);

      if (d < nearest) {
        nearest = d;
        target = enemy;
      }
    }

    return target;
  }

  function firePlayerBullet() {
    const target = findNearestEnemy(
      player.x,
      player.y,
      450
    );

    if (!target) return;

    const angle = Math.atan2(
      target.y - player.y,
      target.x - player.x
    );

    player.angle = angle;

    const speed = 480;

    bullets.push({
      x: player.x + Math.cos(angle) * 17,
      y: player.y + Math.sin(angle) * 17,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage: player.damage || 20,
      life: 1.2
    });

    if (typeof playSound === "function") {
      playSound(420, 0.035, "square", 0.018);
    }
  }

  function updatePlayer(dt) {
    let moveX = 0;
    let moveY = 0;

    if (joystickState.active) {
      moveX = joystickState.x;
      moveY = joystickState.y;
    }

    const length = Math.hypot(moveX, moveY);

    if (length > 1) {
      moveX /= length;
      moveY /= length;
    }

    const speed = player.speed || 190;

    player.x += moveX * speed * dt;
    player.y += moveY * speed * dt;

    player.x = clamp(player.x, 20, width - 20);
    player.y = clamp(player.y, 20, height - 20);

    player.hp = playerHp;

    if (shooting) {
      playerShootCooldown -= dt;

      if (playerShootCooldown <= 0) {
        firePlayerBullet();
        playerShootCooldown = player.fireInterval || 0.3;
      }
    }
  }

  function updateTurrets(dt) {
    const center = getCenter();
    const orbitRadius = 65;

    turrets.forEach(turret => {
      turret.cooldown -= dt;

      const x = center.x +
        Math.cos(turret.angle) * orbitRadius;

      const y = center.y +
        Math.sin(turret.angle) * orbitRadius;

      const target = findNearestEnemy(
        x,
        y,
        turret.range
      );

      if (!target || turret.cooldown > 0) return;

      const angle = Math.atan2(
        target.y - y,
        target.x - x
      );

      turretBullets.push({
        x,
        y,
        vx: Math.cos(angle) * 420,
        vy: Math.sin(angle) * 420,
        target,
        damage: turret.damage,
        life: 0.8
      });

      turret.cooldown = turret.fireRate;
    });
  }

  function updateEnemies(dt) {
    const center = getCenter();

    for (const enemy of enemies) {
      if (enemy.hp <= 0) continue;

      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      enemy.attackCooldown -= dt;

      const target = {
        x: center.x,
        y: center.y
      };

      const angle = Math.atan2(
        target.y - enemy.y,
        target.x - enemy.x
      );

      const d = distance(enemy, target);

      if (d > 70) {
        enemy.x += Math.cos(angle) * enemy.speed * dt;
        enemy.y += Math.sin(angle) * enemy.speed * dt;
      } else if (enemy.attackCooldown <= 0) {
        baseHp -= enemy.damage;
        enemy.attackCooldown = 1;

        createParticles(center.x, center.y, 5);
      }

      const playerDistance = distance(enemy, player);

      if (
        playerDistance < enemy.radius + 16 &&
        enemy.attackCooldown <= 0
      ) {
        playerHp -= enemy.damage;
        player.hp = playerHp;
        enemy.attackCooldown = 1;

        createParticles(player.x, player.y, 5);
      }
    }

    enemies = enemies.filter(enemy => enemy.hp > 0);
  }

  function updateBullets(dt) {
    for (const bullet of bullets) {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;

      for (const enemy of enemies) {
        if (enemy.hp <= 0) continue;

        if (
          Math.hypot(
            bullet.x - enemy.x,
            bullet.y - enemy.y
          ) < enemy.radius + 6
        ) {
          damageEnemy(enemy, bullet.damage);
          bullet.life = 0;
          break;
        }
      }
    }

    bullets = bullets.filter(b =>
      b.life > 0 &&
      b.x > -50 &&
      b.x < width + 50 &&
      b.y > -50 &&
      b.y < height + 50
    );

    for (const bullet of turretBullets) {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;

      if (bullet.target && bullet.target.hp > 0) {
        if (
          Math.hypot(
            bullet.x - bullet.target.x,
            bullet.y - bullet.target.y
          ) < bullet.target.radius + 6
        ) {
          damageEnemy(bullet.target, bullet.damage);
          bullet.life = 0;
        }
      } else {
        bullet.life = 0;
      }
    }

    turretBullets = turretBullets.filter(b => b.life > 0);
  }

  function updateParticles(dt) {
    for (const particle of particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.life -= dt;
    }

    particles = particles.filter(p => p.life > 0);
  }

  function updateWave(dt) {
    if (enemiesSpawned < enemiesInWave) {
      spawnTimer -= dt;

      if (spawnTimer <= 0) {
        spawnEnemy();
        spawnTimer = Math.max(0.35, 1.1 - wave * 0.035);
      }

      return;
    }

    if (enemies.length === 0) {
      waveDelay += dt;

      if (waveDelay >= 3) {
        score += wave * 50;

        baseHp = Math.min(
          BASE_MAX_HP,
          baseHp + 50
        );

        beginWave(wave + 1);
      }
    }
  }

  function update(dt) {
    updatePlayer(dt);
    updateTurrets(dt);
    updateEnemies(dt);
    updateBullets(dt);
    updateParticles(dt);
    updateWave(dt);

    waveAnnouncement = Math.max(
      0,
      waveAnnouncement - dt
    );

    if (baseHp <= 0 || playerHp <= 0) {
      finishBaseDefense();
      return;
    }
  }

  function drawBackground() {
    ctx.fillStyle = "#101820";
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "rgba(255,255,255,0.045)";
    ctx.lineWidth = 1;

    for (let x = 0; x < width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    for (let y = 0; y < height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  function drawHealthBar(x, y, w, h, value, max, color) {
    ctx.fillStyle = "#242424";
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = color;
    ctx.fillRect(
      x,
      y,
      w * clamp(value / max, 0, 1),
      h
    );

    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.strokeRect(x, y, w, h);
  }

  function drawBase() {
    const center = getCenter();

    ctx.save();

    ctx.fillStyle = "rgba(255,140,0,0.08)";
    ctx.beginPath();
    ctx.arc(center.x, center.y, 105, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#333c45";
    ctx.strokeStyle = "#ff9d24";
    ctx.lineWidth = 5;

    ctx.beginPath();
    ctx.arc(center.x, center.y, 55, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffad32";
    ctx.font = "bold 22px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("BASE", center.x, center.y);

    drawHealthBar(
      center.x - 55,
      center.y + 70,
      110,
      9,
      baseHp,
      BASE_MAX_HP,
      "#43d17d"
    );

    ctx.restore();
  }

  function drawTurrets() {
    const center = getCenter();

    turrets.forEach(turret => {
      const orbitRadius = 65;

      const x = center.x +
        Math.cos(turret.angle) * orbitRadius;

      const y = center.y +
        Math.sin(turret.angle) * orbitRadius;

      const target = findNearestEnemy(x, y, turret.range);

      ctx.save();

      if (target) {
        ctx.strokeStyle = "rgba(255,160,40,0.25)";
        ctx.lineWidth = 1;

        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();
      }

      ctx.fillStyle = "#ff9d24";
      ctx.strokeStyle = "#fff0c2";
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#292929";
      ctx.fillRect(x - 3, y - 18, 6, 12);

      ctx.restore();
    });
  }

  function drawEnemies() {
    for (const enemy of enemies) {
      ctx.save();

      if (enemy.type === "boss") {
        ctx.fillStyle = "#9c3dca";
      } else if (enemy.type === "armored") {
        ctx.fillStyle = "#65717c";
      } else if (enemy.type === "fast") {
        ctx.fillStyle = "#e0b83d";
      } else {
        ctx.fillStyle = "#58a65c";
      }

      if (enemy.hitFlash > 0) {
        ctx.fillStyle = "#ffffff";
      }

      ctx.beginPath();
      ctx.arc(
        enemy.x,
        enemy.y,
        enemy.radius,
        0,
        Math.PI * 2
      );
      ctx.fill();

      drawHealthBar(
        enemy.x - enemy.radius,
        enemy.y - enemy.radius - 9,
        enemy.radius * 2,
        4,
        enemy.hp,
        enemy.maxHp,
        "#ed5555"
      );

      ctx.restore();
    }
  }

  function drawBullets() {
    ctx.fillStyle = "#ffdc74";

    for (const bullet of bullets) {
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#ff9d24";

    for (const bullet of turretBullets) {
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles() {
    for (const particle of particles) {
      ctx.globalAlpha = clamp(
        particle.life / particle.maxLife,
        0,
        1
      );

      ctx.fillStyle = "#ffad32";
      ctx.fillRect(particle.x, particle.y, 3, 3);
    }

    ctx.globalAlpha = 1;
  }

  function drawHUD() {
    ctx.save();

    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(10, 10, 190, 75);

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 15px Arial";
    ctx.fillText("BASE DEFENSE", 20, 28);

    ctx.font = "13px Arial";
    ctx.fillStyle = "#ffbd58";
    ctx.fillText("Хвиля: " + wave, 20, 49);

    ctx.fillStyle = "#ffffff";
    ctx.fillText("Рахунок: " + score, 20, 69);

    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(width - 155, 10, 145, 75);

    ctx.fillStyle = "#ffffff";
    ctx.font = "12px Arial";
    ctx.fillText("БАЗА", width - 145, 28);

    drawHealthBar(
      width - 145,
      36,
      125,
      8,
      baseHp,
      BASE_MAX_HP,
      "#43d17d"
    );

    ctx.fillStyle = "#ffffff";
    ctx.fillText("ГРАВЕЦЬ", width - 145, 59);

    drawHealthBar(
      width - 145,
      67,
      125,
      8,
      playerHp,
      PLAYER_MAX_HP,
      "#4ba8ff"
    );

    if (waveAnnouncement > 0) {
      ctx.globalAlpha = Math.min(1, waveAnnouncement);

      ctx.fillStyle = "#ffb13b";
      ctx.font = "bold 28px Arial";
      ctx.textAlign = "center";

      ctx.fillText(
        "ХВИЛЯ " + wave,
        width / 2,
        55
      );
    }

    ctx.restore();
  }

  function draw() {
    drawBackground();
    drawBase();
    drawTurrets();
    drawEnemies();
    drawBullets();
    drawParticles();

    if (typeof drawPlayer === "function") {
      drawPlayer();
    }

    drawHUD();
  }

  function gameLoop(timestamp) {
    if (!active) return;

    if (!lastFrameTime) {
      lastFrameTime = timestamp;
    }

    const dt = Math.min(
      (timestamp - lastFrameTime) / 1000,
      0.04
    );

    lastFrameTime = timestamp;

    update(dt);
    draw();

    if (active) {
      frameId = requestAnimationFrame(gameLoop);
    }
  }

  async function saveResult() {
    if (saveStarted) return;
    saveStarted = true;

    if (saveStatus) {
      saveStatus.textContent = "Збереження результату...";
    }

    const tg = typeof getTelegram === "function"
      ? getTelegram()
      : null;

    if (!tg || !tg.initData) {
      if (saveStatus) {
        saveStatus.textContent =
          "Для збереження відкрий гру через Telegram.";
      }
      return;
    }

    const emptyRewards = {
      normal: 0,
      fast: 0,
      armored: 0,
      ranged: 0,
      normalBoss: 0,
      mutant: 0,
      armoredBoss: 0,
      toxicBoss: 0,
      finalBoss: 0
    };

    try {
      const response = await fetch("/api/claim-coins", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          initData: tg.initData,
          runId: baseDefenseRunId,
          mode: "base_defense",
          score,
          wave,
          rewards: emptyRewards
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Не вдалося зберегти результат."
        );
      }

      if (saveStatus) {
        saveStatus.textContent =
          "Результат BASE DEFENSE збережено. " +
          "Монети в цьому режимі поки не нараховуються.";
      }
    } catch (error) {
      console.error("BASE DEFENSE save error:", error);

      if (saveStatus) {
        saveStatus.textContent =
          "Не вдалося зберегти результат. Спробуй пізніше.";
      }
    }
  }

  function finishBaseDefense() {
    if (!active) return;

    active = false;
    running = false;
    shooting = false;

    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }

    if (typeof stopJoystick === "function") {
      stopJoystick();
    }

    if (controls) {
      controls.style.display = "none";
    }

    if (gameOverScreen) {
      gameOverScreen.style.display = "flex";
    }

    if (finalStats) {
      finalStats.innerHTML =
        "<b>BASE DEFENSE</b><br>" +
        "Досягнута хвиля: " + wave + "<br>" +
        "Рахунок: " + score + "<br>" +
        "Міцність бази: " +
        Math.max(0, Math.round(baseHp)) + "<br>" +
        "Здоров'я гравця: " +
        Math.max(0, Math.round(playerHp));
    }

    if (typeof setMusicMode === "function") {
      setMusicMode("defeat");
    }

    saveResult();
  }

  // ПОВНЕ ПОВЕРНЕННЯ ДО ГОЛОВНОГО МЕНЮ
  function exitToMenu() {
    active = false;
    running = false;
    shooting = false;

    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }

    lastFrameTime = 0;

    if (typeof stopJoystick === "function") {
      stopJoystick();
    }

    if (controls) {
      controls.style.display = "none";
    }

    if (gameOverScreen) {
      gameOverScreen.style.display = "none";
    }

    if (menu) {
      menu.style.display = "flex";
    }

    // Наступне натискання ГРАТИ знову відкриє вибір режиму.
    window.xrosGameMode = null;

    // Ховаємо кнопку виходу.
    exitMenuButton.style.display = "none";

    // Очищаємо об'єкти поточного раунду.
    enemies = [];
    bullets = [];
    turretBullets = [];
    particles = [];
    turrets = [];

    if (typeof setMusicMode === "function") {
      setMusicMode("menu");
    }
  }

  exitMenuButton.addEventListener("click", exitToMenu);

  function startBaseDefense() {
    if (active) return;

    if (menu) {
      menu.style.display = "none";
    }

    if (gameOverScreen) {
      gameOverScreen.style.display = "none";
    }

    if (controls) {
      controls.style.display = "flex";
    }

    resetBaseDefense();

    active = true;
    running = true;
    lastFrameTime = 0;

    // Показуємо кнопку виходу.
    exitMenuButton.style.display = "flex";

    beginWave(1);

    if (typeof createAudio === "function") {
      createAudio();
    }

    if (typeof setMusicMode === "function") {
      setMusicMode("game");
    }

    frameId = requestAnimationFrame(gameLoop);
  }

  function interceptStart(event) {
    if (window.xrosGameMode !== "base_defense") {
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();

    startBaseDefense();
  }

  startButton.addEventListener(
    "click",
    interceptStart,
    true
  );

  restartButton.addEventListener(
    "click",
    interceptStart,
    true
  );

  console.log("XROS BASE DEFENSE loaded.");
})();
