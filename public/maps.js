
(() => {
  const tg = window.Telegram?.WebApp;

  const maps = [
    {
      id: "classic",
      name: "🌲 КЛАСИЧНА ЗОНА",
      requirement: 1,
      description: "Зелена місцевість. Перша карта."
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

  if (!maps.some(map => map.id === selectedMap)) {
    selectedMap = "classic";
  }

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
      position:fixed !important;
      bottom:115px;
      left:50% !important;
      right:auto !important;
      transform:translateX(-50%) !important;
      display:block;
      width:calc(100% - 40px);
      max-width:280px;
      margin:0;
      padding:13px;
      border:1px solid #ff5555;
      border-radius:12px;
      background:linear-gradient(145deg,#702323,#260d12);
      color:white;
      font-weight:bold;
      font-size:14px;
      letter-spacing:1px;
      box-shadow:
        0 0 12px #ff252544,
        inset 0 0 10px #ff252522,
        0 4px 12px #000b;
      z-index:100;
      -webkit-tap-highlight-color:transparent;
    }

    #mapOpenButton:active {
      transform:translateX(-50%) scale(.96) !important;
      box-shadow:0 0 22px #ff2525aa;
    }
  `;

  document.head.appendChild(style);

  const panel = document.createElement("div");
  panel.id = "mapPanel";

  panel.innerHTML = `
    <h2>🗺️ ВИБІР КАРТИ</h2>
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

      if (unlocked) {
        card.querySelector("button").addEventListener("click", () => {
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

  // =====================================
  // CLASSIC MAP DECORATIONS
  // =====================================

  function mapNoise(x, y) {
    const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return value - Math.floor(value);
  }

  function drawTree(x, y, size) {
    ctx.save();

    // Тінь дерева
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(x + size * 0.18, y + size * 0.25, size * 0.85, size * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    // Стовбур
    ctx.fillStyle = "#493522";
    ctx.fillRect(x - size * 0.13, y, size * 0.26, size * 0.85);

    // Нижній шар крони
    ctx.fillStyle = "#183c27";
    ctx.beginPath();
    ctx.arc(x, y - size * 0.15, size * 0.78, 0, Math.PI * 2);
    ctx.fill();

    // Основна крона
    ctx.fillStyle = "#245735";
    ctx.beginPath();
    ctx.arc(x - size * 0.18, y - size * 0.38, size * 0.58, 0, Math.PI * 2);
    ctx.fill();

    // Світла частина крони
    ctx.fillStyle = "#326c3d";
    ctx.beginPath();
    ctx.arc(x + size * 0.15, y - size * 0.42, size * 0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawBush(x, y, size) {
    ctx.save();

    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 5, size, size * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#21482b";
    ctx.beginPath();
    ctx.arc(x - size * 0.35, y, size * 0.55, 0, Math.PI * 2);
    ctx.arc(x + size * 0.25, y - size * 0.15, size * 0.6, 0, Math.PI * 2);
    ctx.arc(x + size * 0.55, y + size * 0.05, size * 0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#397442";
    ctx.beginPath();
    ctx.arc(x - size * 0.2, y - size * 0.2, size * 0.25, 0, Math.PI * 2);
    ctx.arc(x + size * 0.35, y - size * 0.25, size * 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawRock(x, y, size) {
    ctx.save();

    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.ellipse(x + 3, y + size * 0.4, size * 1.1, size * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#59645b";
    ctx.beginPath();
    ctx.moveTo(x - size, y + size * 0.25);
    ctx.lineTo(x - size * 0.55, y - size * 0.55);
    ctx.lineTo(x + size * 0.2, y - size * 0.75);
    ctx.lineTo(x + size, y - size * 0.1);
    ctx.lineTo(x + size * 0.7, y + size * 0.45);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#788477";
    ctx.beginPath();
    ctx.moveTo(x - size * 0.55, y - size * 0.55);
    ctx.lineTo(x + size * 0.2, y - size * 0.75);
    ctx.lineTo(x + size * 0.35, y - size * 0.05);
    ctx.lineTo(x - size * 0.3, y + size * 0.05);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawClassicMap() {
    // Основний колір землі
    ctx.fillStyle = "#263f29";
    ctx.fillRect(0, 0, width, height);

    // Великі ділянки трави
    for (let x = 0; x < width; x += 90) {
      for (let y = 0; y < height; y += 90) {
        const noise = mapNoise(x, y);

        ctx.fillStyle = noise > 0.5
          ? "rgba(75,115,57,0.12)"
          : "rgba(10,35,19,0.12)";

        ctx.fillRect(x, y, 90, 90);
      }
    }

    // Дрібні травинки та плями землі
    for (let x = 5; x < width; x += 17) {
      for (let y = 5; y < height; y += 19) {
        const n = mapNoise(x, y);

        if (n > 0.68) {
          ctx.fillStyle = "rgba(120,155,75,0.25)";
          ctx.fillRect(x, y, 2, 3);
        } else if (n < 0.12) {
          ctx.fillStyle = "rgba(12,25,15,0.3)";
          ctx.fillRect(x, y, 3, 2);
        }
      }
    }

    // Звивиста ґрунтова стежка
    ctx.save();

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.strokeStyle = "rgba(12,18,12,0.35)";
    ctx.lineWidth = 75;

    ctx.beginPath();
    ctx.moveTo(-30, height * 0.72);
    ctx.bezierCurveTo(
      width * 0.25, height * 0.55,
      width * 0.35, height * 0.9,
      width * 0.52, height * 0.58
    );
    ctx.bezierCurveTo(
      width * 0.7, height * 0.25,
      width * 0.78, height * 0.48,
      width + 30, height * 0.25
    );
    ctx.stroke();

    ctx.strokeStyle = "#786044";
    ctx.lineWidth = 62;

    ctx.beginPath();
    ctx.moveTo(-30, height * 0.72);
    ctx.bezierCurveTo(
      width * 0.25, height * 0.55,
      width * 0.35, height * 0.9,
      width * 0.52, height * 0.58
    );
    ctx.bezierCurveTo(
      width * 0.7, height * 0.25,
      width * 0.78, height * 0.48,
      width + 30, height * 0.25
    );
    ctx.stroke();

    ctx.strokeStyle = "rgba(190,153,103,0.22)";
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(-30, height * 0.72);
    ctx.bezierCurveTo(
      width * 0.25, height * 0.55,
      width * 0.35, height * 0.9,
      width * 0.52, height * 0.58
    );
    ctx.bezierCurveTo(
      width * 0.7, height * 0.25,
      width * 0.78, height * 0.48,
      width + 30, height * 0.25
    );
    ctx.stroke();

    ctx.restore();

    // Каміння
    for (let x = 25; x < width; x += 125) {
      for (let y = 30; y < height; y += 135) {
        const n = mapNoise(x + 10, y + 20);

        if (n > 0.72) {
          const px = x + n * 25;
          const py = y + mapNoise(y, x) * 25;
          drawRock(px, py, 5 + n * 5);
        }
      }
    }

    // Кущі
    for (let x = 35; x < width; x += 105) {
      for (let y = 40; y < height; y += 110) {
        const n = mapNoise(x + 50, y + 30);

        if (n > 0.43) {
          const px = x + mapNoise(y, x) * 30;
          const py = y + mapNoise(x, y + 70) * 25;
          drawBush(px, py, 9 + n * 7);
        }
      }
    }

    // Дерева по всій території
    for (let x = 20; x < width; x += 115) {
      for (let y = 20; y < height; y += 120) {
        const n = mapNoise(x + 100, y + 200);

        if (n > 0.48) {
          const px = x + mapNoise(y + 10, x) * 35;
          const py = y + mapNoise(x + 20, y) * 35;

          drawTree(px, py, 13 + n * 9);
        }
      }
    }

    // Легке затемнення країв карти
    const gradient = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.2,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.75
    );

    gradient.addColorStop(0, "rgba(0,0,0,0)");
    gradient.addColorStop(1, "rgba(0,0,0,0.28)");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }

  // =====================================
  // MAP BACKGROUNDS
  // =====================================

  window.drawBackground = function() {
    const map = selectedMap;

    if (map === "classic") {
      drawClassicMap();
    }

    if (map === "city") {
      ctx.fillStyle = "#292d32";
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = "#41464c";
      ctx.fillRect(width * 0.35, 0, width * 0.3, height);
      ctx.fillRect(0, height * 0.4, width, height * 0.2);

      ctx.strokeStyle = "#d4c77c";
      ctx.lineWidth = 3;
      ctx.setLineDash([18, 18]);

      ctx.beginPath();
      ctx.moveTo(width / 2, 0);
      ctx.lineTo(width / 2, height);
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      ctx.setLineDash([]);

      ctx.fillStyle = "#55585c";

      for (let x = 12; x < width; x += 95) {
        for (let y = 12; y < height; y += 95) {
          const centerX = width / 2;
          const centerY = height / 2;

          if (
            x > centerX - 60 && x < centerX + 60 ||
            y > centerY - 45 && y < centerY + 45
          ) continue;

          ctx.fillRect(x, y, 55, 55);

          ctx.strokeStyle = "#777b80";
          ctx.strokeRect(x, y, 55, 55);

          ctx.fillStyle = "#34383c";
          ctx.fillRect(x + 9, y + 9, 12, 12);
          ctx.fillRect(x + 33, y + 9, 12, 12);
          ctx.fillRect(x + 9, y + 33, 12, 12);
          ctx.fillRect(x + 33, y + 33, 12, 12);

          ctx.fillStyle = "#55585c";
        }
      }
    }

    if (map === "base") {
      ctx.fillStyle = "#343a32";
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = "rgba(190,190,160,0.18)";
      ctx.lineWidth = 2;

      for (let x = 0; x < width; x += 65) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }

      for (let y = 0; y < height; y += 65) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      ctx.fillStyle = "#59634e";
      ctx.fillRect(20, 25, 85, 55);
      ctx.fillRect(width - 110, height - 85, 85, 55);

      ctx.strokeStyle = "#a0a58c";
      ctx.strokeRect(20, 25, 85, 55);
      ctx.strokeRect(width - 110, height - 85, 85, 55);

      ctx.strokeStyle = "#d1b83d";
      ctx.lineWidth = 5;

      ctx.beginPath();
      ctx.moveTo(0, height * 0.25);
      ctx.lineTo(width, height * 0.25);
      ctx.moveTo(0, height * 0.75);
      ctx.lineTo(width, height * 0.75);
      ctx.stroke();
    }

    if (map === "lab") {
      ctx.fillStyle = "#101b29";
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = "rgba(50,220,220,0.15)";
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

      ctx.fillStyle = "#1c3040";
      ctx.fillRect(15, 15, 75, 65);
      ctx.fillRect(width - 90, 15, 75, 65);
      ctx.fillRect(15, height - 80, 75, 65);
      ctx.fillRect(width - 90, height - 80, 75, 65);

      ctx.strokeStyle = "#35d6dc";
      ctx.lineWidth = 2;

      ctx.strokeRect(15, 15, 75, 65);
      ctx.strokeRect(width - 90, 15, 75, 65);
      ctx.strokeRect(15, height - 80, 75, 65);
      ctx.strokeRect(width - 90, height - 80, 75, 65);

      ctx.fillStyle = "rgba(35,230,220,0.25)";
      ctx.fillRect(width / 2 - 35, 0, 70, 5);
      ctx.fillRect(width / 2 - 35, height - 5, 70, 5);
    }
  };

  window.XROSMaps = {
    getSelectedMap() {
      return selectedMap;
    },

    refresh: loadProgress
  };

  loadProgress();
})();
