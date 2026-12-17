console.log("XROS GAMES loaded");

const start = document.getElementById("start");
const menu = document.getElementById("menu");
const canvas = document.getElementById("gameCanvas");
const controls = document.getElementById("controls");

start.addEventListener("click", () => {
  menu.style.display = "none";
  canvas.style.display = "block";
  controls.style.display = "flex";

  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight * 0.7;

  ctx.fillStyle = "#111";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "white";
  ctx.font = "24px Arial";
  ctx.fillText("ZOMBIE SURVIVAL", 30, 60);
  ctx.fillText("Гра запущена!", 30, 110);
});
