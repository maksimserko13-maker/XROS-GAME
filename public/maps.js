
(() => {
  const tg = window.Telegram?.WebApp;

  const maps = [
    {
      id: "classic",
      name: "🌲 КЛАСИЧНА ЗОНА",
      requirement: 1,
      description: "Зелена зона. Перша карта."
    },
    {
      id: "city",
      name: "🏙️ ЗРУЙНОВАНЕ МІСТО",
      requirement: 50,
      description: "Покинуті вулиці та міські руїни."
    },
    {
      id: "base",
      name: "🪖 ВІЙСЬКОВА БАЗА",
      requirement: 100,
      description: "Занедбана військова територія."
    },
    {
      id: "lab",
      name: "🧪 СЕКРЕТНА ЛАБОРАТОРІЯ",
      requirement: 200,
      description: "Таємний науковий комплекс."
    }
  ];

  let highestWave = 1;
  let unlockedMaps = {
    classic: true,
    city: false,
    base: false,
    lab: false
  };

  let selectedMap = localStorage.getItem("xros_selected_map") || "classic";

  const style = document.createElement("style");
  style.textContent = `
    #mapPanel {
      display:none;
      position:fixed;
      inset:0;
      z-index:1000;
      background:rgba(5,9,14,.97);
      color:white;
      padding:24px 16px;
      overflow-y:auto;
      font-family:Arial,sans-serif;
    }

    #mapPanel h2 {
      text-align:center;
      color:#ffca45;
      margin:12px 0 8px;
    }

    #mapProgress {
      text-align:center;
      color:#aab8c7;
      margin-bottom:20px;
    }

    .mapCard {
      border:1px solid #354454;
      background:#111b27;
      border-radius:14px;
      padding:16px;
      margin:12px auto;
      max-width:440px;
    }

    .mapCard.selected {
      border:2px solid #53d68a;
      background:#142a25;
    }

    .mapCard.locked {
      opacity:.55;
    }

    .mapCard h3 {
      margin:0 0 8px;
      font-size:16px;
    }

    .mapCard p {
      color:#aab8c7;
      font-size:13px;
      margin:6px 0;
    }

    .mapCard button {
      width:100%;
      padding:12px;
      margin-top:10px;
      border:0;
      border-radius:9px;
      background:#277d53;
      color:white;
      font-weight:bold;
      font-size:14px;
    }

    .mapCard.locked button {
      background:#394452;
    }

    #mapClose {
      display:block;
      width:100%;
      max-width:440px;
      margin:20px auto;
      padding:14px;
      border:0;
      border-radius:10px;
      background:#303d4b;
      color:white;
      font-weight:bold;
    }

    #mapOpenButton {
      display:block;
      width:100%;
      margin:10px 0;
      padding:13px;
      border:1px solid #4d7190;
      border-radius:10px;
      background:#172a3d;
      color:white;
      font-weight:bold;
    }
  `;
  document.head.appendChild(style);

  const panel = document.createElement("div");
  panel.id = "mapPanel";
  panel.innerHTML = `
    <h2>ВИБІР КАРТИ</h2>
    <div id="mapProgress">Завантаження прогресу...</div>
    <div id="mapCards"></div>
    <button id="mapClose">НАЗАД</button>
  `;
  document.body.appendChild(panel);

  const menu = document.getElementById("menu");

  if (!menu) {
    console.error("XROS: menu element not found");
    return;
  }

  const openButton = document.createElement("button");
  openButton.id = "mapOpenButton";
  openButton.textContent = "🗺️ ВИБІР КАРТИ";
  menu.appendChild(openButton);

  async function loadProgress() {
    if (!tg?.initData) {
      document.getElementById("mapProgress").textContent =
        "Відкрий гру через Telegram, щоб завантажити прогрес.";
      renderMaps();
      return;
    }

    try {
      const response = await fetch(
        "/api/get-map-progress?initData=" +
        encodeURIComponent(tg.initData)
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Progress loading failed");
      }

      highestWave = Number(result.highestWave || 1);
      unlockedMaps = result.unlockedMaps || unlockedMaps;

      renderMaps();
    } catch (error) {
      console.error("Map progress error:", error);
      document.getElementById("mapProgress").textContent =
        "Не вдалося завантажити прогрес.";
      renderMaps();
    }
  }

  function renderMaps() {
    document.getElementById("mapProgress").textContent =
      `🏆 Найвища хвиля: ${highestWave}`;

    const container = document.getElementById("mapCards");
    container.innerHTML = "";

    maps.forEach(map => {
      const unlocked = Boolean(unlockedMaps[map.id]);
      const selected = selectedMap === map.id;

      const card = document.createElement("div");
      card.className =
        "mapCard" +
        (unlocked ? "" : " locked") +
        (selected ? " selected" : "");

      const requirementText = map.requirement === 1
        ? "Відкрита з початку"
        : `Відкривається на хвилі ${map.requirement}`;

      card.innerHTML = `
        <h3>${map.name}</h3>
        <p>${map.description}</p>
        <p>${unlocked ? "✅ ВІДКРИТО" : "🔒 ЗАБЛОКОВАНО"}</p>
        <p>${requirementText}</p>
        <button ${unlocked ? "" : "disabled"}>
          ${unlocked ? (selected ? "ОБРАНО" : "ВИБРАТИ") : "🔒 ЗАБЛОКОВАНО"}
        </button>
      `;

      const button = card.querySelector("button");

      if (unlocked) {
        button.addEventListener("click", () => {
          selectedMap = map.id;
          localStorage.setItem("xros_selected_map", selectedMap);
          renderMaps();
        });
      }

      container.appendChild(card);
    });
  }

  openButton.addEventListener("click", () => {
    panel.style.display = "block";
    loadProgress();
  });

  document.getElementById("mapClose").addEventListener("click", () => {
    panel.style.display = "none";
  });

  window.XROSMaps = {
    getSelectedMap() {
      return selectedMap;
    },
    refresh: loadProgress
  };

  loadProgress();
})();
