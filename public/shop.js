
(() => {
  const tg = window.Telegram?.WebApp;

  const upgrades = {
    damage: { name: "🔫 СИЛА", description: "Більше шкоди ворогам" },
    fire_rate: { name: "⚡ ШВИДКІСТЬ СТРІЛЬБИ", description: "Швидше здійснює постріли" },
    speed: { name: "🏃 ШВИДКІСТЬ", description: "Швидше пересування" },
    health: { name: "❤️ ЗДОРОВ'Я", description: "Більше запасу здоров'я" }
  };

  let levels = { damage: 0, fire_rate: 0, speed: 0, health: 0 };
  let shopReady = false;
  let purchasing = false;

  const style = document.createElement("style");

  style.textContent = `
    #shopButton {
      position: fixed;
      top: 58px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 20;
      padding: 11px 22px;
      border: 1px solid #e8b94f;
      border-radius: 12px;
      background: linear-gradient(135deg,#81551b,#d99b2d);
      color: white;
      font-weight: bold;
      font-size: 14px;
      box-shadow: 0 4px 15px #0008;
    }

    #shopOverlay {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 1000;
      background: rgba(0,0,0,.9);
      align-items: center;
      justify-content: center;
      padding: 12px;
      font-family: Arial,sans-serif;
      overscroll-behavior: contain;
    }

    #shopPanel {
      width: 100%;
      max-width: 390px;
      height: 85vh;
      max-height: 700px;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      overscroll-behavior: contain;
      touch-action: pan-y;
      background: linear-gradient(160deg,#1d2930,#10171d);
      border: 2px solid #d59b37;
      border-radius: 18px;
      padding: 18px;
      color: white;
      box-shadow: 0 0 30px #000;
    }

    #shopPanel h2 {
      text-align: center;
      color: #ffca55;
      margin: 4px 0 12px;
      font-size: 25px;
    }

    #shopBalance {
      text-align: center;
      font-size: 18px;
      color: #ffd76b;
      margin-bottom: 16px;
      font-weight: bold;
    }

    .shopItem {
      background: #293840;
      border: 1px solid #52616a;
      border-radius: 12px;
      padding: 12px;
      margin-bottom: 11px;
    }

    .shopName {
      font-weight: bold;
      font-size: 14px;
      margin-bottom: 5px;
    }

    .shopDescription {
      color: #b7c5ca;
      font-size: 12px;
      margin-bottom: 9px;
    }

    .shopLevel {
      color: #8fe69a;
      font-size: 13px;
      margin-bottom: 9px;
    }

    .shopBuy {
      width: 100%;
      border: 0;
      border-radius: 8px;
      padding: 11px;
      background: linear-gradient(135deg,#c58b28,#f0bd4e);
      color: #1b1b1b;
      font-weight: bold;
      font-size: 14px;
    }

    .shopBuy:disabled {
      background: #59636a;
      color: #c4cbd0;
    }

    #shopMessage {
      text-align: center;
      min-height: 20px;
      color: #ffd76b;
      font-size: 13px;
      margin: 10px 0;
    }

    #shopClose {
      width: 100%;
      padding: 12px;
      border: 1px solid #777;
      border-radius: 9px;
      background: #343e45;
      color: white;
      font-weight: bold;
      margin-top: 5px;
    }

    /* КРАСИВА КНОПКА ПАУЗИ */
    #pauseButton {
      display: none;
      position: fixed;
      top: 14px;
      right: 14px;
      z-index: 30;
      width: 46px;
      height: 46px;
      padding: 0;
      border: 2px solid #e6b64e;
      border-radius: 50%;
      background: linear-gradient(145deg,#263943,#101820);
      color: #ffffff;
      font-size: 23px;
      font-weight: bold;
      line-height: 1;
      text-align: center;
      display: none;
      align-items: center;
      justify-content: center;
      box-shadow: 0 3px 12px #0009;
      -webkit-tap-highlight-color: transparent;
    }

    #pauseOverlay {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 2000;
      background: rgba(0,0,0,.88);
      align-items: center;
      justify-content: center;
      padding: 20px;
      font-family: Arial,sans-serif;
    }

    #pausePanel {
      width: 100%;
      max-width: 330px;
      padding: 25px 20px;
      text-align: center;
      background: linear-gradient(160deg,#263943,#10171d);
      border: 2px solid #d59b37;
      border-radius: 18px;
      box-shadow: 0 0 30px #000;
      color: white;
    }

    #pausePanel h2 {
      color: #ffca55;
      font-size: 27px;
      margin: 5px 0 25px;
    }

    .pauseAction {
      width: 100%;
      padding: 14px;
      margin: 8px 0;
      border: 0;
      border-radius: 10px;
      font-weight: bold;
      font-size: 15px;
      color: white;
    }

    #resumeButton {
      background: linear-gradient(135deg,#247a45,#36b866);
    }

    #homeButton {
      background: linear-gradient(135deg,#8b2929,#d64b3e);
    }
  `;

  document.head.appendChild(style);

  // =========================
  // SHOP
  // =========================

  const button = document.createElement("button");
  button.id = "shopButton";
  button.textContent = "🛒 SHOP";

  const overlay = document.createElement("div");
  overlay.id = "shopOverlay";

  overlay.innerHTML = `
    <div id="shopPanel">
      <h2>SHOP</h2>
      <div id="shopBalance">🪙 0</div>
      <div id="shopItems"></div>
      <div id="shopMessage"></div>
      <button id="shopClose">ЗАКРИТИ</button>
    </div>
  `;

  document.body.append(button, overlay);

  const panel = document.getElementById("shopPanel");
  const items = document.getElementById("shopItems");
  const balance = document.getElementById("shopBalance");
  const message = document.getElementById("shopMessage");

  panel.addEventListener("touchmove", event => {
    event.stopPropagation();
  }, { passive: true });

  function updateShop() {
    balance.textContent = `🪙 ${Number(coins || 0)}`;
    items.innerHTML = "";

    for (const [key, upgrade] of Object.entries(upgrades)) {
      const level = Number(levels[key] || 0);
      const price = 50 + level * 50;

      const item = document.createElement("div");
      item.className = "shopItem";

      const name = document.createElement("div");
      name.className = "shopName";
      name.textContent = upgrade.name;

      const description = document.createElement("div");
      description.className = "shopDescription";
      description.textContent = upgrade.description;

      const levelText = document.createElement("div");
      levelText.className = "shopLevel";
      levelText.textContent = `Рівень: ${level}/10`;

      const buy = document.createElement("button");
      buy.className = "shopBuy";

      if (level >= 10) {
        buy.textContent = "МАКСИМАЛЬНИЙ РІВЕНЬ";
        buy.disabled = true;
      } else {
        buy.textContent = `КУПИТИ — 🪙 ${price}`;
        buy.disabled = Number(coins || 0) < price;
        buy.addEventListener("click", () => purchase(key));
      }

      item.append(name, description, levelText, buy);
      items.appendChild(item);
    }
  }

  async function loadUpgrades() {
    if (!tg?.initData) {
      message.textContent = "Відкрий гру через Telegram.";
      return;
    }

    message.textContent = "Завантаження...";

    try {
      const response = await fetch(
        "/api/get-upgrades?initData=" + encodeURIComponent(tg.initData)
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Помилка завантаження");
      }

      levels = { ...levels, ...result.upgrades };
      coins = Number(result.coins || 0);

      if (typeof updateHUD === "function") updateHUD();

      shopReady = true;
      message.textContent = "";
      updateShop();

    } catch (error) {
      console.error("Shop loading error:", error);
      message.textContent = "❌ Не вдалося завантажити магазин.";
    }
  }

  async function purchase(key) {
    if (purchasing || !shopReady) return;

    if (!tg?.initData) {
      message.textContent = "Потрібно відкрити гру через Telegram.";
      return;
    }

    purchasing = true;
    message.textContent = "Покупка...";

    try {
      const response = await fetch("/api/purchase-upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          initData: tg.initData,
          upgrade: key
        })
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Покупка не вдалася");
      }

      const purchaseResult = result.result || result.data || result;

      if (purchaseResult.success === false) {
        throw new Error(purchaseResult.error || "Покупка не вдалася");
      }

      levels[key] = Number(purchaseResult.level || levels[key] + 1);
      coins = Number(purchaseResult.coins ?? coins);

      if (typeof updateHUD === "function") updateHUD();

      message.textContent = "✅ Покращення придбано!";
      updateShop();

    } catch (error) {
      message.textContent = "❌ " + error.message;
      console.error("Purchase error:", error);

    } finally {
      purchasing = false;
    }
  }

  button.addEventListener("click", async () => {
    overlay.style.display = "flex";
    await loadUpgrades();
  });

  document.getElementById("shopClose").addEventListener("click", () => {
    overlay.style.display = "none";
  });

  overlay.addEventListener("click", event => {
    if (event.target === overlay) overlay.style.display = "none";
  });

  updateShop();

  // =========================
  // PAUSE MENU
  // =========================

  const pauseButton = document.createElement("button");
  pauseButton.id = "pauseButton";
  pauseButton.textContent = "Ⅱ";

  const pauseOverlay = document.createElement("div");
  pauseOverlay.id = "pauseOverlay";

  pauseOverlay.innerHTML = `
    <div id="pausePanel">
      <h2>⏸ ПАУЗА</h2>
      <button class="pauseAction" id="resumeButton">▶️ ПРОДОВЖИТИ</button>
      <button class="pauseAction" id="homeButton">🏠 ГОЛОВНЕ МЕНЮ</button>
    </div>
  `;

  document.body.append(pauseButton, pauseOverlay);

  const resumeButton = document.getElementById("resumeButton");
  const homeButton = document.getElementById("homeButton");

  function pauseGame() {
    if (!running) return;

    running = false;
    shooting = false;

    if (typeof stopJoystick === "function") stopJoystick();

    pauseButton.style.display = "none";
    pauseOverlay.style.display = "flex";
  }

  function resumeGame() {
    if (pauseOverlay.style.display !== "flex") return;

    pauseOverlay.style.display = "none";
    pauseButton.style.display = "flex";

    running = true;
    lastTime = performance.now();

    requestAnimationFrame(gameLoop);
  }

  function returnToMenu() {
    // Поточний раунд не зберігаємо.
    running = false;
    shooting = false;

    if (typeof stopJoystick === "function") stopJoystick();

    pauseOverlay.style.display = "none";
    pauseButton.style.display = "none";
    overlay.style.display = "none";

    controls.style.display = "none";
    gameOverScreen.style.display = "none";
    menu.style.display = "flex";

    button.style.display = "block";

    const hud = document.getElementById("hud");
    if (hud) hud.style.display = "none";
  }

  pauseButton.addEventListener("click", pauseGame);
  resumeButton.addEventListener("click", resumeGame);
  homeButton.addEventListener("click", returnToMenu);

  // SHOP ховається під час гри та рестарту.
  startButton.addEventListener("click", () => {
    button.style.display = "none";
    pauseButton.style.display = "flex";
    pauseOverlay.style.display = "none";

    const hud = document.getElementById("hud");
    if (hud) hud.style.display = "flex";
  });

  restartButton.addEventListener("click", () => {
    button.style.display = "none";
    pauseButton.style.display = "flex";
    pauseOverlay.style.display = "none";

    const hud = document.getElementById("hud");
    if (hud) hud.style.display = "flex";
  });

  // Після завершення гри кнопки паузи та магазину ховаються.
  const gameOverObserver = new MutationObserver(() => {
    if (gameOverScreen.style.display === "flex") {
      pauseButton.style.display = "none";
      pauseOverlay.style.display = "none";
      button.style.display = "none";
    }
  });

  gameOverObserver.observe(gameOverScreen, {
    attributes: true,
    attributeFilter: ["style"]
  });

})();
