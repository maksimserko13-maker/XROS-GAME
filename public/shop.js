
(() => {
  const tg = window.Telegram?.WebApp;

  const upgrades = {
    damage: {
      name: "🔫 СИЛА",
      description: "Більше шкоди ворогам"
    },
    fire_rate: {
      name: "⚡ ШВИДКІСТЬ СТРІЛЬБИ",
      description: "Швидше здійснює постріли"
    },
    speed: {
      name: "🏃 ШВИДКІСТЬ",
      description: "Швидше пересування"
    },
    health: {
      name: "❤️ ЗДОРОВ'Я",
      description: "Більше запасу здоров'я"
    }
  };

  let levels = {
    damage: 0,
    fire_rate: 0,
    speed: 0,
    health: 0
  };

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
  `;

  document.head.appendChild(style);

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

  // Дозволяємо прокручувати магазин, не прокручуючи всю гру.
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
        "/api/get-upgrades?initData=" +
        encodeURIComponent(tg.initData)
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Помилка завантаження");
      }

      levels = {
        ...levels,
        ...result.upgrades
      };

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
        headers: {
          "Content-Type": "application/json"
        },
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

      levels[key] = Number(
        purchaseResult.level || levels[key] + 1
      );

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
    if (event.target === overlay) {
      overlay.style.display = "none";
    }
  });

  updateShop();
})();
