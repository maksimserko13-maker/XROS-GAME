
(() => {
  if (window.xrosShopInitialized) return;
  window.xrosShopInitialized = true;

  const tg = window.Telegram?.WebApp;
  const BOT_URL = "https://t.me/xros_gamesBOT";

  ["shopButton", "shopOverlay", "pauseButton", "pauseOverlay"].forEach(id => {
    document.getElementById(id)?.remove();
  });

  const upgrades = {
    damage: { name: "🔫 СИЛА", description: "Більше шкоди ворогам" },
    fire_rate: { name: "⚡ ШВИДКІСТЬ СТРІЛЬБИ", description: "Швидше здійснювати постріли" },
    speed: { name: "🏃 ШВИДКІСТЬ", description: "Швидше пересування" },
    health: { name: "❤️ ЗДОРОВ'Я", description: "Більше запасу здоров'я" }
  };

  const premiumItems = [
    {
      id: "elite_skin",
      name: "🧥 ELITE SKIN",
      description: "Золота броня та сяйво персонажа",
      price: 100
    },
    {
      id: "weapon_skin",
      name: "🔫 WEAPON SKIN",
      description: "Золота зброя та особливі кулі",
      price: 75
    },
    {
      id: "fire_effect",
      name: "🔥 FIRE EFFECT",
      description: "Вогняний слід під час руху",
      price: 50
    }
  ];

  let levels = { damage: 0, fire_rate: 0, speed: 0, health: 0 };
  let ownedItems = [];
  let shopReady = false;
  let purchasing = false;

  const cartIcon = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 3h2l2.2 12.2a2 2 0 0 0 2 1.8h8.9a2 2 0 0 0 1.9-1.5L22 8H6"/>
      <circle cx="10" cy="21" r="1.3"/>
      <circle cx="18" cy="21" r="1.3"/>
    </svg>
  `;

  const pauseIcon = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5v14M16 5v14"/>
    </svg>
  `;

  const playIcon = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m8 5 12 7-12 7V5Z"/>
    </svg>
  `;

  const homeIcon = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m3 11 9-8 9 8"/>
      <path d="M5 10v11h14V10"/>
      <path d="M9 21v-7h6v7"/>
    </svg>
  `;

  const style = document.createElement("style");

  style.textContent = `
    #shopButton svg,
    #pauseButton svg,
    .pauseAction svg {
      width: 27px;
      height: 27px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
      pointer-events: none;
    }

    #bottomMenu #shopButton {
      position: relative;
      top: auto;
      left: auto;
      transform: none;
      z-index: 20;
      width: 76px;
      height: 76px;
      min-width: 76px;
      padding: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 2px solid #ff4545;
      border-radius: 50%;
      background: linear-gradient(145deg,#3b171b,#130d12);
      color: #ff4545;
      box-shadow:
        0 0 10px #ff252566,
        inset 0 0 12px #ff252522,
        0 5px 12px #000b;
      -webkit-tap-highlight-color: transparent;
    }

    #bottomMenu #shopButton svg {
      width: 34px;
      height: 34px;
      filter: drop-shadow(0 0 5px #ff2525);
    }

    #bottomMenu #shopButton:active {
      transform: scale(.92);
      background: linear-gradient(145deg,#702323,#260d12);
      box-shadow: 0 0 22px #ff2525bb;
    }

    #shopOverlay {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 1000;
      background: rgba(0,0,0,.88);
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
      background: linear-gradient(160deg,#29252a,#111318);
      border: 2px solid #d94141;
      border-radius: 18px;
      padding: 18px;
      color: white;
      box-shadow: 0 0 25px #ff252533, 0 0 40px #000;
    }

    #shopPanel h2 {
      text-align: center;
      color: #ff5555;
      margin: 4px 0 12px;
      font-size: 25px;
      letter-spacing: 3px;
      text-shadow: 0 0 12px #ff252566;
    }

    #shopBalance {
      text-align: center;
      font-size: 18px;
      color: #ffd76b;
      margin-bottom: 16px;
      font-weight: bold;
    }

    .shopItem {
      background: linear-gradient(145deg,#34343b,#1b1c22);
      border: 1px solid #774044;
      border-radius: 12px;
      padding: 12px;
      margin-bottom: 11px;
      box-shadow: inset 0 0 12px #ff25250a;
    }

    .shopName {
      font-weight: bold;
      font-size: 14px;
      margin-bottom: 5px;
      color: #ff7777;
    }

    .shopDescription {
      color: #c1c5ca;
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
      border: 1px solid #ff7777;
      border-radius: 8px;
      padding: 11px;
      background: linear-gradient(135deg,#9d2929,#e34848);
      color: white;
      font-weight: bold;
      font-size: 14px;
      box-shadow: 0 0 10px #ff252533;
    }

    .shopBuy:disabled {
      background: #45464c;
      border-color: #666;
      color: #c4cbd0;
      box-shadow: none;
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
      border: 1px solid #ff5555;
      border-radius: 9px;
      background: linear-gradient(135deg,#702323,#321116);
      color: white;
      font-weight: bold;
      margin-top: 5px;
    }

    .premiumShopTitle {
      text-align: center;
      color: #ffd76b;
      font-size: 17px;
      font-weight: bold;
      letter-spacing: 1px;
      margin: 22px 0 12px;
      text-shadow: 0 0 10px #ffbd3677;
    }

    .premiumShopItem {
      background: linear-gradient(145deg,#382c19,#191710);
      border: 1px solid #b58b35;
      border-radius: 12px;
      padding: 13px;
      margin-bottom: 11px;
      box-shadow: 0 0 12px #ffc24718, inset 0 0 12px #ffc2470a;
    }

    .premiumShopItem .shopName {
      color: #ffd76b;
      font-size: 15px;
    }

    .premiumShopItem .shopDescription {
      color: #d0c5a9;
    }

    .premiumPrice {
      color: #ffd76b;
      font-size: 14px;
      font-weight: bold;
      margin-bottom: 10px;
    }

    .premiumBuy {
      width: 100%;
      border: 1px solid #ffd76b;
      border-radius: 8px;
      padding: 11px;
      background: linear-gradient(135deg,#88601c,#c99429);
      color: white;
      font-weight: bold;
      font-size: 14px;
      box-shadow: 0 0 12px #ffc24733;
    }

    .premiumBuy:active {
      transform: scale(.98);
      background: linear-gradient(135deg,#a87820,#e2ad3e);
    }

    .premiumOwned {
      width: 100%;
      border: 1px solid #54d98a;
      border-radius: 8px;
      padding: 11px;
      background: linear-gradient(135deg,#145b35,#218b50);
      color: #ffffff;
      font-weight: bold;
      font-size: 14px;
      box-shadow: 0 0 12px #35d87933;
      cursor: default;
    }

    .cosmeticSectionTitle {
      text-align: center;
      color: #80eaff;
      font-size: 17px;
      font-weight: bold;
      letter-spacing: 1px;
      margin: 24px 0 8px;
      text-shadow: 0 0 10px #39cfff66;
    }

    .cosmeticInfo {
      text-align: center;
      color: #aebdc8;
      font-size: 12px;
      line-height: 1.5;
      margin-bottom: 13px;
    }

    .cosmeticToggle {
      width: 100%;
      padding: 12px;
      border: 1px solid #3c9bb2;
      border-radius: 9px;
      color: white;
      font-weight: bold;
      font-size: 14px;
      background: linear-gradient(135deg,#17465a,#176e80);
      box-shadow: 0 0 10px #25c9ff22;
    }

    .cosmeticToggle.isOff {
      border-color: #777;
      background: linear-gradient(135deg,#34383d,#202328);
      color: #c0c5ca;
      box-shadow: none;
    }

    .cosmeticToggle:active {
      transform: scale(.98);
    }

    .cosmeticNotOwned {
      color: #999;
      font-size: 12px;
      text-align: center;
      padding: 12px;
    }

    #pauseButton {
      display: none;
      position: fixed;
      top: 14px;
      right: 14px;
      z-index: 30;
      width: 48px;
      height: 48px;
      padding: 0;
      border: 2px solid #ff5555;
      border-radius: 50%;
      background: linear-gradient(145deg,#702323,#260d12);
      color: #ff5555;
      align-items: center;
      justify-content: center;
      box-shadow: 0 0 12px #ff252566, 0 4px 12px #0009;
      -webkit-tap-highlight-color: transparent;
    }

    #pauseButton svg {
      width: 25px;
      height: 25px;
      filter: drop-shadow(0 0 5px #ff2525);
    }

    #pauseButton:active {
      transform: scale(.92);
      box-shadow: 0 0 22px #ff2525bb;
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
      background: linear-gradient(160deg,#29252a,#111318);
      border: 2px solid #d94141;
      border-radius: 18px;
      box-shadow: 0 0 25px #ff252533, 0 0 30px #000;
      color: white;
    }

    #pausePanel h2 {
      color: #ff5555;
      font-size: 27px;
      letter-spacing: 3px;
      margin: 5px 0 25px;
      text-shadow: 0 0 12px #ff252566;
    }

    .pauseAction {
      width: 100%;
      padding: 14px;
      margin: 8px 0;
      border: 1px solid;
      border-radius: 10px;
      font-weight: bold;
      font-size: 15px;
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
    }

    .pauseAction svg {
      width: 21px;
      height: 21px;
    }

    #resumeButton {
      background: linear-gradient(135deg,#17683c,#279c59);
      border-color: #55db87;
    }

    #homeButton {
      background: linear-gradient(135deg,#702323,#bd3030);
      border-color: #ff5555;
    }
  `;

  document.head.appendChild(style);

  const button = document.createElement("button");
  button.id = "shopButton";
  button.setAttribute("aria-label", "Відкрити магазин");
  button.innerHTML = cartIcon;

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

  const bottomMenu = document.getElementById("bottomMenu");

  if (bottomMenu) {
    bottomMenu.appendChild(button);
  } else {
    document.body.appendChild(button);
  }

  document.body.appendChild(overlay);

  const panel = document.getElementById("shopPanel");
  const items = document.getElementById("shopItems");
  const balance = document.getElementById("shopBalance");
  const message = document.getElementById("shopMessage");

  panel.addEventListener("touchmove", event => {
    event.stopPropagation();
  }, { passive: true });

  function openBotShop() {
    if (tg?.openTelegramLink) {
      tg.openTelegramLink(BOT_URL);
    } else {
      window.open(BOT_URL, "_blank");
    }
  }

  // Читаємо збережений стан ефекту.
  function isCosmeticEquipped(id) {
    try {
      const saved = localStorage.getItem("xros_cosmetic_" + id);
      return saved !== "false";
    } catch (error) {
      return true;
    }
  }

  // Зберігаємо стан ефекту.
  function saveCosmeticState(id, enabled) {
    try {
      localStorage.setItem("xros_cosmetic_" + id, String(enabled));
    } catch (error) {
      console.warn("Could not save cosmetic setting:", error);
    }
  }

  function toggleCosmetic(id) {
    if (!ownedItems.includes(id)) {
      message.textContent = "❌ Ти ще не маєш цього предмета.";
      return;
    }

    const currentlyEnabled = isCosmeticEquipped(id);
    const newState = !currentlyEnabled;

    saveCosmeticState(id, newState);

    message.textContent = newState
      ? "✅ Ефект увімкнено. Застосуємо під час наступного запуску гри."
      : "Ефект вимкнено. Зміна застосовується під час наступного запуску гри.";

    updateShop();
  }

  function updateShop() {
    balance.textContent = `🪙 ${Number(coins || 0)}`;
    items.innerHTML = "";

    // ПОКРАЩЕННЯ ЗА ІГРОВІ МОНЕТИ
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

    // ЕКСКЛЮЗИВНІ ТОВАРИ ЗА TELEGRAM STARS
    const premiumTitle = document.createElement("div");
    premiumTitle.className = "premiumShopTitle";
    premiumTitle.textContent = "⭐ ЕКСКЛЮЗИВНІ ТОВАРИ ⭐";
    items.appendChild(premiumTitle);

    const premiumInfo = document.createElement("div");
    premiumInfo.className = "shopDescription";
    premiumInfo.style.textAlign = "center";
    premiumInfo.style.marginBottom = "13px";
    premiumInfo.textContent = "Покупка доступна тільки через Telegram-бота.";
    items.appendChild(premiumInfo);

    for (const product of premiumItems) {
      const item = document.createElement("div");
      item.className = "premiumShopItem";

      const name = document.createElement("div");
      name.className = "shopName";
      name.textContent = product.name;

      const description = document.createElement("div");
      description.className = "shopDescription";
      description.textContent = product.description;

      const price = document.createElement("div");
      price.className = "premiumPrice";
      price.textContent = `⭐ ${product.price} Telegram Stars`;

      const buy = document.createElement("button");

      if (ownedItems.includes(product.id)) {
        buy.className = "premiumOwned";
        buy.textContent = "✅ ОТРИМАНО";
        buy.disabled = true;
      } else {
        buy.className = "premiumBuy";
        buy.textContent = "ПЕРЕЙТИ ДО ПОКУПКИ";
        buy.addEventListener("click", openBotShop);
      }

      item.append(name, description, price, buy);
      items.appendChild(item);
    }

    // МОЇ ЕФЕКТИ — ПЕРЕМИКАЧІ
    const cosmeticTitle = document.createElement("div");
    cosmeticTitle.className = "cosmeticSectionTitle";
    cosmeticTitle.textContent = "✨ МОЇ ЕФЕКТИ ✨";
    items.appendChild(cosmeticTitle);

    const cosmeticInfo = document.createElement("div");
    cosmeticInfo.className = "cosmeticInfo";
    cosmeticInfo.textContent =
      "Вмикай або вимикай свої ефекти незалежно від обраного персонажа.";
    items.appendChild(cosmeticInfo);

    for (const product of premiumItems) {
      const item = document.createElement("div");
      item.className = "shopItem";

      const name = document.createElement("div");
      name.className = "shopName";
      name.textContent = product.name;

      const description = document.createElement("div");
      description.className = "shopDescription";
      description.textContent = product.description;

      item.append(name, description);

      if (ownedItems.includes(product.id)) {
        const enabled = isCosmeticEquipped(product.id);
        const toggle = document.createElement("button");

        toggle.className = enabled
          ? "cosmeticToggle"
          : "cosmeticToggle isOff";

        toggle.textContent = enabled
          ? "🟢 УВІМКНЕНО — ВИМКНУТИ"
          : "⚫ ВИМКНЕНО — УВІМКНУТИ";

        toggle.addEventListener("click", () => {
          toggleCosmetic(product.id);
        });

        item.appendChild(toggle);
      } else {
        const notOwned = document.createElement("div");
        notOwned.className = "cosmeticNotOwned";
        notOwned.textContent = "🔒 Спочатку потрібно отримати цей предмет.";
        item.appendChild(notOwned);
      }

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
        "/api/get-player-data?initData=" + encodeURIComponent(tg.initData)
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Помилка завантаження");
      }

      levels = { ...levels, ...result.upgrades };
      coins = Number(result.coins || 0);

      ownedItems = Array.isArray(result.ownedItems)
        ? result.ownedItems
        : [];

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

  const pauseButton = document.createElement("button");
  pauseButton.id = "pauseButton";
  pauseButton.setAttribute("aria-label", "Пауза");
  pauseButton.innerHTML = pauseIcon;

  const pauseOverlay = document.createElement("div");
  pauseOverlay.id = "pauseOverlay";

  pauseOverlay.innerHTML = `
    <div id="pausePanel">
      <h2>ПАУЗА</h2>
      <button class="pauseAction" id="resumeButton">
        ${playIcon}
        ПРОДОВЖИТИ
      </button>
      <button class="pauseAction" id="homeButton">
        ${homeIcon}
        ГОЛОВНЕ МЕНЮ
      </button>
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
    running = false;
    shooting = false;

    if (typeof stopJoystick === "function") stopJoystick();

    pauseOverlay.style.display = "none";
    pauseButton.style.display = "none";
    overlay.style.display = "none";

    controls.style.display = "none";
    gameOverScreen.style.display = "none";
    menu.style.display = "flex";

    button.style.display = "flex";

    const hud = document.getElementById("hud");
    if (hud) hud.style.display = "none";

    if (typeof setMusicMode === "function") {
      setMusicMode("menu");
    }
  }

  pauseButton.addEventListener("click", pauseGame);
  resumeButton.addEventListener("click", resumeGame);
  homeButton.addEventListener("click", returnToMenu);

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
