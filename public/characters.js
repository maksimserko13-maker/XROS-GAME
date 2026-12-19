
(() => {
  if (window.xrosCharactersInitialized) return;
  window.xrosCharactersInitialized = true;

  const tg = window.Telegram?.WebApp;

  const characters = {
    sokol: {
      name: "СОКІЛ",
      icon: "🪖",
      price: 0,
      currency: "free",
      description: "Основний боєць XROS GAMES.",
      stats: "Збалансовані характеристики",
      portrait: "sokol"
    },
    tin: {
      name: "ТІНЬ",
      icon: "🥷",
      price: 1000,
      currency: "coins",
      description: "Швидкий та спритний боєць.",
      stats: "Швидше пересування та стрільба",
      portrait: "tin"
    },
    titan: {
      name: "ТИТАН",
      icon: "🛡️",
      price: 2000,
      currency: "coins",
      description: "Міцний боєць.",
      stats: "150 одиниць здоров'я",
      portrait: "titan"
    },
    phantom: {
      name: "ФАНТОМ",
      icon: "👻",
      price: 100,
      currency: "stars",
      description: "Елітний боєць.",
      stats: "Подвійна шкода",
      portrait: "phantom"
    }
  };

  let owned = {};
  let selected = "";
  let characterCoins = 0;
  let busy = false;

  const list = document.getElementById("charactersList");
  const balance = document.getElementById("charactersCoins");
  const message = document.getElementById("charactersMessage");

  window.xrosHasSelectedCharacter = false;
  window.xrosSelectedCharacter = "";

  const portraits = {
    sokol: `
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="sokolArmor" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#7ed6b0"/>
            <stop offset="1" stop-color="#164e43"/>
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="47" fill="#172e2b"/>
        <path d="M24 91 L30 67 Q50 55 70 67 L77 91Z" fill="url(#sokolArmor)" stroke="#9be5c2" stroke-width="2"/>
        <path d="M34 30 Q35 12 50 12 Q67 12 68 30 L65 48 Q50 62 35 48Z" fill="#d5a77d"/>
        <path d="M27 33 Q26 9 50 8 Q75 8 74 33 L66 39 L34 39Z" fill="#344b45" stroke="#b3d6c6" stroke-width="3"/>
        <path d="M29 34 L71 34 L65 42 L35 42Z" fill="#172b28"/>
        <path d="M38 43 L62 43" stroke="#f4d0a6" stroke-width="3"/>
        <path d="M39 69 L50 78 L61 69" fill="none" stroke="#e1c18b" stroke-width="4"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="#76caa6" stroke-width="2"/>
      </svg>
    `,
    tin: `
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="47" fill="#191d35"/>
        <path d="M20 92 L29 67 Q50 55 71 67 L80 92Z" fill="#303d65" stroke="#849cff" stroke-width="2"/>
        <path d="M33 25 Q50 8 67 25 L65 54 Q50 67 35 54Z" fill="#202c4c" stroke="#91a8ff" stroke-width="2"/>
        <path d="M29 35 Q50 17 71 35 L67 49 L33 49Z" fill="#111a32"/>
        <path d="M34 38 L66 38 L62 47 L38 47Z" fill="#62d9f3"/>
        <path d="M40 38 L47 38 M53 38 L60 38" stroke="#e5ffff" stroke-width="3"/>
        <path d="M35 65 L50 75 L65 65" fill="none" stroke="#7798f8" stroke-width="4"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="#748cff" stroke-width="2"/>
      </svg>
    `,
    titan: `
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="47" fill="#34302a"/>
        <path d="M16 93 L24 61 Q50 49 76 61 L84 93Z" fill="#8b9299" stroke="#e2c58a" stroke-width="3"/>
        <path d="M29 31 Q29 10 50 10 Q72 10 71 31 L67 53 Q50 65 33 53Z" fill="#c6a37b" stroke="#e6d2b1" stroke-width="2"/>
        <path d="M23 33 Q22 10 50 7 Q78 10 77 33 L68 39 L32 39Z" fill="#747d87" stroke="#f1d49a" stroke-width="4"/>
        <path d="M31 38 L69 38 L64 47 L36 47Z" fill="#252c35"/>
        <path d="M36 67 L50 78 L64 67" fill="none" stroke="#f0d18c" stroke-width="5"/>
        <path d="M50 61 L57 69 L50 77 L43 69Z" fill="#e5c27a"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="#d7b76e" stroke-width="2"/>
      </svg>
    `,
    phantom: `
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="phantomGlow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#b99aff"/>
            <stop offset="1" stop-color="#423078"/>
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="47" fill="#211638"/>
        <path d="M19 93 L27 67 Q50 53 73 67 L81 93Z" fill="#55418d" stroke="#c7a8ff" stroke-width="2"/>
        <path d="M50 8 Q77 8 72 42 Q69 56 50 64 Q31 56 28 42 Q23 8 50 8Z" fill="url(#phantomGlow)" stroke="#e1d1ff" stroke-width="2"/>
        <path d="M35 35 Q42 29 47 37 L42 44Z" fill="#ffffff"/>
        <path d="M65 35 Q58 29 53 37 L58 44Z" fill="#ffffff"/>
        <path d="M50 54 L44 49 L56 49Z" fill="#e8d8ff"/>
        <path d="M33 69 L50 80 L67 69" fill="none" stroke="#bba0ff" stroke-width="4"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="#bda0ff" stroke-width="2"/>
      </svg>
    `
  };

  let portraitStyleAdded = false;

  function addPortraitStyles() {
    if (portraitStyleAdded) return;
    portraitStyleAdded = true;

    const style = document.createElement("style");

    style.textContent = `
      .character-portrait {
        width: 82px;
        height: 82px;
        min-width: 82px;
        border-radius: 50%;
        overflow: hidden;
        background: #101923;
        border: 2px solid rgba(255,255,255,.25);
        box-shadow: 0 0 16px rgba(255,145,45,.18);
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .character-portrait svg {
        display: block;
        width: 100%;
        height: 100%;
      }

      .character-card {
        position: relative;
      }

      .character-card.selected-character {
        border-color: #ff9b35 !important;
        box-shadow: 0 0 16px rgba(255,145,45,.25);
      }

      .character-card.selected-character .character-portrait {
        border-color: #ffae42;
        box-shadow: 0 0 18px rgba(255,145,45,.45);
      }

      .character-price.free-character {
        color: #79e6a3;
        font-weight: bold;
      }
    `;

    document.head.appendChild(style);
  }

  function setMessage(text) {
    if (message) message.textContent = text;
  }

  function getInitData() {
    return tg?.initData || "";
  }

  function saveSelectedCharacter(id) {
    selected = id;

    try {
      localStorage.setItem("xros_selected_character", id);
    } catch (error) {}

    window.xrosSelectedCharacter = id;
    window.xrosHasSelectedCharacter = Boolean(
      id && owned[id] === true
    );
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
    addPortraitStyles();

    if (balance) {
      balance.textContent = `МОНЕТИ: ${characterCoins}`;
    }

    if (!list) return;

    list.innerHTML = "";

    for (const [id, character] of Object.entries(characters)) {
      const isOwned = owned[id] === true;
      const isSelected = selected === id;

      const card = document.createElement("div");
      card.className = "character-card";

      if (isSelected && isOwned) {
        card.classList.add("selected-character");
      }

      const portrait = document.createElement("div");
      portrait.className = "character-portrait";
      portrait.innerHTML = portraits[id];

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

      if (character.currency === "free") {
        price.textContent = "БЕЗКОШТОВНО";
        price.classList.add("free-character");
      } else {
        price.textContent = character.currency === "stars"
          ? `${character.price} ⭐ Telegram Stars`
          : `${character.price} 🪙`;
      }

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

  async function loadCharacters(force = false) {
    if (busy && !force) return;

    setMessage("Завантаження персонажів...");

    try {
      const result = await post("/api/get-player-data");

      owned = {
        sokol: true,
        tin: result.characters?.tin === true,
        titan: result.characters?.titan === true,
        phantom: result.characters?.phantom === true
      };

      characterCoins = Number(result.coins || 0);

      let saved = "";

      try {
        saved = localStorage.getItem("xros_selected_character") || "";
      } catch (error) {}

      if (
        typeof result.selectedCharacter === "string" &&
        owned[result.selectedCharacter]
      ) {
        selected = result.selectedCharacter;
      } else if (saved && owned[saved]) {
        selected = saved;
      } else if (owned[selected]) {
        // Залишаємо поточного персонажа.
      } else {
        selected = "sokol";
      }

      window.xrosSelectedCharacter = selected;
      window.xrosHasSelectedCharacter = true;

      try {
        localStorage.setItem("xros_selected_character", selected);
      } catch (error) {}

      render();

      setMessage("Обери свого персонажа.");

      return true;

    } catch (error) {
      console.error("Characters loading error:", error);
      setMessage("❌ " + error.message);
      return false;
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
        throw new Error(
          purchaseResult.error || "Покупка не вдалася."
        );
      }

      const loaded = await loadCharacters(true);

      if (!loaded || !owned[id]) {
        throw new Error("Не вдалося оновити список персонажів.");
      }

      saveSelectedCharacter(id);
      setMessage(`✅ Персонажа ${characters[id].name} придбано та обрано!`);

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
            const loaded = await loadCharacters(true);

            if (loaded && owned.phantom) {
              saveSelectedCharacter("phantom");
              render();
              setMessage("✅ ФАНТОМ розблокований та обраний!");
            } else {
              setMessage(
                "Оплату отримано. Онови персонажів трохи пізніше."
              );
            }

          } catch (error) {
            setMessage(
              "Оплату отримано. Не вдалося оновити список."
            );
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

  function selectCharacter(id) {
    if (!characters[id] || !owned[id]) {
      setMessage("Цей персонаж ще не придбаний.");
      return;
    }

    saveSelectedCharacter(id);

    render();
    setMessage(`✅ Обрано персонажа: ${characters[id].name}`);
  }

  try {
    const saved = localStorage.getItem("xros_selected_character");

    if (saved && characters[saved]) {
      selected = saved;
    }
  } catch (error) {}

  window.xrosSelectedCharacter = selected;
  window.xrosHasSelectedCharacter = false;
  window.loadCharacters = loadCharacters;

  loadCharacters();
})();
