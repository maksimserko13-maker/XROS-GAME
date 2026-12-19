
(() => {
  if (window.xrosCharactersInitialized) return;
  window.xrosCharactersInitialized = true;

  const tg = window.Telegram?.WebApp;

  const characters = {
    sokol: {
      name: "СОКІЛ",
      icon: "🪖",
      price: 500,
      currency: "coins",
      description: "Збалансований боєць.",
      stats: "Стандартні характеристики"
    },
    tin: {
      name: "ТІНЬ",
      icon: "🥷",
      price: 1000,
      currency: "coins",
      description: "Швидкий та спритний боєць.",
      stats: "Швидше пересування та стрільба"
    },
    titan: {
      name: "ТИТАН",
      icon: "🛡️",
      price: 2000,
      currency: "coins",
      description: "Міцний боєць.",
      stats: "150 одиниць здоров'я"
    },
    phantom: {
      name: "ФАНТОМ",
      icon: "👻",
      price: 100,
      currency: "stars",
      description: "Елітний боєць.",
      stats: "Подвійна шкода"
    }
  };

  let owned = {};
  let selected = "sokol";
  let characterCoins = 0;
  let busy = false;

  const list = document.getElementById("charactersList");
  const balance = document.getElementById("charactersCoins");
  const message = document.getElementById("charactersMessage");

  function setMessage(text) {
    if (message) message.textContent = text;
  }

  function getInitData() {
    return tg?.initData || "";
  }

  async function post(url, data = {}) {
    const initData = getInitData();

    if (!initData) {
      throw new Error("Відкрий гру через Telegram.");
    }

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        initData,
        ...data
      })
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.error || "Помилка сервера.");
    }

    return result;
  }

  function render() {
    if (!list) return;

    list.innerHTML = "";

    if (balance) {
      balance.textContent = `МОНЕТИ: ${characterCoins}`;
    }

    for (const [id, character] of Object.entries(characters)) {
      const isOwned = owned[id] === true;
      const isSelected = selected === id;

      const card = document.createElement("div");
      card.className = "character-card";

      const portrait = document.createElement("div");
      portrait.className = "character-portrait";
      portrait.textContent = character.icon;

      const info = document.createElement("div");
      info.className = "character-info";

      const name = document.createElement("h3");
      name.textContent = character.name;

      const description = document.createElement("p");
      description.textContent = character.description;

      const stats = document.createElement("p");
      stats.textContent = character.stats;

      const price = document.createElement("p");
      price.className = "character-price";
      price.textContent = character.currency === "stars"
        ? `${character.price} ⭐ Telegram Stars`
        : `${character.price} 🪙`;

      info.append(name, description, stats, price);

      const action = document.createElement("button");
      action.className = "character-action";

      if (isSelected && isOwned) {
        action.textContent = "ОБРАНО";
        action.disabled = true;
      } else if (isOwned) {
        action.textContent = "ОБРАТИ";
        action.disabled = busy;
        action.addEventListener("click", () => selectCharacter(id));
      } else {
        action.textContent = character.currency === "stars"
          ? "КУПИТИ ⭐"
          : "КУПИТИ";

        action.disabled = busy;
        action.addEventListener("click", () => purchaseCharacter(id));
      }

      card.append(portrait, info, action);
      list.appendChild(card);
    }
  }

  async function loadCharacters() {
    if (busy) return;

    setMessage("Завантаження персонажів...");

    try {
      const result = await post("/api/get-characters");

      owned = {
        sokol: result.characters?.sokol === true,
        tin: result.characters?.tin === true,
        titan: result.characters?.titan === true,
        phantom: result.characters?.phantom === true
      };

      characterCoins = Number(result.coins || 0);

      if (typeof result.selectedCharacter === "string" &&
          owned[result.selectedCharacter]) {
        selected = result.selectedCharacter;
      } else if (owned[selected] !== true) {
        selected = Object.keys(owned).find(id => owned[id]) || "";
      }

      render();
      setMessage("Обери свого персонажа.");

    } catch (error) {
      console.error("Characters loading error:", error);
      setMessage("❌ " + error.message);
    }
  }

  async function purchaseCharacter(id) {
    if (busy || !characters[id] || owned[id]) return;

    if (id === "phantom") {
      await purchasePhantom();
      return;
    }

    busy = true;
    render();
    setMessage("Обробка покупки...");

    try {
      const result = await post("/api/purchase-character", {
        character: id
      });

      const purchaseResult = result.result || result.data || result;

      if (purchaseResult.success === false) {
        throw new Error(purchaseResult.error || "Покупка не вдалася.");
      }

      await loadCharacters();
      setMessage("✅ Персонажа придбано!");

    } catch (error) {
      console.error("Character purchase error:", error);
      setMessage("❌ " + error.message);

    } finally {
      busy = false;
      render();
    }
  }

  async function purchasePhantom() {
    if (busy) return;

    if (!tg?.initData) {
      setMessage("Відкрий гру через Telegram.");
      return;
    }

    if (!tg.openInvoice) {
      setMessage("Telegram Stars доступні лише в Telegram.");
      return;
    }

    busy = true;
    render();
    setMessage("Створення рахунку...");

    try {
      const result = await post("/api/create-star-invoice", {
        itemId: "phantom_character"
      });

      if (!result.invoiceLink) {
        throw new Error("Не отримано посилання на рахунок.");
      }

      setMessage("Рахунок створено. Очікуємо результат...");

      tg.openInvoice(result.invoiceLink, async status => {
        if (status === "paid") {
          setMessage("Перевіряємо оплату...");

          try {
            await loadCharacters();

            if (owned.phantom) {
              setMessage("✅ ФАНТОМ розблокований!");
            } else {
              setMessage("Оплату отримано. Онови персонажів трохи пізніше.");
            }
          } catch (error) {
            setMessage("Оплату отримано. Не вдалося оновити список.");
          }
        } else if (status === "cancelled") {
          setMessage("Оплату скасовано.");
        } else if (status === "failed") {
          setMessage("Не вдалося провести оплату.");
        }
      });

    } catch (error) {
      console.error("Phantom invoice error:", error);
      setMessage("❌ " + error.message);

    } finally {
      busy = false;
      render();
    }
  }

  async function selectCharacter(id) {
    if (!owned[id]) {
      setMessage("Цей персонаж ще не придбаний.");
      return;
    }

    selected = id;

    try {
      localStorage.setItem("xros_selected_character", id);
    } catch (error) {}

    window.xrosSelectedCharacter = id;

    render();
    setMessage(`✅ Обрано персонажа: ${characters[id].name}`);
  }

  try {
    const saved = localStorage.getItem("xros_selected_character");
    if (saved && characters[saved]) selected = saved;
  } catch (error) {}

  window.xrosSelectedCharacter = selected;
  window.loadCharacters = loadCharacters;

  loadCharacters();
})();
