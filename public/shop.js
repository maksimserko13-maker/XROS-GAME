
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html, body {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #080b12;
  color: white;
  font-family: Arial, sans-serif;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  overscroll-behavior: none;
  position: fixed;
  inset: 0;
}

#game {
  position: fixed;
  inset: 0;
  width: 100%;
  max-width: 480px;
  height: 100dvh;
  min-height: 500px;
  margin: auto;
  overflow: hidden;
  background: #101820;
  touch-action: none;
}

#game h1 {
  position: absolute;
  top: 12px;
  width: 100%;
  text-align: center;
  color: #ffb52e;
  font-size: 24px;
  z-index: 5;
}

/* ГОЛОВНЕ МЕНЮ */
#menu {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 25px;
  overflow: hidden;
  background:
    linear-gradient(rgba(5, 10, 18, 0.35), rgba(5, 10, 18, 0.55)),
    url("./menu-bg.jpeg") center center / cover no-repeat,
    #101820;
}

/* ЛОГОТИП */
#menu h2 {
  position: absolute;
  top: calc(env(safe-area-inset-top, 0px) + 10px);
  left: calc(env(safe-area-inset-left, 0px) + 10px);
  width: auto;
  font-family: Arial, sans-serif;
  font-size: 18px !important;
  font-weight: 900;
  font-style: italic;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  color: #ffffff !important;
  text-shadow:
    0 0 5px #ffffff66,
    0 0 12px #ffffff33;
}

#menu h2 .logo-xros {
  color: #ffffff !important;
}

#menu h2 .logo-games {
  color: #35d9ff !important;
  text-shadow:
    0 0 4px #35d9ff,
    0 0 9px #00bfff,
    0 0 18px #008cff;
}

#menu h2::after {
  content: none !important;
}

/* НАЗВА ГРИ */
#menu h3 {
  color: #ffffff;
  font-size: 27px;
  font-weight: 900;
  letter-spacing: 2px;
  text-align: center;
  text-shadow:
    0 3px 8px #000000,
    0 0 15px #ff9f32;
}

/* ГОЛОВНА КНОПКА */
#start {
  min-width: 190px;
  padding: 17px 35px;
  border: 2px solid #ffca55;
  border-radius: 14px;
  background: linear-gradient(135deg, #8b2929, #d64b3e);
  color: white;
  font-size: 21px;
  font-weight: 900;
  box-shadow: 0 5px 20px #0009;
}

/* НИЖНЄ МЕНЮ */
#bottomMenu {
  position: absolute;
  bottom: 25px;
  left: 0;
  width: 100%;
  display: flex;
  justify-content: space-evenly;
  align-items: center;
  z-index: 12;
}

#bottomMenu button {
  width: 76px;
  height: 76px;
  border-radius: 50%;
  padding: 0;
  font-size: 30px;
  background: linear-gradient(145deg, #263943, #101820);
  border: 2px solid #ffb52e;
  box-shadow: 0 4px 15px #0009;
}

/* ПАНЕЛІ МЕНЮ */
.popup-panel {
  position: absolute;
  inset: 0;
  z-index: 30;
  background: #101820;
  color: white;
}

.popup-panel h2 {
  color: #ffca55;
  text-align: center;
  font-size: 24px;
}

.popup-panel p {
  text-align: center;
  font-size: 16px;
}

/* УНІВЕРСАЛЬНІ КНОПКИ */
button {
  border: 2px solid #ffb52e;
  border-radius: 12px;
  background: #202b35;
  color: white;
  padding: 15px 25px;
  font-size: 18px;
  font-weight: bold;
  touch-action: none;
  transition: 0.2s ease;
  -webkit-tap-highlight-color: transparent;
}

button:active {
  transform: scale(0.96);
  box-shadow: 0 0 15px #ffb52e88;
}

/* ІГРОВЕ ПОЛЕ */
#gameCanvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  background: #18251c;
  touch-action: none;
}

/* КЕРУВАННЯ */
#controls {
  position: absolute;
  inset: 0;
  display: none;
  pointer-events: none;
  z-index: 6;
  touch-action: none;
}

#joystick {
  position: absolute;
  left: 25px;
  bottom: 35px;
  width: 110px;
  height: 110px;
  border-radius: 50%;
  background: #ffffff33;
  border: 3px solid #ffffff88;
  pointer-events: auto;
  touch-action: none;
}

#joystickKnob {
  position: absolute;
  left: 30px;
  top: 30px;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #ffb52e;
  touch-action: none;
}

#shoot {
  position: absolute;
  right: 25px;
  bottom: 45px;
  width: 95px;
  height: 95px;
  border-radius: 50%;
  background: #a51d1d;
  border-color: #ff5555;
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  text-align: center;
  white-space: nowrap;
  font-size: 15px;
  line-height: 1;
  touch-action: none;
}

/* HUD — СТАТИСТИКА ГРИ */
#hud {
  position: absolute;
  top: 12px;
  left: 12px;
  right: 12px;
  z-index: 5;
  display: flex;
  justify-content: space-between;
  color: white;
  font: bold 13px Arial;
  pointer-events: none;
  text-shadow: 0 2px 5px black;
}

/* ХОВАЄМО HUD У ГОЛОВНОМУ МЕНЮ */
#menu:not([style*="display: none"]) ~ #hud {
  display: none !important;
}

/* ЗАВЕРШЕННЯ ГРИ */
#gameOver {
  position: absolute;
  inset: 0;
  z-index: 20;
  background: #000c;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 20px;
  padding: 20px;
  text-align: center;
}

#gameOver h2 {
  color: #ff5555;
  font-size: 27px;
}

#gameOver p {
  color: white;
  font-size: 15px;
  line-height: 1.6;
}
