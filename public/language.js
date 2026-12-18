
(() => {
  const translations = {
    "ГРАТИ": "PLAY",
    "НАЛАШТУВАННЯ": "SETTINGS",
    "ЗВУКОВІ ЕФЕКТИ": "SOUND EFFECTS",
    "ЗВУК: УВІМКНЕНО": "SOUND: ON",
    "ЗВУК: ВИМКНЕНО": "SOUND: OFF",
    "НАЗАД": "BACK",
    "РЕКОРДИ": "LEADERBOARD",
    "ТОП ГРАВЦІВ XROS GAMES": "TOP XROS GAMES PLAYERS",
    "Завантаження...": "Loading...",
    "ТОП-50 ГРАВЦІВ": "TOP 50 PLAYERS",
    "Поки що рекордів немає. Будь першим!": "No records yet. Be the first!",
    "Не вдалося завантажити рекорди. Спробуй ще раз.": "Could not load records. Try again.",
    "ОНОВИТИ": "REFRESH",
    "ПРО ГРУ": "ABOUT",
    "Виживи якомога довше!": "Survive as long as you can!",
    "СТРІЛЯТИ": "SHOOT",
    "ГРУ ЗАВЕРШЕНО": "GAME OVER",
    "ЩЕ РАЗ": "PLAY AGAIN",
    "SHOP": "SHOP",
    "ЗАКРИТИ": "CLOSE",
    "СИЛА": "DAMAGE",
    "Більше шкоди ворогам": "Deal more damage",
    "ШВИДКІСТЬ СТРІЛЬБИ": "FIRE RATE",
    "Швидше здійснює постріли": "Shoot faster",
    "ШВИДКІСТЬ": "SPEED",
    "Швидше пересування": "Move faster",
    "ЗДОРОВ'Я": "HEALTH",
    "Більше запасу здоров'я": "More health",
    "МАКСИМАЛЬНИЙ РІВЕНЬ": "MAX LEVEL",
    "КУПИТИ": "BUY",
    "Рівень": "Level",
    "Покупка...": "Purchasing...",
    "Відкрий гру через Telegram.": "Open the game through Telegram.",
    "Потрібно відкрити гру через Telegram.": "Open the game through Telegram.",
    "Не вдалося завантажити магазин.": "Could not load shop.",
    "Покупка не вдалася": "Purchase failed",
    "ПАУЗА": "PAUSED",
    "ПРОДОВЖИТИ": "RESUME",
    "ГОЛОВНЕ МЕНЮ": "MAIN MENU",
    "Рекорд збережено!": "Record saved!",
    "Не вдалося зберегти монети.": "Could not save coins.",
    "Відкрий гру через Telegram, щоб зберегти монети.": "Open the game through Telegram to save coins.",
    "Відкрий гру через Telegram, щоб зберегти рекорд.": "Open the game through Telegram to save your record.",
    "Збереження рекорду та монет...": "Saving record and coins..."
  };

  const reverseTranslations = Object.fromEntries(
    Object.entries(translations).map(([uk, en]) => [en, uk])
  );

  let language = localStorage.getItem("xros_language") || "uk";
  let translating = false;

  function translateText(value) {
    if (!value) return value;

    if (language === "uk") {
      if (reverseTranslations[value]) return reverseTranslations[value];

      return value
        .replace(/^Level:?\s*/, "Рівень: ")
        .replace(/^BUY/, "КУПИТИ")
        .replace(/^Wave:?\s*(\d+)/, "Хвиля: $1")
        .replace(/^Kills:?\s*(\d+)/, "Вбивства: $1")
        .replace(/^Coins this game:?\s*(\d+)/, "Монети за гру: $1")
        .replace(/^Balance:?\s*(\d+)/, "Баланс: $1")
        .replace(/^Score:?\s*(\d+)/, "Рахунок: $1")
        .replace(/^⚠ BOSS APPROACHING!$/, "⚠ БОС НАБЛИЖАЄТЬСЯ!")
        .replace(/^BOSS DEFEATED!$/, "БОС ПЕРЕМОЖЕНИЙ!");
    }

    if (translations[value]) return translations[value];

    return value
      .replace(/^Рівень:?\s*/, "Level: ")
      .replace(/^КУПИТИ/, "BUY")
      .replace(/^Хвиля:?\s*(\d+)/, "Wave: $1")
      .replace(/^Вбивства:?\s*(\d+)/, "Kills: $1")
      .replace(/^Монети за гру:?\s*(\d+)/, "Coins this game: $1")
      .replace(/^Баланс:?\s*(\d+)/, "Balance: $1")
      .replace(/^Рахунок:?\s*(\d+)/, "Score: $1")
      .replace(/^⚠ БОС НАБЛИЖАЄТЬСЯ!$/, "⚠ BOSS APPROACHING!")
      .replace(/^БОС ПЕРЕМОЖЕНИЙ!$/, "BOSS DEFEATED!");
  }

  function translateNode(node) {
    if (node.nodeType !== Node.TEXT_NODE) return;

    const original = node.nodeValue;
    const trimmed = original.trim();

    if (!trimmed) return;

    const translated = translateText(trimmed);

    if (translated !== trimmed) {
      const start = original.indexOf(trimmed);
      node.nodeValue =
        original.slice(0, start) +
        translated +
        original.slice(start + trimmed.length);
    }
  }

  function translatePage() {
    if (translating) return;
    translating = true;

    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT
    );

    let node;
    while ((node = walker.nextNode())) {
      translateNode(node);
    }

    document.querySelectorAll("input, button").forEach(element => {
      if (element.placeholder) {
        element.placeholder = translateText(element.placeholder);
      }
    });

    translating = false;
  }

  function setLanguage(nextLanguage) {
    language = nextLanguage === "en" ? "en" : "uk";

    try {
      localStorage.setItem("xros_language", language);
    } catch (error) {}

    document.documentElement.lang = language;
    languageSelect.value = language;

    translatePage();
    updateLanguageLabel();
  }

  const settingsPanel = document.getElementById("settingsPanel");

  const languageBox = document.createElement("div");
  languageBox.id = "xrosLanguageBox";
  languageBox.style.cssText = `
    display:flex;
    flex-direction:column;
    align-items:center;
    gap:10px;
    color:white;
    font-weight:bold;
    margin:5px 0;
  `;

  const languageTitle = document.createElement("div");
  languageTitle.id = "xrosLanguageTitle";

  const languageSelect = document.createElement("select");
  languageSelect.id = "xrosLanguageSelect";
  languageSelect.style.cssText = `
    padding:12px 20px;
    border-radius:10px;
    border:1px solid #d59b37;
    background:#263943;
    color:white;
    font-size:16px;
    font-weight:bold;
    min-width:190px;
  `;

  languageSelect.innerHTML = `
    <option value="uk">🇺🇦 Українська</option>
    <option value="en">🇬🇧 English</option>
  `;

  languageSelect.addEventListener("change", () => {
    setLanguage(languageSelect.value);
  });

  languageBox.append(languageTitle, languageSelect);

  const soundButton = document.getElementById("soundToggle");
  settingsPanel.insertBefore(languageBox, soundButton);

  function updateLanguageLabel() {
    languageTitle.textContent =
      language === "en" ? "🌐 LANGUAGE" : "🌐 МОВА";
  }

  // Переклад тексту, який з'являється пізніше.
  const observer = new MutationObserver(() => {
    translatePage();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true
  });

  // Переклад написів на ігровому Canvas.
  const originalFillText = CanvasRenderingContext2D.prototype.fillText;

  CanvasRenderingContext2D.prototype.fillText = function(text, ...args) {
    return originalFillText.call(
      this,
      translateText(String(text)),
      ...args
    );
  };

  const originalStrokeText = CanvasRenderingContext2D.prototype.strokeText;

  CanvasRenderingContext2D.prototype.strokeText = function(text, ...args) {
    return originalStrokeText.call(
      this,
      translateText(String(text)),
      ...args
    );
  };

  setLanguage(language);
})();
